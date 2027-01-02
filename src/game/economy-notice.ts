/**
 * Wirtschaftsumbau – what the guide chapter and the one-time notice show (texts: lang/economy-guide.ts).
 * A section appears only where its rule is active for the reader's map at `now`, so nobody reads about a rule that does
 * not count for their village: D15 from monumentSince, Gemeinwesen / wood and stone with Gemeindebauten / Stiftungen
 * from their own switches (the lab map earlier, every public map from ECONOMY_PUBLIC_SINCE).
 *
 * The notice is shown once per account to players whose village existed before the D15 cut-over (to them something
 * changed; later founders simply find the rules in the guide). The receipt is a feast_reads row (owner-only, like the
 * feast parchments) merged with this browser's key; it is written when the shown notice is closed, never before.
 * Nothing here touches a village, a balance or a booking.
 */
import { ft1Active } from "./versorgung-ft1";
import { FT1_PLUS } from "./lang/versorgung-ft1";
import { FT2_1_TEXT } from "./lang/ft2-1";
import { ft21Active } from "./ft2-1";
import { encounterPack } from "./encounters";
import { ENCOUNTER_PACK } from "./lang/encounter-pack";
import { dorffragenActive } from "./dorffragen";
import { DORFFRAGEN_T } from "./lang/dorffragen";
import { ersatzActive } from "./ersatzwirkung";
import { ERSATZ_T } from "./lang/ersatzwirkung";
import { handelsabgabeActive } from "./handelsabgabe-ab";
import { HANDELS_T } from "./lang/handelsabgabe";
import { geldpaketActive } from "./geldpaket";
import { GELDPAKET_T } from "./lang/geldpaket";
import { meisterActive } from "./meister";
import { MEISTER_T, meisterGuide } from "./lang/meister";
import { platztauschSince } from "./platztausch";
import type { Lang } from "./i18n";
import { ECONOMY, stiftNeuText } from "./lang/economy-guide";
import { monumentSince } from "./monument-price";
import { gemeinwesenSince } from "./gemeinwesen";
import { resourcesSince } from "./resources";
import { STIFT_ABGABE_T } from "./lang/stiftabgabe";
import { stiftAbgabe, stiftNeu, stiftSince } from "./stiftungszeit";

/** Kill switch for the automatic one-time notices (d15 and p6): held back until the release; the guide chapter stays. */
export const ECONOMY_NOTICE_ENABLED = true;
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
/** The sections on wood and stone, in reading order — all shown where wood and stone run (`works`). Text only. */
// FT2-1 (ft2-1.ts): from ft21Since(realm) the material section names offices of honour as material-free (lang/ft2-1.ts)
const worksSections = (t: (typeof ECONOMY)[Lang], ft21: Pair | null = null): Pair[] => [t.resources, ft21 ?? t.material, t.kontor, t.ankauf, t.works, t.quota];
const stiftText = (lang: Lang, realm: string | null | undefined, now: number): Pair => (stiftAbgabe(realm, now) ? [STIFT_ABGABE_T[lang].guide[0], `${STIFT_ABGABE_T[lang].guide[1]} ${STIFT_ABGABE_T[lang].saving}`] : stiftNeu(realm, now) ? stiftNeuText(lang) : ECONOMY[lang].stift);
/** Geldpaket (geldpaket.ts): Spital and Waage, and the purchases that had no effect before. From P2-B10 on (meister.ts) the Meister has his own section. */
const geldpaketPairs = (lang: Lang, realm: string | null | undefined, now: number): Pair[] =>
  (meisterActive(realm, now) ? [GELDPAKET_T[lang].works, MEISTER_T[lang].buys, meisterGuide(lang, now >= (platztauschSince(realm) ?? Infinity))] : [GELDPAKET_T[lang].works, GELDPAKET_T[lang].buys]).map(([a, b]) => [a, b]);
