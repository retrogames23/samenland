// Migration 0189, the TypeScript side without a database: whole-number build hours, the binding finish of a joined road,
// archived roads in the civic ledger (interval, cap, cache keys), the server world and the client's own roads.
// The database side and the parity with SQL: src/lib/strassenarchiv-0189.pg.test.ts.
import { describe, expect, it } from "vitest";
import { MAP, ROAD_MIN, isqrt, roadDone, roadHours, roadKinetics, type Seed } from "./world";
import { civicRoadCounts, civicWealth, infraCount } from "./prosperity";
import { dowryAt, weddingCalendar } from "./weddings";
import { planReceipts, weddingReceiptRows } from "./wedding-receipts";
import { archivedRoad, economyWorldAt, type EconomyWorld } from "./economy-world";
import { civicRoadsOf, sameArchivedRoads, withArchivedRoads } from "./civic-roads";

const H = 3.6e6, D = 864e5, C0 = Date.UTC(2026, 9, 1);
const iso = (t: number) => new Date(t).toISOString();
const seed = (o: Partial<Seed> = {}): Seed => ({ id: "s", name: "S", owner: "o", x: 100, y: 100, hue: 0, created_at: iso(C0), user_id: "u", realm: "europe", ...o });

describe("0189 Bauzeit: whole-number hours", () => {
  /** half the distance rounded half up, at least ROAD_MIN — the exact reference in BigInt */
  const exact = (dx: number, dy: number) => {
    const d2 = BigInt(dx) * BigInt(dx) + BigInt(dy) * BigInt(dy);
    // h = round-half-up(√d2 / 2): the smallest h with (2h+1)² > d2 — found by bisection (h < MAP: (2·MAP+1)² exceeds every d2 of the map)
    let lo = 0n, hi = BigInt(MAP);
    while (lo < hi) { const m = (lo + hi) / 2n; if ((2n * m + 1n) * (2n * m + 1n) <= d2) lo = m + 1n; else hi = m; }
    return Math.max(ROAD_MIN, Number(lo));
  };
  it("the bisection of the reference is the plain search (the smallest h with (2h+1)² > d²)", () => {
    const plain = (dx: number, dy: number) => { const d2 = BigInt(dx) * BigInt(dx) + BigInt(dy) * BigInt(dy); let h = 0n; while ((2n * h + 1n) * (2n * h + 1n) <= d2) h++; return Math.max(ROAD_MIN, Number(h)); };
    for (let dx = 0; dx < MAP; dx += 37) for (let dy = dx; dy < MAP; dy += 41) expect(exact(dx, dy), `${dx},${dy}`).toBe(plain(dx, dy));
    expect([exact(0, 0), exact(MAP - 1, MAP - 1), exact(0, MAP - 1)]).toEqual([plain(0, 0), plain(MAP - 1, MAP - 1), plain(0, MAP - 1)]);
  });
  it("equals the exact value for every pair of map coordinates (0 … MAP − 1 = 1023 in both directions, the bounds of seeds.x/y since migration 0197)", () => {
    expect(MAP).toBe(1024);
    let bad = 0, n = 0;
    for (let dx = 0; dx < MAP; dx++) for (let dy = dx; dy < MAP; dy++) { n++; if (roadHours({ x: 0, y: 0 }, { x: dx, y: dy }) !== exact(dx, dy)) bad++; }
    expect([n, bad]).toEqual([(MAP * (MAP + 1)) / 2, 0]);
  });
  it("the former trouble spots: half distances (the database rounded to even) and offsets where Math.hypot misses the whole number", () => {
    const h = (dx: number, dy: number) => roadHours({ x: 7, y: 9 }, { x: 7 + dx, y: 9 + dy });
    expect([h(0, 17), h(8, 15), h(0, 21), h(0, 25), h(0, 29), h(0, 33)]).toEqual([9, 9, 11, 13, 15, 17]);   // 8.5 → 9, 10.5 → 11 …
    expect([h(20, 99), h(45, 108), h(27, 120)]).toEqual([51, 59, 62]);                                       // 101, 117, 123 tiles
    expect([h(0, 0), h(3, 4), h(0, 15), h(0, 16), h(0, 18), h(0, 19), h(72, 96)]).toEqual([8, 8, 8, 8, 9, 10, 60]);
    expect(h(-8, -15)).toBe(h(8, 15));
    expect(h(15, 8)).toBe(h(8, 15));
  });
  it("isqrt is the exact integer root", () => {
    for (const n of [0, 1, 2, 3, 4, 15, 16, 17, 288, 289, 290, 10200, 10201, 10202, 522241, 522242]) {
      const r = isqrt(n);
      expect(r * r <= n && (r + 1) * (r + 1) > n, String(n)).toBe(true);
    }
  });
  it("a joined road ends on a full millisecond, rounded up — the instant the database stores", () => {
    const a = seed({ id: "a", x: 0, y: 0, roads: [{ target: "b", at: C0 }] });
    const b = (at: number) => seed({ id: "b", x: 3, y: 4, roads: [{ target: "a", at }] });
    expect(roadDone(a, b(C0 + 2 * H))).toBe(C0 + 2 * H + 3 * H);                        // 8 h, joined after 2: 6 left, halved
    expect(roadDone(a, b(C0 + 1))).toBe(C0 + 1 + Math.ceil((8 * H - 1) / 2));           // odd rest: half a millisecond up
    expect(Number.isInteger(roadDone(a, b(C0 + 7 * H + 59 * 6e4 + 59999))!)).toBe(true);
    expect(roadDone(a, b(C0 + 8 * H))).toBe(C0 + 8 * H);                                // too late to join
    expect(roadKinetics(a, b(C0 + 2 * H))).toEqual({ since: C0, baseBuild: 8 * H, joinAt: C0 + 2 * H, doneAt: C0 + 5 * H });
  });
});

