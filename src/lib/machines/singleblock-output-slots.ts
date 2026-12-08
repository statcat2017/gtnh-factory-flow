import { getVoltageTierIndex } from "@/lib/model/tiers";
import type { MachineTier, Recipe, RecipeOutput } from "@/lib/model/types";

type VoltageTier = Exclude<MachineTier, "DEMO">;

/**
 * A GT singleblock rolls only as many recipe outputs as it has output slots
 * (`MTEBasicMachine`: `for (int i = 0; i < mOutputItems.length; i++) rollOutput(..., i)`),
 * so an output past the last slot is never made. The Macerator family's slots come from
 * `LoaderMetaTileEntities.registerMacerator`: LV and MV one, HV two, EV three, IV and up four.
 * An LV or MV Macerator therefore voids every item output after the first.
 */
export function singleblockOutputSlots(
  recipe: Partial<Pick<Recipe, "machineType" | "machineProfile">>,
  tier: VoltageTier,
): number | undefined {
  if (recipe.machineProfile?.kind !== "single") return undefined;
  if (normalize(recipe.machineType ?? "") !== "macerator") return undefined;
  // Voltage ordinals start at ULV = 0, so LV = 1, MV = 2, HV = 3, EV = 4, IV = 5, ...
  return Math.min(4, Math.max(1, getVoltageTierIndex(tier) - 1));
}

/**
 * A singleblock's outputs as it can hold them: item outputs past `limit` are voided (amount 0)
 * but keep their slot, so their ports and wires survive while the rate reads honestly as zero.
 */
export function voidOutputsBeyondSlots(
  outputs: readonly RecipeOutput[],
  limit: number,
): RecipeOutput[] {
  let itemIndex = 0;
  let changed = false;
  const next = outputs.map((output) => {
    if (output.kind !== "item") return output;
    const index = itemIndex;
    itemIndex += 1;
    if (index < limit) return output;
    changed = true;
    return { ...output, amount: 0 };
  });
  return changed ? next : (outputs as RecipeOutput[]);
}

function normalize(machineType: string): string {
  return machineType
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
