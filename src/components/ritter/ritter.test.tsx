// @vitest-environment jsdom
/** Rittergeschichte im Fenster: Anfragen, Doppelklick, Antworten des Servers, fehlende Tabelle, Sprache und Anrede. */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Lang } from "@/game/i18n";
import { setRealm } from "@/game/time";
import { memoryStore } from "@/game/story/memory-store";
import { storyService, type ActionRequest } from "@/game/story/service";
import type { StoryResult, StoryRow } from "@/game/story/store";

const lesen = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => {
  const q = { select: () => q, eq: () => q, maybeSingle: lesen };
  return { supabase: { from: () => q } };
});
const { default: RitterStory } = await import("./RitterStory");
const { RULE } = await import("./useRitter");
type Api = import("./RitterStory").RitterApi;

const V = "00000000-0000-4000-9000-000000000009";
const zeile = (r: StoryRow) => ({
  story: r.story,
  story_version: r.version,
  step: r.step,
  facts: r.facts,
  rev: r.rev,
  applied_actions: r.applied,
  events: r.events.map((e) => ({ key: e.key, at: new Date(e.at).toISOString() })),
  task_started_at: r.taskStartedAt && new Date(r.taskStartedAt).toISOString(),
  done_at: r.done ? new Date(1e12).toISOString() : null,
});
const stand = (
  step: string,
  facts: StoryRow["facts"] = {},
  more: Partial<StoryRow> = {},
): StoryRow => ({
  story: "ritter",
  version: 1,
  step,
  facts,
  events: [],
  rev: 0,
  applied: [],
  taskStartedAt: null,
  done: false,
  ...more,
});

function zeige(
  o: {
    row?: StoryRow | null;
    lang?: Lang;
    gender?: "m" | "w" | "d";
    stoer?: (q: ActionRequest) => Promise<StoryResult> | null;
    dayStart?: number;
    sitz?: boolean;
  } = {},
) {
  const row = o.row ?? null;
  lesen.mockResolvedValue({ data: row && zeile(row), error: null });
  const dienst = storyService(
    [RULE],
    memoryStore({
      clock: { now: () => 1e12, dayStart: () => o.dayStart ?? 9e11 },
      villages: { [V]: "ich" },
      knights: [V],
      rows: row ? { [V]: [row] } : {},
    }),
  );
  const send = vi.fn((q: ActionRequest) => o.stoer?.(q) ?? dienst.act("ich", q));
  const api = createRef<Api | null>() as { current: Api | null };
  const rideTo = vi.fn();
  const guideTo = vi.fn();
  const showMark = vi.fn();
  const chronik = vi.fn();
  const onSitz = vi.fn();
  const anrede = {
    name: "Marten Vos",
    dorf: "Birkenau",
    schulze: "Schulze",
    gender: o.gender ?? ("m" as const),
  };
  const ui = (walk: boolean) => (
    <RitterStory
      lang={o.lang ?? "de"}
      locale="de-DE"
      village={V}
      anrede={anrede}
      api={api}
      walk={walk}
      covered={false}
      barH={80}
      atCourt={false}
      square={() => [
        [10, 10],
        [12, 10],
      ]}
      home={() => true}
      hour={() => 10}
      dayStart={() => o.dayStart ?? 9e11}
      measurer={() => "elder"}
      send={send}
      startWalk={() => {}}
      rideTo={rideTo}
      guideTo={guideTo}
      showMark={showMark}
      onChronicle={chronik}
      onEvent={() => {}}
      sitz={o.sitz ?? false}
      onSitz={onSitz}
    />
  );
  const r = render(ui(true));
  return { ...r, ui, send, api, rideTo, guideTo, showMark, chronik, onSitz };
}
/** Zum Dorfplatz gehen und den Besuch ansprechen. */
async function sprich(api: { current: Api | null }) {
  await screen.findByRole("button", { name: /Rittergeschichte|Knight’s story|Récit/ });
  await waitFor(() => {
    act(() => api.current!.tick(10, 10));
    expect(screen.getByText(/^💬/)).toBeTruthy();
  });
  fireEvent.click(screen.getByText(/^💬/));
}
const waehle = (id: string) => fireEvent.click(document.querySelector(`[data-answer="${id}"]`)!);
const knoten = () => screen.getByTestId("ritter-talk").dataset["node"];

