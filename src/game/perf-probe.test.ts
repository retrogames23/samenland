// @vitest-environment jsdom
// The probe in a page: nothing happens without ?perf=1, the combined run (?perf=1&bench=1) starts its load capture
// while the module is evaluated and ends with buttons that hand over one JSON file, and the separate mid profile
// (?perf=1&bench=mid) is still there.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Probe = typeof import("./perf-probe");
const srcDesc = () => Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src")!;
const getter = (k: "complete" | "naturalWidth") => Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, k)!;
const origReady = { complete: getter("complete"), naturalWidth: getter("naturalWidth") };
const orig = { src: srcDesc(), setAttribute: Element.prototype.setAttribute, createElement: document.createElement, share: Object.getOwnPropertyDescriptor(navigator, "share"), canShare: Object.getOwnPropertyDescriptor(navigator, "canShare"), touch: Object.getOwnPropertyDescriptor(navigator, "maxTouchPoints") };
const perf = () => (window as unknown as { __perf?: Record<string, unknown> }).__perf;
async function open(query: string): Promise<Probe> {
  window.history.replaceState(null, "", `/${query}`);
  vi.resetModules();
  return await import("./perf-probe");
}
const overlay = () => Array.from(document.body.children).filter((e) => (e as HTMLElement).style.position === "fixed") as HTMLElement[];

// jsdom cannot follow a download link: the click is caught here, and the tests count it
let clicks: ReturnType<typeof vi.spyOn>;
beforeEach(() => { clicks = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {}); vi.useFakeTimers(); document.body.innerHTML = ""; delete (window as unknown as { __perf?: unknown }).__perf; delete (window as unknown as { __perfCam?: unknown }).__perfCam; });
afterEach(() => {
  vi.clearAllTimers(); vi.useRealTimers(); clicks.mockRestore();
  Object.defineProperty(HTMLImageElement.prototype, "src", orig.src);
  Object.defineProperty(HTMLImageElement.prototype, "complete", origReady.complete); Object.defineProperty(HTMLImageElement.prototype, "naturalWidth", origReady.naturalWidth);
  Element.prototype.setAttribute = orig.setAttribute; document.createElement = orig.createElement;
  for (const k of ["share", "canShare", "maxTouchPoints"] as const) { delete (navigator as unknown as Record<string, unknown>)[k]; }
});

describe("without ?perf=1", () => {
  for (const q of ["", "?bench=1", "?perf=0&bench=1", "?bench=mid"]) {
    it(`"${q}": no hook, no timer, no element, no global`, async () => {
      const p = await open(q);
      expect(p.perfOn()).toBe(false); expect(p.perfFine()).toBe(false);
      expect(srcDesc().set).toBe(orig.src.set);
      expect(getter("complete").get).toBe(origReady.complete.get); expect(getter("naturalWidth").get).toBe(origReady.naturalWidth.get);
      expect(Element.prototype.setAttribute).toBe(orig.setAttribute);
      expect(document.createElement).toBe(orig.createElement);
      expect(perf()).toBeUndefined();
      expect(vi.getTimerCount()).toBe(0);
      p.pMark("map.data", { realm: "europe" }); p.pImgRole("preload"); p.pFrame(3); p.pCount("x"); p.pBegin("a"); p.pEnd();
      const im = new Image(); im.src = "/assets/hut.webp";
      await vi.advanceTimersByTimeAsync(20000);
      expect(overlay()).toEqual([]);
      expect(perf()).toBeUndefined();
      const { loadCapture } = await import("./perf-load");
      expect(loadCapture()).toBeNull();
    });
  }
  it("?perf=0 keeps only the camera hook switch", async () => {
    const p = await open("?perf=0");
    expect(p.perfCamOn()).toBe(true); expect(p.perfOn()).toBe(false);
  });
});

describe("?perf=1 without a benchmark", () => {
  it("has the probe but neither load capture nor status line", async () => {
    await open("?perf=1");
    expect(perf()).toBeDefined();
    expect(srcDesc().set).toBe(orig.src.set);
    const { loadCapture } = await import("./perf-load");
    expect(loadCapture()).toBeNull();
    await vi.advanceTimersByTimeAsync(3000);
    expect(overlay()).toEqual([]);
  });
});

