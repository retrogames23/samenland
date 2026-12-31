import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BUNDLED_SPRITES, CORE_URLS } from "./assets";

/** Every file under a directory, as repository paths. */
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const LATE = /\/night\/|\/stube\/|deer|boar|hunter|-night/; // as in assets.ts
/** Pictures the pattern in assets.ts can match: .webp and .png under sprites/ and terrain/. */
const onDisk = [...walk("src/assets/sprites"), ...walk("src/assets/terrain")]
  .filter((p) => /\.(webp|png)$/.test(p))
  .sort();
/** Pictures some module imports (every asset import in the source tree is a literal `@/assets/…` string). */
const imported = new Set<string>();
for (const file of walk("src").filter(
  (p) => /\.(ts|tsx|css)$/.test(p) && !/\.test\.tsx?$/.test(p),
)) {
  for (const m of readFileSync(file, "utf8").matchAll(
    /["'`]@\/assets\/([^"'`*{}!]+\.(?:webp|png))["'`]/g,
  ))
    imported.add(`src/assets/${m[1]}`);
}
const bundled = new Set(BUNDLED_SPRITES.map((p) => p.replace(/^\//, "")));
const preloaded = [...bundled].filter((p) => !LATE.test(`/${p}`));
const excluded = onDisk.filter((p) => !bundled.has(p));

describe("sprite preloading takes only pictures the game uses (K3)", () => {
  it("reads the tree it is meant to read", () => {
    expect(onDisk.length).toBeGreaterThan(500);
    expect(imported.size).toBeGreaterThan(400);
    for (const p of bundled) expect(onDisk).toContain(p);
  });

  it("no asset path is put together at run time, so an import is the only way to a picture", () => {
    const code = walk("src")
      .filter((p) => /\.(ts|tsx)$/.test(p) && !/\.test\.tsx?$/.test(p))
      .map((p) => [p, readFileSync(p, "utf8")] as const);
    const globs = code.flatMap(([p, t]) => [...t.matchAll(/import\.meta\.glob/g)].map(() => p));
    expect(globs.sort()).toEqual(["src/game/assets.ts", "src/game/decisions.ts"]); // decisions.ts: encounters only
    for (const [p, t] of code) {
      expect(t, p).not.toMatch(/(sprites|terrain)\/\$\{/); // no `sprites/${name}.webp`
      expect(t, p).not.toMatch(/new URL\([^)]*\.(webp|png)/);
    }
  });

  it("every preloaded picture is imported by a module — nothing is downloaded that no code can draw", () => {
    expect(preloaded.filter((p) => !imported.has(p))).toEqual([]);
  });

  it("every imported picture is still built: an exclusion never hides a picture the game uses", () => {
    expect(
      [...imported].filter((p) => /^src\/assets\/(sprites|terrain)\//.test(p) && !bundled.has(p)),
    ).toEqual([]);
    expect(excluded.filter((p) => imported.has(p))).toEqual([]);
  });

  it("the excluded pictures are exactly the unused ones and they stay in the repository", () => {
    expect(excluded.length).toBe(46);
    expect(excluded.filter((p) => p.endsWith(".png")).sort()).toEqual([
      "src/assets/sprites/cohesive/church.png",
      "src/assets/sprites/cohesive/opera.png",
      "src/assets/sprites/cohesive/well.png",
      "src/assets/sprites/stube/seat.png",
    ]);
    for (const png of excluded.filter((p) => p.endsWith(".png")))
      expect(imported.has(png.replace(/\.png$/, ".webp")), png).toBe(true); // the WebP of the same name is the one in use
    expect(excluded.filter((p) => p.includes("/legacy/")).length).toBe(18);
    for (const p of excluded) expect(statSync(p).size, p).toBeGreaterThan(0);
  });

  it("rooms and figures of the opened houses are built, but fetched only when a player looks inside", () => {
    expect(BUNDLED_SPRITES.filter((p) => p.includes("/stube/")).length).toBe(116); // the source seat.png is excluded
    expect(CORE_URLS.filter((u) => u.includes("/stube/"))).toEqual([]);
    expect(CORE_URLS.length).toBeGreaterThan(300);
  });

  it("no .png is left in the preload", () => {
    expect(preloaded.filter((p) => p.endsWith(".png"))).toEqual([]);
  });
});
