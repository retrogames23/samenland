/** FT4 E1, Regelfassung 3 (grunddorf.ts, docs/ft4-e1-grunddorf.md): Zuzug am Dorf ohne verdrängte Plätze, Buchung am wirklichen Dorf. Abgeschaltet. */
import { execSync } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";
import { belegtePlaetze, householdsOf, townTiles } from "../households";
import { LOCATIONS } from "../simulation/profiles";
import { inRealm } from "../time";
import { clearPlanCaches, fertigeBauten, planGebaut, specialSites, structureAt, teileKacheln, teileWachstum, type Seed } from "../world";
import { dorftag, leererBestand, type Bestand } from "./dorftag";
import { GRUND_RESERVE, grundtagSim, pruefeGrundstand, type Grundstand } from "./grunddorf";
import { GRUNDDORF_SINCE, GRUNDDORF_TEST, grunddorfGilt } from "./grunddorf-ab";
import { anfangsbestandFuer, ersterTag, inGruendungsfolge, tageseingabe, tagesende, tagesmitte } from "./versorgungstag";
import { parameterSatz, wert } from "./parameter";
import { gekoppelterTag, versorgt, zuzugstag } from "./zuzug";
import { KOPPLUNGSSTART, KOPPLUNGSSTART_TEST, kopplungsstart, startPasst } from "./kopplungsstart";
import { versorgungslage } from "./lage";
import { rosterOf } from "../people";
import { residentTax } from "../resident-tax";

const TAG = 864e5, t0 = Date.UTC(2027, 8, 20), [x, y] = LOCATIONS["grain"]!.at, AB = Date.UTC(2027, 11, 1), start = ersterTag({ created_at: new Date(t0).toISOString() }, AB), kauf = t0 + (start + 3.3) * TAG;
const nachbarn = [[40, 0], [-40, 0], [0, 41], [0, -41]].map(([a, b], i) => ({ id: `n${i}`, name: `n${i}`, owner: "", user_id: null, x: x + a!, y: y + b!, hue: 0, realm: "europe", created_at: new Date(t0 - (30 + i) * TAG).toISOString(), bought: [] }));
const dorf = (...mehr: string[]) => ({ id: "s", name: "s", owner: "s", user_id: "s", x, y, hue: 0, realm: "europe", created_at: new Date(t0).toISOString(), charter: { path: "farm", at: t0 + TAG },
  bought: [...["hunter", "fisher", "herbs", "granary", "backhaus", "granary2", "backhaus2", "smokehouse"].map((item, i) => ({ item, at: t0 + (i + 1) * 0.5 * TAG })), ...mehr.map((item) => ({ item, at: kauf }))], roads: nachbarn.map((n) => ({ target: n.id, at: t0 + TAG })) });
const welt = (...mehr: string[]) => inGruendungsfolge([dorf(...mehr), ...nachbarn] as unknown as Seed[]), S = (w: Seed[]) => w.find((s) => s.id === "s")!;
type Stand = { zuzug: Seed["zuzug"]; n: number | null; bestand: Bestand; grund: Grundstand | null };
const mit = (w: Seed[], z: Seed["zuzug"]) => (z ? w.map((s) => (s.id === "s" ? { ...s, zuzug: z } : s)) : w);
const tagDrei = (w0: Seed[], v: Stand, tag: number) => { const w = mit(w0, v.zuzug), q = grundtagSim({ dorf: S(w), welt: w, tag, bestand: v.bestand, grund: v.grund }); return { ...q, stand: { zuzug: q.dorf.zuzug, n: q.zuzug.haushalte, bestand: q.ergebnis.bestand, grund: q.grund } as Stand }; };
const tagZwei = (w0: Seed[], v: Stand, tag: number) => { const w = mit(w0, v.zuzug), q = gekoppelterTag({ dorf: S(w), welt: w, tag, bestand: v.bestand, bisher: v.n }); return { ...q, stand: { zuzug: q.dorf.zuzug, n: q.zuzug.haushalte, bestand: q.ergebnis.bestand, grund: null } as Stand }; };
const anfang = (w: Seed[]): Stand => ({ zuzug: undefined, n: null, bestand: anfangsbestandFuer({ dorf: S(w), welt: w, stichtag: AB }).bestand, grund: null });
/** belegte Plätze am Ende jedes Tages */
const reihe = (w: Seed[], tage: number, rechne: typeof tagZwei) => { let v = anfang(w); const plaetze: number[] = []; for (let d = start; d < start + tage; d++) { v = rechne(w, v, d).stand; const m = mit(w, v.zuzug), t = t0 + d * TAG; plaetze.push(belegtePlaetze(S(m), m, t, townTiles(S(m), m, t).byKind)!); } return { plaetze, v }; };
const anfangszahl = belegtePlaetze(S(welt()), welt(), t0 + (start - 1) * TAG, townTiles(S(welt()), welt(), t0 + (start - 1) * TAG).byKind, Infinity)!;
const an = (ab = 0) => { GRUNDDORF_TEST.ab = ab; clearPlanCaches(); };
afterEach(() => { GRUNDDORF_TEST.ab = null; delete GRUNDDORF_TEST.reserve; clearPlanCaches(); });

