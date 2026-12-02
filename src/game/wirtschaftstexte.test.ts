// Wirtschaftskapitel und Änderungshinweis (lang/economy-guide.ts, lang/book.ts, economy-notice.ts): eight languages say
// the same, with the values the rules really use. Texts only — nothing here touches a rule.
import { describe, expect, it } from "vitest";
import { LANGS, type Lang } from "./i18n";
import { ECONOMY } from "./lang/economy-guide";
import { BOOK } from "./lang/book";
import { RESOURCE_T } from "./lang/resources";
import { economyChapter, economyNotice, economyNoticeP6 } from "./economy-notice";
import { ECONOMY_PUBLIC_SINCE } from "./economy-since";
import { ANKAUF_PRICE, KONTOR_PRICE, RESOURCE_START, SITE_KONTOR, SITE_STONE, SITE_WOOD, STEINGRUBE, STEINGRUBE_PRICE, STEINGRUBE_WOOD, STONE_FROM_PRICE, WAAGE2_STORE, WAAGE_DISCOUNT, SPITAL3_RATE, fountainNeed, investmentNeed, kontorQuote, materialNeed, resourceRates } from "./resources";
import { CIVIC, CIVIC_KEEP, CIVIC_QUOTA, CIVIC_QUOTA_DAYS, CIVIC_QUOTA_MAX, CIVIC_STAGES, CIVIC_STONE_PER, CIVIC_WOOD_PER, civicNeed } from "./civic";
import { TIMBER_BUILD, WOODCAMP_BUILD, specialBuild, type Seed } from "./world";
import { STIFT_DAYS, STIFT_FACTOR, STIFT_MAX_DAYS, STIFT_NEED, STIFT_OPEN_REST_DAYS, STIFT_PAUSE_DAYS, STIFT_TAX_DAYS } from "./stiftungszeit";

/** The numbers a text names, whatever the language writes them like: 10.000 / 10,000 / 10 000 → 10000; 0,5 / 0.5 → 0.5. */
const nums = (s: string) => {
  const t = s.replace(/(\d{1,3})((?:[.,   ]\d{3})+)(?!\d)/g, (_m, a: string, b: string) => a + b.replace(/\D/g, "")).replace(/(\d),(\d)/g, "$1.$2");
  return [...new Set((t.match(/\d+(?:\.\d+)?/g) ?? []).map(Number))].sort((x, y) => x - y);
};
const RULES = ["resources", "material", "kontor", "ankauf", "works", "quota", "stift"] as const;
const CUT = ECONOMY_PUBLIC_SINCE;

describe("Wirtschaftstexte: acht Sprachen, dieselben Abschnitte", () => {
  it("jede Sprache hat jeden Abschnitt – keine Kurzfassung, kein Platzhalter, keine Kopie einer anderen Sprache", () => {
    expect([...LANGS].sort()).toEqual(["ar", "de", "en", "es", "fr", "hi", "ja", "zh"]);
    for (const l of LANGS) {
      const t = ECONOMY[l];
      for (const k of RULES) {
        expect(t[k][0].length, `${l}.${k}`).toBeGreaterThan(1);
        // no language may be a short version: at least 45 % of the German length (CJK writes denser: 20 %)
        expect(t[k][1].length, `${l}.${k}`).toBeGreaterThan(ECONOMY.de[k][1].length * (l === "zh" || l === "ja" ? 0.2 : 0.45));
        expect(t[k][1], `${l}.${k}`).not.toMatch(/TODO|\?\?\?|Lorem/);
        for (const o of LANGS) if (o !== l) expect(t[k][1], `${l}/${o}.${k}`).not.toBe(ECONOMY[o][k][1]);
      }
      for (const p of [t.notice2.village, t.notice2.old, t.notice2.todo]) { expect(p[0].length, l).toBeGreaterThan(1); expect(p[1].length, l).toBeGreaterThan(l === "zh" || l === "ja" ? 40 : 120); }
    }
  });
  it("jede Sprache nennt in jedem Abschnitt genau dieselben Zahlen wie die deutsche Fassung", () => {
    for (const k of RULES) for (const l of LANGS) expect(nums(ECONOMY[l][k][1]), `${l}.${k}`).toEqual(nums(ECONOMY.de[k][1]));
    for (const l of LANGS) expect(nums(ECONOMY[l].notice2.village[1]), `${l}.village`).toEqual(nums(ECONOMY.de.notice2.village[1]));
  });
  it("Anleitung und Hinweis zeigen die Abschnitte dort, wo Holz und Stein laufen, in fester Reihenfolge", () => {
    for (const l of LANGS) {
      const t = ECONOMY[l], six = [t.resources, t.material, t.kontor, t.ankauf, t.works, t.quota];
      const before = economyChapter(l, "europe", CUT - 1)[1], after = economyChapter(l, "europe", CUT)[1];
      for (const sec of [...six, t.gemeinwesen, t.stift]) { expect(before).not.toContain(sec); expect(after).toContain(sec); }
      expect(after.slice(after.indexOf(t.resources), after.indexOf(t.resources) + 6)).toEqual(six);
      expect(after.indexOf(t.stift)).toBeGreaterThan(after.indexOf(t.quota));
      expect(economyNoticeP6(l, "europe", CUT)).toEqual([t.notice2.village, t.notice2.old, ...six, t.gemeinwesen, t.stift, t.notice2.todo]);
      expect(economyNotice(l, "lab", CUT)).toEqual([t.prices, t.rates, t.effects, t.gemeinwesen, ...six, t.stift]);
      // a village without a map never reads about rules that do not run for it
      expect(economyChapter(l, null, CUT + 864e5)[1]).not.toContain(t.resources);
    }
  });
});

