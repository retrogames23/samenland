/**
 * P4 Stiftungszeit (D11, additive) — the dependency-free core of stiftung.ts, so sickness.ts can read it without an
 * import cycle (resources.ts → world.ts → … → sickness.ts). Rules and wording: see stiftung.ts.
 */
import { geldpaketActive, geldpaketSince } from "./geldpaket";
import { handelsabgabeActive, handelsabgabeSince } from "./handelsabgabe-ab";
import type { Seed } from "./world";
import { VERSUCH } from "./versuch";
import { ECONOMY_NEVER, ECONOMY_PUBLIC_SINCE } from "./economy-since";

/** Every purchase row of a Stiftung (the same as civic.ts STIFT_ROW_RE, without its imports). */
export const STIFT_ROW = /^stift:(spital|waage):[1-9][0-9]*(:r[1-9][0-9]*|:k)?$/;
export const STIFT_BAUTEN = ["spital", "waage"] as const;
export type StiftBau = (typeof STIFT_BAUTEN)[number];
export const isStiftBau = (b: string): b is StiftBau =>
  (STIFT_BAUTEN as readonly string[]).includes(b);

/** Price of a stage: this many times the last booked daily tax, fixed when the stage is opened. */
export const STIFT_TAX_DAYS = 4;
/** Material of every stage. */
export const STIFT_NEED = { wood: 30, stone: 20 } as const;
const DAY = 864e5;
/** Stiftungszeit one close gives. */
export const STIFT_DAYS = 14;
/** The store of Stiftungszeit never exceeds this (checked again by the close itself). */
export const STIFT_MAX_DAYS = 28;
/** A new stage opens only while at most this much Stiftungszeit is left (exactly this much is allowed). */
export const STIFT_OPEN_REST_DAYS = 14;
/** At least this long between two openings at the same Bau. */
export const STIFT_PAUSE_DAYS = 7;
/** The one extra factor while a Bau is endowed: Spital sickness risk, Waage Kontor prices. */
export const STIFT_FACTOR = 0.85;
export const STIFT_MS = STIFT_DAYS * DAY,
  STIFT_MAX_MS = STIFT_MAX_DAYS * DAY,
  STIFT_OPEN_REST_MS = STIFT_OPEN_REST_DAYS * DAY,
  STIFT_PAUSE_MS = STIFT_PAUSE_DAYS * DAY;

/**
 * Start of Stiftungen per map (DB stift_since, migrations 0165, 0169 and 0182). The admin test map `lab` since
 * 2026-11-28 00:00 UTC (0169); every public map — europe, us-west, us-east, asia and their overflow maps — from the
 * common start of the new economy (P6, economy-since.ts, migration 0182; D7 and D8 decided by Stephan 2026-12-01).
 * Stiftungen never act backwards (every row is a player action), so a start in the past books nothing.
 */
export const STIFT_SINCE = ECONOMY_PUBLIC_SINCE;
export const STIFT_SINCE_LAB = Date.UTC(2026, 10, 28);
export const stiftSince = (realm: string | null | undefined) => (realm === "lab" ? STIFT_SINCE_LAB : realm ? STIFT_SINCE : ECONOMY_NEVER);

/**
 * New rule of the Stiftungen (Beschlüsse P2-B11 bis B14 vom 10.12.2026, 10 % bestätigt von Stephan am 26.12.2026; docs/stiftung-wachstum.md):
 *  - a stage costs STIFT_TAX_DAYS_NEU daily taxes instead of STIFT_TAX_DAYS,
 *  - a Bau can be endowed once its stage 1 is fully PAID (before: once it stands),
 *  - every endowed Bau lets the village grow STIFT_GROWTH faster (stiftGrowthHours; two Bauten add up).
 * Everything else stays: Stiftungszeit, 28-day store, pause, Vorrang, material, sickness and Kontor factor.
 *
 * Switch: the instant of the Geldpaket (geldpaket.ts), the same in the database (stift_neu_since, migration 0234). Hours before it never count,
 * so no booked tax day and no past population changes.
 */
