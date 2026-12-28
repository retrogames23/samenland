import type { Lang } from "@/game/i18n";
import { pickText } from "@/game/story/texte/text";
import { RITTER_TEXTE } from "@/game/story/texte/ritter";

export type Anrede = {
  name: string;
  dorf: string;
  schulze: string;
  gender: "m" | "w" | "d" | null;
};

const HERR: Record<"de" | "en", Record<"m" | "w" | "d", string>> = {
  // ohne Angabe „männlich“ wie in address.ts; für „d“ entfällt die Anrede, sie steht immer hinter einem Komma
  de: { m: ", Herr", w: ", Herrin", d: "" },
  en: { m: ", sir", w: ", my lady", d: "" },
};

/** Text der Geschichte in der Sprache des Spielers, sonst Englisch, mit Anrede und Namen. */
export function storyText(lang: Lang, a: Anrede, key: string, neutral = key): string {
  const s = pickText(RITTER_TEXTE, lang, key, neutral);
  if (s.kind !== "text") return "";
  const l = s.lang === "de" ? "de" : "en";
  return s.text
    .replaceAll(", {herr}", HERR[l][a.gender ?? "m"])
    .replaceAll("{name}", a.name)
    .replaceAll("{dorf}", a.dorf)
    .replaceAll("{schulze}", a.schulze);
}
/** Sprache, in der die Geschichte tatsächlich erscheint; für lang- und dir-Angaben. */
export const storyLang = (lang: Lang): "de" | "en" => (lang === "de" ? "de" : "en");
