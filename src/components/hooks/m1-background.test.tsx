// @vitest-environment jsdom
// M1 (Hintergrund-Polling): Kassenabgleich, Rohstoffe, Gemeindebau und Stiftung lesen nur im sichtbaren Tab.
// Die vier echten Hooks laufen hier zusammengesteckt wie in Game.tsx. Ersetzt ist nur der Server, und der rechnet
// selbst: Er bucht je Abgleich höchstens sieben offene Steuertage (jeden für seinen Tag), bucht offene Rohstofftage
// sowohl im Abgleich als auch in der Rohstoffabfrage und nennt den Kassenstand aus seinen Buchungen. Geprüft wird
// deshalb nicht nur, wann gefragt wird, sondern ob nach einer Abwesenheit dieselben Tage gebucht sind und derselbe
// Kassenstand gezeigt wird wie bei durchgehend sichtbarem Tab. Die Nummern T1–T13 folgen dem Testplan des Konzepts
// (docs/hintergrund-polling-m1.md); die reine Zeitlogik steht in src/lib/visible-poll.test.ts.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { useMemo, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { Seed } from "@/game/world";
import type { Purchase } from "@/game/economy";
import type { Gift } from "@/game/gifts";
import { confirmedBalance } from "@/lib/treasury-confirmed";
import { treasurySignature } from "@/lib/treasury-signature";

