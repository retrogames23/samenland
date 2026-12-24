/** Stufe 3, Schritt 4: Tabellen, Gruppen, Abnahme und Bericht. Gleicher Export, gleicher Code: Zeichen für Zeichen dieselben Dateien. */
import { leseExport, type Welt } from "./einlesen";
import { GAESTE_TAGE, JAHR, rechneKarte, type Dorfergebnis, type Monatslauf, type Reihe, type Rueckschau } from "./rechnung";
import { steuerabgleich, Steuerabweichung, type Abgleich, type Abgleichregel } from "./steuerabgleich";

export type Auftrag = Readonly<{ exporte: readonly { quelle: string; text: string; sha256?: string }[]; regel?: Abgleichregel; ohneZahlen?: boolean; codestand?: string; melde?: (text: string) => void }>;
export type Abnahme = Readonly<{ /** kein Dorf gerät im Normaljahr durch die Startausstattung in Mangel (alle zwölf Monate, Start am Ersten, ohne Gäste) */ bestaetigt: boolean; startausstattung: string[]; dauerhaft: string[]; /** dieselbe Frage nur für zulässige Aktivierungstage, Monatserster und Monatsletzter */ fensterBestaetigt: boolean; imFenster: string[]; /** gesondert: Mangel vor der Ernte durch Wachstum in der Rückschau */ wachstum: string[] }>;
export type Auswertung = Readonly<{ welten: Welt[]; abgleich: Abgleich; doerfer: Dorfergebnis[]; ohneTag: string[]; abnahme: Abnahme; dateien: Record<string, string> }>;

const MONATE = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
export const groessenklasse = (n: number) => (n < 50 ? "unter 50" : n < 150 ? "50–149" : n < 300 ? "150–299" : n < 1000 ? "300–999" : "ab 1000");
export const altersklasse = (t: number) => (t < 15 ? "unter 15 Tage" : t < 30 ? "15–29 Tage" : t < 45 ? "30–44 Tage" : t < 60 ? "45–59 Tage" : t < 90 ? "60–89 Tage" : t < 180 ? "90–179 Tage" : t < 365 ? "180–364 Tage" : "ab 365 Tage");
const GROESSEN = ["unter 50", "50–149", "150–299", "300–999", "ab 1000"], ALTER = ["unter 15 Tage", "15–29 Tage", "30–44 Tage", "45–59 Tage", "60–89 Tage", "90–179 Tage", "180–364 Tage", "ab 365 Tage"];
const CHARAKTER: Record<string, string> = { grain: "Ebene (grain)", workshop: "Hügelland (workshop)", gateway: "Küste und Fluss (gateway)" };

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
 * gereicht, ist es das Wachstum; fehlt auch dort etwas, aber weniger, beides; sonst die Startausstattung.
 */
export const ursache = (r: Moeglich) => (!fehlt(r) ? "kein Mangel" : !fehltPrognose(r) ? "Wachstum" : fehlt(r) > fehltPrognose(r) ? "beides" : "Startausstattung");
const gewachsen = (r: Moeglich) => ursache(r) === "Wachstum" || ursache(r) === "beides";

function abnahme(doerfer: readonly Dorfergebnis[]): Abnahme {
  const start: string[] = [], dauer: string[] = [], fenster: string[] = [];
  for (const d of doerfer) {
    const h = haupt(d).filter((x) => x.r.mangeltage);
    if (h.some((x) => x.jahr2)) dauer.push(d.dorf);
    if (h.length) start.push(d.dorf);
    if (d.monate.some((x) => x.imFenster && x.ertrag === "normal" && !x.gaeste && x.r.mangeltage)) fenster.push(d.dorf);
  }
  const wachstum = doerfer.filter((d) => d.rueckschau.some((r) => r.moeglich && gewachsen(r))).map((d) => d.dorf);
  return { bestaetigt: !start.length, startausstattung: start.filter((x) => !dauer.includes(x)), dauerhaft: dauer, fensterBestaetigt: !fenster.length, imFenster: fenster, wachstum };
}

