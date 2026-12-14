import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  bakedOf,
  bakedBytes,
  bakedBuffers,
  bakedBufferBytes,
  bakedSource,
  clearBaked,
  evictToBudget,
  freeCanvas,
  releaseBaked,
  snapshotBaked,
  type Baked,
} from "./baked-image";

// Stand-ins for the two browser objects: a canvas is its size, a bitmap can be closed. The rules under test never draw.
type Cv = { width: number; height: number; name: string };
type Bm = { close(): void; closed: number; of: string };
type Pic = Baked<Cv, Bm> & { used: number };
const canvas = (w: number, h: number, name = "c"): Cv => ({ width: w, height: h, name });
const bitmap = (of: string): Bm => ({
  closed: 0,
  of,
  close() {
    this.closed++;
  },
});
const MB = 1024 * 1024;

/** A snapshot whose result the test delivers by hand, like createImageBitmap answering some time later. */
function deferred() {
  const calls: { cv: Cv; ok: (b: Bm) => void; fail: (e: unknown) => void }[] = [];
  const snapshot = (cv: Cv) =>
    new Promise<Bm>((ok, fail) => {
      calls.push({ cv, ok, fail });
    });
  return { calls, snapshot };
}
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

/** The outskirt cache as render.ts runs it: bake on a miss, draw, move to the end, evict to the budget after the frame. */
function outskirts(budget: number, snapshot: ((cv: Cv) => Promise<Bm>) | null) {
  const cache = new Map<string, Pic>();
  let frame = 0,
    bakes = 0;
  const evicted: string[] = [];
  const drawn: { key: string; via: "canvas" | "bitmap"; w: number; h: number }[] = [];
  return {
    cache,
    evicted,
    drawn,
    get bakes() {
      return bakes;
    },
    frame(keys: string[], w = 1216, h = 708) {
      frame++;
      for (const key of keys) {
        let e = cache.get(key);
        if (!e) {
          bakes++;
          const made: Pic = { ...bakedOf<Cv, Bm>(canvas(w, h, key), 0, 0), used: 0 };
          e = made;
          cache.set(key, made);
          snapshotBaked(made, () => cache.get(key) === made, snapshot);
        } else {
          cache.delete(key);
          cache.set(key, e);
        }
        const src = bakedSource(e)!;
        // what a frame hands to drawImage must be alive and full-size at that moment
        if ("closed" in src) expect(src.closed).toBe(0);
        else expect(src.width * src.height).toBeGreaterThan(0);
        drawn.push({ key, via: "closed" in src ? "bitmap" : "canvas", w: e.w, h: e.h });
        e.used = frame;
      }
      return evictToBudget(
        cache,
        budget,
        (v) => v.used === frame,
        (k) => {
          evicted.push(k);
        },
      );
    },
  };
}

