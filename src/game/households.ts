import { townCharacter } from "./character";
import { dwellingSlots, MAX_SLOTS } from "./density";
import { leaversOf } from "./wander";
import { gemeinwesenCapacity } from "./gemeinwesen";
import { monumentEffects, DOM_CAPACITY, ORANGERY_FOOD, FOUNTAIN_FOOD } from "./monument-price";
import { fountainDone } from "./civic-fountain";
import { ft1FoodUnits } from "./versorgung-ft1";
import { grunddorfGilt } from "./versorgung/grunddorf-ab";
import { familienfeld, isCoreHome, cathedralDone, stepsDone, hash, structureAt, twinSiteGet, pickCfg, reachOf, radiusOf, effAge, townDist, landShape, specialSites, twinSites, roadOwnerAt, MAP, type PlanGast, type Seed, type Kind, homeOrder, seedsKey, fertigeBauten, setPlanCapHook, geteilteKacheln, planDemandCfg, SLOT_RADII, onGeoChange } from "./world";

export type HomeTile = [number, number];
export const HOME_SIZES: Partial<Record<Kind, readonly [number, number]>> = { hut: [2, 2], suburb: [2, 4], farmhouse: [2, 4], cottage: [2, 3], townhouse: [2, 4], townhouse2: [2, 4], fachwerk: [2, 5], steinhaus: [2, 5], handwerker: [2, 4], patrician: [2, 5], villa: [2, 4], tenement: [4, 8], inn: [2, 2], bakery: [2, 2] };
export const FEED_BASE = 24, WILD_MAX = 32, FEED_FIELD = 0.25, FEED_GARDEN = FEED_FIELD, FEED_PASTURE = FEED_FIELD, FEED_FOOD_ITEM = 0.15, FEED_HEALTH_ITEM = 0.1;

/** Farmland a median flat town of the same growth radius would hold; terrain never yields less than this. */
export const FARM_FLOOR_SHARE = 0.56;
export const farmFloor = (r: number) => Math.floor(FARM_FLOOR_SHARE * Math.PI * r * r);
/** The same virtual food catchment for every character; slopes feed it with gardens/dairy,
 * shores with fishing, plains with grain. Existing exceptionally rich farms keep their yield. */
export const foodCatchment = (r: number) => Math.ceil(Math.PI * r * r);
function capacityAt(s: Seed, byKind: Map<Kind, unknown[]>, now: number, r: number, catchment: (r: number) => number) {
  if (!s.user_id) return Infinity;
  const own = new Set((s.bought ?? []).filter(b => b.at <= now).map(b => b.item));
  // D15 (from monumentSince, monument-price.ts): the finished Domspital (Dom step 4) carries households like half a
  // Gemeinwesen unit, the finished Klostergarten feeds like a quarter food building. Finished steps only, never by payment.
  const d15 = monumentEffects(s.realm, now);
  const food = ["fisher", "hunter", "granary", "dairy", "markethall", "guildhall"].filter(i => own.has(i)).length
    + (d15 && own.has("orangery3") && stepsDone(s, "orangery", now) >= 3 ? ORANGERY_FOOD : 0)
    + (d15 && own.has("fountain3") && fountainDone(s, now) >= 3 ? FOUNTAIN_FOOD : 0)   // D5: the finished Brunnensäule counts as a quarter supply building here (FOUNTAIN_FOOD), not in the care gate
    + ft1FoodUnits(s, own, now);   // FT1 (P2-B08/B09, versorgung-ft1.ts): Backhaus 2/3 and the finished Erntedankhalle 2, only from ft1Since(realm)
  const health = gemeinwesenCapacity(s.realm, own, now) // series 1/1/0.25/0.25 + library from the cut-over (gemeinwesen.ts)
    + (d15 && own.has("cathedral4") && cathedralDone(s, now) >= 4 ? DOM_CAPACITY : 0);
  // System B (household capacity): long-term carrying limit, year-round and independent of any stock.
  // Winter acts only on sickness — never on this capacity or on growth.
  const w = 1;
  // Different farming art must not silently reduce a town's household supply.
  const farm = FEED_FIELD * (byKind.get("field")?.length ?? 0) + FEED_GARDEN * (byKind.get("garden")?.length ?? 0) + FEED_PASTURE * (byKind.get("pasture")?.length ?? 0);
  // Founding terrain is never a penalty: hills, coasts and forests feed as many households as flat land of the same size.
  const land = (8 + Math.max(farm, FEED_FIELD * catchment(r))) * w;
  return Math.max(FEED_BASE, Math.floor(Math.min(WILD_MAX * w, land) + land * (FEED_FOOD_ITEM * food + FEED_HEALTH_ITEM * health)));
}
// the trial village of versorgung/grunddorf.ts has no limit: it says how many families the food carries, the real village keeps its own capacity
export const foodCapacity = (s: Seed, byKind: Map<Kind, unknown[]>, now: number, r = 0) => s.grund ? Infinity : capacityAt(s, byKind, now, r, foodCatchment);
// AP3-3: the demand plan may cap its housing demand by this capacity (planDemandCfg.demand = "tragf"); no farm tiles are
// passed — the catchment term always exceeds the farm term, so the value is the same and the plan needs no map to ask for it
// FT4 E1: a village coupled to its food supply builds only for the households the supply has let in (bauziel)
setPlanCapHook((s, now, r) => Math.min(foodCapacity(s, new Map(), now, r), bauziel(s, now)));

