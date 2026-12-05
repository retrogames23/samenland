import { describe, it, expect } from "vitest";
import { build, type Rollup } from "vite";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";

/**
 * The full-occupancy check aid (stube-dev.ts) must never reach players. This bundles the Schaukasten component the
 * way the production build does (import.meta.env.DEV = false) and looks for the marker string and the query names;
 * the development bundle is the positive control, so the test cannot pass by looking in the wrong place.
 */
const root = fileURLToPath(new URL("../..", import.meta.url));
const MARKS = ["stubeDevFill", "parseStubeDev", "devPlaces"];

async function bundle(mode: "production" | "development"): Promise<string> {
  const env = process.env["NODE_ENV"];
  process.env["NODE_ENV"] = mode; // vitest runs with NODE_ENV=test; the real build runs with production
  const out = await build({
    root,
    configFile: false,
    mode,
    logLevel: "silent",
    resolve: { alias: { "@": `${root}src` } },
    build: {
      write: false,
      minify: false,
      lib: { entry: `${root}src/components/Stube.tsx`, formats: ["es"], fileName: "stube" },
      rollupOptions: { external: [/^react/, /^lucide-react/, /^@radix-ui/] },
    },
  });
  process.env["NODE_ENV"] = env;
  const outs = (Array.isArray(out) ? out : [out]) as Rollup.RollupOutput[];
  return outs
    .flatMap((o) => o.output)
    .map((c) => ("code" in c ? c.code : ""))
    .join("\n");
}

describe("Schaukasten dev fill is not part of the production bundle", () => {
  it("production bundle of the Schaukasten contains none of the dev aid; the development bundle does", async () => {
    const prod = await bundle("production"),
      dev = await bundle("development");
    expect(prod.length).toBeGreaterThan(10000);
    expect(prod).toContain("stubePlaces"); // the real placement rule is there
    for (const m of MARKS) expect(prod, `production bundle must not contain ${m}`).not.toContain(m);
    for (const m of MARKS)
      expect(dev, `development bundle is the positive control for ${m}`).toContain(m);
  }, 180000);

  it("Stube.tsx reaches the dev aid only behind import.meta.env.DEV", () => {
    const src = readFileSync(`${root}src/components/Stube.tsx`, "utf8");
    expect(src).toMatch(
      /const STUBE_DEV = import\.meta\.env\.DEV && [^\n]*\? parseStubeDev\(location\.search\) : null;/,
    );
    const uses = src.split("\n").filter((l) => /devPlaces\(|DEV_LIGHTS\[/.test(l));
    expect(uses.length).toBe(2);
    for (const l of uses) expect(l).toMatch(/STUBE_DEV\?\.(fill|light) \?/);
  });
});
