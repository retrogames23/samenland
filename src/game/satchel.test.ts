import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_SATCHEL, give, GIFTS, ITEMS, keepSatchel, mergeSatchel, offersAt, readSatchel, satchelOf, take, thanked, thanksDue, thingsIn, worthAVisit, type Item } from "./satchel";
import { SATCHEL } from "./lang/satchel";
import { LANGS } from "./i18n";
import { WAYSIDE, WAY_GRAPH, WAY_KEYS, type WayKey } from "./wayside";
import { wayText } from "./lang/wayside-again";
import { ANSWERS, TRADES } from "./village-talk";

const D = 864e5, T0 = 1_800_000_000_000, none = EMPTY_SATCHEL, holding = (i: Item, s = none) => ({ ...s, got: { ...s.got, [i]: T0 - 1 } });
const nodes = (who: string) => (WAY_KEYS.includes(who as WayKey) ? [...new Set([...Object.keys(WAY_GRAPH[WAYSIDE[who as WayKey].tree]), ...Object.keys(wayText("de", who as WayKey).nodes)])] : ["start", ...ANSWERS, "ra", "rb", "rc", "gast"]);
const SOURCES: Record<Item, string> = { brot: "baecker", theriak: "theriak", rinde: "kraeuter", zeichen: "pilger" };

describe("the satchel", () => {
  it("every thing can be had and given, in a conversation that exists", () => {
    for (const i of ITEMS) expect(nodes(SOURCES[i]).some((n) => offersAt(none, { who: SOURCES[i] }, n, T0).some((o) => o.kind === "take" && o.item === i)), i).toBe(true);
    for (const g of GIFTS) {
      const [who, item] = g.split(":") as [string, Item];
      expect(WAY_KEYS.includes(who as WayKey) || who === "huette" || (TRADES as readonly string[]).includes(who), g).toBe(true);
      expect(nodes(who).some((n) => offersAt(holding(item), { who }, n, T0).some((o) => o.kind === "give")), g).toBe(true);
    }
  });
  it("holds each thing once, and a gift is gone", () => {
    const b = { who: "baecker", place: "v:1" }, s = take(none, b, "brot", T0);
    expect(thingsIn(take(s, b, "brot", T0))).toEqual(["brot"]);
    expect(offersAt(s, b, "a", T0)).toEqual([]);
    const g = give(s, { who: "spielmann" }, "brot", T0 + 1);
    expect(thingsIn(g)).toEqual([]); expect(give(g, { who: "hirtenkind" }, "brot", T0)).toBe(g);
    expect(worthAVisit(g, b, T0 + 6 * D)).toBe(false); expect(worthAVisit(g, b, T0 + 7 * D)).toBe(true);
    expect(worthAVisit(g, { who: "baecker", place: "w:1" }, T0)).toBe(true);
  });
  it("is spoken of after seven days, once, by the one who got it", () => {
    const p = { who: "wirt", place: "v:1" }, s = give(holding("zeichen"), p, "zeichen", T0);
    expect(thanksDue(s, p, T0 + 6 * D)).toBeNull(); expect(thanksDue(s, { who: "wirt", place: "v:2" }, T0 + 9 * D)).toBeNull();
    expect(thanksDue(s, p, T0 + 7 * D)?.gift).toBe("wirt:zeichen");
    const t = thanked(s, p, "zeichen", T0 + 7 * D); expect(thanksDue(t, p, T0 + 30 * D)).toBeNull();
    expect(offersAt(take(t, { who: "pilger" }, "zeichen", T0 + 8 * D), p, "gast", T0 + 30 * D)).toEqual([]);
  });
  it("the hut says nothing: one looks into the bowl of that hut, then it can be filled again", () => {
    const p = { who: "huette", place: "3:4" }, s = give(holding("brot"), p, "brot", T0), now = T0 + 14 * D;
    expect(offersAt(s, p, "start", now)).toEqual([]);
    expect(offersAt(s, p, "r1a", now).map((o) => o.kind)).toEqual(["look"]);
    expect(offersAt(s, { who: "huette", place: "5:5" }, "r1a", now)).toEqual([]);
    expect(offersAt(take(thanked(s, p, "brot", now), { who: "baecker" }, "brot", now), p, "r1a", now).map((o) => o.kind)).toEqual(["give"]);
  });
  it("still reads the first form of 1.1.2027", () => {
    const s = satchelOf({ has: ["gold", "brot"], gave: { "wirt:v:1/zeichen": 0, "spielmann/brot": T0 }, took: {} }), inn = { who: "wirt", place: "v:1" };
    expect(thingsIn(s)).toEqual(["brot"]); expect(thanksDue(s, { who: "spielmann" }, T0 + 7 * D)?.item).toBe("brot");
    expect(thanksDue(s, inn, T0)).toBeNull(); expect(offersAt(take(s, { who: "pilger" }, "zeichen", T0), inn, "gast", T0).filter((o) => o.item === "zeichen")).toEqual([]);
  });
  it("two devices: a thing given away on one is gone on both, a thing taken on the other is there", () => {
    const start = take(none, { who: "baecker", place: "v:1" }, "brot", T0);
    const phone = give(start, { who: "spielmann" }, "brot", T0 + 5), desk = take(start, { who: "pilger" }, "zeichen", T0 + 3);
    for (const m of [mergeSatchel(phone, desk), mergeSatchel(desk, phone)]) { expect(thingsIn(m)).toEqual(["zeichen"]); expect(thanksDue(m, { who: "spielmann" }, T0 + 8 * D)).not.toBeNull(); }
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
    expect(thingsIn(readSatchel("me"))).toEqual(["zeichen"]); expect(thingsIn(readSatchel("other"))).toEqual([]);
    store.set("samenland-satchel:me", "{oops"); expect(readSatchel("me")).toEqual(none);
    store.set("samenland-satchel:me", '{"got":[],"gave":{"x":"y"},"took":7}'); expect(readSatchel("me")).toEqual(none);
    vi.stubGlobal("localStorage", { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } });
    keepSatchel("me", none); expect(readSatchel("me")).toEqual(none);
  });
});
