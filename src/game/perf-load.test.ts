// The load capture of the diagnostic benchmark: what a request entry is classified as, what the browser's silence
// means (null, never 0), and how the first view is read from what was painted.
import { describe, expect, it } from "vitest";
import { cacheState, classifyResource, firstView, lastWaitFrame, requestTimeline, resKind, summarizeImages, type ImgRow, type ResRow } from "./perf-load";

const img = (o: Partial<ImgRow> & { url: string }): ImgRow => ({ role: "other", set: 0, done: null, ok: null, drawn: null, inDocument: false, ...o });
const res = (o: Partial<ResRow> & { url: string }): ResRow => ({ kind: "image", initiator: "img", start: 0, end: 10, duration: 10, transfer: null, encoded: null, decoded: null, cache: null, status: null, protocol: null, ...o });

describe("request entries", () => {
  it("tells pictures from scripts, styles, fonts and data requests", () => {
    expect(resKind("https://x/assets/hut-abc.webp", "img")).toBe("image");
    expect(resKind("https://x/assets/tex.jpg?r=1", "other")).toBe("image");
    expect(resKind("https://x/pic", "img")).toBe("image");
    expect(resKind("https://x/assets/routes-abc.js", "script")).toBe("script");
    expect(resKind("https://x/assets/index.css", "link")).toBe("style");
    expect(resKind("https://fonts.gstatic.com/f.woff2", "css")).toBe("font");
    expect(resKind("https://x/rest/v1/seeds", "fetch")).toBe("fetch");
  });
  it("network: the body crossed the network", () => {
    expect(cacheState({ name: "a", startTime: 0, transferSize: 5300, encodedBodySize: 5000, decodedBodySize: 5000 })).toBe("network");
  });
  it("cache: nothing crossed the network although a body exists, or the browser says so", () => {
    expect(cacheState({ name: "a", startTime: 0, transferSize: 0, encodedBodySize: 5000, decodedBodySize: 5000 })).toBe("cache");
    expect(cacheState({ name: "a", startTime: 0, deliveryType: "cache" })).toBe("cache");
  });
  it("revalidated: only headers crossed the network", () => {
    expect(cacheState({ name: "a", startTime: 0, transferSize: 300, encodedBodySize: 5000, decodedBodySize: 5000 })).toBe("revalidated");
    expect(cacheState({ name: "a", startTime: 0, transferSize: 300, encodedBodySize: 0, decodedBodySize: 0, responseStatus: 304 })).toBe("revalidated");
  });
  it("unknown stays null: no sizes at all (older Safari) or all zero (foreign origin without permission)", () => {
    expect(cacheState({ name: "a", startTime: 0 })).toBeNull();
    expect(cacheState({ name: "a", startTime: 0, transferSize: 0, encodedBodySize: 0, decodedBodySize: 0 })).toBeNull();
  });
  it("missing timing and sizes become null, never 0", () => {
    const r = classifyResource({ name: "https://x/a.webp", startTime: 12 });
    expect(r).toMatchObject({ kind: "image", start: 12, end: null, duration: null, transfer: null, encoded: null, decoded: null, cache: null, status: null, protocol: null });
    // a request still under way reports responseEnd 0; a blocked status reports 0
    expect(classifyResource({ name: "https://x/a.webp", startTime: 12, responseEnd: 0, responseStatus: 0 })).toMatchObject({ end: null, status: null });
    expect(classifyResource({ name: "https://x/a.webp", startTime: 12, responseEnd: 40, transferSize: 0, encodedBodySize: 0, decodedBodySize: 0, responseStatus: 200 })).toMatchObject({ end: 40, transfer: 0, cache: null, status: 200 });
  });
});

