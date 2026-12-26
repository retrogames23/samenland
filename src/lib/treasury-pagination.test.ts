import { describe, it, expect, vi, beforeEach } from "vitest";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db: { calls: string[]; refresh: string; tables: any; fail?: { table: string; from: number } | undefined; nullData?: string | undefined; ranges: string[]; onPage?: ((table: string, n: number) => void) | undefined; rpcFail?: ((fn: string) => string | null) | undefined; noTable?: string[] | undefined; defer?: number | undefined } = { calls: [], refresh: "current", tables: {}, ranges: [] };
const cmp = (a: unknown, b: unknown) => String(a).localeCompare(String(b), undefined, { numeric: true });

// Minimal PostgREST stand-in: eq/in/gte/gt/or(keyset) filters, multi-key order, limit pages, upsert with unique key.
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    // Hochzeitspaket: the treasury sync first asks the database for the wedding switch (fails closed otherwise)
    // Paket B: the settlement proof (wedding_settle), the checked balance and the resource booking with its result
    // Migration 0189: the checked calls (…_v2, tax_receipts_book) with the world revision, and the integrity log
    rpc: (fn: string, args?: Row) => {
      db.calls.push(`rpc:${fn}`);
      const refused = db.rpcFail?.(fn);
      if (refused) return Promise.resolve({ data: null, error: { message: refused } });
      if (fn === "tax_receipts_book") {
        const t = (db.tables.tax_receipts ??= []);
        let inserted = 0;
        for (const r of args._rows as Row[]) if (!t.some((x: Row) => x.seed_id === args._seed && x.day === r.day)) { t.push({ seed_id: args._seed, ...r }); inserted++; }
        return Promise.resolve({ data: { inserted, already: (args._rows as Row[]).length - inserted, deferred: db.defer ?? 0 }, error: null });
      }
      // FT4 E1: `lab` is coupled (versorgung/kopplung.ts) — no admission stored (0221), no switch date (0215)
      if (fn === "zuzug_staende") return Promise.resolve({ data: [], error: null });
      if (fn === "versorgung_since") return Promise.resolve({ data: null, error: null });
      return Promise.resolve({ data: fn === "wedding_switch_since" ? "2100-01-04T00:00:00+00:00" : fn === "village_balance" ? 0
      : fn === "village_balance_checked" ? { balance: 0, settled: true } : fn === "resource_refresh_try" ? db.refresh
      : fn === "wedding_settle" || fn === "wedding_settle_v2" ? { inserted: 0, already: 0, marked: false } : fn === "integrity_event" ? 1
      : (db.tables.tax_receipts ?? []).reduce((a: number, r: Row) => a + (r.income as number), 0), error: null });
    },
    from: (table: string) => {
      const filters: ((r: Row) => boolean)[] = [], orders: [string, boolean][] = [];
      let lim = Infinity, head = false;
      const rows = () => {
        let r = (db.tables[table] ?? []).filter((x: Row) => filters.every(f => f(x)));
        r = [...r].sort((a, b) => { for (const [k, asc] of orders) { const c = cmp(a[k], b[k]); if (c) return asc ? c : -c; } return 0; });
        return r;
      };
      const run = () => {
        if (db.noTable?.includes(table)) return { data: null, error: { code: "PGRST205", message: "Could not find the table" } };
        if (head) return { count: rows().length, error: null };
        if (lim === 1000) {
          const n = db.ranges.filter(r => r.startsWith(table + ":")).length * 1000;
          db.ranges.push(`${table}:${n}`);
          if (db.fail && db.fail.table === table && db.fail.from === n) return { data: null, error: { message: "boom" } };
          if (db.nullData === table) return { data: null, error: null };
          const out = rows().slice(0, lim);
          db.onPage?.(table, n);
          return { data: out, error: null };
        }
        return { data: rows().slice(0, Math.min(lim, 1000)), error: null }; // server cap like the Data API
      };
      const q = {
        select: (_c: string, o?: { head?: boolean }) => { head = !!o?.head; return q; },
        eq: (k: string, v: unknown) => { filters.push(r => r[k] === v); return q; },
        in: (k: string, v: unknown[]) => { const s = new Set(v); filters.push(r => s.has(r[k])); return q; },
        gte: (k: string, v: number) => { filters.push(r => (r[k] as number) >= v); return q; },
        is: (k: string, v: unknown) => { filters.push(r => (r[k] ?? null) === v); return q; }, // Paket A2: wedding_quarantine (released_at IS NULL)
        order: (k: string, o?: { ascending?: boolean }) => { orders.push([k, o?.ascending !== false]); return q; },
        limit: (n: number) => { lim = n; return q; },
        gt: (k: string, v: unknown) => { filters.push(r => cmp(r[k], v) > 0); return q; },
        or: (f: string) => {
          const m = /^created_at\.gt\."(.*)",and\(created_at\.eq\."(.*)",id\.gt\."(.*)"\)$/.exec(f);
          if (!m) throw new Error("unexpected or filter " + f);
          const [, t, , id] = m;
          filters.push(r => cmp(r.created_at, t) > 0 || (cmp(r.created_at, t) === 0 && cmp(r.id, id) > 0));
          return q;
        },
        maybeSingle: () => { const d = run() as { data: Row[] | null; error: unknown }; return Promise.resolve({ data: table === "tax_cutover" ? (db.tables.tax_cutover ?? [])[0] ?? null : d.data?.[0] ?? null, error: d.error }); },
        upsert: (ins: Row[]) => { db.calls.push(`upsert:${table}`); const t = (db.tables[table] ??= []); for (const r of ins) if (!t.some((x: Row) => x.seed_id === r.seed_id && x.day === r.day)) t.push(r); return Promise.resolve({ error: null }); },
        then: (res: (v: unknown) => void, rej?: (e: unknown) => void) => Promise.resolve(run()).then(res, rej),
      };
      return q;
    },
  },
}));
// Tax formulas are out of scope here: one Mark per day, so double bookings would show in the total.
vi.mock("@/game/resident-tax", () => ({ residentTax: () => ({ population: 1, households: 1, income: 1 }) }));
// the village's world revision travels on the seed as in the real builder (0 = never lost a road; absent before migration 0189)
vi.mock("@/game/economy-world", async (orig) => ({ ...(await orig<typeof import("@/game/economy-world")>()),
  economyWorldAt: (w: { seeds: Row[]; worldRev?: { seed_id: string; rev: number }[] }) =>
    w.worldRev ? w.seeds.map((s) => ({ ...s, worldRev: w.worldRev!.find((r) => r.seed_id === s.id)?.rev ?? 0 })) : w.seeds }));

