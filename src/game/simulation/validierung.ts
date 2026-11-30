/**
 * Validierungsläufe V1–V4 des Masterplans (11.2, Vor-P6-Prüfung) mit dem Modell der gebauten Regeln.
 * CLI: tsx src/game/simulation/validierung.ts <szenario,…|V1|V2|V3|V4|GELD|liste>   → eine JSON-Zeile je Lauf in $SIM_OUT/<id>.json
 * Offline-Werkzeug, vom Spiel nie importiert. Die Aufbauten folgen dem Masterplan; was dort nicht steht, ist unten als
 * ANNAHME gekennzeichnet.
 */
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { simulate } from "./engine";
import { PROFILES, LOCATIONS } from "./profiles";
import { MONUMENT_PRICES_NEW } from "../monument-price";
import { foundingIsolated } from "../founding-roads";
import type { CharterPath } from "../world";
import type { SimConfig, SimResult } from "./types";

type Scen = { id: string; test: string; cfg: SimConfig; note?: string };
const P = PROFILES, CH: CharterPath[] = ["farm", "craft", "trade", "culture"];
const S: Scen[] = [];
/**
 * Korrektur vom 28.11.2026 (docs/validierung): Die Standardläufe der Simulation stellen zwei Nachbardörfer in 15 Feldern
 * Abstand auf. Das Spiel selbst erlaubt keine Gründung näher als MIN_SEED_DISTANCE = 40; in 15 Feldern nehmen die
 * Nachbarn dem Dorf drei Viertel seines Baulands. Die Validierungsläufe V3, V4 und der Geldmodell-Vergleich stehen
 * deshalb auf 40 Feldern und gründen am 30.11.2026 (ab dann gilt die neue Küstenform, COAST_AREA_SINCE).
 */
/**
 * Stand 30.11.2026 (main mit D15, öffentlich ab 01.12.2026): Die Läufe zahlen die Monumente zu den D15-Preisen in Raten
 * (monumentPlan); die D15-Wirkungen rechnet das Spiel ab dem Stichtag ohnehin. D15=0 lässt die Katalogpreise stehen.
 */
const D15 = process.env["D15"] === "0" ? {} : { monumentPlan: { instalments: true, prices: Object.fromEntries(Object.entries(MONUMENT_PRICES_NEW).flatMap(([m, ps]) => ps.map((p, i) => [`${m}${i + 1}`, p]))) } };
const NEU = { start: "2026-11-30T00:00:00Z", neighbourDistance: 40, ...D15 } as const;
// V1: kein Login, kein Kauf, keine Entscheidung, kein Freibrief; Binnenland, Hügel, Küste; verbunden und isoliert; 730 Tage.
// ANNAHME: "verbunden" = zwei Nachbardörfer in 15 Feldern Abstand, aber keine eigene Handelsstraße (eine Straße ist eine
// Spielerentscheidung); "isoliert" = kein Nachbardorf.
for (const l of ["grain", "workshop", "gateway"]) for (const nb of [2, 0] as const)
  S.push({ id: `V1-${l}-${nb ? "verbunden" : "isoliert"}`, test: "V1", cfg: { profile: P.regelmaessig, charter: "farm", location: l, days: 730, passive: true, noCharter: true, neighbours: nb, track: true, built: true } });
// V4: alle Standorttypen × alle Freibriefe, verbunden, regelmäßig; bis Hansestadt + 60, spätestens Tag 800.
for (const l of Object.keys(LOCATIONS)) for (const c of CH)
  S.push({ id: `V4-${l}-${c}`, test: "V4", cfg: { ...NEU, profile: P.regelmaessig, charter: c, location: l, days: 800, stopAfterHanse: 60, track: true, built: true } });
// Vergleich mit dem Geldmodell (ohne built): Basisstandorte × Freibriefe, sonst gleich.
for (const l of ["grain", "workshop", "gateway"]) for (const c of CH)
  S.push({ id: `GELD-${l}-${c}`, test: "GELD", cfg: { ...NEU, profile: P.regelmaessig, charter: c, location: l, days: 800, stopAfterHanse: 60, track: true } });
