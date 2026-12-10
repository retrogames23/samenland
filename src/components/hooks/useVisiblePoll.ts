import { useEffect, useRef, useSyncExternalStore } from "react";
import { onPageVisibility, pageVisible } from "@/lib/page-visibility";
import { VisiblePoll, type PollReason } from "@/lib/visible-poll";

/** Whether the tab is visible, from the one shared store (page-visibility.ts). */
export function usePageVisible(): boolean {
  return useSyncExternalStore(onPageVisibility, pageVisible, () => true);
}

/**
 * Automatic reads of the own village's data only while the tab is visible (M1). The rules are in visible-poll.ts:
 * a run at once when `key` changed since the last run, otherwise every `every` ms counted from the last run; no timer
 * and no call while the tab is hidden or the hook is disabled; one catch-up run when the tab is visible again.
 *
 * `key` must have the same length on every render (it is spread into an effect's dependencies). `onDue` may be a new
 * function on every render; the newest one is called.
 */
export function useVisiblePoll(o: {
  enabled: boolean;
  key: readonly unknown[];
  every: number | null;
  onDue: (reason: PollReason) => void;
}): void {
  const visible = usePageVisible();
  const onDue = useRef(o.onDue);
  onDue.current = o.onDue;
  const poll = useRef<VisiblePoll | null>(null);
  useEffect(() => {
    const p = new VisiblePoll({ every: o.every, onDue: (reason) => onDue.current(reason) });
    poll.current = p;
    return () => {
      p.dispose();
      if (poll.current === p) poll.current = null;
    };
  }, [o.every]);
  useEffect(() => {
    poll.current?.set({ enabled: o.enabled, visible, key: o.key });
    // the key's entries are the dependencies, not the array that holds them
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [o.enabled, visible, o.every, ...o.key]);
}
