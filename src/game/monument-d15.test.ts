// D15 – Monumentpreise bis zur Hansestadt: price rule, instalments and the new effects of Dom, Universität and
// Klostergarten (monument-price.ts, sickness.ts, households.ts, prosperity.ts). The database side: monument-d15.pg.test.ts.
import { describe, it, expect } from "vitest";
import { monumentChain, cathedralDone, universityDone, stepsDone, CATHEDRAL_SICK, type Kind, type Seed } from "./world";
import { sickChance, SICK_BASE, HERBS_SICK } from "./sickness";
import { foodCapacity, FEED_HEALTH_ITEM, FEED_FOOD_ITEM } from "./households";
import { prosperityAt } from "./prosperity";
import { residentTax } from "./resident-tax";
import { MONUMENTS, MONUMENT_PRICE } from "./economy";
import { materialOf } from "./resources";
import { countsAsBuilding } from "./civic";
import { chronicleEvents } from "./chronicle";
import { LANGS } from "./i18n";
import { MONUMENT_PLUS, BUILDING_PLUS } from "./lang/monument-plus";
import { fountainDone } from "./civic-fountain";
import {
  MONUMENT_LAB_SINCE, MONUMENT_SINCE, MONUMENT_PRICES_NEW, MONUMENT_PRICES_OLD, monumentSince, monumentEffects, monumentStepPrice, monumentOldPrice,
  monumentPaid, monumentDeposit, isMonumentInstalment, monumentInstalments, DOM_CAPACITY, ORANGERY_FOOD, UNIVERSITY_PROSPER, WAY_WORKS, FOUNTAIN_FOOD,
} from "./monument-price";

const DAY = 864e5, S = MONUMENT_LAB_SINCE, T = Date.parse("2027-06-02T06:00:00Z");   // summer, well after the cut-over
/** No realm: the old rules (fixtures, simulation). town(…, NONE) is the reference for "as before". */
const NONE = null;
const town = (items: [string, number][], realm: string | null | undefined = "lab", id = "d15"): Seed => ({ id, name: "D", owner: "o", hue: 1, x: 400, y: 540, user_id: "u", realm,
  created_at: "2025-01-01T00:00:00Z", bought: items.map(([item, at]) => ({ item, at, ...(/^(cathedral|university|orangery)1$/.test(item) ? { x: 404, y: 543 } : {}) })) } as Seed);
const steps = (key: string, n: number, at: number): [string, number][] => Array.from({ length: n }, (_, i) => [`${key}${i + 1}`, at + i] as [string, number]);
const BASE: [string, number][] = [["herbs", T - 900 * DAY], ["healer", T - 900 * DAY], ["fisher", T - 900 * DAY], ["hunter", T - 900 * DAY], ["granary", T - 900 * DAY]];
const doneAt = (s: Seed, key: "cathedral" | "university" | "orangery", i: number) => monumentChain(s, key)[i]!.done;
const LAND = new Map<Kind, unknown[]>([["field", Array.from({ length: 2000 })]]);