/** The model server. Work is done when a request STARTS; its answer can be held back by name (a slow connection). */
const srv = vi.hoisted(() => {
  const DAY = 86_400_000,
    BATCH = 7,
    START = 500,
    TAX = 12;
  type Waiter = { name: string; release: () => void };
  const s = {
    created: 0,
    /** tax days in the order they were booked */
    taxDays: [] as number[],
    /** resource days (UTC day numbers) in the order they were booked */
    resDays: [] as number[],
    resThrough: 0,
    spent: 0,
    received: 0,
    calls: [] as string[],
    open: {} as Record<string, number>,
    most: {} as Record<string, number>,
    held: new Set<string>(),
    waiting: [] as Waiter[],
    fail: new Set<string>(),
    /** how many tax days each sync booked */
    batches: [] as number[],
  };
  const today = () => Math.floor(Date.now() / DAY);
  const bookResources = () => {
    for (let d = s.resThrough + 1; d <= today(); d++) s.resDays.push(d);
    s.resThrough = Math.max(s.resThrough, today());
  };
  const taxDue = () => Math.max(0, Math.floor((Date.now() - s.created) / DAY));
  const balance = () => START + TAX * s.taxDays.length - s.spent + s.received;
  const sync = (seed: string) => {
    bookResources(); // the server's order: resource days first, then tax days
    const due = taxDue(),
      pending: number[] = [];
    for (let d = 1; d <= due && pending.length < BATCH; d++)
      if (!s.taxDays.includes(d)) pending.push(d);
    s.taxDays.push(...pending);
    s.batches.push(pending.length);
    return {
      seed,
      balance: balance(),
      daily: TAX,
      population: 5,
      earned: TAX * s.taxDays.length,
      active: true,
      settled: pending.length < BATCH || pending[pending.length - 1] === due,
      pending: false,
      receipts: Object.fromEntries(s.taxDays.map((d) => [d, TAX])),
      roadArchive: [],
    };
  };
  const resources = () => {
    bookResources();
    return {
      active: true,
      from: "2026-12-04T00:00:00+00:00",
      next: new Date((today() + 1) * DAY).toISOString(),
      site: "grain",
      pending: false,
      wood: { stock: 60 + 5 * s.resDays.length, rate: 5, cap: 100_000 },
      stone: { stock: 30, rate: 0, cap: 200 },
      ankauf: { since: "2026-12-04T00:00:00+00:00", wood: 2, stone: 3, last: null },
    };
  };
  const stift = () => ({
    active: true,
    from: "2026-12-04T00:00:00+00:00",
    now: new Date(Date.now()).toISOString(),
    tax: TAX,
    price: 4 * TAX,
    vorrang: null,
    quota: { wood: 4, stone: 3 },
    spital: null,
    waage: null,
  });
  /** Starts a request: counts it, does the work now, delivers the answer now or when released. */
  const request = <T,>(
    name: string,
    work: () => T,
    wrap: (v: T | null, failed: boolean) => unknown,
  ) => {
    s.calls.push(name);
    s.open[name] = (s.open[name] ?? 0) + 1;
    s.most[name] = Math.max(s.most[name] ?? 0, s.open[name]!);
    const failed = s.fail.has(name);
    const value = failed ? null : work();
    const done = () => {
      s.open[name] = s.open[name]! - 1;
      return wrap(value, failed);
    };
    if (!s.held.has(name)) return Promise.resolve().then(done);
    return new Promise((res, rej) =>
      s.waiting.push({
        name,
        release: () => {
          try {
            res(done());
          } catch (e) {
            rej(e);
          }
        },
      }),
    );
  };
  const table = (v: unknown, failed: boolean) =>
    failed ? { data: null, error: { message: "offline" } } : { data: v, error: null };
  return {
    DAY,
    START,
    TAX,
    s,
    balance,
    taxDue,
    today,
    settle: ({ data }: { data: { seed: string } }) =>
      request(
        "settleTreasury",
        () => sync(data.seed),
        (v, failed) => {
          if (failed) throw new Error("offline");
          return v;
        },
      ),
    rpc: (fn: string) =>
      request(
        fn,
        () =>
          fn === "resource_overview_v2" ? resources() : fn === "stift_overview" ? stift() : null,
        table,
      ),
    from: (name: string) => ({
      select: () => ({
        eq: () =>
          request(name, () => (name === "civic_quota" ? [{ wood: 4, stone: 3 }] : []), table),
      }),
    }),
    count: (name: string) => s.calls.filter((c) => c === name).length,
    release: (name: string) => {
      const w = s.waiting.find((x) => x.name === name);
      if (!w) throw new Error(`no held answer for ${name}`);
      s.waiting.splice(s.waiting.indexOf(w), 1);
      w.release();
    },
    reset: (created: number) => {
      s.created = created;
      s.taxDays = [];
      s.resDays = [];
      s.resThrough = today();
      s.spent = 0;
      s.received = 0;
      s.calls = [];
      s.open = {};
      s.most = {};
      s.held.clear();
      s.waiting = [];
      s.fail.clear();
      s.batches = [];
    },
  };
});

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: srv.rpc, from: srv.from } }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@/lib/treasury.functions", () => ({ settleTreasury: srv.settle }));
vi.mock("@/lib/resources.functions", () => ({ certifyMySite: async () => ({}) }));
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

const { useTreasurySync } = await import("./useTreasurySync");
const { useResources } = await import("./useResources");
const { useCivic } = await import("./useCivic");
const { useStiftung } = await import("./useStiftung");

const ME = "village-me",
  NB = "village-neighbour",
  USER = "user-1";
const MIN = 60_000,
  H = 3_600_000,
  DAY = srv.DAY;
// 10:00 UTC; the village was founded at 04:00 UTC some days before, so a tax day falls due at 04:00 and a resource
// day at 00:00 — two different instants, as in the game
const T0 = Date.parse("2026-12-10T10:00:00Z");
const CREATED = Date.parse("2026-11-20T04:00:00Z");
const my = {
  id: ME,
  user_id: USER,
  realm: "europe",
  created_at: new Date(CREATED).toISOString(),
} as unknown as Seed;

let serial = 0;
const purchase = (seed: string, cost: number): Purchase => ({
  id: `p-${++serial}`,
  seed_id: seed,
  item: "bakery",
  cost,
  created_at: new Date(Date.now()).toISOString(),
});
const gift = (from: string, to: string, amount: number): Gift => ({
  id: `g-${++serial}`,
  from_seed: from,
  to_seed: to,
  kind: "gift",
  amount,
  note: 0,
  created_at: new Date(Date.now()).toISOString(),
});

