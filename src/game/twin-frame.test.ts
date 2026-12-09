import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./world", async (orig) => { const m = await orig<typeof import("./world")>(); return { ...m, isTwin: vi.fn(m.isTwin) }; });

import { links, twinSince, isTwin as counted, type Seed } from "./world";
import { setRealm } from "./time";
import { twinInFrame, twinFrameSize } from "./twin-frame";

/**
 * twinInFrame (twin-frame.ts) keeps isTwin's answers for one (village list, moment, map). Reference is world.ts isTwin
 * itself, unwrapped; the wrapped copy counts how often the rule was really evaluated.
 */
const real = (await vi.importActual<typeof import("./world")>("./world")).isTwin;
const calls = () => vi.mocked(counted).mock.calls.length;

const T0 = Date.parse("2026-01-01T00:00:00Z");
const mk = (id: string, x: number, extra: Partial<Seed> = {}): Seed => ({ id, name: id, owner: id, x, y: x === 306 ? 420 : 439, hue: 0, created_at: "2026-01-01T00:00:00Z", user_id: `u-${id}`, bought: ["fisher","hunter","granary","herbs","healer"].map((item) => ({ item, at: 0 })), roads: [{ target: id === "a" ? "b" : "a", at: T0 }], ...extra });
const pairOf = (a: Seed, b: Seed) => { const seeds = [a, b]; return { seeds, l: links(seeds)[0]! }; };

beforeEach(() => { setRealm("europe"); vi.mocked(counted).mockClear(); });
afterEach(() => setRealm("europe"));

describe("twinInFrame", () => {
  const { seeds, l } = pairOf(mk("a", 306), mk("b", 343));
  const ts = twinSince(l, seeds)!;

  it("the fixture touches at a known minute", () => {
    expect(l).toBeDefined();
    expect(ts).not.toBeNull();
    expect(real(l, seeds, ts - 60000)).toBe(false);
    expect(real(l, seeds, ts)).toBe(true);
  });

  it("same road, list and moment within a frame: evaluated once, same answer every time", () => {
    const now = ts + 3.6e6;
    const first = twinInFrame(l, seeds, now), n = calls();
    expect(n).toBe(1);
    for (let i = 0; i < 50; i++) expect(twinInFrame(l, seeds, now)).toBe(first);
    expect(calls()).toBe(n);
    expect(first).toBe(real(l, seeds, now));
    expect(first).toBe(true);
  });

  it("another moment is evaluated again — and right at the edges of becoming a twin", () => {
    // ts is the first minute the rule holds; one millisecond earlier it does not, although the outskirts may already
    // touch inside twinSince's minute round-up (the window twinSiteAt documents)
    const moments = [ts - 60000, ts - 1, ts, ts + 1, ts + 60000, ts - 1, ts];
    let n = calls();
    for (const now of moments) {
      expect(twinInFrame(l, seeds, now)).toBe(real(l, seeds, now));
      expect(calls()).toBe(++n); // nothing carried over from the previous moment
    }
    expect(twinInFrame(l, seeds, ts - 1)).toBe(false);
    expect(twinInFrame(l, seeds, ts)).toBe(true);
  });

  it("another village list is evaluated again, even with the same road object, moment and content", () => {
    const now = ts + 3.6e6;
    twinInFrame(l, seeds, now);
    const n = calls(), copy = [...seeds];
    expect(twinInFrame(l, copy, now)).toBe(real(l, copy, now));
    expect(calls()).toBe(n + 1);
  });

  it("another village list with another history gives its own answer at the same moment", () => {
    // the same two places, but b is founded 200 days later: at `now` the first pair is a twin, this one is not yet
    const late = pairOf(mk("a", 306), mk("b", 343, { created_at: "2026-07-20T00:00:00Z" }));
    const lateTs = twinSince(late.l, late.seeds)!;
    expect(lateTs).toBeGreaterThan(ts);
    const now = Math.floor((ts + lateTs) / 2);
    expect(twinInFrame(l, seeds, now)).toBe(true);
    expect(twinInFrame(late.l, late.seeds, now)).toBe(false);
    expect(twinInFrame(l, seeds, now)).toBe(true); // and back again: not the other list's answer
    expect(twinInFrame(late.l, late.seeds, now)).toBe(real(late.l, late.seeds, now));
  });

  it("a map change at the identical moment is evaluated again; so is the return", () => {
    const now = ts + 3.6e6;
    expect(twinInFrame(l, seeds, now)).toBe(real(l, seeds, now));
    const n = calls();
    setRealm("asia");
    expect(twinInFrame(l, seeds, now)).toBe(real(l, seeds, now));
    expect(calls()).toBe(n + 1);
    twinInFrame(l, seeds, now);
    expect(calls()).toBe(n + 1); // within the new map the answer is kept again
    setRealm("europe");
    expect(twinInFrame(l, seeds, now)).toBe(real(l, seeds, now));
    expect(calls()).toBe(n + 2); // back on the first map: not the answer from before the change
    setRealm("europe"); // a tab re-affirming its map counts as a switch too (time.ts realmGen)
    twinInFrame(l, seeds, now);
    expect(calls()).toBe(n + 3);
  });

  it("keeps the answers of one frame only", () => {
    const other = pairOf(mk("a", 306), mk("b", 343, { created_at: "2026-07-20T00:00:00Z" }));
    const now = ts + 3.6e6;
    twinInFrame(l, seeds, now);
    expect(twinFrameSize()).toBe(1);
    twinInFrame(l, seeds, now + 16);            // next frame: the previous answers are gone
    expect(twinFrameSize()).toBe(1);
    twinInFrame(other.l, other.seeds, now + 16); // another list: gone again
    expect(twinFrameSize()).toBe(1);
    for (let i = 0; i < 1000; i++) twinInFrame(l, seeds, now + 32 + i);
    expect(twinFrameSize()).toBe(1);
  });

  it("agrees with the rule over a sweep of moments around the touch, in frame order and repeated", () => {
    for (let now = ts - 5 * 60000; now <= ts + 5 * 60000; now += 7919) {
      const ref = real(l, seeds, now);
      expect(twinInFrame(l, seeds, now)).toBe(ref);
      expect(twinInFrame(l, seeds, now)).toBe(ref);
    }
  });
});
