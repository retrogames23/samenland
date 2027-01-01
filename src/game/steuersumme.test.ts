// Tax sum of the chronicle (taxBetween) without working the map out anew for every day: same Marks, same chest, same losses.
// GOLD was computed with main a5de1ee, before the change, on the reproducible 120-day map of scripts/chronik-120.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const lists = vi.hoisted(() => ({ seen: [] as unknown[] }));
vi.mock("./resident-tax", async (orig) => {
  const a = await orig<typeof import("./resident-tax")>();
  return { ...a, residentTax: (...x: Parameters<typeof a.residentTax>) => { lists.seen.push(x[1]); return a.residentTax(...x); } };
});

// The map of scripts/chronik-120 was drawn before the march existed (mark-field.ts, 2026-12-28): three of its 89 invented
// villages stand in or beside the field of Altenland. GOLD belongs to exactly that map, so this file computes it without
// the field – same generator, same villages, same amounts. The rule itself is tested in mark-field.test.ts.
vi.mock("./mark-field", async (orig) => ({
  ...(await orig<typeof import("./mark-field")>()),
  inMark: () => false,
  nearMark: () => false,
}));

import { TAG_120, chronikWelt } from "../../scripts/chronik-120/welt";
import { CAP_ALL_SINCE, chestBook, taxBetween, taxEarned, taxOnDay, treasury, type Purchase } from "./economy";
import { economyWorldAt, type EconomyWorld } from "./economy-world";
import { tileHits } from "./disasters";
import { estateSharesLive } from "./people";
import { residentTax } from "./resident-tax";
import { setRealm } from "./time";
import { links, type Seed } from "./world";
import { GELDPAKET_TEST } from "./geldpaket";
import { MEISTER_TEST } from "./meister";

const DAY = 864e5;
const GOLD = {"sums":{"0":[617,2633,10342],"20":[4430,14771,35676],"50":[6061,20618,48781],"88":[5385,17504,36037]},"chest":{"0":{"balance":1200,"lost":11597,"lines":151},"50":{"balance":10000,"lost":33654,"lines":258}},"hits":[480,28,151]} as { sums: Record<string, number[]>; chest: Record<string, { balance: number; lost: number; lines: number }>; hits: number[] };
let ein: EconomyWorld, welt: Seed[];
const nr = (i: number) => welt[i]!;
// GOLD ends after 2027-01-09: it belongs to the map without the Geldpaket (same villages, same amounts), whose own rule is tested in geldpaket.test.ts.
// The same for the Meister from 2027-01-19 (P2-B10): village 50 owns one; his rule and its tax days are tested in meister.test.ts.
afterAll(() => { delete GELDPAKET_TEST["europe"]; delete GELDPAKET_TEST["truhe"]; delete MEISTER_TEST["europe"]; });
beforeAll(() => { GELDPAKET_TEST["europe"] = GELDPAKET_TEST["truhe"] = MEISTER_TEST["europe"] = Infinity; setRealm("europe"); ein = chronikWelt({ bis: TAG_120 }); welt = economyWorldAt(ein, TAG_120); }, 60000);
/** Forget every remembered day, map answer and list (both maps are emptied on a switch). */
const forget = () => { setRealm("asia"); setRealm("europe"); };
/** The days of a window one by one, from scratch and each on a list of its own – how it was worked out before. */
const oneByOne = (s: Seed, from: number, to: number, seeds?: Seed[]) => {
  forget();
  const c0 = Date.parse(s.created_at); let t = 0;
  for (let d = Math.max(0, Math.floor((from - c0) / DAY)) + 1; d <= Math.floor((to - c0) / DAY); d++) t += taxOnDay(s, d, seeds && [...seeds]);
  return t;
};

describe("same Marks as before", () => {
  it.each([0, 20, 50, 88])("village %i: 7, 30 and 120 days", (i) => {
    expect([7, 30, 120].map((n) => taxBetween(nr(i), TAG_120 - n * DAY, TAG_120, welt))).toEqual(GOLD.sums[i]);
  }, 60000);
  it("villages founded inside the window join on their day only", () => {
    const s = nr(0), from = Date.parse(s.created_at), to = from + 45 * DAY;
    expect(welt.filter((o) => Date.parse(o.created_at) > from && Date.parse(o.created_at) < to).length).toBeGreaterThan(20);
    expect(taxBetween(s, from, to, welt)).toBe(oneByOne(s, from, to, welt));
    expect(taxBetween(s, from, to, welt)).toBe(taxEarned(s, to, welt));
  }, 60000);
});

