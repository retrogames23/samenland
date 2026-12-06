import type { Seed } from "./world";

/** A visit to another village is booked (guest gift, and the Prince's "visit" decree) only within this many tiles
 *  between the two village centres, on the same map: DB claim_visit (migration 0081) refuses anything farther with
 *  'too far'. Players cannot see tile distances, so the game names the villages in reach instead. Keep equal to the SQL
 *  (visit-reach.test.ts reads the migration). */
export const VISIT_REACH = 200;

type Place = Pick<Seed, "id" | "x" | "y" | "realm">;
const realmOf = (s: Place) => s.realm ?? "europe";

/** Would a walk from `my` into `o` be booked? Mirrors claim_visit: another village, same map, at most VISIT_REACH. */
export const visitCounts = (my: Place, o: Place) =>
  o.id !== my.id && realmOf(o) === realmOf(my) && Math.hypot(my.x - o.x, my.y - o.y) <= VISIT_REACH;

const ARROWS = ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"] as const;
/** Where `o` lies as seen from `my` ON SCREEN: the map is drawn isometric (render.ts iso: x − y to the right,
 *  x + y downwards, tiles twice as wide as high), so a larger x is down-right and a larger y is down-left. */
export const screenArrow = (my: Place, o: Place) => {
  const sx = o.x - my.x - (o.y - my.y),
    sy = (o.x - my.x + (o.y - my.y)) / 2;
  return ARROWS[((Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) % 8) + 8) % 8]!;
};

/** The nearest villages a visit counts in, nearest first. */
export const visitTargets = <S extends Place>(my: Place, seeds: readonly S[], n = 3): S[] =>
  seeds
    .filter((o) => visitCounts(my, o))
    .sort((a, b) => Math.hypot(my.x - a.x, my.y - a.y) - Math.hypot(my.x - b.x, my.y - b.y))
    .slice(0, n);

/** "Schlehenburg ↗ · Eichengrund ↓" — empty when no village is in reach. */
export const visitList = (my: Place, seeds: readonly (Place & { name: string })[], n = 3) =>
  visitTargets(my, seeds, n)
    .map((o) => `${o.name} ${screenArrow(my, o)}`)
    .join(" · ");

/** Arrival in another village while strolling. The mayor has arrived inside ONE radius R around the village centre:
 *  the circle of the village's plain age, or — close by — the circle it has really grown to (blessings and trade make
 *  a town larger than its age alone), capped at VISIT_NEAR so the costly grown radius is asked only near a village.
 *  He has left only beyond the SAME radius plus a small margin, so a stay at the edge is one stay. Entry and exit use
 *  one number; there is no second limit that an old, large village could outgrow. */
export const VISIT_NEAR = 40;
export const VISIT_LEAVE_MARGIN = 2;
export type VisitZone = "in" | "edge" | "out";
export function visitZone(d: number, plainR: number, grownR: () => number): VisitZone {
  if (d <= plainR) return "in";
  // beyond VISIT_NEAR + margin the capped grown circle can decide nothing any more: do not compute it
  const r =
    d <= VISIT_NEAR + VISIT_LEAVE_MARGIN
      ? Math.max(plainR, Math.min(VISIT_NEAR, grownR()))
      : plainR;
  return d <= r ? "in" : d > r + VISIT_LEAVE_MARGIN ? "out" : "edge";
}

/** One frame of the arrival bookkeeping for one village. `seen`: villages already answered in this session; `far`:
 *  those that answered "too far" (the caller's arrival handler adds them). Returns true exactly when the mayor
 *  arrives: once per stay for a village out of reach — again after he has really left — and once per session for
 *  every other village, as before. */
export function visitArrives(
  seen: Set<string>,
  far: Set<string>,
  id: string,
  zone: VisitZone,
): boolean {
  if (seen.has(id)) {
    if (zone === "out" && far.has(id)) {
      far.delete(id);
      seen.delete(id);
    }
    return false;
  }
  if (zone !== "in") return false;
  seen.add(id);
  return true;
}
