/**
 * FT3-3 AP1, Testebene 3 (npm run test:sim): Alter und Beruf jedes Einwohners an 84 Dorfzuständen der Simulation.
 *
 * Die Zustände sind die der FT3-2-Kalibrierung (14 Szenarien, je 6 Zeitpunkte; darunter die 18 des
 * FT3-3-Architekturberichts). roster-referenz.json wurde auf dem Stand vor der Auslagerung (main 5d9eadc) aus townOf
 * erzeugt und hält je Zustand einen Fingerabdruck ALLER Personen (Kennung, Alter, Beruf, Geschlecht, Rolle, Haushalt,
 * Wohnung, Arbeitsort, Begine, Arbeit im Haus) und die Zählwerte. Geprüft wird:
 *   1. townOf liefert heute denselben Fingerabdruck wie vor der Auslagerung;
 *   2. rosterOf liefert für jeden Bürger dasselbe Alter, denselben Beruf, dasselbe Geschlecht, dieselbe Rolle wie townOf;
 *   3. labourOf zählt Arbeitskräfte und besetzte Berufe wie die FT3-2-Sonde (versorgung-probe.ts).
 * Neu schreiben (nur bei einer gewollten Regeländerung): ROSTER_REFERENZ=schreiben npx vitest run -c vitest.sim.config.ts <diese Datei>
 */
import { describe, it, expect, vi } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { townOf, isCitizen, type Person } from "../people";
import { structureAt, type Seed } from "../world";
import { pruefeRoster } from "./roster-vergleich";

const DATEI = new URL("./roster-referenz.json", import.meta.url).pathname;
const SCHREIBEN = process.env["ROSTER_REFERENZ"] === "schreiben";
const SZENARIEN: [string, string, string][] = [
  ["regelmaessig", "farm", "grain"], ["regelmaessig", "craft", "workshop"], ["regelmaessig", "trade", "gateway"], ["regelmaessig", "trade", "gateway-river"],
  ["regelmaessig", "craft", "workshop-tight"], ["regelmaessig", "farm", "grain-trap"], ["sparsam", "farm", "grain"], ["sparsam", "craft", "workshop"],
  ["sparsam", "trade", "gateway-river"], ["optimierer", "farm", "grain"], ["optimierer", "trade", "gateway"], ["optimierer", "trade", "gateway-river"],
  ["gelegenheit", "craft", "workshop"], ["gelegenheit", "farm", "grain-free"],
];
const TAGE = [30, 90, 180, 365, 545, 730];
type Eintrag = { abdruck: string; personen: number; buerger: number; arbeitskraefte: number; fischer: number; jaeger: number; mueller: number; baecker: number; kaeser: number };

const zeile = (p: Person) => [p.id, p.age, p.job, p.sex, p.role ?? "", p.hh ?? "", p.home[0], p.home[1], p.work ? p.work[0] : "", p.work ? p.work[1] : "", p.beguine ? 1 : 0, p.workIndoor ? 1 : 0].join(":");
function messen(s: Seed, seeds: Seed[], now: number): Eintrag {
  const t = townOf(s, seeds, now), leute = t.people.filter(isCitizen);
  const n = (job: string) => leute.filter((p) => p.job === job).length;
  return {
    abdruck: createHash("sha256").update(t.people.map(zeile).join("\n")).digest("hex").slice(0, 24),
    personen: t.people.length, buerger: leute.length, arbeitskraefte: leute.filter((p) => p.age >= 16 && p.age < 66).length,
    fischer: n("fisher"), jaeger: n("hunter"), mueller: n("miller"), baecker: n("baker"),
    kaeser: leute.filter((p) => p.job === "farmer" && p.work && structureAt(p.work[0], p.work[1], seeds, now)?.kind === "dairy").length,
  };
}

const ist: Record<string, Eintrag> = {};
let aktuell = "";
vi.mock("./versorgung-probe", () => ({
  versorgungsprobe: (s: Seed, seeds: Seed[], now: number, day: number) => {
    const e = messen(s, seeds, now);
    ist[`${aktuell} ${day}`] = e;
    pruefeRoster(s, seeds, now, e);
    return { day };
  },
}));

describe("FT3-3 AP1: Alter und Beruf wie vor der Auslagerung (84 Dorfzustände)", () => {
  const soll: Record<string, Eintrag> = existsSync(DATEI) ? JSON.parse(readFileSync(DATEI, "utf8")) : {};
  for (const [profil, satzung, ort] of SZENARIEN) it(`${profil} ${satzung} ${ort}`, async () => {
    const { simulate } = await import("./engine");
    const { PROFILES } = await import("./profiles");
    aktuell = `${profil} ${satzung} ${ort}`;
    simulate({ profile: PROFILES[profil as keyof typeof PROFILES]!, charter: satzung as never, location: ort, days: 730, start: "2027-01-04T00:00:00Z", neighbourDistance: 40, versorgungAt: TAGE });
    for (const tag of TAGE) {
      const k = `${aktuell} ${tag}`;
      expect(ist[k], k).toBeDefined();
      if (!SCHREIBEN) expect(ist[k], k).toEqual(soll[k]);
    }
  });
  it("Referenzdatei vollständig", () => {
    if (SCHREIBEN) { writeFileSync(DATEI, JSON.stringify(ist, null, 1) + "\n"); return; }
    expect(Object.keys(soll).sort()).toEqual(Object.keys(ist).sort());
    expect(Object.keys(soll).length).toBe(SZENARIEN.length * TAGE.length);
  });
});