/**
 * The trial worlds of one move-in decision (versorgung/grunddorf.ts) differ in Seed.zuzug alone, and the town plan reads of it only the
 * building target (bauziel) — never the number of households. Worlds with the same targets therefore have the same tiles; each plan is
 * laid out once (grunddorf-kacheln.test.ts compares every answer with the full computation).
 */
export function townTiles(s: Seed, seeds: Seed[], now: number): ReturnType<typeof legeKacheln> {
  const m = geteilteKacheln(seeds) as Map<string, ReturnType<typeof legeKacheln>> | undefined; if (!m) return legeKacheln(s, seeds, now);
  const ziele = (z: Seed) => z.zuzug!.filter((e, i, l) => !i || l[i - 1]!.bau !== e.bau).map((e) => `${e.at}@${e.bau}`).join(",");
  const key = `${s.id}|${now}|${seeds.map((z) => (z.zuzug?.length ? `${z.id}:${ziele(z)}` : "")).join("|")}`;
  let t = m.get(key); if (!t) m.set(key, t = legeKacheln(s, seeds, now));
  return t;
}
function legeKacheln(s: Seed, seeds: Seed[], now: number) {
  const rad = radiusOf(effAge(s, seeds, now)), r = reachOf(s, rad);
  let x0 = Math.floor(s.x - r - 2), x1 = Math.ceil(s.x + r + 2), y0 = Math.floor(s.y - r - 2), y1 = Math.ceil(s.y + r + 2);
  const byKind = new Map<Kind, HomeTile[]>(), sites: HomeTile[] = [];
  // Exact pre-filter: structureAt only gives this town a tile inside townDist <= rad + 0.5,
  // unless the tile is one of its bought sites, a twin-town site or a trade-road tile credited to it — those are always checked.
  const own = specialSites(s), twins = pickCfg.lazyTwin ? null : twinSites(seeds, now);
  // A bought site may stand beyond the growth radius (the fisher's hut sits at the shore, up to 16 tiles out; auto spots reach 9):
  // widen the scan box to still-standing own sites, otherwise a young village never sees its hut and hires no fisher.
  for (const [k, v] of own) {
    if (v.until != null && now >= v.until) continue;
    const ox = k % MAP, oy = Math.floor(k / MAP);
    if (ox < x0) x0 = ox; if (ox > x1) x1 = ox;
    if (oy < y0) y0 = oy; if (oy > y1) y1 = oy;
  }
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (townDist(x, y, s) > rad + 0.5) { const k = y * MAP + x; if (!own.has(k) && (twins ? twins.get(k) : twinSiteGet(k, seeds, now))?.seed.id !== s.id && roadOwnerAt(x, y, seeds) !== s.id) continue; }
    const st = structureAt(x, y, seeds, now);
    if (!st || st.seed.id !== s.id) continue;
    if (st.build !== undefined) { sites.push([x, y]); continue; }
    const kind = st.homeKind ?? st.kind;
    const tiles = byKind.get(kind) ?? [];
    tiles.push([x, y]); byKind.set(kind, tiles);
  }
  // the trial village (Seed.grund): its buildings take no lot, but they stand and give work
  if (s.grund) for (const b of fertigeBauten(s, seeds, now)) byKind.set(b.kind, [...(byKind.get(b.kind) ?? []), b.at]);
  siteTilesOf.set(byKind, sites);
  return { r, x0, x1, y0, y1, byKind, sites };
}
/**
 * No more households than this can live in village s at `now` – without looking at a single tile. Every roster above and below
 * ends at the capacity (occupiedHomes: legacyCap and cap; plannedRoster: the households of the cutover, then up to cap), and
 * the capacity reads the map only through the farm tiles. Those lie within townDist <= r + 0.5; townDist grows by at most 1
 * per tile and is stretched by k on one side, so at most π·(r + 0.5 + √½)²·(1 + k)/2 tiles fit. Infinity for sample towns,
 * which have no capacity.
 */
