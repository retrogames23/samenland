import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildable, canPlaceSpecial, clearPlanCaches, effAge, links, moeglicheWege, onRoadCourse, planStoodAt, seedsKey, structureAt, terrain, townDist, twinSince, twinSites, villagePlan, MAP, WORK_BUILD, type Seed } from "./world";
import { HOME_SIZES, belegtePlaetze, occupiedHomes, townTiles } from "./households";
import { rosterOf } from "./people";
import { setRealm } from "./time";
import { taxBetween } from "./economy";
import { PLATZTAUSCH_TEST } from "./platztausch";
import { canPlaceSitz } from "./rittersitz";
import { allePlaetze, hinterPlatz, mitZwillingen, platzSperrtGruendung, werkSteht, zwillingsbauAuf, zwillingsbauZahlbar, zwillingsbauten, zwillingsplatzFuer, zwillingsPunkte, type ZwillingsplatzRow } from "./zwillingsplatz";
import { checkFounding } from "./founding-check";
import { gruendungsLauf } from "../../scripts/platztausch/messung";
import { LOCATIONS } from "./simulation/profiles";

const D = 864e5, T0 = Date.parse("2027-01-20T00:00:00Z"), iso = (t: number) => new Date(t).toISOString();
type Ort = keyof typeof LOCATIONS;
const [gx, gy] = LOCATIONS["grain"]!.at;
/** Alle Zwischenspeicher, auch die, die den Schalter nicht kennen: Im Spiel wechselt er nie in einem Prozess. */
const vergiss = () => { clearPlanCaches(); setRealm("asia"); setRealm("europe"); };
const mit = <T,>(since: number | null, f: () => T): T => {
  if (since === null) delete PLATZTAUSCH_TEST["europe"]; else PLATZTAUSCH_TEST["europe"] = since;
  vergiss();
  try { return f(); } finally { delete PLATZTAUSCH_TEST["europe"]; vergiss(); }
};
beforeAll(() => { clearPlanCaches(); });
afterAll(() => { delete PLATZTAUSCH_TEST["europe"]; clearPlanCaches(); });

