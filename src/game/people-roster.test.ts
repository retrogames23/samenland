/**
 * FT3-3 AP1: das schlanke Roster (people.ts rosterOf) ist die eine Quelle für Alter und Beruf – townOf baut darauf auf,
 * die Versorgung zählt daraus Arbeitskräfte und besetzte Berufe (labourOf). Geprüft wird Person für Person gegen
 * townOf, an Dorfzuständen der Simulation und an gebauten Grenzfällen. Die volle Referenz über 84 Zustände
 * (Fingerabdruck von vor der Auslagerung) liegt in simulation/roster-referenz.test.ts (Testebene 3).
 */
import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { rosterOf, labourOf, townOf, isCitizen, type Person, type RosterPerson } from "./people";
import { townTiles, occupiedHomes } from "./households";
import { dwellingKey } from "./density";
import type { Seed } from "./world";
import { pruefeRoster, zahlenAusTown, type RosterZahlen } from "./simulation/roster-vergleich";

const DAY = 864e5;
const geprueft: { key: string; buerger: number; zahlen: RosterZahlen }[] = [];
let aktuell = "";
vi.mock("./simulation/versorgung-probe", () => ({
  versorgungsprobe: (s: Seed, seeds: Seed[], now: number, day: number) => {
    const zahlen = zahlenAusTown(s, seeds, now);
    geprueft.push({ key: `${aktuell} ${day}`, buerger: pruefeRoster(s, seeds, now, zahlen), zahlen });
    return { day };
  },
}));

describe("Roster: jede Person wie in townOf (Dorfzustände der Simulation)", () => {
  const TAGE = [5, 15, 30, 60, 100, 150, 200];
  for (const [profil, satzung, ort] of [["regelmaessig", "farm", "grain"], ["optimierer", "trade", "gateway-river"], ["sparsam", "craft", "workshop"]] as const)
    it(`${profil} ${satzung} ${ort}: Tage ${TAGE.join(", ")}`, async () => {
      const { simulate } = await import("./simulation/engine");
      const { PROFILES } = await import("./simulation/profiles");
      aktuell = `${profil} ${satzung} ${ort}`;
      simulate({ profile: PROFILES[profil], charter: satzung, location: ort, days: 200, start: "2027-01-04T00:00:00Z", neighbourDistance: 40, versorgungAt: TAGE });
      const eigene = geprueft.filter((g) => g.key.startsWith(aktuell));
      expect(eigene.map((g) => g.key)).toEqual(TAGE.map((t) => `${aktuell} ${t}`));
      expect(eigene.at(-1)!.buerger).toBeGreaterThan(eigene[0]!.buerger);
    }, 600_000);
  it("die Zustände decken die gezählten Berufe ab: Fischer, Jäger, Müller und Bäcker kommen besetzt vor", () => {
    for (const k of ["fischer", "jaeger", "mueller", "baecker"] as const) expect(geprueft.some((g) => g.zahlen[k] > 0), k).toBe(true);
    expect(geprueft.some((g) => g.zahlen.arbeitskraefte < g.buerger)).toBe(true);
  });
});

