/**
 * Deterministic 730-day economy simulation using the real game formulas (offline tool, never imported by the live game).
 * Game rules used as-is: residentTax (the production tax path of treasury.server.ts), weddingDates, raids, townRank,
 * prices, rank gates, chest caps and the chronological cap of migration 0107 (every credit only fills the room below
 * the cap valid at that moment; same-time order tax → dowry → other credits → debits → raids, as walkChest).
 * Player behaviour comes only from profiles.ts.
 */
import { GELDPAKET_TEST } from "../geldpaket";
import { meisterPreis, MEISTER_TEST } from "../meister";
import { ITEMS, MONUMENTS, chestSize, CHEST_PRICE, CHEST_STAGE, RANK_PRICE, RANK_STAGE, TITLE_PRICE, titlePrice, TITLE_STAGE, START_TALER, canBuy, canBuyWay, GUILD_OF, type Item } from "../economy";
import { ITEM_RANK, raids } from "../disasters";
import { weddingDates } from "../weddings";
import { QUESTS, QUEST_REWARD, WAY_SMALL, WAY_BIG } from "../quests";
import { PRINCELY_REWARDS } from "../princely";
import { roadsFor, townRank } from "../rank";
import { townCharacter, type TownWay } from "../character";
import { residentTax } from "../resident-tax";
import { householdsOf } from "../households";
import { setRealm } from "../time";
import { TWIN_WORKS, type Seed, type CharterPath } from "../world";
import { LOCATIONS, VISIT_GIFT, WONDER_FIND } from "./profiles";
import type { Booking, DayRow, Profile, SimConfig, SimResult } from "./types";
import { AUSBAU_BASES, AUSBAU_STEPS, AUSBAU_PRICE, AUSBAU_RANK } from "../ausbau";
import { retiredAt } from "../ft2-1";
import { marketBig } from "../markttag";
import { VORHABEN, VORHABEN_KEYS, vorhabenPrice } from "../vorhaben";
import { Built } from "./built";
import { angebotstag, gewoehnlichOffen } from "./angebot";
import { monumentRang } from "../versuch";
import { stiftPreisSteuer } from "../handelsabgabe";
import { diagnose } from "./diagnose";
import { versorgungsprobe } from "./versorgung-probe";
import { rankMetrics } from "./rank-metrics";
import { gekoppelterTag } from "../versorgung/zuzug";
import { grundtagSim, type Grundstand } from "../versorgung/grunddorf";
import { grunddorfGilt } from "../versorgung/grunddorf-ab";
import { anfangsbestand, anfangsbestandFuer, ersterTag, tageseingabe } from "../versorgung/versorgungstag";
import { leererBestand, type Bestand } from "../versorgung/dorftag";
import { COAST_AREA_SINCE, clearStructureCaches, coastAreaCfg } from "../world";

const DAY = 86400000;
/** Quest index → town rank the quest's milestone needs (assumption: other quest conditions are met by then). */
export const questRank = (i: number) => (i <= 6 ? 1 : i <= 11 ? 2 : i <= 15 ? 3 : i <= 17 ? 4 : 5);
/** Care purchases first, in this order (assumption). */
export const CARE_ORDER = ["hunter", "herbs", "granary", "fisher", "healer"];
export const CIVIC = ["backhaus", "herberge", "woodcamp", "beginen", "badestube", "fireorder", "school", "firehouse", "guard"];
const MON_ORDER = ["belfry", "theater", "cathedral", "university", "exchange", "orangery", "opera"] as const;
export const WAY_MON = { grain: "harvest", workshop: "guildtower", gateway: "lighthouse" } as const;
/** Optional twin works (need a partner town) — reported separately, never part of the town volume. */
export const TWIN_VOLUME = Object.values(TWIN_WORKS).reduce((a, b) => a + b, 0);

