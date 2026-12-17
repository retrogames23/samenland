import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { canPlaceSpecial, twinSites, twinSince, links, townDist, MAP, planStoodAt, planLostAt, tieWins, isCoreHome, effAge, structureAt, radiusOf, villagePlan, planDemand, planDemandCfg, clearPlanCaches, PLAN_DEMAND_SINCE, STAGES, type Seed } from "./world";
import { householdsOf, clearRosterCache, townTiles, foodCapacity } from "./households";
import { setRealm } from "./time";
import { appendFileSync } from "node:fs";

// AP3-10 – Korrekturen nach dem Audit AP3-8 und dem Plan AP3-9: E4 (Tragfähigkeits-Merker), O1 (Gründungshäuser),
// E1/E3 (verlorene Wohnplätze), O2 (altersneutrale Mittellinie). Stichtag dieser Tests ist ein Testwert; in der
// Produktion bleibt er deaktiviert (PLAN_DEMAND_SINCE = PLAN_DEMAND_OFF).
const HOME = new Set(["hut", "farmhouse", "cottage", "handwerker", "townhouse", "townhouse2", "fachwerk", "steinhaus", "patrician", "villa", "tenement", "suburb"]);
const CUT = Date.UTC(2027, 5, 1), OLD = Date.UTC(2026, 8, 1), NEW = CUT + 864e5, DAY = 864e5;
const ITEMS = ["fisher", "hunter", "granary", "markethall", "herbs", "healer", "library"];
// Gebäude mit Bauplatz, die die Tragfähigkeit nicht verändern (so bleibt der Bedarf mit und ohne Kauf gleich)
const NEUTRAL = ["backhaus", "herberge", "badestube", "school", "bigstore", "millrow", "stonemason", "hammerworks"];
const mk = (x: number, y: number, created: number, id = `v${x}`, items = ITEMS): Seed => ({ id, name: "a", owner: "a", x, y, hue: 0, created_at: new Date(created).toISOString(), user_id: "u" + id, bought: items.map((item, i) => ({ item, at: created + (i + 1) * 3600e3 })) });
const on = () => { planDemandCfg.since = CUT; planDemandCfg.buffer = 0; planDemandCfg.inner = "open"; planDemandCfg.demand = "tragf"; planDemandCfg.capMode = "hart"; clearPlanCaches(); clearRosterCache(); };
const off = () => { planDemandCfg.since = PLAN_DEMAND_SINCE; planDemandCfg.buffer = 0; planDemandCfg.inner = "open"; planDemandCfg.demand = "tragf"; planDemandCfg.capMode = "hart"; clearPlanCaches(); clearRosterCache(); };
const kalt = () => { clearPlanCaches(); clearRosterCache(); };
const at = (seeds: Seed[], eff: number, i = 0) => { let lo = Date.parse(seeds[i]!.created_at), hi = lo + 5e11; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (effAge(seeds[i]!, seeds, m) < eff) lo = m; else hi = m; } return Math.round(hi); };
const mapOf = (seeds: Seed[], i: number, now: number) => {
  const s = seeds[i]!, R = Math.ceil(radiusOf(effAge(s, seeds, now))) + 3, m = new Map<string, string>();
  for (let y = s.y - R; y <= s.y + R; y++) for (let x = s.x - R; x <= s.x + R; x++) { const st = structureAt(x, y, seeds, now); if (st && st.seed.id === s.id) m.set(`${x},${y}`, (st.homeKind ?? st.kind) + (st.build !== undefined && st.build < 1 ? "!" : "")); }
  return m;
};
const ser = (m: Map<string, string>) => JSON.stringify([...m].sort());
// AP3-11: seit der E6-Korrektur (keptPaths nach Kaufzeitpunkt) wird vor einem Kauf wieder die ganze Karte verglichen,
// Wege eingeschlossen (in AP3-10 nur Häuser).
const serHaus = ser;
const hhOf = (seeds: Seed[], i: number, now: number) => householdsOf(seeds[i]!, seeds, now).map((h) => `${h.home[0]},${h.home[1]}|${h.unit ?? 0}|${h.kind}|${h.size}`);
const homesOf = (seeds: Seed[], i: number, now: number) => { const tt = townTiles(seeds[i]!, seeds, now); return [...HOME].reduce((n, k) => n + (tt.byKind.get(k as never)?.length ?? 0), 0); };
const planOf = (seeds: Seed[], i: number, now: number) => villagePlan(seeds[i]!, seeds, effAge(seeds[i]!, seeds, now), now)!;
/** Jede Wohnung, die der Plan als geliefert zählt, steht auf der Karte als Wohnhaus dieses Dorfs (E1/E3). */
const zaehlungGegenKarte = (seeds: Seed[], i: number, now: number) => {
  const s = seeds[i]!, age = effAge(s, seeds, now), pl = villagePlan(s, seeds, age, now)!, falsch: string[] = []; let gezaehlt = 0;
  const check = (k: number, kind: string | null) => {
    if (!kind || !HOME.has(kind)) return; const x = k % MAP, y = Math.floor(k / MAP); if (!planStoodAt(pl, x, y, age)) return; gezaehlt++;
    const st = structureAt(x, y, seeds, now); if (!st || st.seed.id !== s.id || (st.homeKind ?? st.kind) !== kind) falsch.push(`${x},${y}: gezählt ${kind}, Karte ${st ? `${st.kind}@${st.seed.id}` : "leer"}`);
  };
  for (const [k, kind] of pl.tab.old) check(k, kind); for (const [k, e] of pl.tab.lots) check(k, e.kind);
  return { falsch, gezaehlt };
};
/** Familien (Haus + Stockwerk) von `vorher`, die `nachher` fehlen, ohne dass ihr Haus brennt oder wieder aufgebaut wird. */
const verdraengt = (seeds: Seed[], i: number, vorher: string[], now: number) => {
  const da = new Set(householdsOf(seeds[i]!, seeds, now).map((h) => `${h.home[0]},${h.home[1]}|${h.unit ?? 0}`)), out: string[] = [];
  for (const k of vorher) { if (da.has(k)) continue; const [x, y] = k.split("|")[0]!.split(",").map(Number) as [number, number], st = structureAt(x, y, seeds, now); if (st && st.seed.id === seeds[i]!.id && (st.burnt || st.build !== undefined || st.fire)) continue; out.push(k); }
  return out;
};
const famKeys = (seeds: Seed[], i: number, now: number) => householdsOf(seeds[i]!, seeds, now).map((h) => `${h.home[0]},${h.home[1]}|${h.unit ?? 0}`);
/** Bauplätze von Dorf i, die bei t1 noch unbebaut und bei t2 bebaut wären (ohne Kauf) und auf die `item` gesetzt werden darf. */
const freiePlaetze = (seeds: Seed[], i: number, t1: number, t2: number, item = "backhaus") => {
  const s = seeds[i]!, a1 = effAge(s, seeds, t1), a2 = effAge(s, seeds, t2), p1 = villagePlan(s, seeds, a1, t1)!, p2 = villagePlan(s, seeds, a2, t2)!, out: [number, number][] = [];
  for (const [k, e] of p1.tab.lots) { const x = k % MAP, y = Math.floor(k / MAP); if (e.kind && HOME.has(e.kind) && e.cross === Infinity && !planStoodAt(p1, x, y, a1) && planStoodAt(p2, x, y, a2) && canPlaceSpecial(item, x, y, s, seeds, t1) === null) out.push([x, y]); }
  return out;
};
const verteilt = <T,>(a: T[], n: number) => Array.from({ length: Math.min(n, a.length) }, (_, i) => a[Math.floor((i * a.length) / Math.min(n, a.length))]!);

