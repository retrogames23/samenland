import { describe, it, expect } from "vitest";
import { VARIANT_KINDS, VARIANT_COUNT, spriteBox, variantSlot, variantPaintingCount } from "./building-sprites";

describe("house variants", () => {
  it("farmhouse, cottage, craftsman and merchant houses get three paintings per style", () => {
    expect([...VARIANT_KINDS]).toEqual(["farmhouse", "cottage", "handwerker", "patrician"]);
    expect(VARIANT_COUNT).toBe(3);
    for (const kind of VARIANT_KINDS) for (const style of ["grain", "workshop", "gateway"] as const) {
      expect(variantPaintingCount(kind, style), `${style} ${kind}`).toBe(3);
    }
  });
  it("tiles spread over all three slots", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 200; i++) seen.add(variantSlot(i / 200));
    expect([...seen].sort()).toEqual([0, 1, 2]);
  });
  it("only the repainted craftsman's houses of the plains and hills have their own widths; the others keep the width of the kind", () => {
    // the drawn width without the ±4 % per tile: HOME_GROW 1.15
    const width = (slot: number, style?: "workshop" | "gateway") => {
      const v = Array.from({ length: 200 }, (_, i) => i / 200).find((x) => variantSlot(x) === slot)!;
      return spriteBox("handwerker", v, style)!.w / (1.15 * (0.96 + v * 0.08));
    };
    expect(width(0)).toBeCloseTo(25, 6);
    expect(width(1)).toBeCloseTo(23.5, 6);
    expect(width(2)).toBeCloseTo(22.5, 6);
    expect(width(0, "workshop")).toBeCloseTo(21.7, 6);
    expect(width(1, "workshop")).toBeCloseTo(22.6, 6);
    expect(width(2, "workshop")).toBeCloseTo(21, 6);
    for (const slot of [0, 1, 2]) expect(width(slot, "gateway"), `gateway ${slot}`).toBeCloseTo(21, 6);
  });
});
