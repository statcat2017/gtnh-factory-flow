import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const ENV = {
  SHARE_BLOB_ENDPOINT: "https://acc123.r2.cloudflarestorage.com",
  SHARE_BLOB_BUCKET: "share-blobs",
  SHARE_BLOB_ACCESS_KEY_ID: "AKIDEXAMPLEKEY01",
  SHARE_BLOB_SECRET_ACCESS_KEY: "wJalrXUtnFEMI/K7MDAT/bSecretKey02",
};

function request(id: string): Request {
  return new Request(`https://gtnhplanner.com/api/share/${id}`);
}

beforeEach(() => {
  for (const [key, value] of Object.entries(ENV)) process.env[key] = value;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("GET /api/share/:id", () => {
  it("refuses a malformed id", async () => {
    const response = await GET(request("nope"), { params: Promise.resolve({ id: "nope" }) });
    expect(response.status).toBe(400);
  });

  it("answers 503 when the blob store is not configured", async () => {
    delete process.env.SHARE_BLOB_BUCKET;
    const response = await GET(request("ab".repeat(16)), {
      params: Promise.resolve({ id: "ab".repeat(16) }),
    });
    expect(response.status).toBe(503);
  });

  it("answers 404 for a blob nobody stored", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 404 })));
    const response = await GET(request("ab".repeat(16)), {
      params: Promise.resolve({ id: "ab".repeat(16) }),
    });
    expect(response.status).toBe(404);
  });

  it("returns the stored plan code", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("gtnh1.AQIDBAUG", { status: 200 })));
    const response = await GET(request("ab".repeat(16)), {
      params: Promise.resolve({ id: "ab".repeat(16) }),
    });
    expect(response.status).toBe(200);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe("gtnh1.AQIDBAUG");
  });

  it("degrades to an honest failure when the blob store is down", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 502 })));
    const response = await GET(request("ab".repeat(16)), {
      params: Promise.resolve({ id: "ab".repeat(16) }),
    });
    expect(response.status).toBe(502);
  });
});
