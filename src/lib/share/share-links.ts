/**
 * Share links (ADR 0007, rebuilt as blob storage): publishing compresses the
 * plan into its plan code, the server caps it, and the blob keeps it; a link
 * opens the plan read-only with a Make-a-copy action. The plan code is already
 * deflate-compressed JSON, so the cap is on the published bytes.
 */

import { decodePlanCode, encodePlanCode } from "@/lib/import-export/plan-code";
import type { FactoryProject } from "@/lib/model/types";

/** The cap the server enforces and the publisher checks before uploading. */
export const SHARE_MAX_CODE_BYTES = 750_000;

/** Why a publish refused, when the plan itself is the reason. */
export type ShareRejection = "size" | undefined;

export function shareOverCap(code: string): ShareRejection {
  return code.length > SHARE_MAX_CODE_BYTES ? "size" : undefined;
}

export const SHARE_BYTES_CAP_KB = Math.floor(SHARE_MAX_CODE_BYTES / 1024);

export const SHARE_OVER_CAP_MESSAGE =
  `That plan is too big to share: the cap is ${SHARE_BYTES_CAP_KB} KB of plan code. Export the plan file instead.`;

export type PublishResult = { ok: true; url: string } | { ok: false; message: string };

/** Publishes through the site's upload function; failure pauses only publishing. */
export async function publishPlan(project: FactoryProject): Promise<PublishResult> {
  let code: string;
  try {
    code = await encodePlanCode(project);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "The plan could not be shared." };
  }
  if (shareOverCap(code)) {
    return { ok: false, message: SHARE_OVER_CAP_MESSAGE };
  }
  try {
    const response = await fetch("/api/share", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const body = (await response.json().catch(() => undefined)) as { id?: string; url?: string; error?: string } | undefined;
    if (response.ok && body?.id && body?.url) {
      return { ok: true, url: body.url };
    }
    return { ok: false, message: body?.error ?? "Couldn't publish right now. Everything else keeps working." };
  } catch {
    return { ok: false, message: "Couldn't publish right now. Everything else keeps working." };
  }
}

export const SHARE_ID_PATTERN = /^[0-9a-f]{32}$/;

export type OpenShareResult = { ok: true; project: FactoryProject } | { ok: false; message: string };

/** Fetches and decodes a published plan; the caller puts it on the canvas read-only. */
export async function openShareLink(id: string): Promise<OpenShareResult> {
  try {
    const response = await fetch(`/api/share/${encodeURIComponent(id)}`);
    const body = (await response.json().catch(() => undefined)) as { code?: string; error?: string } | undefined;
    if (response.status === 404) {
      return { ok: false, message: "That shared plan is no longer up." };
    }
    if (!response.ok) {
      return { ok: false, message: body?.error ?? "The shared plan didn't open." };
    }
    if (!body?.code) {
      return { ok: false, message: "The shared plan didn't open." };
    }
    return { ok: true, project: await decodePlanCode(body.code) };
  } catch {
    return { ok: false, message: "The shared plan didn't open. Check your connection." };
  }
}
