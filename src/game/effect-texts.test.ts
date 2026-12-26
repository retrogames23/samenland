import { describe, it, expect } from "vitest";
import { DICT, LANGS } from "./i18n";
import { needRankOf, RANK_BONUS } from "./economy";
import { ECONOMY } from "./lang/economy-guide";
import { BOOK } from "./lang/book";
import { TOWN_DEVELOPMENT } from "./lang/development";

// AGENTS.md "Gegenwert": every announced effect must actually occur.
// - Buildings count as civic works in prosperityAt (never "+N Wohlstand"); rank/title/charter wealth only raises
//   civicWealth, i.e. dowries (weddings.ts dowryAt) — texts say "höhere Mitgift", never "+N Wohlstand".
// - The rank named in a build-menu text must be the rank the purchase guard asks for (needRankOf).
const WEALTH: Record<string, RegExp> = {
  de: /\+\s?\d+ Wohlstand/,
  en: /\+\s?\d+ prosperity/,
  fr: /\+\s?\d+ prospérité/,
  es: /\+\s?\d+ (de )?prosperidad/,
  ar: /\+\s?\d+ (رخاء|ازدهار)/,
  hi: /\+\s?\d+ समृद्धि/,
  zh: /\+\s?\d+繁荣|繁荣\+\s?\d+/,
  ja: /繁栄\+\s?\d+/,
};
type D = {
  items: Record<string, [string, string]>;
  rank: { perks: Record<string, string[]> };
  charter: { bonus: Record<string, string>; paths: Record<string, string[]> };
  stages: string[];
};
const d = (l: string) => DICT[l as keyof typeof DICT] as unknown as D;

describe("effect texts promise no HUD prosperity points", () => {
  it("build menu, guild ranks and charters in all eight languages", () => {
    for (const l of LANGS) {
      const t = d(l),
        re = WEALTH[l]!;
      const texts = [
        ...Object.entries(t.items).map(([k, v]) => [`items.${k}`, v[1]] as const),
        ...Object.entries(t.rank.perks).flatMap(([p, v]) =>
          v.map((s, i) => [`rank.${p}[${i}]`, s] as const),
        ),
        ...Object.entries(t.charter.bonus).map(([p, s]) => [`charter.bonus.${p}`, s] as const),
        ...Object.entries(t.charter.paths).map(
          ([p, v]) => [`charter.paths.${p}`, v.join(" ")] as const,
        ),
      ];
      for (const [k, s] of texts) expect(s, `${l} ${k}`).not.toMatch(re);
    }
  });
});

describe("FT5-5: food in the charter, guild and guide texts means the bar, never a stock", () => {
  it("in all eight languages", () => {
    for (const l of LANGS) {
      const t = d(l), label = DICT[l].attrs.food.toLowerCase(), has = (s: string) => expect(s.toLowerCase(), `${l}: ${s}`).toContain(label);
      const farm = t.rank.perks["farm"]![0]!;
      has(farm);
      expect(farm.match(/\d+/g), l).toEqual([String(RANK_BONUS.farm[0].food)]); // the one figure is the bar bonus, no store of sheaves
      has(t.charter.paths["farm"]![2]!);
      has(t.charter.bonus["trade"]!);
      expect(t.charter.bonus["farm"], l).toMatch(/15/);
      const hud = ECONOMY[l].hud[1];
      for (const old of ["Vorrat", "Jahreszeit", "stores", "season", "réserves", "saison", "reservas", "estación", "المؤن", "الفصل", "भंडार", "ऋतु", "储备", "季节", "蓄え", "季節"]) expect(hud, l).not.toContain(old);
    }
  });
});

describe("FT5-6: no text names an effect that went with the old larder", () => {
  it("bakehouse, prosperity chapter and the plains' strength, in all eight languages", () => {
    for (const l of LANGS) {
      const all = JSON.stringify(BOOK[l]);
      for (const old of ["Zehntel Getreide", "tenth of the grain", "dixième du grain", "décima parte del grano", "عُشر الحبوب", "दसवाँ हिस्सा", "节省一成粮食", "穀物を一割節約",
        "machen satt und gesund", "fed and healthy", "nourrissent et soignent", "alimentan y dan salud", "تُشبع وتُصحّ", "पेट भरते और स्वस्थ", "吃饱、健康", "腹を満たし健康",
        "den Winter milder", "soften the winter", "adoucissent l'hiver", "suavizan el invierno", "قسوة الشتاء", "सर्दी को हल्का", "冬天更好过", "冬を和らげ"]) expect(all, `${l}: ${old}`).not.toContain(old);
      expect(TOWN_DEVELOPMENT[l].boon.grain, l).toBeUndefined();
      expect(TOWN_DEVELOPMENT[l].boon.workshop && TOWN_DEVELOPMENT[l].boon.gateway, l).toBeTruthy();
      expect(all, l).not.toMatch(/undefined/);
    }
  });
});

describe("rank named in build-menu texts matches the purchase guard", () => {
  // explicit prefixes per language ("Ab Dorf:", "Nur für …, ab Kleinstadt:"), longest stage name first
  const lead: Record<string, (s: string) => RegExp> = {
    de: (s) => new RegExp(`(^|, )[Aa]b ${s}:`),
    en: (s) => new RegExp(`(^|, )[Ff]rom ${s.toLowerCase()}:`, "i"),
  };
  for (const l of ["de", "en"]) {
    it(l, () => {
      const t = d(l);
      const order = t.stages
        .map((s, i) => [s, i] as const)
        .sort((a, b) => b[0].length - a[0].length);
      let checked = 0;
      for (const [k, v] of Object.entries(t.items)) {
        const hit = order.find(([s]) => lead[l]!(s).test(v[1]));
        if (!hit) continue;
        checked++;
        expect(hit[1], `${l} items.${k}: ${v[1]}`).toBe(needRankOf(k));
      }
      expect(checked).toBe(7);
    });
  }
});

describe("guide promises only real effects", () => {
  const de = JSON.stringify(BOOK.de);
  it("no free bake day through the bakehouse, no healthier well-fed citizens, no well water against sickness", () => {
    expect(de).not.toMatch(/Backtag wird frei/);
    expect(de).not.toMatch(/Satte Bürger bleiben/);
    expect(de).not.toMatch(/Brunnenwasser/);
    expect(de).not.toMatch(/Badestube \(ab Kleinstadt/);
  });
  it("every language still has the same number of guide sections", () => {
    const n = (l: string) => JSON.stringify(BOOK[l as keyof typeof BOOK]).split('","').length;
    for (const l of LANGS) expect(n(l), l).toBe(n("de"));
  });
});
