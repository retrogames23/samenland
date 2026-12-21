/**
 * FT3-2 K1 (offline): Welche Kacheln überflutet das Hochwasser (disasters.ts floods/shoreTiles) und was steht dort?
 *   tsx src/game/versorgung/kalibrierung/k1-hochwasser.ts <ausgabe.json> [schritt] [jeKarte]
 * Stichprobe: auf jeder Karte (REALMS) Rasterpunkte mit Fluss in Reichweite (nearRiver), je ein Dorf ohne Käufe,
 * betrachtet bei 60, 180 und 365 Tagen Alter. Für jede Uferkachel die Art des Baus (structureAt) und für jede Feldkachel
 * (townTiles) der Abstand zum Flusswasser. Die Uferkachel-Regel ist hier nachgebildet und wird gegen die Kacheln echter
 * Fluten (floods) geprüft – weicht sie ab, bricht das Skript ab.
 */
import { writeFileSync } from "node:fs";
import { floods, nearRiver } from "../../disasters";
import { townTiles } from "../../households";
import { REALMS, setRealm } from "../../time";
import { ageHours, isWater, MAP, radiusOf, reachOf, riverDistAt, structureAt, terrain, type Seed } from "../../world";
import { seasonAt } from "../../season";

const TAG = 864e5;
const T = Date.parse("2027-06-01T00:00:00Z");
const ALTER = [60, 180, 365];
const [ausgabe, schrittText, jeKarteText] = process.argv.slice(2);
if (!ausgabe) throw new Error("Aufruf: k1-hochwasser.ts <ausgabe.json> [schritt] [jeKarte]");
const SCHRITT = Number(schrittText ?? 32), JE_KARTE = Number(jeKarteText ?? 20);

const flusswasser = (x: number, y: number) => isWater(terrain(x, y)) && riverDistAt(x, y) < 0;
/** Nachbildung von disasters.ts shoreTiles: trockene Kachel im Radius r mit Flusswasser in den 8 Nachbarn. */
function uferkacheln(s: Seed, r: number): number[] {
  const out: number[] = [], R = Math.ceil(r);
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
    if (Math.hypot(i, j) > r) continue;
    const x = s.x + i, y = s.y + j; if (isWater(terrain(x, y))) continue;
    let nass = false;
    for (let b = -1; b <= 1 && !nass; b++) for (let a = -1; a <= 1; a++) if (flusswasser(x + a, y + b)) { nass = true; break; }
    if (nass) out.push(y * MAP + x);
  }
  return out;
}
/** Abstand (Chebyshev, bis 6) einer Kachel zum nächsten Flusswasser; 99 = weiter. */
function flussAbstand(x: number, y: number): number {
  for (let d = 1; d <= 6; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++)
    if (Math.max(Math.abs(i), Math.abs(j)) === d && flusswasser(x + i, y + j)) return d;
  return 99;
}

const zeilen: unknown[] = [];
let geprueft = 0, abweichung = 0, vergleich = 0;
for (const realm of REALMS) {
  setRealm(realm);
  let n = 0;
  for (let y = SCHRITT; y < MAP - SCHRITT && n < JE_KARTE; y += SCHRITT) for (let x = SCHRITT; x < MAP - SCHRITT && n < JE_KARTE; x += SCHRITT) {
    const t0 = terrain(x, y);
    if (isWater(t0) || t0 === "mountain") continue;
    for (const alter of ALTER) {
      const s: Seed = { id: `k1-${realm}-${x}-${y}-${alter}`, name: "K1", owner: "k1", x, y, hue: 0, realm, created_at: new Date(T - alter * TAG).toISOString() };
      if (!nearRiver(s)) break;
      const seeds = [s];
      const r = reachOf(s, radiusOf(ageHours(s, T)));
      const ufer = uferkacheln(s, r);
      // Gegenprüfung mit echten Fluten dieses Dorfs: jede Flut überflutet genau die Uferkacheln ihres Zeitpunkts
      for (const f of floods(s, T).slice(-2)) {
        const soll = uferkacheln(s, reachOf(s, radiusOf(ageHours(s, f.at))));
        // disasters.ts speichert die Uferkacheln je auf ganze Felder gerundetem Radius zwischen: der erste Aufruf mit
        // diesem gerundeten Radius bestimmt die Kacheln. Abweichungen nur am Rand sind daher erwartet und werden gezählt.
        const a = new Set(soll), b = new Set(f.tiles);
        const diff = [...a].filter((k) => !b.has(k)).length + [...b].filter((k) => !a.has(k)).length;
        if (diff > Math.max(4, 0.25 * Math.max(a.size, b.size))) throw new Error(`Nachbildung weicht ab: ${s.id} (${diff})`);
        abweichung += diff; vergleich += b.size; geprueft++;
      }
      const arten: Record<string, number> = {};
      for (const k of ufer) { const a: string = structureAt(k % MAP, Math.floor(k / MAP), seeds, T)?.kind ?? "frei"; arten[a] = (arten[a] ?? 0) + 1; }
      const tt = townTiles(s, seeds, T);
      const felder: [number, number][] = [];
      for (const kind of ["field", "garden", "pasture"] as const) for (const [fx, fy] of tt.byKind.get(kind) ?? []) felder.push([fx, fy]);
      const abstand: Record<number, number> = {};
      for (const [fx, fy] of felder) { const d = flussAbstand(fx, fy); abstand[d] = (abstand[d] ?? 0) + 1; }
      // Ernteverlust eines Jahres durch Hochwasser (Getreide-Saisonverlauf, Ausfall 1): Anteil der Felder auf dem Ufer
      // (Abstand ≤ d) × saisongewichtete Tage unter Flut + Erholung / saisongewichtetes Jahr – je Erholungsdauer und Reichweite.
      const jahr = floods(s, T).filter((f) => f.at > T - 365 * TAG);
      const verlust: Record<string, number> = {};
      for (const erholung of [0, 14, 30, 60]) {
        let gewichtet = 0, gesamt = 0;
        for (let t = T - 365 * TAG; t < T; t += TAG / 4) {
          const w = seasonAt(t), f = w.winter * 0.1 + w.spring * 0.5 + w.summer * 1.2 + w.autumn * 2.2;
          gesamt += f;
          if (jahr.some((fl) => t >= fl.at && t < fl.end + erholung * TAG)) gewichtet += f;
        }
        for (const d of [1, 2, 3]) {
          let n = 0; for (const [k, v] of Object.entries(abstand)) if (Number(k) <= d) n += v;
          verlust[`e${erholung}d${d}`] = felder.length ? (n / felder.length) * (gewichtet / gesamt) : 0;
        }
      }
      zeilen.push({ realm, x, y, alter, radius: +r.toFixed(1), ufer: ufer.length, arten, felder: felder.length, abstand,
        fluten: jahr.length, verlust });
    }
    if (zeilen.length && (zeilen.at(-1) as { x: number; y: number }).x === x && (zeilen.at(-1) as { y: number }).y === y) n++;
  }
}
writeFileSync(ausgabe, JSON.stringify({ geprueft, abweichung, vergleich, zeilen }));
console.log(`${zeilen.length} Dorfzustände, ${geprueft} Fluten gegen die Nachbildung geprüft (${abweichung} von ${vergleich} Kacheln am Rand abweichend) → ${ausgabe}`);
