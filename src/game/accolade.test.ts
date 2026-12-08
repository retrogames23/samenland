import { describe, it, expect, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import {
  ACCOLADE,
  KNEEL_SPOT,
  PRINCE_SPOT,
  HORSE_SPOT,
  accoladeAt,
  accoladeFrame,
  startAccolade,
  endAccolade,
} from "./accolade";
import { courtPoses, courtSite, courtSolid } from "./court";

// The accolade scene at court (display only): the order of its moments, where it stands, and that it always ends.
describe("accolade scene: timeline", () => {
  it("runs from 0 to ACCOLADE.end and nowhere else", () => {
    expect(accoladeAt(-1, false)).toBeNull();
    expect(accoladeAt(0, false)).not.toBeNull();
    expect(accoladeAt(ACCOLADE.end - 1, false)).not.toBeNull();
    expect(accoladeAt(ACCOLADE.end, false)).toBeNull();
    expect(accoladeAt(NaN, false)).toBeNull();
  });
  it("the moments come in order", () => {
    const A = ACCOLADE;
    expect([A.down, A.raise, A.touch1, A.touch2, A.bow, A.rise, A.end]).toEqual(
      [...[A.down, A.raise, A.touch1, A.touch2, A.bow, A.rise, A.end]].sort((a, b) => a - b),
    );
    expect(A.end).toBeLessThanOrEqual(10000);
  });
  it("stands, kneels, stays down through both touches and the bow, and stands again before the end", () => {
    const k = (t: number) => accoladeAt(t, false)!.kneel;
    expect(k(0)).toBe(0);
    expect(k(ACCOLADE.down)).toBe(1);
    for (const t of [
      ACCOLADE.raise,
      ACCOLADE.touch1,
      ACCOLADE.touch2,
      ACCOLADE.bow,
      ACCOLADE.rise - 1,
    ])
      expect(k(t), `t ${t}`).toBe(1);
    expect(k(ACCOLADE.rise + 350)).toBe(0);
    expect(k(ACCOLADE.end - 1)).toBe(0);
  });
  it("the sword appears only once he kneels, lies on the shoulder at both touches, lifts between them and is gone before he rises", () => {
    const s = (t: number) => accoladeAt(t, false)!.sword;
    expect(s(0)).toBeNull();
    expect(s(ACCOLADE.down)).toBeNull();
    expect(s(ACCOLADE.raise)).toMatchObject({ down: 0, far: 0, alpha: 1 });
    expect(s(ACCOLADE.touch1)).toMatchObject({ down: 1, far: 0 });
    const mid = s((ACCOLADE.touch1 + ACCOLADE.touch2) / 2)!;
    expect(mid.down).toBeLessThan(0.8);
    expect(mid.down).toBeGreaterThan(0.6);
    expect(s(ACCOLADE.touch2)).toMatchObject({ down: 1, far: 1 });
    expect(s(ACCOLADE.rise)).toBeNull();
    // never on the shoulder while the mayor still stands
    for (let t = 0; t < ACCOLADE.end; t += 50) {
      const f = accoladeAt(t, false)!;
      if (f.sword && f.sword.down > 0.2) expect(f.kneel, `t ${t}`).toBe(1);
    }
  });
  it("the court bows after the second touch and is upright again when he has risen; the horse comes only then", () => {
    const f = (t: number) => accoladeAt(t, true)!;
    expect(f(ACCOLADE.touch2).bow).toBe(0);
    expect(f(ACCOLADE.bow + 500).bow).toBe(1);
    expect(f(ACCOLADE.rise + 200).bow).toBe(0);
    expect(f(ACCOLADE.rise).horse).toBe(0);
    expect(f(ACCOLADE.rise + 700).horse).toBe(1);
    expect(f(ACCOLADE.end - 1).horse).toBe(1);
    expect(f(3000).female).toBe(true);
  });
  it("every value stays within 0 … 1 at every moment", () => {
    for (let t = 0; t < ACCOLADE.end; t += 17) {
      const f = accoladeAt(t, false)!;
      for (const v of [
        f.kneel,
        f.bow,
        f.horse,
        f.sword?.down ?? 0,
        f.sword?.far ?? 0,
        f.sword?.alpha ?? 0,
      ]) {
        expect(v, `t ${t}`).toBeGreaterThanOrEqual(0);
        expect(v, `t ${t}`).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("accolade scene: running state", () => {
  afterEach(() => endAccolade());
  it("no frame without a started scene; frames while it runs; ends by itself", () => {
    expect(accoladeFrame(1000)).toBeNull();
    startAccolade(true, 1000);
    expect(accoladeFrame(1000)).toMatchObject({ t: 0, female: true });
    expect(accoladeFrame(1000 + ACCOLADE.touch1)!.sword).toMatchObject({ down: 1 });
    expect(accoladeFrame(1000 + ACCOLADE.end)).toBeNull();
    // over for good, also if the clock were asked about an earlier moment again
    expect(accoladeFrame(1000 + 10)).toBeNull();
  });
  it("endAccolade stops it at once", () => {
    startAccolade(false, 0);
    expect(accoladeFrame(100)).not.toBeNull();
    endAccolade();
    expect(accoladeFrame(100)).toBeNull();
  });
});

describe("accolade scene: where it stands", () => {
  it("PRINCE_SPOT is where the prince really holds court in his hours", () => {
    const s = courtSite();
    for (const hour of [9, 10.5, 12.99]) {
      const prince = courtPoses(hour, 0).find((q) => q.role === "prince")!;
      expect([+(prince.x - s.x).toFixed(3), +(prince.y - s.y).toFixed(3)]).toEqual([
        ...PRINCE_SPOT,
      ]);
      expect(prince.dx).toBeGreaterThan(0); // facing screen-right, towards the kneeling mayor
      expect(prince.walking).toBe(false);
    }
  });
  it("the mayor kneels a sword's length to the prince's screen-right, on the same screen line, on open ground", () => {
    const dx = KNEEL_SPOT[0] - PRINCE_SPOT[0] - (KNEEL_SPOT[1] - PRINCE_SPOT[1]),
      dy = KNEEL_SPOT[0] - PRINCE_SPOT[0] + (KNEEL_SPOT[1] - PRINCE_SPOT[1]);
    const px = (dx * 32) / 2; // TW = 32 world px per tile
    expect(px).toBeGreaterThan(3.5);
    expect(px).toBeLessThan(5.5); // the code-drawn sword is about 3.3 world px long
    expect(Math.abs(dy)).toBeLessThan(0.01);
    const s = courtSite();
    for (const [i, j] of [KNEEL_SPOT, HORSE_SPOT])
      expect(
        courtSolid(Math.round(s.x + i), Math.round(s.y + j)),
        `${i},${j} must not lie inside a court building`,
      ).toBe(false);
    // the horse is led up behind him, further right
    expect(HORSE_SPOT[0] - HORSE_SPOT[1]).toBeGreaterThan(KNEEL_SPOT[0] - KNEEL_SPOT[1]);
  });
});

describe("accolade scene: wiring (source)", () => {
  const game = readFileSync("src/components/Game.tsx", "utf8"),
    render = readFileSync("src/game/render.ts", "utf8"),
    people = readFileSync("src/game/people.ts", "utf8"),
    audio = readFileSync("src/game/audio.ts", "utf8");
  it("Game.tsx: a fresh accolade starts the scene; horse and parchment come at its end; 'already' mounts at once", () => {
    const kneel = game.slice(
      game.indexOf("const kneel = async"),
      game.indexOf("const [knightFest, setKnightFest]"),
    );
    // one knighting call at a time, shut before the request leaves (accolade-walk.test.ts, F3)
    expect(kneel).toContain("const r = await knightOnce(knightDoor.current, () => rpc(\"princely_knight\", { _seed: seedId }));");
    expect(kneel).toContain('if (data !== "knighted") { mount(); jingle("fanfare"); return; }');
    expect(kneel).toContain(
      "accoladeEnd.current = () => { window.clearTimeout(accoladeGuard.current); if (!want.started) jingle(\"stage\"); accoladeWant.current = null; setAccolading(false); holdMayor(false); endAccolade(); mount(); setKnightFest({ seedId, female }); };",
    );
    // nothing mounts or opens the parchment before the scene's end
    const start = kneel.indexOf("setAudience(null);");
    expect(start).toBeGreaterThan(0);
    expect(
      kneel.slice(start).replace(/accoladeEnd\.current = \(\) => \{[^\n]*\};\n/, "").replace("noteKnightFest({ seedId, female });", ""),
    ).not.toMatch(/mount\(\);|setKnightFest\(/);
    expect(kneel.indexOf('data === "not_yet"')).toBeLessThan(start);
  });
  it("the mayor is never left held: a safety timer, leaving stroll mode and unmounting all release him", () => {
    expect(game).toContain(
      "accoladeGuard.current = window.setTimeout(() => { if (accoladeWant.current === want) accoladeEnd.current(); }, ms); };",
    );
    // armed with the click (in case the stroll loop never takes the scene up), then re-armed with the walk's real length
    expect(game).toContain("armAccoladeGuard(want, 8000);");
    expect(game).toContain("armGuardRef.current(aw, approachBudget(aw.walk, ACCOLADE.end));");
    expect(game).toContain("if (accoladeWant.current) accoladeEnd.current(); } }, [walk]);");
    expect(game).toContain("useEffect(() => () => { window.clearTimeout(accoladeGuard.current); holdMayor(false); endAccolade(); }, []);");
  });
  it("the stroll loop walks him up, starts the scene only once he stands on the spot (accolade-walk.test.ts, F2), and ends it after ACCOLADE.end", () => {
    expect(game).toContain("aw.walk = approachStart(me, tw, S.seeds, nw, real, [kx, ky]);");
    expect(game).toContain('if (ap === "arrived") {');
    expect(game).toContain("} else if (real - aw.started >= ACCOLADE.end) accoladeEnd.current();");
    expect(game).toContain(
      'window.setTimeout(() => { if (accoladeWant.current === aw) jingle("accolade"); }, ACCOLADE.touch1);',
    );
  });
  it("people.ts: while held, neither keys nor taps move the mayor", () => {
    expect(people).toContain('if (p.role !== "mayor" || held) return;');
    expect(people).toMatch(
      /export function commandMayor\([^)]*\): boolean \{\n  if \(held\) return false;/,
    );
  });
  it("render.ts: the own mayor is drawn by the scene while it runs, in both draw passes; the court bows; no rule reads the scene", () => {
    expect((render.match(/drawAccoladeMayor\(/g) ?? []).length).toBe(3); // definition + tile pass + own-mayor fallback
    expect(render).toContain(
      'if (accNow && accNow.bow > 0 && !q.walking && q.role !== "prince") c.rotate(0.2 * accNow.bow);',
    );
    for (const f of ["world.ts", "households.ts", "resident-tax.ts", "princely.ts", "people.ts"])
      expect(readFileSync(`src/game/${f}`, "utf8"), f).not.toContain("./accolade");
  });
  it("the sound's taps are as far apart as the two touches, and the fanfare starts with the bow", () => {
    const part = audio.slice(audio.indexOf('case "accolade"'), audio.indexOf('case "built"'));
    expect(part).toContain(`[0, ${(ACCOLADE.touch2 - ACCOLADE.touch1) / 1000}].forEach`);
    expect(part).toContain(`jingle("stage"), ${ACCOLADE.bow - ACCOLADE.touch1})`);
  });
});
