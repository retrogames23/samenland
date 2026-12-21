/**
 * FT3-2 Kalibrierung, Schritt 1 (offline): erzeugt Momentaufnahmen simulierter Dörfer (simulation/engine.ts mit
 * versorgungAt) als Eingabe der Kalibrierungsrechnung. Aufruf:
 *   tsx src/game/versorgung/kalibrierung/proben.ts <profil> <satzung> <standort> <tage> <ausgabe.json>
 * Beginn 2027-01-04 (nach dem Stichtag von FT1 + AP3, damit Dorfplan und Tragfähigkeit nach heutiger Regel wachsen).
 */
import { writeFileSync } from "node:fs";
import { simulate } from "../../simulation/engine";
import { PROFILES } from "../../simulation/profiles";
import type { CharterPath } from "../../world";

/** Tage der Momentaufnahmen: jung, Dorf, Kleinstadt, Handelsstadt, spät. */
export const PROBE_TAGE = [30, 90, 180, 365, 545, 730];
export const START = "2027-01-04T00:00:00Z";

const [profil, satzung, standort, tageText, ausgabe] = process.argv.slice(2);
if (!profil || !satzung || !standort || !tageText || !ausgabe) throw new Error("Aufruf: proben.ts <profil> <satzung> <standort> <tage> <ausgabe>");
const tage = Number(tageText);
const t0 = Date.now();
const r = simulate({ profile: PROFILES[profil as keyof typeof PROFILES]!, charter: satzung as CharterPath, location: standort, days: tage,
  start: START, neighbourDistance: 40, versorgungAt: PROBE_TAGE.filter((d) => d <= tage) });
writeFileSync(ausgabe, JSON.stringify({ profil, satzung, standort, tage, start: START, sekunden: (Date.now() - t0) / 1000,
  einwohner: r.population, haushalte: r.households, proben: r.versorgung }));
console.log(`${ausgabe} ${((Date.now() - t0) / 1000).toFixed(0)} s, ${r.versorgung?.length} Proben, Bürger ${r.population}`);
