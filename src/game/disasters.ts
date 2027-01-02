import { labEvent } from "./lab-ctl";
import { onRealmSwitch } from "./time";
import { aidFactor } from "./gifts";
import { townCharacter } from "./character";
import { marketHelp } from "./freimarkt";
import { helpedProgress, nothilfeAt, type NotKind } from "./nothilfe";
import { fountainDone, fountainTiles, fountainBurn, FOUNTAIN_CORE } from "./civic-fountain";
/** Stone-built hill towns: fires start less often and spread to fewer roofs. */
export const STONE_FIRE = 0.6;
/**
 * Disasters: fires, floods and raids are a pure calendar per village, derived from (seed id, time window)
 * and purchases (fire house, town guard). Nothing is stored: every client sees the same fire at the same moment.
 * Raid losses are mirrored by the database function village_raids, so the treasury stays tamper-proof.
 */
import { type Structure, structureAt, umgezogenNach, umgezogenVon, clearStructureCaches, stepsDone, terrain, isWater, waterNearby, riverDistAt, radiusOf, reachOf, ageHours, MAP, type Seed } from "./world";

const H = 3.6e6, DAY = 864e5, WEEK = 7 * DAY;
export const FIRE_CHANCE = 0.3, FIRE_CHANCE_GUARDED = 0.08;
/** Village fire order (Rang 2): fire hooks, ladders and leather buckets — rarer, shorter, smaller fires. */
export const FIRE_CHANCE_ORDER = 0.18, FIRE_DEAD_ORDER = 0.15;
export const FIRE_REBUILD = 36 * H;
export const FLOOD_LEN = 48 * H, FLOOD_REBUILD = 48 * H, FLOOD_RICH = 14 * DAY;
export const FLOOD_FOOD_LOSS = 20, FLOOD_FOOD_GAIN = 20;
export const RAID_FIRST = 10 * DAY, RAID_EVERY = 17 * DAY, RAID_LOSS = 25, RAID_LEN = 45 * 6e4;
/** Stage (0–5) from which the fire house and the town guard can be bought. */
/** Settlement rank (townRank 0 Siedlung … 5 Hansestadt) each shop building needs — the only general purchase gate, never time; mirrors DB purchase_guard need_rank. */
export const ITEM_RANK: Record<string, number> = { herbs: 0, hunter: 0, fisher: 0, markethall: 0, guildhall: 0, library: 0, dairy: 0, backhaus: 1, herberge: 1, beginen: 2, badestube: 2, fireorder: 2, woodcamp: 1, granary: 1, healer: 1, school: 3, firehouse: 3, guard: 4, bigstore: 1, stonemason: 1, smokehouse: 1, millrow: 3, hammerworks: 3, saltquay: 3 };

const AFFECTED = new Set(["hut", "suburb", "farmhouse", "cottage", "townhouse", "townhouse2", "fachwerk", "steinhaus", "handwerker", "patrician", "villa", "tenement", "barn", "workshop", "stall", "coop", "inn", "bakery"]);
export const canBurn = (k: string) => AFFECTED.has(k);

function rnd(id: string, n: number, salt: number) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ n, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const owns = (s: Seed, item: string, t: number) => (s.bought ?? []).some((b) => b.item === item && b.at <= t);
/** The fire-order rack (hooks, ladder, buckets) stands from the stored purchase until the fire house replaces it. */
export const fireRackUp = (s: Seed, now: number) => owns(s, "fireorder", now) && !owns(s, "firehouse", now);
/** Water within reach of the village core: bucket chains put fires out much faster. */
export const hasWater = (s: Seed) => waterNearby(s.x, s.y);

