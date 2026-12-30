/**
 * The combined diagnostic run (?perf=1&bench=1): load capture → first view → four zoom scenes → mid profile → one
 * report. Pure orchestration over a host interface, so the whole run can be replayed in a test with a made-up clock;
 * perf-probe.ts supplies the real host. Nothing here runs without ?perf=1.
 */
import { firstView, firstViewStatus, lastWaitFrame, openState, requestTimeline, summarizeImages, type FrameLike, type ImgRow, type OpenState, type ResRow } from "./perf-load";

export const BENCH_KIND = "samenland-bench";
/** Raise when a field changes meaning or disappears; adding a field keeps the number. */
// 2: the first view and the loading of all pictures are judged apart (load.firstView.status, load.assets); gone are
//    load.firstView.settled / completeAt-as-lower-bound and load.phase.settled / pendingImagesAtEnd.
export const BENCH_VERSION = 2;
export const BENCH_SCENES: readonly (readonly [string, number])[] = [["near", 2.6], ["mid", 0.8], ["overview", 0.12], ["maxout", 0.025]];
export const BENCH_T = {
  /** per scene: wait after the camera jump, then the measured window (both as in the former ?bench=1) */ settleMs: 4000, measureMs: 8000,
  midZoom: 0.8, midWarm: 20, midMin: 120, /** measured mid frames after which the profile stops (as the former automatic stop) */ midStop: 360,
  /** the first view counts as complete after this long without a first paint or a bake; all pictures as loaded after this long without a request ending */ quietMs: 2000,
  /** an open request the drawing code asked for within this time is one the view waits for (it asks every frame, a baked chunk at least every 2 s) */ askedMs: 4000,
  /** upper limits, so the run never hangs */ camMaxMs: 120000, frameMaxMs: 30000, mapMaxMs: 60000, loadMaxMs: 120000, midMaxMs: 90000,
  pollMs: 250,
};
export const DEFAULT_TILE = "306,420", DEFAULT_MID_TILE = "324,442";

export type MemRow = { label: string; t: number; jsHeapUsed: number | null; jsHeapTotal: number | null; estGfxBytes: number; liveCanvases: number; liveBitmaps: number; cacheBytes: number; censusMs: number };
type Known<K extends string, V> = { [P in K]?: V } & Record<string, V | undefined>;
export type BenchParams = Known<"benchtile" | "midtile" | "benchloadmax" | "perfdetail" | "perfclock" | "weather" | "season", string>;
export type ProbeSummary = Known<"seconds" | "fps" | "frameInterval" | "drawTime" | "spans" | "countsPerFrame" | "evictions" | "caches" | "bytes" | "graphics", unknown>;
export type LoadSource = {
  initAt: number; observer: boolean; bufferFull: () => boolean;
  resources: () => ResRow[]; images: () => ImgRow[]; pending: () => number;
  lastActivity: () => number; lastFirstDraw: () => number | null; inlineDrawn: () => number; drawHook: (on: boolean) => void; askAvailable: boolean;
};
export type BenchHost = {
  /** ms since navigation start */ now: () => number;
  /** real wall-clock moment of navigation start (ms since 1970), untouched by ?perfclock */ timeOrigin: number;
  sleep: (ms: number) => Promise<void>;
  cam: () => ((tx: number, ty: number, zoom: number) => void) | null;
  /** the frames recorded since the last reset (live array) */ frames: () => FrameLike[];
  reset: (name: string) => void;
  summary: () => ProbeSummary;
  memory: (label: string) => MemRow;
  /** switches the fine spans and the draw-call counter; returns whether the address had them on anyway */ setFine: (on: boolean) => boolean;
  midData: () => Known<"measuredFrames", unknown>;
  marks: () => Record<string, { t: number; detail?: unknown }>;
  load: LoadSource | null;
  /** tab hidden / shown again during the run */ visibility: () => { t: number; hidden: boolean }[];
  status: (phase: string, text: string) => void;
  params: BenchParams;
  runId: string; origin: string;
  device: () => Record<string, unknown>;
  environment: () => Record<string, unknown>;
  navigation: () => Known<"type", unknown> | null;
};

