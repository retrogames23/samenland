/**
 * One request at a time for a display read (resource overview, Stiftung overview), with two ways to ask:
 *
 *  - `must()`  — the data may have changed (a purchase, a booking, an action of the player). While a request runs, the
 *                call leads to exactly ONE follow-up run, so what changed meanwhile is read; every waiting caller gets
 *                that follow-up's answer.
 *  - `fresh()` — only time has passed (a card opens, the tab is visible again, a known instant is reached). A request
 *                that runs or is already waiting is shared; nothing extra is started.
 *
 * Two requests never run side by side, so an older, slower answer can never arrive after a newer one.
 * The treasury sync keeps its own gate (treasury-refresh.ts coalescedRefresh) — it has no `fresh` callers.
 */
export type RefreshGate<T> = {
  must: () => Promise<T>;
  fresh: () => Promise<T>;
  busy: () => boolean;
};

export function refreshGate<T>(run: () => Promise<T>): RefreshGate<T> {
  let current: Promise<T> | null = null,
    next: Promise<T> | null = null;
  const start = (): Promise<T> => {
    const p = run().finally(() => {
      if (current === p) current = null;
    });
    current = p;
    return p;
  };
  const must = (): Promise<T> => {
    if (!current) return start();
    if (!next)
      next = current
        .catch(() => undefined)
        .then(() => {
          next = null;
          return start();
        });
    return next;
  };
  const fresh = (): Promise<T> => next ?? current ?? start();
  return { must, fresh, busy: () => current !== null };
}
