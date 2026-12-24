/** Befehlszeile der Auswertung; gestartet über start.mjs. Liest und schreibt nur außerhalb des Repositorys, kein Netz, keine Datenbank. */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { abgleichCsv, werteAus } from "./auswertung";
import { Exportfehler } from "./einlesen";
import { Steuerabweichung } from "./steuerabgleich";

const HILFE = `node scripts/e9-bestand/start.mjs --ausgabe <leerer Ordner> [--quittungen-ab 2026-12-10] [--ausnahme "karte #nn"]... [--ohne-zeilenzahlen] <export.json>...
  --quittungen-ab, --ausnahme   nur nach Entscheidung von Stephan; ohne sie muss jede Quittung exakt stimmen
  --ohne-zeilenzahlen           nimmt Exporte der Fassung 1 an (vor dem 24.12.2026)`;

export function main(args: string[], wurzel: string, codestand: string): number {
  const dateien: string[] = [], ausnahmen: string[] = []; let ausgabe = "", ab: number | undefined, ohneZahlen = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!, wert = () => { const v = args[++i]; if (v === undefined || v.startsWith("--")) throw new Error(`${a} braucht einen Wert\n${HILFE}`); return v; };
    if (a === "--ausgabe") ausgabe = wert(); else if (a === "--ausnahme") ausnahmen.push(wert()); else if (a === "--ohne-zeilenzahlen") ohneZahlen = true;
    else if (a === "--quittungen-ab") { const v = wert(); ab = /^\d{4}-\d\d-\d\d$/.test(v) ? Date.parse(`${v}T00:00:00Z`) : NaN; if (!Number.isFinite(ab)) throw new Error(`kein Datum: ${v}`); }
    else if (a.startsWith("--")) throw new Error(`unbekannte Angabe ${a}\n${HILFE}`); else dateien.push(a);
  }
  if (!ausgabe || !dateien.length) throw new Error(HILFE);
  // Produktionsdaten und ihre Auswertung gehören nicht ins Repository
  const repo = realpathSync(wurzel) + path.sep, echt = (p: string): string => { const voll = path.resolve(p); return existsSync(voll) ? realpathSync(voll) : path.join(echt(path.dirname(voll)), path.basename(voll)); };
  for (const p of [ausgabe, ...dateien]) if ((echt(p) + path.sep).startsWith(repo)) throw new Error(`liegt im Repository: ${p}`);
  if (existsSync(ausgabe) && readdirSync(ausgabe).length) throw new Error(`Ausgabeordner ist nicht leer: ${ausgabe}`);
  mkdirSync(ausgabe, { recursive: true });
  const schreibe = (name: string, text: string) => writeFileSync(path.join(ausgabe, name), text);
  try {
    const r = werteAus({ codestand, ohneZahlen, regel: { ...(ab === undefined ? {} : { ab }), ausnahmen }, melde: (t) => console.log(t),
      exporte: dateien.map((d) => { const text = readFileSync(d, "utf8"); return { quelle: path.basename(d), text, sha256: createHash("sha256").update(text).digest("hex") }; }) });
    for (const [name, text] of Object.entries(r.dateien)) schreibe(name, text);
    console.log(`Bestehende Dörfer, zulässige Aktivierungstage: Kriterium rechnerisch ${r.abnahme.kriteriumErfuellt ? "erfüllt" : "nicht erfüllt"} (${r.doerfer.length} Dörfer). Keine formale Abnahme, offen: ${r.abnahme.offen.length} Punkte aus diesem Lauf und die Entscheidung von Stephan. Bericht: ${path.join(ausgabe, "BERICHT.md")}`);
    return 0;
  } catch (e) {
    if (e instanceof Exportfehler) { console.error(`Export unbrauchbar, nichts gerechnet. ${e.quelle}:\n- ${e.fehler.join("\n- ")}`); return 2; }
    if (e instanceof Steuerabweichung) { schreibe("steuerabgleich.csv", abgleichCsv(e.abgleich)); console.error(`Steuerabgleich nicht bestanden, keine E9-Rechnung (${e.abgleich.verstoesse.length} Verstöße, steuerabgleich.csv):\n- ${e.abgleich.verstoesse.slice(0, 20).join("\n- ")}`); return 3; }
    throw e;
  }
}
