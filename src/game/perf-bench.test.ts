// The combined diagnostic run (?perf=1&bench=1), replayed with a made-up clock: order of the phases, what the report
// carries, and that everything the run could not measure is null and named — never 0 and never silently missing.
import { describe, expect, it } from "vitest";
import { BENCH_KIND, BENCH_SCENES, BENCH_T, BENCH_VERSION, checkReport, exportPlan, nullDist, runCombined, type BenchHost, type BenchParams, type LoadSource } from "./perf-bench";
import type { FrameLike, ImgRow, ResRow } from "./perf-load";

type World = {
  camAt: number; mapAt: number | null; framesFrom: number; fps: number;
  /** image elements: [url, set, done, drawn, role, asked for by the drawing code from this moment on while open] */ imgs: [string, number, number | null, number | null, string?, number?][];
  askAvailable: boolean; inDocument: string[];
  res: ResRow[]; bakeUntil: number; load: boolean; params: BenchParams; hiddenAt: number | null; failScene: string | null; fineByUrl: boolean;
};
const base = (): World => ({
  camAt: 3000, mapAt: 4000, framesFrom: 3200, fps: 60, load: true, askAvailable: true, inDocument: [], params: { perf: "1", bench: "1" }, hiddenAt: null, failScene: null, fineByUrl: false,
  // the hut is in the view: the drawing code asks for it every frame from the first frame with map data until it arrives
  imgs: [["o/tex.jpg", 2500, 3600, 4016], ["o/hut.webp", 2500, 9000, 9016, "other", 4000], ["o/unused.webp", 2500, 5000, null]],
  res: [
    { url: "o/tex.jpg", kind: "image", initiator: "img", start: 2500, end: 3600, duration: 1100, transfer: 90300, encoded: 90000, decoded: 90000, cache: "network", status: 200, protocol: "h2" },
    { url: "o/hut.webp", kind: "image", initiator: "img", start: 2500, end: 9000, duration: 6500, transfer: 0, encoded: 40000, decoded: 40000, cache: "cache", status: 200, protocol: "h2" },
    { url: "o/unused.webp", kind: "image", initiator: "img", start: 2500, end: 5000, duration: 2500, transfer: 20300, encoded: 20000, decoded: 20000, cache: "network", status: 200, protocol: "h2" },
    { url: "o/assets/routes-x.js", kind: "script", initiator: "script", start: 300, end: 2000, duration: 1700, transfer: 1100000, encoded: 1100000, decoded: 2900000, cache: "network", status: 200, protocol: "h2" },
  ],
  bakeUntil: 9100,
});
function host(w: World) {
  let t = 2400, name = "", fine = w.fineByUrl, hookOff = Infinity, next = w.framesFrom;
  let frames: FrameLike[] = [];
  const log: string[] = [], statuses: string[] = [], fineLog: boolean[] = [], marks: Record<string, { t: number; detail?: unknown }> = {};
  const tick = (to: number) => {
    const step = 1000 / w.fps;
    let f = Math.max(next, t);
    for (; f <= to; f += step) {
      if (w.hiddenAt !== null && f >= w.hiddenAt) break;
      next = f + step;
      frames.push({ t: f, counts: w.mapAt !== null && f >= w.mapAt && f < w.bakeUntil ? { "flat.bakeCount": 1 } : {} });
    }
    t = to;
    if (w.mapAt !== null && t >= w.mapAt && !marks["map.data"]) marks["map.data"] = { t: w.mapAt, detail: { realm: "europe", villages: 59, ownVillage: false } };
  };
  const rows = (): ImgRow[] => w.imgs.filter((i) => i[1] <= t).map(([url, set, done, drawn, role, ask]) => {
    const open = !(done !== null && done <= t);
    return { url, role: role ?? "preload", set, done: open ? null : done, ok: open ? null : true, drawn: drawn !== null && drawn <= Math.min(t, hookOff) ? drawn : null,
      inDocument: w.inDocument.includes(url), asked: open && ask !== undefined && t >= ask ? Math.min(t, hookOff) : null };
  });
  const load: LoadSource = {
    initAt: 2400, observer: true, bufferFull: () => false,
    resources: () => w.res, images: rows,
    pending: () => rows().filter((r) => r.ok === null).length,
    lastActivity: () => Math.max(2400, ...rows().map((r) => r.done ?? 0)),
    lastFirstDraw: () => { const d = rows().map((r) => r.drawn).filter((x): x is number => x !== null); return d.length ? Math.max(...d) : null; }, inlineDrawn: () => 4, askAvailable: w.askAvailable,
    drawHook: (on) => { log.push(`drawHook:${on}`); if (!on) hookOff = Math.min(hookOff, t); },
  };
  const h: BenchHost = {
    now: () => t, timeOrigin: Date.UTC(2026, 11, 15, 17, 0, 0),
    sleep: async (ms) => { tick(t + ms); },
    cam: () => (t >= w.camAt ? (tx, ty, z) => { log.push(`cam:${tx},${ty},${z}`); } : null),
    frames: () => frames,
    reset: (n) => { name = n; frames = []; log.push(`reset:${n}`); },
    summary: () => {
      if (w.failScene === name) throw new Error("summary kaputt");
      log.push(`summary:${name}:fine=${fine}`);
      const n = Math.max(0, frames.length - 1), d = n ? { n, mean: 16.7, p50: 16.7, p95: 17, p99: 18, max: 20, over33: 0, over50: 0, over100: 0 } : { n: 0, mean: 0, p50: 0, p95: 0, p99: 0, max: 0, over33: 0, over50: 0, over100: 0 };
      return { scenario: name, seconds: n ? (frames[n]!.t - frames[0]!.t) / 1000 : 0, fps: n ? 60 : 0, frameInterval: d, drawTime: d, spans: { draw: { inclTotal: 1, exclTotal: 1, calls: n } }, countsPerFrame: { tiles: 900 }, evictions: {}, graphics: { estBytes: 1 }, caches: { flat: { entries: 3, bytes: 300 } }, bytes: 300 };
    },
    memory: (label) => ({ label, t, jsHeapUsed: null, jsHeapTotal: null, estGfxBytes: 1000, liveCanvases: 2, liveBitmaps: 1, cacheBytes: 300, censusMs: 0.4 }),
    setFine: (on) => { fineLog.push(on); if (!w.fineByUrl) fine = on; return w.fineByUrl; },
    midData: () => { log.push(`midData:fine=${fine}`); return { kind: "samenland-mid-profile", version: 1, measuredFrames: frames.length - 1, top3: [{ span: "p2.tiles", exclTotal: 9, shareOfDraw: 0.4 }], spans: {}, counts: {}, frames: frames.map((f) => ({ t: f.t })) }; },
    marks: () => marks, load: w.load ? load : null,
    visibility: () => (w.hiddenAt !== null && t >= w.hiddenAt ? [{ t: w.hiddenAt, hidden: true }] : []),
    status: (p, text) => { statuses.push(text); log.push(`status:${p}`); },
    params: w.params, runId: "run-1", origin: "o",
    device: () => ({ userAgent: "test", viewport: [390, 844], screen: [390, 844], devicePixelRatio: 3 }),
    environment: () => ({ url: "o/?perf=1&bench=1", frameCap: 20000 }),
    navigation: () => ({ type: "navigate", responseEnd: 180 }),
  };
  return { h, log, statuses, fineLog, t: () => t };
}

