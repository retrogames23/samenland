// FT2-1 (ft2-1.ts, migrations 0207 + 0209): Ehrenämter kostenlos, Herberge 2/3 eingestellt — the TypeScript side.
// Stichtag T = FT2_1_SINCE (2026-12-21 00:00 UTC, Stephan 20.12.2026) for EVERY map; a village without a map never switches.
// Every rule is checked at T − 1 ms and at T, on every map of time.ts (REALMS + lab) and without a map.
import { describe, expect, it } from "vitest";
import { FT2_1_SINCE, ft21Active, ft21Since, isTitleItem, retiredAt } from "./ft2-1";
import { TITLE_PRICE, TITLE_STEPS, titlePrice } from "./economy";
import { materialOf, investmentNeed, materialNeed } from "./resources";
import { AUSBAU_PRICE, ausbauStatus, herbergeWalz } from "./ausbau";
import { countsAsBuilding } from "./civic";
import { bookChapters } from "./book-at";
import { economyChapter } from "./economy-notice";
import { BOOK } from "./lang/book";
import { FT2_1_TEXT } from "./lang/ft2-1";
import { PLAN_DEMAND_SINCE } from "./world";
import { REALMS } from "./time";
import type { Lang } from "./i18n";

const LANGS = Object.keys(FT2_1_TEXT) as Lang[];
const T = FT2_1_SINCE!;
const MAPS: string[] = [...REALMS, "lab"];
const NO_MAP = [null, undefined, ""] as const;
const BEFORE = T - 1;

