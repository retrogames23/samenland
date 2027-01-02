// P2-B10 (Beschluss Stephan 30.12.2026, docs/meister.md): Der Meister bringt in allen vier Satzungen +1 Wohlstand, als einziger über 100 hinaus,
// auch rückwirkend für früher gekaufte Meister; ab demselben Zeitpunkt kostet er 2.400 Mark bei unverändertem Material.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { economyChapter, geldpaketNotice } from "./economy-notice";
import { RANK_PRICE, rankPrice } from "./economy";
import { GEMEINDEBAU_STUFEN } from "./gemeindebau-wohlstand";
import { GELDPAKET_TEST } from "./geldpaket";
import { householdsOf } from "./households";
import { DICT, LANGS } from "./i18n";
import { BOOK } from "./lang/book";
import { GELDPAKET_T } from "./lang/geldpaket";
import { MEISTER_T, meisterGuide } from "./lang/meister";
import { PLATZTAUSCH_TEST } from "./platztausch";
import { MEISTER_PREIS, MEISTER_SINCE, MEISTER_TEST, meisterActive, meisterPunkt, meisterSince, WOHLSTAND_MAX } from "./meister";
import { ESTATE_TAX, PROSPER_WORKS, civicWealth, estateOf, prosperityAt, sharesAt, sharesFromProsperity } from "./prosperity";
import { rosterOf } from "./people";
import { residentTax } from "./resident-tax";
import { materialOf } from "./resources";
import { sickChance } from "./sickness";
import { inRealm } from "./time";
import type { CharterPath, Seed } from "./world";

const DAY = 864e5, T = Date.UTC(2027, 1, 20), G = T - 300 * DAY, PFADE: CharterPath[] = ["farm", "craft", "trade", "culture"];
type Kauf = [string, number];
const dorf = (items: Kauf[], path?: CharterPath, realm: string | null = "europe"): Seed => ({ id: "me", name: "M", owner: "o", user_id: "u", hue: 0, x: 500, y: 260, realm, created_at: new Date(G).toISOString(),
  ...(path ? { charter: { path, at: G + DAY } } : {}), bought: items.map(([item, at]) => ({ item, at })) }) as Seed;
const FRUEH = G + 20 * DAY, alt = (items: readonly string[]): Kauf[] => items.map((i) => [i, FRUEH]);
/** Alles, was den Wohlstand sonst hebt: Bürgerwerke, Spital und Waage, Geselle, Windmühlenreihe und Hammerwerk, Universität. */
const ALLES = alt([...Object.keys(PROSPER_WORKS), ...GEMEINDEBAU_STUFEN, "rank2", "millrow", "hammerworks", "university1", "university2", "university3", "university4"]);
const MEISTER: Kauf = ["rank3", FRUEH];
beforeEach(() => { GELDPAKET_TEST["europe"] = G; MEISTER_TEST["europe"] = T; });
afterEach(() => { for (const m of [GELDPAKET_TEST, MEISTER_TEST]) for (const k of Object.keys(m)) delete m[k]; });

describe("Schalter", () => {
  it("19.01.2027, 00:00 UTC (bestätigt von Stephan am 30.12.2026), auf jeder Karte; ohne Karte nie", () => {
    delete MEISTER_TEST["europe"];
    expect(MEISTER_SINCE).toBe(Date.UTC(2027, 0, 19));
    for (const r of ["europe", "lab", "asia"]) expect([meisterActive(r, MEISTER_SINCE! - 1), meisterActive(r, MEISTER_SINCE!)]).toEqual([false, true]);
    expect(meisterSince(null)).toBeNull(); expect(meisterActive(undefined, Date.UTC(2099, 0, 1))).toBe(false);
  });
});