describe("the combined run", () => {
  it("runs load → first view → four scenes → mid profile → report, in this order and exactly once", async () => {
    const x = host(base()), r = await runCombined(x.h);
    expect(r.flow.map((f) => f.step)).toEqual(["load.camera", "load.first-frame", "load.map", "load.observe", "scene.near", "scene.mid", "scene.overview", "scene.maxout", "mid.warm", "mid.measure", "report"]);
    expect(x.log.filter((l) => l.startsWith("cam:"))).toEqual(["cam:306,420,2.6", "cam:306,420,0.8", "cam:306,420,0.12", "cam:306,420,0.025", "cam:324,442,0.8"]);
    expect(x.log.filter((l) => l.startsWith("reset:"))).toEqual(["reset:near", "reset:mid", "reset:overview", "reset:maxout", "reset:mid.warm", "reset:mid"]);
    expect(r.complete).toBe(true);
    expect(r.errors).toEqual([]);
    expect(x.statuses.length).toBe(11); // the status changes between phases only
  });
  it("takes the paint watcher out before the first scene is measured", async () => {
    const x = host(base()); await runCombined(x.h);
    expect(x.log.indexOf("drawHook:false")).toBeGreaterThan(x.log.indexOf("status:load.observe"));
    expect(x.log.indexOf("drawHook:false")).toBeLessThan(x.log.indexOf("status:scene.near"));
  });
  it("keeps the fine spans out of the four scenes and switches them on for the mid profile only", async () => {
    const x = host(base()), r = await runCombined(x.h);
    expect(x.log.filter((l) => l.startsWith("summary:"))).toEqual(["summary:near:fine=false", "summary:mid:fine=false", "summary:overview:fine=false", "summary:maxout:fine=false"]);
    expect(x.log).toContain("midData:fine=true");
    expect(x.fineLog).toEqual([true, false]);
    expect(r.midProfile).toMatchObject({ fineSpansOnlyHere: true });
  });
  it("leaves spans that the address switched on (perfdetail=1) alone and says so", async () => {
    const w = base(); w.fineByUrl = true; w.params = { ...w.params, perfdetail: "1" };
    const x = host(w), r = await runCombined(x.h);
    expect(x.fineLog).toEqual([true]);
    expect(r.midProfile).toMatchObject({ fineSpansOnlyHere: false });
    expect(r.limitations.join(" ")).toMatch(/perfdetail=1/);
  });
  it("each scene keeps the 4 s settling and 8 s measured window of the former run", async () => {
    const r = await runCombined(host(base()).h);
    for (const [n, zoom] of BENCH_SCENES) {
      const s = r.scenarios[n] as { zoom: number; frames: number; seconds: number; settleMs: number; measureMs: number; frameInterval: { p50: number; p95: number; p99: number; max: number }; drawTime: object; caches: object; startedAt: { ms: number; iso: string } };
      expect(s).toMatchObject({ zoom, settleMs: 4000, measureMs: 8000 });
      expect(s.frames).toBeGreaterThan(470); expect(s.frames).toBeLessThan(490);
      expect(s.frameInterval).toMatchObject({ p50: 16.7, p95: 17, p99: 18, max: 20 });
      expect(s.startedAt.iso).toBe(new Date(Date.UTC(2026, 11, 15, 17, 0, 0) + s.startedAt.ms).toISOString());
    }
  });
  it("the mid profile warms up 20 frames, measures at least 120 and stops like the separate run", async () => {
    const r = await runCombined(host(base()).h), m = r.midProfile as unknown as { measuredFrames: number; warmedUp: boolean; reachedStop: boolean; complete: boolean; tile: number[]; top3: unknown[]; frames: unknown[] };
    expect(m).toMatchObject({ kind: "samenland-mid-profile", warmedUp: true, reachedStop: true, complete: true, tile: [324, 442] });
    expect(m.measuredFrames).toBeGreaterThanOrEqual(BENCH_T.midMin);
    expect(m.measuredFrames).toBeGreaterThanOrEqual(BENCH_T.midStop);
    expect(m.measuredFrames).toBeLessThan(BENCH_T.midStop + 20);
    expect(m.top3.length).toBe(1); expect(m.frames.length).toBe(m.measuredFrames + 1);
  });
  it("one tile parameter moves the scenes and the mid profile; midtile moves the mid profile alone", async () => {
    const w = base(); w.params = { ...w.params, benchtile: "100,200" };
    const x = host(w); await runCombined(x.h);
    expect(x.log.filter((l) => l.startsWith("cam:")).at(-1)).toBe("cam:100,200,0.8");
    const w2 = base(); w2.params = { ...w2.params, benchtile: "100,200", midtile: "7,8" };
    const x2 = host(w2); await runCombined(x2.h);
    expect(x2.log.filter((l) => l.startsWith("cam:"))).toEqual(["cam:100,200,2.6", "cam:100,200,0.8", "cam:100,200,0.12", "cam:100,200,0.025", "cam:7,8,0.8"]);
  });
});

