/** Waage chain (Waagehaus → + Tretradkran): the paintings and masks Stephan chose, pinned.
 * Technical facts only — a passing test is never a visual approval (that is Stephan's, in the game Lovable's).
 * Notes, deviations and the open placement decision: docs/waage-grafiken-einbindung.md. */
import sharp from "sharp";
import path from "node:path";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { civicPaintings, nightPairs, spriteUrl, hasNightSprite, type CivicPainting } from "./building-sprites";
import { CIVIC_STAGES } from "./civic";
import type { Kind } from "./world";

type WaagePainting = Extract<CivicPainting, `waage${string}`>;
const DIR = path.resolve(process.cwd(), "src/assets/sprites/cohesive");
const day = (k: WaagePainting) => path.join(DIR, `${k}.webp`), night = (k: WaagePainting) => path.join(DIR, "night", `${k}.webp`);
const sha256 = (f: string) => createHash("sha256").update(readFileSync(f)).digest("hex");
type Px = { w: number; h: number; d: Buffer };
const px = async (f: string): Promise<Px> => { const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { w: info.width, h: info.height, d: data }; };
const alpha = (p: Px, x: number, y: number) => p.d[(y * p.w + x) * 4 + 3]!;

/** The files of 2026-12-01. A changed fingerprint means a changed painting: review it, never just update the hash. */
const CHOSEN: Record<WaagePainting, { day: string; night: string }> = {
  waage1: { day: "45f63dde729fc5478d0983935b8ecd07f9b121845ba877bfbf1b75721130ad1a", night: "59fa82e3cc8eafbad3221ec05dc6e9b2aed36f4efa3647930169241c615d3cb3" },
  waage2: { day: "ec6c1d3fd22a6f84e2b341a234a27c028c9491fbd44f0f393015a9c4ce834448", night: "59fa82e3cc8eafbad3221ec05dc6e9b2aed36f4efa3647930169241c615d3cb3" },
};
const KEYS = Object.keys(CHOSEN) as WaagePainting[];
const SIZE: [number, number] = [480, 361];
/** Everything left of this column is the Waagehaus and must not change between the stages; the crane starts at 348. */
const CRANE_X0 = 340;

describe("Waage paintings", () => {
  it("are exactly the chosen files", () => {
    for (const k of KEYS) {
      expect(sha256(day(k)), `${k}: day painting differs from the chosen file`).toBe(CHOSEN[k].day);
      expect(sha256(night(k)), `${k}: mask differs from the chosen file`).toBe(CHOSEN[k].night);
    }
  });

  it("are registered with the chain's canvas, width and base, for civic stages only", () => {
    expect(Object.keys(civicPaintings).filter((k) => k.startsWith("waage")).sort()).toEqual([...KEYS].sort());
    for (const k of KEYS) {
      expect(CIVIC_STAGES as readonly string[]).toContain(k);
      const s = civicPaintings[k];
      expect(s.crop).toEqual([0, 0, ...SIZE]);
      expect([s.width, s.base]).toEqual([24, 4]); // E6: Waage width 24, one size for the whole chain
      expect(s.night).toBeTruthy();
    }
    expect(nightPairs().filter((p) => (KEYS as string[]).includes(p.key)).map((p) => p.key).sort()).toEqual([...KEYS].sort());
  });

  it("are the map pictures of their stage (G0): each stage is a Kind with its painting and its night mask", () => {
    for (const k of KEYS) {
      expect(spriteUrl(k as Kind)).toBe(civicPaintings[k].url);
      expect(hasNightSprite(k as Kind)).toBe(true);
    }
  });

  it("are lossless WebP with alpha on the shared 480-px canvas, flush at top and bottom", async () => {
    for (const k of KEYS) {
      const head = readFileSync(day(k)).subarray(0, 16).toString("latin1");
      expect(head.slice(0, 4) + head.slice(8, 16), `${k}: not a lossless WebP`).toBe("RIFFWEBPVP8L");
      const p = await px(day(k));
      expect([p.w, p.h]).toEqual(SIZE);
      let top = false, bottom = false, clear = 0;
      for (let x = 0; x < p.w; x++) { top ||= alpha(p, x, 0) > 0; bottom ||= alpha(p, x, p.h - 1) > 0; }
      for (let i = 3; i < p.d.length; i += 4) if (p.d[i] === 0) clear++;
      expect(top && bottom, `${k}: not flush`).toBe(true);
      expect(clear, `${k}: no transparent background`).toBeGreaterThan(p.w * p.h * 0.3);
    }
  });

  it("stage 2 keeps every pixel of the Waagehaus and adds the crane only right of it", async () => {
    const a = await px(day("waage1")), b = await px(day("waage2"));
    let house = 0, changedHouse = 0, changedLeft = 0, added = 0;
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const i = (y * a.w + x) * 4;
      const eq = a.d[i] === b.d[i] && a.d[i + 1] === b.d[i + 1] && a.d[i + 2] === b.d[i + 2] && a.d[i + 3] === b.d[i + 3];
      if (a.d[i + 3]! > 0) { house++; if (!eq) changedHouse++; }
      if (!eq) { if (x < CRANE_X0) changedLeft++; else added++; }
    }
    expect(house).toBe(80800);
    expect(changedHouse, "a pixel of the Waagehaus changed in stage 2").toBe(0);
    expect(changedLeft, `a pixel left of x = ${CRANE_X0} differs`).toBe(0);
    expect(added).toBe(15361); // the crane module: shaft, roof, jib, rope, bale, two barrels
  });

  it("both stages share one mask: two windows and the lantern, nothing on the crane, nothing off the painting", async () => {
    expect(readFileSync(night("waage2")).equals(readFileSync(night("waage1")))).toBe(true); // own file, same light
    const m = await px(night("waage2")), d = await px(day("waage2"));
    expect([m.w, m.h]).toEqual(SIZE);
    let lit = 0, onCrane = 0, off = 0;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      if (alpha(m, x, y) <= 24) continue;
      lit++; if (x >= CRANE_X0) onCrane++; if (alpha(d, x, y) <= 8) off++;
    }
    expect(lit).toBe(625);
    expect(onCrane).toBe(0);
    expect(off).toBe(0);
  });
});
