// A family that moves along a trade road arrives in the new town under the name its wagon carried — the name both
// chronicles report ("Familie Stegemann ist aus Kühlgrund gekommen"). Until now the new town's roll never listed the
// newcomers: every household took its name from its own house tile.
// Derived, nothing stored, display only: this changes one household's surname per arrival, never how many households
// or residents a town has (households.ts is untouched).
import type { HomeTile } from "./households";
import { onRealmSwitch } from "./time";
import { walkersOn, type Walker } from "./wander";
import { bornAt, effAge, hash, links, radiusOf, seedsKey, type Seed } from "./world";

const DAY = 864e5;

const arrMemo = new Map<string, { w: Walker; age: number }[]>();
onRealmSwitch(() => arrMemo.clear()); // realm isolation (time.ts inRealm)
/**
 * Every family wagon that has arrived in town s by `now`, oldest first (whole history of its roads), each with the
 * town's growth hours at the moment of arrival.
 */
export function arrivalsOf(s: Seed, seeds: Seed[], now: number): { w: Walker; age: number }[] {
  const today = Math.floor(now / DAY),
    ck = `${s.id}|${today}|${seedsKey(seeds)}`;
  let all = arrMemo.get(ck);
  if (!all) {
    all = [];
    for (const l of links(seeds)) {
      if (l.a.id !== s.id && l.b.id !== s.id) continue;
      for (let d = Math.floor(l.since / DAY); d <= today; d++)
        for (const w of walkersOn(l, d))
          if (w.kind === "family" && w.to.id === s.id && w.t0 >= l.since)
            all.push({ w, age: effAge(s, seeds, w.t1) });
    }
    all.sort((a, b) => a.w.t1 - b.w.t1 || a.w.sd - b.w.sd);
    if (arrMemo.size > 400) arrMemo.clear();
    arrMemo.set(ck, all);
  }
  return all.filter((a) => a.w.t1 <= now);
}

/** Where in town a wagon's family settles: a fixed point between half and most of the way out, from the wagon alone. */
function settlePoint(s: Seed, w: Walker, age: number): [number, number] {
  const a = hash(w.sd, 6, 1509) * Math.PI * 2,
    d = radiusOf(age) * (0.5 + 0.35 * hash(w.sd, 7, 1509));
  return [s.x + Math.cos(a) * d, s.y + Math.sin(a) * d];
}

/**
 * Which newcomers live where: each arrived family takes over the occupied house nearest to its settling point that no
 * earlier newcomer holds, from the moment the wagon arrives. The town has as many households as before — the newcomers
 * take the place of the family that lived there. The point is fixed per wagon and only houses that stood on arrival
 * count, so the family stays put while the town grows around it. Key "x,y" → the wagon.
 */
export function newcomerHomes(
  s: Seed,
  seeds: Seed[],
  now: number,
  homes: HomeTile[],
): Map<string, Walker> {
  const out = new Map<string, Walker>();
  for (const { w, age } of arrivalsOf(s, seeds, now)) {
    const [px, py] = settlePoint(s, w, age);
    let best: HomeTile | null = null,
      bd = Infinity;
    for (const h of homes) {
      // only houses that stood when the wagon arrived: a house built later never draws the family away again
      if (out.has(`${h[0]},${h[1]}`) || bornAt(h[0], h[1], s, seeds) > age) continue;
      const d = (h[0] - px) ** 2 + (h[1] - py) ** 2;
      if (
        d < bd ||
        (d === bd && best && (h[0] < best[0] || (h[0] === best[0] && h[1] < best[1])))
      ) {
        best = h;
        bd = d;
      }
    }
    if (best) out.set(`${best[0]},${best[1]}`, w);
  }
  return out;
}

/** Surnames of the newcomer households of town s at `now`: "x,y" → the name the wagon carried. */
export function newcomerNames(
  s: Seed,
  seeds: Seed[],
  now: number,
  homes: HomeTile[],
): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, w] of newcomerHomes(s, seeds, now, homes)) out.set(k, w.name);
  return out;
}
