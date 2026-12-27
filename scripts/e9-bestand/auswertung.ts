/** Stufe 3, Schritt 4: Tabellen, Gruppen, Abnahme und Bericht. Gleicher Export, gleicher Code: Zeichen für Zeichen dieselben Dateien. */
import { leseExport, TAG, type Welt } from "./einlesen";
import { GAESTE_TAGE, ganzesJahr, JAHR, rechneKarte, stichtage, zeitraumFuer, type Dorfergebnis, type Monatslauf, type Reihe, type Rueckschau, type Zeitraum } from "./rechnung";
import { BESCHLUSS_TAGE } from "./beschluss";
import { gelockert, steuerabgleich, Steuerabweichung, type Abgleich, type Abgleichregel } from "./steuerabgleich";

export type Auftrag = Readonly<{ exporte: readonly { quelle: string; text: string; sha256?: string }[]; regel?: Abgleichregel; /** ohne Angabe zwei Jahre ab dem Tag nach dem Export */ zeitraum?: Partial<Zeitraum>; ohneZahlen?: boolean; codestand?: string; melde?: (text: string) => void }>;
/**
 * Maßstäbe nach der Klarstellung von Stephan (24.12.2026). Verbindlich für Bestandsdörfer sind nur die zulässigen Aktivierungstage;
 * die zwölf Monate sind Diagnose; Neugründungen sind ein eigener Nachweis. Formal bestanden meldet das Werkzeug nie: Das entscheidet Stephan.
 */
export type Abnahme = Readonly<{
  /** verbindlich: Dörfer mit Mangel bei Start an einem zulässigen Tag (Normaljahr, ohne Gäste, stehendes Dorf) */ imFenster: string[]; /** dieselben, getrennt nach der Datenlage */ bestaetigt: string[]; unbestaetigt: string[]; /** Dörfer mit Mangel, wenn auch junge Dörfer mit dem beobachteten Stand gerechnet werden */ beobachtet: string[]; /** rechnerisch erfüllt; keine formale Abnahme */ kriteriumErfuellt: boolean;
  /** was der formalen Abnahme aus diesem Lauf entgegensteht */ offen: string[];
  /** Diagnose: Mangel bei Start am Ersten eines der zwölf Monate; davon auch im zweiten Jahr */ zwoelfMonate: string[]; dauerhaft: string[];
}>;
export type Auswertung = Readonly<{ welten: Welt[]; abgleich: Abgleich; zeitraum: Zeitraum; doerfer: Dorfergebnis[]; ohneTag: string[]; abnahme: Abnahme; dateien: Record<string, string> }>;

const MONATE = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
export const groessenklasse = (n: number) => (n < 50 ? "unter 50" : n < 150 ? "50–149" : n < 300 ? "150–299" : n < 1000 ? "300–999" : "ab 1000");
export const altersklasse = (t: number) => (t < 15 ? "unter 15 Tage" : t < 30 ? "15–29 Tage" : t < 45 ? "30–44 Tage" : t < 60 ? "45–59 Tage" : t < 90 ? "60–89 Tage" : t < 180 ? "90–179 Tage" : t < 365 ? "180–364 Tage" : "ab 365 Tage");
const GROESSEN = ["unter 50", "50–149", "150–299", "300–999", "ab 1000"], ALTER = ["unter 15 Tage", "15–29 Tage", "30–44 Tage", "45–59 Tage", "60–89 Tage", "90–179 Tage", "180–364 Tage", "ab 365 Tage"];
const CHARAKTER: Record<string, string> = { grain: "Ebene (grain)", workshop: "Hügelland (workshop)", gateway: "Küste und Fluss (gateway)" };

const tagIso = (t: number) => new Date(t).toISOString().slice(0, 10);
const g = (x: number) => x / 100;   // Hundertstel → Garben bzw. Mahlzeiten, ungerundet
const zahl = (x: number, stellen = 0) => x.toFixed(stellen).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, (_, __, i: number, t: string) => (t.indexOf(",") >= 0 && i > t.indexOf(",") ? "" : "."));
const prozent = (u: number, b: number) => (b ? (100 * u) / b : 0);
const median = (a: number[]) => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y); return b[(b.length - 1) >> 1]!; };
const csv = (kopf: string[], zeilen: (string | number | null)[][]) => [kopf, ...zeilen].map((z) => z.map((x) => (x === null ? "" : String(x))).join(";")).join("\n") + "\n";
const tabelle = (kopf: string[], zeilen: string[][]) => [kopf, kopf.map(() => "---"), ...zeilen].map((z) => `| ${z.join(" | ")} |`).join("\n");

type Moeglich = Extract<Rueckschau, { moeglich: true }>;
const lauf = (d: Dorfergebnis, monat: number, start: Monatslauf["start"], ertrag: Monatslauf["ertrag"] = "normal", gaeste = false) => d.monate.find((x) => x.monat === monat && x.start === start && x.ertrag === ertrag && x.gaeste === gaeste)!;
const haupt = (d: Dorfergebnis) => Array.from({ length: 12 }, (_, m) => lauf(d, m + 1, "erster"));
const zurueck = (d: Dorfergebnis, art: Moeglich["art"]) => { const r = d.rueckschau.find((x) => x.art === art)!; return r.moeglich ? r : null; };
const mangelBisJuni = (r: Moeglich) => r.ohneGaeste.mangeltage + r.danach.mangeltage, prognoseBisJuni = (r: Moeglich) => r.prognose.mangeltage + r.prognoseDanach.mangeltage;
const fehlt = (r: Moeglich) => r.ohneGaeste.ungedeckt + r.danach.ungedeckt, fehltPrognose = (r: Moeglich) => r.prognose.ungedeckt + r.prognoseDanach.ungedeckt;
/**
 * Ursache eines Mangels der Rückschau, gemessen am Dorf, das auf dem Stand des Stichtags stehen geblieben wäre: Hätte E9 dafür
 * gereicht, ist es allein das Wachstum (FT4); fehlt auch dort etwas, aber weniger, beides gemeinsam; sonst die Startausstattung.
 */
