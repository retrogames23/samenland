// A woman mayor on horseback was drawn with the messenger's sheet — a bearded man in a hat (player report, 12/2026).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

/** Canvas size from a WebP header (VP8X, lossy VP8 or lossless VP8L). */
function webpSize(file: string): [number, number] {
  const b = readFileSync(file);
  expect(b.toString("ascii", 0, 4)).toBe("RIFF"); expect(b.toString("ascii", 8, 12)).toBe("WEBP");
  const kind = b.toString("ascii", 12, 16);
  if (kind === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === "VP8L") { const v = b.readUInt32LE(21); return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)]; }
  throw new Error(`unknown WebP chunk ${kind}`);
}
const DIR = "src/assets/sprites/";
const render = readFileSync("src/game/render.ts", "utf8"), sprites = readFileSync("src/game/nature-sprites.ts", "utf8");

describe("the mounted Schulzin", () => {
  it("has her own sheets with exactly the frame layout of the shared rider (same trot, same ground line)", () => {
    expect(webpSize(`${DIR}rider-f.webp`)).toEqual(webpSize(`${DIR}rider.webp`));
    expect(webpSize(`${DIR}rider-f-back.webp`)).toEqual(webpSize(`${DIR}rider-back.webp`));
    expect(webpSize(`${DIR}rider.webp`)[0] % 4).toBe(0);
    expect(webpSize(`${DIR}rider-back.webp`)[0] % 4).toBe(0);
  });
  it("riderImage picks by view and by sex, and her sheets are fetched up front like his (no man while they load)", () => {
    expect(sprites).toContain("export const riderImage = (back: boolean, female = false) => img(female ? (back ? riderFBackUrl : riderFUrl) : back ? riderBackUrl : riderUrl);");
    expect(sprites).toContain("img(riderUrl); img(riderBackUrl); img(riderFUrl); img(riderFBackUrl);");
  });
  it("every mounted mayor is drawn by his or her own sex — in both places a person is drawn (lit and plain pass)", () => {
    const calls = render.match(/q\.mounted \? drawRider\([^;]*?\)(?= : drawPerson)/g) ?? [];
    expect(calls).toHaveLength(2);
    for (const c of calls) expect(c.endsWith('q.walking ? t * 0.8 : 0, q.p.sex === "f")')).toBe(true);
    expect(render).toContain("function drawRider(c: C, x: number, y: number, dx: number, dy: number, sd: number, t: number, female = false) {");
    expect(render).toContain("im = riderImage(away, female);");
  });
  it("the messenger, the trader on the road and St Martin keep the man's sheet", () => {
    const others = (render.match(/drawRider\([^;\n]*?\)/g) ?? []).filter((c) => !c.includes("q.dir[0]") && !c.startsWith("drawRider(c: C"));
    expect(others.length).toBeGreaterThanOrEqual(5);
    for (const c of others) expect(c).not.toContain("sex");
    expect(render).toContain("const away = dy < -0.15 * Math.abs(dx), im = riderImage(away);\n  if (!im) return;\n  const H = 11, fw = im.naturalWidth / 4, W = (fw / im.naturalHeight) * H, nh = im.naturalHeight;"); // the herald
  });
});
