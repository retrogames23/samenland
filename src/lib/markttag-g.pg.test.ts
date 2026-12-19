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

const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null }));
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));

const { bookMarket } = await import("./market.server");
const { loadEconomyInput } = await import("./treasury.server");
const { economyWorldAt } = await import("@/game/economy-world");
const { marketBig } = await import("@/game/markttag");
const { inRealm } = await import("@/game/time");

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

  it("G3 the rest of the market rules stay: one sale per village and day", async () => {
    expect(await bookMarket(old.id, old.realm, old.owner)).toEqual({ ok: false, code: "fail" });
    expect(await bookMarket(young.id, young.realm, young.owner)).toEqual({ ok: false, code: "fail" });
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
