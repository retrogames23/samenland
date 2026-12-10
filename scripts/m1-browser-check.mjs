// M1 (Hintergrund-Polling) in einem ECHTEN Chrome: die vier echten Hooks (useTreasurySync, useResources, useCivic,
// useStiftung) mit dem echten Sichtbarkeitsspeicher und der echten Zeitlogik, echten Timern und echten
// visibilitychange-Ereignissen — der Tab wird durch einen wirklichen Tabwechsel verborgen und wieder gezeigt.
// Ersetzt sind nur Server und Datenbank: Sie zählen, was bei ihnen ankommt, und merken sich, ob der Tab dabei sichtbar
// war. Das Spiel selbst (Karte, Anmeldung, Realtime) läuft hier NICHT; was von Hand zu prüfen bleibt, steht in
// docs/hintergrund-polling-m1.md.
//
// Aufruf (kein Teil der CI; braucht Node >= 22 und einen Chrome):
//   node scripts/m1-browser-check.mjs                 der Arbeitsstand, ohne sichtbares Fenster (--headless=new)
//   HEADFUL=1 xvfb-run -a node scripts/m1-browser-check.mjs   mit echtem Fenster auf einem virtuellen Bildschirm
//   M1_REF=origin/main node scripts/m1-browser-check.mjs      Gegenprobe: die Hooks eines anderen Stands (vor M1)
//   CHROME=/pfad/zu/chrome, HIDDEN_S=320 (Sekunden im Hintergrund; über 300, damit Chromes starke Timer-Drosselung greift)
// Dauer: rund neun Minuten. Ergebnis: eine Tabelle, JSON auf Wunsch (OUT=datei.json), Exit-Code 1 bei Abweichung.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REF = process.env.M1_REF ?? "";
const HIDDEN_S = Number(process.env.HIDDEN_S ?? 320);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const work = mkdtempSync(join(tmpdir(), "m1-browser-"));

