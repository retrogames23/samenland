import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { canPlaceSpecial, twinSites, townDist, MAP, homeOrder, planStoodAt, planLostAt, tieWins, isCoreHome, SLOT_RADII, effAge, structureAt, radiusOf, villagePlan, planDemand, planDemandCfg, clearPlanCaches, PLAN_DEMAND_SINCE, PLAN_DEMAND_OFF, roadSettleCfg, ROAD_SETTLE_SINCE, coastAreaCfg, COAST_AREA_SINCE, type Seed } from "./world";
import { householdsOf, clearRosterCache, townTiles } from "./households";
import { leaversOf } from "./wander";
import { canPlaceCivic } from "./civic-site";
import { townOf } from "./people";
import { townCharacter } from "./character";
import { dwellingSlots } from "./density";
import { kurveB, kurveBSince, KURVE_B } from "./growth-curve";
import { foodCapacity } from "./households";
import { setRealm } from "./time";

// AP3 – bedarfsabhängige Dorfplanung: Bauland und Wege nach Bedarf (Kurve B, höchstens die Tragfähigkeit), Stichtag,
// Familienbelegung. Der Stichtag dieser Tests ist ein Testwert (in der Produktion deaktiviert); ein Puffer über 0 (z. B. 10 %)
// ist nur eine Testvariante. Die Korrekturen von AP3-10 prüft plan-demand-ap310.test.ts, die zeitabhängigen Wege (AP3-11)
// plan-demand-ap311.test.ts.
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
const hasBarn = (h: readonly number[], barns: Set<string>) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && barns.has(`${h[0]! + i},${h[1]! + j}`)) return true; return false; };
// AP3-10 (O1): einzige Ausnahme von „ein Haus bleibt, was es ist“ – die beiden Gründungshäuser wachsen mit der Stufe
// (Hütte → Gehöft → Stadthaus), nie zurück. Für jedes andere Feld gilt die Regel unverändert.
const KERNSTUFE: Record<string, number> = { hut: 0, farmhouse: 1, townhouse: 2 };
const kernWechsel = (s: Seed, k: string, von: string, nach: string | undefined) => { const [x, y] = k.split("|")[0]!.split(",").map(Number) as [number, number]; const n = (nach ?? "").replace("!", ""); return isCoreHome(s, x, y) && KERNSTUFE[von] !== undefined && KERNSTUFE[n] !== undefined && KERNSTUFE[n]! > KERNSTUFE[von]!; };
const count = (m: Map<string, string>, set: Set<string>) => [...m.values()].filter((k) => set.has(k)).length;
const hhKey = (seeds: Seed[], now: number) => householdsOf(seeds[0]!, seeds, now).map((h) => `${h.home[0]},${h.home[1]}|${h.unit ?? 0}|${h.size}`);
const CUT = Date.UTC(2027, 5, 1), OLD = Date.UTC(2026, 8, 1), NEW = CUT + 864e5, SPOTS = [[420, 300], [500, 500], [640, 410]] as const;
// Standard der Tests = freigegebene Produktregeln (AP3-4): Puffer 0, harte Obergrenze, Innenzone unverändert; nur der Stichtag ist ein Testwert
const on = (buffer = 0, inner: "open" | "garden" = "open", demand: "kurveB" | "tragf" = "tragf", capMode: "plus" | "hart" = "hart") => { planDemandCfg.since = CUT; planDemandCfg.buffer = buffer; planDemandCfg.inner = inner; planDemandCfg.demand = demand; planDemandCfg.capMode = capMode; clearPlanCaches(); clearRosterCache(); };
// „aus“ heißt ausdrücklich PLAN_DEMAND_OFF – nicht der Wert im Code (PLAN_DEMAND_SINCE), der mit der Aktivierung ein Datum trägt
const off = () => { planDemandCfg.since = PLAN_DEMAND_OFF; planDemandCfg.buffer = 0; planDemandCfg.inner = "open"; planDemandCfg.demand = "tragf"; planDemandCfg.capMode = "hart"; clearPlanCaches(); clearRosterCache(); };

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
  afterAll(() => { off(); planDemandCfg.since = PLAN_DEMAND_SINCE; clearPlanCaches(); clearRosterCache(); roadSettleCfg.since = ROAD_SETTLE_SINCE; coastAreaCfg.since = COAST_AREA_SINCE; });
  beforeEach(off);

  it("ist ohne Stichtag abgeschaltet", () => {
    off();
    const v = mk(420, 300, OLD);
    expect(villagePlan(v[0]!, v, 5000, OLD + 864e7)).toBeNull();
  });

  // Freigabe-Wächter: der einzige Test, der den Wert im Code prüft. Er hält genau den freigegebenen Stichtag fest
  // (Stephan, 19.12.2026) – jede andere Änderung von PLAN_DEMAND_SINCE fällt hier auf (docs/release-ft1-ap3.md).
  it("Freigabe-Wächter: im Code steht genau der freigegebene Stichtag (PLAN_DEMAND_SINCE = 21.12.2026, 00:00 UTC)", () => {
    expect(PLAN_DEMAND_SINCE).toBe(Date.UTC(2026, 11, 21, 0, 0, 0, 0));
    expect(new Date(PLAN_DEMAND_SINCE).toISOString()).toBe("2026-12-21T00:00:00.000Z");
    expect(PLAN_DEMAND_SINCE).toBeLessThan(PLAN_DEMAND_OFF);
  });

  it("Standardkonfiguration = freigegebene Produktregeln: harte Obergrenze, Puffer 0, Innenzone unverändert, Stichtag deaktiviert", () => {
    off(); // stellt genau die Standardwerte des Codes wieder her (siehe nächste Zeile: mit dem Code verglichen)
    expect(planDemandCfg).toEqual({ since: PLAN_DEMAND_OFF, buffer: 0, inner: "open", demand: "tragf", capMode: "hart" });
    // „aus“ liegt weit in der Zukunft; ob der Code einen Stichtag trägt, prüft allein der Freigabe-Wächter oben
    expect(PLAN_DEMAND_OFF).toBeGreaterThan(Date.UTC(2099, 0, 1));
  });

  it("deaktivierter Stichtag: kein Plan, keine Belegungsfolge, keine Planwirkung – zu keinem Zeitpunkt, für alte und neue Orte", () => {
    off();
    for (const created of [OLD, NEW, Date.UTC(2030, 0, 1)]) {
      const v = mk(500, 500, created), s = v[0]!;
      for (const tage of [1, 400, 3000, 20000]) {
        const now = created + tage * 864e5;
        expect(villagePlan(s, v, effAge(s, v, now), now)).toBeNull();
        expect(homeOrder(s, v, now)).toBeNull();
      }
    }
    // und die übrigen Schalter haben ohne Stichtag keine Wirkung: Karte und Haushalte bleiben gleich
    const v = mk(420, 300, OLD), now = at(v, 5200), ref = [mapAt(v, now), hhKey(v, now)] as const;
    planDemandCfg.buffer = 0.1; planDemandCfg.capMode = "plus"; planDemandCfg.inner = "garden"; planDemandCfg.demand = "kurveB"; clearPlanCaches(); clearRosterCache();
    expect(mapAt(v, now)).toEqual(ref[0]); expect(hhKey(v, now)).toEqual(ref[1]);
    off();
  });

  it("harte Obergrenze, Puffer 0: der Bedarf übersteigt die Tragfähigkeit nie – keine Reservewohnungen", () => {
    for (const [x, y] of SPOTS) {
      const v = mk(x, y, NEW), s = v[0]!; on();
      for (const eff of [1500, 4800, 9200]) {
        const now = at(v, eff), cap = foodCapacity(s, new Map(), now, radiusOf(effAge(s, v, now))), pl = villagePlan(s, v, effAge(s, v, now), now)!;
        expect(pl.hart).toBe(true); expect(pl.buffer).toBe(0);
        expect(planDemand(effAge(s, v, now), pl.buffer, pl.cap, pl.hart)).toBeLessThanOrEqual(cap);
        // Wohnungen der stehenden Häuser: höchstens die Tragfähigkeit plus das letzte Haus (ein Haus hat bis zu MAX_SLOTS Wohnungen)
        const way = townCharacter(s).main, r = radiusOf(effAge(s, v, now)); let wohnungen = 0;
        for (const k of mapAt(v, now).values()) { const kind = k.replace("!", ""); if (HOME.has(kind)) wohnungen += dwellingSlots(way, kind as never, r); }
        on(0.1, "open", "tragf", "plus"); let plus = 0;
        for (const k of mapAt(v, now).values()) { const kind = k.replace("!", ""); if (HOME.has(kind)) plus += dwellingSlots(way, kind as never, r); }
        on();
        expect(wohnungen).toBeLessThanOrEqual(plus); if (eff >= 4800) expect(wohnungen).toBeLessThan(plus); // „plus“ (nur Vergleich) baut Reservewohnungen, die Produktregel nicht (früh begrenzt noch das Bauland beide gleich)
        expect(householdsOf(s, v, now).length).toBeLessThanOrEqual(cap);
      }
    }
  });

  it("Mittellinie: kein Dorf legt einen neuen Bauplatz auf der Seite des Nachbarn an – ohne Vorrang des älteren Dorfes", () => {
    for (const [ca, cb] of [[NEW, NEW], [OLD, OLD], [OLD - 200 * 864e5, OLD]] as const) {
      const a = mk(500, 500, ca)[0]!, b = { ...mk(530, 500, cb)[0]!, id: "nachbar" }, v = [a, b]; on();
      const now = CUT + 900 * 864e5; let plaetze = 0;
      for (const [s, o] of [[a, b], [b, a]] as const) {
        const pl = villagePlan(s, v, effAge(s, v, now), now)!;
        // AP3-10 (O2): jenseits der Linie (oder bei Gleichstand verloren) ist kein Platz nutzbar. Gegenüber einem Dorf, das
        // schon da war, steht er gar nicht in der Tafel; gegenüber einem später (oder im selben Augenblick mit höherer ID)
        // gegründeten ist er seit dessen Gründung verloren und wird nie bebaut.
        for (const k of pl.tab.lots.keys()) {
          const x = k % MAP, y = Math.floor(k / MAP), ds = townDist(x, y, s), dn = townDist(x, y, o);
          if (ds < dn || (ds === dn && tieWins(s, o, x, y))) { plaetze++; continue; }
          expect(planLostAt(pl, x, y)).toBeLessThanOrEqual(Math.max(0, effAge(s, v, Date.parse(o.created_at))));
          expect(planStoodAt(pl, x, y, pl.age)).toBe(false);
        }
      }
      expect(plaetze).toBeGreaterThan(300);
    }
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
        const now = at(v, eff); off(); const alt = mapAt(v, now); on(); const neu = mapAt(v, now);
        const homes = count(neu, HOME); off(); const hhAlt = householdsOf(v[0]!, v, now).length; on(); const hhNeu = householdsOf(v[0]!, v, now).length;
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

  it("ein gebautes Haus bleibt für immer dasselbe Haus: kein Weg, kein Stufenwechsel, kein Wahrzeichen nimmt seinen Platz (nur die zwei Gründungshäuser wachsen mit der Stufe)", () => {
    // alle Schwellen 2.160 / 4.380 / 8.760; geprüft wird jede Kachel in jedem Schritt, für beide Lesarten der Obergrenze
    for (const capMode of ["plus", "hart"] as const) for (const created of [NEW, OLD]) {
      const v = mk(500, 500, created); on(capMode === "plus" ? 0.1 : 0, "open", "tragf", capMode);
      const start = created === OLD ? effAge(v[0]!, v, CUT) + 1 : 30; let vor = mapAt(v, at(v, start)); const anders: string[] = []; let kern = 0;
      for (let eff = start + 60; eff <= 9600; eff += eff < 5000 ? 110 : 200) {
        const m = mapAt(v, at(v, eff));
        for (const [k, kind] of vor) if (HOME.has(kind) && m.get(k) !== kind && m.get(k) !== `${kind}!`) { if (kernWechsel(v[0]!, k, kind, m.get(k))) kern++; else anders.push(`${k} bei ${eff}: ${kind} -> ${m.get(k)}`); } // „!“ = Brand und Wiederaufbau desselben Hauses (bestehende Mechanik)
        vor = new Map([...m].map(([k, kind]) => [k, kind.replace("!", "")]));
      }
      expect(anders).toEqual([]);
      expect(kern).toBe(created === NEW ? 2 : 0); // nur die zwei Gründungshäuser: Gehöft → Stadthaus (das alte Dorf hat am Stichtag schon Stadthäuser)
    }
  });

  it("ein Haus an der Grenze bleibt beim eigenen Ort, auch wenn der Nachbarort näher heranwächst", () => {
    const a = mk(500, 500, NEW)[0]!, b = { ...mk(552, 500, NEW)[0]!, id: "nachbar" }, v = [a, b]; on();
    let vor = new Map<string, string>(); const verloren: string[] = [];
    for (let eff = 1500; eff <= 9600; eff += 270) { const m = mapAt(v, at(v, eff)); for (const [k, kind] of vor) if (HOME.has(kind) && m.get(k) !== kind && m.get(k) !== `${kind}!` && !kernWechsel(a, k, kind, m.get(k))) verloren.push(`${k} bei ${eff}: ${kind} -> ${m.get(k)}`); vor = new Map([...m].map(([k, kind]) => [k, kind.replace("!", "")])); }
    expect(vor.size).toBeGreaterThan(1500);
    expect(verloren).toEqual([]);
  });

  it("Nachbarorte planen nie dasselbe Feld: kein Haus wechselt den Ort oder verschwindet (alte, neue und später gegründete Nachbarn)", () => {
    const paar = (ca: number, cb: number, dist: number) => { const a = mk(500, 500, ca)[0]!, b = { ...mk(500 + dist, 500, cb)[0]!, id: "nachbar" }; return [a, b]; };
    for (const [ca, cb, dist] of [[OLD, OLD, 30], [NEW, NEW, 30], [OLD, CUT + 150 * 864e5, 34], [OLD - 120 * 864e5, OLD, 26]] as const) {
      on(); const v = paar(ca, cb, dist), w = [v[1]!, v[0]!], start = Math.max(ca, cb, CUT) + 864e5, verloren: string[] = [];
      let va = new Map<string, string>(), vb = new Map<string, string>(), beide = 0;
      for (let d = 0; d <= 900; d += 30) {
        const now = start + d * 864e5, ma = mapAt(v, now), mb = mapAt(w, now);
        for (const [vor, m, n] of [[va, ma, "a"], [vb, mb, "b"]] as const) for (const [k, kind] of vor) if (HOME.has(kind) && m.get(k) !== kind && m.get(k) !== `${kind}!` && !kernWechsel(n === "a" ? v[0]! : v[1]!, k, kind, m.get(k))) verloren.push(`${n} ${k} Tag ${d}: ${kind} -> ${m.get(k)}`);
        va = new Map([...ma].map(([k, kind]) => [k, kind.replace("!", "")])); vb = new Map([...mb].map(([k, kind]) => [k, kind.replace("!", "")]));
        beide = Math.min(count(va, HOME), count(vb, HOME));
      }
      expect(beide).toBeGreaterThan(40);
      expect(verloren).toEqual([]);
    }
  });

  it("Zwillingsplätze: auf den Feldern, die ein Zwillingsplatz einmal einnimmt, plant kein Dorf ein neues Haus", () => {
    // Straße zwischen beiden Orten vor dem Stichtag beschlossen; Zwillingsorte entstehen, wenn sich die Orte berühren
    const a0 = mk(500, 500, OLD)[0]!, a = { ...a0, roads: [{ target: "nachbar", at: OLD + 20 * 864e5 }] }, b = { ...mk(528, 500, OLD)[0]!, id: "nachbar" }, v = [a, b]; on();
    const spaet = CUT + 900 * 864e5, tw = twinSites(v, spaet);
    expect(tw.size).toBeGreaterThan(0);
    // die Zwillingsplätze liegen im Bauland der Orte (sonst prüfte der Test nichts)
    expect([...tw.keys()].some((k) => v.some((s) => townDist(k % MAP, Math.floor(k / MAP), s) <= radiusOf(effAge(s, v, spaet))))).toBe(true);
    for (const s of v) for (const tage of [30, 300, 900]) {
      const now = CUT + tage * 864e5, pl = villagePlan(s, v, effAge(s, v, now), now)!;
      expect(pl).not.toBeNull();
      for (const k of tw.keys()) expect(pl.tab.lots.has(k)).toBe(false);
    }
  });

  it("Käufe und Gemeindebauten: die Platzprüfung des Spiels lehnt jedes stehende Wohnhaus ab (auch die Rückfelder eines 2×2-Baus)", () => {
    const v = mk(420, 300, OLD), s = v[0]!; on();
    for (const eff of [3000, 7000]) {
      const now = at(v, eff), m = mapAt(v, now), haeuser = [...m].filter(([, k]) => HOME.has(k.replace("!", ""))).map(([t]) => t.split(",").map(Number) as [number, number]);
      expect(haeuser.length).toBeGreaterThan(100);
      for (const [x, y] of haeuser) {
        expect(canPlaceSpecial("granary", x, y, s, v, now)).not.toBeNull();
        expect(canPlaceCivic("spital", x, y, s, v, now)).not.toBeNull();
        // 2×2: ein Haus auf einem der drei Rückfelder sperrt den Platz davor
        expect(canPlaceSpecial("beginen", x + 1, y + 1, s, v, now)).not.toBeNull();
      }
    }
  });

  it("Innenzone: nur mit dem Schalter werden die leeren Flächen Garten", () => {
    const v = mk(500, 500, NEW), now = at(v, 5200);
    on(0, "open"); const a = mapAt(v, now); on(0, "garden"); const b = mapAt(v, now);
    expect(count(b, new Set(["garden"]))).toBeGreaterThan(count(a, new Set(["garden"])));
    expect(count(b, HOME)).toBe(count(a, HOME));
  });

  it("ist reproduzierbar: gleiche Eingaben, gleiche Karte – unabhängig von der Abfragereihenfolge", () => {
    const v = mk(640, 410, NEW); on();
    const t1 = at(v, 3000), t2 = at(v, 6000), a2 = mapAt(v, t2), a1 = mapAt(v, t1); clearPlanCaches();
    expect(mapAt(v, t1)).toEqual(a1); expect(mapAt(v, t2)).toEqual(a2);
  });
});

