/**
 * Trade levy of the trade buildings (docs/handelsabgabe.md, decision Stephan 2027-01-01). SWITCHED OFF (handelsabgabe-ab.ts).
 *
 * Stiftungen closed from the instant on (stiftungszeit.ts, docs/stiftung-abgabe.md) bring 2 hundredths each, at most five per village.
 *
 * Until the common instant of the food coupling, Markthalle, Börse, Artushof (Oper) and Leuchtturm speed up growth. Bought growth lets
 * families move in earlier and can cost households later, which the daily limit of zero forbids. From the instant on these buildings bring
 * Mark per inhabitant and village day instead, added to the resident tax; every other effect they have stays (Markthalle: supply building
 * and civic works; Leuchtturm: supply, sea way; merchants, prestige).
 *
 * Growth hours earned by then stay for ever: world.ts handelsguthaben freezes what the buildings had added at the instant.
 * Money of the day = floor((15 for the trade charter + levy) hundredths × inhabitants / 100): one sum, rounded once (resident-tax.ts).
 * TypeScript only; the trusted server books the day as tax, the database has no copy of the rule.
 */
import { handelsabgabeActive } from "./handelsabgabe-ab";
import { stiftWirksam } from "./stiftungszeit";
import { VERSUCH } from "./versuch";
import { lighthouseDone, operaDone, schuettingDone, type Seed } from "./world";

/** Hundredths of a Mark per inhabitant and day. Börse: for each of its four finished steps; Oper: 1 with step 3, 2 more with step 4; Leuchtturm: with step 3. */
export const ABGABE = { satzung: 15, markthalle: 2, boerse: 2, oper: [0, 0, 0, 1, 3], leuchtturm: 1, stiftung: 2 } as const;
export type Handelsabgabe = Readonly<{ markthalle: number; boerse: number; oper: number; leuchtturm: number; stiftung: number }>;
export const KEINE_ABGABE: Handelsabgabe = { markthalle: 0, boerse: 0, oper: 0, leuchtturm: 0, stiftung: 0 };
/** What each building brings at `at`, in hundredths. Each building counts once: a village can hold only one of each, and every step has one row. */
export function handelsabgabe(s: Seed, at: number): Handelsabgabe {
  if (!handelsabgabeActive(s.realm, at)) return KEINE_ABGABE;
  return {
    markthalle: (s.bought ?? []).some((b) => b.item === "markethall" && b.at <= at) ? ABGABE.markthalle : 0,
    boerse: ABGABE.boerse * Math.min(4, schuettingDone(s, at)),
    oper: ABGABE.oper[Math.min(4, operaDone(s, at))]!,
    leuchtturm: lighthouseDone(s, at) >= 3 ? ABGABE.leuchtturm : 0,
    stiftung: ABGABE.stiftung * stiftWirksam(s, at),
  };
}
export const abgabeSumme = (a: Handelsabgabe): number => a.markthalle + a.boerse + a.oper + a.leuchtturm + a.stiftung;
/** The levy part of a day's tax: trade charter and buildings together, rounded down once. Before the instant exactly the old charter rule. */
export function abgabeMark(s: Seed, at: number, population: number): number {
  const charter = s.charter?.path === "trade" && s.charter.at <= at;
  if (!handelsabgabeActive(s.realm, at)) return charter ? Math.floor(0.15 * population) : 0;
  return Math.floor(((charter ? ABGABE.satzung : 0) + abgabeSumme(handelsabgabe(s, at))) * population / 100);
}
/** What the Stiftungen alone add to the day's tax at `at` (part of the one rounded sum). */
export function stiftAnteil(s: Seed, at: number, population: number): number {
  if (!handelsabgabeActive(s.realm, at)) return 0;
  const satzung = s.charter?.path === "trade" && s.charter.at <= at ? ABGABE.satzung : 0, a = handelsabgabe(s, at);
  return abgabeMark(s, at, population) - Math.floor((satzung + abgabeSumme(a) - a.stiftung) * population / 100);
}
/** Daily tax the price of a new Stiftung is reckoned from: the booked one; in Versuch C (versuch.ts, off) without what earlier Stiftungen bring. */
export const stiftPreisSteuer = (s: Seed, at: number, tax: number, population: number): number => (VERSUCH.preisOhneStiftung ? Math.max(0, tax - stiftAnteil(s, at, population)) : tax);
