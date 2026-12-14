/**
 * A baked picture held for blitting (flat town chunks, outskirt chunks). It starts as the canvas it was painted on.
 * Once the browser has made an immutable bitmap of the same pixels, the bitmap is what gets drawn and the canvas gives
 * its pixel buffer back (K2): from then on only its size and offset are needed, and those live in the record.
 *
 * Exactly one buffer is held per picture at rest: the canvas until the bitmap exists (and for good where bitmaps are
 * unavailable or their creation fails), the bitmap afterwards. No module state here: every cache keeps its own records.
 */
export type BakedCanvas = { width: number; height: number };
export type BakedBitmap = { close(): void };
export type Baked<
  C extends BakedCanvas = HTMLCanvasElement,
  B extends BakedBitmap = ImageBitmap,
> = {
  /** The painted canvas; null once the bitmap has taken over (or the picture was released). */
  cv: C | null;
  /** The bitmap snapshot; null until it exists. */
  bm: B | null;
  /** World offset of the picture's top-left corner. */
  ox: number;
  oy: number;
  /** Pixel size of the picture (kept here because a released canvas reports 0 × 0). */
  w: number;
  h: number;
};

export const bakedOf = <C extends BakedCanvas, B extends BakedBitmap = ImageBitmap>(
  cv: C,
  ox: number,
  oy: number,
): Baked<C, B> => ({ cv, bm: null, ox, oy, w: cv.width, h: cv.height });

/** Bytes of one RGBA buffer of this picture. */
export const bakedBufferBytes = (b: { w: number; h: number }) => b.w * b.h * 4;
/** Pixel buffers this picture holds right now (0, 1 or — never at rest — 2). */
export const bakedBuffers = (b: Baked<BakedCanvas, BakedBitmap>) => (b.cv ? 1 : 0) + (b.bm ? 1 : 0);
/** Bytes of the pixel buffers this picture holds right now: each existing buffer counted once. */
export const bakedBytes = (b: Baked<BakedCanvas, BakedBitmap>) =>
  bakedBufferBytes(b) * bakedBuffers(b);
/** What to hand to drawImage: the bitmap when it exists, the canvas until then; null for a released picture. */
export const bakedSource = <C extends BakedCanvas, B extends BakedBitmap>(
  b: Baked<C, B>,
): C | B | null => b.bm ?? b.cv;

/** Gives a canvas' pixel buffer back to the browser at once instead of waiting for garbage collection. */
export function freeCanvas(cv: BakedCanvas) {
  cv.width = 0;
  cv.height = 0;
}

/**
 * Drops both buffers of a picture. `drawnThisFrame`: the picture was handed to drawImage in the frame still being
 * painted — its bitmap is closed as before, but its canvas is only let go of (collected later), never resized.
 */
export function releaseBaked(b: Baked<BakedCanvas, BakedBitmap>, drawnThisFrame = false) {
  b.bm?.close();
  b.bm = null;
  if (b.cv && !drawnThisFrame) freeCanvas(b.cv);
  b.cv = null;
}

type Snapshot<C, B> = (cv: C) => Promise<B>;
const browserSnapshot = (): Snapshot<unknown, BakedBitmap> | null =>
  typeof createImageBitmap === "function"
    ? (cv) => createImageBitmap(cv as ImageBitmapSource)
    : null;

/**
 * Starts the bitmap snapshot of a freshly baked picture. When it arrives and the picture is still the one its cache
 * holds (`current`) and still shows this canvas, the bitmap takes over and the canvas is freed. Otherwise — evicted,
 * invalidated or baked again in the meantime — the late bitmap is closed and nothing else is touched. Without bitmap
 * support, or when the snapshot fails, the canvas simply stays (the path that existed before).
 */
export function snapshotBaked<C extends BakedCanvas, B extends BakedBitmap>(
  b: Baked<C, B>,
  current: () => boolean,
  snapshot: Snapshot<C, B> | null = browserSnapshot() as Snapshot<C, B> | null,
): void {
  const cv = b.cv;
  if (!cv || !snapshot) return;
  let p: Promise<B>;
  try {
    p = snapshot(cv);
  } catch {
    return;
  }
  void p.then(
    (bm) => {
      if (b.cv !== cv || !current()) {
        bm.close();
        return;
      }
      b.bm = bm;
      b.cv = null;
      freeCanvas(cv);
    },
    () => {
      /* keep the canvas */
    },
  );
}

/**
 * Empties a cache of baked pictures and gives every buffer back at once: bitmaps are closed, canvases freed. For the
 * moments the whole cache is void (the map changed) — never while a frame is being painted. A snapshot still on its
 * way finds its entry gone and closes its bitmap (snapshotBaked), so nothing of the old map reaches the new one.
 */
export function clearBaked<K>(cache: Map<K, Baked<BakedCanvas, BakedBitmap>>) {
  for (const b of cache.values()) releaseBaked(b);
  cache.clear();
}

/**
 * Byte budget over a cache in least-recently-used order (the Map's own order: callers move an entry to the end when
 * they use it). Entries for which `keep` answers true — those drawn in the frame being painted — are never touched,
 * so a view larger than the budget stays whole. Returns the bytes still held.
 */
export function evictToBudget<K, V extends Baked<BakedCanvas, BakedBitmap>>(
  cache: Map<K, V>,
  budget: number,
  keep: (v: V, k: K) => boolean,
  onEvict?: (k: K, v: V) => void,
): number {
  let total = 0;
  for (const v of cache.values()) total += bakedBytes(v);
  if (total <= budget) return total;
  for (const [k, v] of cache) {
    if (total <= budget) break;
    if (keep(v, k)) continue;
    total -= bakedBytes(v);
    releaseBaked(v);
    cache.delete(k);
    onEvict?.(k, v);
  }
  return total;
}