describe("abgeschaltet", () => {
  it("kein Zeitpunkt, und nur Tests und Werkzeuge setzen einen", () => {
    expect(GRUNDDORF_SINCE).toBeNull(); expect(grunddorfGilt(8e15)).toBe(false);
    const nutzer = execSync("grep -rl --include=*.ts --include=*.tsx GRUNDDORF_TEST src || true", { encoding: "utf8" }).split("\n").filter((f) => f && !/\.test\.tsx?$/.test(f)).sort();
    expect(nutzer).toEqual(["src/game/simulation/engine.ts", "src/game/versorgung/grunddorf-ab.ts", "src/game/versorgung/grunddorf.ts", "src/game/versorgung/kalibrierung/zuzug-lauf.ts"]);
    expect(execSync("grep -rlE --include=*.ts --include=*.tsx 'grund: true' src || true", { encoding: "utf8" }).split("\n").filter((f) => f && !/\.test\.ts$/.test(f))).toEqual(["src/game/versorgung/grunddorf.ts"]);
  });
  it("ein gemeinsamer Zeitpunkt: aus; eine öffentliche Karte darf nur genau zu ihm gekoppelt werden, sonst bucht der Server nichts", () => {
    expect([KOPPLUNGSSTART, kopplungsstart(), KOPPLUNGSSTART_TEST.alteRegel]).toEqual([null, null, false]);
    const t = Date.UTC(2027, 5, 1); expect([startPasst("europe", null, t), startPasst("lab", Date.UTC(2027, 0, 5), t), startPasst("europe", t, t)]).toEqual([true, true, false]);
    KOPPLUNGSSTART_TEST.ab = t;
    // ab dem gemeinsamen Zeitpunkt nie ohne Kopplung, auch nicht auf der Testkarte; deren früherer Beginn bleibt erlaubt, ein späterer nicht
    expect([startPasst("europe", null, t - 1), startPasst("europe", null, t), startPasst("lab", null, t), startPasst("lab", t - 5, t), startPasst("lab", t + 1, t)]).toEqual([true, false, false, true, false]);
    expect([startPasst("europe", t, t), startPasst("europe", t - 1, t), startPasst("asia", t + 1, t), grunddorfGilt(t), grunddorfGilt(t - 1)]).toEqual([true, false, false, true, false]); KOPPLUNGSSTART_TEST.ab = null;
  });
  it("ungekoppelte Dörfer und Tage vor dem Zeitpunkt: Häuser, Haushalte und Plan sind mit Regel 3 dieselben", () => {
    const w = welt("woodcamp", "healer"), t = t0 + 75 * TAG, alt = householdsOf(S(w), w, t); an(); expect(householdsOf(S(w), w, t)).toEqual(alt);
    const g = mit(w, [{ at: t - TAG, n: 60, bau: 200 }]); an(t + 1); const vor = householdsOf(S(g), g, t); GRUNDDORF_TEST.ab = null; clearPlanCaches(); expect(householdsOf(S(g), g, t)).toEqual(vor);
  });
});

