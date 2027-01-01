// The ride to the march: he is never beamed there, he always arrives, and he obeys again afterwards (player report, 1/2027).
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { LANGS } from "./i18n";
import { COURT } from "./lang/court";
import { MARK_TEXT } from "./lang/mark";
import { MARK_NW, inMark } from "./mark-field";
import { markPlace } from "./mark-map";
import {
  dropRide,
  endRide,
  FLIGHT_MS,
  flightAt,
  RIDE_IN_MAX_MS,
  RIDE_OUT_MS,
  startRide,
  stepRide,
  type Rider,
} from "./mark-ride";
import {
  clearMayorOrder,
  commandMayor,
  holdMayor,
  mayorRoute,
  placeMayor,
  poseOf,
  setMounted,
  setStrollHold,
  townOf,
} from "./people";
import { setRealm, type Realm } from "./time";
import { canPlant, type Seed } from "./world";

const T0 = Date.parse("2027-01-01T11:00:00Z"),
  MAPS = Object.keys(MARK_NW) as Realm[];
afterEach(() => {
  holdMayor(false);
  clearMayorOrder();
  setMounted(false);
  setStrollHold(false);
  setRealm("europe");
});
/** A village 60 to 200 tiles from the fork of this map, and its mayor in stroll mode. */
function village(realm: Realm) {
  setRealm(realm);
  const fork = markPlace("gabelung")!;
  for (let d = 60; d < 200; d += 7)
    for (let a = 0; a < 24; a++) {
      const x = Math.round(fork[0] + Math.cos(a) * d),
        y = Math.round(fork[1] + Math.sin(a) * d);
      if (canPlant(x, y, []) !== null) continue;
      const s = {
        id: `v-${realm}`,
        name: "V",
        owner_name: "",
        x,
        y,
        user_id: "u",
        realm,
        created_at: new Date(T0 - 20 * 864e5).toISOString(),
      } as unknown as Seed;
      const seeds = [s],
        town = townOf(s, seeds, T0),
        me = town.people.find((p) => p.role === "mayor")!;
      setStrollHold(true);
      return { fork, w: { me, town, seeds, now: T0 } satisfies Rider as Rider };
    }
  throw new Error(`no village on ${realm}`);
}
function ride(realm: Realm, calm = false) {
  const { fork, w } = village(realm),
    r = startRide(w, fork, 4, calm),
    seen: { part: string; x: number; y: number; view: boolean; ms: number }[] = [];
  let ms = 0,
    done = false;
  while (!done && ms < 60_000) {
    const f = stepRide(r, 50, w),
      q = poseOf(w.me, w.town, w.seeds, w.now);
    seen.push({ part: r.part, x: q.x, y: q.y, view: !!f.view, ms });
    done = f.done;
    ms += 50;
    w.now += 50;
  }
  return { fork, w, seen, done, ms };
}

describe("ride to the march", () => {
  it.each(MAPS)(
    "%s: he rides off, the view crosses the land, he rides in from the edge and stands at the fork",
    (realm) => {
      const { fork, w, seen, done, ms } = ride(realm);
      expect(done).toBe(true);
      expect(ms).toBeLessThanOrEqual(RIDE_OUT_MS + FLIGHT_MS + RIDE_IN_MAX_MS + 200);
      const q = poseOf(w.me, w.town, w.seeds, w.now);
      expect([q.x, q.y]).toEqual([...fork]);
      expect([...new Set(seen.map((s) => s.part))]).toEqual(["out", "over", "in"]);
      // the one change of place happens while the view is elsewhere; whenever it follows him he moves step by step
      for (let i = 1; i < seen.length; i++)
        if (!seen[i]!.view && !seen[i - 1]!.view)
          expect(Math.hypot(seen[i]!.x - seen[i - 1]!.x, seen[i]!.y - seen[i - 1]!.y)).toBeLessThan(
            0.3,
          );
      const inside = seen.filter((s) => s.part === "in");
      expect(inside.length * 50).toBeGreaterThan(3000); // he is really seen riding in
      for (const s of inside) expect(inMark(Math.round(s.x), Math.round(s.y))).toBe(true);
      expect(commandMayor(w.me, w.town, w.seeds, w.now, [fork[0] + 2, fork[1]])).toBe(true);
    },
  );
  it.each(MAPS)("%s: the way from the edge of the field to the fork is open", (realm) => {
    const { fork, w } = village(realm);
    expect(mayorRoute(w.town, [fork[0] - 5, fork[1]], [fork[0], fork[1]], w.seeds)).toHaveLength(6);
  });
  it("during the ride neither tap nor key moves him; cut short he stands at the fork; stopped he stays on his way and obeys", () => {
    const { fork, w } = village("europe"),
      at = () => {
        const q = poseOf(w.me, w.town, w.seeds, w.now);
        return [q.x, q.y];
      };
    const r = startRide(w, fork, 4, false);
    expect(commandMayor(w.me, w.town, w.seeds, w.now, [w.seeds[0]!.x, w.seeds[0]!.y])).toBe(false);
    endRide(r, w);
    expect(at()).toEqual([...fork]);
    placeMayor(w.me, w.seeds[0]!.x, w.seeds[0]!.y, [1, 0]);
    startRide(w, fork, 4, false);
    dropRide();
    expect(inMark(Math.round(at()[0]!), Math.round(at()[1]!))).toBe(false);
    expect(commandMayor(w.me, w.town, w.seeds, w.now, [w.seeds[0]!.x + 2, w.seeds[0]!.y])).toBe(
      true,
    );
  });
  it("with less motion asked for, the flight across the land is left out", () => {
    const { seen, done } = ride("europe", true);
    expect(done).toBe(true);
    expect(seen.every((s) => s.part === "in" && !s.view)).toBe(true);
  });
  it("the flight starts and ends exactly where it should", () => {
    const f = { a: [10, 20], b: [300, 400], z0: 4, z1: 2, ms: 0 } as const;
    expect(flightAt(f)).toEqual({ x: 10, y: 20, zoom: 4, done: false });
    expect(flightAt({ ...f, ms: FLIGHT_MS })).toEqual({ x: 300, y: 400, zoom: 2, done: true });
    expect(flightAt({ ...f, ms: FLIGHT_MS / 2 }).zoom).toBeLessThan(0.45);
  });
  it("the march has a name on the map in every language, near and far, and a frame on the minimap", () => {
    for (const l of LANGS) {
      expect(MARK_TEXT[l].name).toBeTruthy();
      expect(MARK_TEXT[l].name).not.toBe(COURT[l].name);
      expect(MARK_TEXT[l].skip).toBeTruthy();
    }
    expect(
      readFileSync("src/game/render.ts", "utf8").match(/ drawMarkLabel\(c, cam/g),
    ).toHaveLength(2);
    expect(readFileSync("src/components/hud/Minimap.tsx", "utf8")).toContain("markCorner()");
  });
});
