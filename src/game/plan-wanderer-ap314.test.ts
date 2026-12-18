import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { planDemandCfg, clearPlanCaches, PLAN_DEMAND_SINCE, structureAt, type Seed } from "./world";
import { householdsOf, clearRosterCache, YARD_HAND } from "./households";
import { leaversOf, VACANT_DAYS } from "./wander";
import { setRealm } from "./time";

// AP3-14 (E) – Wanderer und Familienzuordnung mit aktivem AP3-Plan. Zwei Dörfer mit fertiger Handelsstraße; das jüngere
// zieht Familien des älteren an (wander.ts homeDraw), deren Haus für eine Weile leer steht (leaversOf → plannedRoster).
// Beobachtet wird jede Familie (Haus + Wohnung) des älteren Dorfs alle 12 Stunden über 240 Tage.
// Stichtag ist ein Testwert; in der Produktion bleibt er deaktiviert.
const CUT = Date.UTC(2027, 5, 1), DAY = 864e5, H = 3600e3, SPAN = 240 * DAY, STEP = 12 * H;
const ITEMS = ["fisher", "hunter", "granary", "markethall", "herbs", "healer", "library"];
const mk = (id: string, x: number, y: number, c: number, roads: { target: string; at: number }[]): Seed => ({ id, name: id, owner: id, x, y, hue: 0, created_at: new Date(c).toISOString(), user_id: "u" + id, bought: ITEMS.map((item, i) => ({ item, at: c + (i + 1) * DAY, x: null, y: null })), blessed: [], decisions: [], roads, votes: [], works: [], aid: [], civicRoads: [] } as unknown as Seed);
const c0 = CUT - 100 * DAY;
const A = mk("va", 500, 500, c0, [{ target: "vb", at: c0 + 5 * DAY }]), B = mk("vb", 560, 500, CUT + 10 * DAY, [{ target: "va", at: CUT + 11 * DAY }]);
const W = [A, B];
const key = (h: { home: [number, number]; unit?: number }) => `${h.home[0]},${h.home[1]}|${h.unit ?? 0}`;
type Fam = { kind: string; size: number };
type Abs = { k: string; from: number; to?: number; fam: Fam; leavers: number; build: boolean };
let absences: Abs[] = [], samples = 0, maxLeavers = 0, lostWhileStanding: string[] = [], changed: string[] = [], unexplained = 0;
const on = () => { planDemandCfg.since = CUT; planDemandCfg.buffer = 0; planDemandCfg.inner = "open"; planDemandCfg.demand = "tragf"; planDemandCfg.capMode = "hart"; clearPlanCaches(); clearRosterCache(); };

beforeAll(() => {
  setRealm("europe"); on();
  const open = new Map<string, Abs>(); let prev: Map<string, Fam & { home: [number, number] }> | null = null;
  for (let t = CUT; t < CUT + SPAN; t += STEP) {
    clearRosterCache(); samples++;
    const hh = householdsOf(A, W, t), m = new Map(hh.map((h) => [key(h), { kind: h.kind as string, size: h.size, home: h.home }])), nl = leaversOf(A, W, t).length;
    maxLeavers = Math.max(maxLeavers, nl);
    if (prev) {
      for (const [k, f] of prev) if (!m.has(k) && !open.has(k)) {
        const st = structureAt(f.home[0], f.home[1], W, t), build = !!st && st.build !== undefined;
        if (!st || st.seed.id !== "va") lostWhileStanding.push(`${k}: Haus weg`);
        if (nl === 0 && !build) unexplained++;
        open.set(k, { k, from: t, fam: { kind: f.kind, size: f.size }, leavers: nl, build });
      }
      for (const [k, g] of m) {
        const a = open.get(k);
        if (a) { a.to = t; absences.push(a); open.delete(k); if (g.kind !== a.fam.kind || (g.size !== a.fam.size && g.size !== a.fam.size + YARD_HAND)) changed.push(`${k} ${a.fam.kind}:${a.fam.size} -> ${g.kind}:${g.size}`); }
        const p = prev.get(k); if (p && p.kind === g.kind && g.size !== p.size && g.size !== p.size + YARD_HAND) changed.push(`${k} ${p.size} -> ${g.size}`);
      }
    }
    prev = m;
  }
  // noch offene Abwesenheiten am Ende: nur solche, die in den letzten VACANT_DAYS begannen
  for (const a of open.values()) if (a.from < CUT + SPAN - VACANT_DAYS * DAY - STEP) absences.push(a);
}, 900_000);
afterAll(() => { planDemandCfg.since = PLAN_DEMAND_SINCE; clearPlanCaches(); clearRosterCache(); });

describe("AP3-14 E: Wanderer und Familien unter dem aktiven Plan", () => {
  it("es gibt Wanderer, auch mehrere gleichzeitig, und Brand- oder Hochwasser-Wiederaufbau im beobachteten Zeitraum", () => {
    expect(samples).toBe(SPAN / STEP);
    // AP3-16: ein Wanderer leert nur noch eine Wohnung statt eines ganzen Hauses – weniger, aber gleich viele Reisen
    expect(absences.filter((a) => !a.build).length).toBeGreaterThan(5);
    expect(maxLeavers).toBeGreaterThanOrEqual(2);
    expect(absences.some((a) => a.build)).toBe(true);
  });

  it("eine Familie fehlt nur, solange ein Wanderer unterwegs ist oder ihr Haus (wieder) aufgebaut wird", () => {
    expect(unexplained).toBe(0);
  });

  it("jede abwesende Familie kehrt in ihr Haus zurück – nach Wanderschaft wie nach Feuer und Hochwasser", () => {
    const offen = absences.filter((a) => a.to === undefined);
    expect(offen.map((a) => a.k)).toEqual([]);
    for (const a of absences) expect(((a.to! - a.from) / DAY), a.k).toBeLessThanOrEqual(VACANT_DAYS + 1);
  });

  it("keine Familie verschwindet, solange ihr Haus steht; keine wechselt Haus, Art oder Größe (außer Hofknecht der Hofscheune)", () => {
    expect(lostWhileStanding).toEqual([]);
    expect(changed).toEqual([]);
  });

  it("Neuberechnung und Zeitsprünge: dieselbe Belegung, egal ob kalt gerechnet oder nach Abfragen späterer und früherer Zeiten", () => {
    const times = Array.from({ length: 12 }, (_, i) => CUT + Math.floor((i * SPAN) / 12) + 7 * H);
    const cold = times.map((t) => { clearPlanCaches(); clearRosterCache(); return JSON.stringify(householdsOf(A, W, t)); });
    clearPlanCaches(); clearRosterCache();
    householdsOf(A, W, CUT + SPAN + 100 * DAY); // erst weit in die Zukunft
    const order = [...times.keys()].sort((a, b) => ((a * 7) % 12) - ((b * 7) % 12)); // durcheinander
    for (const i of order) { clearRosterCache(); expect(JSON.stringify(householdsOf(A, W, times[i]!)), `t${i}`).toBe(cold[i]); }
  }, 600_000);

});
