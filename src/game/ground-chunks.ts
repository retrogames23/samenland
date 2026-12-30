import { releaseBaked, type Baked, type BakedBitmap, type BakedCanvas } from "./baked-image";

/**
 * Ground-chunk season swap (display only): when the season/snow key changes, the visible ground keeps the last
 * complete key until every visible chunk of the new key is baked, then swaps in one frame — no placeholder
 * diamonds, no piecewise rebuild. Pure helpers so render.ts stays a thin caller; nothing here touches mechanics.
 */
/**
 * Emergency relief when the browser refuses a new canvas: frees up to `max` chunks in least-recently-used order (the
 * Map's own order) and removes them from the cache. A chunk for which `keep` answers true is passed over and stays
 * where it is — the caller keeps everything the frame being painted has drawn or may still draw. Returns how many
 * chunks were freed (0 when everything is in use: then nothing can be given back without tearing the picture).
 */
export function freeOldest<K, V extends Baked<BakedCanvas, BakedBitmap>>(cache: Map<K, V>, max: number, keep: (v: V, k: K) => boolean, onEvict?: (k: K, v: V) => void): number {
  let freed = 0;
  for (const [k, v] of cache) {
    if (freed >= max) break;
    if (keep(v, k)) continue;
    releaseBaked(v);
    cache.delete(k);
    onEvict?.(k, v);
    freed++;
  }
  return freed;
}

export const chunkKey = (ix: number, iy: number, q: number, sk: string) => `${ix},${iy},${q},${sk}`;
const QUALITIES = [2, 1, 0.5] as const;

/** Cached chunk to show for a tile block as [key, quality]: the displayed key first (own quality, then another), then
 *  the new key. null = nothing complete cached — the caller bakes/paints its fallback as before. */
export function pickChunk(has: (k: string) => boolean, ix: number, iy: number, q: number, sk: string, shown: string): [string, number] | null {
  for (const k of shown && shown !== sk ? [shown, sk] : [sk]) {
    const own = chunkKey(ix, iy, q, k); if (has(own)) return [own, q];
    for (const o of QUALITIES) if (o !== q) { const ok = chunkKey(ix, iy, o, k); if (has(ok)) return [ok, o]; }
  }
  return null;
}

/** Key the ground shows next frame: the new key once no visible chunk of it is missing, else unchanged. When old and new
 *  versions of the view would not both fit the cache (cap), the hold is skipped so baking can never thrash. */
export const nextShown = (shown: string, sk: string, missing: number, visible: number, cap: number) =>
  missing === 0 || !shown || visible * 2 > cap ? sk : shown;

/** A visible block that lacks its picture in the wanted quality and season. `hole`: nothing at all can be shown for it. */
export type BakeWish = { ix: number; iy: number; hole: boolean; dist: number };
/** Which of two blocks is baked first: one with nothing to show before one that has a stand-in, then the one nearer to the
 *  middle of the view; on a tie the earlier one stays, so a still camera always gives the same order. */
export const nearerBake = (a: BakeWish | null, b: BakeWish): BakeWish =>
  !a || (a.hole === b.hole ? b.dist < a.dist : b.hole) ? b : a;
