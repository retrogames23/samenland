// @vitest-environment jsdom
// M4 (Kassenabgleich-Paket): Rohstoff-, Gemeindebau- und Stiftungsabfragen.
//  - eine unveränderte Antwort behält ihr Objekt, also fragt nichts Nachgelagertes erneut (T25–T28);
//  - nur die zuletzt gestartete Antwort gilt, Rohstoff- und Stiftungsabfragen laufen nie nebeneinander (T29, T30, T41);
//  - die Stiftungskarte liest beim Öffnen, bei der Rückkehr des Tabs und am nächsten bekannten Zeitpunkt (T31, T39–T46).
// Die Hooks laufen hier echt, zusammengesteckt wie in Game.tsx; ersetzt ist nur die Datenbank (supabase.rpc / .from).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { Seed } from "@/game/world";
import type { CivicRow } from "@/game/civic";

/** The database the three hooks talk to: answers are taken when a request STARTS and can be held back by name. */
const db = vi.hoisted(() => {
  type Waiter = { name: string; release: () => void };
  const s = {
    calls: [] as string[],
    open: {} as Record<string, number>,
    most: {} as Record<string, number>,
    held: new Set<string>(),
    waiting: [] as Waiter[],
    resources: null as unknown,
    stift: null as unknown,
    stages: [] as unknown[],
    quota: [] as unknown[],
    fail: new Set<string>(),
  };
  const answer = (name: string, value: unknown) => {
    s.calls.push(name);
    s.open[name] = (s.open[name] ?? 0) + 1;
    s.most[name] = Math.max(s.most[name] ?? 0, s.open[name]!);
    const body = s.fail.has(name)
      ? { data: null, error: { message: "offline" } }
      : { data: value, error: null };
    const done = () => {
      s.open[name] = s.open[name]! - 1;
      return body;
    };
    if (!s.held.has(name)) return Promise.resolve().then(done);
    return new Promise((res) => s.waiting.push({ name, release: () => res(done()) }));
  };
  const copy = <T,>(v: T): T => (v == null ? v : (JSON.parse(JSON.stringify(v)) as T));
  return {
    s,
    rpc: (fn: string) =>
      answer(
        fn,
        copy(
          fn === "resource_overview_v2" ? s.resources : fn === "stift_overview" ? s.stift : null,
        ),
      ),
    from: (table: string) => ({
      select: () => ({
        eq: () => answer(table, copy(table === "civic_stages" ? s.stages : s.quota)),
      }),
    }),
    count: (name: string) => s.calls.filter((c) => c === name).length,
    /** Lets the oldest (or the n-th) held answer of `name` through. */
    release: (name: string, n = 0) => {
      const mine = s.waiting.filter((w) => w.name === name);
      const w = mine[n];
      if (!w) throw new Error(`no held answer for ${name}`);
      s.waiting.splice(s.waiting.indexOf(w), 1);
      w.release();
    },
    heldCount: (name: string) => s.waiting.filter((w) => w.name === name).length,
    reset: () => {
      s.calls = [];
      s.open = {};
      s.most = {};
      s.held.clear();
      s.waiting = [];
      s.fail.clear();
      s.resources = null;
      s.stift = null;
      s.stages = [];
      s.quota = [];
    },
  };
});
const certify = vi.hoisted(() => vi.fn(async () => ({})));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: db.rpc, from: db.from } }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@/lib/resources.functions", () => ({ certifyMySite: certify }));
vi.mock("@/lib/fresh-auth", () => ({
  fresh: <A extends unknown[], R>(f: (...a: A) => Promise<R>) => f,
}));
// both switches lie in the past for every map: the hooks ask from the first moment, whatever today's date is
vi.mock("@/game/resources", async (orig) => ({
  ...(await orig<typeof import("@/game/resources")>()),
  resourcesSince: () => 0,
}));
vi.mock("@/game/stiftung", async (orig) => ({
  ...(await orig<typeof import("@/game/stiftung")>()),
  stiftSince: () => 0,
}));

const { useResources } = await import("./useResources");
const { useCivic, civicOrder, keepCivicRows } = await import("./useCivic");
const { useStiftung, stiftDueAt, STIFT_STALE_MS, STIFT_DUE_MARGIN_MS, STIFT_DUE_MAX_WAIT_MS } =
  await import("./useStiftung");
type StiftBauView = import("./useStiftung").StiftBauView;
type StiftOverview = import("./useStiftung").StiftOverview;

const A = { id: "village-a", user_id: "user-1", realm: "europe" } as Seed;
const B = { id: "village-b", user_id: "user-1", realm: "europe" } as Seed;
const T0 = Date.parse("2026-12-10T10:00:00Z");
const iso = (ms: number) => new Date(ms).toISOString();
const MIN = 60_000,
  DAY = 86_400_000;

