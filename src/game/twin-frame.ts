import { isTwin, type Link, type Seed } from "./world";
import { realmGen } from "./time";

/**
 * isTwin for the frame being drawn. The renderer asks it for the same road several times per frame — once per
 * traveller on the road, again for the border banners and again for the ribbon label — always with the frame's
 * village list and moment. The answers of ONE (village list, moment, map) are kept; as soon as any of the three
 * differs, all of them are dropped before the next answer is given. So nothing outlives a frame's inputs:
 *  · another moment (the next frame) or another village list (reload, map change): dropped;
 *  · a map switch — also one to another map and back — moves realmGen(): dropped, even for the same list and moment;
 *  · memory: the links of one village list, replaced with the next frame (the renderer holds that list anyway).
 * Roads are told apart by their Link object: links(seeds) hands out the same objects for the same list.
 * Like the game's other per-list memos (world.ts ageMemo, sinceMemo) this relies on a village list not being changed
 * in place. The rule is world.ts isTwin, untouched; game rules, treasury and server code do not come through here.
 */
let scope: { now: number; seeds: Seed[]; realm: number; twin: Map<Link, boolean> } | null = null;
export function twinInFrame(l: Link, seeds: Seed[], now: number): boolean {
  const realm = realmGen();
  if (!scope || scope.now !== now || scope.seeds !== seeds || scope.realm !== realm) scope = { now, seeds, realm, twin: new Map() };
  let v = scope.twin.get(l);
  if (v === undefined) { v = isTwin(l, seeds, now); scope.twin.set(l, v); }
  return v;
}
/** Answers currently kept (tests). */
export const twinFrameSize = () => scope?.twin.size ?? 0;
