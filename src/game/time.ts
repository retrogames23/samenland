import { setBiome, setBiomeGuard } from "./biome";
/** Four realms (separate maps), each with one shared clock, so everyone on a map sees the same day/night. */
export type Realm = "us-west" | "us-west-2" | "us-east" | "us-east-2" | "europe" | "europe-2" | "europe-3" | "europe-4" | "europe-5" | "asia" | "asia-2" | "lab";
export const REALMS: Realm[] = ["us-west", "us-west-2", "us-east", "us-east-2", "europe", "europe-2", "europe-3", "europe-4", "europe-5", "asia", "asia-2"];
export const REALM_TZ: Record<Realm, string> = {
  "us-west": "America/Los_Angeles",
  "us-west-2": "America/Los_Angeles",
  "us-east": "America/New_York",
  "us-east-2": "America/New_York",
  europe: "Europe/Berlin",
  "europe-2": "Europe/Berlin",
  "europe-3": "Europe/Berlin",
  "europe-4": "Europe/Berlin",
  "europe-5": "Europe/Berlin",
  asia: "Asia/Tokyo",
  "asia-2": "Asia/Tokyo",
  lab: "Europe/Berlin",
};
/** Pick a realm from a UTC offset in hours (positive = east of UTC). */
export function realmForOffset(h: number): Realm {
  if (h <= -6.5) return "us-west";
  if (h < -1) return "us-east";
  if (h < 5) return "europe";
  return "asia";
}
/** Villages per map after which newcomers land on the next map of the same time zone (mirrors DB realm_full_guard). */
export const REALM_FULL = 60;
export const EUROPE_FULL = REALM_FULL;
/** Overflow chain per time zone: a full map sends newcomers on to the next one; the last map of a chain never fills. */
export const REALM_NEXT: Partial<Record<Realm, Realm>> = { europe: "europe-2", "europe-2": "europe-3", "europe-3": "europe-4", "europe-4": "europe-5", "us-west": "us-west-2", "us-east": "us-east-2", asia: "asia-2" };
/** First map along the chain from `r` that still has room, given village counts per map. */
export function openRealm(r: Realm, count: (r: Realm) => number): Realm {
  for (let n = REALM_NEXT[r]; n && count(r) >= REALM_FULL; n = REALM_NEXT[r]) r = n;
  return r;
}
/** True only for the DB realm_full_guard refusal (SQLSTATE P0001, message "realm_full"); other P0001 errors are not a full map. */
export function isRealmFull(e: { code?: string | null; message?: string | null } | null | undefined): boolean {
  return !!e && e.code === "P0001" && /(^|[^\w])realm_full([^\w]|$)/.test(e.message ?? "");
}
/** Where a founder goes after the database refused `r` as full: the first map of the chain after `r` with room (via openRealm), or null when `r` ends its chain. */
export function nextOpenRealm(r: Realm, count: (r: Realm) => number): Realm | null {
  const n = REALM_NEXT[r];
  return n ? openRealm(n, count) : null;
}
export function detectRealm(): Realm {
  return realmForOffset(-new Date().getTimezoneOffset() / 60);
}

let tz = REALM_TZ.europe;
let fmt = makeFmt(tz);
function makeFmt(z: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: z, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
}
let cache = { min: -1, base: 0 };
/** Per UTC hour (minute index / 60): local minute of day at the hour's first minute, or IRREGULAR when the local
 *  clock does not advance minute by minute across that hour (DST switch or any other offset change inside it). */
let hours = new Map<number, number>();
const IRREGULAR = -1, HOURS_MAX = 200000, SAFE_MS = 8.64e15 - 864e5;
let realmSet = 0;
/** Counts the switches of the map state (biome, lab mode, time zone); memo scopes and terrain-keyed memos compare it. */
export const realmGen = () => realmSet;

