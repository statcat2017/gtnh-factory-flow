"use client";

import "./chrome.css";
import "./library.css";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { openDesigns, type DesignSummary } from "@/lib/designs/design-library";
import { readDesign } from "@/lib/designs/design-storage";
import { copyPlanCode } from "./share-actions";
import { agoText, lastOpenOf } from "@/lib/library/last-open";
import { leaveLibrary, setLibraryView, useLibraryTab } from "@/lib/library/library-tab";
import { leaveWelcomeTab } from "@/lib/welcome/welcome-tab";
import { playBoardSound } from "@/lib/board-sounds";
import { ChromeMenu, chromeAnchorOf, MENU_ANCHOR_ATTR, type ChromeAnchor, type MenuEntry } from "./ChromeMenu";
import { LayoutGrid } from "lucide-react";
import type { EntryIcon } from "@/lib/model/types";
import { FLUID_ICON_SCALE, ResourceIcon } from "@/components/nei/ResourceIcon";
import { useDesignStore } from "@/store/design-store";
import { useFactoryStore } from "@/store/factory-store";
import { tipAttrs } from "@/components/flow/clean/interaction";
import { ChecklistIcon } from "./pixel-icons";

/**
 * The Library (the mod's LibraryView): a header with My plans (every plan kept, the most
 * recently open first, after a tile for a new one), its search and a close key; the shelf
 * below. It takes the board's place and closes back onto it.
 */
export function ModLibrary() {
  const library = useLibraryTab();
  const designs = useDesignStore((state) => state.designs);
  const [mineQuery, setMineQuery] = useState("");

  // Esc closes the library (a text field keeps its own Esc).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const active = document.activeElement;
      if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) return;
      if (document.querySelector("[data-mod-menu], [data-mod-settings], [data-mod-screenshot]")) return;
      leaveLibrary();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="ml mx" data-mod-library="">
      <div className="ml-head">
        <ShelfTab label="MY PLANS" count={String(designs.length)} on={true} onClick={() => setLibraryView({ kind: "all" })} />
        <input
          className="ml-search"
          style={{ width: 240 }}
          placeholder="Find a plan"
          aria-label="Find a plan"
          value={mineQuery}
          onChange={(event) => setMineQuery(event.target.value)}
        />
        <span className="mb-grow" />
        <div
          className="mb-key ml-close"
          role="button"
          aria-label="Close the panel"
          onClick={() => {
            playBoardSound("tick");
            leaveLibrary();
          }}
          {...tipAttrs({ id: "lib|close", title: "Back to the board" })}
        >
          x
        </div>
      </div>
      <div className="ml-body">
        <MyPlans query={mineQuery} />
      </div>
    </div>
  );
}

function ShelfTab({ label, count, on, onClick }: { label: string; count: string; on: boolean; onClick: () => void }) {
  return (
    <div className="ml-tab" role="tab" aria-selected={on} data-on={on ? "" : undefined} onClick={onClick}>
      <span>{label}</span>
      <i>{count}</i>
    </div>
  );
}

function DropKey({ label, open, tip, onOpen }: { label: string; open: boolean; tip: string; onOpen: (anchor: ChromeAnchor) => void }) {
  return (
    <div
      className="mb-key ml-drop"
      role="button"
      data-open={open ? "" : undefined}
      {...{ [MENU_ANCHOR_ATTR]: "" }}
      onClick={(event) => {
        playBoardSound("tick");
        onOpen(chromeAnchorOf(event.currentTarget));
      }}
      {...tipAttrs({ id: `lib|${label}`, title: tip })}
    >
      {label}
      <svg width="5" height="3" viewBox="0 0 5 3" shapeRendering="crispEdges" aria-hidden fill="currentColor">
        <path d="M0 0h5v1h-5zM1 1h3v1h-3zM2 2h1v1h-1z" />
      </svg>
    </div>
  );
}

// ---- My plans --------------------------------------------------------------

