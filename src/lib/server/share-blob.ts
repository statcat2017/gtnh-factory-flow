/**
 * The blob store behind share links: an S3-compatible bucket (Cloudflare R2
 * and friends). Requests are SigV4-signed here, so the deploy carries no
 * SDK and no credentials beyond the bucket's key pair. Unconfigured, sharing
 * is simply off: every other part of the app keeps working.
 */

const isConfigured = () => {
  return (
    process.env.SHARE_BLOB_ENDPOINT !== undefined &&
    process.env.SHARE_BLOB_ENDPOINT !== "" &&
    !!process.env.SHARE_BLOB_BUCKET &&
    !!process.env.SHARE_BLOB_ACCESS_KEY_ID &&
    !!process.env.SHARE_BLOB_SECRET_ACCESS_KEY
  );
};

/** Reads what is configured at call time: tests turn it on and off. */
export function shareBlobSettings() {
  if (!isConfigured()) {
    return undefined;
  }
  return {
    endpoint: process.env.SHARE_BLOB_ENDPOINT!,
    bucket: process.env.SHARE_BLOB_BUCKET!,
    accessKeyId: process.env.SHARE_BLOB_ACCESS_KEY_ID!,
    secretAccessKey: process.env.SHARE_BLOB_SECRET_ACCESS_KEY!,
    region: process.env.SHARE_BLOB_REGION || "auto",
    publicBaseUrl: process.env.SHARE_PUBLIC_BASE_URL || undefined,
  };
}

export function isShareBlobConfigured(): boolean {
  return shareBlobSettings() !== undefined;
}

const enc = new TextEncoder();

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as unknown as BufferSource);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hmac(key: ArrayBuffer | CryptoKey, message: string): Promise<ArrayBuffer> {
  const cryptoKey = key instanceof CryptoKey ? key : await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", cryptoKey, enc.encode(message) as unknown as BufferSource);
}

function hex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function signingKey(secret: string, date: string, region: string, service: string): Promise<ArrayBuffer> {
  const kDate = await hmac(enc.encode(`AWS4${secret}`) as unknown as ArrayBuffer, date);
  const kRegion = await hmac(kDate, region);
  const kService = await hmac(kRegion, service);
  return hmac(kService, "aws4_request");
}

/**
 * Signs and sends one S3 request. The canonical request covers host, the
 * payload hash and the amz-date: fetch's other headers stay unsigned, which
 * is exactly how the S3 SigV4 spec draws the line.
 */
async function signedFetch(settings: NonNullable<ReturnType<typeof shareBlobSettings>>, method: "GET" | "PUT", path: string, body?: string): Promise<Response> {
  const url = new URL(`${settings.endpoint.replace(/\/+$/, "")}/${settings.bucket}/${path}`);
  const payloadHash = await sha256Hex(enc.encode(body ?? ""));
  const now = new Date();
  const amzDate = `${now.toISOString().slice(0, 10).replace(/-/g, "")}T${now.toISOString().slice(11, 19).replace(/:/g, "")}Z`;
  const date = amzDate.slice(0, 8);
  const host = url.host;
  const headers: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  const signedHeaders = Object.keys(headers).sort().join(";");
  const canonicalRequest = [
    method,
    url.pathname,
    "",
    Object.keys(headers).sort().map((name) => `${name}:${headers[name]!.trim()}\n`).join(""),
    signedHeaders,
    payloadHash,
  ].join("\n");
  const scope = `${date}/${settings.region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    await sha256Hex(enc.encode(canonicalRequest)),
  ].join("\n");
  const key = await signingKey(settings.secretAccessKey, date, settings.region, "s3");
  const signature = hex(await hmac(key, stringToSign));
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${settings.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return fetch(url, { method, headers, ...(body !== undefined ? { body } : {}) });
}

/**
 * Puts one plan code. `id` must match /^[0-9a-f]{32}$/ (the canonical path is
 * never percent-encoded, so the caller owns the path's safety). Throws on
 * refusals: the caller turns them into the honest publish failure.
 */
export async function putShare(id: string, code: string): Promise<void> {
  const settings = shareBlobSettings();
  if (!settings) {
    throw new Error("Share storage is not configured.");
  }
  const response = await signedFetch(settings, "PUT", id, code);
  if (!response.ok) {
    throw new Error(`The blob store refused the upload (${response.status}).`);
  }
}

/** Reads one plan code (id must be /^[0-9a-f]{32}$/), or null when nobody stored one. Throws on real failures. */
export async function getShare(id: string): Promise<string | null> {
  const settings = shareBlobSettings();
  if (!settings) {
    throw new Error("Share storage is not configured.");
  }
  const response = await signedFetch(settings, "GET", id);
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`The blob store failed the read (${response.status}).`);
  }
  return response.text();
}