// Two questions, judged apart: is the first village view painted completely (load.firstView), and have all picture
// requests of the page ended (load.assets)? Neither may hold the other up.
describe("the first view and the loading of all pictures are judged apart", () => {
  /** `n` pictures only the loaders want: asked for by nobody, arriving at `done` (null = never) */
  const ahead = (n: number, done: number | null, role = "preload"): World["imgs"] => Array.from({ length: n }, (_, i) => [`o/ahead-${role}-${i}.webp`, 2500, done, null, role] as World["imgs"][number]);
  type V = { status: string; reasons: string[]; completeAt: number | null; lowerBoundAt: number | null; judgedAt: number | null; limitReached: boolean; usedImages: number; open: { total: number; byRole: Record<string, number>; askedRecently: { url: string }[]; neverAsked: number; askedEarlier: number; inDocument: number } };
  type A = { status: string; settledAt: number | null; limitReached: boolean; openAtFirstView: { total: number; byRole: Record<string, number> }; openAtObservationEnd: { total: number; byRole: Record<string, number>; neverAsked: number; askedRecently: number }; openAtReport: { total: number } };
  const both = (r: Awaited<ReturnType<typeof runCombined>>) => ({ v: r.load.firstView as unknown as V, a: r.load.assets as unknown as A });

  it("everything arrives: the view is complete when its last picture is painted and baked, all pictures are loaded when the last request ends", async () => {
    const r = await runCombined(host(base()).h), { v, a } = both(r);
    expect(v).toMatchObject({ status: "complete", reasons: [], limitReached: false, usedImages: 2, firstFrameAt: 3200, mapDataAt: 4000, imagesLoadedAt: 9000, imagesDisplayedAt: 9016, lowerBoundAt: null, relevanceKnown: true });
    expect(v.completeAt).toBeGreaterThanOrEqual(9016); expect(v.completeAt).toBeLessThan(9100);
    expect(r.load.firstView!.complete!.ms).toBe(Math.round(v.completeAt! * 10) / 10);
    // the run waited about two quiet seconds to be sure; that waiting is in judgedAt, not in completeAt
    expect(v.judgedAt!).toBeGreaterThan(v.completeAt! + BENCH_T.quietMs - 300);
    expect(v.open).toMatchObject({ total: 0, askedRecently: [] });
    expect(a).toMatchObject({ status: "settled", settledAt: 9000, limitReached: false, openAtFirstView: { total: 0 }, openAtObservationEnd: { total: 0 }, openAtReport: { total: 0 } });
    expect(r.load.phase).toMatchObject({ gotCamera: true, gotFrame: true, gotMapData: true, limitMs: 120000 });
    expect(r.limitations.join(" ")).not.toMatch(/unvollständig|unsicher|nicht abgeschlossen/);
  });
  it("all pictures of the view are loaded and painted while many pictures nobody asks for are still open: the view is complete, the loading is not", async () => {
    const w = base(); w.imgs.push(...ahead(300, null), ...ahead(120, null, "other")); w.params = { ...w.params, benchloadmax: "30" };
    const x = host(w), r = await runCombined(x.h), { v, a } = both(r);
    expect(v).toMatchObject({ status: "complete", limitReached: false, usedImages: 2 });
    expect(v.completeAt).toBeGreaterThanOrEqual(9016); expect(v.completeAt).toBeLessThan(9100);
    expect(v.judgedAt!).toBeLessThan(12000); // not held up to the limit
    expect(v.open).toMatchObject({ total: 420, byRole: { other: 120, preload: 300 }, askedRecently: [], neverAsked: 420 });
    expect(a).toMatchObject({ status: "limit", settledAt: null, limitReached: true, openAtFirstView: { total: 420, byRole: { other: 120, preload: 300 } }, openAtObservationEnd: { total: 420, neverAsked: 420, askedRecently: 0 }, openAtReport: { total: 420 } });
    // the observation itself went on to its limit for the second question
    expect(r.load.phase.endedAt!.ms - r.load.phase.observedFrom!.ms).toBeGreaterThanOrEqual(30000);
    expect(r.flow.map((f) => f.step)).toContain("load.assets");
    expect(r.limitations.join(" ")).toMatch(/Laden aller Bilder war nach 30 s nicht abgeschlossen \(420 Adressen offen\)/);
    expect(r.limitations.join(" ")).not.toMatch(/Erste Ansicht (unvollständig|unsicher)/);
    expect(Object.values(r.scenarios).every((s) => s !== null)).toBe(true);
  });
  it("the view is complete while the loaders are still at work, and the loading ends later: two different moments", async () => {
    const w = base(); w.imgs.push(...ahead(50, 16000), ...ahead(1, 21000, "other"));
    const r = await runCombined(host(w).h), { v, a } = both(r);
    expect(v.status).toBe("complete"); expect(v.completeAt).toBeLessThan(9100); expect(v.judgedAt!).toBeLessThan(12000);
    expect(v.open).toMatchObject({ total: 51, neverAsked: 51 });
    expect(a).toMatchObject({ status: "settled", settledAt: 21000, limitReached: false, openAtFirstView: { total: 51, byRole: { other: 1, preload: 50 } }, openAtObservationEnd: { total: 0 } });
    expect(a.settledAt! - v.completeAt!).toBeGreaterThan(11000);
    expect(r.load.phase.endedAt!.ms).toBeGreaterThan(23000); // 21 s plus the quiet time
  });
  it("a pause between two loaders is not the end of the loading: a request that begins later opens it again", async () => {
    // start loader done at 5 s, nothing for six seconds, then another loader's pictures until 14 s — while the view is still baking
    const w = base(); w.imgs[1] = ["o/hut.webp", 2500, 4400, 4416, "other", 4000]; w.bakeUntil = 12500;
    w.imgs.push(["o/late-a.webp", 11000, 13000, null, "other"], ["o/late-b.webp", 11000, 14000, null, "other"]);
    const { v, a } = both(await runCombined(host(w).h));
    expect(v.status).toBe("complete"); expect(v.completeAt).toBeLessThan(12500);
    expect(a).toMatchObject({ status: "settled", settledAt: 14000, openAtFirstView: { total: 0 }, openAtObservationEnd: { total: 0 } });
  });
  it("one picture the view asks for is still open: the view is not complete, however quiet everything else is", async () => {
    const w = base(); w.imgs[1] = ["o/hut.webp", 2500, null, null, "other", 4000]; w.bakeUntil = 4500; w.params = { ...w.params, benchloadmax: "20" };
    const r = await runCombined(host(w).h), { v, a } = both(r);
    expect(v).toMatchObject({ status: "incomplete", limitReached: true, completeAt: null, judgedAt: null, usedImages: 1 });
    expect(r.load.firstView!.complete).toBeNull();
    expect(v.lowerBoundAt).toBeGreaterThanOrEqual(4016); expect(v.lowerBoundAt).toBeLessThan(4600);
    expect(v.open.askedRecently.map((o) => o.url)).toEqual(["/hut.webp"]);
    expect(v.reasons.join(" ")).toMatch(/1 Bilder, nach denen die Ansicht fragt, sind noch nicht geladen/);
    expect(a).toMatchObject({ status: "limit", limitReached: true, openAtObservationEnd: { total: 1, askedRecently: 1, byRole: { other: 1 } } });
    expect(r.limitations.join(" ")).toMatch(/Erste Ansicht unvollständig nach 20 s/);
  });
  it("the needed picture arrives late among hundreds nobody asks for: the view waits for exactly that one", async () => {
    const w = base(); w.imgs[1] = ["o/hut.webp", 2500, 31000, 31016, "other", 4000]; w.bakeUntil = 31100; w.imgs.push(...ahead(400, null));
    w.params = { ...w.params, benchloadmax: "45" };
    const { v, a } = both(await runCombined(host(w).h));
    expect(v.status).toBe("complete"); expect(v.completeAt).toBeGreaterThanOrEqual(31016); expect(v.completeAt).toBeLessThan(31100);
    expect(v.open).toMatchObject({ total: 400, neverAsked: 400, askedRecently: [] });
    expect(a).toMatchObject({ status: "limit", openAtObservationEnd: { total: 400 } });
  });
  it("the limit comes before the view has finished painting and baking: incomplete, with a lower bound only", async () => {
    const w = base(); w.bakeUntil = 60000; w.params = { ...w.params, benchloadmax: "10" };
    const { v, a } = both(await runCombined(host(w).h));
    expect(v).toMatchObject({ status: "incomplete", limitReached: true, completeAt: null, usedImages: 2 });
    expect(v.lowerBoundAt).toBeGreaterThan(13000);
    expect(v.reasons.join(" ")).toMatch(/noch malte oder Kacheln buk/);
    // all pictures had arrived long before: the second question is answered on its own
    expect(a).toMatchObject({ status: "settled", settledAt: 9000, limitReached: false });
  });
  it("the limit comes before all pictures are loaded, the view long complete", async () => {
    const w = base(); w.imgs.push(...ahead(10, 90000)); w.params = { ...w.params, benchloadmax: "25" };
    const { v, a } = both(await runCombined(host(w).h));
    expect(v.status).toBe("complete");
    expect(a).toMatchObject({ status: "limit", settledAt: null, limitReached: true, openAtObservationEnd: { total: 10, byRole: { preload: 10 } } });
  });
  it("a picture that was asked for once and is not any more does not hold the view up, and is told apart", async () => {
    // asked only by a figure that has left the view: the fake stops asking when the load watchers would see nothing new
    const w = base(); w.imgs.push(["o/gone.webp", 2500, null, null, "other", 4000]);
    const x = host(w), h = x.h, rowsOf = h.load!.images;
    h.load!.images = () => rowsOf().map((r) => (r.url === "o/gone.webp" && r.asked !== null ? { ...r, asked: Math.min(r.asked, 6000) } : r));
    const { v } = both(await runCombined(h));
    expect(v.status).toBe("complete");
    expect(v.open).toMatchObject({ total: 1, askedEarlier: 1, neverAsked: 0, askedRecently: [] });
  });
  it("the readiness question cannot be watched and requests are open: the view is reported as uncertain, not as complete", async () => {
    const w = base(); w.askAvailable = false; w.imgs.push(...ahead(5, null)); w.params = { ...w.params, benchloadmax: "20" };
    const r = await runCombined(host(w).h), { v } = both(r);
    expect(v).toMatchObject({ status: "uncertain", relevanceKnown: false });
    expect(v.reasons.join(" ")).toMatch(/Für 5 offene Bildanforderungen ist unbekannt, ob die Ansicht sie braucht/);
    expect(r.limitations.join(" ")).toMatch(/Erste Ansicht unsicher/);
    // with nothing open there is nothing unknown
    const w2 = base(); w2.askAvailable = false;
    expect(both(await runCombined(host(w2).h)).v.status).toBe("complete");
  });
  it("an open <img> of the page makes the view uncertain: nobody asks for it, so its part cannot be told", async () => {
    const w = base(); w.imgs.push(["o/banner.webp", 2500, null, null, "document"]); w.inDocument = ["o/banner.webp"]; w.params = { ...w.params, benchloadmax: "20" };
    const { v } = both(await runCombined(host(w).h));
    expect(v.status).toBe("uncertain"); expect(v.open).toMatchObject({ total: 1, inDocument: 1 });
    expect(v.reasons.join(" ")).toMatch(/1 Bilder der Seite/);
  });
  it("without map data the view is incomplete, and the loading is still judged", async () => {
    const w = base(); w.mapAt = null;
    const r = await runCombined(host(w).h, { ...BENCH_T, mapMaxMs: 5000, loadMaxMs: 8000 }), { v, a } = both(r);
    expect(v).toMatchObject({ status: "incomplete", mapDataAt: null, completeAt: null, lowerBoundAt: null });
    expect(a.status).toBe("settled");
    expect(r.environment.map).toBeNull();
    expect(r.limitations.join(" ")).toMatch(/Kein Zeitpunkt für die Kartendaten/);
  });
  it("without the load capture the view is uncertain, the loading unavailable, and the render part still runs", async () => {
    const w = base(); w.load = false;
    const r = await runCombined(host(w).h), { v, a } = both(r);
    expect(r.load.probe).toEqual({ initAt: null, captureAvailable: false, observer: null, bufferFull: null });
    expect(r.load.images.requests).toMatchObject({ total: 0, transferBytes: null, fromCache: null });
    expect(v).toMatchObject({ status: "uncertain", usedImages: 0, imagesDisplayedAt: null, open: null });
    expect(a).toMatchObject({ status: "unavailable", settledAt: null, limitReached: null, openAtFirstView: null, openAtObservationEnd: null, openAtReport: null });
    expect(r.limitations.join(" ")).toMatch(/Lade-Erfassung nicht verfügbar/);
    expect(r.scenarios["near"]).not.toBeNull();
  });
  it("tells loaded from used, and counts by kind", async () => {
    const r = await runCombined(host(base()).h);
    expect(r.load.images.elements).toMatchObject({ distinctUrls: 3, loaded: 3, used: 2, failed: 0, pending: 0 });
    expect(r.load.images.requests).toMatchObject({ total: 3, fromCache: 1, fromNetwork: 2, transferBytes: 110600 });
    expect(r.load.byKind["script"]).toEqual({ requests: 1, transferBytes: 1100000, fromCache: 0 });
    expect(r.load.firstView!.inlineImagesDrawn).toBe(4);
    expect(r.environment.buildFiles).toEqual(["/assets/routes-x.js"]);
    expect(r.load.imageElements.find((i) => i.url === "/hut.webp")).toMatchObject({ asked: null, drawn: 9016 }); // settled: no longer open, no longer asked
  });

  // The slow-network run of the PR's first raw data (langsam-erster-aufruf.json, 1.6 Mbit/s, limit 15 s): at the end of
  // the observation 18 pictures were painted and 471 addresses open — 156 wanted by the start loader alone, 268 by it
  // and another loader, 47 by another loader alone. Of the 65 pictures the same view paints on a fast line, 45 were
  // among the open ones. Version 1 had no way to tell those 45 from the other 426.
  describe("the slow-network run of the first raw data", () => {
    const slow = (needed: number, limit = "15") => {
      const w = base(); w.camAt = 20280; w.framesFrom = 20266; w.mapAt = 21759; w.bakeUntil = 37000;
      w.imgs = [
        ...Array.from({ length: 18 }, (_, i) => [`o/used-${i}.webp`, 19700, 21458 + i * 880, 21920 + i * 880, "other", 21759] as World["imgs"][number]),
        ...ahead(156, null), ...ahead(47 - Math.min(5, needed), null, "other"),
        ...Array.from({ length: 268 - Math.max(0, needed - 5) }, (_, i) => [[`o/both-${i}.webp`, 19700, null, null, "preload"], [`o/both-${i}.webp`, 19900, null, null, "other"]] as World["imgs"]).flat(),
        // pictures of the view that have not arrived: the drawing code asks for its own element of each
        ...Array.from({ length: needed }, (_, i) => (i < 5 ? [[`o/need-${i}.webp`, 19900, null, null, "other", 21759]] : [[`o/need-${i}.webp`, 19700, null, null, "preload"], [`o/need-${i}.webp`, 19900, null, null, "other", 21759]]) as World["imgs"]).flat(),
      ];
      w.res = []; w.params = { ...w.params, benchloadmax: limit };
      return w;
    };
    it("as it really was — 45 pictures of the view still open: the view is incomplete because of exactly those, not because of the 426 others", async () => {
      const r = await runCombined(host(slow(45)).h), { v, a } = both(r);
      expect(v).toMatchObject({ status: "incomplete", limitReached: true, completeAt: null, usedImages: 18 });
      expect(v.open.total).toBe(471); expect(v.open.askedRecently.length).toBe(45); expect(v.open.neverAsked).toBe(426);
      expect(v.open.byRole).toEqual({ other: 315, preload: 424 });
      expect(v.reasons.join(" ")).toMatch(/45 Bilder, nach denen die Ansicht fragt/);
      expect(a).toMatchObject({ status: "limit", limitReached: true, openAtObservationEnd: { total: 471, askedRecently: 45, neverAsked: 426 } });
    });
    it("had the 18 painted pictures been all the view needs, 471 open addresses would not have held it up", async () => {
      const r = await runCombined(host(slow(0, "20")).h), { v, a } = both(r); // five seconds more, so the quiet time fits before the limit
      expect(v).toMatchObject({ status: "complete", limitReached: false, usedImages: 18 });
      expect(v.completeAt).toBeGreaterThan(36800); expect(v.completeAt).toBeLessThan(37010);
      expect(v.open).toMatchObject({ total: 471, askedRecently: [], neverAsked: 471, byRole: { other: 315, preload: 424 } });
      expect(a).toMatchObject({ status: "limit", limitReached: true, openAtFirstView: { total: 471 }, openAtObservationEnd: { total: 471 } });
    });
  });
});

