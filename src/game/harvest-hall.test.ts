import { describe, it, expect } from "vitest";
import { careStage, careMissing, careFoodExtra, stepsDone, monumentChain, type Seed } from "./world";
import { sickChance, SICK_BASE } from "./sickness";

const T = Date.parse("2026-03-02T06:00:00Z"), DAY = 864e5;
const town = (items: [string, number][]): Seed => ({ id: "h1", name: "H", owner: "o", hue: 1, x: 400, y: 540, user_id: "u",
  created_at: "2025-01-01T00:00:00Z", bought: items.map(([item, at], i) => ({ item, at, ...(i ? {} : { x: 403, y: 542 }) })) } as Seed);
const steps = (n: number, extra: [string, number][] = []) => town([...extra, ...Array.from({ length: n }, (_, i) => [`harvest${i + 1}`, T + i] as [string, number])]);
const doneAt = (s: Seed, i: number) => monumentChain(s, "harvest")[i]!.done;

describe("Erntedankhalle: nur fertige Abschnitte wirken", () => {
  it("Abschnitt 1 zählt erst fertig als Versorgung im Care-Gate", () => {
    const base: [string, number][] = [["fisher", T - DAY], ["herbs", T - DAY]];
    const s = steps(1, base), d = doneAt(s, 0);
    expect(careFoodExtra(s, d - 1)).toBe(0);
    expect(careStage(s, d - 1)).toBe(3);
    expect(careFoodExtra(s, d)).toBe(1);
    expect(careStage(s, d)).toBe(4);
    expect(careMissing(s, d - 1)!.food).toBe(1);
  });
  it("Krankheit: Abschnitt 3 halbiert den Winterzuschlag erst fertig, Sommer unverändert", () => {
    const W = Date.parse("2027-01-15T12:00:00Z"), S = Date.parse("2026-07-01T12:00:00Z");
    const s = steps(3), plain = town([]);
    expect(sickChance(s, S)).toBeCloseTo(sickChance(plain, S), 9);
    expect(sickChance(s, W) - SICK_BASE).toBeCloseTo((sickChance(plain, W) - SICK_BASE) / 2, 9);
    const late = town(Array.from({ length: 3 }, (_, i) => [`harvest${i + 1}`, W - 3600e3 + i] as [string, number]));
    expect(stepsDone(late, "harvest", W)).toBeLessThan(3);
    expect(sickChance(late, W)).toBeCloseTo(sickChance(plain, W), 9);
  });
  it("Bauphase: bezahlt, aber nicht fertig = keine Wirkung", () => {
    const s = steps(3);
    expect(stepsDone(s, "harvest", T + 10)).toBe(0);
    expect(careFoodExtra(s, T + 10)).toBe(0);
  });
});
