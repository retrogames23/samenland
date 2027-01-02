// @vitest-environment jsdom
// Das Paket M2–M4 in der ECHTEN <Game>-Komponente: sie wird hier vollständig aufgebaut, mit einem angemeldeten
// Dorfbesitzer. Ersetzt sind nur die Datenbank (supabase.from / .rpc / .channel / .auth), die Server-Funktion des
// Kassenabgleichs und zwei Browser-Schnittstellen, die jsdom nicht hat (Canvas-Kontext, ResizeObserver).
// Geprüft wird, was beim Server ankommt:
//   M3  wann die Karte neu gelesen wird (Hintergrund, Fokus, pageshow, Rechner-Schlaf, Realtime), wie der Kanal lebt;
//   M2  ob ein Kassenabgleich läuft – bei fremden und eigenen Realtime-Zeilen und bei einer Neuladung;
//   M4  welche Folgeabfragen die Rohstoffübersicht noch auslöst;
//   M1  dass im verborgenen Tab nichts Automatisches mehr fragt und die Rückkehr kontrolliert nachholt.
// Die Regeln selbst sind in den Modultests geprüft (lib/map-refresh, lib/realtime-supervisor, lib/realtime-2118,
// lib/treasury-signature, hooks/m4-refresh, hooks/m2-treasury-trigger); hier geht es um das Zusammenspiel.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DICT } from "@/game/i18n";
import { ECONOMY } from "@/game/lang/economy-guide";
import { UI2 } from "@/game/lang/ui2";
import { ZUZUG_NAHRUNG } from "@/game/lang/zuzug-nahrung";
import { GELDPAKET_T } from "@/game/lang/geldpaket";
import { GELDPAKET_NOTICE_KEY, GELDPAKET_TEST } from "@/game/geldpaket";
import { PLATZTAUSCH_TEST } from "@/game/platztausch";
import { writeUi2 } from "@/components/ui2/flag";

const ME = "village-me",
  NB = "village-nb",
  USER = "user-1";
const NOW = Date.parse("2026-12-10T10:00:00Z"),
  MIN = 60_000;
/** The tables the map re-read (refreshPop) reads: seeds and the seven population inputs. */
const POP = [
  "seeds",
  "encounters",
  "charters",
  "first_roads",
  "twin_votes",
  "twin_works",
  "purchases",
  "blessings",
] as const;