export const URSACHEN = ["Startausstattung", "nur Wachstum", "Startausstattung und Wachstum"] as const;
export const ursache = (r: Moeglich): (typeof URSACHEN)[number] | "kein Mangel" => (!fehlt(r) ? "kein Mangel" : !fehltPrognose(r) ? "nur Wachstum" : fehlt(r) > fehltPrognose(r) ? "Startausstattung und Wachstum" : "Startausstattung");
const gewachsen = (r: Moeglich) => ursache(r) === "nur Wachstum" || ursache(r) === "Startausstattung und Wachstum";

export function abnahme(welten: readonly Welt[], abgleich: Abgleich, regel: Abgleichregel | undefined, doerfer: readonly Dorfergebnis[], ohneTag: readonly string[], zeitraum: Zeitraum): Abnahme {
  const imFenster = doerfer.filter((d) => d.fenster.some((x) => x.r.mangeltage)).map((d) => d.dorf), zwoelfMonate = doerfer.filter((d) => haupt(d).some((x) => x.r.mangeltage)).map((d) => d.dorf);
  const offen: string[] = [], falsch = abgleich.zeilen.filter((z) => z.gebucht !== z.berechnet).length, unbestaetigt = doerfer.filter((d) => !d.bestaetigt).length, alt = welten.filter((w) => w.fassung === 1).length;
  if (imFenster.length) offen.push(`Das rechnerische Kriterium ist nicht erfüllt (${imFenster.length} Dörfer).`);
  if (!ganzesJahr(zeitraum)) offen.push("Der Prüfzeitraum enthält nicht jeden zulässigen Aktivierungstag eines Jahres; das Kriterium ist nur für die gerechneten Tage geprüft.");
  if (gelockert(regel)) offen.push(`Der beschlossene Steuerabgleich ist nicht bestanden oder nicht geprüft: Dieser Lauf benutzt eine gelockerte Regel. ${falsch} von ${abgleich.zeilen.length} Quittungen weichen ab, ungelöst. Die Regel gilt nur für den Export, für den Stephan sie ausdrücklich beschlossen hat.`);
  if (unbestaetigt) offen.push(`${unbestaetigt} von ${doerfer.length} Dörfern sind nicht aktuell durch eine Steuerquittung bestätigt. Sie sind gerechnet; ihr Ergebnis belegt weder Mangelfreiheit noch Mangel.`);
  if (alt) offen.push(`${alt} von ${welten.length} Exporten sind Fassung 1 ohne Zeilenzahlen.`);
  if (ohneTag.length) offen.push(`${ohneTag.length} von ${doerfer.length} Dörfern hatten beim Export noch keinen vollendeten Dorftag. Sie sind allein als Prognose gerechnet, ohne beobachteten Stand und ohne Quittung.`);
  const mangelnde = doerfer.filter((d) => d.fenster.some((x) => x.r.mangeltage)), namen = (l: readonly Dorfergebnis[]) => l.map((d) => d.dorf);
  return { imFenster, bestaetigt: namen(mangelnde.filter((d) => d.bestaetigt)), unbestaetigt: namen(mangelnde.filter((d) => !d.bestaetigt)), beobachtet: namen(doerfer.filter((d) => d.fenster.some((x) => (x.beobachtet?.r ?? x.r).mangeltage))), kriteriumErfuellt: doerfer.length > 0 && !imFenster.length, offen, zwoelfMonate, dauerhaft: doerfer.filter((d) => haupt(d).some((x) => x.jahr2)).map((d) => d.dorf) };
}

export const DATENLAGE = ["aktuell bestätigt", "nicht aktuell bestätigt"] as const;
export const datenlage = (d: Pick<Dorfergebnis, "bestaetigt">) => DATENLAGE[d.bestaetigt ? 0 : 1];
const grundlage = (d: Dorfergebnis) => (d.neu ? "prognose ohne vollendeten Dorftag" : d.prognose ? "prognose" : "beobachtet");
/** Zulässige Stichtage ohne gerechneten Mangel in irgendeinem dieser Dörfer, zu lückenlosen Abschnitten zusammengefasst (Zeitpunkte, beide eingeschlossen). */
export function mangelfrei(ds: readonly Dorfergebnis[], z: Zeitraum): { von: number; bis: number }[] {
  const mangel = new Set(ds.flatMap((d) => d.fenster.filter((x) => x.r.mangeltage).map((x) => x.stichtag))), aus: { von: number; bis: number }[] = [];
  for (const { stichtag: t } of stichtage(z)) { if (mangel.has(t)) continue; const l = aus.at(-1); if (l && l.bis === t - TAG) l.bis = t; else aus.push({ von: t, bis: t }); }
  return aus;
}

