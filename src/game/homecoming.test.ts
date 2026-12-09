// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { setRealm } from "./time";
import { townOf, poseOf, standable, type Person, type Town } from "./people";
import { radiusOf, effAge, type Seed } from "./world";
import {
  HOMECOMING_SINCE, HOME_AWAY, HOME_NEAR, HOME_MAX, HOME_MIN, HOME_PACE, HOME_STAY, HOME_AFTER, HOME_RIDE, HOME_LINE, HOME_EDGE,
  homecomingOwed, ridesIn, welcomedHome, noteWelcomedHome, seatFront, entryTile, planHomecoming, standerAt,
  startHomecoming, homecomingArrived, homecomingRuns, endHomecoming, homecomingNow,
} from "./homecoming";
import { chronicleEvents, withKnight, type ChronEvent } from "./chronicle";
import { KNIGHT_HOME } from "./lang/knight-home";

// Step 3 of the accolade: when the new knight first rides home, the bells ring and the village lines the way to his
// seat — once, shown only to its own player — and the village chronicle records the accolade.

const s = { id: "home-1", name: "Heimdorf", owner: "Anna Huber", user_id: "u1", x: 520, y: 480, hue: 30, created_at: "2026-10-07T23:29:00Z", realm: "europe" } as unknown as Seed;
const seeds = [s];
const NOW = Date.parse("2026-11-02T14:00:00Z"); // an afternoon: the village is up and about
let t: Town, mayor: Person;
beforeEach(() => { setRealm("europe"); localStorage.clear(); t = townOf(s, seeds, NOW); mayor = t.people.find((p) => p.role === "mayor")!; });
afterEach(() => endHomecoming());

const plan = () => {
  const from = entryTile(s, t, seeds, radiusOf(effAge(s, seeds, NOW)), [s.x + 40, s.y + 10])!;
  expect(from).not.toBeNull();
  return { from, p: planHomecoming(s, t, seeds, NOW, from, (q) => poseOf(q, t, seeds, NOW))! };
};

describe("when a homecoming is owed", () => {
  it("only for an accolade from the cut-over day on, only once, only by day", () => {
    const day = 10, at = HOMECOMING_SINCE + 3600e3;
    expect(homecomingOwed(at, false, day)).toBe(true);
    expect(homecomingOwed(HOMECOMING_SINCE - 1, false, day)).toBe(false); // knighted before: rode home long ago
    expect(homecomingOwed(undefined, false, day)).toBe(false); // no knight
    expect(homecomingOwed(at, true, day)).toBe(false); // already welcomed
    for (const night of [0, 3, 5.9, 21, 23.5]) expect(homecomingOwed(at, false, night), `${night} h`).toBe(false);
    for (const hour of [6, 12, 20.9]) expect(homecomingOwed(at, false, hour), `${hour} h`).toBe(true);
  });
  it("the welcome is noted per village in the browser; blocked storage does not break anything", () => {
    expect(welcomedHome("a")).toBe(false);
    noteWelcomedHome("a");
    expect(welcomedHome("a")).toBe(true);
    expect(welcomedHome("b")).toBe(false);
    noteWelcomedHome("b");
    expect(welcomedHome("a") && welcomedHome("b")).toBe(true);
    localStorage.setItem("samenland-knight-home", "{broken");
    expect(welcomedHome("a")).toBe(false);
    expect(() => noteWelcomedHome("a")).not.toThrow();
  });
  it("riding in: he must have been away and come back — strolling about at home never counts", () => {
    const st = { away: false }, r = 8;
    expect(ridesIn(st, 2, r)).toBe(false); // starts at home
    expect(ridesIn(st, r + HOME_NEAR + 1, r)).toBe(false); // a turn around the fields is not "away"
    expect(ridesIn(st, 2, r)).toBe(false);
    expect(ridesIn(st, r + HOME_AWAY + 1, r)).toBe(false); // now he is away
    expect(ridesIn(st, r + HOME_NEAR + 0.5, r)).toBe(false); // on his way back, not yet at the village
    expect(ridesIn(st, r + HOME_NEAR, r)).toBe(true); // he rides in — exactly once
    expect(ridesIn(st, r, r)).toBe(false);
    expect(ridesIn(st, 1, r)).toBe(false);
  });
});