function MyPlans({ query }: { query: string }) {
  const everyDesign = useDesignStore((state) => state.designs);
  const allDesigns = everyDesign;
  const activeDesignId = useDesignStore((state) => state.activeDesignId);
  const addDesign = useDesignStore((state) => state.addDesign);
  const switchToDesign = useDesignStore((state) => state.switchToDesign);
  const renameDesign = useDesignStore((state) => state.renameDesign);
  const removeDesign = useDesignStore((state) => state.removeDesign);
  const copyDesign = useDesignStore((state) => state.copyDesign);
  const toggleFavorite = useDesignStore((state) => state.toggleFavorite);
  const moveDesignToFolder = useDesignStore((state) => state.moveDesignToFolder);
  const createFolder = useDesignStore((state) => state.createFolder);
  const folders = useDesignStore((state) => state.folders);
  const [menu, setMenu] = useState<{ kind: "tile" | "delete" | "move"; id: string; name: string; anchor: ChromeAnchor }>();
  const [renaming, setRenaming] = useState<string>();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const needle = query.trim().toLowerCase();
  const shown = useMemo(() => {
    const open = new Set(openDesigns(allDesigns).map((design) => design.id));
    return allDesigns
      .filter((design) => !needle || design.name.toLowerCase().includes(needle))
      .map((design) => ({ design, open: open.has(design.id), at: lastOpenOf(design.id, design.updatedAt) }))
      .sort((a, b) => b.at - a.at);
  }, [allDesigns, needle]);

  const open = async (id: string) => {
    leaveWelcomeTab();
    await switchToDesign(id);
  };

  const copyCode = async (id: string) => {
    try {
      const project = id === activeDesignId ? useFactoryStore.getState().project : (await readDesign(id))?.project;
      if (!project) return;
      await copyPlanCode(project);
    } catch (error) {
      console.error(error);
    }
  };

  const entries = (m: NonNullable<typeof menu>): MenuEntry[] => {
    if (m.kind === "delete") {
      return [
        { label: "Delete it", tone: "red", onSelect: () => void removeDesign(m.id) },
        { label: "Keep it", onSelect: () => undefined },
      ];
    }
    // Options live on a visible key so touch reaches them; the context menu
    // opens the same rows.
    if (m.kind === "move") {
      const design = allDesigns.find((entry) => entry.id === m.id);
      return [
        { label: "No folder", current: design?.folderId === undefined, onSelect: () => void moveDesignToFolder(m.id, undefined) },
        ...folders.map((folder) => ({
          label: folder.name,
          current: design?.folderId === folder.id,
          onSelect: () => void moveDesignToFolder(m.id, folder.id),
        })),
        {
          label: "New folder...",
          onSelect: () => {
            const name = window.prompt("Name the folder");
            if (!name) {
              return;
            }
            void (async () => {
              const folder = await createFolder(name);
              await moveDesignToFolder(m.id, folder.id);
            })();
          },
        },
      ];
    }
    const design = allDesigns.find((entry) => entry.id === m.id);
    return [
      { label: "Open", onSelect: () => void open(m.id) },
      { label: "Rename", onSelect: () => setRenaming(m.id) },
      { label: "Duplicate", detail: "a copy in My plans", onSelect: () => void copyDesign(m.id) },
      { label: design?.favorite ? "Unfavourite" : "Favourite", onSelect: () => void toggleFavorite(m.id) },
      { label: "Move to folder...", onSelect: () => setMenu({ kind: "move", id: m.id, name: m.name, anchor: m.anchor }) },
      { label: "Copy plan code", detail: "to paste or share", onSelect: () => void copyCode(m.id) },
      {
        label: "Delete plan",
        tone: "red",
        onSelect: () => setMenu({ kind: "delete", id: m.id, name: m.name, anchor: m.anchor }),
      },
    ];
  };

  return (
    <div className="ml-grid" data-my-plans="">
      <div
        className="ml-tile ml-new"
        role="button"
        onClick={() => {
          playBoardSound("tick");
          leaveWelcomeTab();
          void addDesign();
        }}
      >
        + New plan
      </div>
      {shown.map(({ design, open: isOpen, at }) => (
        <PlanTile
          key={design.id}
          design={design}
          showing={design.id === activeDesignId}
          open={isOpen}
          when={agoText(at, now)}
          renaming={renaming === design.id}
          onOpen={() => void open(design.id)}
          onMenu={(anchor) => setMenu({ kind: "tile", id: design.id, name: design.name, anchor })}
          onRename={(name) => {
            setRenaming(undefined);
            if (name && name !== design.name) void renameDesign(design.id, name);
          }}
        />
      ))}
      {menu ? (
        <ChromeMenu
          anchor={menu.anchor}
          entries={entries(menu)}
          label={`Plan options for ${menu.name}`}
          title={menu.kind === "delete" ? `Delete '${menu.name}' for good?` : undefined}
          minWidth={menu.kind === "delete" ? 150 : 190}
          onClose={() => setMenu(undefined)}
        />
      ) : null}
    </div>
  );
}

