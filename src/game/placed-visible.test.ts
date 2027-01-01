// A building the player bought and placed must be visible (player report 12/2026: a woodcutters' camp "sometimes seen,
// sometimes not" while its "show" button stayed). Three ways scenery could cover such a building are closed here.
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { canPlaceSpecial, structureAt, isPlacedSite, placedBehind, pondTiles, specialSites, terrain, buildable, isWater, MAP, type Seed } from "./world";
import { setRealm } from "./time";

const H = 3600e3, born = Date.parse("2026-06-01T08:00:00Z"), now = born + 900 * H;
const mk = (x: number, y: number, bought: unknown[] = [], extra: Partial<Seed> = {}) => ({ id: "t", name: "t", owner: "t", x, y, hue: 0, created_at: new Date(born).toISOString(), user_id: "u", realm: "europe", bought, ...extra }) as unknown as Seed;
beforeAll(() => setRealm("europe"));

describe("wild trees in front of a placed building", () => {
  // village 201,202: the tile 192,209 is grass with forest on the three tiles in front of it (south)
  const [sx, sy] = [201, 202], [cx, cy] = [192, 209];
  const clean = mk(sx, sy), s = mk(sx, sy, [{ item: "woodcamp", at: born + 100 * H, x: cx, y: cy }]);
  it("the premise: a camp may be placed there, and forest stands on the tiles in front of it", () => {
    expect(canPlaceSpecial("woodcamp", cx, cy, clean, [clean], now)).toBeNull();
    expect([[1, 0], [0, 1], [1, 1]].map(([i, j]) => terrain(cx + i!, cy + j!))).toEqual(["forest", "forest", "forest"]);
    expect(structureAt(cx, cy, [s], now)?.kind).toBe("woodcamp");
  });
  it("the three tiles directly in front of the placed building are kept free of wild trees, others are not", () => {
    for (const [i, j] of [[1, 0], [0, 1], [1, 1]] as const) expect(placedBehind(cx + i, cy + j, [s], now), `${i},${j}`).toBe(true);
    for (const [i, j] of [[2, 0], [0, 2], [2, 2], [-1, 0], [0, -1], [-1, -1], [1, -1], [-1, 1]] as const) expect(placedBehind(cx + i, cy + j, [s], now), `${i},${j}`).toBe(false);
    // without the camp nothing is kept free
    for (const [i, j] of [[1, 0], [0, 1], [1, 1]] as const) expect(placedBehind(cx + i, cy + j, [clean], now)).toBe(false);
  });
  it("only what the village bought counts: its own houses, barns and fields do not clear the forest", () => {
    let grown = 0, flat = 0;
    for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) {
      const st = structureAt(sx + i, sy + j, [clean], now); if (!st) continue;
      expect(isPlacedSite(st, sx + i, sy + j)).toBe(false);
      if (st.kind === "field" || st.kind === "path") flat++; else grown++;
    }
    expect(grown).toBeGreaterThan(10); expect(flat).toBeGreaterThan(5);
    expect(isPlacedSite(structureAt(cx, cy, [s], now), cx, cy)).toBe(true);
    expect(isPlacedSite(null, cx, cy)).toBe(false);
  });
  it("while it is still being built the site is kept free as well, and after a move the old tile is released", () => {
    const early = born + 100 * H + 60e3, st = structureAt(cx, cy, [s], early);
    expect(st?.build).toBeLessThan(1);
    expect(placedBehind(cx + 1, cy, [s], early)).toBe(true);
    const moved = mk(sx, sy, [{ item: "woodcamp", at: born + 100 * H, x: cx, y: cy }], { moves: [{ item: "woodcamp", x: sx + 4, y: sy + 3, at: now - 200 * H }] } as Partial<Seed>);
    expect(structureAt(cx, cy, [moved], now)?.kind).not.toBe("woodcamp");
    expect(placedBehind(cx + 1, cy, [moved], now)).toBe(false);
  });
});

