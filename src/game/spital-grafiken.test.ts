/** Spital chain (Krankensaal → + Kapelle → + Wirtschaftshof): the approved paintings and masks, pinned.
 * Technical facts only — a passing test is never a visual approval (that is Stephan's, in the game Lovable's).
 * Notes, inventory and the open placement decision: docs/spital-grafiken-einbindung.md. */
import sharp from "sharp";
import path from "node:path";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { civicPaintings, nightPairs, spriteUrl, hasNightSprite, type CivicPainting } from "./building-sprites";
import { CIVIC_STAGES } from "./civic";
import type { Kind } from "./world";

/** The Spital stages among the civic paintings (the Waage chain has its own file, waage-grafiken.test.ts). */
type SpitalPainting = Extract<CivicPainting, `spital${string}`>;
const DIR = path.resolve(process.cwd(), "src/assets/sprites/cohesive");
const day = (k: SpitalPainting) => path.join(DIR, `${k}.webp`), night = (k: SpitalPainting) => path.join(DIR, "night", `${k}.webp`);
const sha256 = (f: string) => createHash("sha256").update(readFileSync(f)).digest("hex");
type Px = { w: number; h: number; d: Buffer };
const px = async (f: string): Promise<Px> => { const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { w: info.width, h: info.height, d: data }; };
const alpha = (p: Px, x: number, y: number) => p.d[(y * p.w + x) * 4 + 3]!;
const same = (a: Px, ax: number, ay: number, b: Px, bx: number, by: number) => { const i = (ay * a.w + ax) * 4, j = (by * b.w + bx) * 4; return a.d[i] === b.d[j] && a.d[i + 1] === b.d[j + 1] && a.d[i + 2] === b.d[j + 2] && a.d[i + 3] === b.d[j + 3]; };

/** The files Stephan approved (2026-12-01). A changed fingerprint means a changed painting: review it, never just update the hash. */
const APPROVED: Record<SpitalPainting, { day: string; night: string; size: [number, number] }> = {
  spital1: { day: "7e1355962107647019c9baff31ded36069b95c33b33d6feca8b91c52c4b42fc4", night: "c4093d15012c28f98d8cc2f1c93add37da55ab4afc97ac61639e09a7f579e17c", size: [480, 265] },
  spital2: { day: "8589a6be411d6f770988b3a00a31a06a479d5880e7266eb0d0aea82c5034d980", night: "b317e066f4a23759cc863988f5c2c935a48d202b09d366ea936674da137fccc5", size: [480, 277] },
  spital3: { day: "e67e5bf93469c2692dcd0e9896b7b927baab001e24c8bd367fc55bcf05e1e4ee", night: "b317e066f4a23759cc863988f5c2c935a48d202b09d366ea936674da137fccc5", size: [480, 277] },
};
const KEYS = Object.keys(APPROVED) as SpitalPainting[];
/** Stages 2 and 3 are 12 px taller than stage 1; the ground anchor is the bottom edge, so stage 1 sits 12 px lower in them. */
const RISE = 12;
/** Where the Wirtschaftshof may cover stage 2 (its module rectangle on the 480 × 277 canvas). */
const YARD = { x0: 270, y0: 163, x1: 407, y1: 276 };