describe("K2: the canvas gives its buffer back once the bitmap exists", () => {
  it("1 — bitmap made: it takes over, the canvas is freed, size and offset stay in the record", async () => {
    const d = deferred(),
      cv = canvas(1216, 708),
      pic = bakedOf<Cv, Bm>(cv, -40, 12);
    snapshotBaked(pic, () => true, d.snapshot);
    expect(bakedSource(pic)).toBe(cv);
    expect(bakedBytes(pic)).toBe(1216 * 708 * 4); // until then: the canvas, one buffer
    const bm = bitmap("c");
    d.calls[0]!.ok(bm);
    await tick();
    expect(pic.bm).toBe(bm);
    expect(pic.cv).toBeNull();
    expect(bakedSource(pic)).toBe(bm);
    expect([cv.width, cv.height]).toEqual([0, 0]);
    expect([pic.w, pic.h, pic.ox, pic.oy]).toEqual([1216, 708, -40, 12]);
    expect(bakedBuffers(pic)).toBe(1);
    expect(bakedBytes(pic)).toBe(1216 * 708 * 4);
    expect(bm.closed).toBe(0);
  });
  it("2 — bitmap fails: the canvas path stays exactly as it was", async () => {
    const d = deferred(),
      cv = canvas(608, 354),
      pic = bakedOf<Cv, Bm>(cv, 0, 0);
    snapshotBaked(pic, () => true, d.snapshot);
    d.calls[0]!.fail(new Error("out of memory"));
    await tick();
    expect(pic.cv).toBe(cv);
    expect(pic.bm).toBeNull();
    expect(bakedSource(pic)).toBe(cv);
    expect([cv.width, cv.height]).toEqual([608, 354]);
    expect(bakedBytes(pic)).toBe(608 * 354 * 4);
  });
  it("2b — a snapshot call that throws at once is treated the same", () => {
    const cv = canvas(10, 10),
      pic = bakedOf<Cv, Bm>(cv, 0, 0);
    expect(() =>
      snapshotBaked(
        pic,
        () => true,
        () => {
          throw new Error("no");
        },
      ),
    ).not.toThrow();
    expect(pic.cv).toBe(cv);
    expect(cv.width).toBe(10);
  });
  it("3 — no createImageBitmap in the browser: nothing is started, the canvas stays", async () => {
    expect(typeof (globalThis as { createImageBitmap?: unknown }).createImageBitmap).toBe(
      "undefined",
    ); // the test runner has none
    const cv = canvas(300, 200),
      pic = bakedOf<Cv, Bm>(cv, 0, 0);
    snapshotBaked(pic, () => true);
    await tick(); // default: the browser's own, absent here
    expect(pic.cv).toBe(cv);
    expect(pic.bm).toBeNull();
    expect(cv.width).toBe(300);
    snapshotBaked(pic, () => true, null);
    expect(bakedSource(pic)).toBe(cv);
  });
  it("8 — baked again before the bitmap arrived: the late bitmap is closed, the new picture untouched", async () => {
    const d = deferred();
    const slot: { pic: Baked<Cv, Bm> | null } = { pic: null };
    const first = bakedOf<Cv, Bm>(canvas(100, 100, "first"), 0, 0);
    slot.pic = first;
    snapshotBaked(first, () => slot.pic === first, d.snapshot);
    releaseBaked(first);
    const second = bakedOf<Cv, Bm>(canvas(100, 100, "second"), 0, 0);
    slot.pic = second;
    snapshotBaked(second, () => slot.pic === second, d.snapshot);
    const late = bitmap("first");
    d.calls[0]!.ok(late);
    await tick();
    expect(late.closed).toBe(1);
    expect(first.bm).toBeNull();
    expect(first.cv).toBeNull();
    expect(second.cv?.name).toBe("second");
    expect(second.cv?.width).toBe(100);
    expect(second.bm).toBeNull();
    const fresh = bitmap("second");
    d.calls[1]!.ok(fresh);
    await tick();
    expect(second.bm).toBe(fresh);
    expect(fresh.closed).toBe(0);
  });
  it("8b — invalidated (cache emptied) before the bitmap arrived: closed, and the released picture is never drawable", async () => {
    const d = deferred(),
      cache = new Map<string, Baked<Cv, Bm>>(),
      pic = bakedOf<Cv, Bm>(canvas(50, 50), 0, 0);
    cache.set("k", pic);
    snapshotBaked(pic, () => cache.get("k") === pic, d.snapshot);
    for (const e of cache.values()) releaseBaked(e);
    cache.clear();
    expect(bakedSource(pic)).toBeNull();
    expect(bakedBytes(pic)).toBe(0);
    const late = bitmap("k");
    d.calls[0]!.ok(late);
    await tick();
    expect(late.closed).toBe(1);
    expect(pic.bm).toBeNull();
  });
  it("release: bitmap closed once, canvas freed — but a canvas drawn in the frame still being painted is only let go", () => {
    const a = bakedOf<Cv, Bm>(canvas(64, 64), 0, 0),
      bm = bitmap("a");
    a.bm = bm;
    const acv = a.cv!;
    releaseBaked(a);
    releaseBaked(a);
    expect(bm.closed).toBe(1);
    expect(acv.width).toBe(0);
    expect(bakedBytes(a)).toBe(0);
    const b = bakedOf<Cv, Bm>(canvas(64, 64), 0, 0),
      bcv = b.cv!;
    releaseBaked(b, true);
    expect(b.cv).toBeNull();
    expect([bcv.width, bcv.height]).toEqual([64, 64]);
    freeCanvas(bcv);
    expect(bcv.width).toBe(0);
  });
});

