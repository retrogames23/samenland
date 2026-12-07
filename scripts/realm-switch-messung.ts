// Messung (keine Produktionsmessung, kein Test): Was kostet die Cache-Rücksetzung beim Kartenwechsel?
// Aufruf:  npx tsx scripts/realm-switch-messung.ts [Durchläufe]
// Gerechnet wird die Batterie aus src/test/realm-battery.ts (Steuer an drei Tagen, Rang, Haushalte, Straßen, Standorte,
// Brände, Vorrat, Ortscharakter, Hochzeiten, Platzierung, Realm-Uhr) für das Hauptdorf der Testwelt — das, was der
// vertrauenswürdige Server für ein Dorf ableitet. Jede Folge beginnt nach einem Aufwärmlauf jeder beteiligten Karte.
import { battery, loadMods, worldInput } from "../src/test/realm-battery";
import type { Realm } from "../src/game/time";

const N = Number(process.argv[2] ?? 30);
const m = await loadMods();
const stats = m.world.realmCacheStats;
// je ein angemeldeter Rücksetzer beider Arten: gezählt wird, wie oft die Rücksetzer je Kartenwechsel laufen (Soll: einmal)
const hooks = { realm: 0, geo: 0 };
m.time.onRealmSwitch(() => { hooks.realm++; });
m.world.onGeoChange(() => { hooks.geo++; });
const inputs = new Map<Realm, ReturnType<typeof worldInput>>();
const run = (r: Realm) => { let i = inputs.get(r); if (!i) { i = worldInput(r, r.slice(0, 1) + r.slice(-1)); inputs.set(r, i); } return (m.time.inRealm as (r: Realm, f: () => unknown) => unknown)(r, () => battery(m, i!)); };
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]!; };

function folge(name: string, order: Realm[]) {
  for (const r of new Set(order)) run(r);                                  // Aufwärmen
  const before = { ...stats }, hb = { ...hooks }, gen = m.time.realmGen(), ms: number[] = [];
  const t0 = performance.now();
  for (let k = 0; k < N; k++) { const r = order[k % order.length]!; const a = performance.now(); run(r); ms.push(performance.now() - a); }
  const total = performance.now() - t0;
  return { Folge: name, Rechnungen: N, "ms gesamt": Math.round(total), "ms je Rechnung (Median)": +median(ms).toFixed(1), "ms je Rechnung (Mittel)": +(total / N).toFixed(1),
    "Kartenwechsel": m.time.realmGen() - gen, "Cache-Leerungen (world.ts)": stats.voids - before.voids, "onRealmSwitch-Läufe": hooks.realm - hb.realm, "onGeoChange-Läufe": hooks.geo - hb.geo, "Ozeanmaske neu": stats.oceans - before.oceans, "Flussfeld neu": stats.rivers - before.rivers, "Geländekacheln neu": stats.terrain - before.terrain };
}

const kalt = (() => { const a = performance.now(); run("europe"); return performance.now() - a; })();
const rows = [
  folge("nur Europe", ["europe"]),
  folge("nur US-East", ["us-east"]),
  folge("Europe / US-East abwechselnd", ["europe", "us-east"]),
  folge("Europe / US-East / Asia reihum", ["europe", "us-east", "asia"]),
  folge("Europe, Europe, Europe, US-East (3:1)", ["europe", "europe", "europe", "us-east"]),
  folge("Europe / Europe II abwechselnd (gleiche Zeitzone)", ["europe", "europe-2"]),
];
console.log(`Node ${process.version}, ${N} Rechnungen je Folge; erste Rechnung des Prozesses (kalt, Europe): ${Math.round(kalt)} ms`);
console.table(rows);
const doppelt = rows.filter((r) => r["Cache-Leerungen (world.ts)"] !== r.Kartenwechsel || r["onRealmSwitch-Läufe"] !== r.Kartenwechsel || r["onGeoChange-Läufe"] !== r.Kartenwechsel);
console.log(doppelt.length ? `ABWEICHUNG: Rücksetzungen ungleich Kartenwechsel in: ${doppelt.map((r) => r.Folge).join("; ")}` : "Je Kartenwechsel genau eine Leerung von world.ts und ein Lauf jedes Rücksetzers (alle Folgen).");
// einzelner Wechsel ohne Rechnung: nur Leeren
{ const a = performance.now(); for (let k = 0; k < 200; k++) (m.time.inRealm as (r: Realm, f: () => unknown) => unknown)(k % 2 ? "europe" : "us-east", () => 0); console.log(`Reiner Kartenwechsel ohne Rechnung (Leeren aller Speicher): ${((performance.now() - a) / 200).toFixed(3)} ms je Wechsel`); }
