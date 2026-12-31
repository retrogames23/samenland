// @vitest-environment jsdom
// "Wird gebucht …": from the click until the server has answered, for every paid action — also when it fails or two run at once.
import { readFileSync } from "node:fs";
import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useBooking } from "@/components/hooks/useBooking";
import { LANGS } from "@/game/i18n";
import { SETTLEMENT_T } from "@/game/lang/settlement";
import { BookingNote } from "./BookingNote";

afterEach(cleanup);
const later = () => { let done!: (v: string) => void, fail!: (e: Error) => void; const p = new Promise<string>((a, b) => { done = a; fail = b; }); return { p, done, fail }; };

describe("useBooking", () => {
  it("is busy until the last running action has ended, and passes arguments and result through", async () => {
    const { result } = renderHook(() => useBooking()), a = later(), b = later();
    const act1 = result.current.booking((x: string) => (x === "a" ? a.p : b.p));
    let ra!: Promise<string>, rb!: Promise<string>;
    act(() => { ra = act1("a"); rb = act1("b"); });
    expect(result.current.busy).toBe(true);
    await act(async () => { a.done("A"); await ra; }); expect(result.current.busy).toBe(true);
    await act(async () => { b.done("B"); await rb; }); expect(result.current.busy).toBe(false);
    expect([await ra, await rb]).toEqual(["A", "B"]);
  });
  it("ends when the action throws, and the caller still sees the error", async () => {
    const { result } = renderHook(() => useBooking()), a = later();
    let r!: Promise<unknown>;
    act(() => { r = result.current.booking(() => a.p)().catch((e: Error) => e.message); });
    expect(result.current.busy).toBe(true);
    await act(async () => { a.fail(new Error("net")); await r; });
    expect(result.current.busy).toBe(false); expect(await r).toBe("net");
  });
});

describe("BookingNote", () => {
  it("has a text of its own in all eight languages", () => {
    const texts = LANGS.map((l) => SETTLEMENT_T[l].booking);
    expect(new Set(texts).size).toBe(LANGS.length); expect(LANGS).toHaveLength(8);
    render(<BookingNote text={SETTLEMENT_T.de.booking} overWindow />);
    expect(screen.getByRole("status").textContent).toBe("Wird gebucht …");
  });
  it("every action that calls prepareSpend runs inside booking(); only the answer to a question closes its window at once instead", () => {
    const src = readFileSync(new globalThis.URL("../Game.tsx", import.meta.url), "utf8").split("\n"), open: string[] = [];
    src.forEach((line, i) => {
      if (!line.includes("await prepareSpend()")) return;
      let k = i; while (!/^ {2}const \w+ = /.test(src[k]!)) k--;
      const name = /const (\w+)/.exec(src[k]!)![1]!;
      if (!/= booking\(async |=> stiftDo\(|= \(.*\) => stiftDo\(/.test(src[k]!)) open.push(name);
    });
    expect(open).toEqual(["decide"]);
  });
});
