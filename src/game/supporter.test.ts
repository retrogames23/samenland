import { describe, expect, it } from "vitest";
import { allowed, allowedSet, openRewards, tierOf } from "./supporter";

describe("supporter rewards", () => {
  it("3 € unlocks only 3-euro rewards", () => {
    expect(allowed("support_3", "vane")).toBe(true);
    expect(allowed("support_3", "statue")).toBe(false);
  });
  it("5 € unlocks 5-euro and 3-euro rewards", () => {
    expect(allowed("support_5", "statue")).toBe(true);
    expect(allowed("support_5", "seal")).toBe(true);
  });
  it("unknown rewards are never allowed", () => expect(allowed("support_10", "dragon")).toBe(false));
  it("already granted rewards are no longer selectable", () => {
    expect(openRewards(["statue", "seal"])).not.toContain("statue");
    expect(openRewards(["statue", "seal"])).toHaveLength(7);
  });
  it("the village dog needs the 10 euro tier", () => { expect(tierOf("dog")).toBe(10); expect(allowed("support_5", "dog")).toBe(false); expect(allowed("support_10", "dog")).toBe(true); });
  it("tiers are 3 and 5 euro", () => { expect(tierOf("linden")).toBe(5); expect(tierOf("lanterns")).toBe(3); });
  it("10 € unlocks up to two 5-euro rewards", () => {
    expect(allowedSet("support_10", ["statue", "linden"])).toBe(true);
    expect(allowedSet("support_10", ["statue", "linden", "fountain"])).toBe(false);
    expect(allowedSet("support_10", ["statue", "statue"])).toBe(false);
  });
  it("5 € and 3 € unlock only one reward", () => {
    expect(allowedSet("support_5", ["statue", "seal"])).toBe(false);
    expect(allowedSet("support_3", ["seal"])).toBe(true);
  });
});

describe("supporter decoration placement", () => {
  it("decorations may stand on open farmland and squares, never on houses or ways", async () => {
    const { DECOR_GROUND } = await import("./supporter");
    for (const k of ["field", "garden", "pasture", "fence", "square"]) expect(DECOR_GROUND.has(k)).toBe(true);
    for (const k of ["cottage", "farmhouse", "path", "street", "road"]) expect(DECOR_GROUND.has(k)).toBe(false);
  });
});
