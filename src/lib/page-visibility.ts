/**
 * Whether the tab is visible — the one place every automatic read asks (M1, docs/hintergrund-polling-m1.md).
 *
 * `document.visibilityState` is the truth; the browser reports a change with `visibilitychange`. `pageshow` (a page
 * restored from the back-forward cache) and a window `focus` only make the subscribers look again, so a change the
 * browser did not report cannot leave a visible tab silent for good. The store keeps no copy of the state: a subscriber
 * reads `pageVisible()` itself (usePageVisible → useSyncExternalStore compares the value, so a focus click into a
 * window that was visible all along re-renders nothing and starts nothing).
 *
 * The listeners are attached once, with the first subscriber, and stay for the life of the page (like audio.ts).
 */
type Listener = () => void;

const listeners = new Set<Listener>();
let wired = false;

/** True when the tab is visible — and wherever there is no document (server render, plain node). */
export const pageVisible = (): boolean =>
  typeof document === "undefined" || document.visibilityState === "visible";

/** Tells every subscriber to read the state again. */
function look(): void {
  for (const l of [...listeners]) l();
}

function wire(): void {
  if (wired || typeof document === "undefined" || typeof window === "undefined") return;
  wired = true;
  document.addEventListener("visibilitychange", look);
  window.addEventListener("pageshow", look);
  window.addEventListener("focus", look);
}

/** Calls `listener` whenever the tab turns visible or hidden; returns the unsubscribe. */
export function onPageVisibility(listener: Listener): () => void {
  wire();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** For the tests: how many subscribers there are. */
export const pageVisibilityListeners = (): number => listeners.size;
