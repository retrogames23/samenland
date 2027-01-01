import { readFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { HUT_CELL, hutClearing, hutNear, hutOf, hutsIn, hutSolid, type Hut } from "./huts";
import { HUT_UI } from "./lang/forest-hut";
import { wayText } from "./lang/wayside-again";
import { LANGS } from "./i18n";
import { setRealm } from "./time";
import { MAP, terrain, type Seed } from "./world";
import { vignetteOf, wayNext, wayStart, type WayMemory } from "./wayside";

const NOW = Date.parse("2027-01-02T12:00:00Z"), DAY = 864e5, NONE: Seed[] = [], mem = (o: Partial<WayMemory> = {}): WayMemory => ({ last: 0, met: {}, ...o });
const all = () => hutsIn(0, 0, MAP - 1, MAP - 1, NONE, NOW);
const village = (x: number, y: number) => ({ id: `s${x}:${y}`, x, y, realm: "europe", name: "A", owner: "B", hue: 1, user_id: "u", created_at: new Date(NOW - 30 * DAY).toISOString(), bought: [] }) as unknown as Seed;
afterAll(() => setRealm("europe"));

describe("forest huts", () => {
  it("every map has some, rare and deep in the woods, always on the same places", () => {
    for (const r of ["europe", "europe-5", "us-west", "us-east", "asia"] as const) {
      setRealm(r as "europe"); const huts = all();
      expect(huts.length, r).toBeGreaterThan(30); expect(huts.length, r).toBeLessThan(130);
      for (const h of huts) for (const [a, b] of [[0, 0], [2, 2], [-2, 2], [2, -2], [-2, -2]] as const) expect(terrain(h.x + a, h.y + b), r).toBe("forest");
      setRealm("asia"); setRealm(r as "europe"); expect(all()).toEqual(huts);
    }
    setRealm("europe");
  });
  it("gives way to a village and its roads", () => {
    const h = all()[0]!, at = (s: Seed[]) => hutsIn(h.x, h.y, h.x, h.y, s, NOW).length;
    expect(at(NONE)).toBe(1); expect(at([village(h.x + 3, h.y)])).toBe(0); expect(at([village(h.x + 300, h.y)])).toBe(1);
    expect(hutSolid(h.x, h.y, NONE, NOW)).toBe(true); expect(hutSolid(h.x + 1, h.y, NONE, NOW)).toBe(false); expect(hutSolid(h.x, h.y, [village(h.x + 3, h.y)], NOW)).toBe(false);
  });
  it("has a small clearing, which ends inside its own cell", () => {
    const h = all()[0]!;
    expect(hutClearing(h.x, h.y) && hutClearing(h.x + 2, h.y + 2) && hutClearing(h.x - 1, h.y)).toBe(true); expect(hutClearing(h.x + 3, h.y)).toBe(false);
    expect(hutOf(-1, 0)).toBeNull(); expect(hutOf(Math.floor(MAP / HUT_CELL), 0)).toBeNull();
  });
  it("tells its story once in 14 days, each hut for itself and without the pause after a figure", () => {
    const [a, b] = all() as [Hut, Hut], w = hutNear(a.x + 2, a.y, NOW, mem({ last: NOW }), NONE)!;
    expect(w).toMatchObject({ key: "huette", x: a.x, y: a.y, place: `${a.x}:${a.y}` });
    const met = mem({ met: { [`huette:${w.place}`]: NOW - 13 * DAY }, said: { [`huette:${w.place}`]: "zu" } });
    expect(hutNear(a.x + 2, a.y, NOW, met, NONE)).toBeNull(); expect(hutNear(a.x + 2, a.y, NOW + 2 * DAY, met, NONE)).not.toBeNull();
    const other = hutNear(b.x + 2, b.y, NOW, met, NONE)!;
    expect(wayStart("huette", met, w.place)).toBe("r1"); expect(wayStart("huette", met, other.place)).toBe("start");
    expect(hutNear(a.x + 40, a.y + 40, NOW, mem(), NONE)?.place).not.toBe(w.place);
  });
  it("every way through the scene ends at the door, and no trace is offered twice", () => {
    const ends = new Set<string>(); let ways = 0;
    const go = (node: string, path: string[]) => { const n = wayNext("huette", node, path); if (!n.length) { ends.add(node); ways++; } for (const k of n) { expect(path).not.toContain(k); go(k, [...path, k]); } };
    go("start", []); expect(ends).toEqual(new Set(["zu", "offen"])); expect(ways).toBeGreaterThan(20);
  });
  it("shows the room only to those who are inside, and has its own words in all eight languages", () => {
    expect(["start", "klopfen", "zu", "r1", "r2a"].map((n) => vignetteOf("huette", n))).toEqual(Array(5).fill("hut"));
    expect(["rein", "haken", "egal"].map((n) => vignetteOf("huette", n))).toEqual(Array(3).fill("hutInside"));
    for (const l of LANGS) expect(HUT_UI[l].near && HUT_UI[l].far && HUT_UI[l].leave && wayText(l, "huette").title, l).toBeTruthy();
  });
  it("is drawn, and its clearing kept free of trees", () => {
    const src = readFileSync("src/game/render.ts", "utf8");
    expect(src).toContain("for (const h of hutsIn("); expect(src).toContain("&& !hutClearing(x, y);");
  });
});
