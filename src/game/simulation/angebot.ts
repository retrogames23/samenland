/**
 * SimConfig.angebot (docs/versuch-geldverfall.md): what the game offers at the end of a day and what the Stiftungen bring. Offline only.
 * `offen` is the price (or what is left of it) of everything the village may buy now; `zahlbar` the part of it the chest could still take at once:
 * instalments take any amount, an ordinary purchase needs its whole price (material at the Kontor not counted). Free titles are no offer.
 * Income that is lost while `zahlbar` was 0 at the last login is FORCED: the player could not have spent it.
 */
import { AUSBAU_BASES, AUSBAU_PRICE, AUSBAU_RANK, AUSBAU_STEPS } from "../ausbau";
import { FOUNTAIN_PRICE, FOUNTAIN_RANK, nextFountainStep } from "../civic-fountain";
import { CHEST_STEPS, MONUMENTS, TITLE_PRICE } from "../economy";
import { retiredAt } from "../ft2-1";
import { stiftAnteil } from "../handelsabgabe";
import { wohlstandAt } from "../prosperity";
import { sickChance } from "../sickness";
import { waageFactor } from "../stiftung";
import type { TownWay } from "../character";
import type { CharterPath, Seed } from "../world";
import type { Offer } from "./engine";
import type { SimConfig } from "./types";

/** Prices of the ordinary purchases (no monument, no free title) open now: the offer list, the Ausbaustufen and the next step of the Marktbrunnen. */
export function gewoehnlichOffen(a: { now: number; rank: number; owned: ReadonlySet<string>; all: readonly Offer[]; brunnen: boolean }): { item: string; cost: number }[] {
  const { owned, rank } = a, r: { item: string; cost: number }[] = [];
  for (const o of a.all) {
    if (owned.has(o.item) || o.rank > rank || o.item in TITLE_PRICE || o.group.endsWith("monument")) continue;
    if (o.group === "chest") { const i = (CHEST_STEPS as readonly string[]).indexOf(o.item); if (i > 0 && !owned.has(CHEST_STEPS[i - 1]!)) continue; }
    if (o.item === "rank3" && !(owned.has("belfry4") && owned.has("rank2"))) continue;
    r.push({ item: o.item, cost: o.cost });
  }
  for (const b of AUSBAU_BASES) for (const k of AUSBAU_STEPS[b])
    if (!owned.has(k) && owned.has(b) && !retiredAt(k, "europe", a.now) && rank >= AUSBAU_RANK[k]! && (k.endsWith("2") || owned.has(`${b}2`))) r.push({ item: k, cost: AUSBAU_PRICE[k]! });
  const brunnen = nextFountainStep(new Set(owned)); if (a.brunnen && brunnen && rank >= FOUNTAIN_RANK) r.push({ item: brunnen, cost: FOUNTAIN_PRICE[brunnen] });
  return r;
}

export type Angebotstag = { day: number; login: boolean; kasse: number; offen: number; zahlbar: number; posten: number; stiftung: number; gemeindebau: number; monument: number; sonst: number;
  /** Mark of this day's tax from Stiftungen; sickness risk, Kontor factor and Wohlstand of the day */ stiftAbgabe: number; krank: number; kontor: number; wohlstand: number };

export function angebotstag(a: { seed: Seed; now: number; day: number; rank: number; population: number; login: boolean; balance: number; owned: ReadonlySet<string>; charter: CharterPath; way: TownWay;
  monPart: Readonly<Record<string, number>>; plan: SimConfig["monumentPlan"]; all: readonly Offer[]; offen: { gemeindebau: number; stiftung: number } | null }): Angebotstag {
  const { owned, rank, balance } = a; let monument = 0, sonst = 0, posten = 0, zahlbar = 0;
  const rate = (rest: number) => { if (rest <= 0) return 0; posten++; zahlbar += Math.min(rest, Math.max(0, balance)); return rest; };
  const ganz = (preis: number) => { posten++; if (preis <= balance) zahlbar += preis; return preis; };
  for (const o of a.all) {
    if (owned.has(o.item) || o.rank > rank || !o.group.endsWith("monument")) continue;
    const m = /^(.*?)([1-9])$/.exec(o.item), n = Number(m![2]); if (n > 1 && !owned.has(`${m![1]}${n - 1}`)) continue;            // nur die nächste Stufe
    const preis = a.plan?.prices[o.item] ?? MONUMENTS[m![1] as keyof typeof MONUMENTS].prices[n - 1]!;
    monument += a.plan?.instalments ? rate(preis - (a.monPart[o.item] ?? 0)) : ganz(preis);
  }
  for (const o of gewoehnlichOffen({ now: a.now, rank, owned, all: a.all, brunnen: !!a.offen })) sonst += ganz(o.cost);
  const gemeindebau = rate(a.offen?.gemeindebau ?? 0), stiftung = rate(a.offen?.stiftung ?? 0);
  return { day: a.day, login: a.login, kasse: balance, offen: monument + sonst + gemeindebau + stiftung, zahlbar: Math.min(zahlbar, Math.max(0, balance)), posten, stiftung, gemeindebau, monument, sonst,
    stiftAbgabe: stiftAnteil(a.seed, a.now, a.population), krank: sickChance(a.seed, a.now), kontor: waageFactor(a.seed, a.now), wohlstand: wohlstandAt(a.seed, [a.seed], a.now, a.population) };
}

/** Lost income by reason: `zwang` nothing was payable at the last login; `truhe` everything was spent there and the chest still ran over before the
 *  next one; `frei` the player left a payable offer. */
export function verfallsgrund(tage: readonly Angebotstag[], daily: readonly { day: number; lost: number; cap: number }[]) {
  const r = { zwang: 0, truhe: 0, frei: 0, zwangtage: 0 }; let letzter: Angebotstag | null = null;
  const by = new Map(tage.map((t) => [t.day, t]));
  for (const d of daily) {
    // die Einnahmen eines Tages kommen vor dem Besuch: es zählt das Angebot nach dem letzten Besuch davor
    if (d.lost > 0) { const g = !letzter ? "zwang" : letzter.zahlbar >= 1 ? "frei" : letzter.kasse < 0.1 * d.cap && letzter.posten > 0 ? "truhe" : "zwang"; r[g] += d.lost; if (g === "zwang") r.zwangtage++; }
    const t = by.get(d.day); if (t?.login) letzter = t;
  }
  return r;
}