/** Der ganze Ablauf. Ein fehlerhafter Export wirft Exportfehler, eine nicht bestätigte Welt Steuerabweichung; dann entsteht keine E9-Zahl. */
export function werteAus(a: Auftrag): Auswertung {
  const welten = a.exporte.map((e) => leseExport(e.text, e.quelle, a.ohneZahlen ? { ohneZahlen: true } : {})).sort((x, y) => (x.karte < y.karte ? -1 : 1));
  if (!welten.length) throw new Error("kein Export angegeben");
  if (new Set(welten.map((w) => w.karte)).size !== welten.length) throw new Error("dieselbe Karte ist mehrfach angegeben");
  a.melde?.(`${welten.length} Karten gelesen, Steuerabgleich läuft`);
  const abgleich = steuerabgleich(welten, a.regel);
  if (abgleich.verstoesse.length) throw new Steuerabweichung(abgleich);
  const doerfer: Dorfergebnis[] = [], ohneTag: string[] = [];
  for (const w of welten) { const r = rechneKarte(w, abgleich.bestaetigt); doerfer.push(...r.doerfer); ohneTag.push(...r.ohneTag); a.melde?.(`${w.karte}: ${r.doerfer.length} Dörfer`); }
  const ab = abnahme(doerfer);
  return { welten, abgleich, doerfer, ohneTag, abnahme: ab, dateien: { "doerfer.csv": doerferCsv(doerfer), "monate.csv": monateCsv(doerfer), "rueckschau.csv": rueckschauCsv(doerfer), "steuerabgleich.csv": abgleichCsv(abgleich), "BERICHT.md": bericht(a, welten, abgleich, doerfer, ohneTag, ab) } };
}

export const abgleichCsv = (a: Abgleich) => csv(["dorf", "dorftag", "gebucht", "berechnet", "differenz", "im_pruefzeitraum"], a.zeilen.map((z) => [z.dorf, z.tag, z.gebucht, z.berechnet, z.berechnet - z.gebucht, z.zaehlt ? "ja" : "nein"]));
const doerferCsv = (ds: readonly Dorfergebnis[]) => csv(["dorf", "karte", "steuerlich_bestaetigt", "charakter", "gruendungsmonat", "alter_tage", "spieler", "einwohner", "esser", "waisen", "arbeitskraefte", "baecker", "feldkacheln", "getreidegrenze_garben", "e9_dezember_garben", "monate_mit_mangel", "hoechste_mangeltage", "mangeltage_jahr2"],
  ds.map((d) => { const h = haupt(d); return [d.dorf, d.karte, d.bestaetigt ? "ja" : "nein", d.charakter, d.gegruendet, d.alter, d.spieler ? "ja" : "nein", d.einwohner, d.esser, d.waisen, d.arbeitskraefte, d.baecker, d.feldkacheln, g(d.grenze), g(h[11]!.e9), h.filter((x) => x.r.mangeltage).length, Math.max(...h.map((x) => x.r.mangeltage)), Math.max(...h.map((x) => x.jahr2!))]; }));
const REIHE = ["mangeltage", "erster_mangel_tag", "laengster_mangel_tage", "ungedeckt_mahlzeiten", "bedarf_mahlzeiten", "niedrigster_bestand_garben", "mangeltage_vor_ernte", "ungedeckt_vor_ernte_mahlzeiten", "bestand_nach_ernte_garben", "endbestand_garben"];
const werte = (r: Reihe) => [r.mangeltage, r.ersterMangel || null, r.laengster, g(r.ungedeckt), g(r.bedarf), g(r.niedrigster), r.vorErnteTage, g(r.vorErnteUngedeckt), r.nachErnte === null ? null : g(r.nachErnte), g(r.ende)];
const monateCsv = (ds: readonly Dorfergebnis[]) => csv(["dorf", "monat", "start_am", "aktivierung_zulaessig", "ertrag", "gaeste", "e9_garben", ...REIHE, "mangeltage_jahr2"],
  ds.flatMap((d) => d.monate.map((x) => [d.dorf, x.monat, x.start, x.imFenster ? "ja" : "nein", x.ertrag, x.gaeste ? "mit" : "ohne", g(x.e9), ...werte(x.r), x.jahr2])));
