// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Parchment } from "./Parchment";
import { closeTopEscapeLayer, escapeFromField, escapeLayerCount } from "@/components/escape-layers";

// F7 as seen in the browser: the rename dialog did not close on Escape while its text field had the focus.
beforeAll(() => {
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class {
    observe() {}
    disconnect() {}
    unobserve() {}
  };
});
afterEach(cleanup);

describe("a mounted Parchment takes Escape", () => {
  it("closes from inside its own text field; unmounting frees the key again", () => {
    const later = vi.fn();
    const ui = render(
      <Parchment title="Ortsnamen ändern" later="Abbrechen" onLater={later}>
        <input aria-label="name" />
      </Parchment>,
    );
    const field = ui.getByLabelText("name");
    field.focus();
    const ev = new KeyboardEvent("keydown", { key: "Escape", bubbles: true });
    field.dispatchEvent(ev);
    // what Game.tsx's listener does with that event
    expect(escapeFromField(ev)).toBe(true);
    expect(closeTopEscapeLayer()).toBe(true);
    expect(later).toHaveBeenCalledTimes(1);
    ui.unmount();
    expect(escapeLayerCount()).toBe(0);
  });

  it("two parchments: the one opened last closes, the first stays", () => {
    const below = vi.fn(),
      above = vi.fn();
    render(
      <>
        <Parchment title="Einladen" later="x" onLater={below}>
          a
        </Parchment>
        <Parchment title="Bestätigen" later="x" onLater={above}>
          b
        </Parchment>
      </>,
    );
    expect(closeTopEscapeLayer()).toBe(true);
    expect(above).toHaveBeenCalledTimes(1);
    expect(below).not.toHaveBeenCalled();
  });

  it("always calls the newest close function, not the one from the first render", () => {
    const first = vi.fn(),
      second = vi.fn();
    const ui = render(
      <Parchment title="t" later="x" onLater={first}>
        a
      </Parchment>,
    );
    ui.rerender(
      <Parchment title="t" later="x" onLater={second}>
        a
      </Parchment>,
    );
    closeTopEscapeLayer();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
