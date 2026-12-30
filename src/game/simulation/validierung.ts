/**
 * Validierungsläufe V1–V4 des Masterplans (11.2, Vor-P6-Prüfung) mit dem Modell der gebauten Regeln.
 * CLI: tsx src/game/simulation/validierung.ts <id,…|V1|V2|V3|V4|GELD|ANNAHME|PROFIL|W|HEUTE|GESAMT|GELDPAKET|HIST15|liste>
 *      → eine JSON-Datei je Lauf in $SIM_OUT/<id>.json (Standard /tmp/validierung)
 * Offline-Werkzeug, vom Spiel nie importiert. Die Aufbauten folgen dem Masterplan; was dort nicht steht, ist unten als
 * ANNAHME gekennzeichnet.
 *
 * REGULÄRER AUFBAU (alle Gruppen außer HIST15): Gründung 30.11.2026 (neue Küstenform, COAST_AREA_SINCE), Nachbardörfer
 * in 40 Feldern (MIN_SEED_DISTANCE des Spiels), Monumente zu D15-Preisen in Raten (monumentPlan; D15=0 schaltet das ab).
 * HIST15 sind die alten Läufe mit 15 Feldern, Gründung 12.11.2026 und Katalogpreisen: nur zum Vergleich mit früheren
 * Berichten und als Stressfall (so dicht lässt das Spiel keine Gründung zu). Sie sind in jeder Ausgabe `historic: true`.
 */
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { simulate } from "./engine";
import { PROFILES, LOCATIONS } from "./profiles";
import { firstHeldForDays } from "./rank-metrics";
import { MONUMENT_PRICES_NEW } from "../monument-price";
import { foundingIsolated } from "../founding-roads";
import type { CharterPath } from "../world";
import type { BuiltOptions } from "./built";
import type { SimConfig, SimResult } from "./types";

/** V2: the stop day is not written down but derived — the first day the reference run (same set-up, logins never stop)
 *  counts `targetRank`; from the day after, the player never logs in again, and the run goes on for `afterDays`. */
export type V2Plan = { targetRank: 2 | 3 | 4; afterDays: number; /** length of the reference run (default 800, ends at Hansestadt) */ referenceDays?: number };
export type Scen = { id: string; test: string; cfg: SimConfig; historic?: true; v2?: V2Plan; note?: string };

/** A copy without the named keys (an absent option is not the same as `undefined` for SimConfig). */
const without = <T extends object, K extends keyof T>(o: T, ...ks: K[]): Omit<T, K> => { const c = { ...o }; for (const k of ks) delete c[k]; return c; };
const P = PROFILES, CH: CharterPath[] = ["farm", "craft", "trade", "culture"];
export const NEIGHBOUR_DISTANCE = 40, START = "2026-11-30T00:00:00Z";
/** D15 (in the game since 2026-12-01): every monument step at its D15 price, paid in instalments at each login. */
export const d15Plan = (): NonNullable<SimConfig["monumentPlan"]> =>
  ({ instalments: true, prices: Object.fromEntries(Object.entries(MONUMENT_PRICES_NEW).flatMap(([m, ps]) => ps.map((p, i) => [`${m}${i + 1}`, p]))) });
const A_VARIANTS: Record<string, BuiltOptions | false> = {
  standard: {}, "nur-material": { civicShare: 0, stiften: false }, "ohne-stiften": { stiften: false }, "rate-20": { civicShare: 0.2 }, "rate-100": { civicShare: 1 },
  "spital-zuerst": { civicOrder: ["spital1", "waage1", "spital2", "waage2", "spital3"] }, "stift-20": { stiftShare: 0.2 }, "ohne-extras": { extras: false }, geldmodell: false,
};
const X_RUNS = [["gelegenheit", "langsam", "workshop", "craft"], ["gelegenheit", "schnell", "gateway-river", "trade"], ["optimierer", "langsam", "workshop", "craft"], ["optimierer", "schnell", "gateway-river", "trade"]] as const;

