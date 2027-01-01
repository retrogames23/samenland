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
    const must = ["lib/treasury.server.ts", "lib/encounter.server.ts", "lib/market.server.ts", "lib/civic-place.server.ts", "lib/founding.server.ts", "lib/resources.server.ts",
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

// The cache catalogue. Every module-level Map / WeakMap / Front in src/game — in every subdirectory — that starts empty
// is a cache or a store. Each one is either emptied when the map state switches (named in world.ts voidWorld or in the
// module's own onRealmSwitch / onGeoChange reset) or listed below with the reason why it does not depend on the map.
// A new cache fails this test until it is put into one of the two — so "forgotten in the reset" cannot happen silently.
//
// Scope, exactly: productive .ts/.tsx files under src/game, recursively (today: the game modules themselves, lang/ —
// texts —, simulation/ — the offline long-run tool, never imported by the live game — and __ref/ — legacy reference
// implementations that comparison tests run against). Excluded: *.test.* and *.bench.* files only; no directory is
// left out. Detected: a declaration at the start of a line of the form `const|let name = new Map|WeakMap|Front(...)()`
// with an empty argument list. NOT detected by this scan: single-value caches (`let cache: X | null = null`), caches
// held in an object field or array, and caches created inside functions — those are listed by hand in
// docs/realm-isolation.md (Speicherkatalog).
describe("cache catalogue: every module cache is reset on a map switch or reviewed as map-independent", () => {
  const GAME = join(ROOT, "game");
  const EMPTY = /^(?:export )?(?:const|let) (\w+)(?:\s*:[^=]*)? = new (?:Map|WeakMap|Front)(?:<.*?>)?\(\);/gm;
  /** file (path below src/game) → names that are deliberately NOT reset, with the reason */
  const REVIEWED: Record<string, Record<string, string>> = {
    "time.ts": { hours: "replaced in apply() together with the time zone" },
    "world.ts": { NO_SITES: "constant empty answer of specialSites for the trial village of versorgung/grunddorf.ts; never written" },
    "character.ts": { cache: "emptied by resetCharacters, registered with onRealmSwitch" },
    "people.ts": { remote: "positions of other players' mayors received over realtime in the browser; no derived terrain" },
    "stiftungszeit.ts": { spanCache: "folded from purchase rows alone, keyed by the rows array; no terrain, no realm clock" },
    "ft2-3.ts": { fmts: "date formatters keyed by time zone name; the caller names the map, no map state is read" },
    "book-at.ts": { after: "guide chapters per language after the release switch: static texts only, no terrain, no realm clock" },
    "sitz-ebene.ts": { tiles: "stored castle tiles of the loaded map, filled by the browser tab only (Game.tsx); no derived terrain" },
    "traits.ts": { chosen: "traits a player chose, from the seed row, keyed by person id" },
    // drawing, sprites and sound of the browser tab (never run by a trusted server path; a tab shows one map, and on an
    // admin's map change render.ts and water-look.ts reset their terrain-derived parts through onGeoChange)
    "render.ts": { "*": "canvas drawing caches of the browser tab" },
    "nature-sprites.ts": { "*": "loaded images and canvas patterns" },
    "building-sprites.ts": { "*": "sprite shadows and outlines" },
    "door-green.ts": { images: "loaded images, keyed by url" },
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
  const productive = (p: string) => /\.tsx?$/.test(p) && !/\.(test|bench)\.tsx?$/.test(p);
  const gameFiles = files(GAME).filter(productive).map((p) => ({ name: p.slice(GAME.length + 1).split("\\").join("/"), src: readFileSync(p, "utf8") }));
  /** The caches of `list` that are neither reset on a switch nor reviewed. */
  function open(list: { name: string; src: string }[]): string[] {
    const out: string[] = [];
    for (const { name: n, src } of list) {
      const names = [...src.matchAll(EMPTY)].map((m) => m[1]!);
      if (!names.length) continue;
      // the text of the module's resets: voidWorld (world.ts) and every onRealmSwitch / onGeoChange callback
      let reset = [...src.matchAll(/on(?:RealmSwitch|GeoChange)\(([\s\S]*?)\);\n/g)].map((m) => m[1]).join("\n");
      const v = src.indexOf("function voidWorld()");
      if (v >= 0) reset += src.slice(v, src.indexOf("\n}\n", v));
      const ok = REVIEWED[n] ?? {};
      for (const name of names) if (!new RegExp(`\\b${name}\\b`).test(reset) && !ok[name] && !ok["*"]) out.push(`${n}: ${name}`);
    }
    return out;
  }

  it("scans src/game recursively: the game modules and every subdirectory, tests and benchmarks left out", () => {
    const names = gameFiles.map((f) => f.name);
    expect(names).toContain("world.ts");
    for (const dir of ["lang/", "simulation/", "__ref/"]) expect(names.filter((n) => n.startsWith(dir)).length, dir).toBeGreaterThan(0);
    expect(names.filter((n) => n.includes("/")).length).toBeGreaterThan(50);
    // every directory below src/game is represented (none is skipped by name)
    const dirs = readdirSync(GAME).filter((n) => statSync(join(GAME, n)).isDirectory());
    for (const dir of dirs) if (files(join(GAME, dir)).some(productive)) expect(names.some((n) => n.startsWith(`${dir}/`)), dir).toBe(true);
    expect(names.some((n) => /\.(test|bench)\./.test(n))).toBe(false);
    expect([...gameFiles.find((f) => f.name === "world.ts")!.src.matchAll(EMPTY)].length).toBeGreaterThan(30);
  });
  it("every empty module-level Map, WeakMap and Front under src/game is reset or reviewed", () => {
    expect(open(gameFiles)).toEqual([]);
  });
  it("the scan really finds an unsorted cache — at the top level and in a subdirectory, as const or let, typed or not", () => {
    const sample = (name: string, decl: string) => ({ name, src: `import { x } from "./y";\n${decl}\nexport const f = () => 1;\n` });
    expect(open([sample("neu.ts", "const roofCache = new Map<string, number>();")])).toEqual(["neu.ts: roofCache"]);
    expect(open([sample("tief/unten/neu.ts", "export let seenMemo = new WeakMap<object, number[]>();")])).toEqual(["tief/unten/neu.ts: seenMemo"]);
    expect(open([sample("simulation/neu.ts", "const front: Front<number> = new Front<number>();")])).toEqual(["simulation/neu.ts: front"]);
    // a reviewed name in ANOTHER file does not excuse it, and a wildcard only covers its own file
    expect(open([sample("lang/people.ts", "const remote = new Map<string, number>();")])).toEqual(["lang/people.ts: remote"]);
    expect(open([sample("lang/render.ts", "const boxCache = new Map<string, number>();")])).toEqual(["lang/render.ts: boxCache"]);
    // registered with a reset: fine
    expect(open([{ name: "neu.ts", src: "const roofCache = new Map<string, number>();\nonRealmSwitch(() => { roofCache.clear(); });\n" }])).toEqual([]);
    expect(open([{ name: "neu.ts", src: "const roofCache = new Map<string, number>();\nconst other = new Map<string, number>();\nonGeoChange(() => other.clear());\n" }])).toEqual(["neu.ts: roofCache"]);
  });
  it("biome.ts offers no unchecked read of the active biome (nothing to walk around the strict guard with)", () => {
    const biome = readFileSync(join(GAME, "biome.ts"), "utf8");
    // every exported reader of the module variable passes the check first; setBiome is the only writer
    const readers = biome.split("\n").filter((l) => /^export (const|function) /.test(l) && /\bbiome\b/.test(l.replace(/^export (const|function) \w+/, "")));
    expect(readers.length).toBeGreaterThanOrEqual(3);
    for (const l of readers) expect(/^export const setBiome = /.test(l) || l.includes("guard?.()"), l).toBe(true);
    expect(biome).not.toMatch(/biomeNow/);
    // world.ts takes the new geography from the realm handed to its reset and the constant table, not from the state
    const all = gameFiles.map((f) => f.src).join("\n");
    expect(all).not.toMatch(/biomeNow/);
  });
  it("world.ts: the reset is registered for every switch of the map state, after every declaration, and notes the geography", () => {
    const world = gameFiles.find((f) => f.name === "world.ts")!.src;
    expect(world.trimEnd().endsWith("onRealmSwitch(worldSwitched);")).toBe(true);
    expect(world).toMatch(/function worldSwitched\(r: Realm\) \{\s*geo = BIOME_OF\[r\];\s*voidWorld\(\);\s*\}/);
  });
});