describe("K1: the outskirt cache is bounded by the bytes it really holds", () => {
  const ONE = 1216 * 708 * 4; // 3.44 MB: one outskirt chunk at near zoom
  it("6 — entries baked one after another never leave more than the budget behind", () => {
    const o = outskirts(32 * MB, null); // 9 chunks fit
    for (let v = 0; v < 16; v++) {
      const held = o.frame([`${v}a`, `${v}b`, `${v}c`]);
      expect(held).toBeLessThanOrEqual(32 * MB);
      let sum = 0;
      for (const e of o.cache.values()) sum += bakedBytes(e);
      expect(sum).toBe(held);
    }
    expect(o.cache.size).toBe(9);
    expect(o.bakes).toBe(48);
    expect(o.evicted.length).toBe(39);
  });
  it("4 — an evicted entry gives everything back: bitmap closed, canvas freed, gone from the cache", async () => {
    const d = deferred(),
      o = outskirts(2 * ONE, d.snapshot);
    o.frame(["a"]);
    o.frame(["b"]);
    const a = o.cache.get("a")!,
      acv = a.cv!,
      abm = bitmap("a");
    d.calls[0]!.ok(abm);
    await tick();
    expect(a.bm).toBe(abm);
    const b = o.cache.get("b")!,
      bcv = b.cv!; // b still on its canvas
    o.frame(["c"]);
    o.frame(["d"]);
    expect(o.evicted).toEqual(["a", "b"]);
    expect([...o.cache.keys()]).toEqual(["c", "d"]);
    expect(abm.closed).toBe(1);
    expect(acv.width).toBe(0);
    expect(bcv.width).toBe(0);
    expect(bakedSource(a)).toBeNull();
    expect(bakedSource(b)).toBeNull();
  });
  it("5 — a village visited again after its chunks were evicted is baked afresh and drawn at the same size and place", () => {
    const o = outskirts(3 * ONE, null);
    o.frame(["v1a", "v1b", "v1c"]);
    const first = o.drawn.filter((x) => x.key.startsWith("v1")).map((x) => ({ ...x }));
    o.frame(["v2a", "v2b", "v2c"]);
    expect([...o.cache.keys()]).toEqual(["v2a", "v2b", "v2c"]);
    expect(o.bakes).toBe(6);
    o.frame(["v1a", "v1b", "v1c"]);
    expect(o.bakes).toBe(9); // three re-bakes, not more
    expect(o.drawn.slice(-3)).toEqual(first);
    o.frame(["v1a", "v1b", "v1c"]);
    expect(o.bakes).toBe(9); // still cached: nothing is computed again
  });
  it("least recently used goes first: what is drawn again stays", () => {
    const o = outskirts(3 * ONE, null);
    o.frame(["a"]);
    o.frame(["b"]);
    o.frame(["c"]);
    o.frame(["a"]);
    o.frame(["d"]);
    expect(o.evicted).toEqual(["b"]);
    expect([...o.cache.keys()]).toEqual(["c", "a", "d"]);
  });
  it("7 — one entry larger than the whole budget: kept while it is on screen, dropped once it is not", () => {
    const o = outskirts(1 * MB, null);
    expect(o.frame(["big"], 2432, 1416)).toBe(2432 * 1416 * 4);
    expect(o.cache.has("big")).toBe(true);
    expect(o.frame(["big"], 2432, 1416)).toBe(2432 * 1416 * 4);
    expect(o.bakes).toBe(1);
    o.frame(["small"], 16, 16);
    expect(o.cache.has("big")).toBe(false);
    expect(o.cache.has("small")).toBe(true);
  });
  it("9 — a view larger than the budget stays whole: nothing drawn in the frame is evicted or resized", () => {
    const o = outskirts(4 * ONE, null),
      view = Array.from({ length: 12 }, (_, i) => `x${i}`);
    for (let f = 0; f < 5; f++) {
      o.frame(view);
      for (const k of view) {
        const e = o.cache.get(k)!;
        expect(e.cv!.width).toBe(1216);
      }
    }
    expect(o.bakes).toBe(12);
    expect(o.evicted).toEqual([]); // no bake-evict-bake loop
    o.frame(["elsewhere"]);
    expect(o.cache.size).toBeLessThanOrEqual(4);
  });
  it("10 — K2 and K1 together: one buffer per entry in the sum, and a bitmap arriving after the eviction is closed", async () => {
    const d = deferred(),
      o = outskirts(3 * ONE, d.snapshot);
    o.frame(["a", "b", "c"]);
    for (let i = 0; i < 2; i++) d.calls[i]!.ok(bitmap(d.calls[i]!.cv.name));
    await tick();
    let sum = 0;
    for (const e of o.cache.values()) {
      sum += bakedBytes(e);
      expect(bakedBuffers(e)).toBe(1);
    }
    expect(sum).toBe(3 * ONE); // a and b as bitmaps, c as canvas: three buffers, not five
    expect(o.frame(["a", "b", "c"])).toBe(3 * ONE);
    expect(o.drawn.slice(-3).map((x) => x.via)).toEqual(["bitmap", "bitmap", "canvas"]);
    o.frame(["d", "e", "f"]); // a, b, c leave; c's snapshot is still on its way
    expect(o.evicted).toEqual(["a", "b", "c"]);
    const late = bitmap("c");
    d.calls[2]!.ok(late);
    await tick();
    expect(late.closed).toBe(1);
    expect([...o.cache.keys()]).toEqual(["d", "e", "f"]);
    o.frame(["c"]); // back: baked afresh, the late bitmap is not resurrected
    expect(o.cache.get("c")!.bm).toBeNull();
    expect(o.cache.get("c")!.cv!.width).toBe(1216);
  });
  it("under the budget nothing is touched; the order of the cache is left alone", () => {
    const cache = new Map<string, Pic>([
      ["a", { ...bakedOf<Cv, Bm>(canvas(10, 10), 0, 0), used: 0 }],
      ["b", { ...bakedOf<Cv, Bm>(canvas(10, 10), 0, 0), used: 0 }],
    ]);
    expect(evictToBudget(cache, 1000, () => false)).toBe(800);
    expect([...cache.keys()]).toEqual(["a", "b"]);
    expect(bakedBufferBytes({ w: 10, h: 10 })).toBe(400);
  });
});