const resources = (
  o: { wood?: number; stone?: number; next?: string; site?: string | null; pending?: boolean } = {},
) => ({
  active: true,
  from: "2026-12-04T00:00:00+00:00",
  next: o.next ?? "2026-12-11T00:00:00+00:00",
  site: o.site === undefined ? "grain" : o.site,
  pending: o.pending ?? false,
  wood: { stock: o.wood ?? 60, rate: 4, cap: 200 },
  stone: { stock: o.stone ?? 30, rate: 1.5, cap: 200 },
  ankauf: { since: "2026-12-04T00:00:00+00:00", wood: 2, stone: 3, last: null },
});
const stage = (item: string, o: Partial<CivicRow> = {}): CivicRow => ({
  item: item as CivicRow["item"],
  price: 400,
  budget: 100,
  need_wood: 60,
  need_stone: 40,
  wood_got: 20,
  stone_got: 10,
  kontor_spent: 0,
  opened_at: "2026-12-05T08:00:00+00:00",
  funded_at: null,
  material_at: null,
  done_at: null,
  ...o,
});
type Bau = {
  until?: string | null;
  lock?: StiftBauView["lock"];
  lock_from?: string | null;
  endowed?: boolean;
};
const bau = (o: Bau = {}): StiftBauView => ({
  built: true,
  until: o.until ?? null,
  endowed: o.endowed ?? false,
  lock: o.lock ?? null,
  lock_from: o.lock_from ?? null,
  stage: null,
  plan: null,
});
/** stift_overview as the database builds it: `now` is the database clock of the answer. */
const overview = (now: number, o: { spital?: Bau; waage?: Bau } = {}): StiftOverview => ({
  active: true,
  from: "2026-12-04T00:00:00+00:00",
  now: iso(now),
  tax: 40,
  price: 160,
  vorrang: null,
  quota: { wood: 4, stone: 3 },
  reserved: { wood: 0, stone: 0 },
  free: { wood: 4, stone: 3 },
  stock: { wood: 60, stone: 30 },
  spital: bau(o.spital),
  waage: bau(o.waage),
});

let visibility: DocumentVisibilityState = "visible";
const setVisible = async (v: boolean) => {
  visibility = v ? "visible" : "hidden";
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    await settle();
  });
};
/** Lets every answer that is not held arrive and every state update run. */
const settle = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
  await vi.advanceTimersByTimeAsync(0);
  for (let i = 0; i < 12; i++) await Promise.resolve();
};
const flush = () => act(settle);
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
    await settle();
  });
/** n minutes, each rendered on its own as in the browser (one act would batch all ticks into a single render). */
const minutes = async (n: number) => {
  for (let i = 0; i < n; i++) await pass(MIN);
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  visibility = "visible";
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
  db.reset();
  certify.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useResources: unveränderte Antwort, eine Abfrage zur Zeit", () => {
  it("T25 die gleiche Antwort behält dasselbe Objekt – auch über mehrere Minutentakte und bei anderer Schlüsselreihenfolge", async () => {
    db.s.resources = resources();
    const { result } = renderHook(() => useResources(A, "user-1", []));
    await flush();
    const first = result.current.res;
    expect(first).toMatchObject({ active: true, wood: { stock: 60 } });
    await minutes(3);
    expect(db.count("resource_overview_v2")).toBe(4); // the read itself still happens every minute while the tab is visible
    expect(result.current.res).toBe(first);
    const r = resources(); // same content, keys in another order
    db.s.resources = {
      ankauf: r.ankauf,
      stone: { cap: 200, stock: 30, rate: 1.5 },
      wood: r.wood,
      pending: false,
      site: "grain",
      next: r.next,
      from: r.from,
      active: true,
    };
    await pass(MIN);
    expect(result.current.res).toBe(first);
  });

  it("T26 eine echte Änderung kommt an: anderer Bestand, neuer Buchungstag, «pending», Standort – jeweils ein neues Objekt", async () => {
    db.s.resources = resources();
    const { result } = renderHook(() => useResources(A, "user-1", []));
    await flush();
    let last = result.current.res;
    for (const next of [
      resources({ wood: 64 }),
      resources({ wood: 64, next: "2026-12-12T00:00:00+00:00" }),
      resources({ wood: 64, next: "2026-12-12T00:00:00+00:00", pending: true }),
      resources({ wood: 64, next: "2026-12-12T00:00:00+00:00", pending: true, site: "gateway" }),
    ]) {
      db.s.resources = next;
      await pass(MIN);
      expect(result.current.res).not.toBe(last);
      expect(result.current.res).toEqual(next);
      last = result.current.res;
    }
  });

  it("T30 gleichzeitige Aufrufe: nie zwei Abfragen nebeneinander, genau eine Folgeabfrage, und jeder Wartende bekommt den Stand nach seinem Aufruf", async () => {
    db.s.resources = resources({ wood: 60 });
    const { result } = renderHook(() => useResources(A, "user-1", []));
    await flush();
    db.s.held.add("resource_overview_v2");
    let a!: Promise<unknown>, b!: Promise<unknown>, c!: Promise<unknown>;
    act(() => {
      a = result.current.refreshResources();
    });
    db.s.resources = resources({ wood: 75 }); // booked while the first read is on its way
    act(() => {
      b = result.current.refreshResources();
      c = result.current.refreshResources();
    });
    expect(db.heldCount("resource_overview_v2")).toBe(1);
    await act(async () => {
      db.release("resource_overview_v2");
      await settle();
    });
    expect(db.heldCount("resource_overview_v2")).toBe(1); // the one follow-up, started after the first answer
    await act(async () => {
      db.release("resource_overview_v2");
      await settle();
    });
    expect(await a).toMatchObject({ wood: { stock: 60 } });
    expect(await b).toMatchObject({ wood: { stock: 75 } });
    expect(await c).toMatchObject({ wood: { stock: 75 } });
    expect(db.count("resource_overview_v2")).toBe(3); // start + first + follow-up
    expect(db.s.most["resource_overview_v2"]).toBe(1);
    expect(result.current.res).toMatchObject({ wood: { stock: 75 } });
  });

  it("T29 eine ältere Antwort kann eine neuere nicht überschreiben: die zweite Abfrage beginnt erst, wenn die erste beantwortet ist", async () => {
    db.s.resources = resources({ wood: 60 });
    const { result } = renderHook(() => useResources(A, "user-1", []));
    await flush();
    db.s.held.add("resource_overview_v2");
    act(() => {
      void result.current.refreshResources();
    });
    db.s.resources = resources({ wood: 90 });
    act(() => {
      void result.current.refreshResources();
    });
    expect(db.heldCount("resource_overview_v2")).toBe(1); // the newer request has not even started: nothing can overtake
    await act(async () => {
      db.release("resource_overview_v2");
      await settle();
    });
    expect(result.current.res).toMatchObject({ wood: { stock: 60 } });
    await act(async () => {
      db.release("resource_overview_v2");
      await settle();
    });
    expect(result.current.res).toMatchObject({ wood: { stock: 90 } });
  });

  it("der Minutentakt teilt eine laufende Abfrage statt eine weitere zu stellen", async () => {
    db.s.resources = resources();
    renderHook(() => useResources(A, "user-1", []));
    await flush();
    db.s.held.add("resource_overview_v2");
    await pass(3 * MIN); // three ticks while the first answer is still out
    expect(db.count("resource_overview_v2")).toBe(2);
    expect(db.heldCount("resource_overview_v2")).toBe(1);
  });

  it("M1: im verborgenen Tab ruht der Minutentakt; bei der Rückkehr folgt genau eine Abfrage, danach wieder eine je Minute", async () => {
    db.s.resources = resources();
    renderHook(() => useResources(A, "user-1", []));
    await flush();
    expect(db.count("resource_overview_v2")).toBe(1);
    await setVisible(false);
    await minutes(5);
    expect(db.count("resource_overview_v2")).toBe(1);
    await setVisible(true);
    expect(db.count("resource_overview_v2")).toBe(2);
    await minutes(3);
    expect(db.count("resource_overview_v2")).toBe(5);
  });

  it("eine Antwort für ein Dorf, das nicht mehr das eigene ist, wird verworfen", async () => {
    db.s.resources = resources({ wood: 11 });
    db.s.held.add("resource_overview_v2");
    const { result, rerender } = renderHook(
      ({ my }: { my: Seed }) => useResources(my, "user-1", []),
      { initialProps: { my: A } },
    );
    await flush();
    db.s.resources = resources({ wood: 22 });
    rerender({ my: B });
    await flush();
    await act(async () => {
      db.release("resource_overview_v2");
      await settle();
    }); // A's answer arrives after the switch
    expect(result.current.res).toBeNull();
    await act(async () => {
      db.release("resource_overview_v2");
      await settle();
    });
    expect(result.current.res).toMatchObject({ wood: { stock: 22 } });
  });

  it("ohne Standort: ein Zertifikat, danach eine zweite Abfrage in derselben Runde – ohne dass die Runde auf sich selbst wartet", async () => {
    db.s.resources = resources({ site: null });
    certify.mockImplementationOnce(async () => {
      db.s.resources = resources({ site: "workshop" });
      return {};
    });
    const { result } = renderHook(() => useResources(A, "user-1", []));
    await flush();
    expect(certify).toHaveBeenCalledTimes(1);
    expect(db.count("resource_overview_v2")).toBe(2);
    expect(result.current.res).toMatchObject({ site: "workshop" });
    await minutes(2);
    expect(certify).toHaveBeenCalledTimes(1); // asked once per village
  });

  it("ein Lesefehler leert die Anzeige wie bisher; die nächste gute Antwort füllt sie wieder", async () => {
    db.s.resources = resources();
    const { result } = renderHook(() => useResources(A, "user-1", []));
    await flush();
    db.s.fail.add("resource_overview_v2");
    await pass(MIN);
    expect(result.current.res).toBeNull();
    db.s.fail.clear();
    await pass(MIN);
    expect(result.current.res).toMatchObject({ active: true });
  });
});

