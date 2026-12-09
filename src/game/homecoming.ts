// Homecoming of a new knight: the first time the mayor rides into the own village after the accolade, the bells ring
// and the villagers line the way to the mayor's seat. Once per village, shown only to its own player.
//
// Display only and local-only, like the steered mayor: nothing is stored in the database, no rule reads it, no other
// player sees it. That it happened is noted in the browser (a new browser shows it once more). The villagers leave
// their routine only on the screen (people.ts setPoseHook) — jobs, households, tax and growth never see this.
import { hash, landmarkSpots, LANDMARKS, SEAT_KINDS, type Seed } from "./world";
import { frontOf, mayorRoute, setPoseHook, standable, type Person, type Pose, type Town } from "./people";

type Tile = [number, number];

/** Only accolades from this day on get a homecoming: earlier knights have long since ridden home. */
export const HOMECOMING_SINCE = Date.parse("2026-12-08T00:00:00Z");
/** Not at night: nobody stands by the road and the bell is silent (06–21 h realm clock); the homecoming waits for the day. */
export const HOME_HOURS = [6, 21] as const;
/** How long the villagers stand by the way (ms), and how long after the mayor reached his seat they go home. */
export const HOME_STAY = 70_000, HOME_AFTER = 8_000;
/** At most this many villagers line the way; fewer than HOME_MIN and there is no line (a hamlet still gets its bells). */
export const HOME_MAX = 28, HOME_MIN = 3;
/** Villagers hurry to the way and back (tiles per second). */
export const HOME_PACE = 0.9;
/** The ride-in starts this far outside the village's radius; "away" means further out than HOME_AWAY beyond it. */
export const HOME_EDGE = 1, HOME_NEAR = 3, HOME_AWAY = 6;
/** In a big town the ride-in after "return home" starts at most this far from the centre, so it never takes minutes. */
export const HOME_RIDE = 12;
/** The villagers line the last stretch before the seat (way tiles), close together, instead of thinly along the whole way. */
export const HOME_LINE = 10;

const KEY = "samenland-knight-home";
/** Has this village's knight been welcomed in this browser? */
export function welcomedHome(seedId: string): boolean {
  try { return (JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]).includes(seedId); } catch { return false; }
}
export function noteWelcomedHome(seedId: string): void {
  try {
    const all = new Set(JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]); all.add(seedId);
    localStorage.setItem(KEY, JSON.stringify([...all].slice(-20)));
  } catch { /* storage blocked: it may be shown once more */ }
}

/** Is a homecoming owed at all: knighted from HOMECOMING_SINCE on, not yet welcomed, and it is day. Pure. */
export function homecomingOwed(knightedAt: number | null | undefined, welcomed: boolean, hour: number): boolean {
  return knightedAt != null && knightedAt >= HOMECOMING_SINCE && !welcomed && hour >= HOME_HOURS[0] && hour < HOME_HOURS[1];
}

/**
 * Riding home in stroll mode: the knight must have been away (further than HOME_AWAY beyond the village radius) and
 * come back within HOME_NEAR of it. `st.away` is remembered between calls. Returns true at the moment he rides in. Pure.
 */
export function ridesIn(st: { away: boolean }, dist: number, radius: number): boolean {
  if (dist > radius + HOME_AWAY) { st.away = true; return false; }
  if (st.away && dist <= radius + HOME_NEAR) { st.away = false; return true; }
  return false;
}

/** The tile before the mayor's seat (its door); the village centre when it has no seat yet. */
export function seatFront(s: Seed, t: Town, seeds: Seed[]): Tile {
  for (const [k, list] of landmarkSpots(s)) if (list.some((j) => SEAT_KINDS.includes(LANDMARKS[j]!.kind))) { const [dx, dy] = k.split(",").map(Number); return frontOf(t, [s.x + dx!, s.y + dy!], seeds); }
  return frontOf(t, [s.x, s.y], seeds);
}

