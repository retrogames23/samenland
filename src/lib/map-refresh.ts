/**
 * When the loaded map is read again without a new page view (M3).
 *
 * Game.tsx used to re-read the map's population inputs on every `visibilitychange`, `pageshow` and `focus` — also on a
 * plain click back into a window that had never been hidden — and never when the realtime connection had dropped
 * while the tab stayed in front. Every such re-read replaces the lists and starts the follow-up reads behind them.
 * Now one place decides, from five occasions:
 *
 *   hidden     the tab was hidden for more than HIDDEN_RELOAD_MS and is visible again
 *   bfcache    the page came back from the back-forward cache (`pageshow` with `persisted`)
 *   focus      a plain window focus, and the last good load is older than FOCUS_RELOAD_MS
 *   sleep      the watch tick arrived more than WAKE_LATE_MS late although the tab was visible (the computer slept)
 *   reconnect  realtime joined again (events in between are not replayed) — always, whatever the thresholds say
 *
 * Every occasion notes the instant from which the map must have been read (`need`). One load at a time:
 *  - a load in flight that began at or after that instant covers it — several events of the same moment make one load;
 *  - a load that began before it does not cover it: exactly one more load follows when it has ended, so a reconnect
 *    reported during a load is never lost;
 *  - nothing is read for a hidden tab; the need stays and is served when the tab is visible again;
 *  - a failed load keeps the need: it is tried again after RETRY_MS by the watch tick or with the next occasion, so
 *    throttling can never leave the map stale for good.
 * Map loads started elsewhere (loadRealm) report themselves with begin()/end(), so they count as loads here too.
 */
export const HIDDEN_RELOAD_MS = 30_000;
export const FOCUS_RELOAD_MS = 10 * 60_000;
/** The watch tick: finds a computer that slept with the tab in front, and serves a need that could not be served yet. */
export const WATCH_TICK_MS = 15_000;
export const WAKE_LATE_MS = 30_000;
export const RETRY_MS = 30_000;

export type MapRefreshReason = "hidden" | "bfcache" | "focus" | "sleep" | "reconnect";

export type MapRefreshDeps = {
  /** Re-reads the map; resolves true when the fresh rows were applied. Must never reject for an ordinary failure. */
  load: () => Promise<boolean>;
  /** A map is loaded (there is something to re-read). */
  ready: () => boolean;
  /** Another read holds the load gate right now (a partial refresh): wait for the next tick. */
  busy: () => boolean;
  visible: () => boolean;
  /** Wall clock; it must keep running while the computer sleeps (Date.now does, performance.now need not). */
  now?: () => number;
  /** Told about every load this object starts, for the tests and a console note. */
  onLoad?: (reason: MapRefreshReason) => void;
};

export class MapRefresher {
  private readonly now: () => number;
  /** the instant from which the map must have been read; null = nothing is owed */
  private need: number | null = null;
  private reason: MapRefreshReason = "hidden";
  /** start instants of the loads in flight (this object's and reported map loads) */
  private running: number[] = [];
  private lastOk: number | null = null;
  private hiddenAt: number | null;
  private lastTick: number;
  private failedAt: number | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private stopped = false;

  constructor(private readonly d: MapRefreshDeps) {
    this.now = d.now ?? (() => Date.now());
    const t = this.now();
    this.hiddenAt = d.visible() ? null : t; // opened in a background tab: hidden from the start
    this.lastTick = t;
  }

