// same-content.ts: the comparison behind "an unchanged answer keeps its object" (M4).
import { describe, expect, it } from "vitest";
import { keepSame, sameContent, stableJson } from "./same-content";

describe("stableJson / sameContent", () => {
  it("does not depend on the key order of objects, at any depth", () => {
    const a = {
      active: true,
      wood: { stock: 60, rate: 4, cap: 200 },
      next: "2026-12-11T00:00:00+00:00",
    };
    const b = {
      next: "2026-12-11T00:00:00+00:00",
      wood: { cap: 200, rate: 4, stock: 60 },
      active: true,
    };
    expect(stableJson(a)).toBe(stableJson(b));
    expect(sameContent(a, b)).toBe(true);
  });
  it("keeps the order of arrays: the same elements in another order are different content", () => {
    expect(sameContent([1, 2], [2, 1])).toBe(false);
    expect(sameContent([{ a: 1 }, { a: 2 }], [{ a: 1 }, { a: 2 }])).toBe(true);
  });
  it("sees every changed value: number, text, null against a value, a missing against a present key", () => {
    const base = { wood: { stock: 60 }, site: null as string | null, pending: false };
    expect(sameContent(base, { ...base, wood: { stock: 61 } })).toBe(false);
    expect(sameContent(base, { ...base, site: "grain" })).toBe(false);
    expect(sameContent(base, { ...base, pending: true })).toBe(false);
    expect(sameContent(base, { wood: { stock: 60 }, pending: false })).toBe(false); // site missing ≠ site null
    expect(sameContent({ a: 0 }, { a: null })).toBe(false);
    expect(sameContent({ a: "1" }, { a: 1 })).toBe(false);
  });
  it("an undefined field counts like a missing one (JSON has no undefined)", () => {
    expect(sameContent({ a: 1, b: undefined }, { a: 1 })).toBe(true);
  });
  it("null and plain values", () => {
    expect(sameContent(null, null)).toBe(true);
    expect(sameContent(null, { active: false })).toBe(false);
    expect(stableJson("x")).toBe('"x"');
    expect(stableJson(undefined)).toBe("null");
  });
  it("keepSame returns the previous object itself for the same content and the new one otherwise", () => {
    const prev = { wood: { stock: 60 } };
    expect(keepSame(prev, { wood: { stock: 60 } })).toBe(prev);
    const next = { wood: { stock: 61 } };
    expect(keepSame(prev, next)).toBe(next);
    expect(keepSame<typeof prev | null>(prev, null)).toBeNull();
  });
});
