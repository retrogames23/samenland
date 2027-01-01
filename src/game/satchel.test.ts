import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { give, GIFTS, ITEMS, keepSatchel, offersAt, readSatchel, take, thanked, thanksDue, worthAVisit, type Item, type Satchel } from "./satchel";
import { SATCHEL } from "./lang/satchel";
import { LANGS } from "./i18n";
import { WAYSIDE, WAY_GRAPH, WAY_KEYS, type WayKey } from "./wayside";
import { wayText } from "./lang/wayside-again";
import { ANSWERS, TRADES } from "./village-talk";

const D = 864e5, T0 = 1_800_000_000_000, none: Satchel = { has: [], gave: {}, took: {} };
const nodes = (who: string) => (WAY_KEYS.includes(who as WayKey) ? [...new Set([...Object.keys(WAY_GRAPH[WAYSIDE[who as WayKey].tree]), ...Object.keys(wayText("de", who as WayKey).nodes)])] : ["start", ...ANSWERS, "ra", "rb", "rc", "gast"]);
const SOURCES: Record<Item, string> = { brot: "baecker", theriak: "theriak", rinde: "kraeuter", zeichen: "pilger" };

describe("the satchel", () => {
  it("every thing can be had and given, in a conversation that exists", () => {
    for (const i of ITEMS) expect(nodes(SOURCES[i]).some((n) => offersAt(none, { who: SOURCES[i] }, n, T0).some((o) => o.kind === "take" && o.item === i)), i).toBe(true);
    for (const g of GIFTS) {
      const [who, item] = g.split(":") as [string, Item];
      expect(WAY_KEYS.includes(who as WayKey) || who === "huette" || (TRADES as readonly string[]).includes(who), g).toBe(true);
      expect(nodes(who).some((n) => offersAt({ ...none, has: [item] }, { who }, n, T0).some((o) => o.kind === "give")), g).toBe(true);
    }
  });
  it("holds each thing once, and a gift is gone", () => {
    const b = { who: "baecker", place: "v:1" }, s = take(none, b, "brot", T0);
    expect(take(s, b, "brot", T0).has).toEqual(["brot"]);
    expect(offersAt(s, b, "a", T0)).toEqual([]);
    const g = give(s, { who: "spielmann" }, "brot", T0);
    expect(g.has).toEqual([]); expect(give(g, { who: "hirtenkind" }, "brot", T0)).toBe(g);
    expect(worthAVisit(g, b, T0 + 6 * D)).toBe(false); expect(worthAVisit(g, b, T0 + 7 * D)).toBe(true);
    expect(worthAVisit(g, { who: "baecker", place: "w:1" }, T0)).toBe(true);
  });
  it("is spoken of after seven days, once, by the one who got it", () => {
    const p = { who: "wirt", place: "v:1" }, s = give({ ...none, has: ["zeichen"] }, p, "zeichen", T0);
    expect(thanksDue(s, p, T0 + 6 * D)).toBeNull(); expect(thanksDue(s, { who: "wirt", place: "v:2" }, T0 + 9 * D)).toBeNull();
    expect(thanksDue(s, p, T0 + 7 * D)?.gift).toBe("wirt:zeichen");
    const t = thanked(s, p, "zeichen"); expect(thanksDue(t, p, T0 + 30 * D)).toBeNull();
    expect(offersAt({ ...t, has: ["zeichen"] }, p, "gast", T0 + 30 * D)).toEqual([]);
  });
  it("the hut says nothing: one looks into the bowl of that hut, then it can be filled again", () => {
    const p = { who: "huette", place: "3:4" }, s = give({ ...none, has: ["brot"] }, p, "brot", T0), now = T0 + 14 * D;
    expect(offersAt(s, p, "start", now)).toEqual([]);
    expect(offersAt(s, p, "r1a", now).map((o) => o.kind)).toEqual(["look"]);
    expect(offersAt(s, { who: "huette", place: "5:5" }, "r1a", now)).toEqual([]);
    expect(offersAt({ ...thanked(s, p, "brot"), has: ["brot"] }, p, "r1a", now).map((o) => o.kind)).toEqual(["give"]);
  });
  it("has every line in all eight languages", () => {
    const leaves = (v: unknown, at: string): string[] => (typeof v === "string" ? [v.trim() ? at : `${at} EMPTY`] : Object.entries(v as object).flatMap(([k, w]) => leaves(w, `${at}.${k}`)));
    const de = leaves(SATCHEL.de, "");
    for (const l of LANGS) expect(leaves(SATCHEL[l], ""), l).toEqual(de);
    expect(Object.keys(SATCHEL.de.gifts).sort()).toEqual([...GIFTS].sort());
  });
});
describe("kept in this browser", () => {
  const store = new Map<string, string>();
  beforeEach(() => { store.clear(); vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }); });
  afterEach(() => vi.unstubAllGlobals());
  it("per account, and survives broken or blocked storage", () => {
    keepSatchel("me", take(none, { who: "pilger" }, "zeichen", T0));
    expect(readSatchel("me").has).toEqual(["zeichen"]); expect(readSatchel("other").has).toEqual([]);
    store.set("samenland-satchel:me", "{oops"); expect(readSatchel("me").has).toEqual([]);
    store.set("samenland-satchel:me", '{"has":["gold","brot"],"gave":[]}'); expect(readSatchel("me")).toEqual({ has: ["brot"], gave: {}, took: {} });
    vi.stubGlobal("localStorage", { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } });
    keepSatchel("me", none); expect(readSatchel("me").has).toEqual([]);
  });
});
