import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { canPlaceCivic } from "./civic-site";
import { checkFounding } from "./founding-check";
import { DICT, plantError, type Lang } from "./i18n";
import { inMark, MARK_GUARD, MARK_H, MARK_NW, MARK_W } from "./mark-field";
import { canMoveTo } from "./relocate";
import { saplingSpots } from "./saplings";
import { inRealm, REALM_TZ, setRealm, type Realm } from "./time";
import {
  buildable,
  canPlaceSpecial,
  canPlant,
  FOOT2,
  FOOT2_BACK,
  links,
  MAP,
  pondTiles,
  roadBridge,
  roadCandidates,
  SPECIAL_KIND,
  structureAt,
  terrain,
  townDist,
  type Seed,
} from "./world";

// The march stays free (mark-field.ts, docs/mark-schutz.md). The corners are written out a second time on purpose: they
// were released by Stephan on 2026-12-28 and are binding, so a change of the table must fail here.
const RELEASED: [Realm, number, number][] = [
  ["europe", 637, 461],
  ["europe-2", 513, 768],
  ["europe-3", 543, 591],
  ["europe-4", 360, 541],
  ["europe-5", 528, 545],
  ["us-west", 540, 538],
  ["us-west-2", 528, 545],
  ["us-east", 552, 454],
  ["us-east-2", 551, 604],
  ["asia", 690, 317],
  ["asia-2", 552, 454],
];
const NOW = Date.parse("2027-02-01T12:00:00Z");
const DAY = 864e5;
const YEAR = 365 * DAY;
const T = { timeout: 120_000 };

const village = (realm: Realm, id: string, x: number, y: number, o: Partial<Seed> = {}): Seed => ({
  id: `00000000-0000-4000-8000-0000000000${id}`,
  name: id,
  owner: id,
  user_id: `u-${id}`,
  hue: 0,
  realm,
  x,
  y,
  created_at: new Date(NOW - 30 * DAY).toISOString(),
  bought: [],
  roads: [],
  decisions: [],
  blessed: [],
  ...o,
});
/** Distance in tiles from a point to the field with this corner. */
const gap = (X: number, Y: number, x: number, y: number) =>
  Math.hypot(Math.max(X - x, 0, x - X - MARK_W + 1), Math.max(Y - y, 0, y - Y - MARK_H + 1));
/** Permitted founding places around the field, nearest first, at least 60 tiles apart. */
function nearest(X: number, Y: number, n: number): [number, number][] {
  const all: [number, number, number][] = [];
  for (let y = Y - 80; y < Y + MARK_H + 80; y += 2)
    for (let x = X - 80; x < X + MARK_W + 80; x += 2)
      if (canPlant(x, y, []) === null) all.push([x, y, gap(X, Y, x, y)]);
  all.sort((a, b) => a[2] - b[2]);
  const out: [number, number][] = [];
  for (const [x, y] of all) {
    if (out.length === n) break;
    if (out.every(([a, b]) => Math.hypot(a - x, b - y) >= 60)) out.push([x, y]);
  }
  return out;
}
/** The field's tile nearest to a point outside. */
const facing = (X: number, Y: number, x: number, y: number): [number, number] => [
  Math.min(X + MARK_W - 1, Math.max(X, x)),
  Math.min(Y + MARK_H - 1, Math.max(Y, y)),
];
const eachTile = (X: number, Y: number, f: (x: number, y: number) => void) => {
  for (let y = Y; y < Y + MARK_H; y++) for (let x = X; x < X + MARK_W; x++) f(x, y);
};

afterAll(() => setRealm("europe"));

