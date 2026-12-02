// Begegnungspaket (encounters.ts ↔ migration 0184): the limit of six growth boons for every boon answer, the three new
// growth answers, the two resource answers with one shared pause, the switch, and that nothing acts backwards.
// The database side: src/lib/begegnungspaket.pg.test.ts.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { BOON_LIMIT, ENCOUNTERS, ENCOUNTER_PACK_LAB_SINCE, ENCOUNTER_PACK_SINCE, PACK_ANSWERS, RES_PAUSE_DAYS, activeBoons, answerAt, boonHours, boonOf, boonsFull,
  choiceOf, choicesOf, encounterPack, encounterPackSince, resourcePauseUntil, type Decision, type EventKey } from "./encounters";
import { ENCOUNTER_PACK } from "./lang/encounter-pack";
import { economyChapter } from "./economy-notice";
import { DICT, type Lang } from "./i18n";

const H = 3.6e6, DAY = 24 * H;
const PUB = ENCOUNTER_PACK_SINCE, LAB = ENCOUNTER_PACK_LAB_SINCE;
const SQL = readFileSync(new globalThis.URL("../../drizzle/migrations/0184_begegnungspaket.sql", import.meta.url), "utf8");
const d = (event: string, choice: string, at: number, cost = choiceOf(event, choice)!.cost): Decision => ({ event, choice, at, cost });
/** The eleven boons of the table (unchanged by the pack). */
const ELEVEN: [string, string, number, number, number][] = [
  ["journeyman", "host", 30, 0.15, 72], ["journeyman", "settle", 80, 0.08, 168], ["ruin", "shrine", 60, 0.1, 120], ["widow", "shelter", 40, 0.06, 168],
  ["monk", "copy", 45, 0.08, 120], ["wedding", "feast", 60, 0.1, 120], ["surveyor", "map", 40, 0.05, 168], ["orphan", "adopt", 20, 0.05, 168],
  ["lichtstube", "reigen", 0, 0.05, 120], ["stoerer", "dulden", -10, 0.03, 96], ["gast", "frei", 0, 0.04, 96]];

describe("Begegnungspaket: Schalter", () => {
  it("lab 03.12.2026, öffentliche Karten 04.12.2026, je 00:00 UTC; ein Dorf ohne Karte nie; Migration und Code gleich", () => {
    expect(new Date(LAB).toISOString()).toBe("2026-12-03T00:00:00.000Z");
    expect(new Date(PUB).toISOString()).toBe("2026-12-04T00:00:00.000Z");
    expect([encounterPackSince("lab"), encounterPackSince("europe"), encounterPackSince("asia-2")]).toEqual([LAB, PUB, PUB]);
    for (const r of [null, undefined, ""]) expect(encounterPackSince(r)).toBe(Date.UTC(2100, 0, 4));
    expect([encounterPack("europe", PUB - 1), encounterPack("europe", PUB), encounterPack("lab", LAB - 1), encounterPack("lab", LAB)]).toEqual([false, true, false, true]);
    expect(SQL).toContain("WHEN _realm = 'lab' THEN timestamptz '2026-12-03 00:00:00+00'");
    expect(SQL).toContain("ELSE timestamptz '2026-12-04 00:00:00+00' END");
    expect(LAB % DAY + PUB % DAY).toBe(0);
  });
});

describe("Begegnungspaket: die elf bestehenden Boni bleiben unverändert", () => {
  it("Preis, Rate und Dauer jeder der elf Antworten; die Tabelle kennt keine weiteren", () => {
    for (const [e, c, cost, growth, h] of ELEVEN) expect([e, c, choiceOf(e, c)!.cost, choiceOf(e, c)!.fx], `${e}:${c}`).toEqual([e, c, cost, { h, growth }]);
    const all = (Object.keys(ENCOUNTERS) as EventKey[]).flatMap((e) => choicesOf(e).filter((c) => (choiceOf(e, c)!.fx as { growth?: number }).growth).map((c) => `${e}:${c}`));
    expect(all.sort()).toEqual(ELEVEN.map(([e, c]) => `${e}:${c}`).sort());
    // offered the same before and after the pack's instant
    for (const [e, c, cost, growth, h] of ELEVEN) for (const t of [PUB - 1, PUB + DAY]) expect(answerAt(e, c, "europe", t)).toEqual({ cost, fx: { h, growth }, res: null });
  });
});

