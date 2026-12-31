// Apple trees in the gardens: painted and named by one rule, never behind a house, never on a garden whose beds are not drawn.
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { appleTreeOn } from "./apple-tree";
import { FLAT, gardenUnderFlank, structureAt, type Seed } from "./world";
import { setRealm } from "./time";

const now = Date.parse("2026-07-20T11:00:00Z");
const town = (x: number, y: number, days: number) => ({ id: `${x}`, name: "T", owner: "t", x, y, hue: 20, created_at: new Date(now - days * 864e5).toISOString(), user_id: null, realm: "europe", bought: [] }) as unknown as Seed;
beforeAll(() => setRealm("europe"));

describe("apple trees in the gardens", () => {
  it("stand only in finished gardens with nothing tall in front, and in every village of the sample", () => {
    for (const s of [town(300, 310, 60), town(300, 310, 200), town(300, 310, 900), town(420, 300, 120)]) {
      let gardens = 0, trees = 0;
      for (let y = s.y - 20; y <= s.y + 20; y++) for (let x = s.x - 20; x <= s.x + 20; x++) {
        const st = structureAt(x, y, [s], now); if (st?.kind === "garden") gardens++;
        const foot = appleTreeOn(x, y, [s], now); if (!foot) continue;
        // the trunk stands on a side that has no garden behind it
        expect(structureAt(x - (foot[0] < 0 ? 1 : 0), y - (foot[0] < 0 ? 0 : 1), [s], now)?.kind).not.toBe("garden");
        trees++;
        expect(st?.kind).toBe("garden"); expect(st?.build).toBeUndefined();
        expect(gardenUnderFlank(x, y, [s], now)).toBe(false);
        for (const [i, j] of [[1, 0], [0, 1], [1, 1]] as const) { const f = structureAt(x + i, y + j, [s], now); expect(!f || FLAT.has(f.kind)).toBe(true); }
      }
      expect(trees).toBeGreaterThan(0); expect(trees).toBeLessThan(gardens);
    }
  });
  it("picture and card ask the same question", () => {
    expect(readFileSync("src/game/render.ts", "utf8")).toContain('k === "garden" ? appleTreeOn(x, y, renderSeeds, now) : null');
    expect(readFileSync("src/components/Game.tsx", "utf8")).toContain("placeLore(lang, ins.kind, ins.seed, !!appleTreeOn(ins.x, ins.y, seeds, clock()))");
  });
});
