import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bakedBytes, bakedOf, clearBaked, evictToBudget, type Baked } from "./baked-image";
import { chunkKey, freeOldest, nearerBake, nextShown, pickChunk, type BakeWish } from "./ground-chunks";

const MB = 1024 * 1024;
/** Canvas size of one ground chunk per quality (render.ts: 16 x 16 tiles, bounding box of the diamond). */
const SIZE: Record<number, [number, number]> = { 2: [1088, 624], 1: [544, 312], 0.5: [272, 156] };
const bytesOf = (q: number) => SIZE[q]![0] * SIZE[q]![1] * 4;
type FakeCanvas = { width: number; height: number };
type Entry = Baked<FakeCanvas, never> & { used: number; sk: string };
const HOLD = 200; // SWAP_HOLD_CAP in render.ts

/**
 * Mirrors drawGroundChunks (render.ts) with the real helpers: one bake per frame, pickChunk decides what is drawn,
 * every drawn or kept chunk is marked with the frame number, nextShown swaps the displayed season key, and after the
 * view is drawn evictToBudget removes the least recently drawn chunks that this frame did not use.
 */
function world(view: [number, number][], budget = 256 * MB, q = 1) {
  const cache = new Map<string, Entry>();
  const made: FakeCanvas[] = [];
  let shown = "", frameNo = 0, bakes = 0, refuse = 0, refused = 0, freed = 0;
  /** What the emergency path keeps (render.ts groundOnScreen): every chunk whose position lies in the view being painted. */
  let onScreen = new Set<string>();
  let emergencyKeep = (_e: Entry, k: string) => onScreen.has(k.split(",", 2).join(","));
  const has = (k: string) => cache.has(k);
  const touch = (k: string) => { const v = cache.get(k)!; cache.delete(k); cache.set(k, v); v.used = frameNo; return v; };
  /** One frame: returns what each visible chunk showed ("placeholder" if nothing). */
  function frame(sk: string, cells = view, quality = q): string[] {
    let baked = 0, missing = 0; frameNo++;
    onScreen = new Set(cells.map(([x, y]) => `${x},${y}`));
    const out: string[] = [];
    for (const [ix, iy] of cells) {
      const cur = chunkKey(ix, iy, quality, sk);
      let tried = false;
      if (!cache.has(cur)) {
        if (baked < 1) {
          baked++; tried = true;
          if (refuse > 0) { refuse--; refused++; freed += freeOldest(cache, 40, emergencyKeep); } // the browser gave no canvas
          else { bakes++; const cv = { width: SIZE[quality]![0], height: SIZE[quality]![1] }; made.push(cv); cache.set(cur, { ...bakedOf<FakeCanvas, never>(cv, 0, 0), used: frameNo, sk }); }
        }
        if (!cache.has(cur)) missing++;
      } else if (shown !== sk) touch(cur);
      const pick = pickChunk(has, ix, iy, quality, sk, shown);
      if (pick) out.push(touch(pick[0]).sk + (pick[1] === quality ? "" : `@${pick[1]}`)); else out.push(tried ? "live" : "placeholder"); // a failed bake paints the ground live
    }
    shown = nextShown(shown, sk, missing, cells.length, HOLD);
    evictToBudget(cache, budget, (e) => e.used === frameNo);
    return out;
  }
  const bytes = () => { let b = 0; for (const e of cache.values()) b += bakedBytes(e); return b; };
  return { frame, cache, made, bytes, bakes: () => bakes, shownKey: () => shown, clear: () => clearBaked(cache),
    refuseNext: (n = 1) => { refuse = n; }, refused: () => refused, freed: () => freed, keepNothing: () => { emergencyKeep = () => false; } };
}
/** The model from before the byte budget (count cap, eviction while inserting): kept to prove unchanged decisions. */
function legacyWorld(view: [number, number][], cap = 200, q = 1) {
  const cache = new Map<string, string>();
  let shown = "", bakes = 0;
  const has = (k: string) => cache.has(k);
  const touch = (k: string) => { const v = cache.get(k)!; cache.delete(k); cache.set(k, v); };
  function frame(sk: string, cells = view, quality = q): string[] {
    let baked = 0, missing = 0;
    const out: string[] = [];
    for (const [ix, iy] of cells) {
      const cur = chunkKey(ix, iy, quality, sk);
      if (!cache.has(cur)) {
        if (baked < 1) { baked++; bakes++; cache.set(cur, sk); while (cache.size > cap) cache.delete(cache.keys().next().value!); }
        if (!cache.has(cur)) missing++;
      } else if (shown !== sk) touch(cur);
      const pick = pickChunk(has, ix, iy, quality, sk, shown);
      if (pick) { touch(pick[0]); out.push(cache.get(pick[0])! + (pick[1] === quality ? "" : `@${pick[1]}`)); } else out.push("placeholder");
    }
    shown = nextShown(shown, sk, missing, cells.length, cap);
    return out;
  }
  return { frame, cache, bakes: () => bakes, shownKey: () => shown };
}
const grid = (n: number) => Array.from({ length: n * n }, (_, i) => [i % n, Math.floor(i / n)] as [number, number]);
/** Frames until the whole view shows sk (all baked and swapped in). */
const settle = (w: ReturnType<typeof world>, sk: string, max = 500) => { for (let i = 0; i < max; i++) { const f = w.frame(sk); if (w.shownKey() === sk && f.every((x) => x === sk)) return i; } throw new Error("never settled"); };

