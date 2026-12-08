/**
 * Growth diagnosis of one simulated town at one moment (offline tool): what the settlement rank counts, what limits the
 * households (dwellings, food capacity, care gate) and how much land the town really has. Reads the game's own functions.
 */
import { CARE_FOOD, CARE_HEALTH, buildable, careMissing, careStage, coastAreaRule, effAge, landShape, radiusOf, reachOf, structureAt, terrain, townDist, type Seed } from "../world";
import { HOME_SIZES, foodCapacity, occupiedHomes, townTiles } from "../households";
import { dwellingSlots } from "../density";
import { townCharacter } from "../character";
import { GEMEINWESEN } from "../gemeinwesen";
import { RANK_NEED, roadsFor, townRank } from "../rank";
import { sickChance } from "../sickness";

export type Diagnosis = ReturnType<typeof diagnose>;
export function diagnose(seed: Seed, seeds: Seed[], now: number, day: number) {
  const eff = effAge(seed, seeds, now), rad = radiusOf(eff), shape = landShape(seed), way = townCharacter(seed).main;
  const tt = townTiles(seed, seeds, now), hh = occupiedHomes(seed, seeds, now, tt.byKind);
  let homes = 0, slots = 0;
  for (const k of Object.keys(HOME_SIZES)) { const n = tt.byKind.get(k as never)?.length ?? 0; homes += n; slots += n * dwellingSlots(way, k as never, rad); }
  // land inside the town shape: buildable at all, built on by this town, taken by another town
  const R = Math.ceil(reachOf(seed, rad)) + 2, X = Math.round(seed.x), Y = Math.round(seed.y);
  let land = 0, own = 0, foreign = 0;
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
    if (townDist(X + i, Y + j, seed) > rad + 0.5) continue;
    if (buildable(terrain(X + i, Y + j))) land++;
    const st = structureAt(X + i, Y + j, seeds, now);
    if (st) { if (st.seed.id === seed.id) own++; else foreign++; }
  }
  const bought = new Set((seed.bought ?? []).filter((b) => b.at <= now).map((b) => b.item));
  const citizens = hh.reduce((a, h) => a + h.size, 0), need = RANK_NEED[4]!;
  return { day, effAgeDays: +(eff / 24).toFixed(1), radius: +rad.toFixed(1), k: +shape.k.toFixed(2), coastAreaRule: coastAreaRule(seed),
    land, ownTiles: own, foreignTiles: foreign, circle: Math.round(Math.PI * (rad + 0.5) ** 2),
    dwellings: homes, dwellingUnits: slots, foodCapacity: foodCapacity(seed, tt.byKind, now, rad), households: hh.length, citizens,
    householdsOfNeed: +(hh.length / need[1]).toFixed(2), citizensOfNeed: +(citizens / need[0]).toFixed(2), perHousehold: +(citizens / Math.max(1, hh.length)).toFixed(2),
    rank: townRank(seed, seeds, now), ways: roadsFor(seed, seeds, now),
    /** share of the assessed tax lost to sickness that day (sickness.ts sickChance, as resident-tax.ts uses it) */
    sickChance: +sickChance(seed, now).toFixed(4),
    careStage: careStage(seed, now), careMissing: careMissing(seed, now),
    food: CARE_FOOD.filter((i) => bought.has(i)), health: [...new Set([...CARE_HEALTH, ...GEMEINWESEN])].filter((i) => bought.has(i)),
    limit: hh.length >= foodCapacity(seed, tt.byKind, now, rad) ? "foodCapacity" : hh.length >= slots ? "dwellingUnits" : "none" };
}
