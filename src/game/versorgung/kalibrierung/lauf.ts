/**
 * FT3-2 Kalibrierung, Schritt 3 (offline): alle Momentaufnahmen × benannte Parametersätze und Varianten.
 *   tsx src/game/versorgung/kalibrierung/lauf.ts <probenordner> <ausgabe.json> [satz,…]
 * Ausgabe: eine Zeile je (Probe, Satz, Variante) mit dem Jahreswert des zweiten Jahres (rechnung.ts).
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { rechne } from "./rechnung";
import { SAETZE, VARIANTEN } from "./saetze";
import type { VersorgungsProbe } from "../../simulation/versorgung-probe";

const [ordner, ausgabe, auswahl, variantenAuswahl] = process.argv.slice(2);
if (!ordner || !ausgabe) throw new Error("Aufruf: lauf.ts <probenordner> <ausgabe.json> [sätze] [varianten]");
const saetze = auswahl ? auswahl.split(",") : Object.keys(SAETZE);
const varianten = variantenAuswahl ? variantenAuswahl.split(",") : ["normal"];
const zeilen: unknown[] = [];
const t0 = Date.now();
for (const datei of readdirSync(ordner).filter((d) => d.endsWith(".json") && d !== "test.json").sort()) {
  const lauf = JSON.parse(readFileSync(`${ordner}/${datei}`, "utf8")) as { profil: string; satzung: string; standort: string; proben: VersorgungsProbe[] };
  for (const probe of lauf.proben) for (const satz of saetze) for (const vn of varianten) {
    if (!SAETZE[satz]) throw new Error(`unbekannter Satz ${satz}`);
    const v = VARIANTEN[vn];
    if (!v) throw new Error(`unbekannte Variante ${vn}`);
    const w = rechne(probe, SAETZE[satz]!, v);
    zeilen.push({ szenario: datei.replace(/\.json$/, ""), tag: probe.day, buerger: probe.buerger, radius: probe.radius,
      felder: probe.felder.length, satz, variante: vn, ...w });
  }
}
writeFileSync(ausgabe, JSON.stringify(zeilen));
console.log(`${zeilen.length} Zeilen in ${((Date.now() - t0) / 1000).toFixed(0)} s → ${ausgabe}`);
