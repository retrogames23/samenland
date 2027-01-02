/**
 * Offline-Werkzeug (docs/wachstumsboni-alternativen.md): Halten GEWÖHNLICHE Käufe die Tagesgrenze null in einem Dorf mit Nahrungskopplung?
 * Dasselbe Dorf mit und ohne genau einen Kauf, Tag für Tag, 60 Tage. Dazu dieselbe Gegenüberstellung OHNE Kopplung: Ein Rückstand, der auch dort
 * steht, kommt vom Bauplatz (Platztausch, PR #293), nicht von der Nahrung. Nichts im Spiel benutzt diese Datei.
 *
 *   npx tsx scripts/platztausch/kauf-grenze.ts <grain|workshop|gateway> <Gründung> <Tage bis zum Kauf> <Satzung> <Kopplungsbeginn|-> <Käufe, mit Komma; + verbindet Stufen> [fern|tausch]
 * Die letzten zwei Spalten prüfen einen ENTWURF (keine Spielregel): Zuzug und Vorrat rechnen am Dorf ohne den Kauf, das wirkliche Dorf baut für dieselbe
 * Haushaltszahl. Rückstand dort = Haushalte, die wegen des Bauplatzes keine Wohnung finden; Mangeltage = Tage, an denen das wirkliche Dorf nicht satt würde.
 * fern: das Gebäude steht auf freiem Land weit außerhalb, kein Haus weicht (trennt Bauplatz und Wirkung). tausch: mit dem abgeschalteten Platztausch aus PR #293.
 * Vier Straßen zu Musterdörfern im Abstand 40 bis 45, damit der Handel über seiner Obergrenze liegt.
 */
import { belegtePlaetze, householdsOf, townTiles } from "../../src/game/households";
import { PLATZTAUSCH_TEST } from "../../src/game/platztausch";
import { LOCATIONS } from "../../src/game/simulation/profiles";
import { setRealm } from "../../src/game/time";
import { dorftag, type Bestand } from "../../src/game/versorgung/dorftag";
import { parameterSatz } from "../../src/game/versorgung/parameter";
import { anfangsbestandFuer, ersterTag, inGruendungsfolge, tageseingabe } from "../../src/game/versorgung/versorgungstag";
import { gekoppelterTag, mitZulassung, zuzugstag } from "../../src/game/versorgung/zuzug";
import { buildable, effAge, terrain, type Seed } from "../../src/game/world";

