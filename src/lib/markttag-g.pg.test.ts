// FT2-2 Markttag Variante G on the REAL server path against a throw-away PostgreSQL with the complete schema
// (full-schema.testkit.ts). BUILD_MAIL_TEST_PG=postgres://… ; own database. Never point this at a shared or production database.
//
// The trusted server alone decides the size of the sale: big with a finished mill, water mill or bakery (markttag.ts),
// otherwise the small sale to peddlers — never `nosurplus`, never a size the client sent. Rewards and the age rule stay
// with market_guard (migration 0114): 6 small, 15 big, 20 big on a Saturday in the map's zone.
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: Markttag DB tests must run");
const d = BASE ? describe : describe.skip;

const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null, userId: "" }));
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));

// Kontrollierte Welt (only where named): `hide` takes building kinds out of what townTiles reports as finished for one
// village — the one way to show a bakery ALONE, which the real world never has (the water mill or mill, landmark at 168
// growth hours, can neither burn nor be flooded, the bakery follows at 360). Empty by default: every other test sees the
// world unchanged.
const world = vi.hoisted(() => ({ hide: new Map<string, Set<string>>() }));
vi.mock("@/game/households", async (orig) => {
  const a = await orig<typeof import("@/game/households")>();
  return {
    ...a,
    townTiles: (s: import("@/game/world").Seed, seeds: import("@/game/world").Seed[], now: number) => {
      const r = a.townTiles(s, seeds, now), hide = world.hide.get(s.id);
      if (!hide) return r;
      return { ...r, byKind: new Map([...r.byKind].filter(([k]) => !hide.has(k))) };
    },
  };
});

// The server function at its real boundary (market.functions.ts holdMarketSale): input validation (zod), the auth
// middleware and the handler run as the server runs them. Two stand-ins, nothing else: the TanStack compiler is not part
// of vitest, so `.handler(fn)` is given the server function the way the compiled server bundle gives it
// (`handler(extractedFn, serverFn)`), and the Supabase auth middleware hands the test's player and a database client to the
// handler instead of reading a JWT (a database client with the role `authenticated`, as the player's client has).
vi.mock("@tanstack/react-start", async (orig) => {
  const a = await orig<typeof import("@tanstack/react-start")>();
  type B = Record<string, (...x: unknown[]) => unknown>;
  const wrap = (b: B): B => new Proxy(b, {
    get(t, k) {
      const v = t[k as string];
      if (k === "handler") return (fn: unknown) => (v as (...x: unknown[]) => unknown).call(t, Object.assign(async () => { throw new Error("client path not used in this test"); }, {}), fn);
      if (k === "middleware" || k === "inputValidator" || k === "validator") return (...x: unknown[]) => wrap((v as (...y: unknown[]) => B).apply(t, x));
      return v;
    },
  });
  return { ...a, createServerFn: (...x: unknown[]) => wrap((a.createServerFn as unknown as (...y: unknown[]) => B)(...x)) };
});
vi.mock("@/integrations/supabase/auth-middleware", async () => {
  const { createMiddleware } = await import("@tanstack/react-start");
  const { pgSupabase } = await import("./pg-supabase.testkit");
  return { requireSupabaseAuth: createMiddleware({ type: "function" }).server(async ({ next }) => next({ context: { userId: pg.userId, supabase: pgSupabase(pg, "authenticated").supabaseAdmin } })) };
});

const { bookMarket } = await import("./market.server");
const { loadEconomyInput } = await import("./treasury.server");
const { economyWorldAt } = await import("@/game/economy-world");
const { marketBig } = await import("@/game/markttag");
const { inRealm } = await import("@/game/time");
const { townTiles } = await import("@/game/households");
const { holdMarketSale } = await import("./market.functions");
const { runWithStartContext } = await import("@tanstack/start-storage-context");

