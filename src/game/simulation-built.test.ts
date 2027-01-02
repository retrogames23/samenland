// Modell der gebauten Regeln (simulation/built.ts): the day mechanics step by step with a hand-held chest — fast, part of
// the regular suite. The agreement with the database runs in src/lib/stiftung.pg.test.ts ("Modell ↔ Datenbank"), the
// long runs in src/game/simulation/built.test.ts (vitest.sim.config.ts).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GELDPAKET_TEST } from "./geldpaket";
import { Built, BUILT_DEFAULTS, type BuiltHost, type BuiltOptions } from "./simulation/built";
import { CIVIC, CIVIC_KEEP, CIVIC_QUOTA_MAX, civicBudgetMax, civicNeed, kontorCost } from "./civic";
import { ANKAUF_PRICE, RESOURCE_START, STEINGRUBE, kontorQuote, materialOf, resourceRates } from "./resources";
import { STIFT_MS, stiftEndowed, stiftUntil } from "./stiftungszeit";
import { waageFactor } from "./stiftung";
import type { Seed } from "./world";
import type { TownWay } from "./character";

// The steps below describe the Stiftung before the Geldpaket; Built is driven by hand here, without the engine that switches it.
beforeAll(() => { GELDPAKET_TEST["lab"] = Infinity; }); afterAll(() => { delete GELDPAKET_TEST["lab"]; });
const DAY = 864e5, C0 = Date.UTC(2027, 0, 1);
function world(o: { cash?: number; reserve?: number; way?: TownWay; options?: BuiltOptions } = {}) {
  const seed = { id: "s", x: 0, y: 0, created_at: new Date(C0).toISOString(), bought: [] as { item: string; at: number }[] } as unknown as Seed;
  const w = { cash: o.cash ?? 0, credits: [] as [string, number][], pays: [] as [string, number][], day: 0 };
  const host: BuiltHost = { seed, way: o.way ?? "grain", reserve: o.reserve ?? 0, balance: () => w.cash,
    credit: (s, a) => { w.credits.push([s, a]); w.cash += a; },
    pay: (s, a) => { if (a > w.cash) throw new Error("overdrawn"); w.pays.push([s, a]); w.cash -= a; },
    buy: (item, cost) => { const m = b.material(item, C0 + w.day * DAY); if (w.cash < cost + m.cost) return false; m.apply(); w.cash -= cost + m.cost; seed.bought!.push({ item, at: C0 + w.day * DAY }); return true; },
    mark: (item, at) => { seed.bought!.push({ item, at }); } };
  const b: Built = new Built(host, o.options);
  const run = (from: number, to: number, login?: (day: number) => void) => { for (let d = from; d <= to; d++) { w.day = d; b.dayStart(d, C0 + d * DAY); login?.(d); b.dayEnd(d); } };
  return { b, w, seed, host, run, own: (item: string, day = 0) => seed.bought!.push({ item, at: C0 + day * DAY }) };
}

