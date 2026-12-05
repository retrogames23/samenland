import { useEffect, useRef } from "react";

// Escape rule of the game (UI analysis round 2, F7):
//  1. Escape closes exactly ONE thing per press: the topmost open window.
//  2. Windows register here while they are open (every Parchment, the account dialogs, tavern, Stube). "Topmost" is
//     what the player sees on top: the higher stacking level first (z-50 windows lie over z-40 ones whenever they
//     opened), within a level the one opened last. So a dialog opened from another closes first; the one below stays.
//  3. Only when no registered window is open, Game.tsx goes on with its own order (roll, settings, drawer, placement,
//     mode, stroll).
//  4. Escape also works while a text field, select or textarea has the focus.
//  5. A press that something else already used closes nothing here: a field that handled the key itself
//     (preventDefault / stopPropagation, e.g. cancelling an edit in the tavern), an open popover (crest, wedding ring:
//     Radix closes it and calls preventDefault), an input method that is composing.
//  6. One press is one keydown event: whoever handles it first marks the event, every later caller for the same event
//     closes nothing more — whatever the order of the listeners (the Stube still has a listener of its own).
type Layer = { close: () => void; level: number };
const layers: Layer[] = [];
const used = new WeakSet<object>();

/** Stacking levels as in the markup: Parchment and tavern z-40, account dialogs and Stube z-50. */
export const ESC_LEVEL = { window: 40, over: 50 } as const;

/** Register an open window; returns the function that removes it again (calling it twice is harmless). */
export function pushEscapeLayer(close: () => void, level: number = ESC_LEVEL.window): () => void {
  const layer: Layer = { close, level };
  layers.push(layer);
  return () => {
    const i = layers.indexOf(layer);
    if (i >= 0) layers.splice(i, 1);
  };
}

const topLayer = () => {
  let top: Layer | undefined;
  for (const l of layers) if (!top || l.level >= top.level) top = l;
  return top;
};

/** Close the topmost registered window. False when none is open. With the key event: at most once per event —
 *  a second call for the same event closes nothing and answers true ("already handled"). */
export function closeTopEscapeLayer(event?: object): boolean {
  if (event && used.has(event)) return true;
  const top = topLayer();
  if (!top) return false;
  if (event) used.add(event);
  top.close();
  return true;
}

export const escapeLayerCount = () => layers.length;

/** Was this Escape already used by something else (rule 5)? */
export const escapeConsumed = (e: { isComposing?: boolean; defaultPrevented?: boolean }) =>
  !!e.isComposing || !!e.defaultPrevented;

/** May an Escape pressed inside a form field close a window? */
export const escapeFromField = (e: {
  key: string;
  isComposing?: boolean;
  defaultPrevented?: boolean;
}) => e.key === "Escape" && !escapeConsumed(e);

/** For a window that still has an Escape listener of its own and calls its close function from it (Stube):
 *  when the call comes from an Escape keydown, the common rule decides; any other call (the X, a tap) just closes. */
export function closeViaRule(event: unknown, close: () => void) {
  const e = event as
    | { type?: string; key?: string; isComposing?: boolean; defaultPrevented?: boolean }
    | null
    | undefined;
  if (e && e.type === "keydown" && e.key === "Escape") {
    if (!escapeConsumed(e)) closeTopEscapeLayer(e);
    return;
  }
  close();
}

/** A mounted window that Escape closes. Always calls the newest `close`. Safe under React Strict Mode: the effect
 *  registers, its cleanup removes exactly that registration, the second run registers once again. */
export function useEscapeLayer(close: () => void, level: number = ESC_LEVEL.window) {
  const ref = useRef(close);
  ref.current = close;
  useEffect(() => pushEscapeLayer(() => ref.current(), level), [level]);
}
