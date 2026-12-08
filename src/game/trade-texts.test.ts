import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  softTrade,
  TRADE_CAP,
  TRADE_CEIL,
  TRADE_CEIL_MAX,
  CEIL_GATEWAY,
  CEIL_CHARTER,
  CEIL_MARKET,
  LIGHTHOUSE_CEIL,
  EXCHANGE_CEIL,
  OPERA_CEIL,
  OPERA_CEIL_MAX,
} from "./world";
import { tradeShown } from "./trade-shown";

// The texts that explain the trade bonus must say what the rule does (7.12.2026: the handbook said "Was darüber
// hinausgeht, beschleunigt das Wachstum nicht weiter" — wrong: above +35 % more trade still helps, only less and less).
// Nothing here changes the rule; the first block pins the facts the texts state.
const LANGS = ["de", "en", "fr", "es", "ar", "hi", "zh", "ja"] as const;
const book = readFileSync("src/game/lang/book.ts", "utf8");
const TITLES = [
  "Grenzen des Handels",
  "Limits of trade",
  "Limites du négoce",
  "Límites del comercio",
  "حدود التجارة",
  "व्यापार की सीमा",
  "商贸上限",
  "交易の上限",
];
const passage = (title: string) => new RegExp(`\\["${title}", "([^"]*)"`).exec(book)![1]!;
const pct = (x: number) => String(Math.round(x * 100));

describe("what the rule does (softTrade, unchanged)", () => {
  it("up to +35 % the road value counts in full", () => {
    for (const raw of [0, 0.1, 0.2, 0.35])
      for (const cap of [0.4, 0.5, 0.6, 0.65]) expect(softTrade(raw, cap)).toBe(raw);
    expect(TRADE_CAP).toBe(0.35);
  });
  it("above that every further bit of trade still raises the effective bonus, by less each time, and never reaches the ceiling", () => {
    for (const cap of [0.4, 0.45, 0.5, 0.55, 0.6, 0.63, 0.65]) {
      let prev = softTrade(0.35, cap),
        gain = Infinity;
      // up to a road value of +100 % (far beyond any real town); further out the steps fall below floating-point resolution
      for (let raw = 0.4; raw <= 1.0001; raw += 0.05) {
        const now = softTrade(raw, cap);
        expect(now, `raw ${raw} cap ${cap}`).toBeGreaterThan(prev);
        expect(now - prev).toBeLessThan(gain);
        expect(now).toBeLessThan(cap);
        gain = now - prev;
        prev = now;
      }
      for (const raw of [2, 5, 50]) expect(softTrade(raw, cap)).toBeLessThanOrEqual(cap);
    }
  });
  it("the ceiling: +40 % base, the listed raises, +60 % together, up to +65 % with the Artushof", () => {
    expect([
      TRADE_CEIL,
      CEIL_GATEWAY,
      CEIL_CHARTER,
      CEIL_MARKET,
      LIGHTHOUSE_CEIL[3],
      EXCHANGE_CEIL,
      TRADE_CEIL_MAX,
    ]).toEqual([0.4, 0.05, 0.1, 0.05, 0.05, 0.05, 0.6]);
    expect([...OPERA_CEIL]).toEqual([0, 0, 0, 0.03, 0.05]);
    expect(Math.max(...OPERA_CEIL_MAX)).toBe(0.65);
  });
});