const be = vi.hoisted(() => {
  type Handler = { table: string; event: string; fn: (p: unknown) => void };
  type Ch = {
    name: string;
    onStatus: ((s: string, e?: unknown) => void) | undefined;
    removed: boolean;
    handlers: Handler[];
  };
  const st = {
    log: [] as string[],
    channels: [] as Ch[],
    tables: {} as Record<string, unknown[]>,
    rpc: {} as Record<string, unknown>,
    offline: false,
  };
  const builder = (table: string): unknown => {
    const rows = () => {
      st.log.push(`read:${table}`);
      return st.offline
        ? { data: null, error: { message: "offline" } }
        : { data: (st.tables[table] ?? []).map((r) => ({ ...(r as object) })), error: null };
    };
    const known: Record<string, unknown> = {
      limit: () => Promise.resolve(rows()),
      maybeSingle: () => Promise.resolve({ data: null, error: null }),
      single: () => Promise.resolve({ data: null, error: null }),
      then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
        Promise.resolve(rows()).then(res, rej),
    };
    const b: unknown = new Proxy(known, { get: (t, k: string) => (k in t ? t[k] : () => b) });
    return b;
  };
  const session = { user: { id: "user-1", email: "owner@example.test" } };
  const supabase = {
    auth: {
      getSession: async () => {
        st.log.push("auth:getSession");
        return { data: { session } };
      },
      getUser: async () => ({ data: { user: session.user }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      startAutoRefresh: () => {
        st.log.push("auth:startAutoRefresh");
      },
      stopAutoRefresh: () => {
        st.log.push("auth:stopAutoRefresh");
      },
    },
    from: (t: string) => {
      st.log.push(`from:${t}`);
      return builder(t);
    },
    rpc: (fn: string) => {
      st.log.push(`rpc:${fn}`);
      const v = st.rpc[fn];
      return Promise.resolve({
        data: v === undefined ? null : JSON.parse(JSON.stringify(v)),
        error: null,
      });
    },
    channel: (name: string) => {
      const c = {
        name,
        removed: false,
        handlers: [] as Handler[],
        onStatus: undefined as Ch["onStatus"],
        on(_kind: string, f: { table: string; event: string }, fn: (p: unknown) => void) {
          c.handlers.push({ table: f.table, event: f.event, fn });
          return c;
        },
        subscribe(cb?: Ch["onStatus"]) {
          c.onStatus = cb;
          return c;
        },
      };
      st.channels.push(c);
      return c;
    },
    removeChannel: (c: Ch) => {
      c.removed = true;
      st.log.push(`removeChannel:${c.name.split("-")[0]}`);
      return Promise.resolve("ok");
    },
  };
  return { st, supabase };
});
const settle = vi.hoisted(() => vi.fn());
const timeSync = vi.hoisted(() => vi.fn(async () => ({ serverTime: Date.now() })));
vi.mock("@/integrations/supabase/client", () => ({ supabase: be.supabase }));
vi.mock("@/game/time.functions", () => ({ getServerTime: timeSync }));
vi.mock("@tanstack/react-start", async (orig) => ({
  ...(await orig<object>()),
  useServerFn: (f: unknown) => f,
}));
vi.mock("@/lib/treasury.functions", () => ({
  settleTreasury: settle,
  certifyMyRank: vi.fn(async () => ({})),
  callNothilfe: vi.fn(async () => ({})),
}));
vi.mock("@/lib/resources.functions", () => ({ certifyMySite: vi.fn(async () => ({})) }));

const market = vi.hoisted(() => vi.fn());
const zuzug = vi.hoisted(() => vi.fn(async (): Promise<unknown[]> => []));
vi.mock("@/lib/zuzug.functions", () => ({ zulassungenDerKarte: zuzug }));   // FT4 E1: every public map reads its admissions
vi.mock("@/lib/market.functions", () => ({ holdMarketSale: market }));

const { Game } = await import("./Game");

const reads = (table: string) => be.st.log.filter((x) => x === `read:${table}`).length;
const calls = (entry: string) => be.st.log.filter((x) => x === entry).length;
const popReads = () =>
  Object.fromEntries(POP.map((t) => [t, reads(t)])) as Record<(typeof POP)[number], number>;
const plus = (base: Record<string, number>, n: number) =>
  Object.fromEntries(Object.entries(base).map(([k, v]) => [k, v + n]));
const worlds = () => be.st.channels.filter((c) => c.name.startsWith("world-"));
const world = () => worlds()[worlds().length - 1]!;
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
/** A realtime row on the map's channel, as postgres_changes delivers it. */
const insert = (table: string, row: Record<string, unknown>) =>
  act(async () => {
    world()
      .handlers.find((h) => h.table === table && h.event === "INSERT")!
      .fn({ new: row });
    await vi.advanceTimersByTimeAsync(50);
  });
const say = (status: string, ch = world()) =>
  act(async () => {
    ch.onStatus?.(status);
    await vi.advanceTimersByTimeAsync(50);
  });

let visibility: DocumentVisibilityState = "visible";
const fire = (target: EventTarget, type: string, extra: object = {}) =>
  act(async () => {
    target.dispatchEvent(Object.assign(new Event(type), extra));
    await vi.advanceTimersByTimeAsync(50);
  });
const hide = () => {
  visibility = "hidden";
  return fire(document, "visibilitychange");
};
const show = () => {
  visibility = "visible";
  return fire(document, "visibilitychange");
};

const purchase = (id: string, seed: string, cost: number) => ({
  id,
  seed_id: seed,
  item: "chest2",
  cost,
  created_at: new Date(NOW).toISOString(),
  x: null,
  y: null,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  visibility = "visible";
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
  // jsdom has neither a 2d context nor ResizeObserver: the map itself is not what is tested here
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
    set: (t, k: string, v) => {
      t[k] = v;
      return true;
    },
  });
  (HTMLCanvasElement.prototype as unknown as { getContext: unknown }).getContext = () => ctx;
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  be.st.log = [];
  be.st.channels = [];
  be.st.offline = false;
  be.st.tables = {
    seeds: [
      {
        id: ME,
        user_id: USER,
        realm: "europe",
        name: "Meinsdorf",
        owner: "Ich",
        x: 300,
        y: 400,
        hue: 10,
        created_at: "2026-10-01T00:00:00Z",
      },
      {
        id: NB,
        user_id: "user-2",
        realm: "europe",
        name: "Nachbarsdorf",
        owner: "Du",
        x: 330,
        y: 400,
        hue: 20,
        created_at: "2026-10-02T00:00:00Z",
      },
    ],
    purchases: [purchase("p-old", ME, 250)],
  };
  be.st.rpc = {
    resource_overview_v2: {
      active: true,
      from: "2026-12-04T00:00:00+00:00",
      next: "2026-12-11T00:00:00+00:00",
      site: "grain",
      pending: false,
      wood: { stock: 60, rate: 4, cap: 200 },
      stone: { stock: 30, rate: 1.5, cap: 200 },
      ankauf: { since: "2026-12-04T00:00:00+00:00", wood: 2, stone: 3, last: null },
    },
    stift_overview: {
      active: true,
      from: "2026-12-04T00:00:00+00:00",
      now: new Date(NOW).toISOString(),
      tax: 40,
      price: 160,
      vorrang: null,
      quota: { wood: 4, stone: 3 },
      reserved: { wood: 0, stone: 0 },
      free: { wood: 4, stone: 3 },
      stock: { wood: 60, stone: 30 },
      spital: {
        built: false,
        until: null,
        endowed: false,
        lock: "bau",
        lock_from: null,
        stage: null,
        plan: null,
      },
      waage: {
        built: false,
        until: null,
        endowed: false,
        lock: "bau",
        lock_from: null,
        stage: null,
        plan: null,
      },
    },
  };
  settle.mockReset();
  settle.mockImplementation(async ({ data }: { data: { seed: string } }) => ({
    seed: data.seed,
    balance: 500,
    daily: 10,
    population: 30,
    earned: 0,
    active: true,
    settled: true,
    pending: false,
    receipts: {},
    roadArchive: [],
  }));
  timeSync.mockClear();
  market.mockReset();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Mounts the game and lets the first map load, the first treasury sync and the first display reads finish. */
async function start() {
  const view = render(<Game serverTime={NOW} />);
  await pass(4000);
  expect(worlds()).toHaveLength(1);
  await say("SUBSCRIBED"); // realtime joined: the start of the page view
  await pass(1000);
  return view;
}

describe("Ausgangslage in der echten Komponente", () => {
  it("FT4 E1: ohne gebuchte Zulassungen erscheint kein Hinweis zu Zuzug und Nahrung", async () => {
    localStorage.setItem(`samenland:notice:${USER}:notice:wirtschaft-2026-12-p6`, "1"); await start(); await pass(120_000); expect(screen.queryByText(ZUZUG_NAHRUNG.en.notice.title)).toBeNull();
  });
  it("FT4 E1: der Hinweis zu Zuzug und Nahrung kommt mit den Zulassungen, nach dem älteren Hinweis, einmal je Konto", async () => {
    const titel = ZUZUG_NAHRUNG.en.notice.title, zeile = [{ seed_id: NB, tag: 90, haushalte: 60, bau: 60 }];
    const knopf = () => screen.getAllByRole("button", { name: ECONOMY.en.notice.ok }).at(-1)!;   // the cross carries the same name
    zuzug.mockResolvedValue(zeile);
    try {
      await start(); await pass(61_000); expect(screen.queryByText(titel)).toBeNull(); expect(screen.getByText(ECONOMY.en.notice2.title)).toBeTruthy();   // the older one first
      fireEvent.click(knopf()); await pass(61_000); expect(screen.getByText(titel)).toBeTruthy();
      fireEvent.click(knopf()); await pass(200_000); expect(screen.queryByText(titel)).toBeNull();
      expect(localStorage.getItem(`samenland:notice:${USER}:notice:zuzug-nahrung-2027-01`)).toBe("1");
    } finally { zuzug.mockReset(); zuzug.mockResolvedValue([]); }
  });
  it("Geldpaket: der Hinweis kommt ab dem Zeitpunkt, einmal je Konto, mit Stiftung, Bauten und Käufen; vorher nicht", async () => {
    const titel = GELDPAKET_T.en.notice.title, vor = (key: string) => localStorage.setItem(`samenland:notice:${USER}:${key}`, "1"); vor("notice:wirtschaft-2026-12-p6"); vor("notice:wirtschaft-2026-12");
    try {
      GELDPAKET_TEST["europe"] = Infinity; await start(); await pass(200_000); expect(screen.queryByText(titel)).toBeNull(); GELDPAKET_TEST["europe"] = NOW; await pass(200_000); expect(screen.getByText(titel)).toBeTruthy(); expect(screen.getByText(GELDPAKET_T.en.buys[1], { exact: false })).toBeTruthy();
      fireEvent.click(screen.getAllByRole("button", { name: ECONOMY.en.notice.ok }).at(-1)!); await pass(200_000); expect(screen.queryByText(titel)).toBeNull(); expect(localStorage.getItem(`samenland:notice:${USER}:${GELDPAKET_NOTICE_KEY}`)).toBe("1");
    } finally { delete GELDPAKET_TEST["europe"]; }
  });
  it("FT4 E1: scheitert die Abfrage der Zulassungen, lädt die Karte trotzdem (ein zweiter Versuch, dann ohne) und die Kasse gleicht ab", async () => {
    zuzug.mockRejectedValue(new Error("Zuzug: Stände nicht lesbar"));
    try {
      await start(); expect(zuzug.mock.calls.length).toBeGreaterThanOrEqual(2);
      expect(reads("purchases")).toBe(1); expect(settle).toHaveBeenCalledTimes(1);
    } finally { zuzug.mockReset(); zuzug.mockResolvedValue([]); }
  });
  it("Zwillingsbau: Erst mit einem Stichtag hört der Kanal auf twin_sites; ein vergebener Platz liest nur die Zahlungen des Paars, nicht die Karte", async () => {
    await start(); expect(world().handlers.some((h) => h.table === "twin_sites")).toBe(false); expect(reads("twin_sites")).toBe(0); cleanup(); be.st.channels = [];
    PLATZTAUSCH_TEST["europe"] = NOW - 1000;
    try {
      await start(); expect(world().handlers.filter((h) => h.table === "twin_sites").map((h) => h.event)).toEqual(["INSERT"]); expect(reads("twin_sites")).toBeGreaterThan(0);
      const werke = reads("twin_works"), rest = ["seeds", "purchases", "twin_sites"].map(reads), [a, b] = [ME, NB].sort();
      await insert("twin_sites", { a_seed: a, b_seed: b, realm: "europe", work: "hall", x: 3, y: 3, created_at: new Date(NOW).toISOString() });
      expect(reads("twin_works")).toBe(werke + 1); expect(["seeds", "purchases", "twin_sites"].map(reads)).toEqual(rest);
    } finally { delete PLATZTAUSCH_TEST["europe"]; }
  });
  it("der Kartenkanal trägt alle dreizehn Tabellen und meldet seinen Zustand; der Start liest die Karte einmal und gleicht die Kasse einmal ab", async () => {
    await start();
    expect(world().handlers.map((h) => `${h.table}:${h.event}`)).toEqual([
      "seeds:INSERT",
      "seeds:DELETE",
      "plantings:INSERT",
      "building_moves:INSERT",
      "civic_sites:*",
      "ritter_sitze:INSERT",
      "purchases:INSERT",
      "letters:INSERT",
      "charters:INSERT",
      "encounters:INSERT",
      "first_roads:INSERT",
      "gifts:INSERT",
      "blessings:INSERT",
      "signposts:*",
    ]);
    expect(typeof world().onStatus).toBe("function");
    expect(reads("purchases")).toBe(1); // the first SUBSCRIBED did not read the map again
    expect(reads("encounters")).toBe(1);
    expect(settle).toHaveBeenCalledTimes(1);
    expect(settle.mock.calls[0]![0]).toMatchObject({ data: { seed: ME } });
  });
});

describe("M3 in der echten Komponente: wann die Karte neu gelesen wird", () => {
  it("T8/T14 zehn Fokus-Ereignisse ohne Verbergen und ein gewöhnliches pageshow: Token, Zeit und Sitzung werden jedes Mal bedient – die Karte wird nicht gelesen, die Kasse nicht abgeglichen", async () => {
    await start();
    const pop = popReads(),
      sessions = calls("auth:getSession"),
      refresh = calls("auth:startAutoRefresh"),
      syncs = settle.mock.calls.length;
    for (let i = 0; i < 10; i++) {
      await pass(3000);
      await fire(window, "focus");
    }
    await fire(window, "pageshow", { persisted: false }); // T6
    expect(popReads()).toEqual(pop);
    expect(calls("auth:startAutoRefresh")).toBe(refresh + 11);
    expect(calls("auth:getSession")).toBe(sessions + 11);
    expect(timeSync).toHaveBeenCalled(); // the time sync keeps its own lock, so it need not run eleven times
    expect(settle.mock.calls.length).toBe(syncs); // 30 s passed: not even the minute tick was due
  });

  it("bis 30 s im Hintergrund: nichts; mehr als 30 s: genau eine Neuladung aller acht Tabellen – und M2: die inhaltsgleiche Neuladung löst keinen Kassenabgleich aus", async () => {
    await start();
    let pop = popReads();
    await hide();
    await pass(20_000);
    await show();
    expect(popReads()).toEqual(pop);
    expect(calls("auth:stopAutoRefresh")).toBe(1);
    await pass(5000);
    const syncs = settle.mock.calls.length;
    pop = popReads();
    await hide();
    await pass(31_000);
    visibility = "visible"; // T5: the return fires all three events at once
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: false }));
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(popReads()).toEqual(plus(pop, 1)); // one load, eight tables, each read once
    // the lists and every Seed object were replaced by equal ones: the signature of the own rows is the same
    expect(settle.mock.calls.length).toBeLessThanOrEqual(syncs + 1); // at most the regular minute tick that fell into these 36 s
    await pass(2000);
    expect(popReads()).toEqual(plus(pop, 1));
  });

  it("T7 Wiederherstellung aus dem Back-Forward-Cache: eine Neuladung; T10 Rechner-Schlaf bei sichtbarem Tab: eine Neuladung", async () => {
    await start();
    let pop = popReads();
    await pass(2000);
    await fire(window, "pageshow", { persisted: true });
    await pass(500);
    expect(popReads()).toEqual(plus(pop, 1));
    pop = popReads();
    await pass(60_000); // a normal minute: regular ticks, nothing
    expect(popReads()).toEqual(pop);
    vi.setSystemTime(Date.now() + 5 * MIN); // the computer sleeps: the clock jumps, no timer ran
    await pass(16_000); // the next watch tick finds itself five minutes late
    expect(popReads()).toEqual(plus(pop, 1));
  });

  it("T9 reiner Fokus nach mehr als zehn Minuten seit der letzten Ladung: eine Neuladung; kurz danach keine weitere", async () => {
    await start();
    const pop = popReads();
    await pass(11 * MIN);
    expect(popReads()).toEqual(pop); // eleven minutes in front: nothing by itself
    await fire(window, "focus");
    await pass(500);
    expect(popReads()).toEqual(plus(pop, 1));
    await pass(MIN);
    await fire(window, "focus");
    await pass(500);
    expect(popReads()).toEqual(plus(pop, 1));
  });
});

