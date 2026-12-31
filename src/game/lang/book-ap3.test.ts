import { GELDPAKET_SINCE } from "../geldpaket";
import { BOOK_EXTRA } from "./book-extra";
import { describe, it, expect } from "vitest";
import { BOOK } from "./book";
import { BOOK_AP3_WOHNRAUM } from "./book-ap3";
import { bookChapters } from "../book-at";
import { PLAN_DEMAND_SINCE } from "../world";
import { RANK_NEED } from "../rank";

// AP3-14 (D1, D2): Dorfbuch – Rangschwellen gleich rank.ts, und der vorbereitete AP3-Abschnitt „Wohnraum, Zuzug & Wegzug“.
const LANGS = Object.keys(BOOK) as (keyof typeof BOOK)[];
const where = (deTitle: string) => { const ch = BOOK.de.chapters; for (let c = 0; c < ch.length; c++) { const s = ch[c]![1].findIndex((x) => x[0] === deTitle); if (s >= 0) return [c, s] as const; } throw new Error(deTitle); };
const section = (lang: keyof typeof BOOK, deTitle: string) => { const [c, s] = where(deTitle); return BOOK[lang].chapters[c]![1][s]!; };
/** Zahlen eines Textes, Tausendertrenner (. , Leerzeichen, schmales Leerzeichen) entfernt. */
const numbers = (t: string) => (t.replace(/(\d)[.,\u00a0\u202f ](?=\d{3}\b)/g, "$1").match(/\d+/g) ?? []).map(Number);

describe("AP3-14 D1: Rangschwellen im Dorfbuch", () => {
  it("alle acht Sprachen nennen für Dorf bis Hansestadt genau die Bürger und Wohnungen aus rank.ts – in Reihenfolge", () => {
    const soll = RANK_NEED.slice(1).flatMap(([c, h]) => [c, h]);
    expect(soll).toEqual([120, 40, 500, 220, 1500, 430, 2500, 700]);
    expect(LANGS.length).toBe(8);
    for (const l of LANGS) {
      const n = numbers(section(l, "Vom Weiler zur Hansestadt")[1]).filter((x) => x >= 28);
      expect(n, l).toEqual(soll);
    }
  });
  it("Handelsstraßen: eine für die Handelsstadt, zwei für die Hansestadt (rank.ts); Seewege zählen mit (roadsFor)", () => {
    expect(RANK_NEED.map((r) => r[2])).toEqual([0, 0, 0, 1, 2]);
    const seeweg: Record<string, RegExp> = { de: /Seeweg/, en: /sea way/, fr: /voie maritime/, es: /ruta marítima/, ar: /الطريق البحري/, hi: /समुद्री मार्ग/, zh: /海路/, ja: /海路/ };
    for (const l of LANGS) expect(section(l, "Vom Weiler zur Hansestadt")[1], l).toMatch(seeweg[l]!);
  });
});

describe("AP3-14 D2: Abschnitt „Wohnraum, Zuzug & Wegzug“ (ab dem Stichtag im Dorfbuch: book-at.ts)", () => {
  it("alle acht Sprachen, Titel wie im heutigen Dorfbuch, Text vorhanden und anders als der heutige", () => {
    expect(Object.keys(BOOK_AP3_WOHNRAUM).sort()).toEqual([...LANGS].sort());
    for (const l of LANGS) {
      const heute = section(l, "Wohnraum, Zuzug & Wegzug");
      expect(BOOK_AP3_WOHNRAUM[l][0], l).toBe(heute[0]);
      expect(BOOK_AP3_WOHNRAUM[l][1].length, l).toBeGreaterThan(heute[1].length);
      expect(BOOK_AP3_WOHNRAUM[l][1], l).not.toBe(heute[1]);
    }
  });
  it("keine Aussage über eine wirksame Nahrungsabhängigkeit; die Hansestadt (L1) ist genannt", () => {
    const nahrung: Record<string, RegExp> = { de: /Nahrung|ernähr|Hunger/, en: /food|feed|hunger/i, fr: /nourri|faim/, es: /aliment|hambre/, ar: /غذاء|طعام|جوع/, hi: /भोजन|भूख/, zh: /食物|饥/, ja: /食料|飢/ };
    const hanse: Record<string, RegExp> = { de: /Hansestadt/, en: /Hanseatic/, fr: /hanséatique/, es: /hanseática/, ar: /هانزية/, hi: /हंसा/, zh: /汉萨/, ja: /ハンザ/ };
    for (const l of LANGS) { expect(BOOK_AP3_WOHNRAUM[l][1], l).not.toMatch(nahrung[l]!); expect(BOOK_AP3_WOHNRAUM[l][1], l).toMatch(hanse[l]!); }
  });
  it("der Abschnitt der alten Regel bleibt bis zum Stichtag unverändert", () => {
    expect(section("de", "Wohnraum, Zuzug & Wegzug")[1]).toMatch(/^Mit dem Wachstum zimmern die Bauleute neue Häuser\./);
    for (const l of LANGS) expect(bookChapters(l, PLAN_DEMAND_SINCE - 1), l).toBe(BOOK[l].chapters);
  });
  it("ab dem Stichtag zeigt das Dorfbuch in allen acht Sprachen den neuen Abschnitt – nur diesen einen, an derselben Stelle", () => {
    const [c, s] = where("Wohnraum, Zuzug & Wegzug");
    for (const l of LANGS) {
      for (const now of [PLAN_DEMAND_SINCE, PLAN_DEMAND_SINCE + 400 * 864e5]) {
        const neu = bookChapters(l, now), alt = BOOK[l].chapters;
        expect(neu.length, l).toBe(alt.length);
        expect(neu[c]![1][s], l).toEqual([...BOOK_AP3_WOHNRAUM[l]]);
        neu.forEach(([h, items], i) => { expect(h).toBe(alt[i]![0]); items.forEach((it, j) => { if (now >= GELDPAKET_SINCE! && it[0] === BOOK_EXTRA[l][1][0]![0] && h === BOOK_EXTRA[l][0]) { expect(it[1]).not.toBe(alt[i]![1][j]![1]); return; } /* größere Truhe: guide-chest.test.ts */ if (i !== c || j !== s) expect(it).toBe(alt[i]![1][j]); }); });
      }
      expect(BOOK[l].chapters[c]![1][s], l).toBe(section(l, "Wohnraum, Zuzug & Wegzug"));   // BOOK selbst bleibt unverändert
    }
  });
});