/** Der ganze Ablauf. Ein fehlerhafter Export wirft Exportfehler, eine nicht bestätigte Welt Steuerabweichung; dann entsteht keine E9-Zahl. */
export function werteAus(a: Auftrag): Auswertung {
  const welten = a.exporte.map((e) => leseExport(e.text, e.quelle, a.ohneZahlen ? { ohneZahlen: true } : {})).sort((x, y) => (x.karte < y.karte ? -1 : 1));
  if (!welten.length) throw new Error("kein Export angegeben");
  if (new Set(welten.map((w) => w.karte)).size !== welten.length) throw new Error("dieselbe Karte ist mehrfach angegeben");
  const zeitraum = zeitraumFuer(Math.max(...welten.map((w) => w.exportiert)), a.zeitraum);
  a.melde?.(`${welten.length} Karten gelesen, Steuerabgleich läuft`);
  const abgleich = steuerabgleich(welten, a.regel);
  if (abgleich.verstoesse.length) throw new Steuerabweichung(abgleich);
  const doerfer: Dorfergebnis[] = [], ohneTag: string[] = [];
  for (const w of welten) { const r = rechneKarte(w, abgleich.bestaetigt, zeitraum); doerfer.push(...r.doerfer); ohneTag.push(...r.ohneTag); a.melde?.(`${w.karte}: ${r.doerfer.length} Dörfer`); }
  const erwartet = welten.reduce((n, w) => n + w.input.seeds.length, 0); if (doerfer.length !== erwartet) throw new Error(`${doerfer.length} von ${erwartet} Dörfern gerechnet. Auswertung angehalten`);
  const ab = abnahme(welten, abgleich, a.regel, doerfer, ohneTag, zeitraum);
  return { welten, abgleich, zeitraum, doerfer, ohneTag, abnahme: ab, dateien: { "doerfer.csv": doerferCsv(doerfer), "aktivierungstage.csv": tageCsv(doerfer), "monate.csv": monateCsv(doerfer), "rueckschau.csv": rueckschauCsv(doerfer), "steuerabgleich.csv": abgleichCsv(abgleich), "BERICHT.md": bericht(a, welten, abgleich, zeitraum, doerfer, ohneTag, ab) } };
}

/** Grenze der Prüfung (Nachprüfung 24.12.2026), steht in jedem Bericht. */
const GRENZE_KAEUFE = [
  "Fehlen Käufe schon in der SQL-Abfrage, stimmt auch die mitgelieferte Zeilenzahl, denn sie zählt mit demselben Filter. Der Steuerabgleich erkennt das nicht zuverlässig: Er vergleicht nur Einwohnerzahlen. Fehlende Fischer, Jäger oder Kornspeicher ändern die Versorgung, aber nicht unbedingt die Einwohnerzahl.",
  "Die aktuelle Abfrage (`02_export_lesend.sql`) filtert die Käufe richtig: Der Test `src/lib/e9-bestand-sql.pg.test.ts` vergleicht den Export an Testdaten Zeile für Zeile mit dem, was der Server lädt. Dieser Lauf selbst belegt nicht, dass der vorliegende Export vollständig ist.",
];

export const abgleichCsv = (a: Abgleich) => csv(["dorf", "dorftag", "gebucht", "berechnet", "differenz", "im_pruefzeitraum"], a.zeilen.map((z) => [z.dorf, z.tag, z.gebucht, z.berechnet, z.berechnet - z.gebucht, z.zaehlt ? "ja" : "nein"]));
const doerferCsv = (ds: readonly Dorfergebnis[]) => csv(["dorf", "karte", "aktuell_bestaetigt", "grundlage", "charakter", "gruendungsmonat", "alter_tage", "spieler", "einwohner", "esser", "esser_prognose_ende_schonfrist", "waisen", "arbeitskraefte", "baecker", "feldkacheln", "getreidegrenze_garben", "e9_dezember_garben", "zulaessige_tage_mit_mangel", "monate_mit_mangel", "hoechste_mangeltage", "mangeltage_jahr2"],
  ds.map((d) => { const h = haupt(d); return [d.dorf, d.karte, d.bestaetigt ? "ja" : "nein", grundlage(d), d.charakter, d.gegruendet, d.alter, d.spieler ? "ja" : "nein", d.einwohner, d.esser, d.prognose?.esser ?? null, d.waisen, d.arbeitskraefte, d.baecker, d.feldkacheln, g(d.grenze), g(h[11]!.e9), d.fenster.filter((x) => x.r.mangeltage).length, h.filter((x) => x.r.mangeltage).length, Math.max(...h.map((x) => x.r.mangeltage)), Math.max(...h.map((x) => x.jahr2!))]; }));
const REIHE = ["mangeltage", "erster_mangel_tag", "laengster_mangel_tage", "ungedeckt_mahlzeiten", "bedarf_mahlzeiten", "niedrigster_bestand_garben", "mangeltage_vor_ernte", "ungedeckt_vor_ernte_mahlzeiten", "bestand_nach_ernte_garben", "endbestand_garben"];
const werte = (r: Reihe) => [r.mangeltage, r.ersterMangel || null, r.laengster, g(r.ungedeckt), g(r.bedarf), g(r.niedrigster), r.vorErnteTage, g(r.vorErnteUngedeckt), r.nachErnte === null ? null : g(r.nachErnte), g(r.ende)];
const monateCsv = (ds: readonly Dorfergebnis[]) => csv(["dorf", "stichtag", "monat", "start_am", "aktivierung_zulaessig", "ertrag", "gaeste", "e9_garben", ...REIHE, "mangeltage_jahr2"],
  ds.flatMap((d) => d.monate.map((x) => [d.dorf, tagIso(x.stichtag), x.monat, x.start, x.imFenster ? "ja" : "nein", x.ertrag, x.gaeste ? "mit" : "ohne", g(x.e9), ...werte(x.r), x.jahr2])));
/** Der verbindliche Maßstab der Bestandsdörfer, eine Zeile je Dorf und zulässigem Tag. */
const tageCsv = (ds: readonly Dorfergebnis[]) => csv(["dorf", "aktuell_bestaetigt", "stichtag", "grundlage", "e9_garben", ...REIHE, "beobachteter_stand_e9_garben", "beobachteter_stand_mangeltage", "beobachteter_stand_ungedeckt_mahlzeiten"],
  ds.flatMap((d) => d.fenster.map((x) => [d.dorf, d.bestaetigt ? "ja" : "nein", tagIso(x.stichtag), grundlage(d), g(x.e9), ...werte(x.r), ...(x.beobachtet ? [g(x.beobachtet.e9), x.beobachtet.r.mangeltage, g(x.beobachtet.r.ungedeckt)] : [null, null, null])])));