describe("M3 in der echten Komponente: Realtime", () => {
  it("T47/T48 Fehler und ausbleibende Antworten laden nichts; der Wiederbeitritt lädt genau einmal – ohne neuen Kanal", async () => {
    await start();
    const pop = popReads();
    await say("CHANNEL_ERROR");
    await say("CHANNEL_ERROR");
    await say("TIMED_OUT");
    await pass(3000);
    expect(popReads()).toEqual(pop);
    await say("SUBSCRIBED");
    await pass(500);
    expect(popReads()).toEqual(plus(pop, 1));
    expect(worlds()).toHaveLength(1);
    expect(calls("removeChannel:world")).toBe(0);
  });

  it("T13 Wiederverbindung während einer laufenden Neuladung: genau eine Folgeladung", async () => {
    await start();
    const pop = popReads();
    await act(async () => {
      world().onStatus?.("SUBSCRIBED");
      world().onStatus?.("CHANNEL_ERROR");
      await Promise.resolve();
      world().onStatus?.("SUBSCRIBED");
      await vi.advanceTimersByTimeAsync(1000);
    });
    // both joins fell into the same instant: the load that began then covers both
    expect(popReads()).toEqual(plus(pop, 1));
    await pass(200);
    await act(async () => {
      world().onStatus?.("SUBSCRIBED");
      await vi.advanceTimersByTimeAsync(0);
    }); // a load starts …
    await act(async () => {
      vi.setSystemTime(Date.now() + 5);
      world().onStatus?.("SUBSCRIBED");
      await vi.advanceTimersByTimeAsync(1000);
    }); // … and realtime rejoins again while it runs
    expect(reads("seeds")).toBeGreaterThanOrEqual(pop.seeds + 2);
    expect(reads("seeds")).toBeLessThanOrEqual(pop.seeds + 3);
    const settled = popReads();
    await pass(30_000);
    expect(popReads()).toEqual(settled); // and then it is quiet
  });

  it("T49 der Server schließt den Kanal: nach 5 s wird der alte entfernt und ein neuer mit denselben Tabellen aufgebaut; sein Beitritt lädt einmal – und seine Ereignisse kommen an (M2: eigener Kauf gleicht ab, fremder nicht)", async () => {
    await start();
    const first = world(),
      pop = popReads();
    await say("CLOSED");
    await pass(4000);
    expect(worlds()).toHaveLength(1); // not before the pause is over
    await pass(1100);
    expect(worlds()).toHaveLength(2);
    expect(first.removed).toBe(true);
    expect(calls("removeChannel:world")).toBe(1);
    expect(world().handlers.map((h) => h.table)).toEqual(first.handlers.map((h) => h.table));
    expect(popReads()).toEqual(pop); // building alone reads nothing
    await say("SUBSCRIBED");
    await pass(500);
    expect(popReads()).toEqual(plus(pop, 1));
    // late words of the closed channel change nothing
    await say("SUBSCRIBED", first);
    await say("CLOSED", first);
    await pass(10_000);
    expect(worlds()).toHaveLength(2);
    expect(popReads()).toEqual(plus(pop, 1));
    // the new channel delivers: a neighbour's purchase starts no treasury sync, an own one does
    const syncs = settle.mock.calls.length;
    await insert("purchases", purchase("p-nb", NB, 250));
    expect(settle.mock.calls.length).toBe(syncs);
    await insert("purchases", purchase("p-me", ME, 800));
    expect(settle.mock.calls.length).toBe(syncs + 1);
  });

  it("T50 Abbau der Komponente: der Kartenkanal wird entfernt; was er danach meldet, baut nichts neu und liest nichts", async () => {
    const view = await start();
    const ch = world();
    view.unmount();
    expect(ch.removed).toBe(true);
    const pop = popReads(),
      n = be.st.channels.length;
    ch.onStatus?.("CLOSED");
    ch.onStatus?.("SUBSCRIBED");
    await vi.advanceTimersByTimeAsync(5 * MIN);
    expect(be.st.channels.length).toBe(n);
    expect(popReads()).toEqual(pop);
  });

  it("offline bei der Wiederverbindung: die Karte bleibt, wie sie war, und die Ladung wird nachgeholt, sobald das Netz zurück ist", async () => {
    await start();
    const pop = popReads();
    be.st.offline = true;
    await say("CHANNEL_ERROR");
    await say("SUBSCRIBED");
    await pass(1000);
    expect(reads("seeds")).toBe(pop.seeds + 1); // tried once, failed
    await pass(20_000);
    expect(reads("seeds")).toBe(pop.seeds + 1); // not hammered
    be.st.offline = false;
    await pass(40_000);
    expect(popReads()).toEqual({ ...plus(pop, 1), seeds: pop.seeds + 2 }); // the retry read all eight tables
    const quiet = popReads();
    await pass(2 * MIN);
    expect(popReads()).toEqual(quiet);
  });
});

