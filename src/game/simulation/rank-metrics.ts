/**
 * Rank metrics of one simulated run (offline tool): tells "reached once" apart from "held".
 *
 * Input is the rank track of the engine (SimConfig.track): the settlement rank as the game counts it, sampled every
 * `rankEvery` days, on day 1 and on the last day. "At target" means rank >= target (a town that has risen further still
 * holds the lower rank). All days and durations are on that sampling raster: a phase starts on the first sample at
 * target and ends on the first sample below it (or on the last day of the run), so a phase that only begins on the
 * last sample has a length of 0 days.
 *
 * No stability threshold is applied anywhere: `firstReachedDay` is the first sample at target and nothing else.
 * Thresholds ("held for 30 / 60 days") are separate, explicitly named numbers (`firstHeldForDays`).
 */
export type RankSample = { day: number; rank: number };
export type RankMetrics = {
  target: number;
  /** first sampled day with rank >= target (what `hansestadtDay` and `rankDays` have always reported); null = never */
  firstReachedDay: number | null;
  /** last sampled day of the run and the rank counted on it */
  endDay: number; rankAtEnd: number;
  /** rank >= target on the last day */
  stillAtTargetAtEnd: boolean;
  /** first day of the last unbroken phase at target — whether or not that phase lasts to the end; null = never */
  lastContinuousReachedDay: number | null;
  /** length in days of the longest unbroken phase at target (0 = never, or only on the last sample) */
  longestContinuousDaysAtTarget: number;
  /** how often the town fell below the target after having held it */
  timesLost: number;
};

export function rankMetrics(track: readonly RankSample[], target: number): RankMetrics {
  if (!track.length) throw new Error("rankMetrics: empty track");
  const end = track.at(-1)!;
  let first: number | null = null, lastStart: number | null = null, longest = 0, lost = 0, open: number | null = null;
  for (const s of track) {
    const at = s.rank >= target;
    if (at && open === null) { open = s.day; lastStart = s.day; first ??= s.day; }
    if (!at && open !== null) { longest = Math.max(longest, s.day - open); open = null; lost++; }
  }
  if (open !== null) longest = Math.max(longest, end.day - open);
  return { target, firstReachedDay: first, endDay: end.day, rankAtEnd: end.rank, stillAtTargetAtEnd: end.rank >= target,
    lastContinuousReachedDay: lastStart, longestContinuousDaysAtTarget: longest, timesLost: lost };
}

/** Explicit stability threshold, never applied silently: first day of the first phase at target lasting at least `days`. */
export function firstHeldForDays(track: readonly RankSample[], target: number, days: number): number | null {
  const end = track.at(-1)?.day ?? 0;
  let open: number | null = null;
  for (const s of track) {
    const at = s.rank >= target;
    if (at && open === null) open = s.day;
    if (!at && open !== null) { if (s.day - open >= days) return open; open = null; }
  }
  return open !== null && end - open >= days ? open : null;
}
