import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildingPicture } from "./assets";
import { nightPairs } from "./building-sprites";
import { ROOFS, roofPolygons } from "./roof-areas";
import { recolorRows } from "./season-art";

/** Snow on buildings lies on the recorded roof areas only: no line across the picture, no white walls. */
const WINTER = { winter: 1, spring: 0, summer: 0, autumn: 0 };
/** Building paintings without a roof. */
const ROOFLESS = new Set(["fence", "campfire"]);
const nameOf = (url: string) => url.slice(url.lastIndexOf("/") + 1).replace(/\.webp.*$/, "");
/** Size of a WebP file (lossy, lossless or extended header). */
function sizeOf(path: string): [number, number] {
  const b = readFileSync(path),
    kind = b.toString("latin1", 12, 16);
  if (kind === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === "VP8L") {
    const v = b.readUInt32LE(21);
    return [1 + (v & 0x3fff), 1 + ((v >>> 14) & 0x3fff)];
  }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}
const fileOf = (name: string) => {
  for (const dir of ["cohesive/", "mark/", "wayside/", ""]) {
    const p = `src/assets/sprites/${dir}${name}.webp`;
    try {
      readFileSync(p);
      return p;
    } catch {
      /* next folder */
    }
  }
  throw new Error(`no picture for ${name}`);
};

describe("roof areas", () => {
  it("every building painting has its roofs recorded", () => {
    const days = nightPairs().map((p) => p.day),
      names = [...new Set(days.map(nameOf))];
    expect(days.filter((u) => buildingPicture(u) !== nameOf(u))).toEqual([]); // the game finds the entry by the picture's URL
    expect(names.length).toBeGreaterThan(100);
    expect(names.filter((n) => !ROOFLESS.has(n) && !roofPolygons(n))).toEqual([]);
  });
  it("every entry fits its picture", () => {
    for (const name of Object.keys(ROOFS)) {
      const [w, h] = sizeOf(fileOf(name)),
        polygons = roofPolygons(name)!;
      expect(polygons[0]!.cut, name).toBe(false);
      for (const { points } of polygons) {
        expect(points.length, name).toBeGreaterThanOrEqual(3);
        for (const [x, y] of points) {
          expect(Number.isFinite(x) && Number.isFinite(y), name).toBe(true);
          expect(
            x >= -12 && x <= w + 12 && y >= -12 && y <= h,
            `${name}: ${x},${y} in ${w}x${h}`,
          ).toBe(true);
        }
      }
    }
  });
  it("unknown pictures have none", () => {
    expect(roofPolygons("boulder")).toBeNull();
    expect(roofPolygons("toString")).toBeNull();
  });
});

describe("snow on buildings", () => {
  const W = 8,
    H = 100,
    picture = () => {
      const d = new Uint8ClampedArray(W * H * 4);
      for (let i = 0; i < d.length; i += 4) d.set([150, 90, 60, 255], i);
      return d;
    };
  const red = (d: Uint8ClampedArray, x: number, y: number) => d[(y * W + x) * 4]!;
  it("lies on the roof at any height and leaves the walls as they are", () => {
    const roof = new Uint8Array(W * H);
    for (let y = 70; y < 90; y++) roof.fill(255, y * W, y * W + 4);
    const d = picture();
    recolorRows(d, W, H, 0, H, "building", WINTER, 1, null, roof);
    expect(red(d, 1, 80)).toBeGreaterThan(200);
    expect(red(d, 6, 80)).toBe(150);
    expect(red(d, 1, 10)).toBe(150);
  });
  it("covers dark slate too", () => {
    const d = new Uint8ClampedArray([40, 44, 52, 255]);
    recolorRows(d, 1, 1, 0, 1, "building", WINTER, 1, null, new Uint8Array([255]));
    expect(d[0]).toBeGreaterThan(150);
  });
  it("pictures without a roof fade out downwards without a line", () => {
    const d = picture();
    recolorRows(d, W, H, 0, H, "building", WINTER, 1, null);
    expect(red(d, 0, 0)).toBeGreaterThan(200);
    expect(red(d, 0, H - 1)).toBe(150);
    for (let y = 1; y < H; y++)
      expect(Math.abs(red(d, 0, y) - red(d, 0, y - 1))).toBeLessThanOrEqual(4);
  });
  it("roofs stay as they are without snow", () => {
    const d = picture();
    recolorRows(d, W, H, 0, H, "building", WINTER, 0, null, new Uint8Array(W * H).fill(255));
    expect(d).toEqual(picture());
  });
});