describe("ground chunks across a season change (P2b)", () => {
  it("keeps the complete old season on screen and swaps every chunk in one frame", () => {
    const w = world(grid(6));
    settle(w, "A");
    const frames: string[][] = [];
    for (let i = 0; i < 60; i++) frames.push(w.frame("B"));
    const swap = frames.findIndex((f) => f.every((x) => x === "B"));
    expect(swap).toBeGreaterThan(0);
    for (const f of frames.slice(0, swap)) expect(f.every((x) => x === "A")).toBe(true); // no mixture, no placeholder
    for (const f of frames.slice(swap)) expect(f.every((x) => x === "B")).toBe(true);
  });

  it("never paints a placeholder while a valid old chunk exists, also during the baking", () => {
    const w = world(grid(8));
    settle(w, "A");
    for (let i = 0; i < 100; i++) expect(w.frame("B")).not.toContain("placeholder");
  });

  it("rapid changes never bring back an intermediate or stale key", () => {
    const w = world(grid(6));
    settle(w, "A");
    for (let i = 0; i < 10; i++) expect(w.frame("B").every((x) => x === "A")).toBe(true); // B only partly baked
    const seen = new Set<string>();
    for (let i = 0; i < 80; i++) for (const x of w.frame("C")) seen.add(x);
    expect(seen.has("B")).toBe(false);
    expect([...seen].sort()).toEqual(["A", "C"]);
    expect(w.shownKey()).toBe("C");
  });

  it("chunks newly scrolled into view without an old version show the new key, not a placeholder once baked", () => {
    const w = world(grid(4));
    settle(w, "A");
    const wider = grid(5);
    for (let i = 0; i < 40; i++) w.frame("B", wider);
    expect(w.frame("B", wider).every((x) => x === "B")).toBe(true);
  });

  it("skips the hold when the view is too large to keep old and new (rule unchanged) and still settles", () => {
    const view = grid(12); // 144 visible chunks: 288 > 200
    const w = world(view);
    settle(w, "A");
    const n = settle(w, "B");
    expect(n).toBeLessThan(view.length + 5); // one bake per frame, nothing baked twice
    expect(w.frame("B").every((x) => x === "B")).toBe(true);
  });

  it("old season versions leave after the swap once the budget is needed, and their canvases are freed", () => {
    const view = grid(6), one = bytesOf(1);
    const w = world(view, 36 * one + one); // room for the view and one more chunk
    for (const sk of ["A", "B", "C", "D", "E"]) { settle(w, sk); for (let i = 0; i < 3; i++) w.frame(sk); }
    expect(w.bytes()).toBeLessThanOrEqual(37 * one);
    expect([...w.cache.values()].filter((e) => e.sk === "A").length).toBe(0);
    expect(w.made.filter((cv) => cv.width === 0 && cv.height === 0).length).toBe(w.made.length - w.cache.size);
  });
});

