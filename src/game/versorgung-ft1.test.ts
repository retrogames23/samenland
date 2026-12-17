import { afterEach, describe, expect, it } from "vitest";
import { foodCapacity } from "./households";
import { FEED_FOOD_ITEM } from "./households";
import { stepsDone, type Seed } from "./world";
import { BACKHAUS_STEP_FOOD, FT1_OFF, FT1_SINCE, HARVEST2_FOOD, ft1Active, ft1FoodUnits, ft1Since } from "./versorgung-ft1";
import { FT1_PLUS } from "./lang/versorgung-ft1";

const DAY = 864e5, T0 = Date.UTC(2026, 9, 1), NOW = T0 + 200 * DAY;
const LANGS = ["de", "en", "fr", "es", "ar", "hi", "zh", "ja"] as const;
const seed = (bought: [string, number][]): Seed => ({
  id: "f1f1f1f1-0000-4000-8000-000000000001", name: "Messdorf", owner: "Test", x: 300, y: 300, hue: 0, realm: "europe",
  user_id: "00000000-0000-4000-8000-000000000001", created_at: new Date(T0).toISOString(),
  bought: bought.map(([item, at]) => ({ item, at })),
});
const R = 20; // growth radius large enough that the land term is not capped by WILD_MAX alone
const cap = (bought: [string, number][], now = NOW) => foodCapacity(seed(bought), new Map(), now, R);
const on = () => { FT1_SINCE["europe"] = T0; };
afterEach(() => { delete FT1_SINCE["europe"]; });

describe("FT1 Schalter", () => {
  it("alle Karten stehen auf dem Platzhalter", () => {
    for (const r of ["europe", "europe-2", "europe-5", "us-west", "us-east", "asia", "lab", null, undefined]) expect(ft1Since(r)).toBe(FT1_OFF);
    expect(ft1Active("europe", Date.UTC(2099, 0, 1))).toBe(false);
  });
  it("vor dem Schalter: Tragfähigkeit byte-gleich, mit und ohne die Stufen", () => {
    const base = cap([["backhaus", T0 + DAY]]);
    expect(cap([["backhaus", T0 + DAY], ["backhaus2", T0 + 2 * DAY], ["backhaus3", T0 + 3 * DAY]])).toBe(base);
    expect(ft1FoodUnits(seed([["backhaus", T0], ["backhaus2", T0], ["backhaus3", T0]]), new Set(["backhaus", "backhaus2", "backhaus3"]), NOW)).toBe(0);
  });
});