describe("map change: the whole cache is emptied and nothing of the old map arrives late", () => {
  /** A cache as it stands in the middle of play: one entry on its bitmap, one waiting for its bitmap, one without bitmap support. */
  function midPlay() {
    const d = deferred(),
      cache = new Map<string, Pic>();
    const put = (key: string, snap: ((cv: Cv) => Promise<Bm>) | null) => {
      const made: Pic = { ...bakedOf<Cv, Bm>(canvas(1216, 708, key), 0, 0), used: 0 };
      cache.set(key, made);
      snapshotBaked(made, () => cache.get(key) === made, snap);
      return made;
    };
    return { d, cache, put };
  }
  it("every bitmap is closed once, every canvas freed, the cache empty", async () => {
    const { d, cache, put } = midPlay();
    const done = put("done", d.snapshot),
      doneCv = done.cv!,
      doneBm = bitmap("done");
    d.calls[0]!.ok(doneBm);
    await tick();
    const waiting = put("waiting", d.snapshot),
      waitingCv = waiting.cv!;
    const plain = put("plain", null),
      plainCv = plain.cv!;
    expect([bakedBuffers(done), bakedBuffers(waiting), bakedBuffers(plain)]).toEqual([1, 1, 1]);
    clearBaked(cache);
    expect(cache.size).toBe(0);
    expect(doneBm.closed).toBe(1);
    for (const cv of [doneCv, waitingCv, plainCv]) expect([cv.width, cv.height]).toEqual([0, 0]);
    for (const e of [done, waiting, plain]) {
      expect(bakedSource(e)).toBeNull();
      expect(bakedBytes(e)).toBe(0);
    }
    clearBaked(cache); // a second switch finds nothing and closes nothing twice
    expect(doneBm.closed).toBe(1);
  });
  it("a bitmap that arrives after the map change is closed and attached nowhere", async () => {
    const { d, cache, put } = midPlay();
    const a = put("a", d.snapshot),
      b = put("b", d.snapshot);
    clearBaked(cache);
    const lateA = bitmap("a"),
      lateB = bitmap("b");
    d.calls[0]!.ok(lateA);
    d.calls[1]!.ok(lateB);
    await tick();
    expect([lateA.closed, lateB.closed]).toEqual([1, 1]);
    expect([a.bm, b.bm, a.cv, b.cv]).toEqual([null, null, null, null]);
    expect(cache.size).toBe(0);
  });
  it("the new map bakes under the very same key before the old result arrives: the old bitmap never reaches the new entry", async () => {
    const { d, cache, put } = midPlay();
    const old = put("7,3,2,winter", d.snapshot);
    clearBaked(cache);
    const fresh = put("7,3,2,winter", d.snapshot),
      freshCv = fresh.cv!; // same key string, a new record
    const late = bitmap("old map");
    d.calls[0]!.ok(late);
    await tick();
    expect(late.closed).toBe(1);
    expect(fresh.bm).toBeNull();
    expect(fresh.cv).toBe(freshCv);
    expect(freshCv.width).toBe(1216); // the new picture is untouched and still drawable
    expect(old.bm).toBeNull();
    const own = bitmap("new map");
    d.calls[1]!.ok(own);
    await tick();
    expect(fresh.bm).toBe(own);
    expect(own.closed).toBe(0);
    expect(bakedBytes(fresh)).toBe(1216 * 708 * 4);
  });
  it("a snapshot that fails after the map change changes nothing", async () => {
    const { d, cache, put } = midPlay();
    const a = put("a", d.snapshot);
    clearBaked(cache);
    d.calls[0]!.fail(new Error("gone"));
    await tick();
    expect(bakedSource(a)).toBeNull();
    expect(cache.size).toBe(0);
  });
  it("render.ts empties both baked caches on every map change through these rules", () => {
    const src = readFileSync(join(process.cwd(), "src/game/render.ts"), "utf8");
    const reset = src.match(/onGeoChange\(\(\) => \{[^\n]*\}\);/)?.[0] ?? "";
    expect(reset).toContain("clearOut();");
    expect(reset).toContain("clearFlat();");
    expect(src).toContain("function clearOut() { clearBaked(outCache); }");
    expect(src).toMatch(
      /function clearFlat\(\) \{ for \(const e of flatCache\.values\(\)\) if \(e\.pic\) \{ releaseBaked\(e\.pic\); e\.pic = null; \} flatCache\.clear\(\); \}/,
    );
    // the guards that make a late bitmap find its entry gone
    expect(src).toContain("snapshotBaked(made, () => outCache.get(key) === made);");
    expect(src).toContain("snapshotBaked(pic, () => e.pic === pic);");
  });
});

