import { describe, it, expect } from "vitest";
import { simulateCached } from "./cache";
import { BASE_LOCATIONS, PROFILES } from "./profiles";
import { START_TALER } from "../economy";
import { modelC, PROJECTS } from "./model-c";

/** One real 730-day base run under Model C. Each profile has its own test file so that vitest runs them side by side;
 *  the base run comes through the result store (cache.ts): computed once per state of the code, then read back. */
export function modelC730(key: "regelmaessig" | "optimierer") {
  describe("Model C on real 730-day base runs", () => {
    it(`${key}: no negatives, no cap overrun, ledger closes`, () => {
      const r = simulateCached({ profile: PROFILES[key], charter: "trade", location: BASE_LOCATIONS[0]!, days: 730 });
      expect(r.daily).toHaveLength(730);
      for (const strategy of ["tax_only", "surplus_only", "hybrid"] as const) {
        const m = modelC(r.daily, START_TALER, { profile: PROFILES[key], strategy, taxRate: 0.2, order: PROJECTS.map((p) => p.key), charter: "trade", way: r.way as never });
        expect(m.errors).toEqual([]); expect(m.days).toHaveLength(730);
        let previous = START_TALER;
        for (const d of m.days) {
          expect(d.balance).toBeGreaterThanOrEqual(0); expect(d.balance).toBeLessThanOrEqual(d.cap);
          expect(d.grossTax + d.otherIncome).toBe(d.taxToProjects + d.toChestGross);
          expect(d.booked + d.lost).toBe(d.toChestGross);
          expect(d.balance).toBe(previous + d.booked - d.spent - d.manual - d.raid);
          previous = d.balance;
        }
        expect(new Set(m.bought.map((b) => b.item)).size).toBe(m.bought.length);
      }
    }, 14_400_000);
  });
}
