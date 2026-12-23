// FT2-5 Gesellen-Walz (docs/ft2-5.md): acceptance criteria A1–A8 of the plan of 22.12.2026.
import { readFileSync, readdirSync } from "node:fs";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// every rank question is counted (A6, A8); the rank itself is the real one
const asked = vi.hoisted(() => ({ n: 0 }));
vi.mock("./rank", async (orig) => {
  const a = await orig<typeof import("./rank")>();
  return { ...a, townRank: (...x: Parameters<typeof a.townRank>) => { asked.n++; return a.townRank(...x); } };
});

import { ausbauLevel, herbergeWalz } from "./ausbau";
import { chronicleEvents } from "./chronicle";
import { FT2_5_SINCE, FT2_5_TEST, WALZ_BY_RANK, ft25Active } from "./ft2-5";
import { householdsOf } from "./households";
import { arrivalsOf } from "./moving-family";
import { NAMES_F, NAMES_M, SURNAMES } from "./names";
import { rankInput, townRank } from "./rank";
import { residentTax } from "./resident-tax";
import { setRealm } from "./time";
import { journeymenTo, rankAtDayStart, walzOn, WALZ_BASE, type DayRank } from "./walz";
import { bridesOf, CRAFTS, homeDraw, journeymanDraw, journeymanOf, MESSENGER_DAY, movesOf, SPEED, throughOn, tradersOn, uniChancery, walkersNow, walkersOn, type Walker, type WalkerKind } from "./wander";
import { weddingDates } from "./weddings";
import { hash, links, UNIVERSITY_MESSENGER, type Link, type Seed } from "./world";

const DAY = 864e5, D0 = 20800; // day numbers in December 2026
const on = (since: number, realm = "europe") => { FT2_5_TEST[realm] = since; };
beforeAll(() => setRealm("europe"));
beforeEach(() => { asked.n = 0; });
afterEach(() => { for (const k of Object.keys(FT2_5_TEST)) delete FT2_5_TEST[k]; });

/**
 * walkersOn exactly as main b6fd7ca had it (journeymen inside, chance by the better inn) — the reference for A4 and A5.
 * A copy on purpose: it must not follow later changes of wander.ts.
 */
function walkersOnBefore(l: Link, d: number): Walker[] {
  const sn = (l.a.x * 7 + l.b.y * 13 + l.a.y * 31) | 0, n = l.tiles.length, out: Walker[] = [];
  const add = (kind: WalkerKind, k: number) => {
    let fwd = hash(sn, d * 4 + k, 1502) < 0.5;
    const sd = sn * 31 + d * 5 + k;
    const t0 = d * DAY + (7 + hash(sn, d * 4 + k, 1503) * 8) * 3.6e6;
    if (kind === "bridal") { const w = homeDraw(l, d * DAY); if (w) fwd = w > 0; }
    const sex = kind === "bridal" ? (hash(sd, 1, 1504) < 0.5 ? "f" : "m") : kind === "journeyman" ? (hash(sd, 1, 1504) < 0.2 ? "f" : "m") : (hash(sd, 1, 1504) < 0.4 ? "f" : "m");
    if (kind === "family") { const w = homeDraw(l, d * DAY); fwd = w > 0; }
    const names = kind === "family" ? SURNAMES : sex === "f" ? NAMES_F : NAMES_M;
    out.push({ kind, from: fwd ? l.a : l.b, to: fwd ? l.b : l.a, t0, t1: t0 + (n / SPEED[kind]) * 1000, sd, sex,
      name: names[Math.floor(hash(sd, 2, 1504) * names.length)]!, craft: CRAFTS[Math.floor(hash(sd, 3, 1504) * CRAFTS.length)]! });
  };
  const walz = Math.max(0.3, ...[l.a, l.b].map((t) => (ausbauLevel(t, "herberge", d * DAY) ? herbergeWalz(t, d * DAY) : 0)));
  if (hash(sn, d, 1501) < walz) add("journeyman", 0);
  if (hash(sn, d, 1505) < MESSENGER_DAY * (uniChancery(l, d) ? UNIVERSITY_MESSENGER : 1)) add("messenger", 1);
  if (hash(sn, d, 1506) < 0.04) add("bridal", 2);
  if (hash(sn, d, 1507) < 0.05 && homeDraw(l, d * DAY) !== 0) add("family", 3);
  out.push(...tradersOn(l, d));
  return out;
}

