// Supporter decorations: purely cosmetic thanks for a voluntary contribution.
// Only the granted reward rows are stored (written by the payment webhook);
// placement next to the mayor's seat is derived here, so every client agrees.
// Rewards never touch growth, money, food or any other game mechanic.
import { LANDMARKS, SEAT_KINDS, landmarkSpots, terrain, buildable, pondTiles, type Seed } from "./world";
import { cacheTick, onRealmSwitch } from "./time";
import { labVersion } from "./lab-ctl";
import { structureView } from "./burg-ansicht";

export type RewardKey = "seal" | "vane" | "beegarden" | "lanterns" | "statue" | "linden" | "fountain" | "rosearch" | "dog";
export type Tier = 3 | 5 | 10;

/** Order matters: it is the order in which decorations take free tiles around the seat. */
export const REWARDS: { key: RewardKey; tier: Tier }[] = [
  { key: "seal", tier: 3 }, { key: "vane", tier: 3 }, { key: "beegarden", tier: 3 }, { key: "lanterns", tier: 3 },
  { key: "statue", tier: 5 }, { key: "linden", tier: 5 }, { key: "fountain", tier: 5 }, { key: "rosearch", tier: 5 },
  { key: "dog", tier: 10 },
];
export const REWARD_KEYS = REWARDS.map((r) => r.key);
/** Price ids of the payment provider and their amount in euro. */
export const SUPPORT_PRICES = { support_3: 3, support_5: 5, support_10: 10 } as const;
export type SupportPrice = keyof typeof SUPPORT_PRICES;

export function tierOf(key: string): Tier | null { return REWARDS.find((r) => r.key === key)?.tier ?? null; }
/** A contribution unlocks one reward of its tier or below. */
export function allowed(price: SupportPrice, key: string): boolean {
  const t = tierOf(key); return t !== null && SUPPORT_PRICES[price] >= t;
}
/** How many rewards a contribution unlocks: 10 € gives two, smaller amounts one. */
export function rewardSlots(price: SupportPrice): number { return SUPPORT_PRICES[price] >= 10 ? 2 : 1; }
/** A contribution may carry 1..rewardSlots distinct rewards, each within its tier. */
export function allowedSet(price: SupportPrice, keys: string[]): boolean {
  return keys.length >= 1 && keys.length <= rewardSlots(price) && new Set(keys).size === keys.length && keys.every((k) => allowed(price, k));
}
/** Rewards still selectable for a village (each one only once). */
export function openRewards(owned: Iterable<string>): RewardKey[] {
  const o = new Set(owned); return REWARD_KEYS.filter((k) => !o.has(k));
}

/** Decorations that stand on their own tile (seal is UI-only, vane sits on the seat roof). */
export const TILE_DECOR: RewardKey[] = ["statue", "linden", "fountain", "rosearch", "beegarden", "lanterns"];

const seatIdx = new Set(LANDMARKS.map((l, i) => (SEAT_KINDS.includes(l.kind) ? i : -1)).filter((i) => i >= 0));
/** World tile of the mayor's seat for a village. */
export function seatTile(s: Seed): [number, number] {
  for (const [k, idx] of landmarkSpots(s)) if (idx.some((i) => seatIdx.has(i))) { const [dx, dy] = k.split(",").map(Number); return [s.x + dx!, s.y + dy!]; }
  return [s.x + 1, s.y - 2];
}

const RING: [number, number][] = [];
for (let r = 1; r <= 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) RING.push([dx, dy]);

/** Wider search, only for a decoration that finds no place in RING (12/2026: it was silently missing then). Not a
 *  guarantee: on ground built up or wooded for 14 tiles around the seat there is no place, and decorSpot says null. */
const FAR: [number, number][] = [];
for (let r = 5; r <= 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) FAR.push([dx, dy]);

const WIDE = new Set<RewardKey>(["fountain", "linden", "rosearch", "beegarden"]);
const NEIGH: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]];
const OPEN = new Set<string>(["street", "path", "square", "field", "garden", "pasture", "hay", "fence"]);
/** Open ground a decoration may stand on: the tree/statue takes the tile over (display only — the acre still counts for households and tax),
 *  so a growing village never pushes the decoration out of the seat ring. */
export const DECOR_GROUND: ReadonlySet<string> = new Set(["square", "field", "garden", "pasture", "hay", "fence"]);
type Owned = Map<string, Set<string>>;
type Blocked = (x: number, y: number) => boolean;
/** One slot. `key` names everything the places are derived from; `seeds`/`owned`/`tick`/`lab` are the fast path of a frame. */
let cache: { key: string; seeds: Seed[]; owned: Owned; tick: number; lab: number; blocked: Blocked | undefined; map: Map<number, RewardKey>; spots: Map<string, [number, number]>;
  /** does every place still hold, and does nothing that is missing find one by now? */ holds: (seeds: Seed[], now: number, blocked?: Blocked) => boolean } | null = null;
