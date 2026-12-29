/**
 * FT3-3 P4 – taggenaue und dorfgenaue Bemessung der Startausstattung mit Wachstum (docs/ft3-3-e9-bemessung.md).
 * REINE MESSUNG für eine Entscheidungsvorlage: keine Regel, kein Vorschlag, nirgends im Spiel benutzt. E9 selbst (versorgungstag.ts),
 * Rechenkern und Parameter bleiben unverändert und werden hier nur gelesen.
 *
 * Eingabe sind Dorfverläufe aus der Simulation (docs/ft3-3/e9-bemessung-verlaeufe.csv.gz, Lauf E9_LAUF=verlauf): je Dorftag Esser,
 * Arbeitskräfte, Felder und Stellen. Ein Verlauf wird auf jeden Gründungstag gelegt; nur die Jahreszeit wandert mit.
 *
 * `rechneTag` rechnet dorftag.ts für diese Zustände nach (ohne Gäste, Waisen und Hochwasser) und ist nötig, weil hier rund eine
 * Milliarde Dorftage anfallen. Der Test vergleicht beide Wege auf Hundertstel genau.
 */
import { saisonAn } from "../eingabe";
import { saisonfaktor, type Eingabe } from "../dorftag";
import { parameterSatz, wert } from "../parameter";
import { breibedarfJeTag, TAG_MS } from "../versorgungstag";

const P = parameterSatz(), w = (n: Parameters<typeof wert>[1]) => wert(P, n);
export const JAHR = 365;

/** Ein Dorftag eines Verlaufs. */
export type Stand = Readonly<{ esser: number; arbeitskraefte: number; felder: number; bauern: number; weiden_bestellt: number; fischer: number; jaeger: number; muehle: number; baecker: number; kaeser: number; molkerei: number; leuchtturm1: number; kornspeicher: number; speicher2: number; speicher3: number; geselle: number }>;
export type Verlauf = Readonly<{ profil: string; satzung: string; standort: string; art: string; gruendung: string; tage: readonly Stand[] }>;

export function leseVerlaeufe(text: string): Verlauf[] {
  const [kopf, ...zeilen] = text.trim().split("\n").map((z) => z.split(";")), m = new Map<string, { k: string[]; tage: Stand[] }>();
  for (const z of zeilen) {
    const o = Object.fromEntries(kopf!.map((s, i) => [s, z[i]!])), k = [o["profil"]!, o["satzung"]!, o["standort"]!, o["art"]!, o["gruendung"]!], s = k.join(" ");
    const e = m.get(s) ?? { k, tage: [] }; m.set(s, e);
    if (Number(o["dorftag"]) !== e.tage.length + 1) throw new Error(`Verlauf ${s}: Dorftag ${o["dorftag"]} fehlt oder steht falsch`);
    e.tage.push(Object.fromEntries(Object.entries(o).slice(5).map(([a, b]) => [a, Number(b)])) as unknown as Stand);
  }
  return [...m.values()].map(({ k, tage }) => ({ profil: k[0]!, satzung: k[1]!, standort: k[2]!, art: k[3]!, gruendung: k[4]!, tage }));
}

/** Jahreszeitfaktoren je Kalendertag ab dem 1. Januar 2027 (Tagesmitte), einmal gerechnet. */
const NULLTAG = Date.UTC(2027, 0, 1), FAKTOREN = Array.from({ length: 4 * 366 }, (_, i) => {
  const s = saisonAn(NULLTAG + i * TAG_MS + TAG_MS / 2);
  return { g: saisonfaktor(P, "getreide", s, false), we: saisonfaktor(P, "weide", s, false), f: saisonfaktor(P, "fisch", s, false), fl: saisonfaktor(P, "fisch", s, true), wi: saisonfaktor(P, "wild", s, false) };
});
const Z = { brei: w("naehrwertBrei"), brot: w("naehrwertBrot"), fisch: w("naehrwertFisch"), wild: w("naehrwertWild"), kaese: w("naehrwertKaese"), mehl: w("naehrwertMehlOhneBaecker"), acker: w("ertragAcker"), weide: w("ertragWeide"), eFisch: w("ertragFisch"), eWild: w("ertragWild"),
  muehle: w("muehleJeKraft"), backen: w("baeckerJeKraft"), kaesen: w("kaeserJeKraft"), mehlJe: w("mehlJeGetreide"), brotJe: w("brotJeMehl"), kaeseJe: w("kaeseJeMilch"), mehlTage: w("mehlvorratTage"), kaeseTage: w("kaesevorratTage"), grenze: w("getreideGrundgrenzeTage"), b1: w("bonusKornspeicher"), b2: w("bonusSpeicher2"), b3: w("bonusSpeicher3"), b4: w("bonusBauernmarkGeselle") };