beforeAll(() => { setRealm("europe"); });
afterAll(off);

describe("AP3-10 E4: Tragfähigkeits-Merker folgt den Käufen", () => {
  it("ein nachträglich eingetragener Kauf mit früherem Zeitpunkt zählt warm wie kalt", () => {
    on();
    const base = mk(500, 500, NEW, "R", ["fisher"]), now = NEW + 200 * DAY, v1 = [base];
    const p1 = planOf(v1, 0, now); expect(p1.capT.length).toBeGreaterThanOrEqual(2); householdsOf(base, v1, now); mapOf(v1, 0, now);
    // dieselben Zeilen kommen später an, tragen aber frühere Zeitpunkte (Tag 2–5)
    const extra: Seed = { ...base, bought: [...base.bought!, ...["hunter", "granary", "markethall", "herbs"].map((item, i) => ({ item, at: NEW + (2 + i) * DAY }))] }, v2 = [extra];
    const warm = { capT: planOf(v2, 0, now).capT.slice(), hh: hhOf(v2, 0, now), map: ser(mapOf(v2, 0, now)) };
    kalt();
    const cold = { capT: planOf(v2, 0, now).capT.slice(), hh: hhOf(v2, 0, now), map: ser(mapOf(v2, 0, now)) };
    expect(warm.capT).toEqual(cold.capT);
    expect(warm.capT).not.toEqual(p1.capT); // die Käufe wirken auf die Tragfähigkeit der Vergangenheit
    expect(warm.hh).toEqual(cold.hh);
    expect(warm.map).toBe(cold.map);
  });

  it("gleiches Ergebnis unabhängig von der Ladefolge (Client warm, Server kalt; Dorfliste in beiden Reihenfolgen)", () => {
    on();
    const a = mk(500, 500, NEW, "A", ["fisher"]), b = mk(536, 500, NEW + 20 * DAY, "B"), now = NEW + 160 * DAY;
    const a2: Seed = { ...a, bought: [...a.bought!, { item: "granary", at: NEW + 3 * DAY }, { item: "hunter", at: NEW + 4 * DAY }] };
    // „Client“: erst der alte Stand, dann die nachgetragenen Zeilen, mehrere Zeitpunkte, alles im warmen Zustand
    const v1 = [a, b]; for (const d of [40, 100, 160]) { mapOf(v1, 0, NEW + d * DAY); hhOf(v1, 0, NEW + d * DAY); hhOf(v1, 1, NEW + d * DAY); }
    const v2 = [a2, b], client = [0, 1].map((i) => ({ capT: planOf(v2, i, now).capT.slice(), hh: hhOf(v2, i, now), map: ser(mapOf(v2, i, now)) }));
    // „Server“: frischer Prozess, sieht nur den Endstand
    kalt();
    const server = [0, 1].map((i) => ({ capT: planOf(v2, i, now).capT.slice(), hh: hhOf(v2, i, now), map: ser(mapOf(v2, i, now)) }));
    expect(client).toEqual(server);
    // dieselbe Welt mit umgekehrter Dorfliste
    kalt();
    const w2 = [b, a2], rev = [1, 0].map((i) => ({ capT: planOf(w2, i, now).capT.slice(), hh: hhOf(w2, i, now), map: ser(mapOf(w2, i, now)) }));
    expect(rev).toEqual(server);
  });

  it("die Abfrage eines Dorfs allein liest nicht die Werte der ganzen Welt (und umgekehrt)", () => {
    on();
    const a = mk(500, 500, NEW, "A"), b = mk(536, 500, NEW, "B"), now = NEW + 150 * DAY, v = [a, b], solo = [a];
    const s1 = planOf(solo, 0, now).capT.slice(), w1 = planOf(v, 0, now).capT.slice();
    kalt(); const w2 = planOf(v, 0, now).capT.slice(); kalt(); const s2 = planOf(solo, 0, now).capT.slice();
    expect(s1).toEqual(s2); expect(w1).toEqual(w2);
  });
});

