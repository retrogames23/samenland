/**
 * Begegnungsboni im vollständigen Wirtschaftsmodell (Phase 3, offline analysis — never imported by the live game).
 * The visitors are the ones the game really draws (pendingEncounter). Answers:
 *  - the eleven existing growth boons act through Seed.decisions exactly as in the game (boonHours → effAge);
 *  - the PROPOSED new effects of the Phase-2 concept (docs/begegnungsboni/phase2-konzept.md) are modelled here only:
 *    health as a factor on the sickness chance of the day's tax, resources as a credit to the store up to its cap.
 * Who accepts what is a MODEL ASSUMPTION (EncounterOptions); nothing here is a game rule.
 */
import { BOON_LIMIT, COMMONS_KEYS, ENCOUNTERS, choiceOf, choicesOf, pendingEncounter, type Decision, type EventKey } from "../encounters";
import { sickChance } from "../sickness";
import { pendingAll } from "../commons";
import { sickLoss } from "../prosperity";
import { resourceRates, type Stock } from "../resources";
import type { TownWay } from "../character";
import type { Seed } from "../world";

const H = 3.6e6, DAY = 24 * H;
export type EncounterOptions = {
  /** Share of effect answers the player takes when one is offered and affordable (deterministic per visitor). */
  accept: number;
  /** Fields in play: the eleven existing growth boons, and the proposed health / resource / extra growth answers. */
  growth: boolean; health?: boolean; resources?: boolean; newGrowth?: boolean;
  /** Visitors answered per login (default 1). */
  perLogin?: number;
  /** Comparison only: Mark prices of growth answers scale with the day's tax (price × max(1, tax / this)). */
  priceByTax?: number;
  /** Also the Allmende and town-life questions (commons.ts pendingAll), three of which carry a growth boon. */
  commons?: boolean;
  /** Resource answers of the revised proposal (v2: amounts near the Kontor price, storm: salvage wood). */
  v2?: boolean;
  /** Final proposal (Entscheidungsvorlage): merchant and fair with material or growth, harvest feast for 20 Mark; no health, no storm. */
  v3?: boolean;
  /** Days between two resource answers of a village (0 = none). */
  resPause?: number;
};
type Res = { wood: number; stone: number };
/** Proposed answers (Phase 2). cost in Mark, `mat` paid from the store, health = factor on the sickness chance for `days`. */
export const PROPOSED: Record<string, Record<string, { cost?: number; mat?: Res; health?: { factor: number; days: number }; res?: Res; growth?: true }>> = {
  healer: { invite: { cost: 25, health: { factor: 0.8, days: 5 } } },
  merchant: { market: { cost: 40, res: { wood: 12, stone: 6 } }, inn: { cost: 15, growth: true } },
  harvest: { feast: { growth: true }, store: { health: { factor: 0.9, days: 14 } } },
  storm: { repair: { mat: { wood: 10, stone: 0 }, health: { factor: 0.85, days: 7 } } },
  well: { dig: { mat: { wood: 0, stone: 10 }, health: { factor: 0.85, days: 10 } } },
  fair: { stall: { cost: 80, res: { wood: 20, stone: 10 } }, visit: { cost: 20, growth: true } },
};
/** Revised resource answers (after Phase 3): Kontor value 84 / 70 Mark for 60 / 50 Mark; the storm's second answer salvages wood. */
export const PROPOSED_V2: typeof PROPOSED = {
  merchant: { market: { cost: 60, res: { wood: 12, stone: 6 } } },
  fair: { stall: { cost: 50, res: { wood: 10, stone: 5 } } },
  storm: { together: { res: { wood: 6, stone: 0 } } },
};
export const PROPOSED_V3: typeof PROPOSED = {
  merchant: { market: { cost: 60, res: { wood: 12, stone: 6 } }, inn: { cost: 15, growth: true } },
  fair: { stall: { cost: 50, res: { wood: 10, stone: 5 } }, visit: { cost: 20, growth: true } },
  harvest: { feast: { cost: 20, growth: true } },
};
/** The proposed extra growth answers use the lowest existing value: +5 % for 3 days. Set once for the analysis run. */
export const NEW_GROWTH = { h: 72, growth: 0.05 };
export function installProposedGrowth() {
  const T = ENCOUNTERS as unknown as Record<string, Record<string, { cost: number; fx: { h?: number; growth?: number } }>>;
  const old: [string, string, { h?: number; growth?: number }][] = [];
  for (const [e, cs] of Object.entries(PROPOSED)) for (const [c, v] of Object.entries(cs)) if (v.growth) { old.push([e, c, T[e]![c]!.fx]); T[e]![c]!.fx = { ...NEW_GROWTH }; }
  return () => { for (const [e, c, fx] of old) T[e]![c]!.fx = fx; };
}
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

