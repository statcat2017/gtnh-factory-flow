"use client";

import "./chrome.css";

import { useRef, useState } from "react";
import { useDeviceSettings } from "@/lib/device-settings";
import { leaveLibrary } from "@/lib/library/library-tab";
import type { RateUnit } from "@/lib/model/rate-unit";
import { tipAttrs } from "@/components/flow/clean/interaction";
import { useDesignStore } from "@/store/design-store";
import { useFactoryStore } from "@/store/factory-store";
import { arrangeLabel, getBoardCommands, pressArrange, useArrangeState } from "./board-commands";
import { BarKey, useBarFit } from "./bar-parts";
import { ChromeMenu, chromeAnchorOf, type ChromeAnchor } from "./ChromeMenu";
import { PixelBolt, PixelIcon } from "./pixel-icons";

/** The rate unit key's four clocks, in the mod's order. */
const RATE_ORDER: RateUnit[] = ["tick", "second", "minute", "hour"];
const RATE_LABEL: Record<string, string> = { tick: "/t", second: "/s", minute: "/min", hour: "/hr", eu: "/s" };

/** This strip has fewer keys than the top bar: it tightens at its own width (its own px); its two groups wrap by themselves. */
const STRIP_FIT = { tightBelow: 390, foldedBelow: 0 } as const;

/**
 * The board's toolbar, along the top of the board between the overview and the items list: what edits or views the
 * board, in the mod's order (Non-recipe, undo and redo, Arrange and Fit, the rate unit, EU/t, Avg), the same keys and
 * words as the game's. Its right group drops to a second row when the board is too narrow for both. A task board has no cards to edit: its
 * strip carries the board's title and New task instead.
 */
export function BoardToolbar() {
  const ref = useRef<HTMLElement | null>(null);
  const fit = useBarFit(ref, STRIP_FIT);
  return (
    <header ref={ref} className="mb mb-strip" data-board-toolbar="" data-fit={fit}>
      <BoardKeys tight={fit !== "roomy"} />
    </header>
  );
}


function BoardKeys({ tight }: { tight: boolean }) {
  const canUndo = useFactoryStore((state) => state.undoHistory.length > 0);
  const canRedo = useFactoryStore((state) => state.redoHistory.length > 0);
  const undo = useFactoryStore((state) => state.undo);
  const redo = useFactoryStore((state) => state.redo);
  const rateUnit = useFactoryStore((state) => state.rateUnit);
  const setRateUnit = useFactoryStore((state) => state.setRateUnit);
  const powerDisplayUnit = useFactoryStore((state) => state.powerDisplayUnit);
  const setPowerDisplayUnit = useFactoryStore((state) => state.setPowerDisplayUnit);
  const { scrollChangesValues } = useDeviceSettings();
  const powerMenuOpen = useFactoryStore((state) => state.powerMenuOpen);
  const openPowerMenu = useFactoryStore((state) => state.openPowerMenu);
  const closePowerMenu = useFactoryStore((state) => state.closePowerMenu);
  const isReadOnly = useFactoryStore((state) => state.isReadOnly);
  const arrange = useArrangeState();
  const hasGroups = useFactoryStore((state) => (state.project.pockets?.length ?? 0) > 0);
  // A plan with groups asks how to treat them; one without arranges at once.
  const [arrangeMenu, setArrangeMenu] = useState<ChromeAnchor | undefined>(undefined);

  const rateIndex = Math.max(0, RATE_ORDER.indexOf(rateUnit === "eu" ? "second" : rateUnit));
  const stepRate = (step: number) => {
    const next = RATE_ORDER[(rateIndex + step + RATE_ORDER.length) % RATE_ORDER.length];
    setRateUnit(next);
  };

  const isAmps = powerDisplayUnit !== "eu";
  // The mod's Amps: every card counts in its own machine's tier.
  const togglePower = () => setPowerDisplayUnit(isAmps ? "eu" : "amps");

  return (
    <>
      <div className="mb-group mb-group-left">
      <BarKey
        id="nonrecipe"
        glyph="bolt"
        width={tight ? undefined : 78}
        ariaLabel="Non-recipe machines"
        tip="Non-recipe machines: generators, turbines, boilers, reactors"
        open={powerMenuOpen}
        off={isReadOnly}
        onClick={() => {
          // The key opens the picker and closes it again.
          if (powerMenuOpen) closePowerMenu();
          else {
            leaveLibrary();
            openPowerMenu();
          }
        }}
        menuAnchor
      >
        <PixelBolt className="mb-bolt" />
        {tight ? null : "Non-recipe"}
      </BarKey>
      <BarKey
        id="undo"
        gap
        icon
        off={!canUndo || isReadOnly}
        ariaLabel="Undo"
        tip="Undo (Ctrl+Z)"
        onClick={() => undo()}
      >
        <PixelIcon name="undo" />
      </BarKey>
      <BarKey
        id="redo"
        icon
        off={!canRedo || isReadOnly}
        ariaLabel="Redo"
        tip="Redo (Ctrl+Shift+Z or Ctrl+Y)"
        onClick={() => redo()}
      >
        <PixelIcon name="undo" mirror />
      </BarKey>
      </div>
      <div className="mb-group mb-group-right">
      <BarKey
        id="arrange"
        label={arrangeLabel(arrange)}
        width={arrange.running ? 90 : undefined}
        tip="Auto-arrange the plan (press again to stop)"
        off={isReadOnly}
        open={arrangeMenu !== undefined}
        menuAnchor={hasGroups}
        onClick={(event) => {
          if (arrange.running || !hasGroups) {
            pressArrange();
          } else if (arrangeMenu) {
            setArrangeMenu(undefined);
          } else {
            setArrangeMenu(chromeAnchorOf(event.currentTarget));
          }
        }}
      />
      {arrangeMenu ? (
        <ChromeMenu
          anchor={arrangeMenu}
          label="Arrange"
          minWidth={110}
          entries={[
            {
              label: "Keep groups",
              tip: "Each group moves as one block. What is inside a group stays where it is.",
              onSelect: () => pressArrange(),
            },
            {
              label: "Ungroup all",
              tip: "Takes every group apart, then arranges all the cards. Undo brings the groups back.",
              onSelect: () => pressArrange({ ungroup: true }),
            },
          ]}
          onClose={() => setArrangeMenu(undefined)}
        />
      ) : null}
      <BarKey id="fit" label="Fit" width={24} tip="Zoom to fit the whole plan" onClick={() => getBoardCommands()?.fit()} />
      <BarKey
        id="rate"
        gap
        label={RATE_LABEL[rateUnit] ?? "/s"}
        width={32}
        tip="Rate unit: per tick, second, minute or hour"
        onClick={() => stepRate(1)}
        onContext={() => stepRate(-1)}
        onWheel={scrollChangesValues ? stepRate : undefined}
      />
      <BarKey
        id="power"
        label={isAmps ? "Amps" : "EU/t"}
        width={36}
        tip="Show power as EU/t, or as amps at each machine's tier"
        onClick={togglePower}
        onContext={togglePower}
        onWheel={scrollChangesValues ? togglePower : undefined}
      />
      <BarKey
        id="annotate"
        gap
        icon
        off={isReadOnly}
        ariaLabel="Annotations"
        tip="Add a sticky note, box or arrow, or change the background"
        menuAnchor
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          getBoardCommands()?.openBoardMenu?.({ x: rect.left, y: rect.bottom + 2 });
        }}
      >
        <PixelIcon name="pencil" />
      </BarKey>
      </div>
    </>
  );
}