describe("Begegnungspaket: neue Antworten (B, C)", () => {
  it("fünf Antworten mit den freigegebenen Preisen und Wirkungen; Migration und Code gleich", () => {
    expect(PACK_ANSWERS).toEqual({
      merchant: { market: { cost: 60, res: { wood: 12, stone: 6 } }, inn: { cost: 15, fx: { h: 72, growth: 0.05 } } },
      fair: { stall: { cost: 50, res: { wood: 10, stone: 5 } }, visit: { cost: 20, fx: { h: 72, growth: 0.05 } } },
      harvest: { feast: { cost: 20, fx: { h: 72, growth: 0.05 } } },
    });
    expect(SQL).toContain("WHEN ''merchant:market'' THEN 60 WHEN ''merchant:inn'' THEN 15");
    expect(SQL).toContain("WHEN ''fair:stall'' THEN 50 WHEN ''fair:visit'' THEN 20 WHEN ''harvest:feast'' THEN 20");
    expect(SQL).toContain("('merchant', 'inn', 0.05, 72, 15)");
    expect(SQL).toContain("('fair', 'visit', 0.05, 72, 20)");
    expect(SQL).toContain("('harvest', 'feast', 0.05, 72, 20)");
    expect(SQL).toContain("NEW.id::text, 12, 6)");
    expect(SQL).toContain("NEW.id::text, 10, 5)");
    expect(SQL).toContain("interval '14 days'");
    expect(RES_PAUSE_DAYS).toBe(14);
  });
  it("vor dem Stichtag sind die fünf Antworten kostenlos und ohne Wirkung wie bisher; ab ihm gelten Preis und Wirkung", () => {
    for (const [e, cs] of Object.entries(PACK_ANSWERS)) for (const [c, p] of Object.entries(cs)) {
      expect(choiceOf(e, c), `${e}:${c}`).toEqual({ cost: 0, fx: {} });   // the table itself is untouched
      expect(answerAt(e, c, "europe", PUB - 1)).toEqual({ cost: 0, fx: null, res: null });
      expect(answerAt(e, c, "europe", PUB)).toEqual({ cost: p.cost, fx: p.fx ?? null, res: p.res ?? null });
      expect(answerAt(e, c, "lab", LAB)).toEqual({ cost: p.cost, fx: p.fx ?? null, res: p.res ?? null });
      expect(answerAt(e, c, null, PUB + 400 * DAY)).toEqual({ cost: 0, fx: null, res: null });
    }
    // every other answer of the three visitors is a plain refusal: free, no effect, before and after
    for (const [e, c] of [["merchant", "pass"], ["fair", "stay"], ["harvest", "store"]] as const) for (const t of [PUB - 1, PUB])
      expect(answerAt(e, c, "europe", t)).toEqual({ cost: 0, fx: null, res: null });
    // no answer of the pack is a free extra reward
    for (const cs of Object.values(PACK_ANSWERS)) for (const p of Object.values(cs)) expect(p.cost).toBeGreaterThan(0);
  });
  it("nichts wirkt rückwirkend: eine früher kostenlos gegebene Antwort ist kein Bonus und kein Rohstoffgeschäft", () => {
    const old = [d("merchant", "inn", PUB - 40 * DAY, 0), d("harvest", "feast", PUB - 20 * DAY, 0), d("fair", "visit", PUB - DAY, 0), d("merchant", "market", PUB - 2 * DAY, 0)];
    for (const x of old) expect(boonOf(x, "europe")).toBeNull();
    expect(boonHours(old, PUB + 30 * DAY, "europe")).toBe(0);
    expect(activeBoons(old, "europe", PUB)).toEqual([]);
    expect(resourcePauseUntil(old, "europe", PUB)).toBeNull();
    // the same answers, paid from the instant on, count
    expect(boonOf(d("merchant", "inn", PUB, 15), "europe")).toEqual({ h: 72, growth: 0.05 });
    expect(boonHours([d("merchant", "inn", PUB, 15)], PUB + 10 * DAY, "europe")).toBeCloseTo(72 * 0.05, 10);
    expect(boonHours([d("harvest", "feast", PUB, 20)], PUB + 36 * H, "europe")).toBeCloseTo(36 * 0.05, 10);
    // and the eleven keep counting exactly as before, whatever their stored cost
    expect(boonHours([d("journeyman", "host", PUB - 100 * DAY)], PUB, "europe")).toBeCloseTo(72 * 0.15, 10);
    expect(boonOf(d("stoerer", "dulden", PUB, -10), "europe")).toEqual({ h: 96, growth: 0.03 });
  });
});

