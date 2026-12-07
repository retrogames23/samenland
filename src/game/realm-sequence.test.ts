// Realm isolation, part A (sequence): what the trusted server derives for a village must not depend on which map the
// same process computed before. Background: the active map (biome → island shape, time zone, lab mode) is module
// state, and so are dozens of caches derived from it; a worker isolate serves every map. Each case compares with the
// answer of a module graph that has never seen another map (vi.resetModules).
import { describe, expect, it, vi } from "vitest";
import { battery, loadMods, worldInput, NOW, type GameMods } from "@/test/realm-battery";
import type { Realm } from "./time";

const REALMS: Realm[] = ["europe", "europe-2", "europe-3", "us-east", "asia"];
/** One server computation under `realm` (inRealm: set, compute synchronously, release). */
// (generic helper: the callers below pass synchronous functions; the typed fence of inRealm is tested in realm-async.test.ts)
const under = <T,>(m: GameMods, realm: Realm, f: () => T): T => (m.time.inRealm as (r: Realm, f: () => unknown) => unknown)(realm, f) as T;
const fresh = async () => { vi.resetModules(); return loadMods(); };
const cold = new Map<Realm, ReturnType<typeof battery>>();
const coldOf = async (r: Realm) => { let c = cold.get(r); if (!c) { const m = await fresh(); c = under(m, r, () => battery(m, worldInput(r))); cold.set(r, c); } return c; };

describe("realm sequence: the same computation gives the same answer whatever ran before", () => {
  it("the maps really differ (otherwise the cases below prove nothing)", async () => {
    const eu = await coldOf("europe");
    expect(eu.tax[2]!.households).toBeGreaterThan(20);
    for (const r of REALMS.filter((x) => x !== "europe")) expect(JSON.stringify(await coldOf(r))).not.toBe(JSON.stringify(eu));
  });

  for (const before of REALMS.filter((r) => r !== "europe")) it(`Europe after ${before} (the other map's own villages)`, async () => {
    const want = await coldOf("europe"), m = await fresh();
    under(m, before, () => battery(m, worldInput(before, "b")));
    expect(under(m, "europe", () => battery(m, worldInput("europe")))).toEqual(want);
  });

  for (const after of REALMS.filter((r) => r !== "europe")) it(`${after} after Europe (reverse order)`, async () => {
    const want = await coldOf(after), m = await fresh();
    under(m, "europe", () => battery(m, worldInput("europe", "b")));
    expect(under(m, after, () => battery(m, worldInput(after)))).toEqual(want);
  });

  it("warm caches: Europe, every other map, Europe again — and the other maps again", async () => {
    const m = await fresh();
    for (const r of REALMS) expect(under(m, r, () => battery(m, worldInput(r)))).toEqual(await coldOf(r));
    for (const r of [...REALMS].reverse()) expect(under(m, r, () => battery(m, worldInput(r)))).toEqual(await coldOf(r));
  });

  it("the same village rows computed under a foreign map first leave nothing behind (what a mixed-up request would do)", async () => {
    const want = await coldOf("europe"), m = await fresh();
    for (const wrong of ["europe-3", "us-east"] as Realm[]) {
      under(m, wrong, () => battery(m, worldInput("europe")));
      expect(under(m, "europe", () => battery(m, worldInput("europe")))).toEqual(want);
    }
  });

  it("one Seed[] array reused across maps: memos keyed by the array do not carry terrain over", async () => {
    const m = await fresh(), input = worldInput("europe");
    const seeds = m.eco.economyWorldAt(input, NOW), s = seeds[0]!;
    const calc = () => ({ tax: m.tax.residentTax(s, seeds, NOW), rank: m.rank.rankInput(s, seeds, NOW), age: m.world.effAge(s, seeds, NOW), links: m.world.links(seeds).map((l) => l.tiles.length) });
    const first = under(m, "europe", calc);
    under(m, "europe-2", calc); under(m, "asia", calc);
    expect(under(m, "europe", calc)).toEqual(first);
    expect(first.tax).toEqual((await coldOf("europe")).tax[2]);
  });
});

describe("inRealm", () => {
  it("releases the map afterwards: outside a computation the process is in its start state, not in a request's map", async () => {
    const m = await fresh(), start = { tz: m.time.worldTz(), lab: m.time.isLab(), t: m.world.terrain(304, 405) };
    under(m, "us-west", () => { expect(m.time.worldTz()).toBe("America/Los_Angeles"); m.world.terrain(304, 405); });
    under(m, "lab", () => expect(m.time.isLab()).toBe(true));
    expect({ tz: m.time.worldTz(), lab: m.time.isLab(), t: m.world.terrain(304, 405) }).toEqual(start);
  });
  it("releases the map when the computation throws", async () => {
    const m = await fresh();
    expect(() => under(m, "asia", () => { throw new Error("boom"); })).toThrow("boom");
    expect(m.time.worldTz()).toBe("Europe/Berlin");
    expect(m.time.realmDepth()).toBe(0);
  });
  it("refuses an asynchronous computation: a map must never be held across an await", async () => {
    const m = await fresh();
    expect(() => m.time.inRealm("asia", (async () => 1) as never)).toThrow(/synchronous/);
    expect(m.time.realmDepth()).toBe(0);
  });
  it("nests for the same map and refuses another map inside a computation", async () => {
    const m = await fresh();
    expect(under(m, "asia", () => under(m, "asia", () => m.time.worldTz()))).toBe("Asia/Tokyo");
    expect(() => under(m, "asia", () => under(m, "europe", () => 1))).toThrow(/inside/);
    expect(m.time.realmDepth()).toBe(0);
  });
  it("strict guard (armed on the server side of the tests): map-dependent state read outside a computation throws", async () => {
    const m = await fresh();
    m.time.realmGuard.strict = true;
    try {
      expect(() => m.world.terrain(10, 10)).toThrow(/outside inRealm/);
      expect(() => m.time.worldHour(NOW)).toThrow(/outside inRealm/);
      expect(() => m.time.isLab()).toThrow(/outside inRealm/);
      expect(under(m, "europe", () => m.world.terrain(10, 10))).toBeTypeOf("string");
    } finally { m.time.realmGuard.strict = false; }
  });
});