/** Where the ride-in begins: on the village rim towards where the knight comes from, on a tile he can stand on. Null: no such tile. */
export function entryTile(s: Seed, t: Town, seeds: Seed[], radius: number, from: Tile): Tile | null {
  let dx = from[0] - s.x, dy = from[1] - s.y; const d = Math.hypot(dx, dy);
  if (d < 0.5) { dx = 1; dy = 1; }
  const m = Math.hypot(dx, dy), r = Math.min(radius + HOME_EDGE, HOME_RIDE);
  const cx = Math.round(s.x + (dx / m) * r), cy = Math.round(s.y + (dy / m) * r);
  for (let k = 0; k <= 4; k++) for (let ox = -k; ox <= k; ox++) for (let oy = -k; oy <= k; oy++)
    if (Math.max(Math.abs(ox), Math.abs(oy)) === k && standable(t, cx + ox, cy + oy, seeds)) return [cx + ox, cy + oy];
  return null;
}

export type Stander = { id: number; path: Tile[]; len: number; delay: number; face: Tile };
export type Lineup = { sid: string; way: Tile[]; folk: Stander[] };

const lenOf = (pts: Tile[]) => pts.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - pts[i - 1]![0], q[1] - pts[i - 1]![1]) : 0), 0);
function along(pts: Tile[], dd: number): { x: number; y: number; dir: Tile } {
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1]!, b = pts[k]!, sl = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (dd <= sl) { const u = sl ? dd / sl : 0; return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, dir: [b[0] - a[0] || 0.001, b[1] - a[1]] }; }
    dd -= sl;
  }
  const e = pts[pts.length - 1]!, p = pts[pts.length - 2] ?? e;
  return { x: e[0], y: e[1], dir: [e[0] - p[0] || 0.001, e[1] - p[1]] };
}

/**
 * Who stands where: the way from `from` to the mayor's seat, the open tiles on both sides of its last HOME_LINE tiles, and for each of the
 * nearest villagers a path from where he is (or from his door) to his place. Deterministic for the same inputs.
 */
export function planHomecoming(s: Seed, t: Town, seeds: Seed[], now: number, from: Tile, plain: (p: Person) => Pose): Lineup | null {
  const goal = seatFront(s, t, seeds), a: Tile = [Math.round(from[0]), Math.round(from[1])];
  const way = mayorRoute(t, a, goal, seeds);
  if (way.length < 2) return null;
  const onWay = new Set(way.map((q) => `${q[0]},${q[1]}`)), taken = new Set<string>();
  const spots: { at: Tile; face: Tile }[] = [];
  // two rows on either side of the last stretch: the tiles next to the way first, then the row behind them
  for (const row of [1, 2]) for (let i = Math.max(1, way.length - HOME_LINE); i < way.length; i++) {
    const q = way[i]!;
    for (let ox = -row; ox <= row; ox++) for (let oy = -row; oy <= row; oy++) {
      if (Math.max(Math.abs(ox), Math.abs(oy)) !== row) continue;
      const at: Tile = [q[0] + ox, q[1] + oy], k = `${at[0]},${at[1]}`;
      if (onWay.has(k) || taken.has(k) || !standable(t, at[0], at[1], seeds)) continue;
      taken.add(k); spots.push({ at, face: q });
    }
  }
  if (spots.length === 0) return null;
  // everyone who lives here, nearest to the way first; the mayor rides, guests stay where they are
  const folk = t.people.filter((p) => p.role !== "mayor" && !p.guest).map((p) => {
    const q = plain(p), start: Tile = q.visible ? [q.x, q.y] : frontOf(t, p.home, seeds);
    return { p, start, near: Math.min(...way.map((w) => Math.hypot(w[0] - start[0], w[1] - start[1]))) };
  }).sort((x, y) => x.near - y.near || x.p.id - y.p.id).slice(0, HOME_MAX);
  // the front row fills first (spots are listed row by row)
  const out: Stander[] = [];
  const free = spots.map((_, i) => i).slice(0, folk.length);
  for (const f of folk) {
    if (free.length === 0) break;
    let best = 0, bd = Infinity;
    for (let i = 0; i < free.length; i++) { const sp = spots[free[i]!]!.at, d = Math.hypot(sp[0] - f.start[0], sp[1] - f.start[1]); if (d < bd) { bd = d; best = i; } }
    const sp = spots[free.splice(best, 1)[0]!]!;
    const r = mayorRoute(t, [Math.round(f.start[0]), Math.round(f.start[1])], sp.at, seeds), last = r[r.length - 1];
    if (!last || last[0] !== sp.at[0] || last[1] !== sp.at[1]) continue; // no way to that place: he stays in his routine
    const path: Tile[] = [f.start, ...r.slice(1)];
    out.push({ id: f.p.id, path, len: lenOf(path), delay: hash(f.p.id, 91, now % 97) * 1500, face: sp.face });
  }
  return out.length >= HOME_MIN ? { sid: s.id, way, folk: out } : { sid: s.id, way, folk: [] };
}