describe("Grunddorf", () => {
  it("geteilte Kacheln: Probewelten mit demselben Bauziel legen den Plan einmal, und jede Antwort ist die der vollen Rechnung", () => {
    an(); const t = t0 + 120 * TAG;
    for (const grund of [false, true]) for (const kaeufe of [["woodcamp", "healer"], ["markethall", "library", "beginen"]]) {
      const w0 = mit(welt(...kaeufe), [{ at: t - 9 * TAG, n: 60, bau: 90 }]), w = grund ? teileWachstum(w0.map((q) => ({ ...q, grund: true as const })), w0) : w0; teileKacheln(w);
      const plaene = new Set<unknown>(), ziele = [90, 90, 120, 90, 120, 170, 170, 91];
      ziele.forEach((bau, i) => {
        const neu = [...S(w).zuzug!, { at: t - TAG, n: 60 + 17 * i, bau }], probe = teileWachstum(mit(w, neu), w), frei = structuredClone(probe), da = townTiles(S(probe), probe, t), voll = townTiles(S(frei), frei, t);
        plaene.add(da); expect([[...da.byKind], da.sites, da.r]).toEqual([[...voll.byKind], voll.sites, voll.r]);
        const a = rosterOf(S(probe), probe, t, da), b = rosterOf(S(frei), frei, t); expect(a.people.map((p) => [p.role, p.job, p.home])).toEqual(b.people.map((p) => [p.role, p.job, p.home]));
        // ein anderer Augenblick ist ein anderer Plan
        expect([...townTiles(S(probe), probe, t - 2 * TAG).byKind]).toEqual([...townTiles(S(frei), frei, t - 2 * TAG).byKind]);
      });
      expect(plaene.size).toBe(new Set(ziele).size);
    }
  }, 60000);
  it("dieselben Käufe und Wirkungen, aber kein Bau belegt einen Platz; die Arbeitsstätten stehen weiter; das wirkliche Dorf ändert sich nicht", () => {
    const w = welt("woodcamp", "healer"), s = S(w), t = t0 + 90 * TAG, gw = teileWachstum(w.map((q) => ({ ...q, grund: true as const })), w), g = S(gw), vorher = townTiles(s, w, t).byKind;
    expect(specialSites(g).size).toBe(0); expect(g.bought).toEqual(s.bought);
    const bauten = fertigeBauten(g, gw, t); expect(bauten.map((b) => b.kind).sort()).toEqual(fertigeBauten(s, w, t).map((b) => b.kind).sort()); expect(bauten.length).toBeGreaterThan(5);
    for (const b of bauten) { expect(structureAt(b.at[0], b.at[1], w, t)!.kind).toBe(b.kind); expect(townTiles(g, gw, t).byKind.get(b.kind)).toContainEqual(b.at); }
    expect(townTiles(s, w, t).byKind).toEqual(vorher);
  });
});

describe("Tagesgrenze null", () => {
  it("ein Kauf, der nach alter Regel drei Familien kostet, kostet nach neuer an keinem Tag eine", () => {
    const ohne = welt(), kaeufe = ["woodcamp", "healer"].map((k) => welt(k)), T = 12;
    const alt = reihe(ohne, T, tagZwei).plaetze, altMit = kaeufe.map((w) => reihe(w, T, tagZwei).plaetze);
    for (const r of altMit) expect(Math.min(...r.map((n, i) => n - alt[i]!)), "der Fehler, den die Regel behebt").toBeLessThan(0);
    an(); const neu = reihe(ohne, T, tagDrei).plaetze, neuMit = kaeufe.map((w) => reihe(w, T, tagDrei).plaetze);
    for (const r of neuMit) expect(Math.min(...r.map((n, i) => n - neu[i]!))).toBe(0);
    expect(neu.at(-1)!).toBeGreaterThanOrEqual(neu[0]!);
  }, 120000);
  it("ein Kauf, der Platz für mehr Haushalte gibt oder den Pflegedeckel hebt, ändert die Obergrenze an keinem Tag nach unten: Das Dorf mit ihm liegt nie zurück", () => {
    an(); const T = 12, lauf = (w: Seed[]) => { let v = anfang(w); return Array.from({ length: T }, (_, i) => { v = tagDrei(w, v, start + i).stand; return { n: v.n!, m: v.grund!.haushalte }; }); }, ohne = lauf(welt());
    for (const k of ["healer", "library", "badestube"]) lauf(welt(k)).forEach((t, i) => { expect(t.m, `${k} Tag ${i}`).toBeGreaterThanOrEqual(ohne[i]!.m); expect(t.n, `${k} Tag ${i}`).toBeGreaterThanOrEqual(ohne[i]!.n); expect(t.n).toBeLessThanOrEqual(Math.max(t.m, anfangszahl)); });
  }, 120000);
  it("wer zugelassen ist, wohnt im Dorf: Fehlt eine Wohnung, kommt die Familie bei Nachbarn unter, bis der Plan gebaut hat", () => {
    const w = welt("healer"), t = t0 + 80 * TAG, voll = belegtePlaetze(S(w), w, t, townTiles(S(w), w, t).byKind, Infinity)!, g = mit(w, [{ at: t - TAG, n: voll + 3, bau: 0 }]);
    const eng = belegtePlaetze(S(g), g, t, townTiles(S(g), g, t).byKind)!; expect(eng).toBeLessThan(voll + 3);
    an(); const k = townTiles(S(g), g, t).byKind, h = householdsOf(S(g), g, t); expect(belegtePlaetze(S(g), g, t, k)).toBe(voll + 3); expect(belegtePlaetze(S(g), g, t, k, Infinity)).toBeLessThan(voll + 3);
    expect(new Set(h.map((q) => `${q.home}|${q.unit ?? 0}`)).size).toBe(h.length); expect(h.every((q) => q.size > 0)).toBe(true);
  });
});

