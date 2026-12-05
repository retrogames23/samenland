import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { LANGS } from "@/game/i18n";
import { UI2 } from "@/game/lang/ui2";

const game = readFileSync(new URL("../Game.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("./ui2.css", import.meta.url), "utf8");
const tavern = readFileSync(new URL("../Tavern.tsx", import.meta.url), "utf8");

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
  it("Bauen: every block of the old build drawer belongs to one of the five sections, the old item list shows only without UI 2", () => {
    const from = game.indexOf('{(tab === "build" || (ui2 && tab === "towns" && wtab === "handel")) && my && at && ('), to = game.indexOf('{tab === "rituals" && my && (() => {');
    const blocks = game.slice(from, to).split("\n").filter((l) => /^ {10}\{/.test(l));
    expect(blocks.length).toBeGreaterThanOrEqual(12);
    for (const l of blocks) expect(l).toMatch(/^ {10}\{(bsec\("(baubar|bestand|projekte|aufstieg)"\)|wsec\("handel"\)|!ui2) && /);
    expect(game).toContain("{!ui2 && (Object.keys(ITEMS) as Item[]).filter((it) => canBuy(it, myCharter)");
  });
  it("Dorf › Bauten and Bauen › Bestand show the same prepared list", () => {
    expect(game.match(/stockView/g)?.length).toBe(3); // one definition, two uses
    expect(game).toContain("tabs={dorfTabs()} tab={dtab} onTab={dorfTab} stock={stockView}");
    expect(game).toContain('btab === "bestand" && stockView');
  });
  it("Welt: roads, trade and signposts are shown under Handel & Wege, the towns register under Orte", () => {
    expect(game).toContain('{wsec("handel") && (() => {');
    expect(game).toContain('{(ui2 ? tab === "towns" && wtab === "handel" : tab === "build") && my && (() => {');
    expect(game).toContain('{(tab === "signs" || (ui2 && tab === "towns" && wtab === "handel")) && my && (() => {');
    expect(game).toContain('{tab === "towns" && (!ui2 || !my || wtab === "orte") && (() => {');
  });
  it("Gipfelbuch: only the own village's rows, and of a site only its kind", () => {
    const from = game.indexOf('wtab === "gipfel" && (() => {'), part = game.slice(from, from + 1200);
    expect(part).toContain("r.seed_id === my.id");
    expect(part).toContain('r.site.split(":")[0]');
    expect(part).not.toMatch(/wonders\(\)\.(map|filter|find|forEach)/); // the site list is only counted, never read
  });
  it("Taverne: with UI 2 it opens on the overview and marks nothing read until a conversation is opened", () => {
    expect(game).toContain("overview={ui2}");
    expect(tavern).toContain('if (overview) { setChan("tavern"); setSide(true); setPicked(false); }');
    expect(tavern).toContain("if (!open || waiting) return;"); // the read-mark effect
    expect(tavern.match(/setPicked\(true\)/g)?.length).toBe(4); // list entry, back to the room, letter from the menu, opened from the map
  });
  it("the building list is only computed while it is on screen", () => {
    expect(game).toContain("if (!stockOpen || !my || !at) return null;");
  });
  it("keeps the frozen limits: window never wider than 900px, touch targets at least 44px", () => {
    expect(css).toContain("min(var(--u-w, 900px)");
    expect(css).toMatch(/\.u-btn \{ min-height: 44px/);
    expect(css).toMatch(/\.u-tab \{[^}]*min-height: 44px/);
  });
});
