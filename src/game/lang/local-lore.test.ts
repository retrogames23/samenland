import { describe, it, expect } from "vitest";
import { LOCAL_LORE, NAME_ENTRY, NAME_LORE, nameLore, placeLore, type LoreTopic } from "./local-lore";
import { SURNAMES } from "../names";
import type { Lang } from "../i18n";

const LANGS = ["de", "en", "fr", "es", "ar", "hi", "zh", "ja"] as Lang[];
const TOPICS = ["apple", "herb", "bell"] as LoreTopic[];
const years = (x: string) => (x.match(/(?<!\d)(?:[89]\d\d|1\d{3})(?!\d)/g) ?? []).map(Number).sort();
const latin = (x: string) => x.match(/O rex glorie Christe veni cum pace|Ave Maria gracia plena|Maria ik hete/g) ?? [];

describe("history in the building and villager cards", () => {
  it("is complete in all eight languages, with the same years and inscriptions", () => {
    for (const l of LANGS) {
      for (const k of TOPICS) {
        const list = LOCAL_LORE[l][k];
        expect(list).toHaveLength(LOCAL_LORE.de[k].length);
        expect(new Set(list).size).toBe(list.length);
        list.forEach((x, i) => {
          expect(years(x), `${l} ${k} ${i}`).toEqual(years(LOCAL_LORE.de[k][i]!));
          expect(latin(x), `${l} ${k} ${i}`).toEqual(latin(LOCAL_LORE.de[k][i]!));
        });
      }
      expect(NAME_LORE[l]).toHaveLength(NAME_LORE.de.length);
      for (const x of NAME_LORE[l]) expect(x.match(/\{n\}/g)).toHaveLength(1);
    }
  });
  it("names nothing after the game year", () => {
    for (const l of LANGS) for (const x of [...TOPICS.flatMap((k) => LOCAL_LORE[l][k]), ...NAME_LORE[l]]) for (const y of years(x)) expect(y).toBeLessThanOrEqual(1500);
  });
  it("gives a village one entry for good, and every entry to some village", () => {
    const at = { x: 412, y: 233 };
    expect(placeLore("de", "herbhut", at)).toBe(placeLore("de", "herbhut", { ...at }));
    expect(LOCAL_LORE.en.bell.indexOf(placeLore("en", "church", at)!)).toBe(LOCAL_LORE.de.bell.indexOf(placeLore("de", "church", at)!));
    expect(placeLore("de", "chapel", at)).toBe(placeLore("de", "church", at));
    expect(placeLore("de", "inn", at)).toBeNull();
    // the vegetable garden speaks of an apple tree only where one is painted
    expect(placeLore("de", "garden", at)).toBeNull();
    expect(LOCAL_LORE.de.apple).toContain(placeLore("de", "garden", at, true));
    for (const [kind, k] of [["garden", "apple"], ["herbhut", "herb"], ["church", "bell"]] as const) {
      const seen = new Set(Array.from({ length: 400 }, (_, i) => placeLore("de", kind, { x: 37 + (i * 53) % 900, y: 41 + (i * 97) % 900 }, true)));
      expect(seen.size).toBe(LOCAL_LORE.de[k].length);
    }
  });
  it("explains only surnames the game gives, and every explanation is used", () => {
    for (const n of Object.keys(NAME_ENTRY)) expect(SURNAMES).toContain(n);
    expect(new Set(Object.values(NAME_ENTRY)).size).toBe(NAME_LORE.de.length);
    expect(nameLore("de", "Kröger")).toBe("Kröger kommt vom Krug, dem Wirtshaus: So hieß der Schankwirt.");
    expect(nameLore("de", "Wienck")).toBeNull();
    expect(nameLore("de", "constructor")).toBeNull();
  });
});
