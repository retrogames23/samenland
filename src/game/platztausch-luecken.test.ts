// Platztausch, Lücken der Prüfung vom 02.01.2027 (docs/hausplatz-kaeufe.md, Abschnitte 5 und 6.5): ein Haus, dessen neuer Platz später fertig ist als seine Reihe,
// eine überbaute Scheune und ein Nachbardorf, das nach dem Umzug gegründet wird. Kein Kauf kostet zu irgendeiner Stunde einen Haushalt oder einen Bewohner.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dwellingKey } from "./density";
import { HOME_SIZES, belegtePlaetze, householdsOf, townTiles } from "./households";
import { PLATZTAUSCH_TEST } from "./platztausch";
import { LOCATIONS } from "./simulation/profiles";
import { setRealm } from "./time";
import { canPlaceSpecial, clearPlanCaches, effAge, planGebaut, structureAt, radiusOf, reachOf, townDist, villagePlan, MAP, type Seed } from "./world";

const D = 864e5, H = 36e5, T0 = Date.parse("2027-03-01T00:00:00Z"), iso = (t: number) => new Date(t).toISOString();
const vergiss = () => { clearPlanCaches(); setRealm("asia"); setRealm("europe"); };
const mit = <T,>(an: boolean, f: () => T): T => { if (an) PLATZTAUSCH_TEST["europe"] = T0 - 60 * D; else delete PLATZTAUSCH_TEST["europe"]; vergiss(); try { return f(); } finally { delete PLATZTAUSCH_TEST["europe"]; vergiss(); } };
type Kauf = { item: string; at: number; x?: number; y?: number };
const welt = ([x, y]: readonly [number, number], bought: Kauf[], dazu: { dx: number; dy: number; at: number }[]): Seed[] => [
  { id: "s", name: "s", owner: "s", user_id: "s", x, y, hue: 0, realm: "europe", created_at: iso(T0), charter: { path: "farm", at: T0 + D }, bought },
  ...dazu.map((n, i) => ({ id: `n${i}`, name: "n", owner: "", user_id: null, x: x + n.dx, y: y + n.dy, hue: 0, realm: "europe", created_at: iso(n.at), bought: [] })),
] as unknown as Seed[];
const zahl = (w: Seed[], t: number) => {
  const s = w.find((q) => q.id === "s")!, l = householdsOf(s, w, t), keys = l.map((h) => dwellingKey(h.home[0], h.home[1], h.unit));
  expect(new Set(keys).size, "jede Familie hat ihre eigene Nummer").toBe(keys.length);
  return { n: belegtePlaetze(s, w, t, townTiles(s, w, t).byKind)!, h: l.length, b: l.reduce((a, h) => a + h.size, 0) };
};
/** Die Plätze des Plans, auf denen `item` stehen darf und die in 90 Tagen ein Haus (oder eine Scheune) tragen sollen. */
const plaetze = (w: Seed[], t: number, item: string, arten: (k: string) => boolean) => mit(true, () => { const s = w[0]!, te = t + 90 * D; return [...villagePlan(s, w, effAge(s, w, te), te)!.tab.lots].filter(([k, e]) => e.kind && arten(e.kind) && canPlaceSpecial(item, k % MAP, (k / MAP) | 0, s, w, t) === null).map(([k]) => ({ item, at: t, x: k % MAP, y: (k / MAP) | 0 })); });
const sig = (w: Seed[], t: number) => villagePlan(w.find((q) => q.id === "s")!, w, effAge(w.find((q) => q.id === "s")!, w, t), t)!.tab.neu?.sig ?? "";
beforeAll(() => { vergiss(); });
afterAll(() => { delete PLATZTAUSCH_TEST["europe"]; vergiss(); });

