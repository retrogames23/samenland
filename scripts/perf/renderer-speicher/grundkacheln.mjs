// Messläufe für die Grundkacheln (chunkCache). Aufbau wie messlauf.mjs: Chrome über das DevTools-Protokoll,
// Datenersatz stub.mjs auf 54321, Entwicklungsserver mit fakedate.cjs auf 8080 (siehe LIESMICH.md).
// node grundkacheln.mjs <name> <modus>   Modi: ride | pendel | fast | long | zoom | wide | wide046 | season | realm | pix
// Umgebung: DEVICE=phone|desktop|big, GQ="groundbudget=64" (weitere Adressparameter), OUT=<Ordner>, STAY, WAIT, QMAX, QN
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
const OUT = process.env.OUT ?? path.join(os.tmpdir(), "samenland-grundkacheln");
fs.mkdirSync(OUT, { recursive: true });
const [, , LABEL = "run", MODE = "ride"] = process.argv;
const DEV = process.env.DEVICE ?? "phone",
  GQ = process.env.GQ ?? "",
  STAY = Number(process.env.STAY ?? 9000);
const T_RUN = Date.parse("2026-12-11T23:32:00Z"),
  T_FIX = Date.parse("2026-12-11T23:40:00Z"),
  P_FIX = 9_000_000;
const port = 9300 + Math.floor(Math.random() * 500),
  prof = fs.mkdtempSync(path.join(OUT, "prof-"));
const chrome = spawn(
  "google-chrome",
  [
    "--headless=new",
    `--remote-debugging-port=${port}`,
    "--no-sandbox",
    `--user-data-dir=${prof}`,
    "--enable-precise-memory-info",
    "--no-first-run",
    "--mute-audio",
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
const errs = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.method === "Runtime.exceptionThrown")
    errs.push(
      String(
        d.params.exceptionDetails?.exception?.description ?? d.params.exceptionDetails?.text ?? "",
      ).slice(0, 160),
    );
  if (d.id) {
    const w = waits.get(d.id);
    waits.delete(d.id);
    d.error ? w.rej(new Error(d.error.message)) : w.res(d.result);
  }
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
  big: { width: 2560, height: 1440, deviceScaleFactor: 1, mobile: false },
}[DEV];
await send("Emulation.setDeviceMetricsOverride", METRICS, S);
if (DEV === "phone")
  await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }, S);