describe("Roster: gebaute Grenzfälle", () => {
  const c0 = Date.parse("2026-01-01T00:00:00Z");
  const dorf = (id: string, x: number, y: number, mehr: Partial<Seed> = {}): Seed => ({ id, name: "T", owner: "o", hue: 1, x, y, created_at: new Date(c0).toISOString(), ...mehr });
  const kauf = (item: string, tag: number) => ({ item, at: c0 + tag * DAY });
  const faelle: [string, Seed, number[]][] = [
    ["herrenloses Dorf", dorf("ro-npc", 354, 150), [1, 20, 200, 700]],
    ["Spielerdorf ohne Käufe", dorf("ro-leer", 500, 340, { user_id: "u1" }), [1, 3, 40, 365]],
    ["Bauernmark mit Molkerei, Fischer, Jäger, Backhaus, Kornspeicher", dorf("ro-farm", 500, 340, { user_id: "u2", charter: { path: "farm", at: c0 + DAY },
      bought: [kauf("fisher", 5), kauf("hunter", 8), kauf("backhaus", 30), kauf("granary", 40), kauf("dairy", 60), kauf("herbs", 70)] }), [4, 6, 31, 61, 90, 400, 800]],
    ["Handwerksort am Fluss mit Beginenhof und Heiler", dorf("ro-craft", 580, 340, { user_id: "u3", charter: { path: "craft", at: c0 + DAY },
      bought: [kauf("herbs", 3), kauf("healer", 50), kauf("beginen", 120), kauf("fisher", 10), kauf("woodcamp", 20)] }), [11, 51, 130, 300, 600]],
  ];
  // people-roster.referenz.json: Fingerabdruck ALLER Personen aus townOf (auch Schulze), erzeugt auf main 5d9eadc vor der
  // Auslagerung. Er ändert sich nur, wenn sich Alter, Beruf, Wohnung, Arbeitsort oder die Reihenfolge einer Person ändern.
  const referenz: Record<string, { abdruck: string; personen: number; berufe: string }> = JSON.parse(readFileSync(new URL("./people-roster.referenz.json", import.meta.url), "utf8"));
  const zeile = (p: Person) => [p.id, p.age, p.job, p.sex, p.role ?? "", p.hh ?? "", p.home[0], p.home[1], p.work ? p.work[0] : "", p.work ? p.work[1] : "", p.beguine ? 1 : 0, p.workIndoor ? 1 : 0].join(":");
  for (const [name, s, tage] of faelle) it(`${name}: townOf wie vor der Auslagerung; Alter, Beruf, Geschlecht, Rolle und Posten jeder Person im Roster wie townOf`, () => {
    const seeds = [s, dorf(`${s.id}-n`, s.x + 40, s.y, { created_at: new Date(c0 - 60 * DAY).toISOString() })];
    for (const tag of tage) {
      const now = c0 + tag * DAY + 7 * 3.6e6, t = townOf(s, seeds, now), soll = referenz[`${s.id} ${tag}`]!;
      expect(t.people.length, `${s.id} ${tag}`).toBe(soll.personen);
      expect(createHash("sha256").update(t.people.map(zeile).join("\n")).digest("hex").slice(0, 24), `${s.id} ${tag}`).toBe(soll.abdruck);
      expect(pruefeRoster(s, seeds, now)).toBeGreaterThan(0);
    }
  });
  it("die Referenz deckt genau diese Fälle ab", () => {
    expect(Object.keys(referenz).sort()).toEqual(faelle.flatMap(([, s, tage]) => tage.map((t) => `${s.id} ${t}`)).sort());
  });
  it("Haushaltsgrößen: je Wohnung genau so viele Personen wie der Haushalt, Kennung = Wohnungsschlüssel × 8 + Platz, das erste Mitglied ist das Haupt", () => {
    const [, s] = faelle[2]!, seeds = [s], now = c0 + 400 * DAY;
    const tt = townTiles(s, seeds, now), hh = occupiedHomes(s, seeds, now, tt.byKind), ro = rosterOf(s, seeds, now);
    expect(ro.people.length).toBe(hh.reduce((n, h) => n + h.size, 0));
    expect(new Set(hh.map((h) => h.size)).size).toBeGreaterThan(2);                       // verschiedene Haushaltsgrößen kommen vor
    let i = 0;
    for (const h of hh) {
      const key = dwellingKey(h.home[0], h.home[1], h.unit ?? 0);
      for (let m = 0; m < h.size; m++, i++) { const p = ro.people[i]!; expect(p.hh).toBe(key); expect(p.id).toBe(key * 8 + m); if (m === 0) expect(p.role).toBe("head"); }
    }
  });
  it("kein Schulze, keine Gäste: nur Haushaltsmitglieder; townOf hat für ein Spielerdorf genau den Schulzen mehr", () => {
    const [, s] = faelle[1]!, seeds = [s], now = c0 + 40 * DAY;
    const ro = rosterOf(s, seeds, now), t = townOf(s, seeds, now);
    expect(ro.people.every((p) => p.id >= 0)).toBe(true);
    expect(t.people.filter((p) => !isCitizen(p)).map((p) => p.role)).toContain("mayor");
    expect(ro.people.length).toBe(t.people.filter(isCitizen).length);
  });
  it("rein: zweimal gerechnet und mit übergebenen Kacheln dasselbe", () => {
    const [, s] = faelle[2]!, seeds = [s], now = c0 + 90 * DAY;
    const bild = (p: RosterPerson[]) => p.map((q) => [q.id, q.age, q.job, q.sex, q.role, q.post?.join(","), q.postKind, q.beguine].join(":"));
    const a = bild(rosterOf(s, seeds, now).people);
    expect(bild(rosterOf(s, seeds, now).people)).toEqual(a);
    expect(bild(rosterOf(s, seeds, now, townTiles(s, seeds, now)).people)).toEqual(a);
  });
});

