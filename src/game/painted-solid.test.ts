import { describe, it, expect, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { townOf, poseOf, driveMayor, restoreDrive, stopDrive, ownStroll, commandMayor, mayorGoal, mayorRoute, clearMayorOrder, setPaintedSolid } from "./people";
import { structureAt, terrain, isWater, buildable, MAP, type Seed } from "./world";
import { floods, floodWet, nearRiver, tileHits } from "./disasters";
import { pickFountainTile } from "./civic-fountain";
import { seatTile } from "./supporter";

// Follow-up to the carp pond (5.12.2026): the same fault for two more things that are painted onto a tile without
// being a structure or water terrain.
//  - Marktbrunnen: a bought monument painted onto a square tile. Mayor and villagers walked through it, some stood in it all day.
//  - Flood water: the steered mayor walked across it. (Villagers were never seen on it and keep their flood scenes.)
const DAY = 864e5, NOW = Date.parse("2026-06-10T09:00:00Z");
const mk = (id: string, x: number, y: number, created: number, extra: object = {}) => ({ id, name: "T", owner: "Anna Huber", user_id: "u1", hue: 30, x, y, created_at: new Date(created).toISOString(), ...extra }) as unknown as Seed;
const mayorOf = (s: Seed, now: number) => { const t = townOf(s, [s], now); return [t, t.people.find((p) => p.role === "mayor")!] as const; };
const on = (q: { x: number; y: number }, tile: readonly [number, number]) => Math.round(q.x) === tile[0] && Math.round(q.y) === tile[1];

afterEach(() => { stopDrive(); clearMayorOrder(); setPaintedSolid(null); });

describe("Marktbrunnen", () => {
  const dry = () => { for (let y = 40; y < MAP - 40; y += 23) for (let x = 40; x < MAP - 40; x += 31) { let ok = true; for (let j = -6; j <= 6 && ok; j++) for (let i = -6; i <= 6; i++) { const t = terrain(x + i, y + j); if (isWater(t) || !buildable(t) || t === "forest") { ok = false; break; } } if (ok) return [x, y] as const; } throw new Error("no dry tile"); };
  const [cx, cy] = dry();
  const s = mk("brunnen", cx, cy, NOW - 420 * DAY, { bought: [{ item: "fountain1", at: NOW - 40 * DAY }] });
  // the renderer's choice of tile (fountainMap), without supporter decorations
  const tile = pickFountainTile(seatTile(s), [s.x, s.y], (x, y) => structureAt(x, y, [s], NOW)?.kind ?? null, (x, y) => !isWater(terrain(x, y)))!;
  const key = tile[1] * MAP + tile[0];

  it("the fountain stands on a square tile — open ground for the walk rules until the renderer reports it", () => {
    expect(structureAt(tile[0], tile[1], [s], NOW)?.kind).toBe("square");
    const [t, me] = mayorOf(s, NOW);
    expect(commandMayor(me, t, [s], NOW, [tile[0], tile[1]])).toBe(true);
    expect(on({ x: mayorGoal(NOW)![0], y: mayorGoal(NOW)![1] }, tile)).toBe(true); // the old behaviour, still there without the report
  });

  it("reported by the renderer: a tap on the fountain sends the mayor beside it", () => {
    setPaintedSolid([key]);
    const [t, me] = mayorOf(s, NOW);
    expect(commandMayor(me, t, [s], NOW, [tile[0], tile[1]])).toBe(true);
    const g = mayorGoal(NOW)!;
    expect(on({ x: g[0], y: g[1] }, tile)).toBe(false);
    expect(Math.max(Math.abs(g[0] - tile[0]), Math.abs(g[1] - tile[1]))).toBeLessThanOrEqual(3);
    for (let ms = 0; ms <= 120_000; ms += 250) { const q = poseOf(me, t, [s], NOW + ms); if (q.visible) expect(on(q, tile)).toBe(false); }
  });

  it("stroll mode: steered at the fountain he stops in front of it, from every open side", () => {
    setPaintedSolid([key]);
    const [t, me] = mayorOf(s, NOW);
    let tried = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const sx = tile[0] - dx, sy = tile[1] - dy, st = structureAt(sx, sy, [s], NOW);
      if (st && st.kind !== "square" && st.kind !== "path" && st.kind !== "street") continue;
      restoreDrive(me.id, s.id, sx, sy);
      for (let i = 0; i < 200; i++) { driveMayor(me, t, [s], NOW, dx, dy, 0.05); expect(on(ownStroll()!, tile)).toBe(false); }
      const q = ownStroll()!; expect(Math.abs(q.x - sx) + Math.abs(q.y - sy)).toBeGreaterThan(0.3); // he walked up to it
      tried++;
    }
    expect(tried).toBeGreaterThanOrEqual(1);
  });

  it("a mayor left standing in the fountain walks out of it", () => {
    setPaintedSolid([key]);
    const [t, me] = mayorOf(s, NOW);
    const [dx, dy] = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).find(([i, j]) => { const k = structureAt(tile[0] + i, tile[1] + j, [s], NOW)?.kind; return k === "square" || k === "path" || k === "street" || k == null; })!;
    restoreDrive(me.id, s.id, tile[0], tile[1]);
    for (let i = 0; i < 200; i++) driveMayor(me, t, [s], NOW, dx, dy, 0.05);
    expect(on(ownStroll()!, tile)).toBe(false);
  });

  it("no villager stands on the fountain tile through a whole day", () => {
    setPaintedSolid([key]);
    let seen = 0;
    for (let m = 0; m < 1440; m += 5) { const now = NOW - 9 * 36e5 + m * 6e4, t = townOf(s, [s], now); for (const p of t.people) { const q = poseOf(p, t, [s], now); if (!q.visible || q.walking) continue; seen++; expect(on(q, tile), `${p.job ?? p.role} at minute ${m}`).toBe(false); } }
    expect(seen).toBeGreaterThan(1000);
  });

  it("the report takes effect at once and is taken back at once (walk caches are rebuilt)", () => {
    const tap = () => { const [t, me] = mayorOf(s, NOW); clearMayorOrder(); commandMayor(me, t, [s], NOW, [tile[0], tile[1]]); const g = mayorGoal(NOW)!; return on({ x: g[0], y: g[1] }, tile); };
    expect(tap()).toBe(true);
    setPaintedSolid([key]);
    expect(tap()).toBe(false);
    setPaintedSolid(new Set([key]).keys()); // the same tiles again: nothing changes
    expect(tap()).toBe(false);
    setPaintedSolid(null);
    expect(tap()).toBe(true);
  });

  it("the renderer reports its fountain tiles every frame", () => {
    const render = readFileSync("src/game/render.ts", "utf8");
    expect(render).toContain("const fountains = fountainMap(seeds, now, decor);\n  setPaintedSolid(fountains ? fountains.keys() : null);");
  });
});

