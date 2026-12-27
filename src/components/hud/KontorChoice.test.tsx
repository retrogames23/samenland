// @vitest-environment jsdom
// Kontor-Zukauf (A1): three answers, none preselected, no slider; the typed amount selects "own".
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { CivicSiteStatus, KontorChoice, KontorStatus } from "./KontorChoice";
import { CIVIC_T } from "@/game/lang/civic";
import { LANGS } from "@/game/i18n";
import type { CivicRow, KontorChoice as Choice } from "@/game/civic";

afterEach(cleanup);
const taler = (n: number) => `${n.toLocaleString("de-DE")} Mark`;
const show = (choice: Choice | null = null, own = "", lang: (typeof LANGS)[number] = "de") => {
  const fn = { onChoice: vi.fn(), onOwn: vi.fn() };
  const r = render(<KontorChoice lang={lang} id="spital1" max={398} taler={taler} choice={choice} own={own} {...fn} />);
  return { ...r, ...fn, radios: () => [...r.container.querySelectorAll<HTMLInputElement>('input[type="radio"]')] };
};

describe("KontorChoice", () => {
  it("zeigt drei Möglichkeiten, keine ist vorausgewählt, und es gibt keinen Schieberegler", () => {
    const v = show();
    expect(v.radios().length).toBe(3);
    expect(v.radios().some((r) => r.checked)).toBe(false);
    expect(v.container.querySelector('input[type="range"]')).toBeNull();
    expect(v.container.querySelector('[data-hint="choose"]')?.textContent).toBe(CIVIC_T.de.choose);
    const text = v.container.textContent ?? "";
    for (const s of [CIVIC_T.de.kontorAsk, CIVIC_T.de.kontorIntro, CIVIC_T.de.optNone[0], CIVIC_T.de.optNone[1], CIVIC_T.de.optFull("398 Mark")[0], CIVIC_T.de.optFull("398 Mark")[1],
      CIVIC_T.de.optOwn("1 Mark", "398 Mark")[0], CIVIC_T.de.optOwn("1 Mark", "398 Mark")[1], ...CIVIC_T.de.kontorFacts, CIVIC_T.de.kontorOneWay]) expect(text).toContain(s);
    // the full option is no instant delivery, the own amount is the total spending — not the price, not a prepayment
    expect(CIVIC_T.de.optFull("398 Mark")[1]).toMatch(/Schritt für Schritt/);
    expect(CIVIC_T.de.optOwn("1 Mark", "398 Mark")[1]).toMatch(/Gesamtausgabe.*nicht der Baupreis.*keine Vorauszahlung/);
    // the option without purchases says plainly that the building can take much longer
    expect(CIVIC_T.de.optNone[1]).toMatch(/erheblich länger/);
  });
  it("jede Möglichkeit meldet ihre Wahl; die gewählte ist markiert und der Hinweis verschwindet", () => {
    const v = show();
    v.radios().forEach((r) => fireEvent.click(r));
    expect(v.onChoice.mock.calls.map((c) => c[0])).toEqual(["none", "full", "own"]);
    cleanup();
    for (const [i, c] of (["none", "full", "own"] as const).entries()) {
      const w = show(c, c === "own" ? "200" : "");
      expect(w.radios().map((r) => r.checked)).toEqual([0, 1, 2].map((k) => k === i));
      expect(w.container.querySelector('[data-hint="choose"]')).toBeNull();
      cleanup();
    }
  });
  it("der Betrag wird direkt eingegeben: Tippen wählt „eigenes Limit“, nur Ziffern, ungültige Beträge sind markiert", () => {
    const v = show();
    const input = v.container.querySelector<HTMLInputElement>('input[type="number"]')!;
    fireEvent.focus(input);
    expect(v.onChoice).toHaveBeenLastCalledWith("own");
    fireEvent.change(input, { target: { value: "250" } });
    expect(v.onOwn).toHaveBeenLastCalledWith("250");
    cleanup();
    expect(show("own", "200").container.querySelector('input[type="number"]')!.getAttribute("aria-invalid")).toBe("false");
    cleanup();
    for (const bad of ["", "0", "399"]) { expect(show("own", bad).container.querySelector('input[type="number"]')!.getAttribute("aria-invalid"), bad).toBe("true"); cleanup(); }
  });
  it("alle acht Sprachen zeigen dieselben drei Möglichkeiten", () => {
    for (const l of LANGS) {
      const v = show(null, "", l);
      expect(v.radios().length, l).toBe(3);
      expect(v.container.textContent, l).toContain(CIVIC_T[l].optNone[0]);
      expect(v.container.textContent, l).toContain(CIVIC_T[l].kontorOneWay);
      cleanup();
    }
  });
});