describe("useCivic: unveränderte Antwort, nur die zuletzt gestartete Anfrage", () => {
  it("civicOrder / keepCivicRows: gleiche Zeilen in anderer Reihenfolge sind derselbe Stand, jede geänderte Zahl ein neuer", () => {
    const a = stage("spital1"),
      b = stage("waage1", { opened_at: "2026-12-06T08:00:00+00:00" });
    expect(civicOrder([b, a]).map((r) => r.item)).toEqual(["spital1", "waage1"]);
    const prev = [a, b];
    expect(keepCivicRows(prev, [{ ...b }, { ...a }])).toBe(prev);
    const moved = [a, { ...b, wood_got: 21 }];
    expect(keepCivicRows(prev, moved)).toBe(moved);
    const fewer = [a];
    expect(keepCivicRows(prev, fewer)).toBe(fewer);
    const none: CivicRow[] = [];
    expect(keepCivicRows(none, [])).toBe(none);
  });

  it("T27 gleiche Zeilen in anderer Reihenfolge und gleiches Kontingent: Array und Kontingent bleiben dieselben Objekte", async () => {
    db.s.stages = [stage("spital1"), stage("waage1")];
    db.s.quota = [{ wood: 4, stone: 3 }];
    const { result } = renderHook(() => useCivic(A, "user-1", []));
    await flush();
    const rows = result.current.civic,
      quota = result.current.quota;
    expect(rows.map((r) => r.item)).toEqual(["spital1", "waage1"]);
    db.s.stages = [stage("waage1"), stage("spital1")];
    await act(async () => {
      await result.current.refreshCivic();
    });
    expect(result.current.civic).toBe(rows);
    expect(result.current.quota).toBe(quota);
  });

  it("T28 eine geänderte Stufe (Material, Finanzierung, Fertigstellung, neue Stufe) und ein geändertes Kontingent kommen an", async () => {
    db.s.stages = [stage("spital1")];
    db.s.quota = [{ wood: 4, stone: 3 }];
    const { result } = renderHook(() => useCivic(A, "user-1", []));
    await flush();
    let rows = result.current.civic;
    for (const next of [
      [stage("spital1", { wood_got: 24 })],
      [stage("spital1", { wood_got: 24, funded_at: "2026-12-10T09:00:00+00:00" })],
      [
        stage("spital1", {
          wood_got: 60,
          stone_got: 40,
          funded_at: "2026-12-10T09:00:00+00:00",
          material_at: "2026-12-10T09:30:00+00:00",
          done_at: "2026-12-20T09:30:00+00:00",
        }),
      ],
      [
        stage("spital1", {
          wood_got: 60,
          stone_got: 40,
          funded_at: "2026-12-10T09:00:00+00:00",
          material_at: "2026-12-10T09:30:00+00:00",
          done_at: "2026-12-20T09:30:00+00:00",
        }),
        stage("waage1"),
      ],
    ]) {
      db.s.stages = next;
      await act(async () => {
        await result.current.refreshCivic();
      });
      expect(result.current.civic).not.toBe(rows);
      expect(result.current.civic).toEqual(next);
      rows = result.current.civic;
    }
    const quota = result.current.quota;
    db.s.quota = [{ wood: 1, stone: 3 }];
    await act(async () => {
      await result.current.refreshCivic();
    });
    expect(result.current.quota).not.toBe(quota);
    expect(result.current.quota).toEqual({ wood: 1, stone: 3 });
    expect(result.current.civic).toBe(rows); // the rows did not change with the quota
  });

  it("T29 eine ältere, langsamere Antwort überschreibt den neueren Stand nicht", async () => {
    db.s.stages = [stage("spital1", { wood_got: 20 })];
    db.s.quota = [{ wood: 4, stone: 3 }];
    const { result } = renderHook(() => useCivic(A, "user-1", []));
    await flush();
    db.s.held.add("civic_stages");
    db.s.held.add("civic_quota");
    act(() => {
      void result.current.refreshCivic();
    }); // request 1 reads «20»
    db.s.stages = [stage("spital1", { wood_got: 44 })];
    db.s.quota = [{ wood: 0, stone: 3 }];
    act(() => {
      void result.current.refreshCivic();
    }); // request 2 reads «44»
    await act(async () => {
      db.release("civic_stages", 1);
      db.release("civic_quota", 1);
      await settle();
    }); // the newer answer first
    expect(result.current.civic[0]!.wood_got).toBe(44);
    expect(result.current.quota).toEqual({ wood: 0, stone: 3 });
    await act(async () => {
      db.release("civic_stages", 0);
      db.release("civic_quota", 0);
      await settle();
    }); // the older one late
    expect(result.current.civic[0]!.wood_got).toBe(44);
    expect(result.current.quota).toEqual({ wood: 0, stone: 3 });
  });

  it("kein Bau: wiederholte leere Antworten behalten dasselbe leere Array; ein Lesefehler leert wie bisher", async () => {
    const { result } = renderHook(() => useCivic(A, "user-1", []));
    await flush();
    const empty = result.current.civic;
    await act(async () => {
      await result.current.refreshCivic();
    });
    expect(result.current.civic).toBe(empty);
    db.s.stages = [stage("spital1")];
    await act(async () => {
      await result.current.refreshCivic();
    });
    expect(result.current.civic).toHaveLength(1);
    db.s.fail.add("civic_stages");
    await act(async () => {
      await result.current.refreshCivic();
    });
    expect(result.current.civic).toEqual([]);
  });

  it("eine Antwort für ein Dorf, das nicht mehr das eigene ist, wird verworfen", async () => {
    db.s.stages = [stage("spital1")];
    db.s.held.add("civic_stages");
    db.s.held.add("civic_quota");
    const { result, rerender } = renderHook(({ my }: { my: Seed }) => useCivic(my, "user-1", []), {
      initialProps: { my: A },
    });
    await flush();
    db.s.stages = [];
    rerender({ my: B });
    await flush();
    await act(async () => {
      db.release("civic_stages", 0);
      db.release("civic_quota", 0);
      await settle();
    });
    expect(result.current.civic).toEqual([]);
  });
});

