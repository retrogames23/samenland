import { describe, it, expect } from "vitest";
import { chestBook, treasury, CAP_ALL_SINCE, CHEST_SINCE, type Purchase } from "./economy";
import type { Gift } from "./gifts";
import type { QuestClaim } from "./quests";
import { bookDays, bookKind, bookRecent, bookTotals } from "./chest-book";
import { CHEST_BOOK } from "./lang/chest-book";
import type { Seed } from "./world";

const DAY = 864e5, iso = (t: number) => new Date(t).toISOString();
const seed = (created: number, extra: Partial<Seed> = {}) => ({ id: "c", name: "T", owner: "o", hue: 0, x: 306, y: 420, created_at: iso(created), user_id: "u", bought: [], ...extra }) as unknown as Seed;
const buy = (at: number, item: string, cost: number): Purchase => ({ id: `p${at}${item}`, seed_id: "c", item, cost, created_at: iso(at) });
const claim = (at: number, quest: string, reward: number): QuestClaim => ({ id: `q${at}`, seed_id: "c", quest, reward, created_at: iso(at) });
const T0 = CAP_ALL_SINCE;

describe("chest book (Truhenbuch)", () => {
  const s = seed(CHEST_SINCE, { decisions: [{ event: "hut", choice: "a", at: T0 + 2.5 * DAY, cost: 30 }], works: [{ partner: null, work: "bridge", cost: 40, at: T0 + 3.5 * DAY }], moves: [{ item: "well", x: 1, y: 1, at: T0 + 4.5 * DAY, cost: 10 }] } as Partial<Seed>);
  const purchases = [buy(T0 - 3 * DAY, "well", 100), buy(T0 + 1.2 * DAY, "bakery", 200), buy(T0 + 2.2 * DAY, "hall:r1", 50), buy(T0 + 3.2 * DAY, "ankauf:20261116", -60), buy(T0 + 4.2 * DAY, "stift:spital:1:r2", 25)];
  const gifts = [{ id: "g1", from_seed: "c", to_seed: "x", amount: 20, created_at: iso(T0 + 1.5 * DAY) }, { id: "g2", from_seed: "y", to_seed: "c", amount: 20, created_at: iso(T0 + 5.5 * DAY) }] as unknown as Gift[];
  const claims = [claim(T0 + 1.7 * DAY, "wonder:a", 100), claim(T0 + 2.7 * DAY, "visit:z", 5), claim(T0 + 6.2 * DAY, "big", 50000)];
  const now = T0 + 9 * DAY;
  const receipts: Record<number, number> = {}; for (let d = 1; d < 400; d++) receipts[d] = 37;
  const book = chestBook(s, purchases, now, gifts, claims, T0, undefined, receipts);

  it("ends on exactly the balance treasury() computes from the same inputs", () => {
    expect(book.balance).toBe(treasury(s, purchases, now, gifts, claims, T0, undefined, receipts));
    for (const cut of [T0 + 0.5 * DAY, T0 + 3.3 * DAY, T0 + 6.3 * DAY]) expect(chestBook(s, purchases, cut, gifts, claims, T0, undefined, receipts).balance).toBe(treasury(s, purchases, cut, gifts, claims, T0, undefined, receipts));
  });
  it("every line adds up: start + all booked amounts = balance, each line carries the balance after it", () => {
    let bal = book.start;
    for (const l of book.lines) { bal += l.booked; expect(l.balance).toBe(bal); expect(l.t).toBeGreaterThanOrEqual(T0); }
    expect(bal).toBe(book.balance);
    expect(book.lines.map((l) => l.t)).toEqual([...book.lines.map((l) => l.t)].sort((a, b) => a - b));
  });
  it("shows what a full chest swallowed: nominal amount = booked + lost", () => {
    const big = book.lines.find((l) => l.ref === "big")!;
    expect(big.amount).toBe(50000);
    expect(big.lost).toBeGreaterThan(0);
    expect(big.booked + big.lost).toBe(big.amount);
    for (const l of book.lines) if (l.amount < 0) expect(l.lost).toBe(0);
  });
  it("names every booking kind and leaves bookings before the start out of the list", () => {
    const kinds = new Set(book.lines.map((l) => bookKind(l).kind));
    for (const k of ["tax", "build", "instalment", "sale", "stift", "encounter", "work", "move", "giftIn", "giftOut", "wonder", "visit", "quest"]) expect(kinds, k).toContain(k);
    expect(book.lines.some((l) => l.ref === "well" && l.src === "purchase")).toBe(false);
    expect(bookKind({ src: "purchase", ref: "hall:r1", amount: -50 })).toEqual({ kind: "instalment", item: "hall" });
    expect(bookKind({ src: "purchase", ref: "hall:k20261201", amount: -50 })).toEqual({ kind: "kontor", item: "hall" });
    expect(bookKind({ src: "purchase", ref: "stift:spital:1:k", amount: -5 })).toEqual({ kind: "stift", item: "spital" });
    expect(bookKind({ src: "claim", ref: "prince:2", amount: 5 }).kind).toBe("prince");
    expect(bookKind({ src: "claim", ref: "ref:abc", amount: 5 }).kind).toBe("referral");
    expect(bookKind({ src: "claim", ref: "market:12", amount: 5 }).kind).toBe("market");
  });
  it("groups by day, newest first, and the filters split income from spending", () => {
    const dayOf = (t: number) => Math.floor(t / DAY) * DAY;
    const days = bookDays(book.lines, dayOf);
    expect(days.map((d) => d.day)).toEqual([...days.map((d) => d.day)].sort((a, b) => b - a));
    expect(days.reduce((a, d) => a + d.lines.length, 0)).toBe(book.lines.length);
    const tot = bookTotals(book.lines);
    expect(days.reduce((a, d) => a + d.income, 0)).toBe(tot.income);
    expect(days.reduce((a, d) => a + d.spent, 0)).toBe(tot.spent);
    expect(book.start + tot.income - tot.spent).toBe(book.balance);
    expect(bookDays(book.lines, dayOf, "in").every((d) => d.lines.every((l) => l.amount > 0))).toBe(true);
    expect(bookDays(book.lines, dayOf, "out").every((d) => d.lines.every((l) => l.amount < 0))).toBe(true);
    const week = bookRecent(book.lines, now, 7);
    expect(week.income).toBeLessThanOrEqual(tot.income);
    expect(week.spent).toBe(book.lines.filter((l) => l.t > now - 7 * DAY && l.booked < 0).reduce((a, l) => a - l.booked, 0));
  });
  it("before the walk starts there is nothing to list", () => {
    expect(chestBook(s, purchases, T0 - DAY, gifts, claims, T0).lines).toEqual([]);
  });
  it("has every text in all eight languages", () => {
    const keys = Object.keys(CHEST_BOOK.de.kinds).sort();
    for (const [lang, t] of Object.entries(CHEST_BOOK)) {
      expect(Object.keys(t.kinds).sort(), lang).toEqual(keys);
      for (const v of [t.title, t.week, t.income, t.spent, t.lost, t.all, t.older, t.empty, t.wait, t.start, t.lostPart("5"), t.note("1.1."), t.differs("1", "2"), ...Object.values(t.kinds)]) expect(v.trim().length, lang).toBeGreaterThan(0);
      expect(t.note("12.11.")).toContain("12.11.");
      expect(t.differs("111", "222")).toContain("111"); expect(t.differs("111", "222")).toContain("222");
    }
  });
});
