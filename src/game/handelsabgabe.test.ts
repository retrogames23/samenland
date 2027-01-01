/** Trade levy (handelsabgabe.ts, docs/handelsabgabe.md): switched off, exact amounts, no growth from trade buildings after the instant, nothing lost. */
import { afterEach, describe, expect, it } from "vitest";
import { ABGABE, abgabeMark, abgabeSumme, handelsabgabe } from "./handelsabgabe";
import { HANDELSABGABE_SINCE, HANDELSABGABE_TEST, handelsabgabeActive } from "./handelsabgabe-ab";
import { economyChapter } from "./economy-notice";
import { foodCapacity, householdsOf } from "./households";
import { LANGS } from "./i18n";
import { HANDELS_T, handelsText } from "./lang/handelsabgabe";
import { prosperityAt } from "./prosperity";
import { residentTax } from "./resident-tax";
import { LOCATIONS } from "./simulation/profiles";
import { sickLoss } from "./prosperity";
import { sickChance } from "./sickness";
import { setRealm } from "./time";
import { careStage, clearPlanCaches, effAge, effAgeBound, monumentChain, speedParts, type Seed } from "./world";

const D = 864e5, R = "europe", t0 = Date.UTC(2026, 9, 10), AB = Date.UTC(2027, 7, 1), [x, y] = LOCATIONS["gateway"]!.at;
type Kauf = [item: string, at: number];
const ALLE = (at: number): Kauf[] => ["lighthouse1", "lighthouse2", "lighthouse3", "exchange1", "exchange2", "exchange3", "exchange4", "opera1", "opera2", "opera3", "opera4", "markethall"].map((i, n) => [i, at + n]);
const nachbarn = [[40, 0], [-40, 0], [0, 41], [0, -41]].map(([a, b], i) => ({ id: `n${i}`, name: `n${i}`, owner: "", user_id: null, x: x + a!, y: y + b!, hue: 0, realm: R, created_at: new Date(t0 - (30 + i) * D).toISOString(), bought: [] }));
const welt = (kaeufe: Kauf[], path: string | null = "trade") => [{ id: "s", name: "s", owner: "s", user_id: "s", x, y, hue: 0, realm: R, created_at: new Date(t0).toISOString(), ...(path ? { charter: { path, at: t0 + D } } : {}),
  bought: [...["hunter", "fisher", "herbs", "granary", "healer", "library"].map((i, n) => [i, t0 + (n + 1) * D] as Kauf), ...kaeufe].map(([item, at]) => ({ item, at })), roads: nachbarn.map((n) => ({ target: n.id, at: t0 + D })) }, ...nachbarn] as unknown as Seed[];
const an = () => { HANDELSABGABE_TEST[R] = AB; clearPlanCaches(); };
afterEach(() => { for (const k of Object.keys(HANDELSABGABE_TEST)) delete HANDELSABGABE_TEST[k]; clearPlanCaches(); });
setRealm(R);

describe("switched off", () => {
  it("no instant: growth, tax and texts are the old ones, whatever stands", () => {
    expect(HANDELSABGABE_SINCE).toBeNull(); expect(handelsabgabeActive(R, 8e15)).toBe(false); expect(handelsabgabeActive(null, 8e15)).toBe(false);
    const w = welt(ALLE(AB - 60 * D)), t = AB + 30 * D; expect(abgabeSumme(handelsabgabe(w[0]!, t))).toBe(0);
    for (const n of [0, 1, 20, 60, 461, 3167]) { expect(abgabeMark(w[0]!, t, n)).toBe(Math.floor(0.15 * n)); expect(abgabeMark(welt([], "farm")[0]!, t, n)).toBe(0); }
    expect(handelsText("markethall", "de", R, t)).toBeNull(); expect(economyChapter("de", R, t)[1].some(([h]) => h === HANDELS_T.de.guide[0])).toBe(false);
  });
});

describe("the levy", () => {
  it("each building and each finished step once: Markthalle 0.02, Börse 0.02 per step, Oper 0.01 and 0.03, Leuchtturm 0.01 – together 0.14", () => {
    an(); const s = welt(ALLE(AB - 200 * D))[0]!, t = AB + D; expect(handelsabgabe(s, t)).toEqual({ markthalle: 2, boerse: 8, oper: 3, leuchtturm: 1, stiftung: 0 });
    // a repeated row, instalments and steps under construction add nothing
    const doppelt = welt([...ALLE(AB - 200 * D), ["markethall", AB - D], ["exchange1:r1", AB - D], ["opera4:r2", AB - D]])[0]!; expect(handelsabgabe(doppelt, t)).toEqual(handelsabgabe(s, t));
    const b = welt(ALLE(AB + D).filter(([i]) => i.startsWith("exchange") || i.startsWith("opera")))[0]!;
    for (const [k, je] of [["exchange", [0, 2, 4, 6, 8]], ["opera", [0, 0, 0, 1, 3]]] as const) {
      const kette = monumentChain(b, k), wert = (at: number) => handelsabgabe(b, at)[k === "exchange" ? "boerse" : "oper"];
      kette.forEach((c, i) => { expect(wert(c.done - 1), `${k}${i + 1} unfinished`).toBe(je[i]!); expect(wert(c.done), `${k}${i + 1}`).toBe(je[i + 1]!); });
    }
  });
  it("adds to the charter levy and is rounded down once; 1,000 inhabitants with everything bring 290 Mark", () => {
    an(); const t = AB + D, alles = welt(ALLE(AB - 200 * D))[0]!, ohneSatzung = welt(ALLE(AB - 200 * D), "farm")[0]!, nurHalle = welt([["markethall", AB - D]])[0]!;
    expect([abgabeMark(alles, t, 1000), abgabeMark(ohneSatzung, t, 1000), abgabeMark(nurHalle, t, 1000)]).toEqual([290, 140, 170]);
    expect(abgabeMark(nurHalle, t, 106)).toBe(18);   // 15.9 + 2.12 = 18.02, not 15 + 2
    for (let n = 0; n < 4000; n += 7) { expect(abgabeMark(alles, t, n)).toBe(Number((BigInt(29) * BigInt(n)) / BigInt(100))); expect(abgabeMark(welt([])[0]!, t, n)).toBeGreaterThanOrEqual(Math.floor(0.15 * n)); }
    expect(ABGABE.satzung + 2 + 8 + 3 + 1).toBe(29);
  });
  it("is part of the day's tax and nothing else: assessed tax minus sickness plus the levy; a day before the instant keeps the old sum", () => {
    an(); const w = welt(ALLE(AB - 200 * D)), s = w[0]!;
    for (const t of [AB - D, AB, AB + 40 * D]) {
      const r = residentTax(s, w, t), levy = t < AB ? Math.floor(0.15 * r.population) : Math.floor(29 * r.population / 100);
      expect(r.population).toBe(householdsOf(s, w, t).reduce((n, h) => n + h.size, 0)); expect(r.income).toBe(r.assessed - sickLoss(r.assessed, sickChance(s, t)) + levy);
    }
  }, 60000);
});

