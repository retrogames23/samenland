import { describe, it, expect, beforeAll } from "vitest";
import { arrivalsOf, newcomerHomes } from "./moving-family";
import { householdsOf } from "./households";
import { movesOf } from "./wander";
import { townOf } from "./people";
import { chronicle } from "./chronicle";
import type { Seed } from "./world";
import { setRealm } from "./time";

// Tavern, 28.11.2026 (Molly Thies · Sellenthin, Beorn · Kühlgrund): "Familie Stegemann ist aus Kühlgrund gekommen" —
// "In meiner Liste stehen sie allerdings nicht". The new town's roll never listed newcomers: every household took its
// name from its own house tile. Now the family takes over a house in the new town on arrival, under the name its
// wagon carried (the name both chronicles report).
const DAY = 864e5,
  H = 3.6e6;
const c0 = Date.parse("2026-01-01T08:00:00Z"),
  now = c0 + 330 * DAY;
const mk = (id: string, x: number, y: number, created: number, roads: Seed["roads"]) =>
  ({
    id,
    name: id,
    owner: id,
    x,
    y,
    hue: 0,
    realm: "europe",
    user_id: `u-${id}`,
    created_at: new Date(created).toISOString(),
    roads,
    bought: [],
  }) as Seed;

describe("a family that moved in is listed in its new town", () => {
  beforeAll(() => setRealm("europe"));
  // an old town and a young one, linked early: families move toward the more attractive end
  const A = mk("kuehlgrund", 420, 300, c0, [{ target: "sellenthin", at: c0 + 100 * DAY }]);
  const B = mk("sellenthin", 448, 304, c0 + 90 * DAY, [
    { target: "kuehlgrund", at: c0 + 100 * DAY },
  ]);
  const W = [A, B];
  const ground = (s: Seed, at: number) =>
    householdsOf(s, W, at)
      .filter((h) => !h.unit)
      .map((h) => h.home);
  const claims = (s: Seed, at: number) => newcomerHomes(s, W, at, ground(s, at));
  const headsAt = (s: Seed, at: number) =>
    new Map(
      townOf(s, W, at)
        .people.filter((p) => p.role === "head")
        .map((p) => [`${p.home[0]},${p.home[1]}`, p.last] as const),
    );

  it("arrivals are exactly the chronicle's moves into the town, with the same names", () => {
    let n = 0;
    for (const s of W) {
      const arr = arrivalsOf(s, W, now).map((a) => a.w);
      const moved = movesOf(s, W, 0, now).filter((w) => w.to.id === s.id);
      expect(arr.map((w) => `${w.sd}:${w.name}`).sort()).toEqual(
        moved.map((w) => `${w.sd}:${w.name}`).sort(),
      );
      n += arr.length;
      for (const w of arr.slice(-1)) {
        const ev = chronicle(s, W, w.t1 - H, w.t1 + H).events.filter((e) => e.code === "moved");
        expect(ev.some((e) => e.code === "moved" && e.name === w.name && !e.away)).toBe(true);
      }
    }
    expect(n).toBeGreaterThanOrEqual(3);
  });

  it("from the moment the wagon arrives the family is in the roll, under the wagon's name", () => {
    let n = 0;
    for (const s of W)
      for (const { w } of arrivalsOf(s, W, now)) {
        const before = [...claims(s, w.t1 - 60000).values()].some((c) => c.sd === w.sd);
        expect(before, "not before it arrives").toBe(false);
        for (const at of [w.t1 + 60000, w.t1 + 3 * DAY, now]) {
          const hit = [...claims(s, at)].find(([, c]) => c.sd === w.sd);
          expect(hit, `Familie ${w.name} at +${Math.round((at - w.t1) / DAY)} d`).toBeDefined();
          // (a head who marries later may take the spouse's name: the family is found by any member's name or maiden name)
          const fam = townOf(s, W, at).people.filter(
            (p) => `${p.home[0]},${p.home[1]}` === hit![0],
          );
          expect(
            fam.some((p) => p.last === w.name || p.maiden === w.name),
            `Familie ${w.name} lives at ${hit![0]}`,
          ).toBe(true);
        }
        n++;
      }
    expect(n).toBeGreaterThanOrEqual(3);
  });

  it("a family stays in its house: the same one a week, a month and two months earlier", () => {
    let same = 0,
      moved = 0;
    for (const s of W)
      for (const [k, w] of claims(s, now))
        for (const d of [7, 30, 60]) {
          const at = now - d * DAY;
          if (at <= w.t1) continue;
          const then = [...claims(s, at)].find(([, c]) => c.sd === w.sd)?.[0];
          if (then === k) same++;
          else moved++;
        }
    // (in these bare test towns only the innermost 32 houses are occupied, so the young, fast-growing one reshuffles
    // its core now and then; a family then lives one house further)
    expect(same).toBeGreaterThanOrEqual(8);
    expect(moved).toBeLessThanOrEqual(1);
  });

  it("one house per family, and only those houses carry a wagon's name by this rule", () => {
    for (const s of W) {
      const map = claims(s, now),
        arr = arrivalsOf(s, W, now);
      expect(map.size).toBe(Math.min(arr.length, ground(s, now).length));
      expect(new Set([...map.values()].map((w) => w.sd)).size).toBe(map.size);
    }
  });

  it("names only: households and their sizes are what households.ts says", () => {
    for (const s of W) {
      const hh = householdsOf(s, W, now);
      const heads = townOf(s, W, now).people.filter((p) => p.role === "head");
      expect(heads.length).toBe(hh.length);
    }
  });
});