describe("?perf=1&bench=1", () => {
  it("installs the load capture while the module is evaluated — before any timer or effect has run", async () => {
    const p = await open("?perf=1&bench=1");
    const { loadCapture } = await import("./perf-load");
    const cap = loadCapture()!;
    expect(cap).not.toBeNull();
    expect(cap.initAt).toBeLessThanOrEqual(performance.now());
    expect(srcDesc().set).not.toBe(orig.src.set);
    expect(p.perfFine()).toBe(false); // the fine spans wait for the mid profile
  });
  it("captures an image request with its role, its end and its failure — without asking for anything itself", async () => {
    const p = await open("?perf=1&bench=1");
    const { loadCapture } = await import("./perf-load");
    const cap = loadCapture()!, fetched = vi.spyOn(globalThis, "fetch" as never);
    p.pImgRole("preload"); const a = new Image(); a.src = "/assets/a.webp"; p.pImgRole(null);
    const b = new Image(); b.src = "/assets/b.webp";
    const c = new Image(); c.src = "data:image/gif;base64,R0lGODlhAQABAAAAACw="; // inlined: no request, not counted
    expect(cap.pending()).toBe(2);
    await vi.advanceTimersByTimeAsync(40);
    a.dispatchEvent(new Event("load")); b.dispatchEvent(new Event("error"));
    const rows = cap.images();
    expect(rows.map((r) => [new URL(r.url).pathname, r.role, r.ok])).toEqual([["/assets/a.webp", "preload", true], ["/assets/b.webp", "other", false]]);
    expect(rows[0]!.done! - rows[0]!.set).toBeGreaterThanOrEqual(40);
    expect(rows.every((r) => r.drawn === null)).toBe(true); // loaded is not painted
    expect(cap.pending()).toBe(0);
    // the retry of a failed picture is a new assignment of the same element
    b.src = "/assets/b.webp?r=1";
    expect(cap.images().length).toBe(3); expect(cap.pending()).toBe(1);
    expect(fetched).not.toHaveBeenCalled();
    expect(document.querySelectorAll("img").length).toBe(0);
  });
  it("tells painted from loaded, takes the paint watcher out again, and leaves the canvas functions as they were", async () => {
    const calls: unknown[] = [];
    class Ctx { drawImage(im: unknown) { calls.push(im); } createPattern(im: unknown) { calls.push(im); return null; } fillRect() {} fill() {} stroke() {} fillText() {} strokeRect() {} }
    (globalThis as unknown as { CanvasRenderingContext2D: unknown }).CanvasRenderingContext2D = Ctx;
    const before = { di: Ctx.prototype.drawImage, cp: Ctx.prototype.createPattern, fr: Ctx.prototype.fillRect };
    try {
      await open("?perf=1&bench=1");
      const { loadCapture } = await import("./perf-load");
      const cap = loadCapture()!, g = new Ctx();
      expect(Ctx.prototype.drawImage).not.toBe(before.di); // watching from the start
      expect(Ctx.prototype.fillRect).toBe(before.fr);      // the draw-call counter is not installed outside the mid profile
      const ready = (im: HTMLImageElement) => { Object.defineProperty(im, "complete", { value: true }); Object.defineProperty(im, "naturalWidth", { value: 8 }); };
      const a = new Image(); a.src = "/assets/a.webp";
      const b = new Image(); b.src = "/assets/b.webp";
      const inline = new Image(); inline.src = "data:image/gif;base64,R0lGODlhAQABAAAAACw="; ready(inline);
      g.drawImage(a);                                       // not loaded yet: the game would not paint it, and it is not counted
      expect(cap.images().every((r) => r.drawn === null)).toBe(true);
      await vi.advanceTimersByTimeAsync(30);
      a.dispatchEvent(new Event("load")); ready(a);
      await vi.advanceTimersByTimeAsync(30);
      g.drawImage(a); g.drawImage(a); g.createPattern(inline);
      ready(b); g.createPattern(b);                         // complete, painted, its load event not delivered yet
      const [ra, rb] = cap.images();
      expect(ra!.done! - ra!.set).toBeGreaterThanOrEqual(30); expect(ra!.drawn! - ra!.done!).toBeGreaterThanOrEqual(30);
      expect(rb).toMatchObject({ ok: true }); expect(rb!.done).toBe(rb!.drawn);
      expect(cap.pending()).toBe(0);
      b.dispatchEvent(new Event("load"));
      expect(cap.pending()).toBe(0);                        // the late event is not counted a second time
      expect(cap.inlineDrawn()).toBe(1); expect(cap.images().length).toBe(2);
      expect(calls.length).toBe(5);                         // every call reached the real function
      cap.drawHook(false);
      expect(Ctx.prototype.drawImage).toBe(before.di); expect(Ctx.prototype.createPattern).toBe(before.cp);
      const c = new Image(); c.src = "/assets/c.webp"; ready(c); g.drawImage(c);
      expect(cap.images()[2]!.drawn).toBeNull();            // no longer watching
    } finally { delete (globalThis as unknown as { CanvasRenderingContext2D?: unknown }).CanvasRenderingContext2D; }
  });
  it("sees which open picture the page asks for — and takes that watcher out again with the paint watcher", async () => {
    await open("?perf=1&bench=1");
    const { loadCapture, openState } = await import("./perf-load");
    const cap = loadCapture()!;
    expect(cap.askAvailable).toBe(true);
    expect(getter("complete").get).not.toBe(origReady.complete.get);
    const wanted = new Image(); wanted.src = "/assets/hut.webp";        // the game's own element: asked before every paint
    const ahead = new Image(); ahead.src = "/assets/opera.webp";        // only loaded ahead: nobody asks
    const both = new Image(); both.src = "/assets/well.webp";
    await vi.advanceTimersByTimeAsync(50);
    expect(cap.images().every((r) => r.asked === null)).toBe(true);    // the capture's own look at an element is not a question
    const ready = (im: HTMLImageElement) => !!(im.complete && im.naturalWidth);
    expect(ready(wanted)).toBe(false); expect(both.naturalWidth).toBe(0);
    const t = performance.now();
    expect(cap.images().map((r) => r.asked)).toEqual([t, null, t]);
    let o = openState(cap.images(), t + 100, 4000, location.origin);
    expect(o).toMatchObject({ total: 3, neverAsked: 1 }); expect(o.askedRecently.map((a) => a.url)).toEqual(["/assets/hut.webp", "/assets/well.webp"]);
    // loaded: no longer open, a further question changes nothing
    wanted.dispatchEvent(new Event("load")); void wanted.complete;
    await vi.advanceTimersByTimeAsync(5000);
    o = openState(cap.images(), performance.now(), 4000, location.origin);
    expect(o).toMatchObject({ total: 2, neverAsked: 1, askedEarlier: 1, askedRecently: [] }); // well: asked five seconds ago, not since
    cap.drawHook(false);
    expect(getter("complete").get).toBe(origReady.complete.get); expect(getter("naturalWidth").get).toBe(origReady.naturalWidth.get);
    void ahead.complete;
    expect(cap.images()[1]!.asked).toBeNull();                         // no longer watching
  });
  it("notes each named moment once", async () => {
    const p = await open("?perf=1&bench=1");
    p.pMark("splash.shown"); await vi.advanceTimersByTimeAsync(500); p.pMark("splash.shown"); p.pMark("map.data", { realm: "europe", villages: 3 });
    const m = (perf()!["marks"] as () => Record<string, { t: number; detail?: unknown }>)();
    expect(Object.keys(m)).toEqual(["splash.shown", "map.data"]);
    expect(m["map.data"]!.t - m["splash.shown"]!.t).toBeGreaterThanOrEqual(500);
    expect(m["map.data"]!.detail).toEqual({ realm: "europe", villages: 3 });
  });

  /** Plays the whole run: a camera, a frame every 16 ms, map data after a second. */
  async function play(p: Probe, cams: string[]) {
    (window as unknown as { __perfCam: unknown }).__perfCam = (x: number, y: number, z: number) => { cams.push(`${x},${y},${z}`); };
    for (let i = 0; i < 6000 && !perf()!["result"]; i++) {
      p.pBegin("draw"); p.pFB("p2.tiles"); p.pFE(); p.pEnd(); p.pFrame(4);
      if (i === 60) p.pMark("map.data", { realm: "lab", villages: 2, ownVillage: false });
      await vi.advanceTimersByTimeAsync(16);
    }
    return perf()!["result"] as import("./perf-bench").BenchReport;
  }
  it("runs by itself to one report and shows its state in one status line", async () => {
    const p = await open("?perf=1&bench=1&benchtile=10,20&weather=clear&season=autumn&perfclock=2026-11-10T11:00:00Z");
    expect(overlay().length).toBe(1);
    const cams: string[] = [], r = await play(p, cams);
    const { checkReport, BENCH_KIND } = await import("./perf-bench");
    expect(r).toBeDefined();
    expect(checkReport(r)).toEqual([]);
    expect(r.kind).toBe(BENCH_KIND); expect(r.complete).toBe(true); expect(r.errors).toEqual([]);
    expect(cams).toEqual(["10,20,2.6", "10,20,0.8", "10,20,0.12", "10,20,0.025", "10,20,0.8"]);
    expect(r.environment.params).toMatchObject({ perf: "1", bench: "1", benchtile: "10,20", weather: "clear", season: "autumn", perfclock: "2026-11-10T11:00:00Z" });
    expect(r.environment.conditions).toMatchObject({ clockPinnedTo: "2026-11-10T11:00:00Z", weather: "clear", season: "autumn", tile: [10, 20] });
    expect(r.environment.map).toEqual({ realm: "lab", villages: 2, ownVillage: false });
    // the fine span is recorded in the mid profile only
    for (const s of Object.values(r.scenarios) as { spans: Record<string, unknown> }[]) expect(Object.keys(s.spans)).toEqual(["draw"]);
    const mid = r.midProfile as unknown as { spans: Record<string, unknown>; measuredFrames: number; warmupFrames: number; top3: { span: string }[]; frames: unknown[]; complete: boolean };
    expect(Object.keys(mid.spans).sort()).toEqual(["draw", "p2.tiles"]);
    expect(mid).toMatchObject({ warmupFrames: 20, complete: true });
    expect(mid.measuredFrames).toBeGreaterThanOrEqual(120);
    expect(mid.frames.length).toBe(mid.measuredFrames + 1);
    expect(mid.top3.length).toBe(2);
    expect(p.perfFine()).toBe(false); // switched off again afterwards
    // jsdom has neither request timing nor a JS heap: null, never 0
    expect(r.load.navigation).toBeNull();
    expect(r.load.images.requests).toMatchObject({ total: 0, transferBytes: null, fromCache: null, firstStart: null });
    expect(r.memory.samples.every((s) => s.jsHeapUsed === null && s.jsHeapTotal === null)).toBe(true);
    // no picture was ever painted here: the view has no moment of completion, and that is said, not guessed
    expect(r.load.firstView).toMatchObject({ status: "complete", usedImages: 0, imagesDisplayedAt: null, completeAt: null, complete: null, lowerBoundAt: null, relevanceKnown: true });
    expect(r.load.assets).toMatchObject({ status: "settled", limitReached: false, openAtObservationEnd: { total: 0 } });
    expect(r.version).toBe(2);
    expect(JSON.parse(perf()!["resultJson"] as string)).toEqual(JSON.parse(JSON.stringify(r)));
    const box = overlay()[0]!;
    expect(box.querySelector("span")!.textContent).toMatch(/^Benchmark fertig · \d+ kB/);
  });
  it("on a phone nothing downloads by itself: the share button hands over the one JSON file", async () => {
    const shared: { files: File[]; title: string }[] = [];
    Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: 5 });
    Object.defineProperty(navigator, "canShare", { configurable: true, value: (d: { files?: File[] }) => !!d.files?.length && d.files[0]!.type === "application/json" });
    Object.defineProperty(navigator, "share", { configurable: true, value: (d: { files: File[]; title: string }) => { shared.push(d); return Promise.resolve(); } });
    const mk = vi.fn(() => "blob:x"); (URL as unknown as { createObjectURL: unknown }).createObjectURL = mk;
    const p = await open("?perf=1&bench=1"), r = await play(p, []);
    const box = overlay()[0]!, buttons = Array.from(box.querySelectorAll("button"));
    expect(buttons.map((b) => b.textContent)).toEqual(["Teilen / In Dateien sichern", "Herunterladen"]);
    expect(clicks).not.toHaveBeenCalled(); // no download without a tap
    expect(box.style.pointerEvents).toBe("auto");
    buttons[0]!.click(); await vi.advanceTimersByTimeAsync(1);
    expect(shared.length).toBe(1);
    const f = shared[0]!.files[0]!;
    expect(f.name).toMatch(/^samenland-bench-\d{4}-\d\d-\d\dT[\d-]+Z\.json$/); expect(f.type).toBe("application/json");
    expect(f.size).toBe(Buffer.byteLength(perf()!["resultJson"] as string)); expect(JSON.parse(perf()!["resultJson"] as string).runId).toBe(r.runId);
    expect(box.querySelector("span")!.textContent).toMatch(/geteilt/);
    buttons[1]!.click();
    expect(clicks).toHaveBeenCalledTimes(1); expect(mk).toHaveBeenCalledTimes(1);
    delete (URL as unknown as { createObjectURL?: unknown }).createObjectURL;
  });
  it("a cancelled share sheet is said, and the other button still works", async () => {
    Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: 5 });
    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
    Object.defineProperty(navigator, "share", { configurable: true, value: () => Promise.reject(Object.assign(new Error("x"), { name: "AbortError" })) });
    const p = await open("?perf=1&bench=1"); await play(p, []);
    const box = overlay()[0]!; box.querySelectorAll("button")[0]!.click(); await vi.advanceTimersByTimeAsync(1);
    expect(box.querySelector("span")!.textContent).toMatch(/Teilen nicht abgeschlossen \(AbortError\)/);
    expect(box.querySelectorAll("button").length).toBe(2);
  });
  it("on a desktop without touch the file downloads by itself and the button stays", async () => {
    (URL as unknown as { createObjectURL: unknown }).createObjectURL = () => "blob:x";
    const p = await open("?perf=1&bench=1"); await play(p, []);
    expect(clicks).toHaveBeenCalledTimes(1);
    expect(Array.from(overlay()[0]!.querySelectorAll("button")).map((b) => b.textContent)).toEqual(["Herunterladen"]);
    delete (URL as unknown as { createObjectURL?: unknown }).createObjectURL;
  });
  it("a game that never comes up ends in a visible, incomplete report — not in silence", async () => {
    await open("?perf=1&bench=1");
    await vi.advanceTimersByTimeAsync(125000);
    const r = perf()!["result"] as import("./perf-bench").BenchReport;
    expect(r.complete).toBe(false);
    expect(r.errors[0]).toMatchObject({ step: "load.camera" });
    expect(overlay()[0]!.querySelector("span")!.textContent).toMatch(/Benchmark unvollständig \(1 Fehler\)/);
  });
});

