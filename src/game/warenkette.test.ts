import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CHAINS, chainOf, workplacesOf } from "./goods";
import { townOf } from "./people";
import { answers, KINDS } from "./__ref/warenkette-faelle";

// FT5-4: the chain of the building window no longer comes from the derived larder. warenkette.json was written by the old
// code (chainOf over larderOf); the present code must give every answer exactly — never rewrite the file from new code.
const old = JSON.parse(readFileSync(new URL("./__ref/warenkette.json", import.meta.url), "utf8")) as Record<string, (string | null)[]>;
describe("supply chain: exactly as before FT5-4", () => {
  it("every answer in 54 villages and 60 made-up cases", () => {
    const now = answers((k, t, _s, seeds, at, people) => chainOf(k, t, workplacesOf(townOf(_s, seeds, at), seeds, at), people), chainOf);
    expect(Object.keys(now)).toEqual(Object.keys(old));
    for (const [name, list] of Object.entries(now)) expect(list, name).toEqual(old[name]);
  });
  it("the comparison covers every kind of every chain, missing steps and complete chains", () => {
    for (const k of new Set(CHAINS.flat(2))) expect(KINDS).toContain(k);
    const all = Object.values(old).flat() as string[];
    for (const k of new Set(CHAINS.flat(2))) {
      const mine = all.filter((x) => x.startsWith(`${k}@`));
      expect(mine.some((x) => / -/.test(x)), `${k}: a missing step`).toBe(true);
      expect(mine.some((x) => !/ -/.test(x)), `${k}: complete`).toBe(true);
    }
  });
});
