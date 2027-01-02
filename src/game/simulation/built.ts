/**
 * Modell der gebauten Regeln (Wirtschaftsumbau P1–P3b und P4) for the offline simulation — never imported by the game.
 *
 * engine.ts alone simulates money only. With `SimConfig.built` this module adds what the Wirtschaftsumbau built, using
 * the game's own rule functions (resources.ts, civic.ts, civic-fountain.ts, stiftung.ts):
 *  - wood and stone: start stock, daily production and storage (resourceRates, resourceDay), Steingrube;
 *  - material of every purchase and the Kontor for what is missing (materialOf, kontorQuote) — A1;
 *  - P1 Ankauf: the day's overflow above the store, credited below the chest cap;
 *  - P2/P3a Gemeindebauten: open, instalments, daily material pull (store above 40/30, then the quota at the Kontor
 *    within the confirmed limit and the chest), build days, completion marker; the effects act through the marker
 *    (sickness, Kontor price, production, storage) in the game's own code;
 *  - P3b Marktbrunnen steps with their material;
 *  - P4 Stiftungen: open, deposits, close (store above 40/30, the rest from the free quota), Stiftungszeit through
 *    the marker rows (stiftUntil), Baustellen-Vorrang and Reservierung.
 * The daily order follows DB resource_refresh_at / civic_day (migration 0147): production, Ankauf, quota, material pull.
 *
 * The rules are the game's; WHEN the player acts is an assumption (BuiltOptions), as everything in profiles.ts.
 * The switches of the real maps (resources_since, stift_since, …) are not modelled: the rules act from the founding,
 * as they would after a public activation (P6).
 */
import { RESOURCE_START, STEINGRUBE, STEINGRUBE_PRICE, ankaufMark, kontorQuote, materialOf, resourceDay, resourceRates, type Stock } from "../resources";
import { CIVIC, CIVIC_KEEP, CIVIC_QUOTA, CIVIC_QUOTA_MAX, civicBudgetMax, civicLock, civicNeed, kontorCost, type CivicStage } from "../civic";
import { FOUNTAIN_PRICE, FOUNTAIN_RANK, fountainDone, nextFountainStep } from "../civic-fountain";
import { stiftFreeQuota, stiftOpenLock, stiftPlan, waageFactor, type StiftRow } from "../stiftung";
import { STIFT_BAUTEN, STIFT_NEED, stiftCloseAllowed, stiftEndowed, stiftExtend, stiftMarker, stiftPrice, stiftTeuer, stiftUntil, type StiftBau } from "../stiftungszeit";
import type { TownWay } from "../character";
import type { Seed } from "../world";

const DAY = 86400000, EPOCH = Date.UTC(2000, 0, 1);

/** Behaviour assumptions for the built rules — MODEL ASSUMPTIONS, not game rules. */
export type BuiltOptions = {
  /** Gemeindebau stages in the order the player opens them (default: Waage 1, Spital 1, Waage 2, Spital 2, Spital 3). */
  civicOrder?: readonly CivicStage[];
  /** Share of the Mark above the reserve paid into the open Gemeindebau stage on a login day, before ordinary
   *  purchases (default 0.5). 0 = the player never pays an instalment. */
  civicShare?: number;
  /** Endow every standing Bau whenever the rules allow (default true). */
  stiften?: boolean;
  /** Share of the Mark above the reserve paid into an open Stiftung stage on a login day (default 0.5). */
  stiftShare?: number;
  /** Pay the Stiftungen only after every other purchase of the login day (default false: before the ordinary purchases). */
  stiftZuletzt?: boolean;
  /** At the end of a login day put whatever is left above the reserve into open Gemeindebau stages and Stiftungen, again and again while one takes
   *  money (default false): the player who spends everything the game can take — only then is lost income forced. */
  restlos?: boolean;
  /** Save for ordinary purchases (default false): monuments, Gemeindebau stages and Stiftungen leave the price of the cheapest open ordinary purchase
   *  in the chest until it is bought. Without it a player who pays instalments every day never holds the whole price of a dearer purchase. */
  spart?: boolean;
  /** Buy the Steingrube and the Marktbrunnen steps when affordable (default true). */
  extras?: boolean;
  /** Geldpaket (geldpaket.ts): from the founding on (true), from an instant (number), or never (default). */
  geldpaket?: boolean | number;
  /** P2-B10 Meister (meister.ts): from the founding on (true), from an instant (number), or never (default). */
  meister?: boolean | number;
};
export const BUILT_DEFAULTS: Required<BuiltOptions> = {
  civicOrder: ["waage1", "spital1", "waage2", "spital2", "spital3"], civicShare: 0.5, stiften: true, stiftShare: 0.5, stiftZuletzt: false, restlos: false, spart: false, extras: true, geldpaket: false, meister: false,
};

