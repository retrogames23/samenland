// @vitest-environment jsdom
import { StrictMode, useState } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Parchment } from "@/components/hud/Parchment";
import { CharacterBadge } from "@/components/hud/CharacterBadge";
import { JoyRing } from "@/components/hud/JoyRing";
import { closeTopEscapeLayer, escapeConsumed, escapeLayerCount } from "@/components/escape-layers";

// Second check of the Escape rule (5.12.2026): Strict Mode, unmounting, the two popovers of the top bar, a field with
// its own Escape handling — always with the question "does exactly one thing close per press?".
// `gameListener` is what Game.tsx's window listener does with an Escape (see escape-layers.test.ts for the wiring).
const gameListener = (e: KeyboardEvent) => {
  if (e.key !== "Escape" || escapeConsumed(e)) return;
  closeTopEscapeLayer(e);
};
const pressEscape = (target: Element | null = document.activeElement) =>
  act(() => {
    (target ?? document.body).dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );
  });

beforeAll(() => {
  const g = globalThis as { ResizeObserver?: unknown };
  g.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
    unobserve() {}
  };
  window.addEventListener("keydown", gameListener);
  return () => window.removeEventListener("keydown", gameListener);
});
afterEach(cleanup);

describe("React Strict Mode and unmounting", () => {
  it("Strict Mode runs every effect twice: still one registration per window, and one close per press", async () => {
    const later = vi.fn();
    const ui = render(
      <StrictMode>
        <Parchment title="Vorratskammer" later="Schließen" onLater={later}>
          x
        </Parchment>
      </StrictMode>,
    );
    expect(escapeLayerCount()).toBe(1);
    await pressEscape();
    expect(later).toHaveBeenCalledTimes(1);
    ui.unmount();
    expect(escapeLayerCount()).toBe(0);
  });

  it("opening and closing a window many times leaves nothing behind", async () => {
    function Host() {
      const [open, setOpen] = useState(true);
      return (
        <>
          <button onClick={() => setOpen((v) => !v)}>toggle</button>
          {open && (
            <Parchment title="t" later="x" onLater={() => setOpen(false)}>
              x
            </Parchment>
          )}
        </>
      );
    }
    render(
      <StrictMode>
        <Host />
      </StrictMode>,
    );
    for (let i = 0; i < 25; i++) {
      expect(escapeLayerCount()).toBe(1);
      await pressEscape(); // closes through the rule → unmount
      expect(escapeLayerCount()).toBe(0);
      fireEvent.click(screen.getByText("toggle")); // open again
    }
    fireEvent.click(screen.getByText("toggle")); // close by the button instead of Escape
    expect(escapeLayerCount()).toBe(0);
    await pressEscape(); // nothing registered: nothing happens, no error
  });

  it("two windows, the upper one unmounts by Escape: the next press reaches the lower one, not a stale entry", async () => {
    const lower = vi.fn();
    function Host() {
      const [upper, setUpper] = useState(true);
      return (
        <>
          <Parchment title="unten" later="x" onLater={lower}>
            x
          </Parchment>
          {upper && (
            <Parchment title="oben" later="x" onLater={() => setUpper(false)}>
              x
            </Parchment>
          )}
        </>
      );
    }
    render(<Host />);
    await pressEscape();
    expect(lower).not.toHaveBeenCalled();
    expect(escapeLayerCount()).toBe(1);
    await pressEscape();
    expect(lower).toHaveBeenCalledTimes(1);
  });
});

describe("crest popover and wedding ring (Radix popovers) with a window open", () => {
  it("crest popover: the first Escape closes only the popover, the second the window", async () => {
    const later = vi.fn();
    render(
      <>
        <CharacterBadge seed={{ x: 3, y: 4 }} lang="de" />
        <Parchment title="Chronik" later="x" onLater={later}>
          x
        </Parchment>
      </>,
    );
    const trigger = screen
      .getAllByRole("button")
      .find((b) => b.getAttribute("aria-haspopup") === "dialog")!;
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    await pressEscape();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(later).not.toHaveBeenCalled();
    await pressEscape();
    expect(later).toHaveBeenCalledTimes(1);
  });

  it("wedding ring: the same", async () => {
    const later = vi.fn();
    render(
      <>
        <JoyRing title="Hochzeitsfreude" text="Niemand wird krank." lang="de" />
        <Parchment title="Chronik" later="x" onLater={later}>
          x
        </Parchment>
      </>,
    );
    const trigger = screen.getByLabelText("Hochzeitsfreude");
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    await pressEscape();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(later).not.toHaveBeenCalled();
    await pressEscape();
    expect(later).toHaveBeenCalledTimes(1);
  });

  it("popover closed: Escape goes straight to the window", async () => {
    const later = vi.fn();
    render(
      <>
        <CharacterBadge seed={{ x: 3, y: 4 }} lang="de" />
        <Parchment title="Chronik" later="x" onLater={later}>
          x
        </Parchment>
      </>,
    );
    await pressEscape();
    expect(later).toHaveBeenCalledTimes(1);
  });
});

describe("a field with its own Escape handling (tavern: cancel an edit) inside an open window", () => {
  function Field({ onCancel, editing }: { onCancel: () => void; editing: boolean }) {
    // the handler of Tavern.tsx, word for word
    return (
      <textarea
        aria-label="msg"
        onKeyDown={(e) => {
          if (e.key === "Escape" && editing) {
            e.preventDefault();
            e.stopPropagation();
            onCancel();
            return;
          }
        }}
      />
    );
  }
  it("while editing: Escape cancels the edit and the window stays open", async () => {
    const cancel = vi.fn(),
      closeTavern = vi.fn();
    render(
      <Parchment title="Taverne" later="x" onLater={closeTavern}>
        <Field editing onCancel={cancel} />
      </Parchment>,
    );
    const field = screen.getByLabelText("msg");
    field.focus();
    await pressEscape(field);
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(closeTavern).not.toHaveBeenCalled();
  });
  it("not editing: Escape from the same field closes the window, once", async () => {
    const cancel = vi.fn(),
      closeTavern = vi.fn();
    render(
      <Parchment title="Taverne" later="x" onLater={closeTavern}>
        <Field editing={false} onCancel={cancel} />
      </Parchment>,
    );
    const field = screen.getByLabelText("msg");
    field.focus();
    await pressEscape(field);
    expect(cancel).not.toHaveBeenCalled();
    expect(closeTavern).toHaveBeenCalledTimes(1);
  });
});