describe("Wirtschaftstexte: die Werte sind die der Regeln", () => {
  const has = (l: Lang, k: (typeof RULES)[number], ...want: number[]) => { const n = nums(ECONOMY[l][k][1]); for (const w of want) expect(n, `${l}.${k} ${w}`).toContain(w); };
  it("Vorrat, Förderung, Lager", () => {
    const base = resourceRates(new Set()), camp = resourceRates(new Set(["woodcamp"])), gran = resourceRates(new Set(["granary"])), gran2 = resourceRates(new Set(["granary", "granary2"]));
    for (const l of LANGS) {
      has(l, "resources", RESOURCE_START.wood, RESOURCE_START.stone, base.wood.rate, base.stone.rate, base.wood.cap, base.stone.cap,
        SITE_WOOD.grain, SITE_STONE.grain, SITE_WOOD.workshop, SITE_STONE.workshop, SITE_WOOD.gateway, SITE_STONE.gateway,
        STEINGRUBE_PRICE, STEINGRUBE_WOOD, camp.wood.cap - base.wood.cap, gran.wood.cap - base.wood.cap, gran2.stone.cap - gran.stone.cap, WAAGE2_STORE, SPITAL3_RATE.wood, SPITAL3_RATE.stone);
    }
    expect([RESOURCE_START, base.wood, base.stone]).toEqual([{ wood: 60, stone: 30 }, { rate: 1, cap: 100 }, { rate: 0.5, cap: 100 }]);
    expect(resourceRates(new Set(["woodcamp", STEINGRUBE]), "workshop")).toEqual({ wood: { rate: 7, cap: 300 }, stone: { rate: 4.5, cap: 100 } });
    expect([camp.wood.cap, camp.stone.cap, gran.wood.cap, gran.stone.cap, gran2.wood.cap]).toEqual([300, 100, 250, 250, 400]);
  });
  it("Materialbedarf eines Kaufs", () => {
    // 1 wood per 20 Mark, 1 stone per 30 Mark from 500 Mark; half for investments; 200 / 300 for the fountain
    expect([materialNeed(600), materialNeed(480), investmentNeed(1200), investmentNeed(480), fountainNeed(6000)]).toEqual([{ wood: 30, stone: 20 }, { wood: 24, stone: 0 }, { wood: 30, stone: 20 }, { wood: 12, stone: 0 }, { wood: 30, stone: 20 }]);
    for (const l of LANGS) has(l, "material", 1, 20, 30, STONE_FROM_PRICE, 40, 60, 200, 300);
  });
  it("Kontor: Preise, Nachlässe, Rundung und das Beispiel", () => {
    const need = materialNeed(600), stock = { wood: 22, stone: 20 };
    const plain = kontorQuote(need, stock, "grain"), coast = kontorQuote(need, stock, "gateway"), waage = kontorQuote(need, stock, "grain", true);
    expect([need, plain.missing, plain.cost, coast.cost, waage.cost]).toEqual([{ wood: 30, stone: 20 }, { wood: 8, stone: 0 }, 32, 29, 27]);
    expect([SITE_KONTOR.grain, SITE_KONTOR.workshop, SITE_KONTOR.gateway, WAAGE_DISCOUNT, STIFT_FACTOR]).toEqual([1, 1, 0.9, 0.85, 0.85]);
    for (const l of LANGS) has(l, "kontor", KONTOR_PRICE.wood, KONTOR_PRICE.stone, SITE_KONTOR.gateway * 100, WAAGE_DISCOUNT * 100, 600, need.wood, need.stone, stock.wood, plain.missing.wood, plain.cost, 600 + plain.cost, coast.cost, waage.cost);
  });
  it("Ankauf", () => {
    expect(ANKAUF_PRICE).toEqual({ wood: 2, stone: 3 });
    for (const l of LANGS) expect(nums(ECONOMY[l].ankauf[1]), l).toEqual([ANKAUF_PRICE.wood, ANKAUF_PRICE.stone]);
  });
  it("Gemeindebauten: Preis, Bauzeit, Material, Wirkung", () => {
    expect(CIVIC_STAGES.map((s) => [s, CIVIC[s].price, CIVIC[s].days, CIVIC[s].rank])).toEqual([["spital1", 10000, 21, 2], ["spital2", 18000, 35, 3], ["spital3", 22000, 42, 3], ["waage1", 12000, 14, 2], ["waage2", 18000, 21, 3]]);
    expect(civicNeed("spital1")).toEqual({ wood: 50, stone: 33 });
    for (const l of LANGS) {
      for (const s of CIVIC_STAGES) has(l, "works", CIVIC[s].price, CIVIC[s].days);
      has(l, "works", CIVIC_WOOD_PER, CIVIC_STONE_PER, 85, 90, 76.5, SPITAL3_RATE.wood, SPITAL3_RATE.stone, WAAGE2_STORE);
    }
  });
  it("Kontingent, Reserve, Budget", () => {
    expect([CIVIC_QUOTA, CIVIC_QUOTA_DAYS, CIVIC_QUOTA_MAX, CIVIC_KEEP]).toEqual([{ wood: 4, stone: 3 }, 30, { wood: 120, stone: 90 }, { wood: 40, stone: 30 }]);
    for (const l of LANGS) expect(nums(ECONOMY[l].quota[1]), l).toEqual([0, CIVIC_QUOTA.stone, CIVIC_QUOTA.wood, CIVIC_QUOTA_DAYS, CIVIC_KEEP.wood, CIVIC_QUOTA_MAX.stone, CIVIC_QUOTA_MAX.wood]);
  });
  it("Stiftungen", () => {
    expect([STIFT_TAX_DAYS, STIFT_NEED, STIFT_DAYS, STIFT_MAX_DAYS, STIFT_OPEN_REST_DAYS, STIFT_PAUSE_DAYS, STIFT_FACTOR]).toEqual([4, { wood: 30, stone: 20 }, 14, 28, 14, 7, 0.85]);
    for (const l of LANGS) expect(nums(ECONOMY[l].stift[1]), l).toEqual([STIFT_PAUSE_DAYS, STIFT_DAYS, STIFT_NEED.stone, STIFT_MAX_DAYS, STIFT_NEED.wood, CIVIC_KEEP.wood, STIFT_FACTOR * 100]);
  });
});

