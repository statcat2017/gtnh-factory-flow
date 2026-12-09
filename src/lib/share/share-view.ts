"use client";

/*
 * The published-plan view and the copy action behind it. All the behaviour
 * hangs on the design store's public-view machinery; this module carries the
 * address-bar plumbing so a reload after the id left the URL is an ordinary
 * visit, and the viewer bar owns its own copies.
 */

import { flashNotice } from "@/components/flow/clean/rail/NoticeBar";
import { useDesignStore } from "@/store/design-store";
import type { FactoryProject } from "@/lib/model/types";
import { openShareLink, SHARE_ID_PATTERN } from "./share-links";

/**
 * A share URL is `/?s=<id>`. The id is taken back out of the address after
 * the fetch, so a reload or a re-share of the bar's URL is an ordinary visit;
 * the viewer bar's Make a copy is how the plan stays.
 */
export async function openShareAddress(): Promise<void> {
  const shareId = new URLSearchParams(window.location.search).get("s");
  if (!shareId) {
    return;
  }
  const url = new URL(window.location.href);
  url.searchParams.delete("s");
  window.history.replaceState(null, "", url.href);
  if (!SHARE_ID_PATTERN.test(shareId)) {
    flashNotice("warn", "That share link is damaged.");
    return;
  }
  const opened = await openShareLink(shareId);
  if (!opened.ok) {
    flashNotice("warn", opened.message);
    return;
  }
  await useDesignStore.getState().viewPublicProject(
    { id: shareId, name: opened.project.name },
    opened.project,
  );
}

/** The viewer bar's Make a copy: a local design of the player's own, that persists and re-solves. */
export async function duplicateSharedPlan(project: FactoryProject, name: string): Promise<void> {
  await useDesignStore.getState().importProjectAsDesign(project, name);
}
