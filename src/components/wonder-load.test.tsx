// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { Gipfelbuch } from "./ui2/World";
import { UI2 } from "@/game/lang/ui2";

const text = {
  count: "0 von 76 Naturwundern entdeckt",
  rest: "Die übrigen 76 bleiben verborgen.",
  none: "Noch kein Wunder entdeckt.",
  yours: "Deine Funde",
  first: "Erstfund",
};

describe('Gipfelbuch while the finds are not read yet (report: "auf einmal 0/76")', () => {
  it('shows the loading line and neither a counter nor "nothing found"', () => {
    render(
      <Gipfelbuch
        found={[]}
        total={76}
        text={text}
        loading="Das Gipfelbuch wird aufgeschlagen …"
      />,
    );
    expect(screen.getByTestId("gipfel-loading").textContent).toBe(
      "Das Gipfelbuch wird aufgeschlagen …",
    );
    expect(document.body.textContent).not.toContain("0 von 76");
    expect(document.body.textContent).not.toContain("Noch kein Wunder");
  });
  it("shows the counter as before once the finds are read", () => {
    render(<Gipfelbuch found={[]} total={76} text={text} />);
    expect(document.body.textContent).toContain("0 von 76 Naturwundern entdeckt");
    expect(screen.queryByTestId("gipfel-loading")).toBeNull();
  });
  it("every language has the loading line", () => {
    for (const [l, u] of Object.entries(UI2)) expect(u.gLoading.length, l).toBeGreaterThan(5);
    expect(Object.keys(UI2)).toHaveLength(8);
  });
});

describe("Game.tsx wiring (source)", () => {
  const src = readFileSync("src/components/Game.tsx", "utf8"),
    rnd = readFileSync("src/game/render.ts", "utf8");
  it("the own rows are read through loadWithRetry and are tied to the map load, not to the refresh epoch", () => {
    expect(src).toMatch(/void loadWithRetry\(\{ isCurrent: packLive/);
    expect(src).toContain(
      "const packId = ++ownLoad.current, packLive = () => ownLoad.current === packId;",
    );
    expect(src).not.toMatch(/\]\)\.then\(\(\[q, m, rf, vv, wf, pt\]\)/);
  });
  it("finds count as unknown from the start of a map load until the rows are applied", () => {
    const start = src.indexOf(
      "wonderReady.current = false; setWonderReady(false); setWondersLoaded(false);",
    );
    const done = src.indexOf(
      "wonderReady.current = true; setWonderReady(true); setWondersLoaded(true);",
    );
    expect(start).toBeGreaterThan(0);
    expect(done).toBeGreaterThan(start);
    expect(src.indexOf("syncWonders(meId);")).toBeLessThan(done);
  });
  it("no claim, no counter and no glimmer before that", () => {
    expect(src).toContain("if (wonderReady.current && !wonderSeen.current.has(w.key)");
    expect(src).toContain("wondersLoaded ? U.gCount(mine, wonders().length) : U.gLoading");
    expect(src).toContain("loading={wondersLoaded ? undefined : U.gLoading}");
    expect(rnd).toContain("wonderReady && !wonderFound.has(");
  });
});
