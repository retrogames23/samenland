// Spital und Waage: +2 Wohlstand je fertiger Baustufe (Stephan 27.12.2026, docs/gemeindebau-wohlstand.md), Teil des Geldpakets (geldpaket.ts).
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CIVIC_STAGES } from "./civic";
import { GEMEINDEBAU_STUFEN, gemeindebauWohlstand } from "./gemeindebau-wohlstand";
import { GELDPAKET_SINCE, GELDPAKET_TEST } from "./geldpaket";
import { householdsOf } from "./households";
import { LANGS } from "./i18n";
import { GEMEINDEBAU_T } from "./lang/gemeindebau";
import { ESTATE_TAX, PROSPER_WORKS, civicWealth, estateOf, estateRoll, prosperityAt, sharesFromProsperity } from "./prosperity";
import { residentTax } from "./resident-tax";
import { sickChance } from "./sickness";
import { inRealm } from "./time";
import type { Seed } from "./world";

const DAY = 864e5, T = Date.UTC(2027, 1, 1), G = T - 300 * DAY;
const dorf = (items: [string, number][]): Seed => ({ id: "gb", name: "G", owner: "o", user_id: "u", hue: 0, x: 500, y: 260, realm: "europe", created_at: new Date(G).toISOString(),
  bought: items.map(([item, at]) => ({ item, at })) });
const GRUND: [string, number][] = ["herbs", "hunter", "fisher", "granary", "healer", "backhaus"].map((i, n) => [i, G + (n + 1) * 5 * DAY]);
const ALLE: [string, number][] = [...GRUND, ...GEMEINDEBAU_STUFEN.map((i): [string, number] => [i, T - 20 * DAY])];
beforeEach(() => { GELDPAKET_TEST["europe"] = Infinity; });
afterEach(() => { for (const k of Object.keys(GELDPAKET_TEST)) delete GELDPAKET_TEST[k]; });

describe("Schalter", () => {
  it("ein Zeitpunkt für jede Karte: davor nichts, ab ihm die Punkte; ohne Karte nie", () => {
    delete GELDPAKET_TEST["europe"]; const n = (r: string | null | undefined, t: number) => gemeindebauWohlstand(r, t, new Set(GEMEINDEBAU_STUFEN));
    for (const r of ["europe", "lab", "asia"]) expect([n(r, GELDPAKET_SINCE! - 1), n(r, GELDPAKET_SINCE!)]).toEqual([0, 10]); for (const r of [null, undefined]) expect(n(r, Date.UTC(2099, 0, 1))).toBe(0);
  });
  it("kennt genau die Baustufen aus civic.ts; keine davon ist ein Bürgerwerk", () => {
    expect([...GEMEINDEBAU_STUFEN].sort()).toEqual([...CIVIC_STAGES].sort()); for (const k of GEMEINDEBAU_STUFEN) expect(PROSPER_WORKS[k]).toBeUndefined();
  });
});

describe("Wirkung", () => {
  it("+2 je fertiger Stufe, auch über der Obergrenze der Bürgerwerke; Raten, Kontorkäufe und Stiftungen zählen nicht; höchstens 100", () => {
    GELDPAKET_TEST["europe"] = T;
    const voll = [...Object.keys(PROSPER_WORKS)].map((i): [string, number] => [i, G + DAY]);
    for (const basis of [GRUND, voll]) GEMEINDEBAU_STUFEN.forEach((_, n) => {
      const mit = dorf([...basis, ...GEMEINDEBAU_STUFEN.slice(0, n + 1).map((i): [string, number] => [i, T - DAY])]);
      expect(prosperityAt(mit, T, 400) - prosperityAt(dorf(basis), T, 400)).toBeCloseTo(2 * (n + 1), 9);
    });
    const geld = dorf([...GRUND, ["spital1:r1", T - DAY], ["waage1:k20270115", T - DAY], ["stift:spital:1:r1", T - DAY], ["stift:spital:1", T - DAY]]);
    expect(prosperityAt(geld, T, 400)).toBe(prosperityAt(dorf(GRUND), T, 400)); expect(prosperityAt(dorf(ALLE), T, 1e9)).toBeLessThanOrEqual(100);
  });
  it("gilt erst ab dem Stichtag und erst ab der Fertigstellung; frühere Tage bleiben Wert für Wert gleich", () => {
    const s = dorf([...GRUND, ["spital1", T + 5 * DAY]]), alt = [T - 1, T, T + 5 * DAY].map((t) => prosperityAt(s, t, 400));
    GELDPAKET_TEST["europe"] = T; expect([T - 1, T, T + 5 * DAY].map((t) => prosperityAt(s, t, 400))).toEqual([alt[0], alt[1], alt[2]! + 2]);
    GELDPAKET_TEST["europe"] = T + 6 * DAY; expect(prosperityAt(s, T + 5 * DAY, 400)).toBe(alt[2]);
  });
  it("mehr Wohlstand stuft nie ein Haus herab: Jede Wohnstatt zahlt mindestens so viel wie zuvor", () => {
    for (let p = 0; p <= 98; p += 0.5) { const a = sharesFromProsperity(p), b = sharesFromProsperity(p + 2);
      for (let i = 0; i < 400; i++) { const [x, y] = [i * 7, i * 13]; expect(ESTATE_TAX[estateOf(b, x, y)]).toBeGreaterThanOrEqual(ESTATE_TAX[estateOf(a, x, y)]); expect(estateRoll(x, y)).toBeLessThan(1); } }
  });
  it("verändert allein die Steuer: Haushalte, Bürger, Krankheit und das Gemeinwohl der Mitgift bleiben gleich", () => {
    const s = dorf(ALLE), messe = () => inRealm("europe", () => ({ h: householdsOf(s, [s], T).map((h) => [h.size, ...h.home]), krank: sickChance(s, T), mitgift: civicWealth(s, T), steuer: residentTax(s, [s], T) }));
    const aus = messe(); GELDPAKET_TEST["europe"] = T; const an = messe();
    expect({ ...an, steuer: 0 }).toEqual({ ...aus, steuer: 0 }); expect(an.steuer.population).toBe(aus.steuer.population); expect(an.steuer.income).toBeGreaterThan(aus.steuer.income);
  });
});

it("Kauftext in acht Sprachen, eigenständig, mit der Zahl", () => {
  expect(new Set(LANGS.map((l) => GEMEINDEBAU_T[l])).size).toBe(8); for (const l of LANGS) expect(GEMEINDEBAU_T[l], l).toContain("2");
});