describe("?perf=1&bench=mid (the separate mid profile)", () => {
  it("still has its own start and stop, its two buttons, fine spans from the start, and no load capture", async () => {
    const p = await open("?perf=1&bench=mid&midauto=0");
    expect(p.perfFine()).toBe(true);
    expect(typeof perf()!["midStart"]).toBe("function"); expect(typeof perf()!["midStop"]).toBe("function");
    expect(Array.from(document.querySelectorAll("button")).map((b) => b.textContent)).toEqual(["Mid-Messung starten", "Stoppen & exportieren"]);
    expect(srcDesc().set).toBe(orig.src.set);
    const { loadCapture } = await import("./perf-load");
    expect(loadCapture()).toBeNull();
  });
  it("still warms up 20 frames, measures, stops by itself and exports the same format", async () => {
    (URL as unknown as { createObjectURL: unknown }).createObjectURL = () => "blob:x";
    const p = await open("?perf=1&bench=mid");
    const cams: string[] = [];
    (window as unknown as { __perfCam: unknown }).__perfCam = (x: number, y: number, z: number) => { cams.push(`${x},${y},${z}`); };
    for (let i = 0; i < 1200 && !clicks.mock.calls.length; i++) { p.pBegin("draw"); p.pFB("p2.tiles"); p.pFE(); p.pEnd(); p.pFrame(4); await vi.advanceTimersByTimeAsync(16); }
    expect(cams).toEqual(["324,442,0.8"]);
    expect(clicks).toHaveBeenCalledTimes(1);
    expect(document.querySelector("span")!.textContent).toMatch(/^Fertig: \d+ Frames exportiert$/);
    expect(perf()!["result"]).toBeUndefined(); // not the combined run
    delete (URL as unknown as { createObjectURL?: unknown }).createObjectURL;
  });
});
