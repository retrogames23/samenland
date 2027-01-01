import { describe, it, expect } from "vitest";
import { LORE, LORE_HEAD, LORE_COUNT, edictLore } from "./edict-lore";
import { PRINCELY_COUNT, princelyTask } from "../princely";
import type { Lang } from "../i18n";

const LANGS = ["de", "en", "fr", "es", "ar", "hi", "zh", "ja"] as Lang[];
describe("history notes of the decrees", () => {
  it("every decree and the court service has its own note in all eight languages", () => {
    expect(LORE_COUNT).toBe(PRINCELY_COUNT + 1);
    for (const l of LANGS) {
      expect(LORE_HEAD[l]).toBeTruthy();
      expect(LORE[l]).toHaveLength(LORE_COUNT);
      expect(new Set(LORE[l]).size).toBe(LORE_COUNT);
      const notes = Array.from({ length: PRINCELY_COUNT }, (_, i) => edictLore(l, { step: i + 1, task: princelyTask(i + 1).kind }));
      expect([...notes, edictLore(l, { step: 3, task: "court" })]).toEqual(LORE[l]);
    }
  });
  it("names the same years everywhere and none after the game year", () => {
    const years = (x: string) => (x.match(/(?<![\d.,])1[2-9]\d\d(?!\d)/g) ?? []).filter((y) => y !== "1800");
    for (const l of LANGS) LORE[l].forEach((x, i) => {
      expect(years(x), `${l} ${i + 1}`).toEqual(years(LORE.de[i]!));
      for (const y of years(x)) expect(+y).toBeLessThanOrEqual(1501);
    });
  });
});