export function householdsAtMost(s: Seed, seeds: Seed[], now: number): number {
  if (!s.user_id) return Infinity;
  const at = (t: number) => {
    const r = radiusOf(effAge(s, seeds, t)), tiles = Math.ceil(Math.PI * (r + 0.5 + Math.SQRT1_2) ** 2 * (1 + landShape(s).k) / 2);
    return foodCapacity(s, new Map([["field", { length: tiles } as unknown[]]]), t, r);
  };
  const since = planDemandCfg.since;
  return now >= since && Date.parse(s.created_at) < since ? Math.max(at(now), at(since - 1)) : at(now);
}
/** AP3-3c: the building sites found together with a byKind map (townTiles), so the planned roster can keep the places of
 *  houses that stand in the plan but cannot be lived in right now (first construction, rebuild after fire or flood). */
let siteTilesOf = new WeakMap<Map<Kind, HomeTile[]>, HomeTile[]>();

/** A farmhouse with its own barn beside it keeps a farmhand or maid (Gesinde). */
export const YARD_HAND = 1;
const hasYardBarn = (h: readonly number[], barns: Set<string>) => {
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && barns.has(`${h[0]! + i},${h[1]! + j}`)) return true;
  return false;
};
/** `gast`: the family waits for its own house and lodges here (Platztausch); it is drawn from the first tile and floor of that house. */
export type Household = { home: HomeTile; kind: Kind; size: number; unit?: number; gast?: { von: HomeTile; unit: number } };
/** Units of lodgers from a waiting house: far above every floor of a house and every lodger of rule 3. */
const GAST_UNIT = 32;
type Haus = { home: HomeTile; kind: Kind; gast?: PlanGast };
/** FT4 E1: households the supply allows at `now` (Seed.zuzug, versorgung/zuzug.ts). Infinity without an entry: no coupling. */
export function zugelassen(s: Seed, now: number): number {
  let n = Infinity;
  for (const z of s.zuzug ?? []) if (z.at <= now) n = z.n;
  return n;
}
/** FT4 E1: dwellings the demand plan may build for at `now` (Seed.zuzug). It never falls, so nothing built is taken back. Infinity: no coupling. */
export function bauziel(s: Seed, now: number): number {
  let n = Infinity;
  for (const z of s.zuzug ?? []) if (z.at <= now) n = z.bau;
  return n;
}
export function occupiedHomes(s: Seed, seeds: Seed[], now: number, byKind: Map<Kind, HomeTile[]>, leave = !s.grund, hoechstens = zugelassen(s, now)): Household[] {
  const r = radiusOf(effAge(s, seeds, now));
  const homes = Object.keys(HOME_SIZES).flatMap(k => (byKind.get(k as Kind) ?? []).map(home => ({ home, kind: k as Kind })));
  // AP3-3b: once the demand plan holds for the village, the roster is one fixed sequence (plannedRoster): nobody is moved
  // by a new house or a new floor. Before the cutover the old rule below stands unchanged.
  const order = s.user_id ? homeOrder(s, seeds, now) : null;
  if (order) return plannedRoster(s, seeds, now, byKind, homes, order, r, leave, hoechstens).out;
  homes.sort((a, b) => Math.hypot(a.home[0] - s.x, a.home[1] - s.y) - Math.hypot(b.home[0] - s.x, b.home[1] - s.y) || a.home[0] - b.home[0] || a.home[1] - b.home[1]);
  const vacant = new Set<string>();
  if (homes.length > 6 && leave) for (const w of leaversOf(s, seeds, now)) {
    const h = homes[3 + Math.floor(hash(w.sd, 5, 1508) * (homes.length - 3))];
    if (h) vacant.add(h.home.join(","));
  }
  const cap = foodCapacity(s, byKind, now, r);
  const legacyCap = capacityAt(s, byKind, now, r, farmFloor);
  const roster = homes.filter(h => !vacant.has(h.home.join(",")));
  const barns = new Set((byKind.get("barn") ?? []).map(t => t.join(",")));
  const family = ({ home, kind }: { home: HomeTile; kind: Kind }): Household => {
    const range = HOME_SIZES[kind];
    const size = (range ? range[0] + Math.floor(hash(home[0], home[1], 400) * (range[1] - range[0] + 1)) : 0) + (kind === "farmhouse" && hasYardBarn(home, barns) ? YARD_HAND : 0);
    return { home, kind, size };
  };
  const occupied = homes.slice(0, legacyCap).filter(h => !vacant.has(h.home.join(","))).map(family);
  // Retain every established ground-floor family before filling new apartments.
  // Food is a shared household budget: additional floors never create free meals.
  if (!s.user_id) return occupied;
  const way = townCharacter(s).main;
  const extra: Household[] = [];
  for (let unit = 1; unit < MAX_SLOTS; unit++) for (const h of occupied) {
    if (occupied.length + extra.length >= cap) break;
    if (dwellingSlots(way, h.kind, r) <= unit) continue;
    const range = HOME_SIZES[h.kind];
    if (!range) continue;
    const size = range[0] + Math.floor(hash(h.home[0], h.home[1], 400 + unit * 40) * (range[1] - range[0] + 1));
    extra.push({ ...h, size, unit });
  }
  const retained = new Set(occupied.map(h => h.home.join(",")));
  const outskirts = roster.filter(h => !retained.has(h.home.join(","))).slice(0, Math.max(0, cap - occupied.length - extra.length)).map(family);
  return [...occupied, ...extra, ...outskirts];
}

