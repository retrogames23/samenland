import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { wayHintDue, waysideNear, WAY_HINT_MS, WAY_SEE, WAY_CHANCE, WAY_CELL, WAY_PAUSE_H, WAY_REPEAT_D, type Wayside } from "./wayside";
import { WAYSIDE_HINT } from "./lang/wayside-hint";

// 8.12.2026: the wayside encounters worked but went unnoticed — a small figure somewhere within 16 tiles, no word about
// it. Now the stroll says so once ("something stirs by the wayside", a tap walks the mayor over) and the figure carries
// a speech bubble. Since 1.1.2027 (Stephan) two hours
// instead of four lie between two meetings.
const w = (id: string, key = "pilger"): Wayside => ({ key: key as Wayside["key"], x: 10, y: 10, id });

describe("the hint for a wayside encounter", () => {
  it("is due once for each encounter that comes into sight", () => {
    expect(wayHintDue(null, null, false)).toBeNull(); // nothing near
    const first = wayHintDue(null, w("1:2:3"), false);
    expect(first).toBe("1:2:3:pilger");
    expect(wayHintDue(first, w("1:2:3"), false)).toBeNull(); // the same one still waits: not again (the loop asks every 2 s)
    expect(wayHintDue(first, w("1:2:4"), false)).toBe("1:2:4:pilger"); // another one
    expect(wayHintDue(first, w("1:2:3", "moench"), false)).toBe("1:2:3:moench"); // same place, another visitor
  });
  it("not while a dialogue is open, and it comes back for the next encounter afterwards", () => {
    expect(wayHintDue(null, w("1:2:3"), true)).toBeNull();
    expect(wayHintDue("1:2:3:pilger", w("9:9:9"), false)).toBe("9:9:9:pilger");
  });
  it("stays long enough to be read and acted on", () => {
    expect(WAY_HINT_MS).toBeGreaterThanOrEqual(8000);
    expect(WAY_HINT_MS).toBeLessThanOrEqual(20000);
  });
  it("every language has the line and the word for walking over", () => {
    for (const [lang, t] of Object.entries(WAYSIDE_HINT)) { expect(t.near.length, lang).toBeGreaterThan(5); expect(t.go.length, lang).toBeGreaterThan(1); }
    expect(WAYSIDE_HINT.de.near).toBe("Am Wegrand regt sich etwas.");
  });
});

describe("how often encounters appear", () => {
  it("chance, distance and pause are fixed", () => {
    expect([WAY_CELL, WAY_CHANCE, WAY_SEE, WAY_PAUSE_H, WAY_REPEAT_D]).toEqual([28, 0.35, 16, 2, 14]);
    // the same place for the same cell and window as before; the visitor is drawn from one more figure since 1.1.2027
    const now = Date.parse("2026-12-08T08:20:00Z");
    expect(waysideNear(509, 486, now, { last: 0, met: {} }, () => true)).toEqual({ key: "salzfuhre", x: 509, y: 484, id: "166362:18:17" });
  });
});

describe("zoomed out to the whole map", () => {
  const game = readFileSync("src/components/Game.tsx", "utf8"), render = readFileSync("src/game/render.ts", "utf8");
  it("the encounter is looked for from the mayor's pose, not from the figures last painted (none are painted there)", () => {
    const tick = game.slice(game.indexOf("const tick = () => {\n      if (wayNode) return;"), game.indexOf("tick(); const h = setInterval(tick, 2000);"));
    expect(tick).toContain("const mq = poseOf(mp, tw, sd, nw);");
    expect(tick).toContain("hutNear(mq.x, mq.y, nw, mem, sd) ?? waysideNear(mq.x, mq.y, nw, mem,");
    expect(tick).not.toContain("lastPeople");
  });
  it("the overview draws the speech bubble at the encounter's place and reports it for tapping", () => {
    const ov = render.slice(render.indexOf("// own steered mayor: same constant-size diamond as in the close view"), render.indexOf("function drawWayMark("));
    expect(ov).toContain("if (waysideNow) { const [wx, wy] = iso(waysideNow.x, waysideNow.y); lastWayside.push({ x: wx, y: wy }); drawWayMark(c, wx, wy, cam, z, w, h, dpr, performance.now()); }");
    expect(ov).toContain("lastWayside.length = 0;");
  });
});

describe("wiring (source)", () => {
  const game = readFileSync("src/components/Game.tsx", "utf8"), render = readFileSync("src/game/render.ts", "utf8");
  it("the hint is part of the stroll (data-walk, so stroll mode does not hide it) and a tap walks the mayor over", () => {
    expect(game).toContain("const id = wayHintDue(wayHinted.current, walk ? way : null, !!wayNode);");
    expect(game).toContain('<button type="button" data-walk data-testid="way-hint" onClick={wayGo}');
    expect(game).toContain("{walk && wayHint && way && !wayNode && (");
    const go = game.slice(game.indexOf("const wayGo = () => {"), game.indexOf("const wayLeave = "));
    expect(go).toContain("commandMayor(mp, tw, seeds, nw, [w.x + 1, w.y])");
    expect(go).toContain("setWayHint(false);");
  });
  it("the waiting figure carries a speech bubble of constant screen size, drawn after the world like the mayor's diamond", () => {
    expect(render).toContain("if (lastWayside[0]) drawWayMark(c, lastWayside[0].x, lastWayside[0].y, cam, z, w, h, dpr, t);");
    const mark = render.slice(render.indexOf("function drawWayMark("), render.indexOf("/** Screen-space golden diamond over the own mayor's actual position"));
    expect(mark).toContain("c.setTransform(1, 0, 0, 1, 0, 0);"); // screen space: no zoom in its size
    expect(mark).not.toMatch(/WAY_MARK\.(w|h) \* z/);
    expect(render.indexOf("drawWayMark(c, lastWayside[0].x")).toBeGreaterThan(render.indexOf("lastWayside.push({ x: wx, y: wy });"));
  });
});
