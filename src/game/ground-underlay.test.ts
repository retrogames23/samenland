import { describe, expect, it } from "vitest";
import { meanTone, underlayPixels, type Rgb } from "./ground-underlay";

describe("ground underlay", () => {
  it("takes the mean colour of a texture sample", () => {
    expect(meanTone([10, 20, 30, 255, 30, 40, 50, 255])).toEqual([20, 30, 40]);
    expect(meanTone([])).toEqual([122, 138, 80]);
  });
  it("gives every tile its own colour, with one tile of the neighbours as rim", () => {
    const tone = (x: number, y: number): Rgb => [x, y, 0], px = underlayPixels(32, 48, 16, 1024, tone);
    const at = (i: number, j: number) => [...px.slice((j * 18 + i) * 4, (j * 18 + i) * 4 + 4)];
    expect(px.length).toBe(18 * 18 * 4);
    expect(at(1, 1)).toEqual([32, 48, 0, 255]);
    expect(at(0, 0)).toEqual([31, 47, 0, 255]);
    expect(at(17, 17)).toEqual([48, 64, 0, 255]);
  });
  it("never asks for a tile outside the map", () => {
    const seen: number[] = [];
    for (const o of [0, 1008]) underlayPixels(o, o, 16, 1024, (x, y) => { seen.push(x, y); return [0, 0, 0]; });
    expect(Math.min(...seen)).toBe(0); expect(Math.max(...seen)).toBe(1023);
  });
});
