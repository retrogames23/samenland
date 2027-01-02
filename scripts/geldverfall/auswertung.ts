/**
 * Offline-Werkzeug (docs/versuch-geldverfall.md): fasst die Läufe von lauf.ts zusammen. Nichts im Spiel benutzt diese Datei.
 *   npx tsx scripts/geldverfall/auswertung.ts <Ordner der Läufe> <Zielpräfix>   → <Zielpräfix>-laeufe.csv, <Zielpräfix>-verlauf.csv
 * Amortisation: Tage nach dem Abschluss, bis 2 Hundertstel je Bewohner und Tag den Preis eingebracht haben; nach dem Laufende mit der letzten Bewohnerzahl.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

type Lauf = { variante: string; dorf: string; spieler: string; kleinstadt: number | null; handelsstadt: number | null; hansestadt: number | null; tage: number; einnahmen: number; verfall: number;
  grund: { zwang: number; truhe: number; frei: number; zwangtage: number }; ausgabenGesamt: number; ausgaben: Record<string, number>; rang: Record<string, { offenMittel: number; ohneAngebot: number; besuche: number }>;
  stiftEin: number; stift: [string, number, number, number, number | null][]; mangeltage: number; grenzen: string[]; tag: number[][] };
const [ordner, ziel] = process.argv.slice(2); if (!ordner || !ziel) { console.error("Aufruf: siehe Kopf der Datei"); process.exit(2); }
const L = readdirSync(ordner).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(`${ordner}/${f}`, "utf8")) as Lauf);
const REIHE = ["januar", "stand", "a", "b", "c", "ab", "abc"], ARTEN = ["gewoehnlich", "truhe", "gemeindebau", "stiftung", "uebrige_monumente", "cathedral", "university", "exchange", "orangery", "raub"];
L.sort((a, b) => a.spieler.localeCompare(b.spieler) || a.dorf.localeCompare(b.dorf) || REIHE.indexOf(a.variante) - REIHE.indexOf(b.variante));
const proz = (a: number, b: number) => (b ? (100 * a / b).toFixed(1) : "0.0"), mitte = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1]! : "");
const zeilen = ["spieler;dorf;variante;tage;kleinstadt;handelsstadt;hansestadt;hansestadt_gegen_stand;einnahmen;verfall;verfall_prozent;erzwungen;erzwungen_prozent;truhe_voll;nicht_gekauft;verfallstage_erzwungen;ausgaben;stiftungen;stiftungseinnahmen;stiftungseinnahmen_prozent;amortisation_median;amortisiert_im_lauf;offenes_angebot_mittel_ab_kleinstadt;besuche_ohne_angebot;mangeltage;tage_nahrung_bremst;" + ARTEN.join(";")];
for (const r of L) {
  const stand = L.find((x) => x.variante === "stand" && x.dorf === r.dorf && x.spieler === (r.spieler === "zuerst" ? "alles" : r.spieler)), fertig = r.stift.filter((x) => x[4] !== null), bew = r.tag.map((t) => t[2]!);
  const am = fertig.map(([, , preis, , zu]) => { let g = 0, t = zu!; while (g < preis && t < 9999) g += 0.02 * (bew[t++] ?? bew.at(-1)!); return t - zu!; }), ab3 = Object.entries(r.rang).filter(([k]) => Number(k) >= 3).map(([, x]) => x);
  const besuche = ab3.reduce((n, x) => n + x.besuche, 0);
  zeilen.push([r.spieler, r.dorf, r.variante, r.tage, r.kleinstadt ?? "", r.handelsstadt ?? "", r.hansestadt ?? "", r.hansestadt && stand?.hansestadt ? r.hansestadt - stand.hansestadt : "", r.einnahmen, r.verfall, proz(r.verfall, r.einnahmen),
    r.grund.zwang, proz(r.grund.zwang, r.einnahmen), r.grund.truhe, r.grund.frei, r.grund.zwangtage, r.ausgabenGesamt, fertig.length, r.stiftEin, proz(r.stiftEin, r.einnahmen), r.variante === "januar" ? "" : mitte(am), r.variante === "januar" ? "" : fertig.filter((x, i) => x[4]! + am[i]! <= r.tage).length,
    Math.round(ab3.reduce((n, x) => n + x.offenMittel * x.besuche, 0) / Math.max(1, besuche)), ab3.reduce((n, x) => n + x.ohneAngebot, 0), r.mangeltage, r.grenzen.filter((g) => g === "nahrung").length, ...ARTEN.map((a) => r.ausgaben[a] ?? 0)].join(";"));
}
writeFileSync(`${ziel}-laeufe.csv`, zeilen.join("\n") + "\n");
// jeder zehnte Tag; die Zahl aller Verfallstage steht in der Tabelle der Läufe
const verlauf = ["spieler;dorf;variante;tag;rang;bewohner;haushalte;steuer;kasse;truhe;verfallen;ausgegeben;angebot_offen;angebot_zahlbar;posten;davon_stiftungsabgabe;krankheitsrisiko;kontorfaktor;wohlstand"];
for (const r of L) for (const t of r.tag) if (t[0]! % 10 === 0) verlauf.push([r.spieler, r.dorf, r.variante, ...t.map((x, i) => (i === 14 ? x.toFixed(4) : x))].join(";"));
writeFileSync(`${ziel}-verlauf.csv`, verlauf.join("\n") + "\n");
console.log(L.length, "Läufe");
