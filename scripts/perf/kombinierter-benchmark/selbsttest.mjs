// Selbsttest des kombinierten Benchmarks (?perf=1&bench=1) in einem echten Browser (Chrome, ferngesteuert über CDP).
// Der Lauf startet die Seite, wartet auf den fertigen Bericht und vergleicht ihn mit dem, was der Browser von außen
// meldet (Netz-Mitschnitt) und mit einer zweiten, unabhängigen Zählung der gezeichneten Bilder.
//
//   node selbsttest.mjs <name>      env: BASE (http://127.0.0.1:3000), DEVICE=phone|desktop, NET=none|4g|slow,
//                                        WARM=1 (danach zweiter Aufruf im selben Profil), QUERY (weitere Parameter),
//                                        OUT (Zielordner), MODE=mid (prüft stattdessen ?perf=1&bench=mid)
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const OUT = process.env.OUT ?? "/tmp/kb/out"; fs.mkdirSync(OUT, { recursive: true });
const NAME = process.argv[2] ?? "lauf", DEV = process.env.DEVICE ?? "phone", NET = process.env.NET ?? "none", MODE = process.env.MODE ?? "1";
const BASE = process.env.BASE ?? "http://127.0.0.1:3000";
const QUERY = process.env.QUERY ?? "benchtile=324,442&weather=clear&season=autumn&perfclock=2026-11-10T11:00:00Z";
const port = 9300 + Math.floor(Math.random() * 500), prof = fs.mkdtempSync(path.join(OUT, "prof-"));
const chrome = spawn("google-chrome", ["--headless=new", `--remote-debugging-port=${port}`, "--no-sandbox", `--user-data-dir=${prof}`, "--no-first-run", "--mute-audio", "--no-proxy-server",
  "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1", "--enable-precise-memory-info", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ver; for (let i = 0; i < 50; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); break; } catch { await sleep(200); } }
const ws = new WebSocket(ver.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let serial = 0; const waits = new Map(); let reqs = new Map(); const errs = [], downloads = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data), p = d.params;
  if (d.id) { const w = waits.get(d.id); waits.delete(d.id); d.error ? w.rej(new Error(d.error.message)) : w.res(d.result); return; }
  if (d.method === "Network.requestWillBeSent") { if (!reqs.has(p.requestId)) reqs.set(p.requestId, { url: p.request.url, type: p.type }); }
  else if (d.method === "Network.responseReceived") { const r = reqs.get(p.requestId); if (r) { r.status = p.response.status; r.fromDisk = p.response.fromDiskCache; r.type = p.type; } }
  else if (d.method === "Network.requestServedFromCache") { const r = reqs.get(p.requestId); if (r) r.memCache = true; }
  else if (d.method === "Network.loadingFinished") { const r = reqs.get(p.requestId); if (r) { r.done = true; r.wire = p.encodedDataLength; } }
  else if (d.method === "Network.loadingFailed") { const r = reqs.get(p.requestId); if (r) { r.done = true; r.failed = p.errorText; } }
  else if (d.method === "Runtime.exceptionThrown") errs.push(String(p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text ?? "").slice(0, 200));
  else if (d.method === "Browser.downloadWillBegin") downloads.push([p.suggestedFilename, p.guid]);
};
const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const id = ++serial; waits.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })); });
const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId: S } = await send("Target.attachToTarget", { targetId, flatten: true });
const ev = async (expression) => { const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, S); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
const METRICS = { phone: { width: 390, height: 710, deviceScaleFactor: 2, mobile: true }, desktop: { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false } }[DEV];
await send("Emulation.setDeviceMetricsOverride", METRICS, S);
if (DEV === "phone") await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }, S);
await send("Browser.setDownloadBehavior", { behavior: "allowAndName", downloadPath: OUT, eventsEnabled: true });
await send("Page.enable", {}, S); await send("Runtime.enable", {}, S); await send("Network.enable", { maxTotalBufferSize: 1e8 }, S);
const NETS = { "4g": { latency: 170, downloadThroughput: 9e6 / 8, uploadThroughput: 9e6 / 8 }, slow: { latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 } };
if (NETS[NET]) await send("Network.emulateNetworkConditions", { offline: false, ...NETS[NET] }, S);
// zweite, unabhängige Zählung: liegt UNTER der Erfassung der Sonde (vor dem Seitenskript eingesetzt) und sieht dieselben Aufrufe
await send("Page.addScriptToEvaluateOnNewDocument", { source: `try { localStorage.setItem('samenland-realm','europe'); } catch {}
  (function(){ const drawn = window.__ctlDrawn = []; const seen = new WeakSet();
    const note = (im) => { try { if (im instanceof HTMLImageElement && !seen.has(im)) { if (!(im.complete && im.naturalWidth)) return; seen.add(im); drawn.push([performance.now(), im.currentSrc || im.src]); } } catch {} };
    for (const P of [CanvasRenderingContext2D.prototype, window.OffscreenCanvasRenderingContext2D && OffscreenCanvasRenderingContext2D.prototype]) { if (!P) continue;
      const di = P.drawImage; P.drawImage = function(im) { note(im); return di.apply(this, arguments); };
      const cp = P.createPattern; P.createPattern = function(im) { note(im); return cp.apply(this, arguments); }; }
    window.__ctlProto = { di: CanvasRenderingContext2D.prototype.drawImage, fr: CanvasRenderingContext2D.prototype.fillRect, co: Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'complete').get, nw: Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'naturalWidth').get };
    window.__ctlShare = []; })();` }, S);
