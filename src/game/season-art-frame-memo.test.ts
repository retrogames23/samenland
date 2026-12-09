import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * season-art.ts derives season weights, snow cover and season key once per frame instead of once per seasonalImage()
 * call. These tests hold what seasonalImage() works with (artSeason) against the three functions of season.ts called
 * afresh — at every point where the moment, the map, the lab desk or the weather preview changes — and count that a
 * frame really derives them only once. Canvas faked as in season-art-standin.test.ts.
 */
type Art = typeof import("./season-art");
type SeasonMod = typeof import("./season");
let art: Art, season: SeasonMod, time: typeof import("./time"), lab: typeof import("./lab-ctl"), weather: typeof import("./weather");
let T = 0;
const count = { seasonAt: 0, snowCoverAt: 0, seasonKey: 0 };

const fakeCanvas = () => ({ width: 0, height: 0, getContext: () => ({
  drawImage: () => {},
  getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4).fill(200) }),
  putImageData: () => {},
}) });
const image = (h = 48) => ({ naturalWidth: 8, naturalHeight: h }) as unknown as HTMLImageElement;
const frame = (t: number) => { T = t; art.setArtTime(t); };
/** The three values computed afresh by season.ts for the frame's moment, under whatever state is applied right now. */
const fresh = () => ({ w: season.seasonAt(T), sc: season.snowCoverAt(T), key: season.seasonKey(T) });
const used = () => { const s = art.artSeason(); return { w: { ...s.w }, sc: s.sc, key: s.key }; };
const agree = () => { const u = used(); expect(u).toEqual(fresh()); expect(used()).toEqual(u); return u; };
const U = (y: number, m: number, d: number, h = 12) => Date.UTC(y, m - 1, d, h);