describe("Begegnungspaket: Altbestand mit Preis aus früheren Preislisten", () => {
  // live carries stored rows of the five pack answers with cost <> 0, all from before the pack (115 in the read-only check of
  // 2026-12-02 13:58 UTC — a finding, not a rule: nothing here depends on their number)
  const old = (at: number) => [d("merchant", "inn", at, 15), d("merchant", "inn", at, 400), d("fair", "visit", at, 20), d("harvest", "feast", at, 250), d("merchant", "market", at, 60), d("fair", "stall", at, 500), d("merchant", "market", at, -30)];
  it("zählt weder als Wachstumsbonus noch als Rohstoffgeschäft, gleich wie hoch der Preis war – bis zum letzten Augenblick vor dem Paketstart der Karte", () => {
    for (const [realm, start] of [["europe", PUB], ["asia-2", PUB], ["lab", LAB]] as const) for (const at of [start - 400 * DAY, start - DAY, start - 1]) {
      const ds = old(at);
      for (const x of ds) expect(boonOf(x, realm), `${realm} ${x.event}:${x.choice} ${x.cost}`).toBeNull();
      expect(activeBoons(ds, realm, at + H)).toEqual([]);
      expect(boonHours(ds, start + 30 * DAY, realm)).toBe(0);
      expect(resourcePauseUntil(ds, realm, at + H)).toBeNull();
      expect(resourcePauseUntil(ds, realm, start + H)).toBeNull();
      expect(boonsFull([...ds, ...ds], realm, start + H)).toBe(false);
    }
    // a village without a map: never
    for (const x of old(PUB + DAY)) expect(boonOf(x, null)).toBeNull();
    expect(resourcePauseUntil(old(PUB + DAY), null, PUB + 2 * DAY)).toBeNull();
  });
  it("dieselben Antworten ab dem Paketstart, bezahlt: sie zählen; lab und öffentliche Karten je nach ihrem eigenen Zeitpunkt", () => {
    expect(boonOf(d("merchant", "inn", PUB, 15), "europe")).toEqual({ h: 72, growth: 0.05 });
    expect(resourcePauseUntil([d("fair", "stall", PUB, 50)], "europe", PUB + DAY)).toBe(PUB + 14 * DAY);
    // between the two instants: lab counts, a public map does not yet
    const mid = LAB + 6 * H;
    expect(boonOf(d("fair", "visit", mid, 20), "lab")).toEqual({ h: 72, growth: 0.05 });
    expect(boonOf(d("fair", "visit", mid, 20), "europe")).toBeNull();
    expect(resourcePauseUntil([d("merchant", "market", mid, 60)], "lab", mid + DAY)).toBe(mid + 14 * DAY);
    expect(resourcePauseUntil([d("merchant", "market", mid, 60)], "europe", mid + DAY)).toBeNull();
    // the eleven existing boons never depend on the pack's instant or on a map
    expect(boonOf(d("journeyman", "host", PUB - 400 * DAY), null)).toEqual({ h: 72, growth: 0.15 });
    expect(boonHours([d("journeyman", "host", PUB - 400 * DAY)], PUB, null)).toBeCloseTo(72 * 0.15, 10);
    // the migration carries the same rule in both places
    expect(SQL).toContain("AND e.created_at >= public.encounter_pack_since((SELECT s.realm FROM public.seeds s WHERE s.id = _seed))))");
    expect(SQL).toContain("AND e.created_at >= public.encounter_pack_since(rm)");
  });
});

describe("Begegnungspaket: Obergrenze von sechs (A)", () => {
  const six = (t: number) => [d("journeyman", "settle", t - 5 * H), d("widow", "shelter", t - 4 * H), d("surveyor", "map", t - 3 * H), d("orphan", "adopt", t - 2 * H), d("lichtstube", "reigen", t - H), d("gast", "frei", t - H / 2)];
  it("zählt alle laufenden Wachstumsboni – bezahlte, kostenlose und solche, die Geld bringen", () => {
    const T = PUB + H;   // the paid pack answer lies after the instant; the others may lie on either side of it
    const ds = [...six(T), d("stoerer", "dulden", T - H / 4, -10), d("merchant", "inn", T - H / 8, 15)];
    expect(activeBoons(ds, "europe", T).map((x) => `${x.event}:${x.choice}`)).toEqual(["journeyman:settle", "widow:shelter", "surveyor:map", "orphan:adopt", "lichtstube:reigen", "gast:frei", "stoerer:dulden", "merchant:inn"]);
    expect(BOON_LIMIT).toBe(6);
  });
  it("gilt erst ab dem Stichtag der Karte; davor ist auch mit sechs laufenden Boni nichts gesperrt", () => {
    expect(boonsFull(six(PUB - DAY), "europe", PUB - DAY)).toBe(false);
    expect(boonsFull(six(PUB), "europe", PUB)).toBe(true);
    expect(boonsFull(six(PUB).slice(0, 5), "europe", PUB)).toBe(false);
    expect(boonsFull(six(LAB), "lab", LAB)).toBe(true);
    expect(boonsFull(six(PUB), null, PUB)).toBe(false);
  });
  it("laufende Boni werden nie gekürzt: mehr als sechs aus der Zeit davor laufen bis zum Ende weiter", () => {
    const before = [...six(PUB - H), d("stoerer", "dulden", PUB - H, -10), d("monk", "copy", PUB - H)];   // eight, taken before the instant
    const withLimit = boonHours(before, PUB + 30 * DAY, "europe");
    const each = before.reduce((a, x) => a + boonOf(x, "europe")!.h * boonOf(x, "europe")!.growth, 0);
    expect(withLimit).toBeCloseTo(each, 10);
    expect(activeBoons(before, "europe", PUB + H).length).toBe(8);
    expect(boonsFull(before, "europe", PUB + H)).toBe(true);
    // a place frees itself when a boon ends: gast:frei and stoerer:dulden run 96 h
    expect(activeBoons(before, "europe", PUB + 96 * H).length).toBe(6);
    expect(activeBoons(before, "europe", PUB + 121 * H).length).toBe(4);
    expect(boonsFull(before, "europe", PUB + 121 * H)).toBe(false);
  });
});