const h = (x: number) => Math.round(x * 100);
/** Ertrag von n Feldern, Feld für Feld addiert wie im Kern (sonst weicht die Rundung ab), je Tag einmal gerechnet. Acker und Weide sind gleich. */
const summen: Float64Array[] = [], MAX_FELDER = 3000;
if (Z.acker !== Z.weide || FAKTOREN.some((f) => f.g !== f.we)) throw new Error("Weide und Acker tragen verschieden, der Nachrechner setzt gleiche Erträge voraus");
function ernte(n: number, kalendertag: number): number {
  let s = summen[kalendertag];
  if (!s) { s = summen[kalendertag] = new Float64Array(MAX_FELDER); const je = Z.acker * FAKTOREN[kalendertag]!.g; for (let i = 1; i < MAX_FELDER; i++) s[i] = s[i - 1]! + je; }
  if (n >= MAX_FELDER) throw new Error("zu viele Felder"); return s[n]!;
}

/** Vorräte am Tagesende in Hundertsteln; Tageswaren verderben und stehen hier nicht. */
export type Lager = { getreide: number; mehl: number; kaese: number };
export const grenzeVon = (s: Stand) => h(Z.grenze * s.esser / Z.brei) + h((s.kornspeicher ? Z.b1 : 0) + (s.speicher2 ? Z.b2 : 0) + (s.speicher3 ? Z.b3 : 0) + (s.geselle ? Z.b4 : 0));

/** Ein Tag; ändert `l` und gibt den ungedeckten Bedarf zurück (Mahlzeiten in Hundertsteln). Schritte und Rundung wie dorftag.ts. */
export function rechneTag(s: Stand, kalendertag: number, l: Lager): number {
  const f = FAKTOREN[kalendertag]!, bedarf = h(s.esser);
  let frei = Math.max(0, Math.floor(s.arbeitskraefte)) - s.bauern;
  const fischer = Math.min(frei, s.fischer); frei -= fischer;
  const jaeger = Math.min(frei, s.jaeger); frei -= jaeger;
  const alsWeide = s.weiden_bestellt, getreide = h(ernte(s.molkerei ? s.bauern - alsWeide : s.bauern, kalendertag)), weide = s.molkerei ? h(ernte(alsWeide, kalendertag)) : 0;
  const fisch = h(fischer * Z.eFisch * (s.leuchtturm1 ? f.fl : f.f)), wild = h(jaeger * Z.eWild * f.wi);
  const stellen = (n: number, ein: number, je: number) => Math.min(frei, n, Math.ceil(ein / h(je)));
  const moeglich = l.getreide + getreide + weide, mueller = stellen(s.muehle, moeglich, Z.muehle); frei -= mueller;
  const mehlMoeglich = l.mehl + Math.round(Math.min(moeglich, h(mueller * Z.muehle)) * Z.mehlJe), baecker = stellen(s.baecker, mehlMoeglich, Z.backen); frei -= baecker;
  const milchRaum = Math.ceil(Math.max(0, Math.round(Z.kaeseTage * bedarf / Z.kaese) - l.kaese) / Z.kaeseJe), milchMoeglich = Math.min(weide, milchRaum), kaeser = stellen(s.molkerei ? s.kaeser : 0, milchMoeglich, Z.kaesen);
  const milch = Math.min(milchMoeglich, h(kaeser * Z.kaesen));
  l.getreide += getreide + weide - milch;
  const brotNoetig = Math.ceil(Math.max(0, bedarf - Math.round(fisch * Z.fisch + wild * Z.wild)) / Z.brot), backBedarf = Math.min(h(baecker * Z.backen), Math.ceil(brotNoetig / Z.brotJe));
  const mahlen = Math.min(l.getreide, h(mueller * Z.muehle), Math.ceil(Math.max(0, Math.round(backBedarf * Z.mehlTage) - l.mehl) / Z.mehlJe));
  l.getreide -= mahlen; l.mehl += Math.round(mahlen * Z.mehlJe);
  const backen = Math.min(l.mehl, backBedarf); l.mehl -= backen;
  l.kaese += Math.round(milch * Z.kaeseJe);
  let offen = bedarf;
  const iss = (da: number, nw: number) => { if (offen <= 0 || da <= 0) return 0; const m = Math.min(da, Math.ceil(offen / nw)); offen -= Math.min(offen, Math.round(m * nw)); return m; };
  iss(Math.round(backen * Z.brotJe), Z.brot); iss(fisch, Z.fisch); iss(wild, Z.wild);
  l.kaese -= iss(l.kaese, Z.kaese); l.mehl -= iss(l.mehl, Z.mehl); l.getreide -= iss(l.getreide, Z.brei);
  l.getreide = Math.min(l.getreide, grenzeVon(s));
  return offen;
}