/** Fire duration factor of the belfry by finished steps 1, 2, 3+ (replaces, never multiplies). Step 2 also spares one fire tile, step 3 halves the total-loss risk. */
export const BELFRY_FIRE = [0.9, 0.9, 0.85] as const;
export const BELFRY_DEAD = 0.5;
/** Chance that a fire costs a life: none with fire house or water, 35 % / 15 % (fire order), halved by a finished belfry step 3. */
export const fireDeadRisk = (guarded: boolean, water: boolean, order: boolean, belfrySteps: number) =>
  guarded || water ? 0 : (order ? FIRE_DEAD_ORDER : 0.35) * (belfrySteps >= 3 ? BELFRY_DEAD : 1);
export type Fire = { at: number; end: number; tiles: number[]; x: number; y: number; dead: boolean; guarded: boolean; water: boolean; order?: boolean };
export type Flood = { at: number; end: number; tiles: number[]; ruined: number[]; x: number; y: number };
export type Raid = { at: number; end: number; loss: number; caught: boolean };

export function fires(s: Seed, now: number): Fire[] {
  const c0 = Date.parse(s.created_at), out: Fire[] = [], water = hasWater(s), stone = !!s.user_id && townCharacter(s).main === "workshop";
  for (let w = 1; c0 + w * WEEK <= now; w++) {
    const at = c0 + w * WEEK + rnd(s.id, w, 11) * WEEK;
    if (at > now) break;
    // the fire house (Kleinstadt) replaces the village fire order completely once it stands
    const guarded = owns(s, "firehouse", at), order = !guarded && owns(s, "fireorder", at);
    const mo = new Date(at).getUTCMonth(), dry = mo >= 5 && mo <= 7 ? 1.6 : mo === 11 || mo <= 1 ? 1.1 : 0.75;
    if (rnd(s.id, w, 12) > (guarded ? FIRE_CHANCE_GUARDED : order ? FIRE_CHANCE_ORDER : FIRE_CHANCE) * dry * (stone ? STONE_FIRE : 1)) continue;
    const r = radiusOf(ageHours(s, at)) * 0.75;
    if (r < 2) continue;
    const a = rnd(s.id, w, 13) * Math.PI * 2, d = 1.5 + rnd(s.id, w, 14) * (r - 1.5);
    const x = Math.round(s.x + Math.cos(a) * d), y = Math.round(s.y + Math.sin(a) * d);
    // Belfried (Türmer, Sturmglocke), finished steps only: 1 → fires 10 % shorter, 2 → one fire tile less, 3 → 15 % shorter and half the total-loss risk
    const bs = stepsDone(s, "belfry", at), bell = bs >= 1 ? BELFRY_FIRE[Math.min(bs, 3) - 1]! : 1;
    const n = Math.max(1, (guarded ? 1 : water ? 2 : order ? 2 + Math.floor(rnd(s.id, w, 15) * 2) : 3 + Math.floor(rnd(s.id, w, 15) * 2)) - (stone ? 1 : 0) - (bs >= 2 ? 1 : 0));
    const nb = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
    // Marktbrunnen (finished steps only): 1 halves the burning tiles in the market core, 2 shortens the fire there
    const fs = fountainDone(s, at), core = d <= FOUNTAIN_CORE;
    const tiles = nb.slice(0, fountainTiles(n + 2, fs, core)).map(([i, j]) => (y + j!) * MAP + x + i!);
    const burn = (guarded ? 0.5 * H : order ? (water ? 1 * H : 2.5 * H) : water ? 1.5 * H : 4 * H) * fountainBurn(fs, core);
    out.push({ at, end: at + burn * bell, tiles, x, y, guarded, water, ...(order ? { order } : {}), dead: rnd(s.id, w, 16) < fireDeadRisk(guarded, water, order, bs) });
  }
  const lf = labEvent("fire");
  if (lf && lf <= now && (s.user_id || s.realm === "lab") && !scanning) {
    const [x, y] = labFireSpot(s, lf);
    const tiles = [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1]].map(([i, j]) => (y + j!) * MAP + x + i!);
    out.push({ at: lf, end: lf + 2 * H, tiles, x, y, guarded: false, water: false, dead: false });
  }
  return out;
}

