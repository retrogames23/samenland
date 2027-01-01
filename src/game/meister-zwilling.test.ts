/** P2-B10 ergänzt (Produktentscheidung Stephan, 31.12.2026): Meister und neue Zwillingsbauten werden addiert, ohne gemeinsame Obergrenze von 101. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GELDPAKET_TEST } from "./geldpaket";
import { GEMEINDEBAU_STUFEN } from "./gemeindebau-wohlstand";
import { MEISTER_TEST } from "./meister";
import { PLATZTAUSCH_TEST } from "./platztausch";
import { PROSPER_WORKS, prosperityAt, wohlstandAt } from "./prosperity";
import { residentTax } from "./resident-tax";
import { LOCATIONS } from "./simulation/profiles";
import { setRealm } from "./time";
import { clearPlanCaches, type Seed } from "./world";
import { mitZwillingen } from "./zwillingsplatz";

const D = 864e5, T0 = Date.UTC(2027, 0, 20), SEIT = T0 + 250 * D, [X, Y] = LOCATIONS["grain"]!.at, iso = (t: number) => new Date(t).toISOString();
const vergiss = () => { clearPlanCaches(); setRealm("asia"); setRealm("europe"); };
beforeAll(() => { PLATZTAUSCH_TEST["europe"] = SEIT; GELDPAKET_TEST["europe"] = T0; MEISTER_TEST["europe"] = T0 + 350 * D; vergiss(); });
afterAll(() => { delete PLATZTAUSCH_TEST["europe"]; delete GELDPAKET_TEST["europe"]; delete MEISTER_TEST["europe"]; vergiss(); });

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

describe("Meister und Zwillingsbauten", () => {
  const t = T0 + 400 * D, PFADE = ["farm", "craft", "trade", "culture"] as const, FAELLE = [[0, []], [1, ["r"]], [2, ["r", "o"]], [3, ["l", "r", "o", "u"]]] as const;
  const fall = (bauten: readonly string[], meister: boolean, path: (typeof PFADE)[number], alles = true) => {
    const bought = [...WERKE, ...(alles ? GEMEINDEBAU_STUFEN : []), "rank2", ...(meister ? ["rank3"] : [])].map((item) => ({ item, at: T0 + D })), w = welt({ bauten: [...bauten], bought }).map((s) => ({ ...s, charter: { path, at: T0 + D } })) as Seed[]; return { w, s: von(w, "m") };
  };
  it("jeder Meister und jeder neue Bau bringt genau einen Punkt, in jeder Satzung und auch bei 100; vier Punkte ergeben 104", () => {
    for (const path of PFADE) for (const c of [300, 3000, 1e9]) {
      const n = fall([], false, path), grund = wohlstandAt(n.s, n.w, t, c); if (c === 1e9) expect(grund).toBe(100);
      for (const [z, bauten] of FAELLE) for (const m of [false, true]) { const { w, s } = fall(bauten, m, path); expect(wohlstandAt(s, w, t, c), `${path} ${c} ${z} ${m}`).toBeCloseTo(grund + z + (m ? 1 : 0), 9); expect(prosperityAt(s, t, c)).toBeLessThanOrEqual(m ? 101 : 100); }
    }
  }, 60_000);
  it("vor dem Zeitpunkt des Meisters zählen nur die Zwillingspunkte über 100 hinaus", () => {
    for (const path of PFADE) { const { w, s } = fall(["r", "o"], true, path); expect([wohlstandAt(s, w, T0 + 349 * D, 1e9), wohlstandAt(s, w, T0 + 350 * D, 1e9)]).toEqual([102, 103]); }
  }, 60_000);
  it("jeder Schritt hebt die Steuer, die Haushalte bleiben gleich", () => {
    const x = ([[[], false], [["r"], false], [["r"], true], [["r", "o"], true], [["r", "o", "u"], true]] as const).map(([b, m]) => { const { w, s } = fall(b, m, "farm", false); return residentTax(s, w, t); });
    for (let i = 1; i < x.length; i++) { expect(x[i]!.households).toBe(x[0]!.households); expect(x[i]!.income).toBeGreaterThan(x[i - 1]!.income); }
  }, 60_000);
});