const INN = ["herberge", "herberge2", "herberge3"];
const town = (id: string, x: number, y: number, inn = 0): Seed =>
  ({ id, x, y, name: id, owner: id, hue: 0, realm: "europe", user_id: `u-${id}`, created_at: "2026-01-01T00:00:00Z", bought: INN.slice(0, inn).map((item, i) => ({ item, at: i + 1 })) }) as unknown as Seed;
const road = (i: number, innA = 0, innB = 0): Link => {
  const a = town(`a${i}`, 100 + i * 7, 200 + i * 3, innA), b = town(`b${i}`, 130 + i * 7, 211 + i * 5, innB);
  return { a, b, d: 30, since: 0, baseBuild: 1, doneAt: 1, tiles: Array.from({ length: 30 + i }, (_, k) => [a.x + k, a.y]), water: [] } as unknown as Link;
};
const ROADS = 60, DAYS = 400;
/** every (road, day) of the sample as [road, day] */
const each = (f: (l: Link, d: number) => void, innA = 0, innB = 0) => { for (let i = 0; i < ROADS; i++) { const l = road(i, innA, innB); for (let d = D0; d < D0 + DAYS; d++) f(l, d); } };
const ranks = (a: number, b: number): DayRank => (s) => (s.id.startsWith("a") ? a : b);

describe("A1 chance by settlement rank", () => {
  it("the decided values: Siedlung 30, Weiler 30, Dorf 50, Kleinstadt 60, Handelsstadt 70, Hansestadt 70 %", () => {
    expect(WALZ_BY_RANK).toEqual([0.3, 0.3, 0.5, 0.6, 0.7, 0.7]);
  });
  it("each of the six ranks sets out exactly on the days its chance covers, and that often", () => {
    on(0);
    for (let r = 0; r <= 5; r++) {
      let n = 0;
      each((l, d) => { const out = walzOn(l, [], d, undefined, ranks(r, 0)); expect(out).toBe(journeymanDraw(l, d) < Math.max(0.3, WALZ_BY_RANK[r]!)); if (out) n++; });
      expect(Math.abs(n / (ROADS * DAYS) - WALZ_BY_RANK[r]!), `rank ${r}`).toBeLessThan(0.015);
    }
  });
});

describe("A2 a bought inn keeps its chance as the least", () => {
  it("steps 1, 2, 3 give at least 50, 60, 70 % at every rank, at either end; the rank wins where it is higher", () => {
    on(0);
    for (let inn = 0; inn <= 3; inn++) for (let r = 0; r <= 5; r++) for (const side of [0, 1]) {
      const least = [0, 0.5, 0.6, 0.7][inn]!, p = Math.max(least, WALZ_BY_RANK[r]!);
      each((l, d) => { if (walzOn(l, [], d, undefined, ranks(r, 0)) !== journeymanDraw(l, d) < p) throw new Error(`inn ${inn} rank ${r} side ${side}`); }, side ? 0 : inn, side ? inn : 0);
    }
  });
  it("counts from the first UTC day after the purchase, as before", () => {
    on(0);
    const l = road(1); l.a.bought = [{ item: "herberge", at: (D0 + 10) * DAY + 1 }];
    for (let d = D0; d < D0 + 200; d++) expect(walzOn(l, [], d, undefined, ranks(0, 0))).toBe(journeymanDraw(l, d) < (d > D0 + 10 ? 0.5 : 0.3));
  });
  it("nobody loses a journeyman: whoever set out by the old rule sets out by the new one, at every rank and inn", () => {
    for (let inn = 0; inn <= 3; inn++) for (let r = 0; r <= 5; r++) each((l, d) => {
      delete FT2_5_TEST["europe"]; const before = walzOn(l, [], d, undefined, ranks(r, r)); on(0);
      if (before && !walzOn(l, [], d, undefined, ranks(r, r))) throw new Error(`inn ${inn} rank ${r}`);
    }, inn);
  }, 30000);
});

describe("A3 the higher rank of the two ends", () => {
  it("counts on whichever side it stands, whichever end is asked first", () => {
    on(0);
    for (let a = 0; a <= 5; a++) for (let b = 0; b <= 5; b++) for (let i = 0; i < 12; i++) { const l = road(i); for (let d = D0; d < D0 + 60; d++) {
      const want = journeymanDraw(l, d) < WALZ_BY_RANK[Math.max(a, b)]!;
      for (const near of [undefined, l.a.id, l.b.id]) if (walzOn(l, [], d, near, ranks(a, b)) !== want) throw new Error(`${a}/${b} near ${near}`);
    } }
  });
});