// V3: aktives (regelmäßiges) Profil; (i) kein Handelsweg, (ii) zwei Straßen, (iii) genau ein Weg, (iv) Küste ohne
// Landnachbarn, (v) Küste mit einer Straße. ANNAHME: Binnenland = Standort grain mit Bauernsatzung, Küste = Standort
// gateway mit Handelssatzung; Seewege entstehen nur aus den Käufen des Profils (Leuchtturm, Salzkai/Räucherei, Fischerhütte).
S.push({ id: "V3-i-binnen-0", test: "V3", cfg: { ...NEU, profile: P.regelmaessig, charter: "farm", location: "grain", days: 800, stopAfterHanse: 60, neighbours: 0, track: true, built: true } });
S.push({ id: "V3-ii-binnen-2", test: "V3", cfg: { ...NEU, profile: P.regelmaessig, charter: "farm", location: "grain", days: 800, stopAfterHanse: 60, neighbours: 2, track: true, built: true } });
S.push({ id: "V3-iii-binnen-1", test: "V3", cfg: { ...NEU, profile: P.regelmaessig, charter: "farm", location: "grain", days: 800, stopAfterHanse: 60, neighbours: 1, track: true, built: true } });
S.push({ id: "V3-iv-kueste-0", test: "V3", cfg: { ...NEU, profile: P.regelmaessig, charter: "trade", location: "gateway", days: 800, stopAfterHanse: 60, neighbours: 0, track: true, built: true } });
S.push({ id: "V3-v-kueste-1", test: "V3", cfg: { ...NEU, profile: P.regelmaessig, charter: "trade", location: "gateway", days: 800, stopAfterHanse: 60, neighbours: 1, track: true, built: true } });
// V2 and the extra profiles of V4 depend on the V4 results: given on the command line as
//   V2:<id>:<location>:<charter>:<loginUntil>   and   X:<id>:<profile>:<location>:<charter>[:geld]
for (const a of process.argv.slice(2).flatMap((x) => x.split(","))) {
  const p = a.split(":");
  if (p[0] === "V2") S.push({ id: p[1]!, test: "V2", cfg: { profile: P.regelmaessig, charter: p[3] as CharterPath, location: p[2]!, days: +p[4]! + 180, loginUntil: +p[4]!, track: true, built: p[5] ? JSON.parse(Buffer.from(p[5], "base64").toString()) : true } });
  if (p[0] === "X") S.push({ id: p[1]!, test: "V4x", cfg: { profile: P[p[2] as keyof typeof P], charter: p[4] as CharterPath, location: p[3]!, days: 800, stopAfterHanse: 60, track: true, ...(p[5] === "geld" ? {} : { built: true as const }) } });
  // J:<id>:<base64 JSON>: any run — {profile, charter, location, …SimConfig fields}; `built` defaults to true
  if (p[0] === "J") { const j = JSON.parse(Buffer.from(p[2]!, "base64").toString()); S.push({ id: p[1]!, test: j.test ?? "J", cfg: { days: 800, stopAfterHanse: 60, track: true, built: true, ...D15, ...j, profile: P[(j.profile ?? "regelmaessig") as keyof typeof P] } }); }
  if (p[0] === "B") S.push({ id: p[1]!, test: "ANNAHME", cfg: { profile: P.regelmaessig, charter: p[3] as CharterPath, location: p[2]!, days: 800, stopAfterHanse: 60, track: true, built: JSON.parse(Buffer.from(p[4]!, "base64").toString()) } });
}