describe("flood water and the steered mayor", () => {
  // a river village and its first flood after four months
  const find = () => {
    for (let y = 60; y < MAP - 60; y += 11) for (let x = 60; x < MAP - 60; x += 11) {
      if (!buildable(terrain(x, y)) || terrain(x, y) === "forest") continue;
      const s = mk("flut", x, y, Date.parse("2026-01-01T00:00:00Z"));
      if (!nearRiver(s)) continue;
      const fl = floods(s, Date.parse("2028-01-01T00:00:00Z")).find((f) => f.at - Date.parse(s.created_at) > 120 * DAY && f.tiles.length > 20);
      if (fl) return [s, fl] as const;
    }
    throw new Error("no flood found");
  };
  const [s, fl] = find();
  const high = fl.at + 3 * 36e5; // the water has risen everywhere
  const walkKind = (k?: string) => k == null || k === "field" || k === "pasture" || k === "garden" || k === "path" || k === "square" || k === "street";
  const wetLand = fl.tiles.filter((k) => floodWet(fl, k, high) > 0 && buildable(terrain(k % MAP, Math.floor(k / MAP))) && walkKind(structureAt(k % MAP, Math.floor(k / MAP), [s], high)?.kind)).map((k) => [k % MAP, Math.floor(k / MAP)] as const);
  const wet = new Set(fl.tiles.filter((k) => floodWet(fl, k, high) > 0));
  const isWet = (q: { x: number; y: number }) => wet.has(Math.round(q.y) * MAP + Math.round(q.x));

  it("the flood covers walkable land, and the rule matches the picture", () => {
    expect(wetLand.length).toBeGreaterThan(10);
    const hits = tileHits(s, high);
    for (const k of wet) expect(hits.get(k)?.flood).toBe(true);
    for (const [k, v] of hits) if (v.flood) expect(wet.has(k)).toBe(true);
  });

  it("a tap on flooded land sends him to dry ground, and he does not cross the water on the way", () => {
    const [t, me] = mayorOf(s, high);
    let sent = 0;
    for (const tile of wetLand.slice(0, 12)) {
      clearMayorOrder();
      if (!commandMayor(me, t, [s], high, [tile[0], tile[1]])) continue; // no dry tile within three: the tap is refused
      sent++;
      const g = mayorGoal(high)!;
      expect(isWet({ x: g[0], y: g[1] })).toBe(false);
      for (let ms = 0; ms <= 180_000; ms += 500) { const q = poseOf(me, t, [s], high + ms); if (q.visible) expect(isWet(q)).toBe(false); }
    }
    expect(sent).toBeGreaterThan(0);
  });

  it("between two dry places with flooded land in a straight line between them his route goes round the water", () => {
    const [t] = mayorOf(s, high);
    const dryWalk = (x: number, y: number) => !wet.has(y * MAP + x) && buildable(terrain(x, y)) && walkKind(structureAt(x, y, [s], high)?.kind);
    let tried = 0;
    for (const w of wetLand) {
      for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
        const a = [w[0] - dx, w[1] - dy] as [number, number], b = [w[0] + dx, w[1] + dy] as [number, number];
        if (!dryWalk(a[0], a[1]) || !dryWalk(b[0], b[1])) continue;
        const way = mayorRoute(t, a, b, [s]);
        tried++;
        for (const q of way) expect(wet.has(q[1] * MAP + q[0]), `from ${a} to ${b} over ${q}`).toBe(false);
        // the same route before the flood is the straight one across that tile
        const before = mayorRoute(townOf(s, [s], fl.at - 36e5), a, b, [s]);
        expect(before.some((q) => q[0] === w[0] && q[1] === w[1])).toBe(true);
      }
      if (tried >= 4) break;
    }
    expect(tried).toBeGreaterThan(0);
  });

  it("stroll mode: he stops at the water's edge", () => {
    const [t, me] = mayorOf(s, high);
    let tried = 0;
    for (const tile of wetLand) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const sx = tile[0] - dx, sy = tile[1] - dy;
        if (wet.has(sy * MAP + sx) || !buildable(terrain(sx, sy)) || !walkKind(structureAt(sx, sy, [s], high)?.kind)) continue;
        restoreDrive(me.id, s.id, sx, sy);
        for (let i = 0; i < 120; i++) { driveMayor(me, t, [s], high, dx, dy, 0.05); expect(isWet(ownStroll()!)).toBe(false); }
        tried++;
      }
      if (tried >= 6) break;
    }
    expect(tried).toBeGreaterThanOrEqual(3);
  });

  it("caught in the middle of the water he can wade out to the bank, and then not back in", () => {
    const [t, me] = mayorOf(s, high);
    // a flooded tile from which the way to dry land leads across at least one more flooded tile
    let done = false;
    search: for (const tile of wetLand) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        let n = 1; while (n < 12 && wetLand.some((w) => w[0] === tile[0] + dx * n && w[1] === tile[1] + dy * n)) n++;
        if (n < 2) continue;
        const bx = tile[0] + dx * n, by = tile[1] + dy * n;
        if (wet.has(by * MAP + bx) || !buildable(terrain(bx, by)) || !walkKind(structureAt(bx, by, [s], high)?.kind)) continue;
        restoreDrive(me.id, s.id, tile[0], tile[1]);
        for (let i = 0; i < 80 * n && isWet(ownStroll()!); i++) driveMayor(me, t, [s], high, dx, dy, 0.05);
        expect(isWet(ownStroll()!)).toBe(false); // reached the bank
        for (let i = 0; i < 200; i++) { driveMayor(me, t, [s], high, -dx, -dy, 0.05); expect(isWet(ownStroll()!)).toBe(false); } // and stays out
        done = true; break search;
      }
    }
    expect(done).toBe(true);
  });

  it("before the flood and after it the same land is open again", () => {
    for (const now of [fl.at - 36e5, fl.end + 36e5]) {
      const [t, me] = mayorOf(s, now);
      let open = 0;
      for (const tile of wetLand.slice(0, 12)) { clearMayorOrder(); if (commandMayor(me, t, [s], now, [tile[0], tile[1]]) && on({ x: mayorGoal(now)![0], y: mayorGoal(now)![1] }, tile)) open++; }
      expect(open).toBeGreaterThan(0);
    }
  });
});
