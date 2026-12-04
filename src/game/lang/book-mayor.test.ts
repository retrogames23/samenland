import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { BOOK, firstRules } from "./book";
import { LANGS } from "../i18n";

// 4.12.2026: the founding letter greeted every founder with "Du bist der Dorfschulze." — also the Schulzin and the
// Dorfoberhaupt chosen two steps earlier. The sentence now follows the founder's chosen figure.
describe("the welcome letter addresses the founder's own figure", () => {
  it("German: Schulze, Schulzin, Dorfoberhaupt", () => {
    const you = (g: string | null) => firstRules(BOOK.de, g)[0]![1];
    expect(you("m")).toBe("Du bist der Dorfschulze.");
    expect(you("w")).toBe("Du bist die Dorfschulzin.");
    expect(you("d")).toBe("Du bist das Dorfoberhaupt.");
    expect(you(null)).toBe(BOOK.de.first.rules[0]![1]); // no village yet / older village without a form
  });

  it("every language has the three forms; only the first rule's second half changes", () => {
    for (const l of LANGS) {
      const b = BOOK[l];
      for (const g of ["m", "w", "d"] as const) {
        expect(b.first.mayor[g].length, `${l} ${g}`).toBeGreaterThan(3);
        const r = firstRules(b, g);
        expect(r.length).toBe(b.first.rules.length);
        expect(r[0]![0]).toBe(b.first.rules[0]![0]);
        expect(r[0]![1]).toBe(b.first.mayor[g]);
        expect(r.slice(1)).toEqual(b.first.rules.slice(1));
      }
      // the masculine form is the sentence as it was written
      expect(b.first.mayor.m, l).toBe(b.first.rules[0]![1]);
    }
    // languages that mark the form in this sentence really differ
    for (const l of ["de", "en", "fr", "es", "ar", "hi"] as const)
      expect(BOOK[l].first.mayor.w, l).not.toBe(BOOK[l].first.mayor.m);
  });

  it("letter and guide both use the player's own village for the form", () => {
    const src = readFileSync("src/components/Game.tsx", "utf8");
    expect(src.split("firstRules(book, (my ?? home)?.mayor_gender)").length - 1).toBe(2);
    expect(src).not.toContain("book.first.rules.map(");
  });
});