// ── a real pair of villages with an open road (as in moving-family.test.ts) ─────────────────────────────────────────────
const H = 3.6e6, c0 = Date.parse("2026-01-01T08:00:00Z"), now = c0 + 330 * DAY, today = Math.floor(now / DAY);
const real = (id: string, x: number, y: number, at: number, roads: Seed["roads"], extra: Partial<Seed> = {}) =>
  ({ id, name: id, owner: id, x, y, hue: 0, realm: "europe", user_id: `u-${id}`, created_at: new Date(at).toISOString(), roads, bought: [], ...extra }) as Seed;
/** supply buildings: with them the older village is a Dorf after two months and a Kleinstadt before the end of the year */
const FED = ["granary", "fisher", "dairy", "hunter"].map((item, i) => ({ item, at: c0 + (20 + i) * DAY }));
const world = (extraA: Partial<Seed> = {}, extraB: Partial<Seed> = {}): Seed[] => [
  real("kuehlgrund", 420, 300, c0, [{ target: "sellenthin", at: c0 + 100 * DAY }], { ...extraA, bought: [...FED, ...(extraA.bought ?? [])] }),
  real("sellenthin", 448, 304, c0 + 90 * DAY, [{ target: "kuehlgrund", at: c0 + 100 * DAY }], extraB),
];
const map = (w: Seed[], t: number) => { const all = links(w); return all.flatMap((l) => walkersNow(l, t, all, (q, d) => walzOn(q, w, d))); };
/** map every quarter of an hour of `days` days up to `now` */
const film = (w: Seed[], days: number) => Array.from({ length: days * 96 }, (_, i) => map(w, now - i * 15 * 6e4));

describe("A4 before the switch everything is as it was", () => {
  it("is delivered without a date: FT2-5 holds nowhere, and old and new rule meet at the start of a UTC day", () => {
    expect(FT2_5_SINCE === null || FT2_5_SINCE % DAY === 0).toBe(true);
    if (FT2_5_SINCE === null) for (const r of ["europe", "asia-2", "us-west", "lab"]) expect(ft25Active(r, 1e15)).toBe(false);
    for (const r of [null, undefined, ""]) expect(ft25Active(r, 1e15)).toBe(false);
    on(D0 * DAY);
    expect([ft25Active("europe", D0 * DAY - 1), ft25Active("europe", D0 * DAY)]).toEqual([false, true]);
  });
  it("walkersOn + journeyman = walkersOn of main, field by field and in order, with every inn", () => {
    on(1e15);
    expect(WALZ_BASE).toBe(0.3);
    for (let inn = 0; inn <= 3; inn++) for (let i = 0; i < 20; i++) { const l = road(i, i % 2 ? inn : 0, i % 2 ? 0 : inn); for (let d = D0; d < D0 + 200; d++)
      expect([...(walzOn(l, [], d) ? [journeymanOf(l, d)] : []), ...walkersOn(l, d)]).toEqual(walkersOnBefore(l, d)); }
    expect(asked.n).toBe(0); // the old rule never asks for a rank
  });
  it("map and arrivals equal main's on a real world; days before the switch stay so after it", () => {
    const w = world({ bought: [{ item: "herberge", at: c0 + 200 * DAY }] }), l = links(w)[0]!;
    const arrived = (to: number) => { const out: Walker[] = []; for (let d = Math.floor(l.since / DAY); d <= today; d++) for (const x of walkersOnBefore(l, d)) if (x.kind === "journeyman" && x.to.id === w[0]!.id && x.t0 >= l.since && x.t1 <= to) out.push(x); return out.sort((p, q) => p.t1 - q.t1); };
    const was = arrived(now); expect(was.length).toBeGreaterThan(20);
    on(1e15);
    expect(journeymenTo(w[0]!, w, 0, now)).toEqual(was);
    const frames = film(w, 6);
    for (const [i, f] of frames.entries()) { const t = now - i * 15 * 6e4, d = Math.floor(t / DAY); expect(f.filter((x) => !x.origin)).toEqual([d - 1, d].flatMap((k) => walkersOnBefore(l, k)).filter((x) => x.t0 >= l.since && t >= x.t0 && t < x.t1)); }
    const cut = (today - 30) * DAY; on(cut);
    expect(journeymenTo(w[0]!, w, 0, cut)).toEqual(arrived(cut)); // old news never changes
  });
});

