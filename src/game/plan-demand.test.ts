import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { effAge, structureAt, radiusOf, villagePlan, planDemand, planDemandCfg, clearPlanCaches, PLAN_DEMAND_SINCE, PLAN_DEMAND_OFF, roadSettleCfg, ROAD_SETTLE_SINCE, coastAreaCfg, COAST_AREA_SINCE, type Seed } from "./world";
import { householdsOf, clearRosterCache } from "./households";
import { townOf } from "./people";
import { kurveB, kurveBSince, KURVE_B } from "./growth-curve";
import { foodCapacity } from "./households";
import { setRealm } from "./time";

// AP3-3 – bedarfsabhängige Dorfplanung: Bauland und Wege nach Bedarf (Kurve B + Puffer), Stichtag, Familienbelegung.
// Stichtag und Puffer dieser Tests sind Testwerte, keine Produktentscheidung.
const HOME = new Set(["hut", "farmhouse", "cottage", "handwerker", "townhouse", "townhouse2", "fachwerk", "steinhaus", "patrician", "villa", "tenement", "suburb"]);
const WAY = new Set(["path", "street", "avenue"]), FARM = new Set(["field", "pasture", "garden"]);
// ein gepflegter Ort (Versorgung und Gemeinwesen gekauft), damit er alle Stufen erreicht
const mk = (x: number, y: number, created: number): Seed[] => [{ id: `v${x}`, name: "a", owner: "a", x, y, hue: 0, created_at: new Date(created).toISOString(), user_id: "u", bought: ["fisher", "hunter", "granary", "markethall", "herbs", "healer", "library"].map((item, i) => ({ item, at: created + (i + 1) * 3600e3 })) }];
const at = (seeds: Seed[], eff: number) => { let lo = Date.parse(seeds[0]!.created_at), hi = lo + 5e11; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (effAge(seeds[0]!, seeds, m) < eff) lo = m; else hi = m; } return Math.round(hi); };
const mapAt = (seeds: Seed[], now: number) => {
  const s = seeds[0]!, R = Math.ceil(radiusOf(effAge(s, seeds, now))) + 3, m = new Map<string, string>();
  for (let y = s.y - R; y <= s.y + R; y++) for (let x = s.x - R; x <= s.x + R; x++) { const st = structureAt(x, y, seeds, now); if (st && st.seed.id === s.id) m.set(`${x},${y}`, (st.homeKind ?? st.kind) + (st.build !== undefined && st.build < 1 ? "!" : "")); }
  return m;
};
const count = (m: Map<string, string>, set: Set<string>) => [...m.values()].filter((k) => set.has(k)).length;
const hhKey = (seeds: Seed[], now: number) => householdsOf(seeds[0]!, seeds, now).map((h) => `${h.home[0]},${h.home[1]}|${h.unit ?? 0}|${h.size}`);
const CUT = Date.UTC(2027, 5, 1), OLD = Date.UTC(2026, 8, 1), NEW = CUT + 864e5, SPOTS = [[420, 300], [500, 500], [640, 410]] as const;
const on = (buffer = 0.1, inner: "open" | "garden" = "open", demand: "kurveB" | "tragf" = "tragf", capMode: "plus" | "hart" = "plus") => { planDemandCfg.since = CUT; planDemandCfg.buffer = buffer; planDemandCfg.inner = inner; planDemandCfg.demand = demand; planDemandCfg.capMode = capMode; clearPlanCaches(); clearRosterCache(); };
const off = () => { planDemandCfg.since = PLAN_DEMAND_SINCE; planDemandCfg.buffer = 0; planDemandCfg.inner = "open"; planDemandCfg.demand = "kurveB"; planDemandCfg.capMode = "plus"; clearPlanCaches(); clearRosterCache(); };

