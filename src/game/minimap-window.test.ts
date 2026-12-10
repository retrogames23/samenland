// The minimap stays on screen during the mayor's stroll and shows the neighbourhood then (player wish, 12/2026).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { MAP } from "./world";
import { WORLD_WINDOW, STROLL_SPAN, STROLL_STEP, strollWindow, winPx, winTile, winHas, winClamp } from "./minimap-window";

describe("minimap window", () => {
  it("the world window is the whole map: tile → pixel as before", () => {
    expect(WORLD_WINDOW).toEqual({ x0: 0, y0: 0, span: MAP });
    expect(winPx(WORLD_WINDOW, 320, 512, 256)).toEqual([160, 80]);
    expect(winTile(WORLD_WINDOW, 0.5, 0.25)).toEqual([512, 256]);
  });
  it("the stroll window is 192 tiles around the view, so a march of 50 tiles is a quarter of the map instead of a twentieth", () => {
    const w = strollWindow(500, 300);
    expect(w).toEqual({ x0: 496 - 96, y0: 304 - 96, span: 192 });
    expect(STROLL_SPAN / MAP).toBeLessThan(0.2);
    const [a] = winPx(w, 144, 500, 300), [b] = winPx(w, 144, 550, 300);
    expect(b - a).toBeCloseTo(37.5);
    const [c] = winPx(WORLD_WINDOW, 144, 500, 300), [d] = winPx(WORLD_WINDOW, 144, 550, 300);
    expect(d - c).toBeLessThan(8);
  });
  it("it recentres only every 16 tiles (the terrain is repainted then), and the view never leaves the middle half", () => {
    const seen = new Set<string>();
    for (let x = 400; x < 464; x++) { const w = strollWindow(x, 300); seen.add(`${w.x0}`); const [px] = winPx(w, 100, x, 300); expect(px).toBeGreaterThanOrEqual(45); expect(px).toBeLessThanOrEqual(55); }
    expect(seen.size).toBe(64 / STROLL_STEP + 1);
  });
  it("pixel ↔ tile are inverse, inside and outside are told apart, and at the edge of the world the window reaches beyond it", () => {
    const w = strollWindow(10, 1020);
    expect(w.x0).toBeLessThan(0); expect(w.y0 + w.span).toBeGreaterThan(MAP);
    const [px, py] = winPx(w, 320, 40, 1000), [x, y] = winTile(w, px / 320, py / 320);
    expect(x).toBeCloseTo(40); expect(y).toBeCloseTo(1000);
    expect(winHas(w, 40, 1000)).toBe(true);
    expect(winHas(w, w.x0 + w.span, 1000)).toBe(false);
    expect(winHas(w, w.x0 - 1, 1000)).toBe(false);
  });
  it("a village outside the neighbourhood is pulled to the rim in its direction", () => {
    const w = strollWindow(500, 500);
    // the window is centred on 496, so tile 500 lies 4 tiles below the middle
    const east = winClamp(320, 8, ...winPx(w, 320, 900, 500));
    expect(east[0]).toBe(312); expect(east[1]).toBeCloseTo(160 + (4 / 192) * 320);
    expect(winClamp(320, 8, ...winPx(w, 320, 100, 100))).toEqual([8, 8]);
    const inside = winPx(w, 320, 520, 480);
    expect(winClamp(320, 8, ...inside)).toEqual(inside);
  });
});

describe("minimap during the stroll (source)", () => {
  const game = readFileSync("src/components/Game.tsx", "utf8"), mini = readFileSync("src/components/hud/Minimap.tsx", "utf8");
  const block = game.slice(game.indexOf("{/* minimap + zoom."), game.indexOf("<Survey "));
  it("the minimap frame carries data-walk, so stroll mode no longer hides it, and stays below the stroll's own layers", () => {
    expect(game).toContain('${walk ? "[&>*:not(canvas):not([data-walk])]:hidden" : ""}');
    expect(block).toMatch(/<div data-walk className=\{`pointer-events-none absolute bottom-\[max\(0\.75rem,env\(safe-area-inset-bottom\)\)\] end-\[max\(0\.75rem,env\(safe-area-inset-right\)\)\] z-20 hidden md:block/);
  });
  it("during the stroll it shows the neighbourhood and a click does not move the camera", () => {
    expect(block).toContain("near={walk} onJump={walk ? undefined : (x, y) => focus(x, y)}");
    expect(mini).toContain("if (!onJump) return;");
    expect(mini).toContain("const win = near ? strollWindow(view.x, view.y) : WORLD_WINDOW;");
  });
  it("zoom stays; the magnifier, 'to my village' and 'find the mayor' are left out during the stroll", () => {
    expect(block.match(/\{!walk && /g)).toHaveLength(3);
    for (const label of ["STUBE[lang].lens", "t.toMine", "t.mayorFind"]) expect(block).toMatch(new RegExp(`\\{!walk && (my && )?<Button[^>]*aria-label=\\{${label.replace(/[.[\]]/g, "\\$&")}\\}`));
    for (const label of ["t.hud.zoomOut", "t.hud.zoomIn"]) expect(block).toMatch(new RegExp(`\\n\\s*<Button[^>]*aria-label=\\{${label.replace(/[.[\]]/g, "\\$&")}\\}`));
  });
  it("no request and no storage for it", () => {
    for (const banned of ["supabase", "fetch(", "localStorage"]) expect(mini + readFileSync("src/game/minimap-window.ts", "utf8")).not.toContain(banned);
  });
});