describe("stiftDueAt: der nächste Zeitpunkt, an dem sich die Karte allein durch Zeitablauf ändert", () => {
  it("der früheste künftige Zeitpunkt aus until und lock_from beider Bauten, gemessen an «now» der Antwort", () => {
    const o = overview(T0, {
      spital: { until: iso(T0 + 9 * DAY), lock: "pause", lock_from: iso(T0 + 2 * DAY) },
      waage: { until: iso(T0 + 3 * DAY) },
    });
    expect(stiftDueAt(o)).toBe(T0 + 2 * DAY);
  });
  it("T44 vergangene und gleichzeitige Zeitpunkte zählen nicht – ein erreichtes Fristende ist nicht mehr fällig", () => {
    expect(
      stiftDueAt(overview(T0, { spital: { until: iso(T0 - 1) }, waage: { lock_from: iso(T0) } })),
    ).toBeNull();
    expect(
      stiftDueAt(overview(T0, { spital: { until: iso(T0 - DAY), lock_from: iso(T0 + 5 * MIN) } })),
    ).toBe(T0 + 5 * MIN);
  });
  it("ohne «now», inaktiv, leer oder mit unlesbarem Datum: kein Zeitpunkt", () => {
    expect(stiftDueAt(null)).toBeNull();
    expect(stiftDueAt({ active: false, from: iso(T0 + DAY) })).toBeNull();
    const o = overview(T0, { spital: { until: iso(T0 + DAY) } });
    const { now: _now, ...withoutNow } = o;
    expect(stiftDueAt(withoutNow)).toBeNull();
    expect(stiftDueAt({ ...o, now: "kaputt" })).toBeNull();
    expect(stiftDueAt(overview(T0, { spital: { until: "kaputt" } }))).toBeNull();
  });
});

