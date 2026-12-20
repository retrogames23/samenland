// FT2-4 + FT5b-0: Speicher 3 (+150 Holz und Stein ab dem Schalter) and the corrected purchase texts.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { FT2_4_SINCE, FT2_4_TEST, GRANARY3_STORE, ft24Active, ft24Since } from "./ft2-4";
import { resourceRates } from "./resources";
import { LANGS, DICT } from "./i18n";
import { AUSBAU } from "./lang/ausbau";
import { FT2_4_TEXT, ausbauStepText, ft24Date } from "./lang/ft2-4";
import { ausbauStatus } from "./ausbau";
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

describe("FT2-4 instant (one value for code and database, ft2-4.pg.test.ts F0)", () => {
  it("once set, FT2_4_SINCE is a UTC day start in the future of the code base (resource days are booked by UTC day start)", () => {
    if (FT2_4_SINCE != null) {
      expect(FT2_4_SINCE % 864e5).toBe(0);
      expect(FT2_4_SINCE).toBeGreaterThan(Date.parse("2026-12-20T00:00:00Z"));
    } else expect(FT2_4_SINCE).toBeNull();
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
  /** the former Speicher-3 texts (larder, +60 grain) — they must not come back as a transition text */
  const OLD_GRANARY3 = [
    "Vorratskammer: weitere +60 Getreide Lagerplatz.",
    "Larder: another +60 grain storage.",
    "Garde-manger : encore +60 de stockage de grain.",
    "Despensa: otros +60 de almacén de grano.",
    "بيت المؤونة: +60 أخرى سعة تخزين للحبوب.",
    "रसद-कोठार: और +60 अनाज भंडारण।",
    "储藏室：粮食储量再 +60。",
    "食料庫：さらに穀物の貯蔵 +60。",
  ];
  it("Speicher 3 names +150 for wood and stone in all eight languages; the former larder text is gone from the code", () => {
    const WORDS: Record<string, [string, string]> = {
      de: ["Holz", "Stein"], en: ["wood", "stone"], fr: ["bois", "pierre"], es: ["madera", "piedra"],
      ar: ["خشب", "حجر"], hi: ["लकड़ी", "पत्थर"], zh: ["木材", "石料"], ja: ["木材", "石材"],
    };
    for (const l of LANGS) {
      const t = AUSBAU[l].steps["granary3"]![1];
      expect(t, l).toContain(`+${GRANARY3_STORE}`);
      for (const w of WORDS[l]!) expect(t, l).toContain(w);
      expect(t, l).not.toContain("60");
    }
    for (const f of ["./lang/ausbau.ts", "./lang/ft2-4.ts", "./i18n.ts", "../components/Game.tsx"]) {
      const src = readFileSync(new globalThis.URL(f, import.meta.url), "utf8");
      for (const o of OLD_GRANARY3) expect(src, f).not.toContain(o);
    }
  });
  it("the effect line appears exactly from the FT2-4 instant; before it Speicher 3 is not offered (no map: never)", () => {
    for (const l of LANGS) {
      expect(ausbauStepText("granary3", l, "lab", T)).toBeNull();
      expect(ausbauStepText("granary2", l, "lab", T)).toBe(AUSBAU[l].steps["granary2"]![1]);   // K5 open: Speicher 2 untouched
      expect(ausbauStepText("backhaus3", l, "lab", T)).toBe(AUSBAU[l].steps["backhaus3"]![1]);
      FT2_4_TEST["lab"] = T;
      expect(ausbauStepText("granary3", l, "lab", T - 1)).toBeNull();
      expect(ausbauStepText("granary3", l, "lab", T)).toBe(AUSBAU[l].steps["granary3"]![1]);
      expect(ausbauStepText("granary3", l, "europe", T)).toBeNull();
      delete FT2_4_TEST["lab"];
      expect(FT2_4_TEXT[l].notYet(null)).toBeTruthy();
      expect(FT2_4_TEXT[l].notYet("X")).toContain("X");
    }
    expect(ft24Date("de")).toBeNull();                                   // no instant set yet
    const all = ["granary", "granary2"];
    expect(ausbauStatus("granary", "granary3", all, 3, 99999, "lab", T)).toBe("notYet");
    expect(ausbauStatus("granary", "granary3", all, 3, 99999)).toBe("notYet");
    FT2_4_TEST["lab"] = T;
    expect(ausbauStatus("granary", "granary3", all, 3, 99999, "lab", T - 1)).toBe("notYet");
    expect(ausbauStatus("granary", "granary3", all, 3, 99999, "lab", T)).toBe("available");
    expect(ausbauStatus("granary", "granary3", ["granary"], 3, 99999, "lab", T)).toBe("needPrevious");
    expect(ausbauStatus("granary", "granary3", [...all, "granary3"], 3, 99999, "lab", T - 1)).toBe("bought");
    // Speicher 2 is offered as before
    expect(ausbauStatus("granary", "granary2", ["granary"], 3, 99999, "lab", T - 1)).toBe("available");
    expect(ausbauStatus("granary", "granary2", ["granary"], 3, 99999)).toBe("available");
  });
  it("Backhaus 3, Erntedankhalle and Leuchtturm keep their names and every other stage; the FT1 lines stay as they were", () => {
    for (const l of LANGS) {
      expect(AUSBAU[l].steps["backhaus3"]![0]).toBeTruthy();
      expect(DICT[l].items["harvest1"]![1]).toBeTruthy();
      expect(FT1_PLUS[l].backhaus3).toBeTruthy();
      expect(FT1_PLUS[l].harvest).toBeTruthy();
    }
    expect(DICT.de.items["lighthouse1"]![1]).toContain("über 40 Felder hinaus nur halb so weit");
    expect(DICT.de.items["lighthouse1"]![1]).toContain("Obergrenze des Handelsbonus +5 %");
    const src = readFileSync(new globalThis.URL("./lang/versorgung-ft1.ts", import.meta.url), "utf8");
    expect(src).toContain("Dazu: Der fertige Abschnitt 2 der Erntedankhalle schafft mehr Platz für Haushalte");
  });
  it("Game.tsx: effect line and purchase message through ausbauStepText, the lock line for notYet, no material quote", () => {
    const g = readFileSync(new globalThis.URL("../components/Game.tsx", import.meta.url), "utf8");
    expect(g).toContain("ausbauStepText(k, lang, my.realm, now) != null &&");
    expect(g).toContain("ausbauStepText(item, lang, my.realm, clock())");
    expect(g).toContain('status === "notYet" ? <span className="text-muted-foreground">🔒 {FT2_4_TEXT[lang].notYet(ft24Date(lang))}</span>');
    expect(g).toContain('status !== "notYet" && <MaterialLine');
    // a refusal by the server (0212, 'item not yet') answers with the same lock text
    expect(g).toContain('if (m.includes("item not yet")) return rollback(FT2_4_TEXT[lang].notYet(ft24Date(lang)));');
    expect(g).not.toMatch(/at\.steps\[k\]!\[1\]|at\.steps\[item\]!\[1\]/);
  });
});