/** Households of a village at the instant before the cutover of the demand plan, by the old rule (its order is kept for good). */
let cutRosters = new Map<string, Household[]>();
/** AP3-16: the dwelling each wanderer leaves empty, per village, world content (seedsKey) and journey — fixed once known. */
let leaveMemo = new Map<string, Map<string, string | null>>();
/** Test hook (after changing planDemandCfg). */
export const clearRosterCache = () => { cutRosters = new Map(); leaveMemo = new Map(); };
onGeoChange(() => { cutRosters = new Map(); leaveMemo = new Map(); siteTilesOf = new WeakMap(); });
/**
 * AP3-16 (decision Stephan 17.12.2026): a wanderer is exactly one absent family — only its dwelling (house + unit) stands
 * empty for the journey; the other families of the house stay. The family is drawn among the families living in the
 * village when it set out (the roster at its departure, without any absence), never among the houses of today: the same
 * family for the whole journey, back in its own dwelling afterwards. The three first houses of that roster (the founding
 * houses) never empty, as before; a village with fewer than seven houses then loses nobody. Two wanderers on the road at
 * once never take the same family: a wanderer that set out later and drew the family of one still away at its departure
 * takes the next family of its roster. Everything here reads the moment of departure only (the past does not change), so
 * the answer is the same at every later hour.
 */