describe("Wirtschaftstexte: Standortfeststellung und Bauzeit", () => {
  it("jede Sprache sagt, dass bis zur einmaligen Standortfeststellung die Binnenland-Werte angezeigt werden", () => {
    // DB resource_refresh_at (0143): the start stock is booked at once, production days only once village_sites has the
    // row — and then every open day; resource_rate shows an uncertified village as inland (resourceRates site = null)
    expect(resourceRates(new Set(["woodcamp", STEINGRUBE]), null)).toEqual(resourceRates(new Set(["woodcamp", STEINGRUBE]), "grain"));
    const inland: Record<Lang, string> = { de: "Binnenland", en: "inland", fr: "intérieur des terres", es: "interior", ar: "الداخل", hi: "भीतरी", zh: "内陆", ja: "内陸" };
    const server: Record<Lang, string> = { de: "Server", en: "server", fr: "serveur", es: "servidor", ar: "الخادم", hi: "सर्वर", zh: "服务器", ja: "サーバー" };
    for (const l of LANGS) {
      const text = ECONOMY[l].resources[1];
      expect(text.split(inland[l]).length - 1, l).toBeGreaterThanOrEqual(2);   // once in the table of locations, once for the display
      expect(text, l).toContain(server[l]);
    }
  });
  it("das Handbuch darf sagen, dass Holzfällerlager und Sägewerk Bauten schneller fertig werden lassen: die Regel gibt es", () => {
    // world.ts buildWith: a woodcutters' camp ×0.75 and the town's own sawmill ×0.85 on the build time of bought buildings
    expect([WOODCAMP_BUILD, TIMBER_BUILD]).toEqual([0.75, 0.85]);
    const base: Seed = { id: "v", name: "V", owner: "o", x: 500, y: 500, hue: 0, created_at: "2026-01-01T00:00:00Z" } as Seed;
    const camp = { ...base, bought: [{ item: "woodcamp", at: 0 }] } as Seed;
    expect(specialBuild(camp) / specialBuild(base)).toBeCloseTo(WOODCAMP_BUILD, 10);
    expect(specialBuild(base, true) / specialBuild(base)).toBeCloseTo(TIMBER_BUILD, 10);
  });
});

