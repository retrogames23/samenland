import type { ChestLine } from "./economy";
import { isCivicMoney, isStiftRow } from "./civic";
import { isMonumentInstalment } from "./monument-price";
import { isNothilfe } from "./nothilfe";
import { isAnkauf } from "./resources";

/**
 * Chest book (Truhenbuch): what the chest took in and paid out, read from the bookings economy.ts chestBook() walks.
 * Display only — nothing here books, stores or loads anything; the spendable money stays the database balance.
 */
export type BookKind =
  | "tax" | "dowry" | "raid"
  | "build" | "instalment" | "kontor" | "stift" | "stiftKontor" | "sale" | "carpenters" | "refund"
  | "encounter" | "work" | "move"
  | "giftIn" | "giftOut" | "aidIn" | "aidOut"
  | "referral" | "visit" | "prince" | "wonder" | "market" | "quest";

/**
 * What a line is, decided by the row's own source and the game's own recognisers for that source — never by the
 * amount alone. `item` is the thing it was for: an item id (purchases, moves), an encounter event, a work, the partner
 * village's id (gifts, visits, referrals; "" once that village is gone), or "f" / "w" for the carpenters' aid.
 *
 * Gifts: the row's stored kind decides (gifts.kind: gift | aid | thanks). A thank-you letter carries 0 Mark (DB
 * gift_guard sets amount 0), so it never becomes a chest line at all; should one arrive here it is not shown as aid.
 */
export function bookKind(l: Pick<ChestLine, "src" | "ref" | "amount" | "sub">): { kind: BookKind; item?: string } {
  const ref = l.ref;
  switch (l.src) {
    case "tax": return { kind: "tax" };
    case "dowry": return { kind: "dowry" };
    case "raid": return { kind: "raid" };
    case "decision": return { kind: "encounter", item: ref };
    case "work": return { kind: "work", item: ref };
    case "move": return { kind: "move", item: ref };
    case "gift": {
      const aid = l.sub === "aid", inward = l.amount > 0; // direction: economy.ts ledger() signs by to_seed / from_seed
      return { kind: aid ? (inward ? "aidIn" : "aidOut") : inward ? "giftIn" : "giftOut", item: ref };
    }
    case "claim": {
      // the reward tables' own prefixes (economy.ts referralClaims / visitClaims, princely.ts, wonders.ts, market rows)
      const i = ref.indexOf(":"), head = i < 0 ? "" : ref.slice(0, i), rest = ref.slice(i + 1);
      const partner = rest === "gone" ? "" : rest;
      if (head === "ref") return { kind: "referral", item: partner };
      if (head === "visit") return { kind: "visit", item: partner };
      if (head === "prince") return { kind: "prince" };
      if (head === "wonder") return { kind: "wonder" };
      if (head === "market") return { kind: "market" };
      return { kind: "quest" };
    }
    case "purchase": {
      if (isAnkauf(ref)) return { kind: "sale" };
      const nh = /^nothilfe-([fw])/.exec(ref);
      if (nh && isNothilfe(ref)) return { kind: "carpenters", item: nh[1]! };
      if (isStiftRow(ref)) return { kind: ref.endsWith(":k") ? "stiftKontor" : "stift", item: ref.split(":")[1]! };
      if (isCivicMoney(ref) || isMonumentInstalment(ref)) { const [item, tail] = ref.split(":") as [string, string]; return { kind: tail.startsWith("k") ? "kontor" : "instalment", item }; }
      // any other row is the thing bought itself; a row that pays the village (negative cost) is a credit, not a purchase
      return { kind: l.amount > 0 ? "refund" : "build", item: ref };
    }
  }
}

export type BookDay = { day: number; income: number; spent: number; lost: number; lines: ChestLine[] };
export type BookFilter = "all" | "in" | "out";

/** Money that reached the chest, money that left it, and credits that found no room below the cap. */
export function bookTotals(lines: readonly ChestLine[]): { income: number; spent: number; lost: number } {
  let income = 0, spent = 0, lost = 0;
  for (const l of lines) { if (l.booked > 0) income += l.booked; else spent -= l.booked; lost += l.lost; }
  return { income, spent, lost };
}

/** The lines by day, newest day and newest line first. `dayOf` maps a time to the start of its (realm) day. */
export function bookDays(lines: readonly ChestLine[], dayOf: (t: number) => number, filter: BookFilter = "all"): BookDay[] {
  const by = new Map<number, ChestLine[]>();
  for (const l of lines) {
    if (filter === "in" ? l.amount <= 0 : filter === "out" ? l.amount >= 0 : false) continue;
    const d = dayOf(l.t), a = by.get(d);
    if (a) a.push(l); else by.set(d, [l]);
  }
  return [...by.entries()].sort((a, b) => b[0] - a[0]).map(([day, ls]) => ({ day, ...bookTotals(ls), lines: [...ls].reverse() }));
}

/** Totals of the last `days` days up to `now`. */
export const bookRecent = (lines: readonly ChestLine[], now: number, days = 7) => bookTotals(lines.filter((l) => l.t > now - days * 864e5 && l.t <= now));
