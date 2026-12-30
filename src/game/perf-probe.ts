/**
 * Diagnostic-only performance probe. Inactive unless the URL carries ?perf=1 (any build, any realm).
 * When off every call returns after one boolean check, so the picture and game logic never change.
 *
 * Timing: nested spans keep a stack; each span records inclusive time (whole span) and exclusive
 * time (inclusive minus its child spans), so nested functions are never counted twice.
 * Memory: canvases / OffscreenCanvases / ImageBitmaps are tracked through weak references from the
 * moment the probe switches on; bytes are an *estimate* (w × h × 4, uncompressed RGBA) and are
 * reported separately from the real JS heap (performance.memory, Chromium only).
 *
 * ?perf=1&bench=1 is the combined run for a real phone (perf-bench.ts): load capture (perf-load.ts) → first view →
 * four zoom scenes → mid profile → one JSON report with buttons to share or download it. docs/perf/kombinierter-benchmark.md.
 */
import { BENCH_SCENES as SCENES, exportPlan, runCombined, type BenchHost, type BenchReport, type MemRow } from "./perf-bench";
import { installLoadCapture } from "./perf-load";
export { pImgRole } from "./perf-load";
type SpanAgg = { incl: number; excl: number; calls: number };
type FrameRow = { t: number; interval: number; draw: number; spans: Record<string, [number, number]>; counts: Record<string, number> };

// ?perf=1&perfclock=2026-11-10T11:00:00Z shifts the page clock to a fixed start moment (diagnostic URL only,
// local to this tab, nothing stored) so a real phone measures the same time of day as the Playwright benchmark.
(() => {
  try {
    if (typeof location === "undefined") return;
    const q = new URLSearchParams(location.search), v = q.get("perfclock");
    if (q.get("perf") !== "1" || !v) return;
    const T0 = Date.parse(v); if (!Number.isFinite(T0)) return;
    const D = Date, off = T0 - D.now();
    class FD extends D { constructor(...a: []) { if (a.length) super(...(a as [])); else super(D.now() + off); } static override now() { return D.now() + off; } }
    (globalThis as unknown as { Date: DateConstructor }).Date = FD as unknown as DateConstructor;
  } catch { /* ignore */ }
})();
const on: boolean = (() => {
  try { return typeof location !== "undefined" && new URLSearchParams(location.search).get("perf") === "1"; } catch { return false; }
})();
export const perfOn = () => on;
/** ?perf=1&perfdetail=1: additional fine spans inside the depth/flat passes, structureAt call attribution
 *  and canvas draw-op counting. Kept separate so the coarse audit-1 spans stay comparable without this overhead. */
// ?bench=mid also needs the fine spans (flat.structureAt, flat.check, p2.*, folk.poses, setup.*)
const fineBase: boolean = on && (() => { try { const q = new URLSearchParams(location.search); return q.get("perfdetail") === "1" || q.get("bench") === "mid"; } catch { return false; } })();
// the combined run switches the fine spans on for its mid profile only, so its four zoom scenes stay comparable
let fine = fineBase;
export const perfFine = () => fine;
/** The combined run: ?perf=1&bench=1. */
const combined: boolean = on && (() => { try { return new URLSearchParams(location.search).get("bench") === "1"; } catch { return false; } })();
/** ?perf=0 keeps the probe off but still exposes the benchmark camera hook, so overhead can be compared at the same scene. */
export const perfCamOn = (): boolean => { try { return on || (typeof location !== "undefined" && new URLSearchParams(location.search).get("perf") === "0"); } catch { return false; } };

const now = () => performance.now();
// span stack
const sName: string[] = [], sT0: number[] = [], sChild: number[] = [];
let frameSpans: Record<string, [number, number]> = {};
let frameCounts: Record<string, number> = {};
const totals = new Map<string, SpanAgg>();
const countTotals = new Map<string, number>();
const evictions = new Map<string, number>();
const frames: FrameRow[] = [];
const MAX_FRAMES = 20000;
let lastFrame = -1;
let scenario = "";

