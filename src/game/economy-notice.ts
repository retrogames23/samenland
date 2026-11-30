/**
 * Wirtschaftsumbau – what the guide chapter and the one-time notice show (texts: lang/economy-guide.ts).
 * A section appears only where its rule is active for the reader's map at `now`, so nobody reads about a rule that does
 * not count for their village: D15 from monumentSince, Gemeinwesen / wood and stone with Gemeindebauten / Stiftungen
 * from their own switches (today the lab map only).
 *
 * The notice is shown once per account to players whose village existed before the D15 cut-over (to them something
 * changed; later founders simply find the rules in the guide). The receipt is a feast_reads row (owner-only, like the
 * feast parchments) merged with this browser's key; it is written when the shown notice is closed, never before.
 * Nothing here touches a village, a balance or a booking.
 */
import type { Lang } from "./i18n";
import { ECONOMY } from "./lang/economy-guide";
import { monumentSince } from "./monument-price";
import { gemeinwesenSince } from "./gemeinwesen";
import { resourcesSince } from "./resources";
import { stiftSince } from "./stiftungszeit";

/** Receipt key in feast_reads (at most 40 characters) and in localStorage (`samenland:notice:<user>:<key>`). */
export const ECONOMY_NOTICE_KEY = "notice:wirtschaft-2026-12";
type Pair = [string, string];
export type EconomyActive = { d15: boolean; gemeinwesen: boolean; works: boolean; stift: boolean };

export const economyActive = (realm: string | null | undefined, now: number): EconomyActive => ({
  d15: now >= monumentSince(realm),
  gemeinwesen: now >= gemeinwesenSince(realm),
  works: !!realm && now >= resourcesSince(realm),
  stift: now >= stiftSince(realm),
});
/** Guide chapter: the always-true sections, then what is active on this map. */
export function economyChapter(lang: Lang, realm: string | null | undefined, now: number): [string, Pair[]] {
  const t = ECONOMY[lang], a = economyActive(realm, now);
  return [t.chapter, [t.quests, t.hud, t.care, ...(a.d15 ? [t.prices, t.rates, t.effects] : []), ...(a.gemeinwesen ? [t.gemeinwesen] : []), ...(a.works ? [t.works] : []), ...(a.stift ? [t.stift] : [])]];
}
/** Notice body: only what changed and is active on this map. */
export function economyNotice(lang: Lang, realm: string | null | undefined, now: number): Pair[] {
  const t = ECONOMY[lang], a = economyActive(realm, now);
  return [...(a.d15 ? [t.prices, t.rates, t.effects] : []), ...(a.gemeinwesen ? [t.gemeinwesen] : []), ...(a.works ? [t.works] : []), ...(a.stift ? [t.stift] : [])];
}
/** The notice is due for a village founded before the D15 cut-over of its map, once that cut-over has passed. */
export const economyNoticeDue = (realm: string | null | undefined, createdAt: string, now: number) =>
  now >= monumentSince(realm) && Date.parse(createdAt) < monumentSince(realm);
