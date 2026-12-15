// A building bought onto a tile that a relocated building had used and left again was owned but stood nowhere: no site,
// no "show" button, and the village grew something else on the tile (player report 12/2026, bathhouse / inn).
import { describe, it, expect, beforeAll } from "vitest";
import { canPlaceSpecial, specialSites, structureAt, SPECIAL_KIND, MAP, type Seed } from "./world";
import { canMoveTo } from "./relocate";
import { setRealm } from "./time";

const H = 3600e3, born = Date.parse("2026-06-01T08:00:00Z"), [sx, sy] = [746, 649];
type Buy = { item: string; at: number; x: number | null; y: number | null }; type Move = { item: string; at: number; x: number; y: number };
const mk = (bought: Buy[], moves: Move[] = []) => ({ id: "t", name: "t", owner: "t", x: sx, y: sy, hue: 0, created_at: new Date(born).toISOString(), user_id: "u", realm: "europe", bought, ...(moves.length ? { moves } : {}) }) as unknown as Seed;
const key = (x: number, y: number) => y * MAP + x;
/** First tile around the village the check accepts, skipping `not`. */
function spot(check: (x: number, y: number) => string | null, not: [number, number][] = []): [number, number] {
  for (let d = 3; d <= 9; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) {
    const x = sx + i, y = sy + j;
    if (Math.max(Math.abs(i), Math.abs(j)) === d && !not.some(([a, b]) => Math.abs(a - x) < 2 && Math.abs(b - y) < 2) && check(x, y) === null) return [x, y];
  }
  throw new Error("no spot");
}
beforeAll(() => setRealm("europe"));

describe("a tile a relocated building has left again", () => {
  // school bought at A, moved to B, moved on to C; then a bathhouse is bought at B
  const t0 = born + 300 * H, t1 = born + 600 * H, t2 = born + 900 * H, t3 = born + 1200 * H, now = born + 1500 * H;
  const s0 = mk([]);
  const A = spot((x, y) => canPlaceSpecial("school", x, y, s0, [s0], t0));
  const s1 = mk([{ item: "school", at: t0, x: A[0], y: A[1] }]);
  const B = spot((x, y) => canMoveTo("school", x, y, s1, [s1], t1), [A]);
  const s2 = mk(s1.bought as Buy[], [{ item: "school", at: t1, x: B[0], y: B[1] }]);
  const C = spot((x, y) => canMoveTo("school", x, y, s2, [s2], t2), [A, B]);
  const s3 = mk(s1.bought as Buy[], [{ item: "school", at: t1, x: B[0], y: B[1] }, { item: "school", at: t2, x: C[0], y: C[1] }]);

  it("the premise: the school stands at C, B is empty again and the game lets the player build there", () => {
    expect(structureAt(C[0], C[1], [s3], t3)?.kind).toBe("school");
    expect(structureAt(B[0], B[1], [s3], t3)?.kind).not.toBe("school");
    expect(canPlaceSpecial("badestube", B[0], B[1], s3, [s3], t3)).toBeNull();
  });
  const s4 = mk([...(s1.bought as Buy[]), { item: "badestube", at: t3, x: B[0], y: B[1] }], s3.moves);
  it("the bathhouse bought there has its site on that tile and stands on the map", () => {
    const site = specialSites(s4).get(key(B[0], B[1]));
    expect(site?.kind).toBe("badestube"); expect(site?.until).toBeUndefined();
    expect(structureAt(B[0], B[1], [s4], now)?.kind).toBe("badestube");
    // what the building list's "show" button looks for: a current site of the building's kind
    expect([...specialSites(s4)].filter(([, v]) => !(v.until != null && now >= v.until)).some(([, v]) => v.kind === SPECIAL_KIND["badestube"])).toBe(true);
  });
  it("the school is untouched: still at C, its first site at A still ended", () => {
    expect(structureAt(C[0], C[1], [s4], now)?.kind).toBe("school");
    expect(specialSites(s4).get(key(A[0], A[1]))).toMatchObject({ kind: "school", until: t1 });
    expect(structureAt(A[0], A[1], [s4], now)?.kind).not.toBe("school");
  });
  it("no other site moves: the village's site list has the same tiles with and without the fix's case", () => {
    expect([...specialSites(s4).keys()].sort()).toEqual([...specialSites(s3).keys()].sort());
  });
  it("a relocation still standing on its tile is not replaced by anything", () => {
    // bought rows on the school's present tile C (cannot come from the game, canPlaceSpecial refuses): the school stays
    expect(canPlaceSpecial("badestube", C[0], C[1], s3, [s3], t3)).toBe("taken");
    const bad = mk([...(s1.bought as Buy[]), { item: "badestube", at: t3, x: C[0], y: C[1] }], s3.moves);
    expect(specialSites(bad).get(key(C[0], C[1]))?.kind).toBe("school");
  });
});

describe("the first site of a building that was moved away", () => {
  const t0 = born + 300 * H, t1 = born + 600 * H, t3 = born + 1200 * H;
  const s0 = mk([]);
  const A = spot((x, y) => canPlaceSpecial("school", x, y, s0, [s0], t0));
  const s1 = mk([{ item: "school", at: t0, x: A[0], y: A[1] }]);
  const B = spot((x, y) => canMoveTo("school", x, y, s1, [s1], t1), [A]);
  const s2 = mk(s1.bought as Buy[], [{ item: "school", at: t1, x: B[0], y: B[1] }]);
  it("looks empty on the map, but a building bought there would be put elsewhere by the game", () => {
    expect(structureAt(A[0], A[1], [s2], t3)?.kind).not.toBe("school");
    const s = mk([...(s1.bought as Buy[]), { item: "badestube", at: t3, x: A[0], y: A[1] }], s2.moves);
    const at = [...specialSites(s)].find(([, v]) => v.kind === "badestube")![0];
    expect(at).not.toBe(key(A[0], A[1]));
  });
  it("so the build preview now says the tile is taken instead of accepting the click", () => {
    expect(canPlaceSpecial("badestube", A[0], A[1], s2, [s2], t3)).toBe("taken");
  });
});
