/**
 * Offline-Werkzeug (docs/ft4-e1-grunddorf.md): Hält die Regelfassung 3 die Tagesgrenze null? Dasselbe Dorf mit und ohne genau einen Kauf
 * (oder eine bezahlte Antwort), Tag für Tag. Auf einem Zweig mit Ersatzwirkungen, Handelsabgabe und Stiftung gelten auch diese ab Kopplungsbeginn. Nichts im Spiel benutzt diese Datei.
 *   npx tsx scripts/grunddorf/grenze.ts <Lage> <Gründung> <Tage bis zum Kauf, negativ: vor Kopplungsbeginn> <Satzung> <Kopplungsbeginn|-> <Käufe> [Prüftage=60] [Regel=3|2] [Ausbau=jung|satt] [Ertrag=1]
 *   RESERVE=0.25: eine andere Reserve der Vorschau am Grunddorf als GRUND_RESERVE.
 *   NACHWEIS=<Datei.csv>: jeden Tag beider Dörfer unabhängig nachrechnen (nachweis.ts) und je Tag eine Zeile schreiben.
 * Käufe mit Komma, + verbindet Stufen, „@frage:antwort:preis“ ist eine Antwort. Haushalte zählen zweifach: belegte Plätze (`n`) und Bewohner
 * samt Wanderschaft und Bränden (`h`); Rückstand ist, was in beiden fehlt. nur_h: Tage, an denen nur `h` fehlt (Brand oder Wanderer trifft andere).
 */
import { appendFileSync, writeFileSync } from "node:fs";
import { belegtePlaetze, householdsOf, townTiles } from "../../src/game/households";
import { LOCATIONS } from "../../src/game/simulation/profiles";
import { setRealm } from "../../src/game/time";
import { dorftag, type Bestand } from "../../src/game/versorgung/dorftag";
import { GRUNDDORF_TEST } from "../../src/game/versorgung/grunddorf-ab";
import { grundtag, type Grundstand } from "../../src/game/versorgung/grunddorf";
import { KOPPLUNGSSTART_TEST } from "../../src/game/versorgung/kopplungsstart";
import { parameterSatz, pruefSatz, wert, type Parameter } from "../../src/game/versorgung/parameter";
import { anfangsbestandFuer, ersterTag, inGruendungsfolge, tageseingabe, tagesmitte } from "../../src/game/versorgung/versorgungstag";
import { gekoppelterTag } from "../../src/game/versorgung/zuzug";
import { effAge, type Seed } from "../../src/game/world";

import { weiseNach, type Nachweis } from "./nachweis";