/** Test fire: the burnable building nearest the town centre (found once per trigger, without fire hits). */
let scanning = false;
const spotCache = new Map<string, [number, number]>();
function labFireSpot(s: Seed, at: number): [number, number] {
  const key = `${s.id}:${at}`, hit = spotCache.get(key); if (hit) return hit;
  let spot: [number, number] = [s.x + 2, s.y + 1];
  scanning = true;
  try {
    let bd = Infinity;
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
      const d = Math.hypot(i, j); if (d < 1 || d >= bd) continue;
      const st = structureAt(s.x + i, s.y + j, [s], at);
      if (st && st.build === undefined && canBurn(st.kind)) { bd = d; spot = [s.x + i, s.y + j]; }
    }
  } finally {
    scanning = false;
    // the scan saw the town without this fire: drop what structureAt memoized meanwhile, or the fire stayed hidden until the minute turned
    clearStructureCaches();
  }
  spotCache.set(key, spot); return spot;
}

const FLOOD_MONTHS = new Set([2, 3, 9, 10]);
/** Shore candidates of a village within the whole tile box of ceil(r): tile and distance, in scan order. Everything
 *  here depends on village, position and ceil(r) only — the exact radius is applied afterwards (shoreTiles). */
const fcache = new Map<string, { tile: number[]; dist: number[]; byR: Map<number, number[]> }>();
/** River water (not sea): only rivers burst their banks. */
const riverWater = (x: number, y: number) => isWater(terrain(x, y)) && riverDistAt(x, y) < 0;
/** Cheap precheck: a river runs anywhere within the largest reach the town could ever grow to.
 *  Whether a given flood actually hits is decided by the town's extent at that hour (shoreTiles). */
const MAX_REACH = (s: Seed) => Math.ceil(reachOf(s, radiusOf(40000))) + 1;
const rvCache = new Map<number, boolean>();
export function nearRiver(s: Seed) {
  // the search radius belongs to the key: it follows the town shape (landShape), which differs by founding date — two
  // villages on one tile can have different radii, and one must never answer for the other
  const R = MAX_REACH(s), key = s.y * MAP + s.x + R * MAP * MAP, hit = rvCache.get(key); if (hit !== undefined) return hit;
  let ok = false;
  for (let j = -R; j <= R && !ok; j++) for (let i = -R; i <= R; i++)
    if (Math.hypot(i, j) <= R && riverWater(s.x + i, s.y + j)) { ok = true; break; }
  rvCache.set(key, ok); return ok;
}
/**
 * Dry tiles within radius r that touch river water. The cache key names the tile box (ceil(r)), never a rounded radius:
 * the expensive terrain scan is shared by all radii of one box, the exact radius then picks from it with the same
 * comparison as the scan itself. A hit therefore returns exactly what a fresh computation returns — independent of
 * which radius was asked first, of the call order and of whether the cache was emptied in between.
 */
