import type { Lang } from "./i18n";
import { CHEST_BASE, CHEST_CAP } from "./economy";
import { truheFaktor } from "./geldpaket";
import { BOOK, type Book } from "./lang/book";
import { BOOK_EXTRA } from "./lang/book-extra";
import { BOOK_AP3_WOHNRAUM } from "./lang/book-ap3";
import { PLAN_DEMAND_SINCE } from "./world";
import { ft21Active } from "./ft2-1";
import { FT2_1_TEXT } from "./lang/ft2-1";
import { ZUZUG_NAHRUNG } from "./lang/zuzug-nahrung";

/**
 * Dorfbuch zum Zeitpunkt `now` (Release FT1 + AP3). Bis zum Stichtag PLAN_DEMAND_SINCE zeigt es BOOK unverändert – der
 * Text der alten Regel, die bis dahin gilt. Ab dem Stichtag steht im Abschnitt „Wohnraum, Zuzug & Wegzug“ der Text der
 * bedarfsabhängigen Dorfplanung mit dem Gründungsschutz (lang/book-ap3.ts, acht Sprachen). Der Abschnitt wird an seiner
 * Lage im deutschen Buch gefunden (gleiche Lage in jeder Sprache: book-ap3.test.ts). Nur Anzeige, keine Regel.
 */
const DE_TITLE = "Wohnraum, Zuzug & Wegzug";
const after = new Map<Lang, Book["chapters"]>();
export function bookChapters(lang: Lang, now: number, since = PLAN_DEMAND_SINCE, realm?: string | null, zuzug = false): Book["chapters"] {
  const base = withTruhe(lang, now, apChapters(lang, now, since)), ft21 = ft21Active(realm, now) ? withFt21(lang, base) : base;
  return zuzug ? withZuzug(lang, ft21) : ft21;
}
/** Geldpaket: the paragraph „Gemeindetruhe“ names the four sizes that hold at `now` (geldpaket.ts truheFaktor), in the number style of its language. */
function withTruhe(lang: Lang, now: number, chapters: Book["chapters"]): Book["chapters"] {
  const f = truheFaktor(now), title = BOOK_EXTRA[lang][1][0]![0], sizes = [CHEST_BASE, ...Object.values(CHEST_CAP)] as number[];
  const neu = (text: string) => text.replace(/\d+(?:([.,\s\u00a0\u202f])\d{3})*/g, (z, sep: string | undefined) => { const n = Number(z.replace(/\D/g, "")); return sizes.includes(n) ? String(n * f).replace(/\B(?=(\d{3})+$)/g, sep ?? "") : z; });
  return f === 1 ? chapters : chapters.map(([h, items]) => [h, h === BOOK_EXTRA[lang][0] ? items.map((it): [string, string] => it[0] === title ? [title, neu(it[1])] : it) : items]);
}
/** FT4 E1: where food decides about newcomers (zuzug-hinweis.ts zuzugLaeuft) one more section follows „Wohnraum, Zuzug & Wegzug“. */
function withZuzug(lang: Lang, chapters: Book["chapters"]): Book["chapters"] {
  const de = BOOK.de.chapters, c = de.findIndex(([, items]) => items.some((x) => x[0] === DE_TITLE)), s = c < 0 ? -1 : de[c]![1].findIndex((x) => x[0] === DE_TITLE);
  return c < 0 ? chapters : chapters.map(([h, items], i) => [h, i === c ? [...items.slice(0, s + 1), [...ZUZUG_NAHRUNG[lang].guide] as [string, string], ...items.slice(s + 1)] : items]);
}
/**
 * FT2-1 (ft2-1.ts): from ft21Since(realm) the section „Zunftlade & Ämter“ says that offices of honour cost nothing
 * (lang/ft2-1.ts book, eight languages, same position in every language: ft2-1.test.ts). Before it the book is unchanged.
 */
const FT21_DE_TITLE = "Zunftlade & Ämter";
function withFt21(lang: Lang, chapters: Book["chapters"]): Book["chapters"] {
  const de = BOOK.de.chapters;
  let c = -1, s = -1;
  for (let i = 0; i < de.length && c < 0; i++) { const j = de[i]![1].findIndex((x) => x[0] === FT21_DE_TITLE); if (j >= 0) { c = i; s = j; } }
  if (c < 0) return chapters;
  return chapters.map(([h, items], i) => [h, i === c ? items.map((it, j) => (j === s ? [...FT2_1_TEXT[lang].book] as [string, string] : it)) : items]);
}
function apChapters(lang: Lang, now: number, since: number): Book["chapters"] {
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