describe("handbook: limits of trade", () => {
  it.each(TITLES.map((t, i) => [LANGS[i], t] as const))(
    "%s names +35, +40, +60 and +65 and every raise",
    (_l, title) => {
      const p = passage(title);
      for (const n of [
        TRADE_CAP,
        TRADE_CEIL,
        TRADE_CEIL_MAX,
        Math.max(...OPERA_CEIL_MAX),
        CEIL_CHARTER,
      ])
        expect(p, pct(n)).toMatch(new RegExp(`\\+${pct(n)} ?%`));
      // gateway, market hall, lighthouse, Schütting: four raises of +5 %, lighthouse and Schütting share one figure ("each")
      expect((p.match(/\+5 ?%/g) ?? []).length).toBeGreaterThanOrEqual(3);
    },
  );
  it("no language still says that trade beyond the limit does nothing", () => {
    for (const gone of [
      "beschleunigt das Wachstum nicht weiter",
      "does not speed growth further",
      "n'accélère plus la croissance",
      "ya no acelera el crecimiento",
      "لا يسرّع النمو أكثر",
      "और तेज़ नहीं करता",
      "不会再加快成长",
      "これ以上速めません",
    ])
      expect(book).not.toContain(gone);
  });
  it("German and English say the three things in plain words", () => {
    const de = passage("Grenzen des Handels"),
      en = passage("Limits of trade");
    for (const w of [
      "Straßenwert",
      "wirksame Bonus",
      "Obergrenze",
      "immer noch etwas, aber immer weniger",
      "erreicht sie nie ganz",
    ])
      expect(de).toContain(w);
    for (const w of [
      "road value",
      "effective bonus",
      "ceiling",
      "still adds something, but less and less",
      "never quite reaches it",
    ])
      expect(en).toContain(w);
  });
});

describe("building texts state the ceiling raise in percent, like the handbook", () => {
  const files = [
    "src/game/i18n.ts",
    "src/game/lang/ar.ts",
    "src/game/lang/es.ts",
    "src/game/lang/fr.ts",
    "src/game/lang/hi.ts",
  ].map((f) => readFileSync(f, "utf8"));
  const lines = files.flatMap((s) =>
    s.split("\n").filter((l) => /^\s*(exchange1|lighthouse1|opera1): \[/.test(l)),
  );
  it("all 24 descriptions are found (three buildings, eight languages)", () =>
    expect(lines).toHaveLength(24));
  it("none gives the raise as a bare fraction any more", () => {
    for (const l of lines) expect(/[+＋] ?0[.,]0[35]/.test(l), l.slice(0, 60)).toBe(false);
  });
  it("each names +5 % (the Artushof also +3 %)", () => {
    for (const l of lines) {
      expect(/\+ ?5 ?%/.test(l), l.slice(0, 60)).toBe(true);
      if (/^\s*opera1/.test(l)) expect(/\+ ?3 ?%/.test(l), l.slice(0, 60)).toBe(true);
    }
  });
});

describe("village list: the shown bonus never equals the ceiling printed next to it", () => {
  it("whole numbers as before wherever rounding does not hit the ceiling", () => {
    expect(tradeShown(0.2, 0.4, "de")).toBe("20");
    expect(tradeShown(0.35, 0.4, "de")).toBe("35");
    expect(tradeShown(softTrade(0.4, 0.4), 0.4, "de")).toBe("38");
    expect(tradeShown(softTrade(0.5, 0.6), 0.6, "en")).toBe("46");
  });
  it("close to the ceiling it keeps one decimal, cut off, in the language's notation", () => {
    const t = softTrade(0.52, 0.4); // 39.83…
    expect(Math.round(t * 100)).toBe(40);
    expect(tradeShown(t, 0.4, "de")).toBe("39,8");
    expect(tradeShown(t, 0.4, "fr")).toBe("39,8");
    expect(tradeShown(t, 0.4, "en")).toBe("39.8");
    expect(tradeShown(t, 0.4, "ja")).toBe("39.8");
  });
  it("for any road value and ceiling the figure stays below the ceiling", () => {
    for (const cap of [0.4, 0.45, 0.5, 0.55, 0.6, 0.63, 0.65])
      for (let raw = 0.36; raw <= 5; raw += 0.01) {
        const shown = Number(tradeShown(softTrade(raw, cap), cap, "en"));
        expect(shown, `raw ${raw.toFixed(2)} cap ${cap}`).toBeLessThan(Math.round(cap * 100));
        expect(shown).toBeGreaterThanOrEqual(35);
      }
  });
  it("Game.tsx uses it for the effective bonus and still prints road value and ceiling beside it", () => {
    const src = readFileSync("src/components/Game.tsx", "utf8");
    expect(src).toContain(
      't.tradeBonus(tradeShown(p.trade, p.cap, lang)) + (p.raw - p.trade > 0.005 ? ` (${t.tradeCap(Math.round(p.raw * 100), Math.round(p.cap * 100))})` : "")',
    );
  });
});