await send("Page.enable", {}, S);
await send("Runtime.enable", {}, S);
await send(
  "Page.addScriptToEvaluateOnNewDocument",
  {
    source: `try { localStorage.setItem('samenland-realm','europe'); localStorage.setItem('samenland-guide-seen','1'); } catch {}
  window.__ft = []; (function loop(last){ requestAnimationFrame((t)=>{ window.__ft.push(t-last); loop(t); }); })(performance.now());`,
  },
  S,
);
await send(
  "Page.navigate",
  { url: `http://127.0.0.1:8080/?perf=1&nosplash=1${GQ ? "&" + GQ : ""}` },
  S,
);
await sleep(DEV === "phone" ? 30000 : 50000);
await ev(
  `import('/src/game/time.ts').then((m) => { window.__tm = m; m.initTimeSync(${T_RUN}); return 1; })`,
);
await ev(
  `window.__pan = (pts, dur, z) => new Promise((res) => { let i = 0, t0 = performance.now(); const step = () => { const t = performance.now(); let k = (t - t0) / dur; if (k >= 1) { i++; t0 = t; k = 0; if (i >= pts.length - 1) { window.__perfCam(pts[pts.length-1][0], pts[pts.length-1][1], z); return res(1); } } const a = pts[i], b = pts[i+1]; window.__perfCam(a[0] + (b[0]-a[0])*k, a[1] + (b[1]-a[1])*k, z); requestAnimationFrame(step); }; step(); }); 1`,
);
const all = JSON.parse(
  fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "seeds.json"), "utf8"),
);
const seeds = all.slice(0, 16);
const cam = (sd, z = 2.6) => ev(`window.__perfCam(${sd.x},${sd.y},${z})`);
const MB = (b) => Math.round(b / 1e5) / 10;
const pss = () => {
  const kids = new Map();
  for (const p of fs.readdirSync("/proc")) {
    if (!/^\d+$/.test(p)) continue;
    try {
      const st = fs.readFileSync(`/proc/${p}/stat`, "utf8");
      const pp = Number(st.slice(st.lastIndexOf(")") + 2).split(" ")[1]);
      (kids.get(pp) ?? kids.set(pp, []).get(pp)).push(Number(p));
    } catch {}
  }
  let kb = 0,
    max = 0;
  const todo = [chrome.pid];
  while (todo.length) {
    const p = todo.pop();
    for (const k of kids.get(p) ?? []) todo.push(k);
    try {
      const m = /^Pss:\s+(\d+)/m.exec(fs.readFileSync(`/proc/${p}/smaps_rollup`, "utf8"));
      if (m) {
        kb += +m[1];
        if (+m[1] > max) max = +m[1];
      }
    } catch {}
  }
  return [Math.round(kb / 102.4) / 10, Math.round(max / 102.4) / 10];
};
let prev = null;
const snap = async (name) => {
  const r =
    await ev(`(()=>{const g=window.__perf.census(), s0=window.__perf.summary(), G=window.__groundState?window.__groundState():{entries:s0.caches.ground.entries,canvases:s0.caches.ground.entries,bytes:s0.caches.ground.bytes,dims:{},bakes:0,bakeMs:0,rebakes:0,rebakeMs:0,evicted:0,hits:0,fallback:0,placeholders:0,incomplete:0,frames:0,visMax:0,visLast:0,peak:0}, s=s0; const c={}; for (const [k,v] of Object.entries(s.caches)) c[k]=[v.entries, Math.round(v.bytes/1e5)/10];
    const ft=window.__ft.splice(0).sort((a,b)=>a-b); const pc=(p)=>ft.length?Math.round(ft[Math.min(ft.length-1,Math.floor(ft.length*p))]*10)/10:0;
    return {g:{cv:g.canvas.live,cvB:g.canvas.bytes,bm:g.bitmap.live,bmB:g.bitmap.bytes}, G, c, ft:{n:ft.length,p50:pc(.5),p95:pc(.95),max:pc(1),over50:ft.filter(x=>x>50).length,over100:ft.filter(x=>x>100).length}, heap: performance.memory?Math.round(performance.memory.usedJSHeapSize/1e5)/10:null, touch: matchMedia('(pointer: coarse)').matches, cvs:[document.querySelector('canvas').width, document.querySelector('canvas').height]}})()`);
  const G = r.G,
    p = prev ?? {
      bakes: 0,
      bakeMs: 0,
      rebakes: 0,
      rebakeMs: 0,
      evicted: 0,
      hits: 0,
      fallback: 0,
      placeholders: 0,
      incomplete: 0,
      frames: 0,
    };
  const d = {};
  for (const k of Object.keys(p)) d[k] = Math.round((G[k] - p[k]) * 10) / 10;
  prev = Object.fromEntries(Object.keys(p).map((k) => [k, G[k]]));
  return {
    name,
    entries: G.entries,
    canvases: G.canvases,
    groundMB: MB(G.bytes),
    dims: G.dims,
    d,
    visMax: G.visMax,
    visLast: G.visLast,
    peakMB: MB(G.peak),
    budgetMB: G.budget ? MB(G.budget) : null,
    pss: pss(),
    totalCvMB: MB(r.g.cvB),
    totalBmMB: MB(r.g.bmB),
    totalMB: MB(r.g.cvB + r.g.bmB),
    cvN: r.g.cv,
    caches: r.c,
    ft: r.ft,
    heap: r.heap,
    touch: r.touch,
    cvs: r.cvs,
  };
};
const shot = async (name) => {
  const d = await ev(`document.querySelector('canvas').toDataURL('image/png')`);
  const buf = Buffer.from(d.split(",")[1], "base64");
  fs.writeFileSync(path.join(OUT, `bild-${LABEL}-${name}.png`), buf);
  return crypto.createHash("sha256").update(buf).digest("hex").slice(0, 16);
};
const out = { label: LABEL, mode: MODE, dev: DEV, gq: GQ, stops: [] };
const push = async (n) => {
  const s = await snap(n);
  out.stops.push(s);
  return s;
};
const quiet = async (max = 30000) => {
  let last = -1,
    same = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < max) {
    await sleep(500);
    const b = await ev(
      `(window.__groundState?window.__groundState().bakes:0) + (window.__outState?window.__outState().bakes:0)*1000 + (window.__flatState().baked ?? 0)*1e6 + window.__perf.summary().caches.ground.entries*1e9`,
    );
    if (b === last) {
      if (++same >= Number(process.env.QN ?? 4)) break;
    } else {
      same = 0;
      last = b;
    }
  }
  return Date.now() - t0;
};