/** The four hooks wired as in Game.tsx: the map-wide purchase list, the signature of the own money rows. */
function useVillage(o: { village?: Seed | undefined; user?: string | null } = {}) {
  const village = "village" in o ? o.village : my,
    user = "user" in o ? o.user : USER;
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [gifts, setGifts] = useState<Gift[]>([]);
  const sig = useMemo(
    () =>
      treasurySignature(village?.id, {
        purchases,
        gifts,
        encounters: [],
        works: [],
        moves: [],
        claims: [],
      }),
    [village?.id, purchases, gifts],
  );
  const t = useTreasurySync(village, user, [sig]);
  const r = useResources(village, user, [purchases]);
  const c = useCivic(village, user, [purchases, r.res]);
  const st = useStiftung(village, user, [purchases, r.res, c.civic], false);
  return {
    ...t,
    res: r.res,
    refreshResources: r.refreshResources,
    refreshCivic: c.refreshCivic,
    refreshStiftung: st.refreshStiftung,
    quota: c.quota,
    stift: st.stift,
    /** a realtime row as Game.tsx adds it */
    rt: {
      purchase: (p: Purchase) => setPurchases((s) => [...s, p]),
      gift: (g: Gift) => setGifts((s) => [...s, g]),
    },
  };
}

const settleAll = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
  await vi.advanceTimersByTimeAsync(0);
  for (let i = 0; i < 12; i++) await Promise.resolve();
};
const flush = () => act(settleAll);
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
    await settleAll();
  });
/** n minutes, each rendered on its own as in the browser. */
const minutes = async (n: number) => {
  for (let i = 0; i < n; i++) await pass(MIN);
};
let visibility: DocumentVisibilityState = "visible";
const tell = (target: EventTarget, ...types: string[]) =>
  act(async () => {
    for (const t of types) target.dispatchEvent(new Event(t));
    await settleAll();
  });
const hide = () => {
  visibility = "hidden";
  return tell(document, "visibilitychange");
};
const show = () => {
  visibility = "visible";
  return tell(document, "visibilitychange");
};

