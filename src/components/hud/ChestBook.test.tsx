// @vitest-environment jsdom
// Truhenbuch view: days newest first, the first day open, balance after each booking, lost money, filters,
// "older days" after 14, deviation note only when the recount differs from the chest.
import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { ChestBook } from "./ChestBook";
import { CHEST_BOOK } from "@/game/lang/chest-book";
import { bookLabel } from "@/game/chest-book-names";
import { LANGS, type Lang } from "@/game/i18n";
import type { ChestLine } from "@/game/economy";

afterEach(cleanup);
const DAY = 864e5;
const line = (t: number, amount: number, o: Partial<ChestLine> = {}): ChestLine => ({ t, src: amount > 0 ? "tax" : "purchase", ref: amount > 0 ? "" : "backhaus", amount, booked: amount, lost: 0, balance: 0, ...o });
const show = (lines: ChestLine[], chest = 100, recount = 100, lang: Lang = "de") => render(
  <ChestBook text={CHEST_BOOK[lang]} lines={lines} start={50} recount={recount} chest={chest} now={30 * DAY} since={0}
    dayOf={(t) => Math.floor(t / DAY) * DAY} date={(t) => `Tag ${Math.floor(t / DAY)}`} fmt={(n) => String(n)} label={(l) => bookLabel(lang, l, { village: () => "Lindau" })} />);
const rows = (c: HTMLElement) => [...c.querySelectorAll('[data-testid="chest-book-line"]')].map((r) => r.textContent);

describe("ChestBook", () => {
  it("zeigt den neuesten Tag offen, mit Namen des Kaufs und Vorzeichen", () => {
    const v = show([line(28.2 * DAY, 37), line(29.2 * DAY, 37, { balance: 87 }), line(29.5 * DAY, -200, { balance: 0 })]);
    const days = [...v.container.querySelectorAll("button[aria-expanded]")];
    expect(days.map((b) => b.textContent)).toEqual([expect.stringContaining("Tag 29"), expect.stringContaining("Tag 28")]);
    expect(days[0]!.getAttribute("aria-expanded")).toBe("true");
    expect(rows(v.container)).toEqual(["Gemeindebackhaus−200= 0", "Tagessteuer+37= 87"]);
    expect(v.queryByTestId("chest-book-differs")).toBeNull();
    expect(v.queryByTestId("chest-book-lost")).toBeNull();
    expect(v.container.textContent).toContain("Tag 0"); // where the book begins
  });
  it("zeigt unter jedem Betrag den errechneten Stand danach und erklärt ihn einmal", () => {
    const v = show([line(29.1 * DAY, 100, { balance: 150 }), line(29.2 * DAY, -30, { balance: 120 }), line(29.3 * DAY, 25, { src: "gift", ref: "n1", sub: "gift", balance: 145 }), line(29.4 * DAY, -40, { src: "gift", ref: "n1", sub: "aid", balance: 105 })]);
    expect(rows(v.container)).toEqual(["Nothilfe geleistet: Lindau−40= 105", "Geschenk erhalten: Lindau+25= 145", "Gemeindebackhaus−30= 120", "Tagessteuer+100= 150"]);
    const bal = [...v.container.querySelectorAll('[data-testid="chest-book-balance"]')];
    expect(bal.map((b) => b.getAttribute("aria-label"))).toEqual(["Stand danach 105", "Stand danach 145", "Stand danach 120", "Stand danach 150"]);
    expect(v.container.textContent!.split(CHEST_BOOK.de.after).length - 1).toBe(1);
  });
  it("Verfall: gebuchter Betrag, verfallener Teil und Stand stehen in derselben Zeile", () => {
    const v = show([line(29.2 * DAY, 500, { src: "claim", ref: "hamlet", booked: 100, lost: 400, balance: 1200 }), line(29.3 * DAY, 50, { booked: 0, lost: 50, balance: 1200 })], 1200, 1200);
    expect(rows(v.container)).toEqual(["Tagessteuer50 verfallen0= 1200", "Anliegen erfüllt400 verfallen+100= 1200"]);
    expect(v.getByTestId("chest-book-lost").textContent).toBe(`${CHEST_BOOK.de.lost}: 450`);
  });
  it("Filter Ausgaben blendet Einnahmen aus, der Stand der Zeile bleibt derselbe", () => {
    const v = show([line(29.2 * DAY, 37, { balance: 87 }), line(29.5 * DAY, -200, { balance: 0 })]);
    fireEvent.click(v.getAllByTestId("chest-book-filter")[2]!);
    expect(rows(v.container)).toEqual(["Gemeindebackhaus−200= 0"]);
    fireEvent.click(v.getAllByTestId("chest-book-filter")[1]!);
    expect(rows(v.container)).toEqual(["Tagessteuer+37= 87"]);
  });
  it("Tage lassen sich auf- und zuklappen", () => {
    const v = show([line(28.2 * DAY, 37), line(29.2 * DAY, 37)]);
    const days = () => [...v.container.querySelectorAll("button[aria-expanded]")] as HTMLElement[];
    fireEvent.click(days()[1]!);
    expect(days().map((b) => b.getAttribute("aria-expanded"))).toEqual(["false", "true"]);
    fireEvent.click(days()[1]!);
    expect(days().map((b) => b.getAttribute("aria-expanded"))).toEqual(["false", "false"]);
    expect(rows(v.container)).toEqual([]);
  });
  it("zeigt zuerst 14 Tage und den Rest auf Wunsch", () => {
    const v = show(Array.from({ length: 20 }, (_, i) => line((10 + i + 0.2) * DAY, 37)));
    expect(v.container.querySelectorAll("button[aria-expanded]").length).toBe(14);
    expect(v.container.textContent).not.toContain(CHEST_BOOK.de.start);
    fireEvent.click(v.getByText(CHEST_BOOK.de.older));
    expect(v.container.querySelectorAll("button[aria-expanded]").length).toBe(20);
    expect(v.container.textContent).toContain(CHEST_BOOK.de.start);
  });
  it("sagt es, wenn Nachrechnung und Truhe auseinanderliegen – und nur dann", () => {
    const v = show([line(29.2 * DAY, 500)], 120, 100);
    expect(v.getByTestId("chest-book-differs").textContent).toBe(CHEST_BOOK.de.differs("100", "120"));
    cleanup();
    expect(show([line(29.2 * DAY, 500)], 120, 120).queryByTestId("chest-book-differs")).toBeNull();
  });
  it("ohne Buchungen: Hinweis statt Liste, in jeder Sprache", () => {
    for (const lang of LANGS) { const v = show([], 100, 100, lang); expect(v.container.textContent).toContain(CHEST_BOOK[lang].empty); expect(v.container.textContent).not.toContain(CHEST_BOOK[lang].after); cleanup(); }
  });
});

