import { LOCALE, type Lang } from "../i18n";
import { FT2_4_SINCE, ft24Active } from "../ft2-4";
import { AUSBAU } from "./ausbau";

/**
 * FT2-4 + FT5b-0 (ft2-4.ts, migration 0211 + the activation migration, docs/ft2-4.md): the purchase text of Speicher 3
 * (granary3) lives in lang/ausbau.ts and names only the real effect (+150 storage for wood and for stone). It is shown
 * from the FT2-4 instant on — the same instant from which resource_cap counts the step. Before it the step is not offered
 * (ausbau.ts status "notYet") and its effect line stays hidden; the card says from when it can be bought. The former larder
 * text („Vorratskammer: weitere +60 Getreide Lagerplatz“) is gone from the code. Speicher 2 (granary2) is not part of this
 * (K5 open).
 */
type Text = { notYet: (date: string | null) => string };
export const FT2_4_TEXT: Record<Lang, Text> = {
  de: { notYet: (d) => (d ? `Erhältlich ab ${d}.` : "Noch nicht erhältlich.") },
  en: { notYet: (d) => (d ? `Available from ${d}.` : "Not available yet.") },
  fr: { notYet: (d) => (d ? `Disponible à partir du ${d}.` : "Pas encore disponible.") },
  es: { notYet: (d) => (d ? `Disponible a partir del ${d}.` : "Todavía no disponible.") },
  ar: { notYet: (d) => (d ? `متاح ابتداءً من ${d}.` : "غير متاح بعد.") },
  hi: { notYet: (d) => (d ? `${d} से उपलब्ध।` : "अभी उपलब्ध नहीं।") },
  zh: { notYet: (d) => (d ? `${d}起可购买。` : "尚未开放。") },
  ja: { notYet: (d) => (d ? `${d}から購入可能。` : "まだ購入できません。") },
};
/** The FT2-4 instant as a date in the player's language (it is a UTC day start), or null while none is set. */
export const ft24Date = (lang: Lang): string | null =>
  FT2_4_SINCE == null
    ? null
    : new Date(FT2_4_SINCE).toLocaleDateString(LOCALE[lang], { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
/** The effect line of an Ausbau step for `realm` at `at`; null for Speicher 3 before FT2-4 holds (nothing promised early). */
export const ausbauStepText = (k: string, lang: Lang, realm: string | null | undefined, at: number): string | null =>
  k === "granary3" && !ft24Active(realm, at) ? null : (AUSBAU[lang].steps[k]?.[1] ?? "");
