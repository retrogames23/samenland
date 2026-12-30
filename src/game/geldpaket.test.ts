// Geldpaket (Entscheidungen Stephan 30.12.2026, docs/geldpaket.md): ein Zeitpunkt; vier Käufe ohne bisherige Rechenwirkung bringen je +1 Wohlstand.
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { economyChapter, geldpaketNotice } from "./economy-notice";
import { GELDPAKET_NOTICE_KEY, GELDPAKET_SINCE, GELDPAKET_TEST, geldpaketNoticeDue, geldpaketSince, kaufHebtWohlstand, TRUHE_FAKTOR } from "./geldpaket";
import { householdsOf } from "./households";
import { chestSize } from "./economy";
import { DICT, LANGS } from "./i18n";
import { GELDPAKET_T } from "./lang/geldpaket";
import { STIFT_T } from "./lang/stiftung";
import { PROSPER_WORKS, civicWealth, prosperityAt } from "./prosperity";
import { residentTax } from "./resident-tax";
import { sickChance } from "./sickness";
import { regelwechsel, simulate } from "./simulation/engine";
import { LOCATIONS, PROFILES } from "./simulation/profiles";
import { inRealm } from "./time";
import type { CharterPath, Seed } from "./world";

const DAY = 864e5, T = GELDPAKET_SINCE!, G = T - 300 * DAY, PFADE: CharterPath[] = ["farm", "craft", "trade", "culture"];
const dorf = (items: string[], path?: CharterPath, realm = "europe"): Seed => ({ id: "gp", name: "G", owner: "o", user_id: "u", hue: 0, x: 500, y: 260, realm, created_at: new Date(G).toISOString(),
  ...(path ? { charter: { path, at: G + DAY } } : {}), bought: items.map((item) => ({ item, at: G + 20 * DAY })) }) as Seed;
beforeEach(() => { delete GELDPAKET_TEST["europe"]; }); afterEach(() => { for (const k of Object.keys(GELDPAKET_TEST)) delete GELDPAKET_TEST[k]; });
const plus = (item: string, path?: CharterPath, basis: string[] = [], t = T) => prosperityAt(dorf([...basis, item], path), t, 400) - prosperityAt(dorf(basis, path), t, 400);

describe("Käufe ohne bisherige Rechenwirkung", () => {
  it("genau die entschiedenen: Geselle in Bauernmark und Gelehrtenstadt, Meister in der Gelehrtenstadt, Windmühlenreihe, Hammerwerk", () => {
    const hebt = PFADE.flatMap((p) => ["rank2", "rank3"].filter((i) => kaufHebtWohlstand(i, p)).map((i) => `${p} ${i}`)); expect(hebt).toEqual(["farm rank2", "culture rank2", "culture rank3"]);
    for (const i of ["millrow", "hammerworks"]) for (const p of [...PFADE, undefined]) expect(kaufHebtWohlstand(i, p)).toBe(true); for (const i of ["saltquay", "bigstore", "rank2", "title1", "spital1"]) expect(kaufHebtWohlstand(i, undefined)).toBe(false);
  });
  it("je genau +1, auch über der Obergrenze der Bürgerwerke, erst ab dem Zeitpunkt; andere Satzungen bekommen nichts", () => {
    const voll = Object.keys(PROSPER_WORKS);
    for (const b of [[], voll]) for (const [i, p] of [["rank2", "farm"], ["rank2", "culture"], ["rank3", "culture"], ["millrow", "farm"], ["hammerworks", "craft"]] as const) { expect(plus(i, p, b), `${i} ${p}`).toBeCloseTo(1, 9); expect(plus(i, p, b, T - 1)).toBe(0); }
    expect([plus("rank2", "trade"), plus("rank2", "craft"), plus("rank3", "farm"), plus("rank3", "trade"), plus("rank2")]).toEqual([0, 0, 0, 0, 0]);
  });
  it("hebt nur die Steuer; Haushalte, Bürger, Krankheit und Mitgift bleiben gleich", () => {
    const s = dorf([...Object.keys(PROSPER_WORKS), "rank2", "rank3", "millrow"], "culture"), lies = () => inRealm("europe", () => ({ h: householdsOf({ ...s }, [s], T).length, k: sickChance(s, T), m: civicWealth(s, T), t: residentTax({ ...s }, [s], T) }));
    const an = lies(); GELDPAKET_TEST["europe"] = Infinity; const aus = lies(); expect({ ...an, t: an.t.population }).toEqual({ ...aus, t: aus.t.population }); expect(an.t.income).toBeGreaterThan(aus.t.income);
  });
});