describe("failures never end the run unnoticed", () => {
  it("no camera: the report says so, has null for every scene and for the mid profile, and is not complete", async () => {
    const w = base(); w.camAt = Infinity;
    const x = host(w), r = await runCombined(x.h, { ...BENCH_T, camMaxMs: 6000 });
    expect(r.complete).toBe(false);
    expect(r.errors).toEqual([{ step: "load.camera", message: "keine Kamera nach 6 s" }]);
    expect(r.scenarios).toEqual({ near: null, mid: null, overview: null, maxout: null });
    expect(r.midProfile).toBeNull();
    expect(checkReport(r)).toEqual([]);
  });
  it("a scene that throws is recorded, stays null, and the others are still measured", async () => {
    const w = base(); w.failScene = "overview";
    const r = await runCombined(host(w).h);
    expect(r.errors).toEqual([{ step: "scene.overview", message: "summary kaputt" }]);
    expect(r.scenarios["overview"]).toBeNull();
    expect(r.scenarios["maxout"]).not.toBeNull();
    expect(r.midProfile).not.toBeNull();
    expect(r.complete).toBe(false);
  });
  it("a hidden tab gives scenes without frames: figures are null, not 0, and the report names the cause", async () => {
    const w = base(); w.hiddenAt = 20000;
    const r = await runCombined(host(w).h, { ...BENCH_T, midMaxMs: 3000 });
    const late = r.scenarios["maxout"] as { frames: number; fps: unknown; seconds: unknown; frameInterval: Record<string, unknown>; drawTime: Record<string, unknown> };
    expect(late.frames).toBe(0);
    expect(late.fps).toBeNull(); expect(late.seconds).toBeNull();
    expect(late.frameInterval).toMatchObject({ n: 0, p50: null, p95: null, p99: null, max: null });
    expect(late.drawTime).toMatchObject({ n: 0, p50: null, max: null });
    expect(r.midProfile).toMatchObject({ warmedUp: false, complete: false });
    expect(r.complete).toBe(false);
    expect(r.limitations.join(" ")).toMatch(/zeitweise nicht sichtbar/);
    expect(r.environment.conditions.visibilityChanges).toEqual([{ at: 20000, hidden: true }]);
  });
});

