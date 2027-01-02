/**
 * Bildebene der Rittersitze (rittersitz.ts, docs/rittersitz.md): welche Kacheln der geladenen Karte eine Burg trägt.
 *
 * Nur der Browser füllt sie (Game.tsx). Auf dem Server bleibt sie immer leer; die Platzprüfung und mitBurgen bekommen die
 * Zeilen als Argument. Kein Wert hängt vom Gelände ab.
 */
import { platztauschSince } from "./platztausch";
import { FOOT2_BACK, MAP, PLAN_NEAR, type Seed } from "./world";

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

/** Kaufbauten, die sich selbst einen Platz suchen, der weiter draußen liegen kann als SITZ_CORE: die Steingrube ohne gewählten
 *  Platz und der Karpfenteich einer Fischerhütte (world.ts oldQuarrySpot, pondSpot). Alle anderen bleiben im Dorfkern.
 *  Mit dem Stichtag des Platztauschs sucht auch der gemeinsame Zwillingsbau selbst (zwillingsplatz.ts): dann jedes Dorf, damit die
 *  Vorschau vor der Zahlung dieselben Kacheln auslässt. */
const suchtSelbst = (s: Seed) =>
  platztauschSince(s.realm) !== null ||
  !!s.bought?.some(
    (b) => b.item === "fisher" || (b.item === "steingrube" && (b.x == null || b.y == null)),
  );
/**
 * Gibt solchen Dörfern die Burgkacheln ihrer Umgebung mit (Seed.burgen), eigene wie fremde: Dort wird nie ein Standort errechnet.
 * Browser (Game.tsx) und Server (economy-world.ts) rufen dieselbe Funktion. Betrifft es kein Dorf, bleibt es dieselbe Liste.
 */
export function mitBurgen(seeds: Seed[], alle: readonly SitzRow[]): Seed[] {
  if (!alle.length || !seeds.some(suchtSelbst)) return seeds;
  let neu = false;
  const out = seeds.map((s) => {
    if (!suchtSelbst(s)) return s;
    const burgen = alle
      .filter((r) => Math.abs(r.x - s.x) <= PLAN_NEAR && Math.abs(r.y - s.y) <= PLAN_NEAR)
      .flatMap((r) => sitzTiles(r.x, r.y).map(([x, y]) => y * MAP + x))
      .sort((a, b) => a - b);
    if (!burgen.length) return s;
    neu = true;
    return { ...s, burgen };
  });
  return neu ? out : seeds;
}
