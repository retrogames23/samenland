import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// UI analysis round 2 (5.12.2026). Game.tsx cannot be rendered in a test, so these check that each fix is built in.
const game = readFileSync("src/components/Game.tsx", "utf8");
const bar = game.slice(game.indexOf("{/* top bar."), game.indexOf("{deskOpen && isAdmin"));

describe("F1 – the larder opens from the wide bar too", () => {
  it("the big bars sit in a button that opens the larder; the small button is only hidden where the big ones show", () => {
    const wide = bar.slice(bar.indexOf('className="hidden shrink-0 gap-3 @[86rem]:flex"'));
    expect(wide).toContain(
      'data-testid="larder-wide" title={t.goods.larder} onClick={() => setLarderOpen(true)}',
    );
    expect(bar.match(/setLarderOpen\(true\)/g)?.length).toBe(2);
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
  it("one rule: settings and side windows (drawer, person, place) are never open together", () => {
    expect(game).toContain(
      "useEffect(() => { if (tab || who || place) setSettings(false); }, [tab, who, place]);",
    );
    expect(game).toContain(
      "if (!settings) { setWho(null); setPlace(null); setTab(null); setMoreOpen(false); } setSettings(!settings);",
    );
  });
});