describe("useStiftung: Karte öffnen, Tab kehrt zurück, Fristende", () => {
  type P = { my: Seed; open: boolean; deps: unknown[] };
  const mount = (p: Partial<P> = {}) =>
    renderHook(({ my, open, deps }: P) => useStiftung(my, "user-1", deps, open), {
      initialProps: { my: A, open: false, deps: [], ...p },
    });
  const reads = () => db.count("stift_overview");

  it("T31 die Karte öffnen liest die Übersicht neu; schließen und erneut öffnen liest wieder", async () => {
    db.s.stift = overview(T0);
    const h = mount();
    await flush();
    expect(reads()).toBe(1);
    h.rerender({ my: A, open: true, deps: [] });
    await flush();
    expect(reads()).toBe(2);
    h.rerender({ my: A, open: true, deps: [] });
    await flush(); // a plain re-render of the open card reads nothing
    expect(reads()).toBe(2);
    h.rerender({ my: A, open: false, deps: [] });
    await flush();
    h.rerender({ my: A, open: true, deps: [] });
    await flush();
    expect(reads()).toBe(3);
  });

  it("erster Aufbau mit schon offener Karte: Datenanlass und Kartenöffnung teilen sich eine Abfrage", async () => {
    db.s.stift = overview(T0);
    mount({ open: true });
    await flush();
    expect(reads()).toBe(1);
  });

  it("T39 Kartenöffnung und Sichtbarwerden im selben Augenblick: eine Abfrage", async () => {
    db.s.stift = overview(T0);
    const h = mount();
    await flush();
    await setVisible(false);
    await pass(10 * MIN);
    const before = reads();
    visibility = "visible";
    await act(async () => {
      h.rerender({ my: A, open: true, deps: [] });
      document.dispatchEvent(new Event("visibilitychange"));
      await settle();
    });
    expect(reads()).toBe(before + 1);
    expect(db.s.most["stift_overview"]).toBe(1);
  });

  it("T45 Rückkehr des Tabs: offene Karte und Antwort älter als 60 s → eine Abfrage; jünger → keine; geschlossene Karte → keine, erst das Öffnen liest", async () => {
    db.s.stift = overview(T0);
    const h = mount({ open: true });
    await flush();
    expect(reads()).toBe(1);
    await setVisible(false);
    await pass(20_000);
    await setVisible(true);
    expect(reads()).toBe(1); // 20 s: fresh enough
    await setVisible(false);
    await pass(STIFT_STALE_MS + 1);
    await setVisible(true);
    expect(reads()).toBe(2); // older than 60 s, although no resource answer changed
    h.rerender({ my: A, open: false, deps: [] });
    await flush();
    await setVisible(false);
    await pass(5 * MIN);
    await setVisible(true);
    expect(reads()).toBe(2); // card closed: nothing
    h.rerender({ my: A, open: true, deps: [] });
    await flush();
    expect(reads()).toBe(3); // the opening fetches the current state
  });

  it("T31 Fristende: am Ende der Sperre wird einmal gelesen und die Karte zeigt die aufgehobene Sperre", async () => {
    db.s.stift = overview(T0, { spital: { lock: "pause", lock_from: iso(T0 + 10 * MIN) } });
    const h = mount({ open: true });
    await flush();
    expect(h.result.current.stift?.spital?.lock).toBe("pause");
    expect(vi.getTimerCount()).toBe(1);
    await pass(10 * MIN - 1000);
    expect(reads()).toBe(1); // not before the instant
    db.s.stift = overview(T0 + 10 * MIN + STIFT_DUE_MARGIN_MS, {
      spital: { lock: null, lock_from: null },
    });
    await pass(1000 + STIFT_DUE_MARGIN_MS);
    expect(reads()).toBe(2);
    expect(h.result.current.stift?.spital?.lock).toBeNull(); // what the player sees: the stage can be opened again
    expect(vi.getTimerCount()).toBe(0); // nothing further is due
    await pass(DAY);
    expect(reads()).toBe(2); // the reached instant is handled once
  });

  it("zwei Zeitpunkte: der frühere zuerst, danach der spätere – je genau eine Abfrage", async () => {
    db.s.stift = overview(T0, {
      spital: { lock: "pause", lock_from: iso(T0 + 5 * MIN) },
      waage: { endowed: true, until: iso(T0 + 30 * MIN) },
    });
    const h = mount({ open: true });
    await flush();
    db.s.stift = overview(T0 + 5 * MIN + 1000, {
      waage: { endowed: true, until: iso(T0 + 30 * MIN) },
    });
    await pass(5 * MIN + STIFT_DUE_MARGIN_MS);
    expect(reads()).toBe(2);
    db.s.stift = overview(T0 + 30 * MIN + 1000, {
      waage: { endowed: false, until: iso(T0 + 30 * MIN) },
    });
    await pass(25 * MIN);
    expect(reads()).toBe(3);
    expect(h.result.current.stift?.waage?.endowed).toBe(false);
    await pass(DAY);
    expect(reads()).toBe(3);
  });

  it("T43 mehrfaches Rendern mit gleichem Fristende: ein Timer, ein Aufruf", async () => {
    db.s.stift = overview(T0, { spital: { lock: "pause", lock_from: iso(T0 + 10 * MIN) } });
    const h = mount({ open: true });
    await flush();
    for (let i = 0; i < 25; i++) h.rerender({ my: A, open: true, deps: [] });
    await flush();
    expect(vi.getTimerCount()).toBe(1);
    db.s.stift = overview(T0 + 10 * MIN + 1000);
    await pass(10 * MIN + STIFT_DUE_MARGIN_MS);
    expect(reads()).toBe(2);
  });

  it("T44 liegt das Fristende schon in der Vergangenheit, entsteht kein Timer", async () => {
    db.s.stift = overview(T0, {
      spital: { until: iso(T0 - MIN) },
      waage: { lock_from: iso(T0 - DAY) },
    });
    mount({ open: true });
    await flush();
    expect(vi.getTimerCount()).toBe(0);
    await pass(DAY);
    expect(reads()).toBe(1);
  });

  it("T42 der Timer verschwindet beim Schließen der Karte, beim Verbergen des Tabs, beim Dorfwechsel und beim Abbau – kein später Aufruf", async () => {
    const due = () => overview(T0, { spital: { lock: "pause", lock_from: iso(T0 + 10 * MIN) } });
    // closing the card
    db.s.stift = due();
    let h = mount({ open: true });
    await flush();
    expect(vi.getTimerCount()).toBe(1);
    h.rerender({ my: A, open: false, deps: [] });
    await flush();
    expect(vi.getTimerCount()).toBe(0);
    let n = reads();
    await pass(20 * MIN);
    expect(reads()).toBe(n);
    h.unmount();
    // hiding the tab
    db.reset();
    db.s.stift = due();
    vi.setSystemTime(T0);
    h = mount({ open: true });
    await flush();
    await setVisible(false);
    expect(vi.getTimerCount()).toBe(0);
    n = reads();
    await pass(20 * MIN);
    expect(reads()).toBe(n);
    h.unmount();
    visibility = "visible";
    // another village: the old village's instant is gone, the new village has none
    db.reset();
    db.s.stift = due();
    h = mount({ open: true });
    await flush();
    db.s.stift = overview(T0);
    h.rerender({ my: B, open: true, deps: [] });
    await flush();
    expect(vi.getTimerCount()).toBe(0);
    n = reads();
    await pass(20 * MIN);
    expect(reads()).toBe(n);
    h.unmount();
    // unmount
    db.reset();
    db.s.stift = due();
    h = mount({ open: true });
    await flush();
    expect(vi.getTimerCount()).toBe(1);
    h.unmount();
    expect(vi.getTimerCount()).toBe(0);
    n = reads();
    await pass(20 * MIN);
    expect(reads()).toBe(n);
  });

  it("ohne offene Karte gibt es keinen Timer; nach dem Fristende holt die nächste Öffnung den Stand", async () => {
    db.s.stift = overview(T0, { spital: { lock: "pause", lock_from: iso(T0 + 10 * MIN) } });
    const h = mount({ open: false });
    await flush();
    expect(vi.getTimerCount()).toBe(0);
    await pass(30 * MIN);
    expect(reads()).toBe(1);
    db.s.stift = overview(T0 + 30 * MIN);
    h.rerender({ my: A, open: true, deps: [] });
    await flush();
    expect(reads()).toBe(2);
    expect(h.result.current.stift?.spital?.lock).toBeNull();
  });

  it("T46 die Frist richtet sich nach «now» der Antwort: eine falsch gestellte und eine während des Wartens verstellte Browseruhr verschieben nichts", async () => {
    vi.setSystemTime(Date.parse("2031-03-01T00:00:00Z")); // the browser clock is years off
    db.s.stift = overview(T0, { spital: { lock: "pause", lock_from: iso(T0 + 10 * MIN) } });
    mount({ open: true });
    await flush();
    expect(vi.getTimerCount()).toBe(1);
    await pass(5 * MIN);
    vi.setSystemTime(Date.parse("2020-01-01T00:00:00Z")); // …and is changed again while waiting
    await pass(5 * MIN - 2000);
    expect(reads()).toBe(1); // 10 minutes have not passed yet
    db.s.stift = overview(T0 + 10 * MIN + 1000);
    await pass(2000 + STIFT_DUE_MARGIN_MS);
    expect(reads()).toBe(2); // exactly once, 10 minutes (+ margin) after the answer
  });

  it("eine Frist jenseits der Timer-Grenze (Stiftungszeit bis zu 28 Tage): nach der längsten Wartezeit wird neu gelesen und neu gestellt, nie sofort", async () => {
    db.s.stift = overview(T0, { waage: { endowed: true, until: iso(T0 + 27 * DAY) } });
    mount({ open: true });
    await flush();
    await pass(STIFT_DUE_MAX_WAIT_MS - 1000);
    expect(reads()).toBe(1); // a 27-day timer would overflow and fire at once
    db.s.stift = overview(T0 + STIFT_DUE_MAX_WAIT_MS, {
      waage: { endowed: true, until: iso(T0 + 27 * DAY) },
    });
    await pass(1000);
    expect(reads()).toBe(2);
    expect(vi.getTimerCount()).toBe(1); // armed again for the same instant
  });

  it("T40 Fristende während einer laufenden Aktionsabfrage: höchstens eine laufende und eine folgende, nie zwei zugleich", async () => {
    db.s.stift = overview(T0, { spital: { lock: "pause", lock_from: iso(T0 + 10 * MIN) } });
    const h = mount({ open: true });
    await flush();
    await pass(10 * MIN - 500);
    db.s.held.add("stift_overview");
    act(() => {
      void h.result.current.refreshStiftung();
    }); // an action's re-read is on its way …
    await pass(500 + STIFT_DUE_MARGIN_MS); // … when the instant is reached
    expect(db.heldCount("stift_overview")).toBe(1); // the timer shared the running read
    act(() => {
      void h.result.current.refreshStiftung();
      void h.result.current.refreshStiftung();
    }); // a second action meanwhile
    expect(db.heldCount("stift_overview")).toBe(1);
    db.s.stift = overview(T0 + 11 * MIN);
    await act(async () => {
      db.release("stift_overview");
      await settle();
    });
    expect(db.heldCount("stift_overview")).toBe(1); // exactly one follow-up
    await act(async () => {
      db.release("stift_overview");
      await settle();
    });
    expect(db.heldCount("stift_overview")).toBe(0);
    expect(db.s.most["stift_overview"]).toBe(1);
    expect(h.result.current.stift?.spital?.lock).toBeNull();
  });

  it("T41 ein Sturm aller Anlässe zugleich – Daten, Aktion, Karte, Rückkehr, Fristende – lässt nie zwei Abfragen nebeneinander laufen", async () => {
    db.s.stift = overview(T0, { spital: { lock: "pause", lock_from: iso(T0 + 2 * MIN) } });
    const h = mount({ open: false });
    await flush();
    db.s.held.add("stift_overview");
    for (let round = 0; round < 6; round++) {
      await act(async () => {
        h.rerender({ my: A, open: round % 2 === 0, deps: [round] });
        void h.result.current.refreshStiftung();
        visibility = round % 3 === 0 ? "hidden" : "visible";
        document.dispatchEvent(new Event("visibilitychange"));
        await vi.advanceTimersByTimeAsync(90_000);
        await settle();
      });
      expect(db.heldCount("stift_overview")).toBeLessThanOrEqual(1);
      if (db.heldCount("stift_overview"))
        await act(async () => {
          db.release("stift_overview");
          await settle();
        });
    }
    while (db.heldCount("stift_overview"))
      await act(async () => {
        db.release("stift_overview");
        await settle();
      });
    expect(db.s.most["stift_overview"]).toBe(1);
  });

  it("eine Antwort für ein Dorf, das nicht mehr das eigene ist, wird verworfen – auch ihr Fristende", async () => {
    db.s.stift = overview(T0, { spital: { lock: "pause", lock_from: iso(T0 + 10 * MIN) } });
    db.s.held.add("stift_overview");
    const h = mount({ open: true });
    await flush();
    db.s.stift = overview(T0, { waage: { lock: "tax" } });
    h.rerender({ my: B, open: true, deps: [] });
    await flush();
    await act(async () => {
      db.release("stift_overview");
      await settle();
    }); // village A's answer after the switch
    expect(h.result.current.stift).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => {
      db.release("stift_overview");
      await settle();
    });
    expect(h.result.current.stift?.waage?.lock).toBe("tax");
    expect(h.result.current.stift?.spital?.lock).toBeNull();
  });

  it("vor dem Stichtag der Karte wird gar nicht gefragt – auch nicht beim Öffnen der Karte", async () => {
    const other = { ...A, user_id: "someone-else" } as Seed; // not the own village: the hook stays silent
    db.s.stift = overview(T0);
    const h = mount({ my: other, open: false });
    await flush();
    h.rerender({ my: other, open: true, deps: [] });
    await flush();
    expect(reads()).toBe(0);
    expect(h.result.current.stift).toBeNull();
  });
});