function shoreTiles(s: Seed, r: number) {
  const R = Math.ceil(r), key = `${s.id}:${s.x}:${s.y}:${R}`;
  let c = fcache.get(key);
  if (!c) {
    c = { tile: [], dist: [], byR: new Map() };
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const d = Math.hypot(i, j); if (d > R) continue;
      const x = s.x + i, y = s.y + j; if (isWater(terrain(x, y))) continue;
      let wet = false;
      for (let b = -1; b <= 1 && !wet; b++) for (let a = -1; a <= 1; a++) if (riverWater(x + a, y + b)) { wet = true; break; }
      if (wet) { c.tile.push(y * MAP + x); c.dist.push(d); }
    }
    if (fcache.size > 300) fcache.clear();
    fcache.set(key, c);
  }
  // exact radius as key: the same number gives the same list, any other number is filtered anew
  const hit = c.byR.get(r); if (hit) return hit;
  const out: number[] = [];
  for (let n = 0; n < c.tile.length; n++) if (!(c.dist[n]! > r)) out.push(c.tile[n]!);
  if (c.byR.size > 64) c.byR.clear();
  c.byR.set(r, out); return out;
}
export function floods(s: Seed, now: number): Flood[] {
  const lf = labEvent("flood");
  if (lf && lf <= now && (s.user_id || s.realm === "lab")) {
    let tiles = nearRiver(s) ? shoreTiles(s, reachOf(s, radiusOf(ageHours(s, lf)))) : [];
    if (!tiles.length) { tiles = []; for (let j = 2; j <= 4; j++) for (let i = -3; i <= 3; i++) if (!isWater(terrain(s.x + i, s.y + j))) tiles.push((s.y + j) * MAP + s.x + i); }
    const base = nearRiver(s) ? floodsReal(s, now) : [];
    return [...base, { at: lf, end: lf + 2 * H, tiles, ruined: tiles.filter((t) => rnd(s.id, t, 99) < 0.3), x: s.x, y: s.y }];
  }
  return floodsReal(s, now);
}
function floodsReal(s: Seed, now: number): Flood[] {
  if (!nearRiver(s)) return [];
  const c0 = Date.parse(s.created_at), out: Flood[] = [], P = 14 * DAY;
  for (let k = 1; c0 + k * P <= now; k++) {
    const start = c0 + k * P;
    if (!FLOOD_MONTHS.has(new Date(start).getUTCMonth()) || rnd(s.id, k, 21) > 0.4) continue;
    const at = start + rnd(s.id, k, 22) * (P - FLOOD_LEN);
    if (at > now) break;
    const tiles = shoreTiles(s, reachOf(s, radiusOf(ageHours(s, at))));
    if (!tiles.length) continue;
    const ruined = tiles.filter((t) => rnd(s.id, t, 23 + k) < 0.3);
    out.push({ at, end: at + FLOOD_LEN, tiles, ruined, x: s.x, y: s.y });
  }
  return out;
}

/** Integer seed hash both client and database can compute: first 8 hex digits of the id. */
export const raidHash = (id: string) => parseInt(id.replace(/-/g, "").slice(0, 8), 16) || 0;
/** Irregular raid calendar: gaps of 6–24 days, random hour, loot 12–45 Mark. Mirrored by DB village_raids. */
export function raidPlan(id: string, k: number) {
  const h = raidHash(id);
  return { gap: 6 + ((h + k * 7919) % 19), hour: (h + k * 31) % 24, loss: 12 + ((h + k * 104729) % 34) };
}
export function raids(s: Seed, now: number): Raid[] {
  const c0 = Date.parse(s.created_at), out: Raid[] = [];
  let day = 4;
  for (let k = 0; ; k++) {
    const p = raidPlan(s.id, k); day += p.gap;
    const at = c0 + day * DAY + p.hour * H;
    if (at > now) break;
    const caught = owns(s, "guard", at);
    out.push({ at, end: at + RAID_LEN, caught, loss: caught ? 0 : p.loss });
  }
  const lr = labEvent("raid");
  if (lr && lr <= now && (s.user_id || s.realm === "lab")) out.push({ at: lr, end: lr + RAID_LEN, caught: false, loss: 0 });
  return out;
}
/** Mark stolen so far (mirrors village_raids in the database). */
export const raidLoss = (s: Seed, now: number) => raids(s, now).reduce((a, r) => a + r.loss, 0);