describe("FT1 Backhaus 2/3 (P2-B08)", () => {
  // P2-B08, von Stephan am 18.12.2026 als additive Regel bestätigt: Backhaus 2 = 1/16, Backhaus 3 zusätzlich 1/8, zusammen 3/16
  it("je Stufe additiv 1/16 und 1/8, zusammen 3/16 (entschieden)", () => {
    on();
    const own = (...k: string[]) => new Set(["backhaus", ...k]);
    const s = seed([]);
    expect(ft1FoodUnits(s, own(), NOW)).toBe(0);
    expect(ft1FoodUnits(s, own("backhaus2"), NOW)).toBe(1 / 16);
    expect(ft1FoodUnits(s, own("backhaus2", "backhaus3"), NOW)).toBe(1 / 16 + 1 / 8);
    expect(ft1FoodUnits(s, own("backhaus2", "backhaus3"), NOW)).toBe(3 / 16);
    expect(BACKHAUS_STEP_FOOD).toEqual({ backhaus2: 1 / 16, backhaus3: 1 / 8 });
  });
  it("ohne Grundgebäude keine Wirkung", () => {
    on();
    expect(ft1FoodUnits(seed([]), new Set(["backhaus2", "backhaus3"]), NOW)).toBe(0);
  });
  it("wirkt in der Tragfähigkeit genau mit dem Bruchteil eines Versorgungsbaus, erst ab Kauf", () => {
    on();
    const b = [["backhaus", T0 + DAY]] as [string, number][];
    const ohne = cap(b), mit = cap([...b, ["backhaus2", T0 + 2 * DAY], ["backhaus3", T0 + 3 * DAY]]);
    // Referenz: Nahrungsteil der Tragfähigkeit = land × FEED_FOOD_ITEM × Einheiten; land = 8 + 0,25 × ⌈π r²⌉
    const land = 8 + 0.25 * Math.ceil(Math.PI * R * R);
    expect(mit).toBe(Math.floor(Math.min(32, land) + land * FEED_FOOD_ITEM * (3 / 16)));
    expect(ohne).toBe(Math.floor(Math.min(32, land)));
    expect(mit).toBeGreaterThan(ohne);
    // vor dem Kaufzeitpunkt nichts
    expect(cap([...b, ["backhaus2", NOW + DAY]])).toBe(ohne);
  });
  it("P1: nie weniger Tragfähigkeit als ohne Stufe (Zeitpunkte vor und nach dem Schalter)", () => {
    for (const since of [T0, NOW - DAY, NOW + DAY]) {
      FT1_SINCE["europe"] = since;
      for (const now of [T0 + 10 * DAY, NOW, NOW + 30 * DAY]) {
        const b = [["backhaus", T0 + DAY]] as [string, number][];
        expect(cap([...b, ["backhaus2", T0 + 2 * DAY]], now)).toBeGreaterThanOrEqual(cap(b, now));
        expect(cap([...b, ["backhaus2", T0 + 2 * DAY], ["backhaus3", T0 + 3 * DAY]], now)).toBeGreaterThanOrEqual(cap([...b, ["backhaus2", T0 + 2 * DAY]], now));
      }
    }
  });
});

describe("FT1 Erntedankhalle 2 (P2-B09)", () => {
  it("nur fertig gebaut, nie schon bei Zahlung", () => {
    on();
    const paid = T0 + 5 * DAY;
    const s = seed([["harvest1", T0 + 2 * DAY], ["harvest2", paid]]);
    const own = new Set(["harvest1", "harvest2"]);
    expect(stepsDone(s, "harvest", paid)).toBeLessThan(2);
    expect(ft1FoodUnits(s, own, paid)).toBe(0);
    const late = T0 + 400 * DAY;
    expect(stepsDone(s, "harvest", late)).toBeGreaterThanOrEqual(2);
    expect(ft1FoodUnits(s, own, late)).toBe(HARVEST2_FOOD);
    expect(ft1FoodUnits(s, new Set(["harvest1"]), late)).toBe(0);
    expect(HARVEST2_FOOD).toBe(0.25);
  });
});

describe("FT1 Texte", () => {
  it("alle acht Sprachen vollständig", () => {
    for (const l of LANGS) for (const k of ["backhaus2", "backhaus3", "harvest"] as const) expect(FT1_PLUS[l][k].length, `${l}.${k}`).toBeGreaterThan(20);
  });
  it("die deutschen und englischen Brüche entsprechen den Konstanten", () => {
    expect(BACKHAUS_STEP_FOOD.backhaus2).toBe(1 / 16); expect(FT1_PLUS.de.backhaus2).toMatch(/Sechzehntel/); expect(FT1_PLUS.en.backhaus2).toMatch(/sixteenth/);
    expect(BACKHAUS_STEP_FOOD.backhaus3).toBe(1 / 8); expect(FT1_PLUS.de.backhaus3).toMatch(/Achtel/); expect(FT1_PLUS.en.backhaus3).toMatch(/eighth/);
    expect(FT1_PLUS.de.harvest).toMatch(/Viertel/); expect(FT1_PLUS.en.harvest).toMatch(/quarter/);
    for (const l of ["ja", "zh"] as const) expect(FT1_PLUS[l].backhaus2).toMatch(/16|十六/);
  });
});
