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
