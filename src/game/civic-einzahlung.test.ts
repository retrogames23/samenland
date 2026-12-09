// Gemeindebau, Einzahlen auf den Baupreis: der Höchstbetrag mit seinem Grund, die Erklärung (wann, wie oft, was es
// bewirkt) in allen acht Sprachen, und der Maximum-Knopf.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CIVIC, CIVIC_STAGES, civicPayMax } from "./civic";
import { DICT, LANGS } from "./i18n";
import { CIVIC_T } from "./lang/civic";

describe("Gemeindebau: Einzahlen verständlich", () => {
  it("Höchstbetrag: das Kleinere aus Truhe und offenem Rest, mit dem Grund", () => {
    // the screenshot: 398 of 10,000 paid, 310 in the chest
    expect(civicPayMax(10000 - 398, 310)).toEqual({ max: 310, by: "cash" });
    expect(civicPayMax(200, 5000)).toEqual({ max: 200, by: "rest" });
    expect(civicPayMax(300, 300)).toEqual({ max: 300, by: "rest" });
    expect(civicPayMax(9602, 0)).toEqual({ max: 0, by: "none" });
    expect(civicPayMax(9602, -40)).toEqual({ max: 0, by: "none" });
    expect(civicPayMax(0, 500)).toEqual({ max: 0, by: "none" });
    expect(civicPayMax(9602, 310.9)).toEqual({ max: 310, by: "cash" });
  });

  it("deutsch wörtlich: wann und wie oft, was es bewirkt, wie viel höchstens", () => {
    const t = CIVIC_T.de,
      taler = DICT.de.taler;
    expect(t.payHow).toBe(
      "Einzahlen kannst du jederzeit und beliebig oft. Jede Einzahlung wird sofort und einmalig aus der Truhe abgebucht – nichts läuft automatisch.",
    );
    expect(t.payThen(CIVIC.spital1.days)).toBe(
      "Ist der Baupreis voll eingezahlt, sammelt die Baustelle Holz und Stein. Danach dauert der Bau 21 Tage – erst dann wirkt das Gebäude.",
    );
    expect(t.payMax.cash(taler(310))).toBe(
      "Jetzt kannst du höchstens 310 Mark einzahlen – mehr liegt nicht in der Truhe.",
    );
    expect(t.payMax.rest(taler(200))).toBe(
      "Jetzt kannst du höchstens 200 Mark einzahlen – mehr fehlt nicht zum Baupreis.",
    );
    expect(t.payMax.none).toBe("Die Truhe ist leer – im Moment kannst du nichts einzahlen.");
    expect(t.maxBtn).toBe("Maximum");
  });

  it("alle acht Sprachen: jeder Text vorhanden, Betrag und Bauzeit stehen darin, keine zwei Sprachen gleich", () => {
    const seen = new Set<string>();
    for (const lang of LANGS) {
      const t = CIVIC_T[lang];
      for (const text of [t.payHow, t.payMax.none, t.maxBtn])
        expect(text.trim().length, lang).toBeGreaterThan(1);
      for (const stage of CIVIC_STAGES)
        expect(t.payThen(CIVIC[stage].days), `${lang} ${stage}`).toContain(
          String(CIVIC[stage].days),
        );
      expect(t.payMax.cash("#310#"), lang).toContain("#310#");
      expect(t.payMax.rest("#200#"), lang).toContain("#200#");
      expect(t.payMax.cash("#1#"), lang).not.toBe(t.payMax.rest("#1#"));
      expect(seen.has(t.payHow), lang).toBe(false);
      seen.add(t.payHow);
    }
  });

  it("Kontor-Zeile: als Materialkauf zusätzlich zum Baupreis benannt, nicht mit der Einzahlung zu verwechseln", () => {
    expect(CIVIC_T.de.kontor("0 Mark", "398 Mark")).toBe(
      "Material vom Kontor (kommt zum Baupreis hinzu): bisher 0 Mark ausgegeben, höchstens 398 Mark",
    );
    for (const lang of LANGS) {
      const line = CIVIC_T[lang].kontor("#0#", "#398#");
      expect(line, lang).toContain("#0#");
      expect(line, lang).toContain("#398#");
      expect(line, lang).toMatch(/[(（]/);
    }
  });

  it("Baumenü: zeigt Erklärung und Höchstbetrag; „Maximum“ füllt nur das Feld, eingezahlt wird weiter erst mit dem eigenen Klick", () => {
    const src = readFileSync(new globalThis.URL("../components/Game.tsx", import.meta.url), "utf8");
    expect(src).toContain("const most = civicPayMax(rest, cash);");
    expect(src).toContain("{ct.payHow} {ct.payThen(CIVIC[stage].days)}");
    expect(src).toContain(
      '{most.by === "none" ? ct.payMax.none : ct.payMax[most.by](t.taler(most.max))}',
    );
    const btn = src.slice(src.indexOf("{ct.maxBtn}") - 220, src.indexOf("{ct.maxBtn}"));
    expect(btn).toContain("onClick={() => setCivicRate(String(most.max))}");
    expect(btn).not.toContain("civicPay(");
    // the chest the bound uses is the confirmed balance, as for the pay button itself
    expect(src).toMatch(
      /const cash = my \? \(confirmedBalance\(accounting, my\.id\) \?\? 0\) : 0;/,
    );
  });
});
