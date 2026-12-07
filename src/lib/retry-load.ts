// A background read that belongs to one map load and must not be lost: when it fails, it is read again after a pause
// instead of being dropped. Used for the player's own rows (claims, visits, wonder finds, decrees): without them the
// game would show "nothing found yet" although the database holds everything.
// The promise always resolves; started with `void`, it can never reject its caller.

/** Pauses before the 2nd, 3rd, … read; the last one repeats for as long as the load stays current. */
export const RETRY_DELAYS = [2000, 5000, 15000, 30000];

export type RetryLoad = "applied" | "superseded" | "failed";

export async function loadWithRetry<T>(o: {
  /** One complete read; a rejection means "nothing is known" and leads to another read. */
  read: () => Promise<T>;
  /** False once another map has been loaded: then nothing is applied and nothing is read again. */
  isCurrent: () => boolean;
  apply: (value: T) => void;
  delays?: number[];
  wait?: (ms: number) => Promise<void>;
  /** Told about every failed read (attempt counts from 1), e.g. for a console note. */
  onFail?: (attempt: number, error: unknown) => void;
}): Promise<RetryLoad> {
  const delays = o.delays?.length ? o.delays : RETRY_DELAYS;
  const wait = o.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  for (let attempt = 1; ; attempt++) {
    if (!o.isCurrent()) return "superseded";
    let value: T;
    try {
      value = await o.read();
    } catch (e) {
      try {
        o.onFail?.(attempt, e);
      } catch {
        /* a note must never stop the retry */
      }
      await wait(delays[Math.min(attempt - 1, delays.length - 1)]!);
      continue;
    }
    if (!o.isCurrent()) return "superseded";
    // a fault while applying is not a read fault: reading again would not help
    try {
      o.apply(value);
    } catch {
      return "failed";
    }
    return "applied";
  }
}
