/** Befehlszeile der Auswertung; gestartet über start.mjs. Liest und schreibt nur außerhalb des Repositorys, kein Netz, keine Datenbank. */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { abgleichCsv, mangelfrei, werteAus } from "./auswertung";
import { Exportfehler } from "./einlesen";
import { alsMarkdown, kriterien, type BefundBestand, type BefundNeu } from "./kriterien";
import { DOERFER, gekoppelt, KOPF, KOPF_K, REGELN, stehend, zeile, zeileK, type Regel } from "./neugruendungen";
import { ERTRAEGE, ganzesJahr, stichtage, type Ertrag } from "./rechnung";
import { QUITTUNGEN_AB, Steuerabweichung } from "./steuerabgleich";

const HILFE = `node scripts/e9-bestand/start.mjs --ausgabe <leerer Ordner> [--von 2027-06-01] [--bis 2027-09-21] [--uhrzeit 00:00] [--quittungen-ab 2026-12-10] [--ausnahme "karte #nn"]... [--ohne-zeilenzahlen] <export.json>...
  --von, --bis                  Prüfzeitraum der Stichtage; ohne Angabe zwei Jahre ab dem Tag nach dem Export
  --uhrzeit                     Uhrzeit des Stichtags (UTC), ohne Angabe 00:00
  --quittungen-ab               ohne Angabe 2026-12-18 (Beschluss Stephan 26.12.2026): ab dann muss jede Quittung exakt stimmen, ältere sind Diagnose
  --ausnahme                    und ein späterer Beginn: nur nach neuer Entscheidung von Stephan
  --ohne-zeilenzahlen           nimmt Exporte der Fassung 1 an (vor dem 24.12.2026)

node scripts/e9-bestand/start.mjs neugruendungen --ausgabe <leerer Ordner> --jahr 2027 [--von 2027-08-16] [--bis 2027-10-01] [--uhrzeit 00:00] [--teil 1/2] [--regel spiel|30|ohne] [--ertrag normal|0,8|0,5]
  Kriterium der Neugründungen, 14 Dörfer je Gründungstag (rund 5 Sekunden je Tag). --teil n/m rechnet jeden m-ten Tag, für mehrere Kerne
node scripts/e9-bestand/start.mjs gekoppelt --ausgabe <leerer Ordner> [--ertrag normal] [--teil 1/2] <Gründungstag>...
  dieselben Dörfer 300 Tage im laufenden, gekoppelten Spiel
node scripts/e9-bestand/start.mjs kriterien [--karten europe,asia,...] [--stichtag 2027-01-20] <Ordner>...
  Stand aller E9-Kriterien aus den Ordnern der Läufe`;

type Angaben = { felder: Record<string, string>; rest: string[] };
function lies(args: string[], erlaubt: string[]): Angaben {
  const felder: Record<string, string> = {}, rest: string[] = [];
  for (let i = 0; i < args.length; i++) { const a = args[i]!; if (!a.startsWith("--")) { rest.push(a); continue; } const n = a.slice(2), v = args[++i]; if (!erlaubt.includes(n) || v === undefined || v.startsWith("--")) throw new Error(`unbekannte oder leere Angabe ${a}\n${HILFE}`); felder[n] = v; }
  return { felder, rest };
}
const tagAus = (v: string) => { const t = /^\d{4}-\d\d-\d\d$/.test(v) ? Date.parse(`${v}T00:00:00Z`) : NaN; if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== v) throw new Error(`kein Datum: ${v}`); return t; };
const uhrAus = (v: string) => { const u = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(v); if (!u) throw new Error(`keine Uhrzeit: ${v}`); return (Number(u[1]) * 60 + Number(u[2])) * 60_000; };
const teilAus = (v = "1/1") => { const t = /^([1-9]\d?)\/([1-9]\d?)$/.exec(v), n = Number(t?.[1]), m = Number(t?.[2]); if (!t || n > m) throw new Error(`kein Teil: ${v}`); return <T,>(l: T[]) => l.filter((_, i) => i % m === n - 1); };
const ertragAus = (v = "normal") => { if (!(v in ERTRAEGE)) throw new Error(`unbekannter Ertrag: ${v}`); return v as Ertrag; };
function leererOrdner(p: string | undefined) { if (!p) throw new Error(HILFE); if (existsSync(p) && readdirSync(p).length) throw new Error(`Ausgabeordner ist nicht leer: ${p}`); mkdirSync(p, { recursive: true }); return (name: string, text: string) => writeFileSync(path.join(p, name), text); }

