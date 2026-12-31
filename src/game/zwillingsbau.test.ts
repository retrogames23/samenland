import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildable, canPlaceSpecial, clearPlanCaches, effAge, links, onRoadCourse, planStoodAt, structureAt, terrain, townDist, twinSince, twinSites, villagePlan, MAP, WORK_BUILD, type Seed } from "./world";
import { HOME_SIZES, belegtePlaetze, occupiedHomes, townTiles } from "./households";
import { rosterOf } from "./people";
import { setRealm } from "./time";
import { PLATZTAUSCH_TEST } from "./platztausch";
import { canPlaceSitz } from "./rittersitz";
import { zwillingsbauMoeglich, zwillingsbauten } from "./zwillingsplatz";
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
  const TAGE_ZW = [0, 0.5, 1, 1.9, 2.1, 3, 5, 8, 12, 20, 30, 45, 60];

  // [Lage, Abstand, Altersunterschied]: auf dem angestammten Platz steht bei der Zahlung ein Haus
  for (const [ort, dx, dy, alter] of [["grain", 15, 0, 20], ["grain", 22, 13, 150], ["gateway", 26, -6, 150], ["workshop", 19, 9, 150], ["workshop", -14, 11, 150]] as const) it(`belegtes Hausfeld: ${ort} ${dx},${dy} – das Haus bleibt samt Bewohnern, der Bau steht an einem anderen Platz der Straße`, () => {
    const leer = paar(ort, dx, dy, alter, null), f = angestammt(leer), kauf = f.ts + 20 * D, fertig = kauf + WORK_BUILD, alt = f.y * MAP + f.x;
    expect(HOME_SIZES[kindAuf(alt, leer, kauf)!], "dort steht ein Haus").toBeDefined();
    // heute verschwindet es
    mit(null, () => { const w = paar(ort, dx, dy, alter, kauf); expect(kindAuf(alt, w, fertig + 1000)).toBe("markethall"); });
    mit(T0, () => {
      const w = paar(ort, dx, dy, alter, kauf), z = zwillingsbauten(w)[0]!, ohneBau = paar(ort, dx, dy, alter, kauf, kauf, umgebung(leer));
      expect(z.k).not.toBeNull(); expect(z.k).not.toBe(alt);
      // regelkonform: Bauland, zwei Felder neben einem trockenen Stück der gemeinsamen Straße, auf keiner Straße, vorher frei
      const x = z.k! % MAP, y = Math.floor(z.k! / MAP);
      expect(buildable(terrain(x, y))).toBe(true); expect(onRoadCourse(x, y, w, kauf)).toBe(false);
      expect(f.l.tiles.some(([a, b], i) => !f.l.water[i] && Math.max(Math.abs(a - x), Math.abs(b - y)) === 2)).toBe(true);
      expect([undefined, "field", "pasture", "garden"]).toContain(kindAuf(z.k!, leer, kauf));
      // er steht dort, sobald er fertig ist, und nur einmal
      expect(kindAuf(z.k!, w, fertig - 1000)).not.toBe("markethall"); expect(kindAuf(z.k!, w, fertig + 1000)).toBe("markethall");
      expect([...twinSites(w, fertig + 1000)].filter(([, v]) => v.kind === "markethall").map(([k]) => k)).toEqual([z.k]);
      // dieselbe Welt mit demselben Wachstum, aber ohne den Bau auf der Karte: an keinem Tag ein Haushalt oder ein Mensch Unterschied
      expect(zwillingsbauten(ohneBau)[0]!.k).toBeNull();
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

  it("kein geeigneter Platz: er wird nicht gebaut, niemand kann zahlen, und alles bleibt stehen", () => {
    const leer = paar("grain", 15, 0, 20, null), f = angestammt(leer), kauf = f.ts + 20 * D, zu = umgebung(leer), alt = f.y * MAP + f.x;
    mit(T0, () => {
      expect(zwillingsbauMoeglich(leer[0]!, leer[1]!, leer, kauf)).toBe(true);
      const voll = paar("grain", 15, 0, 20, null, null, zu); expect(zwillingsbauMoeglich(voll[0]!, voll[1]!, voll, kauf)).toBe(false); expect(zwillingsbauMoeglich(voll[1]!, voll[0]!, voll, kauf)).toBe(false);
      // selbst eine an der Anzeige vorbei gebuchte Zahlung stellt nirgends etwas hin
      const w = paar("grain", 15, 0, 20, kauf, kauf, zu);
      for (const d of [0, 2.1, 30]) { expect([...twinSites(w, kauf + d * D).values()].some((v) => v.kind === "markethall")).toBe(false); expect(HOME_SIZES[kindAuf(alt, w, kauf + d * D)!]).toBeDefined(); }
    });
    // ohne Stichtag bleibt die Zahlung wie heute
    mit(null, () => { const voll = paar("grain", 15, 0, 20, null, null, zu); expect(zwillingsbauMoeglich(voll[0]!, voll[1]!, voll, kauf)).toBe(true); });
  }, 60_000);

  it("gesperrte Plätze werden der Reihe nach übergangen, bis keiner mehr übrig ist", () => {
    const leer = paar("grain", 15, 0, 20, null), kauf = angestammt(leer).ts + 20 * D, zu: number[] = [];
    mit(T0, () => {
      for (let n = 0; ; n++) {
        expect(n).toBeLessThan(200);
        const w = paar("grain", 15, 0, 20, kauf, kauf, [...zu]), k = zwillingsbauten(w)[0]!.k;
        if (k === null) break;
        expect(zu).not.toContain(k); expect([undefined, "field", "pasture", "garden"]).toContain(kindAuf(k, leer, kauf)); zu.push(k);
      }
      expect(zu.length).toBeGreaterThan(2);
    });
  }, 60_000);

  it("der Platz ist ab der ersten Hälfte vergeben: kein Kaufbau, kein Haus und keine Burg kommt darauf, und er wandert nie", () => {
    const leer = paar("grain", 15, 0, 20, null), erste = angestammt(leer).ts + 20 * D, zweite = erste + 25 * D;
    mit(T0, () => {
      const nur = paar("grain", 15, 0, 20, erste, null), k = zwillingsbauten(nur)[0]!.k!, x = k % MAP, y = Math.floor(k / MAP);
      const dorf = nur.slice(0, 2).sort((a, b) => townDist(x, y, a) - townDist(x, y, b))[0]!;
      expect(canPlaceSpecial("herbs", x, y, dorf, nur, erste - 1000)).toBeNull();
      expect(canPlaceSpecial("herbs", x, y, dorf, nur, erste + 1000)).toBe("taken");
      expect(canPlaceSitz(x, y, dorf, nur, erste + 1000, [], [])).not.toBeNull();
      expect(zwillingsbauten(nur)[0]!.fertig).toBe(Infinity);
      for (const d of [1, 10, 24, 80]) { expect(kindAuf(k, nur, erste + d * D)).not.toBe("markethall"); expect(HOME_SIZES[kindAuf(k, nur, erste + d * D) ?? "field"]).toBeUndefined(); }
      // die zweite Hälfte, spätere Käufe und ein neues Dorf ändern den Platz nicht
      const spaeter = [{ item: "school", at: erste + 5 * D, x: gx - 6, y: gy - 6 }];
      const w = paar("grain", 15, 0, 20, erste, zweite, [], { bought: [...nur[0]!.bought!, ...spaeter] });
      expect(zwillingsbauten(w)[0]!.k).toBe(k); expect(kindAuf(k, w, zweite + WORK_BUILD + 1000)).toBe("markethall");
      const neu = { ...leer[2]!, id: "neu", x: gx + 60, y: gy + 20, created_at: iso(zweite) } as Seed;
      expect(zwillingsbauten([...w, neu])[0]!.k).toBe(k);
    });
  }, 60_000);

  it("ein Bau, der am Stichtag schon steht, bleibt; wird er erst danach fertig, gilt der Schutz ab dem Stichtag", () => {
    const leer = paar("grain", 15, 0, 20, null), f = angestammt(leer), kauf = f.ts + 20 * D, alt = f.y * MAP + f.x, t = kauf + 10 * D;
    mit(kauf + WORK_BUILD + 1, () => { const w = paar("grain", 15, 0, 20, kauf); expect(zwillingsbauten(w)).toEqual([]); expect(kindAuf(alt, w, t)).toBe("markethall"); });
    mit(kauf + D, () => { const w = paar("grain", 15, 0, 20, kauf), z = zwillingsbauten(w)[0]!; expect(z.ab).toBe(kauf + D); expect(z.k).not.toBe(alt); expect(HOME_SIZES[kindAuf(alt, w, t)!]).toBeDefined(); expect(kindAuf(z.k!, w, t)).toBe("markethall"); });
  }, 60_000);

  it("zusammen mit dem Platztausch: ein Kaufbau auf einem Hausplatz und der Zwillingsbau kosten kein Haus und teilen kein Feld", () => {
    const leer = paar("grain", 26, -6, 20, null), kauf = angestammt(leer).ts + D; let getauscht = 0;
    mit(T0, () => {
      const frei = new Set<string>(); for (let dy = -10; dy <= 10; dy++) for (let dx = -10; dx <= 10; dx++) if (canPlaceSpecial("school", gx + dx, gy + dy, leer[0]!, leer, kauf - 2 * D) === null) frei.add(`${gx + dx},${gy + dy}`);
      const orte = [...alleHaeuser(leer, kauf + 40 * D).keys()].filter((k) => frei.has(k)).slice(0, 4); expect(orte.length).toBeGreaterThan(1);
      for (const o of orte) {
        const [x, y] = o.split(",").map(Number) as [number, number], e = { bought: [...leer[0]!.bought!, { item: "school", at: kauf - 2 * D, x, y }] };
        const w = paar("grain", 26, -6, 20, kauf, kauf, [], e), ohne = paar("grain", 26, -6, 20, kauf, kauf, umgebung(leer), { bought: [...leer[0]!.bought!, { item: "school", at: kauf - 2 * D, x: gx - 30, y: gy - 30 }] }), z = zwillingsbauten(w)[0]!;
        for (const d of TAGE_ZW) {
          const t = kauf + d * D, a = bewohner(w, t), b = bewohner(ohne, t);
          a.forEach((p, i) => { expect(p.wohnungen, `${o} Tag +${d}`).toBe(b[i]!.wohnungen); expect(p.haushalte.length).toBe(b[i]!.haushalte.length); });
          for (const s of w.slice(0, 2)) { const pl = villagePlan(s, w, effAge(s, w, t), t)!; if (pl.tab.neu) getauscht++; if (t > z.ab) expect(pl.tab.neu?.tiles.has(z.k!) && planStoodAt(pl, z.k! % MAP, Math.floor(z.k! / MAP), pl.age)).toBeFalsy(); }
        }
      }
      expect(getauscht).toBeGreaterThan(0);
    });
  }, 120_000);

  it("eine später gebaute Burg ändert weder den Platz des Zwillingsbaus noch ein umgezogenes oder stehendes Haus", () => {
    const leer = paar("grain", 26, -6, 20, null), kauf = angestammt(leer).ts + D;
    mit(T0, () => {
      const frei = new Set<string>(); for (let dy = -10; dy <= 10; dy++) for (let dx = -10; dx <= 10; dx++) if (canPlaceSpecial("school", gx + dx, gy + dy, leer[0]!, leer, kauf - 2 * D) === null) frei.add(`${gx + dx},${gy + dy}`);
      const [x, y] = [...alleHaeuser(leer, kauf + 40 * D).keys()].find((k) => frei.has(k))!.split(",").map(Number) as [number, number];
      const welt = (burgen?: number[]) => paar("grain", 26, -6, 20, kauf, kauf, [], { bought: [...leer[0]!.bought!, { item: "school", at: kauf - 2 * D, x, y }], ...(burgen ? { burgen } : {}) });
      const w = welt(), t = kauf + 40 * D, pl = villagePlan(w[0]!, w, effAge(w[0]!, w, t), t)!, neu = [...(pl.tab.neu?.tiles ?? [])]; expect(neu.length).toBeGreaterThan(0);
      // die Burg liegt auf dem Feld des umgezogenen Hauses: gerechnet bleibt alles, die Karte zeigt es daneben (burg-ansicht.ts)
      const b = welt(neu); expect(zwillingsbauten(b)[0]!.k).toBe(zwillingsbauten(w)[0]!.k);
      for (const d of [0, 3, 40]) expect(alleHaeuser(b, kauf + d * D)).toEqual(alleHaeuser(w, kauf + d * D));
    });
  }, 60_000);
});
