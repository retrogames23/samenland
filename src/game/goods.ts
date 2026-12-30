import { type Kind, type Seed } from "./world";
import { structureView } from "./burg-ansicht";
import type { Job, Person, Town } from "./people";
import { onRealmSwitch } from "./time";

/** The wares that have an icon (WareIcon). Pictures only: real stocks are the resource ledger (resources.ts) and, once
 *  active, the booked food supply. The derived larder that used to live here is gone since FT5-4. */
export type Ware = "log" | "planks" | "stone" | "grain" | "flour" | "bread" | "fish" | "game" | "herbs" | "cheese" | "beer" | "salt" | "cloth";
export const WARES: Ware[] = ["log", "planks", "stone", "grain", "flour", "bread", "fish", "game", "herbs", "cheese", "beer", "salt", "cloth"];
type Tile = [number, number];

let memo = new WeakMap<Town, Map<Kind, Tile[]>>();
onRealmSwitch(() => { memo = new WeakMap(); });
/** The finished buildings (and fields) of a town where somebody works, by kind, in the order of the residents. Kept per town. */
export function workplacesOf(t: Town, seeds: Seed[], now: number): Map<Kind, Tile[]> {
  const hit = memo.get(t); if (hit) return hit;
  const places = new Map<Kind, Tile[]>(), seen = new Set<string>();
  for (const p of t.people) {
    if (!p.work) continue;
    const k = `${p.work[0]},${p.work[1]}`;
    if (seen.has(k)) continue; seen.add(k);
    const st = structureView(p.work[0], p.work[1], seeds, now);
    if (st && st.build === undefined) { if (!places.has(st.kind)) places.set(st.kind, []); places.get(st.kind)!.push(p.work); }
  }
  memo.set(t, places);
  return places;
}

/** Production chains, each step a set of building kinds. */
export const CHAINS: Kind[][][] = [
  [["field"], ["mill", "watermill"], ["bakery"], ["inn", "market"]],
  [["woodcamp"], ["sawmill"], ["warehouse"]],
  [["fishery", "harbor"], ["market", "inn"]],
  [["lodge"], ["inn"]],
  [["herbhut"], ["infirmary"]],
  [["pasture"], ["dairy"], ["market"]],
];
const JOB_AT: Partial<Record<Kind, Job>> = { field: "farmer", mill: "miller", watermill: "miller", bakery: "baker", inn: "innkeeper", market: "merchant", sawmill: "sawyer", woodcamp: "woodcutter", fishery: "fisher", harbor: "fisher", lodge: "hunter", herbhut: "herbalist", infirmary: "healer" };

export type Link = { kind: Kind; tile: Tile | null; here: boolean };
/** The chain a building belongs to, with the nearest real building for each step. */
export function chainOf(kind: Kind, tile: Tile, places: Map<Kind, Tile[]>, people: Person[]): Link[] | null {
  const ch = CHAINS.find((c) => c.some((st) => st.includes(kind)));
  if (!ch) return null;
  const d = (a: Tile) => Math.hypot(a[0] - tile[0], a[1] - tile[1]);
  return ch.map((ks) => {
    if (ks.includes(kind)) return { kind, tile, here: true };
    let best: { kind: Kind; tile: Tile } | null = null;
    for (const k of ks) {
      const tiles = [...(places.get(k) ?? []), ...people.filter((p) => JOB_AT[k] && p.job === JOB_AT[k] && p.work).map((p) => p.work!)];
      for (const tl of tiles) if (!best || d(tl) < d(best.tile)) best = { kind: k, tile: tl };
    }
    return best ? { ...best, here: false } : { kind: ks[0]!, tile: null, here: false };
  });
}
