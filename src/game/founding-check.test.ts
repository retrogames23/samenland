import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { planDemandCfg, clearPlanCaches, releasePlanCaches, PLAN_DEMAND_SINCE, PLAN_DEMAND_OFF, PLAN_NEAR, canPlant, structureAt, type Seed } from "./world";
import { clearRosterCache, householdsOf } from "./households";
import { setRealm } from "./time";
import { checkFounding, buildPotential, canCede, meetsL1, l1Active, L1_HOMES, L1_CITIZENS, L1_AGE, type FoundingVerdict } from "./founding-check";

// AP3-14 (R2, L1) – Schutz des langfristigen Baupotenzials bei Neugründungen. Prüfung: founding-check.ts checkFounding.
// Szenen auf freiem Land der Karte europe um (500,500); Altdörfer vor dem Stichtag (damals ohne Mindestabstand) erzeugen
// die Enge, die es auf der laufenden Karte gibt (Hirschberg, Nack: Nachbarn in 14–15 Feldern). Stichtag ist ein Testwert;
// in der Produktion bleibt er deaktiviert. Die Werte sind mit derselben Methode gerechnet wie die AP3-13-Rohdaten.
const CUT = Date.UTC(2027, 5, 1), DAY = 864e5, T = CUT + 30 * DAY, T2 = CUT + 40 * DAY;
const mk = (id: string, x: number, y: number, c: number): Seed => ({ id, name: id, owner: id, x, y, hue: 0, created_at: new Date(c).toISOString(), user_id: "u" + id, bought: [], blessed: [], decisions: [], roads: [], votes: [], works: [], aid: [], civicRoads: [] } as unknown as Seed);
const on = () => { planDemandCfg.since = CUT; planDemandCfg.buffer = 0; planDemandCfg.inner = "open"; planDemandCfg.demand = "tragf"; planDemandCfg.capMode = "hart"; clearPlanCaches(); clearRosterCache(); };
const kalt = () => { clearPlanCaches(); clearRosterCache(); };
const V = mk("v100", 500, 500, CUT - 200 * DAY);
/** V mit Altnachbarn im Westen, Norden und Süden in R Feldern (frei bleibt der Osten). */
const eng = (R: number) => [V, ...[[-R, 0], [0, -R], [0, R]].map(([dx, dy], i) => mk(`n${i}`, 500 + dx!, 500 + dy!, CUT - 100 * DAY))];
const row = (v: FoundingVerdict, id: string) => v.rows.find((r) => r.id === id);
const pot = (s: Seed, w: Seed[], now = T) => { kalt(); return buildPotential(s, w, now)!; };
const lang = { timeout: 180_000 };

beforeAll(() => { setRealm("europe"); });
beforeEach(on);
afterAll(() => { planDemandCfg.since = PLAN_DEMAND_SINCE; clearPlanCaches(); clearRosterCache(); });

describe("AP3-14 L1: Schwellen und Geltung", () => {
  it("Schwellen wie beschlossen: 700 Wohnungen, 2.500 Bürger, 20.000 Wachstumsstunden; nur bei aktivem Plan", () => {
    expect([L1_HOMES, L1_CITIZENS, L1_AGE]).toEqual([700, 2500, 20000]);
    expect(l1Active(T)).toBe(true);
    expect(l1Active(CUT - 1)).toBe(false);
    planDemandCfg.since = PLAN_DEMAND_OFF; kalt();   // Stichtag aus – ausdrücklich, nicht der Wert im Code
    expect(l1Active(T)).toBe(false);
    // Stichtag aus: nur canPlant, keine Bauplatztafel – die Gründung wird nicht nach L1 beurteilt
    const v = checkFounding(mk("c1", 540, 500, T), eng(24), T);
    expect(v).toEqual({ ok: true, l1: false, rows: [] });
  });
});