/** All built-in scenarios. `d15` = false leaves the catalogue prices in one payment (env D15=0). */
export function scenarios(d15 = true): Scen[] {
  const S: Scen[] = [], NEU = { start: START, neighbourDistance: NEIGHBOUR_DISTANCE, ...(d15 ? { monumentPlan: d15Plan() } : {}) };
  const run = { ...NEU, profile: P.regelmaessig, days: 800, stopAfterHanse: 60, track: true, built: true as const };
  const open = without(run, "stopAfterHanse"), money = without(run, "built"), fixed = without(run, "stopAfterHanse", "built");
  const built = (o: BuiltOptions | false) => (o === false ? {} : { built: Object.keys(o).length ? o : (true as const) });
  // V1: kein Login, kein Kauf, keine Entscheidung, kein Freibrief; Binnenland, Hügel, Küste; verbunden und isoliert; 730 Tage.
  // ANNAHME: "verbunden" = zwei Nachbardörfer ohne eigene Handelsstraße (eine Straße ist eine Spielerentscheidung);
  // "isoliert" = kein Nachbardorf.
  for (const l of ["grain", "workshop", "gateway"]) for (const nb of [2, 0] as const)
    S.push({ id: `V1-${l}-${nb ? "verbunden" : "isoliert"}`, test: "V1", cfg: { ...NEU, profile: P.regelmaessig, charter: "farm", location: l, days: 730, passive: true, noCharter: true, neighbours: nb, track: true, built: true } });
  // V2: Inaktivität ab dem Erreichen von Dorf, Kleinstadt, Handelsstadt; 180 Tage danach. Der Stopptag wird aus dem
  // Referenzlauf abgeleitet (V2Plan). ANNAHME: Standort grain, Bauernsatzung; "unbezahlt" zahlt nur 0,5 % in die Baustufe.
  for (const [n, r] of [["dorf", 2], ["kleinstadt", 3], ["handelsstadt", 4]] as const)
    S.push({ id: `V2-${n}`, test: "V2", cfg: { ...open, charter: "farm", location: "grain" }, v2: { targetRank: r, afterDays: 180 } });
  S.push({ id: "V2-handelsstadt-unbezahlt", test: "V2", cfg: { ...open, charter: "farm", location: "grain", built: { civicShare: 0.005 } }, v2: { targetRank: 4, afterDays: 180 } });
  // V3: aktives (regelmäßiges) Profil; (i) kein Handelsweg, (ii) zwei Straßen, (iii) genau ein Weg, (iv) Küste ohne
  // Landnachbarn, (v) Küste mit einer Straße. ANNAHME: Binnenland = grain/Bauern, Küste = gateway/Handel; Seewege
  // entstehen nur aus den Käufen des Profils. (iv) läuft bis Tag 1100, weil es die Hansestadt erst nach Tag 800 erreicht.
  // "fair": Vergleichsfall zu (iv) — Binnenland, zwei Straßen, Nachbarn so weit (80 Felder), dass sie kein Land nehmen.
  S.push({ id: "V3-i-binnen-0", test: "V3", cfg: { ...run, charter: "farm", location: "grain", neighbours: 0 } });
  S.push({ id: "V3-ii-binnen-2", test: "V3", cfg: { ...run, charter: "farm", location: "grain", neighbours: 2 } });
  S.push({ id: "V3-iii-binnen-1", test: "V3", cfg: { ...run, charter: "farm", location: "grain", neighbours: 1 } });
  S.push({ id: "V3-iv-kueste-0", test: "V3", cfg: { ...run, charter: "trade", location: "gateway", neighbours: 0, days: 1100, diagnoseAt: [600] } });
  S.push({ id: "V3-v-kueste-1", test: "V3", cfg: { ...run, charter: "trade", location: "gateway", neighbours: 1 } });
  for (const c of ["farm", "trade"] as const) S.push({ id: `V3-fair-${c}`, test: "V3", cfg: { ...run, charter: c, location: "grain", neighbourDistance: 80, diagnoseAt: [600] } });
  // V4: alle Standorttypen × alle Freibriefe, verbunden, regelmäßig; bis Hansestadt + 60, spätestens Tag 800.
  for (const l of Object.keys(LOCATIONS)) for (const c of CH) S.push({ id: `V4-${l}-${c}`, test: "V4", cfg: { ...run, charter: c, location: l } });
  // Vergleich mit dem Geldmodell (ohne built): Basisstandorte × Freibriefe, sonst gleich.
  for (const l of ["grain", "workshop", "gateway"]) for (const c of CH) S.push({ id: `GELD-${l}-${c}`, test: "GELD", cfg: { ...money, charter: c, location: l } });
  // Annahmen-Varianten des Modells der gebauten Regeln: grain/Bauern, feste 600 Tage (gleiche Dauer für jeden Geldvergleich).
  for (const [k, o] of Object.entries(A_VARIANTS)) S.push({ id: `A-${k}`, test: "ANNAHME", cfg: { ...fixed, charter: "farm", location: "grain", days: 600, ...built(o) } });
  // Andere Spielerprofile an der langsamsten und der schnellsten Kombination der ersten Runde.
  for (const [p, n, l, c] of X_RUNS) S.push({ id: `X-${p}-${n}`, test: "PROFIL", cfg: { ...run, profile: P[p], charter: c, location: l } });
  // Ohne Nachbarn: Küste (gateway) und Hügel (workshop), alle Freibriefe, bis Tag 1100.
  for (const l of ["gateway", "workshop"]) for (const c of CH) S.push({ id: `W-${l}-${c}-n0`, test: "W", cfg: { ...run, charter: c, location: l, neighbours: 0, days: 1100, diagnoseAt: [600] } });

  // HEUTE — Geldkreislauf mit den seit Dezember 2026 geltenden Regeln: Gründung 26.12.2026, kostenlose Ehrenämter, Marktverkauf je
  // Login-Tag, Ausbaustufen. Fünf Profile × drei Basisstandorte. Zusätze: Monumentkauf bzw. Truhenausbau bei den Profilen, die
  // beides laut Annahme nie tun (trennt Verhalten und Regel); ohne Stiftung; mit der noch nicht aktiven Versorgungskopplung.
  const H26 = { ...run, start: "2026-12-26T00:00:00Z", heute: true as const, stopAfterHanse: 0 };
  const heute = (id: string, l: string, c: CharterPath, p: SimConfig["profile"], x: Partial<SimConfig> = {}) => S.push({ id: `HEUTE-${id}`, test: "HEUTE", cfg: { ...H26, location: l, charter: c, profile: { ...p, ausbau: p.civic }, ...x } });
  for (const [l, c] of [["grain", "farm"], ["workshop", "craft"], ["gateway", "trade"]] as const) for (const p of Object.values(P)) heute(`${l}-${p.key}`, l, c, p);
  heute("grain-gelegenheit-monumente", "grain", "farm", { ...P.gelegenheit, monumentsFrom: 0 });
  heute("grain-sparsam-truhe", "grain", "farm", { ...P.sparsam, chest: true });
  for (const p of [P.gelegenheit, P.regelmaessig]) { heute(`grain-${p.key}-ohne-stiften`, "grain", "farm", p, { built: { stiften: false } }); heute(`grain-${p.key}-versorgung`, "grain", "farm", p, { zuzug: {} }); }

  // GESAMT — alle Regeln zusammen, wie sie ab dem 09.01.2027 gelten: HEUTE samt Nahrungskopplung. "bestand" = am 20.11.2026 gegründet, am
  // Stichtag 50 Tage alt, E9 an diesem Tag (Dorftag 51); "neu" = Neugründung mit Schonfrist, Winter und Sommer; "ohne-login" = nie ein Kauf, kein Freibrief,
  // keine Straße; "abwesend" = regelmäßig bis Tag 150, danach nie wieder.
  const G = (id: string, l: string, c: CharterPath, p: SimConfig["profile"], x: Partial<SimConfig>) => {
    const cfg: SimConfig = { ...H26, location: l, charter: c, profile: { ...p, ausbau: p.civic }, ...x };
    S.push({ id: `GESAMT-${id}`, test: "GESAMT", cfg });
    // GELDPAKET — dieselben Läufe mit dem Geldpaket ab seinem Zeitpunkt (geldpaket.ts), zum Vergleich mit GESAMT
    S.push({ id: `GELDPAKET-${id}`, test: "GELDPAKET", cfg: { ...cfg, built: { ...(typeof cfg.built === "object" ? cfg.built : {}), geldpaket: Date.UTC(2027, 0, 9) } } });
  };
  const BESTAND = { start: "2026-11-20T00:00:00Z", zuzug: { ab: 51 } }, BASIS = [["grain", "farm"], ["workshop", "craft"], ["gateway", "trade"]] as const;
  for (const p of [P.regelmaessig, P.gelegenheit, P.vielspieler, P.sparsam]) for (const [l, c] of BASIS) G(`bestand-${l}-${p.key}`, l, c, p, BESTAND);
  for (const [n, start] of [["winter", "2027-01-10T00:00:00Z"], ["sommer", "2027-07-10T00:00:00Z"]] as const) for (const p of [P.regelmaessig, P.gelegenheit]) for (const [l, c] of BASIS) G(`neu-${n}-${l}-${p.key}`, l, c, p, { start, zuzug: {} });
  for (const [l, c] of BASIS) { G(`ohne-login-${l}`, l, c, P.regelmaessig, { ...BESTAND, passive: true, noCharter: true, days: 730 }); G(`abwesend-${l}`, l, c, P.regelmaessig, { ...BESTAND, loginUntil: 150, days: 730 }); }

  // HIST15 — historischer Aufbau der ersten Berichte: 15 Felder, Gründung 12.11.2026, Katalogpreise, feste V2-Stopptage.
  const old = { profile: P.regelmaessig, start: "2026-11-12T00:00:00Z", neighbourDistance: 15, days: 800, stopAfterHanse: 60, track: true }, oldOpen = without(old, "stopAfterHanse");
  const H = (id: string, cfg: SimConfig) => S.push({ id: `HIST15-${id}`, test: "HIST15", cfg, historic: true });
  for (const [k, o] of Object.entries(A_VARIANTS)) H(`A-${k}`, { ...old, charter: "farm", location: "grain", ...built(o) });
  for (const [p, n, l, c] of X_RUNS) H(`X-${p}-${n}`, { ...old, profile: P[p], charter: c, location: l, built: true });
  for (const [n, d] of [["dorf", 40], ["kleinstadt", 125], ["handelsstadt", 365]] as const) H(`V2-${n}`, { ...oldOpen, charter: "farm", location: "grain", days: d + 180, loginUntil: d, built: true });
  H("V2-handelsstadt-unbezahlt", { ...oldOpen, charter: "farm", location: "grain", days: 545, loginUntil: 365, built: { civicShare: 0.005 } });
  return S;
}

