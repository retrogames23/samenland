// Messung (keine Produktionsmessung, kein Test): Was kostet ein Kartenwechsel auf dem Server?
//
//   npx tsx scripts/realm-switch-messung.ts [Rechnungen je Folge = 30] [--sonde] [--kurz]
//
// Gerechnet wird die Batterie aus src/test/realm-battery.ts (Steuer an drei Tagen, Rang, Haushalte, Straßen, Standorte,
// Brände, Vorrat, Ortscharakter, Hochzeiten, Platzierung, Realm-Uhr) für das Hauptdorf der Testwelt — das, was der
// vertrauenswürdige Server für ein Dorf ableitet. Jede Folge beginnt nach einem Aufwärmlauf jeder beteiligten Karte.
//
// Zeiten werden OHNE Messsonde genommen (so läuft der Code in der Produktion). --sonde schaltet die Zähler in world.ts
// ein (setRealmProbe) und gibt zusätzlich aus, was je Folge neu abgeleitet wurde; der Unterschied der Zeiten beider
// Aufrufe ist der Preis der Sonde. --kurz lässt die Folgen mit Kartenwechsel aus (für viele Rechnungen in einer Karte).
//
// Vergleich mit einem anderen Stand unter gleichen Bedingungen: dasselbe Skript, aufgerufen IM anderen Checkout mit
//   cd /pfad/zum/checkout && REALM_MESSUNG_ROOT=$PWD npx tsx /pfad/zu/diesem/skript.ts
// Der Checkout muss src/test/realm-battery.ts enthalten. Kennt jener Stand inRealm nicht (main vor der Korrektur), wird
// die Karte dort mit setRealm gesetzt. Das Arbeitsverzeichnis MUSS der gemessene Checkout sein: tsx löst den Alias
// "@/…" der Batterie über die tsconfig des Arbeitsverzeichnisses auf — sonst würde unbemerkt der Spielcode eines
// anderen Standes gemessen. Das Skript bricht in diesem Fall ab.
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const args = process.argv.slice(2), N = Number(args.find((a) => /^\d+$/.test(a)) ?? 30), SONDE = args.includes("--sonde"), KURZ = args.includes("--kurz");
const ROOT = resolve(process.env["REALM_MESSUNG_ROOT"] ?? resolve(import.meta.dirname, ".."));
if (resolve(process.cwd()) !== ROOT) throw new Error(`Arbeitsverzeichnis ${process.cwd()} ist nicht der gemessene Checkout ${ROOT} (siehe Kopfkommentar)`);
const B = (await import(pathToFileURL(resolve(ROOT, "src/test/realm-battery.ts")).href)) as typeof import("../src/test/realm-battery");
type Realm = import("../src/game/time").Realm;
const m = await B.loadMods();
const time = m.time as unknown as { inRealm?: (r: Realm, f: () => unknown) => unknown; setRealm: (r: Realm) => void; realmGen: () => number; onRealmSwitch?: (f: () => void) => void };
const world = m.world as unknown as { setRealmProbe?: (p: Record<string, number> | null) => void; onGeoChange: (f: () => void) => void; riverDistAt: (x: number, y: number) => number };
const under = (r: Realm, f: () => unknown) => (time.inRealm ? time.inRealm(r, f) : (time.setRealm(r), f()));
const probe = { voids: 0, oceans: 0, rivers: 0, terrain: 0 };
if (SONDE) { if (!world.setRealmProbe) throw new Error("Dieser Stand hat keine Messsonde"); world.setRealmProbe(probe); }
// je ein angemeldeter Rücksetzer beider Arten: gezählt wird, wie oft die Rücksetzer je Kartenwechsel laufen (Soll: einmal)
const hooks = { realm: 0, geo: 0 };
time.onRealmSwitch?.(() => { hooks.realm++; });
world.onGeoChange(() => { hooks.geo++; });

const inputs = new Map<Realm, ReturnType<typeof B.worldInput>>();
const run = (r: Realm) => { let i = inputs.get(r); if (!i) { i = B.worldInput(r, r.slice(0, 1) + r.slice(-1)); inputs.set(r, i); } return under(r, () => B.battery(m, i!)); };
// Kennzahl "oberer Median": der mittlere Wert der sortierten Messwerte; bei GERADER Anzahl der größere der beiden
// mittleren Werte (bei 30 Werten der 16.), NICHT ihr Mittel wie beim üblichen Median. So sind die veröffentlichten
// Zahlen genommen; die Benennung in Ausgabe und Doku (docs/realm-isolation.md, 7b) folgt dem.
const upperMedian = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]!; };

