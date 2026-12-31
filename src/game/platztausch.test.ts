import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { canPlaceSpecial, clearPlanCaches, planStoodAt, radiusOf, reachOf, structureAt, villagePlan, effAge, townDist, links, twinSince, MAP, WORK_BUILD, type Seed } from "./world";
import { HOME_SIZES, belegtePlaetze, townTiles } from "./households";
import { PLATZTAUSCH_SINCE, PLATZTAUSCH_TEST, platztauschSince } from "./platztausch";
import { LOCATIONS } from "./simulation/profiles";

const D = 864e5, T0 = Date.parse("2027-01-20T00:00:00Z"), iso = (t: number) => new Date(t).toISOString();
type Kauf = { item: string; at: number; x?: number; y?: number };
type Ort = keyof typeof LOCATIONS;
const [gx, gy] = LOCATIONS["grain"]!.at;
/** Die Welt eines Dorfs mit zwei Nachbarn (Straßen ab Tag 14 und 45). */
function welt(ort: Ort, bought: Kauf[], extra: Partial<Seed> = {}, nachbar: Partial<Seed> = {}, dx = 40): Seed[] {
  const [x, y] = LOCATIONS[ort]!.at;
  const nb = (id: string, d: number, e: Partial<Seed> = {}): Seed => ({ id, name: id, owner: "nb", x: x + d, y, hue: 0, realm: "europe", created_at: iso(T0 - 60 * D), ...e }) as Seed;
  return [{ id: `pt-${ort}`, name: "S", owner: "s", x, y, hue: 0, realm: "europe", user_id: "s", created_at: iso(T0), charter: { path: "farm", at: T0 + D }, bought, roads: [{ target: "nb1", at: T0 + 14 * D }], ...extra } as unknown as Seed, nb("nb1", dx, nachbar), nb("nb2", -40)];
}
/** Feld → Hausart aller Wohnhäuser (auch im Bau) des ersten Dorfs, wie die Karte sie zeigt; ein Brand zählt hier nicht als Verlust. */
function haeuser(w: Seed[], t: number): Map<string, string> {
  const s = w[0]!, R = Math.ceil(reachOf(s, radiusOf(effAge(s, w, t))) + 1), out = new Map<string, string>();
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const b = structureAt(s.x + dx, s.y + dy, w, t); if (b && b.seed === s && HOME_SIZES[b.kind]) out.set(`${dx},${dy}`, b.kind); }
  return out;
}
const mit = <T,>(since: number | null, f: () => T): T => {
  if (since === null) delete PLATZTAUSCH_TEST["europe"]; else PLATZTAUSCH_TEST["europe"] = since;
  clearPlanCaches();
  try { return f(); } finally { delete PLATZTAUSCH_TEST["europe"]; clearPlanCaches(); }
};
/** Alle erlaubten Plätze am Kauftag. */
function plaetze(item: string, w: Seed[], t: number): [number, number][] {
  const s = w[0]!, o: [number, number][] = [];
  for (let dy = -14; dy <= 14; dy++) for (let dx = -14; dx <= 14; dx++) if (canPlaceSpecial(item, s.x + dx, s.y + dy, s, w, t) === null) o.push([s.x + dx, s.y + dy]);
  return o;
}
const jeder = <T,>(l: T[], n: number) => l.filter((_, i) => i % Math.max(1, Math.floor(l.length / n)) === 0).slice(0, n);
/** Zahl der Häuser je Tag nach dem Kauf. */
const reihe = (w: Seed[], ab: number, tage: number[]) => tage.map((d) => haeuser(w, ab + d * D - 1000).size);
const TAGE = [1, 2, 3, 4, 5, 6, 8, 10, 15, 22, 30, 45, 60];

beforeAll(() => { clearPlanCaches(); });
afterAll(() => { delete PLATZTAUSCH_TEST["europe"]; clearPlanCaches(); });

describe("Platztausch: Schalter", () => {
  it("ist nicht gesetzt und gilt ohne Karte nie", () => {
    expect(PLATZTAUSCH_SINCE).toBeNull();
    expect(platztauschSince("europe")).toBeNull();
    PLATZTAUSCH_TEST["europe"] = 5;
    expect(platztauschSince("europe")).toBe(5); expect(platztauschSince("lab")).toBeNull(); expect(platztauschSince(null)).toBeNull();
    delete PLATZTAUSCH_TEST["europe"];
  });
});

