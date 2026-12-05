/**
 * CLI: bun src/game/simulation/matrix.ts <profile|all> <charter|all> <location|base|probes|all> [days]
 * The same scenarios, files and environment switches as run.ts, but several at once: every scenario is its own
 * run.ts process, SIM_JOBS of them side by side (default: number of processor cores). The scenarios do not know
 * of each other, so order and neighbours cannot change a result; the files are the ones run.ts writes alone.
 */
import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PROFILES, LOCATIONS, BASE_LOCATIONS, PROBE_LOCATIONS } from "./profiles";

export const scenarios = (p = "all", c = "all", l = "base"): [string, string, string][] => {
  const ps = p === "all" ? Object.keys(PROFILES) : p.split(","), cs = c === "all" ? ["farm", "craft", "trade", "culture"] : c.split(",");
  const ls = l === "base" ? BASE_LOCATIONS : l === "probes" ? PROBE_LOCATIONS : l === "all" ? Object.keys(LOCATIONS) : l.split(",");
  return ps.flatMap((pk) => cs.flatMap((ck) => ls.map((lk): [string, string, string] => [pk, ck, lk])));
};

/** Runs `tasks` with at most `jobs` at a time; resolves with the number that failed. */
export async function pool<T>(tasks: T[], jobs: number, run: (t: T) => Promise<boolean>): Promise<number> {
  let next = 0, failed = 0;
  const worker = async () => { while (next < tasks.length) { const t = tasks[next++]!; if (!(await run(t))) failed++; } };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs, tasks.length)) }, worker));
  return failed;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [p, c, l, d = "730"] = process.argv.slice(2);
  const all = scenarios(p, c, l), jobs = +(process.env["SIM_JOBS"] ?? availableParallelism()), t0 = Date.now();
  const runTs = join(dirname(fileURLToPath(import.meta.url)), "run.ts");
  console.log(`${all.length} scenarios, ${d} days, ${jobs} at a time`);
  const failed = await pool(all, jobs, ([pk, ck, lk]) => new Promise<boolean>((done) => {
    // same runtime and loader flags as this process (bun, or node with the tsx loader)
    const ch = spawn(process.execPath, [...process.execArgv, runTs, pk, ck, lk, d], { stdio: ["ignore", "pipe", "pipe"], env: process.env });
    let out = ""; ch.stdout.on("data", (b) => (out += b)); ch.stderr.on("data", (b) => (out += b));
    ch.on("close", (code) => { process.stdout.write(code === 0 ? out : `FAILED ${pk} ${ck} ${lk}\n${out}`); done(code === 0); });
  }));
  console.log(`${all.length - failed}/${all.length} done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  if (failed) process.exit(1);
}