describe("Zeitpunkt, Texte und Hinweis", () => {
  it("09.01.2027, 00:00 UTC, auf jeder Karte; ohne Karte nie", () => { expect(T % DAY).toBe(0); expect(T).toBe(Date.UTC(2027, 0, 9)); expect(geldpaketSince("lab")).toBe(T); expect(geldpaketSince(null)).toBeNull(); });
  it("Hinweis einmal für Dörfer von vor dem Zeitpunkt", () => {
    const alt = new Date(T - DAY).toISOString(), neu = new Date(T).toISOString(); expect([geldpaketNoticeDue("europe", alt, T - 1), geldpaketNoticeDue("europe", alt, T), geldpaketNoticeDue("europe", neu, T + DAY), geldpaketNoticeDue(null, alt, T)]).toEqual([false, true, false, false]); expect(GELDPAKET_NOTICE_KEY.length).toBeLessThanOrEqual(40);
  });
  it("acht Sprachen, eigenständig, mit den Namen aus dem Spiel; die Anleitung wechselt am Zeitpunkt", () => {
    expect(new Set(LANGS.flatMap((l) => [GELDPAKET_T[l].kauf, GELDPAKET_T[l].works[1], GELDPAKET_T[l].buys[1], GELDPAKET_T[l].notice.intro])).size).toBe(32);
    for (const l of LANGS) {
      const t = DICT[l], g = GELDPAKET_T[l], k = g.buys[1].toLowerCase(); for (const n of [t.items["millrow"]![0], t.items["hammerworks"]![0], t.rank.ranks[1]!, t.rank.ranks[2]!, t.charter.paths["farm"]![0], t.charter.paths["culture"]![0]]) expect(k, `${l}: ${n}`).toContain(n.replace(/^Freie /, "").toLowerCase());
      expect(g.kauf).toMatch(/1|نقطة واحدة/); expect(g.works[1]).toMatch(/2|نقطتين/); expect(g.notice.intro).toContain("9");
      const buch = (at: number) => economyChapter(l, "europe", at)[1].map((p) => p[1]); expect(buch(T - 1)).not.toContain(g.buys[1]); expect(buch(T)).toEqual(expect.arrayContaining([g.works[1], g.buys[1]]));
      const h = geldpaketNotice(l, "europe", T); expect(h).toHaveLength(4); expect(h[3]![1].replace(/(\d)[.,\s](?=\d{3})/g, "$1").match(/\d+/g)!.map(Number).filter((n) => n > 99)).toEqual([1, 2, 3, 4].map((s) => chestSize(s, T))); expect(h[0]![1]).toContain(STIFT_T[l].neu.winter);
    }
  });
});

describe("Simulation mit und ohne Geldpaket", () => {
  it("nach einem Lauf ohne die Regel und regelwechsel() rechnet dasselbe Dorf wie frisch; ohne Angabe spielt ein Lauf ohne Geldpaket", () => {
    const cfg = { profile: PROFILES.regelmaessig!, charter: "farm" as const, location: "grain", days: 60, start: new Date(T + DAY).toISOString(), neighbourDistance: 40, built: true as const, heute: true as const };
    const r = simulate(cfg), at = T + 61 * DAY, frisch = (): Seed => ({ id: "00000000-sim-regelmaessig-farm-grain", name: "Sim", owner: "sim", hue: 0, x: LOCATIONS["grain"]!.at[0], y: LOCATIONS["grain"]!.at[1], realm: "europe", user_id: "sim", created_at: cfg.start, charter: { path: "farm", at: T + 2 * DAY }, bought: [...r.finalBought!, { item: "rank2", at: T + 2 * DAY }] });
    const lies = () => { const s = frisch(); return inRealm("europe", () => residentTax(s, [s], at)); }, warm = (regelwechsel(), lies()); simulate({ ...cfg, built: { geldpaket: true } }); regelwechsel(); expect(lies()).toEqual(warm);
    expect(GELDPAKET_TEST).toEqual({}); expect(simulate({ ...cfg, built: { geldpaket: false } }).ledger).toEqual(r.ledger);
  }, 60000);
  it("eine Truhengröße überall: Code, Migration 0235, Rücknahme, Zustandsprüfung, Doku und alle acht Sprachen nennen denselben Faktor und dieselben vier Grenzen", () => {
    const lies = (f: string) => readFileSync(f, "utf8"), M = lies("drizzle/migrations/0235_truhe_groesser.sql"), R = lies("docs/sql/0235/ruecknahme.sql"), Z = lies("docs/sql/0235/zustand.sql");
    const grenzen = [1200, 4000, 10000, 25000].map((c) => c * TRUHE_FAKTOR), stelle = `* CASE WHEN e.t >= timestamptz '${new Date(T).toISOString().slice(0, 10)} 00:00:00+00' THEN ${TRUHE_FAKTOR} ELSE 1 END;`;
    expect([1, 2, 3, 4].map((s) => chestSize(s, T))).toEqual(grenzen); expect(grenzen).toEqual([3600, 12000, 30000, 75000]);
    for (const f of [M, R]) { expect(f.split("* CASE WHEN e.t").length - 1).toBe(1); expect(f).toContain(stelle); }
    const de = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, "."); expect(M).toContain(`(${grenzen.map(de).join(" / ")} Mark`); expect(lies("docs/geldpaket.md")).toContain(`${grenzen.slice(0, 3).map(de).join(", ")} und ${de(grenzen[3]!)} Mark`);
    for (const l of LANGS) expect([...GELDPAKET_T[l].truhe[1].replace(/(?<=\d)[.,\s\u00a0\u202f](?=\d{3})/g, "").matchAll(/\d{4,}/g)].map((m) => Number(m[0])), l).toEqual(grenzen);
    const neu = /IF md5\(a\) = '(\w{32})'/.exec(M)![1]!, alt = /IF md5\(a\) IS DISTINCT FROM '(\w{32})'/.exec(M)![1]!; expect(Z).toContain(`WHEN '${alt}' THEN 'davor' WHEN '${neu}' THEN 'danach'`); expect(R).toContain(`IF md5(a) = '${alt}'`); expect(R).toContain(`IF md5(a) IS DISTINCT FROM '${neu}'`);
  });
});