// ── Realm isolation ────────────────────────────────────────────────────────────────────────────────────────────────
// The active map is module state: the biome (→ island shape, rivers, every terrain-derived cache), the time zone and
// the lab flag. A browser tab shows one map and sets it once (setRealm). A server isolate serves every map, and its
// requests interleave at every await — so on the server the map must never be "set and then used later":
//
//   inRealm(realm, () => …synchronous computation…)
//
// sets the map, runs the computation to completion and releases the map. JavaScript runs a synchronous function
// without interruption, so no other request can change the map inside it; and because the map is released at the end,
// nothing outside a computation works with the map of some earlier request (it sees the process's start state).
// No lock, no queue: database reads and writes (the awaits) stay outside and independent requests never wait for
// each other. An asynchronous function is refused — a map held across an await is exactly the fault this prevents.
/** The map a process starts in (matches the initial tz/biome/lab below). */
export const DEFAULT_REALM: Realm = "europe";
/** The map whose state is applied right now. */
let applied: Realm = DEFAULT_REALM;
/** The map set outside computations (a browser tab's own map; on the server always the start state). */
let home: Realm = DEFAULT_REALM;
let depth = 0, held: Realm | null = null;
/** A computation ended under another map than `home`: the state returns to `home` before anything outside reads it
 *  (lazily — two computations of the same map in a row then keep every terrain cache). */
let release = false;
/** `strict`: reading map state outside inRealm throws. Armed by the server-side tests, so a server path that
 *  computes without naming its map fails there instead of using whatever map is applied. */
export const realmGuard = { strict: false };
export const realmDepth = () => depth;
const switchHooks: ((r: Realm) => void)[] = [];
/** Register a cache reset that runs whenever the applied map changes (biome, time zone or lab flag). Every module
 *  cache whose content depends on terrain, the realm clock or the lab desk registers here — or keys by realmGen().
 *  The reset is told the map that has just been applied. It runs INSIDE the switch, so it must not read map state
 *  through the checked readers (worldTz, biomeKey, isLab …): what it needs to know about the new map it takes from
 *  this argument and the constant tables (REALM_TZ, BIOME_OF). */
export const onRealmSwitch = (f: (r: Realm) => void) => { switchHooks.push(f); };
/** Is `v` one of the maps this build knows (the public maps and lab)? */
export const isRealm = (v: unknown): v is Realm => typeof v === "string" && Object.prototype.hasOwnProperty.call(REALM_TZ, v);
/**
 * The map named by a value from outside (a database row, a request, a cron option) — or an error. The trusted server
 * never guesses a map: seeds.realm is NOT NULL in the database, so a missing or unknown value is a fault, and deriving
 * the village under Europe instead would book wrong money without anyone noticing.
 */
export function asRealm(v: unknown): Realm {
  if (!isRealm(v)) throw new Error(`Unknown realm: ${typeof v === "string" ? JSON.stringify(v.slice(0, 40)) : String(v)}`);
  return v;
}
/** A switch that failed half-way (a cache reset threw): some caches may still hold the previous map. The state then
 *  counts as not applied, and the next computation or read applies its map again from the start, running every reset. */
let dirty = false;
function apply(r: Realm) {
  if (!isRealm(r)) throw new Error(`Unknown realm: ${String(r)}`); // before anything changes
  realmSet++;
  dirty = true;
  applied = r;
  lab = r === "lab";
  setBiome(r);
  if (REALM_TZ[r] !== tz) {
    tz = REALM_TZ[r];
    fmt = makeFmt(tz);
    cache = { min: -1, base: 0 };
    hours = new Map();
  }
  // every reset runs, also after one of them threw: one faulty module must not leave the others with the old map
  let failed = false, fault: unknown;
  for (const f of switchHooks) { try { f(r); } catch (e) { if (!failed) { failed = true; fault = e; } } }
  if (failed) throw fault; // `dirty` stays set
  dirty = false;
}
/** Every reader of map state passes here first. */
function ensure() {
  if (depth > 0) return;
  if (realmGuard.strict) throw new Error("Realm state read outside inRealm(): a server computation must name its map");
  if (release || dirty) { apply(home); release = false; }
}
setBiomeGuard(ensure);
/** Sets the map for good (a browser tab, a test, the simulation). Not for the trusted server: use inRealm there. */
export function setRealm(r: Realm) {
  if (depth > 0) { if (r !== held) throw new Error(`setRealm(${r}) inside inRealm(${held})`); return; }
  if (!isRealm(r)) throw new Error(`Unknown realm: ${String(r)}`);
  home = r; release = false;
  // the same map again (a tab re-affirming its map): counted as before, but nothing derived is forgotten
  if (r === applied && !dirty) { realmSet++; return; }
  apply(r);
}
/** `F` itself when it cannot return a promise or thenable, `never` otherwise — so an async callback, or a plain
 *  function declared to return a promise (also as one member of a union), is a compile error at the call. */