describe("Zwillingsbau: ein stehendes Haus weicht nie (Entscheidung Stephan, 31.12.2026)", () => {
  type Art = Partial<Seed> & Record<string, unknown>;
  /** Zwei Zwillingsdörfer und ein fernes Musterdorf. `zu`: Kacheln, die als Burgkacheln gesperrt sind (Seed.burgen), sonst nichts ändern. */
  const paar = (ort: Ort, dx: number, dy: number, alter: number, erste: number | null, zweite: number | null = erste, zu: number[] = [], e: Art = {}): Seed[] => {
    const [x, y] = LOCATIONS[ort]!.at, fern = LOCATIONS[ort === "grain" ? "workshop" : "grain"]!.at;
    const kauf = (t0: number) => ["hunter", "fisher", "herbs", "granary", "backhaus", "granary2", "backhaus2", "smokehouse"].map((item, i) => ({ item, at: t0 + (i + 1) * 0.5 * D }));
    const dorf = (id: string, x1: number, y1: number, t0: number, partner: string, at: number | null, mehr: Art) => ({ id, name: id, owner: id, user_id: id, x: x1, y: y1, hue: 0, realm: "europe", created_at: iso(t0), charter: { path: "farm", at: t0 + D }, bought: kauf(t0), ...(at ? { works: [{ partner, work: "hall", cost: 300, at }] } : {}), ...mehr }) as unknown as Seed;
    return [dorf("zw-s", x, y, T0, "zw-n", zweite, { roads: [{ target: "zw-n", at: T0 + D }], ...e }), dorf("zw-n", x + dx, y + dy, T0 - alter * D, "zw-s", erste, {}),
      { id: "fern", name: "f", owner: "f", x: fern[0], y: fern[1], hue: 0, realm: "europe", created_at: iso(T0 - 300 * D), burgen: zu } as unknown as Seed];
  };
  const umgebung = (w: Seed[]) => { const out: number[] = [], x0 = Math.min(w[0]!.x, w[1]!.x) - 40, y0 = Math.min(w[0]!.y, w[1]!.y) - 40; for (let j = 0; j < 130; j++) for (let i = 0; i < 130; i++) out.push((y0 + j) * MAP + x0 + i); return out; };
  const angestammt = (w: Seed[]) => { const l = links(w)[0]!, m = Math.floor(l.tiles.length / 2), [ax, ay] = l.tiles[m - 1]!, [bx, by] = l.tiles[m + 1]!; return { l, ts: twinSince(l, w)!, x: l.tiles[m]![0] + (-Math.sign(by - ay) * 2 || 2), y: l.tiles[m]![1] + Math.sign(bx - ax) * 2 }; };
  const kindAuf = (k: number, w: Seed[], t: number) => structureAt(k % MAP, Math.floor(k / MAP), w, t)?.kind;
  const alleHaeuser = (w: Seed[], t: number) => { const out = new Map<string, string>(); for (const s of w.slice(0, 2)) for (const [kind, l] of townTiles(s, w, t).byKind) if (HOME_SIZES[kind]) for (const [x, y] of l) out.set(`${x},${y}`, s.id); return out; };
  /** Bewohner mit Haus, Größe und Stand der Reihe nach; dazu Alter und Beruf jeder Person. */
  const bewohner = (w: Seed[], t: number) => w.slice(0, 2).map((s) => { const n = townTiles(s, w, t).byKind; return { wohnungen: belegtePlaetze(s, w, t, n, Infinity), haushalte: occupiedHomes(s, w, t, n), leute: rosterOf(s, w, t).people }; });
  /** Der Server vergibt den Platz unmittelbar vor der ersten Zahlung (zwilling.server.ts) in der Welt dieses Augenblicks; null: keiner. */
  const suche = (leer: Seed[], at: number, baeume?: Set<number>) => zwillingsplatzFuer(links(leer)[0]!, leer, at, baeume);
  /** Die Welt mit vergebenem Platz `k`. Kachel 0 liegt weit draußen: derselbe Bau mit demselben Wachstum, aber kein Feld weg (Vergleichswelt). */
  const vergeben = (w: Seed[], k: number, at: number) => mitZwillingen(w, [{ a_seed: "zw-n", b_seed: "zw-s", work: "hall", x: k % MAP, y: Math.floor(k / MAP), created_at: iso(at) }]);
  const TAGE_ZW = [0, 0.5, 1, 1.9, 2.1, 3, 5, 8, 12, 20, 30, 45, 60];

  // [Lage, Abstand, Altersunterschied]: auf dem angestammten Platz steht bei der Zahlung ein Haus
  for (const [ort, dx, dy, alter] of [["grain", 15, 0, 20], ["grain", 22, 13, 150], ["gateway", 26, -6, 150], ["workshop", 19, 9, 150], ["workshop", -14, 11, 150]] as const) it(`belegtes Hausfeld: ${ort} ${dx},${dy} – das Haus bleibt samt Bewohnern, der Bau steht an einem anderen Platz der Straße`, () => {
    const leer = paar(ort, dx, dy, alter, null), f = angestammt(leer), kauf = f.ts + 20 * D, fertig = kauf + WORK_BUILD, alt = f.y * MAP + f.x;
    expect(HOME_SIZES[kindAuf(alt, leer, kauf)!], "dort steht ein Haus").toBeDefined();
    // heute verschwindet es
    mit(null, () => { const w = paar(ort, dx, dy, alter, kauf); expect(kindAuf(alt, w, fertig + 1000)).toBe("markethall"); });
    mit(T0, () => {
      const k = suche(leer, kauf)!; expect(k).not.toBeNull(); expect(k).not.toBe(alt);
      const w = vergeben(paar(ort, dx, dy, alter, kauf), k, kauf), z = zwillingsbauten(w)[0]!, ohneBau = vergeben(paar(ort, dx, dy, alter, kauf), 0, kauf); expect(z.k).toBe(k); expect(zwillingsbauten(w).length).toBe(1);
      // regelkonform: Bauland, zwei Felder neben einem trockenen Stück der gemeinsamen Straße, auf keiner Straße, vorher frei
      const x = z.k % MAP, y = Math.floor(z.k / MAP);
      expect(buildable(terrain(x, y))).toBe(true); expect(onRoadCourse(x, y, w, kauf)).toBe(false);
      expect(f.l.tiles.some(([a, b], i) => !f.l.water[i] && Math.max(Math.abs(a - x), Math.abs(b - y)) === 2)).toBe(true);
      expect([undefined, "field", "pasture", "garden"]).toContain(kindAuf(z.k, leer, kauf));
      // er steht dort, sobald er fertig ist, und nur einmal
      expect(kindAuf(z.k, w, fertig - 1000)).not.toBe("markethall"); expect(kindAuf(z.k, w, fertig + 1000)).toBe("markethall");
      expect([...twinSites(w, fertig + 1000)].filter(([, v]) => v.kind === "markethall").map(([k]) => k)).toEqual([z.k]);
      // dieselbe Welt mit demselben Wachstum, aber ohne den Bau auf der Karte: an keinem Tag ein Haushalt oder ein Mensch Unterschied
      expect(effAge(w[0]!, w, kauf + 30 * D)).toBe(effAge(ohneBau[0]!, ohneBau, kauf + 30 * D));
      const vorher = alleHaeuser(w, kauf);
      expect(vorher.has(`${f.x},${f.y}`)).toBe(true);
      for (const d of TAGE_ZW) {
        const t = kauf + d * D, a = bewohner(w, t), b = bewohner(ohneBau, t);
        a.forEach((p, i) => { expect(p.wohnungen, `Wohnungen Tag +${d}`).toBe(b[i]!.wohnungen); expect(p.haushalte.length, `Haushalte Tag +${d}`).toBe(b[i]!.haushalte.length); });
        // das Haus selbst: dasselbe Haus, dieselbe Familie
        const haus = (q: ReturnType<typeof bewohner>) => q.flatMap((p) => p.haushalte.filter((h) => h.home[0] === f.x && h.home[1] === f.y)), leute = (q: ReturnType<typeof bewohner>) => q.flatMap((p) => p.leute.filter((m) => m.home[0] === f.x && m.home[1] === f.y).map((m) => [m.age, m.job, m.hh, m.role]));
        expect(HOME_SIZES[kindAuf(alt, w, t)!], `Haus Tag +${d}`).toBeDefined();
        expect(haus(a)).toEqual(haus(b)); expect(leute(a).map((m) => m[0])).toEqual(leute(b).map((m) => m[0]));
        // und kein anderes Haus: was in beiden Dörfern bei der Zahlung stand, steht genau so lange wie ohne den Bau
        const jetzt = alleHaeuser(w, t), ohne = alleHaeuser(ohneBau, t);
        for (const k of vorher.keys()) expect(jetzt.has(k), `Haus ${k} Tag +${d}`).toBe(ohne.has(k));
      }
    });
  }, 120_000);

  it("kein geeigneter Platz: keine Zahlung; und eine Zahlung ohne vergebenen Platz stellte nichts hin und brächte kein Wachstum", () => {
    const leer = paar("grain", 15, 0, 20, null), f = angestammt(leer), kauf = f.ts + 20 * D, zu = umgebung(leer), alt = f.y * MAP + f.x, voll = paar("grain", 15, 0, 20, null, null, zu);
    mit(T0, () => {
      expect(zwillingsbauZahlbar(leer[0]!, leer[1]!, leer, kauf)).toBe("frei");
      expect(suche(voll, kauf)).toBeNull(); for (const [a, b] of [[0, 1], [1, 0]] as const) expect(zwillingsbauZahlbar(voll[a]!, voll[b]!, voll, kauf)).toBe("voll");
      // die Datenbank nimmt sie nicht an (zwilling.pg.test.ts); selbst wenn sie da wäre:
      const w = paar("grain", 15, 0, 20, kauf); expect(zwillingsbauten(w)).toEqual([]); expect(werkSteht(links(w)[0]!, w, kauf + WORK_BUILD)).toBeNull();
      for (const d of [0, 2.1, 30]) {
        expect([...twinSites(w, kauf + d * D).values()].some((v) => v.kind === "markethall")).toBe(false); expect(HOME_SIZES[kindAuf(alt, w, kauf + d * D)!]).toBeDefined();
        expect(effAge(w[0]!, w, kauf + d * D)).toBe(effAge(leer[0]!, leer, kauf + d * D));
      }
    });
    // vor dem Stichtag nimmt die Datenbank keine Hälfte an, das Fenster sagt es; ohne Stichtag bleibt die Zahlung wie heute
    mit(kauf + D, () => expect(zwillingsbauZahlbar(leer[0]!, leer[1]!, leer, kauf)).toBe("frueh"));
    mit(null, () => expect(zwillingsbauZahlbar(voll[0]!, voll[1]!, voll, kauf)).toBe("frei"));
  }, 60_000);

  it("ein neuer Bau bringt kein Wachstum, sondern ab der Fertigstellung beiden Dörfern einen Wohlstandspunkt (Entscheidung Stephan, 31.12.2026)", () => {
    const leer = paar("grain", 26, -6, 20, null), erste = angestammt(leer).ts + D, zweite = erste + 9 * D, fertig = zweite + WORK_BUILD;
    // ohne Stichtag gilt weiter die alte Regel: Wachstum, kein Punkt
    mit(null, () => { const w = paar("grain", 26, -6, 20, erste, zweite); for (const i of [0, 1]) { expect(effAge(w[i]!, w, fertig + 10 * D)).toBeGreaterThan(effAge(leer[i]!, leer, fertig + 10 * D)); expect(zwillingsPunkte(w[i]!, w, fertig + 10 * D)).toBe(0); } });
    mit(T0, () => {
      const k = suche(leer, erste)!, w = vergeben(paar("grain", 26, -6, 20, erste, zweite), k, erste), nur = vergeben(paar("grain", 26, -6, 20, erste, null), k, erste);
      for (const i of [0, 1]) {
        for (const t of [erste + D, zweite + D, fertig, fertig + 10 * D, fertig + 60 * D]) expect(effAge(w[i]!, w, t), "kein Wachstum").toBe(effAge(leer[i]!, leer, t));
        expect([erste + D, zweite + D, fertig - 1, fertig, fertig + 60 * D].map((t) => zwillingsPunkte(w[i]!, w, t))).toEqual([0, 0, 0, 1, 1]);
        expect([zwillingsPunkte(nur[i]!, nur, fertig + 60 * D), effAge(nur[i]!, nur, fertig + 10 * D)], "eine Hälfte allein").toEqual([0, effAge(leer[i]!, leer, fertig + 10 * D)]);
      }
      expect(werkSteht(links(w)[0]!, w, null)).toBe(fertig);
      // jeder Zwischenspeicher, der Dörfer nach Inhalt wiedererkennt, unterscheidet die Welt mit und ohne Platz (economy.ts netKey, seedsKey)
      const ohne = paar("grain", 26, -6, 20, erste, zweite), t = fertig + 40 * D, frisch = (x: Seed[]) => { vergiss(); return taxBetween(x[0]!, fertig, t, x); };
      const a = frisch(w), b = frisch(ohne); expect(a).not.toBe(b);
      vergiss(); expect([taxBetween(w[0]!, fertig, t, w), taxBetween(ohne[0]!, fertig, t, ohne)]).toEqual([a, b]); expect(seedsKey(w)).not.toBe(seedsKey(ohne));
    });
  }, 60_000);

  it("gesperrte Plätze werden der Reihe nach übergangen, bis keiner mehr übrig ist", () => {
    const leer = paar("grain", 15, 0, 20, null), kauf = angestammt(leer).ts + 20 * D, zu: number[] = [];
    mit(T0, () => {
      for (;;) {
        expect(zu.length).toBeLessThan(200);
        const k = suche(paar("grain", 15, 0, 20, null, null, [...zu]), kauf); if (k === null) break;
        expect(zu).not.toContain(k); expect([undefined, "field", "pasture", "garden"]).toContain(kindAuf(k, leer, kauf)); zu.push(k);
      }
      expect(zu.length).toBeGreaterThan(2);
    });
  }, 60_000);

  it("gemieden werden Bäume, vergebene Plätze anderer Paare, jeder mögliche Straßenverlauf und Felder, die nur die Zuzugsgrenze frei hält", () => {
    const leer = paar("grain", 15, 0, 20, null), kauf = angestammt(leer).ts + 20 * D;
    mit(T0, () => {
      const k = suche(leer, kauf)!, x = k % MAP, y = Math.floor(k / MAP);
      expect(suche(leer, kauf, new Set([k]))).not.toBe(k);
      const fremd = mitZwillingen(leer, [{ a_seed: "fern", b_seed: "fern2", work: "hall", x, y, created_at: iso(kauf - D) }]); expect(fremd[0]!.burgen).toContain(k); expect(suche(fremd, kauf)).not.toBe(k);
      // ein drittes Dorf, dessen Straße zum ersten einmal über den Platz führen kann, auch wenn sie noch niemand gewählt hat
      let geprueft = 0;
      for (let dy = -60; dy <= 60 && geprueft < 2; dy += 4) for (let dx = -60; dx <= 60 && geprueft < 2; dx += 4) {
        const w = [...leer, { ...leer[2]!, id: "dritt", x: gx + dx, y: gy + dy, created_at: iso(T0 - 40 * D) } as Seed];
        if (Math.hypot(dx, dy) < 40 || !buildable(terrain(gx + dx, gy + dy)) || !moeglicheWege(w, [x, y, x, y], "dritt").has(k)) continue;
        geprueft++; expect(suche(w, kauf)).not.toBe(k);
      }
      expect(geprueft).toBeGreaterThan(0);
      // gekoppelt: Die Grenze des Zuzugs hält Hausplätze leer, die morgen gebraucht werden (Seed.zuzug)
      const knapp = leer.map((s, i) => (i < 2 ? { ...s, zuzug: [{ at: kauf - 5 * D, n: 6, bau: 6 }] } : s)); const q = suche(knapp, kauf);
      if (q !== null) expect([undefined, "field", "pasture", "garden"]).toContain(kindAuf(q, leer, kauf));
    });
  }, 60_000);

  it("der Platz ist ab der ersten Hälfte vergeben: kein Kaufbau, kein Haus und keine Burg kommt darauf, und er wandert nie", () => {
    const leer = paar("grain", 15, 0, 20, null), erste = angestammt(leer).ts + 20 * D, zweite = erste + 25 * D;
    mit(T0, () => {
      const k = suche(leer, erste)!, nur = vergeben(paar("grain", 15, 0, 20, erste, null), k, erste), x = k % MAP, y = Math.floor(k / MAP);
      const dorf = nur.slice(0, 2).sort((a, b) => townDist(x, y, a) - townDist(x, y, b))[0]!;
      expect(canPlaceSpecial("herbs", x, y, dorf, nur, erste - 1000)).toBeNull();
      expect(canPlaceSpecial("herbs", x, y, dorf, nur, erste + 1000)).toBe("taken");
      expect(canPlaceSitz(x, y, dorf, nur, erste + 1000, [], [])).not.toBeNull(); expect(canPlaceSitz(x + 1, y + 1, dorf, nur, erste + 1000, [], [])).not.toBeNull();
      expect(canPlaceSpecial("cathedral1", x + 1, y + 1, dorf, nur, erste + 1000)).not.toBeNull(); // hintere Kachel eines 2×2-Baus
      expect(zwillingsbauten(nur)[0]!.fertig).toBe(Infinity);
      for (const d of [1, 10, 24, 80]) { expect(kindAuf(k, nur, erste + d * D)).not.toBe("markethall"); expect(HOME_SIZES[kindAuf(k, nur, erste + d * D) ?? "field"]).toBeUndefined(); }
      // die zweite Hälfte, spätere Käufe und ein neues Dorf ändern den Platz nicht
      const spaeter = [{ item: "school", at: erste + 5 * D, x: gx - 6, y: gy - 6 }];
      const w = vergeben(paar("grain", 15, 0, 20, erste, zweite, [], { bought: [...leer[0]!.bought!, ...spaeter] }), k, erste);
      expect(zwillingsbauten(w)[0]!.k).toBe(k); expect(kindAuf(k, w, zweite + WORK_BUILD + 1000)).toBe("markethall");
      const neu = { ...leer[2]!, id: "neu", x: gx + 60, y: gy + 20, created_at: iso(zweite) } as Seed;
      expect(zwillingsbauten([...w, neu])[0]!.k).toBe(k); expect(kindAuf(k, [...w, neu], zweite + WORK_BUILD + 1000)).toBe("markethall");
      // ohne eine Straße (hier: ohne das Partnerdorf) bleibt der Platz vergeben, der Bau steht nicht
      const allein = [w[0]!, w[2]!]; expect(zwillingsbauAuf(k, allein, zweite + 9 * D)?.link).toBeNull(); expect(kindAuf(k, allein, zweite + 9 * D)).not.toBe("markethall");
    });
  }, 60_000);

  it("ein Bau, der am Stichtag schon steht, bleibt mitsamt seinem Bonus", () => {
    const leer = paar("grain", 15, 0, 20, null), f = angestammt(leer), kauf = f.ts + 20 * D, alt = f.y * MAP + f.x, t = kauf + 10 * D;
    mit(kauf + WORK_BUILD + 1, () => { const w = paar("grain", 15, 0, 20, kauf); expect(zwillingsbauten(w)).toEqual([]); expect(kindAuf(alt, w, t)).toBe("markethall"); });
    // (eine Hälfte ohne Platz kann es am Stichtag nicht geben: Die Migration bricht dann ab und nimmt danach keine mehr an)
    mit(kauf + WORK_BUILD + 1, () => { const w = paar("grain", 15, 0, 20, kauf); expect(werkSteht(links(w)[0]!, w, kauf + WORK_BUILD)).toBe(kauf + WORK_BUILD); expect(effAge(w[0]!, w, t)).toBeGreaterThan(effAge(leer[0]!, leer, t)); expect([0, 1].map((i) => zwillingsPunkte(w[i]!, w, t + 100 * D)), "kein nachträglicher Punkt").toEqual([0, 0]); });
  }, 60_000);

  it("zusammen mit dem Platztausch: ein Kaufbau auf einem Hausplatz und der Zwillingsbau kosten kein Haus und teilen kein Feld", () => {
    const leer = paar("grain", 26, -6, 20, null), kauf = angestammt(leer).ts + D; let getauscht = 0;
    mit(T0, () => {
      const frei = new Set<string>(); for (let dy = -10; dy <= 10; dy++) for (let dx = -10; dx <= 10; dx++) if (canPlaceSpecial("school", gx + dx, gy + dy, leer[0]!, leer, kauf - 2 * D) === null) frei.add(`${gx + dx},${gy + dy}`);
      const orte = [...alleHaeuser(leer, kauf + 40 * D).keys()].filter((k) => frei.has(k)).slice(0, 4); expect(orte.length).toBeGreaterThan(1);
      for (const o of orte) {
        const [x, y] = o.split(",").map(Number) as [number, number], e = { bought: [...leer[0]!.bought!, { item: "school", at: kauf - 2 * D, x, y }] };
        const platz = suche(paar("grain", 26, -6, 20, null, null, [], e), kauf)!, w = vergeben(paar("grain", 26, -6, 20, kauf, kauf, [], e), platz, kauf), ohne = vergeben(paar("grain", 26, -6, 20, kauf, kauf, [], { bought: [...leer[0]!.bought!, { item: "school", at: kauf - 2 * D, x: gx - 30, y: gy - 30 }] }), 0, kauf), z = zwillingsbauten(w)[0]!;
        for (const d of TAGE_ZW) {
          const t = kauf + d * D, a = bewohner(w, t), b = bewohner(ohne, t);
          a.forEach((p, i) => { expect(p.wohnungen, `${o} Tag +${d}`).toBe(b[i]!.wohnungen); expect(p.haushalte.length).toBe(b[i]!.haushalte.length); });
          for (const s of w.slice(0, 2)) { const pl = villagePlan(s, w, effAge(s, w, t), t)!; if (pl.tab.neu) getauscht++; if (t > z.ab) expect(pl.tab.neu?.tiles.has(z.k) && planStoodAt(pl, z.k % MAP, Math.floor(z.k / MAP), pl.age)).toBeFalsy(); }
        }
      }
      expect(getauscht).toBeGreaterThan(0);
    });
  }, 120_000);

  // Tagesgrenze null (Entscheidung Stephan, 31.12.2026): verglichen wird mit demselben Dorfpaar OHNE den Bau, an
  // jedem einzelnen Tag; spätere Aufholung zählt nicht. Hier OHNE Nahrungskopplung; mit Kopplung prüft es zwilling-versorgung.pg.test.ts an gebuchten Tagen.
  it.each([["grain", 26, -6], ["workshop", 22, 13], ["gateway", 40, 0]] as const)("ungekoppelt an jedem von 120 Tagen dieselben Wohnungen und Haushalte wie ohne den Bau, aber mehr Steuer: %s %i,%i", (ort, dx, dy) => {
    mit(T0, () => {
      const ohne = paar(ort, dx, dy, 0, null), at = angestammt(ohne).ts + D, w = vergeben(paar(ort, dx, dy, 0, at), suche(ohne, at)!, at);
      for (let d = 0; d <= 120; d++) for (const i of [0, 1]) {
        const t = at + d * D, stand = (q: Seed[]) => { const n = townTiles(q[i]!, q, t).byKind; return { wohnungen: belegtePlaetze(q[i]!, q, t, n, Infinity)!, haushalte: occupiedHomes(q[i]!, q, t, n).length }; }, a = stand(w), b = stand(ohne);
        expect(a, `Dorf ${i}, Tag +${d}`).toEqual(b);
      }
      for (const i of [0, 1]) expect(taxBetween(w[i]!, at + 3 * D, at + 120 * D, w), "der Punkt wirkt").toBeGreaterThan(taxBetween(ohne[i]!, at + 3 * D, at + 120 * D, ohne));
    });
  }, 120_000);
  it("eine später gebaute Burg ändert weder den Platz des Zwillingsbaus noch ein umgezogenes oder stehendes Haus", () => {
    const leer = paar("grain", 26, -6, 20, null), kauf = angestammt(leer).ts + D;
    mit(T0, () => {
      const frei = new Set<string>(); for (let dy = -10; dy <= 10; dy++) for (let dx = -10; dx <= 10; dx++) if (canPlaceSpecial("school", gx + dx, gy + dy, leer[0]!, leer, kauf - 2 * D) === null) frei.add(`${gx + dx},${gy + dy}`);
      const [x, y] = [...alleHaeuser(leer, kauf + 40 * D).keys()].find((k) => frei.has(k))!.split(",").map(Number) as [number, number];
      const platz = suche(leer, kauf)!, welt = (burgen?: number[]) => vergeben(paar("grain", 26, -6, 20, kauf, kauf, [], { bought: [...leer[0]!.bought!, { item: "school", at: kauf - 2 * D, x, y }], ...(burgen ? { burgen } : {}) }), platz, kauf);
      const w = welt(), t = kauf + 40 * D, pl = villagePlan(w[0]!, w, effAge(w[0]!, w, t), t)!, neu = [...(pl.tab.neu?.tiles ?? [])]; expect(neu.length).toBeGreaterThan(0);
      // die Burg liegt auf dem Feld des umgezogenen Hauses: gerechnet bleibt alles, die Karte zeigt es daneben (burg-ansicht.ts)
      const b = welt(neu); expect(zwillingsbauten(b)[0]!.k).toBe(zwillingsbauten(w)[0]!.k);
      for (const d of [0, 3, 40]) expect(alleHaeuser(b, kauf + d * D)).toEqual(alleHaeuser(w, kauf + d * D));
    });
  }, 60_000);

  it("Gründung: auf Kern und Wahrzeichen gesperrt, daneben erlaubt und ohne eine Wohnung weniger", () => {
    const at = T0 + D, w0 = paar("workshop", 0, 85, 1, null).map((s, i) => (i < 2 ? { ...s, created_at: iso(T0 - (900 - i) * D), roads: i ? [] : [{ target: "zw-n", at: T0 - 890 * D }] } as Seed : s));
    mit(T0, () => {
      const k = suche(w0, at)!, w = vergeben(w0, k, at), neu = (ox: number, oy: number) => ({ id: "neu", name: "neu", owner: "neu", user_id: "neu", x: (k % MAP) + ox, y: Math.floor(k / MAP) + oy, hue: 0, realm: "europe", created_at: iso(at + 5 * D) }) as Seed;
      expect(platzSperrtGruendung(neu(0, 0), w)).toBe(true); expect(platzSperrtGruendung(neu(0, 0), w0)).toBe(false);
      expect(checkFounding(neu(0, 0), w, at + 5 * D)).toMatchObject({ ok: false, error: "bauplatz" });
      // der Fund vom 31.12.2026: Dort bekäme das neue Dorf am zweiten Tag eine Wohnung weniger
      expect(platzSperrtGruendung(neu(1, -2), w)).toBe(true);
      expect(platzSperrtGruendung(neu(60, 20), w)).toBe(false);
    });
    const l = gruendungsLauf("workshop", 1, (dx, dy, ox, oy) => dy === 85 && ox % 4 === 0 && Math.abs(oy) === 5).map((z) => z.split(";")); vergiss();
    expect(l.filter((z) => z[5] === "0").length).toBeGreaterThan(3);
    for (const z of l) if (z[5] === "0") expect(z.slice(6), z.join(";")).toEqual(["0", "0", "0", "0", "0"]);
  }, 120_000);
});