const r1 = (v: number) => Math.round(v * 10) / 10;
const tile = (s: string | undefined, fallback: string): [number, number] => {
  const a = (s ?? fallback).split(",").map(Number);
  return Number.isFinite(a[0]) && Number.isFinite(a[1]) ? [a[0]!, a[1]!] : (fallback.split(",").map(Number) as [number, number]);
};
/** A distribution over nothing has no percentiles: every figure becomes null instead of the 0 the probe's summary gives. */
export function nullDist(d: unknown): Record<string, number | null> | null {
  if (!d || typeof d !== "object") return null;
  const o = d as Record<string, number>;
  if (o["n"]) return { ...o };
  return Object.fromEntries(Object.keys(o).map((k) => [k, k === "n" ? 0 : null]));
}

export type BenchReport = Awaited<ReturnType<typeof runCombined>>;
export async function runCombined(host: BenchHost, T: typeof BENCH_T = BENCH_T) {
  const at = (ms: number | null | undefined) => (ms === null || ms === undefined ? null : { ms: r1(ms), iso: new Date(host.timeOrigin + ms).toISOString() });
  const flow: { step: string; at: number }[] = [], errors: { step: string; message: string }[] = [], memory: MemRow[] = [];
  const step = (name: string, text: string) => { flow.push({ step: name, at: r1(host.now()) }); host.status(name, text); };
  const until = async (cond: () => boolean, maxMs: number) => { const t0 = host.now(); for (;;) { if (cond()) return true; if (host.now() - t0 >= maxMs) return false; await host.sleep(T.pollMs); } };
  const guard = async <R,>(name: string, f: () => Promise<R>): Promise<R | null> => { try { return await f(); } catch (e) { errors.push({ step: name, message: e instanceof Error ? e.message : String(e) }); return null; } };
  const mem = (label: string) => { try { memory.push(host.memory(label)); } catch { /* a failed sample never stops the run */ } };
  const P = host.params, started = host.load ? host.load.initAt : host.now();
  const loadMax = Number(P.benchloadmax) > 0 ? Number(P.benchloadmax) * 1000 : T.loadMaxMs;

  // ---- 1. load: wait for the game, then watch two things apart — the first view, and all picture requests ----
  let camOk = false, frameOk = false, mapOk = false, loadEnd: number | null = null, inlineAtEnd: number | null = null, obsFrom: number | null = null;
  /** first view: the moment it was judged complete (null = the limit came first), and the requests open then */
  let fvAt = null as number | null, fvOpen = null as OpenState | null;
  /** all pictures: the moment the last request ended (null = the limit came first), and the requests open at the end */
  let assetsSettled = false as boolean, assetsAt = null as number | null, openEnd = null as OpenState | null;
  await guard("load", async () => {
    step("load.camera", "Warte auf das Spiel …");
    camOk = await until(() => !!host.cam(), T.camMaxMs);
    if (!camOk) { errors.push({ step: "load.camera", message: `keine Kamera nach ${T.camMaxMs / 1000} s` }); return; }
    step("load.first-frame", "Warte auf das erste Bild …");
    frameOk = await until(() => host.frames().length > 0, T.frameMaxMs);
    step("load.map", "Warte auf die Kartendaten …");
    mapOk = await until(() => !!host.marks()["map.data"], T.mapMaxMs);
    step("load.observe", `Erste Ansicht lädt … (höchstens ${Math.round(loadMax / 1000)} s)`);
    const t0 = host.now(), L = host.load; obsFrom = t0;
    await until(() => {
      const n = host.now(), quiet = (t: number | null | undefined) => t === null || t === undefined || n - t >= T.quietMs;
      if (fvAt === null && mapOk && n - t0 >= T.quietMs && quiet(host.marks()["map.data"]?.t) && quiet(lastWaitFrame(host.frames())) && (!L || quiet(L.lastFirstDraw()))) {
        // nothing was painted for the first time and nothing baked for a while. Complete — unless a picture the
        // drawing code keeps asking for is still on its way. Requests nobody asks for do not count here.
        const open = L ? openState(L.images(), n, T.askedMs, host.origin) : null;
        if (!open || open.askedRecently.length === 0) {
          fvAt = n; fvOpen = open; inlineAtEnd = L ? L.inlineDrawn() : null;
          if (L && L.pending() > 0) step("load.assets", "Erste Ansicht fertig – übrige Bilder laden noch …");
        }
      }
      // all pictures: judged anew at every look — a pause between two loaders is not the end, a later request opens it again
      assetsSettled = !!L && L.pending() === 0 && quiet(L.lastActivity());
      return fvAt !== null && (!L || assetsSettled);
    }, loadMax);
    loadEnd = host.now();
    assetsAt = L && assetsSettled ? L.lastActivity() : null;
    openEnd = L ? openState(L.images(), loadEnd, T.askedMs, host.origin) : null;
    if (fvAt === null) { fvOpen = openEnd; inlineAtEnd = L ? L.inlineDrawn() : null; }
  });
  // the watchers of the load phase leave before any frame is measured
  try { host.load?.drawHook(false); } catch { /* ignore */ }
  if (loadEnd === null) loadEnd = host.now();
  const framesAtLoadEnd = host.frames().length;
  const fv = guard0(() => firstView(host.load ? host.load.images() : [], host.frames().map((f) => ({ t: f.t, counts: f.counts })), host.marks()["map.data"]?.t ?? null, fvAt ?? loadEnd!, host.origin));
  const fvState = firstViewStatus(fvAt !== null, fvOpen, !!host.load && host.load.askAvailable);
  mem("load.end");

  // ---- 2. the four zoom scenes ----
  const [tx, ty] = tile(P.benchtile, DEFAULT_TILE);
  const scenarios: Record<string, unknown> = Object.fromEntries(BENCH_SCENES.map(([n]) => [n, null]));
  if (camOk) for (const [name, zoom] of BENCH_SCENES) {
    await guard(`scene.${name}`, async () => {
      step(`scene.${name}`, `Szene ${name} (Zoom ${zoom}) …`);
      host.cam()!(tx, ty, zoom);
      await host.sleep(T.settleMs);
      mem(`${name}.start`);
      host.reset(name); const t0 = host.now();
      await host.sleep(T.measureMs);
      const s = host.summary(), frames = host.frames().length, t1 = host.now();
      mem(`${name}.end`);
      scenarios[name] = {
        zoom, tile: [tx, ty], startedAt: at(t0), endedAt: at(t1), settleMs: T.settleMs, measureMs: T.measureMs,
        frames, seconds: frames > 1 ? s.seconds : null, fps: frames > 1 ? s.fps : null,
        frameInterval: nullDist(s.frameInterval), drawTime: nullDist(s.drawTime),
        spans: s.spans ?? null, countsPerFrame: s.countsPerFrame ?? null, evictions: s.evictions ?? null,
        caches: s.caches ?? null, cacheBytes: s.bytes ?? null, graphics: s.graphics ?? null,
      };
    });
  }

  // ---- 3. the mid profile with the fine spans (only now switched on) ----
  let midProfile: Record<string, unknown> | null = null;
  if (camOk) await guard("mid", async () => {
    const [mx, my] = tile(P.midtile ?? P.benchtile, DEFAULT_MID_TILE);
    step("mid.warm", "Mid-Profil: Aufwärmen …");
    const was = host.setFine(true);
    try {
      host.cam()!(mx, my, T.midZoom); host.reset("mid.warm");
      const warm = await until(() => host.frames().length >= T.midWarm, T.midMaxMs);
      step("mid.measure", "Mid-Profil: Messung …");
      host.reset("mid"); const t0 = host.now();
      const full = warm && await until(() => host.frames().length > T.midStop, T.midMaxMs);
      const d = host.midData(), n = Number(d.measuredFrames) || 0;
      mem("midProfile.end");
      midProfile = { ...d, tile: [mx, my], startedAt: at(t0), endedAt: at(host.now()), warmedUp: warm, reachedStop: full, complete: warm && n >= T.midMin, fineSpansOnlyHere: !was };
    } finally { if (!was) host.setFine(false); }
  });

  // ---- 4. the report ----
  step("report", "Bericht wird zusammengestellt …");
  const L = host.load, res = L ? guard0(() => L.resources()) ?? [] : [], imgs = L ? guard0(() => L.images()) ?? [] : [];
  const marks = host.marks(), nav = guard0(() => host.navigation());
  const strip = (u: string) => (host.origin && u.startsWith(host.origin) ? u.slice(host.origin.length) : u);
  const kinds: Record<string, { requests: number; transferBytes: number | null; fromCache: number | null }> = {};
  for (const r of res) {
    const k = (kinds[r.kind] ??= { requests: 0, transferBytes: null, fromCache: null });
    k.requests++;
    if (r.transfer !== null) k.transferBytes = (k.transferBytes ?? 0) + r.transfer;
    if (r.cache !== null) k.fromCache = (k.fromCache ?? 0) + (r.cache === "cache" ? 1 : 0);
  }
  const vis = host.visibility(), finishedAt = host.now();
  const limitations: string[] = [
    "Die Messsonde wird mit dem Skript der Seite ausgewertet. Alles davor (Verbindungsaufbau, HTML, CSS, Skript) stammt aus den Zeitangaben des Browsers, nicht aus eigener Messung.",
    "Angezeigt heißt: zum ersten Mal auf eine Zeichenfläche gemalt (auch auf eine vorbereitete Kachel). Der Zeitpunkt, zu dem das Gerät das Bild auf den Bildschirm bringt, liegt bis zu einem Frame später und ist im Browser nicht messbar.",
    "Zur ersten Ansicht zählt, was gemalt wurde, während die Kamera stand, bis die Ansicht als vollständig galt. Figuren und Tiere, die in dieser Zeit erst ins Bild laufen, zählen mit.",
    "Ob eine offene Bildanforderung zur ersten Ansicht gehört, wird daran erkannt, dass der Zeichencode das Bildelement nach seiner Bereitschaft fragt (complete, naturalWidth) — so prüft das Spiel jedes Bild, bevor es malt. Eine Anforderung, nach der niemand fragt, hält die erste Ansicht nicht auf.",
    "Die Rolle der Bildanforderungen kennt nur den Start-Vorlader (preload) und Bilder der Seite (document). Der Gebäude-Vorlader und die Nachlader bei Bedarf sind als other zusammengefasst.",
    "Speicherangaben sind Schätzwerte aus Breite × Höhe × 4 der Zeichenflächen und Bitmaps, die seit dem Einschalten der Sonde erzeugt wurden — nicht der Arbeitsspeicher des Geräts. Der JS-Heap ist nur in Chromium verfügbar, sonst null.",
    "Ob die Seite aus einem leeren Zwischenspeicher kam, stellt der Lauf nicht her und behauptet es nicht: load.cache zeigt nur, was der Browser je Anforderung meldet.",
  ];
  if (!L) limitations.push("Lade-Erfassung nicht verfügbar: load.images, load.requests und load.firstView sind leer oder null.");
  if (L && !L.observer) limitations.push("Kein PerformanceObserver: Anforderungen wurden aus dem Puffer des Browsers gelesen; bei vollem Puffer fehlen Einträge.");
  if (L?.bufferFull()) limitations.push("Der Puffer des Browsers für Anforderungen lief voll: Einträge können fehlen.");
  if (L && res.filter((r) => r.kind === "image").every((r) => r.transfer === null)) limitations.push("Der Browser meldet keine Übertragungsgrößen: Bytes und Herkunft aus dem Zwischenspeicher sind null.");
  { const open = new Set(imgs.filter((i) => i.ok === null).map((i) => i.url)).size; if (open) limitations.push(`Am Ende des Laufs luden noch ${open} Bilder. Der Browser meldet eine Anforderung erst, wenn sie abgeschlossen ist: load.images.requests und load.requests enthalten diese noch nicht.`); }
  if (fvState.status === "incomplete") limitations.push(`Erste Ansicht unvollständig nach ${Math.round(loadMax / 1000)} s: ${fvState.reasons.join(" ")} load.firstView.lowerBound ist eine Untergrenze.`);
  if (fvState.status === "uncertain") limitations.push(`Erste Ansicht unsicher: ${fvState.reasons.join(" ")}`);
  if (L && !assetsSettled) limitations.push(`Das Laden aller Bilder war nach ${Math.round(loadMax / 1000)} s nicht abgeschlossen (${openEnd ? openEnd.total : "?"} Adressen offen): Die Szenen liefen, während noch geladen wurde.`);
  { const cap = Number(host.environment()["frameCap"]); if (cap > 0 && framesAtLoadEnd >= cap) limitations.push(`Die Ladephase erreichte die Obergrenze von ${cap} aufgezeichneten Frames: spätere Frames der ersten Ansicht fehlen.`); }
  if (!mapOk && camOk) limitations.push("Kein Zeitpunkt für die Kartendaten: die erste Ansicht hat keinen Abschlusszeitpunkt.");
  if (vis.some((v) => v.hidden)) limitations.push("Die Seite war während des Laufs zeitweise nicht sichtbar: der Browser malt dann nicht, betroffene Szenen sind unbrauchbar.");
  if (P.perfdetail === "1") limitations.push("perfdetail=1: die feinen Messpunkte liefen im ganzen Lauf mit, auch in den vier Szenen.");
  mem("report");
  const finished = finishedAt;
  return {
    kind: BENCH_KIND, version: BENCH_VERSION, runId: host.runId,
    startedAt: at(started), finishedAt: at(finished),
    // every part of the run was carried out; whether the first view and the loading finished is said in load.firstView.status and load.assets.status
    complete: camOk && errors.length === 0 && BENCH_SCENES.every(([n]) => scenarios[n] !== null) && !!midProfile && (midProfile as { complete?: boolean }).complete === true,
    device: host.device(),
    environment: {
      ...host.environment(), params: P,
      map: marks["map.data"]?.detail ?? null,
      // the file names carry the build's content hash: two runs with the same names ran the same build
      buildFiles: res.filter((r) => r.kind === "script" || r.kind === "style").map((r) => strip(r.url)),
      conditions: {
        clockPinnedTo: P.perfclock ?? null, weather: P.weather ?? null, season: P.season ?? null,
        tile: [tx, ty], midTile: tile(P.midtile ?? P.benchtile, DEFAULT_MID_TILE), fineSpansWholeRun: P.perfdetail === "1",
        sceneSettleMs: T.settleMs, sceneMeasureMs: T.measureMs, loadMaxMs: loadMax, quietMs: T.quietMs,
        visibilityChanges: vis.map((v) => ({ at: r1(v.t), hidden: v.hidden })),
      },
    },
    load: {
      navigation: nav,
      probe: { initAt: at(L ? L.initAt : null), captureAvailable: !!L, observer: L ? L.observer : null, bufferFull: L ? L.bufferFull() : null },
      marks: Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, at(v.t)])),
      phase: { cameraAt: at(flow.find((f) => f.step === "load.first-frame")?.at ?? null), observedFrom: at(obsFrom), endedAt: at(loadEnd), limitMs: loadMax, gotCamera: camOk, gotFrame: frameOk, gotMapData: mapOk },
      images: summarizeImages(res, imgs, host.origin),
      timeline: requestTimeline(res),
      byKind: kinds,
      cache: {
        navigationType: nav ? (nav.type ?? null) : null,
        msFromNavigationToProbe: L ? r1(L.initAt) : null,
        note: "Beobachtung je Anforderung, keine Aussage über einen hergestellten Kaltstart.",
      },
      // 1. the first village view: is it painted completely, and when
      firstView: fv ? {
        status: fvState.status, reasons: fvState.reasons,
        /** when the view was complete (the last first paint or bake); null unless status is complete or uncertain */
        completeAt: fvAt !== null ? fv.lastProgressAt : null, complete: at(fvAt !== null ? fv.lastProgressAt : null),
        /** status incomplete: the last progress seen before the limit — the view was complete no earlier than this */
        lowerBoundAt: fvAt === null ? fv.lastProgressAt : null, lowerBound: at(fvAt === null ? fv.lastProgressAt : null),
        /** when the run judged it (completeAt plus the quiet time it waited to be sure); null when the limit came first */
        judgedAt: fvAt === null ? null : r1(fvAt), limitReached: fvAt === null, relevanceKnown: !!L && L.askAvailable,
        firstFrameAt: fv.firstFrameAt, firstFrame: at(fv.firstFrameAt), mapDataAt: fv.mapDataAt, firstFrameWithMapAt: fv.firstFrameWithMapAt,
        usedImages: fv.usedImages, inlineImagesDrawn: inlineAtEnd, imagesLoadedAt: fv.imagesLoadedAt, imagesDisplayedAt: fv.imagesDisplayedAt, lastBakeAt: fv.lastBakeAt,
        /** the image requests open at that moment (judgedAt, or the limit): the ones the view waits for, and the rest */
        open: fvOpen, images: fv.images,
      } : null,
      // 2. all picture requests the page made, whatever they are for
      assets: {
        status: !L ? "unavailable" : assetsSettled ? "settled" : "limit",
        /** when the last picture request ended (not the moment the run noticed); null unless settled */
        settledAt: assetsAt === null ? null : r1(assetsAt), settled: at(assetsAt),
        limitReached: L ? !assetsSettled : null, limitMs: loadMax, observedFrom: at(obsFrom), observedUntil: at(loadEnd),
        openAtFirstView: fvOpen ? { total: fvOpen.total, byRole: fvOpen.byRole } : null,
        openAtObservationEnd: openEnd ? { total: openEnd.total, byRole: openEnd.byRole, askedRecently: openEnd.askedRecently.length, askedEarlier: openEnd.askedEarlier, neverAsked: openEnd.neverAsked, inDocument: openEnd.inDocument } : null,
        openAtReport: L ? (() => { const o = openState(imgs, finishedAt, T.askedMs, host.origin); return { total: o.total, byRole: o.byRole }; })() : null,
      },
      errors: { failedImages: imgs.filter((i) => i.ok === false).map((i) => ({ url: strip(i.url), role: i.role, at: i.done === null ? null : r1(i.done) })), httpErrors: res.filter((r) => r.status !== null && r.status >= 400).map((r) => ({ url: strip(r.url), status: r.status })) },
      requests: res.map((r) => ({ url: strip(r.url), kind: r.kind, start: r1(r.start), end: r.end === null ? null : r1(r.end), transfer: r.transfer, encoded: r.encoded, decoded: r.decoded, cache: r.cache, status: r.status })),
      imageElements: imgs.map((i) => ({ url: strip(i.url), role: i.role, set: r1(i.set), done: i.done === null ? null : r1(i.done), ok: i.ok, drawn: i.drawn === null ? null : r1(i.drawn), asked: i.asked === null ? null : r1(i.asked), inDocument: i.inDocument })),
    },
    scenarios, midProfile,
    memory: {
      jsHeapAvailable: memory.some((m) => m.jsHeapUsed !== null),
      estimateNote: "estGfxBytes und cacheBytes sind Schätzwerte (Breite × Höhe × 4), kein gemessener Gerätespeicher.",
      samples: memory.map((m) => ({ ...m, t: r1(m.t), censusMs: r1(m.censusMs) })),
    },
    flow, errors, limitations,
  };
}
function guard0<R>(f: () => R): R | null { try { return f(); } catch { return null; } }