/** Craft charter: the guild masons rebuild after fire and flood twice as fast. */
export const craftRepair = (s: Seed, at: number) => (s.charter?.path === "craft" && s.charter.at <= at ? 2 : 1);
/** `burnt`: the site is a rebuild after a fire (drawn with soot and charred beams). */
export type TileHit = { fire?: true; build?: number; burnt?: true; flood?: true; wet?: number; silt?: number; levee?: number };
/** Silt lies on the fields for a few days after the water has gone. */
export const SILT_LEN = 4 * DAY;
/** How deep the water stands on a tile (0..1): rises from the river bank inland, then drains in reverse. */
export function floodLevel(f: Flood, tile: number, now: number) {
  if (now < f.at || now >= f.end) return 0;
  const len = f.end - f.at, rise = Math.min(H, len / 6), fall = Math.min(3 * H, len / 4);
  const tx = tile % MAP, ty = Math.floor(tile / MAP);
  // tiles touching the river itself fill first, the rest follow a little later
  let bank = false; for (let b = -1; b <= 1 && !bank; b++) for (let a = -1; a <= 1; a++) if (riverWater(tx + a, ty + b)) { bank = true; break; }
  const delay = bank ? 0 : 0.35 + rnd(String(tile), 3, 77) * 0.3;
  const up = Math.max(0, Math.min(1, ((now - f.at) / rise - delay) / (1 - delay * 0.5)));
  const down = Math.max(0, Math.min(1, ((f.end - now) / fall - delay * 0.6) / (1 - delay * 0.3)));
  return Math.min(up, down);
}
/** Water depth of a tile as far as it is shown (0 = drawn dry): one rule for the picture (tileHits) and for the steered mayor (people.ts). */
export const floodWet = (f: Flood, tile: number, now: number) => { const w = floodLevel(f, tile, now); return w > 0.02 ? w : 0; };
/** Dry tiles on the landward edge of the water, where villagers pile fascines, and a camera point there. */
export function floodFront(f: Flood): { levee: number[]; x: number; y: number } {
  const wet = new Set(f.tiles), levee: number[] = [];
  for (const t of f.tiles) { const x = t % MAP, y = Math.floor(t / MAP);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const k = (y + b) * MAP + x + a; if (!wet.has(k) && !levee.includes(k) && !isWater(terrain(x + a, y + b)) && !riverWater(x + a, y + b)) levee.push(k); } }
  const pool = f.tiles.length ? f.tiles : [f.y * MAP + f.x];
  let sx = 0, sy = 0; for (const t of pool) { sx += t % MAP; sy += Math.floor(t / MAP); }
  return { levee, x: sx / pool.length, y: sy / pool.length };
}
/**
 * Rebuild progress (0..1) of one fire ("f") or flood ("w") ruin: aid and craft charter scale the base time once,
 * a Freimarkt adds working hours, a Zimmerleute-Nothilfe (nothilfe.ts) halves whatever remained at payment.
 */
export function rebuildProgress(s: Seed, kind: NotKind, f: { at: number; end: number }, now: number): number {
  if (now < f.end) return 0;
  const k = aidFactor(s.aid, f.end) * craftRepair(s, f.end), len = kind === "f" ? FIRE_REBUILD : FLOOD_REBUILD;
  const raw = (t: number) => t < f.end ? 0 : ((t - f.end + marketHelp(s, f.end, t)) * k) / len;
  return helpedProgress(raw, nothilfeAt(s, kind, f.at), f.end, now);
}
/** Real time until the ruin stands again (0 when done), found by bisection on the pure progress curve. */
export function rebuildLeft(s: Seed, kind: NotKind, f: { at: number; end: number }, now: number): number {
  if (rebuildProgress(s, kind, f, now) >= 1) return 0;
  let lo = Math.max(now, f.end), hi = lo + 4 * (kind === "f" ? FIRE_REBUILD : FLOOD_REBUILD);
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (rebuildProgress(s, kind, f, m) >= 1) hi = m; else lo = m; }
  return hi - now;
}
/**
 * The calendar draws a fire's spot by chance, without looking whether a house stands there: more than a third of all
 * fires strike only fields and gardens (player report 12/2026: a bucket brigade and a promised rebuild, but no house).
 * Such a fire harms nothing, so nothing may speak of it. The three helpers below read what the map really shows.
 */