/** J:<id>:<base64 JSON of SimConfig fields> — any run on the regular set-up unless the JSON says otherwise. */
export function customScenario(arg: string, d15 = true): Scen {
  const [, id, b64] = arg.split(":"), { test, ...j } = JSON.parse(Buffer.from(b64!, "base64").toString());
  const historic = (j.neighbourDistance ?? NEIGHBOUR_DISTANCE) < NEIGHBOUR_DISTANCE && (j.neighbourTowns ?? j.neighbours ?? 2) > 0;
  return { id: id!, test: test ?? "J", ...(historic ? { historic: true as const } : {}),
    cfg: { start: START, neighbourDistance: NEIGHBOUR_DISTANCE, days: 800, stopAfterHanse: 60, track: true, built: true, ...(d15 ? { monumentPlan: d15Plan() } : {}), ...j,
      profile: P[(j.profile ?? "regelmaessig") as keyof typeof P] } };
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

/** Ledger sources the rules book without any login: tax, dowries, the Kontor's Ankauf, raids, and the daily material
 *  pull of an already funded Gemeindebau stage (DB civic_day; `<stage>:k`). Everything else needs the player. */
export const PASSIVE_SOURCE = /^(tax|dowry|ankauf|raid|(spital|waage)[1-9][0-9]*:k)$/;

/** Canonical JSON (sorted keys, undefined dropped): the same configuration always gives the same text and hash. */
export const canonical = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().filter((k) => x[k] !== undefined).map((k) => [k, x[k]])) : x));
export const configHash = (s: Pick<Scen, "cfg" | "v2">) => createHash("sha256").update(canonical({ cfg: s.cfg, v2: s.v2 ?? null })).digest("hex");
export function toolCommit(): string {
  if (process.env["SIM_COMMIT"]) return process.env["SIM_COMMIT"];
  try { const q = (c: string) => execSync(c, { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); return q("git rev-parse HEAD") + (q("git status --porcelain -- src") ? "+geändert" : ""); } catch { return "unbekannt"; }
}

/**
 * May an existing result file stand in for this run? Only when BOTH its configuration hash and its tool commit are the
 * current ones — then "skip". Anything else is an error, never a silent reuse and never an overwrite: another
 * configuration under the same name, the same configuration computed by another tool state, or a tool state that cannot
 * be named exactly (uncommitted changes under src, no git). FORCE=1 is the one explicit way to recompute and overwrite.
 */
export function existingResult(have: { configHash?: unknown; tool?: { commit?: unknown } } | null, hash: string, commit: string, file = "Ergebnisdatei"): "skip" {
  const hadHash = typeof have?.configHash === "string" ? have.configHash : null, hadCommit = typeof have?.tool?.commit === "string" ? have.tool.commit : null;
  if (hadHash !== hash) throw new Error(`${file} gehört zu einer anderen Konfiguration (${hadHash ?? "ohne Kennung"}); anderes SIM_OUT wählen oder FORCE=1`);
  if (hadCommit !== commit) throw new Error(`${file} ist veraltet: gleiche Konfiguration, aber mit Werkzeugstand ${hadCommit ?? "ohne Angabe"} gerechnet, aktuell ist ${commit}; anderes SIM_OUT wählen oder FORCE=1`);
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error(`${file}: der Werkzeugstand "${commit}" ist nicht eindeutig (nicht eingecheckte Änderungen oder kein Git), ein vorhandenes Ergebnis wird damit nicht wiederverwendet; anderes SIM_OUT wählen oder FORCE=1`);
  return "skip";
}

/** V2: the derived stop — the reference run is this scenario without a login stop, to Hansestadt or day 800. */
export function deriveV2Stop(s: Scen) {
  if (!s.v2) throw new Error(`${s.id}: kein V2-Plan`);
  const refCfg: SimConfig = { ...without(s.cfg, "loginUntil"), days: s.v2.referenceDays ?? 800, stopAfterHanse: 0, track: true };
  const ref = simulate(refCfg), stop = ref.rankMetrics![s.v2.targetRank]!.firstReachedDay;
  if (stop === null) throw new Error(`${s.id}: Referenzlauf erreicht Rang ${s.v2.targetRank} bis Tag ${ref.daily.at(-1)!.day} nicht`);
  return { stopDay: stop, cfg: { ...s.cfg, days: stop + s.v2.afterDays, loginUntil: stop } satisfies SimConfig,
    reference: { config: refCfg, configHash: configHash({ cfg: refCfg }), rankDays: ref.rankDays, lastDay: ref.daily.at(-1)!.day } };
}

/** Runs one scenario and returns its result file content. */
export function runScenario(s: Scen, argument = s.id) {
  const t = Date.now(), v2 = s.v2 ? deriveV2Stop(s) : null, cfg = v2 ? v2.cfg : s.cfg, r = simulate(cfg);
  return summary(s, cfg, r, Math.round((Date.now() - t) / 1000), argument, v2);
}

function summary(s: Scen, cfg: SimConfig, r: SimResult, secs: number, argument: string, v2: ReturnType<typeof deriveV2Stop> | null) {
  const d = r.daily, last = d.at(-1)!, st = settleDay(d), after = st === null ? [] : d.filter((x) => x.day >= st);
  const [x, y] = LOCATIONS[cfg.location]!.at, towns = cfg.neighbourTowns ?? cfg.neighbours ?? 2, dist = cfg.neighbourDistance ?? 15;
  const nbs = [dist, -dist].slice(0, towns).map((dx, i) => ({ id: `nb${i + 1}`, name: "nb", owner: "nb", x: x + dx, y, hue: 0, realm: "europe", created_at: "2026-09-13T00:00:00Z" }));
  const b = r.built, at = (day: number) => d.find((q) => q.day === day), hash = configHash(s), m = r.rankMetrics ?? null, tr = r.track ?? [];
  const sum = (from: number, to: number, f: (q: SimResult["daily"][0]) => number) => d.filter((q) => q.day >= from && q.day <= to).reduce((a, q) => a + f(q), 0);
  const stop = cfg.loginUntil ?? null, late = stop === null ? [] : d.filter((q) => q.day > stop), lateTrack = stop === null ? [] : tr.filter((q) => q.day >= stop);
  // after the stop only what the rules book without the player may appear in the ledger (PASSIVE_SOURCE)
  const lateRows = stop === null ? [] : r.ledger.filter((l) => l.day > stop), bySrc = (kind: "credit" | "debit") => {
    const o: Record<string, number> = {}; for (const l of lateRows) if (l.kind === kind) o[l.source] = (o[l.source] ?? 0) + l.amount; return o; };
  return {
    // identity: the file is tied to exactly this configuration
    runId: `${s.id}@${hash.slice(0, 12)}`, id: s.id, test: s.test, historic: s.historic ?? false, argument, configHash: hash, tool: { commit: toolCommit(), file: "src/game/simulation/validierung.ts" },
    config: cfg, scenarioConfig: s.cfg, v2Plan: s.v2 ?? null,
    setup: { start: cfg.start ?? "2026-11-12T00:00:00Z", neighbourTowns: towns, roads: cfg.passive ? 0 : Math.min(towns, cfg.roads ?? cfg.neighbours ?? 2), neighbourDistance: dist, coastRule: cfg.coastRule ?? "date", days: cfg.days ?? 730,
      d15Instalments: !!cfg.monumentPlan?.instalments, regular: !s.historic },
    profile: cfg.profile.key, charter: cfg.noCharter ? null : cfg.charter, location: cfg.location, way: r.way, neighbours: towns, built: !!b, secs,
    lastDay: last.day,
    // rank: FIRST day counted (legacy names) and, apart from it, whether the rank is held (rank-metrics.ts)
    rankDays: r.rankDays, hansestadtDay: r.hansestadtDay, firstReachedNote: "rankDays und hansestadtDay = erster Tag, an dem der Rang gezählt wurde; ob er gehalten wird, steht in rankMetrics",
    rankMetrics: m, hansestadt: m ? { ...m[5]!, firstHeldFor30Days: firstHeldForDays(tr, 5, 30), firstHeldFor60Days: firstHeldForDays(tr, 5, 60) } : null,
    population: last.population, households: last.households, balance: last.balance,
    popMax: Math.max(...d.map((q) => q.population)), popMin90: Math.min(...d.filter((q) => q.day > 90).map((q) => q.population)), hhMin90: Math.min(...d.filter((q) => q.day > 90).map((q) => q.households)),
    settleDay: st, lowAfterSettle: after.length ? { population: Math.min(...after.map((q) => q.population)), households: Math.min(...after.map((q) => q.households)) } : null,
    pop: [30, 60, 90, 180, 270, 365, 450, 545, 640, 730].map((k) => at(k)?.population ?? null), hh: [30, 60, 90, 180, 270, 365, 450, 545, 640, 730].map((k) => at(k)?.households ?? null),
    track: r.track, rankTrueEnd: r.track?.at(-1)?.rank ?? null, rankTrueMin90: r.track ? Math.min(...r.track.filter((q) => q.day > 90).map((q) => q.rank)) : null, waysEnd: r.track?.at(-1)?.ways ?? null,
    // login stop (V2): derivation and what happened afterwards
    loginUntil: stop,
    v2: v2 && stop !== null ? { targetRank: s.v2!.targetRank, stopDay: stop, afterDays: s.v2!.afterDays, rule: "Stopptag = erster Tag, an dem der Referenzlauf (gleicher Aufbau, Logins ohne Ende) den Zielrang zählt", reference: v2.reference } : null,
    afterStop: stop === null ? null : { rankAtStop: lateTrack[0]?.rank ?? null, rankMin: lateTrack.length ? Math.min(...lateTrack.map((q) => q.rank)) : null, rankAtEnd: lateTrack.at(-1)?.rank ?? null,
      spent: late.reduce((a, q) => a + q.spent, 0), credits: bySrc("credit"), debits: bySrc("debit"),
      loginBookings: lateRows.filter((l) => !PASSIVE_SOURCE.test(l.source)).map((l) => `${l.source}@${l.day}`), waysAtStop: lateTrack[0]?.ways ?? null, waysAtEnd: lateTrack.at(-1)?.ways ?? null,
      householdsAtStop: at(stop)?.households ?? null, householdsMin: late.length ? Math.min(...late.map((q) => q.households)) : null,
      populationAtStop: at(stop)?.population ?? null, populationMin: late.length ? Math.min(...late.map((q) => q.population)) : null },
    foundingWarning: foundingIsolated(x, y, "europe" as never, nbs as never),
    gross: r.gross, booked: r.booked, lost: r.lost, lostShare: r.lostShare, spent: r.spent, bySource: r.bySource, overflowDays: r.overflowDays,
    saturationDay: r.saturationDay, unlockedDoneDay: r.unlockedDoneDay, remaining: r.remaining.length, volume: r.volume, strategyDoneDay: r.strategyDoneDay,
    // per rank phase (rank counted so far): the overflow of the early game stands apart from the late one
    rankPhases: [1, 2, 3, 4].map((k) => { const w = d.filter((q) => q.rank === k), f = (g: (q: SimResult["daily"][0]) => number) => w.reduce((a, q) => a + g(q), 0);
      return { rank: k, days: w.length, income: f((q) => q.income), lost: f((q) => q.lost), spent: f((q) => q.spent), overflowDays: w.filter((q) => q.lost > 0).length, taxEnd: w.at(-1)?.tax ?? null, capEnd: w.at(-1)?.cap ?? null }; }),
    firstOverflowDay: r.firstOverflowDay, regularOverflowDay: r.regularOverflowDay,
    // per 200-day block: income, lost at the cap, spent
    blocks: [0, 200, 400, 600].map((f) => ({ from: f + 1, income: sum(f + 1, f + 200, (q) => q.income), lost: sum(f + 1, f + 200, (q) => q.lost), spent: sum(f + 1, f + 200, (q) => q.spent) })),
    diagnosis: r.diagnosis ?? null,
    // FT4 E1: food of the coupled village – days short, days without newcomers by reason, longest pause, fewest days of food in store
    nahrung: r.zuzug?.length ? { abTag: r.zuzug[0]!.day, mangeltage: r.zuzug.filter((q) => q.ungedeckt > 0).length, ungedeckt: r.zuzug.reduce((n, q) => n + q.ungedeckt, 0) / 100, grenze: Object.fromEntries(["nahrung", "kurve", "wohnung", "mangel"].map((g) => [g, r.zuzug!.filter((q) => q.grenze === g).length])),
      laengstePause: r.zuzug.reduce((o, q, i, l) => { const n = i && q.haushalte === l[i - 1]!.haushalte ? o.n + 1 : 0; return { n, max: Math.max(o.max, n) }; }, { n: 0, max: 0 }).max, haushalteFallen: r.zuzug.some((q, i, l) => i > 0 && q.haushalte < l[i - 1]!.haushalte), wenigsterVorratTage: Math.min(...r.zuzug.map((q) => (q.bedarf ? (q.getreide / 2) / q.bedarf : Infinity))) } : null,
    built_: b ? { options: b.options, stock: b.stock, quota: b.quota, ankauf: b.ankauf, kontor: b.kontor, produced: b.produced,
      civic: b.civic.map((c) => ({ item: c.item, opened: c.openedDay, funded: c.fundedDay, material: c.materialDay, done: c.doneDay, paid: c.paid, price: c.price, kontor: c.kontor, budget: c.budget, got: c.got, need: c.need })),
      stift: { closes: b.stift.closes, deposits: b.stift.deposits, endowedDays: b.stift.endowedDays, open: b.stift.rows.filter((q) => !q.done_at).map((q) => ({ bau: q.bau, nr: q.nr, price: q.price, paid: q.paid, opened: q.opened_at })),
        last: b.stift.rows.filter((q) => q.done_at).slice(-2).map((q) => ({ bau: q.bau, nr: q.nr, done: q.done_at, until: q.until_at })), firstClose: b.stift.rows.find((q) => q.closedDay !== null)?.closedDay ?? null,
        kontorCloses: b.stift.rows.filter((q) => (q.kontor ?? 0) > 0).length },
      stockMin: { wood: Math.min(...b.daily.map((q) => q.wood)), stone: Math.min(...b.daily.map((q) => q.stone)) }, stockMax: { wood: Math.max(...b.daily.map((q) => q.wood)), stone: Math.max(...b.daily.map((q) => q.stone)) },
      stockAt: [100, 200, 400, 600].map((k) => b.daily.find((q) => q.day === k) ?? null),
      fountain: r.bought.filter((q) => q.item.startsWith("fountain")).map((q) => `${q.item}@${q.day}`), steingrube: r.bought.find((q) => q.item === "steingrube")?.day ?? null } : null };
}

function main(argv: string[]) {
  const d15 = process.env["D15"] !== "0", args = argv.flatMap((a) => a.split(",")), S = scenarios(d15);
  if (args.includes("liste")) { for (const s of S) console.log(`${s.id}\t${s.test}${s.historic ? "\thistorisch" : ""}`); return; }
  const pick: [Scen, string][] = [];
  for (const a of args) {
    if (a.startsWith("J:")) { pick.push([customScenario(a, d15), a]); continue; }
    const hit = S.filter((s) => s.id === a || s.test === a);
    if (!hit.length) throw new Error(`unbekanntes Szenario oder Gruppe: ${a} (siehe "liste")`);
    for (const s of hit) pick.push([s, s.id]);
  }
  if (process.env["REVERSE"] === "1") pick.reverse();                              // a second worker from the other end
  const out = process.env["SIM_OUT"] ?? "/tmp/validierung";
  mkdirSync(out, { recursive: true });
  for (const [s, arg] of pick) {
    const file = `${out}/${s.id}.json`;
    if (existsSync(file) && process.env["FORCE"] !== "1") {
      // never overwrite, never reuse silently: skipped only with the same configuration AND the same tool commit
      existingResult(JSON.parse(readFileSync(file, "utf8")), configHash(s), toolCommit(), file);
      console.log(s.id, "vorhanden");
      continue;
    }
    const j = runScenario(s, arg), h = j.hansestadt;
    writeFileSync(file, JSON.stringify(j));
    console.log(j.runId, `${j.secs}s`, h ? `hanse: zuerst=${h.firstReachedDay} gehalten_am_ende=${h.stillAtTargetAtEnd} rang_ende=${h.rankAtEnd} laengste_phase=${h.longestContinuousDaysAtTarget}` : `hanse zuerst=${j.hansestadtDay}`,
      j.v2 ? `stopp=${j.v2.stopDay}` : "", `pop=${j.population}`);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
