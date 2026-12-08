// Validation set-ups of SimConfig (Masterplan V1–V4): each option does what it says and nothing else (Testebene 3).
import { describe, expect, it } from "vitest";
import { simulate } from "./engine";
import { PROFILES } from "./profiles";

const base = { profile: PROFILES.regelmaessig, charter: "farm" as const, location: "grain", days: 70 };
describe("Validierungsaufbauten", () => {
  it("passive + noCharter: kein Kauf, keine Belohnung, keine Straße; nur Steuer, Mitgift und Ankauf fließen", () => {
    const r = simulate({ ...base, passive: true, noCharter: true, track: true, built: true });
    expect(r.bought).toEqual([]);
    expect(r.spent).toBe(0);
    expect(Object.keys(r.bySource).sort().filter((k) => !["start", "tax", "dowry", "ankauf", "raid"].includes(k))).toEqual([]);
    expect(r.track!.every((t) => t.ways === 0)).toBe(true);
    expect(r.built!.civic).toEqual([]);
    expect(r.built!.stift.rows).toEqual([]);
  });
  it("neighbours: 0, 1 oder 2 Nachbardörfer mit je einer Handelsstraße (Tag 14 und 45)", () => {
    const ways = (n: 0 | 1 | 2) => simulate({ ...base, neighbours: n, track: true }).track!.at(-1)!.ways;
    expect([ways(0), ways(1), ways(2)]).toEqual([0, 1, 2]);
  });
  it("loginUntil: bis zu diesem Tag wie der volle Lauf, danach kein Kauf mehr; die offene Baustufe bleibt mit ihrem eingezahlten Betrag stehen", () => {
    const full = simulate({ ...base, built: true }), cut = simulate({ ...base, loginUntil: 40, built: true });
    expect(cut.bought).toEqual(full.bought.filter((b) => b.day <= 40));
    expect(cut.ledger.filter((l) => l.kind === "debit" && l.source !== "raid").every((l) => l.day <= 40)).toBe(true);
    const site = cut.built!.civic[0]!;
    expect(site.fundedDay).toBeNull();
    expect(site.paid).toBe(cut.ledger.filter((l) => l.source === `${site.item}:r`).reduce((a, l) => a + l.amount, 0));
    expect(site.paid).toBeGreaterThan(0);
  });
  it("neighbourTowns und roads getrennt: Nachbarn ohne Straße zählen keinen Handelsweg; nie mehr Straßen als Nachbarn", () => {
    const ways = (t: 0 | 1 | 2, r: 0 | 1 | 2) => simulate({ ...base, neighbourTowns: t, roads: r, track: true }).track!.at(-1)!.ways;
    expect([ways(2, 0), ways(2, 1), ways(2, 2), ways(1, 2), ways(0, 2)]).toEqual([0, 1, 2, 1, 0]);
  });
  it("neighbourDistance: in 40 Feldern nehmen die Nachbarn weniger Land als in 15; diagnoseAt liefert die Messgrößen; coastRule erzwingt die Küstenform", () => {
    const d = (cfg: object) => simulate({ ...base, days: 120, diagnoseAt: [120], ...cfg }).diagnosis!.at(-1)!;
    const near = d({}), far = d({ neighbourDistance: 40 });
    expect(far.foreignTiles).toBeLessThan(near.foreignTiles);
    expect(far.ownTiles).toBeGreaterThan(near.ownTiles);
    for (const k of ["effAgeDays", "radius", "land", "dwellings", "dwellingUnits", "foodCapacity", "households", "citizens", "careStage", "sickChance", "ways"] as const) expect(typeof near[k]).toBe("number");
    expect(near.careStage).toBeGreaterThanOrEqual(2);
    // coast: founded before the cut-over = legacy stretch, from it on = equal-area; the forced rule overrides the date
    const coast = { location: "gateway", charter: "trade" as const };
    const old = d({ ...coast, start: "2026-11-12T00:00:00Z" }), neu = d({ ...coast, start: "2026-11-30T00:00:00Z" }), forced = d({ ...coast, start: "2026-11-30T00:00:00Z", coastRule: "legacy" });
    expect([old.coastAreaRule, neu.coastAreaRule, forced.coastAreaRule]).toEqual([false, true, false]);
    expect(old.k).not.toBe(neu.k);
    expect(forced.k).toBe(old.k);
    expect(d({ ...coast, start: "2026-11-12T00:00:00Z" }).coastAreaRule).toBe(false);   // the forced rule was restored
  });
  it("ohne Optionen unverändert: track, stopAfterHanse und neighbours fehlen im Ergebnis bzw. ändern es nicht", () => {
    const a = simulate(base), b = simulate({ ...base, neighbours: 2 });
    expect(a.track).toBeUndefined();
    expect(a.rankMetrics).toBeUndefined();
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
});
