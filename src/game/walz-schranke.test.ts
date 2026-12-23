// FT2-5: journeymen without counting every household (walz.ts, householdsAtMost). The answer has to be the one of the rule as it
// was merged (fd19ab8): same journeymen, same days. Map: the reproducible 120-day map of scripts/chronik-120.
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const asked = vi.hoisted(() => ({ n: 0 }));
vi.mock("./rank", async (orig) => {
  const a = await orig<typeof import("./rank")>();
  return { ...a, townRank: (...x: Parameters<typeof a.townRank>) => { asked.n++; return a.townRank(...x); } };
});

import { TAG_120, chronikWelt } from "../../scripts/chronik-120/welt";
import { ausbauLevel, herbergeWalz } from "./ausbau";
import { economyWorldAt } from "./economy-world";
import { FT2_5_TEST, WALZ_BY_RANK, ft25Active } from "./ft2-5";
import { householdsAtMost, householdsOf } from "./households";
import { RANK_NEED, townRank } from "./rank";
import { setRealm } from "./time";
import { journeymenTo } from "./walz";
import { journeymanDraw, journeymanOf, type Walker } from "./wander";
import { PLAN_DEMAND_SINCE, linksOfSeed, type Link, type Seed } from "./world";

const DAY = 864e5;
let welt: Seed[], reihe: Seed[];
const has = (s: Seed, item: string) => !!s.bought?.some((b) => b.item === item);
beforeAll(() => {
  setRealm("europe");
  welt = economyWorldAt(chronikWelt({ bis: TAG_120 }), TAG_120);
  reihe = [...welt].sort((a, b) => b.bought!.length - a.bought!.length || (a.id < b.id ? -1 : 1)); // most purchases first, as measured
}, 60000);
afterEach(() => { for (const k of Object.keys(FT2_5_TEST)) delete FT2_5_TEST[k]; });

/** walzOn and journeymenTo exactly as fd19ab8 had them: every open draw counts the households. A copy on purpose. */
const before = (memo: Map<string, number>) => {
  const rank = (s: Seed, seeds: Seed[], d: number) => {
    if (Date.parse(s.created_at) > d * DAY) return 0;
    const k = `${s.id}|${d}`; let r = memo.get(k); if (r === undefined) memo.set(k, (r = townRank(s, seeds, d * DAY))); return r;
  };
  const inn = (l: Link, d: number) => Math.max(...[l.a, l.b].map((t) => (ausbauLevel(t, "herberge", d * DAY) ? herbergeWalz(t, d * DAY) : 0)));
  const on = (l: Link, seeds: Seed[], d: number, near: string) => {
    const draw = journeymanDraw(l, d);
    if (!ft25Active(l.a.realm, d * DAY)) return draw < Math.max(0.3, inn(l, d));
    if (draw < Math.max(WALZ_BY_RANK[0], inn(l, d))) return true;
    if (draw >= WALZ_BY_RANK[WALZ_BY_RANK.length - 1]!) return false;
    const [p, q] = near === l.b.id ? [l.b, l.a] : [l.a, l.b];
    const enough = (s: Seed) => draw < WALZ_BY_RANK[rank(s, seeds, d)]!;
    return enough(p) || enough(q);
  };
  return (s: Seed, seeds: Seed[], from: number, to: number): Walker[] => {
    const out: Walker[] = [];
    for (const l of linksOfSeed(seeds, s.id)) for (let d = Math.floor(from / DAY) - 1; d <= Math.floor(to / DAY); d++) {
      const w = journeymanOf(l, d);
      if (w.to.id === s.id && w.t0 >= l.since && w.t1 > from && w.t1 <= to && on(l, seeds, d, s.id)) out.push(w);
    }
    return out.sort((a, b) => a.t1 - b.t1);
  };
};

describe("same journeymen as before, over 120 days", () => {
  const pick: [string, () => Seed][] = [
    ["the village with the most purchases (inn stage 2)", () => reihe[0]!],
    ["a village without an inn of its own", () => reihe.find((s) => !has(s, "herberge") && linksOfSeed(welt, s.id).length >= 3)!],
    ["a village with a stage 1 inn only", () => reihe.find((s) => has(s, "herberge") && !has(s, "herberge2") && linksOfSeed(welt, s.id).length >= 3)!],
    ["the youngest village", () => [...welt].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0]!],
  ];
  it.each(pick)("%s", (_, which) => {
    const s = which(), old = before(new Map());
    for (const since of [0, Math.floor(TAG_120 / DAY) * DAY - 40 * DAY]) { // the whole window, and a start in the middle of it
      FT2_5_TEST["europe"] = since;
      expect(journeymenTo(s, welt, TAG_120 - 120 * DAY, TAG_120)).toEqual(old(s, welt, TAG_120 - 120 * DAY, TAG_120));
    }
  }, 60000);
  it("the rank decides somewhere: the villages whose journeymen it adds to still get exactly those", () => {
    const from = TAG_120 - 120 * DAY, n = (s: Seed) => journeymenTo(s, welt, from, TAG_120).length;
    const s = welt.find((o) => { delete FT2_5_TEST["europe"]; const off = n(o); FT2_5_TEST["europe"] = 0; return n(o) > off; })!;
    expect(s).toBeDefined();
    expect(journeymenTo(s, welt, from, TAG_120)).toEqual(before(new Map())(s, welt, from, TAG_120));
  }, 60000);
});

describe("householdsAtMost", () => {
  it("is never below the households counted, before and after the cutover of the building plan, and Infinity without a player", () => {
    const start = Math.floor((TAG_120 - 120 * DAY) / DAY);
    let near = 0;
    welt.forEach((s, i) => {
      const t = (start + 5 + ((i * 29) % 115)) * DAY; if (Date.parse(s.created_at) > t) return;
      const n = householdsOf(s, welt, t).length, most = householdsAtMost(s, welt, t);
      expect(most, `${s.name} ${new Date(t).toISOString()}`).toBeGreaterThanOrEqual(n);
      if (n > 0.6 * most) near++;
    });
    for (const t of [PLAN_DEMAND_SINCE - 1, PLAN_DEMAND_SINCE, PLAN_DEMAND_SINCE + DAY]) for (const s of reihe.slice(0, 4)) expect(householdsAtMost(s, welt, t)).toBeGreaterThanOrEqual(householdsOf(s, welt, t).length);
    expect(near, "a bound far above every village would prove nothing").toBeGreaterThan(20);
    const { user_id: _, ...sample } = welt[0]!; void _;
    expect(householdsAtMost(sample as Seed, [sample as Seed], TAG_120)).toBe(Infinity);
  }, 60000);
  it("a rank needs at least the dwellings the question relies on, rank by rank", () => {
    RANK_NEED.forEach(([c, h, r], i) => { if (i) { const p = RANK_NEED[i - 1]!; expect(h).toBeGreaterThan(p[1]); expect(c).toBeGreaterThan(p[0]); expect(r).toBeGreaterThanOrEqual(p[2]); } });
  });
});

it("performance, 120 days: the five measured villages need no household count at all (about 70 each before)", () => {
  FT2_5_TEST["europe"] = 0;
  setRealm("lab"); setRealm("europe"); // forget the remembered ranks
  asked.n = 0;
  for (const s of reihe.slice(0, 5)) journeymenTo(s, welt, TAG_120 - 120 * DAY, TAG_120);
  expect(asked.n).toBeLessThanOrEqual(5);
}, 60000);
