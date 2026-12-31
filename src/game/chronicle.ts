/**
 * Village chronicle: what happened between two moments, derived purely from seeds and time
 * (same functions that drive growth), so it needs no stored history. Returns codes; i18n formats them.
 */
import { effAge, stageOf, landmarkSpots, specialDone, specialTile, SPECIAL_KIND, MONUMENT_DEFS, monumentOf, monumentDone, radiusOf, reachOf, LANDMARKS, SEAT_KINDS, links, twinSince, bornAt, structureAt, type Seed, type Kind } from "./world";
import { townRank, seatKindForRank } from "./rank";
import { taxBetween } from "./economy";
import { dowryEarned } from "./weddings";
import { fires, floods, floodFront, raids, raidLoss, betroffen, canBurn, type Fire } from "./disasters";
import { MAP } from "./world";
import { townOf, citizensOf } from "./people";
import { tileView } from "./burg-ansicht";
import { bridesOf, movesOf, letterArrives } from "./wander";
import { journeymenTo } from "./walz";
import { seasonAt, type Season } from "./season";
import { orphanStays, type OrphanChoice } from "./orphan";
import { isAusbau } from "./ausbau";
import { isNothilfe } from "./nothilfe";
import { isCivicMoney, isStiftRow } from "./civic";
import { isAnkauf } from "./resources";
import { isMonumentInstalment } from "./monument-price";

export type ChronEvent =
  | { at: number; code: "stage"; stage: number }
  | { at: number; code: "built"; kind: Kind; x?: number; y?: number }
  | { at: number; code: "bought"; item: string; x?: number; y?: number }
  | { at: number; code: "road"; other: string; x: number; y: number }
  | { at: number; code: "twin"; other: string }
  | { at: number; code: "season"; season: Season }
  | { at: number; code: "house"; kind: Kind; x: number; y: number }
  | { at: number; code: "family"; x: number; y: number }
  | { at: number; code: "houses"; n: number }
  | { at: number; code: "families"; n: number }
  | { at: number; code: "wedding"; a: string; b: string; alliance: boolean; dowry: number; grand: boolean; x: number; y: number }
  | { at: number; code: "fire"; guarded: boolean; water: boolean; order?: boolean; dead: boolean; x: number; y: number; kind?: Kind }
  | { at: number; code: "flood"; x: number; y: number }
  | { at: number; code: "raid"; loss: number; caught: boolean; x: number; y: number }
  | { at: number; code: "journeyman"; name: string; craft: string; sex: "f" | "m"; other: string }
  | { at: number; code: "journeymen"; n: number }
  | { at: number; code: "moved"; name: string; other: string; away: boolean }
  | { at: number; code: "letter"; id: string; other: string }
  | { at: number; code: "orphan"; choice: OrphanChoice }
  /** The accolade at the prince's court (DB knighthoods.created_at) — added by withKnight, not derived from the seeds. */
  | { at: number; code: "knight" }
  /** A chapter mark of the own knight story (story_state.events) — added by withStory, seen only by its player. */
  | { at: number; code: "story"; text: string }
  | { at: number; code: "bride"; name: string; sex: "f" | "m"; other: string; away: boolean };

/** Homes whose completion brings a family (mirrors HOMES in people.ts). */
export const HOME_KINDS = new Set<Kind>(["hut", "suburb", "farmhouse", "cottage", "townhouse", "townhouse2", "fachwerk", "steinhaus", "handwerker", "patrician", "villa", "tenement"] as Kind[]);
/** Over long absences many small moments are summarised into one line. */
export const CHRON_DETAIL = 6;
/** Live overlays for single houses/families appear at most this often (real ms). */
export const FEST_GAP = 8 * 6e4;

/** Homes finished between two moments; time is interpolated from growth age, so it is purely derived. */
export function homesBetween(s: Seed, seeds: Seed[], from: number, to: number) {
  const a0 = effAge(s, seeds, from), a1 = effAge(s, seeds, to), out: { at: number; kind: Kind; x: number; y: number }[] = [];
  if (a1 <= a0) return out;
  const R = Math.ceil(reachOf(s, radiusOf(a1))) + 1;
  for (let y = s.y - R; y <= s.y + R; y++) for (let x = s.x - R; x <= s.x + R; x++) {
    const b = bornAt(x, y, s, seeds);
    if (!(b > a0 && b <= a1)) continue;
    const st = structureAt(x, y, seeds, to);
    if (!st || st.seed.id !== s.id || !HOME_KINDS.has(st.kind) || st.build != null) continue;
    out.push({ at: from + ((b - a0) / (a1 - a0)) * (to - from), kind: st.kind, x, y });
  }
  return out.sort((p, q) => p.at - q.at);
}
export type Chronicle = { from: number; to: number; events: ChronEvent[]; popFrom: number; popTo: number; taler: number; manual?: boolean };