describe("Modell der gebauten Regeln: Rohstoffe, Ankauf, Kontor", () => {
  it("Start 60 Holz / 30 Stein; täglich 1 Holz und jeden zweiten Tag 1 Stein bis zum Lager 100; darüber Ankauf zu 2 / 3 Mark", () => {
    const { b, w, run } = world();
    expect(b.stock).toEqual(RESOURCE_START);
    run(1, 40);
    expect(b.stock).toEqual({ wood: 100, stone: 50 });
    expect(w.credits).toEqual([]);                                             // day 40: the store is just full, nothing above it yet
    run(41, 50);
    expect(b.stock.wood).toBe(100);
    expect(w.credits).toEqual(Array.from({ length: 10 }, () => ["ankauf", ANKAUF_PRICE.wood]));
    const r = b.result();
    expect(r.ankauf).toMatchObject({ mark: 20, days: 10, wood: 10, stone: 0 });
    expect(r.produced.wood).toBe(40);
    expect(r.daily.length).toBe(50);
  });
  it("Holzlager und Steingrube erhöhen Ertrag und Lager nach Standort; Wirtschaftshof und Tretradkran erst ab ihrem Fertigstellungstag", () => {
    const { b, run, own, seed } = world({ way: "workshop" });
    own("woodcamp"); own(STEINGRUBE);
    run(1, 10);
    const rate = resourceRates(new Set(["woodcamp", STEINGRUBE]), "workshop");
    expect(rate.wood.rate).toBe(7); expect(rate.stone.rate).toBe(4.5);
    expect(b.stock).toEqual({ wood: 60 + 70, stone: 30 + 45 });
    seed.bought!.push({ item: "spital3", at: C0 + 15 * DAY }, { item: "waage2", at: C0 + 15 * DAY });
    run(11, 14);
    expect(b.stock).toEqual({ wood: 158, stone: 93 });                          // still 7 and 4.5 a day
    run(15, 15);
    expect(b.stock).toEqual({ wood: 158 + 8, stone: 93 + 5 });                  // +1 wood, +0.5 stone from the marker's day on
    run(16, 60);
    expect(b.stock).toEqual({ wood: 400, stone: 200 });                         // caps 100 + 200 + 100 and 100 + 100
  });
  it("Material eines Kaufs: was im Lager fehlt, liefert das Kontor zum Preis des Standorts und der Waage – das Lager sinkt nur um den eigenen Anteil", () => {
    const { b, seed } = world({ way: "gateway" });
    const need = materialOf("backhaus")!, m = b.material("backhaus", C0);
    expect(m.cost).toBe(kontorQuote(need, RESOURCE_START, "gateway", 1).cost);
    b.stock.wood = 5; b.stock.stone = 2;
    const short = b.material("backhaus", C0), q = kontorQuote(need, { wood: 5, stone: 2 }, "gateway", 1);
    expect(short.cost).toBe(q.cost);
    expect(q.cost).toBeGreaterThan(0);
    short.apply();
    expect(b.stock).toEqual({ wood: 5 - (need.wood - q.missing.wood), stone: 2 - (need.stone - q.missing.stone) });
    expect(b.stock.wood).toBeGreaterThanOrEqual(0);
    expect(b.result().kontor.purchases).toBe(q.cost);
    // with a standing Waagehaus the same shortage is 15 % cheaper
    seed.bought!.push({ item: "waage1", at: C0 });
    b.stock.wood = 5; b.stock.stone = 2;
    expect(b.material("backhaus", C0 + DAY).cost).toBe(kontorQuote(need, { wood: 5, stone: 2 }, "gateway", 0.85).cost);
    expect(b.material("chest2", C0).cost).toBe(0);                             // chests use no material
  });
});

