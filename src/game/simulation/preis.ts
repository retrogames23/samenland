/**
 * SCRATCH – Analyse Preisprogression (28.11.2026). Offline, nicht für main, kein Spielcode.
 * tsx src/game/simulation/preis.ts <id>   (ein Lauf je Prozess; `liste` zeigt alle ids) → $SIM_OUT/<id>.json
 * id = <variante>-<profil>[+M]-<stift|ohne>[-<standort>-<satzung>]
 */
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { simulate } from "./engine";
import { PROFILES } from "./profiles";
import { MONUMENTS, MONUMENT_PRICE } from "../economy";
import { CIVIC_STAGES } from "../civic";
import type { CharterPath } from "../world";

const MON = Object.keys(MONUMENTS) as (keyof typeof MONUMENTS)[];
const scaled = (f: (m: keyof typeof MONUMENTS) => number) => Object.fromEntries(MON.flatMap((m) => MONUMENTS[m].prices.map((p, i) => [`${m}${i + 1}`, Math.round((p * f(m)) / 100) * 100])));
/** D: Dom = 100.000 Mark (1.000 Jagdhütten). Staffel nach Rang: Kleinstadt-Bauten ×10, Handelsstadt-Bauten ×16⅔, Oper (Hansestadt) ×20. */
const D = (m: keyof typeof MONUMENTS) => (MONUMENTS[m].rank === 3 ? 10 : MONUMENTS[m].rank === 4 ? 100 / 6 : 20);
export const VARIANTS: Record<string, { prices: Record<string, number>; instalments: boolean } | null> = {
  A: null,
  B: { prices: scaled(() => 10), instalments: false },
  C: { prices: scaled(() => 100), instalments: true },
  D: { prices: scaled(D), instalments: true },
  // E (Kombination, Vorschlag der Auswertung): Kleinstadt-Bauten ×10, Handelsstadt-Bauten ×35 (Dom 210.000), Oper ×60
  E: { prices: scaled((m) => (MONUMENTS[m].rank === 3 ? 10 : MONUMENTS[m].rank === 4 ? 35 : 60)), instalments: true },
  // B und A mit Raten, zum Trennen von Preis und Finanzierungsweg
  Br: { prices: scaled(() => 10), instalments: true },
};
const total = (v: string, m: string) => MONUMENTS[m as keyof typeof MONUMENTS].prices.reduce((a, p, i) => a + (VARIANTS[v]?.prices[`${m}${i + 1}`] ?? p), 0);

const ids: string[] = [];
for (const v of ["A", "B", "C", "D"]) for (const p of Object.keys(PROFILES)) for (const st of ["stift", "ohne"]) ids.push(`${v}-${p}-${st}`);
for (const v of ["A", "B", "C", "D"]) for (const p of ["gelegenheit+M", "sparsam+M"]) ids.push(`${v}-${p}-stift`);
for (const v of ["A", "B", "C", "D"]) for (const [l, c] of [["gateway", "trade"], ["workshop", "craft"]]) ids.push(`${v}-regelmaessig-stift-${l}-${c}`);
ids.push("Br-regelmaessig-stift", "Br-gelegenheit+M-stift");
for (const x of ["regelmaessig-stift", "regelmaessig-ohne", "optimierer-stift", "vielspieler-stift", "gelegenheit+M-stift", "sparsam+M-stift"]) ids.push(`E-${x}`);
const arg = process.argv[2] ?? "liste";
if (arg === "liste") { console.log(ids.join("\n")); process.exit(0); }
if (arg === "preise") {
  for (const v of ["A", "B", "C", "D", "E"]) console.log(v, MON.map((m) => `${m}=${total(v, m)} [${MONUMENTS[m].prices.map((p, i) => VARIANTS[v]?.prices[`${m}${i + 1}`] ?? p).join("/")}]`).join("  "));
  process.exit(0);
}
const [v, pRaw, st, loc = "grain", charter = "farm"] = arg.split("-") as [string, string, string, string?, string?];
// "gateway-river" etc. are not used here; locations are single words
const pk = pRaw!.replace("+M", "") as keyof typeof PROFILES;
// ABWEICHUNG "+M": Gelegenheitsspieler und Sparsame kaufen nach ihrem Profil keine Monumente; "+M" lässt sie ab Tag 90 kaufen.
const profile = { ...PROFILES[pk], ...(pRaw!.endsWith("+M") ? { monumentsFrom: 90 } : {}) };
const out = process.env["SIM_OUT"] ?? "/tmp/preis";
mkdirSync(out, { recursive: true });
if (existsSync(`${out}/${arg}.json`) && process.env["FORCE"] !== "1") process.exit(0);
const t0 = Date.now();
const plan = VARIANTS[v!];
const r = simulate({ profile, charter: charter as CharterPath, location: loc!, days: 730, start: "2026-11-30T00:00:00Z", neighbourDistance: 40, track: true,
  built: { stiften: st === "stift" }, ...(plan ? { monumentPlan: plan } : {}) });

