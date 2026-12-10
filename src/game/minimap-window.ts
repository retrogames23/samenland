import { MAP } from "./world";

/** The square piece of the world a minimap shows: its top-left tile and its side in tiles. */
export type MapWindow = { x0: number; y0: number; span: number };

/** The whole world. */
export const WORLD_WINDOW: MapWindow = { x0: 0, y0: 0, span: MAP };
/** Side of the neighbourhood map shown during the mayor's stroll, in tiles (the whole world is 1024). */
export const STROLL_SPAN = 192;
/** The neighbourhood map recentres in steps of this many tiles, so its terrain is repainted only now and then. */
export const STROLL_STEP = 16;

/** The neighbourhood around a view centre: `span` tiles wide, centred on the nearest `step` grid point. */
export function strollWindow(x: number, y: number, span = STROLL_SPAN, step = STROLL_STEP): MapWindow {
  const cx = Math.round(x / step) * step, cy = Math.round(y / step) * step;
  return { x0: cx - span / 2, y0: cy - span / 2, span };
}

/** Tile → pixel on a square canvas `size` wide. */
export const winPx = (w: MapWindow, size: number, x: number, y: number): [number, number] => [((x - w.x0) / w.span) * size, ((y - w.y0) / w.span) * size];
/** Pixel fraction (0..1) → tile. */
export const winTile = (w: MapWindow, fx: number, fy: number): [number, number] => [w.x0 + fx * w.span, w.y0 + fy * w.span];
/** Is the tile inside the window? */
export const winHas = (w: MapWindow, x: number, y: number) => x >= w.x0 && y >= w.y0 && x < w.x0 + w.span && y < w.y0 + w.span;
/** A pixel pulled onto the canvas with `pad` to the rim — for the own village when it lies outside the neighbourhood. */
export const winClamp = (size: number, pad: number, px: number, py: number): [number, number] => [Math.min(size - pad, Math.max(pad, px)), Math.min(size - pad, Math.max(pad, py))];