/** Show the automatic letter after this long away; a quiet banner after a day. */
export const CHRON_LETTER = 5 * 864e5, CHRON_BANNER = 864e5, CHRON_MAX = 120 * 864e5;
const STEP = 6 * 3.6e6;
/** Real residents: everyone living in a finished home (same list the map shows). */
const pop = (s: Seed, seeds: Seed[], t: number) => citizensOf(townOf(s, seeds, t)).length;
const dominant = (now: number) => { const w = seasonAt(now); return (Object.keys(w) as Season[]).reduce((a, b) => (w[b] > w[a] ? b : a)); };

/** Groups time-sorted items by calendar day of the realm (UTC day buckets, display only). */
function byDay<T>(xs: T[], at: (x: T) => number): T[][] {
  const out: T[][] = [];
  let key = NaN;
  for (const x of xs) { const k = Math.floor(at(x) / 864e5); if (k !== key) { out.push([]); key = k; } out[out.length - 1]!.push(x); }
  return out;
}

/**
 * Rank rises inside the window on the STEP grid (step i = min(from + i·STEP, to), i = 1…n): step index → ranks reached there.
 * townRank is costly (a full household count), so instead of asking it at every step the first step reaching each
 * higher rank is found by bisection — 2 calls when the rank stays, about log2(n) more per rank gained.
 * Assumes the rank does not fall back inside the window (see chronicle-rank.test.ts); a rank reached and lost again
 * before `to` is not reported, as nothing stands for it at the end of the absence.
 */
export function rankRises(s: Seed, seeds: Seed[], from: number, to: number, rank: (s: Seed, seeds: Seed[], now: number) => number = townRank): Map<number, number[]> {
  // the same moments the chronicle loop walks (summed step by step, so fractional clocks land on identical values)
  const at = [from];
  for (let t = from + STEP; ; t += STEP) { at.push(Math.min(t, to)); if (t >= to) break; }
  const n = at.length - 1, seen = new Map<number, number>();
  const rankAt = (i: number) => { let r = seen.get(i); if (r === undefined) seen.set(i, (r = rank(s, seeds, at[i]!))); return r; };
  const out = new Map<number, number[]>();
  let lo = 1;
  for (let k = rankAt(0) + 1, top = rankAt(n); k <= top; k++) {
    let hi = n;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (rankAt(mid) >= k) hi = mid; else lo = mid + 1; }
    out.set(lo, [...(out.get(lo) ?? []), k]);
  }
  return out;
}

/** Events only (no population/taler summary): what the news badge, the live feasts and the control desk need.
 *  The summary walks residentTax for every day of the window, which is far too slow for a background check. */
