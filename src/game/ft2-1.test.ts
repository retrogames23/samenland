// FT2-1 (ft2-1.ts, migration 0207): Ehrenämter kostenlos, Herberge 2/3 eingestellt — the TypeScript side.
// The delivered switch is "not set" (null); the rules after T are tested by setting FT2_1_TEST for one map only.
import { afterEach, describe, expect, it } from "vitest";
import { FT2_1_SINCE, FT2_1_TEST, ft21Active, ft21Since, isTitleItem, retiredAt } from "./ft2-1";
import { TITLE_PRICE, TITLE_STEPS, titlePrice } from "./economy";
import { materialOf, investmentNeed, materialNeed } from "./resources";
import { AUSBAU_PRICE, ausbauStatus, herbergeWalz } from "./ausbau";
import { countsAsBuilding } from "./civic";
import { bookChapters } from "./book-at";
import { economyChapter } from "./economy-notice";
import { BOOK } from "./lang/book";
import { FT2_1_TEXT } from "./lang/ft2-1";
import { PLAN_DEMAND_SINCE } from "./world";
import type { Lang } from "./i18n";

const LANGS = Object.keys(FT2_1_TEXT) as Lang[];
const T = Date.parse("2027-01-04T00:00:00Z");
const set = (realm: string, at: number) => { FT2_1_TEST[realm] = at; };
afterEach(() => { for (const k of Object.keys(FT2_1_TEST)) delete FT2_1_TEST[k]; });

describe("FT2-1 Schalter", () => {
  it("ist ausgeliefert ohne Stichtag: null, auf keiner Karte aktiv, auch nicht in ferner Zukunft", () => {
    expect(FT2_1_SINCE).toBeNull();
    for (const r of ["lab", "europe", "europe-5", "us-west", "asia", "", null, undefined]) {
      expect(ft21Since(r)).toBeNull();
      expect(ft21Active(r, Date.parse("2999-01-01T00:00:00Z"))).toBe(false);
      expect(ft21Active(r, Number.MAX_SAFE_INTEGER)).toBe(false);
    }
  });
  it("gesetzter Stichtag: davor aus, ab T an; andere Karten und ein Dorf ohne Karte bleiben aus", () => {
    set("lab", T);
    expect(ft21Active("lab", T - 1)).toBe(false);
    expect(ft21Active("lab", T)).toBe(true);
    expect(ft21Active("europe", T + 1e9)).toBe(false);
    expect(ft21Active(null, T + 1e9)).toBe(false);
  });
});

describe("Ehrenämter: Preis und Material", () => {
  it("ohne Stichtag und unmittelbar vor T: bisherige Preise und bisheriges A1-Material", () => {
    for (const at of [T - 1, T - 1e9]) for (const st of TITLE_STEPS) {
      expect(titlePrice(st, "lab", at)).toBe(TITLE_PRICE[st]);
      expect(materialOf(st, "lab", at)).toEqual(investmentNeed(TITLE_PRICE[st]));
    }
    set("lab", T);
    for (const st of TITLE_STEPS) {
      expect(titlePrice(st, "lab", T - 1)).toBe(TITLE_PRICE[st]);
      expect(materialOf(st, "lab", T - 1)).toEqual(investmentNeed(TITLE_PRICE[st]));
      expect(materialOf(st)).toEqual(investmentNeed(TITLE_PRICE[st])); // ohne Karte/Zeit (Simulation): wie bisher
    }
    expect(TITLE_PRICE).toEqual({ title1: 500, title2: 1200, title3: 2500 }); // historische Preise unverändert
  });
  it("ab T: 0 Mark und 0 Holz/0 Stein; andere Materialberechnungen unverändert", () => {
    set("lab", T);
    for (const st of TITLE_STEPS) {
      expect(titlePrice(st, "lab", T)).toBe(0);
      expect(materialOf(st, "lab", T)).toEqual({ wood: 0, stone: 0 });
      expect(titlePrice(st, "europe", T)).toBe(TITLE_PRICE[st]);
    }
    for (const item of ["rank2", "rank3", "cathedral1", "belfry4"]) expect(materialOf(item, "lab", T)).toEqual(materialOf(item));
    for (const item of ["herberge2", "herberge3", "backhaus2", "granary3", "hunter", "herberge"]) expect(materialOf(item, "lab", T)).toEqual(materialOf(item));
    expect(materialOf("herberge3", "lab", T)).toEqual(materialNeed(AUSBAU_PRICE["herberge3"]!));
  });
});