// current attribution area = innermost open span (structureAt calls and draw ops are booked there)
let area = "-";
export function pBegin(name: string) {
  if (!on) return;
  sName.push(name); sT0.push(now()); sChild.push(0); area = name;
}
/** fine-only span pair (perfdetail=1); no-ops otherwise */
export function pFB(name: string) { if (fine) pBegin(name); }
export function pFE() { if (fine) pEnd(); }
/** structureAt call (miss = computed, not served from the per-tick cache), booked to the current area */
export function pSA(miss: boolean) {
  if (!fine) return;
  frameCounts["sa." + area] = (frameCounts["sa." + area] ?? 0) + 1; countTotals.set("sa." + area, (countTotals.get("sa." + area) ?? 0) + 1);
  if (miss) { frameCounts["saMiss." + area] = (frameCounts["saMiss." + area] ?? 0) + 1; countTotals.set("saMiss." + area, (countTotals.get("saMiss." + area) ?? 0) + 1); }
}
// canvas draw-op counter (drawImage/fill/stroke/fillRect/fillText on 2D contexts), booked to the current area
let ops = 0;
export const pOps = () => ops;
const OPS = ["drawImage", "fill", "stroke", "fillRect", "fillText", "strokeRect"];
let opsOrig: Record<string, (...a: unknown[]) => unknown> | null = null;
function opsHook(want: boolean) {
  if (typeof CanvasRenderingContext2D === "undefined" || want === !!opsOrig) return;
  const P = CanvasRenderingContext2D.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
  if (!want) { for (const m of OPS) P[m] = opsOrig![m]!; opsOrig = null; return; }
  opsOrig = {};
  for (const m of OPS) {
    const f = P[m]!; opsOrig[m] = f;
    P[m] = function (this: unknown, ...a: unknown[]) { ops++; const k = "ops." + area; frameCounts[k] = (frameCounts[k] ?? 0) + 1; countTotals.set(k, (countTotals.get(k) ?? 0) + 1); return f.apply(this, a); };
  }
}
if (fine) opsHook(true);
// Combined run: watch requests and image elements from the moment this script is evaluated — before the first render,
// so before any loader starts. Installed after the draw-call counter above, so taking the paint watcher out again
// (before the first measured frame) gives back exactly what was there.
const loadCap = combined && typeof window !== "undefined" ? (() => { try { return installLoadCapture(); } catch { return null; } })() : null;
/** Named moments of the page (loading screen gone, map data there …), first occurrence only; no-op without ?perf=1. */
const marks: Record<string, { t: number; detail?: unknown }> = {};
export function pMark(name: string, detail?: unknown) {
  if (!on || marks[name]) return;
  marks[name] = detail === undefined ? { t: now() } : { t: now(), detail };
}
export function pEnd() {
  if (!on || !sName.length) return;
  const name = sName.pop()!, t0 = sT0.pop()!, child = sChild.pop()!;
  const incl = now() - t0, excl = incl - child;
  if (sChild.length) sChild[sChild.length - 1]! += incl;
  area = sName.length ? sName[sName.length - 1]! : "-";
  const f = frameSpans[name] ?? (frameSpans[name] = [0, 0]); f[0] += incl; f[1] += excl;
  const a = totals.get(name) ?? { incl: 0, excl: 0, calls: 0 }; a.incl += incl; a.excl += excl; a.calls++; totals.set(name, a);
}
export function pCount(name: string, n = 1) {
  if (!on) return;
  frameCounts[name] = (frameCounts[name] ?? 0) + n;
  countTotals.set(name, (countTotals.get(name) ?? 0) + n);
}
export function pEvict(cache: string, n = 1) {
  if (!on) return;
  evictions.set(cache, (evictions.get(cache) ?? 0) + n);
}
/** Called once per animation frame by the render loop with the measured draw() duration. */
export function pFrame(drawMs: number) {
  if (!on) return;
  sName.length = 0; sT0.length = 0; sChild.length = 0; // a thrown frame must never unbalance the next one
  const t = now(), interval = lastFrame < 0 ? 0 : t - lastFrame; lastFrame = t;
  if (frames.length < MAX_FRAMES) frames.push({ t, interval, draw: drawMs, spans: frameSpans, counts: frameCounts });
  frameSpans = {}; frameCounts = {};
}