type Stand = { zuzug: Seed["zuzug"]; bisher: number | null; bestand: Bestand };
const D = 864e5, TAGE = 60;
export const KOPF = "gruendung;lage;satzung;kopplung_ab;kauf_tag;kauf;rueckstand_gekoppelt;groesster;erster_tag;davon_vorrat;rueckstand_ohne_kopplung;haushaltstage_mehr;wachstumsstunden_mehr;entwurf_rueckstand;entwurf_mangeltage";
const [ort, gruendung, nach, satzung, beginn, liste, art] = process.argv.slice(2) as string[];
if (!LOCATIONS[ort!] || !liste) { console.error("Aufruf: siehe Kopf der Datei"); process.exit(2); }
setRealm("europe"); if (art === "tausch") PLATZTAUSCH_TEST["europe"] = Date.UTC(2026, 11, 1);
const [x, y] = LOCATIONS[ort!]!.at, t0 = Date.parse(`${gruendung}T00:00:00Z`), ab = beginn === "-" ? t0 - 60 * D : Date.parse(`${beginn}T00:00:00Z`);
const bis = ["hunter", "fisher", "herbs", "granary", "backhaus", "granary2", "backhaus2", "smokehouse"].filter((i) => !liste!.split(/[,+]/).includes(i)).map((item, i) => ({ item, at: t0 + (i + 1) * 0.5 * D }));
const nachbarn = [[40, 0], [-40, 0], [0, 41], [0, -41]].map(([a, b], i) => ({ id: `n${i}`, name: `n${i}`, owner: "", user_id: null, x: x! + a!, y: y! + b!, hue: 0, realm: "europe", created_at: new Date(t0 - (30 + i) * D).toISOString(), bought: [] }));
const s0 = { id: "s", name: "s", owner: "s", user_id: "s", x, y, hue: 0, realm: "europe", created_at: new Date(t0).toISOString(), charter: { path: satzung, at: t0 + D }, bought: bis, roads: nachbarn.map((n) => ({ target: n.id, at: t0 + D })) };
const welt = (s: object) => inGruendungsfolge([s, ...nachbarn] as unknown as Seed[]);
const leer = welt(s0), mit = (w: Seed[], v: Stand) => (v.zuzug ? w.map((s) => (s.id === "s" ? { ...s, zuzug: v.zuzug! } : s)) : w), S = (w: Seed[]) => w.find((s) => s.id === "s")!;
const tag = (w0: Seed[], v: Stand, d: number): Stand => { const w = mit(w0, v), q = gekoppelterTag({ dorf: S(w), welt: w, tag: d, bestand: v.bestand, bisher: v.bisher }); return { zuzug: q.dorf.zuzug, bestand: q.ergebnis.bestand, bisher: q.zuzug.haushalte }; };
const start = ersterTag(S(leer), ab), zahltag = start + 1 + Number(nach), at = t0 + (zahltag - 1) * D + 0.3 * D;
let vor: Stand = { zuzug: undefined, bisher: null, bestand: anfangsbestandFuer({ dorf: S(leer), welt: leer, stichtag: ab }).bestand };
for (let d = start; d < zahltag; d++) vor = tag(leer, vor, d);
const zahl = (w: Seed[], t: number) => { const s = S(w); return { n: belegtePlaetze(s, w, t, townTiles(s, w, t).byKind)!, h: householdsOf(s, w, t).length }; };
const ohne: { v: Stand; z: ReturnType<typeof zahl>; f: ReturnType<typeof zahl> }[] = [];
{ let v = vor; for (let d = zahltag; d < zahltag + TAGE; d++) { v = tag(leer, v, d); ohne.push({ v, z: zahl(mit(leer, v), t0 + d * D), f: zahl(leer, t0 + d * D) }); } }
const FERN = (i: number) => { for (let q = 0; q < 200; q++) { const fx = x! + 19 + (q % 10), fy = y! + 19 + Math.floor(q / 10) + 3 * i; if (buildable(terrain(fx, fy))) return { x: fx, y: fy }; } throw new Error("kein freies Land"); };
console.log(KOPF);
for (const k of liste!.split(",")) {
  const w0 = welt({ ...s0, bought: [...bis, ...k.split("+").map((item, i) => ({ item, at: at + i, ...(art === "fern" ? FERN(i) : {}) }))] }); let v = vor, tage = 0, max = 0, frei = 0, mehr = 0, vorrat = 0, erster = "";
  for (let d = zahltag; d < zahltag + TAGE; d++) {
    const i = d - zahltag, t = t0 + d * D, vv = v, ov = i ? ohne[i - 1]!.v : vor, o = ohne[i]!; v = tag(w0, v, d);
    const p = zahl(mit(w0, v), t), f = zahl(w0, t), u = Math.min(p.h - o.z.h, p.n - o.z.n); mehr += p.h - o.z.h;
    if (Math.min(f.h - o.f.h, f.n - o.f.n) < 0) frei++;
    if (u >= 0) continue;
    tage++; max = Math.max(max, -u); erster ||= new Date(t).toISOString().slice(0, 10);
    const w = mit(w0, vv), z = (b: Bestand) => zuzugstag({ dorf: S(w), welt: w, tag: d, bestand: b, bisher: vv.bisher }).haushalte; if (z(ov.bestand) > z(vv.bestand)) vorrat++;
  }
  // Entwurf: die Zulassung des Dorfs ohne den Kauf, gebaut wird im wirklichen Dorf, bis dafür genug Wohnungen stehen
  let e = { zuzug: vor.zuzug, bestand: vor.bestand }, eTage = 0, eMangel = 0;
  for (let d = zahltag; d < zahltag + TAGE; d++) {
    const t = t0 + d * D, o = ohne[d - zahltag]!, n = o.v.bisher!, w = mit(w0, { ...vor, zuzug: e.zuzug }), s = S(w), von = s.zuzug!.at(-1)!.bau;
    const probe = (bau: number) => { const q = mitZulassung(s, { tag: d, haushalte: n, bau }), wq = w.map((a) => (a.id === "s" ? q : a)); return { q, wq, h: householdsOf(q, wq, t).length }; };
    let bau = von, p = probe(bau); while (p.h < o.z.h && bau < von + 12) p = probe(++bau);
    if (p.h < o.z.h) eTage++;
    const r = dorftag(tageseingabe({ dorf: p.q, welt: p.wq, tag: d, bestand: e.bestand }).eingabe, parameterSatz()); if (r.ungedeckt > 0) eMangel++;
    e = { zuzug: p.q.zuzug, bestand: r.bestand };
  }
  const te = t0 + (zahltag + TAGE - 1) * D;
  console.log([gruendung, ort, satzung, beginn, nach, k, tage, max, erster, vorrat, frei, mehr, (effAge(S(w0), w0, te) - effAge(S(leer), leer, te)).toFixed(1), eTage, eMangel].join(";"));
}
