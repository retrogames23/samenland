// Realm isolation, the static fence: the trusted server never sets the map "for later". The active map is module state
// (src/game/time.ts) and an isolate serves every map, so server code derives a village only inside
// inRealm(realm, () => …) — synchronous, released afterwards. setRealm is for a browser tab, tests and the simulation.
// The runtime side of the same rule is realm-isolation.pg.test.ts (strict guard on every trusted path).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..");
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? files(p) : [p]; });
}
const server = [...files(join(ROOT, "lib")), ...files(join(ROOT, "routes")), join(ROOT, "server.ts")]
  .filter((p) => /\.(ts|tsx)$/.test(p) && !/\.(test|testkit)\.tsx?$/.test(p) && !p.endsWith(".pg.test.ts"));

describe("server code and the active map", () => {
  it("covers the server files", () => {
    expect(server.length).toBeGreaterThan(40);
    expect(server.some((p) => p.endsWith("treasury.server.ts"))).toBe(true);
    expect(server.some((p) => p.endsWith(join("api", "public", "build-mail.ts")))).toBe(true);
  });
  it("no server file calls setRealm", () => {
    const hits = server.filter((p) => /\bsetRealm\b/.test(readFileSync(p, "utf8"))).map((p) => p.slice(ROOT.length + 1));
    expect(hits).toEqual([]);
  });
  it("the server files that derive villages do it through inRealm", () => {
    const must = ["lib/treasury.server.ts", "lib/encounter.server.ts", "lib/market.server.ts", "lib/civic-place.server.ts", "lib/resources.server.ts",
      "lib/wedding-audit.server.ts", "lib/wedding-sweep.server.ts", "routes/api/public/build-mail.ts"];
    for (const f of must) expect(readFileSync(join(ROOT, f), "utf8"), f).toMatch(/\binRealm\(/);
  });
  it("no inRealm computation in server code is declared async or awaits", () => {
    const bad: string[] = [];
    for (const p of server) {
      const src = readFileSync(p, "utf8");
      for (let i = src.indexOf("inRealm("); i >= 0; i = src.indexOf("inRealm(", i + 1)) {
        // the call's argument list: from the opening parenthesis to its matching closing one
        let depth = 0, j = i + "inRealm".length;
        for (; j < src.length; j++) { const c = src[j]; if (c === "(") depth++; else if (c === ")" && --depth === 0) break; }
        const call = src.slice(i, j + 1);
        if (/\basync\b|\bawait\b/.test(call)) bad.push(`${p.slice(ROOT.length + 1)}: ${call.slice(0, 80)}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

// The cache catalogue. Every module-level Map / WeakMap / Front in src/game that starts empty is a cache or a store.
// Each one is either emptied when the map state switches (named in world.ts voidWorld or in the module's own
// onRealmSwitch / onGeoChange reset) or listed below with the reason why it does not depend on the map. A new cache
// fails this test until it is put into one of the two — so "forgotten in the reset" cannot happen silently again.
describe("cache catalogue: every module cache is reset on a map switch or reviewed as map-independent", () => {
  const GAME = join(ROOT, "game");
  const EMPTY = /^(?:export )?(?:const|let) (\w+)(?:\s*:[^=]*)? = new (?:Map|WeakMap|Front)(?:<.*?>)?\(\);/gm;
  /** file → names that are deliberately NOT reset, with the reason */
  const REVIEWED: Record<string, Record<string, string>> = {
    "time.ts": { hours: "replaced in apply() together with the time zone" },
    "character.ts": { cache: "emptied by resetCharacters, registered with onRealmSwitch" },
    "people.ts": { remote: "positions of other players' mayors received over realtime in the browser; no derived terrain" },
    "stiftungszeit.ts": { spanCache: "folded from purchase rows alone, keyed by the rows array; no terrain, no realm clock" },
    "traits.ts": { chosen: "traits a player chose, from the seed row, keyed by person id" },
    // drawing, sprites and sound of the browser tab (never run by a trusted server path; a tab shows one map, and on an
    // admin's map change render.ts and water-look.ts reset their terrain-derived parts through onGeoChange)
    "render.ts": { "*": "canvas drawing caches of the browser tab" },
    "nature-sprites.ts": { "*": "loaded images and canvas patterns" },
    "building-sprites.ts": { "*": "sprite shadows and outlines" },
    "folk-sprites.ts": { "*": "loaded and tinted sprites" },
    "walk-rig.ts": { "*": "animation frames" },
    "man-walk8.ts": { "*": "animation frame pairs" },
    "figure.ts": { "*": "figure layer tables" },
    "fire.ts": { "*": "flame sprites" },
    "season-art.ts": { "*": "seasonal sprite variants" },
    "winter-way.ts": { "*": "canvas patterns" },
    "water-look.ts": { brushes: "canvas brushes (the terrain-derived masks are reset through onGeoChange)" },
    "dog.ts": { "*": "the tab's own dog animation state" },
    "audio.ts": { "*": "decoded sound buffers" },
    "perf-probe.ts": { "*": "measurement counters" },
  };
  const gameFiles = readdirSync(GAME).filter((n) => n.endsWith(".ts") && !/\.(test|bench)\.ts$/.test(n));

  it("finds the caches (the scan is not empty)", () => {
    const world = readFileSync(join(GAME, "world.ts"), "utf8");
    expect([...world.matchAll(EMPTY)].length).toBeGreaterThan(30);
  });
  it("every empty module-level Map, WeakMap and Front in src/game is reset or reviewed", () => {
    const open: string[] = [];
    for (const n of gameFiles) {
      const src = readFileSync(join(GAME, n), "utf8");
      const names = [...src.matchAll(EMPTY)].map((m) => m[1]!);
      if (!names.length) continue;
      // the text of the module's resets: voidWorld (world.ts) and every onRealmSwitch / onGeoChange callback
      let reset = [...src.matchAll(/on(?:RealmSwitch|GeoChange)\(([\s\S]*?)\);\n/g)].map((m) => m[1]).join("\n");
      const v = src.indexOf("function voidWorld()");
      if (v >= 0) reset += src.slice(v, src.indexOf("\n}\n", v));
      const ok = REVIEWED[n] ?? {};
      for (const name of names) if (!new RegExp(`\\b${name}\\b`).test(reset) && !ok[name] && !ok["*"]) open.push(`${n}: ${name}`);
    }
    expect(open).toEqual([]);
  });
  it("world.ts: voidWorld is registered for every switch of the map state, and after every declaration", () => {
    const world = readFileSync(join(GAME, "world.ts"), "utf8");
    expect(world.trimEnd().endsWith("onRealmSwitch(voidWorld);")).toBe(true);
  });
});
