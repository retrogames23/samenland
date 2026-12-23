// A supporter decoration is a paid thank-you: it should stand wherever the ground within 14 tiles allows, and be findable
// (player report 12/2026, Entenhausen: "I bought a village linden and cannot find it").
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { structureAt, terrain, buildable, MAP, type Seed } from "./world";
import { DECOR_GROUND, TILE_DECOR, decorMap, decorSpot, seatTile, type RewardKey } from "./supporter";
import { decorOn, setSupportOwned } from "./render";
import { setRealm } from "./time";

const now = Date.parse("2026-12-22T09:00:00Z"), DAY = 864e5;
const villages: Seed[] = [];
beforeAll(() => {
  setRealm("europe-2");
  let r = 5; const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let v = 0; villages.length < 60; v++) {
    const x = 150 + Math.floor(rnd() * 700), y = 150 + Math.floor(rnd() * 700); if (!buildable(terrain(x, y))) continue;
    const id = `${Math.floor(rnd() * 4e9).toString(16).padStart(8, "0")}-0000-4000-8000-${String(v).padStart(12, "0")}`;
    villages.push({ id, name: "t", owner: "t", x, y, hue: 0, created_at: new Date(now - 100 * DAY).toISOString(), user_id: v % 2 ? null : "u", realm: "europe-2", bought: [] } as unknown as Seed);
  }
});
afterAll(() => { setSupportOwned(new Map()); setRealm("europe"); });
const own = (s: Seed, ...k: RewardKey[]) => new Map([[s.id, new Set<string>(k)]]);
const dist = (s: Seed, [x, y]: [number, number]) => { const [a, b] = seatTile(s); return Math.max(Math.abs(x - a), Math.abs(y - b)); };

describe("supporter decorations find a place in ordinary villages", () => {
  it("the linden stands in each of 60 villages; where the ring round the seat is full, further out on own or open ground", () => {
    let far = 0;
    for (const s of villages) {
      const at = decorSpot(s.id, "linden", [s], own(s, "linden"), now, MAP);
      expect(at, `${s.x},${s.y}`).not.toBeNull();
      const [x, y] = at!, st = structureAt(x, y, [s], now);
      expect(buildable(terrain(x, y))).toBe(true); expect(!st || DECOR_GROUND.has(st.kind)).toBe(true);
      expect(decorMap([s], own(s, "linden"), now, MAP).get(y * MAP + x)).toBe("linden");
      if (dist(s, at!) > 4) { far++; expect(terrain(x, y)).not.toBe("forest"); }
    }
    expect(far).toBeGreaterThan(3); // these had no linden at all before
  });
  it("all six decorations together each get a tile of their own", () => {
    for (const s of villages.slice(0, 30)) {
      const m = decorMap([s], own(s, ...TILE_DECOR), now, MAP);
      expect([...m.values()].sort(), `${s.x},${s.y}`).toEqual([...TILE_DECOR].sort());
    }
  });
});
describe("a decoration can be found", () => {
  it("its tile names it, the tile beside it does not", () => {
    const s = villages[0]!, o = own(s, "linden"); setSupportOwned(o);
    const [x, y] = decorSpot(s.id, "linden", [s], o, now, MAP)!;
    const st = structureAt(x, y, [s], now);
    expect(decorOn(x, y, [s], now)).toBe(st?.build === undefined ? "linden" : null);
    expect(decorOn(x + 1, y, [s], now)).toBeNull();
    setSupportOwned(new Map()); expect(decorOn(x, y, [s], now)).toBeNull();
  });
  it("the supporter window offers the way there, and only for owned rewards that stand on a tile (source)", () => {
    const box = readFileSync("src/components/SupportBox.tsx", "utf8");
    expect(box).toContain("show = has ? placeOf?.(r.key) : undefined");
    expect(box).toContain("disabled={has && !show}");
    expect(decorSpot(villages[0]!.id, "seal", [villages[0]!], own(villages[0]!, "seal"), now, MAP)).toBeNull();
  });
});