export type Offer = { item: string; cost: number; rank: number; group: string };
/** Every legal purchase of one town (charter + town way), derived only from the game's price constants. */
export function offerFor(charter: CharterPath, way: TownWay): Offer[] {
  const o: Offer[] = [];
  for (const it of [...CARE_ORDER, ...CIVIC] as Item[]) o.push({ item: it, cost: ITEMS[it as keyof typeof ITEMS], rank: Math.max(1, ITEM_RANK[it] ?? 0), group: "general" });
  for (const it of Object.keys(ITEMS) as Item[]) if (it === GUILD_OF[charter] && canBuy(it, charter)) o.push({ item: it, cost: ITEMS[it as keyof typeof ITEMS], rank: Math.max(1, ITEM_RANK[it] ?? 0), group: "charter" });
  for (const it of [...WAY_SMALL, ...WAY_BIG] as Item[]) if (canBuyWay(it, way)) o.push({ item: it, cost: ITEMS[it as keyof typeof ITEMS], rank: Math.max(1, ITEM_RANK[it] ?? 0), group: "way" });
  (["chest2", "chest3", "chest4"] as const).forEach((k) => o.push({ item: k, cost: CHEST_PRICE[k], rank: CHEST_STAGE[k], group: "chest" }));
  (["rank2", "rank3"] as const).forEach((k) => o.push({ item: k, cost: RANK_PRICE[k], rank: RANK_STAGE[k], group: "guildrank" }));
  (["title1", "title2", "title3"] as const).forEach((k) => o.push({ item: k, cost: TITLE_PRICE[k], rank: TITLE_STAGE[k], group: "title" }));
  for (const m of MON_ORDER) MONUMENTS[m].prices.forEach((p, i) => o.push({ item: `${m}${i + 1}`, cost: p, rank: monumentRang(m, MONUMENTS[m].rank), group: "monument" }));
  MONUMENTS[WAY_MON[way]].prices.forEach((p, i) => o.push({ item: `${WAY_MON[way]}${i + 1}`, cost: p, rank: MONUMENTS[WAY_MON[way]].rank, group: "way-monument" }));
  return o;
}
/** Reward of one market sale (DB market_guard, migrations 0114/0217): small 6, big 15, on a Saturday 20 — one sale per login day. */
export const marketSale = (big: boolean, now: number) => (!big ? 6 : new Date(now).getUTCDay() === 6 ? 20 : 15);
export const investmentVolume = (charter: CharterPath, way: TownWay) => offerFor(charter, way).reduce((a, o) => a + o.cost, 0);

/** Pure chest booking: credit fills only the room below the current cap; the rest is lost. */
export function bookCredit(balance: number, cap: number, amount: number) {
  const booked = Math.max(0, Math.min(amount, cap - balance));
  return { balance: balance + booked, booked, lost: amount - booked };
}

/** Everything a login day's purchase round needs. `buy` does the actual booking and returns false when the chest
 *  (minus reserve) cannot pay or the item is owned; it is the only place that changes `owned`. */
export type PurchaseCtx = { day: number; rank: number; chest: number; profile: Profile; charter: CharterPath; way: TownWay;
  owned: ReadonlySet<string>; buy: (item: string, cost: number, reserve?: number) => boolean;
  /** SimConfig.heute: the instant of the login, so that rules with a reference date (FT2-1) apply; absent = the rules before FT2-1. */ at?: number;
  /** Price of the Meister this day (P2-B10, meister.ts); absent = the price before it. */ meister?: number };
/** One login day's purchase attempts in the fixed engine order (chest → care → guild → guild ranks → titles → civic →
 *  way → monuments). Returns the new chest stage; the caller adopts it exactly once. */