const isMon = (s: string) => s.startsWith("mon:") || s in MONUMENT_PRICE;
const cat = (s: string) => isMon(s) ? "monumente" : /^stift:/.test(s) ? "stiftungen" : /^(spital|waage)[0-9]:[rk]$/.test(s) ? "gemeindebauten" : /^chest/.test(s) ? "truhe" : /^(rank|title)/.test(s) ? "raenge_titel" : "gebaeude";
const upto = (T: number) => {
  const d = r.daily.filter((q) => q.day <= T), spent: Record<string, number> = {};
  for (const l of r.ledger) if (l.kind === "debit" && l.source !== "raid" && l.day <= T) spent[cat(l.source)] = (spent[cat(l.source)] ?? 0) + l.amount;
  const income = d.reduce((a, q) => a + q.income, 0), lost = d.reduce((a, q) => a + q.lost, 0), bal = d.map((q) => q.balance).sort((a, b) => a - b);
  const steps = r.bought.filter((b) => b.item in MONUMENT_PRICE && b.day <= T);
  const done = MON.filter((m) => MONUMENTS[m].prices.every((_, i) => steps.some((b) => b.item === `${m}${i + 1}`)));
  return { day: T, income, lost, lostShare: +(lost / Math.max(1, income)).toFixed(3), spentTotal: Object.values(spent).reduce((a, b) => a + b, 0), spent, balanceEnd: d.at(-1)!.balance, cap: d.at(-1)!.cap,
    balanceMedian: bal[Math.floor(bal.length / 2)], daysAtCap: d.filter((q) => q.lost > 0).length, monumentSteps: steps.length, monumentsDone: done, rank: d.at(-1)!.rank, population: d.at(-1)!.population };
};
const mon = Object.fromEntries(MON.map((m) => {
  const b = r.bought.filter((x) => x.item.startsWith(m) && x.item in MONUMENT_PRICE);
  return [m, { price: total(v!, m), steps: b.length, of: MONUMENTS[m].prices.length, first: b[0]?.day ?? null, done: b.length === MONUMENTS[m].prices.length ? b.at(-1)!.day : null }];
}).filter(([m]) => !MONUMENTS[m as keyof typeof MONUMENTS].way || (r.bought.some((x) => x.item.startsWith(m as string)) || MONUMENTS[m as keyof typeof MONUMENTS].way === r.way)));
const b = r.built!;
writeFileSync(`${out}/${arg}.json`, JSON.stringify({ id: arg, variant: v, profile: pRaw, stiften: st === "stift", location: loc, charter, way: r.way, secs: Math.round((Date.now() - t0) / 1000),
  rankDays: r.rankDays, hansestadtDay: r.hansestadtDay, t180: upto(180), t365: upto(365), t730: upto(730), monuments: mon, monPart: r.monPart ?? {},
  civic: b.civic.map((c) => ({ item: c.item, done: c.doneDay })), civicDone: CIVIC_STAGES.filter((s) => b.civic.some((c) => c.item === s && c.doneDay !== null && c.doneDay <= 730)).length,
  stift: { closes: b.stift.closes, deposits: b.stift.deposits, endowedDays: b.stift.endowedDays }, kontor: b.kontor, ankauf: b.ankauf.mark,
  blocks: [0, 180, 365, 545].map((f, i, a) => { const to = a[i + 1] ?? 730, d = r.daily.filter((q) => q.day > f && q.day <= to); return { from: f + 1, to, income: d.reduce((x, q) => x + q.income, 0), lost: d.reduce((x, q) => x + q.lost, 0), spent: d.reduce((x, q) => x + q.spent, 0) }; }),
  care: r.bought.filter((x) => ["hunter", "herbs", "granary", "fisher", "healer"].includes(x.item)).map((x) => `${x.item}@${x.day}`), chestDays: r.bought.filter((x) => x.item.startsWith("chest")).map((x) => `${x.item}@${x.day}`),
  remaining: r.remaining.length }));
console.log(arg, `${Math.round((Date.now() - t0) / 1000)}s`, `hanse=${r.hansestadtDay}`);
