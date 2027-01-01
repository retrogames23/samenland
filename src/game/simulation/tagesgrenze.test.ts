/**
 * Tagesgrenze null über den ersten Winter (docs/ft4-e1-grunddorf.md), Testebene 3: je Fall 150 Tage nach dem Kauf, mit dem Werkzeug
 * scripts/grunddorf/grenze.ts. Alle drei Fälle hatten früher Rückstand: die Werkbank 33 Tage bis zu 6 Haushalte (Familien kamen früher und aßen
 * den Vorrat), Tor zur Welt 27 Tage bis zu 5 (das Grunddorf begann mit einem eigenen, größeren Anfangsvorrat).
 */
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, it } from "vitest";

const faelle = [
  ["workshop", "2027-10-20", "60", "craft", "healer,library"],
  ["gateway", "2027-09-20", "75", "farm", "healer,library,firehouse"],
] as const;
it("Heiler, Bibliothek und Feuerwehr kosten an keinem von 150 Tagen einen Haushalt, und niemand hungert", async () => {
  const laeufe = await Promise.all(faelle.map(([ort, gruendung, tag, satzung, kauf]) => promisify(execFile)("npx", ["tsx", "scripts/grunddorf/grenze.ts", ort, gruendung, tag, satzung, "-", kauf, "150"])));
  for (const [i, { stdout }] of laeufe.entries()) {
    const zeilen = stdout.split("\n").filter((z) => /^20/.test(z)).map((z) => z.split(";")); expect(zeilen.length).toBe(faelle[i]![4].split(",").length);
    for (const z of zeilen) expect([z[9], z[15], z[16]], z.join(";")).toEqual(["0", "0", "0"]);   // rueckstandstage, mangeltage, gehalten
    expect(stdout).toMatch(/Mangeltage 0, gehalten 0/);
  }
});
