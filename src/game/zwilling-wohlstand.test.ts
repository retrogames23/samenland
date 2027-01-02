/**
 * Produktentscheidung Stephan, 31.12.2026 (docs/zwilling-wohlstand-pruefung.md): Jeder neue, fertige Zwillingsbau bringt beiden Dörfern einen
 * Wohlstandspunkt, auch über 100 hinaus. Alles andere endet weiter bei 100. Schon am Stichtag fertige Bauten bekommen keinen Punkt.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { attributes, taxBetween, type Purchase } from "./economy";
import { GELDPAKET_TEST } from "./geldpaket";
import { GEMEINDEBAU_STUFEN } from "./gemeindebau-wohlstand";
import { householdsOf } from "./households";
import { ZWILLINGSBAU_WIRKUNG } from "./lang/zwillingsbau";
import { estateSharesLive } from "./people";
import { PLATZTAUSCH_TEST } from "./platztausch";
import { ESTATE_TAX, estateOf, PROSPER_MONUMENTS, PROSPER_WORKS, prosperityAt, sharesAt, sharesFromProsperity, wohlstandAt } from "./prosperity";
import { residentTax, taxSharesAt } from "./resident-tax";
import { LOCATIONS } from "./simulation/profiles";
import "./rank"; // meldet die Einwohnerzahl bei people.ts an (estateSharesLive)
import { setRealm } from "./time";
import { clearPlanCaches, effAge, links, WORK_BUILD, type Seed } from "./world";
import { mitZwillingen, neueRegel, zwillingsPunkte } from "./zwillingsplatz";

const D = 864e5, T0 = Date.UTC(2027, 0, 20), SEIT = T0 + 250 * D, [X, Y] = LOCATIONS["grain"]!.at, iso = (t: number) => new Date(t).toISOString();
const vergiss = () => { clearPlanCaches(); setRealm("asia"); setRealm("europe"); };
beforeAll(() => { PLATZTAUSCH_TEST["europe"] = SEIT; vergiss(); });
afterAll(() => { delete PLATZTAUSCH_TEST["europe"]; delete GELDPAKET_TEST["europe"]; vergiss(); });

/** Ein Dorf „m“ mit vier Partnern im kleinsten erlaubten Abstand. „l“: Bau vor dem Stichtag fertig (alte Regel); r, o, u: neue Bauten. */
const ORT: Record<string, [number, number]> = { m: [0, 0], l: [-40, 0], r: [40, 0], o: [0, -40], u: [0, 40] };
const TAGE: Record<string, [number, number]> = { l: [230, 231], r: [300, 310], o: [300, 320], u: [330, 330] };
const PLATZ: Record<string, [number, number]> = { r: [20, 3], o: [3, -20], u: [3, 20] };
const WERKE = [...Object.keys(PROSPER_WORKS), "granary2", "smokehouse"];
type Art = { bauten?: string[]; bought?: { item: string; at: number }[]; ohne?: string[] };
function welt({ bauten = ["l", "r", "o", "u"], bought = WERKE.map((item, i) => ({ item, at: T0 + (i + 1) * 0.5 * D })), ohne = [] }: Art = {}): Seed[] {
  const da = Object.keys(ORT).filter((id) => !ohne.includes(id));
  const roh = da.map((id) => ({
    id, name: id, owner: id, user_id: id, x: X + ORT[id]![0], y: Y + ORT[id]![1], hue: 0, realm: "europe", created_at: iso(T0), charter: { path: "farm", at: T0 + D }, bought,
    roads: (id === "m" ? da.filter((o) => o !== "m") : ["m"]).map((o) => ({ target: o, at: T0 + 5 * D })),
    // ein gelöschter Partner hinterlässt die Zahlung mit partner_id NULL und keinen Platz
    works: bauten.flatMap((p) => (id === "m" ? [{ partner: ohne.includes(p) ? null : p, work: "hall", cost: 300, at: T0 + TAGE[p]![0] * D }] : id === p ? [{ partner: "m", work: "hall", cost: 300, at: T0 + TAGE[p]![1] * D }] : [])),
  })) as unknown as Seed[];
  return mitZwillingen(roh, bauten.filter((p) => PLATZ[p] && !ohne.includes(p)).map((p) => { const [a, b] = ["m", p].sort() as [string, string]; return { a_seed: a, b_seed: b, work: "hall", x: X + PLATZ[p]![0], y: Y + PLATZ[p]![1], created_at: iso(T0 + TAGE[p]![0] * D) }; }));
}
const von = (w: Seed[], id: string) => w.find((s) => s.id === id)!;