export type SyncComputation<F extends () => unknown> = Extract<ReturnType<F>, PromiseLike<unknown>> extends never ? F : never;
const NOT_SYNC = new Set(["[object AsyncFunction]", "[object AsyncGeneratorFunction]", "[object GeneratorFunction]"]);
/**
 * Runs one synchronous computation under map `r` and releases the map afterwards (see above). Nested calls for the
 * same map are fine; another map inside a computation is refused.
 *
 * Asynchronous computations are refused in three layers — what each can and cannot guarantee:
 *  1. Types: the callback must not return a promise or thenable (SyncComputation). An `async` arrow or a function
 *     typed `() => Promise<…>` does not compile. Not caught: a callback typed `() => unknown` or `() => any`.
 *  2. Before the call: a native async function, async generator or generator is recognised by its tag and refused
 *     WITHOUT being started — none of its code runs. Not recognisable: an async function compiled down to a plain
 *     function (this project builds ES2022, where async stays native) and a plain function that returns a promise.
 *  3. After the call: a result with a callable `then` is refused. By then the function's synchronous part HAS run
 *     (under the right map), and whatever it started asynchronously cannot be cancelled — its later parts run outside
 *     any computation and see the process's start state (or throw under the strict guard). A rejection of the refused
 *     promise is swallowed here, so the refusal never surfaces a second time as an unhandled rejection.
 */
export function inRealm<F extends () => unknown>(r: Realm, f: F & SyncComputation<F>): ReturnType<F> {
  if (typeof f !== "function") throw new Error("inRealm: the computation must be a function");
  if (NOT_SYNC.has(Object.prototype.toString.call(f))) throw new Error("inRealm: the computation must be synchronous (an async function or generator is refused before it starts)");
  if (depth > 0) {
    if (r !== held) throw new Error(`inRealm(${r}) inside inRealm(${held})`);
    depth++;
    try { return syncOnly((f as () => unknown)()) as ReturnType<F>; } finally { depth--; }
  }
  if (!isRealm(r)) throw new Error(`Unknown realm: ${String(r)}`);
  held = r; depth = 1;
  try {
    // inside the try: a switch that throws (a cache reset failed) must leave depth and held clean as well
    if (r !== applied || dirty) apply(r);
    return syncOnly((f as () => unknown)()) as ReturnType<F>;
  } finally { depth = 0; held = null; release = applied !== home; }
}
function syncOnly<T>(v: T): T {
  if (v !== null && (typeof v === "object" || typeof v === "function") && typeof (v as { then?: unknown }).then === "function") {
    // the promise is dropped: without a handler its rejection would be reported as unhandled later
    try { (v as unknown as PromiseLike<unknown>).then(undefined, () => {}); } catch { /* a thenable whose then throws */ }
    throw new Error("inRealm: the computation must be synchronous (it returned a promise; a map is never held across an await)");
  }
  return v;
}
export const worldTz = () => { ensure(); return tz; };
/** Local hour and minute (as minute of day) the realm formatter shows for the whole minute `min`. */
function localMinute(min: number): number {
  ensure();
  const p = fmt.formatToParts(new Date(min * 60000));
  const g = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  return g("hour") * 60 + g("minute");
}
/** Hour of day (fractional) in the current realm's time for timestamp `now`. */
export function worldHour(now: number): number {
  ensure();
  const min = Math.floor(now / 60000);
  // Fast path: the formatter is asked once at the first and once at the last minute of each UTC hour. When the
  // local clock advanced by exactly 59 minutes in between, no offset change lies in that hour and every minute of it
  // reads first + k (wrapping at midnight) — the same hour and minute fields the formatter would print. Hours that
  // contain a DST switch (or any other offset change) are marked IRREGULAR and use the formatter for every minute.
  if (Math.abs(now) < SAFE_MS) {
    const h = Math.floor(min / 60);
    let first = hours.get(h);
    if (first === undefined) {
      const a = localMinute(h * 60), b = localMinute(h * 60 + 59);
      first = a >= 0 && a < 1440 && b === (a + 59) % 1440 ? a : IRREGULAR;
      if (hours.size >= HOURS_MAX) hours.clear();
      hours.set(h, first);
    }
    if (first !== IRREGULAR) {
      const l = (first + min - h * 60) % 1440;
      return Math.floor(l / 60) + (l % 60) / 60 + (now - min * 60000) / 3.6e6;
    }
  }
  if (min !== cache.min) {
    const p = fmt.formatToParts(new Date(min * 60000));
    const g = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
    cache = { min, base: g("hour") + g("minute") / 60 };
  }
  return cache.base + (now - cache.min * 60000) / 3.6e6;
}

