/**
 * The ride to the march (player report, 1 January 2027: "you are beamed to a place that is not on the map"). The whole way
 * takes 3 to 30 minutes and on one map needs bridges, so it is shown in three parts: the knight rides off, the view
 * crosses the land between, and he rides in from the western edge of the field to the fork. Display only, local only.
 */
import { inMark, markCorner } from "./mark-field";
import {
  commandMayor,
  holdMayor,
  mayorGoal,
  placeMayor,
  poseOf,
  setMounted,
  type Person,
  type Town,
} from "./people";
import type { Seed } from "./world";

type P = readonly [number, number];
export const RIDE_OUT_MS = 3500,
  FLIGHT_MS = 6000,
  RIDE_IN_MAX_MS = 9000;
/** So far the view draws back on its way: the land is drawn as the whole map then (render.ts OVERVIEW_BELOW), cheap and with names. */
const HIGH = 0.3;

const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
/** A flight of the view between two tiles: it draws back, crosses the land and comes down again. `ms` is its age. */
export type Flight = { a: P; b: P; z0: number; z1: number; ms: number };
export function flightAt(f: Flight): { x: number; y: number; zoom: number; done: boolean } {
  const u = Math.min(1, f.ms / FLIGHT_MS),
    m = ease(u),
    high = Math.min(HIGH, f.z0, f.z1),
    k = Math.sin(Math.PI * u);
  return {
    x: f.a[0] + (f.b[0] - f.a[0]) * m,
    y: f.a[1] + (f.b[1] - f.a[1]) * m,
    zoom: u >= 1 ? f.z1 : (f.z0 + (f.z1 - f.z0) * m) * (1 - k) + high * k,
    done: u >= 1,
  };
}

export type Ride = {
  part: "out" | "over" | "in";
  ms: number;
  goal: P;
  zoom: number;
  flight: Flight | null;
};
export type Rider = { me: Person; town: Town; seeds: Seed[]; now: number };
/** Sends him, and then nobody else may until the next part: taps and keys are ignored during the ride (holdMayor). */
const send = (w: Rider, to: P) => {
  holdMayor(false);
  const ok = commandMayor(w.me, w.town, w.seeds, w.now, [to[0], to[1]]);
  holdMayor(true);
  return ok;
};

/** `calm`: no flight across the land (a player who asked the system for less motion, or a knight already in the march). */
export function startRide(w: Rider, goal: P, zoom: number, calm: boolean): Ride {
  setMounted(true);
  const q = poseOf(w.me, w.town, w.seeds, w.now),
    r: Ride = { part: "out", ms: 0, goal, zoom, flight: null };
  if (calm || inMark(Math.round(q.x), Math.round(q.y))) {
    rideIn(r, w);
    return r;
  }
  const dx = goal[0] - q.x,
    dy = goal[1] - q.y,
    d = Math.hypot(dx, dy) || 1;
  send(w, [Math.round(q.x + (dx / d) * 5), Math.round(q.y + (dy / d) * 5)]); // no way there: he waits, the view still sets off
  return r;
}
/** Where the way from the west enters the field. */
const entry = (goal: P): P => {
  const c = markCorner();
  return c ? [c[0], goal[1]] : goal;
};
function rideIn(r: Ride, w: Rider) {
  const e = entry(r.goal);
  r.part = "in";
  r.ms = 0;
  r.flight = null;
  holdMayor(false);
  placeMayor(w.me, e[0], e[1], [1, 0]);
  if (!send(w, r.goal)) placeMayor(w.me, r.goal[0], r.goal[1], [1, 0]);
}
/** One frame. `view`: where the camera belongs now; null: it follows the rider. `done`: he has arrived and is free again. */
export function stepRide(
  r: Ride,
  dt: number,
  w: Rider,
): { view: ReturnType<typeof flightAt> | null; done: boolean } {
  r.ms += dt;
  if (r.part === "out" && r.ms >= RIDE_OUT_MS) {
    const q = poseOf(w.me, w.town, w.seeds, w.now);
    r.part = "over";
    r.ms = 0;
    r.flight = { a: [q.x, q.y], b: entry(r.goal), z0: r.zoom, z1: r.zoom, ms: 0 };
  }
  if (r.part === "over" && r.flight) {
    r.flight.ms = r.ms;
    const view = flightAt(r.flight);
    if (view.done) rideIn(r, w);
    return { view, done: false };
  }
  if (r.part === "in") {
    const q = poseOf(w.me, w.town, w.seeds, w.now);
    if (
      r.ms >= RIDE_IN_MAX_MS ||
      !mayorGoal(w.now) ||
      Math.hypot(q.x - r.goal[0], q.y - r.goal[1]) < 0.1
    ) {
      endRide(r, w);
      return { view: null, done: true };
    }
  }
  return { view: null, done: false };
}
/** Arrived, or the player cut the ride short: he stands at the fork and obeys again. */
export function endRide(r: Ride, w: Rider) {
  holdMayor(false);
  placeMayor(w.me, r.goal[0], r.goal[1], [1, 0]);
}
/** The stroll ended on the way: he stays where he is. */
export const dropRide = () => holdMayor(false);
