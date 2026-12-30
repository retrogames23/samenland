// Stiftung mit Wachstum (docs/stiftung-wachstum.md): price, access and growth from the instant of the Geldpaket (geldpaket.ts) on.
import { beforeEach, afterEach, describe, expect, it } from "vitest";
import { ECONOMY, STIFT_NEU_STELLEN, stiftNeuText } from "./lang/economy-guide";
import { STIFT_T } from "./lang/stiftung";
import { economyChapter } from "./economy-notice";
import { LANGS } from "./i18n";
import { simulate } from "./simulation/engine";
import { PROFILES } from "./simulation/profiles";
import { GELDPAKET_SINCE, GELDPAKET_TEST } from "./geldpaket";
import { residentTax } from "./resident-tax";
import { sickChance } from "./sickness";
import { STIFT_GROWTH, STIFT_TAX_DAYS, STIFT_TAX_DAYS_NEU, stiftGrowthHours, stiftNeu, stiftNeuSince, stiftOpenLock, stiftPrice, waageFactor } from "./stiftung";
import { REALMS, setRealm } from "./time";
import { effAge, effAgeBound, GROWTH_PACE, type Seed } from "./world";

const D = 864e5, H = 3.6e6, T0 = Date.UTC(2027, 2, 1), C0 = T0 - 100 * D;
const an = (t = 0) => { GELDPAKET_TEST["europe"] = t; };
const aus = () => { for (const r of REALMS) GELDPAKET_TEST[r] = Infinity; };   // the old rule everywhere; a test switches on what it needs
beforeEach(aus); afterEach(() => { for (const k of Object.keys(GELDPAKET_TEST)) delete GELDPAKET_TEST[k]; });
const dorf = (bought: { item: string; at: number }[] = [], o: Partial<Seed> = {}) => ({ id: "00000000-0000-4000-8000-00000000f001", name: "S", owner: "o", user_id: "u", x: 512, y: 300, hue: 0, realm: "europe", created_at: new Date(C0).toISOString(), bought, ...o }) as unknown as Seed;
const nachbar = () => dorf([], { id: "00000000-0000-4000-8000-00000000f002", x: 552, user_id: "v" });
const m = (bau: string, n: number, at: number) => ({ item: `stift:${bau}:${n}`, at }), jetzt = (s: Seed, now: number) => residentTax(s, [s, nachbar()], now);

describe("Schalter", () => {
  it("ein Zeitpunkt für jede Karte, ohne Karte nie; vorher Preis, Zugang und Wachstum wie bisher", () => {
    for (const r of REALMS) { delete GELDPAKET_TEST[r]; expect(stiftNeuSince(r)).toBe(GELDPAKET_SINCE); expect([stiftNeu(r, GELDPAKET_SINCE! - 1), stiftNeu(r, GELDPAKET_SINCE!)]).toEqual([false, true]); } for (const r of [null, undefined]) { expect(stiftNeuSince(r)).toBeNull(); expect(stiftNeu(r, Infinity)).toBe(false); }
    aus();
    expect([STIFT_TAX_DAYS, STIFT_TAX_DAYS_NEU, STIFT_GROWTH]).toEqual([4, 7, 0.1]); expect([stiftPrice(500), stiftPrice(500, true)]).toEqual([2000, 3500]);
    const mit = dorf([m("spital", 1, T0), m("waage", 1, T0)]), ohne = dorf(); setRealm("europe");
    for (const t of [T0 + D, T0 + 14 * D, T0 + 40 * D]) { expect(stiftGrowthHours(mit, t)).toBe(0); expect(effAge(mit, [mit], t)).toBe(effAge(ohne, [ohne], t)); }
  });
  it("wirkt nie rückwirkend: Vor dem Stichtag bleibt jeder Tag gleich, eine laufende Stiftung zählt erst ab dem Stichtag", () => {
    setRealm("europe"); const s = dorf([m("spital", 1, T0)]), vorher = [1, 3, 5].map((d) => jetzt(s, T0 + d * D)); an(T0 + 5 * D);
    expect([1, 3, 5].map((d) => jetzt({ ...s }, T0 + d * D))).toEqual(vorher); expect(stiftGrowthHours(s, T0 + 5 * D)).toBe(0); expect(stiftGrowthHours(s, T0 + 6 * D)).toBeCloseTo(2.4, 9); expect(stiftGrowthHours(s, T0 + 99 * D)).toBeCloseTo(9 * 24 * 0.1, 9);
  });
});