describe("KontorStatus (laufende Baustelle)", () => {
  const row = (o: Partial<CivicRow> = {}): CivicRow => ({ item: "spital1", price: 10000, budget: 200, need_wood: 50, need_stone: 33, wood_got: 38, stone_got: 25, kontor_spent: 198,
    opened_at: "2026-12-04T10:00:00Z", funded_at: "2026-12-05T10:00:00Z", material_at: null, done_at: null, ...o });
  const status = (r: CivicRow, cash = 5000, quota: { wood: number; stone: number } | null = { wood: 20, stone: 15 }, store: { wood: number; stone: number } | null = null) =>
    render(<KontorStatus lang="de" row={r} site={null} waage={false} quota={quota} cash={cash} store={store} taler={taler} />).container;
  const t = CIVIC_T.de;
  it("zeigt Ausgegebenes und Limit; ohne sicheren Grund steht kein Grund da", () => {
    const c = status(row({ budget: 398, kontor_spent: 120 }));
    expect(c.textContent).toBe(`${t.kontor("120 Mark", "398 Mark")} · ${t.quota(20, 15)}`);
    expect(c.querySelector("[data-kontor-status]")!.getAttribute("data-kontor-status")).toBe("ok");
    // the quota is unknown: no quota line and no claim about it
    expect(status(row({ budget: 398, kontor_spent: 120 }), 5000, null).textContent).toBe(t.kontor("120 Mark", "398 Mark"));
  });
  it("ausgeschöpftes Limit: Grund und die noch fehlende Menge hervorgehoben", () => {
    const c = status(row());
    expect(c.textContent).toContain(t.kontor("198 Mark", "200 Mark"));
    expect(c.textContent).toContain(t.stop.limit);
    const missing = c.querySelector("[data-missing]")!;
    expect(missing.textContent).toBe("Es fehlen noch 12 Holz und 8 Stein.");
    expect(missing.className).toContain("font-semibold");
    cleanup();
    expect(status(row({ wood_got: 50, kontor_spent: 195 })).querySelector("[data-missing]")!.textContent).toBe("Es fehlen noch 8 Stein.");
  });
  it("kein Zukauf freigegeben: ein Satz, keine Zeile „0 von höchstens 0“", () => {
    const c = status(row({ budget: 0, kontor_spent: 0 }));
    expect(c.textContent).toBe(`${t.quota(20, 15)}⚠ ${t.stop.none}`);
    expect(t.stop.none).toMatch(/^Du hast keinen Kontor-Zukauf freigegeben\./);
    expect(c.querySelector("[data-missing]")).toBeNull();
  });
  it("zu wenig Geld, Kontingent verbraucht, Baupreis noch offen: je genau ein Grund", () => {
    expect(status(row({ budget: 398, kontor_spent: 120 }), 2).textContent).toContain(t.stop.cash);
    cleanup();
    expect(status(row({ budget: 398, kontor_spent: 120 }), 5000, { wood: 0, stone: 0 }).textContent).toContain(t.stop.quota);
    cleanup();
    const c = status(row({ budget: 398, kontor_spent: 0, funded_at: null, wood_got: 0, stone_got: 0 }));
    expect(c.textContent).toBe(`${t.kontor("0 Mark", "398 Mark")}⚠ ${t.stop.unpaid}`);   // no quota line before deliveries can start
    for (const el of [c]) expect(el.querySelectorAll("[data-kontor-status]").length).toBe(1);
  });
  // Player report 27.12.2026 (Dinkelwinkel): everything paid, 155 wood and 110 stone in the store, 4 Mark in the chest
  it("das eigene Lager deckt alles: keine Geldwarnung, sondern wann es losgeht", () => {
    const waage = row({ item: "waage1", price: 12000, budget: 480, need_wood: 60, need_stone: 40, wood_got: 0, stone_got: 0, kontor_spent: 0 }), q = { wood: 92, stone: 69 };
    for (const r of [waage, { ...waage, budget: 0 }]) {
      const c = status(r, 4, q, { wood: 155, stone: 110 });
      expect(c.textContent).toContain(t.storeCovers); expect(c.textContent).not.toContain("⚠"); cleanup();
    }
    // 40 wood and 30 stone stay in the store: exactly enough, then one stone short
    expect(status(waage, 4, q, { wood: 100, stone: 70 }).textContent).toContain(t.storeCovers); cleanup();
    const short = status(waage, 4, q, { wood: 100, stone: 69 });
    expect(short.textContent).not.toContain(t.storeCovers); expect(short.textContent).toContain(t.stop.cash); cleanup();
    // not fully paid yet: the store promises nothing
    expect(status({ ...waage, funded_at: null }, 4, q, { wood: 155, stone: 110 }).textContent).not.toContain(t.storeCovers);
    expect(new Set(LANGS.map((l) => CIVIC_T[l].storeCovers)).size).toBe(LANGS.length);
  });
});

// Player report 12/2026: "my Krankensaal is still at 0 %" — the card of the site said only that, for weeks.
describe("CivicSiteStatus (Karte der eigenen Baustelle vor der Bauzeit)", () => {
  const row = (o: Partial<CivicRow> = {}): CivicRow => ({ item: "spital1", price: 10000, budget: 0, need_wood: 50, need_stone: 33, wood_got: 0, stone_got: 0, kontor_spent: 0,
    opened_at: "2026-12-05T00:00:00Z", funded_at: null, material_at: null, done_at: null, ...o });
  const card = (r: CivicRow, paid: number, lang: (typeof LANGS)[number] = "de") =>
    render(<CivicSiteStatus lang={lang} row={r} site={null} waage={false} quota={{ wood: 40, stone: 30 }} cash={500} store={null} taler={taler} paid={paid} />).container;
  it("nennt beim Einzahlen den bezahlten Teil des Baupreises", () => {
    const c = card(row(), 2500);
    expect(c.querySelector("[data-civic-status]")?.getAttribute("data-civic-status")).toBe("funding");
    expect(c.textContent).toContain("Eingezahlt: 2.500 Mark von 10.000 Mark"); expect(c.innerHTML).toContain("width: 25%");
  });
  it("nennt beim Sammeln das Material und warum nichts nachkommt", () => {
    const c = card(row({ funded_at: "2026-12-06T10:00:00Z", wood_got: 50, stone_got: 2 }), 10000);
    expect(c.textContent).toContain("Material: Holz 50/50, Stein 2/33"); expect(c.textContent).toContain(CIVIC_T.de.stop.none);
    expect(c.textContent).toContain(CIVIC_T.de.payThen(21)); expect(c.textContent).not.toContain("0 %");
  });
  it("in allen Sprachen", () => { for (const l of LANGS) { expect(card(row(), 1, l).textContent).toContain(CIVIC_T[l].payThen(21)); cleanup(); } });
});
