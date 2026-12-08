// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { KnightFest } from "./KnightFest";
import { Parchment } from "./Parchment";
import { closeTopEscapeLayer, escapeLayerCount } from "@/components/escape-layers";

// Acceptance of 8.12.2026, F1: after the accolade scene the parchment was in the page but could not be seen. The accolade
// always happens during a stroll, and stroll mode hides every direct child of the game root without `data-walk`.
// One Escape then closed the parchment nobody had seen. These tests ask what a player can SEE, with the hiding rule
// taken from Game.tsx itself — not whether the element exists.
const game = readFileSync("src/components/Game.tsx", "utf8");
/** The stroll rule on the game root, as a selector for its direct children that are hidden. */
const hideRule = () => {
  const m = game.match(/\$\{walk \? "\[&>([^"]+)\]:hidden" : ""\}/);
  expect(m, "Game.tsx: the stroll rule on the root").not.toBeNull();
  return m![1]!; // *:not(canvas):not([data-walk])
};
/** Can the player see `el`? It and every ancestor up to the root must escape the stroll rule (direct children only). */
const seen = (root: HTMLElement, el: Element, strolling: boolean): boolean => {
  if (!root.contains(el)) return false;
  let top: Element = el;
  while (top.parentElement && top.parentElement !== root) top = top.parentElement;
  return !(strolling && top.matches(hideRule()));
};

beforeAll(() => {
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} disconnect() {} unobserve() {} };
});
afterEach(cleanup);

const show = (walk: boolean, female: boolean, onLater = vi.fn()) => {
  const ui = render(
    <div data-root>
      <canvas />
      <div data-hud>HUD</div>
      <KnightFest walk={walk} image={female ? "/accolade-f.webp" : "/accolade.webp"} title="Ritterschlag" later="Weiter zuschauen" onLater={onLater}>
        <p>{female ? "Erhebt Euch, Dame Probe!" : "Erhebt Euch, Ritter Probe!"}</p>
      </KnightFest>
    </div>,
  );
  const root = ui.container.querySelector("[data-root]") as HTMLElement;
  return { ui, root, onLater, fest: ui.getByTestId("knight-fest") };
};

describe("F1: the accolade parchment can be seen during the stroll", () => {
  it("the rule really hides what does not carry data-walk — the HUD, and the parchment as it was framed before", () => {
    expect(hideRule()).toBe("*:not(canvas):not([data-walk])");
    const ui = render(
      <div data-root>
        <canvas />
        <div data-hud>HUD</div>
        <div data-testid="old-frame" className="contents">
          <Parchment title="Ritterschlag" later="Weiter zuschauen" onLater={() => {}}><p>Text</p></Parchment>
        </div>
      </div>,
    );
    const root = ui.container.querySelector("[data-root]") as HTMLElement;
    expect(seen(root, root.querySelector("canvas")!, true)).toBe(true);
    expect(seen(root, root.querySelector("[data-hud]")!, true)).toBe(false);
    // the fault: present in the page, invisible during the stroll
    expect(ui.getByText("Text")).toBeTruthy();
    expect(seen(root, ui.getByText("Text"), true)).toBe(false);
    expect(seen(root, ui.getByText("Text"), false)).toBe(true);
  });

  for (const female of [false, true]) {
    const who = female ? "Schulzin" : "Schulze";
    it(`${who}: picture, title, text and the close cross are visible while the stroll goes on`, () => {
      const { ui, root } = show(true, female);
      const img = root.querySelector("img")!;
      expect(img.getAttribute("src")).toBe(female ? "/accolade-f.webp" : "/accolade.webp");
      for (const el of [img, ui.getByText("Ritterschlag"), ui.getByText(female ? "Erhebt Euch, Dame Probe!" : "Erhebt Euch, Ritter Probe!"), ui.getByLabelText("Weiter zuschauen")])
        expect(seen(root, el, true), el.outerHTML.slice(0, 60)).toBe(true);
      // the HUD beside it stays hidden: the stroll rule itself is untouched
      expect(seen(root, root.querySelector("[data-hud]")!, true)).toBe(false);
    });
    it(`${who}: outside a stroll it is the plain box it always was`, () => {
      const { ui, root, fest } = show(false, female);
      expect(fest.className).toBe("contents");
      expect(seen(root, ui.getByText("Ritterschlag"), false)).toBe(true);
    });
    it(`${who}: the cross closes it`, () => {
      const { ui, onLater } = show(true, female);
      fireEvent.click(ui.getByLabelText("Weiter zuschauen"));
      expect(onLater).toHaveBeenCalledTimes(1);
    });
    it(`${who}: Escape closes the parchment the player is looking at — one press, once`, () => {
      const { root, ui, onLater } = show(true, female);
      // what Escape is about to close is on the screen
      expect(seen(root, ui.getByText("Ritterschlag"), true)).toBe(true);
      const ev = new KeyboardEvent("keydown", { key: "Escape" });
      expect(closeTopEscapeLayer(ev)).toBe(true);
      expect(closeTopEscapeLayer(ev)).toBe(true); // the same press closes nothing more
      expect(onLater).toHaveBeenCalledTimes(1);
      ui.unmount();
      expect(escapeLayerCount()).toBe(0);
    });
  }

  it("during a stroll it lies above the stroll controls and the audience window (z-40 / z-50)", () => {
    const { fest } = show(true, false);
    expect(fest.hasAttribute("data-walk")).toBe(true);
    expect(fest.className).toBe("absolute inset-0 z-[60]");
    for (const z of [...game.matchAll(/<div data-walk [^>]*\bz-(\d+)\b/g)].map((m) => +m[1]!)) expect(z).toBeLessThan(60);
  });

  it("Game.tsx shows the accolade parchment through this frame, with the stroll state, for a mayor or a mayoress", () => {
    expect(game).toContain('<KnightFest walk={walk} image={ART[knightFest.female ? "accolade-f" : "accolade"]} title={K.title} later={t.fest.close} onLater={() => setKnightFest(null)}>');
    expect(game).not.toContain('<div data-testid="knight-fest"');
  });
});