const RUECK = ["dorf", "art", "moeglich", "e9_monat", "e9_garben", "erster_tag", "letzter_tag", "esser_anfang", "esser_ende", ...REIHE.map((x) => `ohne_gaeste_${x}`), "mit_gaesten_mangeltage", "mit_gaesten_ungedeckt_mahlzeiten", "prognose_mangeltage", "prognose_ungedeckt_mahlzeiten", "prognose_endbestand_garben", "tage_bis_1_juni", "bis_juni_mangeltage", "bis_juni_ungedeckt_mahlzeiten", "prognose_bis_juni_mangeltage", "prognose_bis_juni_ungedeckt_mahlzeiten", "ursache"];
const rueckschauCsv = (ds: readonly Dorfergebnis[]) => csv(RUECK, ds.flatMap((d) => d.rueckschau.map((r) => (r.moeglich ? [d.dorf, r.art, "ja", r.monat, g(r.e9), r.vonTag, r.bisTag, r.esserAnfang, r.esserEnde, ...werte(r.ohneGaeste), r.mitGaesten.mangeltage, g(r.mitGaesten.ungedeckt), r.prognose.mangeltage, g(r.prognose.ungedeckt), g(r.prognose.ende), r.bisJuni, mangelBisJuni(r), g(fehlt(r)), prognoseBisJuni(r), g(fehltPrognose(r)), ursache(r)]
    : [d.dorf, r.art, "nein", ...Array<null>(RUECK.length - 3).fill(null)]))));

function gruppen(ds: readonly Dorfergebnis[], titel: string, name: (d: Dorfergebnis) => string, folge?: readonly string[]): string {
  const m = new Map<string, Dorfergebnis[]>(); for (const d of ds) { const k = name(d), l = m.get(k); if (l) l.push(d); else m.set(k, [d]); }
  const schluessel = [...m.keys()].sort((a, b) => (folge ? folge.indexOf(a) - folge.indexOf(b) : 0) || (a < b ? -1 : a > b ? 1 : 0));
  return `### ${titel}\n\n` + tabelle(["", "Dörfer", "davon steuerlich bestätigt", "Esser (Median)", "E9 im Dezember (Garben, Median)", "Dörfer mit Mangel in einem der zwölf Monate", "höchste Mangeltage", "dasselbe mit Gästen", "Missjahr 0,8", "Missjahr 0,5", "Rückschau 30 Tage: Mangel bis 1. Juni", "davon durch Wachstum verursacht oder vergrößert"], schluessel.map((k) => {
    const l = m.get(k)!, mit = (e: Monatslauf["ertrag"], ga: boolean) => String(l.filter((d) => d.monate.some((x) => x.start === "erster" && x.ertrag === e && x.gaeste === ga && x.r.mangeltage)).length), r = l.flatMap((d) => zurueck(d, "30 Tage") ?? []);
    return [k, String(l.length), String(l.filter((d) => d.bestaetigt).length), zahl(median(l.map((d) => d.esser))), zahl(g(median(l.map((d) => lauf(d, 12, "erster").e9)))), mit("normal", false), String(Math.max(...l.flatMap((d) => haupt(d).map((x) => x.r.mangeltage)))), mit("normal", true), mit("0,8", false), mit("0,5", false), `${r.filter((x) => mangelBisJuni(x)).length} von ${r.length}`, String(r.filter(gewachsen).length)];
  }));
}

