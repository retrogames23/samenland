/**
 * Hochwasser für Häuser (disasters.ts tileHits) und für Felder (eingabe.ts betroffenheit) liest denselben
 * Zwischenspeicher der Uferkacheln. Welche Rechnung ihn zuerst befüllt, darf an keinem der beiden Ergebnisse etwas
 * ändern (siehe src/game/disasters-cache.test.ts für die direkte Rechnung ohne Speicher).
 */
import { describe, expect, it } from "vitest";
import { betroffenheit } from "./eingabe";
import { parameterSatz } from "./parameter";
import { floods, tileHits } from "../disasters";
import { setRealm } from "../time";
import type { Seed } from "../world";

const DAY = 864e5, c0 = Date.parse("2026-01-01T00:00:00Z"), NOW = c0 + 900 * DAY, P = parameterSatz();
const dorf = (id: string, alterTage = 0): Seed => ({ id, name: "T", owner: "o", x: 354, y: 150, hue: 1, created_at: new Date(c0 - alterTage * DAY).toISOString() });
/** Der Speicher wird beim Kartenwechsel geleert (onRealmSwitch). */
const leeren = () => { setRealm("europe-2"); setRealm("europe"); };

describe("Hochwasser: Hausberechnung und Feldberechnung in beiden Reihenfolgen", () => {
  for (const id of ["dc1", "dc2", "dc3"]) it(`Dorf ${id}: Häuser zuerst oder Felder zuerst – dieselben nassen Häuserkacheln, dieselbe Betroffenheit der Felder`, () => {
    const s = dorf(id), zwillinge = [dorf(id, 60), dorf(id, 411)];
    leeren();
    const fluten = floods(s, NOW);
    expect(fluten.length).toBeGreaterThan(1);
    const kacheln = [...new Set(fluten.flatMap((f) => f.tiles))].sort((a, b) => a - b);
    const zeitpunkte = fluten.map((f) => f.at + (f.end - f.at) / 2);
    const haeuser = () => zeitpunkte.map((t) => [...tileHits(s, t)].filter(([, h]) => h.flood).map(([k]) => k).sort((a, b) => a - b));
    const felder = () => fluten.map((f) => { const tag = Math.floor(f.at / DAY) * DAY; return [...betroffenheit(s, kacheln, tag, tag + DAY, P)]; });

    leeren(); const h1 = haeuser(), f1 = felder();
    leeren(); const f2 = felder(), h2 = haeuser();
    // dazu ältere Zwillinge gleicher Kennung und Lage (früher derselbe Schlüssel), die den Speicher vorher befüllen
    leeren(); for (const z of zwillinge) { floods(z, NOW); tileHits(z, zeitpunkte[0]!); } const f3 = felder(), h3 = haeuser();
    expect(h2).toEqual(h1); expect(h3).toEqual(h1);
    expect(f2).toEqual(f1); expect(f3).toEqual(f1);
    expect(h1.some((k) => k.length > 0)).toBe(true);
    expect(f1.some((b) => b.some(([, anteil]) => anteil > 0))).toBe(true);
  });
});
