import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { canPlaceSpecial, MAP, planStoodAt, effAge, structureAt, radiusOf, villagePlan, planDemandCfg, clearPlanCaches, PLAN_DEMAND_SINCE, type Seed } from "./world";
import { clearRosterCache, householdsOf } from "./households";
import { setRealm } from "./time";

// AP3-11 (E6) – eine spätere Platzbelegung verändert die Wege davor nicht. Unter dem Plan verankern gekaufte, umgesetzte
// und Gemeindebau-Plätze die Dorfwege (keptPaths); das gilt erst ab ihrem eigenen Zeitpunkt und, bei Umsetzung, nur bis dahin.
// Stichtag dieser Tests ist ein Testwert; in der Produktion bleibt er deaktiviert.
const HOME = new Set(["hut", "farmhouse", "cottage", "handwerker", "townhouse", "townhouse2", "fachwerk", "steinhaus", "patrician", "villa", "tenement", "suburb"]);
const WEG = /^(path|street|avenue)!?$/;
const CUT = Date.UTC(2027, 5, 1), NEW = CUT + 864e5, DAY = 864e5;
const ITEMS = ["fisher", "hunter", "granary", "markethall", "herbs", "healer", "library"];
const NEUTRAL = ["backhaus", "herberge", "badestube", "school", "bigstore", "millrow", "stonemason", "hammerworks"];
const mk = (x: number, y: number, c: number, id = "v500", items = ITEMS): Seed => ({ id, name: "a", owner: "a", x, y, hue: 0, created_at: new Date(c).toISOString(), user_id: "u" + id, bought: items.map((item, i) => ({ item, at: c + (i + 1) * 3600e3 })) });
const on = () => { planDemandCfg.since = CUT; planDemandCfg.buffer = 0; planDemandCfg.inner = "open"; planDemandCfg.demand = "tragf"; planDemandCfg.capMode = "hart"; clearPlanCaches(); clearRosterCache(); };
const off = () => { planDemandCfg.since = PLAN_DEMAND_SINCE; clearPlanCaches(); clearRosterCache(); };
const kalt = () => { clearPlanCaches(); clearRosterCache(); };
const mapOf = (seeds: Seed[], i: number, now: number) => { const s = seeds[i]!, R = Math.ceil(radiusOf(effAge(s, seeds, now))) + 3, m = new Map<string, string>(); for (let y = s.y - R; y <= s.y + R; y++) for (let x = s.x - R; x <= s.x + R; x++) { const st = structureAt(x, y, seeds, now); if (st && st.seed.id === s.id) m.set(`${x},${y}`, (st.homeKind ?? st.kind) + (st.build !== undefined && st.build < 1 ? "!" : "")); } return m; };
const ser = (m: Map<string, string>) => JSON.stringify([...m].sort());
const diff = (a: Map<string, string>, b: Map<string, string>) => { const o: string[] = []; for (const k of new Set([...a.keys(), ...b.keys()])) if (a.get(k) !== b.get(k)) o.push(`${k}:${a.get(k)}->${b.get(k)}`); return o; };
const wegDiff = (a: Map<string, string>, b: Map<string, string>) => diff(a, b).filter((d) => { const [, v] = d.split(":"); const [p, q] = v!.split("->"); return WEG.test(p ?? "") || WEG.test(q ?? ""); });
/** Unbebaute Bauplätze (bei t1 frei, ohne Kauf bei t2 bebaut), auf die ein Gebäude gesetzt werden darf. */
const freiePlaetze = (seeds: Seed[], i: number, t1: number, t2: number) => {
  const s = seeds[i]!, a1 = effAge(s, seeds, t1), a2 = effAge(s, seeds, t2), p1 = villagePlan(s, seeds, a1, t1)!, p2 = villagePlan(s, seeds, a2, t2)!, out: [number, number][] = [];
  for (const [k, e] of p1.tab.lots) { const x = k % MAP, y = Math.floor(k / MAP); if (e.kind && HOME.has(e.kind) && e.cross === Infinity && !planStoodAt(p1, x, y, a1) && planStoodAt(p2, x, y, a2) && canPlaceSpecial("backhaus", x, y, s, seeds, t1) === null) out.push([x, y]); }
  return out;
};
const verteilt = <T,>(a: T[], n: number) => Array.from({ length: Math.min(n, a.length) }, (_, i) => a[Math.floor((i * a.length) / Math.min(n, a.length))]!);
const mitKauf = (base: Seed, cs: [number, number][], at0: number): Seed => ({ ...base, bought: [...base.bought!, ...cs.map((c, i) => ({ item: NEUTRAL[i]!, at: at0, x: c[0], y: c[1] }))] });
// Szenen aus AP3-10 E6 (dort bis zu 5 Wegfelder vor dem Kauf verändert) und frühe Szenen
const SZ = [[30, 60], [300, 360], [330, 400], [400, 460]] as const;
const VOR = [-30 * DAY, -2 * DAY, -3600e3, -1], NACH = [0, 3600e3, 2 * DAY, 30 * DAY];