describe("0189 archived roads in the civic ledger", () => {
  const live = { at: C0 + 10 * H }, gone = { at: C0 + 12 * H, until: C0 + 5 * D };
  it("an archived road counts from its finish and before its end: at <= now < until", () => {
    expect([gone.at - 1, gone.at, gone.until - 1, gone.until, gone.until + 1].map((t) => civicRoadCounts(gone, t))).toEqual([false, true, true, false, false]);
    expect([live.at - 1, live.at, live.at + 100 * D].map((t) => civicRoadCounts(live, t))).toEqual([false, true, true]);
  });
  it("wealth and infrastructure: ten points while it stood, none after; history does not move when the road ends", () => {
    const withBoth = seed({ civicRoads: [live, gone] }), onlyLive = seed({ civicRoads: [live] });
    const before = C0 + 3 * D, after = C0 + 6 * D;
    expect(civicWealth(withBoth, before) - civicWealth(onlyLive, before)).toBe(10);
    expect(civicWealth(withBoth, after)).toBe(civicWealth(onlyLive, after));
    expect([infraCount(withBoth, before), infraCount(withBoth, after)]).toEqual([2, 1]);
    // the fault this repairs: without the archive entry the old instant loses its ten points — six Mark of dowry
    expect(dowryAt(civicWealth(withBoth, before)) - dowryAt(civicWealth(onlyLive, before))).toBe(6);
  });
  it("living and archived roads share the cap of 30", () => {
    const four = seed({ civicRoads: [{ at: C0 }, { at: C0 }, { at: C0 }, { at: C0, until: C0 + 5 * D }] });
    const three = seed({ civicRoads: [{ at: C0 }, { at: C0 }, { at: C0 }] }), two = seed({ civicRoads: [{ at: C0 }, { at: C0 }] });
    expect(civicWealth(four, C0 + D)).toBe(civicWealth(three, C0 + D));
    expect(civicWealth(four, C0 + D) - civicWealth(two, C0 + D)).toBe(10);
    expect(infraCount(four, C0 + D)).toBe(3);
  });
  it("the wedding calendar reads the archive: same dowries as with the living road until it ended, and a fresh calendar when an entry appears", () => {
    const now = C0 + 30 * D;
    const living = seed({ civicRoads: [{ at: C0 + 10 * H }] });
    const archived = seed({ civicRoads: [{ at: C0 + 10 * H, until: now + D }] });        // ended after every wedding looked at
    const lost = seed({ civicRoads: [] });                                                 // what the server saw before 0189
    const cal = (s: Seed) => weddingCalendar(s, now).map((w) => [w.at, w.dowry]);
    expect(cal(archived)).toEqual(cal(living));
    expect(cal(lost)[0]![1]).toBe(cal(living)[0]![1]! - 6);
    // booked with the road, checked after the neighbour is gone: no divergence with the archive, a divergence without it
    const booked = weddingReceiptRows(living, now);
    expect(planReceipts(archived, booked, now).quarantine).toBeNull();
    expect(planReceipts(lost, booked, now).quarantine).toMatchObject({ reason: "legacy_divergent" });
    // an entry that ended before the first wedding gives the calendar without the road (the cache key includes the end)
    const early = seed({ civicRoads: [{ at: C0 + 10 * H, until: C0 + D }] });
    expect(cal(early)).toEqual(cal(lost));
  });
});

