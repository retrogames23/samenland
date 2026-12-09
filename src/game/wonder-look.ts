// A wonder on a tile a village has grown over: what is painted and how the discovery is worded. Display and text only.
// Own module: wonders.ts is imported by world.ts and must not import supporter.ts (which imports world.ts).
import { DECOR_GROUND } from "./supporter";

/**
 * How a wonder shows on its tile (display and the wording of the discovery only — growth never keeps the tile free and
 * the discovery never depends on it):
 *   free    – nothing stands there: sprite, and the golden glimmer while this village has not explored it
 *   ground  – open ground a decoration may also stand on (supporter.ts DECOR_GROUND: square, field, garden, pasture,
 *             hay, fence; finished, not a building site): the ground stays, sprite and glimmer on top of it
 *   covered – a house, a building, a way or street, a building site, anything else: the structure stays untouched, no
 *             sprite; only the glimmer on top says an unexplored wonder lies under this tile
 */
export type WonderLook = "free" | "ground" | "covered";
export function wonderLook(st: { kind: string; build?: unknown } | null | undefined): WonderLook {
  if (!st) return "free";
  return DECOR_GROUND.has(st.kind) && st.build === undefined ? "ground" : "covered";
}
/** What the map paints for a wonder: the sprite unless it is covered, the glimmer only while unexplored (`fresh`). */
export const wonderPaint = (look: WonderLook, fresh: boolean) => ({ sprite: look !== "covered", glimmer: fresh });
/** The name a discovery is announced with: the wonder itself where it can be seen, its traces where a structure covers it. */
export const wonderName = (t: { names: Record<string, string>; traces: Record<string, string> }, kind: string, look: WonderLook) =>
  (look === "covered" ? t.traces[kind] : undefined) ?? t.names[kind] ?? kind;