// ---- cache size reporters (registered by render.ts) ----
type CacheInfo = { entries: number; bytes: number };
const caches = new Map<string, () => CacheInfo>();
export function pCache(name: string, fn: () => CacheInfo) { if (on) caches.set(name, fn); }
export const canvasBytes = (cv: { width: number; height: number } | null | undefined) => (cv ? cv.width * cv.height * 4 : 0);

// ---- graphics object census ----
type Tracked = { ref: WeakRef<object>; kind: "canvas" | "offscreen" | "bitmap"; born: number };
const tracked: Tracked[] = [];
let created = { canvas: 0, offscreen: 0, bitmap: 0 };
let bitmapsClosed = 0;
if (on && typeof window !== "undefined" && typeof WeakRef !== "undefined") {
  const ce = document.createElement.bind(document);
  document.createElement = ((tag: string, o?: ElementCreationOptions) => {
    const el = ce(tag, o);
    if (tag.toLowerCase() === "canvas") { created.canvas++; tracked.push({ ref: new WeakRef(el), kind: "canvas", born: now() }); }
    return el;
  }) as typeof document.createElement;
  if (typeof OffscreenCanvas !== "undefined") {
    const OC = OffscreenCanvas;
    (window as unknown as { OffscreenCanvas: unknown }).OffscreenCanvas = class extends OC {
      constructor(w: number, h: number) { super(w, h); created.offscreen++; tracked.push({ ref: new WeakRef(this), kind: "offscreen", born: now() }); }
    };
  }
  if (typeof createImageBitmap !== "undefined") {
    const cib = window.createImageBitmap.bind(window);
    (window as unknown as { createImageBitmap: unknown }).createImageBitmap = async (...a: Parameters<typeof createImageBitmap>) => {
      const bm = await cib(...a); created.bitmap++; tracked.push({ ref: new WeakRef(bm), kind: "bitmap", born: now() });
      const close = bm.close.bind(bm); bm.close = () => { bitmapsClosed++; close(); };
      return bm;
    };
  }
}
function census() {
  const out = { canvas: { live: 0, bytes: 0 }, offscreen: { live: 0, bytes: 0 }, bitmap: { live: 0, bytes: 0 } };
  const dims = new Map<string, number>();
  for (let i = tracked.length - 1; i >= 0; i--) {
    const o = tracked[i]!.ref.deref() as { width: number; height: number } | undefined;
    if (!o) { tracked.splice(i, 1); continue; }
    const w = o.width, h = o.height; if (!w || !h) continue; // closed bitmaps report 0×0
    const k = tracked[i]!.kind; out[k].live++; out[k].bytes += w * h * 4;
    const d = `${k}:${w}x${h}`; dims.set(d, (dims.get(d) ?? 0) + 1);
  }
  const topDims = [...dims.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([d, n]) => ({ dim: d, n }));
  return { created: { ...created }, bitmapsClosed, ...out, estBytes: out.canvas.bytes + out.offscreen.bytes + out.bitmap.bytes, topDims };
}