const shift = (cells: [number, number][], dx: number, dy = 0) => cells.map(([x, y]) => [x + dx, y + dy] as [number, number]);

describe("ground chunks under the byte budget", () => {
  it("season change: old and new of the view are both kept until the swap, even when together they exceed the budget", () => {
    const view = grid(6), one = bytesOf(2);
    const w = world(view, 40 * one, 2); // 36 visible; old + new = 72 chunks > 40
    settle(w, "A");
    let peak = 0, swapped = -1;
    for (let i = 0; i < 60; i++) {
      const f = w.frame("B");
      expect(f).not.toContain("placeholder");
      if (swapped < 0 && f.every((x) => x === "B")) swapped = i;
      if (swapped < 0) expect(f.every((x) => x === "A")).toBe(true); // whole old view on screen, no mixture
      peak = Math.max(peak, w.bytes());
    }
    expect(swapped).toBe(36); // 36 bakes, one per frame, then one frame swaps everything
    expect(w.bakes()).toBe(72); // nothing was baked twice
    expect(peak).toBeGreaterThan(40 * one); // the protected chunks may exceed the budget for the swap …
    expect(peak).toBeLessThanOrEqual(72 * one);
    expect(w.bytes()).toBeLessThanOrEqual(40 * one); // … and it is back inside afterwards
    expect([...w.cache.values()].filter((e) => e.sk === "B").length).toBe(36);
  });

  it("season change with exactly twice the view as budget (128 MB case: 18 chunks of quality 2) evicts nothing visible and nothing new", () => {
    const view = grid(6).slice(0, 18);
    const w = world(view, 128 * MB, 2);
    settle(w, "A");
    for (let i = 0; i < 30; i++) expect(w.frame("B")).not.toContain("placeholder");
    expect(w.bakes()).toBe(36);
    expect(w.bytes()).toBe(36 * bytesOf(2)); // 97.8 MB: both versions fit, nothing left
  });

  it("rapid season changes under a tight budget never show a placeholder or a stale key", () => {
    const view = grid(5), one = bytesOf(2);
    const w = world(view, 26 * one, 2);
    settle(w, "A");
    for (let i = 0; i < 10; i++) expect(w.frame("B").every((x) => x === "A")).toBe(true);
    const seen = new Set<string>();
    for (let i = 0; i < 80; i++) for (const x of w.frame("C")) seen.add(x);
    expect([...seen].sort()).toEqual(["A", "C"]);
    expect(w.shownKey()).toBe("C");
  });

  it("a view larger than the budget stays whole and stops baking once complete", () => {
    const view = grid(7), one = bytesOf(2);
    const w = world(view, 10 * one, 2); // 49 visible, room for 10
    expect(settle(w, "A")).toBe(48);
    const bakes = w.bakes();
    for (let i = 0; i < 50; i++) expect(w.frame("A").every((x) => x === "A")).toBe(true);
    expect(w.bakes()).toBe(bakes);
    expect(w.cache.size).toBe(49);
  });

  it("323 visible chunks of quality 0.5 (large desktop window, zoom 0.46) finish baking; the count cap of 200 never did", () => {
    const view = Array.from({ length: 323 }, (_, i) => [i % 19, Math.floor(i / 19)] as [number, number]);
    const w = world(view, 256 * MB, 0.5);
    expect(settle(w, "A", 400)).toBe(322);
    const bakes = w.bakes();
    for (let i = 0; i < 100; i++) expect(w.frame("A")).not.toContain("placeholder");
    expect(w.bakes()).toBe(bakes);
    expect(w.bytes()).toBe(323 * bytesOf(0.5));
    const old = legacyWorld(view, 200, 0.5);
    for (let i = 0; i < 1500; i++) old.frame("A");
    expect(old.frame("A").filter((x) => x === "placeholder").length).toBeGreaterThan(100); // before: holes for good
    expect(old.bakes()).toBe(1501); // before: one bake in every frame, without end
  });

  it("evicts the least recently drawn chunks first, never one drawn in the current frame, and frees each evicted canvas", () => {
    const view = grid(3), one = bytesOf(2);
    const w = world(view, 20 * one, 2); // 9 visible
    const at = (dx: number) => { for (let i = 0; i < 12; i++) w.frame("A", shift(view, dx)); };
    at(0); at(10); expect(w.cache.size).toBe(18);
    at(20); // 27 baked in all, room for 20
    expect(w.bytes()).toBeLessThanOrEqual(20 * one);
    const keys = [...w.cache.keys()];
    expect(keys.filter((k) => Number(k.split(",")[0]) >= 20).length).toBe(9); // the view on screen
    expect(keys.filter((k) => Number(k.split(",")[0]) >= 10 && Number(k.split(",")[0]) < 20).length).toBe(9); // seen last before it
    expect(keys.filter((k) => Number(k.split(",")[0]) < 10).length).toBe(2); // the oldest region lost 7 of 9
    expect(w.made.filter((cv) => cv.width === 0).length).toBe(7);
    for (const e of w.cache.values()) expect(e.cv!.width).toBeGreaterThan(0);
    at(0); // back: the evicted ones are baked again, the view is whole
    expect(w.frame("A", view).every((x) => x === "A")).toBe(true);
    expect(w.bakes()).toBe(27 + 7);
  });

  it("zoom change: the other quality stands in until the new one is complete — no placeholder; the old quality leaves by budget afterwards", () => {
    const view = grid(4), wide = grid(6);
    const w = world(view, 16 * bytesOf(2) + 36 * bytesOf(1), 2);
    settle(w, "A");
    const first = w.frame("A", view, 1);
    expect(first.filter((x) => x === "A@2").length).toBe(15); // old quality as stand-in, one new chunk baked
    const known = wide.map(([x, y]) => x < 4 && y < 4);
    for (let i = 0; i < 60; i++) { const f = w.frame("A", wide, 1); f.forEach((x, j) => { if (known[j]) expect(x).not.toBe("placeholder"); }); } // only cells never seen before may wait
    expect(w.frame("A", wide, 1).every((x) => x === "A")).toBe(true);
    const w2 = world(view, 20 * bytesOf(1), 2); // tight: the old quality has to go once it is no longer drawn
    settle(w2, "A");
    for (let i = 0; i < 40; i++) expect(w2.frame("A", view, 1)).not.toContain("placeholder");
    expect([...w2.cache.keys()].filter((k) => k.split(",")[2] === "2").length).toBe(1); // 16 x 0.68 MB + one left of 2.7 MB fits 20 x 0.68
  });

  it("map change: every canvas is freed, the cache is empty, and the same keys are baked anew", () => {
    const view = grid(4);
    const w = world(view, 256 * MB, 2);
    settle(w, "A");
    const old = [...w.made];
    w.clear();
    expect(w.cache.size).toBe(0);
    expect(old.every((cv) => cv.width === 0 && cv.height === 0)).toBe(true);
    const before = w.bakes();
    settle(w, "A");
    expect(w.bakes()).toBe(before + 16);
    for (const e of w.cache.values()) expect(old.includes(e.cv!)).toBe(false);
  });

  it("decisions are unchanged while neither limit is reached: same picture in every frame as the count-cap model", () => {
    let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (let run = 0; run < 40; run++) {
      const n = 2 + Math.floor(rnd() * 4), base = grid(n);
      const a = world(base, 1024 * MB, 2), b = legacyWorld(base, 200, 2);
      let dx = 0, dy = 0, sk = "A", q = 2;
      for (let f = 0; f < 150; f++) {
        const r = rnd();
        if (r < 0.15) dx += rnd() < 0.5 ? 1 : -1; else if (r < 0.3) dy += rnd() < 0.5 ? 1 : -1;
        else if (r < 0.34) sk = sk === "A" ? "B" : sk === "B" ? "C" : "A"; else if (r < 0.38) q = q === 2 ? 1 : 2;
        const cells = shift(base, Math.max(-2, Math.min(2, dx)), Math.max(-2, Math.min(2, dy)));
        expect(a.frame(sk, cells, q)).toEqual(b.frame(sk, cells, q));
        expect(a.shownKey()).toBe(b.shownKey());
        expect(a.bakes()).toBe(b.bakes());
      }
      expect(b.cache.size).toBeLessThanOrEqual(200);
      expect([...a.cache.keys()]).toEqual([...b.cache.keys()]); // same entries in the same order
    }
  });
});

