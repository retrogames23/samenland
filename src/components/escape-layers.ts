import { useEffect, useRef } from "react";

// Escape rule of the game (UI analysis round 2, F7):
//  1. Escape closes exactly ONE thing per press: the topmost open window.
//  2. Windows register here while they are mounted (Parchment, account dialogs, Stube); the one opened last is on top,
//     so a dialog opened from another dialog closes first and the one below stays.
//  3. Only when no registered window is open, Game.tsx goes on with its own order (tavern, roll, settings, drawer,
//     placement, mode, stroll).
//  4. Escape also works while a text field, select or textarea has the focus. Exceptions: the field used the key
//     itself (preventDefault / stopPropagation, e.g. cancelling an edit in the tavern) or an input method is composing.
type Layer = { close: () => void };
const layers: Layer[] = [];

/** Register an open window; returns the function that removes it again. */
export function pushEscapeLayer(close: () => void): () => void {
  const layer: Layer = { close };
  layers.push(layer);
  return () => {
    const i = layers.indexOf(layer);
    if (i >= 0) layers.splice(i, 1);
  };
}

/** Close the topmost registered window. False when none is open. */
export function closeTopEscapeLayer(): boolean {
  const top = layers[layers.length - 1];
  if (!top) return false;
  top.close();
  return true;
}

export const escapeLayerCount = () => layers.length;

/** May an Escape pressed inside a form field close a window? */
export const escapeFromField = (e: {
  key: string;
  isComposing?: boolean;
  defaultPrevented?: boolean;
}) => e.key === "Escape" && !e.isComposing && !e.defaultPrevented;

/** A mounted window that Escape closes. Always calls the newest `close`. */
export function useEscapeLayer(close: () => void) {
  const ref = useRef(close);
  ref.current = close;
  useEffect(() => pushEscapeLayer(() => ref.current()), []);
}
