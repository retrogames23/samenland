// P6 – public start of the new economy (economy-since.ts ↔ migration 0182): the three TypeScript switches name one
// instant for every public map, the guide shows the rules from it, and the second one-time notice is due for villages
// that existed before. The database side is tested in src/lib/p6-aktivierung.pg.test.ts.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ECONOMY_NEVER, ECONOMY_PUBLIC_SINCE } from "./economy-since";
import { resourcesSince, RESOURCES_LAB_SINCE } from "./resources";
import { gemeinwesenActive, gemeinwesenSince, GEMEINWESEN_LAB_SINCE } from "./gemeinwesen";
import { stiftSince, STIFT_SINCE_LAB } from "./stiftungszeit";
import { ECONOMY_NOTICE_KEY, ECONOMY_NOTICE_P6_KEY, economyActive, economyChapter, economyNoticeKind, economyNoticeP6, economyNoticeP6Due } from "./economy-notice";
import { ECONOMY } from "./lang/economy-guide";
import type { Lang } from "./i18n";

const CUT = Date.parse("2026-12-04T00:00:00Z");
const PUBLIC = ["europe", "us-west", "us-east", "asia", "europe-2", "us-west-2", "us-east-2", "asia-2"];
const LANGS = Object.keys(ECONOMY) as Lang[];
const SQL = readFileSync(new globalThis.URL("../../drizzle/migrations/0182_wirtschaft_oeffentlich.sql", import.meta.url), "utf8");

describe("P6 Stichtag", () => {
  it("ein gemeinsamer Zeitpunkt, ein UTC-Tageswechsel; Migration und TypeScript nennen denselben", () => {
    expect(ECONOMY_PUBLIC_SINCE).toBe(CUT);
    expect(CUT % 864e5).toBe(0);
    expect(SQL.match(/2026-12-04 00:00:00\+00/g)!.length).toBeGreaterThanOrEqual(5);
    expect(SQL).not.toMatch(/2026-12-0[^4] /);
    for (const r of PUBLIC) expect([resourcesSince(r), gemeinwesenSince(r), stiftSince(r)], r).toEqual([CUT, CUT, CUT]);
  });
  it("lab behält seine früheren Zeitpunkte; ein Dorf ohne Karte schaltet nie", () => {
    expect([resourcesSince("lab"), gemeinwesenSince("lab"), stiftSince("lab")]).toEqual([RESOURCES_LAB_SINCE, GEMEINWESEN_LAB_SINCE, STIFT_SINCE_LAB]);
    for (const r of ["", null, undefined]) expect([resourcesSince(r), gemeinwesenSince(r), stiftSince(r)], String(r)).toEqual([ECONOMY_NEVER, ECONOMY_NEVER, ECONOMY_NEVER]);
    expect(ECONOMY_NEVER).toBe(Date.UTC(2100, 0, 4));
  });
  it("bis zur letzten Millisekunde davor gilt auf öffentlichen Karten die alte Regel, ab dem Zeitpunkt die neue", () => {
    for (const r of PUBLIC) {
      expect(economyActive(r, CUT - 1)).toMatchObject({ gemeinwesen: false, works: false, stift: false });
      expect(economyActive(r, CUT)).toMatchObject({ gemeinwesen: true, works: true, stift: true });
      expect(gemeinwesenActive(r, CUT - 1)).toBe(false);
      expect(gemeinwesenActive(r, CUT)).toBe(true);
    }
  });
});

describe("P6 Anleitung und Hinweis", () => {
  it("die Anleitung zeigt Gemeinwesen, Holz/Stein/Gemeindebauten und Stiftungen auf öffentlichen Karten erst ab dem Stichtag", () => {
    for (const l of LANGS) {
      const t = ECONOMY[l];
      const before = economyChapter(l, "europe", CUT - 1)[1], after = economyChapter(l, "europe", CUT)[1];
      for (const sec of [t.gemeinwesen, t.works, t.stift]) { expect(before).not.toContain(sec); expect(after).toContain(sec); }
      // Gemeinwesen, the six sections on wood and stone, Stiftungen and, at the same instant, the section of the Begegnungspaket (encounters.ts)
      expect(after.length).toBe(before.length + 9);
    }
  });
  it("der Hinweis ist fällig für öffentliche Dörfer, die vor dem Stichtag bestanden – nicht davor, nicht für spätere Gründer, nicht im Lab", () => {
    const old = "2026-10-01T00:00:00Z", fresh = "2026-12-04T00:00:00Z";
    expect(economyNoticeP6Due("europe", old, CUT - 1)).toBe(false);
    expect(economyNoticeP6Due("europe", old, CUT)).toBe(true);
    expect(economyNoticeP6Due("europe", fresh, CUT + 864e5 * 5)).toBe(false);
    expect(economyNoticeP6Due("lab", old, CUT + 1)).toBe(false);
    expect(economyNoticeP6Due(null, old, CUT + 1)).toBe(false);
    // before the instant nothing pops up on a public map; from it the newer notice comes first
    expect(economyNoticeKind("europe", old, CUT - 1)).toBeNull();     // public maps: no automatic notice before the instant
    for (const r of PUBLIC) expect(economyNoticeKind(r, old, CUT - 1), r).toBeNull();
    expect(economyNoticeKind("europe", old, CUT)).toBe("p6");
    expect(economyNoticeKind("europe", fresh, CUT + 864e5 * 5)).toBeNull();
    expect(economyNoticeKind("lab", old, CUT + 1)).toBe("d15");
    expect(ECONOMY_NOTICE_P6_KEY).not.toBe(ECONOMY_NOTICE_KEY);
    expect(ECONOMY_NOTICE_P6_KEY.length).toBeLessThanOrEqual(40);
  });
  it("der Hinweis sagt in jeder Sprache, was mit dem Dorf geschieht, welche Regeln gelten und was zu beachten ist", () => {
    for (const l of LANGS) {
      const t = ECONOMY[l], body = economyNoticeP6(l, "europe", CUT);
      expect(body[0]).toBe(t.notice2.village);
      expect(body.at(-1)).toBe(t.notice2.todo);
      expect(body).toEqual([t.notice2.village, t.notice2.old, t.resources, t.material, t.kontor, t.ankauf, t.works, t.quota, t.gemeinwesen, t.stift, t.notice2.todo]);
      for (const v of [t.notice2.title, t.notice2.intro, ...t.notice2.village, ...t.notice2.todo]) expect(v.length, l).toBeGreaterThan(3);
      // the real start stock is named (60 wood, 30 stone) and the notice makes no promise about money
      expect(t.notice2.village[1], l).toMatch(/60/);
      expect(t.notice2.village[1], l).toMatch(/30/);
      // the placement of Spital and Waage (G0) is part of the guide text
      expect(t.works[1].length, l).toBeGreaterThan(ECONOMY.zh.works[1].length - 1);
    }
    expect(ECONOMY.de.works[1]).toMatch(/Platz für Spital und Waage wählst du/);
    expect(ECONOMY.en.works[1]).toMatch(/choose the place for hospital and scales/);
  });
});
