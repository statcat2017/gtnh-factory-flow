import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";
import { SHARE_MAX_CODE_BYTES } from "@/lib/share/share-links";

const ENV = {
  SHARE_BLOB_ENDPOINT: "https://acc123.r2.cloudflarestorage.com",
  SHARE_BLOB_BUCKET: "share-blobs",
  SHARE_BLOB_ACCESS_KEY_ID: "AKIDEXAMPLEKEY01",
  SHARE_BLOB_SECRET_ACCESS_KEY: "wJalrXUtnFEMI/K7MDAT/bSecretKey02",
};

function request(body: unknown): Request {
  return new Request("https://gtnhplanner.com/api/share", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  for (const [key, value] of Object.entries(ENV)) process.env[key] = value;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("POST /api/share", () => {
  it("answers 503 when the blob store is not configured", async () => {
    delete process.env.SHARE_BLOB_BUCKET;
    const response = await POST(request({ code: "gtnh1.AQIDBAUG" }));
    expect(response.status).toBe(503);
    const body = (await response.json()) as { error: string };
    expect(body.error).toMatch(/Sharing isn't set up/);
  });

  it("refuses a body that is not a plan code", async () => {
    const response = await POST(request({ code: "https://example.com/plan" }));
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: string };
    expect(body.error).toMatch(/not a copied plan/i);
  });

  it("refuses an over-cap plan before touching the blob store", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const code = "gtnh1." + "A".repeat(SHARE_MAX_CODE_BYTES);
    const response = await POST(request({ code }));
    expect(response.status).toBe(413);
    const body = (await response.json()) as { error: string };
    expect(body.error).toContain(String(Math.floor(SHARE_MAX_CODE_BYTES / 1024)));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("publishes and returns the share link", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 200 })));
    process.env.SHARE_PUBLIC_BASE_URL = "https://share.example.com";
    const response = await POST(request({ code: "gtnh1.AQIDBAUG" }));
    expect(response.status).toBe(200);
    const body = (await response.json()) as { id: string; url: string };
    expect(body.id).toMatch(/^[0-9a-f]{32}$/);
    expect(body.url).toBe(`https://share.example.com/?s=${body.id}`);
  });

  it("degrades to an honest failure when the blob store is down", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 502 })));
    const response = await POST(request({ code: "gtnh1.AQIDBAUG" }));
    expect(response.status).toBe(502);
    const body = (await response.json()) as { error: string };
    expect(body.error).toMatch(/Couldn't publish/);
  });
});