export function chronicleEvents(s: Seed, seeds: Seed[], from: number, to: number): { from: number; to: number; events: ChronEvent[] } {
  from = chronFrom(s, from, to);
  const ev: ChronEvent[] = [];
  const rises = rankRises(s, seeds, from, to);
  let prevAge = effAge(s, seeds, from), prevSeason = dominant(from);
  for (let t = from + STEP, i = 1; ; t += STEP, i++) {
    const now = Math.min(t, to), age = effAge(s, seeds, now);
    for (const k of rises.get(i) ?? []) {
      ev.push({ at: now, code: "stage", stage: k });
      // player towns rebuild the mayor's seat when the real rank rises, never by elapsed time
      if (s.user_id && k >= 2 && k <= 4) ev.push({ at: now, code: "built", kind: seatKindForRank(k) });
    }
    LANDMARKS.forEach((l, i) => {
      if (!(l.at > prevAge && l.at <= age)) return;
      if (s.user_id && SEAT_KINDS.includes(l.kind) && l.kind !== "seat1") return;
      let x: number | undefined, y: number | undefined;
      for (const [k, list] of landmarkSpots(s)) if (list.includes(i)) { const [dx, dy] = k.split(",").map(Number); x = s.x + dx!; y = s.y + dy!; break; }
      const st = x != null && y != null ? structureAt(x, y, seeds, now) : null;
      ev.push({ at: now, code: "built", kind: st && l.kind === "watermill" && st.kind === "mill" ? "mill" : l.kind, ...(x != null && y != null ? { x, y } : {}) });
    });
    const se = dominant(now); if (se !== prevSeason) ev.push({ at: now, code: "season", season: se }); prevSeason = se;
    prevAge = age;
    if (now >= to) break;
  }
  for (const b of s.bought ?? []) {
    // treasury and guild upgrades are no buildings – no completion feast
    if (/^(chest|rank|fountain)\d$/.test(b.item) || /^(freimarkt|bauhuette|armen|fest|pflaster)\d+$/.test(b.item) || isAusbau(b.item) || isNothilfe(b.item) || isCivicMoney(b.item) || isStiftRow(b.item) || isAnkauf(b.item) || isMonumentInstalment(b.item)) continue;
    // monuments are celebrated once, when the last paid step is finished
    const mk = monumentOf(b.item);
    if (mk && b.item !== `${mk}${MONUMENT_DEFS[mk].n}`) continue;
    // bought buildings are celebrated when the builders finish, at the tile where they stand
    const kind = mk ? MONUMENT_DEFS[mk].kind : SPECIAL_KIND[b.item], site = kind ? specialTile(s, kind) : null;
    const at = mk ? monumentDone(s, seeds, mk) : site ? specialDone(s, seeds, b.at, kind) : b.at;
    if (at != null && at > from && at <= to) ev.push({ at, code: "bought", item: mk ? `${mk}1` : b.item, ...(site ? { x: site[0], y: site[1] } : {}) });
  }
  for (const l of links(seeds)) {
    if (l.a.id !== s.id && l.b.id !== s.id) continue;
    const o = l.a.id === s.id ? l.b : l.a;
    if (l.since > from && l.since <= to) ev.push({ at: l.since, code: "road", other: o.name, x: o.x, y: o.y });
    const tw = twinSince(l, seeds);
    if (tw != null && tw > from && tw <= to) ev.push({ at: tw, code: "twin", other: o.name });
  }
  const homes = homesBetween(s, seeds, from, to);
  if (homes.length > CHRON_DETAIL) {
    // summarised per calendar day, dated on that day — never all on the last day of the window
    for (const g of byDay(homes, (h) => h.at)) {
      if (g.length === 1) { const h = g[0]!; ev.push({ at: h.at, code: "house", kind: h.kind, x: h.x, y: h.y }, { at: Math.min(to, h.at + 6e5), code: "family", x: h.x, y: h.y }); }
      else { const at = g[g.length - 1]!.at; ev.push({ at, code: "houses", n: g.length }, { at: Math.min(to, at + 6e5), code: "families", n: g.length }); }
    }
  } else for (const h of homes) ev.push({ at: h.at, code: "house", kind: h.kind, x: h.x, y: h.y }, { at: Math.min(to, h.at + 6e5), code: "family", x: h.x, y: h.y });
  const tw = townOf(s, seeds, to);
  for (const w of tw.weddings) if (w.at > from && w.at <= to)
    // the place of the ceremony: the church portal (the couple's new home when the village has no church)
    ev.push({ at: w.at, code: "wedding", a: `${w.a.first} ${w.a.last}`, b: `${w.b.first} ${w.b.maiden ?? w.b.last}`, alliance: w.alliance, dowry: w.dowry, grand: w.grand, x: (tw.church ?? w.a.home)[0], y: (tw.church ?? w.a.home)[1] });
  for (const f of fires(s, to)) if (f.at > from) { const h = fireHouse(s, seeds, f); if (h) ev.push({ at: f.at, code: "fire", guarded: f.guarded, water: f.water, order: !!f.order, dead: f.dead, ...h }); } // no house struck: no news
  for (const f of floods(s, to)) if (f.at > from) { const fr = floodFront(f); ev.push({ at: f.at, code: "flood", x: Math.round(fr.x), y: Math.round(fr.y) }); }
  for (const r of raids(s, to)) if (r.at > from) ev.push({ at: r.at, code: "raid", loss: r.loss, caught: r.caught, x: s.x, y: s.y });
  const jm = journeymenTo(s, seeds, from, to);
  if (jm.length > CHRON_DETAIL) for (const g of byDay(jm, (w) => w.t1)) {
    const w = g[0]!;
    if (g.length === 1) ev.push({ at: w.t1, code: "journeyman", name: w.name, craft: w.craft, sex: w.sex, other: w.from.name });
    else ev.push({ at: g[g.length - 1]!.t1, code: "journeymen", n: g.length });
  }
  else for (const w of jm) ev.push({ at: w.t1, code: "journeyman", name: w.name, craft: w.craft, sex: w.sex, other: w.from.name });
  for (const w of bridesOf(s, seeds, from, to)) ev.push({ at: w.t1, code: "bride", name: w.name, sex: w.sex, away: w.from.id === s.id, other: (w.from.id === s.id ? w.to : w.from).name });
  for (const w of movesOf(s, seeds, from, to)) ev.push({ at: w.t1, code: "moved", name: w.name, away: w.from.id === s.id, other: (w.from.id === s.id ? w.to : w.from).name });
  for (const o of seeds) for (const g of o.letters ?? []) {
    if (g.to !== s.id) continue;
    const at = letterArrives(o, s, g.at);
    if (at > from && at <= to) ev.push({ at, code: "letter", id: g.id, other: o.name });
  }
  for (const o of orphanStays(s.decisions ?? [])) if (o.until > from && o.until <= to) ev.push({ at: o.until, code: "orphan", choice: o.choice });
  ev.sort((a, b) => a.at - b.at);
  // the camera flies to where a house really stands on the map (burg-ansicht.ts)
  for (const e of ev) if ("x" in e && e.x != null && e.y != null) [e.x, e.y] = tileView([e.x, e.y], seeds, to);
  return { from, to, events: ev };
}
/** The building a fire struck: the first burnable structure of this village on its tiles just before it broke out (display only). */
export function fireHouse(s: Seed, seeds: Seed[], f: Fire): { kind: Kind; x: number; y: number } | undefined {
  for (const q of f.tiles) for (const t of betroffen(s, seeds, q, f.at - 1)) {
    const x = t % MAP, y = Math.floor(t / MAP), st = structureAt(x, y, seeds, f.at - 1);
    if (st && st.seed.id === s.id && st.build == null && canBurn(st.homeKind ?? st.kind)) return { kind: st.kind, x, y };
  }
  return undefined;
}
export const fireKind = (s: Seed, seeds: Seed[], f: Fire): Kind | undefined => fireHouse(s, seeds, f)?.kind;
const chronFrom = (s: Seed, from: number, to: number) => Math.max(from, to - CHRON_MAX, Date.parse(s.created_at));