describe("Zwillingsbau: ein Wohlstandspunkt je neuem, fertigem Bau", () => {
  it("mehrere Bauten zählen einzeln, jeder ab seiner Fertigstellung und für beide Dörfer; der alte bringt keinen Punkt und behält sein Wachstum", () => {
    const w = welt(), p = (t: number) => ["m", "l", "r", "o", "u"].map((id) => zwillingsPunkte(von(w, id), w, t));
    expect(links(w).map((l) => [l.a.id === "m" ? l.b.id : l.a.id, neueRegel(l)]).sort()).toEqual([["l", false], ["o", true], ["r", true], ["u", true]]);
    const r = T0 + 310 * D + WORK_BUILD, o = T0 + 320 * D + WORK_BUILD, u = T0 + 330 * D + WORK_BUILD;
    expect([T0 + 240 * D, r - 1, r, o - 1, o, u - 1, u, u + 1000 * D].map(p)).toEqual([[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [1, 0, 1, 0, 0], [1, 0, 1, 0, 0], [2, 0, 1, 1, 0], [2, 0, 1, 1, 0], [3, 0, 1, 1, 1], [3, 0, 1, 1, 1]]);
    let v = 0; for (let d = 300; d < 1500; d++) { const n = zwillingsPunkte(von(w, "m"), w, T0 + d * D); expect(n).toBeGreaterThanOrEqual(v); v = n; }
    const nurAlt = welt({ bauten: ["l"] }), leer = welt({ bauten: [] }), t = u + 30 * D;
    expect(effAge(von(nurAlt, "m"), nurAlt, t)).toBeGreaterThan(effAge(von(leer, "m"), leer, t));
    expect(effAge(von(w, "m"), w, t), "neue Bauten bringen kein Wachstum").toBe(effAge(von(nurAlt, "m"), nurAlt, t));
  }, 60_000);

  it("wird ein Partnerdorf gelöscht, fällt nur dessen Punkt weg", () => {
    const w = welt({ ohne: ["r"] }); expect(zwillingsPunkte(von(w, "m"), w, T0 + 400 * D)).toBe(2);
  }, 30_000);

  it("ohne Stichtag und auf einer Welt ohne vergebene Plätze: kein Punkt", () => {
    delete PLATZTAUSCH_TEST["europe"]; vergiss();
    try { const w = welt(); expect(zwillingsPunkte(von(w, "m"), w, T0 + 400 * D)).toBe(0); } finally { PLATZTAUSCH_TEST["europe"] = SEIT; vergiss(); }
  }, 30_000);
});

describe("Über 100 hinaus: nur die Zwillingspunkte", () => {
  const t = T0 + 400 * D, fall = (bauten: string[], bought?: { item: string; at: number }[]) => { const w = welt({ bauten, ...(bought ? { bought } : {}) }); return { w, s: von(w, "m") }; };
  it("bei jedem Ausgangswert, auch bei 98,5, 99,5 und 100, bringt jeder Bau genau einen Punkt", () => {
    const voll = fall([]);
    const einwohner = (ziel: number) => { let lo = 0, hi = 1e7; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (prosperityAt(voll.s, t, m) < ziel) lo = m; else hi = m; } return hi; };
    GELDPAKET_TEST["europe"] = T0; // Spital und Waage heben den Grundwert, sodass 100 erreichbar ist
    const alles = [...WERKE, ...GEMEINDEBAU_STUFEN].map((item) => ({ item, at: T0 + D })); voll.s = fall([], alles).s;
    for (const ziel of [40, 98.5, 99.5, 99.999]) for (const [n, bauten] of [[0, []], [1, ["r"]], [2, ["r", "o"]], [3, ["l", "r", "o", "u"]]] as const) {
      const c = einwohner(ziel), { w, s } = fall([...bauten], alles); expect(prosperityAt(s, t, c)).toBeCloseTo(ziel, 3); expect(wohlstandAt(s, w, t, c)).toBeCloseTo(ziel + n, 3);
      expect(wohlstandAt(s, w, t, 1e9), "Grundwert am Anschlag").toBe(100 + n); expect(sharesAt(s, w, t, 1e9).wealth).toBe(100 + n);
    }
  }, 60_000);

  it("alles andere zusammen (den Meister regelt P2-B10) endet bei 100: jeder Kauf, jedes Monument, Spital, Waage, Universität, in jeder Satzung und bei jeder Einwohnerzahl", () => {
    GELDPAKET_TEST["europe"] = T0;
    const monumente = PROSPER_MONUMENTS.flatMap((m) => Array.from({ length: Number(/\d+$/.exec(m)![0]) }, (_, i) => m.replace(/\d+$/, String(i + 1))));
    const kaeufe = [...WERKE, ...monumente, ...GEMEINDEBAU_STUFEN, "rank2", "title1", "title2", "title3", "millrow", "hammerworks", "stift:spital:1", "stift:waage:1"].map((item) => ({ item, at: T0 + D }));
    const w = welt({ bauten: ["r", "o"], bought: kaeufe });
    for (const path of ["trade", "craft", "culture", "farm"] as const) { const s = { ...von(w, "m"), charter: { path, at: T0 + D } } as Seed;
      for (const c of [0, 500, 4000, 1e5, 1e9]) { const p = prosperityAt(s, t, c); expect(p).toBeLessThanOrEqual(100); expect(wohlstandAt(s, w, t, c) - p).toBeCloseTo(2, 9); }
      expect(prosperityAt(s, t, 1e9)).toBe(100); }
  }, 60_000);

  it("niemand liest den Wert ohne die Zwillingspunkte: prosperityAt wird im Spiel nur in prosperity.ts gerufen", () => {
    const dateien = (d: URL): URL[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? dateien(new globalThis.URL(`${e.name}/`, d)) : /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [new globalThis.URL(e.name, d)] : []));
    expect(dateien(new globalThis.URL("../", import.meta.url)).filter((f) => /\bprosperityAt\(/.test(readFileSync(f, "utf8"))).map((f) => f.pathname.split("/src/")[1])).toEqual(["game/prosperity.ts"]);
  });

  it("die Anteile: bis 100 wie bisher; darüber steigt jeder Schritt, die Summe bleibt eins, und kein Haus zahlt weniger", () => {
    for (let p = 0; p <= 100; p += 0.5) { const x = p / 100, a = sharesFromProsperity(p); expect([a.skilled, a.wealthy]).toEqual([0.55 * x, 0.25 * x * x]); }
    const summe = (a: { skilled: number; wealthy: number }) => a.skilled + 2 * a.wealthy;
    for (let p = 100; p < 150; p++) {
      const a = sharesFromProsperity(p), b = sharesFromProsperity(p + 1); expect(b.ordinary + b.skilled + b.wealthy).toBeCloseTo(1, 12); expect(b.ordinary).toBeGreaterThanOrEqual(0); expect(summe(b)).toBeGreaterThan(summe(a));
      let mehr = 0; for (let x = 0; x < 120; x++) for (let y = 0; y < 120; y++) { const d = ESTATE_TAX[estateOf(b, x, y)] - ESTATE_TAX[estateOf(a, x, y)]; expect(d).toBeGreaterThanOrEqual(0); mehr += d; } expect(mehr).toBeGreaterThan(0);
    }
  });
});