describe("flat budget: counting one buffer against half the budget decides exactly as counting two against the whole", () => {
  // The three places where drawFlatChunks compares bytes with FLAT_BUDGET, written once for an accounting
  // (bytes held per baked chunk, estimate for a chunk not yet baked, budget). Before K2: both buffers against the
  // whole figure. Since K2: one buffer against the figure divided by the buffers a chunk used to hold.
  type Chunk = {
    key: number;
    w: number;
    h: number;
    baked: boolean;
    sameQ: boolean;
    empty: boolean;
    visible: boolean;
    prio: number;
  };
  type Acc = { held: (c: Chunk) => number; est: number; budget: number };
  const before = (mb: number, estBuf: number, F: number): Acc => ({
    held: (c) => (c.baked && !c.empty ? c.w * c.h * 4 * F : 0),
    est: estBuf * F,
    budget: mb * 1024 * 1024,
  });
  const since = (mb: number, estBuf: number, F: number): Acc => ({
    held: (c) => (c.baked && !c.empty ? c.w * c.h * 4 : 0),
    est: estBuf,
    budget: (mb * 1024 * 1024) / F,
  });
  function decide(cache: Chunk[], a: Acc) {
    const vis = cache.filter((c) => c.visible).sort((x, y) => x.prio - y.prio || x.key - y.key);
    const admitted = new Set<number>();
    let need = 0;
    for (const c of vis) {
      const b = c.baked && c.sameQ ? (c.empty ? 0 : a.held(c)) : a.est; // admission
      if (need + b > a.budget) break;
      need += b;
      admitted.add(c.key);
    }
    let total = 0;
    for (const c of cache) total += a.held(c);
    const lookahead = total + a.est <= a.budget; // one more chunk may be baked ahead
    const dropped: number[] = [];
    if (total > a.budget) {
      for (const c of cache) {
        // eviction: cache order, non-visible first
        if (total <= a.budget) break;
        if (c.visible) continue;
        total -= a.held(c);
        dropped.push(c.key);
      }
      for (let i = vis.length - 1; i >= 0 && total > a.budget; i--) {
        // then visible chunks outside the admitted set
        const c = vis[i]!;
        if (admitted.has(c.key)) break;
        total -= a.held(c);
        dropped.push(c.key);
      }
    }
    return { admitted: [...admitted], lookahead, dropped };
  }
  let seed = 20261214;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)]!;
  function scenario(): { cache: Chunk[]; estBuf: number } {
    const dims: [number, number][] = [
      [2304, 1256],
      [1152, 628],
      [576, 314],
      [288, 157],
      [1729, 943],
      [3456, 1884],
    ]; // q 4, 2, 1, 0.5, an odd size, q 6
    const [ew, eh] = pick(dims),
      n = 1 + Math.floor(rnd() * 60);
    const cache: Chunk[] = Array.from({ length: n }, (_, key) => {
      const [w, h] = rnd() < 0.7 ? [ew, eh] : pick(dims);
      return {
        key,
        w,
        h,
        baked: rnd() < 0.8,
        sameQ: rnd() < 0.8,
        empty: rnd() < 0.15,
        visible: rnd() < 0.5,
        prio: Math.floor(rnd() * 12),
      };
    });
    return { cache, estBuf: ew * eh * 4 };
  }
  for (const [name, mb] of [
    ["touch, 96 MB", 96],
    ["desktop, 256 MB", 256],
    ["?flatbudget=37", 37],
    ["?flatbudget=0.75", 0.75],
    ["?flatbudget=1000", 1000],
  ] as const) {
    it(`${name}: admission, look-ahead and eviction are the same in 3000 random cache states`, () => {
      let binding = 0;
      for (let i = 0; i < 3000; i++) {
        const { cache, estBuf } = scenario();
        const was = decide(cache, before(mb, estBuf, 2)),
          now = decide(cache, since(mb, estBuf, 2));
        expect(now).toEqual(was);
        if (
          was.dropped.length ||
          !was.lookahead ||
          was.admitted.length < cache.filter((c) => c.visible).length
        )
          binding++;
        // a browser without bitmaps held one buffer before and holds one now: the same figures, nothing to halve
        expect(decide(cache, since(mb, estBuf, 1))).toEqual(decide(cache, before(mb, estBuf, 1)));
      }
      if (mb < 1000) expect(binding).toBeGreaterThan(300); // the budget really decided, not only idle states
    });
  }
  it("render.ts compares with FLAT_BUDGET in exactly these three places and counts as modelled here", () => {
    const src = readFileSync(join(process.cwd(), "src/game/render.ts"), "utf8");
    expect(src).toContain("if (need + b > FLAT_BUDGET) break;");
    expect(src).toContain("total + est <= FLAT_BUDGET) {");
    expect(src).toContain("if (total > FLAT_BUDGET || flatCache.size > FLAT_MAX_ENTRIES) {");
    expect(src).toContain("if (total <= FLAT_BUDGET && flatCache.size <= FLAT_MAX_ENTRIES) break;");
    expect(src).toContain("i >= 0 && total > FLAT_BUDGET; i--");
    // every other mention is the definition, a comment or the diagnostics — no further decision reads the budget
    const uses = src
      .split("\n")
      .filter((l) => /FLAT_BUDGET/.test(l) && !/^\s*(\/\/|\*|\/\*\*)/.test(l));
    expect(uses.length).toBe(8);
    expect(src).toContain(
      'const FLAT_BUFFERS_WAS = typeof createImageBitmap === "function" ? 2 : 1;',
    );
    expect(src).toContain(
      "const b = e && e.q === q && e.baked > -1e9 ? (e.empty ? 0 : heldBytes(e)) : est;",
    );
    expect(src).toMatch(
      /b = Math\.ceil\(w \* q\) \* Math\.ceil\(h \* q\) \* 4; flatEst\.set\(q, b\);/,
    );
  });
});

