"use client";

import { useDesignStore } from "@/store/design-store";
import { duplicateSharedPlan } from "@/lib/share/share-view";

/**
 * The bar over a plan that arrived through a share link: it says what this
 * screen is, and hands the player a copy of their own. Everything wraps, so
 * a phone reads it fine.
 */
export function SharedViewBar() {
  const view = useDesignStore((state) => state.publicView);
  if (!view) {
    return null;
  }

  return (
    <div
      className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-3 py-1.5 text-[12px] text-fg-muted"
      role="region"
      aria-label="Shared plan"
    >
      <span className="min-w-0 flex-1 truncate">
        Viewing a shared plan{view.name?.trim() ? `: ${view.name}` : ""}. Edits are off here.
      </span>
      <span className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          className="rounded border border-line-strong px-2 py-0.5 text-fg hover:bg-surface-raised"
          onClick={() => void duplicateSharedPlan(view.project, view.name || "Shared plan")}
        >
          Make a copy
        </button>
        <button
          type="button"
          className="rounded border border-line px-2 py-0.5 hover:bg-surface-raised"
          onClick={() => void useDesignStore.getState().closePublicView(view.id)}
        >
          Close
        </button>
      </span>
    </div>
  );
}
