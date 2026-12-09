import { describe, it, expect, afterEach, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { setRealm } from "./time";
import { townOf, poseOf, placeMayor, commandMayor, clearMayorOrder, setStrollHold, holdMayor, mayorGoal, walkMayorTo, DRIVE_SPEED, type Person, type Town } from "./people";
import { approachStart, approachStep, approachBudget, knightGate, knightOnce, WALK_GRACE, ON_SPOT, type ApproachState } from "./accolade-walk";
import { courtSite, courtCenter, courtSolid, AUDIENCE_REACH } from "./court";
import { ACCOLADE, KNEEL_SPOT } from "./accolade";
import { type Seed } from "./world";

// Acceptance of 8.12.2026. F2: the mayor walked for six seconds (about two tiles) and was then put before the prince,
// although the audience is held from up to nine tiles away — in the test he was moved 4.2 tiles. F3: the lock against a
// second click was set only after the database had answered, so two quick clicks sent princely_knight twice.
// These tests run the real walk (people.ts routing and poses) and the real gate, frame by frame.

const s = { id: "22222222-2222-4222-8222-222222222222", name: "Testdorf", owner: "Probe", user_id: "u1", x: 543, y: 512, hue: 30, created_at: "2026-05-01T08:00:00Z", realm: "europe" } as unknown as Seed;
const seeds = [s];
const T0 = Date.parse("2026-12-08T09:00:00Z");
let t: Town, me: Person, spot: [number, number], centre: { x: number; y: number };

beforeAll(() => {
  setRealm("europe");
  t = townOf(s, seeds, T0);
  me = t.people.find((p) => p.role === "mayor")!;
  const cs = courtSite();
  spot = [cs.x + KNEEL_SPOT[0], cs.y + KNEEL_SPOT[1]];
  centre = courtCenter();
  setStrollHold(true); // the accolade happens during a stroll
});
afterEach(() => { holdMayor(false); clearMayorOrder(); });

/** Every tile a mayor can stand on from which the audience can be held. */
const reach = (): [number, number][] => {
  const out: [number, number][] = [];
  for (let y = Math.floor(centre.y - AUDIENCE_REACH); y <= centre.y + AUDIENCE_REACH; y++)
    for (let x = Math.floor(centre.x - AUDIENCE_REACH); x <= centre.x + AUDIENCE_REACH; x++)
      if (Math.hypot(x - centre.x, y - centre.y) <= AUDIENCE_REACH && !courtSolid(x, y)) out.push([x, y]);
  return out;
};
const dist = (p: [number, number]) => Math.hypot(p[0] - spot[0], p[1] - spot[1]);

/**
 * The stroll loop as Game.tsx runs it, one frame every `frame(i)` ms: start the approach, then ask where it stands.
 * `clockRuns` false = the realm clock stands still (a movement that does not happen). Returns every frame's position.
 */
function run(from: [number, number], frame: (i: number) => number, opts: { clockRuns?: boolean; limit?: number } = {}) {
  holdMayor(false); clearMayorOrder(); // a new accolade: the last one has ended (Game.tsx accoladeEnd)
  placeMayor(me, from[0], from[1], [1, 0]);
  let real = 1_000_000, now = T0;
  const a = approachStart(me, t, seeds, now, real, spot);
  const track: { real: number; x: number; y: number; state: ApproachState }[] = [];
  let state: ApproachState = "walking";
  for (let i = 0; i < 100000; i++) {
    state = approachStep(a, me, t, seeds, now, real, spot);
    const q = poseOf(me, t, seeds, now);
    track.push({ real: real - 1_000_000, x: q.x, y: q.y, state });
    if (state !== "walking" || real - 1_000_000 > (opts.limit ?? 600_000)) break;
    const dt = frame(i);
    real += dt; if (opts.clockRuns !== false) now += dt;
  }
  return { a, track, state, last: track[track.length - 1]! };
}
/** The longest move between two frames, in tiles per second of the time that passed. */
const topSpeed = (track: { real: number; x: number; y: number }[]) => {
  let v = 0;
  for (let i = 1; i < track.length; i++) v = Math.max(v, Math.hypot(track[i]!.x - track[i - 1]!.x, track[i]!.y - track[i - 1]!.y) / ((track[i]!.real - track[i - 1]!.real) / 1000));
  return v;
};
const pathLength = (track: { x: number; y: number }[]) => track.reduce((a, q, i) => i ? a + Math.hypot(q.x - track[i - 1]!.x, q.y - track[i - 1]!.y) : 0, 0);

describe("F2: the mayor walks the whole way to the prince", () => {
  const near: [number, number] = [511, 512], middle: [number, number] = [513, 516];
  let far: [number, number];
  beforeAll(() => { far = reach().sort((p, q) => dist(q) - dist(p))[0]!; });

  it("the three starts are what they are called: next to the spot, the acceptance run's distance, the edge of the audience", () => {
    expect(dist(near)).toBeLessThan(2);
    expect(dist(middle)).toBeGreaterThan(4.5); // the acceptance run started 4.8 tiles away
    expect(dist(middle)).toBeLessThan(6);
    expect(dist(far)).toBeGreaterThan(8);
    expect(Math.hypot(far[0] - centre.x, far[1] - centre.y)).toBeLessThanOrEqual(AUDIENCE_REACH);
  });

  for (const [name, from] of [["next to the spot", () => near], ["middle distance (4.8 tiles: he used to be moved 4.2)", () => middle], ["the edge of the audience", () => far]] as const)
    it(`${name}: he arrives on foot, never faster than his stroll pace, and the scene waits for him`, () => {
      const r = run(from(), () => 16);
      expect(r.a.ok).toBe(true);
      expect(r.state).toBe("arrived");
      // he stands on the spot — and every frame before that reported 'walking', so nothing started early
      expect(Math.hypot(r.last.x - spot[0], r.last.y - spot[1])).toBeLessThanOrEqual(ON_SPOT);
      expect(r.track.slice(0, -1).every((f) => f.state === "walking")).toBe(true);
      // no jump: between any two frames he moved at walking pace
      expect(topSpeed(r.track)).toBeLessThanOrEqual(DRIVE_SPEED * 1.02);
      // he covered the way himself: at least the straight line, and it took as long as that way takes
      expect(pathLength(r.track)).toBeGreaterThanOrEqual(dist(from()) - 0.01);
      expect(r.last.real).toBeGreaterThanOrEqual((dist(from()) / DRIVE_SPEED) * 1000 - 20);
      expect(Math.abs(r.last.real - r.a.eta)).toBeLessThanOrEqual(20);
      // turning him to the prince on arrival moves him by nothing one could see
      placeMayor(me, spot[0], spot[1], [-1, 0.2]);
      const q = poseOf(me, t, seeds, T0 + r.last.real);
      expect(Math.hypot(q.x - r.last.x, q.y - r.last.y)).toBeLessThanOrEqual(ON_SPOT);
    });

  it("from EVERY tile the audience can be held from there is a way, and the walk is longer than the old six seconds for most of them", () => {
    const all = reach();
    expect(all.length).toBeGreaterThan(150);
    let longer = 0, longest = 0;
    for (const from of all) {
      clearMayorOrder(); holdMayor(false);
      placeMayor(me, from[0], from[1], [1, 0]);
      const a = approachStart(me, t, seeds, T0, 0, spot);
      expect(a.ok, `no way from ${from}`).toBe(true);
      expect(a.eta).toBeGreaterThanOrEqual((dist(from) / DRIVE_SPEED) * 1000 - 1);
      if (a.eta > 6000) longer++;
      longest = Math.max(longest, a.eta);
    }
    expect(longer / all.length).toBeGreaterThan(0.8); // the old limit put him there in more than four of five cases
    expect(longest).toBeLessThan(45_000); // and the longest walk stays well under a minute
  });

  it("no way to the spot: nothing is ordered, he stays where he is and is not held; the answer is 'failed' at once", () => {
    const cs = courtSite();
    let solid: [number, number] | null = null;
    for (let i = 0; i < 12 && !solid; i++) for (let j = 0; j < 12 && !solid; j++) if (courtSolid(cs.x + i, cs.y + j)) solid = [cs.x + i + 0.2, cs.y + j + 0.2];
    expect(solid, "a tile inside a court building").not.toBeNull();
    placeMayor(me, middle[0], middle[1], [1, 0]);
    const a = approachStart(me, t, seeds, T0, 0, solid!);
    expect(a.ok).toBe(false);
    expect(approachStep(a, me, t, seeds, T0 + 60_000, 60_000, solid!)).toBe("failed");
    const q = poseOf(me, t, seeds, T0 + 60_000);
    expect([q.x, q.y]).toEqual(middle); // not moved, not put anywhere
    expect(q.walking).toBe(false);
    // not held: the player's next tap steers him again
    expect(commandMayor(me, t, seeds, T0 + 60_000, [middle[0] + 1, middle[1]])).toBe(true);
  });

  it("a way that ends short of the spot counts as no way (a tap would walk to the nearest reachable tile instead)", () => {
    // a goal out at sea: a tap snaps or stops short; the accolade walk refuses
    let sea: [number, number] | null = null;
    placeMayor(me, middle[0], middle[1], [1, 0]);
    for (let r = 12; r < 200 && !sea; r++) for (const [x, y] of [[middle[0] + r, middle[1]], [middle[0] - r, middle[1]], [middle[0], middle[1] + r], [middle[0], middle[1] - r]] as [number, number][]) {
      clearMayorOrder(); placeMayor(me, middle[0], middle[1], [1, 0]);
      if (commandMayor(me, t, seeds, T0, [x, y])) { const g = mayorGoal(T0)!; if (g[0] !== x || g[1] !== y) { sea = [x, y]; break; } }
    }
    expect(sea, "a goal a tap cannot reach exactly").not.toBeNull();
    clearMayorOrder(); placeMayor(me, middle[0], middle[1], [1, 0]);
    expect(walkMayorTo(me, t, seeds, T0, sea!)).toBeNull();
    const q = poseOf(me, t, seeds, T0 + 30_000);
    expect([q.x, q.y]).toEqual(middle); // the refused walk left him exactly where he was
  });

  it("a movement that does not happen: he is given up after the walk's time plus WALK_GRACE and is NOT put on the spot", () => {
    const r = run(middle, () => 100, { clockRuns: false });
    expect(r.a.ok).toBe(true);
    expect(r.state).toBe("failed");
    expect(r.track.some((f) => f.state === "arrived")).toBe(false);
    expect(r.last.real).toBeGreaterThan(r.a.eta + WALK_GRACE);
    expect(r.last.real).toBeLessThanOrEqual(r.a.eta + WALK_GRACE + 100);
    expect([r.last.x, r.last.y]).toEqual(middle); // still where he stood
    // what Game.tsx does next (accoladeEnd): the hold ends and he can be steered again
    holdMayor(false);
    expect(commandMayor(me, t, seeds, T0, [middle[0] + 1, middle[1]])).toBe(true);
  });

  it("while he walks up nobody steers him: taps and a second order are refused", () => {
    placeMayor(me, middle[0], middle[1], [1, 0]);
    const a = approachStart(me, t, seeds, T0, 0, spot);
    expect(a.ok).toBe(true);
    expect(commandMayor(me, t, seeds, T0 + 1000, [middle[0] + 3, middle[1]])).toBe(false);
    expect(approachStep(a, me, t, seeds, T0 + a.eta + 1, a.eta + 1, spot)).toBe("arrived");
  });

  for (const [name, frame] of [["4 frames a second", () => 250], ["one frame every two seconds", () => 2000], ["a six-second stall in the middle of the walk", (i: number) => (i === 20 ? 6000 : 100)], ["a stall longer than WALK_GRACE right at the end", (i: number) => (i === 0 ? 1 : 1e9)]] as const)
    it(`slow device, ${name}: the same walk, the same arrival — only seen in fewer pictures`, () => {
      const ref = run(middle, () => 16);
      const r = run(middle, name.startsWith("a stall longer") ? (i) => (i === 0 ? ref.a.eta - 500 : WALK_GRACE + 3000) : frame);
      expect(r.state).toBe("arrived");
      expect(Math.hypot(r.last.x - spot[0], r.last.y - spot[1])).toBeLessThanOrEqual(ON_SPOT);
      expect(r.a.eta).toBeCloseTo(ref.a.eta, 6); // the walk is measured in time, not in frames
      expect(topSpeed(r.track)).toBeLessThanOrEqual(DRIVE_SPEED * 1.02);
      // every picture shown lies on the way the smooth run took
      for (const f of r.track) expect(Math.min(...ref.track.map((g) => Math.hypot(g.x - f.x, g.y - f.y)))).toBeLessThan(0.05);
    });

  it("the safety limit covers the real walk: its time, the grace, the scene and two seconds", () => {
    placeMayor(me, far[0], far[1], [1, 0]);
    const a = approachStart(me, t, seeds, T0, 0, spot);
    expect(approachBudget(a, ACCOLADE.end)).toBe(a.eta + WALK_GRACE + ACCOLADE.end + 2000);
    expect(approachBudget(a, ACCOLADE.end)).toBeGreaterThan(a.eta + ACCOLADE.end);
  });
});

describe("F3: exactly one princely_knight call per accolade", () => {
  type Ans = { data: string | null; error: unknown };
  /** A database that answers when told to. */
  const db = () => {
    const open: ((a: Ans) => void)[] = [];
    let calls = 0;
    return { call: () => { calls++; return new Promise<Ans>((res) => open.push(res)); }, answer: (a: Ans) => open.shift()!(a), get calls() { return calls; } };
  };

  it("two clicks one right after the other: one request, the second click gets nothing", async () => {
    const g = knightGate(), d = db();
    const first = knightOnce(g, d.call), second = knightOnce(g, d.call);
    expect(d.calls).toBe(1); // shut before the answer — synchronously with the first click
    expect(await second).toBeNull();
    d.answer({ data: "knighted", error: null });
    expect((await first)!.data).toBe("knighted");
    expect(d.calls).toBe(1);
  });

  it("a slow answer and many clicks meanwhile: still one request, and none after it has knighted", async () => {
    const g = knightGate(), d = db();
    const first = knightOnce(g, d.call);
    const more = await Promise.all(Array.from({ length: 25 }, () => knightOnce(g, d.call)));
    expect(more.every((r) => r === null)).toBe(true);
    await new Promise((r) => setTimeout(r, 30)); // the answer is late
    expect(await knightOnce(g, d.call)).toBeNull();
    expect(d.calls).toBe(1);
    d.answer({ data: "knighted", error: null });
    await first;
    // during the walk and the scene, and afterwards
    for (let i = 0; i < 5; i++) expect(await knightOnce(g, d.call)).toBeNull();
    expect(d.calls).toBe(1);
    expect(g.shut).toBe(true);
  });

  it("the first call fails: the player is not locked out — the next click sends one new request", async () => {
    for (const fail of [{ data: null, error: { message: "network" } }, { data: null, error: null }] as Ans[]) {
      const g = knightGate(), d = db();
      const first = knightOnce(g, d.call);
      expect(await knightOnce(g, d.call)).toBeNull(); // while it is under way: shut
      d.answer(fail);
      await first;
      expect(g.shut).toBe(false);
      const again = knightOnce(g, d.call);
      expect(d.calls).toBe(2);
      d.answer({ data: "knighted", error: null });
      expect((await again)!.data).toBe("knighted");
      expect(await knightOnce(g, d.call)).toBeNull();
      expect(d.calls).toBe(2);
    }
  });

  it("a call that throws counts as failed and opens the gate again", async () => {
    const g = knightGate();
    let calls = 0;
    const r = await knightOnce(g, () => { calls++; return Promise.reject(new Error("offline")); });
    expect(r!.error).toBeTruthy();
    expect(g.shut).toBe(false);
    expect((await knightOnce(g, async () => { calls++; return { data: "knighted", error: null }; }))!.data).toBe("knighted");
    expect(calls).toBe(2);
  });

  it("'not yet' opens the gate again; 'already' (knighted elsewhere) shuts it like 'knighted'", async () => {
    const g = knightGate();
    await knightOnce(g, async () => ({ data: "not_yet", error: null }));
    expect(g.shut).toBe(false);
    await knightOnce(g, async () => ({ data: "already", error: null }));
    expect(g.shut).toBe(true);
  });
});

describe("F2 / F3: wiring (source)", () => {
  const game = readFileSync("src/components/Game.tsx", "utf8");
  const kneel = game.slice(game.indexOf("const kneel = async"), game.indexOf("armAccoladeGuard(want, 8000);"));
  const loop = game.slice(game.indexOf("const aw = accoladeWant.current;"), game.indexOf("} else if (real - aw.started >= ACCOLADE.end) accoladeEnd.current();"));

  it("the kneel button reaches the database only through the gate, and nothing awaits before it", () => {
    expect(kneel).toContain('const r = await knightOnce(knightDoor.current, () => rpc("princely_knight", { _seed: seedId }));');
    expect(kneel).toContain("if (!r) return;");
    expect(kneel.slice(0, kneel.indexOf("const r = await knightOnce(")).includes("await")).toBe(false);
    expect(game.match(/"princely_knight"/g)!.length).toBe(1);
    expect(game).toContain("const knightDoor = useRef(knightGate());");
  });
  it("the scene starts only on 'arrived'; on 'failed' it is left out; no fixed walking time, no putting him there before arrival", () => {
    expect(loop).toContain("aw.walk = approachStart(me, tw, S.seeds, nw, real, [kx, ky]);");
    expect(loop).toContain("const ap = approachStep(aw.walk, me, tw, S.seeds, nw, real, [kx, ky]);");
    expect(loop.indexOf('if (ap === "arrived") {')).toBeGreaterThan(0);
    expect(loop.indexOf("placeMayor(")).toBeGreaterThan(loop.indexOf('if (ap === "arrived") {'));
    expect(loop.match(/placeMayor\(/g)!.length).toBe(1);
    expect(loop.match(/startAccolade\(/g)!.length).toBe(1);
    expect(loop.indexOf("startAccolade(")).toBeLessThan(loop.indexOf('} else if (ap === "failed") {'));
    // the end before the scene began plays the fanfare itself (accoladeEnd), so the 'failed' branch only ends
    expect(loop.slice(loop.indexOf('} else if (ap === "failed") {'))).toContain("accoladeEnd.current();");
    expect(game).toContain('if (!want.started) jingle("stage");');
    expect(game).not.toContain("ACCOLADE_WALK_MAX");
    expect(readFileSync("src/game/accolade.ts", "utf8")).not.toContain("ACCOLADE_WALK_MAX");
  });
  it("the safety limit follows the walk and is cleared when the show ends", () => {
    expect(loop).toContain("armGuardRef.current(aw, approachBudget(aw.walk, ACCOLADE.end));");
    expect(game).toContain("accoladeEnd.current = () => { window.clearTimeout(accoladeGuard.current); if (!want.started) jingle(\"stage\"); accoladeWant.current = null; setAccolading(false); holdMayor(false); endAccolade(); mount(); setKnightFest({ seedId, female }); };");
  });
});
