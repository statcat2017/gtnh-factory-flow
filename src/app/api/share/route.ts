import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { isShareBlobConfigured, putShare } from "@/lib/server/share-blob";
import { SHARE_MAX_CODE_BYTES, SHARE_OVER_CAP_MESSAGE } from "@/lib/share/share-links";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The upload function behind the Share menu's "Publish a share link": the
 * plan arrives as its already-compressed plan code, the cap is judged before
 * the blob store is touched, and a failure answers honestly. Nothing else in
 * the app reads this route.
 */
export async function POST(request: Request) {
  if (!isShareBlobConfigured()) {
    return NextResponse.json(
      { error: "Sharing isn't set up on this site yet. Everything else keeps working." },
      { status: 503 },
    );
  }

  let code: unknown;
  try {
    const body = (await request.json()) as { code?: unknown };
    code = body.code;
  } catch {
    code = undefined;
  }
  if (typeof code !== "string" || !code.startsWith("gtnh1.")) {
    return NextResponse.json(
      { error: "That is not a copied plan. Use Copy plan on the plan bar to make one." },
      { status: 400 },
    );
  }
  // The cap is judged HERE, before the blob store is called, so an over-cap
  // plan never costs an upload and the message can state the cap plainly.
  if (code.length > SHARE_MAX_CODE_BYTES) {
    return NextResponse.json({ error: SHARE_OVER_CAP_MESSAGE }, { status: 413 });
  }

  const id = Array.from(randomBytes(16))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

  try {
    await putShare(id, code);
  } catch {
    return NextResponse.json(
      { error: "Couldn't publish right now. Everything else keeps working." },
      { status: 502 },
    );
  }

  const base = process.env.SHARE_PUBLIC_BASE_URL;
  const url = base ? `${base.replace(/\/+$/, "")}/?s=${id}` : `/?s=${id}`;
  return NextResponse.json({ id, url });
}
