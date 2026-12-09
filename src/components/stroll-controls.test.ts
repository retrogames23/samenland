import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";

// Report of 6.12.2026 (phone): the stroll controls lay on top of the bottom navigation.
// Cause: stroll mode hides the HUD with a utility class, but the UI 2 navigation is styled by rules outside any cascade
// layer, which win over every utility — so the navigation stayed. Decision the same day: no joystick, tapping the
// ground steers the mayor on touch screens too.
const game = readFileSync("src/components/Game.tsx", "utf8");
const css = readFileSync("src/components/ui2/ui2.css", "utf8");
const walk = game.slice(game.indexOf("<div data-walk "), game.indexOf("<LoadingScreen "));

describe("stroll mode on a phone", () => {
  it("the root says that a stroll is on, and UI 2 hides its own direct children then (navigation, open window)", () => {
    expect(game).toContain('<div data-strolling={walk || undefined} className={`relative h-[100dvh] w-full overflow-hidden bg-background ${ui2 ? "ui2-on " : ""}${walk ? "[&>*:not(canvas):not([data-walk])]:hidden" : ""}`}>');
    expect(css).toContain(".ui2-on[data-strolling] > .ui2:not([data-walk]) { display: none; }");
    // the navigation is such a direct child, and its own display rule is weaker than the new one
    expect(readFileSync("src/components/ui2/Nav.tsx", "utf8")).toContain('<nav className="ui2 u-nav"');
    expect(css).toMatch(/\.ui2\.u-nav \{[^}]*display: flex/);
  });

  it("the stroll controls still sit on the dock token and carry data-walk, so they are the one thing left", () => {
    expect(walk).toContain('<div data-walk className="pointer-events-none absolute inset-x-0 bottom-[var(--dock-bottom)] z-40 flex flex-col items-center gap-2">');
  });

  it("no joystick: one hint line, for fingers 'tap the ground', for a keyboard the key hint", () => {
    expect(existsSync("src/components/WalkStick.tsx")).toBe(false);
    expect(game).not.toContain("WalkStick");
    expect(game).not.toMatch(/\bstick\.current\b/);
    expect(walk).toContain("{coarse ? t.hud.walkTap : t.hud.walkHint}</span>");
  });

  it("the three buttons are unchanged: end the stroll, follow the mayor, go home (a new knight's first return rides in instead: homecoming.test.ts)", () => {
    expect(walk).toContain("<WoodButton label={t.hud.walkExit} onClick={() => setWalk(false)}");
    expect(walk).toContain("{camLoose && <WoodButton label={t.hud.walkFollow}");
    expect(walk).toContain("{mayorAway() && <WoodButton label={t.hud.walkHome} onClick={() => { if (rideHome()) return; clearMayorOrder(); setWalk(false); }}");
  });

  it("keys still steer him, and a tap in stroll mode still sends him there", () => {
    expect(game).toContain("if (keys.size) { driveMayor(me, tw, S.seeds, nw, dx + dy, dy - dx, dt / 1000); walkDriven = true; }");
    expect(game).toContain("if (me && commandMayor(me, tw, seeds, nw, [tx, ty])) tap((e.clientX / window.innerWidth) * 2 - 1);");
  });

  it("the tap hint exists in all eight languages", () => {
    const main = readFileSync("src/game/i18n.ts", "utf8");
    expect(main.match(/walkTap: "/g)?.length).toBe(4); // de, en, zh, ja
    for (const l of ["ar", "es", "fr", "hi"]) expect(readFileSync(`src/game/lang/${l}.ts`, "utf8").match(/walkTap: "/g)?.length, l).toBe(1);
  });
});
