/**
 * Keeps the map's realtime channel alive and says when a re-read of the map is due (M3).
 *
 * Behaviour of @supabase/realtime-js 2.118.0 (pinned; run against the real client in realtime-2118.test.ts):
 *  - SUBSCRIBED is reported once per successful join — the first join of the page view and every join after a
 *    connection loss. Events between a loss and the next join are NOT replayed.
 *  - CHANNEL_ERROR and TIMED_OUT may come several times in a row; the library keeps trying by itself and reports
 *    SUBSCRIBED again when it got through. Nothing has to be done for them.
 *  - CLOSED ends a channel for good: the library drops it from its list and never joins it again. Without a new
 *    channel no event would arrive until the next page view.
 *
 * Rules here:
 *  - the first SUBSCRIBED of the first channel is the start of the page view: nothing to do;
 *  - every later SUBSCRIBED — a rejoin, or the first join of a rebuilt channel — calls onReconnect (the caller re-reads
 *    the map, whatever its thresholds say);
 *  - a CLOSED that this object did not cause rebuilds the channel after a growing pause (REBUILD_FIRST_MS, doubled up
 *    to REBUILD_MAX_MS; back to the first pause once a channel has joined);
 *  - stop() removes the channel; whatever that channel reports afterwards is ignored.
 * Every channel is built under its own generation number and reports with it: a late callback of an old channel can
 * neither start a rebuild nor a reload. There is never more than one rebuild timer and never more than one channel.
 */
export const REBUILD_FIRST_MS = 5_000;
export const REBUILD_MAX_MS = 60_000;

export type ChannelStatus = "SUBSCRIBED" | "TIMED_OUT" | "CLOSED" | "CHANNEL_ERROR" | (string & {});

export type SuperviseOptions<C> = {
  /** Builds a NEW channel with all its handlers and subscribes it, reporting the join status to `onStatus`. */
  open: (onStatus: (status: ChannelStatus, err?: unknown) => void) => C;
  /** Removes a channel from the client (supabase.removeChannel). May return a promise; failures are ignored. */
  close: (channel: C) => unknown;
  /** Realtime joined again after the first join of this page view: events in between were not delivered. */
  onReconnect: () => void;
  /** For a console note and the tests. */
  onStatus?: (status: ChannelStatus, generation: number, err?: unknown) => void;
};

export type ChannelSupervisor = {
  stop: () => void;
  /** For the tests: the generation of the live channel and whether a rebuild is waiting. */
  readonly generation: number;
  readonly rebuildPending: boolean;
};

export function superviseChannel<C>(o: SuperviseOptions<C>): ChannelSupervisor {
  let generation = 0;
  let channel: C | null = null;
  let joined = false; // the first SUBSCRIBED of the first channel has been seen
  let stopped = false;
  let pause = REBUILD_FIRST_MS;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const drop = (c: C | null) => {
    if (c === null) return;
    try {
      const r = o.close(c);
      if (r && typeof (r as Promise<unknown>).catch === "function")
        (r as Promise<unknown>).catch(() => {});
    } catch {
      /* a channel that is already gone needs no removal */
    }
  };

  const rebuildLater = () => {
    if (stopped || timer !== null) return;
    const wait = pause;
    pause = Math.min(pause * 2, REBUILD_MAX_MS);
    timer = setTimeout(() => {
      timer = null;
      if (!stopped) build();
    }, wait);
  };

  const build = () => {
    const mine = ++generation;
    const old = channel;
    channel = null;
    drop(old); // the closed channel leaves the client's list before the new one is made
    const onStatus = (status: ChannelStatus, err?: unknown) => {
      if (stopped || mine !== generation) return; // a late word from an old channel
      o.onStatus?.(status, mine, err);
      if (status === "SUBSCRIBED") {
        pause = REBUILD_FIRST_MS;
        const first = !joined && mine === 1;
        joined = true;
        if (!first) o.onReconnect();
      } else if (status === "CLOSED") {
        generation++; // this channel is over: nothing it still says counts
        rebuildLater();
      }
      // CHANNEL_ERROR, TIMED_OUT: the library retries by itself and reports SUBSCRIBED when it got through
    };
    try {
      channel = o.open(onStatus);
    } catch (err) {
      if (mine === generation) {
        o.onStatus?.("CLOSED", mine, err);
        generation++;
        rebuildLater();
      }
    }
  };

  build();

  return {
    stop: () => {
      if (stopped) return;
      stopped = true; // before the removal: the CLOSED it causes is our own
      if (timer !== null) clearTimeout(timer);
      timer = null;
      const c = channel;
      channel = null;
      drop(c);
    },
    get generation() {
      return generation;
    },
    get rebuildPending() {
      return timer !== null;
    },
  };
}
