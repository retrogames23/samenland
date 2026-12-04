// Kontor-Zukauf beim Öffnen eines Gemeindebaus (A1, Oberfläche): drei Antworten ohne Vorauswahl, der Grund für eine
// ausbleibende Lieferung, Texte in acht Sprachen. Die Regel selbst (ein Limit, nur erhöhen) ist unverändert.
import { describe, expect, it } from "vitest";
import { LANGS } from "./i18n";
import { CIVIC_T } from "./lang/civic";
import { CIVIC_KEEP, CIVIC_QUOTA, CIVIC_QUOTA_MAX, CIVIC_STAGES, civicBudgetMax, civicKontorStop, civicNeed, civicRaiseRange, kontorChoiceBudget, kontorCost, type CivicRow } from "./civic";

const row = (o: Partial<CivicRow> = {}): CivicRow => ({ item: "spital1", price: 10000, budget: 398, need_wood: 50, need_stone: 33, wood_got: 0, stone_got: 0, kontor_spent: 0,
  opened_at: "2026-12-04T10:00:00Z", funded_at: "2026-12-05T10:00:00Z", material_at: null, done_at: null, ...o });
const Q = { wood: 20, stone: 15 };

describe("Kontor-Zukauf: aus der Antwort wird das eine gespeicherte Limit", () => {
  it("keine Antwort oder ein Betrag außerhalb 1 … Höchstwert: kein Beginn möglich", () => {
    expect(kontorChoiceBudget(null, 0, 398)).toBeNull();
    expect(kontorChoiceBudget(undefined, 200, 398)).toBeNull();
    for (const bad of [0, -5, 399, 1.5, NaN]) expect(kontorChoiceBudget("own", bad, 398), String(bad)).toBeNull();
  });
  it("kein Zukauf = 0, vollständig = Höchstwert der Stufe, eigener Betrag = der Betrag", () => {
    expect(kontorChoiceBudget("none", 250, 398)).toBe(0);
    expect(kontorChoiceBudget("full", 250, 398)).toBe(398);
    expect(kontorChoiceBudget("own", 1, 398)).toBe(1);
    expect(kontorChoiceBudget("own", 250, 398)).toBe(250);
    expect(kontorChoiceBudget("own", 398, 398)).toBe(398);
    // the full answer is exactly what DB civic_open accepts at most, for every stage and location
    for (const s of CIVIC_STAGES) for (const site of [null, "grain", "workshop", "gateway"] as const) for (const waage of [false, true])
      expect(kontorChoiceBudget("full", 0, civicBudgetMax(s, site, waage))).toBe(kontorCost(civicNeed(s), site, waage));
    expect(civicBudgetMax("spital1", null, false)).toBe(50 * 4 + 33 * 6);
  });
});