describe("M2 in der echten Komponente: was einen Kassenabgleich auslöst", () => {
  it("T15/T16 fremde Realtime-Zeilen (Kauf, Geschenk zwischen Dritten, Begegnung, Umzug) lösen nichts aus; eigene je genau einen Abgleich", async () => {
    await start();
    const at = new Date(NOW).toISOString();
    let syncs = settle.mock.calls.length;
    await insert("purchases", purchase("p-1", NB, 250));
    await insert("gifts", {
      id: "g-1",
      from_seed: NB,
      to_seed: "village-far",
      kind: "gift",
      amount: 40,
      note: 0,
      created_at: at,
    });
    await insert("encounters", {
      id: "e-1",
      seed_id: NB,
      event: "merchant",
      choice: "inn",
      cost: 15,
      created_at: at,
    });
    await insert("building_moves", {
      id: "m-1",
      seed_id: NB,
      item: "chest2",
      x: 1,
      y: 1,
      cost: 50,
      created_at: at,
    });
    expect(settle.mock.calls.length).toBe(syncs);
    for (const [table, row] of [
      ["purchases", purchase("p-2", ME, 800)],
      [
        "gifts",
        {
          id: "g-2",
          from_seed: NB,
          to_seed: ME,
          kind: "gift",
          amount: 40,
          note: 0,
          created_at: at,
        },
      ], // T17 incoming
      [
        "gifts",
        {
          id: "g-3",
          from_seed: ME,
          to_seed: NB,
          kind: "gift",
          amount: 10,
          note: 0,
          created_at: at,
        },
      ], // T17 outgoing
      [
        "encounters",
        { id: "e-2", seed_id: ME, event: "merchant", choice: "inn", cost: 15, created_at: at },
      ],
    ] as const) {
      await insert(table, row as Record<string, unknown>);
      expect(settle.mock.calls.length, `${table} ${(row as { id: string }).id}`).toBe(++syncs);
    }
    // the same row delivered twice (realtime and the insert's own answer) is one row: no second sync
    await insert("purchases", purchase("p-2", ME, 800));
    expect(settle.mock.calls.length).toBe(syncs);
  });

  it("der Minutentakt des Kassenabgleichs läuft im sichtbaren Tab unverändert weiter", async () => {
    await start();
    const syncs = settle.mock.calls.length;
    for (let i = 0; i < 5; i++) await pass(MIN);
    expect(settle.mock.calls.length).toBe(syncs + 5);
  });
});

