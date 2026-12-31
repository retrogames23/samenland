import { describe, it, expect, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { freezing, troughLook, woodpileFits } from "./seasonal-props";
import { setWeatherPreview, wetness, snowiness, tempNow } from "./weather";
import { snowCoverAt } from "./season";
import { setRealm } from "./time";

// 5.12.2026: at the well the frozen trough stood in the rain (ice by calendar alone), and the firewood stack of the
// house east of the well was painted on top of it. The trough now follows the weather and has three pictures, and the
// stack is left out where it would stand on a way, a square or at the well.
afterEach(() => { setWeatherPreview(null); setRealm("europe"); });
const HOUR = 3600e3, from = Date.parse("2026-11-15T00:00:00Z"), to = Date.parse("2027-03-15T00:00:00Z");

describe("trough at the well follows the weather", () => {
  it("never frozen while rain falls, never frozen in summer; a winter shows all three pictures", () => {
    const seen = new Set<string>(); let rainyWinter = 0;
    for (let t = from; t < to; t += HOUR) {
      const look = troughLook(t); seen.add(look);
      if (wetness(t) > 0) { rainyWinter++; expect(look, new Date(t).toISOString()).toBe("water"); expect(freezing(t)).toBe(false); }
      if (look !== "water") expect(snowiness(t) > 0 || tempNow(t) <= 0, new Date(t).toISOString()).toBe(true);
      if (look === "ice") { expect(snowCoverAt(t)).toBeLessThanOrEqual(0.12); expect(snowiness(t)).toBeLessThanOrEqual(0.3); }
      if (look === "snow") expect(snowCoverAt(t) > 0.12 || snowiness(t) > 0.3).toBe(true);
    }
    expect(rainyWinter).toBeGreaterThan(0);                     // the case of the report exists in this winter
    expect([...seen].sort()).toEqual(["ice", "snow", "water"]);
    for (let t = Date.parse("2026-05-01T00:00:00Z"); t < Date.parse("2026-09-30T00:00:00Z"); t += 3 * HOUR) expect(troughLook(t)).toBe("water");
  });

  it("the same January moment: rain gives water, snowfall gives the snowy trough", () => {
    const t = Date.parse("2027-01-20T10:00:00Z");
    setWeatherPreview("drizzle"); expect(troughLook(t)).toBe("water"); expect(freezing(t)).toBe(false);
    setWeatherPreview("storm"); expect(troughLook(t)).toBe("water");
    setWeatherPreview("snow"); expect(freezing(t)).toBe(true); expect(troughLook(t)).toBe("snow");
  });

  it("the three pictures exist, are the same size, and the well draws one of them all year", () => {
    const size = (f: string) => { const d = readFileSync(`src/assets/sprites/folk/${f}`), i = d.indexOf("VP8X"); return [d.readUIntLE(i + 12, 3) + 1, d.readUIntLE(i + 15, 3) + 1]; };
    const [w0, h0] = size("ice-trough.webp");
    for (const f of ["trough-water.webp", "trough-ice.webp"]) { const [w, h] = size(f); expect(w).toBe(w0); expect(Math.abs(h! - h0!)).toBeLessThanOrEqual(2); }
    const src = readFileSync("src/game/render.ts", "utf8");
    expect(src).toContain(`if (k === "well") { const look = troughLook(now); prop(c, look === "snow" ? "iceTrough" : look === "ice" ? "troughIce" : "troughWater", cx + 6, cy + 3, 5); return; }`);
    expect(src).not.toContain("frost(");
  });
});

describe("firewood stack keeps off ways, squares and the well", () => {
  it("left out where the tile behind the house is a way, a square, the market or the well", () => {
    for (const k of ["path", "street", "avenue", "road", "bridge", "square", "market", "well"]) expect(woodpileFits(k), k).toBe(false);
    for (const k of [undefined, "garden", "field", "pasture", "house", "cottage", "barn", "fence"]) expect(woodpileFits(k), String(k)).toBe(true);
  });
  it("the drawing asks the tile behind (x − 1) before it paints the stack", () => {
    const src = readFileSync("src/game/render.ts", "utf8");
    expect(src).toContain(`hash(x, y, 81) < 0.7 && woodpileFits(structureView(x - 1, y, renderSeeds, renderNow)?.kind)`);
  });
});
