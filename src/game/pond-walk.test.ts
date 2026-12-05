import { describe, it, expect, afterEach } from "vitest";
import { townOf, driveMayor, restoreDrive, stopDrive, ownStroll, commandMayor, mayorGoal, clearMayorOrder, poseOf } from "./people";
import { pondTiles, structureAt, terrain, isWater, buildable, FLAT, MAP, type Seed } from "./world";

// Player report 5.12.2026: "Der Schulze kann auf Wasser laufen – jedenfalls auf Angelteichen."
// The carp pond of a dry-land fishery is no structure and no water terrain, it is painted on a neighbour tile of the
// hut (pondTiles). The walkability check knew structures and terrain only, so the pond tile counted as open ground.
const NOW = Date.parse("2026-06-10T09:00:00Z");
const dry = () => {
  for (let y = 40; y < MAP - 40; y += 7) for (let x = 40; x < MAP - 40; x += 7) {
    let ok = true;
    for (let j = -4; j <= 4 && ok; j++) for (let i = -4; i <= 4; i++) { const t = terrain(x + i, y + j); if (isWater(t) || !buildable(t) || t === "forest") { ok = false; break; } }
    if (ok) return [x, y] as const;
  }
  throw new Error("no dry tile");
};
const [cx, cy] = dry();
// a fishery whose pond lies on open ground or farmland (as canPlaceSpecial demands: never on a standing building)
const village = (x: number, y: number) => ({ id: "teich", name: "T", owner: "Anna Huber", user_id: "u1", hue: 30, x: cx, y: cy, created_at: new Date(NOW - 864e5 * 30).toISOString(), bought: [{ item: "fisher", at: NOW - 864e5 * 20, x, y }] }) as unknown as Seed;
const pick = () => {
  for (let r = 3; r <= 9; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
    const s = village(cx + i, cy + j), ponds = [...pondTiles([s])];
    if (ponds.length !== 1 || structureAt(cx + i, cy + j, [s], NOW)?.kind !== "fishery") continue;
    const st = structureAt(ponds[0]! % MAP, Math.floor(ponds[0]! / MAP), [s], NOW);
    if (!st || FLAT.has(st.kind)) return [s, cx + i, cy + j, ponds[0]!] as const;
  }
  throw new Error("no fishery spot with a pond on open ground");
};
const [seed, fx, fy, pond] = pick();
const seeds = [seed];
const px = pond % MAP, py = Math.floor(pond / MAP);
const onPond = (x: number, y: number) => Math.round(x) === px && Math.round(y) === py;

afterEach(() => { stopDrive(); clearMayorOrder(); });

describe("the carp pond is water for people on foot", () => {
  it("the village has its pond beside the hut", () => {
    expect(pondTiles(seeds).size).toBe(1);
    expect(Math.abs(px - fx) + Math.abs(py - fy)).toBe(1);
  });

  it("stroll mode: steered straight at the pond from the open sides, the mayor stops at the bank", () => {
    const t = townOf(seed, seeds, NOW), me = t.people.find((p) => p.role === "mayor")!;
    expect(me).toBeTruthy();
    let tried = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const sx = px - dx, sy = py - dy, st = structureAt(sx, sy, seeds, NOW); // the tile beside the pond, walking towards it
      if (st && !FLAT.has(st.kind)) continue; // a building stands on that side
      restoreDrive(me.id, seed.id, sx, sy);
      for (let i = 0; i < 200; i++) { driveMayor(me, t, seeds, NOW, dx, dy, 0.05); const q = ownStroll()!; expect(onPond(q.x, q.y)).toBe(false); }
      // he did walk: up to the edge of the pond tile, and no further
      const q = ownStroll()!;
      expect(Math.abs(q.x - sx) + Math.abs(q.y - sy)).toBeGreaterThan(0.3);
      tried++;
    }
    expect(tried).toBeGreaterThanOrEqual(1);
  });

  it("stroll mode: a mayor who already stands on the pond (old position after a reload) can walk off it", () => {
    const t = townOf(seed, seeds, NOW), me = t.people.find((p) => p.role === "mayor")!;
    const [dx, dy] = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).find(([i, j]) => !(px + i === fx && py + j === fy))!;
    restoreDrive(me.id, seed.id, px, py);
    for (let i = 0; i < 200; i++) driveMayor(me, t, seeds, NOW, dx, dy, 0.05);
    const q = ownStroll()!;
    expect(onPond(q.x, q.y)).toBe(false);
    // but not into the hut beside it: steered at the hut he stays on his tile
    restoreDrive(me.id, seed.id, px, py);
    for (let i = 0; i < 200; i++) driveMayor(me, t, seeds, NOW, fx - px, fy - py, 0.05);
    const r = ownStroll()!;
    expect(Math.round(r.x) === fx && Math.round(r.y) === fy).toBe(false);
    expect(onPond(r.x, r.y)).toBe(true);
  });

  it("a tap on the pond sends the mayor to the bank, and his way there does not cross the pond", () => {
    const t = townOf(seed, seeds, NOW), me = t.people.find((p) => p.role === "mayor")!;
    expect(commandMayor(me, t, seeds, NOW, [px, py])).toBe(true);
    const g = mayorGoal(NOW)!;
    expect(onPond(g[0], g[1])).toBe(false);
    for (let ms = 0; ms <= 120_000; ms += 250) { const q = poseOf(me, t, seeds, NOW + ms); if (q.visible) expect(onPond(q.x, q.y)).toBe(false); }
  });

  it("no villager stands or walks on the pond through a whole day", () => {
    let seen = 0;
    for (let h = 0; h < 24; h++) for (let m = 0; m < 60; m += 5) {
      const now = NOW - 9 * 36e5 + h * 36e5 + m * 6e4, t = townOf(seed, seeds, now);
      for (const p of t.people) { const q = poseOf(p, t, seeds, now); if (!q.visible) continue; seen++; expect(onPond(q.x, q.y), `${p.role} ${p.job ?? ""} at ${h}:${m}`).toBe(false); }
    }
    expect(seen).toBeGreaterThan(100);
  });
});