describe("Suche: keine zulässige Haushaltszahl wird übersprungen", () => {
  // Tor zur Welt, gegründet am 20.09.2027, Markthalle 75 Tage nach Beginn. Am 26.01.2028 reicht die Nahrung für 150 und 152 Haushalte nicht, für 151 schon:
  // Mit der nächsten Familie kommt der fehlende Bauer. Die halbierende Suche blieb bei 149, und das Dorf lag mit Markthalle hinter demselben Dorf ohne sie.
  const [gx, gy] = LOCATIONS["gateway"]!.at, TAGE = 128;
  const tor = () => { const a = welt(), dx = gx - x, dy = gy - y; return inGruendungsfolge(a.map((s) => ({ ...s, x: s.x + dx, y: s.y + dy, ...(s.id === "s" ? { bought: [...s.bought!, { item: "markethall", at: t0 + (TAGE - 128 + 46 + 75.3) * TAG }], zuzug: [{ at: t0 + (TAGE - 1) * TAG, n: 149, bau: 177 }] } : {}) }))); };
  const bestand = { ...leererBestand(), getreide: 3616789 }, grund: Grundstand = { tag: TAGE - 1, haushalte: 149, bau: 95, getreide: 3614974, mehl: 0, kaese: 0, verlauf: [[TAGE - 1, 149, 95]] };
  it("die Zulässigkeit springt: 150 nein, 151 ja, 152 nein; die Halbierung bleibt bei 149, die neue Suche findet 151, Regelfassung 2 rechnet wie bisher", () => {
    an(); const w = tor(), gw = teileWachstum(w.map((q) => ({ ...q, grund: true as const, ...(q.id === "s" ? { zuzug: [{ ...q.zuzug![0]!, bau: 95 }] } : {}) })), w), e = { dorf: S(gw), welt: gw, tag: TAGE, bestand: { ...bestand, getreide: grund.getreide }, bisher: 149, reserve: 0.3 };
    const geprueft: number[] = [], neu = zuzugstag({ ...e, tagGedeckt: (n) => { geprueft.push(n); return true; } });
    expect([zuzugstag(e).haushalte, neu.haushalte, neu.kurve, neu.grenze]).toEqual([149, 151, 152, "nahrung"]); expect(geprueft).toEqual([151]);
    const ohne150 = zuzugstag({ ...e, tagGedeckt: (n) => n !== 151 }); expect([ohne150.haushalte, ohne150.grenze]).toEqual([149, "mangel"]);   // 150 besteht die Vorschau nicht
  }, 60000);
  it("der ganze Dorftag lässt mit der Reserve dieses Falls (30 %) dieselben 151 zu, mit der geltenden eine Familie mehr; der Tag ist gedeckt", () => {
    for (const [reserve, n] of [[0.3, 151], [GRUND_RESERVE, 152]] as const) {
      an(); GRUNDDORF_TEST.reserve = reserve; const w = tor(), r = grundtagSim({ dorf: S(w), welt: w, tag: TAGE, bestand, grund });
      expect([r.zuzug.bisher, r.zuzug.haushalte, r.gehalten, r.ergebnis.ungedeckt]).toEqual([149, n, false, 0]);
    }
  }, 60000);
});

