// A patrician house is painted as a long building; its back stood in the beds of the garden behind it
// (player report 12/2026). The beds of such a garden are not drawn; nothing else changes.
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { structureAt, gardenUnderFlank, DEEP_HOUSES, type Seed } from "./world";
import { setRealm } from "./time";

const now = Date.parse("2026-07-20T11:00:00Z"), [sx, sy] = [300, 310];
// an unowned town of 900 days: old enough for a patrician core
const s = { id: "t", name: "T", owner: "t", x: sx, y: sy, hue: 20, created_at: new Date(now - 900 * 864e5).toISOString(), user_id: null, realm: "europe", bought: [] } as unknown as Seed;
const at = (x: number, y: number) => structureAt(x, y, [s], now)?.kind;
beforeAll(() => setRealm("europe"));

describe("garden beds behind a patrician house", () => {
  const tiles: [number, number][] = [];
  for (let j = -16; j <= 16; j++) for (let i = -16; i <= 16; i++) tiles.push([sx + i, sy + j]);
  it("the premise: this town has patrician houses with a garden right behind them", () => {
    expect(at(297, 299)).toBe("patrician"); expect(at(296, 299)).toBe("garden");
    expect(at(303, 304)).toBe("patrician"); expect(at(303, 303)).not.toBe("garden");
  });
  it("exactly the gardens on the two tiles behind a patrician house are marked — no other tile", () => {
    let marked = 0, gardens = 0;
    for (const [x, y] of tiles) {
      const want = at(x, y) === "garden" && (at(x + 1, y) === "patrician" || at(x, y + 1) === "patrician");
      expect(gardenUnderFlank(x, y, [s], now), `${x},${y}`).toBe(want);
      if (at(x, y) === "garden") gardens++; if (want) marked++;
    }
    expect(marked).toBeGreaterThan(3);
    // most gardens of the town keep their beds
    expect(marked).toBeLessThan(gardens / 2);
    expect(gardenUnderFlank(296, 299, [s], now)).toBe(true);
  });
  it("gardens in front of or beside the house keep their beds, and other houses do not clear any", () => {
    for (const [x, y] of tiles) if (at(x, y) === "patrician") for (const [i, j] of [[1, 0], [0, 1], [1, 1], [-1, -1]] as const)
      if (at(x + i, y + j) === "garden" && at(x + i + 1, y + j) !== "patrician" && at(x + i, y + j + 1) !== "patrician") expect(gardenUnderFlank(x + i, y + j, [s], now)).toBe(false);
    expect([...DEEP_HOUSES]).toEqual(["patrician"]);
  });
  it("the map itself is unchanged: the tile is still a garden (display only)", () => {
    expect(at(296, 299)).toBe("garden");
    const src = readFileSync("src/game/render.ts", "utf8");
    expect(src).toContain('if (st?.kind === "garden" && gardenUnderFlank(x, y, renderSeeds, renderNow)) return null;');
  });
});
