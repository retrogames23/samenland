/**
 * D15 – Monumentpreise bis zur Hansestadt (Wirtschaftsumbau, migration 0172). No imports: every module may use it.
 *
 * From monumentSince(realm): 2026-12-01 00:00 UTC on EVERY map, lab and public alike (migration 0176; a seed without a
 * realm — test fixtures, the offline simulation — keeps the placeholder and so the old rules):
 * - Prices: a monument BEGUN from the cut-over on (its step 1 row is dated at or after it) costs MONUMENT_PRICES_NEW.
 *   A monument begun earlier is finished at the old prices (MONUMENT_PRICES_OLD = economy.ts MONUMENTS); steps already
 *   bought keep their row and are never recomputed. The Oper (Hansestadt phase) and the Glockenturm keep their prices,
 *   the first lighthouse step (it opens the sea way) too. Mirrors DB monument_step_price.
 * - Instalments: every step may be paid in free part amounts, rows `<step>:r<n>` with the amount as cost (the
 *   Gemeindebau pattern, civic.ts); the step row itself then costs the rest. Mirrors DB monument_deposit_price.
 * - Material: stays on the old price (resources.ts INVESTMENT_PRICE ↔ DB monument_base_price) — never scaled.
 * - Effects of Dom, Universität and Klostergarten (monumentEffects): see sickness.ts, households.ts, prosperity.ts.
 */
export const MONUMENT_LAB_SINCE = Date.UTC(2026, 11, 1);
/** Public maps: the same instant as lab (0176). */
export const MONUMENT_PUBLIC_SINCE = MONUMENT_LAB_SINCE;
/** No realm (fixtures, simulation): never. */
export const MONUMENT_SINCE = Date.UTC(2100, 0, 4);
export const monumentSince = (realm: string | null | undefined) => (globalThis as { __D15_OFF?: boolean }).__D15_OFF ? MONUMENT_SINCE : (realm === "lab" ? MONUMENT_LAB_SINCE : realm ? MONUMENT_PUBLIC_SINCE : MONUMENT_SINCE);
/** New effects of Dom, Universität and Klostergarten count at instant `at` (never for an earlier instant). */
export const monumentEffects = (realm: string | null | undefined, at: number) => at >= monumentSince(realm);

export const MONUMENT_PRICES_OLD: Record<string, readonly number[]> = {
  belfry: [400, 500, 600, 700], theater: [500, 700, 900], cathedral: [800, 1000, 1200, 1400, 1600],
  university: [700, 900, 1100, 1300], exchange: [700, 900, 1100, 1300], orangery: [500, 700, 900], opera: [1200, 1500, 1800, 2100],
  harvest: [450, 600, 750], guildtower: [450, 600, 750], lighthouse: [450, 600, 750],
};
/** Variante F (Stephan, D15): Kleinstadt ×10 (Glockenturm and lighthouse step 1 unchanged), Handelsstadt ×35; Oper unchanged. */
export const MONUMENT_PRICES_NEW: Record<string, readonly number[]> = {
  belfry: [400, 500, 600, 700], theater: [5000, 7000, 9000], cathedral: [28000, 35000, 42000, 49000, 56000],
  university: [24500, 31500, 38500, 45500], exchange: [24500, 31500, 38500, 45500], orangery: [17500, 24500, 31500], opera: [1200, 1500, 1800, 2100],
  harvest: [4500, 6000, 7500], guildtower: [4500, 6000, 7500], lighthouse: [450, 6000, 7500],
};
const STEP_RE = /^(belfry|theater|cathedral|university|exchange|orangery|opera|harvest|guildtower|lighthouse)([1-9])$/;
const RATE_RE = /^(belfry|theater|cathedral|university|exchange|orangery|opera|harvest|guildtower|lighthouse)([1-9]):r[1-9][0-9]*$/;
/** Instalment row of a monument step (`<step>:r<n>`): money only — no building, no chronicle entry, no civic work. */
export const isMonumentInstalment = (item: string) => RATE_RE.test(item);
export const monumentDeposit = (step: string, n: number) => `${step}:r${n}`;
const rateOf = (step: string) => new RegExp(`^${step}:r[1-9][0-9]*$`);
type Bought = readonly { item: string; at: number }[] | undefined;
/** The monument was begun before the cut-over (its first step row is older): old prices to the end. */
export function monumentOldPrice(step: string, bought: Bought, realm: string | null | undefined, now: number): boolean {
  const m = STEP_RE.exec(step); if (!m) return true;
  const first = (bought ?? []).find((b) => b.item === `${m[1]}1`);
  return first ? first.at < monumentSince(realm) : now < monumentSince(realm);
}
/** Full price of a monument step for this village now (DB monument_step_price). */
export function monumentStepPrice(step: string, bought: Bought, realm: string | null | undefined, now: number): number {
  const m = STEP_RE.exec(step); if (!m) return NaN;
  return (monumentOldPrice(step, bought, realm, now) ? MONUMENT_PRICES_OLD : MONUMENT_PRICES_NEW)[m[1]!]![+m[2]! - 1]!;
}
/** Instalments already paid towards a step (sum of its `<step>:r<n>` rows) and their count. */
export function monumentPaid(rows: readonly { item: string; cost: number }[], step: string) {
  const re = rateOf(step); let paid = 0, n = 0;
  for (const r of rows) if (re.test(r.item)) { paid += r.cost; n++; }
  return { paid, n };
}
/** Instalments are possible from the cut-over on, for every step (old-priced monuments and the Oper included). */
export const monumentInstalments = (realm: string | null | undefined, now: number) => now >= monumentSince(realm);

/** Dom step 4 (Domspital, finished): household capacity like half a Gemeinwesen unit (households.ts). */
export const DOM_CAPACITY = 0.5;
/** Klostergarten (all three steps finished): household capacity like a quarter food building (households.ts). */
export const ORANGERY_FOOD = 0.25;
/** D10b (Masterplan 4.2, audit proposal K1: "je Bau als Gemeinwerk zählen"): Windmühlenreihe and Hammerwerk count as one
 *  civic work each from the switch (prosperity.ts), exactly like the other way buildings (Großspeicher, Steinmetzhütte,
 *  Räucherei) — until then they only had workers and a task counter. The Ausbaustufen named in the same proposal stay
 *  untouched (ausbau.ts: never growth, households or tax). The Salzkontor, their coastal sibling, has its sea way. */
export const WAY_WORKS: Record<string, number> = { millrow: 1, hammerworks: 1 };
/** D5 (Masterplan 4.2, audit candidate K3a: "zählt als Versorgung für die Haushaltskapazität"): the finished Marktbrunnen
 *  step 3 (Brunnensäule) counts as one supply building in the household capacity (households.ts) — only there, not in the
 *  care gate; until then the step only had its night light. Steps 1 and 2 (fire protection) are not reinterpreted. */
export const FOUNTAIN_FOOD = 1;
/** Universität: Wohlstand points by finished steps — 1 lecturers, 2 chancery and messengers, 4 doctorate (prosperity.ts). */
export const UNIVERSITY_PROSPER = [0, 2, 4, 4, 6] as const;
