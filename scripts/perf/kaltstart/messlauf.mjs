// Kaltstart-Mitschnitt gegen einen lokal ausgelieferten Production-Build (siehe LIESMICH.md).
// node messlauf.mjs <name>   Umgebung: DEVICE=phone|desktop, NET=none|4g|slow, PERF=1 (Fahrt, Zoomstufen), WARM=1, OUT, BASE
// Schreibt <OUT>/<name>.json: jeden Request (Art, Status, übertragene Bytes, Zeiten), jedes gezeichnete Bild, Konsolenmeldungen.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
const OUT = process.env.OUT ?? path.join(os.tmpdir(), "samenland-kaltstart");
fs.mkdirSync(OUT, { recursive: true });
const LABEL = process.argv[2] ?? "run",
  DEV = process.env.DEVICE ?? "phone",
  NET = process.env.NET ?? "none",
  PERF = process.env.PERF === "1",
  WARM = process.env.WARM === "1";
const BASE = process.env.BASE ?? "http://127.0.0.1:3000";
const port = 9300 + Math.floor(Math.random() * 500),
  prof = fs.mkdtempSync(path.join(OUT, "prof-"));
const chrome = spawn(
  "google-chrome",
  [
    "--headless=new",
    `--remote-debugging-port=${port}`,
    "--no-sandbox",
    `--user-data-dir=${prof}`,
    "--no-first-run",
    "--mute-audio",
    "--no-proxy-server",
    "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1",
    "about:blank",
  ],
  { stdio: "ignore" },
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ver;
for (let i = 0; i < 50; i++) {
  try {
    ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    break;
  } catch {
    await sleep(200);
  }
}
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let serial = 0;
const waits = new Map();
const reqs = new Map();
let phase = "laden",
  lastNet = Date.now(),
  inflight = 0;
const errs = [];
const cons = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  const p = d.params;
  if (d.id) {
    const w = waits.get(d.id);
    waits.delete(d.id);
    d.error ? w.rej(new Error(d.error.message)) : w.res(d.result);
    return;
  }
  if (d.method === "Network.requestWillBeSent") {
    lastNet = Date.now();
    if (!reqs.has(p.requestId)) inflight++;
    reqs.set(p.requestId, {
      url: p.request.url,
      type: p.type,
      phase,
      t0: p.timestamp,
      wall: p.wallTime,
      prio: p.request.initialPriority,
      init: p.initiator?.type,
      initUrl: p.initiator?.url ?? p.initiator?.stack?.callFrames?.[0]?.url,
    });
  } else if (d.method === "Network.responseReceived") {
    const r = reqs.get(p.requestId);
    if (r) {
      r.status = p.response.status;
      r.mime = p.response.mimeType;
      r.fromDisk = p.response.fromDiskCache;
      r.fromPrefetch = p.response.fromPrefetchCache;
      r.proto = p.response.protocol;
      r.cc = p.response.headers["cache-control"] ?? p.response.headers["Cache-Control"];
      r.enc = p.response.headers["content-encoding"];
    }
  } else if (d.method === "Network.requestServedFromCache") {
    const r = reqs.get(p.requestId);
    if (r) r.memCache = true;
  } else if (d.method === "Network.dataReceived") {
    const r = reqs.get(p.requestId);
    if (r) r.body = (r.body ?? 0) + p.dataLength;
  } else if (d.method === "Network.loadingFinished") {
    lastNet = Date.now();
    const r = reqs.get(p.requestId);
    if (r && !r.done) {
      r.done = true;
      inflight--;
      r.t1 = p.timestamp;
      r.wire = p.encodedDataLength;
    }
  } else if (d.method === "Network.loadingFailed") {
    lastNet = Date.now();
    const r = reqs.get(p.requestId);
    if (r && !r.done) {
      r.done = true;
      inflight--;
      r.t1 = p.timestamp;
      r.failed = p.errorText;
      r.blocked = p.blockedReason;
    }
  } else if (d.method === "Runtime.consoleAPICalled" && (p.type === "error" || p.type === "assert"))
    cons.push(
      p.args
        .map((a) => String(a.value ?? a.description ?? ""))
        .join(" ")
        .slice(0, 160),
    );
  else if (d.method === "Log.entryAdded" && p.entry.level === "error")
    cons.push(
      `[${p.entry.source}] ${String(p.entry.text).slice(0, 120)} ${String(p.entry.url ?? "")
        .replace(/^https?:\/\/[^/]+/, "")
        .slice(0, 60)}`,
    );
  else if (d.method === "Runtime.exceptionThrown")
    errs.push(
      String(p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text ?? "").slice(
        0,
        140,
      ),
    );
};
const send = (method, params = {}, sessionId) =>
  new Promise((res, rej) => {
    const id = ++serial;
    waits.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId: S } = await send("Target.attachToTarget", { targetId, flatten: true });
const ev = async (expression) => {
  const r = await send(
    "Runtime.evaluate",
    { expression, returnByValue: true, awaitPromise: true },
    S,
  );
  if (r.exceptionDetails)
    throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};
const METRICS = {
  phone: { width: 390, height: 710, deviceScaleFactor: 2, mobile: true },
  desktop: { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false },
}[DEV];
await send("Emulation.setDeviceMetricsOverride", METRICS, S);
if (DEV === "phone")
  await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }, S);