/** A tile a fire or flood hits, and with it the house that has moved from there (Platztausch, world.ts umgezogenNach). */
export function betroffen(s: Seed, seeds: Seed[], t: number, now: number): number[] { const u = umgezogenNach(s, seeds, t, now); return u === null ? [t] : [t, u]; }
/** The house of this village that burns right now in fire `f`: the tile the bucket chain runs to, or null. */
export function burningHouse(s: Seed, seeds: Seed[], f: Fire, now: number): [number, number] | null {
  for (const q of f.tiles) for (const t of betroffen(s, seeds, q, now)) {
    const x = t % MAP, y = Math.floor(t / MAP), st = structureAt(x, y, seeds, now);
    if (st?.fire && st.seed.id === s.id) return [x, y];
  }
  return null;
}
/** A house being put up again after a fire or flood — not a new house still growing (only that one carries `doneAt`). */
export const isRepair = (st: Structure | null): boolean => !!st && st.build !== undefined && st.doneAt === undefined && canBurn(st.kind);
const repairOn = (s: Seed, seeds: Seed[], tiles: number[], now: number) =>
  tiles.flatMap((t) => betroffen(s, seeds, t, now)).some((t) => { const st = structureAt(t % MAP, Math.floor(t / MAP), seeds, now); return isRepair(st) && st!.seed.id === s.id; });
export type Ruin = { kind: NotKind; at: number; end: number; x: number; y: number; progress: number; left: number };
/**
 * Ruins being rebuilt right now (fire not guarded, flood with ruined houses) — the only targets of a Nothilfe. With the
 * village's world (`seeds`) only those where a house really is being rebuilt: nobody pays carpenters for an empty field.
 */
export function activeRuins(s: Seed, now: number, seeds?: Seed[]): Ruin[] {
  const out: Ruin[] = [];
  for (const f of fires(s, now)) if (!f.guarded && f.tiles.length && now >= f.end) { const p = rebuildProgress(s, "f", f, now); if (p < 1 && (!seeds || repairOn(s, seeds, f.tiles, now))) out.push({ kind: "f", at: f.at, end: f.end, x: f.x, y: f.y, progress: p, left: rebuildLeft(s, "f", f, now) }); }
  for (const f of floods(s, now)) if (f.ruined.length && now >= f.end) { const p = rebuildProgress(s, "w", f, now); if (p < 1 && (!seeds || repairOn(s, seeds, f.ruined, now))) { const t = f.ruined[0]!; out.push({ kind: "w", at: f.at, end: f.end, x: t % MAP, y: Math.floor(t / MAP), progress: p, left: rebuildLeft(s, "w", f, now) }); } }
  return out;
}
/**
 * The rebuild running on this tile after a fire or flood, with the time left — so the map can say why this site takes
 * far longer than an ordinary house (FIRE_REBUILD 36 h, FLOOD_REBUILD) instead of looking stuck. Display only.
 */