describe("the line of villagers", () => {
  it("the way leads from the village edge to the tile before the mayor's seat", () => {
    const { from, p } = plan();
    const seat = seatFront(s, t, seeds);
    expect(standable(t, seat[0], seat[1], seeds)).toBe(true);
    expect(p.way[0]).toEqual(from);
    expect(p.way[p.way.length - 1]).toEqual(seat);
    expect(p.way.length).toBeGreaterThan(4);
    // the gate lies on the rim, on the side he comes from
    // on the rim — in a big town at most HOME_RIDE tiles out, so the ride never takes minutes
    const rim = Math.min(radiusOf(effAge(s, seeds, NOW)) + HOME_EDGE, HOME_RIDE);
    expect(Math.abs(Math.hypot(from[0] - s.x, from[1] - s.y) - rim)).toBeLessThan(5);
    expect(Math.hypot(from[0] - s.x, from[1] - s.y)).toBeLessThanOrEqual(HOME_RIDE + 5);
    expect(from[0]).toBeGreaterThan(s.x);
  });
  it("villagers stand beside the way, never on it, never two on one tile, never inside a building — and the mayor is not among them", () => {
    const { p } = plan();
    expect(p.folk.length).toBeGreaterThanOrEqual(15); // a village of some ninety people turns out in numbers
    expect(p.folk.length).toBeLessThanOrEqual(HOME_MAX);
    const onWay = new Set(p.way.map((q) => q.join(","))), seen = new Set<string>();
    for (const f of p.folk) {
      const end = f.path[f.path.length - 1]!, k = end.join(",");
      expect(onWay.has(k), `on the way: ${k}`).toBe(false);
      expect(seen.has(k), `two on ${k}`).toBe(false); seen.add(k);
      expect(standable(t, end[0], end[1], seeds)).toBe(true);
      // beside the way, in the first or second row: the tile he faces is a way tile at most two away
      expect(onWay.has(f.face.join(","))).toBe(true);
      expect(Math.max(Math.abs(f.face[0] - end[0]), Math.abs(f.face[1] - end[1]))).toBeLessThanOrEqual(2);
      expect(f.id).not.toBe(mayor.id);
      // he starts where he really is (or at his door) and every step of his path is walkable
      const who = t.people.find((q) => q.id === f.id)!, q0 = poseOf(who, t, seeds, NOW);
      if (q0.visible) expect(f.path[0]).toEqual([q0.x, q0.y]);
      for (const step of f.path.slice(1)) expect(standable(t, step[0], step[1], seeds), `${step}`).toBe(true);
    }
    // they line the last stretch before the seat, on more than one tile of it
    const along = p.folk.map((f) => p.way.findIndex((w) => w[0] === f.face[0] && w[1] === f.face[1]));
    expect(Math.min(...along)).toBeGreaterThanOrEqual(p.way.length - HOME_LINE);
    expect(new Set(along).size).toBeGreaterThan(2);
  });
  it("the same inputs give the same line (no randomness between two looks)", () => {
    expect(JSON.stringify(plan().p)).toBe(JSON.stringify(plan().p));
  });
  it("each villager hurries out, stands facing the way, hurries back — never jumping — and is back in his routine afterwards", () => {
    const { p } = plan();
    for (const f of p.folk.slice(0, 8)) {
      expect(standerAt(f, 0, HOME_STAY)).toBeNull();
      let last: { x: number; y: number } | null = null, stood = false;
      const total = HOME_STAY + f.delay + (f.len / HOME_PACE) * 1000 + 2000;
      for (let ms = 0; ms <= total; ms += 100) {
        const q = standerAt(f, ms, HOME_STAY);
        if (q && last) expect(Math.hypot(q.x - last.x, q.y - last.y)).toBeLessThanOrEqual(HOME_PACE * 0.1 + 1e-6);
        if (q && !q.walking) {
          stood = true;
          const end = f.path[f.path.length - 1]!;
          expect([q.x, q.y]).toEqual(end);
          expect(Math.sign(q.dir[0])).toBe(Math.sign(f.face[0] - end[0] || 0.001));
        }
        last = q;
      }
      expect(stood).toBe(true);
      expect(standerAt(f, total, HOME_STAY)).toBeNull();
      // he leaves from and returns to the same point
      const out = standerAt(f, f.delay + 1, HOME_STAY)!, back = standerAt(f, HOME_STAY + (f.len / HOME_PACE) * 1000 - 1, HOME_STAY)!;
      expect(Math.hypot(out.x - f.path[0]![0], out.y - f.path[0]![1])).toBeLessThan(0.01);
      expect(Math.hypot(back.x - f.path[0]![0], back.y - f.path[0]![1])).toBeLessThan(0.01);
    }
  });
});

