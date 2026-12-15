/**
 * Load capture for the diagnostic benchmark (?perf=1 only; nothing here runs without it).
 *
 * Three independent sources, kept apart in the export because they answer different questions:
 *  - requested / loaded / from cache: the browser's own Resource Timing entries (no request is added to read them);
 *  - assigned / settled: every address given to an image element, with the moment its load or error event fired;
 *  - used: the first time an image element is painted on a canvas (or stands in the document).
 * Pure helpers (classify, summarize, first view) take plain data so they can be tested without a browser.
 */

export type ResKind = "image" | "script" | "style" | "font" | "fetch" | "document" | "other";
export type CacheState = "cache" | "revalidated" | "network" | null;
export type ResRow = {
  url: string; kind: ResKind; initiator: string | null;
  /** ms since navigation start */ start: number; end: number | null; duration: number | null;
  /** bytes over the network incl. headers; null = the browser does not say */ transfer: number | null;
  encoded: number | null; decoded: number | null;
  cache: CacheState; status: number | null; protocol: string | null;
};
/** The fields of a PerformanceResourceTiming entry this module reads; every one may be missing in a browser. */
export type ResEntryLike = {
  name: string; initiatorType?: string; startTime: number; responseEnd?: number; duration?: number;
  transferSize?: number; encodedBodySize?: number; decodedBodySize?: number; deliveryType?: string; responseStatus?: number; nextHopProtocol?: string;
};

