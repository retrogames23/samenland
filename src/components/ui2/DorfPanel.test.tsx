// @vitest-environment jsdom
// Until the server has confirmed the chest (just loaded, a failed sync) every display says "…" — never "0" and never "missing … Mark".
import { readFileSync } from "node:fs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DorfPanel } from "./DorfPanel";

afterEach(cleanup);
const show = (cash: number | null) =>
  render(
    <DorfPanel lang="de" name="Roggenfeld" stages={["Weiler", "Dorf"]} rank={0} rankHint="" bars={[]} attrs={{ food: 1, health: 1, wealth: 1 }}
      attrLabels={{ food: "Nahrung", health: "Gesundheit", wealth: "Wohlstand" }} attrNote="" residents={10} cash={cash} cap={4000} daily={400}
      money={(n) => `${n} Mark`} fmt={(n) => String(n)} tabs={[]} tab="lage" onTab={() => {}} stock={null} closeLabel="zu" onClose={() => {}} />,
  ).container.textContent!;

describe("unknown chest", () => {
  it("Dorf › Lage: … while unknown, the number once it is known — a real 0 stays a 0", () => {
    const unknown = show(null);
    expect(unknown).toContain("… / 4000 Mark"); expect(unknown).not.toContain("0 / 4000"); cleanup();
    expect(show(0)).toContain("0 / 4000 Mark"); cleanup();
    expect(show(3811)).toContain("3811 / 4000 Mark");
  });
  it("Game.tsx: every chest figure goes through cashText, and nothing claims missing money while the chest is unknown", () => {
    const src = readFileSync(new globalThis.URL("../Game.tsx", import.meta.url), "utf8");
    expect(src).toContain("const chestKnown = !!my && confirmedBalance(accounting, my.id) != null;");
    expect(src).toContain('const cashText = chestKnown ? Math.max(0, cash).toLocaleString(LOCALE[lang]) : "…";');
    expect(src.match(/Math\.max\(0, cash\)\.toLocaleString/g)).toHaveLength(1);
    expect(src).toContain("cash={chestKnown ? cash : null}");
    expect(src).toContain('(chestKnown ? UI2[lang].missing(t.taler(gap)) : "…")');
    // buying stays impossible until the answer is there
    expect(src).toContain("const cash = my ? (confirmedBalance(accounting, my.id) ?? 0) : 0;");
  });
});
