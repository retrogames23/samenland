import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  bakedOf,
  bakedBytes,
  bakedBuffers,
  bakedSource,
  freeCanvas,
  releaseBaked,
  snapshotBaked,
  type Baked,
} from "./baked-image";

// Stand-ins for the two browser objects: a canvas is its size, a bitmap can be closed. The rules under test never draw.
type Cv = { width: number; height: number; name: string };
type Bm = { close(): void; closed: number; of: string };
const canvas = (w: number, h: number, name = "c"): Cv => ({ width: w, height: h, name });
const bitmap = (of: string): Bm => ({
  closed: 0,
  of,
  close() {
    this.closed++;
  },
});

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

describe("render.ts uses these rules for both baked caches", () => {
  const src = readFileSync(join(process.cwd(), "src/game/render.ts"), "utf8");
  it("no bitmap is made or closed outside baked-image.ts", () => {
    expect(src.match(/createImageBitmap\(/g)).toBeNull();
    expect(src.match(/\.bm\??\.close\(/g)).toBeNull();
    expect(src.match(/snapshotBaked\(/g)?.length).toBe(2); // flat chunks, outskirt chunks
  });
  it("the flat budget counts one buffer per chunk and keeps the number of chunks it held before", () => {
    expect(src).toMatch(
      /const heldBytes = \(e: FlatChunk\) => \(e\.pic \? bakedBufferBytes\(e\.pic\) : 0\);/,
    );
    expect(src).toMatch(/return \(mb \* 1024 \* 1024\) \/ FLAT_BUFFERS_WAS;/);
  });
});