describe("Unterbringung bei Nachbarn im eigenen Dorf", () => {
  it("Haushalte, Esser, Steuer und Versorgungsvorschau zählen dieselben Familien; jede wohnt auf einem Haus des eigenen Dorfs, keine bei den Nachbardörfern", () => {
    an(); const w0 = welt("woodcamp", "healer", "badestube", "library"); let v = anfang(w0), eng = 0;
    for (let d = start; d < start + 12; d++) {
      const r = tagDrei(w0, v, d), m = mit(w0, r.dorf.zuzug), s = S(m), t = tagesende(s, d), k = townTiles(s, m, t).byKind, h = householdsOf(s, m, t), p = rosterOf(s, m, t).people;
      expect(belegtePlaetze(s, m, t, k), `Tag ${d}`).toBe(Math.max(r.zuzug.haushalte, 0)); eng += +(r.ohneWohnung > 0); expect(r.ohneWohnung).toBe(Math.max(0, r.zuzug.haushalte - belegtePlaetze(s, m, t, k, Infinity)!));
      const eigene = new Set([...k.values()].flat().map(String)); expect(h.every((q) => eigene.has(String(q.home)))).toBe(true);
      for (const n of m) if (n.id !== "s") expect(householdsOf(n, m, t)).toEqual(householdsOf(w0.find((q) => q.id === n.id)!, w0, t));
      const e = tageseingabe({ dorf: s, welt: inGruendungsfolge(m), tag: d, bestand: v.bestand }).eingabe, bewohner = e.personen.filter((q) => q.rolle !== "gast" && q.rolle !== "waise").length;
      expect(r.ergebnis.esser).toBe(e.personen.filter((q) => q.rolle !== "gast").length); expect(bewohner).toBe(p.filter((q) => q.role !== "mayor").length);
      expect(residentTax(s, m, t).population).toBe(h.reduce((n, q) => n + q.size, 0));
      if (d > start) { const b = v.bestand, lage = versorgungslage({ dorf: S(w0), stand: { tag: d - 1, getreide: b.getreide, mehl: b.mehl, kaese: b.kaese }, grund: v.grund, weltAm: () => mit(w0, v.zuzug) }); expect([lage.neue, lage.grenzeZuzug]).toEqual([r.zuzug.haushalte - r.zuzug.bisher, r.zuzug.grenze]); }
      v = r.stand;
    }
    expect(eng, "der Fall kommt vor").toBeGreaterThan(0);
  }, 120000);
  it("kein zusätzliches Wohnhaus je Bau: Bei gleichem Bauziel baut der Plan nach Regelfassung 3 genau dieselben Häuser wie vorher", () => {
    const w = welt("woodcamp", "healer", "badestube", "library"), t = t0 + 80 * TAG, g = mit(w, [{ at: t - TAG, n: 999, bau: 1e6 }]), bild = () => [planGebaut(S(g), g, t), townTiles(S(g), g, t).byKind];
    const alt = bild(); an(); expect(bild()).toEqual(alt);
  });
});