function PlanTile({
  design,
  showing,
  open,
  when,
  renaming,
  onOpen,
  onMenu,
  onRename,
}: {
  design: DesignSummary;
  showing: boolean;
  open: boolean;
  when: string;
  renaming: boolean;
  onOpen: () => void;
  onMenu: (anchor: ChromeAnchor) => void;
  onRename: (name: string) => void;
}) {
  const cards = design.stats ? Math.max(0, design.stats.cards - (design.stats.drawers ?? 0)) : undefined;
  const drawers = design.stats?.drawers;
  const tasks = design.stats?.tasks ?? 0;
  const size = design.taskBoard
    ? `${tasks} ${tasks === 1 ? "task" : "tasks"}`
    : cards === undefined
      ? undefined
      : `${cards} ${cards === 1 ? "card" : "cards"}${drawers === undefined ? "" : ` · ${drawers} ${drawers === 1 ? "drawer" : "drawers"}`}`;
  const drawable = Boolean(design.icon && (design.icon.iconPath || design.icon.iconAtlas || design.icon.kind === "fluid"));
  return (
    <div
      className="ml-tile"
      role="button"
      data-tasks={design.taskBoard ? "" : undefined}
      data-showing={showing ? "" : undefined}
      data-fav={design.favorite ? "" : undefined}
      onClick={() => !renaming && onOpen()}
      onContextMenu={(event) => {
        event.preventDefault();
        const rect = event.currentTarget.getBoundingClientRect();
        onMenu({ left: rect.left + 8, top: rect.top, bottom: rect.top + 20 });
      }}
      {...tipAttrs({
        id: `lib|plan:${design.id}`,
        title: design.name,
        sub: showing ? "On the board now" : "Click to open it",
        actions: [
          { input: "left", label: "Open" },
          { input: "right", label: "More" },
        ],
      })}
    >
      <span
        role="button"
        tabIndex={0}
        className="ml-tile-more"
        aria-label={`Plan options for ${design.name}`}
        onClick={(event) => {
          event.stopPropagation();
          onMenu(optionsAnchor(event.currentTarget));
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") {
            return;
          }
          event.preventDefault();
          onMenu(optionsAnchor(event.currentTarget));
        }}
        {...tipAttrs({ id: `lib|plan:${design.id}|more`, title: "Plan options" })}
      >
        ...
      </span>
      <span className="ml-face">
        {drawable ? <Face icon={design.icon} size={24} /> : <span className="ml-noface" />}
      </span>
      {open ? <span className="ml-chip" data-showing={showing ? "" : undefined}>{showing ? "SHOWING" : "OPEN"}</span> : null}
      {renaming ? (
        <TileRename initial={design.name} onDone={onRename} />
      ) : (
        <span className="ml-name">
          {design.favorite ? <span className="ml-fav" aria-hidden>★</span> : null}
          {design.taskBoard ? <ChecklistIcon className="ml-tasks" /> : null}
          {design.name}
        </span>
      )}
      {size ? <span className="ml-size">{size}</span> : null}
      <span className="ml-when">last open {when}</span>
    </div>
  );
}

function TileRename({ initial, onDone }: { initial: string; onDone: (name: string) => void }) {
  const [value, setValue] = useState(initial);
  const doneRef = useRef(false);
  const finish = (commit: boolean) => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone(commit ? value.trim() : "");
  };
  return (
    <input
      autoFocus
      className="ml-rename"
      aria-label="Plan name"
      value={value}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setValue(event.target.value)}
      onClick={(event) => event.stopPropagation()}
      onBlur={() => finish(true)}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") finish(true);
        if (event.key === "Escape") finish(false);
      }}
    />
  );
}

/** The saved face, drawn oversized so the art fills the box the way tabs do. No box behind it. */
export function Face({ icon, size }: { icon: EntryIcon | undefined; size: number }) {
  const drawable = Boolean(icon && (icon.iconPath || icon.iconAtlas || icon.kind === "fluid"));
  return (
    <span
      aria-hidden
      // The sprite drop shadow the board's pickers give their items.
      className="flex shrink-0 items-center justify-center overflow-hidden"
      style={{ width: size, height: size }}
    >
      {drawable && icon ? (
        <ResourceIcon
          resource={{
            id: icon.resourceId,
            kind: icon.kind,
            amount: 1,
            displayName: icon.displayName,
            iconPath: icon.iconPath,
            iconAtlas: icon.iconAtlas,
            dominantColor: icon.dominantColor,
          }}
          bare
          tooltip={false}
          showAmount={false}
          iconPixelSize={
            icon.kind === "fluid" ? Math.round((size - 6) / FLUID_ICON_SCALE) : (size - 6) * 2
          }
          className="!h-full !w-full"
        />
      ) : (
        <LayoutGrid className="h-1/2 w-1/2 text-[#3d4a58]" />
      )}
    </span>
  );
}

/** Where the tile's options menu hangs: just under the key that opened it. */
function optionsAnchor(element: Element): ChromeAnchor {
  const rect = element.getBoundingClientRect();
  return { left: rect.left + 8, top: rect.top, bottom: rect.top + 20 };
}
