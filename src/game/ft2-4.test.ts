// FT2-4 + FT5b-0: Speicher 3 (+150 Holz und Stein ab dem Schalter) and the corrected purchase texts.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { FT2_4_SINCE, FT2_4_TEST, GRANARY3_STORE, ft24Active, ft24Since } from "./ft2-4";
import { resourceRates } from "./resources";
import { LANGS, DICT } from "./i18n";
import { AUSBAU } from "./lang/ausbau";
import { FT2_4_TEXT, ausbauStepText } from "./lang/ft2-4";
import { FT1_PLUS } from "./lang/versorgung-ft1";

const T = Date.parse("2027-01-04T00:00:00Z");
afterEach(() => { for (const k of Object.keys(FT2_4_TEST)) delete FT2_4_TEST[k]; });

describe("FT2-4 switch", () => {
  it("no instant is set; null never switches; a village without a map never switches", () => {
    expect(FT2_4_SINCE).toBeNull();
    for (const r of ["europe", "lab", "asia-2", null, undefined, ""]) {
      expect(ft24Since(r)).toBeNull();
      expect(ft24Active(r, Date.now() + 1e13)).toBe(false);
    }
    FT2_4_TEST["lab"] = T;
    expect([ft24Active("lab", T - 1), ft24Active("lab", T), ft24Active("europe", T), ft24Active(null, T)]).toEqual([false, true, false, false]);
  });
});

describe("FT2-4 storage (resources.ts ↔ DB resource_cap, ft2-4.pg.test.ts)", () => {
  const caps = (items: string[], ft24: boolean) => {
    const r = resourceRates(new Set(items), null, ft24);
    return [r.wood.cap, r.stone.cap];
  };
  it("Speicher 3 adds +150 to wood and stone only while FT2-4 holds; Kornspeicher and Speicher 2 keep +150 each", () => {
    expect(GRANARY3_STORE).toBe(150);
    expect(caps([], false)).toEqual([100, 100]);
    expect(caps(["granary"], true)).toEqual([250, 250]);
    expect(caps(["granary", "granary2"], true)).toEqual([400, 400]);
    expect(caps(["granary", "granary2"], false)).toEqual([400, 400]);
    expect(caps(["granary", "granary2", "granary3"], false)).toEqual([400, 400]);
    expect(caps(["granary", "granary2", "granary3"], true)).toEqual([550, 550]);
    expect(caps(["woodcamp", "granary", "granary2", "granary3", "waage2"], true)).toEqual([850, 650]);
  });
  it("the default (no third argument) is the state before FT2-4 — the simulation and every older caller stay byte-identical", () => {
    const all = new Set(["woodcamp", "spital3", "granary", "granary2", "granary3", "waage2"]);
    expect(resourceRates(all)).toEqual(resourceRates(all, null, false));
    expect(resourceRates(all, "gateway")).toEqual(resourceRates(all, "gateway", false));
    // only the caps move, never the daily rates
    const on = resourceRates(all, "workshop", true), off = resourceRates(all, "workshop", false);
    expect([on.wood.rate, on.stone.rate]).toEqual([off.wood.rate, off.stone.rate]);
  });
});

describe("FT5b-0 purchase texts", () => {
  it("Speicher 3 from the switch names +150 for wood and stone in all eight languages; before it the earlier text stays", () => {
    for (const l of LANGS) {
      expect(FT2_4_TEXT[l].granary3, l).toContain(`+${GRANARY3_STORE}`);
      expect(ausbauStepText("granary3", l, "lab", T)).toBe(AUSBAU[l].steps["granary3"]![1]);
      FT2_4_TEST["lab"] = T;
      expect(ausbauStepText("granary3", l, "lab", T)).toBe(FT2_4_TEXT[l].granary3);
      expect(ausbauStepText("granary3", l, "lab", T - 1)).toBe(AUSBAU[l].steps["granary3"]![1]);
      expect(ausbauStepText("granary2", l, "lab", T)).toBe(AUSBAU[l].steps["granary2"]![1]);   // K5 open: Speicher 2 untouched
      expect(ausbauStepText("backhaus3", l, "lab", T)).toBe(AUSBAU[l].steps["backhaus3"]![1]);
      delete FT2_4_TEST["lab"];
    }
  });
  it("the wood/stone words are in every language's Speicher 3 text", () => {
    const WORDS: Record<string, [string, string]> = {
      de: ["Holz", "Stein"], en: ["wood", "stone"], fr: ["bois", "pierre"], es: ["madera", "piedra"],
      ar: ["خشب", "حجر"], hi: ["लकड़ी", "पत्थर"], zh: ["木材", "石料"], ja: ["木材", "石材"],
    };
    for (const l of LANGS) for (const w of WORDS[l]!) expect(FT2_4_TEXT[l].granary3, l).toContain(w);
  });
  it("Backhaus 3, Erntedankhalle and Leuchtturm keep their names and every other stage; the FT1 lines stay as they were", () => {
    for (const l of LANGS) {
      expect(AUSBAU[l].steps["backhaus3"]![0]).toBeTruthy();
      expect(DICT[l].items["harvest1"]![1]).toBeTruthy();
      // FT1 additions untouched (they say what Backhaus 2/3 and harvest step 2 really add once FT1 holds)
      expect(FT1_PLUS[l].backhaus3).toBeTruthy();
      expect(FT1_PLUS[l].harvest).toBeTruthy();
    }
    // Leuchtturm: stage 2 and 3 and the finished bonus are unchanged in substance
    expect(DICT.de.items["lighthouse1"]![1]).toContain("über 40 Felder hinaus nur halb so weit");
    expect(DICT.de.items["lighthouse1"]![1]).toContain("Obergrenze des Handelsbonus +5 %");
    // versorgung-ft1.ts is not part of this package
    const src = readFileSync(new globalThis.URL("./lang/versorgung-ft1.ts", import.meta.url), "utf8");
    expect(src).toContain("Dazu: Der fertige Abschnitt 2 der Erntedankhalle schafft mehr Platz für Haushalte");
  });
  it("Game.tsx shows the step text through ausbauStepText (card and purchase message)", () => {
    const g = readFileSync(new globalThis.URL("../components/Game.tsx", import.meta.url), "utf8");
    expect(g).toContain("{ausbauStepText(k, lang, my.realm, now)}");
    expect(g).toContain("ausbauStepText(item, lang, my.realm, clock())");
    expect(g).not.toMatch(/at\.steps\[k\]!\[1\]|at\.steps\[item\]!\[1\]/);
  });
});