describe("Platztausch: kein Bau kostet ein Haus, an keinem Tag", () => {
  for (const ort of ["grain", "workshop", "gateway"] as Ort[]) for (const tag of [5, 30]) it(`${ort}, Universität an Tag ${tag}`, () => {
    const at = T0 + tag * D, leer = welt(ort, []), orte = jeder(plaetze("university1", leer, at), 10), basis = mit(null, () => reihe(leer, at, TAGE));
    let ohneVerlust = 0;
    expect(orte.length).toBeGreaterThan(5);
    for (const [x, y] of orte) {
      const w = () => welt(ort, [{ item: "university1", at, x, y }]);
      const a = mit(null, () => reihe(w(), at, TAGE)), b = mit(T0, () => reihe(w(), at, TAGE));
      if (a.some((n, i) => n < basis[i]!)) ohneVerlust++;
      // Grenze null: an keinem Tag ein Haus weniger, und nie mehr als ohne den Bau
      expect(b, `${x - leer[0]!.x},${y - leer[0]!.y}`).toEqual(basis);
    }
    if (ort === "workshop" && tag === 5) expect(ohneVerlust, "ohne Tausch gibt es Verluste").toBeGreaterThan(0);
  }, 120_000);
});

describe("Platztausch: die Vergangenheit und Stehendes bleiben", () => {
  const at = T0 + 12 * D, spaeter = at + 20 * D;
  const kaeufe = () => { const w = welt("grain", []), p = mit(null, () => plaetze("university1", w, at)); return jeder(p, 6).map(([x, y]) => ({ item: "university1", at, x, y })); };
  it("Käufe vor dem Stichtag ändern nichts, zu keiner Zeit", () => {
    for (const k of kaeufe()) for (const d of [1, 10, 40]) {
      const t = at + d * D;
      expect(mit(at + 1, () => haeuser(welt("grain", [k]), t))).toEqual(mit(null, () => haeuser(welt("grain", [k]), t)));
    }
  });
  it("ein späterer Bau ändert keinen Zustand davor, gleich in welcher Reihenfolge gefragt wird", () => {
    for (const k of kaeufe().slice(0, 4)) {
      const w0 = welt("grain", [k]), frei = mit(T0, () => plaetze("backhaus", w0, spaeter)), zweit = { item: "backhaus", at: spaeter, x: frei[3]![0], y: frei[3]![1] };
      const zeiten = [at - D, at + D, at + 15 * D, spaeter - 1000];
      const nur = mit(T0, () => zeiten.map((t) => haeuser(welt("grain", [k]), t)));
      const vor = mit(T0, () => { const w = welt("grain", [k, zweit]); return zeiten.map((t) => haeuser(w, t)); });
      const rueck = mit(T0, () => { const w = welt("grain", [k, zweit]); haeuser(w, spaeter + 9 * D); return [...zeiten].reverse().map((t) => haeuser(w, t)).reverse(); });
      expect(vor).toEqual(nur); expect(rueck).toEqual(nur);
    }
  });
  it("kein stehendes Haus verschwindet oder zieht um", () => {
    for (const k of kaeufe()) {
      const w = welt("grain", [k]);
      mit(T0, () => { let vor = haeuser(w, at - 1000); for (const d of [0, 1, 2, 4, 7, 11, 16, 25, 40]) { const jetzt = haeuser(w, at + d * D + 1000); for (const [f, kind] of vor) expect(jetzt.get(f), `${f} ${kind} Tag +${d}`).toBeDefined(); vor = jetzt; } });
    }
  });
});

