/**
 * SCRATCH – Geldschwemme mit D15 (30.11.2026). Offline, nicht für main.
 * tsx src/game/simulation/preis3.ts <profil> <public|lab> <alt|neu>  → $SIM_OUT/<id>.json
 * alt = Regeln und Preise vor D15 (Schalter aus, Kauf je Stufe zum alten Preis);
 * neu = D15 aktiv (Preise F bis Rang 4, Raten, neue Wirkungen).
 * public = Karte europe ohne Rohstoffe/Gemeindebauten/Stiftungen (wie öffentlich); lab = gebaute Regeln mit Stiftungen.
 */
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { simulate } from "./engine";
import { PROFILES } from "./profiles";
import { MONUMENTS, MONUMENT_PRICE } from "../economy";
import { MONUMENT_PRICES_NEW } from "../monument-price";

const [pk, mode, variant, extra = ""] = process.argv.slice(2) as [keyof typeof PROFILES, "public" | "lab", "alt" | "neu", string?];
for (const e of extra.split(",")) { const [k, v] = e.split("="); if (k === "CAP") (globalThis as { __CAP?: number }).__CAP = +v!; if (k === "FOUNT") (globalThis as { __FOUNT?: number }).__FOUNT = +v!; }
const id = `${pk}-${mode}-${variant}${extra ? "-" + extra.replace(/[=,]/g, "") : ""}`, out = process.env["SIM_OUT"] ?? "/tmp/preis3";
mkdirSync(out, { recursive: true });
if (existsSync(`${out}/${id}.json`) && process.env["FORCE"] !== "1") process.exit(0);
if (variant === "alt") (globalThis as { __D15_OFF?: boolean }).__D15_OFF = true;
const t0 = Date.now(), days = 730, MON = Object.keys(MONUMENTS) as (keyof typeof MONUMENTS)[];
const prices = Object.fromEntries(MON.flatMap((m) => MONUMENTS[m].prices.map((_, i) => [`${m}${i + 1}`, MONUMENT_PRICES_NEW[m]![i]!])));
const r = simulate({ profile: extra.includes("M") ? { ...PROFILES[pk], monumentsFrom: 90 } : PROFILES[pk], charter: "farm", location: "grain", days, start: "2026-12-01T00:00:00Z", neighbourDistance: 40, track: true, realm: mode === "lab" ? "lab" : "europe",
  ...(mode === "lab" ? { built: { stiften: true } } : {}), ...(variant === "neu" ? { monumentPlan: { prices, instalments: true } } : {}) });
const isMon = (s: string) => s.startsWith("mon:") || s in MONUMENT_PRICE;
const cat = (s: string) => isMon(s) ? "monumente" : /^stift:/.test(s) ? "stiftungen" : /^(spital|waage)[0-9]:[rk]$/.test(s) ? "gemeindebauten" : "sonstiges";
const span = (to: number) => {
  const d = r.daily.filter((q) => q.day <= to), spent: Record<string, number> = {};
  for (const l of r.ledger) if (l.kind === "debit" && l.source !== "raid" && l.day <= to) spent[cat(l.source)] = (spent[cat(l.source)] ?? 0) + l.amount;
  const income = d.reduce((a, q) => a + q.income, 0), lost = d.reduce((a, q) => a + q.lost, 0), e = d.at(-1);
  const steps = r.bought.filter((b) => b.item in MONUMENT_PRICE && b.day <= to);
  return { to, income, lost, lostShare: +(lost / Math.max(1, income)).toFixed(3), spent, spentTotal: Object.values(spent).reduce((a, x) => a + x, 0), balance: e?.balance ?? 0, rank: e?.rank ?? 0, population: e?.population ?? 0, households: e?.households ?? 0,
    monumentSteps: steps.length, monumentsDone: MON.filter((m) => MONUMENTS[m].prices.every((_, i) => steps.some((b) => b.item === `${m}${i + 1}`))) };
};
const hanse = r.hansestadtDay ?? null;
writeFileSync(`${out}/${id}.json`, JSON.stringify({ id, profile: pk, mode, variant, secs: Math.round((Date.now() - t0) / 1000), rankDays: r.rankDays, hansestadtDay: hanse,
  bisHansestadt: hanse ? span(hanse) : null, tag365: span(365), tag730: span(days), monPart: Object.values(r.monPart ?? {}).reduce((a, x) => a + x, 0) }));
console.log(id, `${Math.round((Date.now() - t0) / 1000)}s`, `hanse=${hanse}`);