describe("A5 families, weddings, messengers, households, rank and tax do not move", () => {
  it("walkersOn is main's calendar without the journeymen, switch or no switch", () => {
    for (const since of [1e15, 0]) { on(since); for (let i = 0; i < 20; i++) { const l = road(i, i % 4); for (let d = D0; d < D0 + 300; d++) expect(walkersOn(l, d)).toEqual(walkersOnBefore(l, d).filter((x) => x.kind !== "journeyman")); } }
  });
  it("a real world counts, marries, moves and pays the same; only journeymen are added to map and chronicle", () => {
    const w = world(), look = () => w.map((s) => ({ h: householdsOf(s, w, now), r: rankInput(s, w, now), rank: townRank(s, w, now), tax: residentTax(s, w, now), wed: weddingDates(s, now),
      brides: bridesOf(s, w, 0, now), moves: movesOf(s, w, 0, now), came: arrivalsOf(s, w, now), news: chronicleEvents(s, w, now - 60 * DAY, now).events.filter((e) => !e.code.startsWith("journeym")) }));
    on(1e15); const before = look(), film0 = film(w, 4), jm0 = w.map((s) => journeymenTo(s, w, now - 60 * DAY, now));
    on(0); expect(look()).toEqual(before);
    const film1 = film(w, 4), jm1 = w.map((s) => journeymenTo(s, w, now - 60 * DAY, now));
    const rest = (f: Walker[]) => f.filter((x) => x.kind !== "journeyman");
    expect(film1.map(rest)).toEqual(film0.map(rest));
    for (const [i, a] of jm0.entries()) for (const x of a) expect(jm1[i]).toContainEqual(x);
    expect(jm1.flat().length).toBeGreaterThan(jm0.flat().length); // a Kleinstadt on the road: 30 → 60 %
    expect(Math.max(...before.map((x) => x.rank))).toBe(3);
  }, 60000);
  it("journeymen passing through over two roads keep their fixed 30 %", () => {
    const A = town("a", 10, 50), B = town("b", 40, 50), C = town("c", 70, 50);
    const r = (a: Seed, b: Seed) => ({ a, b, d: 30, since: 0, baseBuild: 1, doneAt: 1, tiles: Array.from({ length: 30 }, (_, i) => [a.x + i, 50]), water: [] }) as unknown as Link;
    const ab = r(A, B), all = [ab, r(B, C)], t = D0 * DAY, take = () => Array.from({ length: 2000 }, (_, d) => throughOn(ab, all, D0 + d, t));
    on(1e15); const before = take(); on(0); expect(take()).toEqual(before);
    expect(Math.abs(before.flat().filter((x) => x.kind === "journeyman").length / 2000 - 0.3)).toBeLessThan(0.04);
    expect(asked.n).toBe(0);
  });
});

