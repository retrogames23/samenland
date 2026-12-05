// Begegnungsentscheidungen: a paid answer is refused on the spot only when the confirmed chest does not cover it.
import { describe, expect, it } from "vitest";
import { answerBlocked } from "./DecisionDialogs";

describe("answerBlocked", () => {
  it("a paid answer with no confirmed money is refused", () => {
    expect(answerBlocked(30, 0)).toBe(true);
  });
  it("a paid answer the confirmed chest covers is allowed", () => {
    expect(answerBlocked(30, 30)).toBe(false);
    expect(answerBlocked(30, 100)).toBe(false);
  });
  it("a free answer is allowed even with no confirmed money", () => {
    expect(answerBlocked(0, 0)).toBe(false);
  });
  it("a gaining answer is allowed even with no confirmed money", () => {
    expect(answerBlocked(-20, 0)).toBe(false);
  });
});
