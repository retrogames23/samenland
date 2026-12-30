import { biomeKey } from "./biome";
import { DEFAULT_REALM, onRealmSwitch, type Realm } from "./time";

/**
 * The march ("Die strittige Mark"): one field of 72 × 52 tiles per public map that stays free for good – no village,
 * house, road, bought or civic building, pond or sapling. docs/mark-schutz.md.
 *
 * The eleven north-west corners were released by Stephan on 2026-12-28 and are binding: never move, turn or mirror one.
 * This table is the one definition for browser and server. `lab` has no field.
 */
export const MARK_NW: Readonly<Partial<Record<Realm, readonly [x: number, y: number]>>> = {
  europe: [637, 461], // Altenland
  "europe-2": [513, 768], // Elbwerder
  "europe-3": [543, 591], // Störwerder
  "europe-4": [360, 541], // Weserau
  "europe-5": [528, 545], // Wagrien
  "us-west": [540, 538], // Westeroog
  "us-west-2": [528, 545], // Hallighörn
  "us-east": [552, 454], // Möwenwerder
  "us-east-2": [551, 604], // Boddenholm
  asia: [690, 317], // Sandwerder
  "asia-2": [552, 454], // Moorgeest
};
export const MARK_W = 72;
export const MARK_H = 52;
/** A new village keeps at least this distance (town measure, townDist) from every tile of the field. */
export const MARK_GUARD = 45;
/** The town measure shortens a way by at most this factor (coastal stretch, landShape in world.ts). */
const MAX_STRETCH = 2.8;

const of = (r: Realm) => MARK_NW[r] ?? null;
let corner = of(DEFAULT_REALM);
onRealmSwitch((r) => {
  corner = of(r);
});

/** North-west corner of the field of the active map; null where there is none. */
export function markCorner(): readonly [x: number, y: number] | null {
  biomeKey(); // checked reader, as in inMark
  return corner;
}

/** Is this tile part of the field of the active map? Pure geometry: no terrain, no date, no database. */
export function inMark(x: number, y: number): boolean {
  biomeKey(); // checked reader: applies a pending map switch, refuses a server path that names no map
  if (!corner) return false;
  const i = x - corner[0];
  const j = y - corner[1];
  return i >= 0 && j >= 0 && i < MARK_W && j < MARK_H;
}

/**
 * Would a village founded at (x, y) stand too close to the field? `dist` is the town measure from that village to a tile.
 * The stretch depends on the direction only, so the tile nearest to a point outside always lies on the field's edge.
 */
export function nearMark(x: number, y: number, dist: (tx: number, ty: number) => number): boolean {
  if (inMark(x, y)) return true;
  if (!corner) return false;
  const [x0, y0] = corner;
  const x1 = x0 + MARK_W - 1;
  const y1 = y0 + MARK_H - 1;
  const dx = Math.max(x0 - x, 0, x - x1);
  const dy = Math.max(y0 - y, 0, y - y1);
  if (Math.hypot(dx, dy) >= MARK_GUARD * MAX_STRETCH) return false; // most of the map: no tile is measured
  const near = (tx: number, ty: number) => dist(tx, ty) < MARK_GUARD;
  for (let i = x0; i <= x1; i++) if (near(i, y0) || near(i, y1)) return true;
  for (let j = y0; j <= y1; j++) if (near(x0, j) || near(x1, j)) return true;
  return false;
}
