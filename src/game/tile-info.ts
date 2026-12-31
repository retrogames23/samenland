import { herdAt, farmAnimalsAt } from "./animals";
// Pure hover facts for one tile: what is there, which animals live on it, and its effect on play.
import { terrain, isWater, riverDistAt, resourceAt, acreOf, specialTile, pondTiles, type Seed, type Terrain } from "./world";
import { inCourt } from "./court";
import { structureView, tileOrigin } from "./burg-ansicht";
import { roleOf } from "./rotation";
import { isDen, denOk, denBeast } from "./wildlife";
import { worldHour, isWorkHour } from "./time";
import { rebuildAt, isRepair } from "./disasters";

const WILD_OK = new Set(["forest", "meadow", "grass", "hill", "fertile"]);
import { townOf, onFireTile } from "./people";
import type { Animal, Effect } from "./lang/tileinfo";

export type TileFacts = {
  terrain: Terrain; kind: string | null; seed: string | null; animals: Animal[]; effects: Effect[];
  /** set while the tile is being rebuilt after a fire ("f") or flood ("w"): time left in ms */
  rebuild: { kind: "f" | "w"; left: number } | null;
};

export function tileFacts(x: number, y: number, seeds: Seed[], now: number, planted: boolean): TileFacts {
  const t = terrain(x, y), st = structureView(x, y, seeds, now);
  const kind = planted ? null : st?.kind ?? null;
  const animals = new Set<Animal>();
  const hr = worldHour(now);
  if (hr >= 5.5 && hr <= 20.5) {
    // only animals standing on this very tile right now (same position the map draws)
    const free = (a: number, b: number) => WILD_OK.has(terrain(a, b)) && !structureView(a, b, seeds, now);
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const dx = x + i, dy = y + j;
      if (!isDen(dx, dy) || !denOk(dx, dy, free)) continue;
      const b = denBeast(dx, dy, now, free);
      if (Math.round(b.x) === x && Math.round(b.y) === y) animals.add(b.boar ? "boar" : "deer");
    }
  }
  if (kind === "pasture" && st && st.build === undefined && st.v > 0.35) animals.add(herdAt(x, y));
  if (kind === "coop") animals.add("hen");
  if (!st?.flood && !inCourt(x, y)) {
    const animal = farmAnimalsAt(x, y, seeds, now, pondTiles(seeds), (fx, fy) => onFireTile(fx, fy, seeds, now));
    if (animal) animals.add(animal);
  }
  const sd = st?.seed ?? null;
  if (sd && townOf(sd, seeds, now).cows.some(([cx, cy]) => cx === x && cy === y)) animals.add("cow");
  const fx: Effect[] = [];
  if (planted) fx.push("planted");
  if (st && sd && kind === "field") { const r = roleOf(acreOf(x, y, sd).id, now); fx.push(r === "winter" ? "rye" : r === "summer" ? "oats" : "fallow"); }
  // bought sites rest from the evening to the morning bell; organic houses keep growing
  if (st && sd && st.build !== undefined && !isWorkHour(now)) { const t0 = specialTile(sd, st.kind); if (t0 && t0[0] === x && t0[1] === y) fx.push("nightRest"); }
  if (t === "mountain" || t === "deep") fx.push("noBuild");
  else if (t === "water") fx.push("fish", "noBuild");
  else if (t === "hill") fx.push("slope");
  else if (t === "forest") fx.push("wood");
  else if (t === "fertile") fx.push("fertile");
  if (!isWater(t) && riverDistAt(x, y) >= 0 && riverDistAt(x, y) < 1.5) fx.push("shore");
  if (resourceAt(x, y) === "stone") fx.push("stone");
  const rebuild = st && sd && isRepair(st) && !st.fire ? rebuildAt(sd, ...tileOrigin(x, y, seeds, now), now, seeds) : null;
  return { terrain: t, kind, seed: sd?.name ?? null, animals: [...animals], effects: fx, rebuild };
}