export type EncounterHost = { seed: Seed; way: TownWay; reserve: number; balance: () => number; fee: (source: string, amount: number) => void; credit: (source: string, amount: number) => void;
  stock: () => Stock | null; owned: (at: number) => Set<string>; growthH: (at: number) => number; rank: () => number };
export type EncounterResult = { visitors: number; offered: number; taken: Record<"growth" | "health" | "resources", number>; declined: number; unaffordable: number; blockedByLimit: number;
  mark: number; material: Res; granted: Res; forfeited: Res; healthDays: number; healthSaved: number; cashIn: number;
  /** Tax lost to sickness over the whole run (the ceiling of any health effect) and the tax it is a share of. */ sickLoss: number; assessed: number;
  /** Resource answers and their amounts in the first 180 days. */ early: { deals: number; wood: number; stone: number; mark: number }; commons: number; /** resource answers not offered because of the pause */ paused: number };

export class EncounterSim {
  decisions: Decision[] = [];
  private health: { factor: number; until: number } | null = null;
  r: EncounterResult = { visitors: 0, offered: 0, taken: { growth: 0, health: 0, resources: 0 }, declined: 0, unaffordable: 0, blockedByLimit: 0, mark: 0, material: { wood: 0, stone: 0 }, granted: { wood: 0, stone: 0 }, forfeited: { wood: 0, stone: 0 }, healthDays: 0, healthSaved: 0, cashIn: 0, sickLoss: 0, assessed: 0, early: { deals: 0, wood: 0, stone: 0, mark: 0 }, commons: 0, paused: 0 };
  private t0 = 0; private lastRes = -Infinity;
  constructor(private h: EncounterHost, private o: EncounterOptions) { h.seed.decisions = this.decisions; }
  private activeGrowth(t: number) { return this.decisions.filter((d) => { const fx = choiceOf(d.event, d.choice)?.fx; return fx?.growth && fx.h && d.at <= t && t < d.at + fx.h * H; }).length; }
  /** Tax of the day with the proposed health effect (the game's own sickness chance × the active factor). */
  income(t: { assessed: number; income: number }, now: number) {
    const c = sickChance(this.h.seed, now);
    this.r.sickLoss += sickLoss(t.assessed, c); this.r.assessed += t.assessed;
    if (!this.health || now >= this.health.until) return t.income;
    const gain = sickLoss(t.assessed, c) - sickLoss(t.assessed, c * this.health.factor);
    this.r.healthDays++; this.r.healthSaved += gain;
    return t.income + gain;
  }
  login(day: number, now: number, lastTax: number) {
    if (!this.t0) this.t0 = now - day * DAY;
    for (let k = 0; k < (this.o.perLogin ?? 1); k++) this.answer(now + k * 7 * H, lastTax);
  }
  private answer(t: number, lastTax: number) {
    const s = this.h.seed;
    const e = (this.o.commons ? pendingAll(s, this.decisions, t, this.h.growthH(t), this.h.rank()) : pendingEncounter(s, this.decisions, t)) as EventKey | null;
    if (!e) return;
    if ((COMMONS_KEYS as readonly string[]).includes(e)) this.r.commons++;
    this.r.visitors++;
    const T = ENCOUNTERS as unknown as Record<string, Record<string, { cost: number; fx: { h?: number; growth?: number } }>>;
    const prop = this.o.v3 ? PROPOSED_V3[e] ?? {} : this.o.v2 ? PROPOSED_V2[e] ?? {} : PROPOSED[e] ?? {};
    const paused = !!this.o.resPause && t - this.lastRes < this.o.resPause * DAY;
    // the effect answers on offer, in the order a sensible player weighs them
    type Opt = { c: string; field: "growth" | "health" | "resources"; cost: number; mat: Res; apply: () => void };
    const opts: Opt[] = [];
    const stock = this.h.stock(), room = (k: "wood" | "stone") => stock ? Math.max(0, resourceRates(this.h.owned(t), this.h.way)[k].cap - stock[k]) : 0;
    const scale = (cost: number) => this.o.priceByTax && cost > 0 ? Math.round(cost * Math.max(1, lastTax / this.o.priceByTax)) : cost;
    for (const c of choicesOf(e)) {
      const base = T[e]![c]!, p = prop[c];
      if (p?.res && this.o.resources && stock && paused) { this.r.paused++; }
      else if (p?.res && this.o.resources && stock) {
        // only worth it when at least half of the delivery fits
        const fit = { wood: Math.min(p.res.wood, room("wood")), stone: Math.min(p.res.stone, room("stone")) };
        if (fit.wood + fit.stone >= (p.res.wood + p.res.stone) / 2) opts.push({ c, field: "resources", cost: p.cost ?? 0, mat: { wood: 0, stone: 0 }, apply: () => {
          stock.wood += fit.wood; stock.stone += fit.stone; this.r.granted.wood += fit.wood; this.r.granted.stone += fit.stone; this.lastRes = t;
          if (t - this.t0 < 180 * DAY) { this.r.early.deals++; this.r.early.wood += fit.wood; this.r.early.stone += fit.stone; this.r.early.mark += p.cost ?? 0; }
          this.r.forfeited.wood += p.res!.wood - fit.wood; this.r.forfeited.stone += p.res!.stone - fit.stone; } });
      } else if (p?.health && this.o.health) {
        const mat = p.mat ?? { wood: 0, stone: 0 }, price = (p.cost ?? 0) + mat.wood * 4 + mat.stone * 6;
        // a player who reckons: the expected saving must cover the price (material at the Kontor base price)
        const saving = lastTax * sickChance(s, t) * (1 - p.health.factor) * p.health.days;
        const better = !this.health || t >= this.health.until || p.health.factor < this.health.factor;
        if (better && saving >= price) opts.push({ c, field: "health", cost: p.cost ?? 0, mat, apply: () => { this.health = { factor: p.health!.factor, until: t + p.health!.days * DAY }; } });
      } else if (base.fx.growth && (p?.growth ? this.o.newGrowth : this.o.growth)) {
        opts.push({ c, field: "growth", cost: scale(p?.growth ? p.cost ?? 0 : base.cost), mat: { wood: 0, stone: 0 }, apply: () => {} });
      }
    }
    const free = choicesOf(e).find((c) => !T[e]![c]!.fx.growth && T[e]![c]!.cost <= 0 && !prop[c]) ?? choicesOf(e).find((c) => !T[e]![c]!.fx.growth) ?? choicesOf(e)[0]!;
    let pick: Opt | null = null;
    if (opts.length) {
      this.r.offered++;
      if (hash(`${s.id}:acc:${this.r.visitors}`) >= this.o.accept) this.r.declined++;
      else {
        // growth answers by growth hours per Mark; resources before growth when the store has room; health when it pays
        const order = opts.sort((a, b) => (a.field === b.field ? a.cost - b.cost : a.field === "resources" ? -1 : b.field === "resources" ? 1 : a.field === "health" ? -1 : 1));
        for (const o of order) {
          if (o.field === "growth" && this.activeGrowth(t) >= BOON_LIMIT) { this.r.blockedByLimit++; continue; }
          if (this.h.balance() < o.cost + this.h.reserve || (stock ? stock.wood < o.mat.wood || stock.stone < o.mat.stone : o.mat.wood + o.mat.stone > 0)) { this.r.unaffordable++; continue; }
          pick = o; break;
        }
      }
    }
    if (pick) {
      if (pick.cost > 0) { this.h.fee(`begegnung:${e}`, pick.cost); this.r.mark += pick.cost; }
      if (stock) { stock.wood -= pick.mat.wood; stock.stone -= pick.mat.stone; }
      this.r.material.wood += pick.mat.wood; this.r.material.stone += pick.mat.stone;
      pick.apply(); this.r.taken[pick.field]++;
      this.decisions.push({ event: e, choice: pick.c, at: t, cost: pick.cost });
    } else {
      const c = T[e]![free]!.cost;
      if (c < 0) { this.h.credit("begegnung", -c); this.r.cashIn += -c; }
      this.decisions.push({ event: e, choice: free, at: t, cost: c });
    }
  }
}
