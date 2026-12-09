// A bought building placed on a landmark's site before the landmark rose kept it away for good (Dansstedt, 12/2026: a
// village with a bakery and no mill). The landmark now stands on the nearest tile the village never builds a house on.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { structureAt, canPlaceSpecial, landmarkSpots, landmarkRefuges, landmarkRefugeForTest, LANDMARKS, SEAT_KINDS, MAP, terrain, buildable, type Seed, type Kind } from "./world";
import { HOME_KINDS } from "./chronicle";
import { residentTax } from "./resident-tax";
import { setRealm } from "./time";

const H = 3600e3, MIN = 60e3, born = Date.parse("2026-01-01T08:00:00Z");
const mk = (x: number, y: number, bought: unknown[] = [], extra: Partial<Seed> = {}) => ({ id: "t", name: "t", owner: "t", x, y, hue: 0, created_at: new Date(born).toISOString(), user_id: "u", realm: "europe", bought, ...extra }) as unknown as Seed;
const AGRI = new Set<string>(["field", "garden", "pasture"]);
const kindAt = (x: number, y: number, s: Seed, now: number) => structureAt(x, y, [s], now)?.kind ?? null;
const count = (s: Seed, now: number, test: (k: Kind) => boolean, R = 30) => { let n = 0; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const k = kindAt(s.x + i, s.y + j, s, now); if (k && test(k)) n++; } return n; };
const isMill = (k: Kind) => k === "mill" || k === "watermill";
const spotOf = (s: Seed, kind: Kind): [number, number] => { const i = LANDMARKS.findIndex((l) => l.kind === kind); for (const [k, list] of landmarkSpots(s)) if (list.includes(i)) { const [dx, dy] = k.split(",").map(Number); return [s.x + dx!, s.y + dy!]; } throw new Error("no spot"); };
// rule off / rule on for the same village; the times differ by minutes so no derived value of one run answers the other
const both = <T,>(now: number, f: (now: number) => T): { off: T; on: T } => { landmarkRefugeForTest(false); const off = f(now); landmarkRefugeForTest(true); const on = f(now + 10 * MIN); return { off, on }; };

beforeAll(() => setRealm("europe"));
afterAll(() => landmarkRefugeForTest(true));

// dry inland villages
const SPOTS: [number, number][] = [[261, 300], [518, 120], [324, 173]];

describe("landmark refuge: the Dansstedt case", () => {
  const [x, y] = SPOTS[0]!, clean = mk(x, y), [mx, my] = spotOf(clean, "watermill");
  const early = born + 60 * H, late = born + 1200 * H;
  const clash = mk(x, y, [{ item: "herbs", at: early, x: mx, y: my }]);
  it("the fault as reported: the mill's site is free ground before the mill rises, so a building may be placed there", () => {
    expect(kindAt(mx, my, clean, early)).toBeNull();
    expect(canPlaceSpecial("herbs", mx, my, clean, [clean], early)).toBeNull();
    expect(kindAt(mx, my, clean, late)).toBe("mill");
  });
  it("without the rule that village never gets its first mill; with it the mill stands next to its site", () => {
    const r = both(late, (now) => ({ mills: count(clash, now, isMill), site: kindAt(mx, my, clash, now) }));
    expect(r.off).toEqual({ mills: count(clean, late, isMill) - 1, site: "herbhut" });
    expect(r.on).toEqual({ mills: count(clean, late, isMill), site: "herbhut" });
    const rf = [...landmarkRefuges(clash, [clash], late)];
    expect(rf).toHaveLength(1);
    const t = rf[0]![0], rx = t % MAP, ry = Math.floor(t / MAP);
    expect(kindAt(rx, ry, clash, late)).toBe("mill");
    expect(Math.hypot(rx - mx, ry - my)).toBeLessThan(3);
    // the mill is a finished building there and cannot be built over
    expect(structureAt(rx, ry, [clash], late)?.build).toBeUndefined();
    expect(canPlaceSpecial("guard", rx, ry, clash, [clash], late)).toBe("taken");
  });
  it("the mill rises on the refuge at the same growth hours as on its own site", () => {
    const t = [...landmarkRefuges(clash, [clash], late)][0]![0], rx = t % MAP, ry = Math.floor(t / MAP);
    for (let h = 80; h <= 1200; h += 40) {
      const now = born + h * H, a = structureAt(mx, my, [clean], now), b = structureAt(rx, ry, [clash], now);
      const am = a && isMill(a.kind) ? a : null, bm = b && isMill(b.kind) ? b : null;
      expect(!!bm, `hour ${h}`).toBe(!!am);
      if (am && bm) expect(bm.build, `hour ${h}`).toBe(am.build);
    }
  });
  it("once the building is moved away the mill stands on its own site again and the refuge is what it was", () => {
    const t = [...landmarkRefuges(clash, [clash], late)][0]![0], rx = t % MAP, ry = Math.floor(t / MAP);
    const moved = mk(x, y, [{ item: "herbs", at: early, x: mx, y: my }], { moves: [{ item: "herbs", x: x + 9, y: y - 9, at: late - 10 * H }] } as Partial<Seed>);
    expect(landmarkRefuges(moved, [moved], late).size).toBe(0);
    expect(kindAt(mx, my, moved, late)).toBe("mill");
    expect(kindAt(rx, ry, moved, late)).toBe(kindAt(rx, ry, clean, late));
    expect(count(moved, late, isMill)).toBe(count(clean, late, isMill));
  });
});

