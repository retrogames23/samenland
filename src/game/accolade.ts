// The accolade scene at the prince's court: about nine seconds between the kneel button and the parchment.
// Display only. The knighthood itself is already booked by the database (princely_knight) when the scene starts;
// nothing here decides, stores or delays anything a rule reads.
//
//   0.0 s  the mayor stands before the prince
//   0.9 s  kneels (painted kneeling figure)
//   2.0 s  the prince's sword is up
//   3.0 s  the blade touches the near shoulder      (first steel tap of the jingle)
//   4.1 s  the blade touches the far shoulder       (second tap)
//   5.0 s  the court bows, the long fanfare begins
//   7.6 s  the mayor rises, the riding horse is led up
//   9.0 s  end: the mayor mounts, the parchment opens
import { clock } from "./time";

export const ACCOLADE = {
  down: 900,
  raise: 2000,
  touch1: 3000,
  touch2: 4100,
  bow: 5000,
  rise: 7600,
  end: 9000,
} as const;

/** Tile offsets from the court site (court.ts courtSite). The prince holds court at [7.4, 6.9], facing screen-right. */
export const PRINCE_SPOT: readonly [number, number] = [7.4, 6.9];
/** Where the mayor kneels: 4.5 world px to the prince's screen-right on the same screen line — a sword's length away. */
export const KNEEL_SPOT: readonly [number, number] = [7.54, 6.76];
/** Where the riding horse is led up: behind the kneeling mayor, further to the right. */
export const HORSE_SPOT: readonly [number, number] = [7.84, 6.46];

export type AccoladeFrame = {
  /** ms since the scene began */ t: number;
  female: boolean;
  /** 0 standing … 1 kneeling */ kneel: number;
  /** null while the sword is away; `down` 0 upright … 1 lying on the shoulder; `far` 0 near shoulder … 1 far shoulder */
  sword: { down: number; far: number; alpha: number } | null;
  /** 0 … 1: how deep the court bows */ bow: number;
  /** 0 … 1: how visible the horse is */ horse: number;
};

const ramp = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const ease = (u: number) => u * u * (3 - 2 * u);

/** The scene at `t` ms after its start; null before the start and from ACCOLADE.end on. Pure. */
export function accoladeAt(t: number, female: boolean): AccoladeFrame | null {
  const A = ACCOLADE;
  if (!(t >= 0) || t >= A.end) return null;
  const kneel = ease(ramp(t, A.down - 350, A.down)) * (1 - ease(ramp(t, A.rise, A.rise + 350)));
  // sword: fades in upright, comes down for the first touch, lifts a little, comes down further for the second, goes back up
  const mid = (A.touch1 + A.touch2) / 2,
    away = A.bow + 500;
  const alpha = ease(ramp(t, A.down + 300, A.raise)) * (1 - ease(ramp(t, away, away + 400)));
  let down = 0,
    far = 0;
  if (t < A.touch1) down = ease(ramp(t, A.raise, A.touch1));
  else if (t < mid) down = 1 - 0.28 * ease(ramp(t, A.touch1 + 300, mid));
  else if (t < A.touch2) {
    down = 0.72 + 0.28 * ease(ramp(t, mid, A.touch2));
    far = ease(ramp(t, mid, A.touch2));
  } else {
    down = 1 - ease(ramp(t, A.touch2 + 450, away));
    far = 1;
  }
  const bow = ease(ramp(t, A.bow, A.bow + 500)) * (1 - ease(ramp(t, A.rise - 300, A.rise + 200)));
  const horse = ease(ramp(t, A.rise, A.rise + 700));
  return { t, female, kneel, sword: alpha > 0.01 ? { down, far, alpha } : null, bow, horse };
}

/** Radius (tiles) around the middle between prince and kneeling mayor that strolling court folk keep clear of during the scene. */
export const ACCOLADE_CLEAR = 1.1;
/**
 * Court folk do not walk through the ceremony: whoever would be inside ACCOLADE_CLEAR is shown on its rim instead, so a
 * stroller passes around the two. The ring opens within 600 ms at the start and closes in the last 600 ms, so nobody is
 * seen to jump. The prince and his herald (who stands beside him) stay where they are. Display only. Pure.
 */
export function accoladeClear<Q extends { role: string; x: number; y: number }>(q: Q, siteX: number, siteY: number, t: number): Q {
  if (q.role === "prince" || q.role === "herald") return q;
  const r = ACCOLADE_CLEAR * Math.min(ramp(t, 0, 600), 1 - ramp(t, ACCOLADE.end - 600, ACCOLADE.end));
  const cx = siteX + (PRINCE_SPOT[0] + KNEEL_SPOT[0]) / 2, cy = siteY + (PRINCE_SPOT[1] + KNEEL_SPOT[1]) / 2;
  const dx = q.x - cx, dy = q.y - cy, d = Math.hypot(dx, dy);
  if (!(r > 0) || d >= r) return q;
  // dead centre: step aside towards the viewer (screen-down)
  const ux = d > 1e-6 ? dx / d : Math.SQRT1_2, uy = d > 1e-6 ? dy / d : Math.SQRT1_2;
  return { ...q, x: cx + ux * r, y: cy + uy * r };
}

let scene: { female: boolean; at: number } | null = null;
/** Starts the scene now (realm clock). */
export function startAccolade(female: boolean, now = clock()): void {
  scene = { female, at: now };
}
export function endAccolade(): void {
  scene = null;
}
/** The running scene's frame, or null. Ends by itself after ACCOLADE.end. */
export function accoladeFrame(now = clock()): AccoladeFrame | null {
  if (!scene) return null;
  const f = accoladeAt(now - scene.at, scene.female);
  if (!f && now - scene.at >= ACCOLADE.end) scene = null;
  return f;
}