describe("Begegnungspaket: gemeinsame Pause der Rohstoffgeschäfte (C)", () => {
  it("beginnt mit einem bezahlten Geschäft, gilt für Händler und Jahrmarkt gemeinsam, 14 Tage", () => {
    const t = PUB + DAY;
    expect(resourcePauseUntil([], "europe", t)).toBeNull();
    const deal = [d("merchant", "market", t, 60)];
    expect(resourcePauseUntil(deal, "europe", t + 1)).toBe(t + 14 * DAY);
    expect(resourcePauseUntil(deal, "europe", t + 14 * DAY - 1)).toBe(t + 14 * DAY);
    expect(resourcePauseUntil(deal, "europe", t + 14 * DAY)).toBeNull();
    // the fair's deal starts the same pause; the later of two deals counts
    expect(resourcePauseUntil([d("fair", "stall", t, 50)], "europe", t + DAY)).toBe(t + 14 * DAY);
    expect(resourcePauseUntil([...deal, d("fair", "stall", t + 20 * DAY, 50)], "europe", t + 21 * DAY)).toBe(t + 34 * DAY);
  });
  it("Ablehnungen, Wachstumsantworten und andere Begegnungen lösen sie nicht aus", () => {
    const t = PUB + DAY;
    const ds = [d("merchant", "pass", t), d("merchant", "inn", t + H, 15), d("fair", "visit", t + 2 * H, 20), d("fair", "stay", t + 3 * H), d("harvest", "feast", t + 4 * H, 20), d("journeyman", "host", t + 5 * H), d("merchant", "market", t - 30 * DAY, 0)];
    expect(resourcePauseUntil(ds, "europe", t + 6 * H)).toBeNull();
  });
});

describe("Begegnungspaket: Texte und Anleitung", () => {
  it("acht Sprachen, jede Zeile gefüllt; die Antworten haben ihre Beschriftung", () => {
    const langs = Object.keys(DICT) as Lang[];
    expect(Object.keys(ENCOUNTER_PACK).sort()).toEqual([...langs].sort());
    expect(langs.length).toBe(8);
    for (const l of langs) {
      const p = ENCOUNTER_PACK[l];
      for (const s of [p.res(12, 6), p.fits(4, 6), p.storeFull, p.pause(3), p.pause(1), p.full, p.running(2, 6), p.none, p.left(5), p.left(100), ...p.guide]) expect(s.length, l).toBeGreaterThan(2);
      expect(p.res(12, 6)).toMatch(/12/); expect(p.res(12, 6)).toMatch(/6/);
      expect(p.pause(9)).toMatch(/9/); expect(p.running(2, 6)).toMatch(/2/); expect(p.running(2, 6)).toMatch(/6/);
      expect(p.guide[1]).toMatch(/14/);
      for (const [e, cs] of Object.entries(PACK_ANSWERS)) for (const c of Object.keys(cs)) expect(DICT[l].enc.choices[`${e}:${c}`], `${l} ${e}:${c}`).toBeTruthy();
    }
  });
  it("die Anleitung zeigt den Abschnitt erst ab dem Stichtag der Karte", () => {
    for (const l of Object.keys(DICT) as Lang[]) {
      const g = ENCOUNTER_PACK[l].guide;
      expect(economyChapter(l, "europe", PUB - 1)[1].some((s) => s[0] === g[0] && s[1] === g[1])).toBe(false);
      expect(economyChapter(l, "europe", PUB)[1].at(-1)).toEqual([g[0], g[1]]);
      expect(economyChapter(l, "lab", LAB)[1].at(-1)).toEqual([g[0], g[1]]);
    }
  });
});
