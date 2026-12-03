import { describe, it, expect, afterAll } from "vitest";
import { readFileSync } from "node:fs";
import { pondIce } from "./seasonal-props";
import { seasonAt, setSnowCoverFn } from "./season";
import { snowCover } from "./weather";

// 3.12.2026: the carp pond stood frozen with a snowy rim in a green, snowless December. Its winter picture followed
// the calendar alone. It now follows the snow actually lying, like the ways.
const JAN = Date.parse("2027-01-20T12:00:00Z"),
  DEC = Date.parse("2026-12-03T13:46:00Z"),
  JUL = Date.parse("2026-07-15T12:00:00Z");
const withCover = (c: number, f: () => void) => {
  setSnowCoverFn(() => c);
  try {
    f();
  } finally {
    setSnowCoverFn(snowCover);
  }
};

describe("the carp pond freezes over only while snow lies", () => {
  afterAll(() => setSnowCoverFn(snowCover));

  it("deep winter without lying snow: open water", () => {
    expect(seasonAt(JAN).winter).toBeGreaterThan(0.9);
    withCover(0, () => expect(pondIce(JAN)).toBe(0));
    withCover(0.05, () => expect(pondIce(JAN)).toBe(0));
  });

  it("the reported day: early December, no snow, no ice — although the season already counts as winter", () => {
    expect(seasonAt(DEC).winter).toBeGreaterThan(0.02); // the old rule drew the ice from here on
    withCover(0, () => expect(pondIce(DEC)).toBe(0));
  });

  it("the ice comes with the snow and is full under a closed cover", () => {
    withCover(0.2, () => expect(pondIce(JAN)).toBeCloseTo(0.5, 5));
    withCover(0.35, () => expect(pondIce(JAN)).toBe(1));
    withCover(1, () => expect(pondIce(JAN)).toBe(1));
    let last = 0;
    for (let c = 0; c <= 1.0001; c += 0.05)
      withCover(c, () => {
        const v = pondIce(JAN);
        expect(v).toBeGreaterThanOrEqual(last);
        last = v;
      });
  });

  it("never outside winter, whatever the cover says", () => {
    withCover(1, () => expect(pondIce(JUL)).toBe(0));
  });

  it("drawPond uses it", () => {
    const src = readFileSync("src/game/render.ts", "utf8");
    expect(src).toContain("const frozen = pondIce(renderNow)");
    expect(src).not.toContain("sw.winter > 0.02");
  });
});