await send("Page.enable", {}, S);
await send("Runtime.enable", {}, S);
await send("Network.enable", { maxTotalBufferSize: 1e8 }, S);
await send("Log.enable", {}, S);
const NETS = {
  "4g": { latency: 170, downloadThroughput: 9e6 / 8, uploadThroughput: 9e6 / 8 },
  slow: { latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 },
};
if (NETS[NET]) await send("Network.emulateNetworkConditions", { offline: false, ...NETS[NET] }, S);
// zählt, wie oft eine Bildadresse an ein Bildelement gesetzt wird (1x = nur Vorladen, öfter = ein Lader oder die Oberfläche braucht sie)
await send(
  "Page.addScriptToEvaluateOnNewDocument",
  {
    source: `try { localStorage.setItem('samenland-realm','europe'); } catch {}
  (function(){ const log = window.__src = []; const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    Object.defineProperty(HTMLImageElement.prototype, 'src', { get: d.get, set(v) { try { log.push([performance.now()|0, String(v), this.isConnected ? 'dom' : 'js']); } catch {} return d.set.call(this, v); }, configurable: true });
    const sa = Element.prototype.setAttribute; Element.prototype.setAttribute = function(n, v) { if (this.tagName === 'IMG' && n === 'src') { try { log.push([performance.now()|0, String(v), 'attr']); } catch {} } return sa.call(this, n, v); };
    const drawn = window.__drawn = []; const seen = new WeakSet();
    const note = (im, how) => { try { if (im instanceof HTMLImageElement && !seen.has(im)) { if (!(im.complete && im.naturalWidth)) return; seen.add(im); drawn.push([performance.now()|0, im.currentSrc || im.src, how]); } } catch {} };
    const di = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function(im) { note(im, 'draw'); return di.apply(this, arguments); };
    const cp = CanvasRenderingContext2D.prototype.createPattern; CanvasRenderingContext2D.prototype.createPattern = function(im) { note(im, 'pattern'); return cp.apply(this, arguments); };
    if (window.OffscreenCanvasRenderingContext2D) { const d2 = OffscreenCanvasRenderingContext2D.prototype.drawImage; OffscreenCanvasRenderingContext2D.prototype.drawImage = function(im) { note(im, 'draw'); return d2.apply(this, arguments); }; }
    window.__domImgs = () => [...document.images].filter((i) => i.isConnected && !i.src.startsWith('data:')).map((i) => i.currentSrc || i.src);
    window.__splash = { gone: null }; const t = setInterval(() => { const c = document.querySelector('canvas'); const s = document.querySelector('.parchment'); if (!window.__splash.seen && s) window.__splash.seen = performance.now()|0; if (!window.__splash.canvas && c) window.__splash.canvas = performance.now()|0; if (window.__splash.seen && !document.querySelector('.z-50 .parchment') && !window.__splash.gone) { window.__splash.gone = performance.now()|0; } }, 50);
  })();`,
  },
  S,
);
const idle = async (quietMs = 4000, max = Number(process.env.IDLE_MAX ?? 150000)) => {
  const t0 = Date.now();
  while (Date.now() - t0 < max) {
    await sleep(250);
    if (inflight <= 0 && Date.now() - lastNet > quietMs) break;
  }
  return Date.now() - t0;
};
const url = `${BASE}/${PERF ? "?perf=1" : ""}`;
const marks = {};
const marksDrawn = [];
const nav = async (name) => {
  phase = name;
  const t = Date.now();
  await send("Page.navigate", { url }, S);
  marks[name] = { idleMs: await idle(), wall: t };
  marks[name].page = await ev(
    `(()=>{const n=performance.getEntriesByType('navigation')[0]; const p=Object.fromEntries(performance.getEntriesByType('paint').map(e=>[e.name,Math.round(e.startTime)])); return {dcl:Math.round(n.domContentLoadedEventEnd), load:Math.round(n.loadEventEnd), ttfb:Math.round(n.responseStart), paint:p, splash:window.__splash, imgs: window.__src.length}})()`,
  );
};
await nav("laden");
if (WARM) {
  await nav("zweiter-aufruf");
}
if (PERF) {
  const seeds = JSON.parse(
    fs.readFileSync(
      path.join(
        path.dirname(fileURLToPath(import.meta.url)),
        "..",
        "renderer-speicher",
        "seeds.json",
      ),
      "utf8",
    ),
  );
  const step = async (name, fn, wait = 5000) => {
    marksDrawn.push([phase, await ev(`window.__drawn.length`)]);
    phase = name;
    await fn();
    await sleep(wait);
    await idle(1500, 60000);
  };
  await step("ruhe", async () => {}, 15000);
  for (let i = 0; i < 16; i++)
    await step(
      "fahrt-16-doerfer",
      () => ev(`window.__perfCam(${seeds[i].x},${seeds[i].y},2.6)`),
      2000,
    );
  for (const z of [4, 1.3, 0.81, 0.46, 0.31, 0.2, 0.1])
    await step(`zoom-${z}`, () => ev(`window.__perfCam(${seeds[0].x},${seeds[0].y},${z})`), 3000);
  await step("wildnis", () => ev(`window.__perfCam(200,200,2.6)`), 3000);
  await step(
    "kueste",
    async () => {
      for (const [x, y] of [
        [100, 500],
        [500, 100],
        [900, 500],
        [500, 900],
        [512, 512],
      ]) {
        await ev(`window.__perfCam(${x},${y},1.5)`);
        await sleep(2000);
      }
    },
    2000,
  );
}
marksDrawn.push([phase, await ev(`window.__drawn.length`)]);
const srcLog = await ev(`window.__src`);
const drawn = await ev(`window.__drawn`);
const domImgs = await ev(`window.__domImgs()`);
const info = await ev(
  `({ua:navigator.userAgent, dpr:devicePixelRatio, w:innerWidth, h:innerHeight, coarse:matchMedia('(pointer: coarse)').matches, now:new Date().toISOString(), res: performance.getEntriesByType('resource').length})`,
);
fs.writeFileSync(
  path.join(OUT, `${LABEL}.json`),
  JSON.stringify({
    label: LABEL,
    dev: DEV,
    net: NET,
    perf: PERF,
    warm: WARM,
    marks,
    info,
    errs,
    cons,
    broken: await ev(
      `[...document.images].filter((i) => i.isConnected && i.complete && !i.naturalWidth && i.src && !i.src.startsWith('data:')).map((i) => i.src)`,
    ).catch(() => []),
    reqs: [...reqs.values()],
    srcLog,
    drawn,
    domImgs,
    drawnAt: marksDrawn,
  }),
);
ws.close();
chrome.kill();
await sleep(800);
try {
  fs.rmSync(prof, { recursive: true, force: true });
} catch {}
const R = [...reqs.values()].filter((r) => r.phase === "laden");
const ALLR = [...reqs.values()].filter((r) => !r.url.startsWith("data:"));
const bad = ALLR.filter((r) => (r.status ?? 0) >= 400 || (r.failed && r.url.startsWith(BASE)));
console.log(
  LABEL,
  JSON.stringify({
    http4xx5xxOderFehlgeschlagen: bad.map((r) => r.url.slice(-50)),
    konsolenfehler: cons.length + errs.length,
    requests: R.length,
    wireMB: +(R.reduce((a, r) => a + (r.wire ?? 0), 0) / 1e6).toFixed(2),
    failed: R.filter((r) => r.failed).length,
    idle: marks.laden.idleMs,
    page: marks.laden.page,
  }),
);
process.exit(0);