describe("M4 in der echten Komponente: Folgeabfragen der Rohstoffübersicht", () => {
  it("T25 fünf Minuten ohne Änderung: fünf Rohstoffabfragen, keine Gemeindebau- und keine Stiftungsabfrage", async () => {
    await start();
    await pass(5000);
    const res = calls("rpc:resource_overview_v2"),
      stift = calls("rpc:stift_overview"),
      stages = reads("civic_stages"),
      quota = reads("civic_quota");
    expect(res).toBeGreaterThanOrEqual(1);
    expect(stift).toBeGreaterThanOrEqual(1); // the overview was read at the start
    for (let i = 0; i < 5; i++) await pass(MIN);
    expect(calls("rpc:resource_overview_v2")).toBe(res + 5);
    expect(calls("rpc:stift_overview")).toBe(stift);
    expect(reads("civic_stages")).toBe(stages);
    expect(reads("civic_quota")).toBe(quota);
  });

  it("T26 ein gebuchter Tag (anderer Bestand, neuer Buchungstag): Gemeindebau und Stiftung lesen je einmal nach", async () => {
    await start();
    await pass(5000);
    const stift = calls("rpc:stift_overview"),
      stages = reads("civic_stages");
    (be.st.rpc["resource_overview_v2"] as { wood: { stock: number }; next: string }).wood.stock =
      64;
    (be.st.rpc["resource_overview_v2"] as { next: string }).next = "2026-12-12T00:00:00+00:00";
    await pass(MIN);
    expect(reads("civic_stages")).toBe(stages + 1);
    expect(calls("rpc:stift_overview")).toBe(stift + 1);
    await pass(MIN);
    expect(reads("civic_stages")).toBe(stages + 1);
    expect(calls("rpc:stift_overview")).toBe(stift + 1);
  });

  it("eine Neuladung der Karte (M3) löst keinen Kassenabgleich aus und liest Rohstoffe, Gemeindebau und Stiftung höchstens je einmal nach", async () => {
    await start();
    await pass(5000);
    const stift = calls("rpc:stift_overview"),
      stages = reads("civic_stages"),
      res = calls("rpc:resource_overview_v2"),
      pop = popReads(),
      syncs = settle.mock.calls.length;
    await say("CHANNEL_ERROR");
    await say("SUBSCRIBED");
    await pass(1000);
    expect(popReads()).toEqual(plus(pop, 1));
    expect(settle.mock.calls.length).toBe(syncs); // M2: same own rows, no sync
    // Known and unchanged (see the last test of this file): these three hooks still depend on the `purchases` array
    // itself, so a reload reads them once. M4 guarantees that it stays at this one round.
    expect(calls("rpc:resource_overview_v2") - res).toBeLessThanOrEqual(1);
    expect(reads("civic_stages") - stages).toBeLessThanOrEqual(1);
    expect(calls("rpc:stift_overview") - stift).toBeLessThanOrEqual(1);
  });
  it("BEKANNT, NICHT TEIL DIESES PAKETS: der Kauf eines anderen Dorfs liest Rohstoffe, Gemeindebau und Stiftung des eigenen Dorfs je einmal neu", async () => {
    // useResources, useCivic and useStiftung depend on the map-wide `purchases` array (Game.tsx), as useTreasurySync did
    // before M2. Their answers stay the same, so nothing fans out further (M4) and no treasury sync follows (M2) — but
    // one round of four small reads per foreign purchase remains. Changing these dependencies was not released with
    // M2–M4; this test states today's behaviour so that the follow-up can be measured against it.
    await start();
    await pass(5000);
    const res = calls("rpc:resource_overview_v2"),
      stift = calls("rpc:stift_overview"),
      stages = reads("civic_stages"),
      quota = reads("civic_quota"),
      syncs = settle.mock.calls.length;
    await insert("purchases", purchase("p-foreign", NB, 250));
    await pass(500);
    expect({
      res: calls("rpc:resource_overview_v2") - res,
      stages: reads("civic_stages") - stages,
      quota: reads("civic_quota") - quota,
      stift: calls("rpc:stift_overview") - stift,
    }).toEqual({ res: 1, stages: 1, quota: 1, stift: 1 });
    expect(settle.mock.calls.length).toBe(syncs); // M2 holds: no treasury sync, no read of the whole map on the server
  });
});

