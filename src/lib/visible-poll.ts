/**
 * When an automatic read of the own village's data is due (M1, docs/hintergrund-polling-m1.md).
 *
 * Before M1 every hook had its own effect: read at once when a dependency changes, then every minute — also in a tab
 * nobody looks at, where the treasury sync reads the whole map on the server sixty times an hour. This class is the one
 * place that decides "read now or wait", for every hook alike:
 *
 *  1. It works only while it is enabled AND the tab is visible. Otherwise there is no timer and no call.
 *  2. When it starts working (first render, the tab is visible again) and whenever the key changes, it looks:
 *       - the key differs from the key of the last run, or there was no run yet → `onDue("change")` at once;
 *       - otherwise `onDue("time")` as soon as `every` has passed since the last run — at once or after the rest.
 *  3. After a run the next `onDue("time")` follows `every` later. There is never more than one timer.
 *  4. Hidden: the timer is cleared; what the last run was and when stays known. A request in flight is not touched.
 *  5. Disabled (no own village, signed out): the timer is cleared and the last run is forgotten, so the next start
 *     reads at once.
 *  6. The time since the last run is measured on the wall clock (Date.now), which keeps running while the computer
 *     sleeps: after a night's sleep with the tab in front the overdue timer fires once, and that is one run.
 *
 * Several changes while hidden make one run at the return, not one each. A tab that is switched to and fro does not
 * read more often than once per `every`. Calls a player's action starts (prepareSpend → refreshAccounting, the
 * refresh after a purchase) do not pass here — they always run, whatever the tab's visibility.
 *
 * `every: null` = no time tick, only changes (Gemeindebau, Stiftung).
 */
export type PollReason = "change" | "time";

export type VisiblePollOptions = {
  every: number | null;
  onDue: (reason: PollReason) => void;
  /** Wall clock (rule 6). */
  now?: () => number;
  setTimer?: (run: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
};

export type VisiblePollState = {
  enabled: boolean;
  visible: boolean;
  /** What the data depends on; compared entry by entry with Object.is. */
  key: readonly unknown[];
};

export const sameKey = (a: readonly unknown[], b: readonly unknown[]): boolean =>
  a.length === b.length && a.every((v, i) => Object.is(v, b[i]));

export class VisiblePoll {
  private readonly now: () => number;
  private readonly setTimer: (run: () => void, ms: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;
  private working = false;
  private key: readonly unknown[] = [];
  /** the key and the instant of the last run; null = no run that still counts */
  private ran: { key: readonly unknown[]; at: number } | null = null;
  private timer: unknown = null;
  private armed = false;
  private stopped = false;

  constructor(private readonly o: VisiblePollOptions) {
    this.now = o.now ?? (() => Date.now());
    this.setTimer = o.setTimer ?? ((run, ms) => setTimeout(run, ms));
    this.clearTimer = o.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
  }

  /** The current state — called on every change of enabled, visibility or key. */
  set(s: VisiblePollState): void {
    if (this.stopped) return;
    this.key = s.key;
    if (!s.enabled) {
      this.disarm();
      this.working = false;
      this.ran = null; // rule 5
      return;
    }
    if (!s.visible) {
      this.disarm();
      this.working = false; // rule 4: `ran` stays
      return;
    }
    this.working = true;
    this.look();
  }

  dispose(): void {
    this.stopped = true;
    this.working = false;
    this.disarm();
  }

  /** For the tests: 0 or 1 — there is never more than one timer. */
  get timers(): number {
    return this.armed ? 1 : 0;
  }
  /** For the tests: the instant of the last run that still counts. */
  get lastRun(): number | null {
    return this.ran?.at ?? null;
  }

  private disarm(): void {
    if (this.armed) this.clearTimer(this.timer);
    this.timer = null;
    this.armed = false;
  }

  private arm(ms: number): void {
    this.disarm();
    this.armed = true;
    this.timer = this.setTimer(() => {
      this.timer = null;
      this.armed = false;
      if (this.stopped || !this.working) return;
      this.run("time");
    }, ms);
  }

  /** Rule 2. */
  private look(): void {
    if (this.ran === null || !sameKey(this.ran.key, this.key)) return this.run("change");
    if (this.o.every === null) return this.disarm();
    const rest = this.o.every - (this.now() - this.ran.at);
    if (rest <= 0) return this.run("time");
    this.arm(rest);
  }

  private run(reason: PollReason): void {
    this.ran = { key: this.key, at: this.now() };
    // the timer first: a callback that throws must not leave a visible tab without its next tick
    if (this.o.every !== null) this.arm(this.o.every);
    else this.disarm();
    this.o.onDue(reason);
  }
}
