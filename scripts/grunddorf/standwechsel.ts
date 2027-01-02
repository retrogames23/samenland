/**
 * Offline-Werkzeug (docs/versuch-geldverfall.md, Abschnitt Dom): Warum ändert ein Bau auf einem künftigen Hausplatz die Tagessteuer, obwohl kein Haushalt fehlt?
 *   ITEM=cathedral1 npx tsx scripts/grunddorf/standwechsel.ts <Lage> <Satzung> <Gründung> <Kauftag>
 * Setzt denselben Bau auf jedes erlaubte Feld, auf dem später ein Haus stünde, und vergleicht Steuer, Bewohner und Haushalte mit dem Dorf ohne Kauf.
 * Gegenprobe: dieselbe Steuer, wenn eine umgezogene Familie ihren Stand vom ersten Platz ihres Hauses behielte (familienfeld, world.ts). Nichts im Spiel benutzt diese Datei.
 * Ohne Nahrungskopplung, mit Platztausch. Höchstens 85 Sekunden; die Ausgabe nennt, wie viele der Felder geprüft sind.
 */
import { HOME_SIZES, householdsOf } from "../../src/game/households";
import { ESTATE_TAX, estateOf } from "../../src/game/prosperity";
import { residentTax, taxSharesAt } from "../../src/game/resident-tax";
import { LOCATIONS } from "../../src/game/simulation/profiles";
import { setRealm } from "../../src/game/time";
import { KOPPLUNGSSTART_TEST } from "../../src/game/versorgung/kopplungsstart";
import { inGruendungsfolge } from "../../src/game/versorgung/versorgungstag";
import { canPlaceSpecial, effAge, familienfeld, radiusOf, reachOf, structureAt, type Seed } from "../../src/game/world";

const D = 864e5, ITEM = process.env["ITEM"] ?? "cathedral1", NACH = [40, 100, 180, 280];
const [ort, satzung, gruendung, tag] = process.argv.slice(2);
if (!ort || !LOCATIONS[ort] || !satzung || !gruendung || !tag) { console.error("Aufruf: siehe Kopf der Datei"); process.exit(2); }
setRealm("europe");
const t0 = Date.parse(`${gruendung}T00:00:00Z`), [x, y] = LOCATIONS[ort]!.at as [number, number], at = t0 + (Number(tag) + 0.3) * D;
KOPPLUNGSSTART_TEST.ab = t0 - 60 * D;
const nachbarn = [[40, 0], [-40, 0], [0, 41], [0, -41]].map(([a, b], i) => ({ id: `n${i}`, name: `n${i}`, owner: "", user_id: null, x: x + a!, y: y + b!, hue: 0, realm: "europe", created_at: new Date(t0 - (30 + i) * D).toISOString(), bought: [] }));
const bought = ["hunter", "fisher", "herbs", "granary", "backhaus", "granary2", "backhaus2", "smokehouse"].map((item, i) => ({ item, at: t0 + (i + 1) * 0.5 * D }));
const s0 = { id: "s", name: "s", owner: "s", user_id: "s", x, y, hue: 0, realm: "europe", created_at: new Date(t0).toISOString(), charter: { path: satzung, at: t0 + D }, bought, roads: nachbarn.map((n) => ({ target: n.id, at: t0 + D })) };
const welt = (s: object) => inGruendungsfolge([s, ...nachbarn] as unknown as Seed[]), S = (w: Seed[]) => w.find((s) => s.id === "s")!;
/** Veranlagung, wenn jede Familie den Stand ihres ersten Platzes behält. */
const mitStand = (w: Seed[], t: number) => {
  const s = S(w), { shares } = taxSharesAt(s, w, t), feld = familienfeld(s, w, t);
  return householdsOf(s, w, t).reduce((n, h) => { const [a, b] = feld(h.home); return n + h.size * ESTATE_TAX[estateOf(shares, a!, b!)]; }, 0);
};
const leer = welt(s0), basis = NACH.map((d) => ({ ...residentTax(S(leer), leer, at + d * D), stand: mitStand(leer, at + d * D) }));
const r = Math.ceil(reachOf(S(leer), radiusOf(effAge(S(leer), leer, at)))) + 2, felder: [number, number][] = [];
for (let b = y - r; b <= y + r; b++) for (let a = x - r; a <= x + r; a++)
  if (canPlaceSpecial(ITEM, a, b, S(leer), leer, at) === null && NACH.some((d) => HOME_SIZES[structureAt(a, b, leer, at + d * D)?.kind as never])) felder.push([a, b]);
const ende = Date.now() + 85e3, werte: number[][] = [];
let fehlen = 0, gegenprobe = 0;
for (const [a, b] of felder) {
  if (Date.now() > ende) break;
  const w = welt({ ...s0, bought: [...bought, { item: ITEM, at, x: a, y: b }] });
  werte.push(NACH.map((d, i) => {
    const q = residentTax(S(w), w, at + d * D), o = basis[i]!;
    if (q.population < o.population || q.households < o.households) fehlen++;
    if (mitStand(w, at + d * D) < o.stand) gegenprobe++;
    return q.income - o.income;
  }));
}
console.log("lage;kauf;tage_nach_kauf;felder;geprueft;steuer_ohne_kauf;weniger;gleich;mehr;kleinste;groesste;mittel");
NACH.forEach((d, i) => {
  const v = werte.map((z) => z[i]!);
  console.log([ort, ITEM, d, felder.length, v.length, basis[i]!.income, v.filter((n) => n < 0).length, v.filter((n) => n === 0).length, v.filter((n) => n > 0).length, Math.min(...v), Math.max(...v), (v.reduce((p, q) => p + q, 0) / v.length).toFixed(2)].join(";"));
});
console.log(`# Werte ${werte.length * NACH.length}, mit weniger Bewohnern oder Haushalten ${fehlen}; Gegenprobe Stand vom ersten Platz: niedrigere Veranlagung ${gegenprobe}`);