describe("Platztausch: weitere Wege, auf denen ein Platz belegt wird", () => {
  const at = T0 + 6 * D, haus = () => { // ein Feld, auf dem ohne Bau in den nächsten Wochen ein Haus entsteht
    const w = welt("grain", []), frei = new Set(mit(null, () => plaetze("backhaus", w, at)).map((p) => p.join()));
    return [...mit(null, () => haeuser(w, at + 20 * D)).keys()].map((f) => f.split(",").map(Number) as [number, number]).filter(([dx, dy]) => frei.has(`${gx + dx},${gy + dy}`));
  };
  it("Umsetzen: auch der neue Platz kostet kein Haus", () => {
    const h = haus(), basis = mit(null, () => reihe(welt("grain", []), at, TAGE)); let verlust = 0;
    expect(h.length).toBeGreaterThan(3);
    for (const [dx, dy] of jeder(h, 6)) {
      const w = () => welt("grain", [{ item: "backhaus", at: at - D, x: gx + 13, y: gy }], { moves: [{ item: "backhaus", at, x: gx + dx, y: gy + dy }] } as Partial<Seed>);
      if (mit(null, () => reihe(w(), at, TAGE)).some((n, i) => n < basis[i]!)) verlust++;
      mit(T0, () => reihe(w(), at, TAGE)).forEach((n, i) => expect(n, `Tag +${TAGE[i]}`).toBeGreaterThanOrEqual(basis[i]!));
    }
    expect(verlust).toBeGreaterThan(0);
  });
  it("Spital und Waage", () => {
    const h = haus(), basis = mit(null, () => reihe(welt("grain", []), at, TAGE));
    for (const [dx, dy] of jeder(h, 6)) {
      const w = () => welt("grain", [], { civic: [{ chain: "spital", x: gx + dx, y: gy + dy, at, stage: 1, from: at, until: at + 5 * D }] } as unknown as Partial<Seed>);
      expect(mit(T0, () => structureAt(gx + dx, gy + dy, w(), at + 20 * D)?.kind)).toBe("spital1");
      mit(T0, () => reihe(w(), at, TAGE)).forEach((n, i) => expect(n, `Tag +${TAGE[i]}`).toBeGreaterThanOrEqual(basis[i]!));
    }
  });
  it("ein naher Nachbar: kein Feld gehört zwei Dorfplänen", () => {
    const bau = { item: "university1", at: T0 + 30 * D };
    for (const alt of [-60, 10]) {
      const leer = welt("grain", [], {}, { created_at: iso(T0 + alt * D) }, 15), orte = jeder(plaetze("university1", leer, bau.at), 5); let getauscht = 0;
      for (const [x, y] of orte) mit(T0, () => {
        const w = welt("grain", [{ ...bau, x, y }], {}, { created_at: iso(T0 + alt * D) }, 15), t = bau.at + 60 * D;
        const felder = w.slice(0, 2).map((s) => { const p = villagePlan(s, w, effAge(s, w, t), t)!; if (p.tab.neu) getauscht++; return new Set([...p.tab.lots].filter(([, e]) => e.kind && HOME_SIZES[e.kind] && !p.lost.lots.has(e.n)).map(([k]) => k)); });
        for (const k of felder[0]!) if (felder[1]!.has(k)) expect(townDist(k % MAP, (k / MAP) | 0, w[0]!), `doppelt: ${k}`).toBeNaN();
      });
      expect(getauscht).toBeGreaterThan(0);
    }
  }, 60_000);
  it("verdrängte Wahrzeichen und umgezogene Häuser teilen sich kein Feld", () => {
    // Fall der Messung: Universität neben dem Brunnen (Hügelland, Tag 3) verdrängt die Molkerei auf das Feld eines umgezogenen Hauses
    const t3 = T0 + 3 * D, w = welt("workshop", []);
    for (const [x, y] of plaetze("university1", w, t3)) mit(T0, () => {
      const v = welt("workshop", [{ item: "university1", at: t3, x, y }]), t = t3 + 30 * D, p = villagePlan(v[0]!, v, effAge(v[0]!, v, t), t)!;
      for (const k of p.tab.neu?.tiles ?? []) { const e = p.tab.lots.get(k); if (!e || !planStoodAt(p, k % MAP, (k / MAP) | 0, p.age)) continue; const st = structureAt(k % MAP, (k / MAP) | 0, v, t); if (st) expect(HOME_SIZES[st.kind], `${st.kind} auf dem Hausplatz ${k}`).toBeDefined(); }
    });
  }, 60_000);
});

