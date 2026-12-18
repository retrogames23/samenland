import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// 4.12.2026: after filling in village, mayor and address the founder pressed the button — and the panel stayed open
// over the map with "now click on a free piece of land". The only way on was the panel's "X", which reads as
// "discard everything". The button now closes the panel itself and a banner on the map carries the next step.
const src = readFileSync("src/components/Game.tsx", "utf8");
const between = (a: string, b: string) => {
  const i = src.indexOf(a);
  expect(i, a).toBeGreaterThan(-1);
  const j = src.indexOf(b, i);
  expect(j, b).toBeGreaterThan(i);
  return src.slice(i, j);
};

describe('founding: the button leads on to the map, no "X" needed', () => {
  it("submitting the form starts seed mode and closes the panel (the form's values are kept in state)", () => {
    const submit = between('<form className="space-y-2" onSubmit={(e) => {', "}}>");
    expect(submit).toContain("startSeedMode();");
    expect(submit).toContain("if (!home) setTab(null);");
    expect(submit).not.toContain("setForm(");
  });

  it("a banner on the map names the village, says what to do and offers the way back to the form", () => {
    const banner = between('data-testid="seed-banner"', "{placing && !coarse && hover && ptr");
    expect(src).toContain('{mode === "seed" && !plantAsk && tab !== "plant" && (');
    expect(banner).toContain("{form.name.trim()}");
    expect(banner).toContain("{t.clickLand}");
    // cancel leaves seed mode and reopens the form with everything still filled in
    expect(banner).toContain('setMode("look"); setPlantAsk(null); setPtr(null); setTab("plant");');
    expect(banner).toContain("{t.cancel}");
  });

  it("the village is still planted only by the confirm button on the spot parchment", () => {
    expect(src.match(/\.from\("seeds"\)\s*\.insert\(/g)?.length).toBe(1);
    const plant = between("const plantNow = async () => {", "setPlanting(false);");
    // AP3-14 (L1): with the village id from the trusted server's founding certificate, asked for right before the insert
    expect(plant).toContain(".insert({ id: cert.id, name: form.name.trim()");
    expect(plant).toContain("cert = await foundFn({ data: { realm, x, y } })");
    expect(src).toContain("onClick={plantNow}");
  });
});