describe("the field table", () => {
  it("holds exactly the eleven released corners, 72 × 52, guard 45; every map but lab has one", () => {
    expect(Object.entries(MARK_NW).map(([r, c]) => [r, ...c])).toEqual(RELEASED);
    expect([MARK_W, MARK_H, MARK_GUARD]).toEqual([72, 52, 45]);
    const maps = Object.keys(REALM_TZ).filter((r) => r !== "lab");
    expect(Object.keys(MARK_NW).sort()).toEqual(maps.sort());
  });
  it(
    "lab has no field: not one tile, and a founding there is never refused for it",
    () => {
      setRealm("lab");
      for (let y = 0; y < MAP; y++)
        for (let x = 0; x < MAP; x++) if (inMark(x, y)) throw new Error(`${x},${y}`);
      for (let y = 8; y < MAP; y += 8)
        for (let x = 8; x < MAP; x += 8) expect(canPlant(x, y, [])).not.toBe("mark");
    },
    T.timeout,
  );
  it("follows the map of the computation, also when maps alternate", () => {
    const at = (r: Realm, x: number, y: number) => inRealm(r, () => inMark(x, y));
    expect(at("europe", 637, 461)).toBe(true);
    expect(at("asia", 637, 461)).toBe(false);
    expect(at("asia", 690, 317)).toBe(true);
    expect(at("lab", 637, 461)).toBe(false);
    expect(at("europe", 690, 317)).toBe(false);
    expect(at("europe", 637, 461)).toBe(true);
  });
});