describe("growth of the trade buildings", () => {
  it("bought after the instant: no growth hour, no household more or fewer, but the Markthalle still feeds more households and counts as a supply building", () => {
    an(); const ohne = welt([]), mit = welt(ALLE(AB + D)), nurHalle = welt([["markethall", AB + D]]);
    for (const t of [AB, AB + 20 * D, AB + 300 * D]) { const a = effAge(ohne[0]!, ohne, t); expect(effAge(nurHalle[0]!, nurHalle, t)).toBeCloseTo(a, 9); expect(effAge(mit[0]!, mit, t)).toBeCloseTo(a, 9); }
    const t = AB + 20 * D, r = 20; expect(foodCapacity(nurHalle[0]!, new Map(), t, r)).toBeGreaterThan(foodCapacity(ohne[0]!, new Map(), t, r));
    expect(prosperityAt(nurHalle[0]!, t, 1000)).toBeGreaterThanOrEqual(prosperityAt(ohne[0]!, t, 1000)); expect(careStage(nurHalle[0]!, t)).toBeGreaterThanOrEqual(careStage(ohne[0]!, t));
  });
  it("bought before: every hour earned by the instant stays, no jump at the instant, the hours never fall and the head start stays the same for ever", () => {
    const mit = welt(ALLE(AB - 200 * D)), ohne = welt([]), alt = effAge(mit[0]!, mit, AB), altVor = effAge(mit[0]!, mit, AB - 1);
    an(); const neu = (t: number) => effAge(mit[0]!, mit, t), grund = (t: number) => effAge(ohne[0]!, ohne, t);
    expect(neu(AB - 1)).toBe(altVor); expect(Math.abs(neu(AB) - alt)).toBeLessThan(0.01);
    const vorsprung = neu(AB) - grund(AB); expect(vorsprung).toBeGreaterThan(5);
    let zuvor = neu(AB - 1); for (let d = 0; d <= 400; d += 20) { const v = neu(AB + d * D); expect(v, `Tag ${d}`).toBeGreaterThanOrEqual(zuvor); expect(v - grund(AB + d * D), `Tag ${d}`).toBeCloseTo(vorsprung, 6); zuvor = v; }
  });
  it("the prefilter bound of the map stays above the real hours, and the Wegezoll never falls at the instant", () => {
    const mit = welt(ALLE(AB - 200 * D)), zoll = speedParts(mit[0]!, mit, AB).toll; an();
    for (const t of [AB, AB + D, AB + 200 * D]) expect(effAgeBound(mit[0]!, mit, t)).toBeGreaterThanOrEqual(effAge(mit[0]!, mit, t));
    expect(speedParts(mit[0]!, mit, AB).toll).toBeGreaterThanOrEqual(zoll); expect(speedParts(mit[0]!, mit, AB).cap).toBeLessThanOrEqual(0.6);
  });
});

describe("texts", () => {
  it("eight languages name every amount and promise no growth; they appear only from the instant on", () => {
    an(); for (const l of LANGS) {
      const t = HANDELS_T[l], zahl = (v: string) => new RegExp(v.replace(".", "[.,]"));
      expect(t.markethall, l).toMatch(zahl("0.02")); expect(t.exchange1, l).toMatch(zahl("0.08")); expect(t.opera1, l).toMatch(zahl("0.03")); expect(t.lighthouse1, l).toMatch(zahl("0.01"));
      for (const v of ["0.02", "0.01", "0.15"]) expect(t.guide[1], l).toMatch(zahl(v)); for (const k of ["markethall", "exchange1", "opera1", "lighthouse1"] as const) expect(t[k], l).not.toContain("%");
      expect(handelsText("opera1", l, R, AB)).toBe(t.opera1); expect(handelsText("opera1", l, R, AB - 1)).toBeNull(); expect(handelsText("theater1", l, R, AB)).toBeNull();
      expect(economyChapter(l, R, AB)[1].some(([h]) => h === t.guide[0]), l).toBe(true);
    }
  });
});