type Stand = { zuzug: Seed["zuzug"]; n: number | null; bestand: Bestand; grund: Grundstand | null };
type Tag = Stand & { mangel: boolean; gehalten: boolean; ohne: number };
const D = 864e5, [ort, gruendung, nach, satzung, beginn, liste, pruef = "60", regel = "3", ausbau = "jung", ertrag = "1"] = process.argv.slice(2) as string[];
if (!LOCATIONS[ort!] || !liste) { console.error("Aufruf: siehe Kopf der Datei"); process.exit(2); }
setRealm("europe");  if (process.env["RESERVE"]) GRUNDDORF_TEST.reserve = Number(process.env["RESERVE"]);
const P0 = parameterSatz(), P: Parameter = ertrag === "1" ? P0 : pruefSatz(Object.fromEntries(Object.keys(P0).filter((k) => k.startsWith("saison_")).map((k) => [k, wert(P0, k as never) * Number(ertrag)])) as Parameter);
const TAGE = Number(pruef), [x, y] = LOCATIONS[ort!]!.at, t0 = Date.parse(`${gruendung}T00:00:00Z`), ab = beginn === "-" ? t0 - 60 * D : Date.parse(`${beginn}T00:00:00Z`);
const grundlage = ["hunter", "fisher", "herbs", "granary", "backhaus", ...(ausbau === "satt" ? ["healer", "dairy", "beginen", "badestube", "library"] : []), "granary2", "backhaus2", "smokehouse"];
const bis = grundlage.filter((i) => !liste!.split(/[,+]/).includes(i)).map((item, i) => ({ item, at: t0 + (i + 1) * 0.5 * D }));
const nachbarn = [[40, 0], [-40, 0], [0, 41], [0, -41]].map(([a, b], i) => ({ id: `n${i}`, name: `n${i}`, owner: "", user_id: null, x: x! + a!, y: y! + b!, hue: 0, realm: "europe", created_at: new Date(t0 - (30 + i) * D).toISOString(), bought: [] }));
const s0 = { id: "s", name: "s", owner: "s", user_id: "s", x, y, hue: 0, realm: "europe", created_at: new Date(t0).toISOString(), charter: { path: satzung, at: t0 + D }, bought: bis, roads: nachbarn.map((n) => ({ target: n.id, at: t0 + D })) };
// Regelfassung 3 und alles, was denselben Zeitpunkt hat (kopplungsstart.ts), ab Kopplungsbeginn
if (regel === "3") { GRUNDDORF_TEST.ab = 0; KOPPLUNGSSTART_TEST.ab = ab; }
const welt = (s: object) => inGruendungsfolge([s, ...nachbarn] as unknown as Seed[]), S = (w: Seed[]) => w.find((s) => s.id === "s")!;
const mit = (w: Seed[], v: Pick<Stand, "zuzug">) => (v.zuzug ? w.map((s) => (s.id === "s" ? { ...s, zuzug: v.zuzug! } : s)) : w);
const rechne = (w0: Seed[], v: Stand, d: number): Tag => {
  // ein Kauf vor Kopplungsbeginn (negative Tage): bis dahin bucht niemand, der Anfangsbestand gehört zum Dorf mit dem Kauf
  if (d < start) return { ...v, mangel: false, gehalten: false, ohne: 0 };
  if (d === start && zahltag <= start) v = { ...v, bestand: anfangsbestandFuer({ dorf: S(w0), welt: w0, stichtag: ab }).bestand };
  const w = mit(w0, v), dorf = S(w);
  if (regel === "2") { const q = gekoppelterTag({ dorf, welt: w, tag: d, bestand: v.bestand, bisher: v.n }, P); return { zuzug: q.dorf.zuzug, bestand: q.ergebnis.bestand, n: q.zuzug.haushalte, grund: null, mangel: q.ergebnis.ungedeckt > 0, gehalten: false, ohne: 0 }; }
  const q = grundtag({ dorf, welt: w, tag: d, bestand: v.bestand, grund: v.grund, ertrag: P, ungedeckt: (e) => e.ungedeckt,
    rechne: (a, b) => dorftag(tageseingabe({ dorf: a, welt: inGruendungsfolge(b), tag: d, bestand: v.bestand }).eingabe, P) });
  return { zuzug: q.dorf.zuzug, bestand: q.tag.bestand, n: q.zuzug.haushalte, grund: q.grund, mangel: q.tag.ungedeckt > 0, gehalten: q.gehalten, ohne: q.ohneWohnung };
};
const zahl = (w: Seed[], t: number) => { const s = S(w); return { n: belegtePlaetze(s, w, t, townTiles(s, w, t).byKind)!, h: householdsOf(s, w, t).length }; };
const leer = welt(s0), start = ersterTag(S(leer), ab), zahltag = start + 1 + Number(nach), at = t0 + (zahltag - 1) * D + 0.3 * D;
let vor: Stand = { zuzug: undefined, n: null, bestand: anfangsbestandFuer({ dorf: S(leer), welt: leer, stichtag: ab }).bestand, grund: null }, vorMangel = 0, vorGehalten = 0, vorOhne = 0;
const T0 = Date.now();
for (let d = start; d < zahltag; d++) { const q = rechne(leer, vor, d); vorMangel += +q.mangel; vorGehalten += +q.gehalten; vorOhne += +(q.ohne > 0); vor = q; }
// Nachweis: der Tag `q` nach dem Stand `v`, mit eigenen Formeln; Haushalte zählen zusätzlich zur Mitte des Tages
const datei = process.env["NACHWEIS"];
if (datei) writeFileSync(datei, "tag;kauf;dorf;zulassung;belegt;belegt_mittags;bewohnt;obergrenze;gehalten;zugezogen;fehlt_hundertstel;lager_tage;abweichung;vorschau_mangeltage;vorschau_fehlt_hundertstel;vorschau_engste_tage;vorschau_reserve\n");
const nachweis = (w0: Seed[], v: Stand, q: Tag, d: number, z: ReturnType<typeof zahl>, kauf: string, name: string): void => {
  if (!datei) return;
  const w = mit(w0, q), dorf = S(w), neu = v.zuzug ? q.n! - v.n! : 0, n: Nachweis = weiseNach({ eingabe: tageseingabe({ dorf, welt: inGruendungsfolge(w), tag: d, bestand: v.bestand }).eingabe, bestand: v.bestand, gebucht: q.bestand, mitte: tagesmitte(dorf, d), zuzug: neu > 0 });
  appendFileSync(datei, [new Date(t0 + d * D).toISOString().slice(0, 10), kauf, name, q.n, z.n, zahl(w, t0 + (d - 0.5) * D).n, z.h, q.grund?.haushalte ?? "", +q.gehalten, neu, n.fehlt.toFixed(3), n.lager.toFixed(1), +n.abweichung, n.vorschau?.mangeltage ?? "", n.vorschau?.fehltHoechstens.toFixed(3) ?? "", n.vorschau?.engste.toFixed(1) ?? "", n.vorschau?.reserve.toFixed(4) ?? ""].join(";") + "\n");
};
const ohne: { v: Tag; z: ReturnType<typeof zahl> }[] = [];
{ let v: Stand = vor; for (let d = zahltag; d < zahltag + TAGE; d++) { const q = rechne(leer, v, d), z = zahl(mit(leer, q), t0 + d * D); nachweis(leer, v, q, d, z, "-", "ohne"); v = q; ohne.push({ v: q, z }); } }
const jeTag = ((Date.now() - T0) / (zahltag - start + TAGE)).toFixed(0), e = ohne.at(-1)!;
console.log("gruendung;lage;satzung;ausbau;ertrag;kopplung_ab;kauf_tag;regel;kauf;rueckstandstage;groesster;erster_tag;nur_h;haushaltstage_mehr;stunden_mehr;mangeltage;gehalten;ohne_wohnung");
console.log(`# ohne Kauf: ${e.z.n} Haushalte am Ende, Mangeltage ${vorMangel + ohne.filter((o) => o.v.mangel).length}, gehalten ${vorGehalten + ohne.filter((o) => o.v.gehalten).length}, ohne Wohnung ${vorOhne + ohne.filter((o) => o.v.ohne).length}, ${jeTag} ms je Tag`);
for (const k of liste!.split(",")) {
  const frage = k.startsWith("@") ? k.slice(1).split(":") : null;
  const w0 = welt(frage ? { ...s0, decisions: [{ event: frage[0], choice: frage[1], cost: Number(frage[2]), at }] } : { ...s0, bought: [...bis, ...k.split("+").map((item, i) => ({ item, at: at + i }))] });
  let v: Stand = vor, tage = 0, max = 0, nurH = 0, mehr = 0, erster = "", mangel = 0, gehalten = 0, knapp = 0;
  for (let d = zahltag; d < zahltag + TAGE; d++) {
    const q = rechne(w0, v, d), t = t0 + d * D, o = ohne[d - zahltag]!, p = zahl(mit(w0, q), t), u = Math.min(p.h - o.z.h, p.n - o.z.n); nachweis(w0, v, q, d, p, k, "mit"); v = q;
    mehr += p.n - o.z.n; mangel += +q.mangel; gehalten += +q.gehalten; knapp += +(q.ohne > 0);
    if (p.n < o.z.n) { tage++; max = Math.max(max, o.z.n - p.n); erster ||= new Date(t).toISOString().slice(0, 10); } else if (u < 0) nurH++;
  }
  const te = t0 + (zahltag + TAGE - 1) * D;
  console.log([gruendung, ort, satzung, ausbau, ertrag, beginn, nach, regel, k, tage, max, erster, nurH, mehr, (effAge(S(w0), w0, te) - effAge(S(leer), leer, te)).toFixed(1), mangel, gehalten, knapp].join(";"));
}
