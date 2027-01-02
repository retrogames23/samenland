/**
 * Offline-Werkzeug (docs/ft4-e1-grunddorf.md): Hält die Regelfassung 3 die Tagesgrenze null? Dasselbe Dorf mit und ohne genau einen Kauf
 * (oder eine bezahlte Antwort), Tag für Tag. Auf einem Zweig mit Ersatzwirkungen, Handelsabgabe und Stiftung gelten auch diese ab Kopplungsbeginn. Nichts im Spiel benutzt diese Datei.
 *   npx tsx scripts/grunddorf/grenze.ts <Lage> <Gründung> <Tage bis zum Kauf, negativ: vor Kopplungsbeginn> <Satzung> <Kopplungsbeginn|-> <Käufe> [Prüftage=60] [Regel=3|2|0] [Ausbau=jung|satt] [Ertrag=1]
 *   STEUER=1: dazu Bewohner und Tagessteuer jeden Tag. TAGESWERTE=<Datei>: jeder Tag mit und ohne Kauf.
 *   VERLAUF=1: je Tag vor dem Kauf Haushalte, Obergrenze des Grunddorfs, angehalten, ohne Wohnung, Getreide im Dorf und im Grunddorf.
 *   PLATZ=nah (Vorgabe) | mitte | rand | haus | auto: wo der Spieler baut. Der Platz ist immer einer, den das Spiel erlaubt (canPlaceSpecial): das nächste erlaubte Feld, eines auf halbem
 *   Weg, eines am Rand; haus = das nächste erlaubte Feld, auf dem im Dorf ohne Kauf binnen 150 Tagen ein Wohnhaus stünde (der ungünstige Fall, der Platztausch muss greifen). auto = ohne Platz gekauft wie in älteren Messungen; das Spiel setzt den Bau dann selbst, im großen Dorf auch auf ein stehendes Haus. Das kann kein Spieler.
 *   OHNE_TAUSCH=1: Gegenprobe ohne Platztausch. Auf künftigen Hausplätzen muss sie Rückstände zeigen, sonst konnte der Lauf keinen finden.
 *   RESERVE=0.25: eine andere Reserve der Vorschau am Grunddorf als GRUND_RESERVE.
 *   Regel 0: ohne Nahrungskopplung (niemand wird durch Nahrung begrenzt), alle übrigen Regeln des Zeitpunkts gelten. Trennt, ob ein Rückstand aus der Kopplung kommt.
 * Käufe mit Komma, + verbindet Stufen, „@frage:antwort:preis“ ist eine Antwort. Haushalte zählen zweifach: belegte Plätze (`n`) und Bewohner
 * samt Wanderschaft und Bränden (`h`); Rückstand ist, was in beiden fehlt. nur_h: Tage, an denen nur `h` fehlt (Brand oder Wanderer trifft andere).
 */
import { HOME_SIZES, belegtePlaetze, householdsOf, townTiles } from "../../src/game/households";
import { LOCATIONS } from "../../src/game/simulation/profiles";
import { setRealm } from "../../src/game/time";
import { dorftag, type Bestand } from "../../src/game/versorgung/dorftag";
import { GRUNDDORF_TEST } from "../../src/game/versorgung/grunddorf-ab";
import { grundtag, type Grundstand } from "../../src/game/versorgung/grunddorf";
import { KOPPLUNGSSTART_TEST } from "../../src/game/versorgung/kopplungsstart";
import { parameterSatz, pruefSatz, wert, type Parameter } from "../../src/game/versorgung/parameter";
import { anfangsbestandFuer, ersterTag, inGruendungsfolge, tageseingabe } from "../../src/game/versorgung/versorgungstag";
import { gekoppelterTag } from "../../src/game/versorgung/zuzug";
import { appendFileSync } from "node:fs";
import { PLATZTAUSCH_TEST } from "../../src/game/platztausch";
import { residentTax } from "../../src/game/resident-tax";
import { MAP, SPECIAL_KIND, canPlaceSpecial, effAge, radiusOf, reachOf, specialSites, structureAt, townDist, type Seed } from "../../src/game/world";