describe("Herberge Stufe 2/3", () => {
  const all = ["herberge", "herberge2", "herberge3", "backhaus", "backhaus2", "granary", "granary2"];
  it("vor T kaufbar wie bisher; ab T eingestellt; gekaufte Stufen bleiben gekauft; Backhaus und Speicher unverändert", () => {
    set("lab", T);
    expect(ausbauStatus("herberge", "herberge2", ["herberge"], 3, 99999, "lab", T - 1)).toBe("available");
    expect(ausbauStatus("herberge", "herberge2", ["herberge"], 3, 99999, "lab", T)).toBe("retired");
    expect(ausbauStatus("herberge", "herberge3", ["herberge", "herberge2"], 3, 99999, "lab", T)).toBe("retired");
    expect(ausbauStatus("herberge", "herberge2", ["herberge", "herberge2"], 3, 99999, "lab", T)).toBe("bought");
    expect(ausbauStatus("herberge", "herberge2", ["herberge"], 3, 99999)).toBe("available"); // ohne Karte: nie eingestellt
    expect(ausbauStatus("herberge", "herberge2", ["herberge"], 3, 99999, "europe", T)).toBe("available");
    for (const [b, k] of [["backhaus", "backhaus2"], ["granary", "granary2"]] as const)
      expect(ausbauStatus(b, k, all, 3, 99999, "lab", T)).toBe(ausbauStatus(b, k, all, 3, 99999));
    expect(retiredAt("herberge", "lab", T)).toBe(false); // die Grundherberge bleibt kaufbar
  });
  it("bestehende Herbergsstufen wirken nach T wie zuvor (wander.ts liest die Zeilen unverändert)", () => {
    set("lab", T);
    const s = { realm: "lab", bought: [{ item: "herberge", at: 1 }, { item: "herberge2", at: 2 }, { item: "herberge3", at: 3 }] };
    expect(herbergeWalz(s as never, T + 1e9)).toBe(0.7);
    expect(herbergeWalz({ bought: s.bought.slice(0, 2) } as never, T + 1e9)).toBe(0.6);
  });
});

describe("Aufgaben- und Erlasszähler (countsAsBuilding)", () => {
  it("kostenlose Titel zählen nicht, bezahlte weiter; andere Zeilen unverändert, auch mit Kosten 0", () => {
    for (const st of TITLE_STEPS) {
      expect(countsAsBuilding(st, 0)).toBe(false);
      expect(countsAsBuilding(st, TITLE_PRICE[st])).toBe(true);
    }
    expect(countsAsBuilding("spital1", 0)).toBe(true); // Gemeindebau-Marke (Kosten 0) zählt wie seit 0153
    expect(countsAsBuilding("hunter", 100)).toBe(true);
    expect(countsAsBuilding("herberge2", 500)).toBe(true);
    expect(countsAsBuilding("rank2", 0)).toBe(true); // nur Titel sind ausgenommen
    expect(countsAsBuilding("title4", 0)).toBe(true); // kein Titel
    expect(countsAsBuilding("ankauf:20261201", -10)).toBe(false);
    expect(isTitleItem("title1") && !isTitleItem("titles")).toBe(true);
  });
});

describe("Texte in acht Sprachen", () => {
  it("vor T: Dorfbuch und Wirtschaftskapitel unverändert", () => {
    set("lab", T);
    const after = T + 1;
    for (const l of LANGS) {
      expect(bookChapters(l, T - 1, PLAN_DEMAND_SINCE, "lab")).toEqual(bookChapters(l, T - 1));
      expect(bookChapters(l, after, PLAN_DEMAND_SINCE, "europe")).toEqual(bookChapters(l, after));
      expect(economyChapter(l, "lab", T - 1)).toEqual(economyChapter(l, "europe", T - 1));
    }
  });
  it("ab T: genau der Abschnitt „Zunftlade & Ämter“ wird ersetzt, an derselben Stelle in jeder Sprache, mit gleichem Titel", () => {
    set("lab", T);
    const de = BOOK.de.chapters;
    const c = de.findIndex(([, it]) => it.some((x) => x[0] === "Zunftlade & Ämter"));
    const s = de[c]![1].findIndex((x) => x[0] === "Zunftlade & Ämter");
    for (const l of LANGS) {
      const before = bookChapters(l, T + 1), now = bookChapters(l, T + 1, PLAN_DEMAND_SINCE, "lab");
      expect(now[c]![1][s]).toEqual(FT2_1_TEXT[l].book);
      expect(FT2_1_TEXT[l].book[0]).toBe(BOOK[l].chapters[c]![1][s]![0]);
      // nur dieser eine Abschnitt ändert sich
      expect(now.map(([h, it], i) => [h, it.filter((_, j) => !(i === c && j === s))])).toEqual(before.map(([h, it], i) => [h, it.filter((_, j) => !(i === c && j === s))]));
    }
  });
  it("ab T: das Wirtschaftskapitel nennt die Regel und Ehrenämter nicht mehr unter Material", () => {
    set("lab", T);
    for (const l of LANGS) {
      const [, items] = economyChapter(l, "lab", T + 1);
      expect(items).toContainEqual(FT2_1_TEXT[l].guide);
      const [, old] = economyChapter(l, "europe", T + 1);
      if (old.some((x) => x[0] === FT2_1_TEXT[l].material[0])) expect(items).toContainEqual(FT2_1_TEXT[l].material);
    }
  });
  it("jede Sprache hat jeden Text, nicht leer; keine Zahl außer den Materialsätzen", () => {
    const keys = Object.keys(FT2_1_TEXT.de) as (keyof (typeof FT2_1_TEXT)["de"])[];
    for (const l of LANGS) for (const k of keys) {
      const v = FT2_1_TEXT[l][k];
      for (const x of Array.isArray(v) ? v : [v]) expect(x.trim().length).toBeGreaterThan(0);
      if (k !== "material") expect(JSON.stringify(v)).not.toMatch(/[0-9]{3,}/);
    }
    expect(LANGS.sort()).toEqual(["ar", "de", "en", "es", "fr", "hi", "ja", "zh"]);
  });
});
