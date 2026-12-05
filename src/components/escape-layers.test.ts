import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  pushEscapeLayer,
  closeTopEscapeLayer,
  escapeFromField,
  escapeLayerCount,
} from "./escape-layers";

// UI analysis round 2 (5.12.2026), F7: Escape did nothing while a text field had the focus, and about fifteen
// parchments were missing from the Escape order in Game.tsx. Rule and reasons: escape-layers.ts.
describe("Escape closes exactly the topmost window", () => {
  it("nested windows close one per press, the newest first; the one below stays", () => {
    const log: string[] = [];
    const offA = pushEscapeLayer(() => {
      log.push("settings dialog");
      offA();
    });
    const offB = pushEscapeLayer(() => {
      log.push("confirm dialog");
      offB();
    });
    expect(closeTopEscapeLayer()).toBe(true);
    expect(log).toEqual(["confirm dialog"]);
    expect(escapeLayerCount()).toBe(1);
    expect(closeTopEscapeLayer()).toBe(true);
    expect(log).toEqual(["confirm dialog", "settings dialog"]);
    expect(closeTopEscapeLayer()).toBe(false); // nothing registered: Game.tsx goes on with its own order
  });

  it("a window that went away by other means (button, tap beside it) no longer takes the key", () => {
    let closed = 0;
    const offA = pushEscapeLayer(() => {
      closed += 1;
    });
    const offB = pushEscapeLayer(() => {
      closed += 100;
    });
    offA(); // lower one unmounted first
    expect(closeTopEscapeLayer()).toBe(true);
    expect(closed).toBe(100);
    offB();
    offB(); // removing twice is harmless
    expect(escapeLayerCount()).toBe(0);
  });

  it("from inside a form field: Escape counts, every other key stays with the field", () => {
    expect(escapeFromField({ key: "Escape" })).toBe(true);
    expect(escapeFromField({ key: "a" })).toBe(false);
    expect(escapeFromField({ key: "Enter" })).toBe(false);
    // an input method is composing (Japanese, Chinese): Escape belongs to it
    expect(escapeFromField({ key: "Escape", isComposing: true })).toBe(false);
    // the field used the key itself (tavern: cancel an edit)
    expect(escapeFromField({ key: "Escape", defaultPrevented: true })).toBe(false);
  });
});

describe("the rule is wired in", () => {
  const game = readFileSync("src/components/Game.tsx", "utf8");
  it("the key listener lets Escape through from form fields and nothing else", () => {
    expect(game).toContain("if (typing(e) && !escapeFromField(e)) return;");
    expect(game).not.toContain("if (typing(e) || e.metaKey");
  });
  it("registered windows come first in the Escape order, before Game.tsx's own list", () => {
    const esc = game.slice(game.indexOf('if (k === "escape") {'));
    expect(esc.indexOf("if (closeTopEscapeLayer()) return;")).toBeGreaterThan(-1);
    expect(esc.indexOf("if (closeTopEscapeLayer()) return;")).toBeLessThan(
      esc.indexOf("if (labOpen)"),
    );
  });
  it("every Parchment and the account dialogs register; none keeps a second listener", () => {
    expect(readFileSync("src/components/hud/Parchment.tsx", "utf8")).toContain(
      "useEscapeLayer(onLater);",
    );
    const acct = readFileSync("src/components/dialogs/AccountDialogs.tsx", "utf8");
    expect(acct).toContain("useEscapeLayer(close);");
    expect(acct).not.toContain('addEventListener("keydown"');
  });
});
