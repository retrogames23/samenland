// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { readFileSync } from "node:fs";
import { ACCOLADE, ACCOLADE_CLEAR, KNEEL_SPOT, PRINCE_SPOT, accoladeClear } from "./accolade";
import { BELL_BEAT, STAGE_BELL } from "./audio";
import { KNIGHT_FEST } from "./lang/knight-fest";
import { courtPoses, courtSite } from "./court";
import { setRealm } from "./time";
import { noteKnightFest, owedKnightFest } from "@/lib/knight-fest-pending";

// Acceptance of 8.12.2026, the smaller faults M2–M7 (M1, the second touch of the sword, is not changed here: in the
// side view the far shoulder lies behind the neck — see the pull request).
const game = readFileSync("src/components/Game.tsx", "utf8"),
  audio = readFileSync("src/game/audio.ts", "utf8"),
  render = readFileSync("src/game/render.ts", "utf8");

describe("M2: the bells of the accolade strike in one even beat", () => {
  it("six strokes, each BELL_BEAT after the one before — none 0.2 s after another, as before", () => {
    const part = audio.slice(audio.indexOf('case "accolade"'), audio.indexOf('case "built"'));
    // the jingle starts at the first touch: the long fanfare 2000 ms later, its bell STAGE_BELL after that, one more bell
    expect(part).toContain('setTimeout(() => ok() && jingle("stage"), 2000);');
    expect(part).toContain("setTimeout(() => ok() && bell(0), 2000 + STAGE_BELL + 3 * BELL_BEAT);");
    expect((part.match(/bell\(0\)/g) ?? []).length).toBe(1);
    expect(audio).toContain("setTimeout(() => bell(0), STAGE_BELL);");
    expect(audio).toContain("}, k * BELL_BEAT);");
    const bell = (at: number) => [0, 1, 2].map((k) => at + k * BELL_BEAT);
    const strokes = [...bell(2000 + STAGE_BELL), ...bell(2000 + STAGE_BELL + 3 * BELL_BEAT)];
    expect(strokes.length).toBe(6);
    for (let i = 1; i < strokes.length; i++) expect(strokes[i]! - strokes[i - 1]!).toBe(BELL_BEAT);
    // before: bells at 2900, 5000 and 7000 ms after the first touch, three strokes each
    const old = [...bell(2900), ...bell(5000), ...bell(7000)].sort((a, b) => a - b);
    expect(Math.min(...old.slice(1).map((t, i) => t - old[i]!))).toBeLessThan(250);
    // the last stroke falls 2.4 s after the scene's end (it began 3.0 s before the first touch) — earlier than before
    expect(strokes[5]! + ACCOLADE.touch1 - ACCOLADE.end).toBeLessThan(old[8]! + ACCOLADE.touch1 - ACCOLADE.end);
  });
});

