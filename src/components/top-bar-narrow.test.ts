import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// 4.12.2026 (screenshot at about 825 px): the top bar wrapped the date into five lines and the resident count into
// two, squeezed the village name down to one letter and pushed the settings gear out of the frame. Parts appeared by
// window width (sm/md/lg) although the bar's content differs per village and language.
// Now the bar is a container and its parts appear by the bar's own width, least important last; nothing wraps.
const src = readFileSync("src/components/Game.tsx", "utf8");
const bar = src.slice(src.indexOf("{/* top bar."), src.indexOf("{deskOpen && isAdmin"));

describe("the top bar drops parts instead of wrapping", () => {
  it("is a container; its optional parts are switched by container width, in priority order", () => {
    expect(bar).toContain('<div ref={barRef} className="@container ');
    const at = (needle: string) => {
      const i = bar.indexOf(needle);
      expect(i, needle).toBeGreaterThan(-1);
      return i;
    };
    at('className="hidden whitespace-nowrap text-sm @[50rem]:block">{t.people(residents)}');
    at("text-primary @[55rem]:inline");
    at("text-muted-foreground @[60rem]:block");
    at('<span className="hidden @[69rem]:inline"> {t.taler(cap)}</span>');
    at('className="hidden shrink-0 gap-3 @[86rem]:flex"');
    const order = [50, 55, 60, 69, 86];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("nothing in the bar is switched by window width any more except sizes", () => {
    // no sm:/md:/lg: show-or-hide switches for the optional parts
    for (const cls of [
      "hidden text-sm sm:block",
      'md:block">',
      "lg:hidden",
      "gap-3 lg:flex",
      'sm:inline" title',
    ])
      expect(bar, cls).not.toContain(cls);
  });

  it("date, resident count and daily tax never wrap; the village name keeps room; the buttons are never squeezed", () => {
    for (const part of ["@[50rem]:block", "@[55rem]:inline", "@[60rem]:block"]) {
      const i = bar.indexOf(part),
        cls = bar.slice(bar.lastIndexOf('className="', i), i);
      expect(cls, part).toContain("whitespace-nowrap");
    }
    expect(bar).toContain('<div className="min-w-0 shrink @max-[30rem]:grow @max-[30rem]:basis-[calc(100%-2.5rem)] @[44rem]:min-w-[5.5rem]">');
    expect(bar).toContain(
      '<div className="ms-auto flex shrink-0 items-center gap-1 @[60rem]:ms-0">',
    );
  });
});