export const stiftNeuSince = geldpaketSince;
export const stiftNeu = geldpaketActive;
export const STIFT_TAX_DAYS_NEU = 7;
export const STIFT_GROWTH = 0.1;

/**
 * Lasting levy instead of growth (docs/stiftung-abgabe.md, decision Stephan 2027-01-01; SWITCHED OFF, DB template docs/sql/stiftung-abgabe).
 * From the common instant T of the food coupling (stiftAbgabeSince, the same as the trade levy):
 *  - a stage closed from T on brings 0.02 Mark per inhabitant and day for good (handelsabgabe.ts), at most STIFT_STUFEN_MAX such stages per
 *    VILLAGE, both Bauten together; no further one is sold then, so nobody pays for a stage without the effect,
 *  - a stage opened from T on costs STIFT_TAX_DAYS daily taxes again; one opened before and not closed yet is changed to that price, and what was
 *    paid beyond it is credited (DB stift_umstellen),
 *  - a stage closed before T keeps its growth; what its Stiftungszeit still had to run is credited at once at T (stiftGrowthHours), and it
 *    does not count toward the five.
 * Access (stage 1 paid), Stiftungszeit, sickness and Kontor factor, pause, Vorrang and material stay.
 */
export const stiftAbgabeSince = handelsabgabeSince;
export const stiftAbgabe = handelsabgabeActive;
export const STIFT_STUFEN_MAX = 5;
/** Price of a stage opened at `at`: does the sevenfold price of the Geldpaket apply? */
export const stiftTeuer = (realm: string | null | undefined, at: number) => stiftNeu(realm, at) && !stiftAbgabe(realm, at);

/** Row names (DB purchase_guard, migration 0165). */
export const stiftMarker = (bau: StiftBau, n: number) => `stift:${bau}:${n}`;
export const stiftDeposit = (bau: StiftBau, n: number, m: number) => `stift:${bau}:${n}:r${m}`;
export const stiftKontor = (bau: StiftBau, n: number) => `stift:${bau}:${n}:k`;
const MARKER_RE = /^stift:(spital|waage):([1-9][0-9]*)$/;
export const isStiftMarker = (item: string) => MARKER_RE.test(item);
/** Deposit rows of one stage. */
export const isStiftDeposit = (bau: StiftBau, n: number, item: string) =>
  STIFT_ROW.test(item) && item.startsWith(`stift:${bau}:${n}:r`);

/** Price of a stage opened now (DB stift_open): STIFT_TAX_DAYS, while `teuer` (stiftTeuer) STIFT_TAX_DAYS_NEU, × last booked daily tax. */
export const stiftPrice = (lastTax: number, teuer = false) => (teuer ? STIFT_TAX_DAYS_NEU : STIFT_TAX_DAYS) * Math.max(0, Math.round(lastTax));

/** New end of the Stiftungszeit when a stage is closed at `at` (2.1): the 14 days start at the running end, else now. */
export const stiftExtend = (at: number, until: number | null) =>
  Math.max(at, until ?? at) + STIFT_MS;
/** May a close at `at` be booked? Never an end further than STIFT_MAX_DAYS away (second guard of the 28-day limit). */
export const stiftCloseAllowed = (at: number, until: number | null) =>
  VERSUCH.stiftFrei || stiftExtend(at, until) <= at + STIFT_MAX_MS;

/** One closed stage: when it was closed and the end of the Stiftungszeit booked with it. */
export type StiftSpan = { n: number; at: number; until: number };
type Bought = NonNullable<Seed["bought"]>;
const spanCache = new WeakMap<Bought, { len: number; by: Record<StiftBau, StiftSpan[]> }>();
/**
 * The closes of a Bau in time order with their booked ends, folded from the marker rows alone (their created_at is
 * the close instant). Mirrors DB stift_stages.until_at exactly: until = max(at, previous until) + 14 days.
 */
