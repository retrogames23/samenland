// Messlauf zum Renderer-Speicher (K1/K2), siehe LIESMICH.md in diesem Ordner.
//   node scripts/perf/renderer-speicher/messlauf.mjs <name> [outbudget-MB] [full|pix|vis|diag|flat|realm]
//   DEVICE=desktop davor: 1440 × 900 mit Maus statt Telefon mit Touch.
// Steuert Chrome über das DevTools-Protokoll gegen den lokalen Entwicklungsserver (Port 8080) und den Datenersatz
// (stub.mjs). Kein Teil der CI, kein Zugriff auf Produktion.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
const HERE = import.meta.dirname,
  OUT = process.env.OUT ?? path.join(os.tmpdir(), "samenland-renderer-speicher");
fs.mkdirSync(OUT, { recursive: true });
const [, , LABEL = "run", BUDGET = "", MODE = "full"] = process.argv;
const T_RUN = Date.parse("2026-12-11T23:32:00Z"),
  T_FIX = Date.parse("2026-12-11T23:40:00Z"),
  P_FIX = 9_000_000,
  STAY = 9000;
const port = 9300 + Math.floor(Math.random() * 500),
  prof = fs.mkdtempSync(path.join(OUT, "prof-"));
const chrome = spawn(
  process.env.CHROME ?? "google-chrome",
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
let pageErrors = 0;
const errorTexts = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.method === "Runtime.exceptionThrown") {
    pageErrors++;
    errorTexts.push(
      String(
        d.params.exceptionDetails?.exception?.description ?? d.params.exceptionDetails?.text ?? "",
      ).slice(0, 200),
    );
  }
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
const DESK = process.env.DEVICE === "desktop"; // Desktop: 1440 × 900, DPR 2, Maus; sonst Telefon: 390 × 710, DPR 2, Touch
await send(
  "Emulation.setDeviceMetricsOverride",
  DESK
    ? { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false }
    : { width: 390, height: 710, deviceScaleFactor: 2, mobile: true },
  S,
);
if (!DESK)
  await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 }, S);
await send("Page.enable", {}, S);
await send("Runtime.enable", {}, S);
// Zählt jede erzeugte und jede geschlossene Bitmap; mit hold = true hält es fertige Bitmaps zurück, bis der Lauf sie freigibt
// (so lässt sich ein Ergebnis gezielt "zu spät" zustellen). Ohne hold ändert es am Ablauf nichts.
await send(
  "Page.addScriptToEvaluateOnNewDocument",
  {
    source: `try { localStorage.setItem('samenland-realm','europe'); localStorage.setItem('samenland-guide-seen','1'); } catch {}
  if (typeof createImageBitmap === 'function') { const g = window.__gate = { hold: false, held: [], made: 0, closed: 0 }; const o = window.createImageBitmap.bind(window);
    window.createImageBitmap = (...a) => o(...a).then((bm) => { g.made++; const c = bm.close.bind(bm); bm.close = () => { g.closed++; c(); }; return g.hold ? new Promise((res) => g.held.push(() => res(bm))) : bm; }); }`,
  },
  S,
);
await send(
  "Page.navigate",
  { url: `http://127.0.0.1:8080/?perf=1&nosplash=1${BUDGET ? `&outbudget=${BUDGET}` : ""}` },
  S,
);
await sleep(DESK ? 50000 : 30000);
await ev(
  `import('/src/game/time.ts').then((m) => { window.__tm = m; m.initTimeSync(${T_RUN}); return 1; })`,
);
const seeds = JSON.parse(fs.readFileSync(path.join(HERE, "seeds.json"), "utf8")).slice(0, 16);
const cam = (sd, z = 2.6) => ev(`window.__perfCam(${sd.x},${sd.y},${z})`);
const MB = (b) => Math.round(b / 1e5) / 10;
const snap = async () => {
  const r = await ev(
    `(()=>{const g=window.__perf.census(), o=window.__outState?window.__outState():{}, f=window.__flatState?window.__flatState():{}; return {g, o, f, touch: matchMedia('(pointer: coarse)').matches}})()`,
  );
  return {
    cvN: r.g.canvas.live,
    cvMB: MB(r.g.canvas.bytes),
    bmN: r.g.bitmap.live,
    bmMB: MB(r.g.bitmap.bytes),
    sumMB: MB(r.g.canvas.bytes + r.g.bitmap.bytes),
    outN: r.o.entries,
    outCvMB: MB(r.o.canvasBytes ?? 0),
    outBmMB: MB(r.o.bitmapBytes ?? 0),
    flatN: r.f.entries,
    flatCvMB: MB(r.f.canvasBytes ?? 0),
    flatBmMB: MB(r.f.bitmapBytes ?? 0),
    flatBudgetMB: MB(r.f.budget ?? 0),
    bakes: r.o.bakes,
    evicted: r.o.evicted,
    rebakes: r.o.rebakes,
    bakeMs: Math.round(r.o.bakeMs ?? 0),
    rebakeMs: Math.round(r.o.rebakeMs ?? 0),
    touch: r.touch,
  };
};
const shot = async (name) => {
  const d = await ev(`document.querySelector('canvas').toDataURL('image/png')`);
  const buf = Buffer.from(d.split(",")[1], "base64");
  fs.writeFileSync(path.join(OUT, `bild-${LABEL}-${name}.png`), buf);
  return crypto.createHash("sha256").update(buf).digest("hex").slice(0, 16);
};
const settle = async (max = 40000) => {
  let last = -1,
    same = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < max) {
    await sleep(1000);
    const b = await ev(
      `(()=>{const o=window.__outState(), s=window.__perf.summary(); return o.bakes*1000 + (window.__flatState().baked ?? 0)})()`,
    );
    if (b === last) {
      if (++same >= 4) break;
    } else {
      same = 0;
      last = b;
    }
  }
  return Date.now() - t0;
};
const out = { label: LABEL, budget: BUDGET || null, mode: MODE };

