import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { audienceHost, PRINCE_HOURS } from "./court";
import { KNIGHT_HOURS_TEXT } from "./lang/knight-hours";

// Fuchsbau, 7.12.2026: "Habe 12 Erlasse erfüllt und war anschließend mehrmals am Hof, wo es immer hieß, der
// Ritterschlag käme bald." The accolade needs the prince himself (kneel button only in his hours); the steward now says when.
describe("the steward tells a mayor with all decrees when to come for the accolade", () => {
  it("the prince holds court exactly in PRINCE_HOURS; before and after it is the steward", () => {
    const [a, b] = PRINCE_HOURS;
    expect([a, b]).toEqual([9, 13]);
    expect(audienceHost(a)).toBe("prince");
    expect(audienceHost(b - 0.01)).toBe("prince");
    expect(audienceHost(a - 0.01)).toBe("herald");
    expect(audienceHost(b)).toBe("herald");
    expect(audienceHost(18.75)).toBe("herald"); // the hour of the report
  });
  it("every language names both hours", () => {
    expect(Object.keys(KNIGHT_HOURS_TEXT)).toHaveLength(8);
    for (const [lang, f] of Object.entries(KNIGHT_HOURS_TEXT)) {
      const line = f(PRINCE_HOURS[0], PRINCE_HOURS[1]);
      expect(line, lang).toContain("9");
      expect(line, lang).toContain("13");
      expect(line.length, lang).toBeGreaterThan(40);
    }
    expect(KNIGHT_HOURS_TEXT.de(9, 13)).toBe(
      "„Ihr habt dem Fürsten treu gedient. Den Ritterschlag erteilt er selbst: Kommt zwischen 9 und 13 Uhr an den Hof, wenn er Audienz hält, und kniet vor ihm nieder.“",
    );
  });
  it("Game.tsx: the steward says it; the prince keeps his words and his kneel button; a knight hears neither", () => {
    const src = readFileSync("src/components/Game.tsx", "utf8");
    expect(src).toContain(
      'data === "all" ? (knights.current.has(seedId) ? P.knighted : audience === "herald" ? KNIGHT_HOURS_TEXT[lang](PRINCE_HOURS[0], PRINCE_HOURS[1]) : P.all) : P.rest);',
    );
    expect(src).toContain(
      '{audience === "prince" && !knights.current.has(my.id) && favourOf(princelyRows.current, my.id) >= PRINCELY_COUNT && <Button',
    );
  });
});
