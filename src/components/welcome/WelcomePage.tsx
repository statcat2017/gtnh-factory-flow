"use client";

import {
  Download,
  Factory,
  Library,
  Plus,
  Search,
  ThumbsUp,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { FLUID_ICON_SCALE, ResourceIcon } from "@/components/nei/ResourceIcon";
import { DEFAULT_DATASET_MANIFEST_URL } from "@/lib/datasets";
import { queryRecipeDatasetResources } from "@/lib/datasets/browser-loader";
import type { EntryIcon } from "@/lib/model/types";
import { openLibrary } from "@/lib/library/library-tab";
import { openSidebarTab } from "@/lib/sidebar-tab";
import { APP_VERSION } from "@/lib/version";
import { leaveWelcomeTab, setWelcomeOnStartup, useWelcomeTab } from "@/lib/welcome/welcome-tab";
import { writeWorkspaceView } from "@/lib/workspace-view";
import { UNTITLED_DESIGN_NAME } from "@/lib/designs/design-library";
import { useDesignStore } from "@/store/design-store";
import { useFactoryStore } from "@/store/factory-store";
import { WelcomeBackdrop } from "./WelcomeBackdrop";
import "../chrome/mod-panel.css";

/**
 * The Welcome tab. It COVERS the board (see FactoryPlannerApp) rather than
 * replacing it, over a quiet ASCII backdrop. One short column: the name, the
 * ways to start (new design, shared setups, find a recipe, your library) and
 * own designs. Every pick steps off the tab; the checkbox at the foot
 * turns off showing it on startup. Release notes live on the header's
 * version chip, not here.
 */

const COMMUNITY_TILE_COUNT = 15;
/** How many of the pack's most-used items the backdrop gets to drift. */
const BACKDROP_ICON_COUNT = 60;

/**
 * The most-used items in the loaded pack, as sprite URLs for the backdrop.
 * Empty until the dataset is known; the backdrop runs without them.
 */
function useBackdropIcons(): string[] {
  const manifest = useFactoryStore((state) => state.datasetManifest);
  const manifestUrl = useFactoryStore((state) => state.datasetManifestUrl);
  const versionId = useFactoryStore((state) => state.selectedDatasetVersionId);
  const version = useMemo(
    () => manifest?.versions.find((entry) => entry.id === versionId),
    [manifest?.versions, versionId],
  );
  const [icons, setIcons] = useState<string[]>([]);
  useEffect(() => {
    if (!version) {
      return;
    }
    const controller = new AbortController();
    queryRecipeDatasetResources(
      manifestUrl ?? DEFAULT_DATASET_MANIFEST_URL,
      version,
      { query: "", offset: 0, limit: BACKDROP_ICON_COUNT, kind: "item", sort: "popular" },
      { signal: controller.signal },
    )
      .then((result) => {
        const paths = result.resources
          .map((entry) => entry.iconPath)
          .filter((path): path is string => Boolean(path));
        setIcons(paths);
      })
      .catch(() => {
        // The backdrop is decoration; a failed list leaves it as glyphs.
      });
    return () => controller.abort();
  }, [manifestUrl, version]);
  return icons;
}

export function WelcomePage() {
  const welcome = useWelcomeTab();
  const addDesign = useDesignStore((state) => state.addDesign);
  const backdropIcons = useBackdropIcons();

  return (
    <div className="pn-skin relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-canvas text-fg">
      <WelcomeBackdrop icons={backdropIcons} />
      {/* A dark wash under the words so the backdrop stays a backdrop; the
          edges are left clear so the animation shows through on both sides
          of the column. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 70% at 50% 40%, rgba(16,20,25,0.92) 0%, rgba(16,20,25,0.7) 55%, rgba(16,20,25,0.05) 100%)",
        }}
      />
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[880px] flex-col gap-6 px-6 pb-8 pt-8 compact:px-4 compact:pt-6">
          <header className="flex flex-col items-start gap-3">
            <div className="flex items-baseline gap-3">
              <h1 className="text-[22px] leading-none text-white compact:text-[18px]">
                <span className="text-cyan-300">GTNH</span> Planner
              </h1>
              <span className="border border-line-strong px-1.5 py-0.5 text-[11px] text-fg-muted">
                v{APP_VERSION}
              </span>
            </div>
            <p className="max-w-[600px] text-[13px] leading-relaxed text-fg-subtle">
              Draw a GregTech: New Horizons factory as a flowchart. Every card is a
              real recipe, every wire carries a real rate, and
              the board counts the machines you need.
            </p>
            <div className="mt-1 flex flex-wrap gap-2">
              <PrimaryButton
                icon={Plus}
                onClick={() => {
                  // Step off first: adding a design does not, and the new
                  // tab would otherwise sit under this page unseen.
                  leaveWelcomeTab();
                  // An empty untitled plan already open is the new design: a second one would only sit beside it.
                  const { project } = useFactoryStore.getState();
                  const blank =
                    project.nodes.length === 0 && (project.storages ?? []).length === 0 && (project.annotations ?? []).length === 0;
                  const open = useDesignStore.getState();
                  const current = open.designs.find((design) => design.id === open.activeDesignId);
                  if (blank && current?.name === UNTITLED_DESIGN_NAME && !current.closed) return;
                  void addDesign();
                }}
              >
                New design
              </PrimaryButton>
              <SecondaryButton
                icon={Search}
                onClick={() => {
                  writeWorkspaceView({ leftPanelOpen: true });
                  openSidebarTab("items", { focusSearch: true });
                }}
              >
                Find a recipe
              </SecondaryButton>
              {/* Your own designs live in the library, not on this page. */}
              <SecondaryButton icon={Library} onClick={() => openLibrary()}>
                Your plans
              </SecondaryButton>
            </div>
          </header>

          <footer className="border-t border-line pt-3">
            <label className="flex w-fit cursor-pointer items-center gap-2 text-[12px] text-fg-muted hover:text-fg">
              <input
                type="checkbox"
                checked={welcome.showOnStartup}
                onChange={(event) => setWelcomeOnStartup(event.target.checked)}
                className="h-3.5 w-3.5 accent-cyan-400"
              />
              Open on this tab when I arrive
            </label>
          </footer>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 text-[11px] uppercase text-[#aebccd]">
      {children}
    </h2>
  );
}

function PrimaryButton({
  icon: Icon,
  onClick,
  children,
}: {
  icon: typeof Plus;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2 bg-cyan-400 text-[#062026]"
    >
      <Icon className="h-4 w-4" aria-hidden />
      {children}
    </button>
  );
}

function SecondaryButton({
  icon: Icon,
  onClick,
  children,
}: {
  icon: typeof Plus;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2 border border-line-strong"
    >
      <Icon className="h-4 w-4" aria-hidden />
      {children}
    </button>
  );
}

/** A saved face, drawn oversized so the art fills the box the way tabs do. */
function Face({ icon, size }: { icon: EntryIcon | undefined; size: number }) {
  const drawable = Boolean(icon && (icon.iconPath || icon.iconAtlas || icon.kind === "fluid"));
  return (
    <span
      aria-hidden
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
            icon.kind === "fluid" ? Math.round((size - 8) / FLUID_ICON_SCALE) : (size - 8) * 2
          }
          className="!h-full !w-full"
        />
      ) : (
        <Factory className="h-1/2 w-1/2 text-[#3d4a58]" />
      )}
    </span>
  );
}
