/** Rollenspiel: Textauswahl mit Rückfall. Eine Lücke blendet nie eine Szene aus und zeigt nie Deutsch in einer anderen Sprache. */
import type { Lang } from "../../i18n";

/** Text oder ausdrücklicher Vermerk, dass der Originaldialog noch fehlt. */
export type TextEntry = string | { readonly missing: string };
export type Catalog = Readonly<Record<string, TextEntry>>;
export type Catalogs = Readonly<Partial<Record<Lang, Catalog>>>;
export type Shown =
  | { readonly kind: "text"; readonly text: string; readonly lang: Lang }
  | { readonly kind: "missing"; readonly note: string };

const at = (c: Catalog | undefined, key: string): TextEntry | undefined =>
  c && Object.hasOwn(c, key) ? c[key] : undefined;

/**
 * Reihenfolge: eigene Sprache, neutraler Text desselben Knotens in der eigenen Sprache, dann beides auf Englisch.
 * Ein als fehlend markierter Text wird als solcher gezeigt und nicht durch einen anderen ersetzt.
 */
export function pickText(cats: Catalogs, lang: Lang, key: string, neutral = key): Shown {
  for (const l of [lang, "en"] as const)
    for (const k of [key, neutral]) {
      const e = at(cats[l], k);
      if (typeof e === "string") return { kind: "text", text: e, lang: l };
      if (e) return { kind: "missing", note: e.missing };
    }
  return { kind: "missing", note: key };
}
/** Anzeige im Prototyp; der Platzhalter ist absichtlich nicht mit einem Dialog zu verwechseln. */
export const render = (s: Shown): string =>
  s.kind === "text" ? s.text : `[TEXT FEHLT: ${s.note}]`;
