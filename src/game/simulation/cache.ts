/**
 * Result store for the long simulation runs (offline analysis tool, never imported by the live game).
 *
 * simulate() is deterministic: the same code and the same config give the same result, byte for byte (engine.test.ts
 * "reproducible"). So a result may be reused as long as NOTHING it is computed from has changed. The key is therefore
 * not a commit or a branch name but the content of every source file the engine imports, directly or indirectly
 * (codeKey), plus the full config. One changed character in world.ts, people.ts, prices … gives a new key and a
 * fresh run; a change to a component, a text or a test gives the old key and no run at all. Comparing a branch with
 * main computes main once.
 *
 * SIM_CACHE=0 switches the store off (every run computed), SIM_CACHE_DIR moves it (default: <tmp>/samenland-sim).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { simulate } from "./engine";
import type { SimConfig, SimResult } from "./types";

const HERE = dirname(fileURLToPath(import.meta.url)), SRC = resolve(HERE, "../..");
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const IMPORT = /(?:from\s+|import\s*\(\s*|import\s+)["']([^"']+)["']/g;

const fileAt = (p: string) => [p, `${p}.ts`, `${p}.tsx`, join(p, "index.ts"), join(p, "index.tsx")].find((c) => existsSync(c) && statSync(c).isFile());

/** Every source file reachable from `entries` over relative and "@/" imports, sorted; packages are listed by name. */
export function importGraph(entries: string[]): { files: string[]; packages: string[] } {
  const files = new Set<string>(), packages = new Set<string>(), todo = entries.map((e) => resolve(e));
  while (todo.length) {
    const f = todo.pop()!;
    if (files.has(f)) continue;
    files.add(f);
    if (!/\.tsx?$/.test(f)) continue;
    for (const m of readFileSync(f, "utf8").matchAll(IMPORT)) {
      const spec = m[1]!;
      if (!spec.startsWith(".") && !spec.startsWith("@/")) { packages.add(spec); continue; }
      const hit = fileAt(normalize(spec.startsWith("@/") ? join(SRC, spec.slice(2)) : join(dirname(f), spec)));
      // an import that cannot be followed must never be silently left out of the key
      if (!hit) throw new Error(`sim cache: cannot follow import "${spec}" in ${f}`);
      todo.push(hit);
    }
  }
  return { files: [...files].sort(), packages: [...packages].sort() };
}

let memoKey: string | null = null;
/** Fingerprint of the code a simulation result depends on (engine.ts and everything it imports) and of the runtime. */
export function codeKey(): string {
  if (memoKey) return memoKey;
  const g = importGraph([join(HERE, "engine.ts")]);
  const lock = [join(SRC, "../package-lock.json"), join(SRC, "../bun.lockb"), join(SRC, "../bun.lock")].filter((p) => g.packages.some((x) => !x.startsWith("node:")) && existsSync(p));
  const h = createHash("sha256");
  for (const f of [...g.files, ...lock]) { h.update(f.slice(SRC.length)); h.update("\0"); h.update(readFileSync(f)); h.update("\0"); }
  h.update(`runtime:${process.versions["bun"] ? "bun" : "node"}`);
  return (memoKey = h.digest("hex").slice(0, 24));
}

export const cacheOn = () => process.env["SIM_CACHE"] !== "0";
export const cacheDir = () => process.env["SIM_CACHE_DIR"] ?? join(tmpdir(), "samenland-sim");
export const cachePath = (cfg: SimConfig) => join(cacheDir(), codeKey(), `${cfg.profile.key}-${cfg.charter}-${cfg.location}-${cfg.days ?? 730}-${sha(JSON.stringify(cfg)).slice(0, 16)}.json`);

/** simulate() as JSON text, from the store when this exact code already ran this exact config. */
export function simulateJson(cfg: SimConfig): { json: string; hit: boolean } {
  if (!cacheOn()) return { json: JSON.stringify(simulate(cfg)), hit: false };
  const p = cachePath(cfg);
  if (existsSync(p)) return { json: readFileSync(p, "utf8"), hit: true };
  const json = JSON.stringify(simulate(cfg));
  mkdirSync(dirname(p), { recursive: true });
  // written under another name first: a second process never reads half a file
  const tmp = `${p}.${process.pid}.tmp`; writeFileSync(tmp, json); renameSync(tmp, p);
  return { json, hit: false };
}

/** simulate() through the store. Hit and miss return the same thing: the result as it reads back from its JSON. */
export const simulateCached = (cfg: SimConfig): SimResult => JSON.parse(simulateJson(cfg).json) as SimResult;
