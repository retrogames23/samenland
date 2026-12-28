import { de } from "./de";
import { en } from "./en";
import { RITTER_TEXTE } from "./ritter";
import type { Catalogs } from "./text";

/** Texte aller Szenen, für Tests. Das Spiel lädt nur texte/ritter. */
export const TEXTS: Catalogs = {
  de: { ...de, ...RITTER_TEXTE.de },
  en: { ...en, ...RITTER_TEXTE.en },
};