/** The fields every report of this version carries; a missing one is a broken report. Returns the list of faults. */
export function checkReport(r: unknown): string[] {
  const bad: string[] = [], o = r as Record<string, unknown>;
  if (!o || typeof o !== "object") return ["kein Objekt"];
  if (o["kind"] !== BENCH_KIND) bad.push("kind");
  if (o["version"] !== BENCH_VERSION) bad.push("version");
  for (const k of ["runId", "startedAt", "device", "environment", "load", "scenarios", "midProfile", "memory", "limitations"]) if (!(k in o)) bad.push(k);
  const sc = (o["scenarios"] ?? {}) as Record<string, unknown>;
  for (const [n] of BENCH_SCENES) if (!(n in sc)) bad.push(`scenarios.${n}`);
  const ld = (o["load"] ?? {}) as Record<string, unknown>;
  for (const k of ["navigation", "images", "timeline", "firstView", "assets", "errors", "requests"]) if (!(k in ld)) bad.push(`load.${k}`);
  const walk = (v: unknown, path: string) => {
    if (typeof v === "number" && !Number.isFinite(v)) bad.push(`${path}: keine endliche Zahl`);
    else if (v === undefined) bad.push(`${path}: undefined`);
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  walk(o, "report");
  return bad;
}

export type ExportCaps = { shareFiles: boolean; download: boolean; clipboard: boolean; touch: boolean };
/**
 * How the finished report leaves the page. A download without a tap is tried only where no touch screen is in play
 * (the scripted desktop run); on a phone the browser may block or silently drop it, so the buttons are the way there:
 * share sheet first (saves to Files, sends by mail or message), then a plain download, then the clipboard.
 */
export function exportPlan(c: ExportCaps): { auto: boolean; buttons: ("share" | "download" | "copy")[] } {
  const buttons: ("share" | "download" | "copy")[] = [];
  if (c.shareFiles) buttons.push("share");
  if (c.download) buttons.push("download");
  if (c.clipboard) buttons.push("copy");
  return { auto: c.download && !c.touch, buttons };
}