describe("Alle Wege rechnen mit demselben Wert", () => {
  it("Steuer, Stand der Bewohner, Häuser und Anzeige; Haushalte und Steuertage davor bleiben gleich", () => {
    delete GELDPAKET_TEST["europe"]; vergiss();
    const w = welt({ bauten: ["r", "o", "u"] }), leer = welt({ bauten: [] }), s = von(w, "m"), z = von(leer, "m"), fertig = T0 + 310 * D + WORK_BUILD, t = T0 + 400 * D;
    const a = residentTax(s, w, t), b = residentTax(z, leer, t), wert = wohlstandAt(s, w, t, a.population);
    expect(wert - wohlstandAt(z, leer, t, b.population)).toBeCloseTo(3, 9);
    expect([a.population, a.households]).toEqual([b.population, b.households]); expect(householdsOf(s, w, t)).toEqual(householdsOf(z, leer, t)); expect(a.income).toBeGreaterThan(b.income);
    expect(taxSharesAt(s, w, t).wealth).toBe(wert); expect(estateSharesLive(s, w, t)).toEqual(sharesFromProsperity(wert));
    expect(attributes(s, w, [] as Purchase[], t).wealth).toBe(Math.round(wert)); expect(attributes(z, leer, [] as Purchase[], t).wealth).toBe(Math.round(wert - 3));
    // vor der Fertigstellung ändert sich kein Steuertag, danach steigt die Steuer; auch ohne geleerte Zwischenspeicher
    expect(taxBetween(s, fertig - 20 * D, fertig - D, w)).toBe(taxBetween(z, fertig - 20 * D, fertig - D, leer)); expect(taxBetween(s, fertig + D, t, w)).toBeGreaterThan(taxBetween(z, fertig + D, t, leer));
    // der Partner bekommt seinen einen Punkt
    const r = von(w, "r"), q = von(leer, "r"), n = residentTax(r, w, t).population; expect(wohlstandAt(r, w, t, n) - wohlstandAt(q, leer, t, n)).toBeCloseTo(1, 9); expect(residentTax(r, w, t).income).toBeGreaterThan(residentTax(q, leer, t).income);
  }, 120_000);

  it("die Texte nennen in allen acht Sprachen den Punkt und die 100, und kein Wachstum", () => {
    expect(Object.keys(ZWILLINGSBAU_WIRKUNG).sort()).toEqual(["ar", "de", "en", "es", "fr", "hi", "ja", "zh"]);
    for (const x of Object.values(ZWILLINGSBAU_WIRKUNG)) { expect(x.punkt).toContain("+1"); expect(x.intro).toMatch(/100/); expect(x.intro).not.toMatch(/5\s?%/); }
  });
});
