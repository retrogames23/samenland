import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { planDemandCfg, clearPlanCaches, PLAN_DEMAND_SINCE, structureAt, type Seed } from "./world";
import { householdsOf, clearRosterCache } from "./households";
import { leaversOf, VACANT_DAYS } from "./wander";
import { setRealm } from "./time";

// AP3-16 – ein Wanderer ist genau eine Familie (Entscheidung Stephan 17.12.2026). Grundlage: AP3-15 (C) – Familienidentität bei Wanderern unter dem aktiven AP3-Plan. Eine Familie ist ihre Wohnung (Haus + Wohnung;
// Größe und Art folgen daraus, households.ts family). Ein Wanderer leert für VACANT_DAYS ein Haus seines Dorfs. Geprüft wird
// nicht nur die Zahl der Familien, sondern WELCHES Haus leer steht: Es muss für die ganze Reise dasselbe sein, auch wenn
// unterdessen neue Häuser entstehen, ein Haus brennt oder wieder aufgebaut wird, mehrere Wanderer unterwegs sind oder die
// Zeit springt; und nach der Rückkehr wohnt in genau diesem Haus wieder genau dieselbe Familie.
// AP3-14 hat gezeigt, dass das vor der Korrektur nicht galt: das leere Haus wurde über einen Index in der heutigen Häuserliste
// bestimmt; jedes neue Haus verschob ihn, sodass die Familie mitten in der Reise zurück war und eine andere fehlte.
// Stichtag ist ein Testwert; in der Produktion bleibt er deaktiviert.
const CUT = Date.UTC(2027, 5, 1), DAY = 864e5, H = 3600e3, SPAN = 240 * DAY, STEP = 6 * H;
const ITEMS = ["fisher", "hunter", "granary", "markethall", "herbs", "healer", "library"];
const mk = (id: string, x: number, y: number, c: number, roads: { target: string; at: number }[]): Seed => ({ id, name: id, owner: id, x, y, hue: 0, created_at: new Date(c).toISOString(), user_id: "u" + id, bought: ITEMS.map((item, i) => ({ item, at: c + (i + 1) * DAY, x: null, y: null })), blessed: [], decisions: [], roads, votes: [], works: [], aid: [], civicRoads: [] } as unknown as Seed);
const c0 = CUT - 100 * DAY;
const A = mk("va", 500, 500, c0, [{ target: "vb", at: c0 + 5 * DAY }]), B = mk("vb", 560, 500, CUT + 10 * DAY, [{ target: "va", at: CUT + 11 * DAY }]);
const W = [A, B];
const key = (h: { home: [number, number]; unit?: number }) => `${h.home[0]},${h.home[1]}|${h.unit ?? 0}`;
const house = (k: string) => k.split("|")[0]!;
type Fam = { kind: string; size: number };
const on = () => { planDemandCfg.since = CUT; planDemandCfg.buffer = 0; planDemandCfg.inner = "open"; planDemandCfg.demand = "tragf"; planDemandCfg.capMode = "hart"; clearPlanCaches(); clearRosterCache(); };

/** Jede Reise (sd, Aufbruch) mit den Häusern, die während ihr leer standen, ohne Wiederaufbau-Häuser. */
type Reise = { sd: number; t0: number; leer: Map<number, Set<string>> };
const reisen = new Map<string, Reise>(), zurueck: { k: string; vorher: Fam; nachher: Fam }[] = [];
let proben = 0, neueHaeuserWaehrendReisen = 0, gleichzeitig = 0;
const mehrere: { n: number; fehlend: number }[] = [], nachbarn: { k: string; da: number; im: number }[] = [];
/** Wohnungen, deren Familie bei t fehlt, obwohl sie vorher und nachher da war (ohne Bau und Wiederaufbau). */
const fehlend = (roh: { t: number; hh: Map<string, Fam & { home: [number, number] }> }[], i: number, erst: Map<string, number>, zuletzt: Map<string, number>, alle: Map<string, Fam & { home: [number, number] }>) => {
  const out = new Set<string>(), { t, hh } = roh[i]!;
  for (const [k, f] of alle) if (!hh.has(k) && erst.get(k)! < i && zuletzt.get(k)! > i) {
    const st = structureAt(f.home[0], f.home[1], W, t); if (st && st.seed.id === "va" && st.build === undefined) out.add(k);
  }
  return out;
};