// ---- memory timeline ----
const memRows: { t: number; scenario: string; jsHeapUsed: number | null; jsHeapTotal: number | null; estGfxBytes: number; liveCanvases: number; liveBitmaps: number; cacheBytes: number }[] = [];
function cacheSnap() { const o: Record<string, CacheInfo> = {}; let bytes = 0; for (const [k, f] of caches) { try { const v = f(); o[k] = v; bytes += v.bytes; } catch { /* ignore */ } } return { caches: o, bytes }; }
function memNow(label: string): MemRow {
  const m = (performance as unknown as { memory?: { usedJSHeapSize: number; totalJSHeapSize: number } }).memory;
  const t = now(), c = census(), cs = cacheSnap();
  return { label, t, jsHeapUsed: m?.usedJSHeapSize ?? null, jsHeapTotal: m?.totalJSHeapSize ?? null, estGfxBytes: c.estBytes, liveCanvases: c.canvas.live + c.offscreen.live, liveBitmaps: c.bitmap.live, cacheBytes: cs.bytes, censusMs: now() - t };
}
function memSample() {
  const { label: _l, censusMs: _c, ...r } = memNow(scenario);
  memRows.push({ ...r, scenario });
}
// every 5 s — except in the combined run, which samples between its scenes instead: walking all tracked canvases
// inside a measured window would show up as a long frame on a phone
if (on && !combined && typeof window !== "undefined") setInterval(memSample, 5000);

const pct = (a: number[], p: number) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]!; };
function dist(a: number[]) {
  return { n: a.length, mean: a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, p50: pct(a, 50), p95: pct(a, 95), p99: pct(a, 99), max: a.length ? Math.max(...a) : 0,
    over33: a.filter((x) => x > 33).length, over50: a.filter((x) => x > 50).length, over100: a.filter((x) => x > 100).length };
}
function summary() {
  const fr = frames.slice(1); // first interval is undefined
  const iv = fr.map((f) => f.interval), dr = fr.map((f) => f.draw);
  const dur = fr.length ? (fr[fr.length - 1]!.t - frames[0]!.t) / 1000 : 0;
  const spans: Record<string, { inclTotal: number; exclTotal: number; calls: number; inclPerFrame: number; exclPerFrame: number; exclP95: number }> = {};
  for (const [k, a] of totals) {
    const ex = fr.map((f) => f.spans[k]?.[1] ?? 0);
    spans[k] = { inclTotal: a.incl, exclTotal: a.excl, calls: a.calls, inclPerFrame: a.incl / Math.max(1, fr.length), exclPerFrame: a.excl / Math.max(1, fr.length), exclP95: pct(ex, 95) };
  }
  const counts: Record<string, number> = {}; for (const [k, v] of countTotals) counts[k] = v / Math.max(1, frames.length); // totals include frame 0
  return { scenario, seconds: dur, fps: dur ? fr.length / dur : 0, frameInterval: dist(iv), drawTime: dist(dr), spans, countsPerFrame: counts, evictions: Object.fromEntries(evictions), graphics: census(), ...cacheSnap() };
}
function reset(name = "") {
  scenario = name; frames.length = 0; totals.clear(); countTotals.clear(); evictions.clear(); lastFrame = -1; frameSpans = {}; frameCounts = {};
}
function framesCsv() {
  const keys = [...totals.keys()].sort(), ck = [...countTotals.keys()].sort();
  const head = ["t_ms", "interval_ms", "draw_ms", ...keys.flatMap((k) => [`${k}.incl`, `${k}.excl`]), ...ck.map((k) => `n.${k}`)].join(",");
  const rows = frames.map((f) => [f.t.toFixed(2), f.interval.toFixed(2), f.draw.toFixed(3), ...keys.flatMap((k) => [(f.spans[k]?.[0] ?? 0).toFixed(3), (f.spans[k]?.[1] ?? 0).toFixed(3)]), ...ck.map((k) => String(f.counts[k] ?? 0))].join(","));
  return [head, ...rows].join("\n");
}
if (on && typeof window !== "undefined") {
  (window as unknown as { __perf: unknown }).__perf = { summary, reset, framesCsv, memRows: () => memRows, memSample, census, frames: () => frames, bench, marks: () => marks };
}

/**
 * Same scene list as the Playwright benchmark, runnable on a real phone: open
 * /?perf=1&bench=1&weather=clear&season=autumn&perfclock=2026-11-10T11:00:00Z — afterwards a JSON file downloads.
 * Camera tile and world come from ?benchtile=306,420 (default: Testwiek on the lab map).
 */