await push("start");
if (MODE === "ride") {
  for (let i = 0; i < seeds.length; i++) {
    await cam(seeds[i]);
    await sleep(STAY);
    await push("dorf" + (i + 1));
  }
  await cam(seeds[0]);
  const t0 = Date.now();
  const q = await quiet();
  const s = await push("rueckkehr1");
  s.quietMs = q - 2000;
  await cam(seeds[15]);
  await sleep(STAY);
  await push("wieder16");
  await sleep(30000);
  await push("ruhe30s");
} else if (MODE === "fast" || MODE === "long") {
  const list = (MODE === "fast" ? seeds : all).map((s) => [s.x, s.y]),
    dur = Number(process.env.DUR ?? (MODE === "fast" ? 1500 : 2500));
  await cam(MODE === "fast" ? seeds[0] : all[0]);
  await sleep(6000);
  await push("anfang");
  const seg = MODE === "fast" ? 5 : 10;
  for (let i = 0; i < list.length - 1; i += seg) {
    await ev(`window.__pan(${JSON.stringify(list.slice(i, i + seg + 1))}, ${dur}, 2.6)`);
    await push("bis" + Math.min(list.length, i + seg + 1));
  }
  await sleep(8000);
  await push("ende+8s");
  await ev(`window.__pan(${JSON.stringify([list[list.length - 1], list[0]])}, 3000, 2.6)`);
  const q = await quiet();
  const s = await push("zurueck");
  s.quietMs = q - 2000;
} else if (MODE === "pendel") {
  // vom eigenen Dorf zu acht Nachbarn und jeweils zurück, dazwischen ein Blick aus größerer Höhe
  const Z = Number(process.env.Z ?? 2.6),
    P = (s) => [s.x, s.y];
  await cam(seeds[0], Z);
  await sleep(6000);
  await push("anfang");
  for (let r = 0; r < 2; r++) {
    for (let i = 1; i <= 8; i++) {
      await ev(`window.__pan(${JSON.stringify([P(seeds[0]), P(seeds[i])])}, 1200, ${Z})`);
      await sleep(1000);
      await ev(`window.__pan(${JSON.stringify([P(seeds[i]), P(seeds[0])])}, 1200, ${Z})`);
      await sleep(1000);
      if (i % 4 === 0) await push(`r${r + 1}-nach${i}`);
    }
    await cam(seeds[0], Z * 0.4);
    await sleep(4000);
    await cam(seeds[0], Z);
    await sleep(2000);
    await push(`r${r + 1}-hoehe`);
  }
} else if (MODE === "zoom") {
  const zs = (process.env.ZS ?? "2.6,1.2,0.5,1.2,2.6,4,0.85,0.35,2.6").split(",").map(Number);
  for (let r = 0; r < 3; r++)
    for (const z of zs) {
      await cam(seeds[0], z);
      await sleep(Number(process.env.ZSTAY ?? 4000));
      await push(`r${r + 1}-z${z}`);
    }
} else if (MODE === "wide") {
  // sichtbare Menge je Zoomstufe
  const zs = (process.env.ZS ?? "2.6,1.3,0.85,0.81,0.6,0.46,0.31,0.2").split(",").map(Number);
  for (const z of zs) {
    await cam(seeds[0], z);
    const q = await quiet(Number(process.env.QMAX ?? 60000));
    const s = await push(`z${z}`);
    s.quietMs = q - 2000;
    s.vis = s.visLast;
  }
} else if (MODE === "realm") {
  // Kartenwechsel: werden alle Grundkachel-Canvases freigegeben?
  for (const sd of seeds.slice(0, 6)) {
    await cam(sd);
    await sleep(4000);
  }
  const st = () =>
    ev(
      `(()=>{const G=window.__groundState(), g=window.__perf.census(); return {entries:G.entries, canvases:G.canvases, MB:Math.round(G.bytes/1e5)/10, liveCanvasMB:Math.round(g.canvas.bytes/1e5)/10, liveCanvases:g.canvas.live}})()`,
    );
  out.realm = { vorher: await st() };
  await ev(`window.__tm.setRealm("europe-2")`);
  out.realm.sofort = await ev(
    `(()=>{const G=window.__groundState(); return {entries:G.entries, canvases:G.canvases, MB:G.bytes/1e6}})()`,
  );
  await sleep(100);
  out.realm.nach100ms = await st();
  await sleep(6000);
  out.realm.neueKarte = await st();
  console.log(JSON.stringify(out.realm));
} else if (MODE === "refuse") {
  // Notfallpfad: der Browser verweigert REFUSE-mal die Canvas einer Grundkachel (REFUSE=0: Kontrolllauf)
  const N = Number(process.env.REFUSE ?? 2);
  for (const sd of seeds.slice(0, 6)) {
    await cam(sd);
    await sleep(4000);
  }
  await ev(
    `(()=>{ performance.now = () => ${P_FIX}; Date.now = () => ${T_FIX}; window.__tm.initTimeSync(${T_FIX}); return 1; })()`,
  );
  await sleep(1500);
  await quiet(40000);
  const st = () =>
    ev(
      `(()=>{const G=window.__groundState(); return {entries:G.entries, canvases:G.canvases, MB:Math.round(G.bytes/1e5)/10, vis:G.visLast, bakes:G.bakes, refused:G.refused, evicted:G.evicted, rebakes:G.rebakes, placeholders:G.placeholders, incomplete:G.incomplete, frames:G.frames, keys:window.__groundKeys()}})()`,
    );
  const vorher = await st();
  await ev(
    `(()=>{ let left=${N}; const orig=HTMLCanvasElement.prototype.getContext; window.__refusedLog=[]; HTMLCanvasElement.prototype.getContext=function(t,...r){ if(left>0 && t==='2d' && this.width===1088 && this.height===624 && !this.isConnected){ left--; const G=window.__groundState(); window.__refusedLog.push({entriesBefore:G.entries, vis:G.visLast}); return null; } return orig.call(this,t,...r); }; return 1; })()`,
  );
  await cam({
    x: seeds[5].x + Number(process.env.SHIFT ?? 14),
    y: seeds[5].y + Number(process.env.SHIFT ?? 14),
  });
  await sleep(400);
  const kurzDanach = await st();
  await quiet(40000);
  const ruhend = await st();
  const hash = await shot("ruhend");
  const drop = (a) => {
    const { keys, ...r } = a;
    return r;
  };
  out.refuse = {
    N,
    vorher: drop(vorher),
    kurzDanach: drop(kurzDanach),
    ruhend: drop(ruhend),
    hash,
    log: await ev(`window.__refusedLog`),
    entfernt: vorher.keys.filter((k) => !ruhend.keys.includes(k)).length,
    entfernteWarenAelteste: (() => {
      const gone = vorher.keys.filter((k) => !kurzDanach.keys.includes(k));
      return JSON.stringify(gone) === JSON.stringify(vorher.keys.slice(0, gone.length));
    })(),
  };
  console.log(JSON.stringify(out.refuse));
} else if (MODE === "wide046") {
  // großes Fenster, Zoom 0,46: wird die Ansicht fertig?
  await cam(seeds[0], 0.46);
  await ev(`window.__perf.reset('w')`);
  const t0 = Date.now();
  const WAIT = Number(process.env.WAIT ?? 780000);
  const rows = [];
  while (Date.now() - t0 < WAIT) {
    await sleep(60000);
    rows.push(
      await ev(
        `(()=>{const f=window.__perf.frames(); const m=(x)=>x.counts['cache.ground.miss']??0, h=(x)=>x.counts['cache.ground.hit']??0; const L=f.slice(-20); let lastMiss=-1; f.forEach((x,i)=>{ if(m(x)>0) lastMiss=i; }); return {sec:${Math.round((Date.now() - t0) / 1000)}, frames:f.length, bakes:f.reduce((a,x)=>a+m(x),0), lastFrameWithBake:lastMiss, last20:{bakes:L.reduce((a,x)=>a+m(x),0), drawnPerFrame:Math.round(L.reduce((a,x)=>a+h(x),0)/Math.max(1,L.length))}, evicted: window.__perf.summary().evictions.ground ?? 0, entries: window.__perf.summary().caches.ground.entries, MB: Math.round(window.__perf.summary().caches.ground.bytes/1e5)/10}})()`,
      ),
    );
    console.log(JSON.stringify(rows[rows.length - 1]));
  }
  out.rows = rows;
  await push("ende");
} else if (MODE === "season") {
  // echter Jahreszeitenwechsel bei eingefrorener Uhr: Winter -> Sommer -> Winter
  const Z = Number(process.env.Z ?? 0.85),
    T_SUM = Date.parse("2027-07-11T23:40:00Z");
  const FR = (T) =>
    `(()=>{ performance.now = () => ${P_FIX}; Date.now = () => ${T}; window.__tm.initTimeSync(${T}); return 1; })()`;
  const H = {};
  await cam(seeds[0], Z);
  await sleep(STAY);
  await ev(FR(T_FIX));
  await sleep(1500);
  await quiet(60000);
  H.winter = await shot("winter");
  await push("winter");
  await ev(FR(T_SUM));
  await quiet(120000);
  H.sommer = await shot("sommer");
  await push("sommer");
  await ev(FR(Date.parse("2027-12-11T23:40:00Z")));
  await quiet(120000);
  H.winter2 = await shot("winter2");
  await push("winter2");
  out.hash = H;
} else if (MODE === "pix") {
  const FREEZE = `(()=>{ performance.now = () => ${P_FIX}; Date.now = () => ${T_FIX}; window.__tm.initTimeSync(${T_FIX}); return 1; })()`;
  const H = {};
  const here = async (n) => {
    await quiet(40000);
    H[n] = await shot(n);
    H[n + "_keys"] = await ev(`window.__perf.summary().caches.ground.entries`);
  };
  await cam(seeds[0]);
  await sleep(STAY);
  await ev(FREEZE);
  await sleep(1500);
  await here("A");
  await here("A2");
  for (const s of seeds.slice(1)) {
    await cam(s);
    await sleep(2500);
  }
  await push("nachFahrt");
  await cam(seeds[0]);
  await sleep(120);
  H.B = await shot("B");
  await here("C"); // Rückkehr
  await cam(seeds[0], 1.2);
  await here("Z1");
  await cam(seeds[0], 0.5);
  await here("Z2"); // Zoomwechsel
  await cam(seeds[0], 2.6);
  await here("D"); // zurück auf 2,6
  for (const s of seeds.slice(8)) {
    await cam(s, 1.2);
    await sleep(2500);
  } // zweite Fahrt bei anderem Zoom
  await cam(seeds[0], 1.2);
  await here("Z1b");
  await cam(seeds[0], 2.6);
  await here("E");
  await push("ende");
  out.hash = H;
}
out.final = await ev(
  `(()=>{const G=window.__groundState?window.__groundState():null; return G?{bakes:G.bakes,bakeMs:G.bakeMs,rebakes:G.rebakes,rebakeMs:G.rebakeMs,evicted:G.evicted,hits:G.hits,fallback:G.fallback,placeholders:G.placeholders,incomplete:G.incomplete,frames:G.frames,visMax:G.visMax,peakMB:G.peak/1e6,budget:G.budget}:{bakes:0,evicted:0,rebakes:0,peakMB:0,placeholders:0}})()`,
);
out.errs = errs;
fs.writeFileSync(path.join(OUT, `${LABEL}.json`), JSON.stringify(out));
ws.close();
chrome.kill();
await sleep(800);
try {
  fs.rmSync(prof, { recursive: true, force: true });
} catch {}
const f = out.final;
console.log(
  LABEL,
  "done",
  JSON.stringify({
    bakes: f.bakes,
    evicted: f.evicted,
    rebakes: f.rebakes,
    peakMB: Math.round(f.peakMB),
    ph: f.placeholders,
    errs: errs.length,
  }),
);
process.exit(0);