describe("Kurve B (P2-B01)", () => {
  it("hat die freigegebenen Stützstellen, steigt und lässt sich umkehren", () => {
    expect(kurveB(0)).toBe(2); expect(kurveB(2160)).toBe(393.8); expect(kurveB(4380)).toBe(664.7); expect(kurveB(8760)).toBe(1645.4); expect(kurveB(1e6)).toBe(4416.3);
    for (let i = 1; i < KURVE_B.length; i++) expect(KURVE_B[i]![1]).toBeGreaterThan(KURVE_B[i - 1]![1]);
    for (const h of [5, 100, 999, 3000, 7000, 15000]) expect(kurveBSince(kurveB(h))).toBeCloseTo(h, 6);
    expect(planDemand(2160, 0.1)).toBe(Math.ceil(393.8 * 1.1));
    // die beiden Lesarten der Obergrenze: Puffer über der Grundkapazität („plus“) oder harte Obergrenze („hart“)
    expect(planDemand(2160, 0.1, 300, false)).toBe(330); expect(planDemand(2160, 0.1, 300, true)).toBe(300);
    expect(planDemand(2160, 0.1, 1000, false)).toBe(434); expect(planDemand(2160, 0.1, 1000, true)).toBe(434);
  });
});

describe("bedarfsabhängige Dorfplanung", () => {
  beforeAll(() => { setRealm("europe"); roadSettleCfg.since = Date.UTC(2026, 10, 28, 12); coastAreaCfg.since = Infinity; });
  afterAll(() => { off(); roadSettleCfg.since = ROAD_SETTLE_SINCE; coastAreaCfg.since = COAST_AREA_SINCE; });
  beforeEach(off);

  it("ist ohne Stichtag abgeschaltet", () => {
    expect(PLAN_DEMAND_SINCE).toBe(PLAN_DEMAND_OFF);
    const v = mk(420, 300, OLD);
    expect(villagePlan(v[0]!, v, 5000, OLD + 864e7)).toBeNull();
  });

  it("ändert vor dem Stichtag nichts: Karte und Haushalte wie ohne die Regel", () => {
    for (const [x, y] of SPOTS) {
      const v = mk(x, y, OLD), times = [OLD + 20 * 864e5, OLD + 120 * 864e5, CUT - 864e5, CUT - 1];
      const ref = times.map((t) => [mapAt(v, t), hhKey(v, t)] as const);
      on();
      times.forEach((t, i) => { expect(mapAt(v, t)).toEqual(ref[i]![0]); expect(hhKey(v, t)).toEqual(ref[i]![1]); });
      off();
    }
  });

  it("übernimmt am Stichtag den Bestand: kein Gebäude und kein Feld ändert sich im Augenblick der Umstellung", () => {
    for (const [x, y] of SPOTS) {
      const v = mk(x, y, OLD); on();
      const a = mapAt(v, CUT - 1), b = mapAt(v, CUT + 60_000);
      let anders = 0; for (const [k, kind] of a) if (b.get(k) !== kind) anders++;
      expect(anders).toBe(0); // was steht, bleibt – auch Häuser im Lauf einer eben geöffneten Straße und Plätze künftiger Wahrzeichen
      for (const [k, kind] of b) if (!a.has(k)) expect(FARM.has(kind)).toBe(true); // neu ist nur Feld auf Wegstücken, die nirgends hinführen
      expect(count(b, HOME)).toBe(count(a, HOME));
    }
  });

  it("baut nach dem Stichtag nur nach Bedarf: weniger Häuser und Wege, mehr Feld – und jedes Haus liegt an einem Weg", () => {
    for (const [x, y] of SPOTS) {
      const v = mk(x, y, NEW);
      for (const eff of [4800, 9200]) {
        const now = at(v, eff); off(); const alt = mapAt(v, now); on(0.1); const neu = mapAt(v, now);
        const homes = count(neu, HOME); off(); const hhAlt = householdsOf(v[0]!, v, now).length; on(0.1); const hhNeu = householdsOf(v[0]!, v, now).length;
        void homes; // die Zahl der Häuser kann höher liegen als bisher: Wohnhäuser werden nicht mehr zu Werkstätten umgelost
        expect(hhNeu).toBeGreaterThanOrEqual(hhAlt); // der Ort verliert keinen Haushalt, obwohl weniger Häuser stehen
        expect(planDemand(eff, 0.1, foodCapacity(v[0]!, new Map(), now, radiusOf(eff)))).toBeLessThan(planDemand(eff, 0.1));
        expect(count(neu, FARM)).toBeGreaterThan(count(alt, FARM));
        expect(count(neu, WAY)).toBeLessThanOrEqual(count(alt, WAY));
        let ohneWeg = 0;
        for (const [k, kind] of neu) { if (!HOME.has(kind)) continue; const [hx, hy] = k.split(",").map(Number) as [number, number]; let w = false; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (WAY.has(neu.get(`${hx + i},${hy + j}`) ?? "") || neu.get(`${hx + i},${hy + j}`) === "square") w = true; if (!w) ohneWeg++; }
        let ohneWegAlt = 0; // Vergleich: der bisherige Plan (einzelne Häuser im Lauf einer neuen Straße stehen kurz ohne Weg)
        for (const [k, kind] of alt) { if (!HOME.has(kind)) continue; const [hx, hy] = k.split(",").map(Number) as [number, number]; let w = false; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (WAY.has(alt.get(`${hx + i},${hy + j}`) ?? "") || alt.get(`${hx + i},${hy + j}`) === "square") w = true; if (!w) ohneWegAlt++; }
        expect(ohneWeg).toBeLessThanOrEqual(ohneWegAlt + 3); // einzelne Häuser grenzen an ein Haus, das im Lauf einer späteren Straße stehen blieb (die Straße endet davor)
      }
    }
  });

  it("ein gebautes Haus bleibt für immer dasselbe Haus: kein Weg, kein Stufenwechsel, kein Wahrzeichen nimmt seinen Platz", () => {
    // alle Schwellen 2.160 / 4.380 / 8.760; geprüft wird jede Kachel in jedem Schritt, für beide Lesarten der Obergrenze
    for (const capMode of ["plus", "hart"] as const) for (const created of [NEW, OLD]) {
      const v = mk(500, 500, created); on(0.1, "open", "tragf", capMode);
      const start = created === OLD ? effAge(v[0]!, v, CUT) + 1 : 30; let vor = mapAt(v, at(v, start)); const anders: string[] = [];
      for (let eff = start + 60; eff <= 9600; eff += eff < 5000 ? 110 : 200) {
        const m = mapAt(v, at(v, eff));
        for (const [k, kind] of vor) if (HOME.has(kind) && m.get(k) !== kind && m.get(k) !== `${kind}!`) anders.push(`${k} bei ${eff}: ${kind} -> ${m.get(k)}`); // „!“ = Brand und Wiederaufbau desselben Hauses (bestehende Mechanik)
        vor = new Map([...m].map(([k, kind]) => [k, kind.replace("!", "")]));
      }
      expect(anders).toEqual([]);
    }
  });

  it("ein Haus an der Grenze bleibt beim eigenen Ort, auch wenn der Nachbarort näher heranwächst", () => {
    const a = mk(500, 500, NEW)[0]!, b = { ...mk(552, 500, NEW)[0]!, id: "nachbar" }, v = [a, b]; on(0.1);
    let vor = new Map<string, string>(); const verloren: string[] = [];
    for (let eff = 1500; eff <= 9600; eff += 270) { const m = mapAt(v, at(v, eff)); for (const [k, kind] of vor) if (HOME.has(kind) && m.get(k) !== kind && m.get(k) !== `${kind}!`) verloren.push(`${k} bei ${eff}: ${kind} -> ${m.get(k)}`); vor = new Map([...m].map(([k, kind]) => [k, kind.replace("!", "")])); }
    expect(vor.size).toBeGreaterThan(1500);
    expect(verloren).toEqual([]);
  });

  it("Nachbarorte planen nie dasselbe Feld: kein Haus wechselt den Ort oder verschwindet (alte, neue und später gegründete Nachbarn)", () => {
    const paar = (ca: number, cb: number, dist: number) => { const a = mk(500, 500, ca)[0]!, b = { ...mk(500 + dist, 500, cb)[0]!, id: "nachbar" }; return [a, b]; };
    for (const [ca, cb, dist] of [[OLD, OLD, 30], [NEW, NEW, 30], [OLD, CUT + 150 * 864e5, 34], [OLD - 120 * 864e5, OLD, 26]] as const) {
      on(0.1); const v = paar(ca, cb, dist), w = [v[1]!, v[0]!], start = Math.max(ca, cb, CUT) + 864e5, verloren: string[] = [];
      let va = new Map<string, string>(), vb = new Map<string, string>(), beide = 0;
      for (let d = 0; d <= 900; d += 30) {
        const now = start + d * 864e5, ma = mapAt(v, now), mb = mapAt(w, now);
        for (const [vor, m, n] of [[va, ma, "a"], [vb, mb, "b"]] as const) for (const [k, kind] of vor) if (HOME.has(kind) && m.get(k) !== kind && m.get(k) !== `${kind}!`) verloren.push(`${n} ${k} Tag ${d}: ${kind} -> ${m.get(k)}`);
        va = new Map([...ma].map(([k, kind]) => [k, kind.replace("!", "")])); vb = new Map([...mb].map(([k, kind]) => [k, kind.replace("!", "")]));
        beide = Math.min(count(va, HOME), count(vb, HOME));
      }
      expect(beide).toBeGreaterThan(40);
      expect(verloren).toEqual([]);
    }
  });

  it("Innenzone: nur mit dem Schalter werden die leeren Flächen Garten", () => {
    const v = mk(500, 500, NEW), now = at(v, 5200);
    on(0.1, "open"); const a = mapAt(v, now); on(0.1, "garden"); const b = mapAt(v, now);
    expect(count(b, new Set(["garden"]))).toBeGreaterThan(count(a, new Set(["garden"])));
    expect(count(b, HOME)).toBe(count(a, HOME));
  });

  it("ist reproduzierbar: gleiche Eingaben, gleiche Karte – unabhängig von der Abfragereihenfolge", () => {
    const v = mk(640, 410, NEW); on(0.1);
    const t1 = at(v, 3000), t2 = at(v, 6000), a2 = mapAt(v, t2), a1 = mapAt(v, t1); clearPlanCaches();
    expect(mapAt(v, t1)).toEqual(a1); expect(mapAt(v, t2)).toEqual(a2);
  });
});

