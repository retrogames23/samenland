/**
 * CLI: bun src/game/simulation/run.ts <profile|all> <charter|all> <location|base|probes|all> [days]
 * Writes one JSON per scenario to $SIM_OUT (default /tmp/sim-out). Deterministic: same input, same file.
 * Results are reused while the code they depend on is unchanged (cache.ts; SIM_CACHE=0 computes everything).
 * For many scenarios at once use matrix.ts, which runs them side by side.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { simulateJson } from "./cache";
import type { SimResult } from "./types";
import { PROFILES, LOCATIONS, BASE_LOCATIONS, PROBE_LOCATIONS } from "./profiles";
import type { CharterPath } from "../world";
const [p = "all", c = "all", l = "base", d = "730"] = process.argv.slice(2);
const ps = p === "all" ? Object.keys(PROFILES) : p.split(","), cs = c === "all" ? ["farm", "craft", "trade", "culture"] : c.split(",");
const ls = l === "base" ? BASE_LOCATIONS : l === "probes" ? PROBE_LOCATIONS : l === "all" ? Object.keys(LOCATIONS) : l.split(",");
const out = process.env["SIM_OUT"] ?? "/tmp/sim-out";
/** BUILT=1: with the Modell der gebauten Regeln (built.ts); the files get the suffix -built. */
const BUILT = process.env["BUILT"] === "1";
mkdirSync(out, { recursive: true });
for (const pk of ps) for (const ck of cs) for (const lk of ls) {
  const t = Date.now();
  const { json, hit } = simulateJson({ profile: { ...PROFILES[pk as keyof typeof PROFILES], repeat: process.env["REPEAT"] === "1", ausbau: process.env["AUSBAU"] === "1" }, charter: ck as CharterPath, location: lk, days: +d, rankEvery: +(process.env["RANK_EVERY"] ?? 10), ...(BUILT ? { built: true as const } : {}) });
  const r = JSON.parse(json) as SimResult;
  writeFileSync(`${out}/${pk}-${ck}-${lk}${BUILT ? "-built" : ""}.json`, json);
  console.log(pk, ck, lk, r.way, `hanse=${r.hansestadtDay}`, `sat=${r.saturationDay}`, `lost=${r.lostShare}`, ...(r.built ? [`civic=${r.built.civic.filter((c) => c.doneDay !== null).map((c) => `${c.item}@${c.doneDay}`).join(",")}`, `stift=${r.built.stift.closes.spital}+${r.built.stift.closes.waage}`, `ankauf=${r.built.ankauf.mark}`] : []), hit ? "stored" : `${((Date.now() - t) / 1000).toFixed(0)}s`);
}