type Journey = { sd: number; t0: number };
function familiesAt(s: Seed, seeds: Seed[], t0: number): Household[] { return occupiedHomes(s, seeds, t0, townTiles(s, seeds, t0).byKind, false); }
function primaryDwelling(s: Seed, seeds: Seed[], w: Journey): string[] {
  const fam = familiesAt(s, seeds, w.t0), houses: string[] = [];
  for (const h of fam) { const t = h.home.join(","); if (!houses.includes(t)) houses.push(t); }
  if (houses.length <= 6) return [];
  const first = new Set(houses.slice(0, 3)), cands = fam.filter(h => !first.has(h.home.join(","))).map(h => `${h.home.join(",")}|${h.unit ?? 0}`);
  if (!cands.length) return [];
  const i = Math.floor(hash(w.sd, 5, 1508) * cands.length);
  return [...cands.slice(i), ...cands.slice(0, i)];
}
function leaveDwelling(s: Seed, seeds: Seed[], w: Journey): string | null {
  // AP3-17: the world content (seedsKey) keys an inner map once instead of being copied into every key
  const wk = seedsKey(seeds), key = `${s.id}|${s.x}|${s.y}|${s.created_at}|${planDemandCfg.since}|${w.sd}|${w.t0}`;
  let memo = leaveMemo.get(wk);
  if (!memo) { if (leaveMemo.size >= 4) leaveMemo.delete(leaveMemo.keys().next().value!); memo = new Map(); leaveMemo.set(wk, memo); }
  const hit = memo.get(key); if (hit !== undefined) return hit;
  const ring = primaryDwelling(s, seeds, w);
  // the families still away at this departure (wanderers that set out before it), by their own first draw
  const taken = new Set<string>();
  for (const o of leaversOf(s, seeds, w.t0)) if (o.t0 < w.t0 || (o.t0 === w.t0 && o.sd < w.sd)) { const p = primaryDwelling(s, seeds, o)[0]; if (p) taken.add(p); }
  const got = ring.find(k => !taken.has(k)) ?? null;
  if (memo.size > 2000) memo.clear();
  memo.set(key, got);
  return got;
}
function cutoverRoster(s: Seed, seeds: Seed[]): Household[] {
  const since = planDemandCfg.since;
  if (Date.parse(s.created_at) >= since) return [];
  const key = `${s.id}|${s.x}|${s.y}|${since}${s.grund ? "|grund" : ""}`; let c = cutRosters.get(key);
  if (!c) { c = occupiedHomes(s, seeds, since - 1, townTiles(s, seeds, since - 1).byKind); if (cutRosters.size > 400) cutRosters.clear(); cutRosters.set(key, c); }
  return c;
}
/**
 * The roster under the demand plan (AP3-3b). One sequence of dwellings, filled up to the capacity:
 *  1. every household of the cutover, in the order of that moment, as long as its house stands;
 *  2. every further dwelling in the order it became available — a floor that the growing radius adds to older houses, then
 *     the houses built since with their floors, in building order (a lived-in landmark by the hour it was finished, the
 *     further dwelling a founding house gains as a townhouse by the hour of stage 3 — homeOrder).
 * A dwelling that comes later is always behind the earlier ones, so no family is moved by a new house or a new floor;
 * a family leaves the roster only if its house is gone (a bought building, a relocation or a twin-town site took its place)
 * or the capacity falls. The two founding houses change their kind with the stage and stay the same house for their family. Wanderers (leaversOf) leave a house empty
 * for a while as before. Family size and identity come from house and floor exactly as in the old rule.
 */