describe("Wohlstand", () => {
  it("+1 in allen vier Satzungen, unabhängig von Kaufzeit und Reihenfolge; ohne Satzung kein Zunftrang und kein Punkt", () => {
    for (const p of PFADE) for (const basis of [[], alt(["herbs", "rank2"]), ALLES]) for (const kauf of [G + 2 * DAY, T - 1, T]) {
      const ohne = prosperityAt(dorf(basis, p), T, 400);
      expect(prosperityAt(dorf([...basis, ["rank3", kauf]], p), T, 400) - ohne, p).toBeCloseTo(1, 9);
      expect(prosperityAt(dorf([["rank3", kauf], ...basis], p), T, 400) - ohne, p).toBeCloseTo(1, 9);
    }
    expect(prosperityAt(dorf([MEISTER]), T, 400)).toBe(prosperityAt(dorf([]), T, 400));
  });
  it("Kauf bei 98,5, 99, 99,5, 100 und bei rechnerisch mehr als 100: immer genau +1, höchstens 101", () => {
    for (const p of PFADE) {
      const ohne = (n: number) => prosperityAt(dorf(ALLES, p), T, n), mit = (n: number) => prosperityAt(dorf([...ALLES, MEISTER], p), T, n);
      for (const ziel of [98.5, 99, 99.5]) {
        let a = 1, b = 1e9; for (let i = 0; i < 200; i++) { const m = (a + b) / 2; if (ohne(m) < ziel) a = m; else b = m; }
        expect(ohne(b)).toBeCloseTo(ziel, 6); expect(mit(b), `${p} ${ziel}`).toBeCloseTo(ziel + 1, 6);
      }
      for (const n of [1e5, 1e9]) { expect(ohne(n)).toBe(100); expect(mit(n)).toBe(101); }
    }
    expect(WOHLSTAND_MAX).toBe(101);
  });
  it("nur der Meister kann 101 erreichen: alles andere zusammen endet bei 100, vor und nach dem Zeitpunkt; vor ihm endet auch der Meister bei 100", () => {
    for (const p of PFADE) for (const t of [T - 1, T, T + 400 * DAY]) {
      expect(prosperityAt(dorf([...ALLES, ...alt(["title1", "title2", "title3", "guildhall", "chest4", "belfry4"])], p), t, 1e9)).toBe(100);
      expect(prosperityAt(dorf([...ALLES, MEISTER], p), t, 1e9)).toBe(t < T ? 100 : 101);
    }
  });
  it("keine Doppelzählung: zweimal gelesene Zeile, und bei den Gelehrten ersetzt der Punkt den des Geldpakets", () => {
    for (const p of PFADE) expect(prosperityAt(dorf([MEISTER, MEISTER], p), T, 400)).toBe(prosperityAt(dorf([MEISTER], p), T, 400));
    const plus = (p: CharterPath, t: number) => prosperityAt(dorf([MEISTER], p), t, 400) - prosperityAt(dorf([], p), t, 400);
    expect(plus("culture", T - 1)).toBeCloseTo(1, 9); expect(plus("culture", T)).toBeCloseTo(1, 9);        // davor Geldpaket, danach Meister
    for (const p of ["farm", "craft", "trade"] as const) { expect(plus(p, T - 1)).toBe(0); expect(plus(p, T)).toBeCloseTo(1, 9); }
    GELDPAKET_TEST["europe"] = Infinity; expect([plus("culture", T - 1), plus("culture", T)]).toEqual([0, expect.closeTo(1, 9)]);
    expect(meisterPunkt("europe", T, new Set(["rank2"]), "farm")).toBe(0);
  });
  it("die übrigen Punkte bleiben, wie sie sind: Geselle, Windmühlenreihe, Hammerwerk, Spital und Waage", () => {
    for (const p of PFADE) for (const i of ["rank2", "millrow", "hammerworks", "spital1", "waage2"]) {
      const plus = (t: number, basis: Kauf[]) => prosperityAt(dorf([...basis, [i, FRUEH]], p), t, 400) - prosperityAt(dorf(basis, p), t, 400);
      expect(plus(T, []), `${p} ${i}`).toBeCloseTo(plus(T - 1, []), 9); expect(plus(T, [MEISTER])).toBeCloseTo(plus(T, []), 9);
    }
  });
});

