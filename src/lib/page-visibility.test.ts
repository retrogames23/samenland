// @vitest-environment jsdom
// M1: der gemeinsame Sichtbarkeitsspeicher (page-visibility.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onPageVisibility, pageVisible, pageVisibilityListeners } from "./page-visibility";

let visibility: DocumentVisibilityState = "visible";
beforeEach(() => {
  visibility = "visible";
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
});
afterEach(() => {
  expect(pageVisibilityListeners()).toBe(0); // every test unsubscribes what it subscribed
});

describe("pageVisible", () => {
  it("folgt document.visibilityState; alles außer „visible“ gilt als verborgen", () => {
    expect(pageVisible()).toBe(true);
    visibility = "hidden";
    expect(pageVisible()).toBe(false);
    visibility = "prerender" as DocumentVisibilityState;
    expect(pageVisible()).toBe(false);
  });
});

describe("onPageVisibility", () => {
  it("meldet visibilitychange, pageshow und focus; nach dem Abmelden nichts mehr", () => {
    const seen: boolean[] = [];
    const off = onPageVisibility(() => seen.push(pageVisible()));
    visibility = "hidden";
    document.dispatchEvent(new Event("visibilitychange"));
    visibility = "visible";
    document.dispatchEvent(new Event("visibilitychange"));
    expect(seen).toEqual([false, true]);
    // a change the browser did not report with visibilitychange is found at the next pageshow or focus
    visibility = "hidden";
    window.dispatchEvent(new Event("pageshow"));
    visibility = "visible";
    window.dispatchEvent(new Event("focus"));
    expect(seen).toEqual([false, true, false, true]);
    off();
    visibility = "hidden";
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
    expect(seen).toHaveLength(4);
  });

  it("hängt seine drei Listener genau einmal an, gleich wie viele sich anmelden", () => {
    const docAdd = vi.spyOn(document, "addEventListener"),
      winAdd = vi.spyOn(window, "addEventListener");
    const offs = Array.from({ length: 5 }, () => onPageVisibility(() => {}));
    expect(pageVisibilityListeners()).toBe(5);
    // the listeners were attached with the first subscriber of this file (the test above): none is added now
    expect(docAdd.mock.calls.filter(([t]) => t === "visibilitychange")).toHaveLength(0);
    expect(winAdd.mock.calls.filter(([t]) => t === "pageshow" || t === "focus")).toHaveLength(0);
    let n = 0;
    const off = onPageVisibility(() => n++);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(n).toBe(1); // one event, one call per subscriber
    off();
    offs.forEach((f) => f());
    docAdd.mockRestore();
    winAdd.mockRestore();
  });

  it("ein Listener, der sich beim Aufruf abmeldet, stört die übrigen nicht", () => {
    const calls: string[] = [];
    const offA = onPageVisibility(() => {
      calls.push("a");
      offA();
    });
    const offB = onPageVisibility(() => calls.push("b"));
    document.dispatchEvent(new Event("visibilitychange"));
    document.dispatchEvent(new Event("visibilitychange"));
    expect(calls).toEqual(["a", "b", "b"]);
    offB();
  });
});
