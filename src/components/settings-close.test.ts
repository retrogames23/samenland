import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// 4.12.2026: the settings menu only closed by tapping the gear again (or beside the menu) — not obvious to everyone.
// It now carries its own small "X" in the top corner, like the other panels.
const src = readFileSync("src/components/Game.tsx", "utf8");

describe("the settings menu has its own close button", () => {
  it("first row of the menu: title and an X that closes it", () => {
    const open = src.indexOf('<Panel className="absolute end-0 top-full mt-2 w-64"');
    expect(open).toBeGreaterThan(-1);
    const head = src.slice(open, src.indexOf("{t.hud.language}", open));
    expect(head).toContain("{t.hud.settings}");
    expect(head).toContain('data-testid="settings-close"');
    expect(head).toContain("aria-label={t.hud.close}");
    expect(head).toContain("onClick={() => setSettings(false)}");
    expect(head).toContain("<X className=");
  });

  it("the gear and a tap beside the menu still close it", () => {
    expect(src).toContain("setSettings(!settings);");
    expect(src).toContain(
      '{settings && <div className="fixed inset-0 -z-10" aria-hidden onClick={() => setSettings(false)} />}',
    );
  });
});