describe("Spital paintings", () => {
  it("are exactly the approved files", () => {
    for (const k of KEYS) {
      expect(sha256(day(k)), `${k}: day painting differs from the approved file`).toBe(APPROVED[k].day);
      expect(sha256(night(k)), `${k}: mask differs from the approved file`).toBe(APPROVED[k].night);
    }
  });

  it("are registered with the chain's canvas, width and base, for civic stages only", () => {
    expect(Object.keys(civicPaintings).filter((k) => k.startsWith("spital")).sort()).toEqual([...KEYS].sort());
    for (const k of KEYS) {
      expect(CIVIC_STAGES as readonly string[]).toContain(k);
      const s = civicPaintings[k];
      expect(s.crop).toEqual([0, 0, ...APPROVED[k].size]);
      expect([s.width, s.base]).toEqual([26, 4]); // T8: one size for the whole chain
      expect(s.night).toBeTruthy();
    }
    const pairs = nightPairs().filter((p) => (KEYS as string[]).includes(p.key));
    expect(pairs.map((p) => p.key).sort()).toEqual([...KEYS].sort());
  });

  it("are the map pictures of their stage (G0): each stage is a Kind with its painting and its night mask", () => {
    for (const k of KEYS) {
      expect(spriteUrl(k as Kind)).toBe(civicPaintings[k].url);
      expect(hasNightSprite(k as Kind)).toBe(true);
    }
  });

  it("are lossless WebP with alpha on the shared 480-px canvas, flush at the bottom", async () => {
    for (const k of KEYS) {
      for (const f of [day(k), night(k)]) {
        const head = readFileSync(f).subarray(0, 16);
        expect(head.subarray(0, 4).toString("latin1") + head.subarray(8, 16).toString("latin1"), `${f}: not a lossless WebP`).toBe("RIFFWEBPVP8L");
        const m = await sharp(f).metadata();
        expect([m.width, m.height]).toEqual(APPROVED[k].size);
        expect(m.hasAlpha).toBe(true);
      }
      const p = await px(day(k));
      let bottom = false, topRow = false, left = p.w, right = -1;
      for (let x = 0; x < p.w; x++) { if (alpha(p, x, p.h - 1) > 0) bottom = true; if (alpha(p, x, 0) > 0) topRow = true; }
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (alpha(p, x, y) > 0) { if (x < left) left = x; if (x > right) right = x; }
      expect(bottom, `${k}: nothing stands on the bottom edge (ground anchor)`).toBe(true);
      expect(topRow, `${k}: empty rows above the painting`).toBe(true);
      expect(left, `${k}: the hall left its place on the canvas`).toBe(48);
      expect(right).toBeLessThan(p.w);
    }
  });

  it("stage 2 keeps every opaque pixel of the Krankensaal at the same place", async () => {
    const a = await px(day("spital1")), b = await px(day("spital2"));
    expect(b.h - a.h).toBe(RISE);
    let opaque = 0, kept = 0, edge = 0, edgeChanged = 0;
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const al = alpha(a, x, y); if (!al) continue;
      const eq = same(a, x, y, b, x, y + RISE);
      if (al === 255) { opaque++; if (eq) kept++; } else { edge++; if (!eq) edgeChanged++; }
    }
    expect(opaque).toBe(51147);
    expect(kept).toBe(opaque);
    // anti-aliased edge pixels blend with the chapel only where it stands behind them
    expect(edge).toBe(903);
    expect(edgeChanged).toBe(147);
  });

  it("stage 3 changes stage 2 only where the Wirtschaftshof stands", async () => {
    const a = await px(day("spital2")), b = await px(day("spital3"));
    expect([b.w, b.h]).toEqual([a.w, a.h]);
    let outside = 0, inside = 0;
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      if (!alpha(a, x, y) && !alpha(b, x, y)) continue; // colour below alpha 0 is not part of the painting
      if (same(a, x, y, b, x, y)) continue;
      if (x >= YARD.x0 && x <= YARD.x1 && y >= YARD.y0 && y <= YARD.y1) inside++; else outside++;
    }
    expect(outside).toBe(0);
    expect(inside).toBeGreaterThan(0);
  });

  it("masks follow the chain: the hall's windows stay aligned, the yard adds no light", async () => {
    const m1 = await px(night("spital1")), m2 = await px(night("spital2")), m3 = await px(night("spital3"));
    let lit1 = 0, aligned = 0;
    for (let y = 0; y < m1.h; y++) for (let x = 0; x < m1.w; x++) if (alpha(m1, x, y)) { lit1++; if (same(m1, x, y, m2, x, y + RISE)) aligned++; }
    expect(lit1).toBe(1569);
    expect(aligned).toBe(lit1);
    expect(Buffer.compare(m2.d, m3.d)).toBe(0); // stage 3 = stage 2: the Wirtschaftshof is unlit
    // no light on anything but fully opaque wall, and none under the yard
    for (const k of KEYS) {
      const d = await px(day(k)), m = await px(night(k));
      let off = 0;
      for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (alpha(m, x, y) && alpha(d, x, y) !== 255) off++;
      expect(off, `${k}: light outside the opaque building`).toBe(0);
    }
    const s2 = await px(day("spital2")), s3 = await px(day("spital3"));
    let underYard = 0;
    for (let y = YARD.y0; y <= YARD.y1; y++) for (let x = YARD.x0; x <= YARD.x1; x++) if (alpha(m3, x, y) && !same(s2, x, y, s3, x, y)) underYard++;
    expect(underYard).toBe(0);
  });

  it("stands inside the 1×1 tile at k = 18.5 px (T11) in every stage", async () => {
    const K = 18.5, CX = 240;
    for (const k of KEYS) {
      const p = await px(day(k));
      let worst = Infinity;
      for (let x = 0; x < p.w; x++) {
        let low = -1;
        for (let y = p.h - 1; y >= 0; y--) if (alpha(p, x, y) > 127) { low = y; break; }
        if (low < 0) continue;
        // the lowest opaque pixel of a column is ground contact only below the roofs: columns whose lowest pixel
        // lies in the upper half belong to parts that hang over other parts and are covered by their neighbours
        const h = p.h - 1 - low; if (h > 4 * K * 2) continue;
        const half = h <= 4 * K ? 8 * K + 2 * h : 16 * K - 2 * (h - 4 * K);
        worst = Math.min(worst, half - Math.abs(x + 0.5 - CX));
      }
      expect(worst, `${k}: ground contact leaves the tile`).toBeGreaterThanOrEqual(0);
    }
  });
});