  /** Starts the watch tick. */
  start(): this {
    if (!this.timer && !this.stopped) this.timer = setInterval(() => this.tick(), WATCH_TICK_MS);
    return this;
  }
  dispose(): void {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** A map load starts (loadRealm, or a re-read of this object). Returns its start instant for end(). */
  begin(): number {
    const s = this.now();
    this.running.push(s);
    return s;
  }
  /** That load ended; `ok` = its rows were applied. A good load covers every occasion up to its start. */
  end(start: number, ok: boolean): void {
    const i = this.running.indexOf(start);
    if (i >= 0) this.running.splice(i, 1);
    if (ok) {
      this.lastOk = this.now();
      this.failedAt = null;
      if (this.need !== null && this.need <= start) this.need = null;
    }
    this.pump();
  }

  /** `visibilitychange` to hidden. */
  hidden(): void {
    if (this.hiddenAt === null) this.hiddenAt = this.now();
  }
  /** `visibilitychange` to visible. */
  shown(): void {
    const t = this.now(),
      since = this.hiddenAt;
    this.hiddenAt = null;
    this.lastTick = t; // timers are throttled while hidden: a late tick after that is no sleep
    if (since !== null && t - since > HIDDEN_RELOAD_MS) this.want(t, "hidden");
    else this.pump(); // something noted while hidden (a reconnect) is served now
  }
  /** `pageshow`: only a page restored from the back-forward cache is an occasion — a first page view is not. */
  pageShown(persisted: boolean): void {
    if (!persisted) return this.pump();
    const t = this.now();
    this.hiddenAt = null;
    this.lastTick = t;
    this.want(t, "bfcache");
  }
  /** Window `focus` — also fired by every click back into a window that was never hidden. */
  focused(): void {
    const t = this.now();
    if (this.lastOk !== null && t - this.lastOk > FOCUS_RELOAD_MS) this.want(t, "focus");
    else this.pump();
  }
  /** Realtime joined again after its first join of this page view: events in between were not delivered. */
  reconnected(): void {
    this.want(this.now(), "reconnect");
  }
  /** The watch tick (public for the tests). */
  tick(): void {
    const t = this.now(),
      late = t - this.lastTick - WATCH_TICK_MS;
    this.lastTick = t;
    if (!this.d.visible()) return; // hidden tabs are throttled: lateness means nothing there
    if (late > WAKE_LATE_MS) this.want(t, "sleep");
    else this.pump();
  }

  /** For the tests: is a re-read owed, and since when was the last good load. */
  get owed(): boolean {
    return this.need !== null;
  }
  get lastGoodLoad(): number | null {
    return this.lastOk;
  }

  private want(at: number, reason: MapRefreshReason): void {
    if (this.need === null || at >= this.need) this.reason = reason;
    this.need = this.need === null ? at : Math.max(this.need, at);
    this.pump();
  }

  private pump(): void {
    if (this.stopped || this.need === null) return;
    if (!this.d.visible()) return;
    // a load in flight either covers the need (it began at or after it — end() clears it) or is followed by one more
    if (this.running.length) return;
    if (!this.d.ready() || this.d.busy()) return;
    const t = this.now();
    if (this.failedAt !== null && t - this.failedAt < RETRY_MS) return;
    const start = this.begin();
    this.d.onLoad?.(this.reason);
    const done = (ok: boolean) => {
      if (!ok) this.failedAt = this.now();
      this.end(start, ok);
    };
    this.d.load().then(done, () => done(false));
  }
}

export type WakeWiring = {
  /** What every wake-up does whatever the thresholds say: token refresh, time sync, session check. */
  wake: () => void;
  /** The tab is not visible: stop the token refresh. */
  rest: () => void;
  refresher: Pick<MapRefresher, "hidden" | "shown" | "pageShown" | "focused">;
  doc?: Document;
  win?: Window;
};

/**
 * The three browser events of Game.tsx. `wake` and `rest` run exactly as before on every one of them; only the
 * question "read the map again?" goes to the refresher, each event with its own rule. Returns the cleanup.
 */
export function wireWake(o: WakeWiring): () => void {
  const doc = o.doc ?? document,
    win = o.win ?? window;
  const visible = () => doc.visibilityState === "visible";
  const on = (occasion: () => void) => () => {
    if (visible()) {
      o.wake();
      occasion();
    } else o.rest();
  };
  const onVisibility = () => {
    if (visible()) {
      o.wake();
      o.refresher.shown();
    } else {
      o.rest();
      o.refresher.hidden();
    }
  };
  const onPageShow = (e: Event) =>
    on(() => o.refresher.pageShown((e as PageTransitionEvent).persisted === true))();
  const onFocus = on(() => o.refresher.focused());
  doc.addEventListener("visibilitychange", onVisibility);
  win.addEventListener("pageshow", onPageShow);
  win.addEventListener("focus", onFocus);
  return () => {
    doc.removeEventListener("visibilitychange", onVisibility);
    win.removeEventListener("pageshow", onPageShow);
    win.removeEventListener("focus", onFocus);
  };
}
