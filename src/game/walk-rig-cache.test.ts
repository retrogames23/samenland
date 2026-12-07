import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

// a canvas stand-in: every 2D call is a no-op, so the cache bookkeeping can be checked without a real canvas
// The cache measures its own work with performance.now() and plans by what it measured. Here that clock is virtual:
// time passes only when a draw "takes" time (busy), never by itself. Every count below is therefore the same on every
// machine and under any load — with the real clock a single slow step (a busy CI runner) changed how many cells a
// frame started and finished.
let clock = 0;
const realNow = performance.now;
const nowSpy = vi.spyOn(performance, "now").mockImplementation(() => clock);
let drawDelay = 0; // ms each drawImage takes, to imitate a slow phone
const busy = (ms: number) => {
  clock += ms;
};
const ctx = new Proxy(
  {},
  {
    get: (_t, k) =>
      k === "canvas" ? undefined : k === "drawImage" ? () => busy(drawDelay) : () => undefined,
    set: () => true,
  },
);
const made: { width: number; height: number }[] = [];
vi.stubGlobal("document", {
  createElement: () => {
    const c = { width: 0, height: 0, getContext: () => ctx };
    made.push(c);
    return c;
  },
});
afterEach(() => {
  drawDelay = 0; // a failed test must not leave the next one a slow device
});
afterAll(() => {
  // runs after failures too: nothing of this file's stand-ins is left behind
  vi.unstubAllGlobals();
  nowSpy.mockRestore();
  expect(vi.isMockFunction(performance.now)).toBe(false);
  expect(performance.now).toBe(realNow);
  expect(typeof document).toBe("undefined");
});

const R = await import("./walk-rig");
const atlas = { naturalWidth: 316, naturalHeight: 240 } as HTMLImageElement;

