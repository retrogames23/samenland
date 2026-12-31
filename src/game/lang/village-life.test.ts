import { describe, expect, it } from "vitest";
import { fillLife, LIFE_TEXT } from "./village-life";
import * as life2 from "./village-life2";
import type { Lang } from "../i18n";

const LANGS = Object.keys(LIFE_TEXT) as Lang[];
/** every string in a nested text table */
const strings = (v: unknown): string[] => typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(strings) : [];

describe("fillLife", () => {
  // Dinkelwinkel, 30.12.2026: "Funken auf dem Strohdach" showed a bare {b} where the neighbour is named a second time
  it("leaves no placeholder in any village-life text, with and without known villagers", () => {
    let filled = 0;
    for (const lang of LANGS) {
      const all = [LIFE_TEXT[lang], ...Object.values(life2).map((t) => (t as unknown as Record<string, unknown>)?.[lang])].flatMap(strings).filter((t) => /\{[ab]\}/.test(t));
      expect(all.some((t) => t.split("{b}").length > 2), lang).toBe(true); // the reported text is among them
      for (const t of all) for (const [a, b] of [["Teetje Nissen", "Eberhard Jürgens"], [null, null]] as const) { expect(fillLife(t, a, b, lang), lang).not.toMatch(/[{}]/); filled++; }
    }
    expect(filled).toBeGreaterThan(100);
  });
  it("names each villager wherever the text does", () => {
    expect(fillLife("{a}, {b}. {b} – {a}", "A", "B", "de")).toBe("A, B. B – A");
  });
});