describe("Zusammenspiel wie in Game.tsx: Rohstoffe → Gemeindebau → Stiftung", () => {
  type P = { purchases: unknown[]; open: boolean };
  /** The three hooks wired exactly as Game.tsx wires them (see the wiring test below). */
  const mountChain = (p: P = { purchases: [], open: false }) =>
    renderHook(
      ({ purchases, open }: P) => {
        const { res, refreshResources } = useResources(A, "user-1", [purchases]);
        const { civic, quota, refreshCivic } = useCivic(A, "user-1", [purchases, res]);
        const { stift, refreshStiftung } = useStiftung(
          A,
          "user-1",
          [purchases, res, civic],
          open && !!res?.active,
        );
        return { res, civic, quota, stift, refreshResources, refreshCivic, refreshStiftung };
      },
      { initialProps: p },
    );
  const counts = () => ({
    res: db.count("resource_overview_v2"),
    stages: db.count("civic_stages"),
    quota: db.count("civic_quota"),
    stift: db.count("stift_overview"),
  });

  beforeEach(() => {
    db.s.resources = resources({ wood: 60 });
    db.s.stages = [stage("spital1"), stage("waage1")];
    db.s.quota = [{ wood: 4, stone: 3 }];
    db.s.stift = overview(T0);
  });

  it("T25 zehn Minuten ohne Änderung: zehn Rohstoffabfragen, keine einzige Gemeindebau- oder Stiftungsabfrage (zuvor je Minute zwei und zwei)", async () => {
    const h = mountChain();
    await flush();
    const start = counts();
    expect(start.res).toBeGreaterThanOrEqual(1);
    const view = h.result.current;
    await minutes(10);
    expect(counts()).toEqual({ ...start, res: start.res + 10 });
    expect(h.result.current.res).toBe(view.res);
    expect(h.result.current.civic).toBe(view.civic);
    expect(h.result.current.quota).toBe(view.quota);
  });

  it("T26 ändert sich der Rohstoffbestand, laufen Gemeindebau und Stiftung je genau einmal nach – und zeigen den neuen Stand", async () => {
    const h = mountChain();
    await flush();
    const start = counts();
    db.s.resources = resources({ wood: 64 });
    db.s.stift = { ...overview(T0 + MIN), stock: { wood: 64, stone: 30 } };
    await pass(MIN);
    expect(counts()).toEqual({
      res: start.res + 1,
      stages: start.stages + 1,
      quota: start.quota + 1,
      stift: start.stift + 1,
    });
    expect(h.result.current.res).toMatchObject({ wood: { stock: 64 } });
    expect(h.result.current.stift?.stock).toEqual({ wood: 64, stone: 30 });
  });

  it("T27 liefert die Datenbank dieselben Gemeindebau-Zeilen in anderer Reihenfolge, fragt die Stiftung kein zweites Mal", async () => {
    const h = mountChain();
    await flush();
    const start = counts(),
      rows = h.result.current.civic;
    db.s.resources = resources({ wood: 61 }); // the resource change makes Gemeindebau read again …
    db.s.stages = [stage("waage1"), stage("spital1")]; // … which returns the same rows in another order
    await pass(MIN);
    expect(h.result.current.civic).toBe(rows);
    expect(counts()).toEqual({
      res: start.res + 1,
      stages: start.stages + 1,
      quota: start.quota + 1,
      stift: start.stift + 1,
    }); // once for the resources, not again for the rows
  });

  it("T28 ändert sich eine Gemeindebau-Stufe, liest die Stiftung den Stand danach: sie sieht den Vorrang der offenen Baustelle", async () => {
    const h = mountChain({ purchases: [], open: true });
    await flush();
    const start = counts();
    expect(h.result.current.stift?.spital?.lock).toBeNull();
    // a booked day: stock, Gemeindebau material and the Stiftung lock change together in the database
    db.s.resources = resources({ wood: 52 });
    db.s.stages = [stage("spital1", { wood_got: 28 }), stage("waage1")];
    db.s.stift = overview(T0 + MIN, { spital: { lock: "vorrang" }, waage: { lock: "vorrang" } });
    await pass(MIN);
    const now = counts();
    expect(now.res).toBe(start.res + 1);
    expect(now.stages).toBe(start.stages + 1);
    expect(now.stift - start.stift).toBeGreaterThanOrEqual(1);
    expect(now.stift - start.stift).toBeLessThanOrEqual(2); // once for the resources, at most once more for the changed rows
    expect(h.result.current.civic.find((r) => r.item === "spital1")?.wood_got).toBe(28);
    expect(h.result.current.stift?.spital?.lock).toBe("vorrang");
    expect(db.s.most["stift_overview"]).toBe(1);
  });

  it("ein eigener Kauf (purchases ändert sich) liest alle drei neu, auch wenn die Antworten gleich bleiben", async () => {
    const h = mountChain();
    await flush();
    const start = counts();
    h.rerender({ purchases: [{ id: "p1" }], open: false });
    await flush();
    const now = counts();
    expect(now.res).toBe(start.res + 1);
    expect(now.stages).toBe(start.stages + 1);
    expect(now.stift).toBe(start.stift + 1);
  });

  it("nach einer Stiftungsaktion wird in der Reihenfolge Rohstoffe, Gemeindebau, Stiftung neu gelesen und der neue Stand übernommen", async () => {
    const h = mountChain({ purchases: [], open: true });
    await flush();
    db.s.calls.length = 0;
    db.s.resources = resources({ wood: 30 });
    db.s.stift = overview(T0 + 1000, { spital: { endowed: true, until: iso(T0 + 14 * DAY) } });
    await act(async () => {
      await h.result.current.refreshResources();
      await h.result.current.refreshCivic();
      await h.result.current.refreshStiftung();
      await settle();
    });
    expect(db.s.calls[0]).toBe("resource_overview_v2");
    expect(db.s.calls.indexOf("stift_overview")).toBeGreaterThan(
      db.s.calls.indexOf("civic_stages"),
    );
    expect(h.result.current.stift?.spital?.endowed).toBe(true);
    expect(db.s.most["stift_overview"]).toBe(1);
  });
});