describe("rig cell cache", () => {
  it("picks the cell size by drawn height", () => {
    expect(R.rigScaleFor(30)).toBe(0);
    expect(R.rigScaleFor(100)).toBe(1);
    expect(R.rigScaleFor(220)).toBe(2);
  });
  it("builds each cell once and reuses it", () => {
    const a = R.rigFrame(atlas, 4, 3, 0),
      n = made.length;
    expect(R.rigFrame(atlas, 4, 3, 0)).toBe(a);
    expect(made.length).toBe(n);
  });
  it("spreads builds over frames: beyond the per-frame budget the nearest built cell is shown", () => {
    R.rigFrame(atlas, 4, 0, 1); // the scaled atlas copy for this cell size is made once, outside the count
    const before = made.length;
    for (let f = 10; f < 30; f++) R.rigFrame(atlas, 4, f, 1, 1000);
    // building costs no time here, so the count limit alone decides: exactly that many cells are started — and
    // finished — in the frame, the other sixteen requests get a stand-in
    expect(made.length - before).toBe(R.RIG_BUILDS_PER_FRAME);
    expect(R.rigBuildStats()).toMatchObject({ started: R.RIG_BUILDS_PER_FRAME, jobs: 0, spent: 0 });
    const next = made.length;
    R.rigFrame(atlas, 4, 20, 1, 1016); // next frame: budget refilled
    expect(made.length).toBe(next + 1);
  });
  it("stays under the byte cap, dropping the least recently drawn cells", () => {
    for (let ai = 1; ai < R.RIG_AMPS.length; ai++)
      for (let f = 0; f < R.RIG_FRAMES; f++) R.rigFrame(atlas, ai, f, 2);
    expect(R.rigCacheBytes()).toBeLessThanOrEqual(R.RIG_CACHE_MAX_BYTES);
    expect(R.rigCacheSize()).toBeGreaterThan(0);
    expect(made.some((c) => c.width === 0)).toBe(true); // evicted cells release their backing store
  });
  it("on a slow device a cell is built a step at a time: no frame blocks much longer than the budget", () => {
    drawDelay = 0.4; // several ms per cell: well over the budget if built at once
    let t = 5000,
      worst = 0;
    const shown: unknown[] = [];
    for (let i = 0; i < 30; i++) {
      t += 16;
      shown.push(R.rigFrame(atlas, 1, 37, 0, t)); // a pose no earlier test built
      worst = Math.max(worst, R.rigBuildSpent());
    }
    drawDelay = 0;
    const done = R.rigFrame(atlas, 1, 37, 0);
    expect(shown[0]).not.toBe(done); // first frames show a stand-in…
    expect(shown[shown.length - 1]).toBe(done); // …until the cell is finished
    // a step only starts if it still fits; only the first step of a frame may overshoot, by itself
    expect(worst).toBeLessThan(R.RIG_BUILD_MS + 5);
  });
  it("while a cell is unfinished the nearest finished pose of the same stride stands in", () => {
    R.rigFrame(atlas, 2, 10, 1); // built at once (no frame time)
    drawDelay = 0.5;
    const shown = R.rigFrame(atlas, 2, 11, 1, 9000);
    drawDelay = 0;
    expect(shown).toBe(R.rigFrame(atlas, 2, 10, 1));
  });
  it("one slow start does not stall building: a walker's cells still finish while its pose changes every frame", () => {
    drawDelay = 2; // the first cells are very slow (as on first use after load)…
    let t = 20000;
    for (let i = 0; i < 3; i++) R.rigFrame(atlas, 3, 50 + i, 1, (t += 16));
    drawDelay = 0; // …then building is fast again
    const before = R.rigCacheSize();
    for (let i = 0; i < 40; i++) R.rigFrame(atlas, 3, (i * 2) % 64, 1, (t += 16)); // a new pose every frame
    expect(R.rigCacheSize() - before).toBeGreaterThan(20);
  });
  it("started cells are finished first: twelve walkers asking for new poses every frame still fill the cache", () => {
    drawDelay = 0.25; // a slow device: one cell takes several frames' budget
    let t = 40000;
    const before = R.rigCacheSize();
    for (let fr = 0; fr < 60; fr++) {
      t += 16;
      for (let k = 0; k < 12; k++) R.rigFrame(atlas, 2, (k * 5 + fr) % 64, 0, t);
    }
    drawDelay = 0;
    // abandoning half-built cells whenever the walkers moved on finished almost none of them
    expect(R.rigCacheSize() - before).toBeGreaterThan(6);
  });
  it("two unfinished cells: the next frame finishes the oldest first and starts no new one; below the limit a new cell starts again", async () => {
    // the case behind a sporadic CI failure: a frame may end with two cells still being built, and then "the budget is
    // refilled" does NOT mean "a new cell starts". A fresh module, so nothing of the tests above (cells, open jobs,
    // learned step costs) plays a part.
    vi.resetModules();
    const F = await import("./walk-rig");
    const base = F.rigFrame(atlas, 2, 0, 1); // built at once: the stand-in for everything below
    expect(F.rigBuildStats().jobs).toBe(0);
    const size0 = F.rigCacheSize();

    drawDelay = 3; // one draw already costs more than a frame's budget: a cell gets one step per frame
    let n = made.length;
    expect(F.rigFrame(atlas, 2, 10, 1, 1000)).toBe(base); // A is started, runs its first step, stays unfinished
    const cellA = made[n];
    expect(made.length).toBe(n + 1);
    expect(F.rigBuildStats()).toMatchObject({ started: 1, steps: 2, jobs: 1 });
    expect(F.rigBuildSpent()).toBeGreaterThan(F.RIG_BUILD_MS);
    expect(F.rigFrame(atlas, 2, 20, 1, 1000)).toBe(base); // same frame, budget used up: B is not started
    expect(made.length).toBe(n + 1);

    n = made.length;
    expect(F.rigFrame(atlas, 2, 20, 1, 1016)).toBe(base); // next frame: B is started (one open cell is below the limit)
    const cellB = made[n];
    expect(made.length).toBe(n + 1);
    expect(F.rigBuildStats()).toMatchObject({ started: 1, jobs: 2 });
    expect(F.rigCacheSize()).toBe(size0); // neither is finished

    // the frame after, with two cells open: a third pose starts NOTHING — the oldest cell (A) is worked on instead
    n = made.length;
    drawDelay = 0; // its remaining steps are free now, so the one call finishes it
    // (the stand-in is A itself, just finished: of the finished poses of this stride it is the nearest to pose 30)
    expect(F.rigFrame(atlas, 2, 30, 1, 1032)).toBe(cellA);
    expect(made.length).toBe(n); // no new canvas: exactly what the sporadic failure saw (7 instead of 8)
    expect(F.rigBuildStats()).toMatchObject({ started: 0, jobs: 1 });
    expect(F.rigCacheSize()).toBe(size0 + 1); // one cell finished …
    expect(F.rigFrame(atlas, 2, 10, 1, 1032)).toBe(cellA); // … and it is A, the older one, served from the cache
    expect(made.length).toBe(n);
    expect(F.rigFrame(atlas, 2, 20, 1, 1032)).toBe(cellB); // B was still open: this request finishes it, on its own canvas
    expect(made.length).toBe(n);
    expect(F.rigBuildStats().jobs).toBe(0);
    expect(F.rigCacheSize()).toBe(size0 + 2);

    // with no cell open the next frame starts the third pose after all
    expect(F.rigFrame(atlas, 2, 30, 1, 1048)).toBe(made[n]);
    expect(made.length).toBe(n + 1);
    expect(F.rigBuildStats()).toMatchObject({ started: 1, jobs: 0 });
    expect(F.rigCacheSize()).toBe(size0 + 3);
  });
});