describe("Kontor-Zukauf: warum gerade nichts geliefert wird", () => {
  it("kein Grund, solange Limit, Geld und Kontingent für eine Einheit reichen – oder kein Material fehlt", () => {
    expect(civicKontorStop(row(), null, false, Q, 5000)).toBeNull();
    expect(civicKontorStop(row({ kontor_spent: 392 }), null, false, Q, 5000)).toBeNull();          // 6 Mark left: one stone fits
    expect(civicKontorStop(row({ kontor_spent: 394 }), null, false, { wood: 20, stone: 0 }, 5000)).toBeNull();   // 4 Mark left, only wood in the order: one wood
    expect(civicKontorStop(row({ wood_got: 50, stone_got: 33 }), null, false, Q, 0)).toBeNull();
    expect(civicKontorStop(row({ material_at: "2026-12-09T00:00:00Z", budget: 0 }), null, false, Q, 0)).toBeNull();
  });
  it("Limit 0: kein Zukauf gewählt – auch schon vor der vollständigen Bezahlung", () => {
    expect(civicKontorStop(row({ budget: 0 }), null, false, Q, 5000)).toBe("none");
    expect(civicKontorStop(row({ budget: 0, funded_at: null }), null, false, Q, 5000)).toBe("none");
  });
  it("Baupreis noch nicht voll bezahlt: das Kontor liefert noch nicht", () => {
    expect(civicKontorStop(row({ funded_at: null }), null, false, Q, 5000)).toBe("unpaid");
  });
  it("Restlimit reicht für keine fehlende Einheit mehr (nicht zwingend bis auf die letzte Mark verbraucht)", () => {
    expect(civicKontorStop(row({ kontor_spent: 398 }), null, false, Q, 5000)).toBe("limit");
    expect(civicKontorStop(row({ kontor_spent: 395 }), null, false, Q, 5000)).toBe("limit");          // 3 Mark < 4 (wood)
    // only stone missing: 5 Mark left do not buy a stone (6), although they would buy a wood
    expect(civicKontorStop(row({ wood_got: 50, kontor_spent: 393 }), null, false, Q, 5000)).toBe("limit");
    expect(civicKontorStop(row({ wood_got: 50, kontor_spent: 392 }), null, false, Q, 5000)).toBeNull();
    // 4 Mark left with stone in the day's order: a wood would fit, but the day drops wood first — nothing comes
    expect(civicKontorStop(row({ kontor_spent: 394 }), null, false, Q, 5000)).toBe("limit");
  });
  it("zu wenig Geld oder kein Kontingent für das, was fehlt", () => {
    expect(civicKontorStop(row(), null, false, Q, 3)).toBe("cash");
    expect(civicKontorStop(row(), null, false, { wood: 0, stone: 0 }, 5000)).toBe("quota");
    expect(civicKontorStop(row({ wood_got: 50 }), null, false, { wood: 9, stone: 0 }, 5000)).toBe("quota");   // only stone missing, no stone quota
    expect(civicKontorStop(row(), null, false, { wood: 0, stone: 2 }, 5000)).toBeNull();
    expect(civicKontorStop(row(), null, false, null, 5000)).toBeNull();                                         // quota unknown: no claim
  });
  // Mixed states. Prices inland without a Waage: one wood 4 Mark, one stone 6 Mark. DB civic_day drops wood first, so
  // with a stone unit in the day's order something is delivered exactly when one stone fits.
  describe("gemischte Materialzustände: ein Grund nur, wenn keine der noch möglichen Lieferungen erfolgen kann", () => {
    const both = (o: Partial<CivicRow> = {}) => row({ budget: 398, kontor_spent: 100, wood_got: 38, stone_got: 25, ...o });
    it("Kontingent nur für eine fehlende, bezahlbare Art vorhanden: kein „Kontingent verbraucht“, kein Grund", () => {
      expect(civicKontorStop(both(), null, false, { wood: 0, stone: 5 }, 5000)).toBeNull();     // stone is delivered
      expect(civicKontorStop(both(), null, false, { wood: 5, stone: 0 }, 5000)).toBeNull();     // wood is delivered
      expect(civicKontorStop(both(), null, false, { wood: 1, stone: 0 }, 4)).toBeNull();        // exactly one wood fits the chest
    });
    it("Kontingent für alles Fehlende leer: Kontingent – auch wenn es für eine vollständige Art noch welches gibt", () => {
      expect(civicKontorStop(both(), null, false, { wood: 0, stone: 0 }, 5000)).toBe("quota");
      expect(civicKontorStop(both({ wood_got: 50 }), null, false, { wood: 30, stone: 0 }, 5000)).toBe("quota");   // only stone missing
      expect(civicKontorStop(both({ stone_got: 33 }), null, false, { wood: 0, stone: 30 }, 5000)).toBe("quota");  // only wood missing
    });
    it("Restlimit zwischen Holz- und Steinpreis: es kommt darauf an, was der Tag bestellen würde", () => {
      const rest5 = both({ kontor_spent: 393 });   // 5 Mark left: pays a wood (4), not a stone (6)
      // stone in the order (alone or with wood): nothing is delivered, and the limit is the reason
      expect(civicKontorStop(rest5, null, false, { wood: 0, stone: 5 }, 5000)).toBe("limit");
      expect(civicKontorStop(rest5, null, false, { wood: 5, stone: 5 }, 5000)).toBe("limit");
      // only wood in the order: the wood is delivered — no reason, and certainly not "quota"
      expect(civicKontorStop(rest5, null, false, { wood: 5, stone: 0 }, 5000)).toBeNull();
      // quota unknown: the rest still pays a missing unit, so nothing is claimed
      expect(civicKontorStop(rest5, null, false, null, 5000)).toBeNull();
      // only stone missing at all: the limit pays no missing unit, whatever the quota says
      expect(civicKontorStop(rest5 && both({ kontor_spent: 393, wood_got: 50 }), null, false, { wood: 9, stone: 0 }, 5000)).toBe("limit");
      expect(civicKontorStop(both({ kontor_spent: 393, wood_got: 50 }), null, false, null, 5000)).toBe("limit");
    });
    it("Geld zwischen Holz- und Steinpreis: dieselbe Unterscheidung für die Truhe", () => {
      expect(civicKontorStop(both(), null, false, { wood: 0, stone: 5 }, 5)).toBe("cash");
      expect(civicKontorStop(both(), null, false, { wood: 5, stone: 5 }, 5)).toBe("cash");
      expect(civicKontorStop(both(), null, false, { wood: 5, stone: 0 }, 5)).toBeNull();
      expect(civicKontorStop(both(), null, false, null, 5)).toBeNull();                          // quota unknown: a wood may come
      expect(civicKontorStop(both(), null, false, null, 3)).toBe("cash");                        // pays no missing unit at all
      expect(civicKontorStop(both({ wood_got: 50 }), null, false, null, 5)).toBe("cash");        // only stone missing
    });
    it("mehrere Hindernisse zugleich: das Limit zuerst, dann das Kontingent, dann das Geld", () => {
      expect(civicKontorStop(both({ kontor_spent: 396 }), null, false, { wood: 0, stone: 0 }, 0)).toBe("limit");   // 2 Mark left
      expect(civicKontorStop(both(), null, false, { wood: 0, stone: 0 }, 0)).toBe("quota");
      expect(civicKontorStop(both({ kontor_spent: 393 }), null, false, { wood: 5, stone: 5 }, 0)).toBe("limit");
    });
    it("der Stückpreis folgt Standort und Waage", () => {
      // coast with weigh house: wood round(4 × 0.9 × 0.85) = 3, stone round(6 × 0.9 × 0.85) = 5
      const rest4 = both({ kontor_spent: 394 });
      expect(civicKontorStop(rest4, "gateway", true, { wood: 5, stone: 5 }, 5000)).toBe("limit");   // stone 5 > 4
      expect(civicKontorStop(rest4, "gateway", true, { wood: 5, stone: 0 }, 5000)).toBeNull();      // wood 3 fits
      expect(civicKontorStop(both({ kontor_spent: 393 }), "gateway", true, { wood: 5, stone: 5 }, 5000)).toBeNull();   // stone 5 fits
    });
  });
  it("die Regel bleibt: das Limit lässt sich nur erhöhen", () => {
    expect(civicRaiseRange(row({ budget: 200 }), null, false)).toEqual({ min: 201, max: 398 });
    expect(civicRaiseRange(row({ budget: 0 }), null, false)).toEqual({ min: 1, max: 398 });
    expect(civicRaiseRange(row({ budget: 398 }), null, false)).toBeNull();
  });
});