/** What the model needs from the engine: the chest and the village. */
export type BuiltHost = {
  seed: Seed; way: TownWay; reserve: number;
  balance: () => number;
  /** a credit below the chest cap (the rest is lost), as every other income */
  credit: (source: string, amount: number) => void;
  /** a payment the caller has checked against the balance */
  pay: (source: string, amount: number) => void;
  /** an ordinary purchase through the engine's own path (material included); false if not affordable or owned */
  buy: (item: string, cost: number) => boolean;
  /** a marker row of the village (completion of a stage, close of a Stiftung), dated `at` */
  mark: (item: string, at: number) => void;
};
export type CivicSim = { item: CivicStage; price: number; paid: number; budget: number; need: Stock; got: Stock; kontor: number;
  openedDay: number; fundedDay: number | null; fundedAt: number | null; materialDay: number | null; doneDay: number | null; doneAt: number | null };
export type StiftSim = StiftRow & { closedDay: number | null };
export type BuiltResult = {
  options: Required<BuiltOptions>;
  stock: Stock; quota: Stock;
  /** Mark: Ankauf credits offered (before the chest cap) and the days with an Ankauf */
  ankauf: { mark: number; days: number; wood: number; stone: number };
  /** Kontor Mark by purpose: ordinary purchases, Gemeindebau material, Stiftung closes */
  kontor: { purchases: number; civic: number; stift: number };
  /** produced units and units lost above the store before the Ankauf */
  produced: Stock;
  civic: CivicSim[];
  stift: { rows: StiftSim[]; closes: Record<StiftBau, number>; deposits: number; endowedDays: Record<StiftBau, number> };
  /** store at the end of each day */
  daily: { day: number; wood: number; stone: number; quotaWood: number; quotaStone: number }[];
};

export class Built {
  readonly o: Required<BuiltOptions>;
  stock: Stock = { ...RESOURCE_START };
  quota: Stock = { wood: 0, stone: 0 };
  civic: CivicSim[] = [];
  stift: StiftSim[] = [];
  private r: BuiltResult;
  constructor(private h: BuiltHost, options: BuiltOptions = {}) {
    this.o = { ...BUILT_DEFAULTS, ...options };
    this.r = { options: this.o, stock: this.stock, quota: this.quota, ankauf: { mark: 0, days: 0, wood: 0, stone: 0 }, kontor: { purchases: 0, civic: 0, stift: 0 },
      produced: { wood: 0, stone: 0 }, civic: this.civic, stift: { rows: this.stift, closes: { spital: 0, waage: 0 }, deposits: 0, endowedDays: { spital: 0, waage: 0 } }, daily: [] };
  }
  /** BuiltOptions.spart: what the engine keeps back today. */
  hold = 0;
  private spendable() { return Math.max(0, this.h.balance() - this.h.reserve - this.hold); }
  private ownedAt(at: number) { return new Set((this.h.seed.bought ?? []).filter((b) => b.at <= at).map((b) => b.item)); }
  /** the site in work: funding, material or building (one per village at a time) */
  private site(now: number) { return this.civic.find((c) => c.doneAt === null || c.doneAt > now) ?? null; }
  private civicRows() { return this.civic.map((c) => ({ item: c.item, price: c.price, funded_at: c.fundedAt === null ? null : new Date(c.fundedAt).toISOString(),
    need_wood: c.need.wood, need_stone: c.need.stone, wood_got: c.got.wood, stone_got: c.got.stone, material_at: c.materialDay === null ? null : "x" })); }

  /** Material of an ordinary purchase: what the Kontor adds to the price and the booking of the store (DB purchase_material). */
  material(item: string, now: number) {
    const need = materialOf(item);
    if (!need) return { cost: 0, apply: () => {} };
    const q = kontorQuote(need, this.stock, this.h.way, waageFactor(this.h.seed, now));
    return { cost: q.cost, apply: () => {
      this.stock.wood -= need.wood - q.missing.wood; this.stock.stone -= need.stone - q.missing.stone; this.r.kontor.purchases += q.cost;
    } };
  }

