// Ersatzwirkungen (ersatzwirkung.ts, switched off): worth of every answer, switch, transition, and no influence on households, growth or food.
import { afterEach, describe, expect, it } from "vitest";
import { DORFFRAGEN } from "./dorffragen";
import { activeBoons, answerAt, boonHours, boonOf, boonsFull, choiceOf, choicesOf as choicesOfEvent, packAnswer, pauseBis, resOf, type Decision } from "./encounters";
import { ERSATZ, ERSATZ_PAUSE_DAYS, ERSATZ_SINCE, ERSATZ_TEST, FREUDE_PUNKTE, ersatzSince, freudeBis, gesundBis } from "./ersatzwirkung";
import { economyChapter } from "./economy-notice";
import { LANGS } from "./i18n";
import { ERSATZ_T } from "./lang/ersatzwirkung";
import { rosterOf } from "./people";
import { householdsOf } from "./households";
import { prosperityAt } from "./prosperity";
import { residentTax } from "./resident-tax";
import { sickChance } from "./sickness";
import { verifyEncounterChoice } from "./encounter-verify";
import { setRealm } from "./time";
import { effAge, type Seed } from "./world";

const choicesOf = (e: string): string[] => choicesOfEvent(e as never);
const H = 3.6e6, D = 864e5, AB = Date.UTC(2027, 1, 1), R = "europe";
const d = (event: string, choice: string, at: number, cost = 0): Decision => ({ event, choice, at, cost });
const rows = Object.entries(ERSATZ).flatMap(([e, cs]) => Object.entries(cs).map(([c, a]) => ({ e, c, k: `${e}:${c}`, ...a })));
const mark = (r: { wood: number; stone: number } | null | undefined) => (r ? r.wood * 4 + r.stone * 6 : 0); // Kontor base prices
/** What an answer leaves over its price, from wood and stone alone; an answer that brings Mark counts them. */
const gewinn = (cost: number, r: { wood: number; stone: number } | null | undefined) => mark(r) - cost;
afterEach(() => { for (const k of Object.keys(ERSATZ_TEST)) delete ERSATZ_TEST[k]; });