describe("M3: no audience button while the accolade runs", () => {
  it("the button is held back from the knighting until the scene's end", () => {
    expect(game).toContain("{walk && nearCourt && !audience && !accolading && (");
    expect(game).toContain("accoladeWant.current = want; setAccolading(true);");
    expect(game).toMatch(/accoladeEnd\.current = \(\) => \{[^\n]*setAccolading\(false\);/);
  });
});

describe("M4: nothing lies over or walks through the ceremony", () => {
  const site = { x: 100, y: 200 }, mid = { x: site.x + (PRINCE_SPOT[0] + KNEEL_SPOT[0]) / 2, y: site.y + (PRINCE_SPOT[1] + KNEEL_SPOT[1]) / 2 };
  const at = (dx: number, dy: number, role = "princess") => ({ role, x: mid.x + dx, y: mid.y + dy, walking: true });
  const d = (q: { x: number; y: number }) => Math.hypot(q.x - mid.x, q.y - mid.y);
  it("the golden glow under the own mayor is left out during the scene", () => {
    expect(render).toContain('if (steer && !accNow && q.p.role === "mayor" && q.act === "stroll" && q.p.seed.id === steer.sid) {');
  });
  it("a stroller inside the ring is shown on its rim, on the side he came from; outside it nobody is moved", () => {
    const t = ACCOLADE.touch1;
    const q = accoladeClear(at(0.3, -0.4), site.x, site.y, t);
    expect(d(q)).toBeCloseTo(ACCOLADE_CLEAR, 9);
    expect((q.x - mid.x) / (q.y - mid.y)).toBeCloseTo(0.3 / -0.4, 9);
    const far = at(1.5, 0.2);
    expect(accoladeClear(far, site.x, site.y, t)).toBe(far);
    expect(d(accoladeClear(at(0, 0), site.x, site.y, t))).toBeCloseTo(ACCOLADE_CLEAR, 9); // dead centre steps aside too
    // kneeling mayor and prince themselves lie inside the ring
    expect(Math.hypot(KNEEL_SPOT[0] - PRINCE_SPOT[0], KNEEL_SPOT[1] - PRINCE_SPOT[1]) / 2).toBeLessThan(ACCOLADE_CLEAR);
  });
  it("the prince and the herald beside him stay", () => {
    for (const role of ["prince", "herald"]) { const q = at(0.1, 0.1, role); expect(accoladeClear(q, site.x, site.y, ACCOLADE.touch1)).toBe(q); }
  });
  it("the ring opens and closes within 600 ms: nobody is seen to jump", () => {
    const q = at(0.2, 0.2);
    expect(accoladeClear(q, site.x, site.y, 0)).toBe(q);
    expect(accoladeClear(q, site.x, site.y, ACCOLADE.end)).toBe(q);
    let last = d(q);
    for (let t = 0; t <= 600; t += 20) { const now = d(accoladeClear(q, site.x, site.y, t)); expect(now - last).toBeLessThan(ACCOLADE_CLEAR / 25); expect(now).toBeGreaterThanOrEqual(last - 1e-9); last = now; }
    expect(last).toBeCloseTo(ACCOLADE_CLEAR, 9);
  });
  it("with the real court: during the prince's hours nobody but prince and herald is shown inside the ring", () => {
    setRealm("europe");
    const s = courtSite(), m = { x: s.x + (PRINCE_SPOT[0] + KNEEL_SPOT[0]) / 2, y: s.y + (PRINCE_SPOT[1] + KNEEL_SPOT[1]) / 2 };
    let inside = 0, cleared = 0;
    for (let h = 9; h < 13; h += 0.25) for (let n = 0; n < 600_000; n += 7_000)
      for (const q0 of courtPoses(h, Date.parse("2026-12-08T08:00:00Z") + n)) {
        if (q0.role === "prince" || q0.role === "herald") continue;
        if (Math.hypot(q0.x - m.x, q0.y - m.y) < ACCOLADE_CLEAR) inside++;
        const q = accoladeClear(q0, s.x, s.y, ACCOLADE.touch1);
        if (Math.hypot(q.x - m.x, q.y - m.y) < ACCOLADE_CLEAR - 1e-9) cleared++;
      }
    expect(inside).toBeGreaterThan(0); // they really do walk through there
    expect(cleared).toBe(0);
    expect(render).toContain("const q = acc ? accoladeClear(q0, cs.x, cs.y, acc.t) : q0;");
  });
});

describe("M5: the parchment tells what the scene shows — the courtyard, not a hall", () => {
  it("no language speaks of a hall any more", () => {
    for (const [lang, K] of Object.entries(KNIGHT_FEST)) {
      const text = K.body("Anna", "Dorf", "Dame");
      expect(text, lang).not.toMatch(/Morgenhalle|morning hall|salle du matin|sala de la mañana|قاعة|सभागार|晨厅|広間/);
      expect(text, lang).toContain("Anna");
    }
    expect(KNIGHT_FEST.de.body("Anna", "Dorf", "Dame")).toMatch(/^Im Hof des Fürsten kniet Anna vor ihm nieder\./);
    expect(KNIGHT_FEST.en.body("Anna", "Dorf", "Dame")).toMatch(/^In the Prince's courtyard Anna kneels before him\./);
  });
});

describe("M6: an accolade that ends before its scene began still has its fanfare", () => {
  it("accoladeEnd plays the long fanfare when the scene never started — and not a second time after a scene", () => {
    expect(game).toMatch(/accoladeEnd\.current = \(\) => \{ window\.clearTimeout\(accoladeGuard\.current\); if \(!want\.started\) jingle\("stage"\);/);
    // the scene's own sound is started only once it has begun
    expect(game).toContain('window.setTimeout(() => { if (accoladeWant.current === aw) jingle("accolade"); }, ACCOLADE.touch1);');
    const loop = game.slice(game.indexOf("const aw = accoladeWant.current;"), game.indexOf("} else if (real - aw.started >= ACCOLADE.end) accoladeEnd.current();"));
    expect(loop).not.toContain('jingle("stage")'); // the 'failed' branch leaves the fanfare to accoladeEnd
  });
});

describe("M7: a reload during the walk or the scene does not lose the parchment", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());
  it("the owed parchment is noted, found again for the same village, and gone once it was closed", () => {
    expect(owedKnightFest("v1")).toBeNull();
    noteKnightFest({ seedId: "v1", female: true });
    expect(owedKnightFest("v1")).toEqual({ seedId: "v1", female: true }); // as after a reload: read from the browser
    expect(owedKnightFest("v2")).toBeNull(); // another village in this browser
    expect(owedKnightFest(null)).toBeNull();
    noteKnightFest(null);
    expect(owedKnightFest("v1")).toBeNull();
  });
  it("Schulze and Schulzin are told apart", () => {
    noteKnightFest({ seedId: "v1", female: false });
    expect(owedKnightFest("v1")!.female).toBe(false);
  });
  it("blocked or broken browser storage: nothing breaks, nothing is owed", () => {
    localStorage.setItem("samenland-knight-fest", "{not json");
    expect(owedKnightFest("v1")).toBeNull();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    expect(() => noteKnightFest({ seedId: "v1", female: true })).not.toThrow();
    expect(owedKnightFest("v1")).toBeNull();
  });
  it("Game.tsx notes it with the knighting, opens it at the next start, clears it when the player closes it", () => {
    const kneel = game.slice(game.indexOf("const kneel = async"), game.indexOf("armAccoladeGuard(want, 8000);"));
    expect(kneel.indexOf("noteKnightFest({ seedId, female });")).toBeGreaterThan(kneel.indexOf('if (data !== "knighted")'));
    expect(game).toContain("const closeKnightFest = () => { noteKnightFest(null); setKnightFest(null); };");
    expect(game).toContain("const owed = owedKnightFest(my?.user_id === userId ? my?.id : null); if (owed && !accoladeWant.current) setKnightFest((v) => v ?? owed);");
    expect(game).toContain("onLater={closeKnightFest}>");
  });
});