/** holdMarketSale as the server executes it for a request of `player` (validation, middleware, handler). */
async function callServer(player: string, data: unknown) {
  pg.userId = player;
  const ctx = { request: new Request("http://test/_serverFn"), startOptions: {}, contextAfterGlobalMiddlewares: {}, executedRequestMiddlewares: new Set(), handlerType: "serverFn" as const, getRouter: async () => ({}) as never };
  const out = await runWithStartContext(ctx, () => (holdMarketSale as unknown as { __executeServer: (o: unknown) => Promise<{ result: unknown; error: unknown }> }).__executeServer({ data, method: "POST" }));
  if (out.error) throw out.error;
  return out.result as Awaited<ReturnType<typeof bookMarket>>;
}
const MARKET = ["mill", "watermill", "bakery"];

const DB = "samenland_markttag_g", D = 864e5, H = 3.6e6;
const iso = (t: number) => new Date(t).toISOString();
const url = (name: string) => { const u = new globalThis.URL(BASE!); u.pathname = `/${name}`; return u.toString(); };
let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0x6a2200 + ++n).toString(16).padStart(12, "0")}`;
type V = { id: string; owner: string; realm: string; x: number; y: number; created: number };

d("Markttag Variante G on the trusted server (complete schema, real PostgreSQL)", () => {
  let sql: postgres.Sql;
  let T0 = 0;
  const old: V = { id: uid(), owner: uid(), realm: "europe", x: 525, y: 902, created: 0 };
  const young: V = { id: uid(), owner: uid(), realm: "europe", x: 441, y: 830, created: 0 };
  /** what the server's own world says for the village now (the same function the server uses) */
  const bigNow = async (v: V) => {
    const input = await loadEconomyInput(v.realm, { moves: true });
    const now = Date.now();
    return inRealm(v.realm as "europe", () => { const seeds = economyWorldAt(input, now); return marketBig(seeds.find((s) => s.id === v.id)!, seeds, now); });
  };
  /** the reward market_guard gives for a big sale right now: 20 on a Saturday in Europe/Berlin, else 15 */
  const bigReward = () => (new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", weekday: "short" }).format(new Date()) === "Sat" ? 20 : 15);

  beforeAll(async () => {
    await buildFullSchema(BASE!, DB);
    sql = postgres(url(DB), { max: 4, onnotice: () => {} });
    pg.sql = sql;
    T0 = Date.now();
    old.created = T0 - 40 * D - 7 * H;     // long past the first water mill or mill
    young.created = T0 - 2 * D - 3 * H;    // older than the one day market_guard asks for, but without a market building
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      for (const [i, v] of [old, young].entries())
        await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${v.id}, ${v.owner}, 'Test', ${`Markt ${i + 1}`}, ${v.x}, ${v.y}, ${v.realm}, ${iso(v.created)})`;
    });
  }, 600000);
  afterAll(async () => { await sql?.end(); if (BASE) await dropDatabase(BASE, DB); });

  it("G1 with a finished market building the server books the big sale (15, Saturday 20), small = false", async () => {
    expect(await bigNow(old)).toBe(true);
    const r = await bookMarket(old.id, old.realm, old.owner);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.row.reward).toBe(bigReward());
    const [row] = await sql`select small, reward from public.market_sales where id = ${r.row.id}`;
    expect(row).toEqual({ small: false, reward: bigReward() });
  });

  it("G2 without such a building the server books the small sale (6) instead of refusing it", async () => {
    expect(await bigNow(young)).toBe(false);
    const r = await bookMarket(young.id, young.realm, young.owner);
    expect(r).toMatchObject({ ok: true, row: { reward: 6 } });
    if (!r.ok) return;
    const [row] = await sql`select small from public.market_sales where id = ${r.row.id}`;
    expect(row!["small"]).toBe(true);
  });

  it("G3 the rest of the market rules stay: one sale per village and day (answered as \"today\", FT2-3)", async () => {
    expect(await bookMarket(old.id, old.realm, old.owner)).toEqual({ ok: false, code: "today" });
    expect(await bookMarket(young.id, young.realm, young.owner)).toEqual({ ok: false, code: "today" });
    const [c] = await sql`select count(*)::int c from public.market_sales where seed_id in (${old.id}, ${young.id})`;
    expect(c!["c"]).toBe(2);
  });

  it("G4 a village the server cannot find throws, nothing is booked", async () => {
    const ghost = uid();
    await expect(bookMarket(ghost, "europe", uid())).rejects.toThrow(/Missing village/);
    const [c] = await sql`select count(*)::int c from public.market_sales where seed_id = ${ghost}`;
    expect(c!["c"]).toBe(0);
  });
});

