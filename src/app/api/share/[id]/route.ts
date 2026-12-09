import { NextResponse } from "next/server";
import { getShare, isShareBlobConfigured } from "@/lib/server/share-blob";
import { SHARE_ID_PATTERN } from "@/lib/share/share-links";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Serves a published plan's code to the read-only viewer. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!SHARE_ID_PATTERN.test(id)) {
    return NextResponse.json({ error: "That share link is damaged." }, { status: 400 });
  }
  if (!isShareBlobConfigured()) {
    return NextResponse.json(
      { error: "Sharing isn't set up on this site yet." },
      { status: 503 },
    );
  }
  let stored: string | null;
  try {
    stored = await getShare(id);
  } catch {
    return NextResponse.json(
      { error: "The shared plan didn't open. Try again in a moment." },
      { status: 502 },
    );
  }
  if (stored === null) {
    return NextResponse.json({ error: "That shared plan is no longer up." }, { status: 404 });
  }
  return NextResponse.json({ code: stored }, {
    // A blob never changes under its id: the link can be handed around.
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}