describe("Wachstum: 10 % je gestiftetem Bau, additiv", () => {
  it("Stunden: Verlängerung, Lücke, beide Bauten; ein späterer Abschluss ändert frühere Tage nicht", () => {
    an(); const s = dorf([m("spital", 1, T0), m("spital", 2, T0 + 7 * D), m("spital", 3, T0 + 40 * D), m("waage", 1, T0 + 10 * D)]), h = (t: number) => stiftGrowthHours(s, T0 + t * D) / 2.4;   // in endowed days
    expect(h(0)).toBe(0); expect(h(5)).toBeCloseTo(5, 9); expect(h(12)).toBeCloseTo(14, 9); expect(h(24)).toBeCloseTo(38, 9); expect(h(28)).toBeCloseTo(42, 9); expect(h(40)).toBeCloseTo(42, 9); expect(h(60)).toBeCloseTo(56, 9);
    const frueh = dorf([m("spital", 1, T0)]); for (const t of [1, 6.9]) expect(stiftGrowthHours(frueh, T0 + t * D)).toBeCloseTo(stiftGrowthHours(s, T0 + t * D), 9);
    expect(stiftGrowthHours(dorf([m("spital", 1, T0)], { realm: "asia" } as Partial<Seed>), T0 + 9 * D)).toBe(0);
  });
  it("Dorfalter: genau 10 % der Stunden mehr, die obere Schranke bleibt gültig, das Alter fällt nie", () => {
    setRealm("europe"); an(); const s = dorf([m("spital", 1, T0), m("waage", 1, T0)]), o = dorf(); let vor = 0;
    expect(effAge(s, [s], T0 + 10 * D) - effAge(o, [o], T0 + 10 * D)).toBeCloseTo(2 * 10 * 24 * 0.1 * GROWTH_PACE, 6);
    for (let t = 0; t <= 30 * 24; t += 7) { const l = [s, nachbar()], a = effAge(s, l, T0 + t * H); expect(a).toBeGreaterThanOrEqual(vor); expect(effAgeBound(s, l, T0 + t * H)).toBeGreaterThanOrEqual(a); vor = a; }
  });
  it("Nebenwirkungen: Krankheit, Kontor und Nachbardorf rechnen mit und ohne neue Regel gleich", () => {
    setRealm("europe"); const s = dorf([{ item: "waage1", at: C0 }, { item: "spital1", at: C0 }, m("spital", 1, T0), m("waage", 1, T0 + 3 * D)]), w = () => [{ ...s }, nachbar()] as const;
    const lies = () => [1, 5, 10, 16, 30].map((t) => { const l = w(), at = T0 + t * D; return [sickChance(l[0], at), waageFactor(l[0], at), residentTax(l[1], [...l], at)]; }), alt = lies(); an(); expect(lies()).toEqual(alt);
  });
});

describe("Zugang und Preis", () => {
  it("neue Regel: voll bezahlt genügt; unbezahlt, Vorrang und offene Stufe sperren weiter", () => {
    const a = { realm: "europe", seed: dorf(), bau: "waage" as const, rows: [], civic: [{ item: "waage1" as const, price: 12000, funded_at: "2027-02-01T00:00:00Z" }], civicPaid: 0, lastTax: 500, now: T0 };
    expect(stiftOpenLock(a)).toEqual({ why: "bau" }); an(); expect(stiftOpenLock(a)).toBeNull(); expect(stiftOpenLock({ ...a, bau: "spital" })).toEqual({ why: "bau" });
    expect(stiftOpenLock({ ...a, civic: [{ ...a.civic[0]!, funded_at: null }] })).toEqual({ why: "bau" }); expect(stiftOpenLock({ ...a, civic: [...a.civic, { item: "spital1" as const, price: 10000, funded_at: null }] })).toMatchObject({ why: "vorrang" });
    expect(stiftOpenLock({ ...a, realm: "asia" })).toEqual({ why: "bau" });
  });
  it("Texte in acht Sprachen: nennen sieben Tagessteuern und 10 %; das Handbuch wechselt mit dem Schalter", () => {
    for (const l of LANGS) {
      const n = STIFT_T[l].neu, alt = ECONOMY[l].stift[1], neu = stiftNeuText(l)[1]; expect(n.priceHint).toContain("7"); expect(n.priceHint).not.toContain("4"); expect(n.growth).toContain("10 %"); expect(n.growth).toContain("20 %"); expect(stiftNeuText(l)[1]).toContain(n.winter); expect(n.lockBau("‹X›")).toContain("‹X›"); for (const z of ["14", "28"]) expect(n.intro).toContain(z);
      expect(new Set([n.intro, n.lockTax, n.priceHint, STIFT_T[l].intro, STIFT_T[l].lockTax, STIFT_T[l].priceHint]).size).toBe(6);
      for (const [x, y] of STIFT_NEU_STELLEN[l]) { expect(alt.split(x).length, `${l}: ${x}`).toBe(2); expect(neu).toContain(y); } expect(neu).toContain("10 %");
      const buch = () => economyChapter(l, "europe", T0)[1].map((p) => p[1]); expect(buch()).toContain(alt); an(); expect(buch()).toContain(neu); expect(buch()).not.toContain(alt); an(Infinity);
    }
  });
});

describe("Simulation mit der umgesetzten Regel", () => {
  it("7 Tagessteuern, Zugang vor der Fertigstellung, danach ist der Schalter wieder aus; gekoppelt an die Nahrung ohne Mangel und ohne Verdrängung", () => {
    const vor = { ...GELDPAKET_TEST }, r = simulate({ profile: PROFILES.regelmaessig, charter: "farm", location: "grain", days: 100, start: "2027-01-10T00:00:00Z", neighbourDistance: 40, rankEvery: 1, heute: true, built: { geldpaket: true }, zuzug: {} }), b = r.built!, tag = (t: string) => Math.floor((Date.parse(t) - Date.parse("2027-01-10T00:00:00Z")) / D);
    expect(GELDPAKET_TEST).toEqual(vor); expect(b.stift.rows.length).toBeGreaterThan(1); for (const s of b.stift.rows) expect(s.price % 7).toBe(0);
    const erste = b.stift.rows[0]!, bau = b.civic.find((c) => c.item === `${erste.bau}1`)!; expect(tag(erste.opened_at)).toBeGreaterThanOrEqual(bau.fundedDay!); expect(bau.doneDay === null || tag(erste.opened_at) < bau.doneDay).toBe(true);
    const z = r.zuzug!; expect(z.filter((x) => x.ungedeckt > 0)).toEqual([]); expect(z.every((x, i) => !i || x.haushalte >= z[i - 1]!.haushalte)).toBe(true);
  }, 240000);
});