describe("Truhenbuch in Game.tsx (Quelltext)", () => {
  const game = readFileSync("src/components/Game.tsx", "utf8"), panel = readFileSync("src/components/ui2/DorfPanel.tsx", "utf8");
  it("rechnet nur bei geöffnetem Buch und nur aus der vorhandenen Truhenabfrage – keine eigene Abfrage", () => {
    expect(game).toContain("bookOpen && my && accounting?.seed === my.id && accounting.receipts ? chestBook(my, purchases, clock(), gifts, claims, CAP_ALL_SINCE, seeds, accounting.receipts) : null");
    const view = readFileSync("src/components/hud/ChestBook.tsx", "utf8") + readFileSync("src/game/chest-book.ts", "utf8") + readFileSync("src/game/chest-book-names.ts", "utf8");
    for (const banned of ["supabase", "useServerFn", "fetch(", "localStorage"]) expect(view).not.toContain(banned);
  });
  it("öffnet aus der Karte Wirtschaft, ersetzt das Dorf-Fenster statt darüberzuliegen und zählt als offenes Fenster", () => {
    expect(panel).toContain('<Card title={u.economy} action={p.book && <Btn kind="ghost" onClick={p.book.onClick}>{p.book.label}</Btn>}>');
    expect(game).toContain("book={{ label: CHEST_BOOK[lang].title, onClick: () => setBookOpen(true) }}");
    expect(game).toContain('{ui2 && area === "dorf" && my && at && !bookOpen && (');
    expect(game).toContain("rollOpen || bookOpen || questOpen");
    expect(game).toContain("<Dock value={dock({ width: 640 })}><Parchment title={CHEST_BOOK[lang].title} later={t.close} onLater={() => setBookOpen(false)}>");
  });
});
