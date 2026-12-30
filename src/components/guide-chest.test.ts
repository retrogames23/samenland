// The handbook's chest entry (Game.tsx, guide) names what each chest level holds. It once carried a hard-coded 800 for the
// wooden chest, which holds 1200. Game.tsx is mounted whole by no test, so this takes the entry's own expression from the
// source and runs it, in every language, against the capacities the game books with (economy.ts chestCap).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHEST_BASE, CHEST_CAP, CHEST_PRICE, CHEST_STEPS, chestCap, chestSize } from "@/game/economy";
import { bookChapters } from "@/game/book-at";
import { GELDPAKET_SINCE, TRUHE_FAKTOR } from "@/game/geldpaket";
import { DICT, LANGS, type Lang } from "@/game/i18n";
import { BOOK_EXTRA } from "@/game/lang/book-extra";
import { CHEST } from "@/game/lang/chest";

const src = readFileSync(new URL("./Game.tsx", import.meta.url), "utf8");
const from = "[CHEST[lang].title, `", to = "${CHEST[lang].notify}.`]";
const at = src.indexOf(from), entry = src.slice(at, src.indexOf(to, at) + to.length);
const T = GELDPAKET_SINCE!, VOR = T - 1;
const guideEntry = (lang: Lang, now = VOR): [string, string] =>
  new Function("CHEST", "chestSize", "now", "t", "lang", `return ${entry}`)(CHEST, chestSize, now, DICT[lang], lang);
/** What level 1..4 holds, by the rule that books the taxes. */
const capsAt = (now: number) => [0, 1, 2, 3].map((n) => chestCap("s", CHEST_STEPS.slice(0, n).map((item) => ({ seed_id: "s", item, created_at: "2026-11-01T00:00:00Z" })), now)), caps = capsAt(VOR);

describe("the chest in the handbook", () => {
  it("the entry stands in the guide once and takes every capacity from economy.ts, none as a number of its own", () => {
    expect(at).toBeGreaterThan(0);
    expect(src.indexOf(from, at + 1)).toBe(-1);
    expect(entry).toContain("chestSize(i + 1, now)");
    expect(entry).not.toMatch(/\d{3,}/);
  });
  it("the capacities are 1200, 4000, 10000 and 25000; the third level still costs 800", () => {
    expect(caps).toEqual([1200, 4000, 10000, 25000]); expect(caps).toEqual([CHEST_BASE, ...Object.values(CHEST_CAP)]);
    expect(capsAt(T)).toEqual(caps.map((c) => c * TRUHE_FAKTOR)); expect(capsAt(T)).toEqual([3000, 10000, 25000, 62500]);
    expect(CHEST_PRICE).toEqual({ chest2: 250, chest3: 800, chest4: 2000 });
  });
  it.each(LANGS)("%s: each level is named with what it really holds", (lang) => {
    const [title, text] = guideEntry(lang), c = CHEST[lang];
    expect(title).toBe(c.title);
    expect(text).toBe(`${c.intro} ${c.levels.map((l, i) => `${l}: ${DICT[lang].taler(caps[i]!)}`).join(" · ")}. ${c.notify}.`);
    expect(text).not.toContain(DICT[lang].taler(800));
  });
  it.each(LANGS)("%s: from the Geldpaket on both paragraphs name the larger capacities, the prices stay", (lang) => {
    const zahlen = (now: number) => { const alle = bookChapters(lang, now, undefined, "europe").flatMap(([, items]) => items).filter((x) => x[0] === BOOK_EXTRA[lang][1][0]![0]); expect(alle).toHaveLength(1); return (alle[0]![1].replace(/(\d)[.,\s](?=\d{3})/g, "$1").match(/\d+/g) ?? []).map(Number).sort((a, b) => a - b); };
    const rest = [...Object.values(CHEST_PRICE), 90]; expect(zahlen(VOR)).toEqual([...caps, ...rest].sort((a, b) => a - b)); expect(zahlen(T)).toEqual([...capsAt(T), ...rest].sort((a, b) => a - b));
    for (const n of capsAt(T)) expect(guideEntry(lang, T)[1]).toContain(DICT[lang].taler(n));
  });
  it.each(LANGS)("%s: the handbook's other chest paragraph names the same capacities and the prices", (lang) => {
    const text = BOOK_EXTRA[lang][1][0]![1].replace(/(\d)[.,\s](?=\d{3})/g, "$1");
    const numbers = (text.match(/\d+/g) ?? []).map(Number);
    for (const n of [...caps, ...Object.values(CHEST_PRICE)]) expect(numbers, `${lang}: ${n}`).toContain(n);
    expect(numbers.filter((n) => n === 800), `${lang}: 800 once, as a price`).toHaveLength(1);
  });
});