beforeEach(() => {
  setRealm("europe-3");
  lesen.mockReset();
  Element.prototype.scrollTo = () => {};
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

describe("Rittergeschichte im Spiel", () => {
  it("eine Leseanfrage beim Laden; Tagebuch, Gespräch und Antworten fragen nichts, nur eine Aktion sendet einmal", async () => {
    const x = zeige();
    await sprich(x.api);
    expect(knoten()).toBe("a01_dorf.k_brief");
    expect(screen.getByTestId("ritter-talk").textContent).toContain("Vom Fürsten, an Marten Vos");
    waehle("was");
    waehle("lesen");
    expect(x.send).not.toHaveBeenCalled();
    waehle("annehmen");
    waehle("annehmen"); // Doppelklick
    await waitFor(() => expect(knoten()).toBe("a01_dorf.k_danach"));
    expect(x.send).toHaveBeenCalledTimes(1);
    expect(lesen).toHaveBeenCalledTimes(1);
    expect(Object.keys(x.send.mock.calls[0]![0]).sort()).toEqual([
      "action",
      "actionId",
      "outcome",
      "rev",
      "story",
      "version",
      "village",
    ]);
  });
  it("Netzfehler: Wiederholen schickt dieselbe Kennung und führt weiter", async () => {
    let n = 0;
    const x = zeige({
      stoer: () => (n++ ? null : Promise.reject(new TypeError("Failed to fetch"))),
    });
    await sprich(x.api);
    waehle("lesen");
    waehle("annehmen");
    fireEvent.click(await screen.findByText("Noch einmal versuchen"));
    await waitFor(() => expect(knoten()).toBe("a01_dorf.k_danach"));
    expect(new Set(x.send.mock.calls.map((c) => c[0].actionId)).size).toBe(1);
  });
  it("geschlossen, während die Antwort unterwegs ist: das Fenster bleibt zu, der Stand wird übernommen", async () => {
    let frei: (r: StoryResult) => void = () => {};
    const x = zeige({ stoer: () => new Promise((f) => (frei = f)) });
    await sprich(x.api);
    waehle("lesen");
    waehle("annehmen");
    fireEvent.click(screen.getByText("Gespräch beenden"));
    await act(async () =>
      frei({ code: "ok", row: stand("r01_hof", {}, { rev: 1, taskStartedAt: 1e12 }) }),
    );
    expect(screen.queryByTestId("ritter-talk")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Rittergeschichte" }));
    expect(screen.getByTestId("ritter-goal").textContent).toContain("Fürstenhof");
  });
  it("heute schon eine Aufgabe begonnen: das Tagebuch sagt es, der Auftakt bleibt aus", async () => {
    const x = zeige({
      row: stand("r05_start", { radnagel: true }, { taskStartedAt: 1e12, rev: 11 }),
      dayStart: 9e11,
    });
    fireEvent.click(await screen.findByRole("button", { name: "Rittergeschichte" }));
    expect(screen.getByTestId("ritter-goal").textContent).toBe(
      "Für heute ist es genug. Die nächste Aufgabe beginnt morgen.",
    );
    act(() => x.api.current!.tick(10, 10));
    expect(screen.queryByText(/^💬/)).toBeNull();
  });
  it("neue Regelfassung auf dem Server: Hinweis zum Neuladen statt weiterer Antworten", async () => {
    const x = zeige({ stoer: () => Promise.resolve({ code: "reload", row: null }) });
    await sprich(x.api);
    waehle("lesen");
    waehle("annehmen");
    expect(await screen.findByText("Seite neu laden")).toBeTruthy();
    expect(document.querySelector("[data-answer]")).toBeNull();
  });
  it("Tabelle fehlt noch (Migration nicht eingespielt): nichts ist zu sehen", async () => {
    const x = zeige();
    cleanup();
    lesen.mockResolvedValue({ data: null, error: { code: "PGRST205", message: "not found" } });
    const r = render(x.ui(false));
    await waitFor(() => expect(lesen).toHaveBeenCalledTimes(2));
    await act(async () => {});
    expect(r.container.innerHTML).toBe("");
  });
  it("Weg in die Mark: der Knopf führt genau zur Weggabelung; Tasche und Chronik stehen im Tagebuch", async () => {
    const x = zeige({
      row: stand(
        "r02_start",
        { haltung: "recht", geleitbrief: true },
        { rev: 2, events: [{ key: "brief_des_fuersten", at: 1e12 }] },
      ),
    });
    fireEvent.click(await screen.findByRole("button", { name: "Rittergeschichte" }));
    expect(screen.getByText("Geleitbrief des Fürsten")).toBeTruthy();
    expect(x.chronik).toHaveBeenLastCalledWith([{ at: 1e12, text: "Der erste Brief des Fürsten" }]);
    expect(screen.queryByText(/Auf der Karte zeigen/)).toBeNull(); // im Spaziergang folgt die Karte dem Schulzen
    x.rerender(x.ui(false));
    fireEvent.click(screen.getByText(/Auf der Karte zeigen/));
    expect(x.showMark).toHaveBeenCalledTimes(1);
    expect(x.rideTo).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Rittergeschichte" }));
    fireEvent.click(screen.getByText(/In die Mark reiten/));
    expect(x.rideTo).toHaveBeenCalledWith(543 + 5, 591 + 22);
  });
  it("Antippen: von weitem reitet der Schulze neben die Figur, nie auf sie; in Reichweite beginnt das Gespräch", async () => {
    const x = zeige({
      row: stand("r02_start", { haltung: "recht", geleitbrief: true }, { rev: 2 }),
    });
    await screen.findByRole("button", { name: "Rittergeschichte" });
    const hof = [543 + 19, 591 + 22] as const;
    act(() => x.api.current!.tick(hof[0] - 9, hof[1]));
    act(() => void x.api.current!.tap("hinrich", hof));
    const [gx, gy] = x.guideTo.mock.lastCall as [number, number];
    expect([gx, gy]).not.toEqual([...hof]);
    expect(Math.hypot(gx - hof[0], gy - hof[1])).toBeLessThan(2);
    expect(screen.queryByTestId("ritter-talk")).toBeNull();
    act(() => x.api.current!.tick(gx, gy));
    act(() => void x.api.current!.tap("hinrich", hof));
    expect(screen.getByTestId("ritter-talk")).toBeTruthy();
    expect(x.guideTo).toHaveBeenCalledTimes(1);
  });
  it("Anrede nach Geschlecht; Sprachen ohne eigene Fassung zeigen Englisch, nie Deutsch", async () => {
    for (const [lang, gender, soll] of [
      ["de", "w", "Sache, Herrin."],
      ["de", "d", "Sache.“"],
      ["fr", "m", "business, sir."],
    ] as const) {
      const x = zeige({ lang, gender });
      await sprich(x.api);
      expect(screen.getByTestId("ritter-talk").textContent).toContain(soll);
      cleanup();
    }
  });
  it("Rittersitz: erst nach dem Ende der Geschichte, einmal, mit offenem Wort über Kosten und Wirkung", async () => {
    const oeffne = async () =>
      fireEvent.click(await screen.findByRole("button", { name: "Rittergeschichte" }));
    zeige({ row: stand("r24_brief", {}, { rev: 73 }) });
    await oeffne();
    expect(screen.queryByTestId("ritter-sitz")).toBeNull();
    cleanup();
    const x = zeige({ row: stand("end", {}, { rev: 74, done: true }) });
    await oeffne();
    expect(screen.getByTestId("ritter-sitz").textContent).toContain("Vorteile bringt sie keine");
    fireEvent.click(screen.getByRole("button", { name: /Rittersitz bauen/ }));
    expect(x.onSitz).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("ritter-sitz")).toBeNull(); // das Tagebuch macht der Karte Platz
    cleanup();
    zeige({ row: stand("end", {}, { rev: 74, done: true }), sitz: true });
    await oeffne();
    expect(screen.getByTestId("ritter-sitz").textContent).toContain("steht");
    expect(screen.queryByRole("button", { name: /Rittersitz bauen/ })).toBeNull();
  });
});
