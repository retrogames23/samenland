// FT4 E1, texts on newcomers and food (lang/zuzug-nahrung.ts, zuzug-hinweis.ts, docs/ft4-e1-texte.md): eight languages say the same, with the
// names the game uses, and nothing appears where the rule does not run.
import { describe, expect, it } from "vitest";
import { bookChapters } from "./book-at";
import { DICT, LANGS, type Lang } from "./i18n";
import { BOOK } from "./lang/book";
import { ZUZUG_NAHRUNG as T } from "./lang/zuzug-nahrung";
import { REALMS } from "./time";
import { OEFFENTLICH_AB } from "./versorgung/kopplung";
import { SCHONFRIST_TAGE } from "./versorgung/versorgungstag";
import { ZUZUG_NOTICE_KEY, zuzugLaeuft, zuzugNoticeDue } from "./zuzug-hinweis";

const nums = (s: string) => (s.match(/\d+/g) ?? []).map(Number), notice = (l: Lang) => T[l].notice.text.join(" "), alles = (l: Lang) => [...T[l].guide, T[l].notice.title, ...T[l].notice.text, T[l].notice.more];

describe("Texte in acht Sprachen", () => {
  it("jede Sprache vollständig, keine Kopie, keine Kurzfassung, dieselben Zahlen: die Schonfrist und der Tag des Stichtags", () => {
    expect(Object.keys(T).sort()).toEqual([...LANGS].sort()); expect(LANGS).toHaveLength(8);
    for (const l of LANGS) {
      const dicht = l === "zh" || l === "ja" ? 0.2 : 0.45;
      alles(l).forEach((x, i) => { expect(x.length, `${l} ${i}`).toBeGreaterThan(alles("de")[i]!.length * dicht); expect(x, l).not.toMatch(/TODO|\?\?\?|Lorem/); for (const o of LANGS) if (o !== l) expect(x, `${l}/${o} ${i}`).not.toBe(alles(o)[i]); });
      expect(nums(T[l].guide[1]), l).toEqual([SCHONFRIST_TAGE]);
      expect(nums(notice(l)), l).toEqual(l === "zh" || l === "ja" ? [new Date(OEFFENTLICH_AB).getUTCMonth() + 1, new Date(OEFFENTLICH_AB).getUTCDate()] : [new Date(OEFFENTLICH_AB).getUTCDate()]);
      expect(T[l].notice.more, l).toContain(T[l].guide[0]);
    }
  });
  it("nennt Bauten und Balken so, wie sie im Spiel heißen", () => {
    for (const l of LANGS) { const g = T[l].guide[1].toLowerCase().replaceAll("الألبان", "ألبان"); for (const k of ["fisher", "hunter", "dairy"] as const) expect(g, `${l} ${k}`).toContain(DICT[l].items[k]![0].toLowerCase()); expect(g, l).toContain(DICT[l].attrs.food.toLowerCase()); }
  });
  it("sagt in Anleitung und Hinweis, dass ansässige Familien bleiben, und nirgends, dass jemand geht oder hungert", () => {
    const bleiben: Record<Lang, RegExp> = { de: /bleib/, en: /\bstay\b/, fr: /restent/, es: /se quedan/, ar: /يبقى|تبقى/, hi: /रहते हैं/, zh: /留下/, ja: /住み続けます/ };
    const drama = /abwander|wandern|verlass|hunger|sterb|starv|\bleave|move away|famine|partent|meur|marcha|hambre|muer|جوع|ترحل|رحل|भूख|चले जा|饥|离开|搬走|去る|飢/i;
    for (const l of LANGS) { expect(T[l].guide[1], l).toMatch(bleiben[l]); expect(notice(l), l).toMatch(bleiben[l]); expect(alles(l).join(" "), l).not.toMatch(drama); }
  });
});

it("das Dorfbuch sagt auch in „Die Grenzen des Dorfes“ in jeder Sprache, dass keine Familie weichen muss; die alte Abwanderung steht nirgends mehr", () => {
  const c = BOOK.de.chapters.findIndex(([, x]) => x.some((y) => y[0] === "Die Grenzen des Dorfes")), s = BOOK.de.chapters[c]![1].findIndex((y) => y[0] === "Die Grenzen des Dorfes");
  const neu: Record<Lang, string> = { de: "muss keine Familie weichen", en: "no family has to go", fr: "aucune famille n'a à s'en aller", es: "ninguna familia tiene que irse", ar: "فلا تُضطر أي عائلة إلى المغادرة", hi: "किसी परिवार को जाना नहीं पड़ता", zh: "没有任何家庭必须迁走", ja: "どの家族も村を離れる必要はありません" };
  const alt = /wandern (höchstens einige )?Familien ab|some families move away|families (drift|move) away|quelques familles partent|algunas familias se marchan|رحلت بعض العائلات|कुछ परिवार चले जाते|几户人家迁走|いくつかの家族が去る/;
  for (const l of LANGS) { expect(BOOK[l].chapters[c]![1][s]![1], l).toContain(neu[l]); for (const z of [false, true]) expect(JSON.stringify(bookChapters(l, OEFFENTLICH_AB, undefined, "europe", z)), l).not.toMatch(alt); }
});

describe("Wann sie erscheinen", () => {
  const ALT = "2026-11-01T00:00:00Z";
  it("nur wo Zulassungen gebucht sind; der Hinweis nur auf öffentlichen Karten und nur für Dörfer von vor dem Stichtag", () => {
    for (const r of REALMS) { expect(zuzugLaeuft(r, 0)).toBe(false); expect(zuzugLaeuft(r, 1)).toBe(true); expect(zuzugNoticeDue(r, ALT, 0)).toBe(false); expect(zuzugNoticeDue(r, ALT, 1)).toBe(true); expect(zuzugNoticeDue(r, new Date(OEFFENTLICH_AB).toISOString(), 1)).toBe(false); }
    expect([zuzugLaeuft("lab", 1), zuzugNoticeDue("lab", ALT, 1), zuzugLaeuft(null, 1), zuzugLaeuft("europe-6", 1)]).toEqual([true, false, false, false]);
    expect(ZUZUG_NOTICE_KEY).toMatch(/^notice:/); expect(ZUZUG_NOTICE_KEY.length).toBeLessThanOrEqual(40);
  });
  it("das Dorfbuch bekommt genau einen Abschnitt dazu, direkt nach „Wohnraum, Zuzug & Wegzug“; sonst ändert sich nichts", () => {
    const c = BOOK.de.chapters.findIndex(([, x]) => x.some((y) => y[0] === "Wohnraum, Zuzug & Wegzug")), s = BOOK.de.chapters[c]![1].findIndex((y) => y[0] === "Wohnraum, Zuzug & Wegzug");
    for (const l of LANGS) {
      const ohne = bookChapters(l, OEFFENTLICH_AB, undefined, "europe"), mit = bookChapters(l, OEFFENTLICH_AB, undefined, "europe", true);
      expect(mit[c]![1][s + 1], l).toEqual([...T[l].guide]); expect(mit.map(([h, x], i) => [h, x.filter((_, j) => i !== c || j !== s + 1)]), l).toEqual(ohne);
    }
  });
});