describe("render.ts uses these rules for both baked caches", () => {
  const src = readFileSync(join(process.cwd(), "src/game/render.ts"), "utf8");
  it("no bitmap is made or closed outside baked-image.ts", () => {
    expect(src.match(/createImageBitmap\(/g)).toBeNull();
    expect(src.match(/\.bm\??\.close\(/g)).toBeNull();
    expect(src.match(/snapshotBaked\(/g)?.length).toBe(2); // flat chunks, outskirt chunks
  });
  it("the outskirt cache is bounded by bytes on touch devices and emptied through clearOut", () => {
    expect(src).toMatch(/const OUT_BUDGET = /);
    expect(src).toMatch(/evictToBudget\(outCache, OUT_BUDGET, \(o\) => o\.used === outFrame/);
    expect(src).not.toMatch(/outCache\.size <= 160/);
    expect(src).not.toMatch(/outCache\.clear\(\)(?!; \})/);
    expect(src).toMatch(/if \(!TOUCH\) return;[^\n]*\n\s*outFrame\+\+;/); // desktop never fills it
  });
  it("the flat budget counts one buffer per chunk and keeps the number of chunks it held before", () => {
    expect(src).toMatch(
      /const heldBytes = \(e: FlatChunk\) => \(e\.pic \? bakedBufferBytes\(e\.pic\) : 0\);/,
    );
    expect(src).toMatch(/return \(mb \* 1024 \* 1024\) \/ FLAT_BUFFERS_WAS;/);
  });
});
