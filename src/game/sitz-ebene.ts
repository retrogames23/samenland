/**
 * Bildebene der Rittersitze (rittersitz.ts, docs/rittersitz.md): welche Kacheln der geladenen Karte eine Burg trägt.
 *
 * Nur der Browser füllt sie (Game.tsx). Auf dem Server bleibt sie immer leer, dort liest keine Berechnung einen Sitz;
 * die Platzprüfung bekommt die Zeilen als Argument. Kein Wert hängt vom Gelände ab.
 */
import { FOOT2_BACK, MAP } from "./world";

export type SitzRow = { seed_id: string; x: number; y: number; created_at: string };
type Tile = readonly [number, number];
/** Die vier Kacheln eines Sitzes: vordere Kachel und die drei dahinter. */
export const sitzTiles = (x: number, y: number): Tile[] => [
  [x, y],
  ...FOOT2_BACK.map(([i, j]): Tile => [x + i, y + j]),
];

let rows: readonly SitzRow[] = [];
let tiles = new Map<number, SitzRow>();
let stand = 0;
export function setSitze(next: readonly SitzRow[]) {
  if (next === rows) return;
  rows = next;
  stand++;
  tiles = new Map(
    next.flatMap((r) => sitzTiles(r.x, r.y).map(([x, y]) => [y * MAP + x, r] as const)),
  );
}
export const sitze = () => rows;
/** Zählt jede neue Liste, damit Zwischenspeicher der Anzeige sie bemerken (burg-ansicht.ts, people.ts). */
export const sitzStand = () => stand;
/** Der Sitz, zu dem diese Kachel gehört. */
export const sitzAt = (x: number, y: number): SitzRow | undefined =>
  tiles.size ? tiles.get(y * MAP + x) : undefined;
