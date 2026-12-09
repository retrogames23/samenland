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
  it("is on by default and ?ui=1 goes back: the old rail renders only without ui2, the new parts only with it", () => {
    expect(game).toContain("const [ui2, setUi2] = useState(true);");
    const flag = readFileSync(new URL("./flag.ts", import.meta.url), "utf8");
    expect(flag).toContain('if (q === "2" || q === "1") localStorage.setItem(KEY, q);');
    expect(flag).toContain('return localStorage.getItem(KEY) !== "1";');
    expect(game).toContain("{!ui2 && (<div");
    expect(game).toContain("{ui2 && (\n        <Nav");
    expect(game).toContain('{ui2 && area === "dorf" && my && at && !larderOpen && (');
  });
  it("the top bar shows the village's own crest (per character), not a generic shield", () => {
    expect(game).toContain("crest={my ? <CharacterShield seed={my} /> : undefined}");
  });
  it("a tab never opens a second window: Leute and Chronik are docked under the Dorf head with its tabs", () => {
    expect(game).toContain('<Dock value={dock({ dorf: "leute" })}><VillageRoll');
    expect(game).toContain('<Dock value={chron.manual ? dock({ dorf: "chronik" }) : null}>');
    expect(game).toContain("tabs: <Tabs2 items={dorfTabs()} active={o.dorf}");
  });
  it("windows one looks things up in are docked (larder, town profile, settings pages); confirmations stay sheets in the middle", () => {
    for (const w of ["<Dock value={dock({ width: 900 })}><Parchment title={t.goods.larder}", "<Dock value={dock()}><TownProfile", "<Dock value={dock()}><Parchment title={t.imprint.title}", "<Dock value={dock()}><Parchment title={SUPPORT[lang].title}", "<Dock value={dock()}><Parchment title={BUGS[lang].button}"]) expect(game).toContain(w);
    expect(game).not.toContain("<Dock value={dock()}><Parchment image={ART[\"surveyor\"]} title={t.quit.title");
    expect(game).not.toContain("<Dock value={dock()}><Parchment image={ART[\"surveyor\"]} title={t.delAcc.title");
    expect(game).toContain("const dock = (o?: { dorf?: DTab; width?: number }): DockValue | null => !ui2 ? null :"); // old interface: never docked
  });
  it("the docked larder replaces the Dorf window instead of lying on top of it", () => {
    expect(game).toContain('{ui2 && area === "dorf" && my && at && !larderOpen && (');
  });
  it("one width per area, and Stil A (Pergament und Tinte) is in the stylesheet", () => {
    expect(game).toContain('width={my && (tab === "build" || tab === "towns" || tab === "rituals") ? 900 : 560');
    expect(css).toContain("Stil A · Pergament und Tinte");
    expect(css).toContain(".ui2-on .font-display");
  });
  it("phones keep a way to the mayor and his walk (the round crown button beside zoom)", () => {
    expect(game).toContain('{ui2 && my && <Button size="sm" variant="secondary" className="hit h-9 w-9 rounded-full p-0 opacity-85 shadow" aria-label={t.mayorFind} title={t.mayorFind} onClick={findMayor}>');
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
  it("Taverne: with UI 2 it opens in the public room; it never jumps into a letter, so letters stay unread until opened", () => {
    expect(game).toContain("overview={ui2}");
    expect(tavern).toContain('if (overview) { setChan("tavern"); setSide(false); setPicked(true); }');
    expect(tavern).toContain("if (!open || waiting) return;"); // the read-mark effect
    expect(tavern).toContain("}, [shown.length, open, chan, waiting]);"); // scrolls to the newest message once the messages are shown
    expect(tavern.match(/setPicked\(true\)/g)?.length).toBe(5); // on opening, list entry, back to the room, letter from the menu, opened from the map
  });
  it("settings: the same entries in both interfaces, UI 2 only groups them and puts the two destructive ones last", () => {
    expect(game).toContain("if (!ui2) return <>{support}{dorf}{quit}{konto}{del}{sign}{help}</>;");
    expect(game).toContain('{userId && head("gefahr")}{quit}{del}');
    expect(game.match(/setQuitOpen\(true\); setSettings\(false\)/g)?.length).toBe(1);
    expect(game.match(/setDelOpen\(true\); setSettings\(false\)/g)?.length).toBe(1);
  });
  it("a phone sheet closes by a tap beside it or a swipe on its head; the catcher never covers the top bar or the bottom bar", () => {
    expect(game).toContain('data-testid="sheet-catcher-ui2" className="ui2 u-catch" style={{ top: barH }}');
    expect(css).toContain(".ui2.u-catch { position: fixed; left: 0; right: 0; bottom: calc(var(--dock-bottom) + 4rem); z-index: 29;");
    expect(game).toContain("swipe={sheetSwipe(() => setTab(null))}");
  });
  it("the guide lists its chapters on top (UI 2) and every chapter has an anchor", () => {
    expect(game).toContain("document.getElementById(`guide-ch-${ci}`)?.scrollIntoView");
    expect(game).toContain("id={`guide-ch-${ci}`}");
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
