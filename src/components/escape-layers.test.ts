import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  pushEscapeLayer,
  closeTopEscapeLayer,
  closeViaRule,
  escapeConsumed,
  escapeFromField,
  escapeLayerCount,
  ESC_LEVEL,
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

describe("what lies on top: stacking level first, then the one opened last", () => {
  it("a z-50 window closes before a z-40 one that opened later underneath it", () => {
    const log: string[] = [];
    const offStube = pushEscapeLayer(() => {
      log.push("Stube");
      offStube();
    }, ESC_LEVEL.over);
    const offFest = pushEscapeLayer(() => {
      log.push("Festpergament");
      offFest();
    }, ESC_LEVEL.window);
    closeTopEscapeLayer();
    closeTopEscapeLayer();
    expect(log).toEqual(["Stube", "Festpergament"]);
    expect(escapeLayerCount()).toBe(0);
  });
  it("within one level the newest wins", () => {
    const log: string[] = [];
    const a = pushEscapeLayer(() => {
      log.push("Taverne");
      a();
    });
    const b = pushEscapeLayer(() => {
      log.push("Brief");
      b();
    });
    closeTopEscapeLayer();
    expect(log).toEqual(["Brief"]);
    a();
  });
});

describe("exactly one window per key press", () => {
  const esc = (over: object = {}) => ({ type: "keydown", key: "Escape", ...over });
  it("the same key event closes only once, however many listeners ask", () => {
    let closed = 0;
    const a = pushEscapeLayer(() => {
      closed++;
      a();
    });
    const b = pushEscapeLayer(() => {
      closed++;
      b();
    });
    const press = esc();
    expect(closeTopEscapeLayer(press)).toBe(true);
    expect(closeTopEscapeLayer(press)).toBe(true); // "already handled", nothing more closes
    expect(closeTopEscapeLayer(press)).toBe(true);
    expect(closed).toBe(1);
    expect(escapeLayerCount()).toBe(1);
    expect(closeTopEscapeLayer(esc())).toBe(true); // the next press closes the next window
    expect(closed).toBe(2);
  });
  it("Stube with its own listener, the listener runs FIRST: only the top window closes, Game.tsx then closes nothing", () => {
    const log: string[] = [];
    const offStube = pushEscapeLayer(() => {
      log.push("Stube");
      offStube();
    }, ESC_LEVEL.over);
    const offBelow = pushEscapeLayer(() => {
      log.push("Pergament darunter");
      offBelow();
    });
    const press = esc();
    closeViaRule(press, () => log.push("Stube direkt")); // Stube.tsx: if (e.key === "Escape") onClose()
    expect(closeTopEscapeLayer(press)).toBe(true); // Game.tsx afterwards
    expect(log).toEqual(["Stube"]);
    offBelow();
  });
  it("Stube with its own listener, Game.tsx runs FIRST: same result", () => {
    const log: string[] = [];
    const offStube = pushEscapeLayer(() => {
      log.push("Stube");
      offStube();
    }, ESC_LEVEL.over);
    const press = esc();
    expect(closeTopEscapeLayer(press)).toBe(true);
    closeViaRule(press, () => log.push("Stube direkt"));
    expect(log).toEqual(["Stube"]);
  });
  it("an account dialog over the Stube: the Stube's listener closes the dialog, not the Stube", () => {
    const log: string[] = [];
    const offStube = pushEscapeLayer(() => {
      log.push("Stube");
      offStube();
    }, ESC_LEVEL.over);
    const offAcct = pushEscapeLayer(() => {
      log.push("Passwort ändern");
      offAcct();
    }, ESC_LEVEL.over);
    closeViaRule(esc(), () => log.push("Stube direkt"));
    expect(log).toEqual(["Passwort ändern"]);
    offStube();
  });
  it("the X and a tap beside the Stube close it directly; a used Escape closes nothing", () => {
    const log: string[] = [];
    const off = pushEscapeLayer(() => log.push("über Regel"), ESC_LEVEL.over);
    closeViaRule({ type: "click" }, () => log.push("direkt"));
    closeViaRule(undefined, () => log.push("direkt")); // no current event known: behave as before
    closeViaRule(esc({ defaultPrevented: true }), () => log.push("direkt"));
    expect(log).toEqual(["direkt", "direkt"]);
    off();
  });
  it("an Escape that a popover, a field or an input method used counts as used", () => {
    expect(escapeConsumed({ defaultPrevented: true })).toBe(true);
    expect(escapeConsumed({ isComposing: true })).toBe(true);
    expect(escapeConsumed({})).toBe(false);
  });
});

describe("the rule is wired in", () => {
  const game = readFileSync("src/components/Game.tsx", "utf8");
  it("the key listener lets Escape through from form fields, and leaves an Escape alone that was already used", () => {
    expect(game).toContain('if (e.key === "Escape" ? escapeConsumed(e) : typing(e)) return;');
    expect(game).not.toContain("if (typing(e) || e.metaKey");
  });
  it("registered windows come first in the Escape order, with the key event, before Game.tsx's own list", () => {
    const esc = game.slice(game.indexOf('if (k === "escape") {'));
    expect(esc.indexOf("if (closeTopEscapeLayer(e)) return;")).toBeGreaterThan(-1);
    expect(esc.indexOf("if (closeTopEscapeLayer(e)) return;")).toBeLessThan(
      esc.indexOf("if (labOpen)"),
    );
  });
  it("tavern and Stube register while open; the Stube's own listener is routed through the rule", () => {
    expect(game).toContain(
      "useEffect(() => (tavernOpen ? pushEscapeLayer(() => setTavernOpen(false), ESC_LEVEL.window) : undefined), [tavernOpen]);",
    );
    expect(game).toContain(
      "useEffect(() => (stubeOpen ? pushEscapeLayer(() => setStube(null), ESC_LEVEL.over) : undefined), [stubeOpen]);",
    );
    expect(game).toContain("onClose={() => closeViaRule(window.event, () => setStube(null))}");
    // Stube.tsx itself is unchanged (PR #102 edits it): it still calls onClose from its own keydown listener
    expect(readFileSync("src/components/Stube.tsx", "utf8")).toContain(
      'if (e.key === "Escape") onClose();',
    );
  });
  it("the tavern's edit field uses Escape itself: it prevents the default and stops the event", () => {
    const tavern = readFileSync("src/components/Tavern.tsx", "utf8");
    expect(tavern).toContain(
      'if (e.key === "Escape" && editing) { e.preventDefault(); e.stopPropagation(); cancelEdit(); return; }',
    );
  });
  it("every Parchment and the account dialogs register; none keeps a second listener", () => {
    expect(readFileSync("src/components/hud/Parchment.tsx", "utf8")).toContain(
      "useEscapeLayer(onLater);",
    );
    const acct = readFileSync("src/components/dialogs/AccountDialogs.tsx", "utf8");
    expect(acct).toContain("useEscapeLayer(close, ESC_LEVEL.over);");
    expect(acct).not.toContain('addEventListener("keydown"');
  });
});