export function attemptPurchases(ctx: PurchaseCtx): number {
  const { day, rank, profile: P, charter, way, owned, buy } = ctx;
  let chest = ctx.chest;
  if (P.chest) for (const [i, k] of (["chest2", "chest3", "chest4"] as const).entries()) if (chest === i && rank >= CHEST_STAGE[k] && buy(k, CHEST_PRICE[k], 0)) chest++;
  for (const it of CARE_ORDER) if (rank >= Math.max(0, ITEM_RANK[it] ?? 0)) buy(it, ITEMS[it as keyof typeof ITEMS]);
  if (P.guildRanks || P.civic) buy(GUILD_OF[charter], ITEMS[GUILD_OF[charter] as keyof typeof ITEMS]);
  if (P.guildRanks) {
    if (rank >= RANK_STAGE.rank2) buy("rank2", RANK_PRICE.rank2);
    if (rank >= RANK_STAGE.rank3 && owned.has("belfry4") && owned.has("rank2")) buy("rank3", ctx.meister ?? RANK_PRICE.rank3);
  }
  if (P.titles) for (const k of ["title1", "title2", "title3"] as const) if (rank >= TITLE_STAGE[k] && (k === "title1" || owned.has(k === "title2" ? "title1" : "title2"))) buy(k, ctx.at === undefined ? TITLE_PRICE[k] : titlePrice(k, "europe", ctx.at));
  if (P.civic) for (const it of CIVIC) if (rank >= (ITEM_RANK[it] ?? 0)) buy(it, ITEMS[it as keyof typeof ITEMS]);
  if (P.ausbau) for (const b of AUSBAU_BASES) for (const k of AUSBAU_STEPS[b]) if (owned.has(b) && !(ctx.at !== undefined && retiredAt(k, "europe", ctx.at)) && rank >= AUSBAU_RANK[k]! && (k.endsWith("2") || owned.has(`${b}2`))) buy(k, AUSBAU_PRICE[k]!);
  if (P.way) for (const it of [...WAY_SMALL, ...WAY_BIG]) if (canBuyWay(it as Item, way) && rank >= (ITEM_RANK[it] ?? 0)) buy(it, ITEMS[it as keyof typeof ITEMS]);
  if (P.monumentsFrom !== null && day >= P.monumentsFrom) for (const m of [WAY_MON[way], ...MON_ORDER]) {
    if (rank < monumentRang(m, MONUMENTS[m].rank)) continue;
    const i = MONUMENTS[m].prices.findIndex((_, j) => !owned.has(`${m}${j + 1}`));
    if (i >= 0 && !buy(`${m}${i + 1}`, MONUMENTS[m].prices[i]!)) break;
  }
  return chest;
}

/** The map's caches hold answers of ONE rule (Geldpaket, Meister). Whoever changes the rule empties them: a run whose rule differs from the run before,
 *  and a tool that reads the village after a run with another rule than the run's (kaufwirkung.ts). The game itself never switches. */
export const regelwechsel = () => { setRealm("asia"); setRealm("europe"); clearStructureCaches(); };
let regel: string | null = null;
const abTag = (v: boolean | number | undefined): number => (v === true ? 0 : typeof v === "number" ? v : Infinity);
export function simulate(cfg: SimConfig): SimResult {
  // the switches of the Geldpaket and of P2-B10 (Meister), for this run only (engine map `europe`, locks asked as `lab`): never, unless asked for — not by the calendar
  const b = cfg.built && cfg.built !== true ? cfg.built : {}, ab = abTag(b.geldpaket), mab = abTag(b.meister), alt = { ...GELDPAKET_TEST }, malt = { ...MEISTER_TEST };
  GELDPAKET_TEST["europe"] = GELDPAKET_TEST["lab"] = GELDPAKET_TEST["truhe"] = ab;
  MEISTER_TEST["europe"] = MEISTER_TEST["lab"] = mab;
  if (regel !== `${ab}|${mab}`) { regel = `${ab}|${mab}`; regelwechsel(); }
  try { return simulateRule(cfg); } finally {
    for (const k of ["europe", "lab", "truhe"]) { delete GELDPAKET_TEST[k]; if (k in alt) GELDPAKET_TEST[k] = alt[k]!; }
    for (const k of ["europe", "lab"]) { delete MEISTER_TEST[k]; if (k in malt) MEISTER_TEST[k] = malt[k]!; }
  }
}