beforeEach(async () => {
  vi.resetModules();
  count.seasonAt = count.snowCoverAt = count.seasonKey = 0;
  vi.stubGlobal("document", { createElement: fakeCanvas });
  vi.stubGlobal("location", { search: "" }); // season.ts reads the lab's pinned season only in a browser
  // season-art's own three calls are counted; season.ts's internal calls (seasonKey → seasonAt …) are not
  vi.doMock("./season", async (orig) => {
    const m = await orig<SeasonMod>();
    return {
      ...m,
      seasonAt: (n: number) => { count.seasonAt++; return m.seasonAt(n); },
      snowCoverAt: (n: number) => { count.snowCoverAt++; return m.snowCoverAt(n); },
      seasonKey: (n: number) => { count.seasonKey++; return m.seasonKey(n); },
    };
  });
  art = await import("./season-art");
  season = await vi.importActual<SeasonMod>("./season");
  time = await import("./time");
  lab = await import("./lab-ctl");
  weather = await import("./weather"); // registers the real snow cover
  time.setRealm("europe"); lab.resetLab(); weather.setWeatherPreview(null);
});
afterEach(() => { lab.resetLab(); weather.setWeatherPreview(null); time.setRealm("europe"); vi.doUnmock("./season"); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("frame season: equal to season.ts", () => {
  it("winter, spring, summer and autumn", () => {
    const seen = new Set<string>();
    for (const [m, s] of [[1, "winter"], [4, "spring"], [7, "summer"], [10, "autumn"]] as const) {
      frame(U(2027, m, 15));
      const u = agree();
      expect(u.w[s]).toBe(1);
      seen.add(u.key);
    }
    expect(seen.size).toBeGreaterThanOrEqual(3); // spring carries no own digit only where summer does: keys differ per look
  });
  it("across every season change: before, at the edges of and through the 14-day crossfade", () => {
    for (const m of [3, 6, 9, 12]) {
      const first = U(2027, m, 1, 0), DAY = 864e5;
      for (const d of [-8, -7, -7 + 1 / 864e5, -3.5, -0.001, 0, 0.001, 3.5, 7, 7 + 1 / 864e5, 8]) { frame(first + d * DAY); agree(); }
    }
    frame(U(2027, 3, 1, 0)); // mid-crossfade winter → spring: both halves in the weights and the key
    const mid = agree();
    expect(mid.w.winter).toBeCloseTo(0.5, 10); expect(mid.w.spring).toBeCloseTo(0.5, 10);
  });
  it("consecutive frames with different timestamps never see the previous frame's season", () => {
    frame(U(2027, 1, 15)); const a = agree();
    frame(U(2027, 7, 15)); const b = agree();
    expect(b.w.summer).toBe(1); expect(b.key).not.toBe(a.key);
    frame(U(2027, 1, 15)); expect(agree()).toEqual(a);
    // minute by minute through the last hour before and the first after a season change begins
    for (let t = U(2027, 2, 22, 0) - 3.6e6; t <= U(2027, 2, 22, 0) + 3.6e6; t += 60000) { frame(t); agree(); }
    // and a whole year day by day (real weather: snowfall, thaw and cover steps come and go)
    for (let t = U(2026, 9, 1); t < U(2027, 9, 1); t += 864e5) { frame(t); agree(); }
  });
  it("the snow cover at the borders of its key steps", () => {
    frame(U(2027, 1, 15)); // deep winter: weights fixed, only the cover moves the key
    let prev = "";
    const keys: string[] = [];
    for (const c of [0, 0.0624, 0.0626, 0.1874, 0.1876, 0.4374, 0.4376, 0.5, 0.9374, 0.9376, 1]) {
      season.setSnowCoverFn(() => c); // a new cover within the same frame
      const u = agree();
      expect(u.sc).toBe(c);
      expect(u.key.split(":")[1]).toBe(String(Math.round(c * 8)));
      if (u.key !== prev) keys.push(u.key);
      prev = u.key;
    }
    expect(keys.map((k) => k.split(":")[1])).toEqual(["0", "1", "2", "3", "4", "7", "8"]); // a new key exactly where round(cover × 8) moves
  });
});

describe("frame season: state that changes without a new frame", () => {
  it("weather preview switched on and off inside a frame (lab cabinet cards)", () => {
    // a winter day on which the real cover is not already full, so the snow preview makes a difference
    let t = U(2027, 1, 1);
    for (let i = 0; i < 80 && season.snowCoverAt(t) > 0.5; i++) t += 864e5;
    expect(season.snowCoverAt(t)).toBeLessThanOrEqual(0.5);
    frame(t);
    const plain = agree();
    weather.setWeatherPreview("snow");
    const snowed = agree();
    expect(snowed.sc).toBe(season.seasonAt(t).winter);
    expect(snowed.sc).toBeGreaterThan(plain.sc);
    expect(snowed.key).not.toBe(plain.key);
    weather.setWeatherPreview("storm"); expect(agree()).toEqual(plain);
    weather.setWeatherPreview("snow");  expect(agree()).toEqual(snowed);
    weather.setWeatherPreview(null);    expect(agree()).toEqual(plain);
  });
  it("the lab desk's pinned season, set and cleared at one and the same moment", () => {
    time.setRealm("lab");
    frame(U(2027, 7, 15));
    expect(agree().w.summer).toBe(1);
    lab.setLabSeason("winter"); expect(agree().w.winter).toBe(1);
    lab.setLabSeason("autumn"); expect(agree().w.autumn).toBe(1);
    lab.setLabWeather("snow");  agree();
    lab.setLabSeason(null);     expect(agree().w.summer).toBe(1);
    lab.setLabWeather(null);    agree();
  });
  it("a pinned lab season never reaches a public map", () => {
    time.setRealm("lab"); lab.setLabSeason("winter");
    frame(U(2027, 7, 15));
    expect(agree().w.winter).toBe(1);
    time.setRealm("europe");
    expect(agree().w.summer).toBe(1);
    time.setRealm("lab");
    expect(agree().w.winter).toBe(1);
  });
  it("a map change at the identical moment, there and back", () => {
    frame(U(2027, 1, 15));
    const eu = agree();
    const seen = new Set([eu.key]);
    for (const r of ["asia", "us-west", "us-east", "europe-2", "lab", "europe"] as const) { time.setRealm(r); seen.add(agree().key); }
    expect(seen.size).toBeGreaterThan(1); // the biome is part of the key: another map, another key at the same moment
    expect(agree()).toEqual(eu);
  });
});

describe("frame season: derived once per frame", () => {
  it("many seasonalImage calls in a frame cost one derivation; the next frame one more", () => {
    season.setSnowCoverFn(() => 0.3); // a plain cover, so the only seasonAt calls counted are season-art's own (weather.ts asks it too)
    frame(U(2027, 1, 15));
    count.seasonAt = count.snowCoverAt = count.seasonKey = 0;
    const ims = [image(), image(), image(96), image(24)];
    for (let i = 0; i < 25; i++) for (const im of ims) for (const role of ["leaf", "ground", "building", "fir", "water"] as const) art.seasonalImage(im, role);
    expect(count).toEqual({ seasonAt: 1, snowCoverAt: 1, seasonKey: 1 });
    frame(U(2027, 1, 15)); // the same timestamp again is still a new frame
    art.seasonalImage(ims[0]!, "leaf"); art.seasonalImage(ims[1]!, "leaf");
    expect(count).toEqual({ seasonAt: 2, snowCoverAt: 2, seasonKey: 2 });
    frame(U(2027, 1, 15) + 16);
    art.seasonalImage(ims[0]!, "leaf");
    expect(count).toEqual({ seasonAt: 3, snowCoverAt: 3, seasonKey: 3 });
  });
  it("all sprites of a frame are recoloured for the same key, and a changed cover inside the frame for the new one", () => {
    frame(U(2027, 1, 15));
    season.setSnowCoverFn(() => 0.25);
    const a = image(24), b = image(24);
    const finish = (im: HTMLImageElement) => { for (let i = 0; i < 50; i++) { art.setArtTime(T); const r = art.seasonalImage(im, "leaf"); if (!art.lastWasProvisional()) return r; } throw new Error("never finished"); };
    const a1 = finish(a), b1 = finish(b);
    expect(art.seasonalImage(a, "leaf")).toBe(a1); expect(art.seasonalImage(b, "leaf")).toBe(b1);
    season.setSnowCoverFn(() => 1); // new key, no new frame
    const before = art.seasonArtStats(a).cached;
    const now1 = art.seasonalImage(a, "leaf");
    // the new key was asked for at once: either its surface is already there, or the old one stands in and says so
    if (art.lastWasProvisional()) expect(now1).toBe(a1); else expect(now1).not.toBe(a1);
    const a2 = finish(a);
    expect(a2).not.toBe(a1);
    expect(art.seasonArtStats(a).cached).toBe(before + 1);
    expect(art.seasonalImage(b, "leaf")).not.toBe(b1); // the other sprite follows the same new key
  });
});