describe("AP3-14 L1: Gründungen", () => {
  it("1 – beide Dörfer bleiben über beiden Schwellen: zulässig", () => {
    const v = checkFounding(mk("c1", 550, 500, T), [V], T);
    expect(v.ok).toBe(true);
    const a = row(v, "v100")!, n = row(v, "c1")!;
    expect(meetsL1(a.after) && meetsL1(n.after)).toBe(true);
    expect(a.after.homes).toBeLessThan(pot(V, [V]).homes); // V verliert Land, bleibt aber darüber
  }, lang.timeout);

  it("2 – das bestehende Dorf fiele unter 700 Wohnungen: abgelehnt", () => {
    const w = eng(24), vor = pot(V, w);
    expect(meetsL1(vor)).toBe(true);
    kalt(); const v = checkFounding(mk("c1", 540, 500, T), w, T);
    expect(v).toMatchObject({ ok: false, error: "land:v100" });
    expect(row(v, "v100")!.after.homes).toBeLessThan(700);
  }, lang.timeout);

  it("3 – das bestehende Dorf behielte 700 Wohnungen, fiele aber unter 2.500 Bürger: abgelehnt", () => {
    const v = checkFounding(mk("c1", 540, 520, T), eng(24), T);
    expect(v).toMatchObject({ ok: false, error: "land:v100" });
    const a = row(v, "v100")!.after;
    expect(a.homes).toBeGreaterThanOrEqual(700);
    expect(a.citizens).toBeLessThan(2500);
  }, lang.timeout);

  it("4 – das neue Dorf selbst erreichte eine Schwelle nicht (Bucht am See, Altdörfer ringsum): abgelehnt", () => {
    // Altdörfer in 41 Feldern auf dem Land um (430,490); Wasser im Nordosten
    const nb: Seed[] = [];
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, x = Math.round(430 + 41 * Math.cos(a)), y = Math.round(490 + 41 * Math.sin(a)); if (!canPlant(x, y, nb)) nb.push(mk(`n${i}`, x, y, CUT - 100 * DAY)); }
    const c = mk("c4", 430, 490, T);
    expect(canPlant(430, 490, nb)).toBeNull();
    kalt(); const v = checkFounding(c, nb, T);
    expect(v).toMatchObject({ ok: false, error: "land:c4" });
    const n = row(v, "c4")!;
    expect(n.isNew).toBe(true);
    expect(meetsL1(n.after)).toBe(false);
    for (const r of v.rows.filter((r) => !r.isNew)) expect(r.ok).toBe(true); // die Altdörfer allein würden es zulassen
  }, lang.timeout);

  it("5 – mehrere betroffene Nachbardörfer: alle werden gerechnet, nicht nur das nächste", () => {
    const w = eng(26), P = mk("p1", 544, 476, T);
    kalt(); const v = checkFounding(P, w, T);
    const verlierer = w.filter((s) => { const vor = pot(s, w), nach = pot(s, [...w, P]); return nach.homes < vor.homes || nach.citizens < vor.citizens; }).map((s) => s.id);
    expect(verlierer.length).toBeGreaterThanOrEqual(2);
    for (const id of verlierer) expect(row(v, id), id).toBeTruthy();
    expect(v.ok).toBe(true);
  }, lang.timeout);

  it("6/7/11 – zwei Gründungen bestehen einzeln, zusammen nicht: in beiden Reihenfolgen wird die zweite abgelehnt; zwei Zertifikate vom selben Stand helfen nicht", () => {
    const w = eng(26), P = mk("p1", 544, 476, T), Q = mk("q1", 544, 524, T);
    kalt(); expect(checkFounding(P, w, T).ok).toBe(true);
    kalt(); expect(checkFounding(Q, w, T).ok).toBe(true); // „parallel“: beide gegen denselben Stand geprüft
    // Reihenfolge P, dann Q
    const Q2 = mk("q1", 544, 524, T2), P2 = mk("p1", 544, 476, T2);
    kalt(); const pq = checkFounding(Q2, [...w, P], T2);
    expect(pq).toMatchObject({ ok: false, error: "land:v100" });
    // Reihenfolge Q, dann P
    kalt(); const qp = checkFounding(P2, [...w, Q], T2);
    expect(qp).toMatchObject({ ok: false, error: "land:v100" });
    // nach der ersten zulässigen Gründung erfüllen alle Dörfer weiter beide Schwellen
    for (const s of [...w, P]) expect(meetsL1(pot(s, [...w, P])), s.id).toBe(true);
    for (const s of [...w, Q]) expect(meetsL1(pot(s, [...w, Q])), s.id).toBe(true);
  }, 400_000);

  it("6 – aufeinanderfolgende Nachbargründungen: jede zugelassene lässt alle Dörfer über den Schwellen, bis keine mehr geht", () => {
    let w = eng(26); const spots = [[544, 476], [544, 524], [590, 455], [600, 530]];
    const urteile: string[] = []; let t = T;
    for (const [i, [x, y]] of spots.entries()) {
      const c = mk(`k${i}`, x!, y!, t); kalt(); const v = checkFounding(c, w, t);
      urteile.push(v.ok ? "ok" : v.error);
      if (v.ok) { w = [...w, c]; for (const s of w) expect(meetsL1(pot(s, w, t)), `${s.id} nach ${c.id}`).toBe(true); }
      t += 10 * DAY;
    }
    expect(urteile.filter((u) => u === "ok").length).toBeGreaterThanOrEqual(2);
    expect(urteile.some((u) => u.startsWith("land:"))).toBe(true);
  }, 900_000);

  it("8 – Gleichstände nach O2: Felder genau auf der Mittellinie sind dabei; das Urteil hängt nicht von der Reihenfolge der Dörfer ab", () => {
    const w = eng(24), c = mk("c1", 540, 520, T);
    kalt(); const a = checkFounding(c, w, T);
    kalt(); const b = checkFounding(c, [...w].reverse(), T);
    const key = (v: FoundingVerdict) => v.rows.map((r) => `${r.id}:${r.after.homes}/${r.after.citizens}:${r.ok}`).sort();
    expect(key(b)).toEqual(key(a));
    expect(b.ok).toBe(a.ok);
  }, lang.timeout);

  it("9/10 – Mindestabstand 40 Felder bleibt: bei 40 wird geprüft, bei 39 sofort abgelehnt (canPlant)", () => {
    expect(canPlant(540, 500, [V])).toBeNull();
    expect(checkFounding(mk("c1", 540, 500, T), [V], T).rows.length).toBeGreaterThan(0);
    expect(checkFounding(mk("c1", 539, 500, T), [V], T)).toEqual({ ok: false, error: "near:v100", rows: [] });
  }, lang.timeout);

  it("12 – ein Dorf, das schon unter der Schwelle liegt, spielt unverändert weiter: eine Gründung, die ihm nichts nimmt, ist zulässig; eine, die ihm Land nimmt, nicht", () => {
    const w = eng(16), vor = pot(V, w);
    expect(meetsL1(vor)).toBe(false);
    const fern = mk("c1", 600, 400, T); // ebenso fern wie zuvor (640,500), aber außerhalb des Schutzabstands der Mark (mark-field.ts)
    expect(canCede(V, fern)).toBe(false);
    kalt(); const v = checkFounding(fern, w, T);
    expect(v.ok).toBe(true);
    expect(pot(V, [...w, fern])).toEqual(vor);
    kalt(); expect(checkFounding(mk("c2", 560, 500, T), w, T)).toMatchObject({ ok: false, error: "land:v100" });
  }, lang.timeout);
});

