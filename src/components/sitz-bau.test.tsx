// @vitest-environment jsdom
// Rittersitz in der ECHTEN <Game>-Komponente: vom Tagebuch der beendeten Geschichte über Platzwahl und Rückfrage bis zur Burg auf der
// Karte. Ersetzt sind nur Datenbank, Server-Funktionen und der Canvas-Kontext, den jsdom nicht hat.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SITZ_UI } from "@/game/lang/sitz";
import { RITTER_UI } from "@/game/lang/ritter";
import { sitze } from "@/game/sitz-ebene";

const NOW = Date.parse("2027-02-10T10:00:00Z");
const ME = "00000000-0000-4000-8000-0000000000a1";
const NB = "00000000-0000-4000-8000-0000000000b2";
const be = vi.hoisted(() => {
  type H = { table: string; event: string; fn: (p: unknown) => void };
  const st = { tables: {} as Record<string, unknown[]>, handlers: [] as H[], rpc: [] as string[] };
  const builder = (table: string): unknown => {
    const rows = () => ({
      data: (st.tables[table] ?? []).map((r) => ({ ...(r as object) })),
      error: null,
    });
    const known: Record<string, unknown> = {
      limit: () => Promise.resolve(rows()),
      range: () => Promise.resolve(rows()),
      maybeSingle: () =>
        Promise.resolve({
          data: table === "story_state" ? (rows().data[0] ?? null) : null,
          error: null,
        }),
      single: () => Promise.resolve({ data: null, error: null }),
      then: (a: (v: unknown) => unknown, b: (e: unknown) => unknown) =>
        Promise.resolve(rows()).then(a, b),
    };
    const b: unknown = new Proxy(known, { get: (t, k: string) => (k in t ? t[k] : () => b) });
    return b;
  };
  const session = { user: { id: "user-1", email: "owner@example.test" } };
  const supabase = {
    auth: {
      getSession: async () => ({ data: { session } }),
      getUser: async () => ({ data: { user: session.user }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      startAutoRefresh: () => {},
      stopAutoRefresh: () => {},
    },
    from: builder,
    rpc: async (fn: string) => (st.rpc.push(fn), { data: null, error: null }),
    channel: () => {
      const c = {
        on: (_k: string, f: { table: string; event: string }, fn: H["fn"]) => (
          st.handlers.push({ ...f, fn }),
          c
        ),
        subscribe: (cb?: (s: string) => void) => (cb?.("SUBSCRIBED"), c),
      };
      return c;
    },
    removeChannel: async () => "ok",
  };
  return { st, supabase };
});
const bauen = vi.hoisted(() => vi.fn());
const kasse = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: be.supabase }));
vi.mock("@/game/time.functions", () => ({
  getServerTime: async () => ({ serverTime: Date.now() }),
}));
vi.mock("@tanstack/react-start", async (orig) => ({
  ...(await orig<object>()),
  useServerFn: (f: unknown) => f,
}));
vi.mock("@/lib/treasury.functions", () => ({
  settleTreasury: kasse,
  certifyMyRank: vi.fn(async () => ({})),
  callNothilfe: vi.fn(async () => ({})),
}));
vi.mock("@/lib/resources.functions", () => ({ certifyMySite: vi.fn(async () => ({})) }));
vi.mock("@/lib/zuzug.functions", () => ({ zulassungenDerKarte: async () => [] }));
vi.mock("@/lib/sitz.functions", () => ({ buildMySitz: bauen }));
const { Game } = await import("./Game");
const { canPlant } = await import("@/game/world");
const { inRealm } = await import("@/game/time");