function folge(name: string, order: Realm[]) {
  for (const r of new Set(order)) run(r);                                  // Aufwärmen
  const pb = { ...probe }, hb = { ...hooks }, gen = time.realmGen(), ms: number[] = [];
  const t0 = performance.now();
  for (let k = 0; k < N; k++) { const r = order[k % order.length]!; const a = performance.now(); run(r); ms.push(performance.now() - a); }
  const total = performance.now() - t0;
  // (auf einem Stand ohne inRealm zählt realmGen jeden setRealm-Aufruf, auch für dieselbe Karte)
  const wechsel = time.inRealm ? time.realmGen() - gen : order.length > 1 ? N : 0;
  return { Folge: name, "ms je Rechnung (oberer Median)": +upperMedian(ms).toFixed(1), "ms je Rechnung (Mittel)": +(total / N).toFixed(1), Kartenwechsel: wechsel,
    ...(time.onRealmSwitch ? { "onRealmSwitch-Läufe": hooks.realm - hb.realm } : {}), "onGeoChange-Läufe": hooks.geo - hb.geo,
    ...(SONDE ? { "Leerungen world.ts": probe.voids - pb.voids, "Ozeanmaske neu": probe.oceans - pb.oceans, "Flussfeld neu": probe.rivers - pb.rivers, "Geländekacheln neu": probe.terrain - pb.terrain } : {}) };
}

const kalt = (() => { const a = performance.now(); run("europe"); return performance.now() - a; })();
const rows = [folge("nur Europe", ["europe"]), folge("nur US-East", ["us-east"])];
if (!KURZ) rows.push(
  folge("Europe / US-East abwechselnd", ["europe", "us-east"]),
  folge("Europe / US-East / Asia reihum", ["europe", "us-east", "asia"]),
  folge("Europe, Europe, Europe, US-East (3:1)", ["europe", "europe", "europe", "us-east"]),
  folge("Europe / Europe II abwechselnd (gleiche Zeitzone)", ["europe", "europe-2"]));
console.log(`Stand ${ROOT} | ${time.inRealm ? "inRealm" : "setRealm (ohne Korrektur)"} | Messsonde ${SONDE ? "EIN" : "aus"} | Node ${process.version} | ${N} Rechnungen je Folge | erste Rechnung des Prozesses (kalt, Europe): ${Math.round(kalt)} ms`);
console.table(rows);
if (time.inRealm) {
  const ab = rows.filter((r) => (r as Record<string, unknown>)["onRealmSwitch-Läufe"] !== r.Kartenwechsel || r["onGeoChange-Läufe"] !== r.Kartenwechsel || (SONDE && (r as Record<string, unknown>)["Leerungen world.ts"] !== r.Kartenwechsel));
  console.log(ab.length ? `ABWEICHUNG: Rücksetzungen ungleich Kartenwechsel in: ${ab.map((r) => r.Folge).join("; ")}` : "Je Kartenwechsel genau ein Lauf jedes Rücksetzers (alle Folgen).");
}
if (!KURZ) {
  // Aufteilung nach einem Kartenwechsel: die Felder der ganzen Karte (Ozeanmaske, Flussfeld) und danach ein Steuerbeleg
  const feld: number[] = [], steuer: number[] = [], at = Date.parse("2026-12-06T18:41:36Z");
  for (let k = 0; k < 10; k++) { const r: Realm = k % 2 ? "europe" : "us-east", i = inputs.get(r)!;
    under(r, () => { let a = performance.now(); world.riverDistAt(5, 5); feld.push(performance.now() - a);
      a = performance.now(); const w = m.eco.economyWorldAt(i, at); m.tax.residentTax(w[0]!, w, at); steuer.push(performance.now() - a); }); }
  console.log(`Nach einem Kartenwechsel: Ozeanmaske und Flussfeld der ganzen Karte ${upperMedian(feld).toFixed(0)} ms; danach ein Steuerbeleg (Straßen, Ortsform, Häuser, Gelände des Dorfs) ${upperMedian(steuer).toFixed(0)} ms (oberer Median aus 10)`);
  const a = performance.now(); for (let k = 0; k < 200; k++) under(k % 2 ? "europe" : "us-east", () => 0);
  console.log(`Reiner Kartenwechsel ohne Rechnung (Leeren aller Speicher): ${((performance.now() - a) / 200).toFixed(3)} ms je Wechsel`);
}