describe("Steuer", () => {
  const rechne = (s: Seed, t: number) => inRealm("europe", () => residentTax({ ...s }, [s], t));
  it("vergangene Steuertage bleiben Mark für Mark gleich, auch wenn sie erst nach dem Zeitpunkt gerechnet werden; ab ihm zahlt ein früher gekaufter Meister", () => {
    for (const p of PFADE) {
      const s = dorf([...alt([...Object.keys(PROSPER_WORKS), "rank2"]), MEISTER], p), tage = [T - 100 * DAY, T - DAY, T - 1, T, T + DAY], neu = tage.map((t) => rechne(s, t));
      MEISTER_TEST["europe"] = Infinity; const bisher = tage.map((t) => rechne(s, t)); MEISTER_TEST["europe"] = T;
      expect(neu.slice(0, 3), p).toEqual(bisher.slice(0, 3)); expect(tage.map((t) => rechne(s, t))).toEqual(neu);                  // zweites Rechnen: gleich
      if (p === "culture") expect(neu).toEqual(bisher);                                                                            // hatte den Punkt schon
      else for (const i of [3, 4]) { expect(neu[i]!.income, p).toBeGreaterThan(bisher[i]!.income); expect(neu[i]!.population).toBe(bisher[i]!.population); }
    }
  });
  it("von 100 auf 101 zahlt kein Haus weniger und die Summe mehr; unter 100 rechnen die Anteile wie bisher", () => {
    const a = sharesFromProsperity(100), b = sharesFromProsperity(101); let vor = 0, nach = 0;
    for (let i = 0; i < 4000; i++) { const h = [i % 80, Math.floor(i / 80)] as const, x = ESTATE_TAX[estateOf(a, ...h)], y = ESTATE_TAX[estateOf(b, ...h)]; expect(y).toBeGreaterThanOrEqual(x); vor += x; nach += y; }
    expect(nach).toBeGreaterThan(vor); expect(b.ordinary + b.skilled + b.wealthy).toBeCloseTo(1, 12); expect(b.ordinary).toBeGreaterThan(0);
    expect([a.skilled, a.wealthy]).toEqual([0.55, 0.25]); expect(sharesFromProsperity(105).wealthy, "Zwillingsbauten zählen darüber hinaus weiter").toBeGreaterThan(b.wealthy); expect(sharesFromProsperity(-5)).toEqual(sharesFromProsperity(0));
    const s = dorf([...ALLES, MEISTER], "farm"); expect(sharesAt(s, [s], T, 1e9).shares.wealthy).toBeCloseTo(0.25 * 1.01 ** 2, 12);
  });
  it("Haushalte, Einwohner, Berufe, Krankheit und Mitgift bleiben gleich", () => {
    for (const p of PFADE) {
      const s = dorf([...ALLES, MEISTER], p), lies = () => inRealm("europe", () => ({ h: householdsOf({ ...s }, [s], T).map((h) => [h.size, ...h.home]), r: JSON.stringify(rosterOf({ ...s }, [s], T)), k: sickChance(s, T), m: civicWealth(s, T) }));
      const an = lies(); MEISTER_TEST["europe"] = Infinity; expect(lies(), p).toEqual(an); MEISTER_TEST["europe"] = T;
    }
  });
});

describe("Preis und Material", () => {
  it("800 Mark davor, 2.400 ab dem Zeitpunkt, der Geselle unverändert; Material immer 20 Holz und 13 Stein", () => {
    expect([rankPrice("rank3", "europe", T - 1), rankPrice("rank3", "europe", T), rankPrice("rank2", "europe", T), rankPrice("rank3", null, T)]).toEqual([800, 2400, 250, 800]);
    expect(MEISTER_PREIS).toBe(2400); expect(RANK_PRICE).toEqual({ rank2: 250, rank3: 800 });
    for (const t of [T - 1, T]) expect(materialOf("rank3", "europe", t)).toEqual({ wood: 20, stone: 13 });
  });
});