describe("AP3-14 L1: Bestand unberührt", () => {
  it("13/14 – Häuser und Familien des bestehenden Dorfs: vor und zur Gründung gleich, danach bleiben alle damals stehenden Häuser seine", () => {
    const w = eng(30), c = mk("c1", 545, 470, T);
    const nachher = [...w, c];
    for (const t of [T - 30 * DAY, T - 1, T]) {
      kalt(); const ohne = householdsOf(V, w, t).map((h) => `${String(h.home)}|${h.kind}|${h.size}|${h.unit ?? 0}`);
      kalt(); const mit = householdsOf(V, t < T ? w : nachher, t).map((h) => `${String(h.home)}|${h.kind}|${h.size}|${h.unit ?? 0}`);
      expect(mit, `t=${t}`).toEqual(ohne);
    }
    kalt(); const damals = householdsOf(V, nachher, T);
    expect(damals.length).toBeGreaterThan(0);
    for (const later of [T + 200 * DAY, T + 600 * DAY]) {
      kalt();
      for (const h of damals) {
        const [x, y] = h.home as unknown as [number, number];
        const st = structureAt(x, y, nachher, later);
        expect(st?.seed.id, `${h.home} bei +${(later - T) / DAY} Tagen`).toBe("v100");
      }
    }
  }, 600_000);
});

describe("AP3-14 L1: Abkürzung canCede ist exakt", () => {
  it("jedes Dorf im Planumkreis, das canCede überspringt, hat mit und ohne die Gründung dasselbe Potenzial", () => {
    const w = [...eng(26), mk("f1", 380, 500, CUT - 50 * DAY), mk("f2", 500, 380, CUT - 50 * DAY), mk("f3", 620, 620, CUT - 50 * DAY)];
    const c = mk("c1", 544, 476, T);
    let skipped = 0, cut = 0;
    for (const s of w) {
      if (Math.abs(s.x - c.x) > PLAN_NEAR || Math.abs(s.y - c.y) > PLAN_NEAR) continue;
      if (canCede(s, c)) { cut++; continue; }
      skipped++;
      expect(pot(s, [...w, c]), s.id).toEqual(pot(s, w));
    }
    expect(skipped).toBeGreaterThanOrEqual(1);
    expect(cut).toBeGreaterThanOrEqual(1);
  }, 600_000);
});

describe("AP3-17 L1: Speicher – Zwischenspeicher ändern kein Ergebnis", () => {
  it("kalt, warm, nach releasePlanCaches und mit wechselnder Reihenfolge der Prüfungen: dieselben Urteile und Werte", () => {
    const w = eng(26), P = mk("p1", 544, 476, T), Q = mk("q1", 544, 524, T);
    kalt(); const a = checkFounding(P, w, T), b = checkFounding(P, w, T); // warm
    releasePlanCaches(); const c = checkFounding(P, w, T);
    kalt(); checkFounding(Q, w, T); const d = checkFounding(P, w, T); // nach einer anderen Prüfung
    for (const x of [b, c, d]) expect(x).toEqual(a);
    // die Mehrfach-Gründung (Q nach P) wie in Test 6/7: abgelehnt, auch nach dem Freigeben
    releasePlanCaches(); const e = checkFounding(mk("q2", 544, 524, T2), [...w, { ...P, created_at: new Date(T).toISOString() }], T2);
    kalt(); const f = checkFounding(mk("q2", 544, 524, T2), [...w, { ...P, created_at: new Date(T).toISOString() }], T2);
    expect(e).toEqual(f);
  }, 600_000);
});
