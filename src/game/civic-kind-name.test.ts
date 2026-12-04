// The tile card ("… im Bau") and the tile strip show a Gemeindebau by its name, never by its raw kind ("spital1").
import { describe, expect, it } from "vitest";
import { CIVIC_STAGES } from "./civic";
import { DICT, LANGS } from "./i18n";
import { CIVIC_T, civicKindName } from "./lang/civic";

describe("Name eines Gemeindebaus im Baufenster", () => {
  it("deutsch: jede Stufe des Spitals heißt „Spital“, jede der Ratswaage „Ratswaage“", () => {
    expect(["spital1", "spital2", "spital3"].map((k) => civicKindName("de", k))).toEqual([
      "Spital",
      "Spital",
      "Spital",
    ]);
    expect(["waage1", "waage2"].map((k) => civicKindName("de", k))).toEqual([
      "Ratswaage",
      "Ratswaage",
    ]);
    expect(DICT.de.site(civicKindName("de", "spital1")!)).toBe("Spital im Bau");
    expect(DICT.de.inTown(civicKindName("de", "spital1")!, "Figgerich")).toBe(
      "Spital in Figgerich",
    );
  });

  it("alle acht Sprachen: jede Stufe hat einen Namen ohne Kennung, ohne Doppelpunkt und ohne Ziffer", () => {
    for (const lang of LANGS)
      for (const k of CIVIC_STAGES) {
        const name = civicKindName(lang, k);
        expect(name, `${lang} ${k}`).toBeTruthy();
        expect(name, `${lang} ${k}`).not.toMatch(/^(spital|waage)[0-9]|[:：0-9]/);
        // it is the beginning of the first stage's own name
        expect(
          CIVIC_T[lang].stages[k.startsWith("spital") ? "spital1" : "waage1"][0].startsWith(name!),
          `${lang} ${k}`,
        ).toBe(true);
      }
  });

  it("andere Gebäude und unbekannte Kennungen: kein Name (die Karte nimmt dann wie bisher den Namen des Gebäudes)", () => {
    for (const k of [
      "quarry",
      "church",
      "spital",
      "waage",
      "spital0",
      "spital1:r1",
      "stift:spital:1",
      "",
    ])
      expect(civicKindName("de", k), k).toBeNull();
    // a later stage that has no text yet still gets the building's name
    expect(civicKindName("de", "spital7")).toBe("Spital");
  });

  it("Game.tsx: Baufenster und Kurzinfo greifen auf diesen Namen zurück, bevor sie die Kennung zeigen", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new globalThis.URL("../components/Game.tsx", import.meta.url), "utf8");
    expect(src.split("civicKindName(lang, ins.kind) ?? ins.kind").length).toBe(2);
    expect(src.split("civicKindName(lang, f.kind) ?? f.kind").length).toBe(2);
  });
});