describe("D15 Preise, Stichtag, Bestandsschutz", () => {
  it("Schalter: 01.12.2026 auf jeder Karte (lab und öffentlich); ohne Karte (Fixtures, Simulation) nie", () => {
    expect(S).toBe(Date.UTC(2026, 11, 1));
    expect(monumentSince("lab")).toBe(S);
    for (const r of ["europe", "us-west", "us-east", "asia", "europe-2", "us-west-2", "asia-3"]) expect(monumentSince(r)).toBe(S);   // 0176: public = lab
    for (const r of [undefined, null, ""]) expect(monumentSince(r)).toBe(MONUMENT_SINCE);
    expect(monumentEffects("lab", S - 1)).toBe(false);
    expect(monumentEffects("lab", S)).toBe(true);
    expect(monumentEffects("europe", S - 1)).toBe(false);
    expect(monumentEffects("europe", S)).toBe(true);
    expect(monumentEffects(undefined, T)).toBe(false);
  });
  it("alte Preisliste = MONUMENTS (Materialbasis); neue Liste = Variante F; Glockenturm, Leuchtturm 1 und Oper unverändert", () => {
    for (const [k, m] of Object.entries(MONUMENTS)) expect(MONUMENT_PRICES_OLD[k]).toEqual(m.prices);
    expect(MONUMENT_PRICES_NEW["belfry"]).toEqual(MONUMENT_PRICES_OLD["belfry"]);
    expect(MONUMENT_PRICES_NEW["opera"]).toEqual(MONUMENT_PRICES_OLD["opera"]);
    expect(MONUMENT_PRICES_NEW["lighthouse"]).toEqual([450, 6000, 7500]);
    expect(MONUMENT_PRICES_NEW["cathedral"]).toEqual([28000, 35000, 42000, 49000, 56000]);
    expect(MONUMENT_PRICES_NEW["orangery"]).toEqual([17500, 24500, 31500]);
  });
  it("neu begonnen nach dem Stichtag: neuer Preis; vorher begonnen: alter Preis bis zur letzten Stufe; öffentlich wie lab", () => {
    expect(monumentStepPrice("cathedral1", [], "lab", S - 1)).toBe(800);
    expect(monumentStepPrice("cathedral1", [], "lab", S)).toBe(28000);
    const old = [{ item: "cathedral1", at: S - 1 }], neu = [{ item: "cathedral1", at: S }];
    expect(monumentStepPrice("cathedral5", old, "lab", T)).toBe(1600);
    expect(monumentOldPrice("cathedral5", old, "lab", T)).toBe(true);
    expect(monumentStepPrice("cathedral5", neu, "lab", T)).toBe(56000);
    expect(monumentStepPrice("university2", old, "lab", T)).toBe(31500);        // another monument, not begun: new
    expect(monumentStepPrice("cathedral3", neu, "europe", T)).toBe(42000);
    expect(monumentStepPrice("cathedral3", old, "europe", T)).toBe(1200);
    expect(monumentStepPrice("cathedral3", neu, undefined, T)).toBe(1200);
    expect(monumentStepPrice("lighthouse1", [], "lab", T)).toBe(450);
    expect(monumentStepPrice("hunter", [], "lab", T)).toBeNaN();
  });
  it("Material bleibt auf dem alten Preis", () => {
    expect(materialOf("cathedral1")).toEqual({ wood: 20, stone: 13 });
    expect(materialOf("cathedral5")).toEqual({ wood: 40, stone: 27 });
    expect(MONUMENT_PRICE["cathedral5"]).toBe(1600);
  });
  it("Ratenzeilen: Name, Summe, kein Gebäude, kein Chronikeintrag", () => {
    expect(monumentDeposit("cathedral2", 3)).toBe("cathedral2:r3");
    expect(isMonumentInstalment("cathedral2:r3")).toBe(true);
    for (const no of ["cathedral2", "cathedral2:r0", "spital1:r1", "hunter:r1", "cathedral2:k20261201"]) expect(isMonumentInstalment(no)).toBe(false);
    const rows = [{ item: "cathedral2:r1", cost: 5000 }, { item: "cathedral2:r2", cost: 20000 }, { item: "cathedral3:r1", cost: 7 }, { item: "cathedral2", cost: 10000 }];
    expect(monumentPaid(rows, "cathedral2")).toEqual({ paid: 25000, n: 2 });
    expect(monumentPaid(rows, "cathedral4")).toEqual({ paid: 0, n: 0 });
    expect(countsAsBuilding("cathedral2:r1")).toBe(false);
    expect(monumentInstalments("lab", S - 1)).toBe(false);
    expect(monumentInstalments("lab", S)).toBe(true);
    expect(monumentInstalments("europe", T)).toBe(true);
    expect(monumentInstalments(undefined, T)).toBe(false);
    const s = town([...BASE, ["cathedral1", T - 5 * DAY], ["cathedral2:r1", T - 4 * DAY]]);
    const ev = chronicleEvents(s, [s], T - 6 * DAY, T).events;
    expect(ev.some((e) => e.code === "bought" && e.item === "cathedral2:r1")).toBe(false);
  });
});