/**
 * Builders' working day (north German town law around 1500): from the morning bell at WORK_START to the
 * evening bell at WORK_END; at night no site may work (open light near timber meant fire). To keep build
 * times balanced over a full day, the day shift works 24 / (WORK_END - WORK_START) times as fast.
 */
export const WORK_START = 6, WORK_END = 20;
export const WORK_RATE = 24 / (WORK_END - WORK_START);
/** Morning, midday and evening bell (WORK_START, 12, WORK_END): field and site workers pause PEAL_SECS. */
export const PEAL_HOURS = [WORK_START, 12, WORK_END], PEAL_SECS = 20;
export const pealPause = (now: number) => { const h = worldHour(now); return PEAL_HOURS.some((k) => h >= k && h < k + PEAL_SECS / 3600); };
export const isWorkHour = (now: number) => { const h = worldHour(now); return h >= WORK_START && h < WORK_END; };
/** Monotonic "work clock" in ms: advances WORK_RATE× during the working day, stands still at night; equals real time over whole days. */
export function workClock(now: number): number {
  // anchor on the local calendar day (wall-clock ms), not `now - h`: on DST switch days the local hour jumps,
  // which would make the clock step back. Each local day contributes exactly 24 h, so it stays monotonic.
  const h = worldHour(now), utcH = (now % 864e5) / 3.6e6;
  const off = Math.round(((h - utcH + 36) % 24) - 12);
  const day = Math.floor((now + off * 3.6e6) / 864e5) * 864e5;
  return day + Math.min(Math.max(h - WORK_START, 0), WORK_END - WORK_START) * WORK_RATE * 3.6e6;
}
/** Real moment when `ms` of work time have passed since `from` (inverse of workClock; pure). */
export function workDone(from: number, ms: number): number {
  const target = workClock(from) + ms;
  let lo = from, hi = from + ms + 2 * 864e5;
  for (let i = 0; i < 48; i++) { const m = (lo + hi) / 2; if (workClock(m) >= target) hi = m; else lo = m; }
  return Math.ceil(hi);
}

/** Admin test map: time runs LAB_SPEED times faster from LAB_EPOCH, plus an optional jump (game hours). */
export const LAB_EPOCH = Date.parse("2026-10-27T23:40:00Z");
export const LAB_SPEED = 1;
let lab = false, jumpH = 0;
export const isLab = () => { ensure(); return lab; };
export function setLabJump(h: number) { jumpH = Math.max(0, h); }
export const labJump = () => jumpH;
/** The game's "now": server-synced time on public maps, warped time on the lab map; an explicit argument is used as is. */
export function clock(real?: number): number {
  ensure();
  if (lab) { const r = real ?? Date.now(); return LAB_EPOCH + (r - LAB_EPOCH) * LAB_SPEED + jumpH * 3.6e6; }
  return real ?? (synced ? getSyncedTime() : Date.now());
}

