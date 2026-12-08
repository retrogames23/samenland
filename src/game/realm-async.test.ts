// Realm isolation: what inRealm refuses, and that a refusal or a failure leaves no state behind (time.ts).
//  - an asynchronous computation: at compile time, before it starts, and — for a plain function that returns a promise —
//    after its synchronous part (with the limits stated in the documentation of inRealm);
//  - an unknown map;
//  - a cache reset that throws while the map switches.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Realm } from "./time";

const fresh = async () => { vi.resetModules(); return { time: await import("./time"), world: await import("./world") }; };
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

describe("inRealm refuses asynchronous computations at compile time", () => {
  it("type fence (checked by tsc --noEmit: every @ts-expect-error below must be an error)", async () => {
    const { time } = await fresh();
    const n: number = time.inRealm("asia", () => 1);                       // a synchronous computation keeps its type
    const o: { a: string } | null = time.inRealm("asia", () => (n ? { a: "x" } : null));
    expect([n, o]).toEqual([1, { a: "x" }]);
    const calls: (() => unknown)[] = [
      // @ts-expect-error an async arrow function is not a synchronous computation
      () => time.inRealm("asia", async () => 1),
      // @ts-expect-error neither is an async function expression
      () => time.inRealm("asia", async function () { return 1; }),
      // @ts-expect-error a plain function that returns a promise
      () => time.inRealm("asia", () => Promise.resolve(1)),
      // @ts-expect-error a function declared to return a promise
      () => time.inRealm("asia", (): Promise<number> => new Promise(() => {})),
      // @ts-expect-error a promise as one member of a union
      () => time.inRealm("asia", (): number | Promise<number> => 1),
      // @ts-expect-error a thenable that is not a Promise
      () => time.inRealm("asia", (): PromiseLike<number> => ({ then: () => ({}) as never })),
    ];
    // (the calls are not run here — the runtime side is below; the last-but-one would even pass at runtime)
    expect(calls).toHaveLength(6);
  });
});

describe("inRealm refuses asynchronous computations at runtime", () => {
  const unhandled: unknown[] = [], onUnhandled = (e: unknown) => { unhandled.push(e); };
  afterEach(() => { process.off("unhandledRejection", onUnhandled); unhandled.length = 0; });

  it("a native async function is refused BEFORE it starts: nothing before its await runs, nothing after it ever runs", async () => {
    const { time } = await fresh();
    const seen: string[] = [];
    const f = async () => { seen.push("before"); await tick(); seen.push("after"); return time.worldTz(); };
    expect(() => time.inRealm("asia", f as never)).toThrow(/refused before it starts/);
    expect(seen).toEqual([]);
    await tick(); await tick();
    expect(seen).toEqual([]);                                              // it never started, so it cannot continue
    expect(time.realmDepth()).toBe(0);
    expect(time.worldTz()).toBe("Europe/Berlin");                          // and no map was applied for it
  });

  it("async generators and generators are refused before they start as well (their body would run later, outside)", async () => {
    const { time } = await fresh();
    let ran = false;
    expect(() => time.inRealm("asia", (async function* () { ran = true; yield 1; }) as never)).toThrow(/refused before it starts/);
    expect(() => time.inRealm("asia", (function* () { ran = true; yield 1; }) as never)).toThrow(/refused before it starts/);
    expect(() => time.inRealm("asia", "nothing" as never)).toThrow(/must be a function/);
    expect(ran).toBe(false);
    expect(time.realmDepth()).toBe(0);
  });

  it("a plain function that returns a promise: refused after its synchronous part; the map is released; a rejection stays handled", async () => {
    const { time } = await fresh();
    process.on("unhandledRejection", onUnhandled);
    const seen: string[] = [];
    const f = () => { seen.push(`sync:${time.worldTz()}`); return Promise.reject(new Error("late failure")); };
    expect(() => time.inRealm("asia", f as never)).toThrow(/returned a promise/);
    expect(seen).toEqual(["sync:Asia/Tokyo"]);                             // its synchronous part ran, under the right map
    expect(time.realmDepth()).toBe(0);
    expect(time.worldTz()).toBe("Europe/Berlin");                          // released
    await tick(); await tick();
    expect(unhandled).toEqual([]);                                         // the dropped promise's rejection is not reported
  });

  it("the stated limit: what such a function started asynchronously cannot be stopped — it runs outside any computation", async () => {
    const { time } = await fresh();
    const seen: string[] = [];
    const inner = async () => { await tick(); seen.push(`later:${time.realmDepth()}:${time.worldTz()}`); };
    expect(() => time.inRealm("asia", (() => inner()) as never)).toThrow(/returned a promise/);
    await tick(); await tick();
    // it continued — but outside a computation (depth 0) and with the start state, never with the map of the refused call
    expect(seen).toEqual(["later:0:Europe/Berlin"]);
    // under the strict guard the same continuation fails instead of reading any map state
    time.realmGuard.strict = true;
    try {
      let caught: unknown = null;
      const strictInner = async () => { await tick(); try { time.worldTz(); } catch (e) { caught = e; } };
      expect(() => time.inRealm("asia", (() => strictInner()) as never)).toThrow(/returned a promise/);
      await tick(); await tick();
      expect(String(caught)).toMatch(/outside inRealm/);
    } finally { time.realmGuard.strict = false; }
  });

  it("thenables: a callable then is refused, also one that throws when touched", async () => {
    const { time } = await fresh();
    process.on("unhandledRejection", onUnhandled);
    expect(() => time.inRealm("asia", (() => ({ then() { throw new Error("hostile"); } })) as never)).toThrow(/returned a promise/);
    expect(() => time.inRealm("asia", (() => ({ then: (_ok: unknown, bad: (e: unknown) => void) => bad(new Error("x")) })) as never)).toThrow(/returned a promise/);
    expect(time.inRealm("asia", () => ({ then: 5 }))).toEqual({ then: 5 }); // a data field called then is no thenable
    await tick();
    expect(unhandled).toEqual([]);
    expect(time.realmDepth()).toBe(0);
  });
});

