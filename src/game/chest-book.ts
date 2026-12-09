import type { ChestLine } from "./economy";

/**
 * Chest book (Truhenbuch): what the chest took in and paid out, read from the bookings economy.ts chestBook() walks.
 * Display only — nothing here books, stores or loads anything; the spendable money stays the database balance.
 */
export type BookKind =
  | "tax" | "dowry" | "raid"
  | "build" | "instalment" | "kontor" | "stift" | "sale" | "aid"
  | "encounter" | "work" | "move" | "giftIn" | "giftOut"
  | "referral" | "visit" | "prince" | "wonder" | "market" | "quest";

/** What a line is and, where the row names one, the thing it was for (an item id for purchases, a village id for gifts). */
export function bookKind(l: Pick<ChestLine, "src" | "ref" | "amount">): { kind: BookKind; item?: string } {
  const ref = l.ref;
  switch (l.src) {
    case "tax": return { kind: "tax" };
    case "dowry": return { kind: "dowry" };
    case "raid": return { kind: "raid" };
    case "decision": return { kind: "encounter" };
    case "work": return { kind: "work" };
    case "move": return { kind: "move", item: ref };
    case "gift": return { kind: l.amount > 0 ? "giftIn" : "giftOut", item: ref };
    case "claim": {
      const head = ref.slice(0, ref.indexOf(":") + 1);
      return { kind: head === "ref:" ? "referral" : head === "visit:" ? "visit" : head === "prince:" ? "prince" : head === "wonder:" ? "wonder" : head === "market:" ? "market" : "quest" };
    }
    case "purchase": {
      if (ref.startsWith("ankauf:")) return { kind: "sale" };
      if (ref.startsWith("nothilfe-")) return { kind: "aid" };
      if (ref.startsWith("stift:")) return { kind: "stift", item: ref.split(":")[1]! };
      const m = /^(.+):(r\d+|k\d{8}|k)$/.exec(ref);
      if (m) return { kind: m[2]!.startsWith("r") ? "instalment" : "kontor", item: m[1]! };
      return l.amount > 0 ? { kind: "sale" } : { kind: "build", item: ref };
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