describe("Ersatzwirkungen", () => {
  it("is switched off: no instant, and every answer, boon and effect is as before", () => {
    expect([ERSATZ_SINCE, ersatzSince(R), ersatzSince("lab"), ersatzSince(null)]).toEqual([null, null, null, null]);
    const t = Date.UTC(2030, 0, 1), s = { realm: R, decisions: rows.map((r) => d(r.e, r.c, t, r.cost)) };
    for (const r of rows) { expect(answerAt(r.e, r.c, R, t)?.fx, r.k).toBeTruthy(); expect(boonOf(d(r.e, r.c, t, Math.max(r.cost, 0)), R), r.k).toBeTruthy(); }
    expect([freudeBis(s, t + H), gesundBis(s, t + H)]).toEqual([null, null]);
  });
  it("covers exactly the answers that bring growth today, and keeps every price", () => {
    const t = AB, alle = [...new Set([...rows.map((r) => r.e), ...Object.keys(DORFFRAGEN)])].flatMap((e) => choicesOf(e).map((c) => [e, c] as const));
    for (const [e, c] of alle) { const a = answerAt(e, c, R, t)!; expect(!!a.fx, `${e}:${c}`).toBe(!!ERSATZ[e]?.[c]); if (a.fx) expect(ERSATZ[e]![c]!.cost, `${e}:${c}`).toBe(a.cost); }
    for (const e of ["healer", "minstrel", "storm", "wolf", "bees", "pilgrims", "tinker", "well", "cow", "painter", "flood", "tithe", "nursery", "maypole", "boundary", "werber", "weser", "sund", "ablass"]) for (const c of choicesOf(e)) expect(answerAt(e, c, R, t)!.fx, `${e}:${c}`).toBeNull();
  });
  it("every paid answer is worth more than its price in material alone, and more than every other answer to the same encounter", () => {
    for (const r of rows) {
      expect(!!(r.res || r.freude || r.gesund), r.k).toBe(true);
      if (r.cost <= 0) continue;
      expect(mark(r.res), r.k).toBeGreaterThan(r.cost);
      for (const c of choicesOf(r.e)) if (c !== r.c) {
        const a = ERSATZ[r.e]?.[c] ?? DORFFRAGEN[r.e]?.[c] ?? (packAnswer(r.e, c) as { cost: number; res?: { wood: number; stone: number } } | undefined) ?? { cost: choiceOf(r.e, c)!.cost };
        if (a.cost > 0) continue; // two paid answers are a real choice
        expect(gewinn(r.cost, r.res), `${r.k} > ${r.e}:${c}`).toBeGreaterThan(gewinn(a.cost, a.res));
      }
    }
  });
  it("an answer given before the instant keeps every growth hour it was paid for; the rest is credited at the instant, then nothing grows on", () => {
    ERSATZ_TEST[R] = AB;
    const alt = [d("steg", "carpenter", AB - 24 * H, 50), d("journeyman", "settle", AB - 500 * H, 80)], voll = 168 * 0.08 + choiceOf("journeyman", "settle")!.fx.h! * (choiceOf("journeyman", "settle")!.fx as { growth: number }).growth;
    expect(boonHours(alt, AB - 1, R)).toBeLessThan(voll - 10);
    for (const t of [AB, AB + H, AB + 99 * D]) expect(boonHours(alt, t, R)).toBeCloseTo(voll, 9);
    const neu = [...alt, ...rows.map((r) => d(r.e, r.c, AB, Math.max(r.cost, 0)))];
    expect(boonHours(neu, AB + 99 * D, R)).toBeCloseTo(voll, 9);
    expect([activeBoons(alt, R, AB - 1).length, activeBoons(alt, R, AB).length, boonsFull(neu, R, AB + 1)]).toEqual([1, 0, false]);
    expect(resOf(alt[0]!, R)).toBeNull();
    expect(resOf(d("steg", "carpenter", AB, 50), R)).toEqual(ERSATZ["steg"]!["carpenter"]!.res);
    expect(boonHours(alt, AB + D, "asia")).toBeCloseTo(voll - 120 * 0.08, 9); // a map without the instant: as before
  });
  it("visitors share one pause for paid gifts; the questions of the village and the material deals keep their own rules", () => {
    ERSATZ_TEST[R] = AB;
    const ds = [d("journeyman", "host", AB + H, 30)], t = AB + 2 * D;
    expect(pauseBis("monk", "copy", ds, R, t)).toBe(AB + H + ERSATZ_PAUSE_DAYS * D);
    expect(pauseBis("monk", "copy", ds, R, AB + H + ERSATZ_PAUSE_DAYS * D)).toBeNull();
    for (const [e, c] of [["monk", "teach"], ["zaun", "holz"], ["wedding", "feast"], ["merchant", "market"]] as const) expect(pauseBis(e, c, ds, R, t), `${e}:${c}`).toBeNull();
    expect(pauseBis("monk", "copy", [d("journeyman", "host", AB - 1, 30)], R, AB)).toBeNull(); // an old answer starts no pause
  });
});