/** Je Maß das Dorf mit dem höchsten Wert, kein Dorf doppelt; bei Gleichstand entscheidet das Pseudonym. */
export function auffaellige(ds: readonly Dorfergebnis[]): { grund: string; d: Dorfergebnis }[] {
  const schlimmster = (d: Dorfergebnis, wahl: (x: Monatslauf) => boolean) => Math.max(0, ...d.monate.filter(wahl).map((x) => prozent(x.r.ungedeckt, x.r.bedarf))), r = (d: Dorfergebnis, a: Moeglich["art"], f: (x: Moeglich) => number) => { const x = zurueck(d, a); return x ? f(x) : 0; };
  const masse: [string, (d: Dorfergebnis) => number][] = [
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

function bericht(a: Auftrag, welten: readonly Welt[], abgleich: Abgleich, ds: readonly Dorfergebnis[], ohneTag: readonly string[], ab: Abnahme): string {
  const datum = (t: number) => new Date(t).toISOString().slice(0, 16).replace("T", " ") + " UTC", im = abgleich.zeilen.filter((z) => z.zaehlt), alt = abgleich.zeilen.filter((z) => !z.zaehlt), falsch = (l: typeof im) => l.filter((z) => z.gebucht !== z.berechnet);
  const liste = (l: readonly string[], n = 40) => (l.length ? `${l.slice(0, n).join(", ")}${l.length > n ? ` und ${l.length - n} weitere (CSV)` : ""}` : "keines");
  const je = (f: (x: Monatslauf) => boolean, m: number) => ds.map((d) => d.monate.find((x) => x.monat === m && f(x))!), monat = (x: Monatslauf) => x.start === "erster" && x.ertrag === "normal" && !x.gaeste;
  const zelle = (l: Monatslauf[]) => `${l.filter((x) => x.r.mangeltage).length} / ${zahl(prozent(l.reduce((s, x) => s + x.r.ungedeckt, 0), l.reduce((s, x) => s + x.r.bedarf, 0)), 2)} %`;
  const rueck = (["30 Tage", "90 Tage", "ab Gründung"] as const).map((art) => { const l = ds.flatMap((d) => zurueck(d, art) ?? []), n = (u: string) => String(l.filter((r) => ursache(r) === u).length);
    return [art, String(l.length), l.length ? zahl(median(l.map((r) => r.esserEnde / Math.max(1, r.esserAnfang))), 2) : "–", String(l.filter((r) => r.ohneGaeste.mangeltage).length), String(l.filter((r) => r.mitGaesten.mangeltage).length), String(l.filter((r) => r.prognose.mangeltage).length), String(l.filter((r) => mangelBisJuni(r)).length), n("Wachstum"), n("beides"), n("Startausstattung"), l.length ? zahl(g(l.reduce((s, r) => s + fehlt(r), 0))) : "–", l.length ? zahl(g(l.reduce((s, r) => s + fehltPrognose(r), 0))) : "–"]; });
  const fall = ({ grund, d }: { grund: string; d: Dorfergebnis }) => {
    const h = haupt(d), s = [...h].sort((x, y) => y.r.mangeltage - x.r.mangeltage || y.r.ungedeckt - x.r.ungedeckt || x.monat - y.monat)[0]!, r = zurueck(d, "30 Tage"), gr = zurueck(d, "ab Gründung");
    return `**${d.dorf}** – ${grund}\n\n- ${d.einwohner} Einwohner, ${d.esser} Esser, ${d.alter} Tage alt, ${CHARAKTER[d.charakter] ?? d.charakter}, gegründet ${d.gegruendet}, ${d.bestaetigt ? "steuerlich bestätigt" : "nicht steuerlich bestätigt"}, ${d.baecker ? `${d.baecker} Bäcker` : "ohne Bäcker"}\n- Zwölf Monate: ${s.r.mangeltage ? `schlechtester ${MONATE[s.monat - 1]} mit ${zahl(g(s.e9))} Garben: ${s.r.mangeltage} Mangeltage ab Tag ${s.r.ersterMangel}, ${zahl(g(s.r.ungedeckt), 1)} Mahlzeiten ungedeckt` : "ohne Mangel"}\n- Seit der Gründung: ${gr ? `${gr.ohneGaeste.mangeltage} Mangeltage in ${gr.bisTag - gr.vonTag + 1} Tagen` : "–"}\n- Rückschau 30 Tage: ${r ? `Esser ${r.esserAnfang} → ${r.esserEnde}, bis 1. Juni ${mangelBisJuni(r)} Mangeltage, Ursache: ${ursache(r)}` : "Dorf zu jung"}`;
  };
  return `# E9 an den Bestandsdörfern: Auswertung (FT3-3 P4, Stufe 3)

Erzeugt von \`scripts/e9-bestand\`${a.codestand ? `, Codestand \`${a.codestand}\`` : ""}. Lokale Rechnung ohne Produktionszugriff. Dörfer stehen unter Pseudonymen je Karte nach Gründungszeit.
Alle Mangeltage sind Messwerte ohne Wirkung im Spiel. **Diese Auswertung ändert E9 nicht; über Folgen entscheidet Stephan.**

## 1. Abnahme nach dem Prüfplan

**E9 ist für die Bestandsdörfer ${ab.bestaetigt ? "bestätigt" : "nicht bestätigt"}.** Maßstab: Kein Dorf gerät im Normaljahr durch die Startausstattung in Mangel, in keinem der zwölf Monate.

${tabelle(["Frage", "Ergebnis"], [
    ["Dörfer mit Mangel durch die Startausstattung", `${ab.startausstattung.length} von ${ds.length}: ${liste(ab.startausstattung)}`],
    ["Dörfer, die sich auch im zweiten Jahr nicht versorgen", `${ab.dauerhaft.length}: ${liste(ab.dauerhaft)}`],
    ["Nur zulässige Aktivierungstage (1. Dezember bis Ende Februar, 1. Juni bis 21. September), Monatserster und Monatsletzter", ab.fensterBestaetigt ? "kein Dorf mit Mangel" : `${ab.imFenster.length} Dörfer mit Mangel: ${liste(ab.imFenster)}`],
    ["Gesondert: Dörfer mit Mangel, weil sie schneller wachsen, als E9 vorsieht (Rückschau: Wachstum oder beides)", `${ab.wachstum.length} von ${ds.length}`],
    ["Unabhängige Nachrechnung von Esserzahl, Monat und Anfangsbestand", "in jedem Dorf und Monat gleich"],
  ])}

## 2. Eingaben und Steuerabgleich

${tabelle(["Karte", "Export", "Dörfer", "Quittungen", "Fassung", "SHA-256", "Hinweise"], welten.map((w) => [w.karte, datum(w.exportiert), String(w.input.seeds.length), String(w.steuer.length), String(w.fassung), a.exporte.find((e) => (JSON.parse(e.text) as { realm: string }).realm === w.karte)?.sha256 ?? "–", w.hinweise.join("; ") || "–"]))}

- Regel: ${a.regel?.ab === undefined ? "jede Quittung muss exakt stimmen" : `jede Quittung ab ${datum(a.regel.ab)} muss exakt stimmen; ältere sind nur protokolliert`}${a.regel?.ausnahmen?.length ? `; Ausnahmen: ${a.regel.ausnahmen.join(", ")} (nur ältere Quittungen)` : ""}
- Im Prüfzeitraum ${im.length} Quittungen, ${falsch(im).length} abweichend; davor ${alt.length}, ${falsch(alt).length} abweichend
- Steuerlich bestätigt (jüngste Quittung im Prüfzeitraum exakt): ${ds.filter((d) => d.bestaetigt).length} von ${ds.length} Dörfern. Die übrigen sind gerechnet, ihr Zustand ist aber nicht unabhängig bestätigt.
- Ohne vollendeten Dorftag, nicht gerechnet: ${liste(ohneTag)}

## 3. Zwölf Stichtagsmonate (gleicher Dorfzustand, ${JAHR} Tage)

Dörfer mit Mangel / ungedeckter Anteil am Jahresbedarf. Start am Monatsersten, letzte Spalte am Monatsletzten. „frei“: Aktivierung am Ersten zulässig.

${tabelle(["Monat", "E9-Tage", "frei", "Normaljahr", "höchste Mangeltage", "niedrigster Bestand (Garben, Median)", "Bestand nach der ersten Ernte (Garben, Median)", "mit Gästen", "Missjahr 0,8", "Missjahr 0,5", "Start am Monatsletzten"], MONATE.map((n, i) => { const h = je(monat, i + 1), f = (e: Monatslauf["ertrag"], ga: boolean, s: Monatslauf["start"] = "erster") => zelle(je((x) => x.start === s && x.ertrag === e && x.gaeste === ga, i + 1));
    return [n, String(ds.length ? Math.round(h[0]!.e9 / Math.max(1, ds[0]!.esser) / 200) : 0), h[0]?.imFenster ? "ja" : "nein", f("normal", false), String(Math.max(0, ...h.map((x) => x.r.mangeltage))), zahl(g(median(h.map((x) => x.r.niedrigster)))), zahl(g(median(h.map((x) => x.r.nachErnte ?? 0)))), f("normal", true), f("0,8", false), f("0,5", false), f("normal", false, "letzter")]; }))}

## 4. Gruppen

${[gruppen(ds, "Größe (Einwohner)", (d) => groessenklasse(d.einwohner), GROESSEN), gruppen(ds, "Alter", (d) => altersklasse(d.alter), ALTER), gruppen(ds, "Siedlungscharakter", (d) => CHARAKTER[d.charakter] ?? d.charakter), gruppen(ds, "Gründungsmonat", (d) => d.gegruendet), gruppen(ds, "Datenlage", (d) => (d.bestaetigt ? "steuerlich bestätigt" : "nicht steuerlich bestätigt"))].join("\n\n")}

## 5. Rückschau mit der wirklichen Geschichte

E9 am Stichtag ausgegeben, danach die gebuchten Käufe, Straßen und Begegnungen. „Prognose“: das Dorf bliebe auf dem Stand des Stichtags. Bis zum nächsten 1. Juni läuft das Dorf festgehalten weiter (Annahme), denn vorher zeigt sich ein leerer Vorrat oft nicht.
Ursache „Wachstum“: Für das stehende Dorf hätte E9 gereicht. „Beides“: Auch dem stehenden Dorf fehlt etwas, dem gewachsenen mehr. Der Stichtag der Rückschau kann außerhalb der zulässigen Aktivierungszeit liegen; dann reicht E9 schon wegen des Tages im Monat nicht (Abschnitt 3, letzte Spalte).

${tabelle(["Stichtag", "Dörfer", "Esser Ende ÷ Anfang (Median)", "Mangel bis zum Export", "mit Gästen", "laut Prognose", "Mangel bis 1. Juni", "Ursache Wachstum", "beides", "Startausstattung", "ungedeckt bis 1. Juni (Mahlzeiten)", "davon auch ohne Wachstum (Prognose)"], rueck)}

## 6. Auffällige Dörfer

${auffaellige(ds).map(fall).join("\n\n") || "Kein Dorf mit Mangel."}

## 7. Annahmen und Grenzen

- Die zwölf Monate zeigen den Monatseffekt an einem stehenden Dorf, keine Vorhersage. Kein wirkliches Dorf bleibt ein Jahr stehen.
- Ein tatsächlicher Getreidebestand ist nirgends gespeichert; der Vorrat am Start ist allein E9.
- Gäste in den zwölf Monaten: die Folge der letzten bis zu ${GAESTE_TAGE} Tage, fortlaufend wiederholt. Waisen am Exporttag bleiben das ganze Jahr.
- Hochwasser zählt nur in der Rückschau. Missjahr: Faktor auf alle Saisonerträge (FT3-2), der Normalfall danach.
- Die Rückschau rechnet mit dem heutigen Spielcode und ist kein Beleg, dass damals so gerechnet wurde.
`;
}
