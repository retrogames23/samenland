// The place of a supporter decoration has one source for drawing, tile info and "show" — and that source must follow the
// world: villages that move, come, go or build, houses that grow, another map (review of PR #215, 12/2026).
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { structureAt, terrain, buildable, pondTiles, canPlaceSpecial, MAP, type Seed } from "./world";
import { DECOR_GROUND, TILE_DECOR, decorMap, decorSpot, seatTile, type RewardKey } from "./supporter";
import { decorOn, decorPlace, setPlanted, setSupportOwned } from "./render";
import { setRealm } from "./time";

const now = Date.parse("2026-12-22T09:03:00Z"), MIN = 6e4, DAY = 864e5;
const WIDE: RewardKey[] = ["fountain", "linden", "rosearch", "beegarden"], NEIGH = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]] as const;
const OPEN = new Set(["street", "path", "square", "field", "garden", "pasture", "hay", "fence"]);
const id = (n: number) => `${((n * 2654435761) >>> 0).toString(16).padStart(8, "0")}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const mk = (n: number, x: number, y: number, days: number, o: Partial<Seed> = {}) => ({ id: id(n), name: `v${n}`, owner: "t", x, y, hue: 0, created_at: new Date(now - days * DAY - n * 1000).toISOString(), user_id: null, realm: "europe-2", bought: [], ...o }) as unknown as Seed;
const fresh = () => { setRealm("europe"); setRealm("europe-2"); };
const give = (...a: [Seed, ...RewardKey[]][]) => new Map(a.map(([s, ...k]) => [s.id, new Set<string>(k)]));
const spot = (s: Seed, k: RewardKey, seeds: Seed[], own: Map<string, Set<string>>, at = now) => decorSpot(s.id, k, seeds, own, at, MAP);
/** Everything that must hold for every decoration of a world at a moment. */
function sound(seeds: Seed[], own: Map<string, Set<string>>, at = now) {
  const m = decorMap(seeds, own, at, MAP), used = new Set<number>(); let n = 0, far = 0;
  setSupportOwned(own);
  for (const s of seeds) for (const k of TILE_DECOR) {
    const p = spot(s, k, seeds, own, at); if (!own.get(s.id)?.has(k)) { expect(p).toBeNull(); continue; }
    if (!p) continue; n++;
    const [x, y] = p, t = y * MAP + x, st = structureAt(x, y, seeds, at);
    expect(x >= 0 && y >= 0 && x < MAP && y < MAP).toBe(true);
    expect(m.get(t)).toBe(k); expect(decorOn(x, y, seeds, at)).toBe(k); expect(decorPlace(s.id, k, seeds, at)).toEqual(p); // drawn there
    expect(used.has(t)).toBe(false); used.add(t);
    expect(!st || (DECOR_GROUND.has(st.kind) && st.build === undefined), st?.kind).toBe(true);
    expect(buildable(terrain(x, y))).toBe(true); expect(pondTiles(seeds).has(t)).toBe(false);
    if (WIDE.includes(k)) for (const [i, j] of NEIGH) { const q = structureAt(x + i, y + j, seeds, at); expect(!q || OPEN.has(q.kind), q?.kind).toBe(true); }
    const [a, b] = seatTile(s); if (Math.max(Math.abs(x - a), Math.abs(y - b)) > 4) { far++; expect(!st || st.seed.id === s.id).toBe(true); expect(terrain(x, y)).not.toBe("forest"); }
  }
  expect(m.size).toBe(n); return { n, far };
}
beforeEach(fresh);
afterAll(() => { setPlanted(new Map()); setSupportOwned(new Map()); setRealm("europe"); });

describe("the place follows the world within the same ten minutes", () => {
  const a = mk(1, 420, 380, 60);
  it("a village that moved", () => {
    const own = give([a, "linden"]), p = spot(a, "linden", [a], own)!;
    const b = { ...a, x: a.x + 60, y: a.y + 40 } as Seed, q = spot(b, "linden", [b], own)!;
    expect(Math.hypot(q[0] - b.x, q[1] - b.y)).toBeLessThan(24); expect(q).not.toEqual(p); sound([b], own);
  });
  it("one village gone, another come: same number of villages", () => {
    const own = give([a, "linden"]), other = mk(2, 700, 500, 60), p = spot(a, "linden", [a, other], own)!;
    // the newcomer has built its school on that very tile
    const c = { ...mk(3, p[0] + 7, p[1] + 3, 60), user_id: "u", bought: [{ item: "school", at: now - 5 * DAY, x: p[0], y: p[1] }] } as unknown as Seed, seeds = [a, c];
    expect(structureAt(p[0], p[1], seeds, now)?.kind).toBe("school");
    const got = spot(a, "linden", seeds, own); expect(got).not.toBeNull(); expect(got).not.toEqual(p); sound(seeds, own);
    fresh(); expect(spot(a, "linden", seeds, own)).toEqual(got);
  });
  it("a building bought onto the very tile", () => {
    let done = 0;
    for (let n = 10; n < 60 && done < 4; n++) {
      const s = mk(n, 180 + (n * 97) % 640, 180 + (n * 61) % 640, 40, { user_id: "u" } as Partial<Seed>); if (!buildable(terrain(s.x, s.y))) continue;
      const own = give([s, "linden"]), p = spot(s, "linden", [s], own); if (!p || canPlaceSpecial("school", p[0], p[1], s, [s], now) !== null) continue;
      const t = { ...s, bought: [{ item: "school", at: now - 2 * DAY, x: p[0], y: p[1] }] } as unknown as Seed;
      expect(spot(t, "linden", [t], own)).not.toEqual(p); sound([t], own); done++;
    }
    expect(done).toBe(4);
  });
  it("another map with the same villages and rewards", () => {
    const own = give([a, "linden", "statue"]), seeds = [a];
    decorMap(seeds, own, now, MAP); setRealm("us-east-2"); const there = [...decorMap(seeds, own, now, MAP)];
    setRealm("asia"); setRealm("us-east-2"); expect([...decorMap([{ ...a } as Seed], new Map(own), now, MAP)]).toEqual(there);
  });
  it("a house that grows onto or against it: from the first minute the drawing and 'show' agree on the new place", () => {
    let seen = 0;
    for (let n = 100; n < 260 && seen < 3; n++) {
      const s = mk(n, 180 + (n * 97) % 640, 180 + (n * 61) % 640, 6); if (!buildable(terrain(s.x, s.y))) continue;
      const own = give([s, "linden"]), seeds = [s], p = spot(s, "linden", seeds, own); if (!p) continue;
      const bad = (at: number) => { const st = structureAt(p[0], p[1], seeds, at); return (!!st && (!DECOR_GROUND.has(st.kind) || st.build !== undefined)) || NEIGH.some(([i, j]) => { const q = structureAt(p[0] + i, p[1] + j, seeds, at); return !!q && !OPEN.has(q.kind); }); };
      let lo = 0, hi = 0; for (let h = 1; h <= 96; h++) if (bad(now + h * 60 * MIN)) { hi = h * 60; lo = hi - 60; break; }
      if (!hi) continue;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (bad(now + m * MIN)) hi = m; else lo = m; }
      const before = now + lo * MIN, at = now + hi * MIN; if (Math.floor(before / 6e5) !== Math.floor(at / 6e5)) continue; // same ten minutes
      fresh(); const old = spot(s, "linden", seeds, own, before); if (JSON.stringify(old) !== JSON.stringify(p)) continue;
      expect(spot(s, "linden", seeds, own, at)).not.toEqual(p); sound(seeds, own, at); seen++;
    }
    expect(seen).toBeGreaterThan(0);
  });
  it("nothing is derived again while nothing changed: same map object within a tick and in the next minute", () => {
    const seeds = [a], own = give([a, "linden"]), m = decorMap(seeds, own, now, MAP);
    expect(decorMap(seeds, own, now + 1000, MAP)).toBe(m); expect(decorMap(seeds, own, now + MIN, MAP)).toBe(m);
    expect(decorMap([...seeds], new Map(own), now + MIN, MAP)).toBe(m); // same content in new arrays
  });
});

describe("neighbouring villages with different rewards", () => {
  /** clusters of five villages, 13 to 22 tiles apart */
  const clusters: Seed[][] = [];
  const at0 = [[300, 310], [420, 380], [510, 450], [600, 330], [380, 560], [480, 620]] as const;
  at0.forEach(([x, y], c) => clusters.push([[0, 0], [15, 4], [-13, 9], [3, 17], [-6, -21]].map(([i, j], v) => mk(500 + c * 10 + v, x + i!, y + j!, 60 + v * 30))));
  const sets: RewardKey[][] = [[...TILE_DECOR], ["linden"], ["statue", "linden", "lanterns"], ["fountain", "beegarden"], []];
  it("every decoration stands on open ground, alone on its tile, the large ones with free neighbours — near and far", () => {
    let n = 0, far = 0;
    for (const c of clusters) { const r = sound(c, give(...c.map((s, i) => [s, ...sets[i]!] as [Seed, ...RewardKey[]]))); n += r.n; far += r.far; }
    expect(n).toBeGreaterThan(50); expect(far).toBeGreaterThan(5);
  });
  // which of two villages owns a shared street depends on the row order in structureAt itself; so for reversed rows the
  // places need not be the same, but everything that must hold still holds
  it("an unrelated distant village changes nothing, and with the rows reversed every place is still sound", () => {
    for (const c of clusters) {
      const own = give(...c.map((s, i) => [s, ...sets[i]!] as [Seed, ...RewardKey[]])), sorted = (q: Seed[]) => { fresh(); return [...decorMap(q, own, now, MAP)].sort((x, y) => x[0] - y[0]); };
      const base = sorted(c);
      fresh(); sound([...c].reverse(), own);
      expect(sorted([...c, mk(900, 850, 850, 30)])).toEqual(base);
    }
  });
  it("a newly founded village's rewards never move an older neighbour's, while the ground stays the same", () => {
    for (const c of clusters) {
      const old = c[4]!, young = c[0]!, own1 = give([old, ...TILE_DECOR]), own2 = give([old, ...TILE_DECOR], [young, ...TILE_DECOR]);
      const before = TILE_DECOR.map((k) => spot(old, k, c, own1)); expect(TILE_DECOR.map((k) => spot(old, k, c, own2))).toEqual(before);
    }
  });
});

describe("between two derivations, in the same ten minutes", () => {
  const a = mk(1, 420, 380, 60), own = give([a, "linden"]), at = (p: [number, number] | null) => p && p[1] * MAP + p[0];
  const [ax, ay] = seatTile(a), ring = (x: number, y: number) => Math.max(Math.abs(x - ax), Math.abs(y - ay)) <= 4;
  it("a decoration without a place is looked for again as soon as a tile comes free", () => {
    const seeds = [a], free = spot(a, "linden", seeds, own)!; fresh();
    let open = false; const blocked = (x: number, y: number) => !(open && x === free[0] && y === free[1]);
    expect(decorSpot(a.id, "linden", seeds, own, now, MAP, blocked)).toBeNull();
    const none = decorMap(seeds, own, now, MAP, blocked);
    expect(decorMap(seeds, own, now + MIN, MAP, blocked)).toBe(none); // still nothing: looked, not derived anew
    open = true; expect(Math.floor((now + 2 * MIN) / 6e5)).toBe(Math.floor(now / 6e5));
    expect(decorSpot(a.id, "linden", seeds, own, now + 2 * MIN, MAP, blocked)).toEqual(free);
  });
  it("… also when it comes free because a neighbour without rewards pulls down or moves away", () => {
    const free = spot(a, "linden", [a], own)!; fresh();
    const only = (x: number, y: number) => x !== free[0] || y !== free[1]; // the one tile that could serve
    const c = { ...mk(3, free[0] + 7, free[1] + 3, 60), user_id: "u", bought: [{ item: "school", at: now - 5 * DAY, x: free[0], y: free[1] }] } as unknown as Seed;
    expect(structureAt(free[0], free[1], [a, c], now)?.kind).toBe("school");
    expect(decorSpot(a.id, "linden", [a, c], own, now, MAP, only)).toBeNull();
    expect(decorSpot(a.id, "linden", [a], own, now, MAP, only)).toEqual(free);
  });
  it("a neighbour without rewards that claims the open meadow of a far decoration as its own field makes it move", () => {
    const p = decorSpot(a.id, "linden", [a], own, now, MAP, ring)!, st = structureAt(p[0], p[1], [a], now);
    // take a far place on ground that belongs to nobody
    let q: [number, number] | null = null; const shut = new Set<number>(); let cur: [number, number] | null = p, here = st;
    const blocked = (x: number, y: number) => ring(x, y) || shut.has(y * MAP + x);
    for (let i = 0; i < 400 && cur && !q; i++) { if (!here) { q = cur; break; } shut.add(at(cur)!); fresh(); cur = decorSpot(a.id, "linden", [a], own, now, MAP, blocked); here = cur && structureAt(cur[0], cur[1], [a], now); }
    expect(q).not.toBeNull();
    let claimed = 0;
    for (let d = 4; d < 16 && claimed < 4; d++) for (const [i, j] of [[d, 0], [0, d], [-d, 0], [0, -d], [d, d], [-d, -d]] as const) {
      const c = mk(4, q![0] + i, q![1] + j, 200), seeds = [a, c], g = structureAt(q![0], q![1], seeds, now);
      if (!g || g.seed.id !== c.id || !DECOR_GROUND.has(g.kind) || g.build !== undefined) continue; // still "open ground", but the neighbour's
      if (NEIGH.some(([m, n]) => { const o = structureAt(q![0] + m, q![1] + n, seeds, now); return !!o && !OPEN.has(o.kind); })) continue;
      claimed++; fresh(); expect(decorSpot(a.id, "linden", [a], own, now, MAP, blocked)).toEqual(q);
      const r = decorSpot(a.id, "linden", seeds, own, now, MAP, blocked); expect(r).not.toEqual(q);
      if (r) { const o = structureAt(r[0], r[1], seeds, now); expect(!o || o.seed.id === a.id).toBe(true); }
    }
    expect(claimed).toBeGreaterThan(0);
  });
  it("a neighbour's building on or against the place is seen as well; one that touches nothing costs no new derivation", () => {
    const p = spot(a, "linden", [a], own)!; let n = 0;
    for (const [i, j] of [[0, 0], ...NEIGH] as const) {
      const c = { ...mk(5, p[0] + 9, p[1] + 5, 60), user_id: "u", bought: [{ item: "school", at: now - 5 * DAY, x: p[0] + i, y: p[1] + j }] } as unknown as Seed, seeds = [a, c];
      if (structureAt(p[0] + i, p[1] + j, seeds, now)?.kind !== "school") continue;
      n++; fresh(); expect(spot(a, "linden", [a], own)).toEqual(p); expect(spot(a, "linden", seeds, own)).not.toEqual(p); sound(seeds, own);
    }
    expect(n).toBeGreaterThan(3);
    fresh(); const m = decorMap([a], own, now, MAP); expect(decorMap([a, mk(6, 800, 800, 30)], own, now, MAP)).toBe(m);
  });
});

describe("a tree planted while villages, rewards and minute stay the same", () => {
  const a = mk(1, 420, 380, 60), seeds = [a], own = give([a, "linden"]);
  type P = Parameters<typeof setPlanted>[0];
  const trees = (...t: [string, number, number][]) => new Map(t.map(([kind, x, y]) => [`${x},${y}`, { kind, x, y }])) as unknown as P;
  it.each(["cherry", "quince"])("a protected %s on the tile moves the decoration at once, for drawing and 'show' alike; felled, the place is free again", (kind) => {
    setSupportOwned(own); setPlanted(trees());
    const p = decorPlace(a.id, "linden", seeds, now)!; expect(decorOn(p[0], p[1], seeds, now)).toBe("linden");
    setPlanted(trees([kind, p[0], p[1]]));
    expect(decorOn(p[0], p[1], seeds, now)).toBeNull();
    const q = decorPlace(a.id, "linden", seeds, now)!; expect(q).not.toBeNull(); expect(q).not.toEqual(p); expect(decorOn(q[0], q[1], seeds, now)).toBe("linden");
    fresh(); setPlanted(trees()); expect(decorPlace(a.id, "linden", seeds, now)).toEqual(p);
  });
  it("other plantings, a protected tree elsewhere and the same trees in a new list leave everything where it is", () => {
    setSupportOwned(own); setPlanted(trees()); const p = decorPlace(a.id, "linden", seeds, now)!;
    for (const t of [trees(["flower", p[0], p[1]]), trees(["cherry", p[0] + 1, p[1]]), trees(["cherry", p[0] + 1, p[1]])]) { setPlanted(t); expect(decorPlace(a.id, "linden", seeds, now)).toEqual(p); }
  });
});

describe("limits of the search", () => {
  it("at the edge of the map nothing is placed outside the world, and without ground there is honestly no place", () => {
    const south = mk(951, 500, MAP - 3, 60); expect(sound([south], give([south, ...TILE_DECOR])).n).toBeGreaterThan(0); // a beach at the edge
    for (const [x, y] of [[0, 0], [MAP - 1, MAP - 1], [2, 500]] as const) {
      const s = mk(950, x, y, 60), own = give([s, ...TILE_DECOR]);
      expect(decorMap([s], own, now, MAP).size).toBe(0); // open sea
      expect(spot(s, "linden", [s], own)).toBeNull();
    }
  });
  it("a tile with a protected tree is left to the tree", () => {
    const s = mk(1, 420, 380, 60), own = give([s, "linden"]), p = spot(s, "linden", [s], own)!; fresh();
    const q = decorSpot(s.id, "linden", [s], own, now, MAP, (x, y) => x === p[0] && y === p[1]); expect(q).not.toBeNull(); expect(q).not.toEqual(p);
  });
});
