// Validation tool, long runs (Testebene 3): the rank metrics on the real case that falls back below the threshold,
// and the derived V2 stop on the regular set-up.
import { describe, expect, it } from "vitest";
import { runScenario, scenarios } from "./validierung";

const S = scenarios(), get = (id: string) => S.find((s) => s.id === id)!;
describe("Validierungswerkzeug – lange Läufe", () => {
  it("HIST15-A-standard: Hansestadt einmal gezählt (Tag 590), am Ende wieder Handelsstadt — die Kennzahlen trennen das", () => {
    const j = runScenario(get("HIST15-A-standard"));
    expect(j.historic).toBe(true);
    expect(j.setup).toMatchObject({ neighbourDistance: 15, start: "2026-11-12T00:00:00Z", d15Instalments: false, regular: false });
    expect(j.hansestadtDay).toBe(590);                                          // the legacy number: first day only
    expect(j.hansestadt).toMatchObject({ firstReachedDay: 590, endDay: 650, rankAtEnd: 4, stillAtTargetAtEnd: false, lastContinuousReachedDay: 590,
      longestContinuousDaysAtTarget: 10, timesLost: 1, firstHeldFor30Days: null, firstHeldFor60Days: null });
    expect(j.rankMetrics![4]).toMatchObject({ firstReachedDay: 360, stillAtTargetAtEnd: true, timesLost: 0 });
    expect([j.households, j.population]).toEqual([699, 2495]);
  });
  it("V2-kleinstadt: Stopp am ersten Tag als Kleinstadt (abgeleitet), danach 180 Tage ohne Login, ohne Ausgabe und ohne Rangverlust", () => {
    const j = runScenario(get("V2-kleinstadt"));
    expect(j.v2!.stopDay).toBe(j.v2!.reference.rankDays[3]);
    expect(j.loginUntil).toBe(j.v2!.stopDay);
    expect(j.lastDay).toBe(j.v2!.stopDay + 180);
    expect(j.afterStop).toMatchObject({ rankAtStop: 3, spent: 0 });
    expect(j.afterStop!.rankMin).toBeGreaterThanOrEqual(3);
    expect(j.afterStop!.householdsMin).toBeGreaterThanOrEqual(j.afterStop!.householdsAtStop!);
    expect(j.setup).toMatchObject({ neighbourDistance: 40, d15Instalments: true, regular: true });
  });
});
