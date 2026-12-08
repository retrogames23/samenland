// Rank metrics of the offline simulation (simulation/rank-metrics.ts): "reached once" is not "held". Regular suite.
import { describe, expect, it } from "vitest";
import { firstHeldForDays, rankMetrics, type RankSample } from "./simulation/rank-metrics";

const T = (...pairs: [number, number][]): RankSample[] => pairs.map(([day, rank]) => ({ day, rank }));

describe("rankMetrics", () => {
  it("never reached: no first day, no phase, rank at the end reported", () => {
    expect(rankMetrics(T([1, 1], [10, 2], [20, 3], [25, 3]), 5)).toEqual({ target: 5, firstReachedDay: null, endDay: 25, rankAtEnd: 3, stillAtTargetAtEnd: false,
      lastContinuousReachedDay: null, longestContinuousDaysAtTarget: 0, timesLost: 0 });
  });
  it("reached and held to the end: one phase from the first day to the last day", () => {
    expect(rankMetrics(T([1, 1], [10, 4], [20, 5], [30, 5], [36, 5]), 5)).toMatchObject({ firstReachedDay: 20, rankAtEnd: 5, stillAtTargetAtEnd: true,
      lastContinuousReachedDay: 20, longestContinuousDaysAtTarget: 16, timesLost: 0 });
  });
  it("falls back below the threshold: first day stays, the end says it is not held (the HIST15-A-standard shape)", () => {
    const m = rankMetrics(T([570, 4], [580, 4], [590, 5], [600, 4], [610, 4], [650, 4]), 5);
    expect(m).toMatchObject({ firstReachedDay: 590, rankAtEnd: 4, stillAtTargetAtEnd: false, lastContinuousReachedDay: 590, longestContinuousDaysAtTarget: 10, timesLost: 1 });
  });
  it("lost and regained: the last phase starts later than the first, the longest phase is reported apart", () => {
    const m = rankMetrics(T([10, 5], [20, 5], [30, 5], [40, 4], [50, 5], [60, 5], [65, 5]), 5);
    expect(m).toMatchObject({ firstReachedDay: 10, lastContinuousReachedDay: 50, longestContinuousDaysAtTarget: 30, stillAtTargetAtEnd: true, timesLost: 1 });
  });
  it("a higher rank still holds the lower target; reached only on the last sample = a phase of 0 days", () => {
    expect(rankMetrics(T([1, 1], [10, 3], [20, 5]), 3)).toMatchObject({ firstReachedDay: 10, stillAtTargetAtEnd: true, longestContinuousDaysAtTarget: 10 });
    expect(rankMetrics(T([1, 1], [10, 3], [20, 5]), 5)).toMatchObject({ firstReachedDay: 20, stillAtTargetAtEnd: true, lastContinuousReachedDay: 20, longestContinuousDaysAtTarget: 0 });
  });
  it("applies no stability threshold: one sample at target is 'reached'; thresholds are separate, named numbers", () => {
    const blip = T([10, 4], [20, 5], [30, 4], [40, 4], [50, 5], [60, 5], [70, 5], [80, 5], [90, 5]);
    expect(rankMetrics(blip, 5).firstReachedDay).toBe(20);
    expect(firstHeldForDays(blip, 5, 30)).toBe(50);
    expect(firstHeldForDays(blip, 5, 60)).toBeNull();
    expect(firstHeldForDays(blip, 5, 10)).toBe(20);
  });
  it("an empty track is an error, not a silent 'never'", () => expect(() => rankMetrics([], 5)).toThrow());
});