describe("single cases", () => {
  const at = (o: Partial<Seed>, id = "a", x = 300, y = 300): Seed => ({ id, name: id, owner: id, hue: 0, realm: "europe", x, y, user_id: `u-${id}`, created_at: "2026-11-01T06:00:00Z", ...o }) as Seed;
  const buys = (n: number) => ["herbs", "hunter", "fisher", "woodcamp", "backhaus", "granary", "herberge", "healer", "beginen", "rank2"].slice(0, n).map((item, i) => ({ item, at: Date.parse("2026-11-05T00:00:00Z") + i * 4 * DAY }));
  const end = Date.parse("2026-12-20T12:00:00Z"), start = Date.parse("2026-11-03T12:00:00Z");
  const near = at({ created_at: "2026-11-20T03:00:00Z", bought: buys(4) }, "b", 345, 300);
  const cases: [string, Seed, Seed[] | undefined][] = [
    ["old and new assessment in one window (12 November)", at({ bought: buys(6) }), undefined],
    ["trade charter sealed inside the window", at({ bought: buys(6), charter: { path: "trade", at: Date.parse("2026-11-25T10:00:00Z") } as never }), undefined],
    ["a road and a neighbour founded inside the window", at({ bought: buys(8), roads: [{ target: "b", at: Date.parse("2026-11-22T00:00:00Z") }] as never }), [near]],
    ["blessings and decisions", at({ bought: buys(5), blessed: [start + 9 * DAY, start + 20 * DAY], decisions: [{ event: "healer", choice: "invite", cost: 80, at: start + 15 * DAY }] as never }), [near]],
    ["sample town without a player", at({ user_id: null as never }), undefined],
  ];
  it.each(cases)("%s", (_, s, others) => {
    const w = [s, ...(others ?? [])];
    expect(start < CAP_ALL_SINCE && CAP_ALL_SINCE < end).toBe(true);
    for (const [a, b] of [[start, end], [CAP_ALL_SINCE - DAY, CAP_ALL_SINCE + DAY], [end - 7 * DAY, end], [end, end]] as const) {
      expect(taxBetween(s, a, b, w)).toBe(oneByOne(s, a, b, w));
      expect(taxBetween(s, a, b, w)).toBe(taxEarned(s, b, w) - taxEarned(s, a, w));
      expect(taxBetween(s, a, b)).toBe(oneByOne(s, a, b)); // no map at all
      if (others) expect(taxBetween(s, a, b, others)).toBe(oneByOne(s, a, b, [...others, s])); // the village is missing in the list
    }
  }, 60000);
  it("a changed row is never answered with the old sum", () => {
    const s = at({ bought: buys(3) }), more = at({ bought: buys(10) }), old = taxBetween(s, start, end, [s]);
    const now = taxBetween(more, start, end, [more]);
    expect(now).not.toBe(old);
    expect(now).toBe(oneByOne(more, start, end, [more]));
    expect(taxBetween(s, start, end, [s])).toBe(old);
  }, 60000);
});

describe("chest and losses", () => {
  it.each([0, 50])("village %i: balance, bookings and what a full chest lost", (i) => {
    const s = nr(i), kauf = ein.purchases.filter((p) => p.seed_id === s.id) as unknown as Purchase[];
    const b = chestBook(s, kauf, TAG_120, [], [], undefined, welt);
    expect({ balance: b.balance, lost: b.lines.reduce((a, l) => a + l.lost, 0), lines: b.lines.length }).toEqual(GOLD.chest[i]);
    expect(treasury(s, kauf, TAG_120, [], [], undefined, welt)).toBe(b.balance);
  }, 60000);
});

describe("the remembered answers follow the question", () => {
  it("lists with the same rows, other lists and another map in between change nothing", () => {
    const s = nr(20), copy = [...welt], few = welt.slice(0, 40), t = TAG_120 - 3 * DAY, tax = residentTax(s, welt, t), sh = estateSharesLive(s, welt, t), n = links(welt).length;
    const fresh = links([...few]).length;
    expect(residentTax(s, copy, t)).toEqual(tax); expect(links(few).length).toBe(fresh); expect(links(copy).length).toBe(n); expect(links(welt).length).toBe(n);
    expect(estateSharesLive(s, few, t)).toEqual(estateSharesLive(s, [...few], t)); expect(estateSharesLive(s, copy, t)).toEqual(sh);
    forget();
    expect(residentTax(s, welt, t)).toEqual(tax); expect(estateSharesLive(s, welt, t)).toEqual(sh);
  }, 60000);
  it("fire, flood and rebuilding: every village and hour on its own, asked in turns", () => {
    const sum = (m: ReturnType<typeof tileHits>) => m.size;
    const all: number[] = [];
    for (let h = 0; h < 24 * 40; h += 6) for (const s of [nr(0), nr(20), nr(50)]) all.push(sum(tileHits(s, TAG_120 - h * 36e5)));
    expect([all.length, all.filter((n) => n > 0).length, all.reduce((a, b) => a + b, 0)]).toEqual(GOLD.hits);
    const s = nr(0), t = TAG_120 - DAY, more = { ...s, bought: [...s.bought!, { item: "firehouse", at: t - 60 * DAY }] };
    expect(tileHits(s, t)).toBe(tileHits(s, t)); expect(tileHits(more, t)).not.toBe(tileHits(s, t));
  }, 60000);
});

it("performance: a window without a founding works on one single list, not on one per day", () => {
  forget(); lists.seen = [];
  taxBetween(nr(0), TAG_120 - 30 * DAY, TAG_120, welt);
  expect(lists.seen).toHaveLength(30);
  expect(new Set(lists.seen).size).toBe(1);
  expect(lists.seen[0]).toBe(welt);
}, 60000);
