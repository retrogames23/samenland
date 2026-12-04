// @vitest-environment jsdom
// Kontor-Zukauf (A1): three answers, none preselected, no slider; the typed amount selects "own".
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { KontorChoice } from "./KontorChoice";
import { CIVIC_T } from "@/game/lang/civic";
import { LANGS } from "@/game/i18n";
import type { KontorChoice as Choice } from "@/game/civic";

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
      CIVIC_T.de.optOwn("1 Mark", "398 Mark")[0], CIVIC_T.de.optOwn("1 Mark", "398 Mark")[1], CIVIC_T.de.kontorFacts, CIVIC_T.de.kontorOneWay]) expect(text).toContain(s);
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