describe("inRealm and unknown maps", () => {
  it("asRealm accepts exactly the maps of this build", async () => {
    const { time } = await fresh();
    for (const r of [...time.REALMS, "lab"]) expect(time.asRealm(r)).toBe(r);
    for (const bad of [undefined, null, "", "Europe", "europe ", "mars", "toString", "__proto__", "constructor", 0, {}, ["europe"]])
      expect(() => time.asRealm(bad), String(bad)).toThrow(/Unknown realm/);
    expect(time.isRealm("europe-4")).toBe(true);
    expect(time.isRealm("hasOwnProperty")).toBe(false);
  });
  it("an unknown map is refused before anything changes and before the computation runs", async () => {
    const { time, world } = await fresh();
    const before = { tz: time.worldTz(), gen: time.realmGen(), t: world.terrain(304, 405) };
    let ran = false;
    expect(() => time.inRealm("mars" as Realm, () => { ran = true; })).toThrow(/Unknown realm/);
    expect(() => time.setRealm(undefined as unknown as Realm)).toThrow(/Unknown realm/);
    expect(ran).toBe(false);
    expect({ tz: time.worldTz(), gen: time.realmGen(), t: world.terrain(304, 405) }).toEqual(before);
    expect(time.realmDepth()).toBe(0);
  });
});

describe("inRealm when the switch itself fails", () => {
  it("a cache reset that throws: depth and held are clean, every other reset still ran, and the next computation switches again from the start", async () => {
    const { time, world } = await fresh();
    const europe = world.terrain(304, 405);
    const asia = time.inRealm("asia", () => world.terrain(304, 405));
    expect(asia).not.toBe(europe);                                         // (the two maps differ at this tile)
    time.inRealm("europe", () => world.terrain(304, 405));
    let fail = 1, runs = 0, late = 0;
    time.onRealmSwitch(() => { runs++; if (fail-- > 0) throw new Error("reset failed"); });
    time.onRealmSwitch(() => { late++; });                                 // registered after the faulty one
    let ran = false;
    expect(() => time.inRealm("asia", () => { ran = true; })).toThrow("reset failed");
    expect(ran).toBe(false);                                               // the computation did not run on a half-switched state
    expect(late).toBe(1);                                                  // the resets after the faulty one ran all the same
    expect(time.realmDepth()).toBe(0);
    // not stuck: another map can be entered (held is clean), and the same map is applied again in full (resets run again)
    expect(time.inRealm("europe", () => world.terrain(304, 405))).toBe(europe);
    const again = runs;
    expect(time.inRealm("asia", () => world.terrain(304, 405))).toBe(asia);
    expect(runs).toBeGreaterThan(again);
    expect(world.terrain(304, 405)).toBe(europe);                          // outside: the start state
  });
  it("a failed switch right before a read outside a computation is repeated by that read", async () => {
    const { time, world } = await fresh();
    const europe = world.terrain(304, 405);
    let fail = 0;
    time.onRealmSwitch(() => { if (fail-- > 0) throw new Error("reset failed"); });
    time.inRealm("asia", () => world.terrain(304, 405));
    fail = 1;
    expect(() => world.terrain(304, 405)).toThrow("reset failed");         // the release back to the start state failed …
    expect(world.terrain(304, 405)).toBe(europe);                          // … and is done again, completely, by the next read
    expect(time.worldTz()).toBe("Europe/Berlin");
  });
  it("a computation that throws inside a nested call leaves depth at zero", async () => {
    const { time } = await fresh();
    expect(() => time.inRealm("asia", () => time.inRealm("asia", () => { throw new Error("inner"); }))).toThrow("inner");
    expect(time.realmDepth()).toBe(0);
    expect(time.inRealm("us-west", () => time.worldTz())).toBe("America/Los_Angeles");
  });
});