describe("Ersatzwirkungen in a village", () => {
  const t0 = AB - 60 * D;
  const dorf = (decisions: Decision[]): Seed => ({ id: "s", name: "s", owner: "s", user_id: "s", x: 500, y: 340, hue: 0, realm: R, created_at: new Date(t0).toISOString(), charter: { path: "farm", at: t0 + D }, decisions,
    bought: ["hunter", "fisher", "herbs", "granary", "backhaus", "healer"].map((item, i) => ({ item, at: t0 + (i + 1) * D, cost: 100 })) }) as unknown as Seed;
  it("+5 Wohlstand and no sickness for the promised time, never added up, never past 100 – and both bring tax", () => {
    setRealm(R); ERSATZ_TEST[R] = AB;
    const a = AB + H, leer = dorf([]), f = dorf([d("lichtstube", "reigen", a), d("pfingsten", "preis", a + H, 25)]), g = dorf([d("brot", "spital", a, 30)]);
    const p = (s: Seed, t: number) => prosperityAt(s, t, 100);
    for (const [t, n] of [[a - 1, 0], [a + 1, FREUDE_PUNKTE], [a + H + 1, FREUDE_PUNKTE], [a + 97 * H - 1, FREUDE_PUNKTE], [a + 97 * H, 0]] as const) expect(p(f, t) - p(leer, t), String((t - a) / H)).toBeCloseTo(Math.min(n, 100 - p(leer, t)), 9);
    expect([sickChance(g, a + H), sickChance(g, a + 120 * H)]).toEqual([0, sickChance(leer, a + 120 * H)]); 
    const tage = [1, 2, 3, 4].map((i) => a + i * D); expect(tage.every((t) => sickChance(g, t) === 0) && tage.some((t) => sickChance(leer, t) > 0)).toBe(true);
    const steuer = (s: Seed) => tage.reduce((n, t) => n + residentTax(s, [s], t).income, 0);
    expect(steuer(f)).toBeGreaterThan(steuer(leer)); expect(steuer(g)).toBeGreaterThan(steuer(leer));
  });
  it("no answer changes growth, a household, a resident or a worker on any day", () => {
    setRealm(R); ERSATZ_TEST[R] = AB;
    const leer = dorf([]), voll = dorf(rows.map((r, i) => d(r.e, r.c, AB + i * 1000, Math.max(r.cost, 0))));
    const bild = (s: Seed, t: number) => JSON.stringify([effAge(s, [s], t), householdsOf(s, [s], t), rosterOf(s, [s], t).people.map((p) => [p.id, p.age, p.job, p.role])]);
    expect(householdsOf(leer, [leer], AB).length).toBeGreaterThan(40);
    for (let i = 0; i < 12; i++) expect(bild(voll, AB + (i * 1.3 + 0.2) * D), String(i)).toBe(bild(leer, AB + (i * 1.3 + 0.2) * D));
  });
  it("the server refuses a second paid gift within the pause and answers the same as the window", () => {
    setRealm(R); ERSATZ_TEST[R] = AB;
    const s = dorf([]); let offen: { t: number; e: string } | null = null;
    for (let i = 0; i < 4000 && !offen; i++) { const t = AB + 8 * D + i * H; for (const e of ["journeyman", "widow", "monk", "surveyor", "merchant", "fair", "harvest"]) { const c = Object.keys(ERSATZ[e]!)[0]!; if (verifyEncounterChoice(s, [s], t, e, c) === null) { offen = { t, e }; break; } } }
    expect(offen).not.toBeNull();
    const c = Object.keys(ERSATZ[offen!.e]!)[0]!, mit = dorf([d(offen!.e === "widow" ? "monk" : "widow", offen!.e === "widow" ? "copy" : "shelter", offen!.t - 20 * H, 40)]);
    expect(pauseBis(offen!.e, c, mit.decisions as Decision[], R, offen!.t)).not.toBeNull();
    expect(["pause", "stale"]).toContain(verifyEncounterChoice(mit, [mit], offen!.t, offen!.e, c));
  });
});

describe("texts", () => {
  it("eight languages; the guide follows the instant", () => {
    for (const l of LANGS) {
      const t = ERSATZ_T[l]; expect(t.freude(5, 3), l).toMatch(/5.*3|3.*5/); for (const x of [t.gesund(7), t.pause(7), t.stein(7)]) expect(x, l).toContain("7");
      const has = (at: number) => economyChapter(l, R, at)[1].some((s) => s[0] === t.guide[0]);
      expect(has(AB), l).toBe(false); ERSATZ_TEST[R] = AB; expect([has(AB - 1), has(AB)], l).toEqual([false, true]); delete ERSATZ_TEST[R];
    }
  });
});