describe("landmark refuge: villages without such a clash are untouched", () => {
  it("no purchase, or purchases elsewhere: no refuge and the very same map with and without the rule", () => {
    for (const [x, y] of SPOTS) for (const s of [mk(x, y), mk(x, y, [{ item: "herbs", at: born + 60 * H, x: x + 9, y: y - 9 }, { item: "guard", at: born + 400 * H, x: x - 8, y: y + 7 }])]) {
      for (const h of [100, 500, 3000]) {
        const now = born + h * H;
        expect(landmarkRefuges(s, [s], now).size).toBe(0);
        const map = (n: number) => { const o: (string | null)[] = []; for (let j = -20; j <= 20; j++) for (let i = -20; i <= 20; i++) o.push(kindAt(x + i, y + j, s, n)); return o.join(","); };
        landmarkRefugeForTest(false); const off = map(now); landmarkRefugeForTest(true);
        expect(map(now)).toBe(off);
      }
    }
  });
  it("the mayor's seat is never moved", () => {
    const [x, y] = SPOTS[0]!, clean = mk(x, y), [sx, sy] = spotOf(clean, "seat1");
    // (a building cannot be placed on the seat in the game — it stands from hour 3; the rule must not act even so)
    const s = mk(x, y, [{ item: "herbs", at: born + 1 * H, x: sx, y: sy }]);
    expect(landmarkRefuges(s, [s], born + 500 * H).size).toBe(0);
  });
});

describe("landmark refuge: no house is lost", () => {
  it("every landmark site, three villages, five eras: same homes, same households; only field, garden or meadow gives way", () => {
    let cases = 0, moved = 0, fieldsLost = 0; const popShift: number[] = [], taxShift: number[] = [];
    for (const [x, y] of SPOTS) {
      const clean = mk(x, y);
      for (const [k, list] of landmarkSpots(clean)) {
        if (list.some((i) => SEAT_KINDS.includes(LANDMARKS[i]!.kind)) || LANDMARKS[list[0]!]!.at < 40) continue;
        const [dx, dy] = k.split(",").map(Number) as [number, number], lx = x + dx, ly = y + dy;
        if (!buildable(terrain(lx, ly))) continue;
        const clash = mk(x, y, [{ item: "herbs", at: born + 1 * H, x: lx, y: ly }]);
        const rf = [...landmarkRefuges(clash, [clash], born + 20000 * H)];
        cases++;
        if (!rf.length) continue; // no fitting tile nearby: the landmark stays away, exactly as before the rule
        moved++;
        const t = rf[0]![0], rx = t % MAP, ry = Math.floor(t / MAP);
        const lm = new Set<string>(["mill", "watermill", "dairy", "fishery", "granary", "harbor", ...list.map((i) => LANDMARKS[i]!.kind)]);
        for (const h of [200, 450, 1200, 3000, 16000]) {
          const r = both(born + h * H, (now) => ({
            homes: count(clash, now, (kk) => HOME_KINDS.has(kk)), fields: count(clash, now, (kk) => AGRI.has(kk)),
            other: count(clash, now, (kk) => !HOME_KINDS.has(kk) && !AGRI.has(kk) && !lm.has(kk)), refuge: kindAt(rx, ry, clash, now), tax: residentTax(clash, [clash], now),
          }));
          const tag = `village ${x},${y} site ${k} hour ${h}`;
          // what stood on the refuge before: nothing or farmland, never a house, a path or another building
          expect(r.off.refuge === null || AGRI.has(r.off.refuge), tag).toBe(true);
          expect(r.on.homes, tag).toBe(r.off.homes);
          expect(r.on.other, tag).toBe(r.off.other);
          expect(r.on.tax.households, tag).toBe(r.off.tax.households);
          expect(r.off.fields - r.on.fields, tag).toBeGreaterThanOrEqual(0);
          expect(r.off.fields - r.on.fields, tag).toBeLessThanOrEqual(1);
          // residents may shift by a person per neighbouring home, never by a household: a family is a person larger
          // beside a barn or farmland, so a barn that stands again adds one to each farmhouse around it (measured:
          // +4 at most here), and a garden that gave way can take one — at most the eight tiles around one site
          expect(Math.abs(r.on.tax.population - r.off.tax.population), tag).toBeLessThanOrEqual(8);
          popShift.push(r.on.tax.population - r.off.tax.population); taxShift.push(r.on.tax.income - r.off.tax.income);
          fieldsLost += r.off.fields - r.on.fields;
          // and the landmark stands there whenever it would stand on its own site
          const want = kindAt(lx, ly, clean, born + h * H + 10 * MIN);
          if (want && lm.has(want)) expect(r.on.refuge === want || (want === "watermill" && r.on.refuge === "mill"), tag).toBe(true);
        }
      }
    }
    expect(cases).toBeGreaterThan(30);
    expect(moved).toBeGreaterThan(cases * 0.8);
    expect(fieldsLost).toBeGreaterThanOrEqual(0);
    // most villages and eras see no change at all; where residents shift, the daily tax moves by a few Mark either way
    expect(popShift.filter((v) => v === 0).length).toBeGreaterThan(popShift.length * 0.7);
    expect(Math.max(...taxShift.map(Math.abs))).toBeLessThanOrEqual(10);
    console.info(`landmark refuge: ${moved}/${cases} sites moved, ${popShift.length} checks, residents unchanged in ${popShift.filter((v) => v === 0).length}, range ${Math.min(...popShift)}..${Math.max(...popShift)}, daily tax range ${Math.min(...taxShift)}..${Math.max(...taxShift)}, farmland tiles given way ${fieldsLost}`);
  }, 300000);
});