const BENCH_SCENES = SCENES;
/** ?bench=flat: the audit-3 zoom band around the flat cache problem (0.449 overview edge up to 1.0). */
const FLAT_SCENES: [string, number][] = [["z0.449", 0.449], ["z0.46", 0.46], ["z0.5", 0.5], ["z0.6", 0.6], ["z0.7", 0.7], ["z0.8", 0.8], ["z0.89", 0.89], ["z1.0", 1.0]];
async function bench() {
  const q = new URLSearchParams(location.search), [tx, ty] = (q.get("benchtile") ?? "306,420").split(",").map(Number);
  const camF = (window as unknown as { __perfCam?: (x: number, y: number, z: number) => void }).__perfCam;
  if (!camF) return null;
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const out: unknown[] = [], flat = q.get("bench") === "flat";
  const flatState = () => (window as unknown as { __flatState?: () => unknown }).__flatState?.();
  for (const [name, z] of flat ? FLAT_SCENES : BENCH_SCENES) {
    camF(tx!, ty!, z); await sleep(4000);
    // ?bench=flat: wait (max 180 s) until no visible flat chunk inside the budget is still waiting for its bake
    let settle: number | null = null;
    if (flat) for (let i = 0; i < 72; i++) { reset("settle"); await sleep(2500); if ((summary().countsPerFrame["flat.chunksStale"] ?? 0) === 0) { settle = (i + 1) * 2.5; break; } }
    reset(name); await sleep(8000);
    out.push({ ...summary(), settleSec: settle, flat: flatState(), ua: navigator.userAgent, dpr: devicePixelRatio, screen: [innerWidth, innerHeight], params: location.search });
  }
  const blob = new Blob([JSON.stringify(out, null, 1)], { type: "application/json" }), a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `samenland-perf-${Date.now()}.json`; a.click();
  return out;
}
if (on && typeof window !== "undefined" && new URLSearchParams(location.search).get("bench") === "flat") {
  const go = () => { if ((window as unknown as { __perfCam?: unknown }).__perfCam) setTimeout(() => void bench(), 8000); else setTimeout(go, 1000); };
  go();
}

/**
 * ?perf=1&bench=mid — Mid-zoom profiling (zoom 0.8 only). Frame-counted: MID_WARM warm-up frames, then at least
 * MID_MIN measured frames; starts automatically, or by hand via the small on-screen buttons / __perf.midStart() and
 * __perf.midStop(). Exports raw per-frame rows plus per-span distributions and the top three exclusive shares.
 * All aggregation runs only at export time, never inside the render loop.
 */