/** Neugründungen: braucht keine Produktionsdaten, die Ausgabe darf deshalb überall liegen. */
export function neugruendungen(args: string[], codestand: string): number {
  const { felder: f, rest } = lies(args, ["ausgabe", "jahr", "von", "bis", "uhrzeit", "teil", "regel", "ertrag"]), jahr = Number(f["jahr"]), regel = (f["regel"] ?? "spiel") as Regel, ertrag = ertragAus(f["ertrag"]), uhr = f["uhrzeit"] ?? "00:00", h = uhrAus(uhr);
  if (rest.length || !Number.isInteger(jahr) || jahr < 2026 || jahr > 2100 || !REGELN.includes(regel)) throw new Error(HILFE);
  const erster = Date.UTC(jahr, 0, 1), letzter = Date.UTC(jahr, 11, 31), von = f["von"] ? tagAus(f["von"]) : erster, bis = f["bis"] ? tagAus(f["bis"]) : letzter; if (von < erster || bis > letzter || von > bis) throw new Error("von und bis liegen im Jahr der Prüfung");
  const tage = teilAus(f["teil"])(Array.from({ length: (bis - von) / 864e5 + 1 }, (_, i) => von + i * 864e5)), schreibe = leererOrdner(f["ausgabe"]);
  const l = tage.flatMap((t, i) => { if (i % 10 === 0) console.log(`${new Date(t).toISOString().slice(0, 10)} (${i + 1} von ${tage.length})`); return DOERFER.map((d) => stehend(d, t + h, regel, ertrag)); }), mangel = l.filter((x) => x.r.mangeltage);
  const b: BefundNeu = { art: "neugruendungen", codestand, jahr, uhrzeit: uhr, regel: ertrag === "normal" ? regel : `${regel}, Ertrag ${ertrag}`, faelle: l.length, gruendungstage: tage.length, tageImJahr: (letzter - erster) / 864e5 + 1, mitMangel: mangel.length, tageMitMangel: [...new Set(mangel.map((x) => new Date(x.gruendung).toISOString().slice(0, 10)))] };
  schreibe("neugruendungen.csv", [KOPF, ...l.map(zeile)].join("\n") + "\n"); schreibe("befund.json", JSON.stringify(b, null, 1) + "\n");
  console.log(`${l.length} Fälle, ${mangel.length} mit Mangel. Keine Abnahme.`); return 0;
}
export function gekoppelteProbe(args: string[]): number {
  const { felder: f, rest } = lies(args, ["ausgabe", "ertrag", "teil"]), ertrag = ertragAus(f["ertrag"]); if (!rest.length) throw new Error(HILFE);
  const faelle = teilAus(f["teil"])(rest.map(tagAus).flatMap((t) => DOERFER.map((d) => ({ t, d })))), schreibe = leererOrdner(f["ausgabe"]), l = faelle.map(({ t, d }) => { const k = gekoppelt(d, t, ertrag); console.log(zeileK(k)); return k; });
  schreibe("gekoppelt.csv", [KOPF_K, ...l.map(zeileK)].join("\n") + "\n"); console.log(`${l.length} Läufe, ${l.filter((x) => x.mangeltage).length} mit Mangel`); return 0;
}
/** Führt die Teile eines Laufs der Neugründungen zusammen (gleicher Code, gleiche Regel, kein Tag doppelt). */
export function verbinde(l: readonly BefundNeu[]): BefundNeu | null {
  if (!l.length) return null; const a = l[0]!, eins = (k: keyof BefundNeu) => { if (l.some((x) => x[k] !== a[k])) throw new Error(`Die Läufe der Neugründungen passen nicht zusammen (${k})`); }; (["codestand", "jahr", "uhrzeit", "regel"] as const).forEach(eins);
  const s = (k: "faelle" | "gruendungstage" | "mitMangel") => l.reduce((n, x) => n + x[k], 0); if (s("gruendungstage") > a.tageImJahr) throw new Error("Die Läufe der Neugründungen überschneiden sich");
  return { ...a, faelle: s("faelle"), gruendungstage: s("gruendungstage"), mitMangel: s("mitMangel"), tageMitMangel: l.flatMap((x) => x.tageMitMangel).sort() };
}
export function uebersicht(args: string[]): number {
  const { felder: f, rest } = lies(args, ["karten", "stichtag"]); if (!rest.length) throw new Error(HILFE); if (f["stichtag"]) tagAus(f["stichtag"]);
  const alle = rest.map((p) => JSON.parse(readFileSync(path.join(p, "befund.json"), "utf8")) as BefundNeu | BefundBestand), alt = alle.filter((x) => x.art === "bestand"); if (alt.length > 1) throw new Error("mehr als ein Lauf der Bestandsdörfer angegeben");
  // dieselben Gründungstage in zwei Teilen zählen nicht doppelt
  const tage = rest.flatMap((p, i) => (alle[i]!.art === "neugruendungen" ? [...new Set(readFileSync(path.join(p, "neugruendungen.csv"), "utf8").trim().split("\n").slice(1).map((z) => z.split(";")[3]!))] : [])); if (new Set(tage).size !== tage.length) throw new Error("Die Läufe der Neugründungen überschneiden sich");
  console.log(alsMarkdown(kriterien(verbinde(alle.filter((x) => x.art === "neugruendungen")), alt[0] ?? null, { ...(f["karten"] ? { karten: f["karten"].split(",") } : {}), ...(f["stichtag"] ? { stichtag: f["stichtag"] } : {}) }))); return 0;
}

