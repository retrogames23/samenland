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
