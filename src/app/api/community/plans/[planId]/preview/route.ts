import { NextResponse } from "next/server";
import { BOARD_IMAGE_MAX_BYTES } from "@/lib/community/types";
import { PLAN_PREVIEW_BUCKET, getPlanPreviewPng } from "@/lib/server/plan-preview";
import {
  getCommunityDb,
  getSessionUser,
  isCommunityConfigured,
} from "@/lib/server/community";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The board photograph a shared link unfurls into. Stored in its own public
 * bucket AT the plan's id — no schema column, no URL to validate: the card
 * route derives the object name from the id it already has, and re-sharing
 * overwrites in place.
 *
 * Owner-only, unlike board-image uploads: this picture becomes the plan's
 * public face in every chat the link is pasted into, so only the person who
 * owns the post gets to stamp it.
 */

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];

let bucketReady = false;

async function ensureBucket(): Promise<void> {
  if (bucketReady) {
    return;
  }
  const db = getCommunityDb();
  const { data } = await db.storage.getBucket(PLAN_PREVIEW_BUCKET);
  if (!data) {
    const { error } = await db.storage.createBucket(PLAN_PREVIEW_BUCKET, {
      public: true,
      fileSizeLimit: BOARD_IMAGE_MAX_BYTES,
    });
    if (error && !/already exists/i.test(error.message)) {
      throw new Error(`Preview storage bucket could not be created: ${error.message}`);
    }
  }
  bucketReady = true;
}

export async function GET(_request: Request, context: { params: Promise<{ planId: string }> }) {
  const { planId } = await context.params;
  const png = await getPlanPreviewPng(planId);
  if (!png) {
    return NextResponse.json({ error: "No preview." }, { status: 404 });
  }
  return new NextResponse(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      // Re-sharing overwrites in place, so a short cache keeps it honest.
      "Cache-Control": "public, max-age=300",
    },
  });
}
