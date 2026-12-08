import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { KNIGHT_FEST } from "./lang/knight-fest";
import { PRINCELY } from "./lang/princely";
import { KNIGHT_SPEED } from "./people";
import { ART } from "./decisions";

// The accolade used to be one line in the audience window plus the four-note call every visitor hears.
// Now: a parchment of its own and a ceremonial sound. Nothing about the rule or the reward changes.
describe("the accolade parchment", () => {
  it("every language names the mayor, the village and the title word", () => {
    expect(Object.keys(KNIGHT_FEST)).toHaveLength(8);
    for (const [lang, k] of Object.entries(KNIGHT_FEST)) {
      for (const female of [false, true]) {
        const rank = PRINCELY[lang as keyof typeof PRINCELY].sir(female);
        const body = k.body("Lichtscheu", "Fuchsbau", rank);
        for (const w of ["Lichtscheu", "Fuchsbau", rank])
          expect(body, `${lang}: ${w}`).toContain(w);
      }
      expect(k.title.length, lang).toBeGreaterThan(3);
      expect(k.horse.length, lang).toBeGreaterThan(30);
    }
    expect(KNIGHT_FEST.de.body("Lichtscheu", "Fuchsbau", "Ritter")).toContain(
      "„Erhebt Euch, Ritter Lichtscheu!“",
    );
  });
  it("what the horse line promises is what the rule gives (more than twice as fast)", () => {
    expect(KNIGHT_SPEED).toBeGreaterThan(2);
    expect(KNIGHT_FEST.de.horse).toContain("mehr als doppelt so schnell");
    expect(KNIGHT_FEST.en.horse).toContain("more than twice as fast");
  });
  it("uses illustrations that exist: one for a mayor, one for a mayoress", () => {
    expect(ART["accolade"]).toBeTruthy();
    expect(ART["accolade-f"]).toBeTruthy();
    expect(ART["accolade-f"]).not.toBe(ART["accolade"]);
  });
  it("Game.tsx: only a fresh accolade opens the feast; a repeated call ('already') does not", () => {
    const src = readFileSync("src/components/Game.tsx", "utf8");
    expect(src).toContain('if (data !== "knighted") { jingle("fanfare"); return; }');
    expect(src).toContain(
      'setAudience(null); setKnightFest({ seedId, female }); jingle("accolade");',
    );
    expect(src).toContain(
      '<Parchment image={ART[knightFest.female ? "accolade-f" : "accolade"]} title={K.title} later={t.fest.close} onLater={() => setKnightFest(null)}>',
    );
    // 'not_yet' and errors return before any of it
    const kneel = src.slice(
      src.indexOf("const kneel = async"),
      src.indexOf("const [knightFest, setKnightFest]"),
    );
    expect(kneel.indexOf('data === "not_yet"')).toBeLessThan(kneel.indexOf("setKnightFest("));
    expect(kneel.indexOf("if (error || !data)")).toBeLessThan(kneel.indexOf('data === "not_yet"'));
  });
  it("the sound is a jingle of its own, built on the long fanfare with bell", () => {
    const audio = readFileSync("src/game/audio.ts", "utf8");
    expect(audio).toMatch(/export type Jingle = [^;]*"accolade"/);
    const part = audio.slice(audio.indexOf('case "accolade"'), audio.indexOf('case "built"'));
    expect(part).toContain('jingle("stage")');
    expect((part.match(/bell\(0\)/g) ?? []).length).toBe(2);
  });
});