const url = `${BASE}/?perf=1&bench=${MODE}&${QUERY}`;
const result = { name: NAME, url, device: DEV, net: NET, runs: [] };
async function run(label) {
  reqs = new Map(); const t0 = Date.now();
  await send("Page.navigate", { url }, S);
  // der getrennte Mid-Lauf und der frühere Lauf (LEGACY=1, alter Stand) enden mit einem Download statt mit einem Bericht im Fenster
  if (MODE === "mid" || process.env.LEGACY === "1") {
    for (let i = 0; i < 400 && downloads.length === 0; i++) await sleep(500);
    await sleep(1500);
    const file = downloads[0] ? path.join(OUT, downloads[0][1]) : null, data = file && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
    if (data) fs.writeFileSync(path.join(OUT, `${NAME}-${label}.json`), JSON.stringify(data));
    const short = Array.isArray(data)
      ? data.map((s) => ({ scenario: s.scenario, fps: +s.fps.toFixed(1), ivP50: +s.frameInterval.p50.toFixed(1), ivP95: +s.frameInterval.p95.toFixed(1), drawP50: +s.drawTime.p50.toFixed(2), drawP95: +s.drawTime.p95.toFixed(2), spans: Object.keys(s.spans).length }))
      : data && { kind: data.kind, version: data.version, keys: Object.keys(data), measuredFrames: data.measuredFrames, warmupFrames: data.warmupFrames, spans: Object.keys(data.spans).length, top3: data.top3.map((t) => `${t.span} ${(t.shareOfDraw * 100).toFixed(1)}%`), frames: data.frames.length, frameKeys: Object.keys(data.frames[0]), drawP50: data.drawTime.p50 };
    const r = { label, seconds: (Date.now() - t0) / 1000, downloads: downloads.map((d) => d[0]), statusLine: await ev(`document.querySelector('span')?.textContent ?? null`), midButtons: await ev(`[...document.querySelectorAll('button')].map(b=>b.textContent).filter(t=>/Mid|Stoppen/.test(t))`), hasMidStart: await ev(`!!window.__perf && typeof window.__perf.midStart === 'function'`), combinedResult: await ev(`!!(window.__perf && window.__perf.result)`), data: short, pageErrors: [...errs] };
    result.runs.push(r); console.log(JSON.stringify(r, null, 1)); return;
  }
  let states = [], last = "";
  for (let i = 0; i < 900; i++) {
    await sleep(500);
    const s = await ev(`(()=>{const b=[...document.body.children].find(e=>e.style&&e.style.position==='fixed'&&e.style.zIndex==='99999');return [b?b.querySelector('span').textContent:null, !!(window.__perf&&window.__perf.result)]})()`).catch(() => [null, false]);
    if (s[0] !== last) { last = s[0]; states.push([((Date.now() - t0) / 1000).toFixed(1), s[0]]); }
    if (s[1]) break;
  }
  const json = await ev(`window.__perf.resultJson`), rep = JSON.parse(json);
  fs.writeFileSync(path.join(OUT, `${NAME}-${label}.json`), json);
  const ui = await ev(`(()=>{const b=[...document.body.children].find(e=>e.style&&e.style.zIndex==='99999');return {text:b.querySelector('span').textContent, buttons:[...b.querySelectorAll('button')].map(x=>x.textContent), pointer:b.style.pointerEvents, canShare: typeof navigator.canShare, touch: navigator.maxTouchPoints}})()`);
  // Prototypen nach dem Lauf wieder im Ausgangszustand?
  const restored = await ev(`CanvasRenderingContext2D.prototype.drawImage === window.__ctlProto.di && CanvasRenderingContext2D.prototype.fillRect === window.__ctlProto.fr && Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'complete').get === window.__ctlProto.co && Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'naturalWidth').get === window.__ctlProto.nw`);
  const ctl = await ev(`window.__ctlDrawn`);
  // Vergleich mit dem Netz-Mitschnitt
  const isImg = (r) => /\.(webp|png|jpe?g|gif|avif|svg|ico)(\?|#|$)/i.test(r.url) || r.type === "Image";
  const net = [...reqs.values()].filter((r) => !r.url.startsWith("data:") && !r.url.startsWith("blob:"));
  const ni = net.filter(isImg);
  const cdp = { requests: net.length, images: ni.length, imagesDone: ni.filter((r) => r.done && !r.failed).length, imagesFailed: ni.filter((r) => r.failed || (r.status ?? 0) >= 400).length,
    imagesFromCache: ni.filter((r) => r.fromDisk || r.memCache).length, imageWireBytes: ni.reduce((a, r) => a + (r.wire ?? 0), 0) };
  const ri = rep.load.images;
  // die erste Ansicht reicht bis zu ihrem Urteil (oder, ohne Urteil, bis zum Ende der Beobachtung)
  const end = rep.load.firstView.judgedAt ?? rep.load.phase.endedAt.ms, origin = new URL(BASE).origin;
  const ctlSet = new Set(ctl.filter((d) => d[0] <= end).map((d) => d[1].replace(origin, ""))), repSet = new Set(rep.load.firstView.images.map((i) => i.url));
  const cmp = {
    assets: rep.load.assets,
    cdp, report: { requests: rep.load.requests.length, images: ri.requests.total, finished: ri.requests.finished, fromCache: ri.requests.fromCache, fromNetwork: ri.requests.fromNetwork, revalidated: ri.requests.revalidated, cacheUnknown: ri.requests.cacheUnknown, httpErrors: ri.requests.httpErrors, transferBytes: ri.requests.transferBytes, elements: { ...ri.elements, failedUrls: ri.elements.failedUrls.length, byRole: ri.elements.byRole } },
    firstView: { ...rep.load.firstView, images: undefined, open: rep.load.firstView.open && { ...rep.load.firstView.open, askedRecently: rep.load.firstView.open.askedRecently.length, askedUrls: rep.load.firstView.open.askedRecently.map((a) => a.url) }, controlDrawn: ctlSet.size, reportDrawn: repSet.size, onlyControl: [...ctlSet].filter((u) => !repSet.has(u)), onlyReport: [...repSet].filter((u) => !ctlSet.has(u)) },
    urlsOnlyCdp: ni.map((r) => r.url.replace(origin, "")).filter((u) => !rep.load.requests.some((q) => q.url === u)).slice(0, 10),
    urlsOnlyReport: rep.load.requests.filter((q) => q.kind === "image").map((q) => q.url).filter((u) => !ni.some((r) => r.url.replace(origin, "") === u)).slice(0, 10),
  };
  const sc = Object.fromEntries(Object.entries(rep.scenarios).map(([k, s]) => [k, s && { frames: s.frames, fps: +s.fps.toFixed(1), ivP50: +s.frameInterval.p50.toFixed(1), ivP95: +s.frameInterval.p95.toFixed(1), ivP99: +s.frameInterval.p99.toFixed(1), ivMax: +s.frameInterval.max.toFixed(1), drawP50: +s.drawTime.p50.toFixed(2), drawP95: +s.drawTime.p95.toFixed(2), spans: Object.keys(s.spans).length, fineCounts: Object.keys(s.countsPerFrame).filter((k) => k.startsWith("ops.") || k.startsWith("sa.")).length }]));
  const mp = rep.midProfile && { measuredFrames: rep.midProfile.measuredFrames, complete: rep.midProfile.complete, spans: Object.keys(rep.midProfile.spans).length, top3: rep.midProfile.top3.map((t) => `${t.span} ${(t.shareOfDraw * 100).toFixed(1)}%`), ops: Object.keys(rep.midProfile.counts).filter((k) => k.startsWith("ops.")).length, frames: rep.midProfile.frames.length, drawP50: rep.midProfile.drawTime.p50 };
  const r = { label, seconds: (Date.now() - t0) / 1000, bytes: json.length, complete: rep.complete, errors: rep.errors, states, ui, downloads: downloads.map((d) => d[0]), restored, nav: rep.load.navigation, marks: rep.load.marks, phase: rep.load.phase, cmp, scenarios: sc, mid: mp, memory: rep.memory.samples, limitations: rep.limitations, pageErrors: [...errs] };
  result.runs.push(r);
  console.log(JSON.stringify({ label, s: r.seconds, kB: Math.round(json.length / 1024), complete: rep.complete, errors: rep.errors, ui, downloads: r.downloads, restored, cdp, rep: cmp.report, assets: cmp.assets, fv: { ...cmp.firstView, askedUrls: undefined, onlyControl: cmp.firstView.onlyControl.length, onlyControlNotInline: cmp.firstView.onlyControl.filter((u) => !u.startsWith('data:')), onlyReport: cmp.firstView.onlyReport.length }, onlyCdp: cmp.urlsOnlyCdp, onlyRep: cmp.urlsOnlyReport, sc, mp, pageErrors: errs }, null, 1));
}
await run("erster-aufruf");
if (process.env.WARM === "1") await run("zweiter-aufruf");
fs.writeFileSync(path.join(OUT, `${NAME}.auswertung.json`), JSON.stringify(result, null, 1));
for (const d of downloads) { try { fs.rmSync(path.join(OUT, d[1]), { force: true }); } catch { /* bleibt liegen */ } }
ws.close(); chrome.kill(); await sleep(800); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* Profil bleibt liegen */ }