const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const dorf = (id: string, user: string, x: number, tag: string) => ({
  id,
  user_id: user,
  realm: "europe-3",
  name: `Dorf ${tag}`,
  owner: "Ich",
  x,
  y: 700,
  hue: 10,
  created_at: "2026-10-01T00:00:00Z",
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  const ctx: unknown = new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) =>
      k in t
        ? t[k]
        : k === "canvas"
          ? document.createElement("canvas")
          : k === "measureText"
            ? () => ({ width: 0 })
            : k === "getImageData" || k === "createImageData"
              ? () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 })
              : () => ctx,
    set: (t, k: string, v) => ((t[k] = v), true),
  });
  (HTMLCanvasElement.prototype as unknown as { getContext: unknown }).getContext = () => ctx;
  Element.prototype.scrollTo = () => {};
  Object.assign(globalThis, {
    ResizeObserver: class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
  // ein Telefon: Die Vorschau steht auf einem Platz und wird mit einem Knopf bestätigt
  window.matchMedia = ((q: string) => ({
    matches: q.includes("coarse"),
    media: q,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  })) as unknown as typeof window.matchMedia;
  localStorage.clear();
  const ort = inRealm("europe-3", () => {
    for (let x = 250; x < 800; x++) if (canPlant(x, 700, []) === null) return x;
    throw new Error("kein Bauplatz");
  });
  be.st.handlers = [];
  be.st.rpc = [];
  be.st.tables = {
    seeds: [dorf(ME, "user-1", ort, "A"), dorf(NB, "user-2", ort + 80, "B")],
    knighthoods: [{ seed_id: ME, created_at: "2027-01-01T00:00:00Z" }],
    story_state: [
      {
        seed_id: ME,
        story: "ritter",
        story_version: 1,
        step: "end",
        facts: {},
        events: [],
        rev: 74,
        applied_actions: [],
        task_started_at: null,
        done_at: "2027-02-01T00:00:00Z",
      },
    ],
  };
  kasse.mockImplementation(async ({ data }: { data: { seed: string } }) => ({
    seed: data.seed,
    balance: 0,
    daily: 10,
    population: 30,
    earned: 0,
    active: true,
    settled: true,
    pending: false,
    receipts: {},
    roadArchive: [],
  }));
  bauen.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("Tagebuch → Platz → Rückfrage → Burg: ohne Mark in der Kasse, eine Anfrage, danach kein zweiter Bau", async () => {
  const L = SITZ_UI.en,
    R = RITTER_UI.en;
  render(<Game serverTime={NOW} />);
  await pass(6000);
  await vi.dynamicImportSettled();
  await pass(3000);
  // Hinweise und Fragen, die das Spiel beim ersten Besuch zeigt, schließt der Spieler
  for (let i = 0; i < 6; i++) {
    const b = screen
      .queryAllByRole("button")
      .find((q) => /^(Understood|Decide later)$/.test(q.textContent ?? ""));
    if (!b) break;
    fireEvent.click(b);
    await pass(300);
  }
  const buch = () => fireEvent.click(screen.getByRole("button", { name: R.open }));
  buch();
  await pass(100);
  fireEvent.click(screen.getByRole("button", { name: new RegExp(L.build) }));
  await pass(500);
  const hier = screen.getByRole("button", {
    name: new RegExp(`· ${L.free}$`),
  }) as HTMLButtonElement;
  expect(hier.disabled).toBe(false); // Kasse leer, der Platz ist kostenlos
  fireEvent.click(hier);
  await pass(100);
  expect(bauen).not.toHaveBeenCalled(); // erst die Rückfrage, denn versetzen geht nicht
  expect(screen.getByTestId("sitz-ask").textContent).toContain(L.ask);
  // Antwort verloren: Meldung, Platzwahl bleibt offen, zweiter Versuch
  bauen.mockRejectedValueOnce(new Error("offline"));
  fireEvent.click(screen.getByRole("button", { name: L.yes }));
  await pass(100);
  expect(screen.getByText(L.failed)).toBeTruthy();
  expect(sitze()).toEqual([]);
  bauen.mockImplementation(async ({ data }: { data: { seed: string; x: number; y: number } }) => ({
    ok: true,
    row: { seed_id: data.seed, x: data.x, y: data.y, created_at: new Date(NOW).toISOString() },
  }));
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`· ${L.free}$`) }));
  await pass(100);
  fireEvent.click(screen.getByRole("button", { name: L.yes }));
  await pass(200);
  expect(bauen).toHaveBeenCalledTimes(2);
  const { seed, x, y } = bauen.mock.lastCall![0].data;
  expect(seed).toBe(ME);
  expect(sitze()).toMatchObject([{ seed_id: ME, x, y }]);
  expect(screen.getByText(L.done)).toBeTruthy();
  expect(screen.queryByRole("button", { name: new RegExp(`· ${L.free}$`) })).toBeNull();
  buch();
  await pass(100);
  expect(screen.getByTestId("ritter-sitz").textContent).toContain(L.stands);
  // die Burg des Nachbarn kommt über Realtime dazu, eine Wiederholung zählt nicht doppelt
  const neu = { seed_id: NB, x: 390, y: 720, created_at: new Date(NOW).toISOString() };
  for (let i = 0; i < 2; i++)
    act(() =>
      be.st.handlers.filter((h) => h.table === "ritter_sitze").forEach((h) => h.fn({ new: neu })),
    );
  await pass(200);
  expect(sitze().map((r) => r.seed_id)).toEqual([ME, NB]);
}, 60_000);
