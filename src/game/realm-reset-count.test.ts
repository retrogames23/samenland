// Realm isolation: exactly ONE complete cache reset per actual switch of the map state.
// Before this was fixed, a switch emptied world.ts twice: once through time.ts onRealmSwitch and once more when the
// next terrain lookup found the new biome in syncGeo (the measurement showed 60 resets for 30 switches) — and with it
// every onGeoChange reset ran twice. The protection against a biome changed directly (setBiome without time.ts) stays.
import { describe, expect, it, vi } from "vitest";
import { battery, loadMods, worldInput } from "@/test/realm-battery";
import type { Realm } from "./time";

const fresh = async () => { vi.resetModules(); const m = await loadMods(); return { m, biome: await import("./biome") }; };
/** Counters of one module graph: world.ts resets, and one registered reset of each kind. */
function counters(m: Awaited<ReturnType<typeof loadMods>>) {
  const c = { switchHook: 0, geoHook: 0 };
  // the module's own count of its resets: measurement probe, switched on for this test only (off by default)
  const probe = { voids: 0, oceans: 0, rivers: 0, terrain: 0 };
  m.world.setRealmProbe(probe);
  m.time.onRealmSwitch(() => { c.switchHook++; });
  m.world.onGeoChange(() => { c.geoHook++; });
  const base = () => ({ voids: probe.voids, switchHook: c.switchHook, geoHook: c.geoHook, gen: m.time.realmGen() });
  let from = base();
  return { take: () => { const now = base(), d = { voids: now.voids - from.voids, switchHook: now.switchHook - from.switchHook, geoHook: now.geoHook - from.geoHook, switches: now.gen - from.gen }; from = now; return d; } };
}
const under = (m: Awaited<ReturnType<typeof loadMods>>, r: Realm, f: () => unknown) => (m.time.inRealm as (r: Realm, f: () => unknown) => unknown)(r, f);
const ONE = { voids: 1, switchHook: 1, geoHook: 1, switches: 1 }, NONE = { voids: 0, switchHook: 0, geoHook: 0, switches: 0 };

describe("one cache reset per switch of the map state", () => {
  it("a computation under another map: one reset of world.ts, one run of every onRealmSwitch and onGeoChange reset — also after terrain was read", async () => {
    const { m } = await fresh(), c = counters(m);
    under(m, "europe", () => m.world.terrain(304, 405));                     // the start map: no switch
    expect(c.take()).toEqual(NONE);
    under(m, "us-east", () => { m.world.terrain(304, 405); m.world.riverDistAt(5, 5); m.world.terrain(10, 10); });
    expect(c.take()).toEqual(ONE);                                           // not two: the terrain lookups find the geography already noted
    under(m, "us-east", () => battery(m, worldInput("us-east")));            // the same map again, a whole village derivation
    expect(c.take()).toEqual(NONE);
    under(m, "asia", () => battery(m, worldInput("asia")));
    expect(c.take()).toEqual(ONE);
  });

  it("alternating maps: as many resets as switches, for whole village derivations", async () => {
    const { m } = await fresh(), c = counters(m);
    under(m, "europe", () => battery(m, worldInput("europe")));
    c.take();
    const order: Realm[] = ["us-east", "europe", "us-east", "asia", "europe", "europe-2"];
    for (const r of order) under(m, r, () => battery(m, worldInput(r)));
    expect(c.take()).toEqual({ voids: order.length, switchHook: order.length, geoHook: order.length, switches: order.length });
  });

  it("the release back to the start state is one switch with one reset — and only when something outside reads map state", async () => {
    const { m } = await fresh(), c = counters(m);
    under(m, "asia", () => m.world.terrain(304, 405));
    expect(c.take()).toEqual(ONE);
    under(m, "asia", () => m.world.terrain(304, 405));                       // released lazily: nothing happened in between
    expect(c.take()).toEqual(NONE);
    m.world.terrain(304, 405);                                               // a read outside a computation: back to the start map
    expect(c.take()).toEqual(ONE);
    m.world.terrain(10, 10); m.time.worldHour(Date.parse("2026-12-06T12:00:00Z"));
    expect(c.take()).toEqual(NONE);
  });

  it("a reset is told the map that was applied (it runs inside the switch and reads no map state itself)", async () => {
    const { m } = await fresh(), got: string[] = [];
    m.time.onRealmSwitch((r) => { got.push(r); });
    under(m, "us-east", () => m.world.terrain(304, 405));
    under(m, "asia", () => 0);
    m.world.terrain(304, 405);                                               // release: back to the start map
    expect(got).toEqual(["us-east", "asia", "europe"]);
  });

  it("the measurement probe is off by default: nothing is counted unless it is switched on", async () => {
    const { m } = await fresh(), probe = { voids: 0, oceans: 0, rivers: 0, terrain: 0 };
    under(m, "us-east", () => { m.world.terrain(304, 405); m.world.riverDistAt(5, 5); });
    expect(probe).toEqual({ voids: 0, oceans: 0, rivers: 0, terrain: 0 });
    m.world.setRealmProbe(probe);
    under(m, "asia", () => { m.world.terrain(304, 405); m.world.riverDistAt(5, 5); });
    expect(probe.voids).toBe(1); expect(probe.oceans).toBe(1); expect(probe.rivers).toBe(1); expect(probe.terrain).toBeGreaterThan(0);
    m.world.setRealmProbe(null);
    const frozen = { ...probe };
    under(m, "us-east", () => { m.world.terrain(304, 405); m.world.riverDistAt(5, 5); });
    expect(probe).toEqual(frozen);
  });

  it("a map with the same island (Europe ↔ lab): the lab flag switches, one reset, none added by the terrain lookup", async () => {
    const { m } = await fresh(), c = counters(m);
    under(m, "lab", () => { expect(m.time.isLab()).toBe(true); m.world.terrain(304, 405); });
    expect(c.take()).toEqual(ONE);
  });

  it("setRealm (a browser tab): one reset for another map, none for the same map again", async () => {
    const { m } = await fresh(), c = counters(m);
    m.time.setRealm("us-west"); m.world.terrain(304, 405);
    expect(c.take()).toEqual(ONE);
    m.time.setRealm("us-west"); m.world.terrain(304, 405);
    expect(c.take()).toEqual({ ...NONE, switches: 1 });                      // counted (realmGen), nothing forgotten
    m.time.setRealm("europe");
  });

  it("the protection stays: a biome changed directly, without a switch through time.ts, empties world.ts at the next terrain lookup — once", async () => {
    const { m, biome } = await fresh(), c = counters(m);
    const europe = m.world.terrain(304, 405);
    biome.setBiome("asia");                                                  // nothing announces this change
    expect(c.take()).toEqual(NONE);
    const asia = m.world.terrain(304, 405);                                  // syncGeo finds the new biome
    expect(asia).not.toBe(europe);
    expect(c.take()).toEqual({ voids: 1, switchHook: 0, geoHook: 1, switches: 0 });
    m.world.terrain(10, 10); m.world.riverDistAt(5, 5);
    expect(c.take()).toEqual(NONE);
    biome.setBiome("europe");
    expect(m.world.terrain(304, 405)).toBe(europe);
    expect(c.take()).toEqual({ voids: 1, switchHook: 0, geoHook: 1, switches: 0 });
  });
});