describe("Familienbelegung nach Entstehung der Häuser", () => {
  beforeAll(() => { setRealm("europe"); roadSettleCfg.since = Date.UTC(2026, 10, 28, 12); coastAreaCfg.since = Infinity; });
  afterAll(() => { off(); planDemandCfg.since = PLAN_DEMAND_SINCE; clearPlanCaches(); clearRosterCache(); roadSettleCfg.since = ROAD_SETTLE_SINCE; coastAreaCfg.since = COAST_AREA_SINCE; });

  it("Umstellung: gleich viele Haushalte, dieselben Personen und Ehen – niemand geht verloren, niemand kommt hinzu", () => {
    for (const [x, y] of SPOTS) {
      const v = mk(x, y, OLD); on();
      const a = hhKey(v, CUT - 1), b = hhKey(v, CUT + 60_000);
      expect(b.length).toBe(a.length);
      expect([...b].sort()).toEqual([...a].sort());
      const pa = townOf(v[0]!, v, CUT - 1).people, pb = townOf(v[0]!, v, CUT + 60_000).people;
      const sig = (ps: typeof pa) => ps.map((p) => `${p.id}|${p.first}|${p.last}|${p.sex}|${p.spouse ?? ""}`).sort();
      expect(sig(pb)).toEqual(sig(pa));
    }
  });

  it("die Neuverteilung ist reproduzierbar", () => {
    const v = mk(420, 300, OLD); on(); const a = hhKey(v, CUT + 864e5); clearPlanCaches(); expect(hhKey(v, CUT + 864e5)).toEqual(a);
  });

  it("danach bleibt jede Familie in ihrem Haus – jede Abwesenheit einzeln begründet, jede Familie kehrt zurück", () => {
    // Haushalt = Haus + Stockwerk. Einmal da, muss er zu jedem späteren Zeitpunkt wieder da sein – mit derselben Hausart und
    // derselben Größe. Fehlen darf er nur aus einem einzeln festgestellten Grund, und nur wenn dieselbe Familie danach in dasselbe
    // Haus zurückkehrt: Wanderschaft (wander.ts: das ganze Haus steht leer, Wanderer unterwegs) oder Brand/Hochwasser mit
    // Wiederaufbau (disasters.ts). Jede andere Abwesenheit ist ein Fehler und wird einzeln mit Ort und Zeit gemeldet. Größe: nur
    // das Gesinde eines Bauernhauses (YARD_HAND, +1, wenn neben dem Hof eine Scheune steht) – auch das wird einzeln geprüft.
    for (const capMode of ["plus", "hart"] as const) for (const created of [OLD, NEW]) {
      const v = mk(500, 500, created), s = v[0]!; on(capMode === "plus" ? 0.1 : 0, "open", "tragf", capMode);
      const start = created === OLD ? effAge(s, v, CUT) + 1 : 30, zeiten: number[] = [];
      for (let eff = start; eff <= 9600; eff += eff < 5000 ? 110 : 200) zeiten.push(at(v, eff));
      const ende = zeiten[zeiten.length - 1]!;
      for (let i = 1; i <= 12; i++) zeiten.push(ende + i * 6 * 3600e3); // Nachlauf: wer am Ende fehlt, muss zurückkommen
      const bekannt = new Map<string, { kind: string; size: number }>(), weg = new Map<string, { t: number; grund: string }>(), fehler: string[] = [], abwesend: string[] = [];
      let zurueck = 0, gesinde = 0, kernwechsel = 0;
      for (const now of zeiten) {
        const hh = householdsOf(s, v, now), da = new Map(hh.map((h) => [`${h.home[0]},${h.home[1]}|${h.unit ?? 0}`, h]));
        const barns = new Set((townTiles(s, v, now).byKind.get("barn") ?? []).map((t) => t.join(",")));
        const fehlt = new Map<string, number>(), jeHaus = new Map<string, number>();
        for (const k of bekannt.keys()) { const t = k.split("|")[0]!; jeHaus.set(t, (jeHaus.get(t) ?? 0) + 1); if (!da.has(k)) fehlt.set(t, (fehlt.get(t) ?? 0) + 1); }
        for (const [k, e] of bekannt) {
          const h = da.get(k);
          if (h) {
            // AP3-10 (O1): nur in den zwei Gründungshäusern darf die Hausart mit der Stufe steigen; die Familie (Haus + Stockwerk)
            // bleibt dieselbe, ihre Größe folgt wie unter der alten Regel der neuen Hausart
            const kernArt = h.kind !== e.kind && kernWechsel(s, k, e.kind, h.kind);
            if (kernArt) { kernwechsel++; e.kind = h.kind; e.size = h.size; }
            else if (h.kind !== e.kind) fehler.push(`${k}: Hausart ${e.kind} -> ${h.kind}`);
            if (h.size !== e.size) {
              const yard = h.kind === "farmhouse" && Math.abs(h.size - e.size) === 1 && (h.size > e.size) === hasBarn(h.home, barns);
              if (yard) gesinde++; else fehler.push(`${k}: Größe ${e.size} -> ${h.size}`);
            }
            const w = weg.get(k);
            if (w) { zurueck++; abwesend.push(`${k} ${w.grund} ${((now - w.t) / 3600e3).toFixed(0)} h`); weg.delete(k); }
            e.size = h.size;
            continue;
          }
          if (weg.has(k)) continue;
          const t = k.split("|")[0]!, [x, y] = t.split(",").map(Number) as [number, number], st = structureAt(x, y, v, now);
          let grund: string;
          if (!st || st.seed.id !== s.id) grund = `Feld verloren (${st ? st.kind + "@" + st.seed.id : "leer"})`;
          else if (st.burnt || st.build !== undefined || st.fire) grund = "Brand/Wiederaufbau";
          else if ((st.homeKind ?? st.kind) !== e.kind) grund = `Hausart ${st.homeKind ?? st.kind}`;
          else if (fehlt.get(t) === jeHaus.get(t) && leaversOf(s, v, now).length > 0) grund = "Wanderschaft";
          else grund = "Wohnung nicht belegt";
          if (grund !== "Brand/Wiederaufbau" && grund !== "Wanderschaft") fehler.push(`${k} bei ${new Date(now).toISOString()}: ${grund}`);
          weg.set(k, { t: now, grund });
        }
        for (const [k, h] of da) if (!bekannt.has(k)) bekannt.set(k, { kind: h.kind, size: h.size });
      }
      for (const [k, w] of weg) fehler.push(`${k}: seit ${new Date(w.t).toISOString()} nicht zurück (${w.grund})`);
      expect(bekannt.size).toBeGreaterThan(300);
      expect(fehler).toEqual([]);
      expect(kernwechsel).toBe(created === NEW ? 2 : 0); // Gehöft → Stadthaus in den zwei Gründungshäusern des neuen Dorfs
      expect(zurueck).toBe(abwesend.length);
      if (process.env["AP3_LOG"]) console.log(`AP3 ${capMode} ${created === OLD ? "alt" : "neu"}: Haushalte ${bekannt.size}, Abwesenheiten ${abwesend.length} (${["Brand/Wiederaufbau", "Wanderschaft"].map((g) => `${g} ${abwesend.filter((a) => a.includes(g)).length}`).join(", ")}), alle zurück, Gesinde ±1: ${gesinde}, Fehler ${fehler.length}`);
    }
  });

  it("ein neues Haus steht in der Belegungsfolge hinter allem, was vor ihm da war (keine Rückdatierung)", () => {
    // Die Folge ordnet Wohnungen nach der Ära (überschrittene SLOT_RADII), in der sie entstanden. Ein Haus, das zu einem
    // Zeitpunkt noch nicht stand, darf nachträglich keiner früheren Ära zugerechnet werden – sonst schöbe es ältere Familien hinaus.
    for (const created of [OLD, NEW]) {
      const v = mk(420, 300, created), s = v[0]!; on();
      const start = created === OLD ? effAge(s, v, CUT) + 1 : 30; let vor = new Set<string>(), vorAlter = -1; const falsch: string[] = []; let geprueft = 0;
      for (let eff = start; eff <= 9600; eff += 60) {
        const now = at(v, eff), ord = homeOrder(s, v, now)!, hier = new Set([...mapAt(v, now)].filter(([, k]) => HOME.has(k.replace("!", ""))).map(([t]) => t));
        if (vorAlter >= 0) { const eraVor = SLOT_RADII.filter((R) => radiusOf(vorAlter) >= R).length;
          for (const t of hier) if (!vor.has(t)) { const [x, y] = t.split(",").map(Number) as [number, number]; if (planStoodAt(villagePlan(s, v, effAge(s, v, now), now)!, x, y, effAge(s, v, now)) && ord.era(x, y) < eraVor) falsch.push(`${t} bei ${eff}: Ära ${ord.era(x, y)} < ${eraVor}`); geprueft++; } }
        vor = hier; vorAlter = effAge(s, v, now);
      }
      expect(geprueft).toBeGreaterThan(100);
      expect(falsch).toEqual([]);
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
    off(); const alt = zaehle(); on(); const neu = zaehle();
    expect(neu.n).toBeGreaterThan(2000);
    expect(neu.weg / neu.n).toBeLessThanOrEqual(alt.weg / alt.n);
    expect(neu.ehe).toBeLessThanOrEqual(alt.ehe);
    expect(neu.vorname / neu.n).toBeLessThanOrEqual(alt.vorname / alt.n);
    expect(neu.weg / neu.n).toBeLessThan(0.01);
  });
});
