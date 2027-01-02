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
  it("the repainted houses have their own widths", () => {
    // the drawn width without the ±4 % per tile: HOME_GROW 1.15
    const width = (slot: number, style?: "workshop" | "gateway", kind: "handwerker" | "cottage" | "farmhouse" | "townhouse" | "townhouse2" | "fachwerk" = "handwerker") => {
      const v = Array.from({ length: 200 }, (_, i) => i / 200).find((x) => variantSlot(x) === slot)!;
      return spriteBox(kind, v, style)!.w / (1.15 * (0.96 + v * 0.08));
    };
    expect(width(0)).toBeCloseTo(21, 6);
    expect(width(1)).toBeCloseTo(20.5, 6);
    expect(width(2)).toBeCloseTo(20, 6);
    expect(width(0, "workshop")).toBeCloseTo(21.7, 6);
    expect(width(1, "workshop")).toBeCloseTo(22.6, 6);
    expect(width(2, "workshop")).toBeCloseTo(21, 6);
    expect(width(0, "gateway")).toBeCloseTo(21, 6);
    expect(width(1, "gateway")).toBeCloseTo(20.8, 6);
    expect(width(2, "gateway")).toBeCloseTo(21.7, 6);
    expect(width(0, undefined, "cottage")).toBeCloseTo(18.4, 6);
    expect(width(1, undefined, "cottage")).toBeCloseTo(19.3, 6);
    expect(width(2, undefined, "cottage")).toBeCloseTo(19.3, 6);
    expect(width(0, "gateway", "cottage")).toBeCloseTo(20.5, 6);
    expect(width(1, "gateway", "cottage")).toBeCloseTo(19.8, 6);
    expect(width(2, "gateway", "cottage")).toBeCloseTo(20, 6);
    expect(width(0, "workshop", "cottage")).toBeCloseTo(18.9, 6);
    expect(width(1, "workshop", "cottage")).toBeCloseTo(19, 6);
    expect(width(2, "workshop", "cottage")).toBeCloseTo(19.7, 6);
    expect(width(0, undefined, "farmhouse")).toBeCloseTo(23.6, 6);
    expect(width(1, undefined, "farmhouse")).toBeCloseTo(22.8, 6);
    expect(width(2, undefined, "farmhouse")).toBeCloseTo(23, 6);
    expect(width(0, "workshop", "farmhouse")).toBeCloseTo(22.8, 6);
    expect(width(1, "workshop", "farmhouse")).toBeCloseTo(22.2, 6);
    expect(width(2, "workshop", "farmhouse")).toBeCloseTo(22.8, 6);
    expect(width(0, "gateway", "farmhouse")).toBeCloseTo(23, 6);
    expect(width(1, "gateway", "farmhouse")).toBeCloseTo(22.9, 6);
    expect(width(2, "gateway", "farmhouse")).toBeCloseTo(22.8, 6);
    expect(width(0, undefined, "townhouse")).toBeCloseTo(22.8, 6);
    expect(width(0, "workshop", "townhouse")).toBeCloseTo(22.8, 6);
    expect(width(0, "workshop", "townhouse2")).toBeCloseTo(20.8, 6);
    expect(width(0, undefined, "townhouse2")).toBeCloseTo(22.8, 6);
    expect(width(0, "gateway", "townhouse")).toBeCloseTo(19.1, 6);
    expect(width(0, "gateway", "townhouse2")).toBeCloseTo(22.8, 6);
    for (const style of [undefined, "workshop", "gateway"] as const) expect(width(0, style, "fachwerk")).toBeCloseTo(23.3, 6);
  });
});
