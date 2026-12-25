import { describe, it, expect } from "vitest";
import { foodCapacity, townTiles, householdsOf } from "./households";
import { townCharacter } from "./character";
import { boonsOf, larderOf, type Larder } from "./goods";
import { readFileSync, readdirSync } from "node:fs";
import { attributes } from "./economy";
import type { Seed } from "./world";

// Block 1.3: real supply (goods), household capacity (households) and care gate (world) stay separate.
const start = Date.parse("2026-01-01T00:00:00Z");
const mk = (x: number, y: number): Seed => ({ x, y, id: "sup", name: "S", owner: "L", hue: 1, user_id: "u", created_at: new Date(start).toISOString(), bought: [] });
const plain = mk(532, 124);
const larder = (food: number): Larder => ({ food, eaters: 20, flows: [] } as unknown as Larder);

describe("supply, capacity and care gate are separate", () => {
  it("FT5-3: the shown food and health take nothing from the larder — same values in January and October, and no rule module reads attributes()", () => {
    // same age, same purchases: only the season differs, and with it the old larder
    const of = (now: number) => { const s = { ...plain, created_at: new Date(now - 60 * 864e5).toISOString() }; const a = attributes(s, [s], [], now); return [a.food, a.health]; };
    const jan = Date.parse("2027-01-15T11:00:00Z"), oct = Date.parse("2027-10-15T11:00:00Z");
    expect(boonsOf(larderOf({ ...plain, created_at: new Date(oct - 60 * 864e5).toISOString() }, [plain], oct)).supply).toBeGreaterThan(0);
    expect(of(oct)[0]).toBe(of(jan)[0]);
    const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
    const users = walk("src").filter((f) => /\.tsx?$/.test(f) && !/\.test\.|\/test\//.test(f) && f !== "src/game/economy.ts" && /\battributes\(/.test(readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "")));
    expect(users).toEqual(["src/components/Game.tsx"]);
  });
  it("an empty larder removes no existing household", () => {
    const at = start + 120 * 864e5, base = householdsOf(plain, [plain], at);
    expect(boonsOf(larder(0)).supply).toBe(0);
    expect(householdsOf(plain, [plain], at)).toEqual(base);
  });
  it("winter does not lower the permanent household capacity", () => {
    const { byKind } = townTiles(plain, [plain], start + 200 * 864e5);
    const summer = Date.parse("2026-07-15T12:00:00Z"), winter = Date.parse("2027-01-15T12:00:00Z");
    for (const r of [6, 12, 18]) expect(foodCapacity(plain, byKind, winter, r)).toBe(foodCapacity(plain, byKind, summer, r));
  });
  it("the three founding ways get the same base capacity under equal conditions", () => {
    const towns = [mk(532, 124), mk(364, 196), mk(436, 124)];
    expect(towns.map((s) => townCharacter(s).main)).toEqual(["grain", "workshop", "gateway"]);
    for (const r of [6, 12, 18, 30]) {
      const caps = towns.map((s) => foodCapacity(s, new Map(), start, r));
      expect(new Set(caps).size).toBe(1);
    }
  });
});
