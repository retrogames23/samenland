// @vitest-environment jsdom
// Truhenbuch: days newest first, the first day open, filters, "older days" after 14, deviation note only when it differs.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { ChestBook } from "./ChestBook";
import { CHEST_BOOK } from "@/game/lang/chest-book";
import type { ChestLine } from "@/game/economy";

afterEach(cleanup);
const DAY = 864e5;
const line = (t: number, amount: number, o: Partial<ChestLine> = {}): ChestLine => ({ t, src: amount > 0 ? "tax" : "purchase", ref: amount > 0 ? "" : "bakery", amount, booked: amount, lost: 0, balance: 0, ...o });
const show = (lines: ChestLine[], chest = 100, recount = 100) => render(
  <ChestBook text={CHEST_BOOK.de} lines={lines} start={50} recount={recount} chest={chest} now={30 * DAY} since={0}
    dayOf={(t) => Math.floor(t / DAY) * DAY} date={(t) => `Tag ${Math.floor(t / DAY)}`} fmt={(n) => String(n)} name={(_k, item) => (item === "bakery" ? "Backhaus" : "")} />);

describe("ChestBook", () => {
  it("zeigt den neuesten Tag offen, mit Namen des Kaufs und Vorzeichen", () => {
    const v = show([line(28.2 * DAY, 37), line(29.2 * DAY, 37), line(29.5 * DAY, -200)]);
    const days = [...v.container.querySelectorAll("button[aria-expanded]")];
    expect(days.map((b) => b.textContent)).toEqual([expect.stringContaining("Tag 29"), expect.stringContaining("Tag 28")]);
    expect(days[0]!.getAttribute("aria-expanded")).toBe("true");
    expect(v.getByText("Backhaus")).toBeTruthy();
    expect(v.getAllByText("−200").length).toBeGreaterThan(0);
    expect(v.queryByTestId("chest-book-differs")).toBeNull();
    expect(v.container.textContent).toContain("Tag 0"); // where the book begins
  });
  it("Filter Ausgaben blendet Einnahmen aus", () => {
    const v = show([line(29.2 * DAY, 37), line(29.5 * DAY, -200)]);
    fireEvent.click(v.getAllByRole("tab")[2]!);
    expect(v.queryByText("Tagessteuer")).toBeNull();
    expect(v.getByText("Backhaus")).toBeTruthy();
  });
  it("zeigt zuerst 14 Tage und den Rest auf Wunsch", () => {
    const v = show(Array.from({ length: 20 }, (_, i) => line((10 + i + 0.2) * DAY, 37)));
    expect(v.container.querySelectorAll("button[aria-expanded]").length).toBe(14);
    fireEvent.click(v.getByText(CHEST_BOOK.de.older));
    expect(v.container.querySelectorAll("button[aria-expanded]").length).toBe(20);
  });
  it("sagt es, wenn Nachrechnung und Truhe auseinanderliegen, und nennt Verfallenes", () => {
    const v = show([line(29.2 * DAY, 500, { booked: 100, lost: 400 })], 120, 100);
    expect(v.getByTestId("chest-book-differs").textContent).toContain("120");
    expect(v.container.textContent).toContain("400 verfallen");
    expect(v.container.textContent).toContain(CHEST_BOOK.de.lost);
  });
});