export function main(args: string[], wurzel: string, codestand: string): number {
  if (args[0] === "neugruendungen") return neugruendungen(args.slice(1), codestand);
  if (args[0] === "gekoppelt") return gekoppelteProbe(args.slice(1));
  if (args[0] === "kriterien") return uebersicht(args.slice(1));
  const dateien: string[] = [], ausnahmen: string[] = []; let ausgabe = "", ab = QUITTUNGEN_AB, ohneZahlen = false; const zeitraum: { von?: number; bis?: number; uhrzeit?: number } = {};
  const datum = (v: string) => { const t = /^\d{4}-\d\d-\d\d$/.test(v) ? Date.parse(`${v}T00:00:00Z`) : NaN; if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== v) throw new Error(`kein Datum: ${v}`); return t; };
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!, wert = () => { const v = args[++i]; if (v === undefined || v.startsWith("--")) throw new Error(`${a} braucht einen Wert\n${HILFE}`); return v; };
    if (a === "--ausgabe") ausgabe = wert(); else if (a === "--ausnahme") ausnahmen.push(wert()); else if (a === "--ohne-zeilenzahlen") ohneZahlen = true;
    else if (a === "--quittungen-ab") ab = datum(wert());
    else if (a === "--von") zeitraum.von = datum(wert()); else if (a === "--bis") zeitraum.bis = datum(wert());
    else if (a === "--uhrzeit") { const v = wert(), u = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(v); if (!u) throw new Error(`keine Uhrzeit: ${v}`); zeitraum.uhrzeit = (Number(u[1]) * 60 + Number(u[2])) * 60_000; }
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
    const r = werteAus({ codestand, ohneZahlen, zeitraum, regel: { ab, ausnahmen }, melde: (t) => console.log(t),
      exporte: dateien.map((d) => { const text = readFileSync(d, "utf8"); return { quelle: path.basename(d), text, sha256: createHash("sha256").update(text).digest("hex") }; }) });
    for (const [name, text] of Object.entries(r.dateien)) schreibe(name, text);
    const iso = (t: number) => new Date(t).toISOString().slice(0, 10), tage = (l: typeof r.doerfer, beobachtet = false) => [...new Set(l.flatMap((d) => d.fenster.filter((x) => ((beobachtet ? x.beobachtet?.r : null) ?? x.r).mangeltage).map((x) => iso(x.stichtag))))].sort();
    const ja = r.doerfer.filter((d) => d.bestaetigt), nein = r.doerfer.filter((d) => !d.bestaetigt), neu = r.abgleich.zeilen.filter((z) => z.zaehlt), alt = r.abgleich.zeilen.filter((z) => !z.zaehlt), falsch = (l: typeof neu) => l.filter((z) => z.gebucht !== z.berechnet).length;
    const b: BefundBestand = { art: "bestand", codestand, exportiert: new Date(Math.min(...r.welten.map((w) => w.exportiert))).toISOString(), karten: r.welten.map((w) => ({ karte: w.karte, fassung: w.fassung, doerfer: w.input.seeds.length })), doerfer: r.doerfer.length, ohneTag: r.ohneTag.length,
      quittungenAb: iso(ab), quittungen: neu.length, abweichend: falsch(neu), historisch: alt.length, historischAbweichend: falsch(alt), ausnahmen: ausnahmen.length, unbestaetigt: nein.length, prognosen: r.doerfer.filter((d) => d.prognose).length,
      von: iso(r.zeitraum.von), bis: iso(r.zeitraum.bis), tage: stichtage(r.zeitraum).length, ganzesJahr: ganzesJahr(r.zeitraum), mitMangel: r.abnahme.imFenster.length, mitMangelBestaetigt: r.abnahme.bestaetigt.length, mitMangelBeobachtet: r.abnahme.beobachtet.length, tageMitMangel: tage(r.doerfer), tageMitMangelBestaetigt: tage(ja), tageMitMangelUnbestaetigt: tage(nein), tageMitMangelBeobachtet: tage(r.doerfer, true), mangelfrei: mangelfrei(r.doerfer, r.zeitraum).map((x) => [iso(x.von), iso(x.bis)] as const) };
    schreibe("befund.json", JSON.stringify(b, null, 1) + "\n");
    console.log(`Bestehende Dörfer, zulässige Aktivierungstage im Prüfzeitraum: Kriterium rechnerisch ${r.abnahme.kriteriumErfuellt ? "erfüllt" : "nicht erfüllt"} (${r.doerfer.length} Dörfer, gerechneter Mangel bei ${r.abnahme.bestaetigt.length} von ${ja.length} aktuell bestätigten und ${r.abnahme.unbestaetigt.length} von ${nein.length} nicht aktuell bestätigten). Keine formale Abnahme, offen: ${r.abnahme.offen.length} Punkte aus diesem Lauf und die Entscheidung von Stephan. Bericht: ${path.join(ausgabe, "BERICHT.md")}`);
    return 0;
  } catch (e) {
    if (e instanceof Exportfehler) { console.error(`Export unbrauchbar, nichts gerechnet. ${e.quelle}:\n- ${e.fehler.join("\n- ")}`); return 2; }
    if (e instanceof Steuerabweichung) { schreibe("steuerabgleich.csv", abgleichCsv(e.abgleich)); console.error(`Steuerabgleich nicht bestanden, keine E9-Rechnung (${e.abgleich.verstoesse.length} Verstöße, steuerabgleich.csv):\n- ${e.abgleich.verstoesse.slice(0, 20).join("\n- ")}`); return 3; }
    throw e;
  }
}