  /** The day start `d0` as DB resource_refresh_at books it: production, Ankauf, quota, material pull of the open site. */
  dayStart(day: number, d0: number) {
    const no = Math.floor((d0 - EPOCH) / DAY), rates = resourceRates(this.ownedAt(d0), this.h.way), over: Stock = { wood: 0, stone: 0 };
    for (const k of ["wood", "stone"] as const) {
      const x = resourceDay(rates[k].rate, rates[k].cap, this.stock[k], no);
      this.stock[k] += x.prod; this.r.produced[k] += x.prod; over[k] = x.over;
    }
    const mark = ankaufMark(over);
    if (mark > 0) { this.r.ankauf.mark += mark; this.r.ankauf.days++; this.r.ankauf.wood += over.wood; this.r.ankauf.stone += over.stone; this.h.credit("ankauf", mark); }
    this.quota.wood = Math.min(CIVIC_QUOTA_MAX.wood, this.quota.wood + CIVIC_QUOTA.wood);
    this.quota.stone = Math.min(CIVIC_QUOTA_MAX.stone, this.quota.stone + CIVIC_QUOTA.stone);
    const st = this.civic.find((c) => c.fundedAt !== null && c.fundedAt < d0 && c.materialDay === null);
    if (st) {
      // 1 store above 40/30; 2 the quota at the Kontor within the confirmed limit and the chest (DB civic_day)
      const tw = Math.min(st.need.wood - st.got.wood, Math.max(0, this.stock.wood - CIVIC_KEEP.wood));
      const ts = Math.min(st.need.stone - st.got.stone, Math.max(0, this.stock.stone - CIVIC_KEEP.stone));
      this.stock.wood -= tw; this.stock.stone -= ts;
      let bw = Math.min(st.need.wood - st.got.wood - tw, this.quota.wood), bs = Math.min(st.need.stone - st.got.stone - ts, this.quota.stone), c = 0;
      const cash = bw > 0 || bs > 0 ? Math.max(0, this.h.balance()) : 0, f = waageFactor(this.h.seed, d0);
      for (;;) {
        c = kontorCost({ wood: bw, stone: bs }, this.h.way, f);
        if (c <= Math.min(st.budget - st.kontor, cash) || (bw === 0 && bs === 0)) break;
        if (bw > 0) bw--; else bs--;
      }
      if (bw === 0 && bs === 0) c = 0;
      if (c > 0) { this.h.pay(`${st.item}:k`, c); this.r.kontor.civic += c; }
      this.quota.wood -= bw; this.quota.stone -= bs;
      st.got.wood += tw + bw; st.got.stone += ts + bs; st.kontor += c;
      if (st.got.wood >= st.need.wood && st.got.stone >= st.need.stone) {
        st.materialDay = day; st.doneAt = d0 + CIVIC[st.item].days * DAY; st.doneDay = day + CIVIC[st.item].days;
        this.h.mark(st.item, st.doneAt);
      }
    }
    for (const b of STIFT_BAUTEN) if (stiftEndowed(this.h.seed, b, d0)) this.r.stift.endowedDays[b]++;
  }

  /** A login day, before the ordinary purchases: Gemeindebau, then Stiftungen, then Steingrube and Marktbrunnen. */
  login(day: number, now: number, rank: number, lastTax: number | null) {
    // --- Gemeindebau: open the next stage, pay an instalment
    let site = this.site(now);
    if (!site) {
      const started = new Set(this.civic.map((c) => c.item));
      const next = this.o.civicOrder.find((s) => !started.has(s) && civicLock(this.h.seed, s, rank, now) === null);
      if (next && this.o.civicShare > 0) {
        site = { item: next, price: CIVIC[next].price, paid: 0, budget: civicBudgetMax(next, this.h.way, waageFactor(this.h.seed, now)), need: civicNeed(next),
          got: { wood: 0, stone: 0 }, kontor: 0, openedDay: day, fundedDay: null, fundedAt: null, materialDay: null, doneDay: null, doneAt: null };
        this.civic.push(site);
      }
    }
    if (site && site.fundedAt === null) {
      this.civicRate(site, day, now, this.o.civicShare);
    }
    // --- Stiftungen (P4)
    if (!this.o.stiftZuletzt) this.stiften(day, now, lastTax);
    // --- Steingrube, Marktbrunnen
    if (this.o.extras) {
      this.h.buy(STEINGRUBE, STEINGRUBE_PRICE);
      const paid = this.ownedAt(Infinity), step = nextFountainStep(paid);
      if (step && rank >= FOUNTAIN_RANK && fountainDone(this.h.seed, now) === [...paid].filter((i) => i in FOUNTAIN_PRICE).length) this.h.buy(step, FOUNTAIN_PRICE[step]);
    }
  }

