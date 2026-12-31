/** Platztausch: die einzeln geprüften Fälle der Messung (scripts/platztausch/messung.ts), Grenze null an jedem Tag. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { kaufLauf, skriptSumme, versorgungsLauf, zwillingsVersorgung } from "../../scripts/platztausch/messung";

describe("Platztausch: Regressionsfälle der unabhängigen Prüfung (PR #293), jeder der 60 Tage, Grenze null", () => {
  // [Lage, Kauftag, dx, dy]: Die Fassung 3583ef55 verlor in den ersten drei Fällen für 1 bis 2 Tage eine Wohnung, in den neun weiteren einen bewohnten Haushalt.
  const rest = [["workshop", 1, -2, 0], ["grain", 3, -5, -1], ["grain", 5, -5, -1]] as const;
  const bewohnt = [["grain", 1, -2, 3], ["grain", 1, -2, 2], ["grain", 3, -2, 3], ["grain", 3, -2, 2], ["grain", 5, -2, 3], ["grain", 5, -2, 2], ["grain", 10, -6, -4], ["workshop", 1, -2, 2], ["workshop", 1, -2, 3]] as const;
  for (const [name, faelle] of [["Restfall", rest], ["bewohnte Haushalte", bewohnt]] as const) for (const [ort, tag, dx, dy] of faelle) it(`${name}: ${ort}, Kauf an Tag ${tag} auf ${dx},${dy}`, () => {
    const l = kaufLauf(ort, tag, (a, b) => a === dx && b === dy).kaeufe.map((z) => z.split(";")).filter((z) => z[0] === "platztausch");
    expect(l.length).toBe(1);
    const [, , , , , feld, da, tageWohnung, minWohnung, tageBewohnt, minBewohnt, maxBewohnt] = l[0]!;
    expect(feld).not.toBe("verboten"); expect(Number(da)).toBeGreaterThan(0);
    expect([tageWohnung, minWohnung, tageBewohnt, minBewohnt, maxBewohnt]).toEqual(["0", "0", "0", "0", "0"]);
  }, 60_000);
});

describe("Platztausch: Versorgungstage und Schonfrist", () => {
  it("Herbstgründung, Nahrung begrenzt den Zuzug: 100 gerechnete Versorgungstage ohne einen Haushalt Unterschied", () => {
    const l = versorgungsLauf("grain", 60, "2027-09-20", { plaetze: 1 }).map((z) => z.split(";"));
    expect(l.length).toBe(100); expect(l[0]![5], "erster Versorgungstag nach der Schonfrist").toBe("46");
    expect(l.filter((z) => z[21] === "nahrung").length).toBeGreaterThan(50);
    expect(l.some((z) => Number(z[7]) < Number(z[6])), "heute fehlt einer").toBe(true);
    for (const z of l) expect(z[9], `Dorftag ${z[5]}`).toBe(z[8]);
    expect(l.every((z) => z[17] === "0")).toBe(true);
  }, 180_000);
});

describe("Zwillingsbau: Versorgungstage beider Dörfer", () => {
  // Küste, 26 Felder Abstand: Hier stand in der Reihenfolge des Servers ein Haus neben der Straßenmitte. Der Platz muss im selben Stand gesucht werden, in dem gerechnet wird.
  it("ein verdrängtes Feld kostet in 14 Tagen keinen Haushalt (spätere Tage und die offene Frage zum Wachstumsbonus: docs/zwillingsbau-absicherung.md, Abschnitt 5)", () => {
    const l = zwillingsVersorgung("gateway", "2027-09-20", 0, 14).map((z) => z.split(";")); expect(l.map((z) => z[4]).sort()).toEqual(["gruender", "partner"]);
    expect(l.some((z) => Number(z[7]) < 0), "ein Feld ist weg").toBe(true);
    for (const z of l) expect([z[6], z[10], z[11], z[12], z[15]], z.join(";")).toEqual(["14", "0", "0", "0", "0"]);
  }, 180_000);
});

it("die abgelegten Messwerte stammen von genau diesem Messskript", () => {
  for (const f of ["kaeufe", "tage", "dorf", "versorgung", "zwilling", "gruendung", "zwilling-versorgung"]) expect(readFileSync(new URL(`../../docs/validierung/platztausch-${f}.csv`, import.meta.url), "utf8").split("\n")[0]).toContain(`Skript ${skriptSumme()} `);
});