describe("M1 in der echten Komponente: im verborgenen Tab fragt nichts Automatisches", () => {
  /** Everything a tab asks by itself: treasury sync, display reads, time sync, receipt checks, the map. */
  const asked = () => ({
    syncs: settle.mock.calls.length,
    res: calls("rpc:resource_overview_v2"),
    stages: reads("civic_stages"),
    quota: reads("civic_quota"),
    stift: calls("rpc:stift_overview"),
    time: timeSync.mock.calls.length,
    receipts: calls("from:feast_reads"),
    map: popReads().seeds,
  });
  type Asked = ReturnType<typeof asked>;
  const since = (a: Asked): Asked => {
    const b = asked();
    return Object.fromEntries(
      (Object.keys(b) as (keyof Asked)[]).map((k) => [k, b[k] - a[k]]),
    ) as Asked;
  };
  /** A time answer that takes 100 ms, as over a real connection (the wake-up sync is then still in flight). */
  const slowTime = () =>
    timeSync.mockImplementation(
      () =>
        new Promise<{ serverTime: number }>((res) =>
          setTimeout(() => res({ serverTime: Date.now() }), 100),
        ),
    );

  it("Gegenprobe sichtbar: in zehn Minuten zehn Kassenabgleiche, zehn Rohstoffabfragen, zehn Belegprüfungen und ein Zeitabgleich", async () => {
    await start();
    await pass(5000);
    const a = asked();
    for (let i = 0; i < 10; i++) await pass(MIN);
    const d = since(a);
    expect(d.syncs).toBe(10);
    expect(d.res).toBe(10);
    expect(d.time).toBe(1);
    // the economy notice is due for this village and stays open: its receipt is asked for every minute
    expect(d.receipts).toBeGreaterThanOrEqual(10);
    expect({ stages: d.stages, quota: d.quota, stift: d.stift, map: d.map }).toEqual({
      stages: 0,
      quota: 0,
      stift: 0,
      map: 0,
    });
  });

  it("T3 dreißig Minuten verborgen, jede Minute kauft ein Nachbar und zweimal trifft eine eigene Zeile ein: keine einzige Abfrage", async () => {
    await start();
    await pass(5000);
    await hide();
    const a = asked();
    for (let i = 0; i < 30; i++) {
      await insert("purchases", purchase(`p-foreign-${i}`, NB, 100));
      if (i === 7 || i === 19) await insert("purchases", purchase(`p-own-${i}`, ME, 40));
      await pass(MIN);
    }
    expect(since(a)).toEqual({
      syncs: 0,
      res: 0,
      stages: 0,
      quota: 0,
      stift: 0,
      time: 0,
      receipts: 0,
      map: 0,
    });
  });

  it("T5/T10 Rückkehr nach 30 Minuten mit fremden und eigenen Käufen: ein Kassenabgleich, eine Kartenneuladung, kein zweiter Zeitabgleich neben dem des Aufwachens", async () => {
    await start();
    await pass(5000);
    await hide();
    for (let i = 0; i < 5; i++) {
      await insert("purchases", purchase(`p-foreign-${i}`, NB, 100));
      await insert("purchases", purchase(`p-own-${i}`, ME, 40));
      await pass(6 * MIN);
    }
    // the map on the server holds the same rows as realtime delivered
    be.st.tables["purchases"] = [
      ...be.st.tables["purchases"]!,
      ...Array.from({ length: 5 }, (_, i) => purchase(`p-foreign-${i}`, NB, 100)),
      ...Array.from({ length: 5 }, (_, i) => purchase(`p-own-${i}`, ME, 40)),
    ];
    slowTime();
    const a = asked();
    await show();
    await pass(5000);
    const d = since(a);
    // ONE sync: the five own rows of the absence and the minute that passed make one run, and the reload that follows
    // shows the same own rows (M2)
    expect(d.syncs).toBe(1);
    expect(d.map).toBe(1);
    // the wake-up's own time sync and its refinement 2.5 s later (wireWake, as before); the poll's call found the
    // wake-up sync in flight and was dropped
    expect(d.time).toBe(2);
    expect(d.receipts).toBeGreaterThanOrEqual(1);
    // Known and unchanged (separate follow-up, see "BEKANNT" above): the three display hooks depend on the map-wide
    // purchase list, so they read once for what changed while hidden and once more after the reload replaced the list
    expect(d.res).toBeLessThanOrEqual(2);
    expect(d.res).toBeGreaterThanOrEqual(1);
    expect(d.stages).toBeLessThanOrEqual(2);
    expect(d.quota).toBeLessThanOrEqual(2);
    expect(d.stift).toBeLessThanOrEqual(2);
    // and then the minute tick again
    const b = asked();
    for (let i = 0; i < 3; i++) await pass(MIN);
    expect(since(b).syncs).toBe(3);
    expect(since(b).res).toBe(3);
  });

  it("T7 visibilitychange, pageshow aus dem bfcache, focus und Realtime-Wiederbeitritt im selben Augenblick – in jeder Reihenfolge ein Kassenabgleich und eine Kartenneuladung", async () => {
    await start();
    await pass(5000);
    type Step = () => void;
    const vis: Step = () => document.dispatchEvent(new Event("visibilitychange")),
      bf: Step = () =>
        window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true })),
      focus: Step = () => window.dispatchEvent(new Event("focus")),
      rejoin: Step = () => world().onStatus?.("SUBSCRIBED");
    const orders: Step[][] = [
      [vis, bf, focus, rejoin],
      [rejoin, focus, bf, vis],
      [focus, vis, rejoin, bf],
      [bf, rejoin, vis, focus],
    ];
    for (const order of orders) {
      await hide();
      await pass(5 * MIN);
      slowTime();
      const a = asked();
      visibility = "visible";
      await act(async () => {
        for (const step of order) step();
        await vi.advanceTimersByTimeAsync(50);
      });
      await pass(5000);
      const d = since(a);
      expect(d.syncs).toBe(1);
      expect(d.map).toBe(1);
      expect(d.res).toBeLessThanOrEqual(2);
    }
  });

  it("T6 Rechner-Schlaf bei sichtbarem Tab (die Uhr springt acht Stunden): ein Kassenabgleich und eine Kartenneuladung – nicht 480", async () => {
    await start();
    await pass(5000);
    const a = asked();
    vi.setSystemTime(Date.now() + 8 * 60 * MIN);
    await pass(MIN);
    const d = since(a);
    expect(d.syncs).toBe(1);
    expect(d.map).toBe(1);
    expect(d.res).toBeLessThanOrEqual(2);
  });

  it("Entscheidung 4: im Hintergrund geöffnet – die Karte lädt, aber Kasse, Rohstoffe, Zeit und Belege fragen erst beim ersten Sichtbarwerden", async () => {
    visibility = "hidden";
    render(<Game serverTime={NOW} />);
    await pass(4000);
    await say("SUBSCRIBED");
    for (let i = 0; i < 10; i++) await pass(MIN);
    const a = asked();
    expect({
      syncs: a.syncs,
      res: a.res,
      stages: a.stages,
      quota: a.quota,
      stift: a.stift,
      time: a.time,
      receipts: a.receipts,
    }).toEqual({
      syncs: 0,
      res: 0,
      stages: 0,
      quota: 0,
      stift: 0,
      time: 0,
      receipts: 0,
    });
    expect(a.map).toBeGreaterThanOrEqual(1); // the page view's own map load is not a poll
    await show();
    await pass(5000);
    const d = since(a);
    expect(d.syncs).toBe(1);
    expect(d.res).toBeGreaterThanOrEqual(1);
    expect(d.time).toBeGreaterThanOrEqual(1);
  });
});

