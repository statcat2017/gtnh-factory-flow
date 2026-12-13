import { APP_VERSION } from "@/lib/version";

/**
 * The site as one page of markdown for language-model crawlers (the llms.txt
 * convention), which run no JavaScript and so see the planner as an empty
 * page.
 */
export const revalidate = 3600;

export function GET() {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://gtnh.statcat.co.uk";

  const lines = [
    "# GTNH Planner",
    "",
    "> Free browser-based factory planner and recipe calculator for GregTech: New Horizons (GTNH), the Minecraft expert modpack. Draw production chains on an interactive flowchart, balance machine ratios, and compute EU/t power draw and throughput. No account and no install needed.",
    "",
    "Key facts:",
    "",
    "- Carries full recipe data for GTNH 2.9, exported from the game itself (NEI/RecEx), including multiblock machines, ore dictionary alternatives, and programmed circuit settings.",
    "- Models GregTech mechanics faithfully: voltage tiers and overclocking, parallel processing on multiblocks, heat bonuses on the Electric Blast Furnace family, machine-specific speed and power coefficients.",
    "- A solver computes steady-state flow for the whole factory at once: what every machine produces and consumes per second, where the bottleneck is, and how full each machine runs.",
    "- Plans save in the browser and export as plan-code links and JSON. Opening a plan-code link loads the full plan, editable, with nothing to sign up for.",
    "- The planner is a client-side application. Pages carry little static HTML.",
    `- Version ${APP_VERSION} as of this file; ${base}/api/version reports what is live.`,
    "",
    "## Start here",
    "",
    `- [The planner](${base}/): the app itself. Everything happens on one page.`,
    `- [Sitemap](${base}/sitemap.xml).`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