describe("the report", () => {
  it("is one object with kind, version and every section of the schema", async () => {
    const r = await runCombined(host(base()).h);
    expect(r.kind).toBe(BENCH_KIND); expect(r.version).toBe(BENCH_VERSION); expect(BENCH_VERSION).toBe(2);
    expect(Object.keys(r)).toEqual(["kind", "version", "runId", "startedAt", "finishedAt", "complete", "device", "environment", "load", "scenarios", "midProfile", "memory", "flow", "errors", "limitations"]);
    expect(Object.keys(r.scenarios)).toEqual(["near", "mid", "overview", "maxout"]);
    expect(Object.keys(r.load)).toEqual(["navigation", "probe", "marks", "phase", "images", "timeline", "byKind", "cache", "firstView", "assets", "errors", "requests", "imageElements"]);
    expect(checkReport(r)).toEqual([]);
    expect(checkReport(JSON.parse(JSON.stringify(r)))).toEqual([]);
  });
  it("carries moments both as ms since navigation start and as wall-clock time", async () => {
    const r = await runCombined(host(base()).h);
    expect(r.startedAt).toEqual({ ms: 2400, iso: "2026-12-15T17:00:02.400Z" });
    expect(r.load.marks["map.data"]).toEqual({ ms: 4000, iso: "2026-12-15T17:00:04.000Z" });
    expect(r.environment.map).toEqual({ realm: "europe", villages: 59, ownVillage: false });
  });
  it("never claims a cold start and calls memory figures estimates", async () => {
    const r = await runCombined(host(base()).h);
    expect(r.load.cache).toMatchObject({ navigationType: "navigate", msFromNavigationToProbe: 2400 });
    expect(JSON.stringify(r)).not.toMatch(/"cold(Start)?":\s*true/i);
    expect(r.limitations.join(" ")).toMatch(/stellt der Lauf nicht her und behauptet es nicht/);
    expect(r.memory.jsHeapAvailable).toBe(false);
    expect(r.memory.samples.every((s) => s.jsHeapUsed === null)).toBe(true);
    expect(r.memory.estimateNote).toMatch(/Schätzwerte/);
    expect(r.memory.samples.map((s) => s.label)).toEqual(["load.end", "near.start", "near.end", "mid.start", "mid.end", "overview.start", "overview.end", "maxout.start", "maxout.end", "midProfile.end", "report"]);
  });
  it("checkReport finds a wrong version, a missing section and a figure that is not a number", () => {
    expect(checkReport(null)).toEqual(["kein Objekt"]);
    expect(checkReport({ kind: BENCH_KIND, version: 1 })).toEqual(expect.arrayContaining(["version", "load", "scenarios.near", "midProfile", "limitations"]));
    const bad = { kind: BENCH_KIND, version: 2, runId: "r", startedAt: null, device: {}, environment: {}, load: { navigation: null, images: {}, timeline: {}, firstView: null, assets: {}, errors: {}, requests: [] }, scenarios: { near: { fps: NaN }, mid: null, overview: null, maxout: null }, midProfile: null, memory: {}, limitations: [] };
    expect(checkReport(bad)).toEqual(["report.scenarios.near.fps: keine endliche Zahl"]);
  });
  it("nullDist turns the summary of nothing into nulls and leaves a real one alone", () => {
    expect(nullDist({ n: 0, mean: 0, p50: 0, p95: 0, p99: 0, max: 0 })).toEqual({ n: 0, mean: null, p50: null, p95: null, p99: null, max: null });
    expect(nullDist({ n: 3, mean: 1, p50: 1, p95: 2, p99: 2, max: 2 })).toEqual({ n: 3, mean: 1, p50: 1, p95: 2, p99: 2, max: 2 });
    expect(nullDist(undefined)).toBeNull();
  });
});

describe("handing the file over", () => {
  it("a phone never relies on a download nobody tapped: share sheet first, then download, then clipboard", () => {
    expect(exportPlan({ shareFiles: true, download: true, clipboard: true, touch: true })).toEqual({ auto: false, buttons: ["share", "download", "copy"] });
  });
  it("a phone without file sharing still gets a download button and the clipboard", () => {
    expect(exportPlan({ shareFiles: false, download: true, clipboard: true, touch: true })).toEqual({ auto: false, buttons: ["download", "copy"] });
    expect(exportPlan({ shareFiles: false, download: false, clipboard: true, touch: true })).toEqual({ auto: false, buttons: ["copy"] });
  });
  it("the scripted desktop run downloads by itself and keeps the button", () => {
    expect(exportPlan({ shareFiles: false, download: true, clipboard: false, touch: false })).toEqual({ auto: true, buttons: ["download"] });
  });
  it("no way at all is an empty list, not a pretended success", () => {
    expect(exportPlan({ shareFiles: false, download: false, clipboard: false, touch: true })).toEqual({ auto: false, buttons: [] });
  });
});