describe("the carp pond of a dry-land fishery", () => {
  // find an inland hut tile and the tile its pond is dug on
  const find = () => {
    for (let sy = 150; sy < 900; sy += 13) for (let sx = 150; sx < 900; sx += 17) {
      if (!buildable(terrain(sx, sy))) continue;
      const base = mk(sx, sy);
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const x = sx + dx, y = sy + dy; let wet = false;
        for (let b = -3; b <= 3 && !wet; b++) for (let a = -3; a <= 3; a++) if (isWater(terrain(x + a, y + b))) { wet = true; break; }
        if (wet || canPlaceSpecial("fisher", x, y, base, [base], now) !== null) continue;
        const f = mk(sx, sy, [{ item: "fisher", at: born + 50 * H, x, y }]);
        const ponds = [...pondTiles([f])]; if (ponds.length !== 1) continue;
        const px = ponds[0]! % MAP, py = Math.floor(ponds[0]! / MAP);
        if (canPlaceSpecial("woodcamp", px, py, f, [f], now) === null) return { sx, sy, x, y, px, py };
      }
    }
    throw new Error("no fixture");
  };
  const F = find();
  it("the premise: a building may be placed on the very tile where the pond lies", () => {
    expect(Math.abs(F.px - F.x) + Math.abs(F.py - F.y)).toBe(1);
  });
  it("is never dug where one of the village's bought buildings stands: it lies on another side of the hut, or not at all", () => {
    const both = mk(F.sx, F.sy, [{ item: "fisher", at: born + 50 * H, x: F.x, y: F.y }, { item: "woodcamp", at: born + 100 * H, x: F.px, y: F.py }]);
    const ponds = pondTiles([both]);
    expect(ponds.has(F.py * MAP + F.px)).toBe(false);
    for (const k of ponds) { expect(specialSites(both).has(k)).toBe(false); expect(Math.abs((k % MAP) - F.x) + Math.abs(Math.floor(k / MAP) - F.y)).toBe(1); }
    expect(structureAt(F.px, F.py, [both], now)?.kind).toBe("woodcamp");
  });
  it("once that building is moved away the pond is back on its tile", () => {
    const moved = mk(F.sx, F.sy, [{ item: "fisher", at: born + 50 * H, x: F.x, y: F.y }, { item: "woodcamp", at: born + 100 * H, x: F.px, y: F.py }], { moves: [{ item: "woodcamp", x: F.sx - 5, y: F.sy + 5, at: now - 100 * H }] } as Partial<Seed>);
    expect(pondTiles([moved]).has(F.py * MAP + F.px)).toBe(true);
  });
  it("a village without such a clash keeps its pond where it was", () => {
    const f = mk(F.sx, F.sy, [{ item: "fisher", at: born + 50 * H, x: F.x, y: F.y }]);
    expect([...pondTiles([f])]).toEqual([F.py * MAP + F.px]);
  });
});

describe("renderer wiring (source)", () => {
  const src = readFileSync("src/game/render.ts", "utf8");
  it("both places that draw wild trees near a village ask the same rule, live and baked", () => {
    expect(src).toContain("const treeFree = (x: number, y: number, seeds: Seed[], now: number) => !roofInFront(x, y, seeds, now) && !placedBehind(x, y, seeds, now) && !hutClearing(x, y);");
    expect(src.match(/natureAt\([^;]*treeFree\(x, y, seeds, now\)/g)).toHaveLength(2);
    expect(src).not.toContain("!roofInFront(x, y, seeds, now), false");
  });
  it("the woodcutters' camp has a light of its own at night: its kiln glows", () => {
    expect(src).toMatch(/woodcamp: \{ cw: 480, smoke: \[[^\n]*\], glow: \[\[\d+, \d+, \d+\]\] \},/);
    expect(src).toContain("for (const [u, v, r] of vents.glow ?? [])");
  });
  it("a planted rare tree keeps its tile against what the village grows, but never hides a placed building", () => {
    expect(src).toContain("return isPlantedRare(plantedNow, x, y) && !isPlacedSite(st, x, y) ? null : st;");
  });
});
