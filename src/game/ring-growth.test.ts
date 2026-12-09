import { describe, it, expect, beforeAll } from "vitest";
import {
  canPlaceSpecial,
  structureAt,
  ringLocked,
  specialSites,
  RING_SINCE,
  RING_YIELDS,
  FOOT2_RING_BACK,
  FOOT2_BACK,
  MAP,
  type Seed,
} from "./world";
import { householdsOf } from "./households";
import { setRealm } from "./time";

// Gebbingen (europe, 6.12.2026): "Über Nacht wurde ein Handwerkerhaus in meinen Beginenhof hineingebaut."
// The placement rule (big-back-ring.test.ts) kept the tiles behind a 2×2 ensemble free only at the moment of building;
// the village grew on afterwards. From RING_SINCE those tiles carry a garden instead of village houses.
const DAY = 864e5,
  MIN = 6e4;
const born = RING_SINCE - 200 * DAY,
  placed = born + 40 * DAY;
const before = RING_SINCE - 2 * MIN,
  after = RING_SINCE + 2 * MIN;
const mk = (id: string, x: number, y: number, bought: Seed["bought"] = []) =>
  ({
    id,
    name: id,
    owner: id,
    x,
    y,
    hue: 0,
    realm: "europe",
    user_id: `u-${id}`,
    created_at: new Date(born).toISOString(),
    roads: [],
    bought,
  }) as Seed;
const VILLAGES: [number, number][] = [
  [300, 280],
  [337, 333],
  [374, 386],
  [411, 439],
];
const FOUR = [
  ["beginen", "beginenhof"],
  ["university1", "university"],
  ["orangery1", "orangery"],
  ["cathedral1", "factory"],
] as const;

type Case = { s: Seed; x: number; y: number };
/** Every spot where the ensemble may be built on day 40, thinned to keep the test quick. */
function cases(item: string, step = 5): Case[] {
  const out: Case[] = [];
  VILLAGES.forEach(([vx, vy], v) => {
    const base = mk(`v${v}`, vx, vy);
    let n = 0;
    for (let dy = -9; dy <= 9; dy++)
      for (let dx = -9; dx <= 9; dx++) {
        const x = vx + dx,
          y = vy + dy;
        if (canPlaceSpecial(item, x, y, base, [base], placed) !== null) continue;
        if (n++ % step) continue;
        out.push({ s: mk(`v${v}`, vx, vy, [{ item, at: placed, x, y }]), x, y });
      }
  });
  return out;
}
const kindAt = (c: Case, i: number, j: number, now: number) =>
  structureAt(c.x + i, c.y + j, [c.s], now)?.kind ?? null;