describe("emergency path: the browser refuses a new canvas in the middle of a frame", () => {
  /** 36 visible chunks plus `off` chunks seen earlier and now off screen; returns the world and the next view, whose FIRST cell is new. */
  function setup(off: number) {
    const view = grid(6);
    const w = world(view, 1024 * MB, 2);
    const far = Array.from({ length: off }, (_, i) => [100 + i, 0] as [number, number]);
    for (let i = 0; i < off + 2; i++) w.frame("A", far);
    settle(w, "A");
    for (let i = 0; i < 3; i++) w.frame("A");
    const next: [number, number][] = [[-1, 0], ...view]; // the new cell is reached before any chunk of the view is drawn
    return { w, view, next };
  }

  it("frees only chunks off screen: the view not yet drawn in this frame stays, the picture has no hole", () => {
    const { w, next } = setup(50);
    const before = [...w.cache.keys()];
    w.refuseNext();
    const f = w.frame("A", next);
    expect(f[0]).toBe("live"); // the refused chunk: ground painted live
    expect(f.slice(1).every((x) => x === "A")).toBe(true); // every chunk of the view was still there when the loop reached it
    expect(w.refused()).toBe(1);
    expect(w.freed()).toBe(40); // at most 40, all from off screen
    const gone = before.filter((k) => !w.cache.has(k));
    expect(gone).toEqual(before.slice(0, 40)); // the least recently used ones, in order
    expect(gone.every((k) => Number(k.split(",")[0]) >= 100)).toBe(true);
    expect(w.made.filter((cv) => cv.width === 0).length).toBe(40); // freed at once
    for (const e of w.cache.values()) expect(e.cv!.width).toBeGreaterThan(0); // nothing that remains was resized
    expect([...w.cache.keys()].slice(0, 46)).toEqual(before.slice(40)); // order of the rest untouched (10 off screen + 36 view)
    expect(w.bakes()).toBe(50 + 36); // the refused attempt is not a bake
    const again = w.frame("A", next); // next frame: the bake succeeds
    expect(again.every((x) => x === "A")).toBe(true);
    expect(w.bakes()).toBe(50 + 36 + 1);
  });

  it("the same refusal without that protection tears the view (the form before this fix)", () => {
    const { w, next } = setup(0); // nothing off screen: the 36 oldest entries ARE the view
    w.keepNothing();
    w.refuseNext();
    const f = w.frame("A", next);
    expect(f.slice(1).filter((x) => x === "placeholder").length).toBe(36); // the whole view was freed before the loop reached it
  });

  it("after a camera jump a chunk cached long ago and needed later in this same frame is kept", () => {
    const view = grid(6), there = shift(view, 50);
    const w = world(view, 1024 * MB, 2);
    settle(w, "A"); // 36 chunks at home …
    for (let i = 0; i < 40; i++) w.frame("A", there); // … then a long stay elsewhere: home is the oldest part of the cache
    const next: [number, number][] = [[-1, 0], ...view]; // jump home; one new cell first, refused
    w.refuseNext();
    const f = w.frame("A", next);
    expect(f[0]).toBe("live");
    expect(f.slice(1).every((x) => x === "A")).toBe(true); // home was not on screen in the last pass, yet nothing of it was freed
    expect(w.freed()).toBe(36); // the 36 chunks of the place just left
    expect([...w.cache.keys()].every((k) => Number(k.split(",")[0]) < 50)).toBe(true);
    expect(w.bakes()).toBe(72);
  });

  it("with everything in use nothing is freed and nothing is lost", () => {
    const { w, next } = setup(0);
    w.refuseNext();
    const f = w.frame("A", next);
    expect(f[0]).toBe("live");
    expect(f.slice(1).every((x) => x === "A")).toBe(true);
    expect(w.freed()).toBe(0);
    expect(w.cache.size).toBe(36);
    expect(w.made.every((cv) => cv.width > 0)).toBe(true);
  });

  it("a chunk already drawn in this frame is kept as well (refusal at the end of the pass)", () => {
    const { w, view } = setup(10);
    const next: [number, number][] = [...view, [-1, 0]]; // the new cell comes last: the whole view is drawn before the refusal
    w.refuseNext();
    const f = w.frame("A", next);
    expect(f.slice(0, 36).every((x) => x === "A")).toBe(true);
    expect(f[36]).toBe("live");
    expect(w.freed()).toBe(10);
    expect(w.cache.size).toBe(36);
    expect(w.frame("A", view).every((x) => x === "A")).toBe(true); // nothing has to be baked again
    expect(w.bakes()).toBe(10 + 36);
  });

  it("during a season swap the old view and the new chunks kept for the swap both survive a refusal", () => {
    const view = grid(6);
    const w = world(view, 1024 * MB, 2); // budget out of the way: this is about the emergency path alone
    const far = Array.from({ length: 4 }, (_, i) => [100 + i, 0] as [number, number]);
    for (let i = 0; i < 6; i++) w.frame("A", far);
    settle(w, "A");
    for (let i = 0; i < 10; i++) expect(w.frame("B").every((x) => x === "A")).toBe(true); // 10 of 36 new chunks baked
    const newBefore = [...w.cache.values()].filter((e) => e.sk === "B").length;
    expect(newBefore).toBe(10);
    w.refuseNext(3); // three frames in a row without a canvas
    for (let i = 0; i < 3; i++) expect(w.frame("B").every((x) => x === "A")).toBe(true); // whole old view, no placeholder, no live patch
    expect([...w.cache.values()].filter((e) => e.sk === "B").length).toBe(newBefore); // none of the new chunks was given up
    expect([...w.cache.values()].filter((e) => e.sk === "A").length).toBe(36); // the old version of the view is complete
    expect(w.freed()).toBe(4); // only the four chunks off screen
    let swapped = -1;
    for (let i = 0; i < 40 && swapped < 0; i++) { const f = w.frame("B"); expect(f).not.toContain("placeholder"); if (f.every((x) => x === "B")) swapped = i; }
    expect(swapped).toBe(26); // the remaining 26 bakes, then the swap in one frame
    expect(w.bakes()).toBe(4 + 36 + 36); // no chunk was baked twice
  });
});