beforeAll(() => { setRealm("europe"); });
afterAll(off);

describe("AP3-11 E6: Wege nach dem Zeitpunkt einer Platzbelegung", () => {
  it("vor einem späteren Kauf ist die ganze Karte (Wege eingeschlossen) wie ohne den Kauf – bis 1 ms davor", () => {
    let vergleiche = 0;
    for (const [d1, d2] of SZ) {
      on(); const base = mk(500, 500, NEW), t1 = NEW + d1 * DAY, pick = verteilt(freiePlaetze([base], 0, t1, NEW + d2 * DAY), 8); expect(pick.length).toBeGreaterThanOrEqual(6);
      const v = [mitKauf(base, pick, t1)];
      for (const dt of VOR) { kalt(); const ohne = mapOf([base], 0, t1 + dt); kalt(); expect(diff(ohne, mapOf(v, 0, t1 + dt)), `Tag ${d1} ${dt}`).toEqual([]); vergleiche++; }
    }
    expect(vergleiche).toBe(16);
  });

  it("zum Kaufzeitpunkt und danach wirkt der Kauf: das Gebäude steht, und Wege zu ihm bleiben erhalten", () => {
    let wirkt = 0;
    for (const [d1, d2] of SZ) {
      on(); const base = mk(500, 500, NEW), t1 = NEW + d1 * DAY, pick = verteilt(freiePlaetze([base], 0, t1, NEW + d2 * DAY), 8), v = [mitKauf(base, pick, t1)];
      for (const dt of NACH) {
        kalt(); const ohne = mapOf([base], 0, t1 + dt); kalt(); const mit = mapOf(v, 0, t1 + dt);
        for (const [x, y] of pick) expect(mit.get(`${x},${y}`)?.replace("!", ""), `${x},${y} bei +${dt}`).toBe(structureAt(x, y, v, t1 + dt)!.kind);
        const w = wegDiff(ohne, mit); wirkt += w.length;
        // eine Wegänderung nach dem Kauf liegt nahe an einem gekauften Platz (der Weg führt zu ihm)
        for (const d of w) { const [x, y] = d.split(":")[0]!.split(",").map(Number) as [number, number]; expect(Math.min(...pick.map(([a, b]) => Math.hypot(a - x, b - y))), d).toBeLessThanOrEqual(12); }
      }
      // exakt zum Kaufzeitpunkt steht dasselbe wie eine Stunde später, soweit Wege betroffen sind
      kalt(); const t0 = mapOf(v, 0, t1); kalt(); expect(wegDiff(t0, mapOf(v, 0, t1 + 3600e3))).toEqual([]);
    }
    expect(wirkt).toBeGreaterThan(0); // sonst prüfte der Test nichts: der Kauf verändert Wege, aber erst ab seinem Zeitpunkt
  });

  it("Kauf durch ein Nachbardorf: die Karte des betroffenen Dorfs ist bis zum Kauf unverändert", () => {
    on(); const a = mk(500, 500, NEW, "A"), b0 = mk(532, 500, NEW, "B", ITEMS.filter((i) => i !== "fisher")), t1 = NEW + 300 * DAY, v0 = [a, b0];
    const frei = freiePlaetze(v0, 0, t1, NEW + 380 * DAY).filter(([x, y]) => canPlaceSpecial("fisher", x, y, b0, v0, t1) === null); expect(frei.length).toBeGreaterThan(0);
    const [x, y] = frei[0]!, v = [a, { ...b0, bought: [...b0.bought!, { item: "fisher", at: t1, x, y }] }];
    for (const dt of VOR) for (const i of [0, 1]) { kalt(); const ohne = mapOf(v0, i, t1 + dt); kalt(); expect(diff(ohne, mapOf(v, i, t1 + dt))).toEqual([]); }
    expect(structureAt(x, y, v, t1)!.seed.id).toBe("B");
  });

  it("rückwirkend eingetragener Kauf, warmer und kalter Zwischenspeicher, beide Ladefolgen: dieselbe Karte", () => {
    on(); const a = mk(500, 500, NEW, "A"), b = mk(536, 504, NEW + 20 * DAY, "B"), t1 = NEW + 330 * DAY, now = NEW + 420 * DAY;
    const pick = verteilt(freiePlaetze([a, b], 0, t1, now), 6), a2 = mitKauf(a, pick, t1);
    // „Client“: zuerst der Stand ohne die Zeile, mehrere Zeitpunkte gerechnet; dann trifft die Zeile ein, ihr Zeitpunkt liegt zurück
    const v1 = [a, b]; for (const d of [300, 340, 400]) { mapOf(v1, 0, NEW + d * DAY); householdsOf(a, v1, NEW + d * DAY); }
    const v2 = [a2, b], zeiten = [t1 - 3600e3, t1, now];
    const warm = zeiten.map((t) => ser(mapOf(v2, 0, t)) + JSON.stringify(householdsOf(a2, v2, t).length));
    kalt(); const server = zeiten.map((t) => ser(mapOf(v2, 0, t)) + JSON.stringify(householdsOf(a2, v2, t).length));
    kalt(); const rueck = zeiten.map((t) => ser(mapOf([b, a2], 1, t)) + JSON.stringify(householdsOf(a2, [b, a2], t).length));
    expect(warm).toEqual(server); expect(rueck).toEqual(server);
    // und vor dem (rückwirkenden) Kaufzeitpunkt ist die Karte wie ohne den Kauf
    kalt(); expect(ser(mapOf(v2, 0, t1 - 1))).toBe(ser(mapOf(v1, 0, t1 - 1)));
  });

  it("zwei Käufe in derselben Minute: der spätere wirkt nicht auf den Augenblick zwischen beiden", () => {
    on(); const base = mk(500, 500, NEW), t1 = NEW + 400 * DAY, pick = verteilt(freiePlaetze([base], 0, t1, NEW + 460 * DAY), 8);
    const v1 = [mitKauf(base, pick.slice(0, 4), t1)], v2 = [{ ...v1[0]!, bought: [...v1[0]!.bought!, ...pick.slice(4).map((c, i) => ({ item: NEUTRAL[4 + i]!, at: t1 + 30e3, x: c[0], y: c[1] }))] }];
    kalt(); const nur1 = mapOf(v1, 0, t1 + 10e3); kalt(); expect(diff(nur1, mapOf(v2, 0, t1 + 10e3))).toEqual([]);
  });

  it("umgesetztes Gebäude: vor dem Kauf wie ohne, bis zur Umsetzung wie ohne Umsetzung, das Ziel wirkt erst ab der Umsetzung", () => {
    let gesamt = 0;
    for (const [d1, dm] of [[300, 330], [400, 430]] as const) {
      on(); const base = mk(500, 500, NEW), t1 = NEW + d1 * DAY, tm = NEW + dm * DAY, frei = freiePlaetze([base], 0, t1, NEW + (dm + 60) * DAY); expect(frei.length).toBeGreaterThan(4);
      const von = frei[0]!, nach = frei.find(([x, y]) => Math.hypot(x - von[0], y - von[1]) > 4)!;
      const nurKauf = mitKauf(base, [von], t1), mitUmzug = { ...nurKauf, moves: [{ item: "backhaus", x: nach[0], y: nach[1], at: tm }] } as Seed;
      for (const t of [t1 - 3600e3, t1 - 1]) { kalt(); const o = mapOf([base], 0, t); kalt(); expect(diff(o, mapOf([mitUmzug], 0, t))).toEqual([]); gesamt++; }
      for (const t of [t1, t1 + DAY, tm - 3600e3, tm - 1]) { kalt(); const o = mapOf([nurKauf], 0, t); kalt(); expect(diff(o, mapOf([mitUmzug], 0, t)), `${(t - NEW) / DAY}`).toEqual([]); gesamt++; }
      kalt(); expect(structureAt(nach[0], nach[1], [mitUmzug], tm)!.kind).toBe("backhaus");
    }
    expect(gesamt).toBe(12);
  });

  it("mit ausgeschaltetem Stichtag ändert sich nichts (keptPaths ohne Plan unverändert)", () => {
    const base = mk(500, 500, NEW), t1 = NEW + 330 * DAY; on(); const pick = verteilt(freiePlaetze([base], 0, t1, NEW + 400 * DAY), 6); const v = [mitKauf(base, pick, t1)];
    off(); const vor = ser(mapOf(v, 0, t1 - DAY)), nach = ser(mapOf(v, 0, t1 + DAY)); kalt();
    expect(ser(mapOf(v, 0, t1 - DAY))).toBe(vor); expect(ser(mapOf(v, 0, t1 + DAY))).toBe(nach);
  });
});