describe("Platztausch ohne Lücke", () => {
  const grain = LOCATIONS["grain"]!.at, rund = [[40, 0], [-40, 0], [0, 41], [0, -41]].map(([dx, dy], i) => ({ dx: dx!, dy: dy!, at: T0 - (30 + i) * D }));

  it("das junge Dorf: Fehlt ein rechtzeitig fertiger Platz, wohnen die Familien beim Nachbarn, stündlich geprüft", () => {
    const leer = welt(grain, [], rund), at = T0 + 0.3 * D, alle = plaetze(leer, at, "hunter", (k) => !!HOME_SIZES[k as never]), stunden = [0.02, ...Array.from({ length: 30 }, (_, i) => i * 3 + 1), 24 * 6, 24 * 12];
    const warten = mit(true, () => alle.filter((k) => /[~-]/.test(sig(welt(grain, [k], rund), at + 60 * D)))); expect(warten.length).toBeGreaterThan(0);
    const reihe = (w: Seed[]) => stunden.map((h) => zahl(w, at + h * H)), basis = mit(false, () => reihe(leer)); let gaeste = 0, ohne = 0;
    expect(mit(true, () => reihe(leer))).toEqual(basis); // ohne Kauf ändert der Schalter nichts
    for (const k of warten) {
      const name = `${k.x - grain[0]!},${k.y - grain[1]!}`, w = () => welt(grain, [k], rund);
      mit(true, () => { const welt1 = w(); stunden.forEach((h, i) => { const m = zahl(welt1, at + h * H), b = basis[i]!; expect(m, `${name} nach ${h} h`).toEqual(b); gaeste += householdsOf(welt1[0]!, welt1, at + h * H).filter((q) => q.gast).length; });
        expect(householdsOf(welt1[0]!, welt1, at + 12 * D).some((q) => q.gast), "am Ende steht das eigene Haus").toBe(false); });
      if (mit(false, () => reihe(w())).some((m, i) => m.h < basis[i]!.h)) ohne++;
      // beginnt die Kopplung, während jemand wartet, zählt das fällige Haus als gebaut (planGebaut), und danach fehlt auch keines
      mit(true, () => { const q0 = w(), i = stunden.findIndex((h) => householdsOf(q0[0]!, q0, at + h * H).some((z) => z.gast)); if (i < 0) return; const t = at + stunden[i]! * H, n = basis[i]!.n, q = [{ ...q0[0]!, zuzug: [{ at: t, n, bau: planGebaut(q0[0]!, q0, t) }] } as Seed, ...q0.slice(1)];
        for (const h of stunden.slice(i)) expect(zahl(q, at + h * H).n, `gekoppelt, ${name} nach ${h} h`).toBe(n); });
    }
    expect(gaeste).toBeGreaterThan(0); expect(ohne, "Gegenprobe: ohne Platztausch fehlt ein Haushalt").toBeGreaterThan(0);
  }, 120_000);

  it("ein zweites Haus auf dem Platz eines wartenden: Die Straßenzeit gehört zum Platz, nicht zum Haus", () => {
    // jung.ts ALLE=1: das wartende Haus gab seinem Platz die frühere Straßenzeit mit; das nächste Haus wurde dorthin gelegt und fehlte drei Stunden
    const ort = [544, 823] as const, strassen = (q: Seed[]) => [{ ...q[0]!, charter: { path: "culture", at: T0 + D }, roads: q.slice(1).map((n) => ({ target: n.id, at: T0 + D })) } as unknown as Seed, ...q.slice(1)].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
    const leer = strassen(welt(ort, [], rund)), at = T0 + 0.3 * D, w = strassen(welt(ort, [{ item: "university1", at, x: 543, y: 826 }], rund)), stunden = Array.from({ length: 36 }, (_, i) => i + 0.02);
    expect(mit(true, () => canPlaceSpecial("university1", 543, 826, leer.at(-1)!, leer, at))).toBeNull(); expect(mit(true, () => sig(w, at + 60 * D))).toMatch(/~/);
    const basis = mit(false, () => stunden.map((h) => zahl(leer, at + h * H))), tausch = mit(true, () => stunden.map((h) => zahl(w, at + h * H))), ohne = mit(false, () => stunden.map((h) => zahl(w, at + h * H)));
    stunden.forEach((h, i) => { for (const q of ["n", "h", "b"] as const) expect(tausch[i]![q], `${q} nach ${h} h`).toBeGreaterThanOrEqual(basis[i]![q]); });
    expect(ohne.some((q, i) => q.h < basis[i]!.h), "Gegenprobe").toBe(true);
  }, 60_000);

  it("eine überbaute Scheune: Der Hof daneben behält seinen Knecht", () => {
    const leer = welt(grain, [], rund), at = T0 + 5.3 * D, alle = plaetze(leer, at, "woodcamp", (k) => k === "barn"), tage = [1, 4, 8, 15, 25, 40, 60, 90]; expect(alle.length).toBeGreaterThan(0);
    const reihe = (w: Seed[]) => tage.map((d) => zahl(w, at + d * D)), basis = mit(false, () => reihe(leer)); let ohne = 0;
    for (const k of alle.slice(0, 12)) {
      const m = mit(true, () => reihe(welt(grain, [k], rund))); m.forEach((q, i) => { expect(q.b, `${k.x - grain[0]!},${k.y - grain[1]!} Tag +${tage[i]}`).toBeGreaterThanOrEqual(basis[i]!.b); expect(q.n).toBe(basis[i]!.n); });
      if (mit(false, () => reihe(welt(grain, [k], rund))).some((q, i) => q.b < basis[i]!.b)) ohne++;
    }
    // die Scheune an der Gründung (ein Wahrzeichen) wird Garten, wenn davor ein Bau mit 2 × 2 Feldern steht
    const uni = { item: "university1", at: T0 + 0.3 * D, x: grain[0]! - 2, y: grain[1]! + 3 }, t = T0 + 20 * D; expect(mit(true, () => canPlaceSpecial("university1", uni.x, uni.y, leer[0]!, leer, uni.at))).toBeNull();
    const unberuehrt = mit(false, () => zahl(leer, t)); expect(mit(true, () => zahl(welt(grain, [uni], rund), t))).toEqual(unberuehrt); expect(mit(false, () => zahl(welt(grain, [uni], rund), t)).b).toBeLessThan(unberuehrt.b);
    expect(ohne, "Gegenprobe").toBeGreaterThan(0);
  }, 120_000);

  it("ein später gegründetes Nachbardorf nimmt den neuen Platz nicht weg, und die Zeit davor bleibt, wie sie war", () => {
    const ort = LOCATIONS["workshop"]!.at, tn = T0 + 121 * D, dorf = [{ dx: -15, dy: -38, at: tn }], at = T0 + 74.3 * D, tage = [1, 30, 46, 47, 50, 58, 70, 100];
    const leer = welt(ort, [], dorf), alle = plaetze(welt(ort, [], []), at, "school", (k) => !!HOME_SIZES[k as never]).filter((k) => Math.hypot(k.x - ort[0]! - 10, k.y - ort[1]! + 12) < 3.2);
    const reihe = (w: Seed[]) => tage.map((d) => zahl(w, at + d * D)), basis = mit(false, () => reihe(leer)); let nochmal = 0;
    const haeuser = (w: Seed[], t: number) => { const s = w[0]!, R = Math.ceil(reachOf(s, radiusOf(effAge(s, w, t))) + 1), o: string[] = []; for (let y = s.y - R; y <= s.y + R; y++) for (let x = s.x - R; x <= s.x + R; x++) { const b = structureAt(x, y, w, t); if (b?.seed === s && HOME_SIZES[b.kind]) o.push(`${x},${y}`); } return o; };
    for (const k of alle) {
      const [vor, nach] = mit(true, () => { const w = welt(ort, [k], dorf); return [sig(w, tn - 1000), sig(w, at + 100 * D)]; }); if (vor === nach) continue; nochmal++;
      // der Platz des ersten Umzugs liegt näher am neuen Dorf: Er ist ab der Gründung verloren, der ursprüngliche Platz wäre es nicht gewesen
      const nahe = (f: number) => townDist(f % MAP, (f / MAP) | 0, leer[1]!) <= townDist(f % MAP, (f / MAP) | 0, leer[0]!); expect([...vor.matchAll(/>(\d+)/g)].some((m) => nahe(Number(m[1])))).toBe(true); expect(nahe(k.y * MAP + k.x)).toBe(false);
      mit(true, () => { const w = welt(ort, [k], dorf); reihe(w).forEach((q, i) => expect(q.n, `${k.x - ort[0]!},${k.y - ort[1]!} Tag +${tage[i]}`).toBeGreaterThanOrEqual(basis[i]!.n)); });
      for (const t of [at + 20 * D, tn - 1000]) expect(mit(true, () => haeuser(welt(ort, [k], dorf), t))).toEqual(mit(true, () => haeuser(welt(ort, [k], []), t)));
    }
    expect(nochmal).toBeGreaterThan(0);
  }, 120_000);
});