const RUECK = ["dorf", "art", "moeglich", "stichtag_zulaessig", "e9_monat", "e9_garben", "erster_tag", "letzter_tag", "esser_anfang", "esser_ende", ...REIHE.map((x) => `ohne_gaeste_${x}`), "mit_gaesten_mangeltage", "mit_gaesten_ungedeckt_mahlzeiten", "prognose_mangeltage", "prognose_ungedeckt_mahlzeiten", "prognose_endbestand_garben", "tage_bis_1_juni", "bis_juni_mangeltage", "bis_juni_ungedeckt_mahlzeiten", "prognose_bis_juni_mangeltage", "prognose_bis_juni_ungedeckt_mahlzeiten", "ursache"];
const rueckschauCsv = (ds: readonly Dorfergebnis[]) => csv(RUECK, ds.flatMap((d) => d.rueckschau.map((r) => (r.moeglich ? [d.dorf, r.art, "ja", r.art === "ab Gründung" ? null : r.zulaessig ? "ja" : "nein", r.monat, g(r.e9), r.vonTag, r.bisTag, r.esserAnfang, r.esserEnde, ...werte(r.ohneGaeste), r.mitGaesten.mangeltage, g(r.mitGaesten.ungedeckt), r.prognose.mangeltage, g(r.prognose.ungedeckt), g(r.prognose.ende), r.bisJuni, mangelBisJuni(r), g(fehlt(r)), prognoseBisJuni(r), g(fehltPrognose(r)), ursache(r)]
    : [d.dorf, r.art, "nein", ...Array<null>(RUECK.length - 3).fill(null)]))));

function gruppen(ds: readonly Dorfergebnis[], titel: string, name: (d: Dorfergebnis) => string, folge?: readonly string[]): string {
  const m = new Map<string, Dorfergebnis[]>(); for (const d of ds) { const k = name(d), l = m.get(k); if (l) l.push(d); else m.set(k, [d]); }
  const schluessel = [...m.keys()].sort((a, b) => (folge ? folge.indexOf(a) - folge.indexOf(b) : 0) || (a < b ? -1 : a > b ? 1 : 0));
  return `### ${titel}\n\n` + tabelle(["", "Dörfer", "davon aktuell bestätigt", "davon Prognose", "Esser (Median)", "E9 im Dezember (Garben, Median)", "Mangel an einem zulässigen Tag (verbindlich)", "Mangel in einem der zwölf Monate (Diagnose)", "höchste Mangeltage", "dasselbe mit Gästen", "Missjahr 0,8", "Missjahr 0,5", "Rückschau 30 Tage: Mangel bis 1. Juni", "davon durch Wachstum verursacht oder vergrößert"], schluessel.map((k) => {
    const l = m.get(k)!, mit = (e: Monatslauf["ertrag"], ga: boolean) => String(l.filter((d) => d.monate.some((x) => x.start === "erster" && x.ertrag === e && x.gaeste === ga && x.r.mangeltage)).length), r = l.flatMap((d) => zurueck(d, "30 Tage") ?? []);
    return [k, String(l.length), String(l.filter((d) => d.bestaetigt).length), String(l.filter((d) => d.prognose).length), zahl(median(l.map((d) => d.esser))), zahl(g(median(l.map((d) => lauf(d, 12, "erster").e9)))), String(l.filter((d) => d.fenster.some((x) => x.r.mangeltage)).length), mit("normal", false), String(Math.max(...l.flatMap((d) => haupt(d).map((x) => x.r.mangeltage)))), mit("normal", true), mit("0,8", false), mit("0,5", false), `${r.filter((x) => mangelBisJuni(x)).length} von ${r.length}`, String(r.filter(gewachsen).length)];
  }));
}

/** Je Maß das Dorf mit dem höchsten Wert, kein Dorf doppelt; bei Gleichstand entscheidet das Pseudonym. */
export function auffaellige(ds: readonly Dorfergebnis[]): { grund: string; d: Dorfergebnis }[] {
  const schlimmster = (d: Dorfergebnis, wahl: (x: Monatslauf) => boolean) => Math.max(0, ...d.monate.filter(wahl).map((x) => prozent(x.r.ungedeckt, x.r.bedarf))), r = (d: Dorfergebnis, a: Moeglich["art"], f: (x: Moeglich) => number) => { const x = zurueck(d, a); return x ? f(x) : 0; };
  const masse: [string, (d: Dorfergebnis) => number][] = [
    ["meiste Mangeltage bei Start an einem zulässigen Aktivierungstag (verbindlich)", (d) => Math.max(...d.fenster.map((x) => x.r.mangeltage))],
    ["höchster ungedeckter Anteil in den zwölf Monaten (Normaljahr, ohne Gäste)", (d) => schlimmster(d, (x) => x.start === "erster" && x.ertrag === "normal" && !x.gaeste)],
    ["meiste Mangeltage bei Start am Monatsletzten", (d) => Math.max(...d.monate.filter((x) => x.start === "letzter" && !x.gaeste).map((x) => x.r.mangeltage))],
    ["meiste Mangeltage mit Gästen", (d) => Math.max(...d.monate.filter((x) => x.start === "erster" && x.ertrag === "normal" && x.gaeste).map((x) => x.r.mangeltage))],
    ["höchster ungedeckter Anteil bis 1. Juni nach der Rückschau über 30 Tage", (d) => r(d, "30 Tage", (x) => prozent(x.ohneGaeste.ungedeckt + x.danach.ungedeckt, x.ohneGaeste.bedarf + x.danach.bedarf))],
    ["höchster ungedeckter Anteil bis 1. Juni nach der Rückschau über 90 Tage", (d) => r(d, "90 Tage", (x) => prozent(x.ohneGaeste.ungedeckt + x.danach.ungedeckt, x.ohneGaeste.bedarf + x.danach.bedarf))],
    ["meiste Mangeltage seit der Gründung (bis zum Export)", (d) => r(d, "ab Gründung", (x) => x.ohneGaeste.mangeltage)],
  ];
  const aus: { grund: string; d: Dorfergebnis }[] = [];
  for (const [grund, mass] of masse) {
    const d = [...ds].filter((x) => mass(x) > 0 && !aus.some((y) => y.d === x)).sort((x, y) => mass(y) - mass(x) || (x.dorf < y.dorf ? -1 : 1))[0];
    if (d) aus.push({ grund, d });
  }
  return aus;
}

