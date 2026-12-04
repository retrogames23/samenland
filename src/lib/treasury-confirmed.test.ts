// Kassenstand: only a settled, pending-free server answer for this village is spendable money.
import { describe, expect, it } from "vitest";
import { confirmedBalance, type ConfirmedTreasury } from "./treasury-confirmed";

const ok = (o: Partial<ConfirmedTreasury> = {}): ConfirmedTreasury => ({
  seed: "village-a",
  balance: 120,
  settled: true,
  pending: false,
  ...o,
});

describe("confirmedBalance", () => {
  it("no server answer yet: no money", () => {
    expect(confirmedBalance(null, "village-a")).toBeNull();
    expect(confirmedBalance(undefined, "village-a")).toBeNull();
  });
  it("no village selected: no money", () => {
    expect(confirmedBalance(ok(), null)).toBeNull();
    expect(confirmedBalance(ok(), undefined)).toBeNull();
  });
  it("an answer for another village is not ours", () => {
    expect(confirmedBalance(ok({ seed: "village-b" }), "village-a")).toBeNull();
  });
  it("an unfinished settlement is unknown money, even with a balance", () => {
    expect(confirmedBalance(ok({ settled: false }), "village-a")).toBeNull();
  });
  it("a pending wedding or resource booking is unknown money", () => {
    expect(confirmedBalance(ok({ pending: true }), "village-a")).toBeNull();
  });
  it("a settled answer without pending work is the spendable balance", () => {
    expect(confirmedBalance(ok(), "village-a")).toBe(120);
  });
  it("a non-finite balance is never spendable", () => {
    expect(confirmedBalance(ok({ balance: Number.NaN }), "village-a")).toBeNull();
  });
});
