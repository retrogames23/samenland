// Tile card, tile strip and goods chain show every building by its name — never a raw kind ("spital1", "pasture") —
// and a building with stages by its stage ("Spital: Krankensaal").
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AUSBAU_PRICE } from "./ausbau";
import { buildingName } from "./building-name";
import { CIVIC_STAGES } from "./civic";
import { CHAINS } from "./goods";
import { DICT, LANGS } from "./i18n";
import { AUSBAU } from "./lang/ausbau";
import { CIVIC_T } from "./lang/civic";
import { MONUMENT_DEFS, MONUMENT_KEYS, monumentChain, type Seed } from "./world";

const H = 3.6e6,
  T = Date.parse("2026-11-02T06:00:00Z");
const town = (bought: { item: string; at: number; x?: number; y?: number }[]) =>
  ({
    id: "f",
    name: "Figgerich",
    owner: "o",
    x: 300,
    y: 300,
    hue: 0,
    created_at: "2024-01-01T00:00:00Z",
    bought,
  }) as Seed;
const KINDS = (() => {
  const w = readFileSync(new globalThis.URL("./world.ts", import.meta.url), "utf8");
  const u = w.slice(w.indexOf("export type Kind ="), w.indexOf("/** build < 1"));
  return [...u.matchAll(/"([a-z0-9]+)"/g)].map((m) => m[1]!);
})();

