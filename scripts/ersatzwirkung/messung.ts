/**
 * Offline-Werkzeug (docs/ersatzwirkungen.md). Nichts im Spiel benutzt diese Datei.
 *   npx tsx scripts/ersatzwirkung/messung.ts wert <grain|workshop|gateway> <Tage, mit Komma>
 *     Gegenwert jeder Antwort in Mark: Material zum Grundpreis des Kontors und die Mehrsteuer, Tag für Tag mit und ohne Antwort gerechnet.
 *   npx tsx scripts/ersatzwirkung/messung.ts grenze <Lage> <Gründung> <Tage bis zur Antwort> [Prüftage=60] [alt|neu]
 *     Tagesgrenze null mit gekoppeltem Zuzug (gebaute Regel): dasselbe Dorf mit und ohne jede Antwort. „alt“ rechnet mit der heutigen Wirkung.
 */
import { belegtePlaetze, householdsOf, townTiles } from "../../src/game/households";
import { ERSATZ, ERSATZ_TEST } from "../../src/game/ersatzwirkung";
import { answerAt } from "../../src/game/encounters";
import { residentTax } from "../../src/game/resident-tax";
import { d15Plan, NEIGHBOUR_DISTANCE } from "../../src/game/simulation/validierung";
import { simulate, regelwechsel } from "../../src/game/simulation/engine";
import { LOCATIONS, PROFILES } from "../../src/game/simulation/profiles";
import { setRealm } from "../../src/game/time";
import type { Bestand } from "../../src/game/versorgung/dorftag";
import { parameterSatz } from "../../src/game/versorgung/parameter";
import { anfangsbestandFuer, ersterTag, inGruendungsfolge } from "../../src/game/versorgung/versorgungstag";
import { gekoppelterTag } from "../../src/game/versorgung/zuzug";
import type { CharterPath, Seed } from "../../src/game/world";

const D = 864e5, [was, ort = "grain", ...rest] = process.argv.slice(2);
if ((was !== "wert" && was !== "grenze") || !LOCATIONS[ort]) { console.error("Aufruf: siehe Kopf der Datei"); process.exit(2); }
setRealm("europe");
const satzung = ({ grain: "farm", workshop: "craft", gateway: "trade" } as Record<string, CharterPath>)[ort]!, [x, y] = LOCATIONS[ort]!.at;
const zeilen = Object.entries(ERSATZ).flatMap(([event, cs]) => Object.entries(cs).map(([choice, a]) => ({ event, choice, a })));