export function stiftSpans(s: Pick<Seed, "bought">, bau: StiftBau): StiftSpan[] {
  const bought = s.bought;
  if (!bought?.length) return [];
  const hit = spanCache.get(bought);
  if (hit && hit.len === bought.length) return hit.by[bau];
  const by: Record<StiftBau, StiftSpan[]> = { spital: [], waage: [] };
  const rows = bought
    .map((b) => ({ m: MARKER_RE.exec(b.item), at: b.at }))
    .filter((r): r is { m: RegExpExecArray; at: number } => r.m !== null)
    .sort((a, b) => a.at - b.at || Number(a.m[2]) - Number(b.m[2]));
  for (const r of rows) {
    const list = by[r.m[1] as StiftBau];
    const prev = list.length ? list[list.length - 1]!.until : null;
    list.push({ n: Number(r.m[2]), at: r.at, until: stiftExtend(r.at, prev) });
  }
  spanCache.set(bought, { len: bought.length, by });
  return by[bau];
}
/** End of the Stiftungszeit as booked by `at` (the latest close up to then); null = never endowed by then. */
export function stiftUntil(s: Pick<Seed, "bought">, bau: StiftBau, at: number): number | null {
  let until: number | null = null;
  for (const sp of stiftSpans(s, bau)) {
    if (sp.at > at) break;
    until = sp.until;
  }
  return until;
}
/** Stages closed from the instant of the levy on and by `at`, both Bauten together (DB stift_stufen without the open ones). */
export function stiftStufen(s: Pick<Seed, "bought" | "realm">, at: number): number {
  const ab = stiftAbgabeSince(s.realm); if (ab === null || at < ab) return 0;
  return STIFT_BAUTEN.reduce((n, b) => n + stiftSpans(s, b).filter((x) => x.at >= ab && x.at <= at).length, 0);
}
/** How many of them bring the levy. */
export const stiftWirksam = (s: Pick<Seed, "bought" | "realm">, at: number): number => (VERSUCH.stiftFrei ? stiftStufen(s, at) : Math.min(STIFT_STUFEN_MAX, stiftStufen(s, at)));
/** Is the Bau endowed at `at`? (now < Ende, with the end booked by then — DB stift_endowed_at.) */
export function stiftEndowed(s: Pick<Seed, "bought">, bau: StiftBau, at: number): boolean {
  const until = stiftUntil(s, bau, at);
  return until !== null && at < until;
}
/** Stiftungszeit left at `at` in ms (0 = none). */
export function stiftRest(s: Pick<Seed, "bought">, bau: StiftBau, at: number): number {
  const until = stiftUntil(s, bau, at);
  return until === null ? 0 : Math.max(0, until - at);
}
/**
 * New rule: village hours gained by `now` (world.ts effAge, exactly like the boons of the encounters): STIFT_GROWTH of every hour a Bau was endowed
 * since the switch, each Bau for itself. A gap between two Stiftungen gives nothing, a stage in store only moves the end.
 * From the instant of the levy on: what the stages closed before it still had to run counts at once, later stages give no growth.
 */
export function stiftGrowthHours(s: Pick<Seed, "bought" | "realm">, now: number): number {
  const since = stiftNeuSince(s.realm); if (since === null || now <= since) return 0;
  const ab = stiftAbgabeSince(s.realm), gutgeschrieben = ab !== null && now >= ab; let ms = 0;
  for (const b of STIFT_BAUTEN) { let end = since; for (const x of stiftSpans(s, b)) { if (ab !== null && x.at >= ab) break; const from = Math.max(x.at, end), to = gutgeschrieben ? x.until : Math.min(now, x.until); if (to > from) ms += to - from; end = Math.max(end, x.until); } }
  return ms / 3.6e6 * STIFT_GROWTH;
}
/** Whole days shown for a rest: rounded up (2.1 "die Anzeige rundet die Resttage auf"). */
export const stiftRestDays = (ms: number) => Math.max(0, Math.ceil(ms / DAY - 1e-9));
