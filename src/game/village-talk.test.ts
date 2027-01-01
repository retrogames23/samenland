// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { LANGS } from "./i18n";
import { inspectAt } from "./inspect";
import { VILLAGE_TALK } from "./lang/village-talk";
import { poseOf, townOf } from "./people";
import { ANSWERS, keepTalk, readTalk, talkStart, TRADES, tradeOfHouse, tradeOfJob } from "./village-talk";
import type { Seed } from "./world";

const NOW = Date.parse("2027-01-05T09:30:00Z"), DAY = 864e5;
beforeEach(() => localStorage.clear());

describe("talk with innkeeper, smith, miller and baker", () => {
  it("asks once, remembers the answer after seven days, and then the story is told", () => {
    const at = (t: number, v = "v1", who = 7) => talkStart(readTalk("u"), v, "wirt", who, t);
    expect(at(NOW)).toBe("start"); keepTalk("u", "v1", "wirt", 7, "b", NOW);
    expect(at(NOW + 6 * DAY)).toBeNull(); expect(at(NOW + 7 * DAY)).toBe("rb"); expect(at(NOW + 7 * DAY, "v1", 8)).toBeNull();
    expect(at(NOW, "v2")).toBe("start"); expect(talkStart(readTalk("u"), "v1", "schmied", 7, NOW)).toBe("start"); expect(talkStart(readTalk("other"), "v1", "wirt", 7, NOW)).toBe("start");
    keepTalk("u", "v1", "wirt", 7, null, NOW + 7 * DAY); expect(at(NOW + 99 * DAY)).toBeNull();
  });
  it("survives a broken browser memory", () => {
    for (const v of ["[]", "{", "3", "null"]) { localStorage.setItem("samenland-talk:u", v); expect(talkStart(readTalk("u"), "v", "wirt", 7, NOW)).toBe("start"); }
  });
  it("has every line in all eight languages, none left in another one", () => {
    for (const l of LANGS) for (const t of TRADES) {
      const x = VILLAGE_TALK[l][t], lines = [x.title.m, x.title.f, ...Object.values(x.ask), ...Object.values(x.say)];
      expect(lines.length, l).toBe(2 + ANSWERS.length + 7); for (const s of lines) expect(s.trim(), `${l} ${t}`).not.toBe("");
      if (l !== "de") expect(x.say.start).not.toBe(VILLAGE_TALK.de[t].say.start);
      expect(new Set(Object.values(x.say)).size).toBe(7);
    }
  });
  it("finds somebody at work behind the door of inn, smithy, mill and bakery of a grown village", () => {
    const s = { id: "a", x: 500, y: 500, realm: "europe", name: "A", owner: "B", hue: 1, user_id: "u", created_at: new Date(NOW - 320 * DAY).toISOString(), bought: ["bakery", "granary", "well2", "herbs", "healer", "infirmary", "school"].map((item, i) => ({ item, at: NOW - (300 - i) * DAY })) } as unknown as Seed;
    const tw = townOf(s, [s], NOW), found = new Set<string>();
    for (const p of tw.people) {
      const t = tradeOfJob(p.job); if (!t || !p.work || poseOf(p, tw, [s], NOW).act !== "work") continue;
      const ins = inspectAt(p.work[0], p.work[1], [s], NOW);
      if (ins && ins.x === p.work[0] && ins.y === p.work[1] && tradeOfHouse(ins.kind) === t) found.add(t);
    }
    expect([...found].sort()).toEqual([...TRADES].sort());
  });
  it("is wired for strangers only, by person and by house, and never at night", () => {
    const g = readFileSync("src/components/Game.tsx", "utf8");
    expect(g).toContain("if (!night && openTalk(p, nw)) return;"); expect(g).toContain("p.sick || p.seed.id === mine || p.role === \"guest\"");
    expect(g).toContain("ins.seed.id !== mine && mayorNear(ins.x, ins.y) && !isNight()");
  });
});
