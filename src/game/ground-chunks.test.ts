import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bakedBytes, bakedOf, clearBaked, evictToBudget, type Baked } from "./baked-image";
import { chunkKey, nextShown, pickChunk } from "./ground-chunks";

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
  let shown = "", frameNo = 0, bakes = 0;
  const has = (k: string) => cache.has(k);
  const touch = (k: string) => { const v = cache.get(k)!; cache.delete(k); cache.set(k, v); v.used = frameNo; return v; };
  /** One frame: returns what each visible chunk showed ("placeholder" if nothing). */
  function frame(sk: string, cells = view, quality = q): string[] {
    let baked = 0, missing = 0; frameNo++;
    const out: string[] = [];
    for (const [ix, iy] of cells) {
      const cur = chunkKey(ix, iy, quality, sk);
      if (!cache.has(cur)) {
        if (baked < 1) { baked++; bakes++; const cv = { width: SIZE[quality]![0], height: SIZE[quality]![1] }; made.push(cv); cache.set(cur, { ...bakedOf<FakeCanvas, never>(cv, 0, 0), used: frameNo, sk }); }
        if (!cache.has(cur)) missing++;
      } else if (shown !== sk) touch(cur);
      const pick = pickChunk(has, ix, iy, quality, sk, shown);
      if (pick) out.push(touch(pick[0]).sk + (pick[1] === quality ? "" : `@${pick[1]}`)); else out.push("placeholder");
    }
    shown = nextShown(shown, sk, missing, cells.length, HOLD);
    evictToBudget(cache, budget, (e) => e.used === frameNo);
    return out;
  }
  const bytes = () => { let b = 0; for (const e of cache.values()) b += bakedBytes(e); return b; };
  return { frame, cache, made, bytes, bakes: () => bakes, shownKey: () => shown, clear: () => clearBaked(cache) };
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
  it("frees the canvases when the village list or the map changes", () => {
    expect(code.split("clearBaked(chunkCache)").length - 1).toBe(2);
    expect(code).toMatch(/onGeoChange\(\(\) => \{[^}]*clearBaked\(chunkCache\)/);
  });
});