describe("AP3-10 O1: Gründungshäuser wachsen mit der Stufe", () => {
  const KERN = [[1, 0], [0, 1]] as const;
  const kerne = (v: Seed[], now: number) => KERN.map(([dx, dy]) => { const st = structureAt(v[0]!.x + dx, v[0]!.y + dy, v, now); return st ? (st.homeKind ?? st.kind).toString() : "-"; });
  // alt: am Stichtag schon Stadthaus · jung: am Stichtag Gehöft, unter 1.420 h · mittel: am Stichtag zwischen 1.420 h und 2.160 h · neu: nach dem Stichtag gegründet
  const SZENEN: [string, number][] = [["alt", OLD], ["jung", CUT - 20 * DAY], ["mittel", CUT - 200 * DAY], ["neu", NEW]];

  it("alte und neue Dörfer: die Hausart der beiden Gründungshäuser ist mit Plan dieselbe wie ohne (Hütte → Gehöft → Stadthaus)", () => {
    for (const [name, created] of SZENEN) {
      const v = [mk(500, 500, created, "H")], base = Math.max(created, CUT) + 3600e3, zeiten = [0.2, 2, 10, 40, 120, 260, 400, 640].map((d) => base + d * DAY);
      off(); const ohne = zeiten.map((t) => kerne(v, t));
      on(); const mit = zeiten.map((t) => kerne(v, t));
      expect(mit, name).toEqual(ohne);
      expect(new Set(mit.flat()).has("townhouse"), name).toBe(true);
    }
    on(); const neu = [mk(500, 500, NEW, "H")];
    expect(kerne(neu, at(neu, 3))).toEqual(["hut", "hut"]); // die zweite Hütte entsteht nach 2 h (forSeed, unverändert)
    expect(kerne(neu, at(neu, STAGES[1]!.from + 5))).toEqual(["farmhouse", "farmhouse"]);
    expect(kerne(neu, at(neu, STAGES[3]!.from + 5))).toEqual(["townhouse", "townhouse"]);
  });

  it("reguläre Bauplätze behalten ihre Hausart: außerhalb der zwei Gründungsfelder wechselt kein Haus die Art", () => {
    for (const [name, created] of SZENEN) {
      on(); const v = [mk(500, 500, created, "H")], s = v[0]!, start = Math.max(3, effAge(s, v, Math.max(created, CUT)) + 1);
      let vor = mapOf(v, 0, at(v, start)); const anders: string[] = []; let kern = 0, haeuser = 0;
      for (let eff = start + 150; eff <= 5200; eff += 150) {
        const m = mapOf(v, 0, at(v, eff));
        for (const [k, kind] of vor) { if (!HOME.has(kind)) continue; const now = (m.get(k) ?? "").replace("!", ""); if (now === kind) continue; const [x, y] = k.split(",").map(Number) as [number, number]; if (isCoreHome(s, x, y)) kern++; else anders.push(`${name} ${k} bei ${eff}: ${kind} -> ${m.get(k)}`); }
        vor = new Map([...m].map(([k, kind]) => [k, kind.replace("!", "")])); haeuser = [...vor.values()].filter((k) => HOME.has(k)).length;
      }
      expect(anders).toEqual([]);
      expect(haeuser, name).toBeGreaterThan(150);
      expect(kern, name).toBe(name === "alt" ? 0 : name === "neu" ? 4 : 2);
    }
  });

  it("die Familien der Gründungshäuser bleiben beim Artwechsel, und die zweite Wohnung des Stadthauses verdrängt niemanden", () => {
    // Dicht um die Stufe 3 (2.160 h) abgetastet, einmal mit reichlicher und einmal mit knapper Tragfähigkeit (harte Obergrenze
    // erreicht: jede zusätzliche Wohnung an falscher Stelle würde eine Familie hinausschieben).
    const T3 = STAGES[3]!.from; let knapp = 0;
    for (const [name, created] of SZENEN.filter(([n]) => n !== "alt")) for (const items of [ITEMS, ["fisher"], []]) {
      on(); const v = [mk(500, 500, created, "H", items)], s = v[0]!, start = Math.max(40, effAge(s, v, Math.max(created, CUT)) + 2);
      const effs: number[] = []; for (let e = start; e < T3 - 60; e += 240) effs.push(e); for (let e = T3 - 60; e <= T3 + 80; e += 4) effs.push(e); for (let e = T3 + 200; e <= 3600; e += 200) effs.push(e);
      let vor: string[] = [], zweite = false; const fehler: string[] = [];
      for (const eff of effs) {
        const now = at(v, eff), hh = householdsOf(s, v, now), keys = hh.map((h) => `${h.home[0]},${h.home[1]}|${h.unit ?? 0}`);
        for (const k of verdraengt(v, 0, vor, now)) fehler.push(`${name}/${items.length} bei ${eff}: ${k} fehlt`);
        for (const [dx, dy] of KERN) { const t = `${s.x + dx},${s.y + dy}`; if (!keys.includes(`${t}|0`)) { const st = structureAt(s.x + dx, s.y + dy, v, now); if (!(st && (st.burnt || st.build !== undefined || st.fire))) fehler.push(`${name}/${items.length} bei ${eff}: Kernfamilie ${t} fehlt`); } if (keys.includes(`${t}|1`)) zweite = true; }
        if (eff > T3 - 60 && eff < T3 + 80 && hh.length >= foodCapacity(s, townTiles(s, v, now).byKind, now, radiusOf(effAge(s, v, now)))) knapp++;
        vor = keys;
      }
      expect(fehler).toEqual([]);
      if (items.length === ITEMS.length) expect(zweite, name).toBe(true); // bei reichlicher Tragfähigkeit zieht die zweite Familie ein
    }
    expect(knapp).toBeGreaterThan(20); // die Obergrenze war um den Stufenwechsel tatsächlich erreicht
  });
});

