/** Steingrube: the approved painting (field of boulders), pinned. It replaces the provisional collage by file only —
 * registry entry, size, anchor, shadow rule and the unlit decision stay as they were.
 * Technical facts only — a passing test is never a visual approval (that is Stephan's, in the game Lovable's).
 * Notes, deviations and open checks: docs/steingrube-grafik-einbindung.md. */
import sharp from "sharp";
import path from "node:path";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { nightPairs, spriteUrl, hasNightSprite, needsGroundShadow, civicPaintings } from "./building-sprites";
import { SPECIAL_KIND } from "./world";
import { STEINGRUBE } from "./resources";

const DIR = path.resolve(process.cwd(), "src/assets/sprites/cohesive");
const FILE = path.join(DIR, "quarry.webp");
/** The file Stephan approved (2026-12-01). A changed fingerprint means a changed painting: review it, never just update the hash. */
const APPROVED = "664c46b3eb1a340a93061cdbe1e1bac052a3ac6589a03c524b04021b9d74ce52";
const W = 480, H = 397, K = 20;   // guideline T2/T3/T9: canvas and scale of the Steingrube (width 24, base 4)
const lock = JSON.parse(readFileSync(path.resolve(process.cwd(), "src/game/night-masks.lock.json"), "utf8")) as Record<string, { day: string; night: string | null; technical: string; visual: string; decision: string; note: string }>;

describe("Steingrube painting", () => {
  it("is exactly the approved file", () => {
    expect(createHash("sha256").update(readFileSync(FILE)).digest("hex")).toBe(APPROVED);
  });

  it("is a lossless RGBA WebP of 480 × 397 px with a real alpha channel", async () => {
    const bytes = readFileSync(FILE);
    expect(bytes.subarray(0, 4).toString("latin1")).toBe("RIFF");
    expect(bytes.subarray(8, 16).toString("latin1")).toBe("WEBPVP8L");   // VP8L = lossless bitstream, not VP8 (lossy) or animation
    const meta = await sharp(FILE).metadata();
    expect([meta.format, meta.width, meta.height, meta.channels, meta.hasAlpha]).toEqual(["webp", W, H, 4, true]);
    const { data } = await sharp(FILE).raw().toBuffer({ resolveWithObject: true });
    let clear = 0, solid = 0, soft = 0;
    for (let i = 3; i < data.length; i += 4) { const a = data[i]!; if (a === 0) clear++; else if (a === 255) solid++; else soft++; }
    expect([clear, solid, soft]).toEqual([94193, 89357, 7010]);
    for (const [x, y] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]] as const) expect(data[(y * W + x) * 4 + 3]).toBe(0);   // free corners: no background plate
  });

  it("stands on the ground anchor and inside the 1×1 tile (guideline T10, T11)", async () => {
    const { data } = await sharp(FILE).raw().toBuffer({ resolveWithObject: true });
    const a = (x: number, y: number) => data[(y * W + x) * 4 + 3]!;
    // T10: the foremost ground point touches the bottom edge between 40 % and 60 % of the width
    const bottom: number[] = [];
    for (let x = 0; x < W; x++) if (a(x, H - 1) > 0) bottom.push(x);
    expect([bottom[0], bottom.at(-1)]).toEqual([282, 287]);
    expect(bottom[0]! / W).toBeGreaterThanOrEqual(0.4);
    expect(bottom.at(-1)! / W).toBeLessThanOrEqual(0.6);
    // T11: nothing reaches below the front edges of the tile rhombus (centre x 240, y H − 4k; half width 16k, half height 8k)
    const cy = H - 4 * K;
    let worst = -Infinity;
    for (let x = 0; x < W; x++) {
      let low = -1;
      for (let y = H - 1; y >= 0; y--) if (a(x, y) > 0) { low = y; break; }
      if (low < 0) continue;
      worst = Math.max(worst, low - (cy + 8 * K * (1 - Math.abs(x - 240) / (16 * K))));
    }
    expect(worst).toBeLessThanOrEqual(0);
  });

  it("keeps the registry entry of the Steingrube: same kind, canvas, width, base, shadow rule; unlit", () => {
    expect(SPECIAL_KIND[STEINGRUBE]).toBe("quarry");
    const p = nightPairs().filter((x) => x.key === "quarry");
    expect(p).toHaveLength(1);
    expect(p[0]!.crop).toEqual([0, 0, W, H]);
    expect(p[0]!.night).toBeNull();
    expect(p[0]!.mirror).toBe(false);
    expect(spriteUrl("quarry")).toBe(p[0]!.day);
    expect(hasNightSprite("quarry")).toBe(false);
    expect(needsGroundShadow("quarry", undefined, 0)).toBe(false);   // as before the exchange (open point T12, see the notes)
    expect(Object.keys(civicPaintings)).not.toContain("quarry");
    const src = readFileSync(path.resolve(process.cwd(), "src/game/building-sprites.ts"), "utf8");
    expect(src).toContain("quarry: { url: quarryImg, night: null, crop: [0, 0, 480, 397], width: 24, base: 4 },");
    expect(src).not.toMatch(/PROVISIONAL/);
  });

  it("is the only Steingrube asset: source and preview files of the delivery are not in the repository", () => {
    const tracked = execFileSync("git", ["ls-files"], { cwd: process.cwd(), encoding: "utf8", maxBuffer: 64e6 }).split("\n");
    expect(tracked.filter((f) => /quarry/i.test(path.basename(f)) && /\.(png|webp|jpe?g|avif|gif)$/i.test(f))).toEqual(["src/assets/sprites/cohesive/quarry.webp"]);
    expect(readdirSync(DIR).filter((f) => /quarry/i.test(f))).toEqual(["quarry.webp"]);
    expect(readdirSync(path.join(DIR, "night")).filter((f) => /quarry/i.test(f))).toEqual([]);
  });

  it("is recorded in the lock as approved and deliberately unlit, without claiming an in-game inspection", () => {
    const e = lock["quarry"]!;
    expect(e.day).toBe(APPROVED.slice(0, 16));
    expect([e.night, e.technical, e.visual, e.decision]).toEqual([null, "pass", "inspected", "unlit"]);
    expect(e.note).toMatch(/Stephan Dörner am 01\.12\.2026/);
    expect(e.note).toMatch(/Keine Prüfung im Figuren-Labor oder im Spiel/);
    expect(e.note).not.toMatch(/Collage|vorläufig/i);
  });
});
