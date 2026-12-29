import { townCharacter } from "./character";
import { rankInput, rankOf } from "./rank";
import { links, roadAllowed, roadBridge, roadReach, roadReachable, tradeProfile, TRADE_DIST, SPECIAL_KIND, specialDone, type Kind, type Seed } from "./world";
import { rideTime } from "./wander";

/** Why `me` cannot decide a direct road to a town: too far (distance rounded up, own reach), a bridge longer than MAX_BRIDGE (sea, wide water), no
 *  passable way at all (open sea, closed land), or only the other mayor may decide it (longer reach of a remote town). */
export type RoadBlock = { why: "far"; dist: number; reach: number } | { why: "water" } | { why: "noWay" } | { why: "theirs" };
/** Null when a road can be decided. The rules are those of the road menu (world.ts roadAllowed, roadReachable); display only. */
export function roadBlock(me: Seed, o: Seed, seeds: Seed[]): RoadBlock | null {
  const d = Math.hypot(o.x - me.x, o.y - me.y), mine = roadAllowed(me, o, seeds), theirs = !!o.user_id && roadAllowed(o, me, seeds);
  if (d > TRADE_DIST || (!mine && !theirs)) return { why: "far", dist: Math.ceil(d), reach: roadReach(me, seeds) };
  if (!roadReachable(me, o)) return { why: roadBridge(me, o) === null ? "noWay" : "water" };
  return mine ? null : { why: "theirs" };
}

/** Neighbourly comparison of two towns — pure codes for the town profile, never a ranking. */
export type Profile = {
  way: string; side: string | null; charter: string | null; rank: number; citizens: number; homes: number;
  buildings: Kind[]; exports: string[]; imports: string[];
  vs: null | { sameWay: boolean; sameCharter: boolean; rankDiff: number; theyGive: string[]; weGive: string[]; road: boolean; block: RoadBlock | null; rideMin: number; gifts: number };
};

export function profileOf(s: Seed, me: Seed | null, seeds: Seed[], now: number): Profile {
  const c = townCharacter(s), ri = rankInput(s, seeds, now), tp = tradeProfile(s, now);
  const buildings = [...new Set((s.bought ?? []).filter((b) => SPECIAL_KIND[b.item] && specialDone(s, seeds, b.at, SPECIAL_KIND[b.item]) <= now).map((b) => SPECIAL_KIND[b.item]!))];
  let vs: Profile["vs"] = null;
  if (me && me.id !== s.id) {
    const mp = tradeProfile(me, now);
    const road = links(seeds).some((l) => now >= l.since && ((l.a.id === me.id && l.b.id === s.id) || (l.b.id === me.id && l.a.id === s.id)));
    vs = {
      sameWay: townCharacter(me).main === c.main,
      sameCharter: !!s.charter && s.charter.path === me.charter?.path,
      rankDiff: rankOf(ri) - rankOf(rankInput(me, seeds, now)),
      theyGive: tp.exports.filter((g) => mp.imports.includes(g)),
      weGive: mp.exports.filter((g) => tp.imports.includes(g)),
      road, block: road ? null : roadBlock(me, s, seeds),
      rideMin: Math.round(rideTime(me, s) / 6e4),
      gifts: (me.sent ?? []).filter((g) => g.to === s.id).length + (s.sent ?? []).filter((g) => g.to === me.id).length,
    };
  }
  return { way: c.main, side: c.side ?? null, charter: s.charter && now > s.charter.at ? s.charter.path : null, rank: rankOf(ri), citizens: ri.citizens, homes: ri.homes, buildings, exports: tp.exports, imports: tp.imports, vs };
}