/** First day from which households and citizens stay within ±1 % (of their mean) for 60 days; null = never. */
export function settleDay(daily: SimResult["daily"]): number | null {
  for (let i = 0; i + 60 <= daily.length; i++) {
    const w = daily.slice(i, i + 60);
    const ok = (f: (r: SimResult["daily"][0]) => number) => { const v = w.map(f), lo = Math.min(...v), hi = Math.max(...v); return hi === 0 ? false : (hi - lo) / hi <= 0.01; };
    if (ok((r) => r.population) && ok((r) => r.households)) return w[0]!.day;
  }
  return null;
}
function summary(s: Scen, r: SimResult, secs: number) {
  const d = r.daily, last = d.at(-1)!, st = settleDay(d), after = st === null ? [] : d.filter((x) => x.day >= st);
  const [x, y] = LOCATIONS[s.cfg.location]!.at, nb = s.cfg.neighbours ?? 2;
  const nbs = [15, -15].slice(0, nb).map((dx, i) => ({ id: `nb${i + 1}`, name: "nb", owner: "nb", x: x + dx, y, hue: 0, realm: "europe", created_at: "2026-09-13T00:00:00Z" }));
  const b = r.built, at = (day: number) => d.find((q) => q.day === day);
  const sum = (from: number, to: number, f: (q: SimResult["daily"][0]) => number) => d.filter((q) => q.day >= from && q.day <= to).reduce((a, q) => a + f(q), 0);
  return { id: s.id, test: s.test, profile: s.cfg.profile.key, charter: s.cfg.noCharter ? null : s.cfg.charter, location: s.cfg.location, way: r.way, neighbours: nb, built: !!b, secs,
    lastDay: last.day, rankDays: r.rankDays, hansestadtDay: r.hansestadtDay, population: last.population, households: last.households, balance: last.balance,
    popMax: Math.max(...d.map((q) => q.population)), popMin90: Math.min(...d.filter((q) => q.day > 90).map((q) => q.population)), hhMin90: Math.min(...d.filter((q) => q.day > 90).map((q) => q.households)),
    settleDay: st, lowAfterSettle: after.length ? { population: Math.min(...after.map((q) => q.population)), households: Math.min(...after.map((q) => q.households)) } : null,
    pop: [30, 60, 90, 180, 270, 365, 450, 545, 640, 730].map((k) => at(k)?.population ?? null), hh: [30, 60, 90, 180, 270, 365, 450, 545, 640, 730].map((k) => at(k)?.households ?? null),
    track: r.track, rankTrueEnd: r.track?.at(-1)?.rank ?? null, rankTrueMin90: r.track ? Math.min(...r.track.filter((t) => t.day > 90).map((t) => t.rank)) : null, waysEnd: r.track?.at(-1)?.ways ?? null,
    foundingWarning: foundingIsolated(x, y, "europe" as never, nbs as never),
    gross: r.gross, booked: r.booked, lost: r.lost, lostShare: r.lostShare, spent: r.spent, bySource: r.bySource, overflowDays: r.overflowDays,
    saturationDay: r.saturationDay, unlockedDoneDay: r.unlockedDoneDay, remaining: r.remaining.length, volume: r.volume, strategyDoneDay: r.strategyDoneDay,
    // per 200-day block: income, lost at the cap, spent
    blocks: [0, 200, 400, 600].map((f) => ({ from: f + 1, income: sum(f + 1, f + 200, (q) => q.income), lost: sum(f + 1, f + 200, (q) => q.lost), spent: sum(f + 1, f + 200, (q) => q.spent) })),
    loginUntil: s.cfg.loginUntil ?? null,
    start: s.cfg.start ?? "2026-11-12T00:00:00Z", setup: { neighbourTowns: s.cfg.neighbourTowns ?? s.cfg.neighbours ?? 2, roads: Math.min(s.cfg.neighbourTowns ?? s.cfg.neighbours ?? 2, s.cfg.roads ?? s.cfg.neighbours ?? 2), neighbourDistance: s.cfg.neighbourDistance ?? 15, coastRule: s.cfg.coastRule ?? "date", days: s.cfg.days ?? 730 },
    diagnosis: r.diagnosis ?? null,
    built_: b ? { options: b.options, stock: b.stock, quota: b.quota, ankauf: b.ankauf, kontor: b.kontor, produced: b.produced,
      civic: b.civic.map((c) => ({ item: c.item, opened: c.openedDay, funded: c.fundedDay, material: c.materialDay, done: c.doneDay, paid: c.paid, price: c.price, kontor: c.kontor, budget: c.budget, got: c.got, need: c.need })),
      stift: { closes: b.stift.closes, deposits: b.stift.deposits, endowedDays: b.stift.endowedDays, open: b.stift.rows.filter((q) => !q.done_at).map((q) => ({ bau: q.bau, nr: q.nr, price: q.price, paid: q.paid, opened: q.opened_at })),
        last: b.stift.rows.filter((q) => q.done_at).slice(-2).map((q) => ({ bau: q.bau, nr: q.nr, done: q.done_at, until: q.until_at })), firstClose: b.stift.rows.find((q) => q.closedDay !== null)?.closedDay ?? null,
        kontorCloses: b.stift.rows.filter((q) => (q.kontor ?? 0) > 0).length },
      stockMin: { wood: Math.min(...b.daily.map((q) => q.wood)), stone: Math.min(...b.daily.map((q) => q.stone)) }, stockMax: { wood: Math.max(...b.daily.map((q) => q.wood)), stone: Math.max(...b.daily.map((q) => q.stone)) },
      stockAt: [100, 200, 400, 600].map((k) => b.daily.find((q) => q.day === k) ?? null),
      fountain: r.bought.filter((q) => q.item.startsWith("fountain")).map((q) => `${q.item}@${q.day}`), steingrube: r.bought.find((q) => q.item === "steingrube")?.day ?? null } : null };
}

const want = process.argv.slice(2).flatMap((x) => x.split(",")).filter((a) => !/^(V2|X|B|J):/.test(a));
const pick = S.filter((s) => want.includes(s.id) || want.includes(s.test) || /^(V2|V4x|ANNAHME)$/.test(s.test) || process.argv.slice(2).some((a) => a.startsWith(`J:${s.id}:`)));
if (want.includes("liste")) { for (const s of S) console.log(s.id); process.exit(0); }
if (process.env["REVERSE"] === "1") pick.reverse();                              // a second worker from the other end
const out = process.env["SIM_OUT"] ?? "/tmp/validierung";
mkdirSync(out, { recursive: true });
for (const s of pick) {
  if (existsSync(`${out}/${s.id}.json`) && process.env["FORCE"] !== "1") { console.log(s.id, "vorhanden"); continue; }
  const t = Date.now(), r = simulate(s.cfg), secs = Math.round((Date.now() - t) / 1000);
  writeFileSync(`${out}/${s.id}.json`, JSON.stringify(summary(s, r, secs)));
  console.log(s.id, `${secs}s`, `hanse=${r.hansestadtDay}`, `rang=${JSON.stringify(r.rankDays)}`, `pop=${r.population}`);
}