describe("0189 the server world and the client's own roads", () => {
  const input = (extra: Partial<EconomyWorld> = {}): EconomyWorld => ({
    seeds: [seed({ id: "a", x: 100, y: 100 }), seed({ id: "b", x: 103, y: 104, user_id: "ub" })],
    purchases: [], blessings: [], charters: [], encounters: [], votes: [], works: [], gifts: [],
    roads: [{ seed_id: "a", target_id: "b", created_at: iso(C0 + H) }],
    ...extra,
  });
  const arch = { seed_id: "a", done_at: "2026-10-01T12:00:00.000+00:00", ended_at: "2026-10-09T08:30:00.123+00:00" };
  it("archived roads follow the living ones with their stored instants, for every `at`; without an archive nothing changes", () => {
    const at = C0 + 20 * D;
    const plain = economyWorldAt(input(), at), withArch = economyWorldAt(input({ roadArchive: [arch] }), at);
    expect(plain.find((s) => s.id === "a")!.civicRoads).toEqual([{ at: C0 + 9 * H }]);
    expect(withArch.find((s) => s.id === "a")!.civicRoads).toEqual([{ at: C0 + 9 * H }, { at: Date.parse(arch.done_at), until: Date.parse(arch.ended_at) }]);
    expect(withArch.find((s) => s.id === "b")!.civicRoads).toEqual(plain.find((s) => s.id === "b")!.civicRoads);
    // also for an instant before the road was finished or after it ended: the entry carries its own interval
    expect(economyWorldAt(input({ roadArchive: [arch] }), C0 + 2 * H).find((s) => s.id === "a")!.civicRoads).toContainEqual(archivedRoad(arch));
    expect(JSON.stringify(economyWorldAt(input({ roadArchive: [] }), at))).toBe(JSON.stringify(plain));
  });
  it("the stored finish is taken as it is — microseconds of the database cut like every other instant", () => {
    expect(archivedRoad({ done_at: "2026-10-01T12:00:00.123999+00:00", ended_at: "2026-10-09T08:30:00.123+00:00" }))
      .toEqual({ at: Date.parse("2026-10-01T12:00:00.123Z"), until: Date.parse("2026-10-09T08:30:00.123Z") });
  });
  it("the world revision travels on every seed: 0 for a village that never lost a road, absent for a database before 0189", () => {
    const at = C0 + D;
    expect(economyWorldAt(input({ worldRev: [{ seed_id: "a", rev: 3 }] }), at).map((s) => s.worldRev)).toEqual([3, 0]);
    expect(economyWorldAt(input({ worldRev: [] }), at).map((s) => s.worldRev)).toEqual([0, 0]);
    expect(economyWorldAt(input(), at).map((s) => "worldRev" in s)).toEqual([false, false]);
  });
  it("client: the own archived roads from the treasury answer join the living ones; an unchanged answer keeps the list", () => {
    const seeds = [{ id: "a", x: 100, y: 100 }, { id: "b", x: 103, y: 104 }];
    const living = civicRoadsOf(seeds, [{ seed_id: "a", target_id: "b", created_at: iso(C0 + H) }])[0]!;
    const own = [archivedRoad(arch)];
    expect(withArchivedRoads(living, own)).toEqual([...living, ...own]);
    expect(withArchivedRoads(living, [])).toBe(living);
    expect(withArchivedRoads(living, undefined)).toBe(living);
    expect(sameArchivedRoads(own, [archivedRoad(arch)])).toBe(true);
    expect(sameArchivedRoads(own, [])).toBe(false);
    expect(sameArchivedRoads(own, [{ ...own[0]!, until: own[0]!.until + 1 }])).toBe(false);
    expect(sameArchivedRoads([], [])).toBe(true);
  });
});
