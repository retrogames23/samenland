// The way to the prince before the accolade scene (accolade.ts), and the gate in front of the knighting call.
// Display and input only: nothing here decides, stores or delays anything a rule reads.
//
// The mayor walks the whole way on foot, from wherever the audience was held (court.ts AUDIENCE_REACH), at his normal
// stroll pace. The scene starts only once he really stands on the spot. He is never put there: when no way leads to
// the spot, or he has not arrived in the time the walk takes plus WALK_GRACE, the scene is left out and the horse and
// the parchment come where he stands.
import { type Seed } from "./world";
import { type Person, type Town, holdMayor, poseOf, walkMayorTo } from "./people";

/** Real time (ms) the mayor may be late on the spot before the scene is given up — frames may be seconds apart on a slow device. */
export const WALK_GRACE = 5000;
/** How close (tiles) counts as standing on the spot. The walk ends exactly on it, so this only absorbs rounding. */
export const ON_SPOT = 0.05;

export type Approach = {
  /** false: no way leads to the spot — nothing was ordered */ ok: boolean;
  /** how long the walk takes (ms) */ eta: number;
  /** real time by which he must stand on the spot */ until: number;
};
export type ApproachState = "walking" | "arrived" | "failed";

/** Sends the mayor to the spot and takes the steering from the player. `real` is the device clock, `now` the realm clock. */
export function approachStart(me: Person, t: Town, seeds: Seed[], now: number, real: number, spot: readonly [number, number]): Approach {
  const eta = walkMayorTo(me, t, seeds, now, [spot[0], spot[1]]);
  if (eta === null) return { ok: false, eta: 0, until: real };
  holdMayor(true);
  return { ok: true, eta, until: real + eta + WALK_GRACE };
}

/** Where the approach stands. Arrival is read from where the mayor really is, never from the time alone. */
export function approachStep(a: Approach, me: Person, t: Town, seeds: Seed[], now: number, real: number, spot: readonly [number, number]): ApproachState {
  if (!a.ok) return "failed";
  const q = poseOf(me, t, seeds, now);
  if (!q.walking && Math.hypot(q.x - spot[0], q.y - spot[1]) <= ON_SPOT) return "arrived";
  return real > a.until ? "failed" : "walking";
}

/** How long (ms, real time) the whole show may take from the start of the walk before the safety timer ends it. */
export const approachBudget = (a: Approach, sceneMs: number) => a.eta + WALK_GRACE + sceneMs + 2000;

/**
 * The gate in front of the knighting call (princely_knight changes the game for good): one call at a time, and none
 * after one that knighted. `enter` is synchronous — a second click finds the gate shut before any request is sent.
 */
export function knightGate() {
  let busy = false, done = false;
  return {
    /** true: go ahead and call; false: a call is under way or the accolade is already given */
    enter(): boolean { if (busy || done) return false; busy = true; return true; },
    /** the call has answered: `knighted` shuts the gate for good, anything else opens it again */
    leave(knighted: boolean): void { busy = false; if (knighted) done = true; },
    get shut() { return busy || done; },
  };
}

/** Runs one knighting call through the gate. Returns null when the gate was shut (nothing was sent). A call that throws counts as failed and opens the gate again. */
export async function knightOnce<T extends string>(gate: ReturnType<typeof knightGate>, call: () => PromiseLike<{ data: T | null; error: unknown }>): Promise<{ data: T | null; error: unknown } | null> {
  if (!gate.enter()) return null;
  let r: { data: T | null; error: unknown };
  try { r = await call(); } catch (e) { r = { data: null, error: e ?? true }; }
  gate.leave(!r.error && (r.data === "knighted" || r.data === "already"));
  return r;
}
