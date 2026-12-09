import { describe, expect, it, afterEach, vi } from "vitest";
import { createEmptyProject } from "@/examples";
import { encodePlanCode } from "@/lib/import-export/plan-code";
import { openShareLink, publishPlan, shareOverCap, SHARE_MAX_CODE_BYTES } from "./share-links";

afterEach(() => vi.unstubAllGlobals());

describe("publishing a share link", () => {
  it("rejects an over-cap plan before uploading", () => {
    const code = "gtnh1." + "A".repeat(SHARE_MAX_CODE_BYTES + 1);
    expect(shareOverCap(code)).toBe("size");
  });

  it("posts the plan code and returns the link", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ id: "ab".repeat(16), url: "https://site.example/?s=ab" }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await publishPlan(createEmptyProject());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.url).toBe("https://site.example/?s=ab");
    }
    const [url, init] = fetchMock.mock.calls[0]! as unknown as [string, RequestInit];
    expect(url).toBe("/api/share");
    expect(init.method).toBe("POST");
    const body = JSON.parse(init.body as string) as { code: string };
    expect(body.code).toMatch(/^gtnh1\./);
  });

  it("maps an unconfigured or down uploader to an honest failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "Couldn't publish right now." }), { status: 503 })));
    const result = await publishPlan(createEmptyProject());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/Couldn't publish/);
  });
});

describe("opening a share link", () => {
  it("fetches the plan code and decodes it into the plan", async () => {
    const code = await encodePlanCode({ ...createEmptyProject(), name: "Shared line" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ code }), { status: 200 })));
    const result = await openShareLink("ab".repeat(16));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.project.name).toBe("Shared line");
    }
  });

  it("says the plan is gone when nothing is stored under the link", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "gone" }), { status: 404 })));
    const result = await openShareLink("ab".repeat(16));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toBe("That shared plan is no longer up.");
  });
});