describe("FT2-1 Stichtag", () => {
  /** Produktentscheidung (Stephan 20.12.2026) – die einzige Stelle der Tests, die das Datum nennt. */
  const DECIDED = "2026-12-21";
  it("T ist die beschlossene Mitternacht UTC und steht in Code, 0209, Rücknahme und Zustandsabfrage gleich", () => {
    expect(FT2_1_SINCE).toBe(Date.parse(`${DECIDED}T00:00:00Z`));
    const [y, m, d] = DECIDED.split("-").map(Number) as [number, number, number];
    expect(src("game/ft2-1.ts")).toContain(`export const FT2_1_SINCE: number | null = Date.UTC(${y}, ${m - 1}, ${d});`);
    const sqlT = `timestamptz '${DECIDED} 00:00:00+00'`;
    for (const f of ["../drizzle/migrations/0209_ft2_1_stichtag.sql", "../docs/sql/0209/ruecknahme.sql", "../docs/sql/0209/zustand.sql"]) {
      const text = src(f);
      expect(text, f).toContain(sqlT);
      // kein zweites Datum in einer SQL-Anweisung (Kommentarzeilen ausgenommen)
      const stmts = text.split("\n").filter((l) => !l.trimStart().startsWith("--")).join("\n");
      expect([...stmts.matchAll(/timestamptz '([^']+)'/g)].map((x) => x[1]).every((x) => x === `${DECIDED} 00:00:00+00`), f).toBe(true);
    }
    expect(src("../docs/sql/0209/zustand.sql")).toContain(`'Stichtag ${DECIDED}'`);
    expect(src("../drizzle/migrations/0209_ft2_1_stichtag.sql")).toMatch(/t CONSTANT timestamptz := timestamptz '[^']+';/);
  });
  it("T ist eine eigene Konstante – kein Import und kein Verweis auf PLAN_DEMAND_SINCE im Code", () => {
    const code = src("game/ft2-1.ts").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(code).not.toContain("PLAN_DEMAND_SINCE");
    expect(code).not.toMatch(/^import /m);                                // ft2-1.ts importiert nichts
  });
  it("jede Karte (11 öffentliche + lab) hat genau T; vor T aus, ab T an", () => {
    expect(MAPS).toHaveLength(12);
    expect(MAPS).toContain("europe-5");
    for (const r of MAPS) {
      expect(ft21Since(r), r).toBe(T);
      expect(ft21Active(r, BEFORE), r).toBe(false);
      expect(ft21Active(r, T), r).toBe(true);
      expect(ft21Active(r, T + 365 * 864e5), r).toBe(true);
    }
  });
  it("ohne Kartenangabe schaltet FT2-1 nie", () => {
    for (const r of NO_MAP) {
      expect(ft21Since(r)).toBeNull();
      expect(ft21Active(r, T)).toBe(false);
      expect(ft21Active(r, Number.MAX_SAFE_INTEGER)).toBe(false);
    }
  });
});

describe("Ehrenämter: Preis und Material", () => {
  it("T − 1: bisherige Preise und bisheriges A1-Material auf jeder Karte", () => {
    expect(TITLE_PRICE).toEqual({ title1: 500, title2: 1200, title3: 2500 }); // historische Preise unverändert
    for (const r of MAPS) for (const st of TITLE_STEPS) {
      expect(titlePrice(st, r, BEFORE), `${r} ${st}`).toBe(TITLE_PRICE[st]);
      expect(materialOf(st, r, BEFORE), `${r} ${st}`).toEqual(investmentNeed(TITLE_PRICE[st]));
    }
  });
  it("ab T: 0 Mark und 0 Holz/0 Stein auf jeder Karte", () => {
    for (const r of MAPS) for (const st of TITLE_STEPS) {
      expect(titlePrice(st, r, T), `${r} ${st}`).toBe(0);
      expect(materialOf(st, r, T), `${r} ${st}`).toEqual({ wood: 0, stone: 0 });
    }
  });
  it("ohne Karte (Simulation, alte Aufrufer): bisherige Preise, auch nach T", () => {
    for (const r of NO_MAP) for (const st of TITLE_STEPS) {
      expect(titlePrice(st, r, T + 864e5)).toBe(TITLE_PRICE[st]);
      expect(materialOf(st, r, T + 864e5)).toEqual(investmentNeed(TITLE_PRICE[st]));
    }
    for (const st of TITLE_STEPS) expect(materialOf(st)).toEqual(investmentNeed(TITLE_PRICE[st]));
  });
  it("andere Materialberechnungen sind vor und ab T unverändert", () => {
    for (const r of MAPS) for (const at of [BEFORE, T]) {
      for (const item of ["rank2", "rank3", "cathedral1", "belfry4", "herberge2", "herberge3", "backhaus2", "granary3", "hunter", "herberge"])
        expect(materialOf(item, r, at), `${r} ${item}`).toEqual(materialOf(item));
    }
    expect(materialOf("herberge3", "europe", T)).toEqual(materialNeed(AUSBAU_PRICE["herberge3"]!));
  });
});

describe("Herberge Stufe 2/3", () => {
  const all = ["herberge", "herberge2", "herberge3", "backhaus", "backhaus2", "granary", "granary2"];
  it("T − 1 kaufbar wie bisher; ab T eingestellt – auf jeder Karte", () => {
    for (const r of MAPS) {
      expect(ausbauStatus("herberge", "herberge2", ["herberge"], 3, 99999, r, BEFORE), r).toBe("available");
      expect(ausbauStatus("herberge", "herberge2", ["herberge"], 3, 99999, r, T), r).toBe("retired");
      expect(ausbauStatus("herberge", "herberge3", ["herberge", "herberge2"], 3, 99999, r, T), r).toBe("retired");
      expect(retiredAt("herberge2", r, BEFORE) || retiredAt("herberge3", r, BEFORE), r).toBe(false);
    }
  });
  it("gekaufte Stufen bleiben gekauft; die Grundherberge bleibt kaufbar; Backhaus und Speicher unverändert", () => {
    for (const r of MAPS) {
      expect(ausbauStatus("herberge", "herberge2", ["herberge", "herberge2"], 3, 99999, r, T), r).toBe("bought");
      expect(retiredAt("herberge", r, T), r).toBe(false);
      for (const [b, k] of [["backhaus", "backhaus2"], ["granary", "granary2"]] as const)
        expect(ausbauStatus(b, k, all, 3, 99999, r, T), `${r} ${k}`).toBe(ausbauStatus(b, k, all, 3, 99999));
    }
  });
  it("ohne Karte nie eingestellt", () => {
    for (const r of NO_MAP) expect(ausbauStatus("herberge", "herberge2", ["herberge"], 3, 99999, r, T + 864e5)).toBe("available");
    expect(ausbauStatus("herberge", "herberge2", ["herberge"], 3, 99999)).toBe("available");
  });
  it("bestehende Herbergsstufen wirken nach T wie zuvor (wander.ts liest die Zeilen unverändert)", () => {
    const bought = [{ item: "herberge", at: 1 }, { item: "herberge2", at: 2 }, { item: "herberge3", at: 3 }];
    for (const r of MAPS) {
      expect(herbergeWalz({ realm: r, bought } as never, T + 864e5), r).toBe(0.7);
      expect(herbergeWalz({ realm: r, bought: bought.slice(0, 2) } as never, T + 864e5), r).toBe(0.6);
    }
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
  const de = BOOK.de.chapters;
  const c = de.findIndex(([, it]) => it.some((x) => x[0] === "Zunftlade & Ämter"));
  const s = de[c]![1].findIndex((x) => x[0] === "Zunftlade & Ämter");
  const without = (ch: ReturnType<typeof bookChapters>) => ch.map(([h, it], i) => [h, it.filter((_, j) => !(i === c && j === s))]);

  it("T − 1: Dorfbuch und Wirtschaftskapitel zeigen die bisherigen Texte (jede Karte = ohne Karte)", () => {
    for (const l of LANGS) for (const r of MAPS) {
      expect(bookChapters(l, BEFORE, PLAN_DEMAND_SINCE, r), `${l} ${r}`).toEqual(bookChapters(l, BEFORE));
      expect(economyChapter(l, r, BEFORE)[1], `${l} ${r}`).not.toContainEqual(FT2_1_TEXT[l].guide);
      expect(bookChapters(l, BEFORE, PLAN_DEMAND_SINCE, r)[c]![1][s], `${l} ${r}`).toEqual(BOOK[l].chapters[c]![1][s]);
    }
  });
  it("ab T: genau der Abschnitt „Zunftlade & Ämter“ wird ersetzt, an derselben Stelle in jeder Sprache, mit gleichem Titel", () => {
    for (const l of LANGS) for (const r of MAPS) {
      const now = bookChapters(l, T, PLAN_DEMAND_SINCE, r), plain = bookChapters(l, T);
      expect(now[c]![1][s], `${l} ${r}`).toEqual(FT2_1_TEXT[l].book);
      expect(FT2_1_TEXT[l].book[0]).toBe(BOOK[l].chapters[c]![1][s]![0]);
      expect(without(now), `${l} ${r}`).toEqual(without(plain)); // nur dieser eine Abschnitt ändert sich
    }
  });
  it("ab T: das Wirtschaftskapitel nennt die Regel; der Materialabschnitt führt Ehrenämter als materialfrei", () => {
    for (const l of LANGS) for (const r of MAPS) {
      const items = economyChapter(l, r, T)[1];
      expect(items, `${l} ${r}`).toContainEqual(FT2_1_TEXT[l].guide);
      if (economyChapter(l, r, BEFORE)[1].some((x) => x[0] === FT2_1_TEXT[l].material[0])) expect(items).toContainEqual(FT2_1_TEXT[l].material);
    }
  });
  it("ohne Karte: auch nach T die bisherigen Texte", () => {
    for (const l of LANGS) for (const r of NO_MAP) {
      expect(bookChapters(l, T + 864e5, PLAN_DEMAND_SINCE, r)).toEqual(bookChapters(l, T + 864e5));
      expect(economyChapter(l, r, T + 864e5)[1]).not.toContainEqual(FT2_1_TEXT[l].guide);
    }
  });
  it("jede Sprache hat jeden Text, nicht leer; keine Zahl außer den Materialsätzen", () => {
    const keys = Object.keys(FT2_1_TEXT.de) as (keyof (typeof FT2_1_TEXT)["de"])[];
    for (const l of LANGS) for (const k of keys) {
      const v = FT2_1_TEXT[l][k];
      for (const x of Array.isArray(v) ? v : [v]) expect(x.trim().length).toBeGreaterThan(0);
      if (k !== "material") expect(JSON.stringify(v)).not.toMatch(/[0-9]{3,}/);
    }
    expect([...LANGS].sort()).toEqual(["ar", "de", "en", "es", "fr", "hi", "ja", "zh"]);
  });
});

import { readFileSync } from "node:fs";
function src(rel: string) { return readFileSync(new globalThis.URL(`../${rel}`, import.meta.url), "utf8"); }
