// Wirtschaftsumbau: guide chapter and one-time notice (economy-notice.ts, lang/economy-guide.ts).
import { describe, it, expect } from "vitest";
import { LANGS } from "./i18n";
import { ECONOMY } from "./lang/economy-guide";
import { BOOK } from "./lang/book";
import { ECONOMY_NOTICE_KEY, economyActive, economyChapter, economyNotice, economyNoticeDue } from "./economy-notice";
import { MONUMENT_LAB_SINCE, MONUMENT_PRICES_NEW, UNIVERSITY_PROSPER } from "./monument-price";
import { QUESTS, QUEST_REWARD } from "./quests";
import { CARE_NEED } from "./world";
import { FEED_FOOD_ITEM, FEED_HEALTH_ITEM } from "./households";
import { STIFT_DAYS, STIFT_MAX_DAYS } from "./stiftungszeit";

const S = MONUMENT_LAB_SINCE, DAY = 864e5;
const digits = (s: string) => s.replace(/[\s.,]/g, "");

describe("Hinweis zum Wirtschaftsumbau: wann, für wen, was", () => {
  it("fällig nur nach dem Stichtag der Karte und nur für Dörfer, die es vorher schon gab", () => {
    expect(economyNoticeDue("lab", "2026-11-01T00:00:00Z", S - 1)).toBe(false);
    expect(economyNoticeDue("lab", "2026-11-01T00:00:00Z", S)).toBe(true);
    expect(economyNoticeDue("europe", "2025-03-01T00:00:00Z", S + DAY)).toBe(true);
    expect(economyNoticeDue("europe", "2026-12-01T00:00:00Z", S + DAY)).toBe(false);      // founded at or after the cut-over: the rules are simply the rules
    expect(economyNoticeDue(undefined, "2025-03-01T00:00:00Z", S + 400 * DAY)).toBe(false);
  });
  it("Schlüssel passt in feast_reads (höchstens 40 Zeichen)", () => {
    expect(ECONOMY_NOTICE_KEY.length).toBeLessThanOrEqual(40);
    expect(ECONOMY_NOTICE_KEY).toMatch(/^notice:/);
  });
  it("zeigt nur, was auf der Karte gilt: öffentlich D15, im Lab zusätzlich Gemeinwesen, Material und Stiftungen", () => {
    expect(economyActive("europe", S + DAY)).toEqual({ d15: true, gemeinwesen: false, works: false, stift: false });
    expect(economyActive("lab", S + DAY)).toEqual({ d15: true, gemeinwesen: true, works: true, stift: true });
    expect(economyActive("europe", S - DAY).d15).toBe(false);
    for (const l of LANGS) {
      const t = ECONOMY[l];
      expect(economyNotice(l, "europe", S + DAY)).toEqual([t.prices, t.rates, t.effects]);
      const six = [t.resources, t.material, t.kontor, t.ankauf, t.works, t.quota];   // wood and stone, in reading order
      expect(economyNotice(l, "lab", S + DAY)).toEqual([t.prices, t.rates, t.effects, t.gemeinwesen, ...six, t.stift]);
      expect(economyNotice(l, "europe", S - DAY)).toEqual([]);
      const [title, items] = economyChapter(l, "europe", S + DAY);
      expect(title).toBe(t.chapter);
      expect(items).toEqual([t.quests, t.hud, t.care, t.prices, t.rates, t.effects]);
      expect(economyChapter(l, "europe", S - DAY)[1]).toEqual([t.quests, t.hud, t.care]);    // before: only what is always true
      expect(economyChapter(l, "lab", S + DAY)[1].length).toBe(14);
    }
  });
});

describe("Texte in acht Sprachen: vollständig und mit den echten Werten", () => {
  it("jede Sprache hat jeden Abschnitt, keinen Platzhalter und keine Kopie einer anderen Sprache", () => {
    const keys = ["quests", "hud", "care", "prices", "rates", "effects", "gemeinwesen", "resources", "material", "kontor", "ankauf", "works", "quota", "stift"] as const;
    for (const l of LANGS) {
      const t = ECONOMY[l];
      for (const k of keys) { expect(t[k][0].length, `${l}.${k}`).toBeGreaterThan(1); expect(t[k][1].length, `${l}.${k}`).toBeGreaterThan(l === "zh" || l === "ja" ? 45 : 120); expect(t[k][1]).not.toMatch(/TODO|\?\?\?|Lorem/); }
      for (const v of Object.values(t.notice)) expect(v.length, l).toBeGreaterThan(1);
      for (const o of LANGS) if (o !== l) for (const k of keys) expect(t[k][1], `${l}/${o}.${k}`).not.toBe(ECONOMY[o][k][1]);
    }
  });
  it("Preise, Fristen und Anteile im Text stimmen mit den Regeln überein", () => {
    const rewards = Object.values(QUEST_REWARD);
    for (const l of LANGS) {
      const t = ECONOMY[l], p = digits(t.prices[1]);
      // first and last step price of every monument named with a range, and the three lighthouse steps
      for (const k of ["theater", "cathedral", "university", "orangery", "harvest"]) for (const n of [MONUMENT_PRICES_NEW[k]![0]!, MONUMENT_PRICES_NEW[k]!.at(-1)!]) expect(p, `${l} ${k} ${n}`).toContain(String(n));
      for (const n of MONUMENT_PRICES_NEW["lighthouse"]!) expect(p, `${l} lighthouse ${n}`).toContain(String(n));
      expect(digits(t.quests[1]), l).toContain(String(QUESTS.length));
      expect(digits(t.quests[1]), l).toContain(String(Math.min(...rewards)));
      expect(digits(t.quests[1]), l).toContain(String(Math.max(...rewards)));
      expect(t.care[1], l).toContain(String(Math.round(FEED_FOOD_ITEM * 100)));
      expect(t.care[1], l).toContain(String(Math.round(FEED_HEALTH_ITEM * 100)));
      expect(t.stift[1], l).toContain(String(STIFT_DAYS));
      expect(t.stift[1], l).toContain(String(STIFT_MAX_DAYS));
      expect(t.effects[1], l).toContain(String(UNIVERSITY_PROSPER[1]));
    }
    expect(QUESTS.length).toBe(19);
    expect(CARE_NEED).toEqual([[1, 0], [2, 1], [3, 2]]);                              // one supply building; two and one facility; three and two
  });
  it("die Anleitung verspricht keinen Wegezoll-Wohlstand mehr und nennt die Bürgerwerke", () => {
    for (const l of LANGS) {
      const all = JSON.stringify(BOOK[l].chapters);
      expect(all, l).not.toMatch(/Wegezoll|road toll|péage|peaje|رسوم الطريق|मार्ग-कर|路税|通行税/);
      expect(all, l).toContain("20");
    }
  });
});