describe("Modell der gebauten Regeln: Gemeindebau", () => {
  it("Öffnen, Raten aus dem Anteil über der Rücklage, Materialzug ab dem Tag nach der letzten Rate: erst Lager über 40/30, dann Kontingent im Limit; Bauzeit; Marker am Fertigstellungstag", () => {
    const { b, w, run, seed } = world({ cash: 9000, reserve: 1000, options: { civicOrder: ["waage1"], stiften: false, extras: false } });
    run(1, 1, (d) => b.login(d, C0 + d * DAY, 2, 500));
    const st = b.civic[0]!;
    expect(st).toMatchObject({ item: "waage1", price: 12000, budget: civicBudgetMax("waage1", "grain", 1), need: civicNeed("waage1"), openedDay: 1, paid: 4000, fundedAt: null });
    expect(w.pays).toEqual([["waage1:r", 4000]]);                               // half of the 8.000 above the reserve
    expect(w.cash).toBe(5000);
    run(2, 4);                                                                  // not funded: nothing is pulled
    expect(st.got).toEqual({ wood: 0, stone: 0 });
    w.cash = 30000;
    run(5, 5, (d) => b.login(d, C0 + d * DAY, 2, 500));
    expect(st).toMatchObject({ paid: 12000, fundedDay: 5 });
    expect(w.cash).toBe(22000);
    const before = { ...b.stock };
    run(6, 6);                                                                  // the first day start after full funding
    const tw = Math.min(60, before.wood + 1 - CIVIC_KEEP.wood), ts = Math.min(40, before.stone - CIVIC_KEEP.stone);
    expect(st.got.wood).toBeGreaterThanOrEqual(tw);
    expect(b.stock.wood).toBeGreaterThanOrEqual(CIVIC_KEEP.wood);
    expect(b.stock.stone).toBeGreaterThanOrEqual(Math.min(before.stone, CIVIC_KEEP.stone));
    void ts;
    run(7, 30);
    expect(st.got).toEqual(civicNeed("waage1"));
    expect(st.kontor).toBeLessThanOrEqual(st.budget);
    expect(st.doneDay).toBe(st.materialDay! + CIVIC.waage1.days);
    expect(seed.bought!.find((x) => x.item === "waage1")!.at).toBe(C0 + st.doneDay! * DAY);
    expect(waageFactor(seed, C0 + (st.doneDay! - 1) * DAY)).toBe(1);            // no effect before the stage stands
    expect(waageFactor(seed, C0 + st.doneDay! * DAY)).toBe(0.85);
    // while the site is in work no second stage opens
    expect(b.civic.length).toBe(1);
  });
  it("Limit 0 oder leere Kasse: kein Kontorkauf, der Zug wartet auf Lagermaterial – nie unbemerktes Geld", () => {
    for (const mode of ["budget", "cash"] as const) {
      const { b, w, run } = world({ cash: 12000, options: { civicOrder: ["waage1"], civicShare: 1, stiften: false, extras: false } });
      run(1, 1, (d) => b.login(d, C0 + d * DAY, 2, 500));
      const st = b.civic[0]!;
      expect(st.fundedDay).toBe(1);
      if (mode === "budget") { st.budget = 0; w.cash = 5000; } else w.cash = 0;
      b.stock.wood = 40; b.stock.stone = 30;                                    // nothing above the kept store
      const cash = w.cash;
      run(2, 20);
      expect(w.pays.filter(([s]) => s === "waage1:k")).toEqual([]);
      expect(w.cash).toBe(cash + w.credits.reduce((a, [, x]) => a + x, 0));
      expect(st.kontor).toBe(0);
      expect(st.got.wood).toBe(19);                                             // only the daily wood above 40
      expect(st.materialDay).toBeNull();
      expect(b.quota).toEqual({ wood: 80, stone: 60 });                         // the quota keeps growing, unused
    }
  });
  it("Kontingent: 4 Holz und 3 Stein je Tag, höchstens 120 / 90; der Kontorkauf eines Tages kostet genau kontorCost und bleibt im Limit", () => {
    const { b, w, run } = world({ cash: 50000, options: { civicOrder: ["spital1"], civicShare: 1, stiften: false, extras: false } });
    run(1, 45);
    expect(b.quota).toEqual(CIVIC_QUOTA_MAX);
    b.stock.wood = 40; b.stock.stone = 30;
    run(46, 46, (d) => b.login(d, C0 + d * DAY, 2, 500));
    const st = b.civic[0]!;
    const s46 = { ...b.stock };                                                 // 41 wood, 30 or 31 stone after day 46
    run(47, 47);
    // need 50/33: what lies above 40/30 after the day's production comes from the store, the rest from the quota at the
    // Kontor in one purchase
    const d47 = b.result().produced, tw = s46.wood + 1 - 40, ts = b.stock.stone === 30 ? Math.max(0, s46.stone + (d47.stone > 0 ? 1 : 0) - 30) : 0;
    expect(tw).toBe(2);
    expect(st.got).toEqual({ wood: 50, stone: 33 });
    const paid = w.pays.find(([s]) => s === "spital1:k")![1];
    const fromQuota = { wood: 120 - b.quota.wood, stone: 90 - b.quota.stone };
    expect(fromQuota.wood).toBe(50 - tw);
    expect(fromQuota.stone).toBeGreaterThanOrEqual(33 - 1 - ts);
    expect(paid).toBe(kontorCost(fromQuota, "grain", 1));
    expect(paid).toBeLessThanOrEqual(st.budget);
    expect(b.stock).toEqual({ wood: 40, stone: 30 });                           // the store is left exactly at the kept level
    expect(st.materialDay).toBe(47);
  });
});

