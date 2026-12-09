import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, readdirSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { simulate } from "./engine";
import { importGraph, codeKey, cachePath, simulateJson, simulateCached } from "./cache";
import { scenarios, pool } from "./matrix";
import { PROFILES } from "./profiles";

// 5.12.2026: the long runs are reused while the code they depend on is unchanged, and run side by side.
const cfg = { profile: PROFILES.optimierer, charter: "farm" as const, location: "grain", days: 12 };
let dir = "";
beforeAll(() => { dir = mkdtempSync(join(tmpdir(), "simcache-")); process.env["SIM_CACHE_DIR"] = dir; delete process.env["SIM_CACHE"]; });
afterAll(() => { rmSync(dir, { recursive: true, force: true }); delete process.env["SIM_CACHE_DIR"]; delete process.env["SIM_CACHE"]; });

describe("simulation result store", () => {
  it("the key covers the engine and everything it imports, and nothing else", () => {
    const g = importGraph([join(__dirname, "engine.ts")]);
    const rel = g.files.map((f) => f.split("/src/")[1]!);
    for (const must of ["game/simulation/engine.ts", "game/world.ts", "game/people.ts", "game/resident-tax.ts", "game/economy.ts", "game/disasters.ts"]) expect(rel).toContain(must);
    expect(rel.every((f) => f.startsWith("game/"))).toBe(true);     // no component, no server code
    expect(rel.some((f) => f.includes(".test."))).toBe(false);
    expect(g.packages).toEqual([]);                                  // nothing from node_modules decides a result
    expect(codeKey()).toMatch(/^[0-9a-f]{24}$/);
  });

  it("imports are followed file by file; one that cannot be followed stops the run", () => {
    const a = join(dir, "a.ts"), b = join(dir, "b.ts");
    writeFileSync(a, `import { x } from "./b";\nexport const y = x;`); writeFileSync(b, `export const x = 1;`);
    expect(importGraph([a]).files).toEqual([a, b]);
    writeFileSync(a, `import { x } from "./gone";`);
    expect(() => importGraph([a])).toThrow(/cannot follow import/);   // never silently left out of the key
  });

  it("miss computes and stores, hit reads back the identical text", () => {
    const direct = JSON.stringify(simulate(cfg));
    const first = simulateJson(cfg), second = simulateJson(cfg);
    expect(first.hit).toBe(false); expect(second.hit).toBe(true);
    expect(first.json).toBe(direct); expect(second.json).toBe(direct);
    expect(simulateCached(cfg)).toEqual(JSON.parse(direct));
    expect(readdirSync(join(dir, codeKey())).filter((f) => f.endsWith(".json"))).toHaveLength(1);
  });

  it("another config is another entry; SIM_CACHE=0 neither reads nor writes", () => {
    expect(cachePath({ ...cfg, days: 13 })).not.toBe(cachePath(cfg));
    expect(cachePath({ ...cfg, built: true })).not.toBe(cachePath(cfg));
    expect(cachePath({ ...cfg, profile: { ...cfg.profile, repeat: true } })).not.toBe(cachePath(cfg));
    // a planted wrong entry proves that the switch really bypasses the store
    const other = { ...cfg, days: 11 }; mkdirSync(join(dir, codeKey()), { recursive: true }); writeFileSync(cachePath(other), `{"planted":true}`);
    expect(simulateJson(other)).toEqual({ json: `{"planted":true}`, hit: true });
    process.env["SIM_CACHE"] = "0";
    const off = simulateJson(other);
    expect(off.hit).toBe(false); expect(off.json).toBe(JSON.stringify(simulate(other)));
    delete process.env["SIM_CACHE"];
  });
});

describe("matrix runner", () => {
  it("lists the scenarios of run.ts: 5 profiles × 4 charters × 3 base locations", () => {
    expect(scenarios()).toHaveLength(60);
    expect(scenarios("regelmaessig", "trade", "grain,workshop")).toEqual([["regelmaessig", "trade", "grain"], ["regelmaessig", "trade", "workshop"]]);
    expect(new Set(scenarios("all", "all", "all").map((s) => s.join("-"))).size).toBe(scenarios("all", "all", "all").length);
  });
  it("runs every task once, never more than the limit at a time, and counts failures", async () => {
    let live = 0, peak = 0; const seen: number[] = [];
    const failed = await pool([1, 2, 3, 4, 5, 6, 7], 3, async (n) => { live++; peak = Math.max(peak, live); await new Promise((r) => setTimeout(r, 5)); seen.push(n); live--; return n !== 4; });
    expect(seen.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]); expect(peak).toBe(3); expect(failed).toBe(1);
  });
});