  private civicRate(site: CivicSim, day: number, now: number, share: number) {
    const pay = Math.min(site.price - site.paid, Math.floor(this.spendable() * share));
    if (pay >= 1) { this.h.pay(`${site.item}:r`, pay); site.paid += pay; if (site.paid >= site.price) { site.fundedAt = now; site.fundedDay = day; } }
  }
  stiften(day: number, now: number, lastTax: number | null, share = this.o.stiftShare) {
    if (this.o.stiften) for (const bau of ["waage", "spital"] as const) this.stiftStep(bau, day, now, lastTax, share);
  }
  /** BuiltOptions.restlos */
  rest(day: number, now: number, lastTax: number | null) {
    const site = this.site(now); if (site && site.fundedAt === null) this.civicRate(site, day, now, 1);
    for (let vor = Infinity; this.h.balance() < vor && this.spendable() >= 1; ) { vor = this.h.balance(); this.stiften(day, now, lastTax, 1); }
  }
  /** Offers open now that take any amount (rest of the running Gemeindebau stage and Stiftungen; price of what could be opened) — SimConfig.angebot. */
  offen(now: number, rank: number, lastTax: number | null): { gemeindebau: number; stiftung: number } {
    const unpaid = this.civic.find((c) => c.fundedAt === null) ?? null, started = new Set(this.civic.map((c) => c.item));
    const next = this.site(now) ? null : this.o.civicOrder.find((s) => !started.has(s) && civicLock(this.h.seed, s, rank, now) === null);
    let stiftung = 0;
    for (const bau of STIFT_BAUTEN) {
      const row = this.stift.find((r) => r.bau === bau && !r.done_at);
      if (row) { if (!unpaid) stiftung += row.price - row.paid; continue; }
      if (stiftOpenLock({ realm: "lab", seed: this.h.seed, bau, rows: this.stift, civic: this.civicRows(), civicPaid: unpaid?.paid ?? 0, lastTax, now: Math.max(now, Date.UTC(2026, 10, 28)) }) === null) stiftung += stiftPrice(lastTax!, stiftTeuer("lab", now));
    }
    return { gemeindebau: unpaid ? unpaid.price - unpaid.paid : next ? CIVIC[next].price : 0, stiftung };
  }

  private stiftStep(bau: StiftBau, day: number, now: number, lastTax: number | null, share: number) {
    const unpaid = this.civic.find((c) => c.fundedAt === null) ?? null;
    let row = this.stift.find((r) => r.bau === bau && !r.done_at) ?? null;
    if (!row) {
      const lock = stiftOpenLock({ realm: "lab", seed: this.h.seed, bau, rows: this.stift, civic: this.civicRows(), civicPaid: unpaid?.paid ?? 0, lastTax, now: Math.max(now, Date.UTC(2026, 10, 28)) });
      if (lock !== null) return;
      row = { bau, nr: this.stift.filter((r) => r.bau === bau).length + 1, price: stiftPrice(lastTax!, stiftTeuer("lab", now)), paid: 0, opened_at: new Date(now).toISOString(),
        funded_at: null, done_at: null, until_at: null, kontor: null, closedDay: null };
      this.stift.push(row);
    }
    if (!row.funded_at) {
      if (unpaid) return;                                                        // Baustellen-Vorrang: every money row waits
      const pay = Math.min(row.price - row.paid, Math.floor(this.spendable() * share));
      if (pay >= 1) { this.h.pay(`stift:${bau}:${row.nr}:r`, pay); row.paid += pay; this.r.stift.deposits += pay; if (row.paid >= row.price) row.funded_at = new Date(now).toISOString(); }
      if (!row.funded_at) return;
    }
    const until = stiftUntil(this.h.seed, bau, now);
    if (!stiftCloseAllowed(now, until)) return;
    const reserved = { wood: 0, stone: 0 };
    for (const c of this.civic) if (c.materialDay === null) { reserved.wood += Math.max(0, c.need.wood - c.got.wood); reserved.stone += Math.max(0, c.need.stone - c.got.stone); }
    const plan = stiftPlan(this.stock, stiftFreeQuota(this.quota, reserved), this.h.way, waageFactor(this.h.seed, now));
    if (!plan.ok) return;
    if (plan.cost > 0 && (unpaid || this.h.balance() < plan.cost)) return;
    if (plan.cost > 0) { this.h.pay(`stift:${bau}:${row.nr}:k`, plan.cost); this.r.kontor.stift += plan.cost; }
    this.stock.wood -= plan.store.wood; this.stock.stone -= plan.store.stone;
    this.quota.wood -= plan.kontor.wood; this.quota.stone -= plan.kontor.stone;
    if (plan.store.wood + plan.kontor.wood !== STIFT_NEED.wood || plan.store.stone + plan.kontor.stone !== STIFT_NEED.stone) throw new Error("built: Stiftung material does not add up");
    this.h.mark(stiftMarker(bau, row.nr), now);
    row.done_at = new Date(now).toISOString(); row.until_at = new Date(stiftExtend(now, until)).toISOString(); row.kontor = plan.cost; row.closedDay = day;
    this.r.stift.closes[bau]++;
  }

  dayEnd(day: number) { this.r.daily.push({ day, wood: this.stock.wood, stone: this.stock.stone, quotaWood: this.quota.wood, quotaStone: this.quota.stone }); }
  result(): BuiltResult { return this.r; }
}
