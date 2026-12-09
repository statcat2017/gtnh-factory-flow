"use client";

import {
  ArrowBigUp,
  Link2,
  Pencil,
  LoaderCircle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { computeCommunityPlanStats } from "@/lib/community/plan-stats";
import { useDesignStore } from "@/store/design-store";
import { useFactoryStore } from "@/store/factory-store";
import { ScreenshotButton } from "@/components/export/ScreenshotButton";
import { CopyPlanButton } from "@/components/export/CopyPlanButton";
import { EntryIconSlot, IconPicker, iconSuggestionsFromStats } from "@/components/IconPicker";
import { formatRelativeDate } from "@/components/shelf-cards";
import { LiveFaces, LiveStatusChip } from "@/components/live/LiveFaces";
import { isLiveConfigured } from "@/lib/live/live-config";

/**
 * The plan bar: a slim row above the board with the plan's icon, name and
 * blurb. Everything edits YOUR copy in place: the icon is a button, the name
 * is an inline field (it is the tab's name, which every save stamps over the
 * plan, so this IS a tab rename), and the blurb sits behind the chevron.
 */

const OPEN_STORAGE_KEY = "gtnh-factory-flow.plan-card-open.v1";

/** The header-family square button the bar is made of. */
const BAR_BUTTON =
  "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-line-strong bg-surface text-fg-subtle hover:bg-surface-raised disabled:cursor-not-allowed disabled:border-line disabled:bg-surface-sunken disabled:text-fg-muted";

export function PlanIdentityDrawer() {
  const project = useFactoryStore((state) => state.project);
  const lastResult = useFactoryStore((state) => state.lastResult);
  const setProjectIdentity = useFactoryStore((state) => state.setProjectIdentity);

  // Closed until the browser says otherwise. Read in an effect rather than in
  // the initializer so the server-rendered bar matches the first client paint.
  const [isOpen, setOpen] = useState(false);
  useEffect(() => {
    try {
      setOpen(window.localStorage.getItem(OPEN_STORAGE_KEY) === "1");
    } catch {
      // Blocked storage just means the blurb starts folded every visit.
    }
  }, []);
  const toggleOpen = () => {
    setOpen((open) => {
      try {
        window.localStorage.setItem(OPEN_STORAGE_KEY, open ? "0" : "1");
      } catch {
        // Same: the toggle still works for the session.
      }
      return !open;
    });
  };

  // The name is the design tab's name, committed as a tab rename - once, on
  // blur or Enter, never per keystroke. An emptied field snaps back.
  const activeDesignId = useDesignStore((state) => state.activeDesignId);
  const renameDesign = useDesignStore((state) => state.renameDesign);
  const [nameDraft, setNameDraft] = useState<string>();
  const commitName = () => {
    const next = nameDraft?.trim();
    setNameDraft(undefined);
    if (next && next !== project.name && activeDesignId) {
      void renameDesign(activeDesignId, next);
    }
  };
  const [isPickingIcon, setPickingIcon] = useState(false);

  // The blurb commits on a short debounce (plus blur), not per keystroke:
  // everything subscribed to the project re-renders per commit, and typing
  // deserves better than a board-wide render per letter.
  const [descriptionDraft, setDescriptionDraft] = useState<string>();
  const descriptionTimer = useRef<number | undefined>(undefined);
  const commitDescription = (value: string) => {
    window.clearTimeout(descriptionTimer.current);
    setProjectIdentity({ description: value });
    setDescriptionDraft(undefined);
  };
  useEffect(() => () => window.clearTimeout(descriptionTimer.current), []);

  const stats = useMemo(
    () => computeCommunityPlanStats(project, lastResult),
    [project, lastResult],
  );

  const live = isLiveConfigured();

  return (
    // min-w-0 matters: the board column's grid sizes its one track to its
    // items, and a bar whose min-content is the full meta text would widen
    // the whole column under the inspector. The bar takes the width the
    // board gets, never the other way round.
    <section
      data-help-anchor="plan-card"
      className="plan-summary min-w-0 shrink-0 border-b border-line bg-surface"
    >
      <div className="flex h-[29px] min-w-0 items-center gap-2 px-2">
        <EntryIconSlot
          icon={project.icon}
          editable
          onEdit={() => setPickingIcon(true)}
          className="!h-6 !w-6 shrink-0 border border-line-strong bg-surface-sunken"
        />
        <button type="button" onClick={toggleOpen} aria-expanded={isOpen}
          aria-label="Edit plan details" className="plan-summary-name group flex h-6 min-w-0 max-w-[35%] shrink items-center gap-1.5 rounded px-1 text-left font-semibold text-fg hover:bg-surface-raised">
          <span className="truncate">{nameDraft ?? project.name}</span>
          <Pencil aria-hidden className="h-3 w-3 shrink-0 text-fg-muted opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
        </button>
        <button type="button" onClick={toggleOpen} aria-expanded={isOpen}
          aria-label={isOpen ? "Fold the plan description away" : "Open the plan description"}
          className="plan-summary-description flex h-6 min-w-0 flex-1 items-center rounded px-2 text-left text-xs text-fg-muted hover:bg-surface-raised hover:text-fg">
          <span className="block w-full overflow-hidden whitespace-nowrap text-xs" style={{ maskImage: "linear-gradient(to right, black calc(100% - 12px), transparent)" }}>
            {(descriptionDraft ?? project.description)?.trim() || "Add description…"}
          </span>
        </button>
        {live ? (
          <>
            <LiveStatusChip />
            <LiveFaces />
          </>
        ) : null}
        <ScreenshotButton />
        <CopyPlanButton />
      </div>

      {isOpen ? (
        <div className="plan-summary-details grid gap-2 border-t border-line p-3">
          <label className="grid gap-1 text-xs text-fg-muted">Name
        <input
          value={nameDraft ?? project.name}
          onChange={(event) => setNameDraft(event.target.value)}
          onBlur={commitName}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
          maxLength={80}
          aria-label="Plan name"
          title="Plan name"

          className="h-8 w-full min-w-0 rounded border border-line bg-surface-sunken px-1.5 text-sm font-medium text-fg outline-none hover:border-line focus:border-line-strong focus:bg-surface-sunken"
        />
          </label>
          <label className="grid gap-1 text-xs text-fg-muted">Description
          <textarea
            value={descriptionDraft ?? project.description ?? ""}
            onChange={(event) => {
              const value = event.target.value;
              setDescriptionDraft(value);
              window.clearTimeout(descriptionTimer.current);
              descriptionTimer.current = window.setTimeout(() => commitDescription(value), 400);
            }}
            onBlur={(event) => commitDescription(event.target.value)}
            maxLength={2000}
            rows={2}
            placeholder="What does it make? Any setup notes? Sharing posts this with the plan."
            aria-label="Plan description"
            className="w-full resize-y rounded border border-line-strong bg-surface-sunken px-2 py-1.5 text-xs"
          />
          </label>
        </div>
      ) : null}

      {isPickingIcon ? (
        <IconPicker
          title="Pick this plan's icon"
          suggestions={iconSuggestionsFromStats(stats.needs, stats.outputs)}
          onPick={(picked) => {
            setProjectIdentity({ icon: picked });
            setPickingIcon(false);
          }}
          onClear={
            project.icon
              ? () => {
                  setProjectIdentity({ icon: null });
                  setPickingIcon(false);
                }
              : undefined
          }
          onClose={() => setPickingIcon(false)}
        />
      ) : null}
    </section>
  );
}
