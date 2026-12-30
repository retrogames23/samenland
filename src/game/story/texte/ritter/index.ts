/**
 * Texte der Rittergeschichte, Deutsch und Englisch. Die übrigen sechs Sprachen zeigen Englisch (texte/text.ts pickText),
 * bis übersetzte Fassungen abgenommen sind. Schlüssel: „szene.knoten…“, siehe szenen/bau.ts.
 */
import type { Catalog, Catalogs } from "../text";
import { DE_1 } from "./de1";
import { DE_2 } from "./de2";
import { DE_3 } from "./de3";
import { DE_4 } from "./de4";
import { DE_5 } from "./de5";
import { DE_6 } from "./de6";
import { EN_1 } from "./en1";
import { EN_2 } from "./en2";
import { EN_3 } from "./en3";
import { EN_4 } from "./en4";
import { EN_5 } from "./en5";
import { EN_6 } from "./en6";

type Teil = Readonly<Record<string, Readonly<Record<string, string>>>>;
const flach = (...teile: Teil[]): Catalog =>
  Object.fromEntries(
    teile.flatMap((t) =>
      Object.entries(t).flatMap(([szene, x]) =>
        Object.entries(x).map(([k, v]) => [`${szene}.${k}`, v]),
      ),
    ),
  );
export const RITTER_TEXTE: Catalogs = {
  de: flach(DE_1, DE_2, DE_3, DE_4, DE_5, DE_6),
  en: flach(EN_1, EN_2, EN_3, EN_4, EN_5, EN_6),
};