describe("Wirtschaftstexte: Handbuch und Hinweis widersprechen sich nicht", () => {
  const chapter = (l: Lang) => BOOK[l].chapters.find(([, items]) => items.some(([h, d]) => h === "" && d.includes(ECONOMY[l].chapter.split(/[:：]/)[0]!.trim())));
  it("der alte Satz, Rohstoffe müsse man nicht ansparen, steht in keiner Sprache mehr", () => {
    for (const l of LANGS) {
      const all = JSON.stringify(BOOK[l]);
      expect(all, l).not.toMatch(/Rohstoffe musst du nicht|stockpile raw materials|stocker de matières premières|acumular materias primas|ادخار المواد الخام|कच्चा माल जमा नहीं|囤积原料|原料を貯める必要はなく/);
    }
  });
  it("das Handbuch nennt Holz und Stein als eigene Ressourcen mit Lager und verweist auf das Kapitel Wirtschaft", () => {
    for (const l of LANGS) {
      const ch = chapter(l);
      expect(ch, l).toBeTruthy();
      const first = ch![1].find(([h]) => h === "")![1].toLowerCase(), r = RESOURCE_T[l];
      for (const w of [r.wood, r.stone]) expect(first, `${l} ${w}`).toContain(w.toLowerCase());
      // and the paragraph on wood and building materials says where the material of a building comes from
      const wood = ch![1][3]![1].toLowerCase();
      for (const w of [r.wood, r.stone]) expect(wood, `${l} ${w}`).toContain(w.toLowerCase());
    }
  });
  it("der Hinweis nennt denselben Startvorrat und dieselbe Grundförderung wie die Anleitung und verspricht kein Geld", () => {
    for (const l of LANGS) {
      const t = ECONOMY[l], v = nums(t.notice2.village[1]), r = nums(t.resources[1]);
      expect(v, l).toEqual([0.5, 1, RESOURCE_START.stone, RESOURCE_START.wood]);
      for (const n of v) expect(r, `${l} ${n}`).toContain(n);
      // the notice shows the very sections of the guide, not a second wording
      const body = economyNoticeP6(l, "europe", CUT), guide = economyChapter(l, "europe", CUT)[1];
      for (const k of RULES) { expect(body).toContain(t[k]); expect(guide).toContain(t[k]); }
      // what is said about earlier purchases names no amount beyond the date of the price protection
      expect(nums(t.notice2.old[1]).filter((n) => n !== 1 && n !== 12), l).toEqual([]);
    }
  });
});
