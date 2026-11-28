/**
 * SCRATCH – Robustheitsprüfung der Preisprogression (28.11.2026). Offline, nicht für main.
 * tsx src/game/simulation/preis2.ts <id> <base64 JSON>  → $SIM_OUT/<id>.json
 * JSON: { v, profile?, reserve?, login?, share?, stift?: "ja"|"nein"|"zurueck", loc?, charter?, days?, skip?, matScaled?, raten? }
 */
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { simulate } from "./engine";
import { PROFILES } from "./profiles";
import { MONUMENTS, MONUMENT_PRICE } from "../economy";
import type { CharterPath } from "../world";

const MON = Object.keys(MONUMENTS) as (keyof typeof MONUMENTS)[];
const scaled = (f: (m: keyof typeof MONUMENTS) => number) => Object.fromEntries(MON.flatMap((m) => MONUMENTS[m].prices.map((p, i) => [`${m}${i + 1}`, Math.round((p * f(m)) / 100) * 100])));
const byRank = (r3: number, r4: number, r5: number) => (m: keyof typeof MONUMENTS) => (MONUMENTS[m].rank === 3 ? r3 : MONUMENTS[m].rank === 4 ? r4 : r5);
export const PRICES: Record<string, Record<string, number>> = {
  A: scaled(() => 1), B: scaled(() => 10), C: scaled(() => 100), D: scaled(byRank(10, 100 / 6, 20)), E: scaled(byRank(10, 35, 60)),
  // E+: wie E, die Oper als Hansestadt-Fernziel ×300
  Ep: scaled(byRank(10, 35, 300)),
  // F (Empfehlung): Glockenturm unverändert, übrige Kleinstadt ×10, Handelsstadt ×35, Oper ×200
  F: scaled((m) => (m === "belfry" ? 1 : MONUMENTS[m].rank === 3 ? 10 : MONUMENTS[m].rank === 4 ? 35 : 200)),
};
const [id, b64] = process.argv.slice(2) as [string, string];
const j = JSON.parse(Buffer.from(b64, "base64").toString()) as { v: string; profile?: keyof typeof PROFILES; reserve?: number; login?: number; share?: number; stift?: "ja" | "nein" | "zurueck"; loc?: string; charter?: CharterPath; days?: number; skip?: string[]; matScaled?: boolean; raten?: boolean; noMon?: boolean };
const out = process.env["SIM_OUT"] ?? "/tmp/preis2";
mkdirSync(out, { recursive: true });
if (existsSync(`${out}/${id}.json`) && process.env["FORCE"] !== "1") process.exit(0);
const t0 = Date.now(), days = j.days ?? 730;
const base = PROFILES[j.profile ?? "regelmaessig"];
const profile = { ...base, ...(j.reserve != null ? { reserve: j.reserve } : {}), ...(j.login != null ? { loginEvery: j.login } : {}), ...(j.noMon ? { monumentsFrom: null } : {}) };
const raten = j.raten ?? !["A", "B"].includes(j.v);
const r = simulate({ profile, charter: j.charter ?? "farm", location: j.loc ?? "grain", days, start: "2026-11-30T00:00:00Z", neighbourDistance: 40, track: true, diagnoseAt: [365, 730, 1095, 1460].filter((d) => d <= days),
  built: { stiften: (j.stift ?? "ja") !== "nein", ...(j.stift === "zurueck" ? { stiftOnly: ["waage"] as const } : {}) },
  monumentPlan: { prices: PRICES[j.v]!, instalments: raten, ...(j.share != null ? { share: j.share } : {}), ...(j.skip ? { skip: j.skip } : {}), ...(j.matScaled ? { materialScaled: true } : {}) } });
const isMon = (s: string) => s.startsWith("mon:") || s in MONUMENT_PRICE;
const cat = (s: string) => isMon(s) ? "monumente" : /^stift:/.test(s) ? "stiftungen" : /^(spital|waage)[0-9]:[rk]$/.test(s) ? "gemeindebauten" : "sonstiges";
const span = (from: number, to: number) => {
  const d = r.daily.filter((q) => q.day > from && q.day <= to), spent: Record<string, number> = {};
  for (const l of r.ledger) if (l.kind === "debit" && l.source !== "raid" && l.day > from && l.day <= to) spent[cat(l.source)] = (spent[cat(l.source)] ?? 0) + l.amount;
  const income = d.reduce((a, q) => a + q.income, 0), lost = d.reduce((a, q) => a + q.lost, 0), tax = d.reduce((a, q) => a + q.tax, 0), bal = d.map((q) => q.balance).sort((a, b) => a - b);
  const steps = r.bought.filter((b) => b.item in MONUMENT_PRICE && b.day <= to);
  return { from: from + 1, to, income, tax, lost, lostShare: +(lost / Math.max(1, income)).toFixed(3), spent, balanceMedian: bal[Math.floor(bal.length / 2)] ?? 0, daysAtCap: d.filter((q) => q.lost > 0).length,
    monumentSteps: steps.length, monumentsDone: MON.filter((m) => MONUMENTS[m].prices.every((_, i) => steps.some((b) => b.item === `${m}${i + 1}`))).length, population: d.at(-1)?.population ?? 0, households: d.at(-1)?.households ?? 0, rank: d.at(-1)?.rank ?? 0 };
};
const marks = [180, 365, 730, 1095, 1460].filter((d) => d <= days);
const mon = Object.fromEntries(MON.filter((m) => !MONUMENTS[m].way || MONUMENTS[m].way === r.way).map((m) => {
  const b = r.bought.filter((x) => x.item.startsWith(m) && x.item in MONUMENT_PRICE), price = MONUMENTS[m].prices.reduce((a, _, i) => a + PRICES[j.v]![`${m}${i + 1}`]!, 0);
  return [m, { price, steps: b.length, of: MONUMENTS[m].prices.length, first: b[0]?.day ?? null, done: b.length === MONUMENTS[m].prices.length ? b.at(-1)!.day : null }];
}));
const b = r.built!;
writeFileSync(`${out}/${id}.json`, JSON.stringify({ id, cfg: j, raten, way: r.way, secs: Math.round((Date.now() - t0) / 1000), rankDays: r.rankDays, hansestadtDay: r.hansestadtDay,
  cumulative: marks.map((d) => span(0, d)), years: [0, 365, 730, 1095].filter((f) => f < days).map((f) => span(f, Math.min(days, f + 365))), monuments: mon,
  monPart: Object.values(r.monPart ?? {}).reduce((a, x) => a + x, 0), monMat: r.monMat, diagnosis: r.diagnosis?.map((g) => ({ day: g.day, effAgeDays: g.effAgeDays, radius: g.radius, foodCapacity: g.foodCapacity, households: g.households, citizens: g.citizens, dwellingUnits: g.dwellingUnits, limit: g.limit, careStage: g.careStage, sickChance: g.sickChance })),
  civic: b.civic.map((c) => ({ item: c.item, done: c.doneDay })), stift: { closes: b.stift.closes, deposits: b.stift.deposits }, kontor: b.kontor, ankauf: b.ankauf.mark, stockEnd: b.stock,
  stockMin: { wood: Math.min(...b.daily.map((q) => q.wood)), stone: Math.min(...b.daily.map((q) => q.stone)) }, produced: b.produced }));
console.log(id, `${Math.round((Date.now() - t0) / 1000)}s`, `hanse=${r.hansestadtDay}`);