describe("labourOf: Arbeitskräfte von 16 bis 65 und besetzte Berufe", () => {
  const p = (age: number, job: RosterPerson["job"], postKind?: RosterPerson["postKind"]): RosterPerson =>
    ({ id: age, hh: 1, home: [0, 0], unit: 0, sex: "f", age, role: "head", job, post: postKind ? [1, 1] : null, ...(postKind ? { postKind } : {}), beguine: false });
  it("Altersgrenzen: 15 zählt nicht, 16 und 65 zählen, 66 zählt nicht", () => {
    expect(labourOf({ people: [p(15, "child"), p(16, "homemaker"), p(65, "homemaker"), p(66, "retired")] }).workers).toBe(2);
    expect(labourOf({ people: [] })).toEqual({ workers: 0, fisher: 0, hunter: 0, miller: 0, baker: 0, cheesemaker: 0 });
  });
  it("besetzte Berufe: je Person einmal; Käser ist nur der Bauer mit Posten in der Molkerei", () => {
    const l = labourOf({ people: [p(30, "fisher", "fishery"), p(31, "fisher", "smokehouse"), p(32, "hunter", "lodge"), p(33, "miller", "mill"), p(34, "miller", "watermill"), p(35, "miller", "millrow"),
      p(36, "baker", "bakery"), p(37, "baker", "backhaus"), p(38, "farmer", "dairy"), p(39, "farmer", "dairy"), p(40, "farmer", "harvesthall"), p(41, "farmer"), p(42, "crafter", "workshop")] });
    expect(l).toEqual({ workers: 13, fisher: 2, hunter: 1, miller: 3, baker: 2, cheesemaker: 2 });
  });
  it("ein Rentner mit früherem Beruf gibt es nicht: ab 66 ist der Beruf „retired“ und zählt in keinem Beruf", () => {
    expect(labourOf({ people: [p(70, "retired")] })).toEqual({ workers: 0, fisher: 0, hunter: 0, miller: 0, baker: 0, cheesemaker: 0 });
  });
});

describe("Roster: schlank (Quelltext)", () => {
  const quelle = readFileSync(new URL("./people.ts", import.meta.url), "utf8");
  const koerper = quelle.slice(quelle.indexOf("export function rosterOf("), quelle.indexOf("export function labourOf("));
  it("rosterOf ruft weder townOf noch die Szene: keine Namen, Wege, Hochzeiten, Krankheit, Gäste", () => {
    expect(koerper.length).toBeGreaterThan(500);
    for (const verboten of ["townOf(", "buildTown(", "marry(", "falls(", "processions(", "pickFree(", "newcomerNames(", "bornAt(", "assignHauls(", "guestNow(", "orphanNow(", "pathAt(", "routes"])
      expect(koerper.includes(verboten), verboten).toBe(false);
  });
  it("buildTown bestimmt Alter und Beruf nicht mehr selbst: es liest sie aus rosterOf", () => {
    const bau = quelle.slice(quelle.indexOf("function buildTown("), quelle.indexOf("function marry("));
    expect(bau).toContain("rosterOf(s, seeds, now)");
    for (const verboten of ["slots.findIndex", "farmShare(", 'role = "lodger"', "age >= 66"]) expect(bau.includes(verboten), verboten).toBe(false);
  });
});
