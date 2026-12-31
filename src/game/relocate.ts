import { sitzAt } from "./sitz-ebene";
import { verlegtAuf } from "./burg-ansicht";
import { canPlaceSpecial, specialSites, monumentOf, monumentDone, specialDone, SPECIAL_KIND, MAP, FOOT2, FOOT2_BACK, type Seed } from "./world";

const H = 3600000, DAY = 24 * H;
/** One relocation per building per week (mirrors DB building_move_guard). */
export const MOVE_COOLDOWN = 7 * DAY;
/** Only one relocation at a time per village (mirrors DB building_move_guard). */
export const MOVE_BUSY = 12 * H;

const SMALL = new Set(["herbs", "hunter", "fisher", "fireorder", "woodcamp"]);
// the Steingrube since migration 0188 (decision Stephan 2026-12-04: movable for 50 Mark; its yield never depended on its spot)
const MEDIUM = new Set(["backhaus", "herberge", "granary", "healer", "badestube", "firehouse", "guard", "dairy", "library", "bigstore", "stonemason", "smokehouse", "steingrube"]);
const LARGE = new Set(["beginen", "school", "markethall", "guildhall", "millrow", "hammerworks", "saltquay"]);

/** Price in Lübische Mark for moving a bought building (by size; mirrors DB move_price). */
export function moveCost(item: string): number | null {
  if (SMALL.has(item)) return 20;
  if (MEDIUM.has(item)) return 50;
  if (LARGE.has(item)) return 100;
  if (/^(belfry|theater|cathedral|university|exchange|orangery|opera|harvest|guildtower|lighthouse)1$/.test(item)) return 150;
  return null;
}

/** The purchase item standing on a bought building of this kind in the seed, or null. */
export function itemOfKind(s: Seed, kind: string): string | null {
  const b = (s.bought ?? []).find((x) => SPECIAL_KIND[x.item] === kind && moveCost(x.item) != null);
  return b ? b.item : null;
}

export type MoveBlock = "unbuilt" | "cooldown" | "busy";
/** Why this building cannot be moved right now (null = it may). */
export function moveBlock(s: Seed, item: string, now: number): MoveBlock | null {
  if (moveCost(item) == null) return "unbuilt";
  const first = (s.bought ?? []).filter((b) => b.item === item).reduce((a, b) => Math.min(a, b.at), Infinity);
  if (!(first <= now)) return "unbuilt";
  const mk = monumentOf(item);
  if (mk) { const d = monumentDone(s, [s], mk); if (d == null || d > now) return "unbuilt"; }
  else if (specialDone(s, [s], first, SPECIAL_KIND[item]) > now) return "unbuilt";
  const moves = s.moves ?? [];
  if (moves.some((m) => m.item === item && now - m.at < MOVE_COOLDOWN)) return "cooldown";
  if (moves.some((m) => now - m.at < MOVE_BUSY)) return "busy";
  return null;
}

/** Placement check for a relocation: the normal building rules, plus no spot this village's bought buildings ever used. */
export function canMoveTo(item: string, x: number, y: number, s: Seed, seeds: Seed[], now: number): string | null {
  const e = canPlaceSpecial(item, x, y, s, seeds, now);
  if (e) return e;
  if (specialSites(s).has(y * MAP + x)) return "taken";
  return null;
}

type Check = (item: string, x: number, y: number, s: Seed, seeds: Seed[], now: number) => string | null;
type Planted = { x: number; y: number }[] | Map<string, unknown>;
/** A planted tree (cherry, quince, …) and a Rittersitz (sitz-ebene.ts, browser only) occupy their tiles: no bought building may be placed or moved onto it (or onto a 2×2 back tile). */
export function treeGuard(check: Check, planted: Planted): Check {
  const has = (x: number, y: number) => planted instanceof Map ? planted.has(`${x},${y}`) : planted.some((p) => p.x === x && p.y === y);
  return (item, x, y, s, seeds, now) => {
    const kind = SPECIAL_KIND[item];
    const tiles: [number, number][] = [[x, y], ...(kind && FOOT2.has(kind) ? FOOT2_BACK.map(([i, j]) => [x + i, y + j] as [number, number]) : [])];
    if (tiles.some(([a, b]) => has(a, b) || sitzAt(a, b))) return "taken";
    // a house or road that gave way to a Rittersitz stands here on the map (browser only, like the seat itself)
    for (const [a, b] of tiles) { const v = verlegtAuf(a, b, seeds, now); if (v) return v; }
    return check(item, x, y, s, seeds, now);
  };
}