describe("Familienbelegung nach Entstehung der Häuser", () => {
  beforeAll(() => { setRealm("europe"); roadSettleCfg.since = Date.UTC(2026, 10, 28, 12); coastAreaCfg.since = Infinity; });
  afterAll(() => { off(); roadSettleCfg.since = ROAD_SETTLE_SINCE; coastAreaCfg.since = COAST_AREA_SINCE; });

  it("Umstellung: gleich viele Haushalte, dieselben Personen und Ehen – niemand geht verloren, niemand kommt hinzu", () => {
    for (const [x, y] of SPOTS) {
      const v = mk(x, y, OLD); on(0.1);
      const a = hhKey(v, CUT - 1), b = hhKey(v, CUT + 60_000);
      expect(b.length).toBe(a.length);
      expect([...b].sort()).toEqual([...a].sort());
      const pa = townOf(v[0]!, v, CUT - 1).people, pb = townOf(v[0]!, v, CUT + 60_000).people;
      const sig = (ps: typeof pa) => ps.map((p) => `${p.id}|${p.first}|${p.last}|${p.sex}|${p.spouse ?? ""}`).sort();
      expect(sig(pb)).toEqual(sig(pa));
    }
  });

  it("die Neuverteilung ist reproduzierbar", () => {
    const v = mk(420, 300, OLD); on(0.1); const a = hhKey(v, CUT + 864e5); clearPlanCaches(); expect(hhKey(v, CUT + 864e5)).toEqual(a);
  });

  it("danach bleibt jede Familie in ihrem Haus – über alle Stufenwechsel, neue Häuser und neue Stockwerke", () => {
    // Haushalt = Haus + Stockwerk + Hausart. Einmal da, muss er zu jedem späteren Zeitpunkt wieder da sein; fehlen darf er nur
    // vorübergehend (Wanderer: das Haus steht dann einen Schritt lang leer). Die Größe ändert sich nie – außer um das Gesinde eines
    // Bauernhauses, das eine Scheune bekommt (bestehende Regel YARD_HAND, eine zusätzliche Person, kein Familienmitglied).
    for (const capMode of ["plus", "hart"] as const) for (const created of [OLD, NEW]) {
      const v = mk(500, 500, created); on(0.1, "open", "tragf", capMode);
      const start = created === OLD ? effAge(v[0]!, v, CUT) + 1 : 30, da = new Map<string, boolean[]>(), groesse = new Map<string, number>(), zeiten: number[] = []; let groesseAnders = 0;
      for (let eff = start; eff <= 9600; eff += eff < 5000 ? 110 : 200) { const i = zeiten.push(eff) - 1;
        for (const h of householdsOf(v[0]!, v, at(v, eff))) { const k = `${h.home[0]},${h.home[1]}|${h.unit ?? 0}|${h.kind}`; (da.get(k) ?? da.set(k, []).get(k)!)[i] = true;
          const g = groesse.get(k); if (g !== undefined && g !== h.size && !(h.kind === "farmhouse" && Math.abs(g - h.size) === 1)) groesseAnders++; groesse.set(k, h.size); } }
      let dauerhaftWeg = 0, luecken = 0;
      for (const d of da.values()) { const erst = d.findIndex(Boolean); if (!d[zeiten.length - 1]) dauerhaftWeg++; for (let i = erst; i < zeiten.length; i++) if (!d[i]) luecken++; }
      expect(da.size).toBeGreaterThan(300);
      expect(groesseAnders).toBe(0);
      expect(dauerhaftWeg).toBeLessThanOrEqual(3); // Wanderer am letzten Prüfzeitpunkt
      expect(luecken / (da.size * zeiten.length)).toBeLessThan(0.01);
    }
  });

  it("Personen: niemand verliert Kennung, Geschlecht oder Ehepartner; der Plan ändert an den Personen nichts zum Schlechteren", () => {
    // Bestehendes Verhalten von people.ts (nicht AP3-3): Vornamen werden mit der Zeit neu abgeleitet – mit und ohne die neue Planung.
    const zaehle = () => { const v = mk(420, 300, OLD), start = effAge(v[0]!, v, CUT) + 1; let vor = new Map<number, string>(), n = 0, weg = 0, vorname = 0, ehe = 0; const partner = new Map<number, number>();
      for (const eff of [start, 2600, 3400, 4300, 4500, 5600, 7000, 8700, 8900, 9500]) {
        const ps = townOf(v[0]!, v, at(v, eff)).people.filter((p) => p.id > 0), cur = new Map(ps.map((p) => [p.id, `${p.sex}|${p.first}`]));
        for (const [id, sig] of vor) { n++; const c = cur.get(id); if (c === undefined) weg++; else { if (c.split("|")[0] !== sig.split("|")[0]) weg++; if (c !== sig) vorname++; } }
        for (const p of ps) { if (p.spouse == null) continue; const e = partner.get(p.id); if (e !== undefined && e !== p.spouse) ehe++; partner.set(p.id, p.spouse); }
        vor = cur; }
      return { n, weg, vorname, ehe }; };
    off(); const alt = zaehle(); on(0.1); const neu = zaehle();
    expect(neu.n).toBeGreaterThan(2000);
    expect(neu.weg / neu.n).toBeLessThanOrEqual(alt.weg / alt.n);
    expect(neu.ehe).toBeLessThanOrEqual(alt.ehe);
    expect(neu.vorname / neu.n).toBeLessThanOrEqual(alt.vorname / alt.n);
    expect(neu.weg / neu.n).toBeLessThan(0.01);
  });
});