describe("Platztausch: Zwillingsbau", () => {
  /** Zwei Zwillingsdörfer; der gemeinsame Bau liegt auf einem Hausplatz des älteren. `essen`: ab wann es Nahrungsbauten kauft und wächst. */
  const zwilling = (ort: Ort, dx: number, dy: number, alter: number, essen: number, bau: number | null): Seed[] => {
    const [x, y] = LOCATIONS[ort]!.at, kauf = (t0: number) => ["hunter", "fisher", "herbs", "granary", "backhaus", "granary2", "backhaus2", "smokehouse"].map((item, i) => ({ item, at: essen ? Math.max(t0 + (i + 1) * 0.5 * D, T0 + essen * D + i * D) : t0 + (i + 1) * 0.5 * D }));
    const dorf = (id: string, x1: number, y1: number, t0: number, partner: string, e: object) => ({ id, name: id, owner: id, user_id: id, x: x1, y: y1, hue: 0, realm: "europe", created_at: iso(t0), charter: { path: "farm", at: t0 + D }, bought: kauf(t0), ...(bau ? { works: [{ partner, work: "hall", cost: 1, at: bau }] } : {}), ...e }) as unknown as Seed;
    return [dorf("zw-s", x, y, T0, "zw-n", { roads: [{ target: "zw-n", at: T0 + D }] }), dorf("zw-n", x + dx, y + dy, T0 - alter * D, "zw-s", {})];
  };
  const wohnungen = (w: Seed[], t: number) => belegtePlaetze(w[1]!, w, t, townTiles(w[1]!, w, t).byKind, Infinity)!;
  const feld = (w: Seed[]) => { const l = links(w)[0]!, m = Math.floor(l.tiles.length / 2), [ax, ay] = l.tiles[m - 1]!, [bx, by] = l.tiles[m + 1]!; return { ts: twinSince(l, w)!, x: l.tiles[m]![0] + (-Math.sign(by - ay) * 2 || 2), y: l.tiles[m]![1] + Math.sign(bx - ax) * 2 }; };
  const NACH = [0.1, 5, 10, 20, 30, 40, 50, 60, 80, 110];
  for (const [ort, dx, dy, alter] of [["workshop", 12, -6, 60], ["workshop", 19, 9, 60], ["gateway", 26, -6, 60]] as const) it(`auf einem künftigen Hausplatz kostet er kein Haus: ${ort} ${dx},${dy}`, () => {
    const leer = zwilling(ort, dx, dy, alter, 40, null), f = feld(leer), kauf = f.ts + D, fertig = kauf + WORK_BUILD;
    expect(HOME_SIZES[structureAt(f.x, f.y, leer, fertig - 1000)?.kind ?? "field"], "noch kein Haus").toBeUndefined();
    const reiheZ = (since: number | null, bau: number | null) => mit(since, () => { const w = zwilling(ort, dx, dy, alter, 40, bau); return NACH.map((d) => wohnungen(w, fertig + d * D)); });
    const ohne = reiheZ(null, null), heute = reiheZ(null, kauf), tausch = reiheZ(T0, kauf);
    expect(heute.some((n, i) => n < ohne[i]!), "heute fehlt eines").toBe(true);
    tausch.forEach((n, i) => expect(n, `Tag +${NACH[i]}`).toBeGreaterThanOrEqual(ohne[i]!));
  }, 60_000);
  it("OFFEN, nicht abgenommen: auf einem schon stehenden Haus kostet er dieses Haus, heute und mit Platztausch gleich", () => {
    // hält den Befund fest, damit er nicht verloren geht; eine Lösung ändert diese Erwartung ausdrücklich (docs/hausplatz-kaeufe.md, Abschnitt 7)
    const leer = zwilling("grain", 15, 0, 20, 0, null), f = feld(leer), kauf = f.ts + D, t = kauf + WORK_BUILD;
    expect(HOME_SIZES[structureAt(f.x, f.y, leer, t - 1000)!.kind]).toBeDefined();
    const n = (since: number | null, bau: number | null) => mit(since, () => wohnungen(zwilling("grain", 15, 0, 20, 0, bau), t + 0.1 * D));
    expect([n(null, kauf), n(T0, kauf)]).toEqual([n(null, null) - 1, n(null, null) - 1]);
  });
});