describe("D15 Wirkungen von Dom, Klostergarten und Universität (ab Stichtag, nur lab)", () => {
  it("Dom: das fertige Domspital (Abschnitt 4) senkt das Krankheitsrisiko um ein Drittel – nicht bei Zahlung, nicht vor dem Stichtag, nicht öffentlich", () => {
    const s = town([...BASE, ...steps("cathedral", 4, T - 600 * DAY)]), d4 = doneAt(s, "cathedral", 3);
    expect(d4).toBeLessThan(T);
    const plain = sickChance(town(BASE), T);
    expect(plain).toBeGreaterThan(0.01);                                          // a real risk remains with herb hut and healer
    expect(sickChance(s, T) / plain).toBeCloseTo(1 - CATHEDRAL_SICK / SICK_BASE, 10);
    const paidOnly = town([...BASE, ...steps("cathedral", 4, T - 1)]);
    expect(cathedralDone(paidOnly, T)).toBeLessThan(4);
    expect(sickChance(paidOnly, T)).toBeCloseTo(plain, 12);
    const pub = town([...BASE, ...steps("cathedral", 4, T - 600 * DAY)], NONE);
    expect(sickChance(pub, T)).toBeCloseTo(sickChance(town(BASE, NONE), T), 12);
    const early = town([...BASE, ...steps("cathedral", 4, S - 400 * DAY)]);
    expect(cathedralDone(early, S - DAY)).toBe(4);
    expect(sickChance(early, S - DAY)).toBeCloseTo(sickChance(town(BASE), S - DAY), 12);
    expect(sickChance(early, S + DAY)).toBeLessThan(sickChance(town(BASE), S + DAY));
  });
  it("Dom: das Domspital trägt Haushalte wie eine halbe Gemeinwesen-Einrichtung", () => {
    const s = town([...BASE, ...steps("cathedral", 4, T - 600 * DAY)]), none = town(BASE);
    const land = 8 + 0.25 * 2000;
    expect(foodCapacity(s, LAND, T) - foodCapacity(none, LAND, T)).toBe(Math.floor(land * FEED_HEALTH_ITEM * DOM_CAPACITY));
    expect(foodCapacity(s, LAND, T) / foodCapacity(none, LAND, T)).toBeGreaterThan(1.03);
    expect(foodCapacity(town([...BASE, ...steps("cathedral", 4, T - 1)]), LAND, T)).toBe(foodCapacity(none, LAND, T));          // paid, not built
    expect(foodCapacity(town([...BASE, ...steps("cathedral", 4, T - 600 * DAY)], NONE), LAND, T)).toBe(foodCapacity(town(BASE, NONE), LAND, T));
    // public maps count exactly like lab
    expect(foodCapacity(town([...BASE, ...steps("cathedral", 4, T - 600 * DAY)], "europe"), LAND, T)).toBe(foodCapacity(s, LAND, T));
  });
  it("Klostergarten: heilt ab Bezahlung von Abschnitt 2 auch neben einer Kräuterhütte (ein Viertel weniger); vollendet ernährt er Haushalte wie ein Viertel Nahrungsgebäude", () => {
    const plain = sickChance(town(BASE), T);
    const two = town([...BASE, ...steps("orangery", 2, T - 1)]);
    expect(sickChance(two, T) / plain).toBeCloseTo(1 - HERBS_SICK / SICK_BASE, 10);
    // without a herb hut it still replaces one, exactly as before
    const noHerbs = BASE.filter(([i]) => i !== "herbs");
    expect(sickChance(town([...noHerbs, ...steps("orangery", 2, T - 1)]), T)).toBeCloseTo(plain, 12);
    // without a realm (old rule): beside a herb hut nothing changes; a public map counts like lab
    expect(sickChance(town([...BASE, ...steps("orangery", 2, T - 1)], NONE), T)).toBeCloseTo(sickChance(town(BASE, NONE), T), 12);
    expect(sickChance(town([...BASE, ...steps("orangery", 2, T - 1)], "asia"), T)).toBeCloseTo(sickChance(two, T), 12);
    const full = town([...BASE, ...steps("orangery", 3, T - 600 * DAY)]), none = town(BASE), land = 8 + 0.25 * 2000;
    expect(stepsDone(full, "orangery", T)).toBe(3);
    expect(foodCapacity(full, LAND, T) - foodCapacity(none, LAND, T)).toBe(Math.floor(land * FEED_FOOD_ITEM * ORANGERY_FOOD));
    expect(foodCapacity(town([...BASE, ...steps("orangery", 3, T - 1)]), LAND, T)).toBe(foodCapacity(none, LAND, T));            // paid, not built
    // a different benefit than the Dom: both together add up, neither replaces the other
    const both = town([...BASE, ...steps("orangery", 3, T - 600 * DAY), ...steps("cathedral", 4, T - 600 * DAY)]);
    expect(foodCapacity(both, LAND, T) - foodCapacity(none, LAND, T)).toBe(Math.floor(land * (FEED_FOOD_ITEM * ORANGERY_FOOD + FEED_HEALTH_ITEM * DOM_CAPACITY)));
  });
  it("Universität: Dozenten, Kanzlei und Promotion heben den Wohlstand und damit die Steuer", () => {
    expect(UNIVERSITY_PROSPER).toEqual([0, 2, 4, 4, 6]);
    const none = town(BASE), cit = 2500, p0 = prosperityAt(none, T, cit);
    for (let k = 1; k <= 4; k++) {
      const s = town([...BASE, ...steps("university", k, T - 900 * DAY)]);
      expect(universityDone(s, T)).toBe(k);
      // step 4 also brings its two civic works (unchanged rule), so compare against the same town before the cut-over
      const legacy = prosperityAt(town([...BASE, ...steps("university", k, T - 900 * DAY)], NONE), T, cit);
      expect(prosperityAt(town([...BASE, ...steps("university", k, T - 900 * DAY)], "us-east"), T, cit)).toBe(prosperityAt(s, T, cit));
      expect(prosperityAt(s, T, cit) - legacy).toBeCloseTo(UNIVERSITY_PROSPER[k]!, 10);
      expect(legacy).toBeGreaterThanOrEqual(p0);
    }
    const paid = town([...BASE, ...steps("university", 4, T - 1)]);
    expect(prosperityAt(paid, T, cit)).toBeCloseTo(p0, 10);                        // paid, not built
    expect(prosperityAt(town([...BASE, ...steps("university", 4, T - 900 * DAY)]), T, 1e9)).toBeLessThanOrEqual(100);
    // the tax of the same town rises (same households, more skilled and wealthy residents)
    const a = town([...BASE, ...steps("university", 2, T - 900 * DAY)]), b = town(BASE);
    const ta = residentTax(a, [a], T), tb = residentTax(b, [b], T);
    expect(ta.households).toBe(tb.households);
    expect(ta.income).toBeGreaterThan(tb.income);
  });
  it("keine Rückwirkung auf andere Regeln: ohne die drei Bauten rechnet auf jeder Karte alles wie zuvor", () => {
    for (const realm of ["lab", "europe"]) {
      const s = town([...BASE, ...steps("belfry", 4, T - 600 * DAY), ...steps("exchange", 4, T - 600 * DAY)], realm), ref = town([...BASE, ...steps("belfry", 4, T - 600 * DAY), ...steps("exchange", 4, T - 600 * DAY)], NONE);
      expect(sickChance(s, T)).toBe(sickChance(ref, T));
      expect(foodCapacity(s, LAND, T)).toBe(foodCapacity(ref, LAND, T));
      expect(prosperityAt(s, T, 2500)).toBe(prosperityAt(ref, T, 2500));
    }
  });
  it("D10b/K1: Windmühlenreihe und Hammerwerk je ein Bürgerwerk ab dem Stichtag; D5/K3a: Marktbrunnen 3 zählt für die Haushalte als Versorgungsbau, erst fertig gebaut", () => {
    expect(WAY_WORKS).toEqual({ millrow: 1, hammerworks: 1 });
    expect(FOUNTAIN_FOOD).toBe(1);
    const few: [string, number][] = [["herbs", T - 900 * DAY], ["hunter", T - 900 * DAY]];
    for (const it of ["millrow", "hammerworks"]) {
      const with_ = town([...few, [it, T - 100 * DAY]]), without = town(few);
      // one work of twenty, weighted 0.3 of a hundred points — the same as Großspeicher or Steinmetzhütte
      expect(prosperityAt(with_, T, 800) - prosperityAt(without, T, 800)).toBeCloseTo(100 * 0.3 * 1 / 20, 10);
      expect(prosperityAt(with_, T, 800)).toBeCloseTo(prosperityAt(town([...few, [it === "millrow" ? "bigstore" : "stonemason", T - 100 * DAY]]), T, 800), 10);
      expect(prosperityAt(town([...few, [it, T - 100 * DAY]], NONE), T, 800)).toBe(prosperityAt(town(few, NONE), T, 800));   // before the switch: nothing
      expect(prosperityAt(with_, S - 1, 800)).toBe(prosperityAt(without, S - 1, 800));
    }
    // the coastal sibling keeps its own effect (sea way) and gets no works
    expect(prosperityAt(town([...few, ["saltquay", T - 100 * DAY]]), T, 800)).toBe(prosperityAt(town(few), T, 800));
    const land = 8 + 0.25 * 2000, none = town(BASE);
    const fountain = (at: number, realm: string | null = "lab") => town([...BASE, ["fountain1", at], ["fountain2", at + 1], ["fountain3", at + 2]], realm);
    expect(fountainDone(fountain(T - 200 * DAY), T)).toBe(3);
    expect(foodCapacity(fountain(T - 200 * DAY), LAND, T) - foodCapacity(none, LAND, T)).toBe(Math.floor(land * FEED_FOOD_ITEM * FOUNTAIN_FOOD));
    expect(foodCapacity(fountain(T - 200 * DAY), LAND, T)).toBe(foodCapacity(town([...BASE, ["dairy", T - 900 * DAY]]), LAND, T));   // = one more supply building
    expect(fountainDone(fountain(T - 40 * DAY), T)).toBe(2);                         // 14 + 21 days done, the column still building
    expect(foodCapacity(fountain(T - 40 * DAY), LAND, T)).toBe(foodCapacity(none, LAND, T));
    expect(foodCapacity(fountain(T - 200 * DAY, NONE), LAND, T)).toBe(foodCapacity(town(BASE, NONE), LAND, T));
    for (const l of LANGS) for (const k of ["millrow", "hammerworks", "fountain"] as const) expect(BUILDING_PLUS[l][k].length, `${l}.${k}`).toBeGreaterThan(8);
  });
  it("Texte: die drei Zusatzwirkungen stehen in allen acht Sprachen", () => {
    for (const l of LANGS) for (const k of ["cathedral", "university", "orangery"] as const) expect(MONUMENT_PLUS[l][k].length, `${l}.${k}`).toBeGreaterThan(40);
  });
});