// ---------- the page: the real hooks, wired as in Game.tsx, against counting stand-ins ----------
const HOOKS = ["useTreasurySync", "useResources", "useCivic", "useStiftung"];
/** With M1_REF the four hooks come from that git ref (the state before M1 has no useVisiblePoll); everything else is the working tree. */
const hookFile = (name) => {
  if (!REF) return join(ROOT, "src/components/hooks", `${name}.ts`);
  // inside the repository's node_modules, so that "react" resolves from there; never tracked by git
  const dir = join(ROOT, "node_modules/.cache/m1-browser-ref");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${name}.ts`);
  writeFileSync(
    file,
    execFileSync("git", ["show", `${REF}:src/components/hooks/${name}.ts`], { cwd: ROOT }),
  );
  return file;
};
const STUBS = {
  "@tanstack/react-start": "export const useServerFn = (f) => f;",
  "@/lib/treasury.functions": `export const settleTreasury = async ({ data }) => { window.__call("settleTreasury");
    return { seed: data.seed, balance: 500, daily: 10, population: 30, earned: 0, active: true, settled: true, pending: false, receipts: {}, roadArchive: [] }; };`,
  "@/lib/resources.functions": "export const certifyMySite = async () => ({});",
  "@/lib/fresh-auth": "export const fresh = (f) => f;",
  "@/lib/client-protocol": "export const CLIENT_PROTOCOL = 2;",
  "@/game/time": "export const clock = () => Date.now();",
  "@/game/resources": "export const resourcesSince = () => 0;",
  "@/game/stiftung": "export const stiftSince = () => 0;",
  "@/integrations/supabase/client": `
    const RES = { active: true, from: "2026-12-04T00:00:00+00:00", next: "2100-01-01T00:00:00+00:00", site: "grain", pending: false,
      wood: { stock: 60, rate: 4, cap: 200 }, stone: { stock: 30, rate: 1.5, cap: 200 }, ankauf: { since: "2026-12-04T00:00:00+00:00", wood: 2, stone: 3, last: null } };
    const STIFT = () => ({ active: true, from: "2026-12-04T00:00:00+00:00", now: new Date().toISOString(), tax: 40, price: 160, vorrang: null,
      quota: { wood: 4, stone: 3 }, spital: null, waage: null });
    export const supabase = {
      rpc: async (fn) => { window.__call(fn); return { data: fn === "resource_overview_v2" ? JSON.parse(JSON.stringify(RES)) : fn === "stift_overview" ? STIFT() : null, error: null }; },
      from: (table) => ({ select: () => ({ eq: async () => { window.__call(table); return { data: table === "civic_quota" ? [{ wood: 4, stone: 3 }] : [], error: null }; } }) }),
    };`,
};
const entry = `
  import { createElement, useState } from "react";
  import { createRoot } from "react-dom/client";
  import { useTreasurySync } from "m1-hook:useTreasurySync";
  import { useResources } from "m1-hook:useResources";
  import { useCivic } from "m1-hook:useCivic";
  import { useStiftung } from "m1-hook:useStiftung";
  window.__calls = [];
  window.__call = (name) => window.__calls.push({ name, at: Date.now(), state: document.visibilityState });
  window.__events = [];
  for (const [t, n] of [[document, "visibilitychange"], [window, "focus"], [window, "blur"], [window, "pageshow"]])
    t.addEventListener(n, () => window.__events.push({ n, at: Date.now(), state: document.visibilityState }));
  const my = { id: "village-me", user_id: "user-1", realm: "europe" };
  function App() {
    const [purchases, setPurchases] = useState([]);
    const [sig, setSig] = useState("p0:0");
    // what realtime does in Game.tsx: a neighbour's purchase replaces the map-wide list; an own money row changes the signature
    window.__neighbourBuys = () => setPurchases((p) => [...p, { id: "p" + p.length }]);
    window.__ownRow = () => setSig((s) => s + "+");
    const t = useTreasurySync(my, "user-1", [sig]);
    const r = useResources(my, "user-1", [purchases]);
    const c = useCivic(my, "user-1", [purchases, r.res]);
    useStiftung(my, "user-1", [purchases, r.res, c.civic], false);
    return createElement("pre", null, JSON.stringify(t.accounting));
  }
  createRoot(document.getElementById("root")).render(createElement(App));
`;
const exts = ["", ".ts", ".tsx", "/index.ts"];
await build({
  stdin: { contents: entry, resolveDir: ROOT, loader: "js" },
  bundle: true,
  format: "iife",
  outfile: join(work, "bundle.js"),
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "error",
  plugins: [
    {
      name: "m1",
      setup(b) {
        b.onResolve({ filter: /^m1-hook:/ }, (a) => ({ path: hookFile(a.path.slice(8)) }));
        b.onResolve({ filter: /.*/ }, (a) => {
          if (STUBS[a.path] !== undefined) return { path: a.path, namespace: "m1-stub" };
          if (!a.path.startsWith("@/")) return undefined;
          // a hook of the reference state still means the reference state when another hook imports it
          const hook = /^@\/components\/hooks\/(\w+)$/.exec(a.path);
          if (hook && HOOKS.includes(hook[1])) return { path: hookFile(hook[1]) };
          const base = join(ROOT, "src", a.path.slice(2));
          for (const e of exts)
            if (existsSync(base + e) && !/\/$/.test(base + e)) return { path: base + e };
          return { errors: [{ text: `cannot resolve ${a.path}` }] };
        });
        b.onLoad({ filter: /.*/, namespace: "m1-stub" }, (a) => ({
          contents: STUBS[a.path],
          loader: "js",
          resolveDir: ROOT,
        }));
      },
    },
  ],
});
writeFileSync(
  join(work, "index.html"),
  '<!doctype html><meta charset="utf-8"><title>M1</title><div id="root"></div><script src="bundle.js"></script>',
);

// ---------- Chrome over the DevTools protocol (no dependency) ----------
const port = 9300 + Math.floor(Math.random() * 500);
const args = [
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${join(work, "profile")}`,
  "--no-sandbox",
  "--no-first-run",
  "--no-default-browser-check",
  "--disable-background-networking",
  "--disable-component-update",
  "--disable-sync",
  "--allow-file-access-from-files",
  "--window-size=900,700",
  "about:blank",
];
if (!process.env.HEADFUL) args.unshift("--headless=new");
const chrome = spawn(process.env.CHROME ?? "/usr/bin/google-chrome", args, { stdio: "ignore" });
let info;
for (let i = 0; i < 150 && !info; i++) {
  try {
    info = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  } catch {
    await sleep(100);
  }
}
if (!info) throw new Error("Chrome did not start");
const ws = new WebSocket(info.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.onopen = res;
  ws.onerror = rej;
});
let serial = 0;
const waits = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  const w = d.id && waits.get(d.id);
  if (!w) return;
  waits.delete(d.id);
  if (d.error) w.rej(new Error(d.error.message));
  else w.res(d.result);
};
const send = (method, params = {}, sessionId) =>
  new Promise((res, rej) => {
    const id = ++serial;
    waits.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
const openTab = async (url) => {
  const { targetId } = await send("Target.createTarget", { url });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  return {
    activate: () => send("Target.activateTarget", { targetId }),
    evaluate: async (expression) => {
      const r = await send(
        "Runtime.evaluate",
        { expression, returnByValue: true, awaitPromise: true },
        sessionId,
      );
      if (r.exceptionDetails)
        throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    },
  };
};

// ---------- the run ----------
const NAMES = [
  "settleTreasury",
  "resource_overview_v2",
  "civic_stages",
  "civic_quota",
  "stift_overview",
];
const game = await openTab(`file://${join(work, "index.html")}`);
const other = await openTab("about:blank"); // the tab the player switches to
await game.activate();
const calls = () => game.evaluate("window.__calls");
const state = () => game.evaluate("document.visibilityState");
const count = (list, from = 0, to = Infinity, hiddenOnly = false) =>
  Object.fromEntries(
    NAMES.map((n) => [
      n,
      list.filter(
        (c) => c.name === n && c.at >= from && c.at < to && (!hiddenOnly || c.state === "hidden"),
      ).length,
    ]),
  );
const rows = [];
let failed = 0;
const check = (what, got, want, ok) => {
  rows.push({ what, got: JSON.stringify(got), want, ok });
  if (!ok) failed++;
  console.log(
    `${ok ? "ok  " : "FAIL"} ${what}\n       ${JSON.stringify(got)}   (erwartet: ${want})`,
  );
};
const sync = (c) => c.settleTreasury,
  res = (c) => c.resource_overview_v2;
console.log(
  `${info.Browser}${process.env.HEADFUL ? " (Fenster)" : " (headless=new)"} — Hooks: ${REF || "Arbeitsstand"} — ${HIDDEN_S} s im Hintergrund`,
);

await sleep(3000);
const t0 = Date.now();
const start = count(await calls());
check(
  "Start, Tab sichtbar: ein Abgleich, eine Rohstoffabfrage",
  { state: await state(), ...start },
  "sichtbar, je 1 (Gemeindebau und Stiftung je 2)",
  (await state()) === "visible" && sync(start) === 1 && res(start) === 1,
);

await sleep(125_000);
const tVisible = Date.now();
const seen = count(await calls(), t0, tVisible);
check(
  "125 s sichtbar: zwei Minutentakte",
  seen,
  "je 2 Abgleiche und Rohstoffabfragen, sonst 0",
  sync(seen) === 2 && res(seen) === 2 && seen.civic_stages === 0 && seen.stift_overview === 0,
);

// the player switches to another tab: a real visibilitychange
await other.activate();
await sleep(1500);
const tHidden = Date.now();
check(
  "Tabwechsel: der Tab meldet sich verborgen",
  await state(),
  "hidden",
  (await state()) === "hidden",
);
// while nobody looks: every 40 s a neighbour buys something, twice an own money row arrives
const pokes = Math.floor((HIDDEN_S - 20) / 40);
for (let i = 0; i < pokes; i++) {
  await sleep(40_000);
  await game.evaluate(
    `window.__neighbourBuys(); ${i === 1 || i === 4 ? "window.__ownRow();" : ""} 0`,
  );
}
await sleep(Math.max(0, HIDDEN_S * 1000 - (Date.now() - tHidden)));
const tBack = Date.now();
const away = count(await calls(), tHidden, tBack);
const awayTotal = NAMES.reduce((a, n) => a + away[n], 0);
check(
  `${Math.round((tBack - tHidden) / 1000)} s verborgen, ${pokes} fremde Käufe, zwei eigene Zeilen: keine automatische Abfrage`,
  away,
  "alles 0",
  awayTotal === 0,
);

// back to the game's tab
await game.activate();
await sleep(4000);
const tReturned = Date.now();
const back = count(await calls(), tBack, tReturned);
check(
  "Rückkehr: genau ein Abgleich und eine Rohstoffabfrage, Gemeindebau und Stiftung je einmal (geänderte Kaufliste)",
  { state: await state(), ...back },
  "sichtbar, je 1",
  (await state()) === "visible" &&
    sync(back) === 1 &&
    res(back) === 1 &&
    back.civic_stages === 1 &&
    back.civic_quota === 1 &&
    back.stift_overview === 1,
);

await sleep(62_000);
const tTick = Date.now();
const tick = count(await calls(), tReturned, tTick);
check(
  "eine Minute später: der Takt läuft wieder",
  tick,
  "je 1 Abgleich und Rohstoffabfrage, sonst 0",
  sync(tick) === 1 && res(tick) === 1 && tick.civic_stages === 0,
);

// six quick tab switches within half a minute
const tFlip = Date.now();
for (let i = 0; i < 6; i++) {
  await other.activate();
  await sleep(2500);
  await game.activate();
  await sleep(2500);
}
const flip = count(await calls(), tFlip, Date.now());
check(
  "sechs Tabwechsel in 30 s: höchstens ein Zeittakt je Bereich",
  flip,
  "Abgleich und Rohstoffe höchstens 1, sonst 0",
  sync(flip) <= 1 && res(flip) <= 1 && flip.civic_stages === 0 && flip.stift_overview === 0,
);

const all = await calls();
const hiddenCalls = all.filter((c) => c.state === "hidden");
check(
  "über den ganzen Lauf: kein Aufruf aus einem verborgenen Tab",
  count(hiddenCalls),
  "alles 0",
  hiddenCalls.length === 0,
);

const events = await game.evaluate("window.__events");
console.log(
  `\nEreignisse des Browsers im Spiel-Tab: ${events.map((e) => `${e.n}:${e.state}`).join(" ")}`,
);
if (process.env.OUT)
  writeFileSync(
    process.env.OUT,
    JSON.stringify(
      {
        browser: info.Browser,
        headful: !!process.env.HEADFUL,
        ref: REF || "worktree",
        rows,
        calls: all,
        events,
      },
      null,
      1,
    ),
  );
try {
  await send("Browser.close");
} catch {
  /* closing ends the connection */
}
chrome.kill();
console.log(failed ? `\n${failed} Abweichung(en)` : "\nalles wie erwartet");
process.exit(failed ? 1 : 0);