describe("Texte in acht Sprachen", () => {
  const MITGIFT = /mitgift|dowr|\bdots?\b|dote|صداق|مهر|विवाह-अंशदान|嫁资|嫁妆|持参金/i;
  type P = { rank: { perks: Record<CharterPath, [string, string]>; ranks: string[] } };
  it("der Meister verspricht keine Mitgift mehr, der Geselle bleibt; die Anleitung nennt bei der Mitgift den Gesellen, nicht den Zunftrang", () => {
    for (const l of LANGS) {
      const t = DICT[l] as unknown as P; for (const p of PFADE) { expect(t.rank.perks[p][1], `${l} ${p}`).not.toMatch(MITGIFT); expect(t.rank.perks[p][1].length).toBeGreaterThan(3); }
      expect(t.rank.perks.trade[0], l).toMatch(MITGIFT); expect(t.rank.perks.craft[0], l).toMatch(MITGIFT);
      const hochzeit = JSON.stringify(BOOK[l]).toLowerCase(), wort = t.rank.ranks[1]!.toLowerCase(); expect(hochzeit, l).toContain(wort);
      for (const s of Object.values(MEISTER_T[l]).flat()) expect(s, l).not.toMatch(MITGIFT);
    }
  });
  it("vor dem Zeitpunkt steht nichts von der neuen Regel; ab ihm ein eigener Absatz mit 1, 100, 101, 2.400, 20 und 13, und das Geldpaket nennt den Meister nicht mehr", () => {
    expect(new Set(LANGS.flatMap((l) => [MEISTER_T[l].kauf, MEISTER_T[l].guide[1], MEISTER_T[l].buys[1]])).size).toBe(24);
    for (const l of LANGS) {
      const m = MEISTER_T[l], r = (DICT[l] as unknown as P).rank.ranks, buch = (t: number) => economyChapter(l, "europe", t)[1].map((x) => x[1]);
      // „als einziger“ gilt, bis der neue Zwillingsbau mit dem gemeinsamen Zeitpunkt beginnt; abgeschaltet ändert sich kein Wort
      const auch = meisterGuide(l, true)[1]; expect(meisterGuide(l, false)).toEqual(m.guide); expect(auch).not.toBe(m.guide[1]);
      try { PLATZTAUSCH_TEST["europe"] = T + DAY; expect(buch(T + DAY - 1)).toContain(m.guide[1]); expect(buch(T + DAY)).toContain(auch); expect(buch(T + DAY)).not.toContain(m.guide[1]); } finally { delete PLATZTAUSCH_TEST["europe"]; }
      expect(m.punkt).toMatch(/1/); expect(m.kauf).toMatch(/100/); expect(m.kauf).toMatch(/1(?!0)|نقطة واحدة/);
      const zahlen = m.guide[1].replace(/(\d)[.,\s](?=\d{3})/g, "$1").match(/\d+/g)!.map(Number); for (const z of [100, 101, 2400, 20, 13]) expect(zahlen, `${l} ${z}`).toContain(z);
      expect(m.guide[1].toLowerCase()).toContain(r[2]!.toLowerCase()); expect(m.buys[1].toLowerCase()).toContain(r[1]!.toLowerCase()); expect(m.buys[1].toLowerCase()).not.toContain(r[2]!.toLowerCase());
      expect(buch(T - 1)).toContain(GELDPAKET_T[l].buys[1]); for (const x of [m.guide[1], m.buys[1]]) { expect(buch(T - 1)).not.toContain(x); expect(buch(T)).toContain(x); } expect(buch(T)).not.toContain(GELDPAKET_T[l].buys[1]);
      expect(geldpaketNotice(l, "europe", T - 1)).toHaveLength(4); expect(geldpaketNotice(l, "europe", T).map((x) => x[1])).toContain(m.guide[1]);
    }
  });
});