export function rebuildAt(s: Seed, x: number, y: number, now: number, seeds?: Seed[]): { kind: NotKind; left: number } | null {
  const t = seeds ? umgezogenVon(s, seeds, y * MAP + x, now) : y * MAP + x;
  for (const f of fires(s, now)) if (!f.guarded && now >= f.end && f.tiles.includes(t) && rebuildProgress(s, "f", f, now) < 1) return { kind: "f", left: rebuildLeft(s, "f", f, now) };
  for (const f of floods(s, now)) if (now >= f.end && f.ruined.includes(t) && rebuildProgress(s, "w", f, now) < 1) return { kind: "w", left: rebuildLeft(s, "w", f, now) };
  return null;
}
const tcache = new Map<string, Map<number, TileHit>>();
let lastHits: { s: Seed; minute: number; scan: boolean; fire: number; flood: number; bought: Seed["bought"]; nb: number | undefined; aid: Seed["aid"]; na: number | undefined; charter: Seed["charter"]; m: Map<number, TileHit> } | null = null;
// realm isolation (time.ts inRealm): these four are keyed by village or position, not by map — two maps share
// coordinates, so they are forgotten whenever the map state switches
onRealmSwitch(() => { spotCache.clear(); fcache.clear(); rvCache.clear(); tcache.clear(); lastHits = null; });
/** What disasters do to each tile right now: burning, rebuilding after fire/flood, or under water. */
export function tileHits(s: Seed, now: number): Map<number, TileHit> {
  // asked for every standing building, mostly many times in a row for one village and moment: the key below lists all its
  // purchases, so it is built once per village, minute and set of rows
  const minute = Math.floor(now / 6e4), fire = labEvent("fire") ?? 0, flood = labEvent("flood") ?? 0, l = lastHits;
  if (l && l.s === s && l.minute === minute && l.scan === scanning && l.fire === fire && l.flood === flood
    && l.bought === s.bought && l.nb === s.bought?.length && l.aid === s.aid && l.na === s.aid?.length && l.charter === s.charter) return l.m;
  const m = tileHitsOf(s, now);
  lastHits = { s, minute, scan: scanning, fire, flood, bought: s.bought, nb: s.bought?.length, aid: s.aid, na: s.aid?.length, charter: s.charter, m };
  return m;
}
function tileHitsOf(s: Seed, now: number): Map<number, TileHit> {
  // own key while labFireSpot scans (test fire left out): that result must not stand in for the burning town
  const key = `${scanning ? "scan:" : ""}${labEvent("fire") ?? 0}:${labEvent("flood") ?? 0}:${s.id}:${s.created_at}:${(s.bought ?? []).map((b) => b.item + b.at).join(",")}:${(s.aid ?? []).join(",")}:${s.charter?.path ?? ""}${s.charter?.at ?? ""}:${Math.floor(now / 6e4)}`;
  const hit = tcache.get(key); if (hit) return hit;
  const m = new Map<number, TileHit>();
  for (const f of fires(s, now)) {
    const fb = rebuildProgress(s, "f", f, now);
    if (fb >= 1) continue;
    for (const t of f.tiles) {
      if (now < f.end) m.set(t, { fire: true });
      else if (!f.guarded) m.set(t, { build: fb, burnt: true });
    }
  }
  for (const f of floods(s, now)) {
    const wb = rebuildProgress(s, "w", f, now);
    if (now >= f.end + SILT_LEN && wb >= 1) continue;
    // the fascine wall grows during the flood and is cleared away a day after the water drains
    if (now < f.end + DAY) { const lv = now < f.end ? Math.min(1, (now - f.at) / ((f.end - f.at) / 3)) : 1 - (now - f.end) / DAY; if (lv > 0.05) for (const t of floodFront(f).levee) m.set(t, { ...m.get(t), levee: lv }); }
    if (now < f.end) { for (const t of f.tiles) { const w = floodWet(f, t, now); if (w) m.set(t, { ...m.get(t), flood: true, wet: w }); } }
    else {
      const sl = 1 - (now - f.end) / SILT_LEN;
      if (sl > 0) for (const t of f.tiles) m.set(t, { ...m.get(t), silt: sl });
      if (wb < 1) for (const t of f.ruined) m.set(t, { ...m.get(t), build: wb });
    }
  }
  if (tcache.size > 200) tcache.clear();
  tcache.set(key, m); return m;
}

/** Food effect of floods: harvest lost while under water, rich silt harvests afterwards. */
export function floodFood(s: Seed, now: number) {
  let v = 0;
  for (const f of floods(s, now)) {
    if (now < f.end) v -= FLOOD_FOOD_LOSS;
    else if (now < f.end + FLOOD_RICH) v += FLOOD_FOOD_GAIN;
  }
  return v;
}
/** Robber currently in the village (for the map). */
export const activeRaid = (s: Seed, now: number) => raids(s, now).find((r) => now >= r.at && now < r.end) ?? null;
