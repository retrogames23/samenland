import { describe, it, expect } from "vitest";
import { SCRIBE, scribeGreeting, scribeOccasion } from "./scribe";
import { addressMayor } from "./address";
import { DICT, type Lang } from "../i18n";
import type { ChronEvent } from "../chronicle";

const LANGS = ["de", "en", "fr", "es", "ar", "hi", "zh", "ja"] as Lang[];
const stage: ChronEvent = { at: 1, code: "stage", stage: 2 };
const road: ChronEvent = { at: 2, code: "road", other: "Lübeck", x: 1, y: 1 };
const built: ChronEvent = { at: 3, code: "bought", item: "well", x: 1, y: 1 };
const fire = (guarded: boolean): ChronEvent => ({ at: 4, code: "fire", guarded, water: false, dead: false, x: 1, y: 1 });
const family: ChronEvent = { at: 5, code: "family", x: 1, y: 1 };
const season: ChronEvent = { at: 6, code: "season", season: "winter" };
const raid: ChronEvent = { at: 7, code: "raid", loss: 5, caught: false, x: 1, y: 1 };
const occ = (...e: ChronEvent[]) => scribeOccasion(e)?.occasion ?? null;

describe("scribe greeting", () => {
  it("opens with the weightiest event", () => {
    expect(occ(stage, road, built, fire(false), family, season)).toBe("stage");
    expect(occ(road, built, family)).toBe("building");
    expect(occ(built, road, family)).toBe("road");
    expect(occ(road, fire(false), family)).toBe("fire");
    expect(occ(family, season)).toBe("growth");
  });
  it("calls a time quiet only when nothing of weight happened", () => {
    expect(occ()).toBe("quiet");
    expect(occ(season)).toBe("quiet");
    expect(occ(season, raid)).toBeNull();
    expect(occ(fire(true))).toBeNull();
  });
  it("a purchase without a place (title) is no building", () => {
    expect(occ({ at: 1, code: "bought", item: "title1" })).toBeNull();
  });
  it("names the neighbour of the road and alternates by day", () => {
    for (const lang of LANGS) {
      const [a, b] = [0, 864e5].map((to) => scribeGreeting(lang, { to, events: [road] }));
      expect(a).toContain("Lübeck");
      expect(b).toContain("Lübeck");
      expect(a).not.toBe(b);
    }
  });
  it("every greeting in every language follows gender and settlement rank, the neutral one too", () => {
    for (const lang of LANGS) {
      const lines = Object.values(SCRIBE[lang]).flat().map((l) => (typeof l === "string" ? l : l("X")));
      expect(new Set(lines).size).toBe(12);
      for (const l of [...lines, DICT[lang].chron.greet]) {
        expect(addressMayor(l, lang, "d", 0), l).not.toBe(l);
        expect(addressMayor(l, lang, "d", 3), l).not.toBe(addressMayor(l, lang, "d", 0));
      }
    }
  });
});