function bericht(a: Auftrag, welten: readonly Welt[], abgleich: Abgleich, z: Zeitraum, ds: readonly Dorfergebnis[], ohneTag: readonly string[], ab: Abnahme): string {
  const datum = (t: number) => new Date(t).toISOString().slice(0, 16).replace("T", " ") + " UTC", im = abgleich.zeilen.filter((z) => z.zaehlt), alt = abgleich.zeilen.filter((z) => !z.zaehlt), falsch = (l: typeof im) => l.filter((z) => z.gebucht !== z.berechnet);
  const liste = (l: readonly string[], n = 40) => (l.length ? `${l.slice(0, n).join(", ")}${l.length > n ? ` und ${l.length - n} weitere (CSV)` : ""}` : "keines");
  const je = (f: (x: Monatslauf) => boolean, m: number) => ds.map((d) => d.monate.find((x) => x.monat === m && f(x))!), monat = (x: Monatslauf) => x.start === "erster" && x.ertrag === "normal" && !x.gaeste;
  const zelle = (l: Monatslauf[]) => `${l.filter((x) => x.r.mangeltage).length} / ${zahl(prozent(l.reduce((s, x) => s + x.r.ungedeckt, 0), l.reduce((s, x) => s + x.r.bedarf, 0)), 2)} %`;
  const URSACHE_KOPF = ["Ursache: Startausstattung", "nur Wachstum (FT4)", "beides gemeinsam", "ungedeckt bis 1. Juni (Mahlzeiten)", "davon auch ohne Wachstum"];
  const ursachen = (l: readonly Moeglich[]) => [String(l.filter((r) => mangelBisJuni(r)).length), ...URSACHEN.map((u) => String(l.filter((r) => ursache(r) === u).length)), l.length ? zahl(g(l.reduce((s, r) => s + fehlt(r), 0))) : "–", l.length ? zahl(g(l.reduce((s, r) => s + fehltPrognose(r), 0))) : "–"];
  const wachstum = (l: readonly Moeglich[]) => (l.length ? zahl(median(l.map((r) => r.esserEnde / Math.max(1, r.esserAnfang))), 2) : "–");
  const rueck = (["30 Tage", "90 Tage"] as const).flatMap((art) => [true, false].map((z) => { const l = ds.flatMap((d) => zurueck(d, art) ?? []).filter((r) => r.zulaessig === z); return [art, z ? "ja" : "nein", String(l.length), wachstum(l), String(l.filter((r) => r.ohneGaeste.mangeltage).length), String(l.filter((r) => r.mitGaesten.mangeltage).length), ...ursachen(l)]; }));
  const gruendung = MONATE.map((n, i) => { const l = ds.flatMap((d) => zurueck(d, "ab Gründung") ?? []).filter((r) => r.monat === i + 1); return [n, l.length ? String(l.length) : "0 (nicht belegt)", l.length ? String(l.filter((r) => fehltPrognose(r)).length) : "–", wachstum(l), String(l.filter((r) => r.ohneGaeste.mangeltage).length), ...ursachen(l)]; });
  const alleTage = stichtage(z), uhr = new Date(z.von + z.uhrzeit).toISOString().slice(11, 16), schalt: string[] = [];
  for (let j = new Date(z.von).getUTCFullYear(); j <= new Date(z.bis).getUTCFullYear() + 1; j++) { const t = Date.UTC(j, 1, 29); if (new Date(t).getUTCMonth() === 1 && t >= z.von && t <= z.bis + JAHR * TAG) schalt.push(`der 29.02.${j}`); }
  const fenster = [...new Set(alleTage.map((x) => tagIso(x.stichtag).slice(0, 7)))].map((jm) => { const tage = alleTage.filter((x) => tagIso(x.stichtag).startsWith(jm)), l = ds.flatMap((d) => d.fenster.filter((x) => tagIso(x.stichtag).startsWith(jm))), maengel = l.filter((x) => x.r.mangeltage);
    return [`${MONATE[tage[0]!.monat - 1]} ${jm.slice(0, 4)}`, `${tage[0]!.tag}. bis ${tage.at(-1)!.tag}.`, ...[ds, ds.filter((d) => d.bestaetigt), ds.filter((d) => !d.bestaetigt)].map((n) => String(n.filter((d) => d.fenster.some((x) => tagIso(x.stichtag).startsWith(jm) && x.r.mangeltage)).length)), String(new Set(maengel.map((x) => x.stichtag)).size), String(Math.max(0, ...maengel.map((x) => x.r.mangeltage))), zahl(g(l.length ? l.reduce((n, x) => Math.min(n, x.r.niedrigster), Infinity) : 0))]; });
  const gaesteFenster = ds.filter((d) => d.monate.some((x) => x.imFenster && x.ertrag === "normal" && x.gaeste && x.r.mangeltage)).length;
  const fall = ({ grund, d }: { grund: string; d: Dorfergebnis }) => {
    const h = haupt(d), s = [...h].sort((x, y) => y.r.mangeltage - x.r.mangeltage || y.r.ungedeckt - x.r.ungedeckt || x.monat - y.monat)[0]!, r = zurueck(d, "30 Tage"), gr = zurueck(d, "ab Gründung");
    return `**${d.dorf}** – ${grund}\n\n- ${d.neu ? "noch ohne vollendeten Dorftag" : `${d.einwohner} Einwohner, ${d.esser} Esser, ${d.alter} Tage alt`}, ${CHARAKTER[d.charakter] ?? d.charakter}, gegründet ${d.gegruendet}, ${datenlage(d)}${d.prognose ? `, Prognose mit ${d.prognose.esser} Essern am Ende der Schonfrist` : ""}, ${d.baecker ? `${d.baecker} Bäcker` : "ohne Bäcker"}\n- Zwölf Monate: ${s.r.mangeltage ? `schlechtester ${MONATE[s.monat - 1]} mit ${zahl(g(s.e9))} Garben: ${s.r.mangeltage} Mangeltage ab Tag ${s.r.ersterMangel}, ${zahl(g(s.r.ungedeckt), 1)} Mahlzeiten ungedeckt` : "ohne Mangel"}\n- Seit der Gründung: ${gr ? `${gr.ohneGaeste.mangeltage} Mangeltage in ${gr.bisTag - gr.vonTag + 1} Tagen` : "–"}\n- Rückschau 30 Tage: ${r ? `Esser ${r.esserAnfang} → ${r.esserEnde}, bis 1. Juni ${mangelBisJuni(r)} Mangeltage, Ursache: ${ursache(r)}` : "Dorf zu jung"}`;
  };
  return `# E9 an den Bestandsdörfern: Auswertung (FT3-3 P4, Stufe 3)

Erzeugt von \`scripts/e9-bestand\`${a.codestand ? `, Codestand \`${a.codestand}\`` : ""}. Lokale Rechnung ohne Produktionszugriff. Dörfer stehen unter Pseudonymen je Karte nach Gründungszeit.
Alle Mangeltage sind Messwerte ohne Wirkung im Spiel. **Diese Auswertung ändert E9 nicht; über Folgen entscheidet Stephan.**