/* ---- server-synced realm clock: anchor pair (T_ref, P_ref) on performance.now(), monotonic via hold/slew ---- */
export const SYNC_RTT_MAX = 800, HOLD_MAX = 3000, SLEW_RATE = 0.5, SYNC_EVERY = 10 * 60e3;
let perfNow: () => number = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
let synced = false;
let tRef = 0, pRef = 0, rate = 1;     // displayed clock: tRef + (p - pRef) * rate
let sT = 0, sP = 0;                   // best server estimate anchor
let last = -Infinity;                 // lastDeliveredClock
let syncInFlight = false;
/** Phones stop performance.now() while asleep, the system clock keeps running. When the system clock has run more
 *  than SLEEP_GAP ms ahead of performance.now() between two reads, the page slept: the game clock skips that time at
 *  once instead of showing the old hour until the server answers. Only the elapsed time is used, so a wrongly set
 *  device clock does no harm; a backwards change of the system clock is ignored. */
export const SLEEP_GAP = 2000;
let wallNow: () => number = () => Date.now();
let lastW = NaN, lastP = NaN;
/** Test hook: replace the monotonic source (and optionally the system clock) and reset sync state. */
export function _setPerfSource(f: () => number, w: () => number = () => Date.now()) { perfNow = f; wallNow = w; lastW = lastP = NaN; synced = false; last = -Infinity; rate = 1; syncInFlight = false; wakeAt = -Infinity; }
/** Time slept since the last read (ms, 0 when awake); remembers this read. */
function slept(p: number): number {
  const w = wallNow(), gap = w - lastW - (p - lastP);
  lastW = w; lastP = p;
  return gap > SLEEP_GAP ? gap : 0;
}
export function initTimeSync(serverTime: number) {
  const p = perfNow();
  slept(p);
  tRef = sT = serverTime; pRef = sP = p; rate = 1; synced = true;
}
export function getSyncedTime(): number {
  const p = perfNow();
  const gap = slept(p);
  if (gap) {
    // move both anchors forward by the slept time: displayed and server estimate stay as far apart as before
    tRef = (rate === 1 ? tRef + (p - pRef) : tRef + (p - pRef) * rate) + gap; pRef = p;
    sT += gap;
  }
  let v: number;
  if (rate === 1) v = tRef + (p - pRef);
  else {
    const d = tRef + (p - pRef) * rate, s = sT + (p - sP);
    if (s >= d) { tRef = sT; pRef = sP; rate = 1; v = s; } // caught up: back to normal speed
    else v = d;
  }
  if (v < last) v = last;
  last = v;
  return v;
}
/** Apply one measured sample (exported for tests). Returns false when discarded. */
export function applySync(serverTime: number, pStart: number, pEnd: number, rttMax = SYNC_RTT_MAX): boolean {
  const rtt = pEnd - pStart;
  if (rtt < 0 || rtt > rttMax) return false;
  const tEst = serverTime + rtt / 2;
  if (!synced) { tRef = sT = tEst; pRef = sP = pEnd; rate = 1; synced = true; return true; }
  const cur = getSyncedTime();             // current displayed time at pEnd (≈ now)
  sT = tEst; sP = pEnd;
  if (tEst >= cur) { tRef = tEst; pRef = pEnd; rate = 1; }          // normal / positive correction
  else { tRef = cur; pRef = pEnd; rate = cur - tEst <= HOLD_MAX ? 0 : SLEW_RATE; } // hold or slew, never back
  return true;
}
/** A request that never answers (frozen connection after standby) must not block every later sync. */
export const SYNC_TIMEOUT = 8000;
/** NTP-lite re-sync against the server; parallel calls are dropped. */
export async function syncServerTime(fetchTime: () => Promise<{ serverTime: number }>, rttMax = SYNC_RTT_MAX): Promise<boolean> {
  if (syncInFlight || lab) return false;
  syncInFlight = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const p0 = perfNow(), w0 = wallNow();
    const { serverTime } = await Promise.race([fetchTime(), new Promise<never>((_, rej) => { timer = setTimeout(() => rej(new Error("sync timeout")), SYNC_TIMEOUT); })]);
    const p1 = perfNow();
    // the page slept while the request was open: the answer is from before the sleep and would pull the clock back
    if (wallNow() - w0 - (p1 - p0) > SLEEP_GAP) return false;
    return applySync(serverTime, p0, p1, rttMax);
  } catch { return false; } finally { clearTimeout(timer); syncInFlight = false; }
}
/** Phones stop performance.now() while the page sleeps, so the anchored clock falls behind. On wake the first answer is often
 * slow (radio and connection come back), which the 800 ms filter would drop and leave the old time standing for the next 10 minutes.
 * So the wake sync accepts a slower answer once (error ≤ RTT/2, invisible for day and night) and refines with a normal sample shortly after. */