const MID_ZOOM = 0.8, MID_WARM = 20, MID_MIN = 120;
let midState: "idle" | "warm" | "run" = "idle", midStart0 = 0, midLabel: HTMLElement | null = null;
const stat = (a: number[]) => { const n = a.length, sum = a.reduce((x, y) => x + y, 0); return { n, total: sum, mean: n ? sum / n : 0, p50: pct(a, 50), p95: pct(a, 95), p99: pct(a, 99), max: n ? Math.max(...a) : 0 }; };
function midData() {
  const fr = frames.slice(1);
  const spanKeys = [...totals.keys()], countKeys = [...countTotals.keys()];
  const spans: Record<string, unknown> = {};
  for (const k of spanKeys) {
    const a = totals.get(k)!, perF = fr.map((f) => f.spans[k]?.[1] ?? 0), perFi = fr.map((f) => f.spans[k]?.[0] ?? 0);
    spans[k] = { calls: a.calls, callsPerFrame: a.calls / Math.max(1, frames.length), inclTotal: a.incl, exclTotal: a.excl, excl: stat(perF), incl: stat(perFi), meanPerCall: a.calls ? a.excl / a.calls : 0 };
  }
  const drawSum = fr.reduce((x, f) => x + f.draw, 0);
  const top3 = spanKeys.map((k) => ({ span: k, exclTotal: totals.get(k)!.excl, shareOfDraw: drawSum ? totals.get(k)!.excl / drawSum : 0 })).sort((a, b) => b.exclTotal - a.exclTotal).slice(0, 3);
  const counts: Record<string, unknown> = {}; for (const k of countKeys) counts[k] = stat(frames.map((f) => f.counts[k] ?? 0));
  return {
    kind: "samenland-mid-profile", version: 1,
    device: { ua: navigator.userAgent, viewport: [innerWidth, innerHeight], dpr: devicePixelRatio, screen: [screen.width, screen.height] },
    zoom: MID_ZOOM, warmupFrames: MID_WARM, measuredFrames: fr.length, seconds: fr.length ? (fr[fr.length - 1]!.t - frames[0]!.t) / 1000 : 0,
    params: location.search, startedAt: new Date(performance.timeOrigin + midStart0).toISOString(),
    drawTime: stat(fr.map((f) => f.draw)), frameInterval: stat(fr.map((f) => f.interval)), top3, spans, counts,
    evictions: Object.fromEntries(evictions), caches: cacheSnap(), graphics: census(),
    frames: frames.map((f) => ({ t: +f.t.toFixed(2), interval: +f.interval.toFixed(2), draw: +f.draw.toFixed(3), spans: f.spans, counts: f.counts })),
  };
}
function midExport() {
  const out = midData();
  const blob = new Blob([JSON.stringify(out)], { type: "application/json" }), a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = `samenland-mid-${Date.now()}.json`; a.click();
  return out;
}
const midSay = (s: string) => { if (midLabel) midLabel.textContent = s; };
function midTick() {
  if (midState === "idle") return;
  const n = frames.length;
  if (midState === "warm") { midSay(`Aufwärmen ${n}/${MID_WARM}`); if (n >= MID_WARM) { reset("mid"); midState = "run"; midStart0 = now(); } }
  else { midSay(`Messung ${n} Frames${n > MID_MIN ? " – Stop möglich" : ""}`); if (n >= MID_MIN * 3) { midStop(); return; } }
  setTimeout(midTick, 250);
}
function midStart() {
  const camF = (window as unknown as { __perfCam?: (x: number, y: number, z: number) => void }).__perfCam;
  if (!camF) { midSay("Kamera noch nicht bereit"); return; }
  const [tx, ty] = (new URLSearchParams(location.search).get("benchtile") ?? "324,442").split(",").map(Number);
  camF(tx!, ty!, MID_ZOOM); reset("mid.warm"); midState = "warm"; midTick();
}
function midStop() {
  if (midState !== "run") { midSay(midState === "warm" ? "Noch im Aufwärmen" : "Keine Messung aktiv"); return null; }
  if (frames.length <= MID_MIN) { midSay(`Erst ${frames.length}/${MID_MIN + 1} Frames`); return null; }
  midState = "idle"; const r = midExport(); midSay(`Fertig: ${r.measuredFrames} Frames exportiert`); return r;
}
if (on && typeof window !== "undefined" && new URLSearchParams(location.search).get("bench") === "mid") {
  Object.assign((window as unknown as { __perf: Record<string, unknown> }).__perf, { midStart, midStop });
  const ui = () => {
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;left:8px;top:50%;z-index:99999;display:flex;flex-direction:column;gap:6px;font:12px system-ui;background:rgba(0,0,0,.7);color:#fff;padding:8px;border-radius:8px";
    const b = (t: string, f: () => void) => { const e = document.createElement("button"); e.textContent = t; e.style.cssText = "padding:6px 10px;border-radius:6px;background:#fff;color:#000"; e.onclick = f; box.appendChild(e); };
    b("Mid-Messung starten", midStart); b("Stoppen & exportieren", () => void midStop());
    midLabel = document.createElement("span"); midLabel.textContent = "Bereit (Zoom 0.8)"; box.appendChild(midLabel);
    document.body.appendChild(box);
    const go = () => { if ((window as unknown as { __perfCam?: unknown }).__perfCam) setTimeout(midStart, 6000); else setTimeout(go, 1000); };
    if (new URLSearchParams(location.search).get("midauto") !== "0") go();
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", ui); else ui();
}

/**
 * ?perf=1&bench=1 — the combined run (perf-bench.ts runCombined). Starts by itself. A small status line shows the
 * phase (changed only between phases, never inside a measured window); at the end it carries the buttons that hand
 * the one JSON file to the share sheet, a download or the clipboard — a phone browser may drop a download nobody tapped.
 */
function benchHost(status: (phase: string, text: string) => void): BenchHost {
  const q = new URLSearchParams(location.search), vis: { t: number; hidden: boolean }[] = [];
  document.addEventListener("visibilitychange", () => vis.push({ t: now(), hidden: document.hidden }));
  const nv = navigator as unknown as { deviceMemory?: number; connection?: { effectiveType?: string; saveData?: boolean }; standalone?: boolean };
  const rid = (() => { try { return crypto.randomUUID(); } catch { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`; } })();
  const n0 = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v * 10) / 10 : null);
  return {
    now, timeOrigin: performance.timeOrigin,
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    cam: () => (window as unknown as { __perfCam?: (x: number, y: number, z: number) => void }).__perfCam ?? null,
    frames: () => frames, reset, summary, memory: memNow,
    setFine: (want) => { if (!fineBase) { fine = want; opsHook(want); } return fineBase; },
    // the raw frames of the mid profile at 1/1000 ms: the same figures as the separate run, a third of the file
    midData: () => { const d = midData(), r3 = (v: number) => Math.round(v * 1000) / 1000; return { ...d, frames: d.frames.map((f) => ({ ...f, spans: Object.fromEntries(Object.entries(f.spans).map(([k, v]) => [k, [r3(v[0]), r3(v[1])]])) })) }; },
    marks: () => marks, load: loadCap, visibility: () => vis, status,
    params: Object.fromEntries(q.entries()), runId: rid, origin: location.origin,
    device: () => ({
      userAgent: navigator.userAgent, viewport: [innerWidth, innerHeight], screen: [screen.width, screen.height], devicePixelRatio,
      maxTouchPoints: navigator.maxTouchPoints ?? null, hardwareConcurrency: navigator.hardwareConcurrency ?? null, deviceMemoryGB: nv.deviceMemory ?? null,
      language: navigator.language ?? null, connection: nv.connection?.effectiveType ?? null, saveData: nv.connection?.saveData ?? null, homeScreenApp: nv.standalone ?? null,
    }),
    environment: () => ({
      url: location.href, origin: location.origin, referrer: document.referrer || null,
      serviceWorker: !!navigator.serviceWorker?.controller, frameCap: MAX_FRAMES,
    }),
    navigation: () => {
      const e = performance.getEntriesByType("navigation")[0] as unknown as Record<string, unknown> | undefined;
      if (!e) return null;
      const paint: Record<string, number | null> = { "first-paint": null, "first-contentful-paint": null };
      try { for (const p of performance.getEntriesByType("paint")) paint[p.name] = n0(p.startTime); } catch { /* ignore */ }
      const size = (k: string) => (typeof e[k] === "number" ? (e[k] as number) : null);
      return {
        type: typeof e["type"] === "string" ? e["type"] : null, startIso: new Date(performance.timeOrigin).toISOString(), protocol: (e["nextHopProtocol"] as string) || null,
        redirectCount: size("redirectCount"), fetchStart: n0(e["fetchStart"]), connectEnd: n0(e["connectEnd"]), requestStart: n0(e["requestStart"]),
        responseStart: n0(e["responseStart"]), responseEnd: n0(e["responseEnd"]), domInteractive: n0(e["domInteractive"]),
        domContentLoaded: n0(e["domContentLoadedEventEnd"]), domComplete: n0(e["domComplete"]), loadEvent: n0(e["loadEventEnd"]),
        transferSize: size("transferSize"), encodedBodySize: size("encodedBodySize"), decodedBodySize: size("decodedBodySize"), paint,
      };
    },
  };
}
function benchUi() {
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:8px;top:8px;z-index:99999;max-width:min(92vw,360px);display:flex;flex-direction:column;gap:6px;font:13px system-ui;background:rgba(0,0,0,.78);color:#fff;padding:8px 10px;border-radius:8px;pointer-events:none";
  const label = document.createElement("span"); label.textContent = "Benchmark startet …"; box.appendChild(label);
  const mount = () => document.body.appendChild(box);
  if (document.body) mount(); else addEventListener("DOMContentLoaded", mount);
  const say = (t: string) => { label.textContent = t; };
  const button = (t: string, f: () => void) => { const e = document.createElement("button"); e.textContent = t; e.style.cssText = "padding:10px 12px;border-radius:6px;background:#fff;color:#000;font:inherit;font-weight:600"; e.onclick = f; box.appendChild(e); return e; };
  return { box, say, button };
}
async function benchRun() {
  const ui = benchUi();
  let report: BenchReport | null = null;
  try { report = await runCombined(benchHost((_p, t) => ui.say(t))); }
  catch (e) { ui.say(`Benchmark abgebrochen: ${e instanceof Error ? e.message : String(e)}`); ui.box.style.pointerEvents = "auto"; return null; }
  const json = JSON.stringify(report), name = `samenland-bench-${new Date(performance.timeOrigin).toISOString().replace(/[:.]/g, "-")}.json`;
  Object.assign((window as unknown as { __perf: Record<string, unknown> }).__perf, { result: report, resultJson: json });
  const file = (type: string) => { try { return new File([json], name, { type }); } catch { return null; } };
  const canShare = (f: File | null) => { try { return !!f && typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [f] }); } catch { return false; } };
  const shareFile = [file("application/json"), file("text/plain")].find(canShare) ?? null;
  const download = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([json], { type: "application/json" })); a.download = name; a.click(); };
  const plan = exportPlan({ shareFiles: !!shareFile, download: "download" in HTMLAnchorElement.prototype, clipboard: !!navigator.clipboard?.writeText, touch: (navigator.maxTouchPoints ?? 0) > 0 });
  const kb = Math.round(json.length / 1024), head = report.complete ? "Benchmark fertig" : `Benchmark unvollständig (${report.errors.length} Fehler)`;
  ui.say(`${head} · ${kb} kB. Bitte Datei sichern:`);
  ui.box.style.pointerEvents = "auto";
  for (const b of plan.buttons) {
    if (b === "share") ui.button("Teilen / In Dateien sichern", () => { navigator.share({ files: [shareFile!], title: name }).then(() => ui.say(`${head} · geteilt.`), (e) => ui.say(`${head} · Teilen nicht abgeschlossen (${e instanceof Error ? e.name : "Fehler"}). Bitte anderen Weg wählen.`)); });
    if (b === "download") ui.button("Herunterladen", () => { try { download(); ui.say(`${head} · Download ausgelöst (${name}).`); } catch { ui.say(`${head} · Download nicht möglich. Bitte anderen Weg wählen.`); } });
    if (b === "copy") ui.button("Als Text kopieren", () => { navigator.clipboard.writeText(json).then(() => ui.say(`${head} · in die Zwischenablage kopiert (${kb} kB).`), () => ui.say(`${head} · Kopieren nicht erlaubt. Bitte anderen Weg wählen.`)); });
  }
  if (!plan.buttons.length) ui.say(`${head} · dieser Browser bietet keinen Weg, die Datei zu sichern (window.__perf.resultJson).`);
  if (plan.auto) { try { download(); } catch { /* the buttons remain */ } }
  return report;
}
if (combined && typeof window !== "undefined") void benchRun();
