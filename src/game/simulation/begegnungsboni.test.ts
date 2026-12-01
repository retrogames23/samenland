// Begegnungsboni – Analyse (Phase 1): identical villages with and without the growth boons of the encounter answers,
// over village ages, player types and locations, with the game's own rule functions (pendingEncounter, boonHours via
// effAge, residentTax). Offline analysis only (Testebene 3, vitest.sim.config.ts) — it changes no rule. Variants scale
// the existing eleven boons in memory to show what larger values would do; the table in encounters.ts is restored.
// Output: /tmp/begegnungsboni.json. Behaviour (who logs in how often, who pays) is a MODEL ASSUMPTION.
import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { effAge, type Seed } from "../world";
import { residentTax } from "../resident-tax";
import { ENCOUNTERS, BOON_LIMIT, pendingEncounter, choiceOf, choicesOf, type Decision, type EventKey } from "../encounters";
import { LOCATIONS } from "./profiles";

const H = 3.6e6, DAY = 24 * H;
const T0 = Date.parse("2026-01-10T06:00:00Z");
type Fx = { h?: number; growth?: number };
const TABLE = ENCOUNTERS as unknown as Record<string, Record<string, { cost: number; fx: Fx }>>;
const ORIG = JSON.parse(JSON.stringify(TABLE)) as typeof TABLE;
/** Variants of the existing eleven boons: factor on the growth rate and on the duration. */
const VARIANTS = { heute: [1, 1], "rate x2": [2, 1], "rate x3": [3, 1], "rate x2, dauer x2": [2, 2], "rate x3, dauer x2": [3, 2] } as const;
const setVariant = (k: keyof typeof VARIANTS) => { const [r, d] = VARIANTS[k]; for (const [e, cs] of Object.entries(ORIG)) for (const [c, v] of Object.entries(cs)) TABLE[e]![c]!.fx = v.fx.growth ? { h: v.fx.h! * d, growth: v.fx.growth * r } : { ...v.fx }; };
/** Player types: answers per login and days between logins (assumptions). `pays` = takes the paid growth answer. */
const PLAYERS = { gelegenheit: { every: 4, perLogin: 1 }, regelmaessig: { every: 1, perLogin: 1 }, vielspieler: { every: 1, perLogin: 3 } } as const;
const active = (ds: Decision[], t: number) => ds.filter((d) => { const fx = choiceOf(d.event, d.choice)?.fx; return fx?.growth && fx.h && d.at <= t && t < d.at + fx.h * H; }).length;
/** The answer a boon-seeking player gives: the growth answer with the most growth hours per Mark, else a free answer without effect. */
const bestGrowth = (e: EventKey) => choicesOf(e).map((c) => ({ c, v: ORIG[e]![c]! })).filter((x) => x.v.fx.growth).sort((a, b) => b.v.fx.h! * b.v.fx.growth! / Math.max(1, b.v.cost) - a.v.fx.h! * a.v.fx.growth! / Math.max(1, a.v.cost))[0]?.c;
const freeAnswer = (e: EventKey) => choicesOf(e).find((c) => !ORIG[e]![c]!.fx.growth && ORIG[e]![c]!.cost <= 0) ?? choicesOf(e)[0]!;

/** Decisions of one village over `days`: the visitors the game really draws for this seed, answered on login days. */
function play(seed: Seed, days: number, p: (typeof PLAYERS)[keyof typeof PLAYERS], pays: boolean) {
  const ds: Decision[] = []; let visitors = 0, growthVisitors = 0, taken = 0, blocked = 0, cost = 0;
  for (let d = 0.25; d < days; d += p.every) for (let k = 0; k < p.perLogin; k++) {
    const t = T0 + d * DAY + k * 7 * H;
    const e = pendingEncounter(seed, ds, t);
    if (!e) continue;
    visitors++;
    const g = bestGrowth(e);
    if (g) growthVisitors++;
    let c = freeAnswer(e);
    if (g && pays) { if (active(ds, t) < BOON_LIMIT) { c = g; taken++; cost += ORIG[e]![g]!.cost; } else blocked++; }
    ds.push({ event: e, choice: c, at: t, cost: ORIG[e]![c]!.cost });
  }
  return { ds, visitors, growthVisitors, taken, blocked, cost };
}

it("Begegnungsboni Phase 1: identische Dörfer mit und ohne Boni", () => {
  const AGES = [30, 90, 180, 360], STEP = 15, out: Record<string, unknown>[] = [];
  try {
    for (const loc of ["grain", "workshop", "gateway"]) {
      const [x, y] = LOCATIONS[loc]!.at;
      const base = { id: `boni-${loc}`, name: loc, owner: "o", x, y, hue: 0, created_at: new Date(T0).toISOString(), realm: "europe" } as Seed;
      const at = (s: Seed, day: number) => { const t = T0 + day * DAY, r = residentTax(s, [s], t); return { hh: r.households, tax: r.income, eff: effAge(s, [s], t) }; };
      // without boons: the same village, every visitor answered with a free answer without effect
      setVariant("heute");
      const none: Record<number, ReturnType<typeof at>> = {};
      for (let d = STEP; d <= 360; d += STEP) none[d] = at({ ...base, decisions: [] } as Seed, d);
      for (const [pk, p] of Object.entries(PLAYERS)) {
        const g = play(base, 365, p, true);
        for (const vk of Object.keys(VARIANTS) as (keyof typeof VARIANTS)[]) {
          setVariant(vk);
          // the cost field enters the world caches' key: a distinct value per variant keeps every variant's numbers its own
          const tag = Object.keys(VARIANTS).indexOf(vk) / 1000;
          const s = { ...base, decisions: g.ds.map((d) => ({ ...d, cost: d.cost + tag })) } as Seed;
          const row: Record<string, unknown> = { ort: loc, spieler: pk, variante: vk, besucher: g.visitors, wachstumsbesucher: g.growthVisitors, boni: g.taken, wegenObergrenzeVerpasst: g.blocked, kostenMark: g.cost };
          let extraTax = 0;
          for (let d = STEP; d <= 360; d += STEP) {
            const w = at(s, d), o = none[d]!;
            extraTax += (w.tax - o.tax) * STEP;
            if (AGES.includes(d)) row[`tag${d}`] = { haushalteOhne: o.hh, haushalteMit: w.hh, steuerOhne: o.tax, steuerMit: w.tax, vorsprungTage: +((w.eff - o.eff) / (o.eff / d)).toFixed(1) };
          }
          row["mehrsteuerJahrMark"] = Math.round(extraTax);
          out.push(row);
        }
      }
    }
  } finally { for (const [e, cs] of Object.entries(ORIG)) for (const [c, v] of Object.entries(cs)) TABLE[e]![c]!.fx = v.fx; }
  writeFileSync("/tmp/begegnungsboni.json", JSON.stringify(out, null, 1));
});