function plannedRoster(s: Seed, seeds: Seed[], now: number, byKind: Map<Kind, HomeTile[]>, homes: { home: HomeTile; kind: Kind }[], order: NonNullable<ReturnType<typeof homeOrder>>, r: number, leave: boolean, hoechstens: number): { out: Household[]; n: number } {
  const keys = new Map(homes.map(h => [h.home, order.key(h.home[0], h.home[1])]));
  homes.sort((a, b) => { const p = keys.get(a.home)!, q = keys.get(b.home)!; return p[0] - q[0] || p[1] - q[1] || a.home[0] - b.home[0] || a.home[1] - b.home[1]; });
  // FT4 E1: the supply only ever closes the end of the sequence; the households of the cutover below are never cut
  const cap = Math.min(foodCapacity(s, byKind, now, r), hoechstens), way = townCharacter(s).main, barns = new Set((byKind.get("barn") ?? []).map(t => t.join(",")));
  for (const k of order.scheunen) barns.add(`${k % MAP},${Math.floor(k / MAP)}`);
  const feld = familienfeld(s, seeds, now), family = (home: HomeTile, kind: Kind, unit: number, gast?: PlanGast): Household => {
    // a moved house keeps the family, and the farmhand, of its first tile (Platztausch)
    const range = HOME_SIZES[kind], f = gast ? gast.von : feld(home), size = (range ? range[0] + Math.floor(hash(f[0]!, f[1]!, 400 + unit * 40) * (range[1] - range[0] + 1)) : 0) + (unit === 0 && kind === "farmhouse" && hasYardBarn(f, barns) ? YARD_HAND : 0);
    if (gast) return { home, kind, size, unit: GAST_UNIT + gast.nr * MAX_SLOTS + unit, gast: { von: gast.von, unit } };
    return unit ? { home, kind, size, unit } : { home, kind, size };
  };
  // AP3-3c: a house of this village that is being built or rebuilt (after a fire or flood) keeps its place in the sequence:
  // its dwellings count against the capacity but nobody lives there for the time being. So a family never moves into a
  // place only to be pushed out again when the house is finished, and the family of a burnt house comes back to it.
  const pending: { home: HomeTile; kind: Kind }[] = [];
  for (const t of siteTilesOf.get(byKind as Map<Kind, HomeTile[]>) ?? []) {
    const st = structureAt(t[0], t[1], seeds, now), k = st && st.seed.id === s.id ? (st.homeKind ?? st.kind) : null;
    if (k && HOME_SIZES[k]) { pending.push({ home: t, kind: k }); keys.set(t, order.key(t[0], t[1])); }
  }
  const away = new Set(pending.map(p => p.home.join(",")));
  // Platztausch: a house due by now whose new ground is not ready yet takes its place in the sequence all the same; its families lodge in the nearest house
  const gaeste: Haus[] = order.gaeste.map((g) => { const [x, y] = g.von; let wirt = homes[0]?.home ?? pending[0]?.home ?? [s.x, s.y], best = Infinity; for (const h of homes) { const d = (h.home[0] - x) ** 2 + (h.home[1] - y) ** 2; if (d < best) { best = d; wirt = h.home; } } const home: HomeTile = [wirt[0]!, wirt[1]!]; keys.set(home, g.key); return { home, kind: g.kind, gast: g }; });
  const name = (h: Haus) => (h.gast ? `gast${h.gast.nr}` : h.home.join(","));
  const all: Haus[] = pending.length || gaeste.length ? [...homes, ...pending, ...gaeste].sort((a, b) => { const p = keys.get(a.home)!, q = keys.get(b.home)!; return p[0] - q[0] || p[1] - q[1] || a.home[0] - b.home[0] || a.home[1] - b.home[1]; }) : homes;
  // AP3-15 (C): a family that sets out (wander.ts leaversOf) leaves the same house for the whole of its journey. The house is
  // drawn among the homes that stood when it set out — the head of `all` (homeOrder.stoodAt), houses under (re)construction
  // included — never by an index into today's list, which every new house would shift (the family back home mid-journey,
  // another one gone). A house that has burnt meanwhile stays the drawn one: its family is away anyway and comes back to it.
  // AP3-16: one dwelling per wanderer (leaveDwelling), keyed "x,y|unit"
  const vacant = new Set<string>();
  if (leave) for (const w of leaversOf(s, seeds, now)) { const k = leaveDwelling(s, seeds, w); if (k) vacant.add(k); }
  const kindAt = new Map(all.map(h => [name(h), h])), used = new Set<string>(), out: Household[] = [];
  let n = 0;
  for (const c of cutoverRoster(s, seeds)) {
    if (s.grund && n >= cap) break;   // the trial village counts exactly as many households as it admitted
    const t = c.home.join(","), h = kindAt.get(t);
    // the house is gone (a bought building took its place). AP3-10 (O1): a founding house changes its kind with the stage
    // (hut → farmhouse → townhouse) and is still the same house — its family stays, as under the old rule
    if (!h || (h.kind !== c.kind && !isCoreHome(s, h.home[0], h.home[1]))) continue;
    n++; used.add(`${t}|${c.unit ?? 0}`);
    if (!vacant.has(`${t}|${c.unit ?? 0}`) && !away.has(t)) out.push(family(h.home, h.kind, c.unit ?? 0));
  }
  const unitEra = (kind: Kind, unit: number) => { if (dwellingSlots(way, kind, 0) > unit) return 0; for (let j = 0; j < SLOT_RADII.length; j++) if (dwellingSlots(way, kind, SLOT_RADII[j]!) > unit) return j + 1; return SLOT_RADII.length + 1; };
  const pool: { h: Haus; unit: number; era: number; grp: number; i: number }[] = [];
  // AP3-10 (O1): a founding house that became a townhouse at stage 3 gains a dwelling the radius had allowed earlier. It
  // comes to stand at that hour, not at the hour of the radius: behind every home that stood by then (lateAt), so the
  // family moving in takes nobody's place
  const late = order.coreLate; let lateAt = -1;
  if (late) all.forEach((h, i) => { if (h.gast ? h.gast.late : late.stood(h.home[0], h.home[1])) lateAt = i; });
  all.forEach((h, i) => {
    const slots = dwellingSlots(way, h.kind, r), t = name(h), he = h.gast ? h.gast.era : order.era(h.home[0], h.home[1]);
    const core = late !== null && !h.gast && isCoreHome(s, h.home[0], h.home[1]);
    for (let unit = 0; unit < slots; unit++) if (!used.has(`${t}|${unit}`)) {
      const ue = unitEra(h.kind, unit);
      if (core && unit > 0 && ue <= late!.era) pool.push({ h, unit, era: late!.era, grp: 1, i: lateAt + 0.5 });
      else pool.push({ h, unit, era: Math.max(he, ue), grp: he < ue ? 0 : 1, i });
    }
  });
  pool.sort((a, b) => a.era - b.era || a.grp - b.grp || a.i - b.i || a.unit - b.unit);
  for (const p of pool) { if (n >= cap) break; n++; const f = family(p.h.home, p.h.kind, p.unit, p.h.gast); if (!vacant.has(`${f.home.join(",")}|${f.unit ?? 0}`) && !away.has(name(p.h))) out.push(f); }
  // FT4 E1, rule 3 (versorgung/grunddorf.ts, switched off): whoever is admitted lives here. A family without a dwelling of its
  // own lodges with a neighbour until the plan has built one, so no building ever costs a household
  if (n < cap && Number.isFinite(hoechstens) && !s.grund && s.zuzug!.some((z) => z.at <= now && grunddorfGilt(z.at))) {
    const wirte = all.filter((h) => !h.gast && !away.has(h.home.join(",")));
    for (let k = 0; n < cap && wirte.length; k++, n++) { const h = wirte[k % wirte.length]!; out.push(family(h.home, h.kind, dwellingSlots(way, h.kind, r) + Math.floor(k / wirte.length))); }
  }
  return { out, n };
}
/**
 * Dwellings of the sequence that are taken with at most `hoechstens` households, families on a journey and houses under
 * repair included. null while the village still follows the rule before the demand plan (no fixed sequence yet).
 */
export function belegtePlaetze(s: Seed, seeds: Seed[], now: number, byKind: Map<Kind, HomeTile[]>, hoechstens = zugelassen(s, now)): number | null {
  const order = s.user_id ? homeOrder(s, seeds, now) : null;
  if (!order) return null;
  const homes = Object.keys(HOME_SIZES).flatMap(k => (byKind.get(k as Kind) ?? []).map(home => ({ home, kind: k as Kind })));
  return plannedRoster(s, seeds, now, byKind, homes, order, radiusOf(effAge(s, seeds, now)), false, hoechstens).n;
}

export const householdsOf = (s: Seed, seeds: Seed[], now: number) => occupiedHomes(s, seeds, now, townTiles(s, seeds, now).byKind);