if (MODE === "diag") {
  const caches = () =>
    ev(
      `(()=>{const s=window.__perf.summary(); const o={}; for (const [k,v] of Object.entries(s.caches)) o[k]=[v.entries, Math.round(v.bytes/1e5)/10]; return o})()`,
    );
  const top = () =>
    ev(
      `window.__perf.census().topDims.slice(0,9).map((t)=>{const [k,d]=t.dim.split(':'),[w,h]=d.split('x').map(Number); return t.dim+' n='+t.n+' '+Math.round(w*h*4*t.n/1e5)/10+'MB'})`,
    );
  out.c0 = await caches();
  for (const sd of seeds) {
    await cam(sd);
    await sleep(5000);
  }
  out.c16 = await caches();
  out.s16 = await snap();
  out.top16 = await top();
  await send("HeapProfiler.enable", {}, S);
  await send("HeapProfiler.collectGarbage", {}, S);
  await sleep(1500);
  await send("HeapProfiler.collectGarbage", {}, S);
  await sleep(1500);
  out.sGc = await snap();
  out.topGc = await top();
  console.log(JSON.stringify(out));
  ws.close();
  chrome.kill();
  fs.rmSync(prof, { recursive: true, force: true });
  process.exit(0);
}

const FREEZE = `(()=>{ performance.now = () => ${P_FIX}; Date.now = () => ${T_FIX}; window.__tm.initTimeSync(${T_FIX}); return 1; })()`;
if (MODE === "flat") {
  // Vergleich der Kachel-Entscheidungen: feste Uhr, feste Haltepunkte, je Haltepunkt warten, bis nichts mehr gebacken wird
  await ev(FREEZE);
  const S_ = seeds,
    stops = DESK
      ? [
          [S_[0], 2.6],
          [S_[1], 2.6],
          [S_[2], 2.6],
          [S_[0], 2.6],
          [S_[0], 1.2],
          [S_[3], 2.6],
        ]
      : [
          [S_[0], 2.6],
          [S_[1], 2.6],
          [S_[2], 2.6],
          [S_[3], 2.6],
          [S_[0], 2.6],
          [S_[0], 1.2],
          [S_[4], 2.6],
          [S_[5], 2.6],
          [S_[0], 2.6],
        ];
  const state = () =>
    ev(
      `(()=>{const f=window.__flatState(), s=window.__perf.summary(); return {keys: window.__flatKeys(), entries: f.entries, visible: f.visible, admitted: f.admitted, baked: f.baked, q: f.q, held: f.estHeldBytes, budget: f.budget, cv: f.canvasBytes, bm: f.bitmapBytes, evicted: s.evictions.flat ?? 0}})()`,
    );
  const settleFlat = async (max = DESK ? 240000 : 90000) => {
    let last = "",
      same = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < max) {
      await sleep(1500);
      const st = await state();
      const sig = st.keys.join("|") + "#" + st.baked + "#" + st.evicted;
      if (sig === last) {
        if (++same >= 4) return true;
      } else {
        same = 0;
        last = sig;
      }
    }
    return false;
  };
  out.device = DESK ? "desktop" : "touch";
  out.touch = await ev("matchMedia('(pointer: coarse)').matches");
  out.canvas = await ev(
    "(()=>{const c=document.querySelector('canvas'); return [c.width,c.height]})()",
  );
  out.stops = [];
  for (const [i, [sd, z]] of stops.entries()) {
    await cam(sd, z);
    const ok = await settleFlat();
    const st = await state();
    out.stops.push({ ...st, settled: ok, hash: await shot("flat" + (DESK ? "D" : "T") + i) });
  }
  out.pageErrors = pageErrors;
  out.errorTexts = errorTexts;
  console.log(JSON.stringify(out));
  ws.close();
  chrome.kill();
  fs.rmSync(prof, { recursive: true, force: true });
  process.exit(0);
}
if (MODE === "realm") {
  // Kartenwechsel: Was hält der Zwischenspeicher der Dorfumgebung davor und unmittelbar danach, und was geschieht mit Bitmaps,
  // die erst nach dem Wechsel fertig werden?
  const gate = () => ev(`({made: __gate.made, closed: __gate.closed, held: __gate.held.length})`);
  const look = `({out: window.__outState(), flatHeld: (window.__flatKeys ? window.__flatKeys().length : -1), flat: window.__flatState(), gate: {made: __gate.made, closed: __gate.closed, held: __gate.held.length}, bmBytes: window.__perf.census().bitmap.bytes, cvBytes: window.__perf.census().canvas.bytes})`;
  await cam(seeds[0]);
  await settle(20000);
  out.settled = await ev(look);
  await ev(`(__gate.hold = true)`);
  await cam(seeds[1]);
  await sleep(6000); // neue Kacheln warten jetzt auf ihre Bitmap
  const r = await ev(
    `(()=>{ const before = ${look}; window.__tm.setRealm("europe-2"); const after = ${look}; return {before, after}; })()`,
  );
  out.before = r.before;
  out.after = r.after;
  const H = r.before.gate.held; // so viele Ergebnisse der alten Karte stehen noch aus
  await sleep(3000);
  out.newMapPending = await ev(look); // die neue Karte hat inzwischen selbst gebacken; auch ihre Bitmaps werden noch zurückgehalten
  await ev(
    `(()=>{ const old = __gate.held.splice(0, ${H}); for (const f of old) f(); return old.length; })()`,
  );
  await sleep(1500);
  out.afterLate = await ev(look);
  out.lateDelivered = H;
  await ev(
    `(()=>{ __gate.hold = false; const rest = __gate.held.splice(0); for (const f of rest) f(); return rest.length; })()`,
  );
  await sleep(5000);
  out.newMapWorks = await ev(look);
  out.pageErrors = pageErrors;
  out.errorTexts = errorTexts;
  console.log(JSON.stringify(out));
  ws.close();
  chrome.kill();
  fs.rmSync(prof, { recursive: true, force: true });
  process.exit(0);
}
const pixOnly = MODE === "pix";
if (MODE === "vis") {
  await cam(seeds[0], 1.65);
  await sleep(20000);
  out.vis165 = await snap();
} else {
  out.pan = [];
  for (const sd of pixOnly ? [] : seeds) {
    await cam(sd);
    await sleep(STAY);
    out.pan.push(await snap());
  }
  // Rückkehr zum ersten Dorf: Zeit, bis nichts mehr gebacken wird, und Zahl der Neuberechnungen
  const before = await snap();
  await cam(seeds[0]);
  const t0 = Date.now();
  const waited = pixOnly ? 4000 : await settle();
  const after = await snap();
  if (!pixOnly)
    out.back = {
      ...after,
      rebakesHere: after.rebakes - before.rebakes,
      rebakeMsHere: after.rebakeMs - before.rebakeMs,
      settleMs: waited - 4000,
    };
  // Bildvergleich bei eingefrorener Uhr
  await ev(
    `(()=>{ performance.now = () => ${P_FIX}; const D = Date; Date.now = () => ${T_FIX}; window.__tm.initTimeSync(${T_FIX}); return 1; })()`,
  );
  await cam(seeds[0]);
  await settle(20000);
  const A = await shot("A");
  await sleep(1500);
  const A2 = await shot("A2");
  const e0 = (await snap()).evicted;
  for (const sd of seeds.slice(1)) {
    await cam(sd);
    await sleep(3000);
  }
  const mid = await snap();
  await cam(seeds[0]);
  await sleep(120);
  const B = await shot("B");
  const reb0 = (await snap()).rebakes;
  await settle(30000);
  const C = await shot("C");
  const end = await snap();
  out.pix = {
    A,
    A2,
    B,
    C,
    deterministic: A === A2,
    sameAfterRevisit: A === C,
    evictedDuringTour: mid.evicted - e0,
    rebakesOnReturn: end.rebakes - reb0,
    clock: await ev("window.__tm.clock()"),
  };
}
console.log(JSON.stringify(out));
ws.close();
chrome.kill();
fs.rmSync(prof, { recursive: true, force: true });
