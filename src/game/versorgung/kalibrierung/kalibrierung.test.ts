// FT3-2 Kalibrierung: Werkzeugtests (docs/ft3-2-kalibrierung.md). Die Kalibrierungsläufe selbst sind offline
// (proben.ts, lauf.ts); hier wird nur geprüft, dass Werkzeug und Empfehlung in sich stimmen.
import { describe, expect, it } from "vitest";
import { PARAMETER, parameterSatz, wert, type ParameterName } from "../parameter";
import { EMPFEHLUNG, SAETZE } from "./saetze";
import { rechne } from "./rechnung";
import { simulate } from "../../simulation/engine";
import { PROFILES } from "../../simulation/profiles";
import type { VersorgungsProbe } from "../../simulation/versorgung-probe";

describe("Empfohlener Parametersatz", () => {
  it("belegt jeden nicht beschlossenen Parameter genau einmal, ändert keinen beschlossenen und ist gültig", () => {
    const satz = parameterSatz(EMPFEHLUNG);                                // wirft bei B-Änderung, unbekanntem Namen, Bereich
    for (const [n, e] of Object.entries(PARAMETER) as [ParameterName, { status: string }][]) {
      expect(wert(satz, n), n).toBeGreaterThanOrEqual(0);
      if (e.status !== "B") expect(n in EMPFEHLUNG, n).toBe(true);
    }
    for (const [name, s] of Object.entries(SAETZE)) expect(() => parameterSatz(s), name).not.toThrow();
  });
});

describe("Versorgungsprobe der Simulation", () => {
  it("ändert den Simulationslauf nicht und liefert die Eingaben des Rechenkerns", () => {
    const cfg = { profile: PROFILES.regelmaessig, charter: "farm" as const, location: "grain", days: 12, start: "2027-01-04T00:00:00Z", neighbourDistance: 40 };
    const ohne = simulate(cfg), mit = simulate({ ...cfg, versorgungAt: [10] });
    expect(mit.daily).toEqual(ohne.daily);
    expect(ohne.versorgung).toBeUndefined();
    const p = mit.versorgung![0]!;
    expect(p.day).toBe(10);
    expect(p.buerger).toBeGreaterThan(0);
    expect(p.erwachsene).toBeLessThanOrEqual(p.personen);
    expect(p.felder.length).toBeGreaterThan(0);
  });
});

describe("Kalibrierungsrechnung", () => {
  const probe: VersorgungsProbe = {
    day: 1, now: Date.parse("2027-01-05T00:00:00Z"), radius: 10, haushalte: 30, buerger: 100, personen: 100, erwachsene: 70, kinder: 28, alte: 2, gesinde: 0,
    jobs: { farmer: 40, miller: 1, baker: 1, fisher: 1, hunter: 1 }, kaeser: 0,
    felder: Array.from({ length: 60 }, (_, i) => [1000 + i, i % 3 === 0 ? "weide" : "acker"] as [number, "acker" | "weide"]),
    fluss: false, fluten: [],
    gekauft: { molkerei: false, kornspeicher: true, speicher2: false, speicher3: false, erntedankhalle3: false, leuchtturm1: false, fischer: true, jaeger: true, backhaus: false, rank2: false, farm: false },
    bauten: {},
  };
  it("ist reproduzierbar und versorgt ein kleines Dorf mit der Empfehlung im zweiten Jahr vollständig", () => {
    const a = rechne(probe, EMPFEHLUNG), b = rechne(probe, EMPFEHLUNG);
    expect(a).toEqual(b);
    expect(a.ungedeckt).toBe(0);
    expect(a.bauernMax).toBeLessThanOrEqual(probe.erwachsene);
  });
  it("eine Missernte im ausgewerteten Jahr verbraucht Vorrat, ohne dass Nahrung entsteht", () => {
    const normal = rechne(probe, EMPFEHLUNG), miss = rechne(probe, EMPFEHLUNG, { missjahr: 0.8 });
    expect(miss.erzeugtGetreide).toBeLessThan(normal.erzeugtGetreide);
    expect(miss.getreideMin).toBeLessThanOrEqual(normal.getreideMin);
  });
});