describe.each(RELEASED)("%s", (realm, X, Y) => {
  beforeEach(() => setRealm(realm));

  it("all four edges: 3,744 tiles inside, the ring around them outside", () => {
    let n = 0;
    for (let y = Y - 3; y < Y + MARK_H + 3; y++)
      for (let x = X - 3; x < X + MARK_W + 3; x++) {
        const want = x >= X && x <= X + 71 && y >= Y && y <= Y + 51;
        if (inMark(x, y) !== want) throw new Error(`${x},${y}`);
        if (want) n++;
      }
    expect(n).toBe(3744);
  });

  it(
    "founding: refused exactly below 45 in the town measure, on browser and server",
    () => {
      let refused = 0;
      let allowed = 0;
      for (let y = Y - 132; y < Y + MARK_H + 132; y += 11)
        for (let x = X - 132; x < X + MARK_W + 132; x += 11) {
          const code = canPlant(x, y, []);
          if (code !== null && code !== "mark") continue; // water, mountain, court: refused before
          // every tile of the field, not only the edge the rule walks along
          const c = { id: "probe", x, y };
          let d = Infinity;
          eachTile(X, Y, (i, j) => (d = Math.min(d, townDist(i, j, c))));
          expect(code, `${x},${y}: ${d}`).toBe(d < 45 ? "mark" : null);
          if (code) refused++;
          else allowed++;
        }
      expect(refused).toBeGreaterThan(20);
      expect(allowed).toBeGreaterThan(20);
      const inside = village(realm, "a0", X + 30, Y + 20, {
        created_at: new Date(NOW).toISOString(),
      });
      expect(checkFounding(inside, [], NOW)).toMatchObject({ ok: false, error: "mark" });
    },
    T.timeout,
  );

  it(
    "the nearest permitted villages, joined by roads, leave every tile free for five years",
    () => {
      const seeds = nearest(X, Y, 6).map(([x, y], i) => village(realm, `b${i}`, x, y));
      expect(seeds.length).toBeGreaterThanOrEqual(3);
      for (const a of seeds)
        for (const b of seeds)
          if (a.id < b.id && Math.hypot(a.x - b.x, a.y - b.y) <= 120)
            a.roads!.push({ target: b.id, at: NOW - 20 * DAY });
      const roads = links(seeds);
      expect(roads.length).toBeGreaterThan(0);
      for (const l of roads) for (const [x, y] of l.tiles) expect(inMark(x, y)).toBe(false);
      for (const t of [NOW, NOW + YEAR, NOW + 5 * YEAR])
        eachTile(X, Y, (x, y) => {
          if (structureAt(x, y, seeds, t)) throw new Error(`${x},${y}`);
        });
    },
    T.timeout,
  );

  it(
    "no purchase, move, civic building, pond or sapling in the field, not even for a village with a very wide reach",
    () => {
      // standing right beside the field, as no new village may: the hardest case
      // (east or south of it, so that the back tiles of a 2×2 building reach across the edge)
      const spot = [
        [75, 26],
        [36, 55],
        [80, 26],
        [36, 60],
        [75, 10],
        [10, 55],
      ]
        .map(([i, j]) => [X + i!, Y + j!] as const)
        .find(([x, y]) => buildable(terrain(x, y)))!;
      const old = village(realm, "c0", spot[0], spot[1], { created_at: "2024-01-01T00:00:00Z" });
      const seeds = [old];
      const outside: string[] = [];
      let backOnly = 0;
      for (let y = Y - 1; y <= Y + MARK_H; y++)
        for (let x = X - 1; x <= X + MARK_W; x++) {
          for (const item of ["herbs", "fisher", "cathedral1"]) {
            const back =
              FOOT2.has(SPECIAL_KIND[item]!) && FOOT2_BACK.some(([i, j]) => inMark(x + i, y + j));
            const e = canPlaceSpecial(item, x, y, old, seeds, NOW);
            if (inMark(x, y) || back) {
              if (e === null) throw new Error(`${item} ${x},${y}`);
              if (!inMark(x, y) && e === "ground") backOnly++;
            } else if (e === null) outside.push(item);
          }
          if (!inMark(x, y)) continue;
          if (canMoveTo("herbs", x, y, old, seeds, NOW) === null) throw new Error(`move ${x},${y}`);
          if (canPlaceCivic("spital", x, y, old, seeds, NOW) === null)
            throw new Error(`civic ${x},${y}`);
        }
      expect(outside.length).toBeGreaterThan(0); // the rim itself stays usable
      expect(backOnly).toBeGreaterThan(0); // refused for a back tile alone
      for (const [x, y] of saplingSpots(old, seeds, () => false, NOW))
        expect(inMark(x, y)).toBe(false);
    },
    T.timeout,
  );

  it(
    "rows that reached the database all the same stay without effect on the map",
    () => {
      const [vx, vy] = nearest(X, Y, 1)[0]!;
      const [fx, fy] = facing(X, Y, vx, vy);
      const bought = ["fisher", "herbs", "cathedral1"].map((item, i) => ({
        item,
        at: NOW - 9 * DAY,
        x: fx === X ? fx + i * 3 : fx - i * 3,
        y: fy,
      }));
      const forged = [village(realm, "d0", vx, vy, { bought })];
      eachTile(X, Y, (x, y) => {
        if (structureAt(x, y, forged, NOW)) throw new Error(`${x},${y}`);
      });
      for (const k of pondTiles(forged)) expect(inMark(k % MAP, Math.floor(k / MAP))).toBe(false);
      // an honest fisher's hut beside the field digs its pond on the other side
      let ponds = 0;
      for (let y = Y; y < Y + MARK_H; y++)
        for (const x of [X - 1, X + MARK_W]) {
          const hut = [{ item: "fisher", at: NOW - 9 * DAY, x, y }];
          for (const k of pondTiles([village(realm, "d1", vx, vy, { bought: hut })])) {
            ponds++;
            if (inMark(k % MAP, Math.floor(k / MAP)))
              throw new Error(`pond of the hut at ${x},${y}`);
          }
        }
      expect(ponds).toBeGreaterThan(20);
    },
    T.timeout,
  );

  it("a road through the field is neither offered nor built, whoever decides it", () => {
    // two invented villages on both sides, closer than any founding allows
    const west = village(realm, "e0", X - 3, Y + 26);
    const east = village(realm, "e1", X + 74, Y + 26, {
      roads: [{ target: west.id, at: NOW - 20 * DAY }],
    });
    expect(roadBridge(west, east)).toBeNull();
    expect(links([west, east])).toEqual([]);
    expect(roadCandidates(west, [west, { ...east, roads: [] }])).toEqual([]);
  });
});

describe("the message", () => {
  it("exists in all eight languages and is not the text for water or the court", () => {
    const langs = Object.keys(DICT) as Lang[];
    expect(langs).toHaveLength(8);
    const texts = langs.map((l) => plantError(DICT[l], "mark"));
    langs.forEach((l, i) => {
      expect(texts[i]!.length).toBeGreaterThan(10);
      expect([DICT[l].water, DICT[l].court, DICT[l].hill]).not.toContain(texts[i]);
    });
    expect(new Set(texts).size).toBe(8);
  });
});