const IMAGE_EXT = /\.(webp|png|jpe?g|gif|avif|svg|ico)(\?|#|$)/i;
export function resKind(url: string, initiator: string | undefined): ResKind {
  if (IMAGE_EXT.test(url) || initiator === "img" || initiator === "image") return "image";
  if (/\.(m?js)(\?|#|$)/i.test(url) || initiator === "script") return "script";
  if (/\.css(\?|#|$)/i.test(url)) return "style";
  if (/\.(woff2?|ttf|otf)(\?|#|$)/i.test(url)) return "font";
  if (initiator === "navigation") return "document";
  if (initiator === "fetch" || initiator === "xmlhttprequest") return "fetch";
  return "other";
}
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
/**
 * Where an answer came from, as far as the entry tells:
 *  cache        the browser says so (deliveryType) or nothing crossed the network although a body exists;
 *  revalidated  only headers crossed the network (a 304) and the body came from the cache;
 *  network      the body crossed the network;
 *  null         not recognisable: sizes missing (older Safari) or all zero (another origin without Timing-Allow-Origin).
 */
export function cacheState(e: ResEntryLike): CacheState {
  if (e.deliveryType === "cache") return "cache";
  const t = num(e.transferSize), enc = num(e.encodedBodySize), dec = num(e.decodedBodySize);
  if (t === null) return null;
  const body = Math.max(enc ?? 0, dec ?? 0);
  if (t === 0) return body > 0 ? "cache" : null;
  if (e.responseStatus === 304) return "revalidated";
  if (enc !== null && enc > 0 && t < enc) return "revalidated";
  return "network";
}
export function classifyResource(e: ResEntryLike): ResRow {
  const end = num(e.responseEnd), status = num(e.responseStatus);
  return {
    url: e.name, kind: resKind(e.name, e.initiatorType), initiator: e.initiatorType || null,
    start: e.startTime, end: end !== null && end > 0 ? end : null, duration: num(e.duration),
    transfer: num(e.transferSize), encoded: num(e.encodedBodySize), decoded: num(e.decodedBodySize),
    cache: cacheState(e), status: status !== null && status > 0 ? status : null, protocol: e.nextHopProtocol || null,
  };
}

/** One address given to one image element. `role`: which code asked — "preload" (the start loader of assets.ts, marked
 *  by its caller), "document" (an <img> of the page) or "other" (every other loader: the building loader, which loads
 *  all buildings by itself, and the loaders that fetch a picture when it is first needed — not told apart here). */
export type ImgRow = { url: string; role: string; set: number; done: number | null; ok: boolean | null; drawn: number | null; inDocument: boolean };

const sumOrNull = (a: (number | null)[]) => { let s = 0, any = false; for (const v of a) if (v !== null) { s += v; any = true; } return any ? s : null; };
const stripOrigin = (u: string, origin: string) => (origin && u.startsWith(origin) ? u.slice(origin.length) : u);

export type LoadImages = ReturnType<typeof summarizeImages>;
/** The image part of the export. Counts that a browser cannot give are null, never 0. */
export function summarizeImages(res: ResRow[], imgs: ImgRow[], origin = "") {
  const ir = res.filter((r) => r.kind === "image");
  const by = (c: CacheState) => ir.filter((r) => r.cache === c).length;
  const known = ir.filter((r) => r.cache !== null).length;
  const sizes = ir.some((r) => r.transfer !== null);
  const statusKnown = ir.some((r) => r.status !== null);
  const urls = new Map<string, ImgRow[]>();
  for (const i of imgs) { const a = urls.get(i.url); if (a) a.push(i); else urls.set(i.url, [i]); }
  const settledUrls = [...urls.values()];
  const failed = imgs.filter((i) => i.ok === false);
  return {
    requests: {
      /** entries the browser recorded for images (one per network or cache lookup) */ total: ir.length,
      finished: ir.filter((r) => r.end !== null).length,
      fromCache: known ? by("cache") : null, revalidated: known ? by("revalidated") : null, fromNetwork: known ? by("network") : null,
      cacheUnknown: ir.length - known,
      httpErrors: statusKnown ? ir.filter((r) => r.status !== null && r.status >= 400).length : null,
      transferBytes: sizes ? sumOrNull(ir.map((r) => r.transfer)) : null,
      encodedBytes: sizes ? sumOrNull(ir.map((r) => r.encoded)) : null,
      decodedBytes: sizes ? sumOrNull(ir.map((r) => r.decoded)) : null,
      firstStart: ir.length ? Math.min(...ir.map((r) => r.start)) : null,
      lastEnd: ir.some((r) => r.end !== null) ? Math.max(...ir.map((r) => r.end ?? 0)) : null,
    },
    elements: {
      /** addresses given to image elements (the same file can be assigned several times) */ assignments: imgs.length,
      distinctUrls: urls.size,
      loaded: settledUrls.filter((a) => a.some((i) => i.ok === true)).length,
      failed: settledUrls.filter((a) => a.every((i) => i.ok === false)).length,
      pending: settledUrls.filter((a) => a.every((i) => i.ok === null)).length,
      /** painted on a canvas at least once, or standing in the document */ used: settledUrls.filter((a) => a.some((i) => i.drawn !== null || i.inDocument)).length,
      byRole: Object.fromEntries([...new Set(imgs.map((i) => i.role))].sort().map((role) => {
        const mine = settledUrls.filter((a) => a.some((i) => i.role === role)); // an address asked for by two loaders counts under both
        return [role, { distinctUrls: mine.length, loaded: mine.filter((a) => a.some((i) => i.ok === true)).length, used: mine.filter((a) => a.some((i) => i.drawn !== null || i.inDocument)).length }];
      })),
      failedUrls: [...new Set(failed.map((i) => stripOrigin(i.url, origin)))].slice(0, 50),
    },
  };
}

/** Requests over time: how many image requests started and finished in each slice (default 500 ms). */
export function requestTimeline(res: ResRow[], sliceMs = 500) {
  const ir = res.filter((r) => r.kind === "image");
  if (!ir.length) return { sliceMs, slices: [] as { t: number; started: number; finished: number; transferBytes: number | null }[] };
  const last = Math.max(...ir.map((r) => r.end ?? r.start)), n = Math.floor(last / sliceMs) + 1;
  const slices = Array.from({ length: n }, (_, i) => ({ t: i * sliceMs, started: 0, finished: 0, transferBytes: null as number | null }));
  for (const r of ir) {
    slices[Math.floor(r.start / sliceMs)]!.started++;
    if (r.end !== null) { const s = slices[Math.floor(r.end / sliceMs)]!; s.finished++; if (r.transfer !== null) s.transferBytes = (s.transferBytes ?? 0) + r.transfer; }
  }
  return { sliceMs, slices: slices.filter((s) => s.started || s.finished) };
}

/** Per-frame counters that say "this frame still baked or missed a picture of the view" (all exist in render.ts). */
export const WAIT_KEYS = ["flat.chunksStale", "flat.bakeCount", "cache.ground.miss", "cache.ovTown.miss"] as const;
export type FrameLike = { t: number; counts: Record<string, number> };
/** Moment of the last frame from index `from` on that still baked or missed something; null when none did. */
export function lastWaitFrame(frames: FrameLike[], from = 0, keys: readonly string[] = WAIT_KEYS): number | null {
  for (let i = frames.length - 1; i >= from; i--) { const c = frames[i]!.counts; for (const k of keys) if ((c[k] ?? 0) > 0) return frames[i]!.t; }
  return null;
}
export type FirstView = ReturnType<typeof firstView>;
/**
 * The first view, from what was really painted while the camera stood still after the page opened:
 *  usedImages          distinct pictures painted on a canvas up to `endAt` (the pictures this view needed);
 *  imagesLoadedAt      when the last of them had finished loading;
 *  imagesDisplayedAt   when the last of them was painted for the first time;
 *  lastBakeAt          the last frame that still baked or missed a chunk of the view;
 *  completeAt          the later of the three (never before the first frame that had the map data).
 * `settled` false = the observation ended at its time limit while pictures were still arriving: every moment is then
 * only a lower bound. Nothing here is a guess — a value that cannot be told is null.
 */
export function firstView(imgs: ImgRow[], frames: FrameLike[], mapDataAt: number | null, endAt: number, settled: boolean, origin = "") {
  const firstFrameAt = frames.length ? frames[0]!.t : null;
  const from = mapDataAt === null ? -1 : frames.findIndex((f) => f.t >= mapDataAt);
  const withMap = from >= 0 ? frames[from]!.t : null;
  const used = new Map<string, { loaded: number | null; drawn: number }>();
  for (const i of imgs) {
    if (i.drawn === null || i.drawn > endAt) continue;
    const u = used.get(i.url);
    if (!u || i.drawn < u.drawn) used.set(i.url, { loaded: i.done, drawn: i.drawn });
  }
  const rows = [...used.entries()].map(([url, v]) => ({ url: stripOrigin(url, origin), loadedAt: v.loaded, drawnAt: v.drawn })).sort((a, b) => a.drawnAt - b.drawnAt);
  const loadedAt = rows.length && rows.every((r) => r.loadedAt !== null) ? Math.max(...rows.map((r) => r.loadedAt!)) : null;
  const displayedAt = rows.length ? Math.max(...rows.map((r) => r.drawnAt)) : null;
  const lastBakeAt = from >= 0 ? lastWaitFrame(frames.filter((f) => f.t <= endAt), from) : null;
  const parts = [displayedAt, lastBakeAt, withMap].filter((v): v is number => v !== null);
  return {
    firstFrameAt, mapDataAt, firstFrameWithMapAt: withMap,
    usedImages: rows.length, imagesLoadedAt: loadedAt, imagesDisplayedAt: displayedAt, lastBakeAt,
    completeAt: withMap !== null && displayedAt !== null ? Math.max(...parts) : null,
    settled, observedUntil: endAt, images: rows,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Browser side
// ---------------------------------------------------------------------------------------------------------------

type Capture = {
  initAt: number;
  resources: () => ResRow[];
  images: () => ImgRow[];
  /** number of image elements still waiting for their load or error event */ pending: () => number;
  /** moment of the last image load/error event or new image request entry, ms since navigation start */ lastActivity: () => number;
  role: (name: string | null) => void;
  /** moment an image element was last painted for the first time; null before the first */ lastFirstDraw: () => number | null;
  /** inlined pictures (data: addresses) painted so far — they are no requests and appear nowhere else */ inlineDrawn: () => number;
  drawHook: (on: boolean) => void; drawHookOn: () => boolean;
  bufferFull: () => boolean; observer: boolean;
};
let cap: Capture | null = null;
export const loadCapture = () => cap;
/** Marks the image elements created while the caller's loader runs (LoadingScreen around startCoreLoad); no-op without the capture. */
export function pImgRole(name: string | null) { cap?.role(name); }

/** Installs the capture. Called once by perf-probe.ts while the page's script is being evaluated — before the first
 *  render, so before any preload starts. Everything the browser loaded earlier comes from its buffered entries. */
export function installLoadCapture(withDrawHook = true): Capture | null {
  if (cap || typeof window === "undefined" || typeof performance === "undefined") return cap;
  const now = () => performance.now();
  const initAt = now();
  const res = new Map<string, ResRow>(); // key: address + start, so an entry delivered twice counts once
  let last = initAt, full = false, observer = false;
  const take = (list: PerformanceEntry[]) => { for (const e of list) { const r = classifyResource(e as unknown as ResEntryLike); res.set(`${r.url}|${r.start}`, r); if (r.kind === "image") last = now(); } };
  try {
    // 250 entries is the default; a cold start loads more than twice as many pictures
    performance.setResourceTimingBufferSize?.(4000);
    performance.addEventListener?.("resourcetimingbufferfull", () => { full = true; });
  } catch { /* ignore */ }
  try {
    if (typeof PerformanceObserver !== "undefined") {
      new PerformanceObserver((l) => take(l.getEntries())).observe({ type: "resource", buffered: true });
      observer = true;
    }
  } catch { /* older engines: fall back to reading the buffer */ }
  const readBuffer = () => { try { take(performance.getEntriesByType("resource")); } catch { /* ignore */ } };
  readBuffer();

  const rows: ImgRow[] = [];
  const cur = new WeakMap<HTMLImageElement, ImgRow>();
  const settleOf = new WeakMap<ImgRow, (ok: boolean) => void>();
  let role: string | null = null, pending = 0;
  const track = (im: HTMLImageElement, as: string) => {
    let url = ""; try { url = im.currentSrc || im.src; } catch { /* ignore */ }
    if (!url || url.startsWith("data:") || url.startsWith("blob:")) return;
    const prev = cur.get(im); if (prev && prev.url === url && prev.ok === null) return;
    const row: ImgRow = { url, role: as, set: now(), done: null, ok: null, drawn: null, inDocument: false };
    rows.push(row); cur.set(im, row);
    const settle = (ok: boolean) => { if (row.ok !== null) return; row.ok = ok; row.done = now(); pending--; last = row.done; };
    if (im.complete && im.naturalWidth) { row.ok = true; row.done = row.set; return; } // already there (memory cache or a server-rendered <img>)
    pending++; settleOf.set(row, settle);
    im.addEventListener("load", () => settle(true), { once: true });
    im.addEventListener("error", () => settle(false), { once: true });
  };
  try {
    const P = HTMLImageElement.prototype, d = Object.getOwnPropertyDescriptor(P, "src");
    if (d?.set && d.get) {
      const set = d.set;
      Object.defineProperty(P, "src", { configurable: true, enumerable: d.enumerable ?? true, get: d.get, set(this: HTMLImageElement, v: string) { set.call(this, v); try { track(this, role ?? (this.isConnected ? "document" : "other")); } catch { /* never break the page */ } } });
    }
    const sa = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (this: Element, n: string, v: string) { sa.call(this, n, v); if (n === "src" && this instanceof HTMLImageElement) { try { track(this, role ?? "document"); } catch { /* ignore */ } } };
  } catch { /* ignore */ }
  const scanDocument = () => { try { for (const im of Array.from(document.images)) { if (!cur.has(im)) track(im, "document"); const r = cur.get(im); if (r && im.isConnected) r.inDocument = true; } } catch { /* ignore */ } };

  // first paint of each image element — installed only for the load phase of the combined benchmark and taken out
  // again before any frame is measured, so the render scenarios run on the untouched canvas functions
  type Ctx = { drawImage: (...a: unknown[]) => unknown; createPattern: (...a: unknown[]) => unknown };
  const seen = new WeakSet<object>();
  let lastDraw: number | null = null, inlineDrawn = 0;
  const note = (im: unknown) => { if (im instanceof HTMLImageElement && !seen.has(im)) { if (!(im.complete && im.naturalWidth)) return; seen.add(im); lastDraw = now();
    let r = cur.get(im); if (!r) { track(im, "other"); r = cur.get(im); }
    if (!r) { inlineDrawn++; return; } // a picture inlined in the script (data: address): painted, but never a request
    // complete and painted before its load event was delivered: it counts as loaded from this moment
    if (r.ok === null) settleOf.get(r)?.(true);
    if (r.drawn === null) r.drawn = lastDraw;
  } };
  const protos: Ctx[] = [];
  if (typeof CanvasRenderingContext2D !== "undefined") protos.push(CanvasRenderingContext2D.prototype as unknown as Ctx);
  if (typeof OffscreenCanvasRenderingContext2D !== "undefined") protos.push(OffscreenCanvasRenderingContext2D.prototype as unknown as Ctx);
  const orig = protos.map((p) => ({ drawImage: p.drawImage, createPattern: p.createPattern }));
  let hooked = false;
  const drawHook = (on: boolean) => {
    if (on === hooked) return;
    hooked = on;
    protos.forEach((p, i) => {
      const o = orig[i]!;
      if (on) {
        p.drawImage = function (this: unknown, ...a: unknown[]) { note(a[0]); return o.drawImage.apply(this, a); };
        p.createPattern = function (this: unknown, ...a: unknown[]) { note(a[0]); return o.createPattern.apply(this, a); };
      } else { p.drawImage = o.drawImage; p.createPattern = o.createPattern; }
    });
  };

  if (withDrawHook) drawHook(true);
  cap = {
    initAt,
    resources: () => { if (!observer) readBuffer(); return [...res.values()].sort((a, b) => a.start - b.start); },
    images: () => { scanDocument(); return rows; },
    pending: () => pending,
    lastActivity: () => last,
    role: (name) => { role = name; },
    lastFirstDraw: () => lastDraw, inlineDrawn: () => inlineDrawn,
    drawHook, drawHookOn: () => hooked,
    bufferFull: () => full, observer,
  };
  return cap;
}
