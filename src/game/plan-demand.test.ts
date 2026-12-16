import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { effAge, structureAt, radiusOf, villagePlan, planDemand, planDemandCfg, clearPlanCaches, PLAN_DEMAND_SINCE, PLAN_DEMAND_OFF, roadSettleCfg, ROAD_SETTLE_SINCE, coastAreaCfg, COAST_AREA_SINCE, type Seed } from "./world";
import { householdsOf } from "./households";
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
const on = (buffer = 0.1, inner: "open" | "garden" = "open", demand: "kurveB" | "tragf" = "tragf") => { planDemandCfg.since = CUT; planDemandCfg.buffer = buffer; planDemandCfg.inner = inner; planDemandCfg.demand = demand; clearPlanCaches(); };
const off = () => { planDemandCfg.since = PLAN_DEMAND_SINCE; planDemandCfg.buffer = 0; planDemandCfg.inner = "open"; planDemandCfg.demand = "kurveB"; clearPlanCaches(); };

describe("Kurve B (P2-B01)", () => {
  it("hat die freigegebenen Stützstellen, steigt und lässt sich umkehren", () => {
    expect(kurveB(0)).toBe(2); expect(kurveB(2160)).toBe(393.8); expect(kurveB(4380)).toBe(664.7); expect(kurveB(8760)).toBe(1645.4); expect(kurveB(1e6)).toBe(4416.3);
    for (let i = 1; i < KURVE_B.length; i++) expect(KURVE_B[i]![1]).toBeGreaterThan(KURVE_B[i - 1]![1]);
    for (const h of [5, 100, 999, 3000, 7000, 15000]) expect(kurveBSince(kurveB(h))).toBeCloseTo(h, 6);
    expect(planDemand(2160, 0.1)).toBe(Math.ceil(393.8 * 1.1));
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
        expect(homes).toBeLessThan(count(alt, HOME));
        expect(hhNeu).toBeGreaterThanOrEqual(hhAlt); // der Ort verliert keinen Haushalt, obwohl weniger Häuser stehen
        expect(planDemand(eff, 0.1, foodCapacity(v[0]!, new Map(), now, radiusOf(eff)))).toBeLessThan(planDemand(eff, 0.1));
        expect(count(neu, FARM)).toBeGreaterThan(count(alt, FARM));
        expect(count(neu, WAY)).toBeLessThanOrEqual(count(alt, WAY));
        let ohneWeg = 0;
        for (const [k, kind] of neu) { if (!HOME.has(kind)) continue; const [hx, hy] = k.split(",").map(Number) as [number, number]; let w = false; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (WAY.has(neu.get(`${hx + i},${hy + j}`) ?? "") || neu.get(`${hx + i},${hy + j}`) === "square") w = true; if (!w) ohneWeg++; }
        let ohneWegAlt = 0; // Vergleich: der bisherige Plan (einzelne Häuser im Lauf einer neuen Straße stehen kurz ohne Weg)
        for (const [k, kind] of alt) { if (!HOME.has(kind)) continue; const [hx, hy] = k.split(",").map(Number) as [number, number]; let w = false; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (WAY.has(alt.get(`${hx + i},${hy + j}`) ?? "") || alt.get(`${hx + i},${hy + j}`) === "square") w = true; if (!w) ohneWegAlt++; }
        expect(ohneWeg).toBeLessThanOrEqual(ohneWegAlt);
      }
    }
  });

  it("lässt kein gebautes Haus wieder zu Feld werden (über alle Stufenwechsel)", () => {
    for (const created of [NEW, OLD]) {
      const v = mk(500, 500, created); on(0.1);
      const start = created === OLD ? effAge(v[0]!, v, CUT) : 30; let vor = mapAt(v, at(v, start)), verloren = 0;
      for (let eff = start + 60; eff <= 9600; eff += eff < 5000 ? 110 : 200) {
        const m = mapAt(v, at(v, eff));
        for (const [k, kind] of vor) if (HOME.has(kind) && (m.get(k) === "field" || m.get(k) === "pasture" || m.get(k) === undefined)) verloren++;
        vor = m;
      }
      expect(verloren).toBe(0);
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

  it("danach verschiebt kein neues Haus eine Familie: wer sein Haus behält, bleibt darin wohnen", () => {
    // Gezählt wird, wie oft eine Familie fehlt, obwohl ihr Haus in derselben Art weiter steht. Dass Häuser beim Stufenwechsel
    // die Art wechseln oder einer neuen Straße weichen, ist bestehendes Verhalten des Plans und nicht Gegenstand von AP3-3.
    const lauf = (v: Seed[], t0: number) => { let vor = new Map<string, string>(), fehlt = 0, n = 0;
      for (let d = 0; d <= 700; d += 20) { const now = t0 + d * 864e5, m = mapAt(v, now), cur = new Map(householdsOf(v[0]!, v, now).map((h) => [`${h.home[0]},${h.home[1]}|${h.unit ?? 0}`, `${h.kind}|${h.size}`]));
        for (const [k, sig] of vor) { if (m.get(k.split("|")[0]!) !== sig.split("|")[0]) continue; n++; if (cur.get(k) !== sig) fehlt++; }
        vor = cur; }
      return { fehlt, n }; };
    for (const created of [OLD, NEW]) {
      const v = mk(500, 500, created), t0 = created === OLD ? CUT + 864e5 : NEW + 30 * 864e5;
      off(); const alt = lauf(v, t0); on(0.1); const neu = lauf(v, t0);
      expect(neu.n).toBeGreaterThan(1000);
      expect(neu.fehlt / neu.n).toBeLessThanOrEqual(alt.fehlt / alt.n);
      expect(neu.fehlt / neu.n).toBeLessThan(0.01);
    }
  });
});