// ── Nachprüfung PR #194 ────────────────────────────────────────────────────────────────────────────────────────────────
// Each case below gets its own throw-away database (one sale per village and UTC day; villages of other cases must not be
// neighbours). The villages are fixed seeds found in the real world of map europe (alone on their part of the map); the
// server's clock is set to the instant of the case (only Date is faked — the database keeps its own clock, so market_guard
// books today's day and reward). Every case first proves its world on the server's own path, then books through bookMarket.
const C0 = Date.parse("2026-03-02T00:00:00Z");
type Case = { id: string; owner: string; x: number; y: number; created: number; bought?: { item: string; at: number; x: number; y: number }[] };
const village = (n: number, x: number, y: number, extra: Partial<Case> = {}): Case =>
  ({ id: `00000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`, owner: `00000000-0000-4000-9000-${n.toString(16).padStart(12, "0")}`, x, y, created: C0, ...extra });
const W9 = village(9, 448, 120), M5 = village(5, 284, 120), F36E = village(0x36e, 284, 120);   // water mill / mill / bakery fire
const R0A9 = village(0xa9, 448, 120, { bought: [{ item: "millrow", at: C0 + 50 * H, x: 451, y: 123 }] });

/** world and booking of one village at instant `t`, in its own database */
async function marketCase(name: string, v: Case, t: number, hide?: string[]) {
  const db = `samenland_markt_${name}_${process.pid}`;
  const sql = postgres(await buildFullSchema(BASE!, db), { max: 4, onnotice: () => {} });
  pg.sql = sql;
  try {
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${v.id}, ${v.owner}, 'Test', ${"Markt " + name}, ${v.x}, ${v.y}, 'europe', ${iso(v.created)})`;
      for (const b of v.bought ?? []) await tx`insert into public.purchases (seed_id, user_id, item, cost, x, y, created_at) values (${v.id}, ${v.owner}, ${b.item}, 0, ${b.x}, ${b.y}, ${iso(b.at)})`;
    });
    if (hide) world.hide.set(v.id, new Set(hide));
    vi.useFakeTimers({ toFake: ["Date"], now: t });
    const input = await loadEconomyInput("europe", { moves: true });
    const seen = inRealm("europe", () => {
      const seeds = economyWorldAt(input, t), s = seeds.find((x) => x.id === v.id)!;
      const { byKind, sites } = townTiles(s, seeds, t);
      const at = (k: string) => (byKind.get(k as never) ?? []).length;
      return {
        finished: MARKET.filter((k) => at(k) > 0),
        millrow: at("millrow"),
        sites: sites.map(([x, y]) => [x, y] as const),
        big: marketBig(s, seeds, t),
      };
    });
    const r = await bookMarket(v.id, "europe", v.owner);
    vi.useRealTimers();
    const rows = await sql`select small, reward from public.market_sales where seed_id = ${v.id}`;
    return { seen, r, rows };
  } finally {
    vi.useRealTimers();
    world.hide.clear();
    await sql.end();
    await dropDatabase(BASE!, db);
  }
}
const today = () => (new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", weekday: "short" }).format(new Date()) === "Sat" ? 20 : 15);

d("Markttag G – jeder Marktbau einzeln auf dem Serverpfad (bookMarket → loadEconomyInput → economyWorldAt → marketBig)", () => {
  it("Wassermühle (watermill) allein fertig → großer Verkauf", async () => {
    const { seen, r, rows } = await marketCase("wasser", W9, C0 + 484 * H);
    expect(seen.finished).toEqual(["watermill"]);
    expect(seen.big).toBe(true);
    expect(r.ok).toBe(true);
    expect(rows).toEqual([{ small: false, reward: today() }]);
  });
  it("Windmühle (mill) allein fertig → großer Verkauf", async () => {
    const { seen, r, rows } = await marketCase("wind", M5, C0 + 484 * H);
    expect(seen.finished).toEqual(["mill"]);
    expect(r.ok).toBe(true);
    expect(rows).toEqual([{ small: false, reward: today() }]);
  });
  it("Bäckerei (bakery): in der echten Welt steht sie nie allein; fertig zählt sie mit", async () => {
    const { seen, rows } = await marketCase("baeckerei_echt", M5, C0 + 1030 * H);
    expect(seen.finished).toEqual(["mill", "bakery"]);
    expect(rows).toEqual([{ small: false, reward: today() }]);
  });
  it("Bäckerei (bakery) allein fertig (kontrollierte Welt: Windmühle ausgeblendet) → großer Verkauf", async () => {
    const { seen, r, rows } = await marketCase("baeckerei", M5, C0 + 1030 * H, ["mill", "watermill"]);
    expect(seen.finished).toEqual(["bakery"]);
    expect(seen.big).toBe(true);
    expect(r.ok).toBe(true);
    expect(rows).toEqual([{ small: false, reward: today() }]);
  });
  it("Gegenprobe der kontrollierten Welt: dieselbe Ausblendung ohne Bäckerei → kleiner Verkauf", async () => {
    const { seen, rows } = await marketCase("gegenprobe", M5, C0 + 484 * H, ["mill", "watermill"]);
    expect(seen.finished).toEqual([]);
    expect(rows).toEqual([{ small: true, reward: 6 }]);
  });
});

d("Markttag G – was nicht zählt (Serverpfad)", () => {
  it("Baustelle: die Wassermühle im Bau zählt nicht → kleiner Verkauf", async () => {
    const { seen, rows } = await marketCase("baustelle", W9, C0 + 454 * H);
    expect(seen.finished).toEqual([]);
    expect(seen.sites.length).toBeGreaterThan(0);
    expect(rows).toEqual([{ small: true, reward: 6 }]);
  });
  it("unfertiger Wiederaufbau: die abgebrannte Bäckerei ist Baustelle, nicht fertig; groß nur wegen der Windmühle", async () => {
    const t = Date.parse("2026-04-20T17:00:00Z");
    const { seen, rows } = await marketCase("wiederaufbau", F36E, t);
    expect(seen.finished).toEqual(["mill"]);                       // die Bäckerei fehlt unter den fertigen Bauten
    expect(seen.sites).toContainEqual([282, 122]);                 // … und steht als Wiederaufbau unter den Baustellen
    expect(rows).toEqual([{ small: false, reward: today() }]);
  });
  it("unfertiger Wiederaufbau allein (kontrollierte Welt: Windmühle ausgeblendet) → kleiner Verkauf", async () => {
    const { seen, rows } = await marketCase("wiederaufbau_allein", F36E, Date.parse("2026-04-20T17:00:00Z"), ["mill", "watermill"]);
    expect(seen.finished).toEqual([]);
    expect(seen.sites).toContainEqual([282, 122]);
    expect(rows).toEqual([{ small: true, reward: 6 }]);
  });
  it("Windmühlenreihe (millrow) fertig, sonst kein Marktbau → kleiner Verkauf", async () => {
    const { seen, rows } = await marketCase("muehlenreihe", R0A9, C0 + 300 * H);
    expect(seen.millrow).toBe(1);
    expect(seen.finished).toEqual([]);
    expect(rows).toEqual([{ small: true, reward: 6 }]);
  });
  it("kein Marktbau → kleiner Verkauf", async () => {
    const { seen, rows } = await marketCase("ohne", W9, C0 + 300 * H);
    expect(seen.finished).toEqual([]);
    expect(seen.sites).toEqual([]);
    expect(rows).toEqual([{ small: true, reward: 6 }]);
  });
});

d("Markttag G – alte Clients: `small` wird an der Serverfunktion angenommen und ignoriert", () => {
  const DBC = `samenland_markt_clients_${process.pid}`;
  let sql: postgres.Sql;
  const now0 = Date.now();
  // two villages with a finished market building (40 days old) and two without (2 days old), far apart on map europe
  const withMill = [village(0xc1, 448, 120, { created: now0 - 40 * D - 7 * H }), village(0xc2, 284, 120, { created: now0 - 40 * D - 7 * H })];
  const without = [village(0xc3, 612, 120, { created: now0 - 2 * D - 3 * H }), village(0xc4, 530, 300, { created: now0 - 2 * D - 3 * H })];
  beforeAll(async () => {
    sql = postgres(await buildFullSchema(BASE!, DBC), { max: 4, onnotice: () => {} });
    pg.sql = sql;
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      for (const v of [...withMill, ...without])
        await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${v.id}, ${v.owner}, 'Test', ${"Client " + v.x}, ${v.x}, ${v.y}, 'europe', ${iso(v.created)})`;
    });
    const input = await loadEconomyInput("europe", { moves: true }), t = Date.now();
    const big = inRealm("europe", () => { const seeds = economyWorldAt(input, t); return [...withMill, ...without].map((v) => marketBig(seeds.find((s) => s.id === v.id)!, seeds, t)); });
    expect(big).toEqual([true, true, false, false]);   // the world as the server sees it
  }, 600000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DBC); });
  const small = async (v: Case) => (await sql`select small, reward from public.market_sales where seed_id = ${v.id}`)[0];

  it("Dorf MIT fertigem Marktbau, Client sendet small: true → großer Verkauf", async () => {
    const r = await callServer(withMill[0]!.owner, { seed: withMill[0]!.id, small: true });
    expect(r.ok).toBe(true);
    expect(await small(withMill[0]!)).toEqual({ small: false, reward: today() });
  });
  it("Dorf MIT fertigem Marktbau, Client sendet small: false → großer Verkauf", async () => {
    const r = await callServer(withMill[1]!.owner, { seed: withMill[1]!.id, small: false });
    expect(r.ok).toBe(true);
    expect(await small(withMill[1]!)).toEqual({ small: false, reward: today() });
  });
  it("Dorf OHNE Marktbau, Client sendet small: false → nur kleiner Verkauf", async () => {
    const r = await callServer(without[0]!.owner, { seed: without[0]!.id, small: false });
    expect(r).toMatchObject({ ok: true, row: { reward: 6 } });
    expect(await small(without[0]!)).toEqual({ small: true, reward: 6 });
  });
  it("Dorf OHNE Marktbau, Client sendet small: true → kleiner Verkauf", async () => {
    const r = await callServer(without[1]!.owner, { seed: without[1]!.id, small: true });
    expect(r.ok).toBe(true);
    expect(await small(without[1]!)).toEqual({ small: true, reward: 6 });
  });
  it("die Eingabeprüfung läuft wirklich: ein fremdes Dorf ist verboten, ein falscher Typ wird abgelehnt, nichts gebucht", async () => {
    await expect(callServer(without[0]!.owner, { seed: withMill[0]!.id, small: true })).rejects.toThrow(/Forbidden/);
    await expect(callServer(withMill[1]!.owner, { seed: withMill[1]!.id, small: "ja" })).rejects.toThrow(/"small"[\s\S]*boolean|boolean[\s\S]*"small"/);
    await expect(callServer(withMill[1]!.owner, { seed: "kein-dorf" })).rejects.toThrow(/"seed"[\s\S]*(uuid|UUID)|(uuid|UUID)[\s\S]*"seed"/);
    const [c] = await sql`select count(*)::int c from public.market_sales`;
    expect(c!["c"]).toBe(4);
  });
});