// Game.tsx is mounted by no component test. This reads its source, so the wiring the chain above assumes cannot change unnoticed.
describe("Verdrahtung in Game.tsx", () => {
  const src = readFileSync(resolve(process.cwd(), "src/components/Game.tsx"), "utf8"); // jsdom: import.meta.url is no file URL here;
  it("die drei Hooks hängen aneinander wie im Zusammenspiel-Test, die Stiftung bekommt den Merker der sichtbaren Karte", () => {
    expect(src).toContain("useResources(my, userId, [purchases])");
    expect(src).toContain("useCivic(my, userId, [purchases, res])");
    expect(src).toContain("useStiftung(my, userId, [purchases, res, civic], stiftCardOpen)");
  });
  it("der Merker deckt die Bedingung, unter der die Karte gezeichnet wird: Bau-Fenster, Abschnitt «Projekte», aktive Rohstoffe", () => {
    expect(src).toContain(
      'const stiftCardOpen = tab === "build" && (!ui2 || btab === "projekte") && !!res?.active;',
    );
    expect(src).toContain('const bsec = (g: BTab) => !ui2 || (tab === "build" && btab === g);');
    expect(src).toMatch(
      /\{bsec\("projekte"\) && my && res\?\.active && stift\?\.active && \(\s*\n\s*\/\/[^\n]*\n\s*<StiftungCard /,
    );
    // the card is the only reader of the overview: no rule effect may come to depend on it
    const uses = src.split("\n").filter((l) => /\bstift\b/.test(l) && !/^\s*\/\//.test(l));
    expect(uses).toHaveLength(3); // the hook call, the card's condition and the card itself
    expect(uses.every((l) => /useStiftung\(|stift\?\.active && \(|<StiftungCard /.test(l))).toBe(
      true,
    );
  });
});