describe("A6 no circle rank → households → wander calendar", () => {
  const dir = new globalThis.URL("./", import.meta.url), src = (f: string) => readFileSync(new globalThis.URL(f, dir), "utf8");
  const imports = (f: string) => [...src(f).matchAll(/from "(?:\.\/|@\/game\/)([\w-]+)"/g)].map((m) => m[1]!);
  it("wander.ts neither imports nor names a rank or the walz; only the map and the chronicle import walz.ts", () => {
    expect(imports("wander.ts").sort()).toEqual(["names", "time", "world"]);
    expect(src("wander.ts")).not.toMatch(/townRank\(|rankInput\(|rankAtDayStart\(|walzOn\(|householdsOf\(/);
    const users = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !f.includes(".test.") && f !== "walz.ts" && imports(f).includes("walz")).sort();
    expect(users).toEqual(["chronicle.ts", "render.ts"]);
    const lib = new globalThis.URL("../lib/", import.meta.url);
    for (const f of readdirSync(lib)) if (/\.tsx?$/.test(f) && !f.includes(".test.")) expect(readFileSync(new globalThis.URL(f, lib), "utf8").includes("game/walz"), f).toBe(false);
  });
  it("one rank question asks exactly once while the switch is on – it never comes back to itself", () => {
    on(0);
    const w = world();
    w[1]!.aid = [c0 + 93 * DAY]; asked.n = 0; rankAtDayStart(w[0]!, w, today); expect(asked.n).toBe(1);
    asked.n = 0; householdsOf(w[1]!, w, now); residentTax(w[0]!, w, now); walkersOn(links(w)[0]!, today);
    const n = asked.n; on(1e15); asked.n = 0; const v = world(); householdsOf(v[1]!, v, now); residentTax(v[0]!, v, now); walkersOn(links(v)[0]!, today);
    expect(n).toBeLessThanOrEqual(asked.n + 1); // nothing on the tax path asks more because of FT2-5
  });
});

describe("A7 the start of the UTC day decides", () => {
  it("the rank is read at the day's start, a village founded later counts as Siedlung", () => {
    const w = world();
    for (const d of [today - 200, today - 60, today]) expect(rankAtDayStart(w[0]!, w, d)).toBe(townRank(w[0]!, w, d * DAY));
    expect(rankAtDayStart(w[1]!, w, Math.floor((c0 + 90 * DAY) / DAY))).toBe(0);
  });
  it("what happens during a day – a rise in rank, an inn, a blessing – neither adds nor removes a journeyman of that day", () => {
    on(0);
    // the day on which the older village rises to Dorf
    const w = world(); let rise = 0;
    for (let d = Math.floor(c0 / DAY) + 2; d < today && !rise; d++) if (townRank(w[0]!, w, d * DAY) < 2 && townRank(w[0]!, w, (d + 1) * DAY) >= 2) rise = d;
    expect(rise).toBeGreaterThan(0);
    expect([rankAtDayStart(w[0]!, w, rise) < 2, rankAtDayStart(w[0]!, w, rise + 1) >= 2]).toEqual([true, true]);
    const late = today * DAY + 9 * H, x = world({ bought: [{ item: "herberge", at: late }, { item: "herberge2", at: late + 1 }], blessed: [late] });
    const day = (v: Seed[], d: number) => links(v).map((l) => walzOn(l, v, d));
    for (let d = today - 40; d <= today; d++) expect(day(x, d)).toEqual(day(w, d));
  });
});

describe("A8 rank questions stay rare (measured times: docs/ft2-5.md)", () => {
  it("chronicle: the first look asks at most once per village and day, a repeat not at all – also after a new row anywhere", () => {
    on(0);
    const w = world({}, { aid: [c0 + 92 * DAY] }); asked.n = 0; // rows no other test has asked about yet
    const a = journeymenTo(w[0]!, w, now - 60 * DAY, now), first = asked.n;
    expect(first).toBeGreaterThan(0); expect(first).toBeLessThanOrEqual(2 * 62);
    asked.n = 0;
    expect(journeymenTo(w[0]!, w, now - 60 * DAY, now + 5000)).toEqual(a);
    const next = world({}, { aid: [c0 + 92 * DAY], blessed: [now - H] }); // a fresh array with a blessing of today
    const who = (xs: Walker[]) => xs.map((x) => `${x.sd}@${x.t1}`);
    expect(who(journeymenTo(next[0]!, next, now - 60 * DAY, now))).toEqual(who(a));
    expect(asked.n).toBe(0);
    // an older row that arrives late (a list still loading) does count: every day after it is asked anew
    // (40 days back: in the last days neither village can house a Handelsstadt, so none of them is counted at all, walz-schranke.test.ts)
    const older = world({}, { aid: [c0 + 92 * DAY], blessed: [now - 40 * DAY] });
    journeymenTo(older[0]!, older, now - 60 * DAY, now);
    expect(asked.n).toBeGreaterThan(0); expect(asked.n).toBeLessThanOrEqual(2 * 42);
  });
  it("map: asks only for a journeyman who is under way at that moment and whose draw leaves it open", () => {
    on(0);
    const w = world({}, { aid: [c0 + 91 * DAY] }), all = links(w), l = all[0]!; asked.n = 0;
    let open = 0;
    for (let i = 0; i < 20 * 96; i++) { const t = now - i * 15 * 6e4, d = Math.floor(t / DAY);
      for (const k of [d - 1, d]) { const j = journeymanOf(l, k), p = journeymanDraw(l, k); if (t >= j.t0 && t < j.t1 && p >= 0.3 && p < 0.7) open++; }
      map(w, t); }
    expect(open).toBeGreaterThan(0);
    expect(asked.n).toBeLessThanOrEqual(2 * open);
    asked.n = 0; for (let i = 0; i < 20 * 96; i++) map(w, now - i * 15 * 6e4);
    expect(asked.n).toBe(0);
  });
});
