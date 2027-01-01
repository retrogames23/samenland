import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { waysideNear, markMet, readWayMem, wayKept, wayNext, wayStart, WAY_AGAIN, WAY_KEYS, WAY_GRAPH, WAYSIDE, WAY_PAUSE_H, type WayKey } from "./wayside";
import { WAYSIDE_TEXT } from "./lang/wayside";
import { wayText } from "./lang/wayside-again";
import { LANGS } from "./i18n";

const H = 3600e3, T0 = 1_800_000_000_000, any = () => true;
const scan = (now: number, mem = { last: 0, met: {} }) => { const r = []; for (let x = 20; x < 980; x += 9) for (let y = 20; y < 980; y += 37) { const w = waysideNear(x, y, now, mem, any); if (w) r.push(w); } return r; };

describe("wayside encounters", () => {
  it("has at least 20 distinct encounters", () => expect(WAY_KEYS.length).toBeGreaterThanOrEqual(20));
  it("stays hidden during the pause after a meeting", () => {
    expect(scan(T0, { last: T0 - (WAY_PAUSE_H - 1) * H, met: {} })).toHaveLength(0);
    expect(scan(T0, { last: T0 - (WAY_PAUSE_H + 1) * H, met: {} }).length).toBeGreaterThan(0);
  });
  it("is rare: only part of the map hosts one", () => {
    let hit = 0, n = 0; for (let x = 20; x < 980; x += 28) for (let y = 20; y < 980; y += 28) { n++; if (waysideNear(x, y, T0, { last: 0, met: {} }, any)) hit++; }
    expect(hit / n).toBeLessThan(0.9); expect(hit).toBeGreaterThan(0);
  });
  it("never repeats an encounter met within 14 days", () => {
    const met = Object.fromEntries(WAY_KEYS.filter((k) => k !== "pilger").map((k) => [k, T0 - 5 * 24 * H]));
    for (const w of scan(T0, { last: 0, met })) expect(w.key).toBe("pilger");
  });
  it("respects the land check", () => expect(waysideNear(500, 500, T0, { last: 0, met: {} }, () => false)).toBeNull());
  it("every node has text in all eight languages", () => {
    for (const l of LANGS) for (const k of WAY_KEYS) for (const node of Object.keys(WAY_GRAPH[WAYSIDE[k].tree])) {
      const n = wayText(l, k).nodes[node];
      expect(n?.say, `${l}.${k}.${node}`).toBeTruthy();
      if (node !== "start") expect(n?.ask, `${l}.${k}.${node}`).toBeTruthy();
    }
    for (const l of LANGS) expect(WAYSIDE_TEXT[l].ui.leave).toBeTruthy();
  });
});

import { vignetteOf } from "./wayside";
describe("wayside vignettes", () => {
  it("maps figures to fitting woodcuts", () => {
    expect(vignetteOf("hirschkalb")).toBe("fawn");
    expect(vignetteOf("frischling")).toBe("piglet");
    expect(vignetteOf("rothirsch")).toBe("stag");
    expect(vignetteOf("bache")).toBe("sow");
    expect(vignetteOf("salzfuhre")).toBe("cart");
    expect(vignetteOf("brief")).toBe("rider");
    expect(vignetteOf("koehler")).toBe("craft");
    expect(vignetteOf("pilger")).toBe("walker");
  });
});

describe("figures remember the mayor", () => {
  const store = new Map<string, string>();
  beforeEach(() => { store.clear(); vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }); });
  afterEach(() => vi.unstubAllGlobals());

  it("the next meeting opens with what was said, per account", () => {
    markMet("me", "theriak", T0, ["inhalt", "drei", "fort"]);
    expect(wayStart("theriak", readWayMem("me"))).toBe("r2");
    expect(wayStart("theriak", readWayMem("other"))).toBe("start");
    markMet("me", "theriak", T0, ["dulden"]);
    expect(wayStart("theriak", readWayMem("me"))).toBe("r1");
  });
  it("an answer on the way counts, a talk without one keeps the earlier memory", () => {
    expect(wayKept("fuhrmann", ["a", "a1"])).toBe("a");
    expect(wayKept("kraeuter", ["b"])).toBeNull();
    markMet("me", "kraeuter", T0, ["b", "b1"]); markMet("me", "kraeuter", T0, ["r1a"]);
    expect(wayStart("kraeuter", readWayMem("me"))).toBe("r1");
  });
  it("old, foreign and broken entries greet like the first time", () => {
    for (const raw of ['{"last":5,"met":{"pilger":5}}', '{"last":5,"met":{},"said":{"pilger":"toString"}}', '{"last":5}', "x"]) {
      store.set("samenland-wayside:me", raw);
      expect(wayStart("pilger", readWayMem("me")), raw).toBe("start");
      expect(() => markMet("me", "pilger", T0, ["a"]), raw).not.toThrow();
    }
  });
  it("every remembered answer exists, and its greeting and follow-up have text in all eight languages", () => {
    for (const [k, t] of Object.entries(WAY_AGAIN) as [WayKey, Record<string, string>][]) for (const [answer, r] of Object.entries(t)) {
      expect(WAY_GRAPH[WAYSIDE[k].tree][answer], `${k}.${answer}`).toBeDefined();
      expect(wayNext(k, r)).toEqual([`${r}a`]); expect(wayNext(k, `${r}a`)).toEqual([]);
      for (const l of LANGS) {
        const n = wayText(l, k).nodes;
        expect(n[r]?.say, `${l}.${k}.${r}`).toBeTruthy();
        expect(n[`${r}a`]?.say && n[`${r}a`]?.ask, `${l}.${k}.${r}a`).toBeTruthy();
      }
    }
  });
  it("the theriac pedlar sells nothing: every way ends with an answer he remembers", () => {
    const ends = (n: string): string[] => { const x = wayNext("theriak", n); return x.length ? x.flatMap(ends) : [n]; };
    expect(new Set(ends("start"))).toEqual(new Set(["dulden", "fort"]));
  });
  it("new lines never take the mayor for a man", () => {
    for (const k of Object.keys(WAY_AGAIN) as WayKey[]) for (const [id, n] of Object.entries(wayText("de", k).nodes)) if (k === "theriak" || id.startsWith("r")) expect(n.say + (n.ask ?? ""), `${k}.${id}`).not.toMatch(/\bHerr\b|Schulze/);
  });
});