describe("Gebäudenamen im Baufenster, in der Kurzinfo und in der Warenkette", () => {
  it("Gemeindebauten: jede Stufe mit ihrem Namen, deutsch wörtlich", () => {
    expect(CIVIC_STAGES.map((k) => buildingName("de", k))).toEqual([
      "Spital: Krankensaal",
      "Spital: Kapelle",
      "Spital: Wirtschaftshof",
      "Ratswaage: Waagehaus",
      "Ratswaage: Tretradkran",
    ]);
    expect(DICT.de.site(buildingName("de", "spital1"))).toBe("Spital: Krankensaal im Bau");
    expect(DICT.de.inTown(buildingName("de", "spital1"), "Figgerich")).toBe(
      "Spital: Krankensaal in Figgerich",
    );
    // with the village given it is the same name
    expect(buildingName("de", "waage2", town([]), T)).toBe("Ratswaage: Tretradkran");
    for (const lang of LANGS)
      for (const k of CIVIC_STAGES)
        expect(buildingName(lang, k), `${lang} ${k}`).toBe(CIVIC_T[lang].stages[k][0]);
    // a later stage that has no text yet: the building's name, not the kind
    expect(buildingName("de", "spital7")).toBe("Spital");
    expect(buildingName("fr", "waage9")).toBe(CIVIC_T.fr.stages.waage1[0].split(" : ")[0]);
  });

  it("Prestigebau: der Abschnitt im Bau, sonst der zuletzt fertige; ohne bezahlten Abschnitt der bloße Name", () => {
    const s = town([
      { item: "belfry1", at: T, x: 303, y: 302 },
      { item: "belfry2", at: T + H },
    ]);
    const chain = monumentChain(s, "belfry");
    expect(chain).toHaveLength(2);
    const a = chain[0]!,
      b = chain[1]!;
    expect(b.start).toBe(a.done);
    // step 1 under construction
    expect(buildingName("de", "belfry", s, a.done - 1)).toBe("Stadtturm: Fundament legen");
    // step 2 under construction from the moment step 1 stands
    expect(buildingName("de", "belfry", s, a.done)).toBe("Stadtturm: Mauerwerk hochziehen");
    expect(buildingName("de", "belfry", s, b.done - 1)).toBe("Stadtturm: Mauerwerk hochziehen");
    // both stand, the third is not paid: the last finished step
    expect(buildingName("de", "belfry", s, b.done + 30 * 24 * H)).toBe(
      "Stadtturm: Mauerwerk hochziehen",
    );
    // before the second step was paid, only the first counts
    expect(buildingName("de", "belfry", s, T + H - 1)).toBe("Stadtturm: Fundament legen");
    // no step paid (a village without the monument), or no village given: the plain name
    expect(buildingName("de", "belfry", town([]), T)).toBe("Stadtturm");
    expect(buildingName("de", "belfry")).toBe("Stadtturm");
    // the Dom stands on the kind "factory"
    const dom = town([{ item: "cathedral1", at: T, x: 303, y: 302 }]);
    expect(buildingName("de", "factory", dom, T + 1)).toBe("Dom: Fundament & Krypta");
    expect(buildingName("en", "factory", dom, T + 1)).toBe("Cathedral: Foundation & crypt");
  });

  it("Ausbaustufen: Backhaus, Herberge und Speicher nennen die höchste bezahlte Stufe; ohne Ausbau der bloße Name", () => {
    const s = town([
      { item: "backhaus", at: T },
      { item: "backhaus2", at: T + H },
      { item: "backhaus3", at: T + 2 * H },
      { item: "herberge", at: T },
      { item: "granary", at: T },
      { item: "granary2", at: T + H },
    ]);
    expect(buildingName("de", "backhaus", s, T)).toBe("Gemeindebackhaus");
    expect(buildingName("de", "backhaus", s, T + H)).toBe("Gemeindebackhaus: Zweiter Ofen");
    expect(buildingName("de", "backhaus", s, T + 2 * H)).toBe(
      "Gemeindebackhaus: Backstube mit Mehlkammer",
    );
    expect(buildingName("de", "herberge", s, T + 9 * H)).toBe("Gesellenherberge");
    expect(buildingName("de", "granary", s, T + 9 * H)).toBe(
      `${DICT.de.kind["granary"]}: ${AUSBAU.de.steps["granary2"]![0]}`,
    );
    expect(buildingName("de", "backhaus")).toBe("Gemeindebackhaus");
  });

  it("alle acht Sprachen: jede Gebäudeart hat einen Namen, der nicht die Kennung ist; Trennzeichen wie bei den Gemeindebauten", () => {
    expect(KINDS.length).toBeGreaterThanOrEqual(88);
    for (const lang of LANGS) {
      for (const k of KINDS) {
        const name = buildingName(lang, k);
        expect(name, `${lang} ${k}`).toBeTruthy();
        expect(name, `${lang} ${k}`).not.toBe(k);
      }
      // texts for every stage exist: monument steps (one per step) and the six Ausbau steps
      const t = DICT[lang] as unknown as { monuments: Record<string, { steps: string[] }> };
      for (const key of MONUMENT_KEYS)
        expect(t.monuments[key]?.steps.filter(Boolean), `${lang} ${key}`).toHaveLength(
          MONUMENT_DEFS[key].n,
        );
      for (const item of Object.keys(AUSBAU_PRICE))
        expect(AUSBAU[lang].steps[item]?.[0], `${lang} ${item}`).toBeTruthy();
      const sep = /\s*[:：]\s*/.exec(CIVIC_T[lang].stages.spital1[0])![0];
      const s = town([
        { item: "exchange1", at: T, x: 303, y: 302 },
        { item: "backhaus", at: T },
        { item: "backhaus2", at: T },
      ]);
      expect(buildingName(lang, "exchange", s, T + 1), lang).toBe(
        `${buildingName(lang, "exchange")}${sep}${t.monuments["exchange"]!.steps[0]}`,
      );
      expect(buildingName(lang, "backhaus", s, T + 1), lang).toBe(
        `${buildingName(lang, "backhaus")}${sep}${AUSBAU[lang].steps["backhaus2"]![0]}`,
      );
    }
  });

  it("Warenkette: die Weide heißt „Weide“, keine Art der Ketten erscheint als Kennung", () => {
    expect(buildingName("de", "pasture")).toBe("Weide");
    for (const lang of LANGS)
      for (const k of new Set(CHAINS.flat(2)))
        expect(buildingName(lang, k), `${lang} ${k}`).not.toBe(k);
  });

  it("unbekannte Kennung: bleibt, wie sie ist (kein erfundener Name)", () => {
    expect(buildingName("de", "gibtesnicht")).toBe("gibtesnicht");
  });

  it("Game.tsx: Baufenster, Kurzinfo und Warenkette bilden den Namen über buildingName", () => {
    const src = readFileSync(new globalThis.URL("../components/Game.tsx", import.meta.url), "utf8");
    expect(src.split("const name = buildingName(lang, ins.kind, ins.seed, clock());").length).toBe(
      2,
    );
    expect(src.split("${buildingName(lang, f.kind)}").length).toBe(2);
    expect(src.split("{buildingName(lang, c.kind)}").length).toBe(2);
    expect(src).not.toMatch(/\?\? ins\.kind|\?\? f\.kind|\?\? c\.kind/);
  });
});