describe("AP3-10 E1/E3: verlorene Wohnplätze zählen nicht als geliefert", () => {
  // Zwei Phasen (gemessen, siehe Bericht): bis etwa Tag 260 baut das Musterdorf jeden Wohnplatz, den sein Radius
  // bereitstellt (angebotsbegrenzt) – Ersatz ist dort ohne neues Bauland nicht möglich. Ab etwa Tag 300 bleibt Bauland
  // übrig (bedarfsbegrenzt), dort muss Ersatz entstehen.
  const FRUEH = [[30, 60], [60, 120], [100, 150]] as const, SPAET = [[300, 360], [330, 400], [400, 460]] as const;
  const mitKauf = (base: Seed, cs: [number, number][], at0: number, items = NEUTRAL): Seed => ({ ...base, bought: [...base.bought!, ...cs.map((c, i) => ({ item: items[i]!, at: at0, x: c[0], y: c[1] }))] });

  it("P1c, bedarfsbegrenzt: Käufe auf noch ungebauten Bauplätzen – Ersatz entsteht, Haushalte wie ohne Kauf, nichts vor dem Kauf ändert sich", () => {
    for (const [d1, d2] of SPAET) {
      on(); const base = mk(500, 500, NEW), t1 = NEW + d1 * DAY, t2 = NEW + d2 * DAY, v0 = [base];
      const pick = verteilt(freiePlaetze(v0, 0, t1, t2), 8); expect(pick.length).toBeGreaterThanOrEqual(6);
      const ohne = { homes: homesOf(v0, 0, t2), hh: householdsOf(base, v0, t2).length, vorher: serHaus(mapOf(v0, 0, t1 - 3600e3)), hhVorher: hhOf(v0, 0, t1 - 3600e3) };
      kalt(); const v = [mitKauf(base, pick, t1)], s = v[0]!;
      const mit = { homes: homesOf(v, 0, t2), hh: householdsOf(s, v, t2).length, vorher: serHaus(mapOf(v, 0, t1 - 3600e3)), hhVorher: hhOf(v, 0, t1 - 3600e3) };
      expect(mit.hh).toBe(ohne.hh);            // kein Haushalt geht durch die Käufe verloren
      expect(mit.homes).toBeGreaterThanOrEqual(ohne.homes - 1); // Ersatzhäuser (ein Ersatz kann mehr Stockwerke haben als das überbaute Haus)
      expect(mit.vorher).toBe(ohne.vorher);    // keine Rückwirkung auf die Zeit vor dem Kauf
      expect(mit.hhVorher).toEqual(ohne.hhVorher);
      const pl = planOf(v, 0, t2), age1 = effAge(s, v, t1);
      for (const [x, y] of pick) { expect(planLostAt(pl, x, y)).toBeCloseTo(age1, 6); expect(planStoodAt(pl, x, y, pl.age)).toBe(false); }
      expect(zaehlungGegenKarte(v, 0, t2).falsch).toEqual([]);
    }
  });

  it("P1c, angebotsbegrenzt: ohne übriges Bauland verliert der Plan nicht mehr als die alte Regel und zählt nichts Verlorenes", () => {
    for (const [d1, d2] of FRUEH) {
      on(); const base = mk(500, 500, NEW), t1 = NEW + d1 * DAY, t2 = NEW + d2 * DAY, v0 = [base];
      const pick = verteilt(freiePlaetze(v0, 0, t1, t2), 8); expect(pick.length).toBeGreaterThanOrEqual(6); const v = [mitKauf(base, pick, t1)];
      const plan = { ohne: householdsOf(base, v0, t2).length, mit: householdsOf(v[0]!, v, t2).length, vorher: [serHaus(mapOf(v0, 0, t1 - 3600e3)), serHaus(mapOf(v, 0, t1 - 3600e3))] };
      expect(zaehlungGegenKarte(v, 0, t2).falsch).toEqual([]);
      for (const [x, y] of pick) expect(planLostAt(planOf(v, 0, t2), x, y)).toBeDefined();
      off(); const alt = { ohne: householdsOf(base, v0, t2).length, mit: householdsOf(v[0]!, v, t2).length };
      expect(plan.ohne - plan.mit).toBeLessThanOrEqual(alt.ohne - alt.mit);
      expect(plan.vorher[1]).toBe(plan.vorher[0]);
    }
  });

  it("Vergleich alte Regel gegen neue Regel (dieselben Käufe, beide Phasen)", () => {
    const zeilen: string[] = [];
    for (const [phase, SZ] of [["angebotsbegrenzt", FRUEH], ["bedarfsbegrenzt", SPAET]] as const) for (const [d1, d2] of SZ) {
      on(); const base = mk(500, 500, NEW), t1 = NEW + d1 * DAY, t2 = NEW + d2 * DAY, v0 = [base], pick = verteilt(freiePlaetze(v0, 0, t1, t2), 8), v = [mitKauf(base, pick, t1)];
      const plan = { ohne: [homesOf(v0, 0, t2), householdsOf(base, v0, t2).length], mit: [homesOf(v, 0, t2), householdsOf(v[0]!, v, t2).length] };
      off(); const alt = { ohne: [homesOf(v0, 0, t2), householdsOf(base, v0, t2).length], mit: [homesOf(v, 0, t2), householdsOf(v[0]!, v, t2).length] };
      zeilen.push(`${phase} Tag ${d1}->${d2}, ${pick.length} Käufe: alte Regel Häuser/Haushalte ${alt.ohne} -> ${alt.mit}; Plan ${plan.ohne} -> ${plan.mit}`);
      expect(plan.ohne[1]! - plan.mit[1]!).toBeLessThanOrEqual(alt.ohne[1]! - alt.mit[1]!); // nie mehr Verlust als heute
      if (phase === "bedarfsbegrenzt") expect(plan.mit[1]).toBe(plan.ohne[1]);
    }
    appendFileSync(process.env["AP310_LOG"] ?? "/dev/null", zeilen.join("\n") + "\n");
  });

  it("Ersatzbau ohne Familienverlust: jede Familie von vor dem Kauf bleibt in ihrem Haus", () => {
    for (const [d1, d2] of [...FRUEH, ...SPAET]) {
      on(); const base = mk(500, 500, NEW), t1 = NEW + d1 * DAY, t2 = NEW + d2 * DAY, pick = verteilt(freiePlaetze([base], 0, t1, t2), 8);
      kalt(); const v = [mitKauf(base, pick, t1)]; let vor = famKeys(v, 0, t1 - 3600e3); const fehler: string[] = []; expect(vor.length).toBeGreaterThan(30);
      for (let t = t1 + 3600e3; t <= t2 + 30 * DAY; t += 5 * DAY) { for (const k of verdraengt(v, 0, vor, t)) fehler.push(`Tag ${((t - NEW) / DAY).toFixed(0)}: ${k}`); vor = famKeys(v, 0, t); }
      expect(fehler).toEqual([]);
    }
  });

  it("Kauf eines Nachbardorfs auf einem ungebauten Bauplatz: das betroffene Dorf baut Ersatz", () => {
    on(); const a = mk(500, 500, NEW, "A"), b0 = mk(532, 500, NEW, "B", ITEMS.filter((i) => i !== "fisher")), t1 = NEW + 300 * DAY, t2 = NEW + 380 * DAY, v0 = [a, b0];
    // die Fischerhütte darf weit vor dem Dorf stehen – auch auf dem künftigen Bauplatz des Nachbarn
    const frei = freiePlaetze(v0, 0, t1, t2).filter(([x, y]) => canPlaceSpecial("fisher", x, y, b0, v0, t1) === null);
    expect(frei.length).toBeGreaterThan(0);
    const [x, y] = frei[0]!, ohne = { homes: homesOf(v0, 0, t2), hh: householdsOf(a, v0, t2).length, vorher: serHaus(mapOf(v0, 0, t1 - 3600e3)) };
    kalt(); const b: Seed = { ...b0, bought: [...b0.bought!, { item: "fisher", at: t1, x, y }] }, v = [a, b];
    expect(structureAt(x, y, v, t2)!.seed.id).toBe("B");
    expect(planLostAt(planOf(v, 0, t2), x, y)).toBeCloseTo(effAge(a, v, t1), 6);
    expect(homesOf(v, 0, t2)).toBeGreaterThanOrEqual(ohne.homes - 1);
    expect(householdsOf(a, v, t2).length).toBe(ohne.hh);
    expect(serHaus(mapOf(v, 0, t1 - 3600e3))).toBe(ohne.vorher);
    expect(zaehlungGegenKarte(v, 0, t2).falsch).toEqual([]);
  });

  it("umgesetztes Gebäude: der alte Platz bleibt für den Plan verloren, der neue wird es auch – kein Haus entsteht dort", () => {
    on(); const base = mk(500, 500, NEW), t1 = NEW + 300 * DAY, tm = NEW + 330 * DAY, t2 = NEW + 420 * DAY, v0 = [base];
    const frei = freiePlaetze(v0, 0, t1, t2); expect(frei.length).toBeGreaterThan(4);
    const von = frei[0]!, nach = frei.find(([x, y]) => Math.hypot(x - von[0], y - von[1]) > 3 && !planStoodAt(planOf(v0, 0, tm), x, y, effAge(base, v0, tm)))!; expect(nach).toBeDefined();
    const ohne = { homes: homesOf(v0, 0, t2), hh: householdsOf(base, v0, t2).length };
    kalt(); const s: Seed = { ...mitKauf(base, [von], t1, ["backhaus"]), moves: [{ item: "backhaus", x: nach[0], y: nach[1], at: tm }] } as Seed, v = [s];
    expect(structureAt(nach[0], nach[1], v, t2)!.kind).toBe("backhaus");
    const pl = planOf(v, 0, t2);
    expect(planLostAt(pl, von[0], von[1])).toBeCloseTo(effAge(s, v, t1), 6);
    expect(planLostAt(pl, nach[0], nach[1])).toBeCloseTo(effAge(s, v, tm), 6);
    for (let t = tm + DAY; t <= t2 + 200 * DAY; t += 25 * DAY) { const st = structureAt(von[0], von[1], v, t); expect(st ? HOME.has(st.homeKind ?? st.kind) : false).toBe(false); } // der geräumte Platz wird nie ein Haus
    expect(homesOf(v, 0, t2)).toBeGreaterThanOrEqual(ohne.homes - 1);
    expect(householdsOf(s, v, t2).length).toBe(ohne.hh);
    expect(zaehlungGegenKarte(v, 0, t2).falsch).toEqual([]);
  });

  it("Zwillingsplätze: was ein Zwillingsplatz auf Dauer einnimmt, zählt ab seinem Entstehen nicht mehr – ohne Rückwirkung", () => {
    let betroffen = 0;
    // Straße erst nach der Gründung beschlossen: die Plätze auf der Trasse sind schon angelegt, der Zwillingsplatz kommt später
    // Brunnen und Torplätze liegen auf der Straßenachse (nie ein Bauplatz); das gemeinsame Gebäude steht zwei Felder daneben –
    // dort lag vorher ein Bauplatz. Mehrere Abstände, damit es Bauland trifft.
    for (const [dist, dy] of [[30, 8], [34, 12], [30, 0]] as const) {
    on(); const road = NEW + 200 * DAY, work = NEW + 330 * DAY;
    const a: Seed = { ...mk(500, 500, NEW, "A"), roads: [{ target: "B", at: road }], works: [{ partner: "B", work: "hall", cost: 0, at: work }] } as Seed;
    const b: Seed = { ...mk(500 + dist, 500 + dy, NEW, "B"), works: [{ partner: "A", work: "hall", cost: 0, at: work }] } as Seed, v = [a, b], ohneStrasse = [mk(500, 500, NEW, "A"), b];
    const l = links(v).find((q) => (q.a.id === "A" && q.b.id === "B") || (q.a.id === "B" && q.b.id === "A"))!; expect(l).toBeDefined();
    const ts = twinSince(l, v)!; expect(ts).not.toBeNull();
    const spaet = Math.max(ts, work) + 120 * DAY, tw = twinSites(v, spaet); expect(tw.size).toBeGreaterThanOrEqual(4);
    for (const i of [0, 1]) {
      const s = v[i]!, pl = planOf(v, i, spaet), ageTw = effAge(s, v, ts);
      for (const [k, site] of tw) {
        if (site.kind === "market") continue; // Marktstände stehen nur stundenweise
        const x = k % MAP, y = Math.floor(k / MAP), e = pl.tab.lots.get(k);
        if (!e) continue; betroffen++;
        expect(planLostAt(pl, x, y)!).toBeLessThanOrEqual(Math.max(ageTw, effAge(s, v, work + 48 * 3600e3)) + 1e-6);
        expect(planStoodAt(pl, x, y, pl.age)).toBe(false);
      }
      expect(zaehlungGegenKarte(v, i, spaet).falsch).toEqual([]);
      // vor dem Entstehen des Zwillingsplatzes: kein Verlust wirkt schon, und was der Plan zählt, steht auf der Karte
      // (ein Vergleich mit „ohne Straße“ taugt nicht: der Straßeneintrag ändert schon vorher das Wachstumsalter – altes Verhalten)
      const vorTs = ts - DAY, pv = planOf(v, i, vorTs);
      for (const [k] of tw) { const x = k % MAP, y = Math.floor(k / MAP), g = planLostAt(pv, x, y); if (g !== undefined) expect(g).toBeGreaterThan(pv.age); }
      expect(zaehlungGegenKarte(v, i, vorTs).falsch).toEqual([]);
      void ohneStrasse;
      // keine Familie geht verloren, außer ihr Haus stand auf dem Platz selbst
      kalt(); let fam = famKeys(v, i, ts - DAY); const weg: string[] = [];
      for (let t = ts + DAY; t <= spaet; t += 20 * DAY) { for (const k of verdraengt(v, i, fam, t)) { const [x, y] = k.split("|")[0]!.split(",").map(Number) as [number, number]; if (!twinSites(v, t).has(y * MAP + x)) weg.push(k); } fam = famKeys(v, i, t); }
      expect(weg).toEqual([]);
    }
    }
    expect(betroffen).toBeGreaterThan(0); // sonst prüfte der Test nichts
  });

  it("E3: was am Stichtag nicht als Wohnhaus dieses Dorfs stand, zählt der Plan nicht (Kauf vor dem Stichtag, Feld beim Nachbarn)", () => {
    // (1) ein Kauf, früh auf ein Feld gesetzt, das die Lagerechnung allein später für ein Haus hielte
    off(); const base = mk(500, 500, OLD, "E"), v0 = [base], frueh = OLD + 20 * DAY, mSpaet = mapOf(v0, 0, CUT - DAY), mFrueh = mapOf(v0, 0, frueh);
    const ziel = [...mSpaet].filter(([k, kd]) => HOME.has(kd) && !HOME.has(mFrueh.get(k) ?? "")).map(([k]) => k.split(",").map(Number) as [number, number]).filter(([x, y]) => canPlaceSpecial("backhaus", x, y, base, v0, frueh) === null);
    expect(ziel.length).toBeGreaterThan(3);
    const pick = verteilt(ziel, 4), s: Seed = { ...base, bought: [...base.bought!, ...pick.map((c, i) => ({ item: NEUTRAL[i]!, at: frueh, x: c[0], y: c[1] }))] }, v = [s];
    on(); const now = CUT + 30 * DAY, pl = planOf(v, 0, now); let verloren = 0;
    for (const [x, y] of pick) if (pl.tab.old.has(y * MAP + x)) { expect(planLostAt(pl, x, y)).toBe(pl.from); verloren++; }
    expect(verloren).toBeGreaterThan(0);
    for (const d of [1, 30, 200, 500]) expect(zaehlungGegenKarte(v, 0, CUT + d * DAY).falsch).toEqual([]);
    // die Familien des Stichtags sind davon unberührt
    const stichtag = famKeys(v, 0, CUT - 1000); expect(verdraengt(v, 0, stichtag, CUT + 3600e3)).toEqual([]);
    // (2) zwei alte Dörfer, deren Häuser sich am Stichtag überdecken: jedes Feld zählt nur beim Dorf, dem es gehört
    on(); const w = [mk(500, 500, OLD, "A"), mk(524, 500, OLD, "B")]; let doppelt = 0;
    for (const i of [0, 1]) { const p = planOf(w, i, CUT + 10 * DAY); doppelt += p.lost.old.size; for (const d of [10, 300]) { const z = zaehlungGegenKarte(w, i, CUT + d * DAY); expect(z.falsch).toEqual([]); expect(z.gezaehlt).toBeGreaterThan(100); } }
    expect(doppelt).toBeGreaterThan(0);
    for (const i of [0, 1]) expect(verdraengt(w, i, famKeys(w, i, CUT - 1000), CUT + 3600e3)).toEqual([]);
  });
});