/**
 * Adds the accolade to a chronicle window. The knighthood is a database row of its own (knighthoods.created_at) and no
 * growth input, so it is not part of the seeds the chronicle is derived from: the caller hands the instant in.
 * Only inside the window (from, to], once, in time order; everything else stays as it was. Pure.
 */
export function withKnight<C extends { from: number; to: number; events: ChronEvent[] }>(c: C, knightedAt: number | null | undefined): C {
  if (knightedAt == null || !(knightedAt > c.from && knightedAt <= c.to) || c.events.some((e) => e.code === "knight")) return c;
  const events = [...c.events, { at: knightedAt, code: "knight" as const }].sort((a, b) => a.at - b.at);
  return { ...c, events };
}
/** Adds the own story's entries that fall into the window. */
export function withStory<C extends { from: number; to: number; events: ChronEvent[] }>(c: C, story: readonly { at: number; text: string }[]): C {
  const add = story.filter((e) => e.at > c.from && e.at <= c.to && !c.events.some((o) => o.code === "story" && o.at === e.at));
  if (!add.length) return c;
  return { ...c, events: [...c.events, ...add.map((e) => ({ at: e.at, code: "story" as const, text: e.text }))].sort((a, b) => a.at - b.at) };
}
export function chronicle(s: Seed, seeds: Seed[], from: number, to: number): Chronicle {
  const c = chronicleEvents(s, seeds, from, to);
  from = c.from;
  // taxBetween sums only the days inside the window: the same integers as taxEarned(to) − taxEarned(from), without walking the whole history
  return { ...c, popFrom: pop(s, seeds, from), popTo: pop(s, seeds, to), taler: taxBetween(s, from, to, seeds) + dowryEarned(s, to) - dowryEarned(s, from) - raidLoss(s, to) + raidLoss(s, from) };
}