describe("E1 bleibt", () => {
  it("das Grunddorf beginnt mit dem wirklichen Anfangsvorrat und nur so vielen Haushalten, wie er ernährt", () => {
    an(); const w0 = welt(), v = anfang(w0), r = tagDrei(w0, v, start); expect(v.bestand.getreide).toBeGreaterThan(0);
    expect(r.grund.haushalte).toBeGreaterThanOrEqual(r.zuzug.haushalte);
    // derselbe Vorrat, nicht einer nach der größeren Haushaltszahl: am Abend fast gleich viel Getreide und Mehl
    const abend = (b: { getreide: number; mehl: number }) => b.getreide + b.mehl; expect(Math.abs(abend(r.grund) / abend(r.ergebnis.bestand) - 1)).toBeLessThan(0.005);
    const halb = tagDrei(w0, { ...v, bestand: { ...v.bestand, getreide: Math.floor(v.bestand.getreide / 2) } }, start);
    expect(halb.grund.haushalte).toBeLessThanOrEqual(r.grund.haushalte); expect(halb.grund.getreide).toBeLessThan(r.grund.getreide);
  }, 60000);
  it("gebucht wird nur der wirkliche Tag: dieselbe Rechnung wie ohne Grunddorf, Erhaltung je Ware, der Rechenvorrat geht nirgends ein", () => {
    an(); const w0 = welt("woodcamp"); let v = anfang(w0);
    for (let d = start; d < start + 5; d++) {
      const r = tagDrei(w0, v, d), m = mit(w0, r.dorf.zuzug), e = dorftag(tageseingabe({ dorf: S(m), welt: inGruendungsfolge(m), tag: d, bestand: v.bestand }).eingabe, parameterSatz());
      expect(r.ergebnis.bestand).toEqual(e.bestand); expect(r.ergebnis.esser).toBe(e.esser);
      const fremd = tagDrei(w0, { ...v, grund: v.grund && { ...v.grund, getreide: v.grund.getreide * 2 } }, d); if (fremd.zuzug.haushalte === r.zuzug.haushalte) expect(fremd.ergebnis).toEqual(r.ergebnis);
      v = r.stand;
    }
  }, 60000);
  it("kann das wirkliche Dorf die Familien nicht ernähren, zieht niemand zu, auch wenn das Grunddorf satt ist; niemand geht", () => {
    an(); const w0 = welt("woodcamp"); let v = anfang(w0), gehalten = 0, zugelassen = 0;
    for (let d = start; d < start + 9; d++) {
      const satt = tagDrei(w0, v, d), leer = tagDrei(w0, { ...v, bestand: leererBestand() }, d);
      if (satt.zuzug.haushalte > satt.zuzug.bisher && v.n !== null) { zugelassen++; expect(leer.zuzug.haushalte).toBe(leer.zuzug.bisher); expect(leer.zuzug.grenze).toBe("nahrung"); gehalten += +leer.gehalten; expect(satt.ergebnis.ungedeckt).toBe(0); }
      expect(leer.zuzug.haushalte).toBeGreaterThanOrEqual(leer.zuzug.bisher); v = satt.stand;
    }
    expect(zugelassen).toBeGreaterThan(0); expect(gehalten).toBe(zugelassen);
  }, 60000);
  it("die Reserve ist ungekürzt: Jede Zulassung besteht die eigene Vorschau des wirklichen Dorfs mit vollen 20 %, das Grunddorf rechnet strenger", () => {
    expect(GRUND_RESERVE).toBeGreaterThan(wert(parameterSatz(), "winterreserveAnteil"));
    an(); const w0 = welt("woodcamp", "healer"); let v = anfang(w0), zugelassen = 0;
    for (let d = start; d < start + 9; d++) {
      // halber Vorrat: Hier entscheidet das wirkliche Dorf und nicht das Grunddorf
      for (const teil of [1, 0.5]) {
        const bestand = { ...v.bestand, getreide: Math.round(v.bestand.getreide * teil) }, r = tagDrei(w0, { ...v, bestand }, d); if (r.zuzug.haushalte <= r.zuzug.bisher) continue;
        const m = mit(w0, r.dorf.zuzug); expect(versorgt(tageseingabe({ dorf: S(m), welt: inGruendungsfolge(m), tag: d, bestand }).eingabe, bestand, tagesmitte(S(m), d))).toBe(true);
        zugelassen++;
      }
      v = tagDrei(w0, v, d).stand;
    }
    expect(zugelassen).toBeGreaterThan(0);
  }, 90000);
  it("Übergang: Der erste Tag nach alter Regel beginnt beim gebuchten Vorrat und Bauziel; ein Stand, der nicht zum gebuchten Tag passt, ist ein Fehler", () => {
    const w0 = welt(); let v = anfang(w0); for (let d = start; d < start + 3; d++) v = tagZwei(w0, v, d).stand;
    const ab = tagesende(S(w0), start + 3); an(ab); const r = tagDrei(w0, v, start + 3);
    expect(r.grund.verlauf).toEqual([[start + 3, r.grund.haushalte, r.grund.bau]]); expect(r.grund.bau).toBeGreaterThanOrEqual(v.zuzug!.at(-1)!.bau!); expect(r.zuzug.haushalte).toBeGreaterThanOrEqual(v.n!);
    const s = S(w0); pruefeGrundstand(s, start + 2, null); pruefeGrundstand(s, start + 3, r.grund); pruefeGrundstand(s, null, null);
    expect(() => pruefeGrundstand(s, start + 3, null)).toThrow(/passen nicht/); expect(() => pruefeGrundstand(s, start + 2, r.grund)).toThrow(/passen nicht/); expect(() => pruefeGrundstand(s, start + 4, r.grund)).toThrow(/passen nicht/);
  }, 60000);
  it("deterministisch: dieselben Eingaben geben dasselbe, auch in einem anderen Kartenkontext gerechnet", () => {
    an(); const w0 = welt("healer"), v = anfang(w0), a = tagDrei(w0, v, start), b = tagDrei(w0, v, start); expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    expect(JSON.stringify(inRealm("europe", () => tagDrei(w0, v, start)))).toBe(JSON.stringify(a));
  });
});