beforeAll(() => {
  setRealm("europe"); on();
  // alle Familien, die je da waren (Wohnung → Familie), um Abwesende zu erkennen
  const alle = new Map<string, Fam & { home: [number, number] }>(), roh: { t: number; hh: Map<string, Fam & { home: [number, number] }>; ws: { sd: number; t0: number }[] }[] = [];
  for (let t = CUT; t < CUT + SPAN; t += STEP) {
    clearRosterCache(); proben++;
    const hh = new Map(householdsOf(A, W, t).map((h) => [key(h), { kind: h.kind as string, size: h.size, home: h.home }]));
    for (const [k, f] of hh) if (!alle.has(k)) alle.set(k, f);
    roh.push({ t, hh, ws: leaversOf(A, W, t).map((w) => ({ sd: w.sd, t0: w.t0 })) });
  }
  const erst = new Map<string, number>(), zuletzt = new Map<string, number>();
  roh.forEach((r, i) => { for (const k of r.hh.keys()) { if (!erst.has(k)) erst.set(k, i); zuletzt.set(k, i); } });
  for (let i = 0; i < roh.length; i++) {
    const { t, ws } = roh[i]!;
    gleichzeitig = Math.max(gleichzeitig, ws.length);
    if (ws.length >= 2) mehrere.push({ n: ws.length, fehlend: fehlend(roh, i, erst, zuletzt, alle).size });
    if (ws.length !== 1) continue; // die Zuordnung einer einzelnen Reise ist eindeutig
    const w = ws[0]!, id = `${w.sd}@${w.t0}`;
    let r = reisen.get(id); if (!r) { r = { sd: w.sd, t0: w.t0, leer: new Map() }; reisen.set(id, r); }
    const leer = fehlend(roh, i, erst, zuletzt, alle);
    r.leer.set(t, leer);
    // die anderen Wohnungen desselben Hauses: wer vorher und nachher da war, ist auch jetzt da
    for (const k of leer) { const h = house(k), im = [...alle.keys()].filter((q) => house(q) === h && q !== k && erst.get(q)! < i && zuletzt.get(q)! > i); nachbarn.push({ k, im: im.length, da: im.filter((q) => roh[i]!.hh.has(q)).length }); }
    const vor = roh[i - 1]; if (vor && vor.hh.size < roh[i]!.hh.size && vor.ws.length === 1 && `${vor.ws[0]!.sd}@${vor.ws[0]!.t0}` === id) neueHaeuserWaehrendReisen++;
  }
  // Rückkehr: dieselbe Wohnung trägt danach dieselbe Familie (Art und Größe aus der Wohnung)
  for (let i = 1; i < roh.length; i++) for (const [k, f] of roh[i]!.hh) if (!roh[i - 1]!.hh.has(k)) { const v = alle.get(k)!; zurueck.push({ k, vorher: { kind: v.kind, size: v.size }, nachher: { kind: f.kind, size: f.size } }); }
}, 900_000);
afterAll(() => { planDemandCfg.since = PLAN_DEMAND_SINCE; clearPlanCaches(); clearRosterCache(); });

describe("AP3-16: ein Wanderer – genau eine Familie, stabil", () => {
  it("es gibt Reisen, in deren Verlauf neue Häuser entstehen, und mehrere Wanderer gleichzeitig", () => {
    expect(proben).toBe(SPAN / STEP);
    expect(reisen.size).toBeGreaterThan(3);
    expect(neueHaeuserWaehrendReisen).toBeGreaterThan(0);
    expect(gleichzeitig).toBeGreaterThanOrEqual(2);
  });

  it("während einer Reise fehlt genau eine Wohnung, und immer dieselbe – auch wenn unterdessen neue Häuser entstehen", () => {
    const fehler: string[] = [];
    for (const r of reisen.values()) {
      const sets = [...r.leer.entries()].sort((a, b) => a[0] - b[0]).map(([, s]) => [...s].sort().join(";"));
      if (new Set(sets).size !== 1 || sets.some((x) => x.split(";").filter(Boolean).length !== 1)) fehler.push(`${r.sd}@${new Date(r.t0).toISOString()}: ${[...new Set(sets)].join(" → ")}`);
    }
    expect(fehler).toEqual([]);
  });

  it("die anderen Familien im selben Haus bleiben wohnen", () => {
    expect(nachbarn.some((n) => n.im > 0)).toBe(true); // es gibt Reisen aus Häusern mit mehreren Wohnungen
    for (const n of nachbarn) expect(n.da).toBe(n.im);
  });

  it("mehrere Wanderer gleichzeitig: so viele fehlende Familien wie Wanderer, nie zwei für eine Familie", () => {
    expect(mehrere.length).toBeGreaterThan(0);
    for (const m of mehrere) expect(m.fehlend).toBe(m.n);
  });

  it("nach der Rückkehr wohnt in der Wohnung wieder dieselbe Familie (Art und Größe), höchstens mit Hofknecht", () => {
    expect(zurueck.length).toBeGreaterThan(0);
    for (const z of zurueck) {
      expect(z.nachher.kind).toBe(z.vorher.kind);
      expect([0, 1]).toContain(z.nachher.size - z.vorher.size);
    }
  });

  it("Zeitsprünge: dieselbe Abfrage kalt, in umgekehrter Reihenfolge und nach Sprüngen ergibt dieselben Familien", () => {
    const ts = [CUT + 20 * DAY, CUT + 90 * DAY + 7 * H, CUT + 150 * DAY + 13 * H, CUT + 200 * DAY];
    const a = ts.map((t) => { clearRosterCache(); clearPlanCaches(); return householdsOf(A, W, t).map(key).sort().join(";"); });
    const b = [...ts].reverse().map((t) => householdsOf(A, W, t).map(key).sort().join(";")).reverse();
    expect(b).toEqual(a);
    expect(VACANT_DAYS).toBe(12);
  });
});
