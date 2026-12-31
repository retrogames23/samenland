// Dorffragen (dorffragen.ts ↔ migration 0237): the rules every row keeps, the instant, nothing acts backwards, the texts.
import { describe, expect, it } from "vitest";
import { DORFFRAGEN, DORFFRAGEN_LAB_SINCE as LAB, DORFFRAGEN_SINCE as PUB, dorffragenSince } from "./dorffragen";
import { COMMONS_KEYS, activeBoons, answerAt, boonHours, boonOf, choiceOf, choicesOf, resOf, resourcePauseUntil, type Decision } from "./encounters";
import { DORFFRAGEN_T } from "./lang/dorffragen";
import { economyChapter } from "./economy-notice";
import { DICT, LANGS } from "./i18n";

const H = 3.6e6, d = (event: string, choice: string, at: number, cost = 0): Decision => ({ event, choice, at, cost });
const rows = Object.entries(DORFFRAGEN).flatMap(([e, cs]) => Object.entries(cs).map(([c, a]) => ({ e, c, ...a })));
const hours = (a: { fx?: { h: number; growth: number } }) => (a.fx ? a.fx.h * a.fx.growth : 0);
const goods = (a: { res?: { wood: number; stone: number } }) => (a.res ? a.res.wood * 4 + a.res.stone * 6 : 0); // Kontor base prices

describe("Dorffragen", () => {
  it("every question of the village and exactly its answers have a row", () => {
    expect(Object.keys(DORFFRAGEN).sort()).toEqual([...COMMONS_KEYS].sort());
    for (const k of COMMONS_KEYS) expect(Object.keys(DORFFRAGEN[k]!), k).toEqual(choicesOf(k));
  });
  it("a price always buys something, more than any answer without a price gives; only a plain refusal gives nothing", () => {
    for (const a of rows.filter((r) => r.cost > 0)) {
      expect(hours(a) + goods(a), `${a.e}:${a.c}`).toBeGreaterThan(0);
      for (const b of rows.filter((r) => r.e === a.e && r.cost <= 0))
        expect(a.fx ? hours(a) > hours(b) : goods(a) - a.cost > goods(b), `${a.e}:${a.c} > ${b.c}`).toBe(true);
    }
    expect(rows.filter((r) => !r.cost && !r.fx && !r.res).map((r) => `${r.e}:${r.c}`)).toEqual(["backtag:home", "kaper:selbst", "hansetag:vollmacht"]);
  });
  it("every question has an answer that is never closed: no price and no growth", () => {
    for (const k of COMMONS_KEYS) expect(rows.some((r) => r.e === k && r.cost <= 0 && !r.fx), k).toBe(true);
  });
  it("begins on the lab map first; never without a map; until then every question is as before", () => {
    expect([LAB % 864e5, PUB % 864e5, LAB < PUB]).toEqual([0, 0, true]);
    expect([dorffragenSince("lab"), dorffragenSince("europe-5"), dorffragenSince(null), dorffragenSince("")]).toEqual([LAB, PUB, null, null]);
    for (const r of rows) {
      const old = choiceOf(r.e, r.c)!, fx = old.fx as { h?: number; growth?: number };
      const before = { cost: old.cost, fx: fx.growth ? { h: fx.h, growth: fx.growth } : null, res: null };
      expect(answerAt(r.e, r.c, "europe", PUB - 1), `${r.e}:${r.c}`).toEqual(before);
      expect(answerAt(r.e, r.c, null, PUB + 900 * 864e5)).toEqual(before);
      expect(answerAt(r.e, r.c, "europe", PUB)).toEqual({ cost: r.cost, fx: r.fx ?? null, res: r.res ?? null });
    }
  });
  it("nothing acts backwards: answers given before keep exactly what they had", () => {
    const old = rows.map((r, i) => d(r.e, r.c, PUB - 1 - i * 1000));
    expect(old.filter((x) => boonOf(x, "europe")).map((x) => `${x.event}:${x.choice}`).sort()).toEqual(["gast:frei", "lichtstube:reigen", "stoerer:dulden"]);
    expect(old.filter((x) => resOf(x, "europe"))).toEqual([]);
    expect(boonHours([d("hansetag", "gefolge", PUB - 1)], PUB + 99 * 864e5, "europe")).toBe(0);
    expect(boonHours([d("hansetag", "gefolge", PUB, 150)], PUB + 99 * 864e5, "europe")).toBeCloseTo(14.4, 9);
    expect(activeBoons([d("hutewald", "mast", PUB)], "europe", PUB + H)).toHaveLength(1); // a free boon counts too
    expect(resourcePauseUntil([d("strand", "berge", PUB, 25)], "europe", PUB + H)).toBeNull(); // the pause belongs to merchant and fair
    expect(resOf(d("strand", "berge", PUB, 25), "europe")).toEqual({ wood: 10, stone: 0 });
  });
  it("texts in eight languages; the guide names them from the map's instant", () => {
    for (const l of LANGS) {
      const t = DORFFRAGEN_T[l];
      for (const s of [t.wood(7), t.fits(7)]) expect(s, l).toContain("7");
      expect(t.paid("20 M")).toContain("20 M"); expect(t.upTo("7 X")).toContain("7 X");
      expect(DICT[l].enc.choices["bier:frei"], l).toBeTruthy();
      const has = (at: number) => economyChapter(l, "europe", at)[1].some((s) => s[0] === t.guide[0]);
      expect([has(PUB - 1), has(PUB)], l).toEqual([false, true]);
    }
  });
});
