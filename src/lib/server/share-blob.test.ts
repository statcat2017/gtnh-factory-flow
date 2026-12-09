import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { getShare, isShareBlobConfigured, putShare } from "./share-blob";

const ENV = {
  SHARE_BLOB_ENDPOINT: "https://acc123.r2.cloudflarestorage.com",
  SHARE_BLOB_BUCKET: "share-blobs",
  SHARE_BLOB_ACCESS_KEY_ID: "AKIDEXAMPLEKEY01",
  SHARE_BLOB_SECRET_ACCESS_KEY: "wJalrXUtnFEMI/K7MDAT/bSecretKey02",
};

beforeEach(() => {
  for (const [key, value] of Object.entries(ENV)) process.env[key] = value;
  process.env.SHARE_BLOB_REGION = "auto";
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("the share blob client", () => {
  it("is unconfigured without the bucket settings", () => {
    delete process.env.SHARE_BLOB_BUCKET;
    expect(isShareBlobConfigured()).toBe(false);
  });

  it("signs a PUT against the bucket path with the body's own hash", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const code = "gtnh1.AQIDBAUG";
    await putShare("ab".repeat(16), code);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [urlArg, init] = fetchMock.mock.calls[0]! as unknown as [URL, RequestInit];
    expect(urlArg.href).toBe("https://acc123.r2.cloudflarestorage.com/share-blobs/abababababababababababababababab");
    expect(init.method).toBe("PUT");
    const body = init.body as string;
    expect(body).toBe(code);
    const headers = init.headers as Record<string, string>;
    expect(headers["x-amz-content-sha256"]).toBe(createHash("sha256").update(code).digest("hex"));
    expect(headers["x-amz-date"]).toMatch(/^\d{8}T\d{6}Z$/);
    const auth = headers.authorization;
    expect(auth).toMatch(new RegExp(`^AWS4-HMAC-SHA256 Credential=${ENV.SHARE_BLOB_ACCESS_KEY_ID}/\\d{8}/auto/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$`));
  });

  it("reads a blob back and reports a missing one as null", async () => {
    const fetchMock = vi
      .fn<() => Promise<Response>>()
      .mockResolvedValueOnce(new Response("gtnh1.AQIDBAUG", { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);
    const id = "cd".repeat(16);
    expect(await getShare(id)).toBe("gtnh1.AQIDBAUG");
    expect(await getShare(id)).toBeNull();
    const [urlArg, init] = fetchMock.mock.calls[0]! as unknown as [URL, RequestInit];
    expect(urlArg.href).toBe("https://acc123.r2.cloudflarestorage.com/share-blobs/cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd");
    expect(init.method).toBe("GET");
  });

  it("treats a storage failure as a throw, not a silent empty", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 500 })));
    await expect(getShare("ee".repeat(16))).rejects.toThrow();
  });
});