describe("Vergebene Plätze in Seiten lesen (Server und Browser)", () => {
  const zeile = (x: number, y: number): ZwillingsplatzRow => ({ a_seed: `a${x}.${y}`, b_seed: "b", work: "hall", x, y, created_at: iso(T0) });
  it.each([["alle in einer Spalte", [[7, 25]]], ["genau eine volle Seite", [[7, 10]]], ["über Spalten hinweg", [[1, 3], [2, 17], [3, 10], [9, 1]]], ["keine", []]] as [string, [number, number][]][])("%s: jede Zeile genau einmal", async (_n, spalten) => {
    const alle = spalten.flatMap(([x, n]) => Array.from({ length: n }, (_, y) => zeile(x, y))); let fragen = 0;
    const l = await allePlaetze(async (n) => { if (++fragen > 9) throw new Error("Endlosschleife"); return alle.filter((r) => !n || r.x > n.x || (r.x === n.x && r.y > n.y)).slice(0, 10); }, 10);
    expect(l).toEqual(alle); expect(fragen).toBe(Math.floor(alle.length / 10) + 1);
  });
  it("fehlt die Tabelle, gibt es keine; eine Quelle, die nicht weiterkommt, ist ein Fehler statt einer Endlosschleife", async () => {
    expect(await allePlaetze(async () => null, 10)).toEqual([]); expect(hinterPlatz({ x: 7, y: 999 })).toBe("x.gt.7,and(x.eq.7,y.gt.999)");
    await expect(allePlaetze(async () => [zeile(7, 0), zeile(7, 1)], 2)).rejects.toThrow("did not advance");
  });
});
