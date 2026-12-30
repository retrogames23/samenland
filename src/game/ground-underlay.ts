/**
 * Soft stand-in for a ground block whose painted picture is not baked yet (display only): one pixel per tile in the mean
 * colour of that tile's real ground texture, scaled up smoothly. Land, water and forest lie where they will be, in
 * nearly the final tone, so the painted block replaces it without a flash. Cheap: no texture fill, a few hundred pixels.
 */
export type Rgb = readonly [number, number, number];

/** Mean colour of an RGBA sample. */
export function meanTone(d: ArrayLike<number>): Rgb {
  let r = 0, g = 0, b = 0; const n = d.length >> 2;
  for (let i = 0; i < d.length; i += 4) { r += d[i]!; g += d[i + 1]!; b += d[i + 2]!; }
  return n ? [Math.round(r / n), Math.round(g / n), Math.round(b / n)] : [122, 138, 80];
}

/** RGBA pixels of a block of `n` × `n` tiles from (X0, Y0) plus one tile of rim on every side (width n + 2); tiles beyond
 *  the map take the colour of the nearest map tile, so the rim has no dark edge. */
export function underlayPixels(X0: number, Y0: number, n: number, map: number, tone: (x: number, y: number) => Rgb): Uint8ClampedArray<ArrayBuffer> {
  const w = n + 2, out = new Uint8ClampedArray(w * w * 4), cl = (v: number) => Math.max(0, Math.min(map - 1, v));
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const c = tone(cl(X0 + i - 1), cl(Y0 + j - 1)), o = (j * w + i) * 4;
    out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255;
  }
  return out;
}
