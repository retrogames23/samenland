import { FLAT, gardenUnderFlank, hash, placedBehind, type Seed } from "./world";
import { structureView } from "./burg-ansicht";

/**
 * Apple trees in the village gardens: paint only, no rule reads them, nothing is stored. One question for the picture and
 * for the garden's card, so the card speaks of an apple tree exactly where one is painted (Stephan, 2026-12-31).
 */
export const APPLE_SHARE = 0.4, APPLE_H = 14;

/** Foot of the trunk from the middle of the garden tile in world pixels, or null without a tree: always at the fence on
 *  one of the two far sides, never in the middle of the beds. */
export function appleTreeOn(x: number, y: number, seeds: Seed[], now: number): readonly [number, number] | null {
  if (hash(x, y, 688) >= APPLE_SHARE) return null;
  const at = (i: number, j: number) => structureView(x + i, y + j, seeds, now);
  const st = at(0, 0);
  if (st?.kind !== "garden" || st.build !== undefined || gardenUnderFlank(x, y, seeds, now)) return null;
  const west = at(-1, 0)?.kind !== "garden", north = at(0, -1)?.kind !== "garden";
  if (!west && !north) return null;
  // a house right in front would hide the tree, and the tree must not hide a building the player bought and placed
  for (const [i, j] of [[1, 0], [0, 1], [1, 1]] as const) { const f = at(i, j); if (f && !FLAT.has(f.kind)) return null; }
  return placedBehind(x, y, seeds, now) ? null : [west && (!north || hash(x, y, 689) < 0.5) ? -6 : 6, -2.5];
}