describe("the tiles behind a 2×2 ensemble stay free of village houses as the village grows", () => {
  beforeAll(() => setRealm("europe"));

  it("the report is real: before RING_SINCE houses did grow there after the building was placed", () => {
    let grown = 0;
    for (const c of cases("beginen")) {
      // free when it was built (placement rule) …
      for (const [i, j] of FOOT2_RING_BACK)
        expect(RING_YIELDS.has(kindAt(c, i, j, placed + MIN) as never), "free at placement").toBe(
          false,
        );
      // … but not 160 days later
      if (FOOT2_RING_BACK.some(([i, j]) => RING_YIELDS.has(kindAt(c, i, j, before) as never)))
        grown++;
    }
    expect(grown).toBeGreaterThan(5);
  });

  it("from RING_SINCE nothing of the village fabric stands there; a garden took its place", () => {
    const all = cases("beginen");
    expect(all.length).toBeGreaterThan(30);
    let gardens = 0;
    for (const c of all)
      for (const [i, j] of FOOT2_RING_BACK) {
        const was = kindAt(c, i, j, before),
          is = kindAt(c, i, j, after);
        expect(RING_YIELDS.has(is as never), `${c.s.id} ${c.x},${c.y} ring ${i},${j}: ${is}`).toBe(
          false,
        );
        if (was && RING_YIELDS.has(was)) {
          expect(is).toBe("garden");
          gardens++;
        }
        // everything else on those tiles is exactly what it was (paths, fields, landmarks, nothing)
        else expect(is).toBe(was);
      }
    expect(gardens).toBeGreaterThan(5);
  });

  it("it stays that way for the following year", () => {
    for (const c of cases("beginen", 11))
      for (const d of [30, 120, 365])
        for (const [i, j] of FOOT2_RING_BACK)
          expect(
            RING_YIELDS.has(kindAt(c, i, j, RING_SINCE + d * DAY) as never),
            `${c.x},${c.y} +${d}d`,
          ).toBe(false);
  });

  it("the footprint and every tile outside the ring are untouched by the switch", () => {
    for (const c of cases("beginen", 11)) {
      expect(kindAt(c, 0, 0, after)).toBe("beginenhof");
      for (const [i, j] of FOOT2_BACK) expect(kindAt(c, i, j, after)).toBe("square");
      const ring = new Set(FOOT2_RING_BACK.map(([i, j]) => `${i},${j}`));
      for (let j = -5; j <= 4; j++)
        for (let i = -5; i <= 4; i++) {
          if (ring.has(`${i},${j}`)) continue;
          expect(kindAt(c, i, j, after), `${i},${j}`).toBe(kindAt(c, i, j, before));
        }
    }
  });

  it("holds for all four 2×2 ensembles (first step of each chain claims the site)", () => {
    const c = cases("beginen", 7)[0]!;
    for (const [item, kind] of FOUR) {
      const s = { ...c.s, bought: [{ item, at: placed, x: c.x, y: c.y }] } as Seed;
      expect(specialSites(s).get(c.y * MAP + c.x)?.kind, item).toBe(kind);
      for (const [i, j2] of FOOT2_RING_BACK) {
        expect(ringLocked(s, (c.y + j2) * MAP + c.x + i, after), `${item} ${i},${j2}`).toBe(true);
        expect(
          RING_YIELDS.has(structureAt(c.x + i, c.y + j2, [s], after + 120 * DAY)?.kind as never),
          `${item} ${i},${j2}`,
        ).toBe(false);
      }
    }
  });

  it("ringLocked: never before RING_SINCE, never before the building stands, never for a village without one, only the five ring tiles", () => {
    const c = cases("beginen", 7)[0]!;
    const key = (i: number, j: number) => (c.y + j) * MAP + c.x + i;
    expect(ringLocked(c.s, key(-2, -1), before)).toBe(false);
    expect(ringLocked(c.s, key(-2, -1), after)).toBe(true);
    expect(ringLocked(mk("none", c.s.x, c.s.y), key(-2, -1), after)).toBe(false);
    const late = { ...c.s, bought: [{ item: "beginen", at: after + DAY, x: c.x, y: c.y }] } as Seed;
    expect(ringLocked(late, key(-2, -1), after)).toBe(false);
    expect(ringLocked(late, key(-2, -1), after + 2 * DAY)).toBe(true);
    // footprint, front ring and the far side are not locked
    for (const [i, j] of [
      [0, 0],
      [-1, -1],
      [1, 0],
      [0, 1],
      [1, 1],
      [-3, 0],
      [0, -3],
    ] as const)
      expect(ringLocked(c.s, key(i, j), after), `${i},${j}`).toBe(false);
  });

  it("a relocated ensemble frees its old ring and locks the new one", () => {
    const c = cases("beginen", 7)[0]!;
    const base = mk(c.s.id, c.s.x, c.s.y);
    const other = cases("beginen", 1).find(
      (o) => o.s.id === c.s.id && Math.hypot(o.x - c.x, o.y - c.y) > 6,
    )!;
    expect(other).toBeTruthy();
    const moveAt = after + 10 * DAY;
    const moved = {
      ...base,
      bought: c.s.bought,
      moves: [{ item: "beginen", at: moveAt, x: other.x, y: other.y }],
    } as unknown as Seed;
    const oldKey = (c.y - 1) * MAP + c.x - 2,
      newKey = (other.y - 1) * MAP + other.x - 2;
    expect(ringLocked(moved, oldKey, moveAt - MIN)).toBe(true);
    expect(ringLocked(moved, oldKey, moveAt + MIN)).toBe(false);
    expect(ringLocked(moved, newKey, moveAt - MIN)).toBe(false);
    expect(ringLocked(moved, newKey, moveAt + MIN)).toBe(true);
  });

  it("known cost (accepted): residents fall slightly in some villages, never by more than 3 %", () => {
    let worst = 0,
      sumB = 0,
      sumA = 0,
      n = 0;
    for (const c of cases("beginen", 9)) {
      const pop = (t: number) => householdsOf(c.s, [c.s], t).reduce((a, h) => a + h.size, 0);
      const b = pop(before),
        a = pop(after);
      sumB += b;
      sumA += a;
      n++;
      worst = Math.max(worst, (b - a) / b);
    }
    expect(n).toBeGreaterThan(15);
    expect(worst).toBeLessThan(0.03);
    expect(sumA / sumB).toBeGreaterThan(0.99);
  });
});