let live: { plan: Lineup; t0: number; until: number; by: Map<number, Stander> } | null = null;

/** Where a stander is at `ms` after the start, given when the standing ends (`stay` ms): out, standing, back; null = back in the routine. Pure. */
export function standerAt(f: Stander, ms: number, stay: number): { x: number; y: number; dir: Tile; walking: boolean; dist: number } | null {
  const walk = (f.len / HOME_PACE) * 1000, t = ms - f.delay;
  if (t <= 0) return null;
  if (t < walk) { const d = (t / 1000) * HOME_PACE; return { ...along(f.path, d), walking: true, dist: d }; }
  const end = f.path[f.path.length - 1]!;
  if (ms < stay) return { x: end[0], y: end[1], dir: [f.face[0] - end[0] || 0.001, f.face[1] - end[1]], walking: false, dist: f.len };
  const back = ms - stay;
  if (back < walk) { const d = f.len - (back / 1000) * HOME_PACE, q = along(f.path, d); return { x: q.x, y: q.y, dir: [-q.dir[0] || 0.001, -q.dir[1]], walking: true, dist: f.len + (f.len - d) }; }
  return null;
}

const STRIDE = 0.34 / (2 * Math.PI); // people.ts gait: phase per tile walked
/** Starts the line-up now (realm clock) and hooks it into the villagers' poses. */
export function startHomecoming(plan: Lineup, now: number): void {
  live = { plan, t0: now, until: now + HOME_STAY, by: new Map(plan.folk.map((f) => [f.id, f])) };
  setPoseHook((p, _t, _seeds, at, plain) => {
    const l = live;
    if (!l || p.seed.id !== l.plan.sid) return null;
    const f = l.by.get(p.id); if (!f) return null;
    const q = standerAt(f, at - l.t0, l.until - l.t0);
    if (!q) return null;
    const b = plain();
    return { ...b, x: q.x, y: q.y, dir: q.dir, visible: true, walking: q.walking, phase: q.dist / STRIDE, act: "fete", working: false, talk: null, talkTurn: false, carry: null, dest: null, festive: undefined, bucket: undefined, lead: undefined };
  });
}
/** The mayor has reached his seat: the villagers go home HOME_AFTER later (never later than planned). */
export function homecomingArrived(now: number): void { if (live) live.until = Math.min(live.until, now + HOME_AFTER); }
/** Is a homecoming on the screen? Ends itself once everyone is back; call it every frame while one may run. */
export function homecomingRuns(now: number): boolean {
  if (!live) return false;
  const longest = Math.max(0, ...live.plan.folk.map((f) => f.delay + (f.len / HOME_PACE) * 1000));
  if (now > live.until + longest + 500) { endHomecoming(); return false; }
  return true;
}
export function endHomecoming(): void { live = null; setPoseHook(null); }
/** For the renderer and tests: the running line-up, or null. */
export const homecomingNow = () => live?.plan ?? null;