/** Dieselbe Eingabe für dorftag.ts (nur Vergleich im Test). */
export const alsEingabe = (s: Stand, kalendertag: number, l: Lager): Eingabe => ({
  saison: saisonAn(NULLTAG + kalendertag * TAG_MS + TAG_MS / 2), personen: Array.from({ length: s.esser }, () => ({ rolle: "buerger" as const })), arbeitskraefte: s.arbeitskraefte,
  // die bestellten Weiden zuerst: Nur ihre Zahl unter den bestellten Feldern zählt
  felder: Array.from({ length: s.felder }, (_, i) => ({ kachel: i, art: i < s.weiden_bestellt ? "weide" as const : "acker" as const, betroffen: 0 })),
  gebaeude: { fischer: s.fischer, jaeger: s.jaeger, muehle: s.muehle, baecker: s.baecker, kaeser: s.kaeser, molkerei: !!s.molkerei, erntedankhalle3: false, leuchtturm1: !!s.leuchtturm1, kornspeicher: !!s.kornspeicher, speicher2: !!s.speicher2, speicher3: !!s.speicher3, bauernmarkGeselle: !!s.geselle },
  bestand: { getreide: l.getreide, mehl: l.mehl, brot: 0, fisch: 0, wild: 0, kaese: l.kaese } });

// ------------------------------------------------------------------------------------------------ Wachstumsannahmen

/**
 * Annahmen über das Tempo, keine FT4-Regeln: Am Kalendertag n steht das Dorf auf dem Stand eines Tages seines simulierten Verlaufs.
 * Esser, Arbeitskräfte, Felder und Bauten verzögern sich gemeinsam.
 */
export const TEMPO: readonly (readonly [string, string, (n: number) => number])[] = [
  ["bisher", "wachstum", (n) => n], ["halb", "wachstum", (n) => Math.floor(n / 2)], ["viertel", "wachstum", (n) => Math.floor(n / 4)], ["zehntel", "wachstum", (n) => Math.floor(n / 10)],
  ["pause-90", "wachstum", (n) => Math.max(0, n - 90)], ["pause-180", "wachstum", (n) => Math.max(0, n - 180)], ["tag30-pause-180", "wachstum", (n) => (n < 30 ? n : Math.max(29, n - 180))],
  ["ohne-kaeufe", "ohne-kaeufe", (n) => n], ["stillstand", "wachstum", () => 0],
];

