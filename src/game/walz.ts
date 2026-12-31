/**
 * Wandergesellen auf der Walz: which journeymen set out on which road and day. Backdrop only (map and village chronicle).
 *
 * Kept apart from wander.ts on purpose. The settlement rank counts households, and households read the wander calendar
 * (households.ts leaversOf → wander.ts walkersOn: families on the road). A rank question inside walkersOn would therefore ask
 * itself – and it would sit in the path of the resident tax. So walkersOn knows no journeymen, and nothing that counts
 * households, families, weddings or tax may import this file (walz.test.ts).
 *
 * The rule (docs/ft2-5.md): before FT2-5 the better inn of the two ends decides (0.3 without one, else 0.5 / 0.6 / 0.7).
 * From FT2-5 the higher settlement rank of the two ends decides (WALZ_BY_RANK); a bought inn keeps its value as the least.
 * Both read the start of the UTC day, so nothing that happens during a day makes a journeyman appear or vanish. The draw
 * per road and day is unchanged: a higher chance only adds journeymen, it never replaces one.
 */
import { ausbauLevel, herbergeWalz } from "./ausbau";
import { WALZ_BY_RANK, ft25Active } from "./ft2-5";
import { householdsAtMost } from "./households";
import { RANK_NEED, townRank } from "./rank";
import { onRealmSwitch } from "./time";
import { journeymanDraw, journeymanOf, type Walker } from "./wander";
import { linksOfSeed, type Link, type Seed } from "./world";

const DAY = 864e5;
/** Chance without an inn at either end (before FT2-5). */
export const WALZ_BASE = 0.3;
/** Settlement rank of a village at the start of UTC day d. */
export type DayRank = (s: Seed, seeds: Seed[], d: number) => number;

/** The better inn of the two ends at the start of UTC day d, 0 without one (purchase rows only). */
const innChance = (l: Link, d: number) => Math.max(...[l.a, l.b].map((t) => (ausbauLevel(t, "herberge", d * DAY) ? herbergeWalz(t, d * DAY) : 0)));

/**
 * Does a journeyman set out on road l on UTC day d? The rank – a full household count – is asked only when the draw leaves
 * it open, and the second end only when the first does not settle it. `near` (a village id) is asked first: the chronicle
 * knows its own village's rank already. The answer is the same in either order.
 * The draw also says which rank it would take. A village that cannot house that many families (householdsAtMost) is not
 * counted at all: rank k needs RANK_NEED[k - 1] occupied dwellings, so the count could only say no.
 */
export function walzOn(l: Link, seeds: Seed[], d: number, near?: string, rank: DayRank = rankAtDayStart): boolean {
  const draw = journeymanDraw(l, d), inn = innChance(l, d);
  if (!ft25Active(l.a.realm, d * DAY)) return draw < Math.max(WALZ_BASE, inn);
  if (draw < Math.max(WALZ_BY_RANK[0], inn)) return true;
  if (draw >= WALZ_BY_RANK[WALZ_BY_RANK.length - 1]!) return false;
  const [p, q] = near === l.b.id ? [l.b, l.a] : [l.a, l.b];
  const need = WALZ_BY_RANK.findIndex((c) => draw < c);
  const enough = (s: Seed) => (rank !== rankAtDayStart || homesAtDayStart(s, seeds, d) >= RANK_NEED[need - 1]![1]) && rank(s, seeds, d) >= need;
  return enough(p) || enough(q);
}

/** Journeymen who arrived in town s between two moments (for the chronicle), oldest first. */
export function journeymenTo(s: Seed, seeds: Seed[], from: number, to: number, rank?: DayRank): Walker[] {
  const out: Walker[] = [];
  for (const l of linksOfSeed(seeds, s.id))
    for (let d = Math.floor(from / DAY) - 1; d <= Math.floor(to / DAY); d++) {
      const w = journeymanOf(l, d);
      if (w.to.id === s.id && w.t0 >= l.since && w.t1 > from && w.t1 <= to && walzOn(l, seeds, d, s.id, rank)) out.push(w);
    }
  return out.sort((a, b) => a.t1 - b.t1);
}

// ---------------- rank at the start of a day, remembered ----------------
/**
 * The chronicle is recomputed every few seconds, over up to 120 days, and a new row anywhere on the map (a blessing) gives a
 * new `seeds` array each time. So the rank of a day is remembered under a fingerprint of the rows up to its start only: rows
 * sorted by time, one running hash, read off at the day's start. Later rows are left out on purpose, although a few of them
 * (a road, a purchase, a gift of aid) do reach back: in 7 of 675 compared cases they moved the residents counted for a past day
 * by up to 5, the rank in none. Close to a rank threshold a tab that remembers and one that asks afresh may therefore differ
 * by a journeyman – backdrop only (docs/ft2-5.md).
 */
type Print = { at: number[]; h: number[] };
let prints = new WeakMap<Seed[], Print>();
const ranks = new Map<string, number>(), homes = new Map<string, number>();
const RANKS_MAX = 20000;
onRealmSwitch(() => { prints = new WeakMap(); ranks.clear(); homes.clear(); });

const mix = (h: number, t: string) => { for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
function printOf(seeds: Seed[]): Print {
  let p = prints.get(seeds);
  if (p) return p;
  const rows: [number, string][] = [];
  for (const s of seeds) {
    const add = (list: string, xs: readonly { at: number }[] | undefined) => { for (const x of xs ?? []) rows.push([x.at, `${s.id}${list}${JSON.stringify(x)}`]); };
    rows.push([Date.parse(s.created_at), `${s.id}|${s.x}|${s.y}|${s.created_at}|${s.user_id ?? ""}|${s.realm ?? ""}`]);
    add("b", s.bought); add("r", s.roads); add("d", s.decisions); add("v", s.votes); add("w", s.works); add("m", s.moves);
    add("g", s.sent); add("c", s.civicRoads); add("p", s.civic); add("z", s.zuzug); add("t", s.zwilling); add("h", s.charter ? [s.charter] : undefined);
    for (const [k, xs] of [["s", s.blessed], ["a", s.aid]] as const) for (const at of xs ?? []) rows.push([at, `${s.id}${k}${at}`]);
  }
  rows.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
  p = { at: [], h: [] };
  let h = 2166136261;
  for (const [at, t] of rows) { h = mix(h, t); p.at.push(at); p.h.push(h); }
  prints.set(seeds, p);
  return p;
}
/** Number and running hash of all rows up to `t`. */
function upTo(seeds: Seed[], t: number): string {
  const { at, h } = printOf(seeds);
  let lo = 0, hi = at.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (at[m]! <= t) lo = m + 1; else hi = m; }
  return lo ? `${lo}.${h[lo - 1]}` : "0";
}
/** f at the start of UTC day d, remembered in m (0 for a village founded later). */
const atDayStart = (m: Map<string, number>, f: DayRank): DayRank => (s, seeds, d) => {
  const t = d * DAY;
  if (Date.parse(s.created_at) > t) return 0;
  const key = `${s.id}|${d}|${upTo(seeds, t)}`;
  let r = m.get(key);
  if (r === undefined) {
    r = f(s, seeds, t);
    if (m.size >= RANKS_MAX) m.clear();
    m.set(key, r);
  }
  return r;
};
/** townRank at the start of UTC day d. */
export const rankAtDayStart = atDayStart(ranks, townRank);
/** Most households at the start of UTC day d (cheap, never below the counted ones). */
const homesAtDayStart = atDayStart(homes, householdsAtMost);