describe("Modell der gebauten Regeln: Stiftungen", () => {
  it("Öffnen zum Preis 4 × Tagessteuer, Einzahlen, Stiften aus dem Lager; die Stiftungszeit liest das Spiel aus dem Marker; nächste Stufe frühestens nach 7 Tagen, nie über 28 Tage Vorrat", () => {
    const { b, w, run, seed, own } = world({ cash: 100000, options: { civicShare: 0, stiftShare: 1, extras: false } });
    own("waage1", -1);
    b.stock.wood = 100; b.stock.stone = 100;
    const login = (d: number) => b.login(d, C0 + d * DAY, 2, 500);
    run(1, 1, login);
    expect(b.stift.length).toBe(1);
    expect(b.stift[0]).toMatchObject({ bau: "waage", nr: 1, price: 2000, paid: 2000, closedDay: 1, kontor: 0 });
    expect(w.pays).toEqual([["stift:waage:1:r", 2000]]);
    expect(b.stock).toEqual({ wood: 100 - 30, stone: 100 - 20 });              // the store was full: the day's wood went to the Ankauf
    expect(stiftUntil(seed, "waage", C0 + DAY)).toBe(C0 + DAY + STIFT_MS);
    expect(waageFactor(seed, C0 + 2 * DAY)).toBeCloseTo(0.85 * 0.85, 10);
    run(2, 7, login);
    expect(b.stift.length).toBe(1);                                             // pause: 7 days since the opening
    run(8, 8, login);
    expect(b.stift.length).toBe(2);
    expect(stiftUntil(seed, "waage", C0 + 8 * DAY)).toBe(C0 + DAY + 2 * STIFT_MS);   // additive: 14 more days at the running end
    run(9, 120, login);
    for (const r of b.stift) {
      const span = Date.parse(r.until_at!) - Date.parse(r.done_at!);
      expect(span).toBeGreaterThanOrEqual(14 * DAY);
      expect(span).toBeLessThanOrEqual(28 * DAY);
    }
    const opened = b.stift.map((r) => Date.parse(r.opened_at));
    for (let i = 1; i < opened.length; i++) expect(opened[i]! - opened[i - 1]!).toBeGreaterThanOrEqual(7 * DAY);
    expect(stiftEndowed(seed, "waage", C0 + 120 * DAY)).toBe(true);
    expect(b.result().stift.endowedDays.waage).toBe(119);
    expect(b.result().stift.closes).toEqual({ spital: 0, waage: b.stift.length });
    expect(b.stift.every((r) => r.bau === "waage")).toBe(true);                 // the Spital does not stand: never endowed
  });
  it("Baustellen-Vorrang: solange eine Gemeindebaustufe nicht voll bezahlt ist, fließt kein Stiftungsgeld; Reservierung: das Kontingent der Baustelle bleibt ihr", () => {
    const { b, w, run, own } = world({ cash: 3000, options: { civicOrder: ["spital1"], civicShare: 0.1, stiftShare: 1, extras: false } });
    own("waage1", -1);
    const login = (d: number) => b.login(d, C0 + d * DAY, 2, 500);
    run(1, 10, login);
    expect(b.civic[0]).toMatchObject({ item: "spital1", fundedAt: null });
    expect(w.pays.every(([s]) => s === "spital1:r")).toBe(true);                // instalments only
    expect(b.stift).toEqual([]);                                                // not even opened under Vorrang
    // funded, material incomplete, store at the kept level: a Stiftung needs the quota — which the site has reserved
    const st = b.civic[0]!; st.paid = st.price; st.fundedAt = C0 + 10 * DAY; st.budget = 0;
    b.stock.wood = 40; b.stock.stone = 30; b.quota.wood = 40; b.quota.stone = 30; w.cash = 50000;
    run(11, 12, login);
    expect(b.stift.length).toBe(1);
    expect(b.stift[0]).toMatchObject({ paid: 2000, done_at: null });            // paid in, but not closed: reserved 50/33 > quota
    expect(w.pays.some(([s]) => s.endsWith(":k"))).toBe(false);
    // once the site has its material the quota is free again
    st.got = { ...st.need }; st.materialDay = 12; st.doneAt = C0 + 40 * DAY;
    run(13, 13, login);
    expect(b.stift[0]!.done_at).not.toBeNull();
    expect(b.stift[0]!.kontor).toBeGreaterThan(0);
  });
  it("Standardannahmen stehen an einer Stelle und sind Annahmen, keine Regeln", () => {
    expect(BUILT_DEFAULTS).toEqual({ civicOrder: ["waage1", "spital1", "waage2", "spital2", "spital3"], civicShare: 0.5, stiften: true, stiftShare: 0.5, stiftZuletzt: false, restlos: false, spart: false, extras: true, geldpaket: false, meister: false });
  });
});