describe("freeOldest", () => {
  const mk = (n: number) => { const m = new Map<string, Entry>(); for (let i = 0; i < n; i++) m.set(`k${i}`, { ...bakedOf<FakeCanvas, never>({ width: 8, height: 8 }, 0, 0), used: i, sk: "A" }); return m; };
  it("stops at the limit, passes kept entries over, reports each removal once and returns the count", () => {
    const m = mk(10), seen: string[] = [];
    const cvs = [...m.values()].map((e) => e.cv!);
    expect(freeOldest(m, 3, (e) => e.used === 1 || e.used === 2, (k) => seen.push(k))).toBe(3);
    expect(seen).toEqual(["k0", "k3", "k4"]);
    expect([...m.keys()]).toEqual(["k1", "k2", "k5", "k6", "k7", "k8", "k9"]);
    expect(cvs.map((c) => c.width)).toEqual([0, 8, 8, 0, 0, 8, 8, 8, 8, 8]);
    expect(freeOldest(m, 40, () => true)).toBe(0);
    expect(m.size).toBe(7);
    expect(freeOldest(m, 40, () => false)).toBe(7);
    expect(m.size).toBe(0);
  });
});

describe("render.ts wiring of the ground-chunk cache", () => {
  const src = readFileSync(new URL("./render.ts", import.meta.url), "utf8");
  const code = src.split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join("\n");
  it("has no count cap and no plain clear any more", () => {
    expect(code).not.toMatch(/chunkCache\.size\s*>/);
    expect(code).not.toContain("chunkCache.clear(");
    expect(code).not.toContain("CHUNK_CAP");
  });
  it("applies the byte budget once per frame and protects what the frame used", () => {
    expect(code.split("evictToBudget(chunkCache, groundBudget(), (e) => e.used === groundFrame").length - 1).toBe(1);
    expect(code.split("used = groundFrame").length - 1).toBe(2); // drawn chunk; new chunk kept for the swap
    expect(code).toContain("{ ...bakedOf(cv, left, top), used: groundFrame }"); // a fresh bake belongs to its frame
    expect(code).toContain("nextShown(shownSk, sk, missing, vis, SWAP_HOLD_CAP)");
    expect(code).toMatch(/const SWAP_HOLD_CAP = 200;/);
  });
  it("uses 128 MB on touch devices and 256 MB elsewhere", () => {
    expect(code).toContain("let mb = TOUCH ? 128 : 256;");
    expect(code).toContain("groundBudgetBytes = mb * 1024 * 1024");
  });
  it("emergency path: keeps this and the previous pass, counts through the same hook as the budget, and a refused attempt is no bake", () => {
    expect(code).toContain("freeOldest(chunkCache, 40, (_e, k) => { const [ix, iy] = k.split(\",\", 2).map(Number); return groundOnScreen(ix!, iy!); }, groundEvicted);");
    expect(code.split("groundOnScreen(").length - 1).toBe(4); // definition, the choice of the bake, the pass itself, the emergency path: one test for all
    expect(code).toContain("if (next && next.ix === ix && next.iy === iy) { frameBakes++;"); // one bake per frame, the chosen block
    expect(code).toContain("if (!groundOnScreen(ix, iy)) continue;");
    expect(code).toContain("(e) => e.used === groundFrame, groundEvicted);");
    expect(code).not.toContain("chunkCache.keys().next()"); // no removal that ignores what the frame needs
    expect(code.split("chunkCache.delete(").length - 1).toBe(3); // only the three LRU touches (delete + set of the same entry)
    expect(code).toContain('const groundEvicted = (k: string) => { pEvict("ground"); if (groundStat) { groundStat.evicted++; groundStat.gone.add(k); } };');
    expect(code).toContain("if (groundRefused) { groundRefused = false; if (groundStat) groundStat.refused++; }");
    expect(code).toContain("cv.width = cv.height = 0; groundRefused = true;");
  });
  it("frees the canvases when the village list or the map changes", () => {
    expect(code.split("clearBaked(chunkCache)").length - 1).toBe(2);
    expect(code).toMatch(/onGeoChange\(\(\) => \{[^}]*clearBaked\(chunkCache\)/);
  });
});

describe("order of the ground bakes", () => {
  const w = (ix: number, hole: boolean, dist: number): BakeWish => ({ ix, iy: 0, hole, dist });
  const pick = (l: BakeWish[]) => l.reduce<BakeWish | null>(nearerBake, null)?.ix;
  it("bakes the block nearest the middle of the view first", () => {
    expect(pick([w(1, true, 300), w(2, true, 20), w(3, true, 90)])).toBe(2);
  });
  it("fills a gap before it refines a block that already shows a stand-in", () => {
    expect(pick([w(1, false, 0), w(2, true, 500)])).toBe(2);
    expect(pick([w(2, true, 500), w(1, false, 0)])).toBe(2);
  });
  it("keeps the same order for a still camera and has nothing to do without a wish", () => {
    expect(pick([w(1, true, 50), w(2, true, 50)])).toBe(1);
    expect(pick([])).toBeUndefined();
  });
});
