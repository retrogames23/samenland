/**
 * Misst den ersten Aufruf der Dorfchronik mit alter und neuer Gesellen-Regel (docs/ft2-5-chronik-120.md). Liest und schreibt
 * nichts außerhalb des Bauordners, kein Netz, keine Datenbank.
 *   node scripts/chronik-120/messen.mjs [--fall heute|120|dicht|woche|monat] [--doerfer 5] [--runden 3] [--welt datei.json] [--speichern datei.json]
 * heute: Stand 21.12.2026, 60 Tage (Vergleich mit der echten Karte); 120: volles Fenster; dicht: doppelt so viele Ereignisse;
 * woche, monat: 7 und 30 Tage Abwesenheit bei gleich alten Dörfern.
 * --welt: statt der künstlichen Karte ein eigener Export mit Stand 21.12.2026 (nie ins Repository legen).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import { build } from "vite";

const hier = path.dirname(fileURLToPath(import.meta.url)), wurzel = path.resolve(hier, "../.."), aus = path.join(wurzel, "node_modules/.cache/chronik-120");
const wahl = (n, sonst) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? sonst : process.argv[i + 1]; };
const HEUTE = Date.parse("2026-12-21T12:00:00Z"), TAG = 864e5;
const FAELLE = { heute: { tage: 60, stand: HEUTE, dichte: 1 }, 120: { tage: 120, stand: HEUTE + 80 * TAG, dichte: 1 }, dicht: { tage: 120, stand: HEUTE + 80 * TAG, dichte: 2 },
  woche: { tage: 7, stand: HEUTE + 80 * TAG, dichte: 1 }, monat: { tage: 30, stand: HEUTE + 80 * TAG, dichte: 1 } };
const name = wahl("fall", "120"), fall = FAELLE[name], doerfer = Number(wahl("doerfer", 5)), runden = Number(wahl("runden", 3)), eigen = wahl("welt");
if (!fall) throw new Error(`Fall ${name} unbekannt`);

await build({ root: wurzel, configFile: false, logLevel: "error", publicDir: false, resolve: { alias: { "@": path.join(wurzel, "src") } },
  build: { lib: { entry: path.join(hier, "arbeiter.ts"), formats: ["iife"], name: "M", fileName: () => "arbeiter.js" }, outDir: aus, emptyOutDir: true } });
const code = `const {parentPort}=require("worker_threads");globalThis.postMessage=x=>parentPort.postMessage(x);parentPort.on("message",d=>globalThis.onmessage({data:d}));\n${readFileSync(path.join(aus, "arbeiter.js"), "utf8")}`;
/** Jeder Lauf bekommt einen neuen Worker: leere Zwischenspeicher wie nach dem Öffnen des Spiels. */
const lauf = (data) => new Promise((ok, nein) => { const w = new Worker(code, { eval: true }); w.on("message", (x) => { void w.terminate(); x.fehler ? nein(new Error(x.fehler)) : ok(x); }); w.on("error", nein); w.postMessage(data); });
const text = eigen ? readFileSync(eigen, "utf8") : (await lauf({ bauen: { bis: fall.stand, dichte: fall.dichte } })).text;
if (wahl("speichern")) writeFileSync(wahl("speichern"), text);

const werte = [];
console.log(`Fall ${name}${eigen ? " (eigener Export)" : ""}, ${cpus().length} Kerne, Node ${process.version}`);
console.log("Runde Dorf Regel | erster Aufruf | Ereignisse | Steuer | Wiederholung (ms) | Alter Fenster Rang Einwohner Käufe Gesellen");
for (let runde = 0; runde < runden; runde++) for (let dorf = 0; dorf < doerfer; dorf++) for (const neu of (runde + dorf) % 2 ? [true, false] : [false, true]) {
  const x = await lauf({ text, stand: fall.stand, tage: fall.tage, dorf, neu }), ms = (v) => String(Math.round(v)).padStart(6);
  werte.push({ ...x, dorf, neu });
  console.log(runde, dorf, neu ? "neu" : "alt", "|", ms(x.erst), ms(x.ereignisse), ms(x.steuer), ms(x.wieder), "|", x.alter, x.fenster, x.rang, x.leute, x.kaeufe, x.g);
}
const med = (a) => { const b = [...a].sort((x, y) => x - y), h = b.length >> 1; return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2; };
const reihe = (neu, k) => werte.filter((w) => w.neu === neu).map((w) => w[k]), s = (v) => (v / 1000).toFixed(2);
for (const [t, k] of [["erster Aufruf", "erst"], ["Ereignisteil", "ereignisse"], ["Steuersumme", "steuer"], ["Wiederholung", "wieder"]])
  console.log(`${t}: alt ${s(med(reihe(false, k)))} / ${s(Math.max(...reihe(false, k)))}, neu ${s(med(reihe(true, k)))} / ${s(Math.max(...reihe(true, k)))} s (Median / höchster)`);
const mehr = Array.from({ length: doerfer }, (_, d) => ["ereignisse"].map((k) => med(werte.filter((w) => w.dorf === d && w.neu).map((w) => w[k])) - med(werte.filter((w) => w.dorf === d && !w.neu).map((w) => w[k])))[0]);
console.log(`Mehrzeit durch FT2-5 im Ereignisteil je Dorf (Median der Runden): ${mehr.map(s).join(", ")} s; Median ${s(med(mehr))}, höchster ${s(Math.max(...mehr))}`);
