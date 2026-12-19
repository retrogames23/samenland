import type { Lang } from "./i18n";
import { BOOK, type Book } from "./lang/book";
import { BOOK_AP3_WOHNRAUM } from "./lang/book-ap3";
import { PLAN_DEMAND_SINCE } from "./world";

/**
 * Dorfbuch zum Zeitpunkt `now` (Release FT1 + AP3). Bis zum Stichtag PLAN_DEMAND_SINCE zeigt es BOOK unverändert – der
 * Text der alten Regel, die bis dahin gilt. Ab dem Stichtag steht im Abschnitt „Wohnraum, Zuzug & Wegzug“ der Text der
 * bedarfsabhängigen Dorfplanung mit dem Gründungsschutz (lang/book-ap3.ts, acht Sprachen). Der Abschnitt wird an seiner
 * Lage im deutschen Buch gefunden (gleiche Lage in jeder Sprache: book-ap3.test.ts). Nur Anzeige, keine Regel.
 */
const DE_TITLE = "Wohnraum, Zuzug & Wegzug";
const after = new Map<Lang, Book["chapters"]>();
export function bookChapters(lang: Lang, now: number, since = PLAN_DEMAND_SINCE): Book["chapters"] {
  if (now < since) return BOOK[lang].chapters;
  let ch = after.get(lang);
  // BOOK grows once at module load (book.ts pushes its later chapters); a copy made after that stays valid
  if (!ch || ch.length !== BOOK[lang].chapters.length) {
    const de = BOOK.de.chapters;
    let c = -1, s = -1;
    for (let i = 0; i < de.length && c < 0; i++) { const j = de[i]![1].findIndex((x) => x[0] === DE_TITLE); if (j >= 0) { c = i; s = j; } }
    ch = BOOK[lang].chapters.map(([h, items], i) => [h, i === c ? items.map((it, j) => (j === s ? [...BOOK_AP3_WOHNRAUM[lang]] as [string, string] : it)) : items]);
    after.set(lang, ch);
  }
  return ch;
}