## 1. Zwei Maßstäbe

| | Bestehende Dörfer | Neugründungen |
| --- | --- | --- |
| Frage | Reicht E9, wenn die Versorgung für ein vorhandenes Dorf eingeschaltet wird? | Reicht E9 für ein Dorf, das nach der Aktivierung gegründet wird? |
| Zeiträume | verbindlich nur 1. Dezember bis 28./29. Februar und 1. Juni bis 21. September | alle zwölf Gründungsmonate |
| Kriterium | kein Mangel allein durch die Startausstattung an einem zulässigen Tag | kein Mangel ohne Wachstum, in keinem Gründungsmonat; Mangel nur durch Wachstum ist ein FT4-Befund |
| Nachweis | Abschnitt 1.1; die zwölf Monate in Abschnitt 3 sind Diagnose | eigener Nachweis: \`docs/ft3-3-e9-neugruendungen.md\`; Abschnitt 6 zeigt ergänzend die wirklichen Gründungen |

### 1.1 Verbindliches Kriterium für bestehende Dörfer

**Rechnerisch ${ab.kriteriumErfuellt ? "erfüllt" : "nicht erfüllt"}, formal nicht abgenommen.** Maßstab: Bei Start an keinem zulässigen Tag gerät ein bestehendes Dorf im Normaljahr allein durch seine E9-Startausstattung in Mangel. Gerechnet ist jeder der ${alleTage.length} zulässigen Kalendertage vom ${tagIso(z.von)} bis ${tagIso(z.bis)} (Prüfzeitraum), Stichtag jeweils um ${uhr} Uhr UTC, je ${JAHR} Tage nach dem wirklichen Kalender${schalt.length ? `, darunter ${schalt.join(", ")}` : ""}; stehendes Dorf, ohne Gäste.

Der erste Versorgungstag ist wie im Spiel der am Stichtag laufende Dorftag. Er hat bis zu 24 Stunden vor dem Stichtag begonnen; die Startmenge richtet sich nach dem Monat des Stichtags. **Das Ergebnis gilt nur für diesen Zeitraum und diese Uhrzeit.** Steht der Stichtag fest, ist mit seiner Uhrzeit neu zu rechnen.

${tabelle(["Startmonat", "zulässige Tage", "Dörfer mit Mangel, gemeinsam", "aktuell bestätigt", "nicht aktuell bestätigt", "Starttage mit Mangel", "höchste Mangeltage", "niedrigster Bestand aller Dörfer (Garben)"], fenster)}

- Dörfer mit Mangel: ${liste(ab.imFenster)}
- Betroffene Stichtage: ${liste(alleTage.filter((x) => ds.some((d) => d.fenster.some((f) => f.stichtag === x.stichtag && f.r.mangeltage))).map((x) => tagIso(x.stichtag)))}
- Unabhängige Nachrechnung von Esserzahl, Monat und Anfangsbestand: in jedem Dorf und Monat gleich
- Kein Teil des Kriteriums, aber zu wissen: Mit Gästen geraten bei zulässigem Start am Monatsersten oder Monatsletzten ${gaesteFenster} von ${ds.length} Dörfern in Mangel. E9 zählt Gäste nach Beschluss nicht mit.

### 1.2 Belastbarkeit: bestätigte und nicht aktuell bestätigte Dörfer

${tabelle(["Datenlage", "Dörfer", "davon Prognose", "Dörfer mit gerechnetem Mangel", "davon Prognose", "Stichtage mit gerechnetem Mangel", "höchste Mangeltage", "zum Vergleich mit dem beobachteten Stand: Dörfer mit Mangel"], ([["aktuell bestätigt", ds.filter((d) => d.bestaetigt)], ["nicht aktuell bestätigt", ds.filter((d) => !d.bestaetigt)], ["**gemeinsam**", ds]] as const).map(([n, l]) => { const m = l.filter((d) => d.fenster.some((x) => x.r.mangeltage)), x = m.flatMap((d) => d.fenster.filter((y) => y.r.mangeltage));
    return [n, l, m, x] as const; }).map(([n, l, m, x]) => [n, String(l.length), String(l.filter((d) => d.prognose).length), String(m.length), String(m.filter((d) => d.prognose).length), String(new Set(x.map((y) => y.stichtag)).size), String(Math.max(0, ...x.map((y) => y.r.mangeltage))), String(l.filter((d) => ab.beobachtet.includes(d.dorf)).length)]))}

- **Aktuell bestätigt:** Die jüngste Quittung liegt im Prüfzeitraum des Abgleichs und stimmt exakt.
- **Nicht aktuell bestätigt:** keine Quittung in diesem Zeitraum. Der Stand folgt aus Gründung und gebuchten Käufen. **Eine fehlende Quittung belegt weder Mangelfreiheit noch Mangel;** das Ergebnis dieser Dörfer ist eine Rechnung ohne unabhängige Bestätigung.
- **Prognose:** Das Dorf war beim Export noch in der Schonfrist. Gerechnet ist sein errechneter Stand an deren Ende. Der beobachtete Stand ist unverändert daneben ausgewiesen (\`aktivierungstage.csv\`, \`doerfer.csv\`).
- **Noch ohne vollendeten Dorftag:** ${ohneTag.length} Dörfer (${liste(ohneTag)}), in „nicht aktuell bestätigt“ und „Prognose“ mitgezählt. Es gibt weder einen beobachteten Stand noch eine Quittung; gerechnet ist allein der errechnete Stand am Ende der Schonfrist. ${ds.filter((d) => d.neu && d.fenster.some((x) => x.r.mangeltage)).length} davon mit gerechnetem Mangel. Der frische Export kurz vor dem Stichtag ersetzt diese Prognose.
- Zulässige Stichtage ohne gerechneten Mangel, alle Dörfer gemeinsam: ${mangelfrei(ds, z).map((x) => (x.von === x.bis ? tagIso(x.von) : `${tagIso(x.von)} bis ${tagIso(x.bis)}`)).join(", ") || "keine"}. Das bestimmt keinen Stichtag und gibt keinen frei.

### 1.3 Was der formalen Abnahme entgegensteht

${[...ab.offen, "Maßgeblich ist ein frischer Export kurz vor dem Stichtag, mit allen Karten, auf denen Dörfer stehen. Ob das zutrifft, prüft das Werkzeug nicht.", "Die formale Abnahme erteilt Stephan. Dieses Werkzeug bezeichnet E9 nie als formal bestanden."].map((x) => `- ${x}`).join("\n")}

## 2. Eingaben und Steuerabgleich

${tabelle(["Karte", "Export", "Dörfer", "Quittungen", "Fassung", "SHA-256", "Hinweise"], welten.map((w) => [w.karte, datum(w.exportiert), String(w.input.seeds.length), String(w.steuer.length), String(w.fassung), a.exporte.find((e) => (JSON.parse(e.text) as { realm: string }).realm === w.karte)?.sha256 ?? "–", w.hinweise.join("; ") || "–"]))}

- Regel: ${a.regel?.ab === undefined ? "jede Quittung muss exakt stimmen" : `jede Quittung ab ${datum(a.regel.ab)} muss exakt stimmen; ältere sind historische Diagnose und zählen nicht zum aktuellen Abgleich`}${a.regel?.ausnahmen?.length ? `; Ausnahmen: ${a.regel.ausnahmen.join(", ")} (nur ältere Quittungen)` : ""}
- Aktueller Abgleich: ${im.length} Quittungen, ${falsch(im).length} abweichend
- Historische Diagnose: ${alt.length} ältere Quittungen, ${falsch(alt).length} abweichend, Ursache nicht vollständig geklärt
- Aktuell bestätigt (jüngste Quittung im Prüfzeitraum exakt): ${ds.filter((d) => d.bestaetigt).length} von ${ds.length} Dörfern. Die übrigen sind gerechnet, ihr Zustand ist aber nicht unabhängig bestätigt.
- Ohne vollendeten Dorftag, nur als Prognose gerechnet: ${liste(ohneTag)}

### 2.1 Was dieser Abgleich nicht erkennt

${GRENZE_KAEUFE.map((x) => `- ${x}`).join("\n")}

## 3. Diagnose: zwölf Startmonate (gleicher Dorfzustand, ${JAHR} Tage)

Vollständige Untersuchung zum Vergleich der Monate, je Monat der nächste ab dem ${tagIso(z.von)}. **Ergebnisse außerhalb der zulässigen Zeiträume sind für bestehende Dörfer kein Abnahmehindernis**; dort darf die Versorgung nicht eingeschaltet werden.
Dörfer mit Mangel / ungedeckter Anteil am Jahresbedarf. Start am Monatsersten, letzte Spalte am Monatsletzten. „zulässig“ gilt für den Monatsersten; der September ist es nur bis zum 21.

${tabelle(["Monat", "E9-Tage", "zulässig", "Normaljahr", "höchste Mangeltage", "längster Mangel am Stück (Tage)", "frühester Mangel (Tag)", "niedrigster Bestand (Garben, Median)", "Bestand nach der ersten Ernte (Garben, Median)", "mit Gästen", "Missjahr 0,8", "Missjahr 0,5", "Start am Monatsletzten"], MONATE.map((n, i) => { const h = je(monat, i + 1), f = (e: Monatslauf["ertrag"], ga: boolean, s: Monatslauf["start"] = "erster") => zelle(je((x) => x.start === s && x.ertrag === e && x.gaeste === ga, i + 1)), erste = h.filter((x) => x.r.ersterMangel).map((x) => x.r.ersterMangel);
    return [n, String(BESCHLUSS_TAGE[i]), h[0]?.imFenster ? "ja" : "nein", f("normal", false), String(Math.max(0, ...h.map((x) => x.r.mangeltage))), String(Math.max(0, ...h.map((x) => x.r.laengster))), erste.length ? String(Math.min(...erste)) : "–", zahl(g(median(h.map((x) => x.r.niedrigster)))), zahl(g(median(h.map((x) => x.r.nachErnte ?? 0)))), f("normal", true), f("0,8", false), f("0,5", false), f("normal", false, "letzter")]; }))}

- Ursache: Das Dorf steht hier still. Mangel im Normaljahr ohne Gäste kommt deshalb immer von der Startausstattung, nie vom Wachstum. Wachstum zeigt erst Abschnitt 5.
- Dörfer mit Mangel bei Start am Ersten irgendeines Monats: ${ab.zwoelfMonate.length} von ${ds.length}: ${liste(ab.zwoelfMonate)}
- Davon auch im zweiten Jahr mit Mangel, also nicht aus eigener Kraft versorgt: ${ab.dauerhaft.length}: ${liste(ab.dauerhaft)}

## 4. Gruppen

${[gruppen(ds, "Größe (Einwohner)", (d) => groessenklasse(d.einwohner), GROESSEN), gruppen(ds, "Alter", (d) => altersklasse(d.alter), ALTER), gruppen(ds, "Siedlungscharakter", (d) => CHARAKTER[d.charakter] ?? d.charakter), gruppen(ds, "Gründungsmonat", (d) => d.gegruendet), gruppen(ds, "Datenlage", datenlage, DATENLAGE)].join("\n\n")}

## 5. Rückschau der bestehenden Dörfer: Ursachen

E9 am Stichtag ausgegeben, danach die gebuchten Käufe, Straßen und Begegnungen. Bis zum nächsten 1. Juni läuft das Dorf festgehalten weiter (Annahme), denn vorher zeigt sich ein leerer Vorrat oft nicht. Zum Vergleich dasselbe Dorf ganz ohne Wachstum:

- **Startausstattung:** Das Dorf hätte ohne Wachstum mindestens denselben Mangel.
- **Nur Wachstum:** Ohne Wachstum hätte E9 gereicht. Gehört zu FT4 und zählt nicht gegen E9.
- **Beides gemeinsam:** Auch ohne Wachstum fehlt etwas, mit Wachstum mehr. Für E9 zählt der Teil ohne Wachstum, der Rest ist ein FT4-Anteil.

Diese Tabelle ist Diagnose. Ein Stichtag außerhalb der zulässigen Zeiträume belegt nichts gegen E9.

${tabelle(["Stichtag vor dem Export", "zulässiger Tag", "Dörfer", "Esser Ende ÷ Anfang (Median)", "Mangel bis zum Export", "mit Gästen", "Mangel bis 1. Juni", ...URSACHE_KOPF], rueck)}

## 6. Neugründungen: wirkliche Gründungen (ergänzend, eigener Maßstab)

E9 am Gründungstag ausgegeben, danach die wirkliche Geschichte, sonst wie Abschnitt 5. Das ist **kein** Teil der Abnahme bestehender Dörfer. Jeder Mangel ohne Wachstum ist E9-relevant, ohne Toleranz. Die übrigen Mangelfälle bleiben vollständig sichtbar und sind FT4-Befunde; bis FT4 hat kein Mangel eine Folge im Spiel. Monate ohne Gründung sind hier nicht belegt; die Prüfung aller zwölf Gründungsmonate steht in \`docs/ft3-3-e9-neugruendungen.md\`.

${tabelle(["Gründungsmonat", "Dörfer", "E9-relevant (Mangel auch ohne Wachstum)", "Esser Ende ÷ Anfang (Median)", "Mangel bis zum Export", "Mangel bis 1. Juni", ...URSACHE_KOPF], gruendung)}

## 7. Auffällige Dörfer

${auffaellige(ds).map(fall).join("\n\n") || "Kein Dorf mit Mangel."}

## 8. Annahmen und Grenzen

- Junge Dörfer: Die Prognose schreibt das Dorf mit dem Spielcode ohne weitere Käufe fort. Wie es dann wirklich dasteht, zeigt erst ein späterer Export.
- Die zwölf Monate zeigen den Monatseffekt an einem stehenden Dorf, keine Vorhersage. Kein wirkliches Dorf bleibt ein Jahr stehen.
- Ein tatsächlicher Getreidebestand ist nirgends gespeichert; der Vorrat am Start ist allein E9.
- Gäste in den zwölf Monaten: die Folge der letzten bis zu ${GAESTE_TAGE} Tage, fortlaufend wiederholt. Waisen am Exporttag bleiben das ganze Jahr.
- Hochwasser zählt nur in der Rückschau. Missjahr: Faktor auf alle Saisonerträge (FT3-2), der Normalfall danach.
- Die Rückschau rechnet mit dem heutigen Spielcode und ist kein Beleg, dass damals so gerechnet wurde.
`;
}