describe("Kontor-Zukauf: Texte in acht Sprachen", () => {
  const nums = (s: string) => (s.match(/\d+/g) ?? []).map(Number);
  it("jede Sprache hat alle Texte, nennt Reserve und Kontingent mit den Werten der Regel und setzt die Beträge ein", () => {
    for (const l of LANGS) {
      const t = CIVIC_T[l];
      expect(t.kontorFacts.length, l).toBe(3);
      for (const s of [t.kontorAsk, t.kontorIntro, t.optNone[0], t.optNone[1], t.ownLabel, ...t.kontorFacts, t.kontorOneWay, t.choose, t.stop.none, t.stop.unpaid, t.stop.limit, t.stop.cash, t.stop.quota])
        expect(s.trim().length, l).toBeGreaterThan(3);
      const [fullTitle, fullText] = t.optFull("398 M"), [ownTitle, ownText] = t.optOwn("1 M", "398 M");
      expect(fullTitle.length && ownTitle.length, l).toBeGreaterThan(3);
      expect(fullText, l).toContain("398 M");
      expect(ownText, l).toContain("1 M"); expect(ownText, l).toContain("398 M");
      expect(t.kontor("120 M", "398 M"), l).toContain("120 M"); expect(t.kontor("120 M", "398 M"), l).toContain("398 M");
      // the missing material: both amounts, and a complete resource is left out
      expect(nums(t.missing(12, 8)), l).toEqual([12, 8]);
      expect(nums(t.missing(12, 0)), l).toEqual([12]);
      expect(nums(t.missing(0, 8)), l).toEqual([8]);
      expect(nums(t.stop.limit), l).toEqual([]);
      // the kept store (40 / 30) and the daily quota (4 / 3) as the rule has them
      expect(nums(t.kontorIntro), l).toEqual([CIVIC_KEEP.wood, CIVIC_KEEP.stone]);
      expect(nums(t.stop.none), l).toEqual([CIVIC_KEEP.wood, CIVIC_KEEP.stone]);
      // the quota: the daily amount and the maximum unused quota builds up to (4 / 3, at most 120 / 90)
      expect(nums(t.kontorFacts[2]), l).toEqual([CIVIC_QUOTA.wood, CIVIC_QUOTA.stone, CIVIC_QUOTA_MAX.wood, CIVIC_QUOTA_MAX.stone]);
      expect(nums(t.kontorFacts[0] + t.kontorFacts[1]), l).toEqual([]);
      // the progress and quota lines of an open stage carry only their own numbers (no repeated rule text)
      expect(nums(t.material(38, 50, 25, 33)), l).toEqual([38, 50, 25, 33]);
      expect(nums(t.quota(20, 15)), l).toEqual([20, 15]);
      expect(nums(t.stop.quota), l).toEqual([CIVIC_QUOTA.wood, CIVIC_QUOTA.stone]);
      // no language is a copy of another
      for (const o of LANGS) if (o !== l) { expect(t.kontorFacts[2], `${l}/${o}`).not.toBe(CIVIC_T[o].kontorFacts[2]); expect(t.optNone[1], `${l}/${o}`).not.toBe(CIVIC_T[o].optNone[1]); }
    }
  });
  it("die alten Budget-Texte sind entfernt", () => {
    for (const l of LANGS) { const t = CIVIC_T[l] as unknown as Record<string, unknown>; expect(t["budget"], l).toBeUndefined(); expect(t["budgetHint"], l).toBeUndefined(); }
  });
});