const NAMES = [
  "settleTreasury",
  "resource_overview_v2",
  "civic_stages",
  "civic_quota",
  "stift_overview",
] as const;
const counts = () => NAMES.map((n) => srv.count(n));
/** What the start of a visible page reads (unchanged by M1). */
const START_READS = [1, 1, 2, 2, 2];
const mount = (o: Parameters<typeof useVillage>[0] = {}) => renderHook(() => useVillage(o));
type Mounted = ReturnType<typeof mount>;
const shown = (h: Mounted) => confirmedBalance(h.result.current.accounting, ME);
/** The wood in store as the resource overview shows it (null before the first answer). */
const wood = (h: Mounted) => {
  const r = h.result.current.res;
  return r && r.active ? r.wood.stock : null;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  serial = 0;
  visibility = "visible";
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
  srv.reset(CREATED);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Starts visible and lets the first sync book the backlog since the founding (20 days: three syncs of 7, 7, 6). */
async function started(o: Parameters<typeof useVillage>[0] = {}) {
  const h = mount(o);
  await flush();
  await minutes(3);
  expect(srv.s.taxDays.length).toBe(srv.taxDue());
  expect(shown(h)).toBe(srv.balance());
  return h;
}

describe("T1 sichtbarer Tab: unverändert", () => {
  it("der Start einer sichtbaren Seite liest sofort – ein Abgleich, eine Rohstoffabfrage, Gemeindebau und Stiftung wie vor M1", async () => {
    const h = mount();
    await flush();
    expect(counts()).toEqual(START_READS);
    expect(h.result.current.accounting?.seed).toBe(ME);
    expect(wood(h)).toBe(60);
  });

  it("zehn Minuten ohne Änderung: zehn Kassenabgleiche, zehn Rohstoffabfragen, keine Gemeindebau- und keine Stiftungsabfrage", async () => {
    await started();
    const before = counts();
    await minutes(10);
    expect(counts().map((c, i) => c - before[i]!)).toEqual([10, 10, 0, 0, 0]);
    for (const n of NAMES) expect(srv.s.most[n] ?? 0).toBeLessThanOrEqual(1);
  });
});

describe("T2/T3 verborgener Tab: keine automatische Abfrage", () => {
  it("T2 beim Verbergen startet nichts, und es bleibt kein Timer zurück", async () => {
    await started();
    const before = counts();
    await hide();
    expect(counts()).toEqual(before);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("T3 dreißig Minuten verborgen: null Abfragen – auch wenn Realtime fremde Käufe und eigene Kassenzeilen zustellt", async () => {
    const h = await started();
    await hide();
    const before = counts();
    for (let i = 0; i < 30; i++) {
      // every minute a neighbour buys something; now and then the own village gets a row (another device, a gift)
      await act(async () => h.result.current.rt.purchase(purchase(NB, 50)));
      if (i % 6 === 0) {
        srv.s.spent += 10;
        await act(async () => h.result.current.rt.purchase(purchase(ME, 10)));
        srv.s.received += 7;
        await act(async () => h.result.current.rt.gift(gift(NB, ME, 7)));
      }
      await pass(MIN);
    }
    expect(counts()).toEqual(before);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("Entscheidung 4: im Hintergrund geöffnet – der erste Abgleich und die ersten Abfragen kommen erst beim ersten Sichtbarwerden", async () => {
    visibility = "hidden";
    const h = mount();
    await flush();
    await minutes(20);
    expect(counts()).toEqual([0, 0, 0, 0, 0]);
    expect(h.result.current.accounting).toBeNull();
    await show();
    // exactly the start of a visible page: Gemeindebau and Stiftung read once at the start and once more when the
    // first resource answer arrives (they depend on it) — as before M1
    expect(counts()).toEqual(START_READS);
    expect(h.result.current.accounting?.seed).toBe(ME);
    expect(wood(h)).toBe(60);
  });
});

describe("T4 Rückkehr nach kurzer Abwesenheit", () => {
  it("unter 60 s ohne Änderung: kein sofortiger Lauf; der nächste kommt zur vollen Minute seit dem letzten", async () => {
    await started();
    await pass(20_000);
    const before = counts();
    await hide();
    await pass(25_000);
    await show();
    expect(counts()).toEqual(before);
    await pass(14_000);
    expect(counts()).toEqual(before);
    await pass(1_000);
    expect(counts().map((c, i) => c - before[i]!)).toEqual([1, 1, 0, 0, 0]);
  });

  it("sechs Tabwechsel in einer Minute: höchstens ein Zeittakt je Bereich", async () => {
    await started();
    const before = counts();
    for (let i = 0; i < 6; i++) {
      await pass(4_000);
      await hide();
      await pass(5_000);
      await show();
    }
    const d = counts().map((c, i) => c - before[i]!);
    expect(d[0]).toBeLessThanOrEqual(1);
    expect(d[1]).toBeLessThanOrEqual(1);
    expect(d.slice(2)).toEqual([0, 0, 0]);
  });

  it("unter 60 s mit geänderter eigener Zeile: genau ein sofortiger Abgleich, und der Kassenstand stimmt", async () => {
    const h = await started();
    await pass(10_000);
    await hide();
    srv.s.received += 40;
    await act(async () => h.result.current.rt.gift(gift(NB, ME, 40)));
    await pass(10_000);
    const before = counts();
    await show();
    // the gift changes the treasury signature only: the display reads have nothing new and less than a minute passed
    expect(counts().map((c, i) => c - before[i]!)).toEqual([1, 0, 0, 0, 0]);
    expect(shown(h)).toBe(srv.balance());
  });
});

describe("T5 Rückkehr nach langer Abwesenheit: nichts geht verloren, nichts wird doppelt gebucht", () => {
  it("30 Minuten und 8 Stunden: je ein Abgleich und eine Rohstoffabfrage sofort, danach wieder eine je Minute", async () => {
    await started();
    for (const away of [30 * MIN, 8 * H]) {
      await hide();
      const before = counts();
      await pass(away);
      expect(counts()).toEqual(before);
      await show();
      expect(counts().map((c, i) => c - before[i]!)).toEqual([1, 1, 0, 0, 0]);
      await minutes(3);
      expect(counts().map((c, i) => c - before[i]!)).toEqual([4, 4, 0, 0, 0]);
    }
  });

  it("3 Tage: der eine Abgleich der Rückkehr bucht drei Steuertage und drei Rohstofftage – dieselben Tage und derselbe Kassenstand wie bei durchgehend sichtbarem Tab", async () => {
    // the comparison run: the tab stays visible for the whole three days
    const seen = await started();
    await pass(3 * DAY);
    await flush();
    const reference = {
      tax: [...srv.s.taxDays].sort((a, b) => a - b),
      res: [...srv.s.resDays].sort((a, b) => a - b),
      balance: shown(seen),
    };
    expect(reference.balance).toBe(srv.balance());
    cleanup();

    vi.setSystemTime(T0);
    srv.reset(CREATED);
    const h = await started();
    const taxBefore = srv.s.taxDays.length,
      resBefore = srv.s.resDays.length;
    await hide();
    const before = counts();
    await pass(3 * DAY);
    expect(counts()).toEqual(before);
    expect(srv.s.taxDays.length).toBe(taxBefore); // nothing was booked while nobody looked
    await show();
    // the resource read of the return shows the booked days as changed stock, so Gemeindebau and Stiftung read once
    expect(counts().map((c, i) => c - before[i]!)).toEqual([1, 1, 1, 1, 1]);
    expect(srv.s.batches.at(-1)).toBe(3);
    expect(srv.s.taxDays.length - taxBefore).toBe(3);
    expect(srv.s.resDays.length - resBefore).toBe(3);
    expect(new Set(srv.s.taxDays).size).toBe(srv.s.taxDays.length); // no day twice
    expect(new Set(srv.s.resDays).size).toBe(srv.s.resDays.length);
    expect([...srv.s.taxDays].sort((a, b) => a - b)).toEqual(reference.tax);
    expect([...srv.s.resDays].sort((a, b) => a - b)).toEqual(reference.res);
    expect(shown(h)).toBe(reference.balance);
    expect(wood(h)).toBe(60 + 5 * 3);
  });

  it("10 Tage: sieben Steuertage im ersten Abgleich, drei im nächsten Minutentakt; dazwischen gilt der Stand als unbestätigt", async () => {
    const h = await started();
    const taxBefore = srv.s.taxDays.length;
    await hide();
    await pass(10 * DAY);
    await show();
    expect(srv.s.batches.at(-1)).toBe(7);
    expect(shown(h)).toBeNull(); // not settled: no spendable balance is shown (as for every returning player)
    await pass(MIN);
    expect(srv.s.batches.at(-1)).toBe(3);
    expect(srv.s.taxDays.length - taxBefore).toBe(10);
    expect(new Set(srv.s.taxDays).size).toBe(srv.s.taxDays.length);
    expect([...srv.s.taxDays].sort((a, b) => a - b)).toEqual(
      Array.from({ length: srv.taxDue() }, (_, i) => i + 1),
    );
    expect(shown(h)).toBe(srv.START + srv.TAX * srv.taxDue());
  });
});

describe("T6 Ruhezustand und Aufwachen", () => {
  it("a) vorher als verborgen gemeldet: ein Abgleich und eine Rohstoffabfrage bei der Rückkehr", async () => {
    await started();
    await hide();
    const before = counts();
    vi.setSystemTime(Date.now() + 8 * H); // the clock jumps, no timer fires
    await flush();
    expect(counts()).toEqual(before);
    await show();
    expect(counts().map((c, i) => c - before[i]!)).toEqual([1, 1, 0, 0, 0]);
  });

  it("b) der Tab bleibt sichtbar und die Uhr springt acht Stunden: der überfällige Takt feuert einmal – ein Abgleich, nicht 480", async () => {
    await started();
    const before = counts();
    vi.setSystemTime(Date.now() + 8 * H);
    await pass(MIN); // the one timer that was pending fires
    expect(counts().map((c, i) => c - before[i]!)).toEqual([1, 1, 0, 0, 0]);
  });
});

describe("T7 gleichzeitige Ereignisse", () => {
  it("visibilitychange, pageshow und focus im selben Augenblick, in jeder Reihenfolge: ein Abgleich, eine Rohstoffabfrage", async () => {
    await started();
    const orders: [EventTarget, string][][] = [
      [
        [document, "visibilitychange"],
        [window, "pageshow"],
        [window, "focus"],
      ],
      [
        [window, "focus"],
        [document, "visibilitychange"],
        [window, "pageshow"],
      ],
      [
        [window, "pageshow"],
        [window, "focus"],
        [document, "visibilitychange"],
      ],
      [
        [window, "focus"],
        [window, "pageshow"],
        [document, "visibilitychange"],
        [window, "focus"],
      ],
    ];
    for (const order of orders) {
      await hide();
      await pass(5 * MIN);
      const before = counts();
      visibility = "visible";
      await act(async () => {
        for (const [target, type] of order) target.dispatchEvent(new Event(type));
        await settleAll();
      });
      expect(counts().map((c, i) => c - before[i]!)).toEqual([1, 1, 0, 0, 0]);
    }
    for (const n of NAMES) expect(srv.s.most[n] ?? 0).toBeLessThanOrEqual(1);
  });

  it("ein Fokusklick in ein Fenster, das nie verborgen war, startet nichts", async () => {
    await started();
    await pass(20_000);
    const before = counts();
    for (let i = 0; i < 10; i++) await tell(window, "focus", "pageshow");
    expect(counts()).toEqual(before);
  });
});

describe("T9 laufende Anfrage beim Verbergen", () => {
  it("die Antwort wird übernommen – kein Fehlerzustand, kein Folgelauf, kein neuer Timer", async () => {
    const h = await started();
    srv.s.held.add("settleTreasury");
    srv.s.held.add("resource_overview_v2");
    srv.s.received += 25; // what the running sync will report
    await pass(MIN); // the tick starts both requests; their answers are still out
    const before = counts();
    await hide();
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => {
      srv.release("settleTreasury");
      srv.release("resource_overview_v2");
      await settleAll();
    });
    expect(shown(h)).toBe(srv.balance());
    expect(h.result.current.accounting).not.toBeNull();
    await minutes(5);
    expect(counts()).toEqual(before);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("mit vorgemerktem Folgelauf (eine Aktion kurz vor dem Verbergen): genau ein weiterer Abgleich, dann Ruhe", async () => {
    const h = await started();
    srv.s.held.add("settleTreasury");
    await pass(MIN);
    const before = srv.count("settleTreasury");
    let action: Promise<unknown> | undefined;
    await act(async () => {
      action = h.result.current.refreshAccounting();
      await settleAll();
    });
    expect(srv.count("settleTreasury")).toBe(before); // waits behind the running one
    await hide();
    srv.s.held.delete("settleTreasury");
    await act(async () => {
      srv.release("settleTreasury");
      await settleAll();
    });
    await act(async () => {
      await action;
    });
    expect(srv.count("settleTreasury")).toBe(before + 1);
    await minutes(5);
    expect(srv.count("settleTreasury")).toBe(before + 1);
    expect(srv.s.most["settleTreasury"]).toBe(1);
  });

  it("Rückkehr, bevor die Antwort da ist: nie zwei Anfragen desselben Bereichs zugleich", async () => {
    const h = await started();
    srv.s.held.add("settleTreasury");
    srv.s.held.add("resource_overview_v2");
    await pass(MIN);
    const before = counts();
    await hide();
    await pass(5 * MIN);
    await show(); // a minute has passed: both are due — but both are still in flight
    expect(counts()).toEqual(before);
    expect(srv.s.open["settleTreasury"]).toBe(1);
    expect(srv.s.open["resource_overview_v2"]).toBe(1);
    srv.s.held.clear();
    srv.s.received += 9; // arrived after the held sync had started: only the follow-up can know it
    await act(async () => {
      srv.release("settleTreasury");
      srv.release("resource_overview_v2");
      await settleAll();
    });
    await flush();
    // the sync asked for one follow-up behind the running one (its answer was from before the absence);
    // the resource tick shared the running read
    expect(counts().map((c, i) => c - before[i]!)).toEqual([1, 0, 0, 0, 0]);
    expect(srv.s.most["settleTreasury"]).toBe(1);
    expect(srv.s.most["resource_overview_v2"]).toBe(1);
    expect(shown(h)).toBe(srv.balance());
  });
});

describe("T10 mehrere Änderungen während der Abwesenheit", () => {
  it("fünf eigene Kassenzeilen und zwanzig fremde Käufe im verborgenen Tab: bei der Rückkehr je ein Lauf, und die Antwort enthält alles", async () => {
    const h = await started();
    await pass(15_000);
    await hide();
    const before = counts();
    for (let i = 0; i < 20; i++)
      await act(async () => h.result.current.rt.purchase(purchase(NB, 30)));
    for (let i = 0; i < 5; i++) {
      srv.s.spent += 20;
      await act(async () => h.result.current.rt.purchase(purchase(ME, 20)));
    }
    await pass(20_000);
    expect(counts()).toEqual(before);
    await show();
    // one run each: sync and resources by their changed keys, Gemeindebau and Stiftung by the changed purchase list
    expect(counts().map((c, i) => c - before[i]!)).toEqual([1, 1, 1, 1, 1]);
    expect(shown(h)).toBe(srv.balance());
    expect(shown(h)).toBe(srv.START + srv.TAX * srv.taxDue() - 100);
    for (const n of NAMES) expect(srv.s.most[n] ?? 0).toBeLessThanOrEqual(1);
  });
});

describe("T12 Aktionen des Spielers laufen immer", () => {
  it("refreshAccounting (prepareSpend), refreshResources, refreshCivic und refreshStiftung starten auch im verborgenen Tab sofort", async () => {
    const h = await started();
    await hide();
    await pass(10 * MIN);
    const before = counts();
    srv.s.received += 33;
    let answer: Awaited<ReturnType<Mounted["result"]["current"]["refreshAccounting"]>> | undefined;
    await act(async () => {
      answer = await h.result.current.refreshAccounting();
    });
    expect(confirmedBalance(answer, ME)).toBe(srv.balance());
    await act(async () => {
      await h.result.current.refreshResources();
      await h.result.current.refreshCivic();
      await h.result.current.refreshStiftung();
    });
    expect(counts().map((c, i) => c - before[i]!)).toEqual([1, 1, 1, 1, 1]);
    // and they do not wake the tick: the tab is still hidden
    await minutes(5);
    expect(counts().map((c, i) => c - before[i]!)).toEqual([1, 1, 1, 1, 1]);
  });

  it("ein Abgleich, der bei der Rückkehr scheitert, lässt keinen bestätigten Stand stehen; der nächste Takt holt ihn nach", async () => {
    const h = await started();
    await hide();
    await pass(10 * MIN);
    srv.s.fail.add("settleTreasury");
    await show();
    expect(h.result.current.accounting).toBeNull();
    expect(shown(h)).toBeNull();
    srv.s.fail.clear();
    await pass(MIN);
    expect(shown(h)).toBe(srv.balance());
  });
});

describe("ohne eigenes Dorf", () => {
  it("fremdes Dorf oder abgemeldet: keine Abfrage, kein Timer – sichtbar wie verborgen", async () => {
    const other = { ...my, user_id: "user-2" } as Seed;
    const h = renderHook(({ o }: { o: Parameters<typeof useVillage>[0] }) => useVillage(o), {
      initialProps: { o: { village: other } as Parameters<typeof useVillage>[0] },
    });
    await flush();
    await minutes(5);
    expect(counts()).toEqual([0, 0, 0, 0, 0]);
    expect(vi.getTimerCount()).toBe(0);
    // signing in as the owner starts everything at once; signing out stops it and clears the answers
    h.rerender({ o: {} });
    await flush();
    expect(counts()).toEqual(START_READS);
    h.rerender({ o: { user: null } });
    await flush();
    const before = counts();
    expect(h.result.current.accounting).toBeNull();
    expect(h.result.current.res).toBeNull();
    await minutes(5);
    expect(counts()).toEqual(before);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("T13 Verdrahtung im Quelltext", () => {
  const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
  const hooks = ["useTreasurySync", "useResources", "useCivic", "useStiftung"].map((n) => ({
    n,
    src: read(`src/components/hooks/${n}.ts`),
  }));
  it("die vier Hooks nutzen useVisiblePoll und halten keinen eigenen Takt und keinen eigenen Sichtbarkeits-Listener", () => {
    for (const { n, src } of hooks) {
      expect(src, n).toContain("useVisiblePoll({");
      expect(src, n).not.toMatch(/setInterval\(/);
      expect(src, n).not.toMatch(/addEventListener\(\s*"visibilitychange"/);
      expect(src, n).not.toMatch(/document\.visibilityState|document\.hidden/);
    }
    // the Stiftung keeps its single due timer — armed only while card and tab are visible
    const stift = hooks.find((h) => h.n === "useStiftung")!.src;
    expect(stift.match(/setTimeout\(/g)).toHaveLength(1);
    expect(stift).toContain("const visible = usePageVisible();");
    for (const n of ["useTreasurySync", "useResources", "useCivic"])
      expect(hooks.find((h) => h.n === n)!.src, n).not.toMatch(/setTimeout\(/);
  });
  it("Zeitabgleich und Fest-/Hinweisprüfung in Game.tsx laufen über useVisiblePoll", () => {
    const game = read("src/components/Game.tsx");
    expect(game).toContain(
      "useVisiblePoll({ enabled: true, key: [], every: SYNC_EVERY, onDue: () => { void syncServerTime(() => getServerTime()); } });",
    );
    expect(game).not.toMatch(/setInterval\(sync, SYNC_EVERY\)/);
    expect(game).toContain(
      "useVisiblePoll({ enabled: !!mine && !!userId, key: [mine, userId], every: NOTICE_EVERY_MS, onDue: () => { void checkEconNotice(); } });",
    );
    expect(game).toContain(
      "useVisiblePoll({ enabled: !!mine && !!userId, key: [mine, userId], every: NOTICE_EVERY_MS, onDue: () => { void checkFeast(); } });",
    );
    expect(game).not.toMatch(/setInterval\(\(\) => void check\(\), 60000\)/);
  });
  it("die Sichtbarkeit liest außer dem Speicher nur, wer sie schon vor M1 las (Kartenneuladung, Zeichenschleife, Ton, Begegnungen, Chronik)", () => {
    expect(read("src/lib/visible-poll.ts")).not.toMatch(/document|window/);
    expect(read("src/components/hooks/useVisiblePoll.ts")).not.toMatch(/document\.|window\./);
  });
});