type Stand = { zuzug: Seed["zuzug"]; n: number | null; bestand: Bestand; grund: Grundstand | null };
type Tag = Stand & { mangel: boolean; gehalten: boolean; ohne: number };
if (process.env["OHNE_TAUSCH"]) PLATZTAUSCH_TEST["europe"] = Infinity;
const D = 864e5, [ort, gruendung, nach, satzung, beginn, liste, pruef = "60", regel = "3", ausbau = "jung", ertrag = "1"] = process.argv.slice(2) as string[];
if (!LOCATIONS[ort!] || !liste) { console.error("Aufruf: siehe Kopf der Datei"); process.exit(2); }
setRealm("europe"); const STEUER = process.env["STEUER"] === "1", VERLAUF = process.env["VERLAUF"] === "1", DATEI = process.env["TAGESWERTE"], PLATZ = process.env["PLATZ"] ?? "nah"; if (!/^(nah|mitte|rand|haus|auto)$/.test(PLATZ)) { console.error("PLATZ: nah, mitte, rand, haus oder auto"); process.exit(2); } if (process.env["RESERVE"]) GRUNDDORF_TEST.reserve = Number(process.env["RESERVE"]);
const P0 = parameterSatz(), P: Parameter = ertrag === "1" ? P0 : pruefSatz(Object.fromEntries(Object.keys(P0).filter((k) => k.startsWith("saison_")).map((k) => [k, wert(P0, k as never) * Number(ertrag)])) as Parameter);
const TAGE = Number(pruef), [x, y] = LOCATIONS[ort!]!.at, t0 = Date.parse(`${gruendung}T00:00:00Z`), ab = beginn === "-" ? t0 - 60 * D : Date.parse(`${beginn}T00:00:00Z`);
const grundlage = ["hunter", "fisher", "herbs", "granary", "backhaus", ...(ausbau === "satt" ? ["healer", "dairy", "beginen", "badestube", "library"] : []), "granary2", "backhaus2", "smokehouse"];
const bis = grundlage.filter((i) => !liste!.split(/[,+]/).includes(i)).map((item, i) => ({ item, at: t0 + (i + 1) * 0.5 * D }));
const nachbarn = [[40, 0], [-40, 0], [0, 41], [0, -41]].map(([a, b], i) => ({ id: `n${i}`, name: `n${i}`, owner: "", user_id: null, x: x! + a!, y: y! + b!, hue: 0, realm: "europe", created_at: new Date(t0 - (30 + i) * D).toISOString(), bought: [] }));
const s0 = { id: "s", name: "s", owner: "s", user_id: "s", x, y, hue: 0, realm: "europe", created_at: new Date(t0).toISOString(), charter: { path: satzung, at: t0 + D }, bought: bis, roads: nachbarn.map((n) => ({ target: n.id, at: t0 + D })) };
// Regelfassung 3 und alles, was denselben Zeitpunkt hat (kopplungsstart.ts), ab Kopplungsbeginn
if (regel === "3") { GRUNDDORF_TEST.ab = 0; KOPPLUNGSSTART_TEST.ab = ab; } else if (regel === "0") KOPPLUNGSSTART_TEST.ab = ab;
const welt = (s: object) => inGruendungsfolge([s, ...nachbarn] as unknown as Seed[]), S = (w: Seed[]) => w.find((s) => s.id === "s")!;
const mit = (w: Seed[], v: Pick<Stand, "zuzug">) => (v.zuzug ? w.map((s) => (s.id === "s" ? { ...s, zuzug: v.zuzug! } : s)) : w);
const rechne = (w0: Seed[], v: Stand, d: number): Tag => {
  // ein Kauf vor Kopplungsbeginn (negative Tage): bis dahin bucht niemand, der Anfangsbestand gehört zum Dorf mit dem Kauf
  if (regel === "0") return { ...v, mangel: false, gehalten: false, ohne: 0 };
  if (d < start) return { ...v, mangel: false, gehalten: false, ohne: 0 };
  if (d === start && zahltag <= start) v = { ...v, bestand: anfangsbestandFuer({ dorf: S(w0), welt: w0, stichtag: ab }).bestand };
  const w = mit(w0, v), dorf = S(w);
  if (regel === "2") { const q = gekoppelterTag({ dorf, welt: w, tag: d, bestand: v.bestand, bisher: v.n }, P); return { zuzug: q.dorf.zuzug, bestand: q.ergebnis.bestand, n: q.zuzug.haushalte, grund: null, mangel: q.ergebnis.ungedeckt > 0, gehalten: false, ohne: 0 }; }
  const q = grundtag({ dorf, welt: w, tag: d, bestand: v.bestand, grund: v.grund, ertrag: P, ungedeckt: (e) => e.ungedeckt,
    rechne: (a, b) => dorftag(tageseingabe({ dorf: a, welt: inGruendungsfolge(b), tag: d, bestand: v.bestand }).eingabe, P) });
  return { zuzug: q.dorf.zuzug, bestand: q.tag.bestand, n: q.zuzug.haushalte, grund: q.grund, mangel: q.tag.ungedeckt > 0, gehalten: q.gehalten, ohne: q.ohneWohnung };
};
const zahl = (w: Seed[], t: number) => { const s = S(w); const st = STEUER ? residentTax(s, w, t) : null; return { n: belegtePlaetze(s, w, t, townTiles(s, w, t).byKind)!, h: householdsOf(s, w, t).length, b: st?.population ?? 0, m: st?.income ?? 0 }; };
const leer = welt(s0), start = ersterTag(S(leer), ab), zahltag = start + 1 + Number(nach), at = t0 + (zahltag - 1) * D + 0.3 * D;
if (at < t0) { console.error(`Der Kauf läge ${((t0 - at) / D).toFixed(1)} Tage vor der Gründung`); process.exit(1); }
let vor: Stand = { zuzug: undefined, n: null, bestand: anfangsbestandFuer({ dorf: S(leer), welt: leer, stichtag: ab }).bestand, grund: null }, vorMangel = 0, vorGehalten = 0, vorOhne = 0;
const T0 = Date.now();
for (let d = start; d < zahltag; d++) { const q = rechne(leer, vor, d); if (VERLAUF) console.log(['#v', d, new Date(t0 + d * D).toISOString().slice(0, 10), q.n, q.grund?.haushalte, +q.gehalten, q.ohne, Math.round(q.bestand.getreide / 100), Math.round((q.grund?.getreide ?? 0) / 100)].join(';')); vorMangel += +q.mangel; vorGehalten += +q.gehalten; vorOhne += +(q.ohne > 0); vor = q; }
const ohne: { v: Tag; z: ReturnType<typeof zahl> }[] = [];
{ let v: Stand = vor; for (let d = zahltag; d < zahltag + TAGE; d++) { const q = rechne(leer, v, d); v = q; ohne.push({ v: q, z: zahl(mit(leer, q), t0 + d * D) }); } }
const jeTag = ((Date.now() - T0) / (zahltag - start + TAGE)).toFixed(0), e = ohne.at(-1)!;
console.log("gruendung;lage;satzung;ausbau;ertrag;kopplung_ab;kauf_tag;regel;kauf;rueckstandstage;groesster;erster_tag;nur_h;haushaltstage_mehr;stunden_mehr;mangeltage;gehalten;ohne_wohnung" + (STEUER ? ";kleinster_abstand;abstand_tag;bewohner_tage;bewohner_max;steuer_tage;steuer_max;steuer_erster;steuer_mehr" : ""));
console.log(`# ohne Kauf: ${e.z.n} Haushalte am Ende, Mangeltage ${vorMangel + ohne.filter((o) => o.v.mangel).length}, gehalten ${vorGehalten + ohne.filter((o) => o.v.gehalten).length}, ohne Wohnung ${vorOhne + ohne.filter((o) => o.v.ohne).length}, ${jeTag} ms je Tag`);
/** Die Käufe mit Plätzen: jeder Bau auf ein Feld, das canPlaceSpecial im Augenblick des Kaufs freigibt, die vorigen Käufe schon gesetzt. Stufen ab 2, Stiftungen und Gemeindebauten brauchen keinen. */
/** Steht auf dem Feld im Dorf ohne den Kauf später ein eigenes Wohnhaus (nicht das eines Nachbardorfs)? Gefragt alle zehn Tage. */
const spaeterHaus = (x: number, y: number) => ohne.some((o, i) => { if (i % 10 !== 9) return false; const b = structureAt(x, y, mit(leer, o.v), t0 + (zahltag + i) * D); return b?.seed.id === S(leer).id && !!HOME_SIZES[b.kind]; });
const gesetzt = (items: string[], v: Stand) => {
  const r: { item: string; at: number; x?: number; y?: number }[] = [];
  for (const [i, item] of items.entries()) {
    const kauf = { item, at: at + i }; if (PLATZ === "auto" || !SPECIAL_KIND[item]) { r.push(kauf); continue; }
    const w = mit(welt({ ...s0, bought: [...bis, ...r] }), v), s = S(w), rad = radiusOf(effAge(s, w, at)), ziel = PLATZ === "nah" || PLATZ === "haus" ? 0 : PLATZ === "mitte" ? rad / 2 : rad, R = Math.ceil(reachOf(s, rad) + 3), felder: { x: number; y: number; d: number }[] = [];
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) felder.push({ x: s.x + dx, y: s.y + dy, d: Math.abs(townDist(s.x + dx, s.y + dy, s) - ziel) });
    const erlaubt = (q: { x: number; y: number }) => canPlaceSpecial(item, q.x, q.y, s, w, at + i) === null; felder.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
    // haus: ist kein künftiger Hausplatz mehr frei, das nächste erlaubte Feld; die Ausgabe nennt jeden Platz
    const f = (PLATZ === "haus" ? felder.find((q) => erlaubt(q) && spaeterHaus(q.x, q.y)) : undefined) ?? felder.find(erlaubt); if (!f) throw new Error(`kein Platz für ${item}`);
    r.push({ ...kauf, x: f.x, y: f.y });
  }
  // wo gebaut wurde, und ob der Bau dort steht
  const w = mit(welt({ ...s0, bought: [...bis, ...r] }), v); for (const q of r) if (SPECIAL_KIND[q.item]) { const e = q.x === undefined ? [...specialSites(S(w))].find(([, a]) => a.kind === SPECIAL_KIND[q.item]) : null, x = q.x ?? e![0] % MAP, y = q.y ?? Math.floor(e![0] / MAP);
    console.log(`# ${q.item} auf ${x - S(w).x},${y - S(w).y}: dort steht ${structureAt(x, y, w, at + 1e3)?.kind}, ohne Kauf ${structureAt(x, y, mit(leer, v), at + 1e3)?.kind ?? "nichts"}, am Ende ${structureAt(x, y, mit(leer, ohne.at(-1)!.v), t0 + (zahltag + TAGE - 1) * D)?.kind ?? "nichts"}`); }
  return r;
};
for (const k of liste!.split(",")) {
  const frage = k.startsWith("@") ? k.slice(1).split(":") : null;
  const w0 = welt(frage ? { ...s0, decisions: [{ event: frage[0], choice: frage[1], cost: Number(frage[2]), at }] } : { ...s0, bought: [...bis, ...gesetzt(k.split("+"), vor)] });
  let v: Stand = vor, tage = 0, max = 0, nurH = 0, mehr = 0, erster = "", mangel = 0, gehalten = 0, knapp = 0, min = Infinity, minTag = "", bT = 0, bM = 0, sT = 0, sM = 0, sE = "", sSum = 0; const zeilen: string[] = [];
  for (let d = zahltag; d < zahltag + TAGE; d++) {
    const q = rechne(w0, v, d), t = t0 + d * D, o = ohne[d - zahltag]!, p = zahl(mit(w0, q), t), u = Math.min(p.h - o.z.h, p.n - o.z.n); v = q;
    mehr += p.n - o.z.n; mangel += +q.mangel; gehalten += +q.gehalten; knapp += +(q.ohne > 0);
    const tagName = new Date(t).toISOString().slice(0, 10); if (p.n - o.z.n < min) { min = p.n - o.z.n; minTag = tagName; }
    if (p.b < o.z.b) { bT++; bM = Math.max(bM, o.z.b - p.b); } if (p.m < o.z.m) { sT++; sM = Math.max(sM, o.z.m - p.m); sE ||= tagName; } sSum += p.m - o.z.m;
    if (DATEI) zeilen.push([gruendung, ort, satzung, nach, k, d, tagName, o.z.n, p.n, o.z.h, p.h, o.z.b, p.b, o.z.m, p.m].join(";"));
    if (p.n < o.z.n) { tage++; max = Math.max(max, o.z.n - p.n); erster ||= new Date(t).toISOString().slice(0, 10); } else if (u < 0) nurH++;
  }
  const te = t0 + (zahltag + TAGE - 1) * D;
  console.log([gruendung, ort, satzung, ausbau, ertrag, beginn, nach, regel, k, tage, max, erster, nurH, mehr, (effAge(S(w0), w0, te) - effAge(S(leer), leer, te)).toFixed(1), mangel, gehalten, knapp, ...(STEUER ? [min, minTag, bT, bM, sT, sM, sE, sSum] : [])].join(";")); if (DATEI) appendFileSync(DATEI, zeilen.join("\n") + "\n");
}