export type Lauf = { mangel: [number, number]; ungedeckt: [number, number]; erster: number; letzter1: number; laengster: number };
/** Zwei Jahre ab `kalendertag` (0 = 1. Januar 2027). `folge[n]` ist der Stand am Tag n. `bricht` hält beim ersten Mangel des ersten Jahres an. */
export function laufe(folge: readonly Stand[], kalendertag: number, start: number, tage = 2 * JAHR, bricht = false): Lauf {
  const l: Lager = { getreide: start, mehl: 0, kaese: 0 }, o: Lauf = { mangel: [0, 0], ungedeckt: [0, 0], erster: 0, letzter1: 0, laengster: 0 };
  let am = 0;
  for (let n = 0; n < tage; n++) {
    const u = rechneTag(folge[n]!, kalendertag + n, l), j = n < JAHR ? 0 : 1;
    if (u > 0) { o.mangel[j]!++; o.ungedeckt[j]! += u; o.erster ||= n + 1; if (!j) o.letzter1 = n + 1; o.laengster = Math.max(o.laengster, ++am); if (bricht) return o; } else am = 0;
  }
  return o;
}
/** Geschützter Vorrat (Modell wie in e9-neugruendung.test.ts, seit 21.12.2026 verworfen, hier nur als Mengenmaß): füllt jeden Morgen auf einen Tag Breibedarf auf und verdirbt nicht. */
function haeltGeschuetzt(folge: readonly Stand[], kalendertag: number, topf: number): boolean {
  const l: Lager = { getreide: 0, mehl: 0, kaese: 0 };
  for (let n = 0; n < JAHR; n++) { const s = folge[n]!, x = Math.min(topf, Math.max(0, breibedarfJeTag(s.esser) - l.getreide)); l.getreide += x; topf -= x; if (rechneTag(s, kalendertag + n, l) > 0) return false; }
  return true;
}
const kleinste = (haelt: (garben: number) => boolean, hi: number) => { let lo = -1; while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (haelt(m)) hi = m; else lo = m; } return hi; };
/** Kleinster am ersten Tag eingebuchter Vorrat (ganze Garben) ohne Mangel im ersten Jahr; null = mit keinem, weil der Überschuss an der Getreidegrenze verdirbt. */
export function noetigDirekt(folge: readonly Stand[], kalendertag: number): number | null {
  const ok = (g: number) => laufe(folge, kalendertag, g * 100, JAHR, true).mangel[0] === 0, hi = Math.ceil(grenzeVon(folge[0]!) / 100) + 2 * folge[0]!.esser;
  return ok(hi) ? kleinste(ok, hi) : null;
}
export function noetigGeschuetzt(folge: readonly Stand[], kalendertag: number): number {
  let hi = 1000; while (!haeltGeschuetzt(folge, kalendertag, hi * 100)) { hi *= 2; if (hi > 1e8) throw new Error("kein Vorrat reicht"); }
  return kleinste((g) => haeltGeschuetzt(folge, kalendertag, g * 100), hi);
}
/** Trägt sich ein festgehaltener Stand dauerhaft selbst? Drittes Jahr ohne Startvorrat, Gründung am 4. Januar. */
export function traegtSich(s: Stand): boolean {
  const l: Lager = { getreide: 0, mehl: 0, kaese: 0 };
  for (let n = 0; n < 3 * JAHR; n++) if (rechneTag(s, 3 + n, l) > 0 && n >= 2 * JAHR) return false;
  return true;
}
/** Bauern eines Stands, dem Felder oder Esser geändert wurden (Schritt 1 in dorftag.ts), nur ohne Mühle und Bäcker. */
export function neuBesetzt(s: Stand): Stand {
  if (s.baecker) throw new Error("nur für Stände ohne Bäcker");
  const ziel = Math.ceil(s.esser / Z.brei * (1 + w("winterreserveAnteil")) / Z.acker), bauern = Math.min(Math.floor(s.arbeitskraefte), Math.floor(s.felder * w("kraefteJeFeld")), ziel);
  return { ...s, bauern, weiden_bestellt: Math.min(s.weiden_bestellt, bauern) };
}
/** E9-Tabelle, mit der am 21.12.2026 gemessen wurde (November 66). Die gespeicherten Messdaten hängen an ihr; das Spiel hat seit der Änderung vom 29.12.2026 November 67. */
export const E9_MESSUNG: readonly number[] = [88, 61, 35, 23, 11, 0, 0, 0, 0, 17, 66, 112];
export const e9Tage = (kalendertag: number) => E9_MESSUNG[new Date(NULLTAG + kalendertag * TAG_MS).getUTCMonth()]!;
export const datumVon = (kalendertag: number) => new Date(NULLTAG + kalendertag * TAG_MS);
/** Verlauf für einen Gründungstag: die Simulation, deren Gründung im selben Halbjahr liegt. */
export const verlaufFuer = (alle: readonly Verlauf[], dorf: Pick<Verlauf, "profil" | "satzung" | "standort">, art: string, kalendertag: number) => {
  const l = alle.filter((v) => v.profil === dorf.profil && v.satzung === dorf.satzung && v.standort === dorf.standort && v.art === art && v.tage.length >= 2 * JAHR), datum = art === "wachstum" && kalendertag >= 181 ? "07-04" : "01-04", v = l.find((x) => x.gruendung === datum);
  if (!v) throw new Error(`Verlauf fehlt: ${dorf.profil} ${dorf.standort} ${art} ${datum}`); return v;
};
export const KURZ: Record<string, string> = { regelmaessig: "R", sparsam: "S", optimierer: "O", gelegenheit: "G" };
export const name = (v: Pick<Verlauf, "profil" | "standort">) => `${KURZ[v.profil]}-${v.standort}`;
/** Zwei Jahre des Dorfs ab dem Gründungstag `t` unter einer Tempoannahme. */
export const folgeFuer = (alle: readonly Verlauf[], d: Verlauf, art: string, zeit: (n: number) => number, t: number): Stand[] => { const v = verlaufFuer(alle, d, art, t); return Array.from({ length: 2 * JAHR }, (_, n) => v.tage[zeit(n)]!); };
