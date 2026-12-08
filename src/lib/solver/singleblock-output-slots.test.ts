import { describe, expect, it } from "vitest";
import { PROJECT_SCHEMA_VERSION, type FactoryProject, type Recipe, type RecipeOutput } from "@/lib/model/types";
import { closeBoundaries } from "./close-boundaries";
import { getRuntimeCalculationOutputs } from "./runtime-calculation";
import { calculateThroughput } from "./throughput";
import { singleblockOutputSlots } from "@/lib/machines/singleblock-output-slots";

/**
 * #192: an LV/MV Macerator holds one output slot, so GT rolls only the first item output
 * (`MTEBasicMachine` rolls `mOutputItems.length` outputs) and voids the rest. The planner
 * billed every chanced byproduct, which made ore-processing lines look twice as productive.
 */
const fourOutputs: RecipeOutput[] = [
  { kind: "item", id: "crushed", amount: 2 },
  { kind: "item", id: "iron_tiny", amount: 1, chance: 0.05 },
  { kind: "item", id: "stone_dust", amount: 1, chance: 0.5 },
  { kind: "item", id: "nickel_tiny", amount: 1, chance: 0.1 },
];

function macerator(overrides: Partial<Recipe> = {}): Recipe {
  return {
    id: "mac",
    name: "Macerate Iron Ore",
    machineType: "Macerator",
    minimumTier: "LV",
    maximumTier: "UMV",
    availableTiers: ["LV", "MV", "HV", "EV", "IV", "LuV", "ZPM", "UV"],
    durationTicks: 20,
    eut: 8,
    inputs: [{ kind: "item", id: "ore", amount: 1 }],
    outputs: fourOutputs,
    machineProfile: { machineType: "Macerator", minimumTier: "LV", kind: "single" },
    ...overrides,
  };
}

function buildProject(recipe: Recipe, overclockTier: string): FactoryProject {
  return closeBoundaries({
    schemaVersion: PROJECT_SCHEMA_VERSION,
    id: "macerator-output-slots",
    name: "Macerator output slots",
    fuelProfiles: [],
    recipes: [recipe],
    edges: [],
    nodes: [
      {
        id: "mac",
        recipeId: "mac",
        machineCount: 1,
        parallel: 1,
        enabled: true,
        overclockTier,
        position: { x: 0, y: 0 },
      },
    ],
  });
}

describe("singleblock output slots", () => {
  it("maps the Macerator family's slots by tier", () => {
    const at = (tier: string) => singleblockOutputSlots(macerator(), tier as never);
    expect(at("LV")).toBe(1);
    expect(at("MV")).toBe(1);
    expect(at("HV")).toBe(2);
    expect(at("EV")).toBe(3);
    expect(at("IV")).toBe(4);
    expect(at("LuV")).toBe(4);
  });

  it("never applies to a multiblock or a different machine family", () => {
    const multiblock = macerator({
      machineProfile: { machineType: "Macerator", minimumTier: "LV", kind: "multiblock" },
    });
    expect(singleblockOutputSlots(multiblock, "LV")).toBeUndefined();
    expect(singleblockOutputSlots(macerator({ machineType: "Steam Macerator" }), "LV")).toBeUndefined();
  });
});

describe("a Macerator's billed outputs", () => {
  // Overclocking raises the operation rate, so the test asks only which outputs are made.
  const made = (project: FactoryProject, id: string) =>
    (calculateThroughput(project).nodes.mac!.outputs[`item:${id}`]?.amountPerSecond ?? 0) > 0;

  it("only makes the first output at LV and MV", () => {
    for (const tier of ["LV", "MV"]) {
      const project = buildProject(macerator(), tier);
      expect(made(project, "crushed")).toBe(true);
      expect(made(project, "iron_tiny")).toBe(false);
      expect(made(project, "stone_dust")).toBe(false);
      expect(made(project, "nickel_tiny")).toBe(false);
    }
  });

  it("makes the first two at HV and all four at IV", () => {
    const hv = buildProject(macerator(), "HV");
    expect(made(hv, "crushed")).toBe(true);
    expect(made(hv, "iron_tiny")).toBe(true);
    expect(made(hv, "stone_dust")).toBe(false);

    const iv = buildProject(macerator(), "IV");
    expect(made(iv, "stone_dust")).toBe(true);
    expect(made(iv, "nickel_tiny")).toBe(true);
  });

  it("keeps every output on the Industrial Macerator multiblock", () => {
    const recipe = macerator({
      machineHandlers: [
        {
          id: "industrial-macerator",
          label: "Industrial Macerator",
          machineType: "Macerator",
          minimumTier: "LV",
          kind: "multiblock",
        },
      ],
    });
    const project = buildProject(recipe, "LV");
    project.nodes[0]!.machineHandlerId = "industrial-macerator";
    expect(made(project, "stone_dust")).toBe(true);
    expect(made(project, "nickel_tiny")).toBe(true);
  });

  it("applies the same limit to the oracle's runtime outputs", () => {
    const recipe = macerator({
      runtimeCalculation: {
        sourceKind: "gregtech-overclock-calculator",
        status: "computed",
        oracleEligible: true,
        variants: [
          {
            id: "lv",
            durationTicks: 20,
            eut: 8,
            parallel: 1,
            outputs: fourOutputs.map(({ kind, id, amount, chance }) => ({ kind, id, amount, chance })),
          },
        ],
      },
    });
    const node = { machineHandlerId: "macerator", overclockTier: "LV", machineConfigTiers: {} };
    const outputs = getRuntimeCalculationOutputs(recipe, node)!;
    expect(outputs.map((output) => output.amount)).toEqual([2, 0, 0, 0]);
  });
});