export const WAKE_RTT_MAX = 4000, WAKE_REFINE_MS = 2500, WAKE_DEDUPE_MS = 1000;
let wakeAt = -Infinity;
export async function wakeSync(fetchTime: () => Promise<{ serverTime: number }>): Promise<boolean> {
  const p = perfNow();
  if (lab || p - wakeAt < WAKE_DEDUPE_MS) return false;
  wakeAt = p;
  const ok = await syncServerTime(fetchTime, WAKE_RTT_MAX);
  setTimeout(() => { void syncServerTime(fetchTime); }, WAKE_REFINE_MS);
  return ok;
}
/** Bucket for structure/town caches: one game minute, or ~1 real second while time is warped. */
export const cacheTick = (now: number) => Math.floor(now / Math.max(60000, LAB_SPEED * 1000));

/** Day of week (0 = Sunday) in the current realm's time; every player on a map shares the same Sunday. */
let wdFmt: { tz: string; f: Intl.DateTimeFormat } | null = null;
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function worldWeekday(now: number): number {
  ensure();
  if (!wdFmt || wdFmt.tz !== tz) wdFmt = { tz, f: new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short" }) };
  return WD.indexOf(wdFmt.f.format(new Date(now)));
}
export const isSunday = (now: number) => worldWeekday(now) === 0;

/** In-game calendar: today's realm date, the year shifted back to around 1500 (2026 → 1500, 2027 → 1501). */
export const YEAR_SHIFT = 526;
export function gameDate(now: number, locale: string, month: "long" | "short" = "long"): string {
  ensure();
  const parts = new Intl.DateTimeFormat(locale, { timeZone: tz, day: "numeric", month, year: "numeric" }).formatToParts(new Date(now));
  return parts.map((p) => p.type === "year" ? String(Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric" }).format(new Date(now))) - YEAR_SHIFT) : p.value).join("");
}
export function gameYear(now: number): number {
  ensure();
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric" }).format(new Date(now))) - YEAR_SHIFT;
}
/** Start (ms) of the current realm calendar day; daily limits (blessing, gifts, wonders, decrees) reset at this midnight, mirrored by DB realm_day_start. */
let dsFmt: { tz: string; f: Intl.DateTimeFormat } | null = null;
export function worldDayStart(now: number): number {
  ensure();
  // same as SQL date_trunc('day', now AT TIME ZONE z) AT TIME ZONE z: the real local midnight, DST-safe
  if (!dsFmt || dsFmt.tz !== tz) dsFmt = { tz, f: new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" }) };
  const f = dsFmt.f;
  const wall = (t: number) => { const p = f.formatToParts(new Date(t)); const g = (k: string) => Number(p.find((x) => x.type === k)?.value ?? 0); return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour") % 24, g("minute"), g("second")); };
  const sec = Math.floor(now / 1000) * 1000, w = wall(sec);
  const mid = Math.floor(w / 864e5) * 864e5; // local midnight as wall-clock ms
  let t = mid - (w - sec); // first guess with today's offset
  t = mid - (wall(t) - t); // correct with the offset valid at midnight
  return t;
}