describe("AP3-10 O2: Mittellinie ohne Vorteil durch das Alter", () => {
  /** Nutzbare (nicht verlorene) Plätze von Dorf i jenseits der Linie zum Nachbarn j – nur zulässig, wenn dort ein Bau stand, als der Nachbar gegründet wurde. */
  const jenseits = (v: Seed[], i: number, j: number, now: number) => {
    const s = v[i]!, n = v[j]!, pl = planOf(v, i, now), tn = Date.parse(n.created_at), aN = effAge(s, v, tn), out = { gehalten: 0, falsch: [] as string[], eigeneSeite: 0, gleichstand: 0 };
    for (const [k, e] of pl.tab.lots) {
      const x = k % MAP, y = Math.floor(k / MAP), d = townDist(x, y, s), dn = townDist(x, y, n);
      if (d === dn) out.gleichstand++;
      const drueben = dn < d || (dn === d && !tieWins(s, n, x, y));
      const verloren = planLostAt(pl, x, y);
      if (!drueben) { if (verloren === undefined) out.eigeneSeite++; continue; }
      if (verloren !== undefined && verloren <= Math.max(aN, pl.from > 0 ? pl.from : 0) + 1e-9) continue; // seit der Gründung des Nachbarn (oder früher) verloren
      // sonst muss dort bei der Gründung des Nachbarn ein Bau gestanden haben
      if (tn >= CUT && aN > pl.from && planStoodAt(pl, x, y, aN) && e.kind && !["field", "pasture", "garden", "hay", "fence"].includes(e.kind)) out.gehalten++; else out.falsch.push(`${s.id} ${x},${y} prov ${e.prov.toFixed(0)} verloren ${verloren}`);
    }
    return out;
  };

  it("beide Gründungsreihenfolgen, mehrere Abstände: kein unbebauter Platz jenseits der Mittellinie – nur was bei der Gründung des Nachbarn stand, bleibt", () => {
    let gehalten = 0;
    for (const dist of [28, 36, 45]) for (const [ca, cb] of [[OLD, NEW + 30 * DAY], [NEW, NEW + 60 * DAY], [NEW + 60 * DAY, NEW], [OLD, OLD + 40 * DAY], [NEW + 200 * DAY, OLD]] as const) {
      on(); const v = [mk(500, 500, ca, "A"), mk(500 + dist, 500, cb, "B")], now = Math.max(ca, cb, CUT) + 260 * DAY;
      for (const [i, j] of [[0, 1], [1, 0]] as const) {
        const r = jenseits(v, i, j, now); expect(r.falsch, `${dist} ${ca < cb ? "A älter" : "B älter"}`).toEqual([]); expect(r.eigeneSeite).toBeGreaterThan(100); gehalten += r.gehalten;
        expect(zaehlungGegenKarte(v, i, now).falsch).toEqual([]);
      }
      // kein Feld gehört zwei Dörfern: nutzbare Plätze überschneiden sich nicht
      const pa = planOf(v, 0, now), pb = planOf(v, 1, now); let beide = 0;
      for (const k of pa.tab.lots.keys()) if (pb.tab.lots.has(k) && planLostAt(pa, k % MAP, Math.floor(k / MAP)) === undefined && planLostAt(pb, k % MAP, Math.floor(k / MAP)) === undefined) beide++;
      expect(beide).toBe(0);
    }
    expect(gehalten).toBeGreaterThan(0); // der Bestandsschutz stehender Häuser kam vor
  });

  it("früher bereitgestellt, aber unbebaut: der Platz geht an das Dorf auf dessen Seite er liegt – auch an das jüngere", () => {
    // A ist älter und hat sein Bauland schon weit ausgelegt (bereitgestellt), aber noch nicht bebaut, als B gegründet wird
    on(); const a = mk(500, 500, NEW, "A", ["fisher"]), tb = NEW + 120 * DAY, b = mk(526, 500, tb, "B"), v = [a, b], solo = [a];
    const aB = effAge(a, v, tb), pSolo = planOf(solo, 0, tb - 1000); let bereit = 0, anB = 0;
    const pa = planOf(v, 0, tb + 200 * DAY), pb = planOf(v, 1, tb + 200 * DAY);
    for (const [k, e] of pSolo.tab.lots) {
      const x = k % MAP, y = Math.floor(k / MAP), d = townDist(x, y, a), dn = townDist(x, y, b);
      if (!(dn < d) || e.prov > aB || planStoodAt(pSolo, x, y, aB)) continue;
      bereit++; // vor der Gründung von B bereitgestellt, unbebaut, auf der Seite von B
      expect(planLostAt(pa, x, y)).toBeCloseTo(aB, 6);
      const eb = pb.tab.lots.get(k); if (eb && planLostAt(pb, x, y) === undefined) anB++;
    }
    expect(bereit).toBeGreaterThanOrEqual(3);
    expect(anB).toBeGreaterThan(0); // B plant dort selbst
  });

  it("exakter Gleichstand: reproduzierbar, vom Alter und von der Reihenfolge der Dorfliste unabhängig", () => {
    // Geprüft wird das Bauland der Planung: welches Dorf einen Platz auf einem Gleichstandsfeld nutzen darf (in seiner Tafel
    // und nicht verloren). Offenes Land zeigt dort das Dorf, dessen Feld schon „geboren“ ist (tileBirth) – das ist kein Bauplatz.
    const eigner = (v: Seed[], now: number) => {
      const out = new Map<string, string>(), a = v.find((s) => s.id === "A")!, b = v.find((s) => s.id === "B")!;
      const pa = villagePlan(a, v, effAge(a, v, now), now)!, pb = villagePlan(b, v, effAge(b, v, now), now)!;
      for (let y = 450; y <= 550; y++) for (let x = 500; x <= 530; x++) {
        if (townDist(x, y, a) !== townDist(x, y, b)) continue; const k = y * MAP + x;
        const nutzt = (p: typeof pa) => p.tab.lots.has(k) && planLostAt(p, x, y) === undefined;
        const ua = nutzt(pa), ub = nutzt(pb); if (!ua && !ub) continue;
        out.set(`${x},${y}`, ua && ub ? "beide" : ua ? "A" : "B");
        // ein gebautes Haus auf dem Feld steht auf der Karte beim Eigner
        for (const [p, id] of [[pa, "A"], [pb, "B"]] as const) if (planStoodAt(p, x, y, p.age)) { const kd = p.tab.lots.get(k)!.kind; if (kd && HOME.has(kd)) expect(structureAt(x, y, v, now)?.seed.id, `${x},${y}`).toBe(id); }
      }
      return out;
    };
    const ergebnisse: Map<string, string>[] = [];
    for (const [ca, cb, rev] of [[NEW, NEW + 50 * DAY, false], [NEW + 50 * DAY, NEW, false], [NEW, NEW + 50 * DAY, true]] as const) {
      on(); const a = mk(500, 500, ca, "A"), b = mk(530, 500, cb, "B"), v = rev ? [b, a] : [a, b], now = NEW + 420 * DAY, e = eigner(v, now);
      expect(e.size).toBeGreaterThan(5);
      let anA = 0, anB = 0;
      const alt = ca < cb ? a : b, jung = ca < cb ? b : a, pAlt = villagePlan(alt, v, effAge(alt, v, now), now)!, aJ = effAge(alt, v, Date.parse(jung.created_at));
      for (const [k, id] of e) {
        expect(id, k).not.toBe("beide");
        const [x, y] = k.split(",").map(Number) as [number, number];
        // ein Feld, auf dem bei der Gründung des Jüngeren schon ein Gebäude des Älteren stand, bleibt dessen; sonst entscheidet allein tieWins
        const hielt = planStoodAt(pAlt, x, y, aJ) && !!pAlt.tab.lots.get(y * MAP + x)?.kind;
        if (!hielt) expect(id, k).toBe(tieWins(a, b, x, y) ? "A" : "B");
        if (id === "A") anA++; else anB++;
      }
      expect(anA).toBeGreaterThan(0); expect(anB).toBeGreaterThan(0); // beide Dörfer erhalten Gleichstandsfelder
      ergebnisse.push(e);
      kalt(); expect(ser(eigner(v, now))).toBe(ser(e)); // kalt wie warm
    }
    expect(ser(ergebnisse[2]!)).toBe(ser(ergebnisse[0]!)); // Dorfliste umgedreht: identisch
    let gleich = 0, anders = 0; for (const [k, id] of ergebnisse[0]!) { const o = ergebnisse[1]!.get(k); if (o === undefined) continue; if (o === id) gleich++; else anders++; }
    expect(gleich).toBeGreaterThan(3);
    expect(anders).toBeLessThanOrEqual(2); // Alter vertauscht: höchstens Felder, auf denen der jeweils Ältere schon gebaut hatte
  });

  it("drei Dörfer und mehr: jedes Feld hat genau einen Eigner, die Kette der Gründungen endet und ist reproduzierbar", () => {
    // tieWins ist paarweise widerspruchsfrei: unter drei Dörfern gewinnt genau eines gegen beide anderen
    const d3 = [mk(500, 500, NEW, "A"), mk(560, 500, NEW + 10 * DAY, "B"), mk(530, 530, NEW + 20 * DAY, "C")];
    for (let y = 400; y < 640; y += 3) for (let x = 400; x < 660; x += 3) { const sieger = d3.filter((s) => d3.every((o) => o === s || tieWins(s, o, x, y))); expect(sieger.length).toBe(1); for (const p of d3) for (const q of d3) if (p !== q) expect(tieWins(p, q, x, y)).toBe(!tieWins(q, p, x, y)); }
    // (530,500) liegt von allen dreien gleich weit (30): genau ein Dorf nutzt das Feld
    on(); expect(new Set(d3.map((s) => townDist(530, 500, s))).size).toBe(1);
    // Kette aus fünf nacheinander gegründeten Dörfern, jedes neben dem vorigen (alt, alt, neu, neu, neu)
    const kette = [mk(500, 500, OLD, "K1"), mk(530, 500, OLD + 30 * DAY, "K2"), mk(558, 506, NEW, "K3"), mk(585, 500, NEW + 40 * DAY, "K4"), mk(545, 530, NEW + 80 * DAY, "K5")], now = NEW + 300 * DAY;
    const lauf = (v: Seed[]) => { const o: Record<string, string> = {}; for (let i = 0; i < v.length; i++) o[v[i]!.id] = ser(mapOf(v, i, now)) + JSON.stringify(hhOf(v, i, now)); return o; };
    on(); const warm = lauf(kette); for (const d of [20, 150]) lauf(kette.slice()).toString() && mapOf(kette, 2, NEW + d * DAY);
    kalt(); const kaltLauf = lauf(kette);
    kalt(); const rueck = lauf(kette.slice().reverse());
    expect(kaltLauf).toEqual(warm); expect(rueck).toEqual(warm);
    // kein Feld doppelt, keine gezählte Wohnung fehlt
    const eigner = new Map<number, string>();
    for (let i = 0; i < kette.length; i++) {
      expect(zaehlungGegenKarte(kette, i, now).falsch).toEqual([]);
      const pl = planOf(kette, i, now);
      for (const [k, e] of pl.tab.lots) { if (!e.kind || !HOME.has(e.kind) || !planStoodAt(pl, k % MAP, Math.floor(k / MAP), pl.age)) continue; expect(eigner.has(k), `${k} ${kette[i]!.id}/${eigner.get(k)}`).toBe(false); eigner.set(k, kette[i]!.id); }
    }
    expect(eigner.size).toBeGreaterThan(300);
  });

  it("keine Rückwirkung: bis zur Gründung des Nachbarn ist alles wie ohne ihn; danach bleibt jedes Haus und jede Familie", () => {
    for (const [ca, dist] of [[NEW, 30], [OLD, 34], [CUT - 20 * DAY, 28]] as const) {
      on(); const a = mk(500, 500, ca, "A"), tb = Math.max(ca, CUT) + 150 * DAY, b = mk(500 + dist, 500, tb, "B"), mit = [a, b], ohne = [a];
      const zeiten = [5, 60, 110, 149].map((d) => Math.max(ca, CUT) + d * DAY);
      const vOhne = zeiten.map((t) => ({ m: ser(mapOf(ohne, 0, t)), h: hhOf(ohne, 0, t) }));
      kalt(); const vMit = zeiten.map((t) => ({ m: ser(mapOf(mit, 0, t)), h: hhOf(mit, 0, t) }));
      expect(vMit).toEqual(vOhne);
      // nach der Gründung: kein Haus wechselt Ort, Art oder Dorf, keine Familie fehlt (außer Brand/Wiederaufbau)
      let vor = mapOf(mit, 0, tb - 3600e3), fam = famKeys(mit, 0, tb - 3600e3); const fehler: string[] = [];
      for (let d = 1; d <= 400; d += 21) {
        const t = tb + d * DAY, m = mapOf(mit, 0, t);
        for (const [k, kind] of vor) { if (!HOME.has(kind)) continue; const nun = (m.get(k) ?? "").replace("!", ""); const [x, y] = k.split(",").map(Number) as [number, number]; if (nun !== kind && !isCoreHome(a, x, y)) fehler.push(`Tag ${d}: ${k} ${kind} -> ${m.get(k)}`); }
        for (const k of verdraengt(mit, 0, fam, t)) fehler.push(`Tag ${d}: Familie ${k} fehlt`);
        vor = new Map([...m].map(([k, kind]) => [k, kind.replace("!", "")])); fam = famKeys(mit, 0, t);
      }
      expect(fehler).toEqual([]);
    }
  });

});
