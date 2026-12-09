import { describe, it, expect } from "vitest";
import {
  devPlaces,
  devSlots,
  devRounds,
  parseStubeDev,
  DEV_FILLS,
  STUBE_DEV_MARK,
} from "./stube-dev";
import { STUBE_SLOTS, PATRICIAN_SLOTS, FURNITURE, stubeFigureKey, BODY_ANCHORS } from "./stube";

const total = (s: Record<string, number>) => Object.values(s).reduce((a, b) => a + b, 0);
const key = (pl: { spot: string; slot: number }) => `${pl.spot}:${pl.slot}`;

describe("Schaukasten dev fill (development only)", () => {
  it("parses the query and stays off without a check parameter", () => {
    expect(parseStubeDev("")).toBeNull();
    expect(parseStubeDev("?anchors")).toBeNull();
    expect(parseStubeDev("?fill=nonsense")).toBeNull();
    expect(
      parseStubeDev("?fill=full&round=3&spots=bed,table&kind=patrician&way=gateway&light=night"),
    ).toEqual({
      fill: "full",
      round: 3,
      spots: ["bed", "table"],
      kind: "patrician",
      way: "gateway",
      light: "night",
    });
    expect(parseStubeDev("?light=dusk")?.fill).toBeNull();
  });

  it("full takes every place exactly once, empty none, half every second", () => {
    for (const slots of [STUBE_SLOTS, PATRICIAN_SLOTS]) {
      for (const fill of ["full", "adults", "kids", "elders", "swap"] as const) {
        const pl = devPlaces(slots, fill, 0);
        expect(pl).toHaveLength(total(slots));
        expect(new Set(pl.map(key)).size).toBe(total(slots));
      }
      expect(devPlaces(slots, "empty")).toEqual([]);
      const a = devPlaces(slots, "half", 0),
        b = devPlaces(slots, "half", 1);
      expect(a.length + b.length).toBe(total(slots));
      expect(new Set([...a, ...b].map(key)).size).toBe(total(slots));
    }
  });

  it("single visits every place one at a time over the rounds", () => {
    const n = devSlots(PATRICIAN_SLOTS).length,
      seen = new Set<string>();
    for (let r = 0; r < n; r++) {
      const pl = devPlaces(PATRICIAN_SLOTS, "single", r);
      expect(pl).toHaveLength(1);
      seen.add(key(pl[0]!));
    }
    expect(seen.size).toBe(n);
  });

  it("covers both sexes and all age bands across the rounds, with only adults at desk and hearth", () => {
    const sexes = new Set<string>(),
      bands = new Set<string>();
    for (let r = 0; r < devRounds(PATRICIAN_SLOTS, "full"); r++)
      for (const pl of devPlaces(PATRICIAN_SLOTS, "full", r)) {
        sexes.add(pl.p.sex);
        bands.add(pl.p.age < 14 ? "kid" : pl.p.age >= 60 ? "elder" : "adult");
        if (pl.spot === "desk" || pl.spot === "hearth") expect(pl.p.age).toBeGreaterThanOrEqual(14);
      }
    expect([...sexes].sort()).toEqual(["f", "m"]);
    expect([...bands].sort()).toEqual(["adult", "elder", "kid"]);
    expect(devPlaces(STUBE_SLOTS, "swap", 0).map((p) => p.p.sex)).not.toEqual(
      devPlaces(STUBE_SLOTS, "full", 0).map((p) => p.p.sex),
    );
  });

  it("every figure the fill can produce has a body anchor, and every slot of every layout has furniture", () => {
    for (const fill of DEV_FILLS)
      for (const pat of [false, true])
        for (let r = 0; r < 8; r++)
          for (const pl of devPlaces(pat ? PATRICIAN_SLOTS : STUBE_SLOTS, fill, r)) {
            if (pl.spot === "bed") continue; // sleepers are sized by the bed, not by a body anchor key
            expect(
              BODY_ANCHORS[stubeFigureKey(pl, pat)],
              `${fill} ${pl.spot} ${stubeFigureKey(pl, pat)}`,
            ).toBeDefined();
          }
    for (const [lay, slots] of [
      ["wide", STUBE_SLOTS],
      ["coast", STUBE_SLOTS],
      ["tall", PATRICIAN_SLOTS],
      ["pat", PATRICIAN_SLOTS],
    ] as const)
      for (const [spot, i] of devSlots(slots))
        expect(FURNITURE[lay][spot as "bed"]?.[i], `${lay} ${spot} ${i}`).toBeDefined();
  });

  it("handles place types it has never heard of (future work places)", () => {
    const slots = { bed: 1, bench: 2, forge: 1 };
    const pl = devPlaces(slots, "full", 0);
    expect(pl.map(key).sort()).toEqual(["bed:0", "bench:0", "bench:1", "forge:0"]);
    expect(devPlaces(slots, "full", 0, ["forge"]).map(key)).toEqual(["forge:0"]);
  });

  it("rule runs the synthetic household through the real placement rule", () => {
    for (let r = 0; r < 4; r++) {
      const pl = devPlaces(PATRICIAN_SLOTS, "rule", r);
      expect(pl.length).toBeGreaterThan(0);
      expect(new Set(pl.map(key)).size).toBe(pl.length);
      for (const p of pl) expect(p.slot).toBeLessThan(PATRICIAN_SLOTS[p.spot as "bed"]);
    }
  });

  it("uses synthetic people only: negative ids and the marker name", () => {
    for (const pl of devPlaces(PATRICIAN_SLOTS, "full", 2)) {
      expect(pl.p.id).toBeLessThan(0);
      expect(pl.p.last).toBe(STUBE_DEV_MARK);
    }
  });
});
