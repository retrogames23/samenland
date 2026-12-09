import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GenderMark } from "./gender-mark";

// 4.12.2026: "Schulze / Schulzin / Dorfoberhaupt" did not show that the third choice is the neutral one.
describe("figure choice at founding carries a sign per form", () => {
  it("three different signs; the neutral one is the bare ring", () => {
    const m = renderToStaticMarkup(createElement(GenderMark, { g: "m" }));
    const w = renderToStaticMarkup(createElement(GenderMark, { g: "w" }));
    const d = renderToStaticMarkup(createElement(GenderMark, { g: "d" }));
    expect(new Set([m, w, d]).size).toBe(3);
    for (const x of [m, w, d]) { expect(x).toContain("<circle"); expect(x).toContain('aria-hidden="true"'); }
    expect(m).toContain("<path"); expect(w).toContain("<path"); expect(d).not.toContain("<path");
  });
  it("the founding form shows the sign in each button", () => {
    const src = readFileSync("src/components/Game.tsx", "utf8");
    expect(src).toContain("<GenderMark g={g} />{t.gender[g]}");
  });
});
