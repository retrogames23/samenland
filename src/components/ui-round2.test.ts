import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  SIDE_BY_SIDE_MIN,
  SIDE_BY_SIDE_QUERY,
  settingsMustClose,
  drawerMustClose,
} from "./window-rule";

// UI analysis round 2 (5.12.2026). Game.tsx cannot be rendered in a test, so these check that each fix is built in.
const game = readFileSync("src/components/Game.tsx", "utf8");
const bar = game.slice(game.indexOf("{/* top bar."), game.indexOf("{deskOpen && isAdmin"));

describe("F1 – the bars of the old interface open Heute, wide and narrow (FT5-3)", () => {
  it("the big bars sit in a button that opens Heute, where the market sale is; the small button is only hidden where the big ones show", () => {
    const wide = bar.slice(bar.indexOf('className="hidden shrink-0 gap-3 @[86rem]:flex"'));
    expect(wide).toContain(
      'data-testid="attrs-wide" title={UI2[lang].attrNote} onClick={() => setTab("rituals")}',
    );
    expect(bar.match(/title=\{UI2\[lang\]\.attrNote\}[^\n]*?onClick=\{\(\) => setTab\("rituals"\)\}/g)?.length).toBe(2);
  });
});

describe("F2 – the village name is readable on a phone", () => {
  it("below 30rem the bar wraps: the name takes the first row, the island name moves beside it", () => {
    expect(bar).toContain("@max-[30rem]:flex-wrap");
    expect(bar).toContain("@max-[30rem]:grow @max-[30rem]:basis-[calc(100%-2.5rem)]");
    expect(bar).toContain("@max-[30rem]:inline sm:inline");
    expect(bar).toContain("@max-[30rem]:hidden sm:hidden");
  });
});

describe("F9 – the line under the name keeps rank and buildings when it must give way", () => {
  it("the landscape part shortens first, the rank part never; the tooltip has the whole line", () => {
    const i = bar.indexOf('data-testid="bar-subline"');
    expect(i).toBeGreaterThan(-1);
    const el = bar.slice(i, bar.indexOf("</div>", i));
    expect(el).toContain("title={lead ? lead + rest : undefined}");
    expect(el).toContain(
      '<span className="min-w-0 truncate">{lead}</span><span className="shrink-0 whitespace-pre">{rest}</span>',
    );
  });
});

describe("F3 – a tap on another navigation target is not swallowed by the open sheet", () => {
  it("the sheet's tap catcher ends below the top bar and above the bottom rail", () => {
    const i = game.indexOf('data-testid="sheet-catcher"');
    expect(i).toBeGreaterThan(-1);
    const el = game.slice(i, game.indexOf("/>", i));
    expect(el).toContain("fixed inset-x-0 -z-10 md:hidden");
    expect(el).not.toContain("inset-0");
    expect(el).toContain('style={{ top: barH, bottom: "calc(var(--dock-bottom) + 4rem)" }}');
  });
});

describe("F4 – a tab does not inherit another tab's scroll position", () => {
  it("the scroll box is keyed by the tab", () => {
    expect(game).toContain('<Panel key={tab} className="flex flex-col max-h-[min(70dvh,');
  });
});

describe("F5 – the search field of the village roll has room on a phone", () => {
  it("takes a row of its own below sm", () => {
    expect(readFileSync("src/components/VillageRoll.tsx", "utf8")).toContain(
      '<Input className="h-8 min-w-0 flex-1 max-sm:basis-full"',
    );
  });
});

describe("F6 / F8 – the settings menu stays between the top bar and the bottom navigation / the minimap", () => {
  it("has a height limit from the bar's real height and scrolls inside; title and X stay in view", () => {
    expect(bar.slice(0, bar.indexOf("<Panel"))).toContain('style={{ "--bar-h": `${barH + 8}px` }');
    const open = game.indexOf('<Panel className="absolute end-0 top-full mt-2 w-64"');
    const head = game.slice(open, game.indexOf("{t.hud.language}", open));
    expect(head).toContain("overflow-y-auto");
    expect(head).toContain("max-h-[calc(100dvh-var(--bar-h,6rem)-var(--dock-bottom)-5rem)]");
    expect(head).toContain("md:max-h-[calc(100dvh-var(--bar-h,6rem)-14.5rem)]");
    expect(head).toContain('<div className="sticky top-0 z-10');
  });
  it("the window rule is built in both ways and follows the window width", () => {
    expect(game).toContain("const m = window.matchMedia(SIDE_BY_SIDE_QUERY)");
    expect(game).toContain(
      "if (settingsMustClose({ drawer: !!tab, card: !!(who || place) }, roomy)) setSettings(false); }, [tab, who, place, roomy]);",
    );
    expect(game).toContain(
      "if (!settings) { setWho(null); setPlace(null); if (drawerMustClose(roomy)) { setTab(null); setMoreOpen(false); } } setSettings(!settings);",
    );
  });
});

describe("F8 – window rule: who may share the screen with the settings menu", () => {
  const roomyAt = (width: number) => width >= SIDE_BY_SIDE_MIN;
  it("the limit is 1024 px: from there at least 376 px of map stay free between drawer and menu", () => {
    expect(SIDE_BY_SIDE_MIN).toBe(1024);
    expect(SIDE_BY_SIDE_QUERY).toBe("(min-width: 1024px)");
    const free = (width: number) => width - (12 + 80 + 288) - (256 + 12);
    expect(free(768)).toBe(120);
    expect(free(1024)).toBe(376);
    expect(free(1024)).toBeGreaterThan(288); // more than the drawer itself is wide
  });
  it("wide desktop (1440, 1024): build menu and settings stay open side by side, in either order", () => {
    for (const w of [1440, 1024]) {
      expect(settingsMustClose({ drawer: true, card: false }, roomyAt(w))).toBe(false);
      expect(drawerMustClose(roomyAt(w))).toBe(false);
    }
  });
  it("tablet and phone (1023, 768, 390): the one opened last closes the other", () => {
    for (const w of [1023, 768, 390]) {
      expect(settingsMustClose({ drawer: true, card: false }, roomyAt(w))).toBe(true);
      expect(drawerMustClose(roomyAt(w))).toBe(true);
    }
  });
  it("person and place cards sit in the menu's own column: never together, at any width", () => {
    for (const w of [1440, 768, 390])
      expect(settingsMustClose({ drawer: false, card: true }, roomyAt(w))).toBe(true);
  });
  it("nothing else open: the menu stays", () => {
    expect(settingsMustClose({ drawer: false, card: false }, false)).toBe(false);
  });
});