describe("FT5-3: der Marktverkauf liegt oben in „Heute“, in beiden Oberflächen", () => {
  const sale = { id: "c1", seed_id: ME, day: "2026-12-10", reward: 6, created_at: new Date(NOW).toISOString() };
  // jsdom reports English as the browser's language
  const click = (el: Element | null | undefined) =>
    act(async () => {
      expect(el).toBeTruthy();
      (el as HTMLElement).click();
      await vi.advanceTimersByTimeAsync(200);
    });
  const named = (root: ParentNode, text: string) =>
    [...root.querySelectorAll("button")].find((b) => b.textContent?.trim() === text);
  const card = () => document.querySelector('[data-testid="market-card"]');

  /** Sells once through the card: one server call that names only the village, then the button is locked for the day. */
  const sell = async () => {
    market.mockResolvedValue({ ok: true, row: sale });
    const c = card()!;
    expect(c.parentElement!.firstElementChild).toBe(c); // the first card
    const b = c.querySelector("button")!;
    expect(b.disabled).toBe(false);
    await click(b);
    expect(market.mock.calls).toEqual([[{ data: { seed: ME } }]]);
    expect(card()!.querySelector("button")!.disabled).toBe(true);
  };

  it("neue Oberfläche: Dorf › Lage ohne Vorratskammer, mit Hinweis unter den Balken; ein Tipp auf Heute führt zum Verkauf", async () => {
    await start();
    await click(document.querySelector(".u-nav button"));
    expect(document.body.textContent).toContain(UI2.en.attrNote);
    expect(document.body.textContent).not.toContain("Larder");
    await click(named(document, UI2.en.today));
    await sell();
  });

  it("alte Oberfläche: ein Tipp auf die Balken, schmal wie breit, führt zum Verkauf", async () => {
    writeUi2(false);
    await start();
    const bars = [...document.querySelectorAll(`button[title="${UI2.en.attrNote}"]`)];
    expect(bars).toHaveLength(2);
    await click(bars[1]);
    expect(card()).toBeTruthy();
    await click(bars[0]);
    await sell();
  });

  it("lehnt der Server ab, weil heute schon verkauft wurde, wird nichts gutgeschrieben", async () => {
    await start();
    await click(document.querySelector(".u-nav button"));
    await click(named(document, UI2.en.today));
    market.mockResolvedValue({ ok: false, code: "today" });
    await click(card()!.querySelector("button"));
    expect(market).toHaveBeenCalledTimes(1);
    expect(card()!.querySelector("button")!.disabled).toBe(false);
    expect(document.body.textContent).toContain(DICT.en.goods.marketDone);
  });
});
