import { describe, it, expect, afterEach } from "vitest";
import { pathProbe, pathNoteCfg, landShape, spokeDirs, spokeBends, townDist, coastAreaCfg, COAST_AREA_SINCE, type Seed } from "./world";
import { setRealm } from "./time";

// 5.12.2026: the long simulations spent most of their time asking the same town geometry again (town shape, spokes,
// and for every tile which path crosses it). These answers are now remembered. Nothing may change by it: every
// remembered answer is compared here with the answer worked out in full.
afterEach(() => { pathNoteCfg.on = true; coastAreaCfg.since = COAST_AREA_SINCE; setRealm("europe"); });

const seed = (id: string, x: number, y: number, created = "2026-12-01T00:00:00Z"): Seed => ({ id, name: id, owner: "t", x, y, hue: 0, created_at: created });
const TOWNS = [seed("inland", 500, 340), seed("coast-new", 200, 200), seed("coast-old", 200, 200, "2026-06-01T00:00:00Z"), seed("south", 600, 920), seed("west", 166, 613), seed("edge", 3, 4), seed("off-grid", 300.4, 400.7)];
// every threshold of the rule from both sides, plus values no real town has
const AGES = [-1, 0, 47.999, 48, 167.9, 168, 239.9, 240, 719.9, 720, 2159.9, 2160, 4379.9, 4380, 8759.9, 8760, 14999.9, 15000, 20000, 1e9, Infinity, NaN];
const RADII = [0, 1, 4.9, 5, 9.99, 10, 15.9, 16, 23.9, 24, 33.9, 34, 60, NaN];

/** All answers for a town over a square of tiles, as one string of 0/1. */
function sweep(s: Seed, span: number, on: boolean) {
  pathNoteCfg.on = on;
  const cx = Math.round(s.x), cy = Math.round(s.y); let out = "";
  for (const age of AGES) for (const r of RADII) for (let y = cy - span; y <= cy + span; y++) for (let x = cx - span; x <= cx + span; x++) out += pathProbe(x, y, s, age, r) ? "1" : "0";
  return out;
}

describe("remembered path answers equal the full rule", () => {
  it("every tile, age and radius, for inland, coast (old and new rule), map edge and off-grid towns", () => {
    for (const s of TOWNS) {
      const full = sweep(s, 38, false), noted = sweep(s, 38, true), again = sweep(s, 38, true);
      expect(noted === full, s.id).toBe(true);
      expect(again === full, `${s.id} second pass`).toBe(true);
      if (s.id !== "edge") expect(full.includes("1"), `${s.id} has paths at all`).toBe(true); // the map corner is open sea
    }
  });

  it("far tiles (growing sheet, beyond the sheet) and tiles off the map or between tiles", () => {
    const s = TOWNS[0]!;
    for (const [x, y] of [[500 + 60, 340], [500 - 130, 340 + 90], [500 + 390, 340], [500 + 420, 340 - 10], [500, 340 - 300], [-5, 340], [500.5, 340], [500, 340.25], [5000, 5000]] as const) {
      for (const age of [300, 9000, 20000]) for (const r of [10, 34, 500, 1e6]) {
        pathNoteCfg.on = false; const full = pathProbe(x, y, s, age, r);
        pathNoteCfg.on = true; expect(pathProbe(x, y, s, age, r), `${x},${y} age ${age} r ${r}`).toBe(full);
      }
    }
    // a wide ring of a huge town, asked after the sheet has grown twice
    expect(sweep(s, 120, true) === sweep(s, 120, false)).toBe(true);
  }, 120_000);

  it("another map geography voids the notes; back again they are right again", () => {
    const s = TOWNS[1]!;
    const europe = sweep(s, 30, true);
    setRealm("us-west");
    const westNoted = sweep(s, 30, true), westFull = sweep(s, 30, false);
    expect(westNoted === westFull).toBe(true);
    setRealm("europe");
    expect(sweep(s, 30, true) === europe).toBe(true);
    expect(sweep(s, 30, false) === europe).toBe(true);
  });

  it("the coast cut-over is part of the question: switching it gives the other shape and the other paths at once", () => {
    const s = seed("cut", 200, 200, "2026-12-01T00:00:00Z"), twin = seed("cut-twin", 200, 200, "2026-12-01T00:00:00Z");
    const now = { ...landShape(s) }, d0 = townDist(230, 215, s), p0 = sweep(s, 30, true);
    coastAreaCfg.since = Date.UTC(2100, 0, 1);                    // the town now counts as founded before the rule
    const before = { ...landShape(s) };
    expect(before).toEqual({ ...landShape(twin) });               // the twin was never asked under the new rule
    expect(sweep(s, 30, true) === sweep(s, 30, false)).toBe(true);
    coastAreaCfg.since = COAST_AREA_SINCE;
    expect({ ...landShape(s) }).toEqual(now); expect(townDist(230, 215, s)).toBe(d0);
    expect(sweep(s, 30, true) === p0).toBe(true);
    expect(before.k).not.toBe(now.k);                             // the two rules really differ at this place
  });

  it("town geometry answers by id and position, also when towns alternate", () => {
    const a = seed("a", 200, 200), b = seed("b", 200, 200), a2 = seed("a", 201, 200), many = Array.from({ length: 9 }, (_, i) => seed(`m${i}`, 300 + i * 7, 500));
    const da = spokeDirs(a), db = spokeDirs(b), da2 = spokeDirs(a2), ba = spokeBends(a);
    expect(db).not.toEqual(da);                                    // other id, other spokes
    for (const m of many) { spokeDirs(m); spokeBends(m); landShape(m); }     // push a and b out of the short list
    expect(spokeDirs({ ...a })).toBe(da); expect(spokeDirs(b)).toBe(db); expect(spokeDirs(a2)).toBe(da2); expect(spokeBends(a)).toBe(ba);
    for (let i = 0; i < 20; i++) { expect(spokeDirs(i % 2 ? a : a2)).toBe(i % 2 ? da : da2); expect(landShape(i % 2 ? a : many[0]!)).toBe(landShape(i % 2 ? { ...a } : { ...many[0]! })); }
  });
});