/** Body of the one-time notice of the Geldpaket: what changed at its instant. */
export const geldpaketNotice = (lang: Lang, realm: string | null | undefined, now: number): Pair[] => [stiftText(lang, realm, now), ...geldpaketPairs(lang, realm, now), [...GELDPAKET_T[lang].truhe]];
/** Guide chapter: the always-true sections, then what is active on this map. */
export function economyChapter(lang: Lang, realm: string | null | undefined, now: number): [string, Pair[]] {
  const t = ECONOMY[lang], a = economyActive(realm, now);
  // Begegnungspaket (encounters.ts): its section from the pack's own instant on this map
  const pack: Pair[] = ersatzActive(realm, now) ? [[...ERSATZ_T[lang].guide]] : encounterPack(realm, now) ? [[...ENCOUNTER_PACK[lang].guide] as unknown as Pair] : [];
  if (dorffragenActive(realm, now) && !ersatzActive(realm, now)) pack.push([...DORFFRAGEN_T[lang].guide]);
  if (handelsabgabeActive(realm, now)) pack.push([...HANDELS_T[lang].guide]);
  // FT2-1 (ft2-1.ts): its section and the material text without offices of honour, only from ft21Since(realm)
  const ft21 = ft21Active(realm, now) ? FT2_1_TEXT[lang] : null;
  return [t.chapter, [t.quests, t.hud, t.care, ...(a.d15 ? [t.prices, t.rates, t.effects] : []), ...(a.gemeinwesen ? [t.gemeinwesen] : []), ...(a.works ? worksSections(t, ft21 ? [...ft21.material] as unknown as Pair : null) : []), ...(a.stift ? [stiftText(lang, realm, now)] : []), ...(geldpaketActive(realm, now) ? geldpaketPairs(lang, realm, now) : []), ...(ft1Active(realm, now) ? [FT1_PLUS[lang].guide] : []), ...(ft21 ? [[...ft21.guide] as unknown as Pair] : []), ...pack]];
}
/** Notice body: only what changed and is active on this map. */
export function economyNotice(lang: Lang, realm: string | null | undefined, now: number): Pair[] {
  const t = ECONOMY[lang], a = economyActive(realm, now);
  return [...(a.d15 ? [t.prices, t.rates, t.effects] : []), ...(a.gemeinwesen ? [t.gemeinwesen] : []), ...(a.works ? worksSections(t) : []), ...(a.stift ? [stiftText(lang, realm, now)] : [])];
}
/** Receipt key of the second notice: the public start of wood and stone, Gemeindebauten, Gemeinwesen and Stiftungen (P6). */
export const ECONOMY_NOTICE_P6_KEY = "notice:wirtschaft-2026-12-p6";
/** Due on a public map for a village founded before the start of the new economy, once that start has passed
 *  (the lab map had these rules step by step and gets no second notice). */
export const economyNoticeP6Due = (realm: string | null | undefined, createdAt: string, now: number) =>
  !!realm && realm !== "lab" && now >= resourcesSince(realm) && Date.parse(createdAt) < resourcesSince(realm);
/** Which notice a player is due: the newer one first (closing it also settles the older one — its rules are listed too). */
export const economyNoticeKind = (realm: string | null | undefined, createdAt: string, now: number): "p6" | "d15" | null =>
  economyNoticeP6Due(realm, createdAt, now) ? "p6"
  // public maps: nothing automatic before the public start of the new economy (the P6 notice names every rule)
  : realm && realm !== "lab" && now < resourcesSince(realm) ? null
  : economyNoticeDue(realm, createdAt, now) ? "d15" : null;
/** Body of the second notice: what happens to the village, how earlier purchases and begun projects are treated, the
 *  rules that are active, what to mind. */
export function economyNoticeP6(lang: Lang, realm: string | null | undefined, now: number): Pair[] {
  const t = ECONOMY[lang], a = economyActive(realm, now);
  return [t.notice2.village, t.notice2.old, ...(a.works ? worksSections(t) : []), ...(a.gemeinwesen ? [t.gemeinwesen] : []), ...(a.stift ? [stiftText(lang, realm, now)] : []), t.notice2.todo];
}
/** The notice is due for a village founded before the D15 cut-over of its map, once that cut-over has passed. */
export const economyNoticeDue = (realm: string | null | undefined, createdAt: string, now: number) =>
  now >= monumentSince(realm) && Date.parse(createdAt) < monumentSince(realm);
