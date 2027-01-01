/** Abandoned forest huts (Stephan 1.1.2027): each stands on a fixed place, drawn from the terrain of the map alone, deep in
 *  the woods and far from villages and roads. Purely atmospheric like the wayside figures (wayside.ts): no money, growth or
 *  tax, nothing stored but what the visitor did there, in this browser. Where a village or road comes close, the hut gives way. */
import { MAP, hash, terrain, type Seed } from "./world";
import { onRealmSwitch } from "./time";
import { linksView, structureView } from "./burg-ansicht";
import { inMark } from "./mark-field";
import { freeLand, wayMet, WAY_REPEAT_D, type WayMemory, type Wayside } from "./wayside";

export const HUT_CELL = 56;
export type Hut = { x: number; y: number };
const TRIES = 6, NEAR = 12, ROAD_GAP = 3;
const cells = new Map<number, Hut | null>();

/** The hut of a map cell: the first of six drawn places with woods two tiles around it, or none. */
export function hutOf(cx: number, cy: number): Hut | null {
  const k = cy * 64 + cx, hit = cells.get(k);
  if (hit !== undefined) return hit;
  let found: Hut | null = null;
  const inside = cx >= 0 && cy >= 0 && (cx + 1) * HUT_CELL <= MAP && (cy + 1) * HUT_CELL <= MAP;
  for (let i = 0; inside && !found && i < TRIES; i++) {
    const x = cx * HUT_CELL + 4 + Math.floor(hash(cx, cy, 941 + i) * (HUT_CELL - 8)), y = cy * HUT_CELL + 4 + Math.floor(hash(cy, cx, 951 + i) * (HUT_CELL - 8));
    let wood = true;
    for (let a = -2; wood && a <= 2; a++) for (let b = -2; wood && b <= 2; b++) wood = terrain(x + a, y + b) === "forest";
    if (wood) found = { x, y };
  }
  if (inside) cells.set(k, found);
  return found;
}
/** Does the hut stand now? Not within a village's reach, on a site or beside a trade road. */
export function hutStands(h: Hut, seeds: Seed[], now: number): boolean {
  if (inMark(h.x, h.y) || !freeLand(h.x, h.y, seeds, now) || structureView(h.x, h.y, seeds, now)) return false;
  return !linksView(seeds).some((l) => l.tiles.some(([x, y]) => Math.abs(x - h.x) <= ROAD_GAP && Math.abs(y - h.y) <= ROAD_GAP));
}
let standing = new WeakMap<Seed[], { slot: number; by: Map<Hut, boolean> }>();
onRealmSwitch(() => { cells.clear(); standing = new WeakMap(); });
/** hutStands, asked again every ten minutes or when the villages change — cheap enough for every frame. */
function stands(h: Hut, seeds: Seed[], now: number): boolean {
  const slot = Math.floor(now / 600e3);
  let m = standing.get(seeds);
  if (!m || m.slot !== slot) standing.set(seeds, (m = { slot, by: new Map() }));
  let v = m.by.get(h);
  if (v === undefined) m.by.set(h, (v = hutStands(h, seeds, now)));
  return v;
}
/** Every hut standing in a tile rectangle. */
export function hutsIn(x0: number, y0: number, x1: number, y1: number, seeds: Seed[], now: number): Hut[] {
  const out: Hut[] = [], f = (v: number) => Math.floor(v / HUT_CELL);
  for (let cy = f(y0); cy <= f(y1); cy++) for (let cx = f(x0); cx <= f(x1); cx++) {
    const h = hutOf(cx, cy);
    if (h && h.x >= x0 && h.x <= x1 && h.y >= y0 && h.y <= y1 && stands(h, seeds, now)) out.push(h);
  }
  return out;
}
/** Is this tile taken by the hut itself (nobody walks through its walls)? */
export function hutSolid(x: number, y: number, seeds: Seed[], now: number): boolean {
  const h = hutOf(Math.floor(x / HUT_CELL), Math.floor(y / HUT_CELL));
  return !!h && h.x === x && h.y === y && stands(h, seeds, now);
}
/** The small clearing around a hut: wild trees here would stand in its walls or hide its door. From the terrain alone. */
export function hutClearing(x: number, y: number): boolean {
  const h = hutOf(Math.floor(x / HUT_CELL), Math.floor(y / HUT_CELL)); // huts keep four tiles to the edge of their cell
  return !!h && x >= h.x - 1 && x <= h.x + 2 && y >= h.y - 1 && y <= h.y + 2;
}
/** The hut waiting near the strolling mayor: always there, but with something to tell at most every 14 days. */
export function hutNear(mx: number, my: number, now: number, mem: WayMemory, seeds: Seed[]): Wayside | null {
  for (const h of hutsIn(mx - NEAR, my - NEAR, mx + NEAR, my + NEAR, seeds, now)) {
    if (Math.hypot(h.x - mx, h.y - my) > NEAR) continue;
    const place = `${h.x}:${h.y}`;
    if (now - wayMet(mem, "huette", place) >= WAY_REPEAT_D * 864e5) return { key: "huette", x: h.x, y: h.y, id: `hut:${place}`, place };
  }
  return null;
}