const empty = () => ({ seeds: [], purchases: [], blessings: [], charters: [], encounters: [], first_roads: [], twin_votes: [], twin_works: [], gifts: [], tax_receipts: [] }) as Record<string, Row[]>;
beforeEach(() => { db.calls = []; db.refresh = "current"; db.tables = empty(); db.fail = undefined; db.nullData = undefined; db.onPage = undefined; db.ranges = []; db.rpcFail = undefined; db.noTable = undefined; db.defer = undefined; });

describe("treasury pagination", () => {
  it("loads building_moves only when asked (rank certification), never for tax", async () => {
    const { loadEconomyInput } = await import("./treasury.server");
    db.tables.seeds = [{ id: "s1", realm: "europe", created_at: "2026-10-01T00:00:00Z" }];
    db.tables.building_moves = [{ id: "m1", seed_id: "s1", item: "herbs", x: 1, y: 2, cost: 10, created_at: "2026-10-05T00:00:00Z" }];
    const tax = await loadEconomyInput("europe");
    expect(tax.moves).toBeUndefined();
    expect(db.ranges.some(r => r.startsWith("building_moves:"))).toBe(false);
    const cert = await loadEconomyInput("europe", { moves: true });
    expect(cert.moves).toEqual(db.tables.building_moves);
  });

  it("loadEconomyInput reads purchases across several pages, keeping their order", async () => {
    const { loadEconomyInput } = await import("./treasury.server");
    db.tables.seeds = [{ id: "a", realm: "europe", created_at: "2026-01-01" }];
    db.tables.purchases = Array.from({ length: 2345 }, (_, i) => ({ id: `p${i}`, seed_id: "a", item: "x", created_at: String(100000 + i) }));
    const w = await loadEconomyInput("europe");
    expect(w.purchases.length).toBe(2345);
    expect(w.purchases.at(-1)!.created_at).toBe("102344");
    expect(db.ranges.filter(r => r.startsWith("purchases"))).toEqual(["purchases:0", "purchases:1000", "purchases:2000"]);
  });
  it("an exactly full page asks once more and stops on the empty page", async () => {
    const { loadEconomyInput } = await import("./treasury.server");
    db.tables.seeds = [{ id: "a", realm: "europe", created_at: "1" }];
    db.tables.gifts = Array.from({ length: 1000 }, (_, i) => ({ id: `g${String(i).padStart(4, "0")}`, to_seed: "a", created_at: "1" }));
    const w = await loadEconomyInput("europe");
    expect(w.gifts.length).toBe(1000);
    expect(db.ranges.filter(r => r.startsWith("gifts"))).toEqual(["gifts:0", "gifts:1000"]);
  });
  it("an empty table ends after one request", async () => {
    const { loadEconomyInput } = await import("./treasury.server");
    const w = await loadEconomyInput("europe");
    expect(w.seeds).toEqual([]);
    expect(db.ranges.filter(r => r.startsWith("seeds"))).toEqual(["seeds:0"]);
  });
  it("an error on a later page is raised, never a partial result", async () => {
    const { loadEconomyInput } = await import("./treasury.server");
    db.tables.seeds = [{ id: "a", realm: "europe", created_at: "1" }];
    db.tables.encounters = Array.from({ length: 1500 }, (_, i) => ({ id: `e${i}`, seed_id: "a", created_at: String(i) }));
    db.fail = { table: "encounters", from: 1000 };
    await expect(loadEconomyInput("europe")).rejects.toThrow(/Encounters unavailable \(after 1000 rows\)/);
  });
  it("bookedDays sees booked days on every page when the run has a hole", async () => {
    const { bookedDays } = await import("./treasury.server");
    db.tables.tax_receipts = Array.from({ length: 2600 }, (_, i) => i + 1).filter(d => d !== 500).map(day => ({ seed_id: "a", day }));
    const b = await bookedDays("a", 1);
    expect([1, 499, 500, 1500, 2600, 2601].map(d => b.has(d))).toEqual([true, true, false, true, true, false]);
    expect(db.ranges).toEqual(["tax_receipts:0", "tax_receipts:1000", "tax_receipts:2000"]);
  });
  it("repeated settlement never books a day twice, also after a hole beyond the first page", async () => {
    const { calculateTreasury } = await import("./treasury.server");
    const created = Date.now() - 1210 * 86400000 - 1000;
    db.tables.seeds = [{ id: "a", realm: "europe", created_at: new Date(created).toISOString() }];
    db.tables.tax_cutover = [{ at: new Date(created).toISOString(), singleton: true }];
    db.tables.tax_receipts = Array.from({ length: 1210 }, (_, i) => i + 1).filter(d => d !== 1100).map(day => ({ seed_id: "a", day, income: 1 }));
    await calculateTreasury("a", "europe");
    await calculateTreasury("a", "europe");
    const days = db.tables.tax_receipts.map((r: Row) => r.day as number);
    expect(days.length).toBe(1210);
    expect(new Set(days).size).toBe(1210);
    expect(days).toContain(1100);
  });
  it("Paket B (B1/B2/B12): the treasury sync books the weddings with their proof before the resource booking, the tax days and the balance read", async () => {
    const { calculateTreasury } = await import("./treasury.server");
    const created = Date.now() - 40 * 86400000;
    db.tables.seeds = [{ id: "00000000-0000-0000-0000-00000000b0b0", user_id: "u", realm: "lab", x: 0, y: 0, created_at: new Date(created).toISOString() }];
    db.tables.tax_cutover = [{ at: new Date(created).toISOString(), singleton: true }];
    db.refresh = "booked";
    const r = await calculateTreasury("00000000-0000-0000-0000-00000000b0b0", "lab");
    const at = (k: string) => db.calls.indexOf(k);
    expect(at("rpc:wedding_settle_v2")).toBeGreaterThan(at("rpc:wedding_switch_since"));
    expect(at("rpc:resource_refresh_try")).toBeGreaterThan(at("rpc:wedding_settle_v2"));
    expect(at("rpc:tax_receipts_book")).toBeGreaterThan(at("rpc:resource_refresh_try"));
    expect(at("rpc:village_balance_checked")).toBeGreaterThan(at("rpc:tax_receipts_book"));
    // migration 0189: only the checked calls — never the unchecked booking or a direct tax upsert
    expect(db.calls).not.toContain("rpc:wedding_settle");
    expect(db.calls).not.toContain("upsert:tax_receipts");
    expect(db.calls).not.toContain("rpc:resource_refresh");                 // never the variant without a result
    expect(db.ranges.filter((x) => x.startsWith("seeds")).length).toBe(2);   // the resource booking booked: input read again
    expect(r).toMatchObject({ pending: false });
  });
  it("Paket B: a resource booking that waits for the weddings is reported as pending, never as missing money", async () => {
    const { calculateTreasury } = await import("./treasury.server");
    const created = Date.now() - 40 * 86400000;
    db.tables.seeds = [{ id: "00000000-0000-0000-0000-00000000b0b1", user_id: "u", realm: "lab", x: 0, y: 0, created_at: new Date(created).toISOString() }];
    db.tables.tax_cutover = [{ at: new Date(created).toISOString(), singleton: true }];
    db.refresh = "pending";
    expect(await calculateTreasury("00000000-0000-0000-0000-00000000b0b1", "lab")).toMatchObject({ pending: true });
  });
  // ---- Migration 0189: Weltstand-Marke (Buchungssicherheit) ----
  const village = (id: string, days = 40) => {
    const created = Date.now() - days * 86400000;
    db.tables.seeds = [{ id, user_id: "u", realm: "lab", x: 0, y: 0, created_at: new Date(created).toISOString() }];
    db.tables.tax_cutover = [{ at: new Date(Date.now() - 3 * 86400000 - 1000).toISOString(), singleton: true }];
  };
  const V = "00000000-0000-0000-0000-0000000189a0";
  it("0189: the revision is read before the inputs and again after them; a change in between reads everything again", async () => {
    const { loadEconomyInput } = await import("./treasury.server");
    village(V);
    let reads = 0;
    db.onPage = (table) => { if (table === "village_world_rev" && ++reads === 1) db.tables.village_world_rev = [{ seed_id: V, rev: 1 }]; };
    const w = await loadEconomyInput("lab");
    expect(db.ranges[0]).toBe("village_world_rev:0");                                   // first of all
    expect(db.ranges.filter((r) => r.startsWith("seeds")).length).toBe(2);              // changed during the first read: read again
    expect(w.worldRev).toEqual([{ seed_id: V, rev: 1 }]);
    expect(db.ranges.indexOf("road_archive:0")).toBeGreaterThan(db.ranges.indexOf("first_roads:0")); // archive after the living roads
  });
  it("0189: a world that changes during every read is never handed out: three attempts, then world_stale — and the treasury sync books nothing", async () => {
    const { loadEconomyInput, calculateTreasury, isWorldStale, WORLD_READS } = await import("./treasury.server");
    village(V);
    let rev = 0;
    db.onPage = (table) => { if (table === "village_world_rev") db.tables.village_world_rev = [{ seed_id: V, rev: ++rev }]; };
    const e = await loadEconomyInput("lab").then(() => null, (x: unknown) => x);
    expect(isWorldStale(e)).toBe(true);
    expect(db.ranges.filter((r) => r.startsWith("seeds")).length).toBe(WORLD_READS);    // three full reads, no fourth
    expect(rev).toBe(2 * WORLD_READS);
    db.ranges.length = 0;
    await expect(calculateTreasury(V, "lab")).rejects.toMatchObject({ reason: "world_stale" });
    expect(db.ranges.filter((r) => r.startsWith("seeds")).length).toBe(2 * WORLD_READS); // the sync and its single repetition
    expect(db.calls.filter((c: string) => /^rpc:(wedding_|tax_receipts_book)/.test(c) && c !== "rpc:wedding_switch_since")).toEqual([]);   // no booking call at all
    expect(db.tables.tax_receipts).toEqual([]);
    expect(db.calls).toContain("rpc:integrity_event");
  });
  it("0189: a tax day the database defers is not reported as settled", async () => {
    const { calculateTreasury } = await import("./treasury.server");
    village(V);
    db.defer = 1;
    expect((await calculateTreasury(V, "lab")).settled).toBe(false);
    db.defer = 0;
    expect((await calculateTreasury(V, "lab")).settled).toBe(true);
  });
  it("0189: a tax booking refused for an outdated world is repeated once with freshly read inputs and then stands", async () => {
    const { calculateTreasury } = await import("./treasury.server");
    village(V);
    let refused = 0;
    db.rpcFail = (fn) => (fn === "tax_receipts_book" && refused++ === 0 ? "economy world stale" : null);
    const r = await calculateTreasury(V, "lab");
    expect(refused).toBe(2);                                                            // refused once, booked on the second call
    expect(db.tables.tax_receipts.map((x: Row) => x.day).sort()).toEqual([37, 38, 39, 40].sort());
    expect(new Set(db.tables.tax_receipts.map((x: Row) => x.day)).size).toBe(db.tables.tax_receipts.length); // nothing twice
    expect(db.ranges.filter((x) => x.startsWith("seeds")).length).toBe(2);              // the inputs were read again
    expect(db.calls).toContain("rpc:integrity_event");                                  // noted for the administration
    expect(r).toMatchObject({ seed: V, settled: true });
  });
  it("0189: a wedding booking refused for an outdated world books no tax day; a second refusal fails the sync", async () => {
    const { calculateTreasury, WeddingSettlementError } = await import("./treasury.server");
    village(V);
    db.rpcFail = (fn) => (fn === "wedding_settle_v2" ? "economy world stale" : null);
    const e = await calculateTreasury(V, "lab").then(() => null, (x: unknown) => x);
    expect(e).toBeInstanceOf(WeddingSettlementError);
    expect((e as InstanceType<typeof WeddingSettlementError>).reason).toBe("world_stale");
    expect(db.calls.filter((c) => c === "rpc:wedding_settle_v2").length).toBe(2);       // tried again once, not more
    expect(db.calls).not.toContain("rpc:tax_receipts_book");
    expect(db.tables.tax_receipts).toEqual([]);
  });
  it("0189: a village that the database holds in quarantine books no tax day (database refusal)", async () => {
    const { calculateTreasury, WeddingSettlementError } = await import("./treasury.server");
    village(V);
    db.rpcFail = (fn) => (fn === "tax_receipts_book" ? "wedding settlement quarantined" : null);
    const e = await calculateTreasury(V, "lab").then(() => null, (x: unknown) => x);
    expect(e).toBeInstanceOf(WeddingSettlementError);
    expect((e as InstanceType<typeof WeddingSettlementError>).reason).toBe("quarantined");
    expect(db.tables.tax_receipts).toEqual([]);
  });
  it("0189: a database before the migration (no revision table) keeps the former calls unchanged", async () => {
    const { calculateTreasury } = await import("./treasury.server");
    village(V);
    db.noTable = ["village_world_rev", "road_archive"];
    const r = await calculateTreasury(V, "lab");
    expect(db.calls).toContain("rpc:wedding_settle");
    expect(db.calls).toContain("upsert:tax_receipts");
    expect(db.calls).not.toContain("rpc:wedding_settle_v2");
    expect(db.calls).not.toContain("rpc:tax_receipts_book");
    expect(r).toMatchObject({ seed: V, roadArchive: [] });
  });
  it("0189: the treasury answer carries the village's own archived roads and nobody else's", async () => {
    const { calculateTreasury } = await import("./treasury.server");
    village(V);
    db.tables.road_archive = [
      { id: 1, seed_id: V, done_at: "2026-11-20T10:00:00.000+00:00", ended_at: "2026-11-30T08:00:00.123+00:00" },
      { id: 2, seed_id: "other", done_at: "2026-11-21T10:00:00.000+00:00", ended_at: "2026-11-30T08:00:00.123+00:00" },
    ];
    const r = await calculateTreasury(V, "lab");
    expect(r.roadArchive).toEqual([{ at: Date.parse("2026-11-20T10:00:00.000Z"), until: Date.parse("2026-11-30T08:00:00.123Z") }]);
  });
  it("data null without an error aborts instead of counting as an empty page", async () => {
    const { loadEconomyInput } = await import("./treasury.server");
    db.tables.seeds = [{ id: "a", realm: "europe", created_at: "1" }];
    db.nullData = "charters";
    await expect(loadEconomyInput("europe")).rejects.toThrow(/Charters unavailable .*no data/);
  });
  it("rows inserted between two pages never duplicate or drop rows already listed", async () => {
    const { loadEconomyInput } = await import("./treasury.server");
    db.tables.seeds = [{ id: "a", realm: "europe", created_at: "1" }];
    const base = Array.from({ length: 2500 }, (_, i) => ({ id: `p${String(i).padStart(5, "0")}`, seed_id: "a", item: "x", created_at: String(100000 + i) }));
    db.tables.purchases = [...base];
    // after page 1: one row sorting before the cursor (offset paging would repeat a row) and one after
    db.onPage = (t, n) => { if (t === "purchases" && n === 0) db.tables.purchases.push(
      { id: "early", seed_id: "a", item: "x", created_at: "100005" }, { id: "late", seed_id: "a", item: "x", created_at: "999999" }); };
    const w = await loadEconomyInput("europe");
    const got = (w.purchases as Row[]).map(r => r.id as string);
    expect(new Set(got).size).toBe(got.length);
    for (const r of base) expect(got).toContain(r.id);
    expect(got).toContain("late");
    expect(got.length).toBe(2501);
  });
});