onRealmSwitch(() => { cache = null; }); // another map: other terrain and clock, whatever the villages are
/** May this decoration stand here, by the ground alone? The first line is exactly the condition under which it is drawn. */
function groundOk(k: RewardKey, x: number, y: number, seeds: Seed[], now: number, MAP: number, blocked?: Blocked): boolean {
  const here = structureView(x, y, seeds, now); if (here && (!DECOR_GROUND.has(here.kind) || here.build !== undefined)) return false;
  if (!buildable(terrain(x, y)) || pondTiles(seeds).has(y * MAP + x) || blocked?.(x, y)) return false;
  // larger pieces need free neighbours too, so they never press into a house or yard
  return !(WIDE.has(k) && NEIGH.some(([i, j]) => { const n = structureView(x + i, y + j, seeds, now); return !!n && !OPEN.has(n.kind); }));
}
/**
 * tile index (y*MAP+x) -> decoration, for every village with granted rewards: the one source for drawing, tile info and
 * the way there. Derived anew when a village with rewards comes, goes or moves, when a reward is granted, on another map,
 * and every 10 minutes. In between, once per structure tick and whenever the villages change in any way (a purchase, a
 * newcomer), each place is only checked by the rules it was chosen by — a handful of lookups per decoration — and all are
 * derived anew if one no longer holds, or if a decoration that had no place would find one now. Within a tick a frame pays nothing but the comparison of the inputs. `blocked`: tiles taken by something structureAt does not know (rare trees);
 * the caller passes the same function for as long as its answers stay the same.
 */
export function decorMap(seeds: Seed[], owned: Owned, now: number, MAP: number, blocked?: Blocked): Map<number, RewardKey> {
  const tick = cacheTick(now), lab = labVersion();
  if (cache && cache.seeds === seeds && cache.owned === owned && cache.tick === tick && cache.lab === lab && cache.blocked === blocked) return cache.map;
  // the older village first, so a newcomer never takes a neighbour's place, whatever order the rows arrive in
  const givers = seeds.filter((s) => owned.has(s.id)).sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || (a.id < b.id ? -1 : 1));
  const key = `${Math.floor(now / 6e5)}#${givers.map((s) => `${s.id}@${seatTile(s).join()}=${[...owned.get(s.id)!].sort().join()}`).join("|")}`;
  if (cache?.key === key && cache.holds(seeds, now, blocked)) {
    Object.assign(cache, { seeds, owned, tick, lab, blocked }); return cache.map;
  }
  const map = new Map<number, RewardKey>(), spots = new Map<string, [number, number]>();
  // tiles a larger piece keeps free: respected by the wider search (inside the ring small pieces may stand beside one, as ever)
  const kept = new Set<number>();
  const fits = (k: RewardKey, x: number, y: number, seeds: Seed[], now: number, blocked?: Blocked) => !map.has(y * MAP + x) && groundOk(k, x, y, seeds, now, MAP, blocked)
    && !(WIDE.has(k) && NEIGH.some(([i, j]) => map.has((y + j) * MAP + x + i)));
  // the wider search: this village's own ground or an open meadow, never in the woods or on a neighbour's land
  const farOk = (owner: string, x: number, y: number, seeds: Seed[], now: number) => { const here = structureView(x, y, seeds, now); return terrain(x, y) !== "forest" && (!here || here.seed.id === owner); };
  const farSpot = (k: RewardKey, owner: string, sx: number, sy: number, seeds: Seed[], now: number, blocked?: Blocked) =>
    FAR.find(([dx, dy]) => { const x = sx + dx, y = sy + dy; return !kept.has(y * MAP + x) && farOk(owner, x, y, seeds, now) && fits(k, x, y, seeds, now, blocked); });
  const placed: { k: RewardKey; x: number; y: number; farOf: string | null }[] = [], missing: { k: RewardKey; owner: string; sx: number; sy: number }[] = [];
  for (const s of givers) {
    const mine = owned.get(s.id)!, [sx, sy] = seatTile(s);
    let ri = 0;
    const near = ([dx, dy]: [number, number], k: RewardKey) => fits(k, sx + dx, sy + dy, seeds, now, blocked);
    for (const k of TILE_DECOR) {
      if (!mine.has(k)) continue;
      let at: [number, number] | undefined, farOf: string | null = null;
      while (ri < RING.length && !at) { const d = RING[ri++]!; if (near(d, k)) at = d; }
      // a small piece (lanterns) may still fit where a larger one before it found its neighbours built up; for the larger
      // pieces a second look is pointless: what one of them passed over, the next would too
      if (!at && !WIDE.has(k)) at = RING.find((d) => near(d, k));
      if (!at) { at = farSpot(k, s.id, sx, sy, seeds, now, blocked); farOf = s.id; }
      if (!at) { missing.push({ k, owner: s.id, sx, sy }); continue; }
      const x = sx + at[0], y = sy + at[1];
      map.set(y * MAP + x, k); spots.set(`${s.id}:${k}`, [x, y]); placed.push({ k, x, y, farOf });
      if (WIDE.has(k)) for (const [i, j] of NEIGH) kept.add((y + j) * MAP + x + i);
    }
  }
  const holds = (seeds: Seed[], now: number, blocked?: Blocked) =>
    placed.every((p) => groundOk(p.k, p.x, p.y, seeds, now, MAP, blocked) && (p.farOf === null || farOk(p.farOf, p.x, p.y, seeds, now)))
    && !missing.some((m) => RING.some(([dx, dy]) => fits(m.k, m.sx + dx, m.sy + dy, seeds, now, blocked)) || farSpot(m.k, m.owner, m.sx, m.sy, seeds, now, blocked));
  cache = { key, seeds, owned, tick, lab, blocked, map, spots, holds }; return map;
}
/** Where this village's decoration is drawn right now (same derivation, same moment), or null when it has no place. */
export function decorSpot(seedId: string, k: RewardKey, seeds: Seed[], owned: Owned, now: number, MAP: number, blocked?: Blocked): [number, number] | null {
  decorMap(seeds, owned, now, MAP, blocked);
  return cache!.spots.get(`${seedId}:${k}`) ?? null;
}