if (was === "wert") {
  ERSATZ_TEST["europe"] = 0;
  const start = Date.UTC(2026, 11, 26), profile = { ...PROFILES["regelmaessig"]!, ausbau: PROFILES["regelmaessig"]!.civic };
  console.log("lage;dorftag;antwort;preis;material_mark;mehrsteuer_wohlstand;mehrsteuer_gesundheit;gegenwert;ueberschuss");
  for (const tag of (rest[0] ?? "20,75").split(",").map(Number)) {
    const r = simulate({ profile, charter: satzung, location: ort, days: tag, start: new Date(start).toISOString(), neighbourDistance: NEIGHBOUR_DISTANCE, built: true, heute: true, monumentPlan: d15Plan() }); regelwechsel();
    const nb = (id: string, dx: number) => ({ id, name: id, owner: "nb", x: x + dx, y, hue: 0, realm: "europe", created_at: new Date(start - 60 * D).toISOString() }) as Seed;
    const nbs = [nb("nb1", NEIGHBOUR_DISTANCE), nb("nb2", -NEIGHBOUR_DISTANCE)], t = start + tag * D;
    const welt = (d: Seed["decisions"]) => [{ id: "sim", name: "Sim", owner: "sim", x, y, hue: 0, realm: "europe", user_id: "sim", created_at: new Date(start).toISOString(), charter: { path: satzung, at: start + D }, bought: r.finalBought!.filter((b) => b.at <= t),
      roads: [[14, "nb1"], [45, "nb2"]].map(([n, q]) => ({ target: q, at: start + Number(n) * D })), ...(d ? { decisions: d } : {}) } as unknown as Seed, ...nbs];
    const ohne = welt(undefined), leer = Array.from({ length: 8 }, (_, i) => residentTax(ohne[0]!, ohne, t + i * D).income);
    /** Mehrsteuer der ersten n Tage einer Wirkung; hutewald:mast nur gesund, lichtstube:reigen (72 h) nur Wohlstand – länger gerechnet durch Wiederholung. */
    const je = (event: string, choice: string) => Array.from({ length: 7 }, (_, i) => { const at = t + i * D, w = welt([{ event, choice, cost: 0, at: at - 1000 }]); return residentTax(w[0]!, w, at).income - leer[i]!; });
    const freude = je("lichtstube", "reigen"), gesund = je("hutewald", "mast"), summe = (v: number[], h = 0) => v.slice(0, h / 24).reduce((n, q) => n + q, 0);
    for (const { event, choice, a } of zeilen) {
      const m = (a.res?.wood ?? 0) * 4 + (a.res?.stone ?? 0) * 6, f = summe(freude, a.freude), g = summe(gesund, a.gesund);
      console.log([ort, tag, `${event}:${choice}`, a.cost, m, f, g, m + f + g, m + f + g - a.cost].join(";"));
    }
  }
} else {
  const [gruendung = "2027-09-20", nach = "40", pruef = "60", regel = "neu"] = rest, t0 = Date.parse(`${gruendung}T00:00:00Z`), TAGE = Number(pruef), P = parameterSatz();
  if (regel === "neu") ERSATZ_TEST["europe"] = 0;
  const nachbarn = [[40, 0], [-40, 0], [0, 41], [0, -41]].map(([a, b], i) => ({ id: `n${i}`, name: `n${i}`, owner: "", user_id: null, x: x + a!, y: y + b!, hue: 0, realm: "europe", created_at: new Date(t0 - (30 + i) * D).toISOString(), bought: [] }));
  const bis = ["hunter", "fisher", "herbs", "granary", "backhaus", "granary2", "backhaus2", "smokehouse"].map((item, i) => ({ item, at: t0 + (i + 1) * 0.5 * D }));
  const s0 = { id: "s", name: "s", owner: "s", user_id: "s", x, y, hue: 0, realm: "europe", created_at: new Date(t0).toISOString(), charter: { path: satzung, at: t0 + D }, bought: bis, roads: nachbarn.map((n) => ({ target: n.id, at: t0 + D })) };
  const S = (w: Seed[]) => w.find((s) => s.id === "s")!, welt = (s: object) => inGruendungsfolge([s, ...nachbarn] as unknown as Seed[]);
  type Stand = { zuzug: Seed["zuzug"]; n: number | null; bestand: Bestand };
  const mit = (w: Seed[], z: Seed["zuzug"]) => (z ? w.map((s) => (s.id === "s" ? { ...s, zuzug: z } : s)) : w);
  const tag = (w0: Seed[], v: Stand, d: number) => { const w = mit(w0, v.zuzug), q = gekoppelterTag({ dorf: S(w), welt: w, tag: d, bestand: v.bestand, bisher: v.n }, P); return { zuzug: q.dorf.zuzug, n: q.zuzug.haushalte, bestand: q.ergebnis.bestand, mangel: q.ergebnis.ungedeckt > 0 }; };
  const zahl = (w: Seed[], t: number) => { const s = S(w); return { n: belegtePlaetze(s, w, t, townTiles(s, w, t).byKind)!, h: householdsOf(s, w, t).length }; };
  const leer = welt(s0), start = ersterTag(S(leer), t0 - 60 * D), zahltag = start + 1 + Number(nach), at = t0 + (zahltag - 1) * D + 0.3 * D;
  let vor: Stand = { zuzug: undefined, n: null, bestand: anfangsbestandFuer({ dorf: S(leer), welt: leer, stichtag: t0 - 60 * D }).bestand };
  for (let d = start; d < zahltag; d++) vor = tag(leer, vor, d);
  const lauf = (w0: Seed[]) => { let v = vor; return Array.from({ length: TAGE }, (_, i) => { const d = zahltag + i, q = tag(w0, v, d); v = q; return { ...zahl(mit(w0, q.zuzug), t0 + d * D), mangel: q.mangel }; }); };
  const ohne = lauf(leer);
  console.log("lage;gruendung;antwort_tag;wirkung;antwort;rueckstandstage;groesster;nur_h;haushaltstage_mehr;mangeltage");
  console.log(`# ohne Antwort: ${ohne.at(-1)!.n} Haushalte am Ende, Mangeltage ${ohne.filter((o) => o.mangel).length}`);
  for (const { event, choice, a } of zeilen.filter((z) => z.a.cost > 0)) {
    const q = lauf(welt({ ...s0, decisions: [{ event, choice, cost: answerAt(event, choice, "europe", at)?.cost ?? a.cost, at }] }));
    const r = q.map((p, i) => p.n - ohne[i]!.n);
    console.log([ort, gruendung, nach, regel, `${event}:${choice}`, r.filter((n) => n < 0).length, Math.max(0, ...r.map((n) => -n)), q.filter((p, i) => r[i]! >= 0 && p.h < ohne[i]!.h).length, r.reduce((n, v) => n + v, 0), q.filter((p) => p.mangel).length].join(";"));
  }
}
