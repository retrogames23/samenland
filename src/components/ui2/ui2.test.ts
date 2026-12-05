import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { LANGS } from "@/game/i18n";
import { UI2 } from "@/game/lang/ui2";

const game = readFileSync(new URL("../Game.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("./ui2.css", import.meta.url), "utf8");

describe("UI 2 Grundstruktur", () => {
  it("has texts for every language (fallback allowed, no gaps)", () => {
    const keys = Object.keys(UI2.de).sort();
    for (const l of LANGS) expect(Object.keys(UI2[l]).sort()).toEqual(keys);
  });
  it("stays off by default: the old rail renders unless ui2 is on, the new parts only when it is", () => {
    expect(game).toContain("const [ui2, setUi2] = useState(false);");
    expect(game).toContain("{!ui2 && (<div");
    expect(game).toContain("{ui2 && (\n        <Nav");
    expect(game).toContain('{ui2 && area === "dorf" && my && at && (');
  });
  it("the switch is offered to admins only", () => {
    expect(game).toMatch(/\{isAdmin && <Button[^\n]*writeUi2\(on\)/);
  });
  it("scopes every rule under .ui2 so the production HUD cannot change", () => {
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, "").split("}").map((r) => r.split("{")[0]!.trim()).filter((sel) => sel && !sel.startsWith("@") && !/^[a-z-]+:/.test(sel) && !sel.startsWith("--"));
    for (const sel of rules) for (const part of sel.split(",")) expect(part.trim()).toMatch(/\.ui2/);
  });
  it("keeps the frozen limits: window never wider than 900px, touch targets at least 44px", () => {
    expect(css).toContain("min(var(--u-w, 900px)");
    expect(css).toMatch(/\.u-btn \{ min-height: 44px/);
    expect(css).toMatch(/\.u-tab \{[^}]*min-height: 44px/);
  });
});