function simulateRule(cfg: SimConfig): SimResult {
  // validation only: force one coastal shape rule for this run (world.ts test hook); always restored
  if (!cfg.coastRule) return simulateRun(cfg);
  coastAreaCfg.since = cfg.coastRule === "area" ? 0 : Infinity;
  try { return simulateRun(cfg); } finally { coastAreaCfg.since = COAST_AREA_SINCE; }
}
function simulateRun(cfg: SimConfig): SimResult {
  setRealm("europe");
  const days = cfg.days ?? 730, every = cfg.rankEvery ?? 10, P = cfg.profile;
  const c0 = Date.parse(cfg.start ?? "2026-11-12T00:00:00Z");
  const [x, y] = LOCATIONS[cfg.location]!.at;
  const way = townCharacter({ x, y }).main;
  let seed: Seed = { id: `00000000-sim-${P.key}-${cfg.charter}-${cfg.location}`, name: "Sim", owner: "sim", x, y, hue: 0, realm: "europe", user_id: "sim",
    created_at: new Date(c0).toISOString(), ...(cfg.noCharter ? {} : { charter: { path: cfg.charter, at: c0 + DAY } }), bought: [], roads: [], civicRoads: [] };
  const nb = (id: string, dx: number): Seed => ({ id, name: id, owner: "nb", x: x + dx, y, hue: 0, realm: "europe", created_at: new Date(c0 - 60 * DAY).toISOString() });
  const ND = cfg.neighbourDistance ?? 15;
  // validation set-ups (SimConfig.neighbours): fewer neighbour towns and roads; default two, as always
  const NB = cfg.neighbourTowns ?? cfg.neighbours ?? 2, ROADS = Math.min(NB, cfg.roads ?? cfg.neighbours ?? 2);
  let seeds = [seed, ...(NB >= 1 ? [nb("nb1", ND)] : []), ...(NB >= 2 ? [nb("nb2", -ND)] : [])];
  // Copy-on-write, never in-place changes: seed inputs are cached by object and array identity (world.ts seedGuard),
  // exactly like client and server, which rebuild every village and list when data changes.
  const put = (patch: Partial<Seed>) => { seed = { ...seed, ...patch }; seeds = [seed, ...seeds.slice(1)]; };
  const diagnosis: NonNullable<SimResult["diagnosis"]> = [];
  const versorgung: NonNullable<SimResult["versorgung"]> = [];
  const zuzug: NonNullable<SimResult["zuzug"]> = [];
  let nahrung: Bestand | null = null, grund: Grundstand | null = null;
  const track: NonNullable<SimResult["track"]> = [];
  const angebot: NonNullable<SimResult["angebot"]> = [];
  const monPart: Record<string, number> = {};
  const all = offerFor(cfg.charter, way), volume = all.reduce((a, o) => a + o.cost, 0);

  let balance = START_TALER, chest = 0, rank = 1, hanse: number | null = null, invested = 0;
  const caps = [0, 0, 0, 0], truhen = (at: number) => caps.forEach((_, i) => { caps[i] = chestSize(i + 1, at); });   // the cap of the day: more from the Geldpaket on
  truhen(c0);
  const ledger: Booking[] = [], daily: DayRow[] = [], bySource: Record<string, number> = { start: START_TALER };
  const bought: SimResult["bought"] = [], owned = new Set<string>(), rankDays: Record<number, number> = { 1: 0 };
  let gross = START_TALER, booked = START_TALER, lost = 0, spent = 0, firstOverflow: number | null = null;
  let q = 0, pr = 0, prLogin = 0, wedSeen = 0, raidSeen = 0, day = 0, dayIncome = 0, dayTax = 0, dayBooked = 0, dayLost = 0, daySpent = 0, dayRaid = 0;

  const credit = (source: string, amount: number) => {
    if (amount <= 0) return;
    const r = bookCredit(balance, caps[chest]!, amount);
    balance = r.balance; gross += amount; booked += r.booked; lost += r.lost; bySource[source] = (bySource[source] ?? 0) + amount;
    dayIncome += amount; dayBooked += r.booked; dayLost += r.lost; if (source === "tax") dayTax += amount;
    if (r.lost > 0 && firstOverflow === null) firstOverflow = day;
    ledger.push({ day, kind: "credit", source, amount, booked: r.booked, lost: r.lost, balance, cap: caps[chest]! });
  };
  // Modell der gebauten Regeln (built.ts): only with cfg.built; without it every number below is as before
  let B: Built | null = null;
  const buy = (item: string, price: number, reserve = P.reserve) => {
    if (owned.has(item)) return false;
    // built rules: the purchase also takes its material; what the store lacks comes from the Kontor on top of the price
    const m = B && price > 0 ? B.material(item, c0 + day * DAY) : null, cost = price + (m?.cost ?? 0); // free = free titles since FT2-1: no material either
    if (balance < cost + reserve) return false;
    m?.apply();
    balance -= cost; spent += cost; daySpent += cost; invested += cost; owned.add(item);
    put({ bought: [...seed.bought!, { item, at: c0 + day * DAY }] }); bought.push({ item, day, cost });
    ledger.push({ day, kind: "debit", source: item, amount: cost, booked: -cost, lost: 0, balance, cap: caps[chest]! });
    return true;
  };
  /** A payment that is no purchase of the offer list (instalment, Kontor of a site, Stiftung); the caller checked the balance. */
  const pay = (source: string, amount: number) => {
    if (amount <= 0) return;
    if (amount > balance) throw new Error(`built: ${source} ${amount} above the chest ${balance}`);
    balance -= amount; spent += amount; daySpent += amount; invested += amount;
    ledger.push({ day, kind: "debit", source, amount, booked: -amount, lost: 0, balance, cap: caps[chest]! });
  };
  // the model always reads the village as it is now: `seed` is replaced, never changed, with every purchase (put)
  if (cfg.built) B = new Built({ get seed() { return seed; }, way, reserve: P.reserve, balance: () => balance, credit, pay, buy: (item, cost) => buy(item, cost),
    mark: (item, at) => { put({ bought: [...seed.bought!, { item, at }] }); } }, cfg.built === true ? {} : cfg.built);
  const rep: Record<string, number> = {}, repAt: Record<string, number> = {}; let lastTax = 0, preisSteuer = 0;
  let saturation: number | null = null, unlockedDone: number | null = null, pop = 0, hh = 0;

  for (day = 1; day <= days; day++) {
    const now = c0 + day * DAY; truhen(now);
    dayIncome = dayTax = dayBooked = dayLost = daySpent = dayRaid = 0;
    // a trade road is a player decision: none without logins, none after the login stop
    const decides = !cfg.passive && day <= (cfg.loginUntil ?? Infinity);
    if (day === 14 && ROADS >= 1 && decides) put({ roads: [...seed.roads!, { target: "nb1", at: now }], civicRoads: [...seed.civicRoads!, { at: now }] });
    if (day === 45 && ROADS >= 2 && decides) put({ roads: [...seed.roads!, { target: "nb2", at: now }], civicRoads: [...seed.civicRoads!, { at: now }] });
    if (cfg.zuzug && day >= (cfg.zuzug.ab ?? ersterTag(seed, 0))) {
      // FT4 E1: who may live here at the end of this day, then the day's food; everything below sees the village so inhabited
      // default: the rule of the game (E9 at the end of the Schonfrist); a given `ab` = E9 on that day, also for studies before the Schonfrist ends
      nahrung ??= cfg.zuzug.ab === undefined ? anfangsbestandFuer({ dorf: seed, welt: seeds, stichtag: 0 }).bestand
        : anfangsbestand(tageseingabe({ dorf: seed, welt: seeds, tag: day, bestand: leererBestand() }).eingabe.personen.filter((p) => p.rolle !== "gast").length, new Date(now - DAY).getUTCMonth());
      // rule 3 (Grunddorf) only where a test or tool sets GRUNDDORF_TEST; such runs must not use the result cache
      const t3: ReturnType<typeof grundtagSim> | null = grunddorfGilt(now) ? grundtagSim({ dorf: seed, welt: seeds, tag: day, bestand: nahrung, grund }, cfg.zuzug.ertrag?.(day)) : null;
      if (t3) grund = t3.grund;
      const t: Pick<ReturnType<typeof gekoppelterTag>, "dorf" | "zuzug" | "ergebnis"> = t3 ?? gekoppelterTag({ dorf: seed, welt: seeds, tag: day, bestand: nahrung, bisher: zuzug.at(-1)?.haushalte ?? null }, cfg.zuzug.ertrag?.(day));
      if (t.dorf !== seed) put({ zuzug: t.dorf.zuzug! });
      nahrung = t.ergebnis.bestand;
      zuzug.push({ day, haushalte: t.zuzug.haushalte, kurve: t.zuzug.kurve, bau: t.zuzug.bau, grenze: t.zuzug.grenze, esser: t.ergebnis.esser, bedarf: t.ergebnis.bedarf, ungedeckt: t.ergebnis.ungedeckt, getreide: nahrung.getreide });
    }
    if (cfg.track && (day % every === 0 || day === 1)) track.push({ day, rank: townRank(seed, [...seeds], now), ways: roadsFor(seed, [...seeds], now) });
    if (hanse === null && (day % every === 0 || day === 1)) {
      const r = townRank(seed, [...seeds], now);
      for (let k = rank + 1; k <= r; k++) rankDays[k] = day;
      rank = Math.max(rank, r);
      if (rank >= 5) hanse = day;
    }
    const t = residentTax(seed, [...seeds], now);
    pop = t.population; hh = t.households;
    credit("tax", t.income); lastTax = t.income; preisSteuer = stiftPreisSteuer(seed, now, t.income, t.population);
    const weds = weddingDates(seed, now);
    for (const w of weds.slice(wedSeen)) credit("dowry", w.dowry);
    wedSeen = weds.length;
    B?.dayStart(day, now);

    if ((day - 1) % P.loginEvery === 0 && decides) {
      if (P.quests) while (q < QUESTS.length && questRank(q) <= rank) { credit("quest", QUEST_REWARD[QUESTS[q]!]); q++; }
      if (P.princeEvery && ++prLogin % P.princeEvery === 0 && pr < PRINCELY_REWARDS.length && rank >= 2) credit("prince", PRINCELY_REWARDS[pr++]!);
      const perDay = (w: number) => Math.floor((day * w) / 7) - Math.floor(((day - P.loginEvery) * w) / 7);
      for (let i = 0; i < Math.min(3 * P.loginEvery, perDay(P.wondersPerWeek)); i++) credit("wonder", WONDER_FIND);
      for (let i = 0; i < perDay(P.visitsPerWeek); i++) credit("visit", VISIT_GIFT);

      if (cfg.heute && day > 1) credit("market", marketSale(marketBig(seed, seeds, now), now));

      B?.login(day, now, rank, preisSteuer);
      const before = bought.length;
      // with a monument plan (D15) the monuments are paid below, not in the purchase round
      chest = attemptPurchases({ day, rank, chest, profile: cfg.monumentPlan ? { ...P, monumentsFrom: null } : P, charter: cfg.charter, way, owned, buy, meister: meisterPreis("europe", now), ...(cfg.heute ? { at: now } : {}) });
      if (B?.o.spart) {
        // the cheapest ordinary purchase still open, with its material; one the chest could already pay but that was not bought today is not waited for
        const preise = gewoehnlichOffen({ now, rank, owned, all, brunnen: true }).map((o) => (o.item === "rank3" ? meisterPreis("europe", now) : o.cost) + (B!.material(o.item, now)?.cost ?? 0)).filter((p) => p > balance && p <= caps[chest]!);
        B.hold = preise.length ? Math.min(...preise) : 0;
      }
      if (cfg.monumentPlan && P.monumentsFrom !== null && day >= P.monumentsFrom) for (const m of [WAY_MON[way], ...MON_ORDER]) {
        if (rank < monumentRang(m, MONUMENTS[m].rank)) continue;
        const i = MONUMENTS[m].prices.findIndex((_, j) => !owned.has(`${m}${j + 1}`)); if (i < 0) continue;
        const item = `${m}${i + 1}`, price = cfg.monumentPlan.prices[item] ?? MONUMENTS[m].prices[i]!;
        if (!cfg.monumentPlan.instalments) { if (!buy(item, price)) break; continue; }
        // instalments: every login pays what lies above the reserve; the step stands once price and material are paid
        const mat = B ? B.material(item, now) : null, total = price + (mat?.cost ?? 0), paid = monPart[item] ?? 0;
        const amount = Math.min(total - paid, Math.floor(Math.max(0, balance - P.reserve - (B?.hold ?? 0))));
        if (amount > 0) { pay(`mon:${item}`, amount); monPart[item] = paid + amount; }
        if ((monPart[item] ?? 0) < total) break;
        mat?.apply(); owned.add(item); put({ bought: [...seed.bought!, { item, at: now }] }); bought.push({ item, day, cost: total });
      }
      if (B?.o.stiftZuletzt) B.stiften(day, now, preisSteuer);
      if (B?.o.restlos) B.rest(day, now, preisSteuer);
      // Gemeindevorhaben (vorhaben.ts) — ASSUMPTION: profiles with repeat=true pay each one as soon as its pause is over
      // and the reserve allows; Bauhütte only on a day with a fresh build, paving only for finished roads.
      if (P.repeat) for (const k of VORHABEN_KEYS) {
        const price = vorhabenPrice(k, rank, lastTax); if (!price || rank < VORHABEN[k].rank) continue;
        if (k === "bauhuette" && bought.length === before) continue;
        if (now - (repAt[k] ?? -Infinity) < VORHABEN[k].gap) continue;
        if (buy(`${k}${(rep[k] ?? 0) + 1}`, price)) { rep[k] = (rep[k] ?? 0) + 1; repAt[k] = now; }
      }
    }
    if (cfg.angebot) angebot.push(angebotstag({ seed, now, day, rank, population: pop, login: (day - 1) % P.loginEvery === 0 && decides, balance, owned, charter: cfg.charter, way, monPart, plan: cfg.monumentPlan, all, offen: B?.offen(now, rank, preisSteuer) ?? null }));
    // raids: last event of the moment, loss taken from the chest (never below 0), as in walkChest
    const rs = raids(seed, now);
    for (const r of rs.slice(raidSeen)) if (r.loss > 0) { const l = Math.min(balance, r.loss); balance -= l; dayRaid += l; bySource["raid"] = (bySource["raid"] ?? 0) - l;
      ledger.push({ day, kind: "debit", source: "raid", amount: l, booked: -l, lost: 0, balance, cap: caps[chest]! }); }
    raidSeen = rs.length;

    const open = all.filter((o) => !owned.has(o.item)), openUnlocked = open.filter((o) => o.rank <= rank).length;
    if (unlockedDone === null && openUnlocked === 0) unlockedDone = day;
    if (saturation === null && open.length === 0) saturation = day;
    B?.dayEnd(day);
    if (cfg.diagnoseAt?.includes(day)) diagnosis.push(diagnose(seed, [...seeds], now, day));
    if (cfg.versorgungAt?.includes(day)) versorgung.push(versorgungsprobe(seed, [...seeds], now, day));
    if (cfg.stopAfterHanse != null && hanse !== null && day >= hanse + cfg.stopAfterHanse) { daily.push({ day, rank, population: pop, households: hh, balance, cap: caps[chest]!, income: dayIncome, tax: dayTax, booked: dayBooked, lost: dayLost, spent: daySpent, raid: dayRaid, invested, open: open.length, openUnlocked }); break; }
    daily.push({ day, rank, population: pop, households: hh, balance, cap: caps[chest]!, income: dayIncome, tax: dayTax, booked: dayBooked, lost: dayLost, spent: daySpent, raid: dayRaid, invested, open: open.length, openUnlocked });
  }

  // regular overflow: first window of 30 days with ≥ 15 overflow days; reported as the first overflow day inside it
  let regular: number | null = null;
  for (let d = 0; d + 30 <= daily.length && regular === null; d++) {
    const w = daily.slice(d, d + 30);
    if (w.filter((r) => r.lost > 0).length >= 15) regular = w.find((r) => r.lost > 0)!.day;
  }
  const phase = (name: string, from: number, to: number) => {
    const rows = daily.filter((r) => r.day >= from && r.day <= to), n = Math.max(1, rows.length), inc = rows.reduce((a, r) => a + r.income, 0);
    return { name, from, to, incomePerDay: Math.round(inc / n), spentPerDay: Math.round(rows.reduce((a, r) => a + r.spent, 0) / n),
      lostShare: inc ? +(rows.reduce((a, r) => a + r.lost, 0) / inc).toFixed(3) : 0, balanceEnd: rows.at(-1)?.balance ?? balance };
  };
  const h = hanse ?? days, s = saturation ?? days;
  const housing = housingOf(seed, seeds, c0 + days * DAY);
  // rank track: always ends on the last simulated day, so the rank at the end is the counted one, not the last raster point
  const lastDay = daily.at(-1)!.day;
  if (cfg.track && track.at(-1)?.day !== lastDay) track.push({ day: lastDay, rank: townRank(seed, [...seeds], c0 + lastDay * DAY), ways: roadsFor(seed, [...seeds], c0 + lastDay * DAY) });
  return { profile: P.key, charter: cfg.charter, location: cfg.location, way, days, hansestadtDay: hanse, rankDays,
    strategyDoneDay: bought.at(-1)?.day ?? null, unlockedDoneDay: unlockedDone, saturationDay: saturation, idleDays: saturation === null ? 0 : days - saturation,
    volume, overflowDays: daily.filter((r) => r.lost > 0).length, population: pop, households: hh, housing,
    firstOverflowDay: firstOverflow, regularOverflowDay: regular, gross, booked, lost, spent, finalBalance: balance,
    taxShare: +((bySource["tax"] ?? 0) / gross).toFixed(3), lostShare: +(lost / gross).toFixed(3), bySource, bought, finalBought: seed.bought!.map((b) => ({ item: b.item, at: b.at })),
    remaining: all.filter((o) => !owned.has(o.item)).map((o) => o.item),
    phases: [phase("bis Hansestadt", 1, h), phase("Hansestadt bis Sättigung", h + 1, Math.max(h, s)), phase("nach Sättigung", Math.max(h, s) + 1, days)],
    daily, ledger, ...(B ? { built: B.result() } : {}), ...(cfg.track ? { track, rankMetrics: Object.fromEntries([2, 3, 4, 5].map((k) => [k, rankMetrics(track, k)])) } : {}),
    ...(cfg.angebot ? { angebot } : {}), ...(cfg.versorgungAt ? { versorgung } : {}), ...(cfg.zuzug ? { zuzug } : {}),
    ...(cfg.diagnoseAt ? { diagnosis: [...diagnosis, ...(diagnosis.at(-1)?.day === daily.at(-1)!.day ? [] : [diagnose(seed, [...seeds], c0 + daily.at(-1)!.day * DAY, daily.at(-1)!.day)])] } : {}) };
}

/** Report only (final day): physical dwellings, households per building kind, dwellings by number of families. */
export function housingOf(seed: Seed, seeds: Seed[], at: number): SimResult["housing"] {
  const homes = new Map<string, { kind: string; n: number }>(), byKind: Record<string, number> = {};
  for (const h of householdsOf(seed, [...seeds], at)) {
    const k = `${h.home[0]},${h.home[1]}`, e = homes.get(k) ?? { kind: h.kind, n: 0 };
    e.n++; homes.set(k, e); byKind[h.kind] = (byKind[h.kind] ?? 0) + 1;
  }
  const occupancy: Record<string, number> = { "1": 0, "2": 0, "3": 0, "4": 0 };
  for (const e of homes.values()) occupancy[String(e.n)] = (occupancy[String(e.n)] ?? 0) + 1;
  return { houses: homes.size, byKind, occupancy };
}