describe("the image summary", () => {
  const rows = [
    res({ url: "o/a.webp", start: 100, end: 300, transfer: 1300, encoded: 1000, decoded: 1000, cache: "network", status: 200 }),
    res({ url: "o/b.webp", start: 120, end: 130, transfer: 0, encoded: 2000, decoded: 2000, cache: "cache", status: 200 }),
    res({ url: "o/c.webp", start: 600, end: 900, transfer: 300, encoded: 3000, decoded: 3000, cache: "revalidated", status: 304 }),
    res({ url: "o/d.webp", start: 700, end: 800, transfer: 400, encoded: 0, decoded: 0, cache: "network", status: 404 }),
    res({ url: "o/app.js", kind: "script", start: 5, end: 90, transfer: 9000, cache: "network" }),
  ];
  const els = [
    img({ url: "o/a.webp", role: "preload", set: 90, done: 300, ok: true, drawn: 400 }),
    img({ url: "o/b.webp", role: "preload", set: 90, done: 130, ok: true }),
    img({ url: "o/c.webp", set: 590, done: 900, ok: true, drawn: 950 }),
    img({ url: "o/d.webp", set: 690, done: 800, ok: false }),
    img({ url: "o/d.webp?r=1", set: 4800 }),
    img({ url: "o/e.webp", role: "document", set: 1, done: 1, ok: true, inDocument: true }),
  ];
  it("counts requested, from cache, revalidated, from the network and failed apart", () => {
    const s = summarizeImages(rows, els, "o");
    expect(s.requests).toMatchObject({ total: 4, finished: 4, fromCache: 1, revalidated: 1, fromNetwork: 2, cacheUnknown: 0, httpErrors: 1, transferBytes: 2000, encodedBytes: 6000, firstStart: 100, lastEnd: 900 });
    expect(s.elements).toMatchObject({ assignments: 6, distinctUrls: 6, loaded: 4, failed: 1, pending: 1, used: 3 });
    expect(s.elements.failedUrls).toEqual(["/d.webp"]);
    expect(s.elements.byRole).toEqual({ document: { distinctUrls: 1, loaded: 1, used: 1 }, other: { distinctUrls: 3, loaded: 1, used: 1 }, preload: { distinctUrls: 2, loaded: 2, used: 1 } });
    // an address two loaders asked for counts under both roles
    const both = summarizeImages(rows, [...els, img({ url: "o/a.webp", role: "other", set: 95, done: 300, ok: true })], "o");
    expect(both.elements.byRole["other"]).toEqual({ distinctUrls: 4, loaded: 2, used: 2 });
    expect(both.elements.distinctUrls).toBe(6);
  });
  it("loaded is not used: a preloaded picture that was never painted counts as loaded only", () => {
    const s = summarizeImages(rows, els);
    expect(s.elements.byRole["preload"]).toEqual({ distinctUrls: 2, loaded: 2, used: 1 });
  });
  it("a browser without sizes gives null for bytes and cache counts, not 0", () => {
    const bare = [res({ url: "a.webp" }), res({ url: "b.webp" })];
    const s = summarizeImages(bare, []);
    expect(s.requests).toMatchObject({ total: 2, fromCache: null, revalidated: null, fromNetwork: null, cacheUnknown: 2, httpErrors: null, transferBytes: null, encodedBytes: null, decodedBytes: null });
  });
  it("no image request at all: moments are null", () => {
    expect(summarizeImages([], []).requests).toMatchObject({ total: 0, firstStart: null, lastEnd: null, transferBytes: null });
  });
  it("the timeline sorts image requests into slices and leaves bytes null where the browser gives none", () => {
    expect(requestTimeline(rows).slices).toEqual([
      { t: 0, started: 2, finished: 2, transferBytes: 1300 },
      { t: 500, started: 2, finished: 2, transferBytes: 700 },
    ]);
    expect(requestTimeline([res({ url: "a.webp", start: 10, end: 20 })]).slices).toEqual([{ t: 0, started: 1, finished: 1, transferBytes: null }]);
    expect(requestTimeline([]).slices).toEqual([]);
  });
});

describe("the first view", () => {
  const frames = [
    { t: 1000, counts: {} },                                   // empty map, before the data
    { t: 2000, counts: { "cache.ground.miss": 3 } },
    { t: 2100, counts: { "flat.chunksStale": 1, "flat.bakeCount": 1 } },
    { t: 2200, counts: { tiles: 900 } },
    { t: 5000, counts: { "flat.bakeCount": 1 } },              // a late picture made a chunk bake again
    { t: 5100, counts: {} },
  ];
  const els = [
    img({ url: "o/tex.jpg", set: 900, done: 1500, ok: true, drawn: 2000 }),
    img({ url: "o/hut.webp", set: 950, done: 4900, ok: true, drawn: 5000 }),
    img({ url: "o/never.webp", set: 950, done: 1200, ok: true }),
    img({ url: "o/later.webp", set: 950, done: 1300, ok: true, drawn: 9000 }),   // painted in a later scene
  ];
  it("is complete when the last needed picture was painted and the last chunk baked — not at the load event", () => {
    const v = firstView(els, frames, 1800, 7200, true, "o");
    expect(v).toMatchObject({ firstFrameAt: 1000, mapDataAt: 1800, firstFrameWithMapAt: 2000, usedImages: 2, imagesLoadedAt: 4900, imagesDisplayedAt: 5000, lastBakeAt: 5000, completeAt: 5000, settled: true, observedUntil: 7200 });
    expect(v.images).toEqual([{ url: "/tex.jpg", loadedAt: 1500, drawnAt: 2000 }, { url: "/hut.webp", loadedAt: 4900, drawnAt: 5000 }]);
  });
  it("a picture that was loaded but never painted is not part of the view", () => {
    expect(firstView(els, frames, 1800, 7200, true).images.map((i) => i.url)).not.toContain("o/never.webp");
  });
  it("a bake after the last picture moves the end", () => {
    const more = [...frames, { t: 6000, counts: { "cache.ovTown.miss": 1 } }];
    expect(firstView(els, more, 1800, 7200, true).completeAt).toBe(6000);
  });
  it("without the moment of the map data there is no end, and nothing is made up", () => {
    expect(firstView(els, frames, null, 7200, true)).toMatchObject({ mapDataAt: null, firstFrameWithMapAt: null, lastBakeAt: null, completeAt: null, usedImages: 2 });
  });
  it("without any painted picture or frame every moment is null", () => {
    expect(firstView([], [], 1800, 7200, false)).toMatchObject({ firstFrameAt: null, firstFrameWithMapAt: null, usedImages: 0, imagesLoadedAt: null, imagesDisplayedAt: null, completeAt: null, settled: false });
  });
  it("the last waiting frame is found from a start index on", () => {
    expect(lastWaitFrame(frames)).toBe(5000);
    expect(lastWaitFrame(frames.slice(0, 4))).toBe(2100);
    expect(lastWaitFrame(frames, 5)).toBeNull();
    expect(lastWaitFrame([])).toBeNull();
  });
});