describe("on the screen only", () => {
  it("while it runs the standers are shown by the way; the mayor and everyone else keep their pose; afterwards all is as before", () => {
    const { p } = plan();
    const before = new Map(t.people.map((q) => [q.id, poseOf(q, t, seeds, NOW + 30_000)]));
    startHomecoming(p, NOW);
    expect(homecomingNow()).toBe(p);
    const ids = new Set(p.folk.map((f) => f.id));
    let moved = 0;
    for (const q of t.people) {
      const now = poseOf(q, t, seeds, NOW + 30_000), was = before.get(q.id)!;
      if (ids.has(q.id)) {
        const end = p.folk.find((f) => f.id === q.id)!.path.slice(-1)[0]!;
        expect([now.x, now.y]).toEqual(end);
        expect(now.visible).toBe(true);
        expect(now.walking).toBe(false);
        moved++;
      } else expect([now.x, now.y, now.visible, now.act]).toEqual([was.x, was.y, was.visible, was.act]);
    }
    expect(moved).toBe(p.folk.length);
    expect(ids.has(mayor.id)).toBe(false);
    // whenever a stander stands still he stands on ground he can stand on (his way there runs over walkable tiles from
    // wherever his routine had him: checked tile by tile in "the line of villagers")
    let standing = 0;
    for (let ms = 0; ms < HOME_STAY + 40_000; ms += 700) for (const f of p.folk) {
      const q = poseOf(t.people.find((x) => x.id === f.id)!, t, seeds, NOW + ms);
      if (q.visible && q.act === "fete" && !q.walking) { standing++; expect(standable(t, q.x, q.y, seeds), `${f.id} at ${ms}`).toBe(true); }
    }
    expect(standing).toBeGreaterThan(p.folk.length * 20);
    endHomecoming();
    for (const q of t.people) { const now = poseOf(q, t, seeds, NOW + 30_000), was = before.get(q.id)!; expect([now.x, now.y, now.visible, now.act]).toEqual([was.x, was.y, was.visible, was.act]); }
  });
  it("another village's people are never touched", () => {
    const o = { ...s, id: "other", x: 620, y: 480 } as Seed, both = [s, o], to = townOf(o, both, NOW);
    const before = to.people.map((q) => poseOf(q, to, both, NOW + 30_000));
    startHomecoming(plan().p, NOW);
    to.people.forEach((q, i) => { const n = poseOf(q, to, both, NOW + 30_000); expect([n.x, n.y, n.visible]).toEqual([before[i]!.x, before[i]!.y, before[i]!.visible]); });
  });
  it("it ends by itself; once the mayor has reached his seat the villagers go home HOME_AFTER later", () => {
    const { p } = plan();
    startHomecoming(p, NOW);
    expect(homecomingRuns(NOW + 10_000)).toBe(true);
    homecomingArrived(NOW + 10_000);
    const f = p.folk[0]!, who = t.people.find((q) => q.id === f.id)!;
    expect(poseOf(who, t, seeds, NOW + 10_000 + HOME_AFTER - 100).walking).toBe(false); // still standing
    expect(poseOf(who, t, seeds, NOW + 10_000 + HOME_AFTER + 300).walking).toBe(true); // on his way back
    expect(homecomingRuns(NOW + HOME_STAY + 120_000)).toBe(false);
    expect(homecomingNow()).toBeNull();
    // a village without enough people for a line: no line, and nothing breaks
    startHomecoming({ ...p, folk: [] }, NOW);
    expect(poseOf(who, t, seeds, NOW + 5000).act).not.toBe("fete");
  });
  it("no rule, no server computation and no growth input reads the homecoming", () => {
    for (const f of ["world.ts", "households.ts", "resident-tax.ts", "prosperity.ts", "economy.ts", "princely.ts", "people.ts", "chronicle.ts"])
      expect(readFileSync(`src/game/${f}`, "utf8"), f).not.toContain("./homecoming");
    for (const f of ["src/lib/treasury.server.ts"]) expect(readFileSync(f, "utf8")).not.toMatch(/homecoming|setPoseHook/);
    // the pose hook is set in one place only
    const people = readFileSync("src/game/people.ts", "utf8");
    expect(people).toContain("if (poseHook && !inPoseHook) {");
    expect(readFileSync("src/game/homecoming.ts", "utf8").match(/setPoseHook\(/g)!.length).toBe(2); // start and end
  });
});

describe("the village chronicle records the accolade", () => {
  const win = { from: 1000, to: 5000, events: [{ at: 2000, code: "family", x: 1, y: 1 }, { at: 4000, code: "houses", n: 2 }] as ChronEvent[] };
  it("inside the window it is added once, in time order; nothing else changes", () => {
    const c = withKnight(win, 3000);
    expect(c.events.map((e) => e.code)).toEqual(["family", "knight", "houses"]);
    expect(c.events[1]).toEqual({ at: 3000, code: "knight" });
    expect(withKnight(c, 3000)).toBe(c); // not twice
    expect(win.events.length).toBe(2); // the input is left alone
  });
  it("outside the window, or without a knighthood, the chronicle is returned as it was", () => {
    for (const at of [undefined, null, 1000, 999, 5001]) expect(withKnight(win, at)).toBe(win);
    expect(withKnight(win, 5000).events.at(-1)!.code).toBe("knight"); // the window's end counts
  });
  it("the derived chronicle itself never invents it: it comes only from the database instant handed in", () => {
    expect(chronicleEvents(s, seeds, NOW - 7 * 864e5, NOW).events.some((e) => e.code === "knight")).toBe(false);
    const game = readFileSync("src/components/Game.tsx", "utf8");
    expect(game).toContain('supabase.from("knighthoods").select("seed_id, created_at")');
    expect(game.match(/withKnight\(/g)!.length).toBe(3); // return banner, manual chronicle, late arrival of the knighthood rows
    expect(game).toContain('e.code === "knight" ? KNIGHT_HOME[lang].chron(');
  });
  it("every language has the two texts, with name and title", () => {
    for (const [lang, K] of Object.entries(KNIGHT_HOME)) {
      expect(K.home("Dorf", "Dame", "Anna"), lang).toContain("Anna");
      expect(K.home("Dorf", "Dame", "Anna"), lang).toContain("Dorf");
      expect(K.chron("Dame", "Anna"), lang).toContain("Anna");
      expect(K.chron("Dame", "Anna"), lang).toContain("Dame");
    }
  });
});

describe("wiring (source)", () => {
  const game = readFileSync("src/components/Game.tsx", "utf8");
  it("riding in during a stroll and 'return home' both lead to the one welcome; it is noted before anything is shown", () => {
    expect(game).toContain("if (ridesIn(homeAway.current, Math.hypot(q.x - my.x, q.y - my.y), rad) && homecomingOwed(knightAt.current.get(my.id), welcomedHome(my.id), worldHour(nw))) homeFn.current(my, tw, me, [q.x, q.y]);");
    expect(game).toContain("onClick={() => { if (rideHome()) return; clearMayorOrder(); setWalk(false); }}");
    const fn = game.slice(game.indexOf("homeFn.current = (s, tw, me, from) => {"), game.indexOf("const rideHome = (): boolean => {"));
    expect(fn.indexOf("noteWelcomedHome(s.id);")).toBeLessThan(fn.indexOf("startHomecoming("));
    expect(fn).toContain("festivePeal();");
    // the welcome has a note of its own with a bell — not the gift note, whose coin stood above it at first
    expect(fn).toContain("setHomeNote(KNIGHT_HOME[lang].home(");
    expect(fn).not.toContain("setVisitNote(");
    const note = game.slice(game.indexOf("{homeNote && ("), game.indexOf("{visitNote && ("));
    expect(note).toContain('<div data-walk role="status" data-testid="home-note"');
    expect(note).toContain("🔔");
    expect(note).not.toContain("🪙");
    expect(game).toContain("useEffect(() => () => endHomecoming(), []);");
  });
});
