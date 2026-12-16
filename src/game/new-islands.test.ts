import { describe, expect, it, afterEach } from "vitest";
import { setRealm, REALMS, REALM_TZ, REALM_FULL, REALM_NEXT, openRealm, type Realm } from "./time";
import { ISLAND } from "./islands";
import { BIOME_OF } from "./biome";
import { terrain, buildable, MAP } from "./world";
import { wonders } from "./wonders";
import { readFileSync } from "node:fs";

afterEach(() => setRealm("europe"));
// Weserau terrain at one tile before Europa V was added (the new map must not touch existing geography)
const W4 = "forest";
const NEW: [Realm, string, Realm][] = [["europe-3", "Störwerder", "europe"], ["europe-4", "Weserau", "europe"], ["europe-5", "Wagrien", "europe"], ["us-west-2", "Hallighörn", "us-west"], ["us-east-2", "Boddenholm", "us-east"], ["asia-2", "Moorgeest", "asia"]];
describe("new islands", () => {
  for (const [r, name, parent] of NEW) it(`${name} is public, on its time zone's clock, with its own land`, () => {
    expect(REALMS).toContain(r);
    expect(ISLAND[r]).toBe(name);
    expect(REALM_TZ[r]).toBe(REALM_TZ[parent]);
    expect(new Set(Object.values(BIOME_OF)).size).toBe(Object.keys(BIOME_OF).length - 1); // only lab shares heartland
    setRealm(r); let land = 0, n = 0;
    for (let y = 0; y < MAP; y += 16) for (let x = 0; x < MAP; x += 16) { n++; if (buildable(terrain(x, y))) land++; }
    expect(land / n).toBeGreaterThan(0.3);
  });
});
describe("overflow chain", () => {
  it("sends newcomers on from 60 villages", () => {
    expect(REALM_FULL).toBe(60);
    expect(openRealm("europe", (q) => (q === "europe" ? 59 : 0))).toBe("europe");
    expect(openRealm("europe", (q) => (q === "europe" ? 60 : 0))).toBe("europe-2");
    expect(openRealm("europe", (q) => (q === "europe-3" ? 0 : 60))).toBe("europe-3");
    expect(openRealm("europe", (q) => (q === "europe-4" ? 0 : 60))).toBe("europe-4");
    expect(openRealm("europe", (q) => (q === "europe-5" ? 0 : 60))).toBe("europe-5");
    expect(openRealm("europe", () => 999)).toBe("europe-5");
    expect(REALM_NEXT["europe-3"]).toBe("europe-4");
    expect(REALM_NEXT["europe-4"]).toBe("europe-5");
    expect(openRealm("asia", (q) => (q === "asia" ? 60 : 0))).toBe("asia-2");
    expect(REALM_NEXT["us-west"]).toBe("us-west-2");
    expect(REALM_NEXT["us-east"]).toBe("us-east-2");
  });
});

describe("Europa IV and V database mirror", () => {
  it("0203 guards exactly the maps that have a successor", () => {
    const sql = readFileSync("drizzle/migrations/0203_europa_v_realm_guard.sql", "utf8");
    const list = sql.match(/NEW\.realm IN \(([^)]*)\)/)![1]!.split(",").map((s) => s.trim().replace(/'/g, ""));
    expect(new Set(list)).toEqual(new Set(Object.keys(REALM_NEXT)));
  });
  it("0203 differs from the guard in force (0136) only by the one added map", () => {
    const body = (f: string) => readFileSync(f, "utf8").split("\n").filter((l) => !l.startsWith("--") && !l.startsWith("COMMENT")).join("\n");
    expect(body("drizzle/migrations/0203_europa_v_realm_guard.sql").replace("'europe-3','europe-4',", "'europe-3',")).toBe(body("drizzle/migrations/0136_europa_iv_realm_guard.sql"));
  });
  it("0202 allows every realm and lists exactly Wagrien's wonders", () => {
    const sql = readFileSync("drizzle/migrations/0202_europa_v_island.sql", "utf8");
    const allowed = sql.match(/CHECK \(realm IN \(([^)]*)\)\)/)![1]!.split(",").map((s) => s.trim().replace(/'/g, ""));
    expect(new Set(allowed)).toEqual(new Set([...REALMS, "lab"]));
    const rows = [...sql.matchAll(/\('(\w+:\d+:\d+)'\)/g)].map((m) => m[1]);
    expect(rows.length).toBeGreaterThan(60);
    setRealm("europe-5");
    expect(new Set(rows)).toEqual(new Set(wonders().map((w) => `${w.kind}:${w.x}:${w.y}`)));
  });
  it("Wagrien has its sea inlets: salt water far inland, and the older maps keep their land", () => {
    setRealm("europe-5");
    // the long eastern inlet reaches the middle of the island
    let wet = 0; for (let x = 560; x < 900; x += 4) for (let y = 380; y < 520; y += 4) if (!buildable(terrain(x, y))) wet++;
    expect(wet).toBeGreaterThan(150);
    setRealm("europe-4"); expect(terrain(300, 500)).toBe(W4);
  });
  it("0135 still lists exactly Weserau's wonders", () => {
    const sql = readFileSync("drizzle/migrations/0135_europa_iv_island.sql", "utf8");
    const rows = [...sql.matchAll(/\('(\w+:\d+:\d+)'\)/g)].map((m) => m[1]);
    setRealm("europe-4");
    expect(new Set(rows)).toEqual(new Set(wonders().map((w) => `${w.kind}:${w.x}:${w.y}`)));
  });
});
