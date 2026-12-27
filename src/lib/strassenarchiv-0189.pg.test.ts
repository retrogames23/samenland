// Migration 0189 (Straßenarchiv, einheitliche Bauzeit, Weltstand-Marke, Hochzeitsintegrität) against a throw-away
// PostgreSQL with the COMPLETE schema (full-schema.testkit.ts: every journal migration, files unchanged).
// BUILD_MAIL_TEST_PG=postgres://… ; own databases. Never point this at a shared or production database.
//
// The real deletion functions run with their real roles (abandon_village as the player, purge_user_data as
// service_role). The real server code (loadEconomyInput, economyWorldAt, settleWeddings, calculateTreasury, the wedding
// audit) runs against the database through pg-supabase.testkit.ts — as service_role, so its rights are the server's.
//
// Test names start with their group:
//   A  Straßenarchiv        B  Buchungssicherheit        C  Hochzeitsintegrität
//   D  Bauzeit              H  die vier historischen Fälle        M  die Migration selbst
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";
import type { Seed } from "@/game/world";
import { MAP, roadHours, roadDone } from "@/game/world";
import { civicWealth } from "@/game/prosperity";
import { weddingCalendar } from "@/game/weddings";
import { planReceipts } from "@/game/wedding-receipts";
import { economyWorldAt } from "@/game/economy-world";
import { setRealm } from "@/game/time";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: 0189 DB tests must run");
const d = BASE ? describe : describe.skip;

const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null }));
vi.mock("@/game/versorgung/kopplung", async (echt) => (await import("./kopplung.testkit")).nurLab(await echt()));   // the uncoupled path
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));
// tax formulas are out of scope here: the booking path is
vi.mock("@/game/resident-tax", () => ({ residentTax: () => ({ population: 5, households: 2, income: 3 }) }));

const { loadEconomyInput, settleWeddings, weddingSettlementProblem, calculateTreasury, bookedReceipts, activeQuarantine, resetWeddingSwitchCache,
  isWorldStale, WeddingSettlementError } = await import("./treasury.server");
const { auditWeddings, auditVillage } = await import("./wedding-audit.server");
const { WORLD_READS } = await import("./treasury.server");
const { bookNothilfe, certifyRank, settleBeforeSpendById } = await import("./treasury.server");
const { bookEncounter } = await import("./encounter.server");
const { bookMarket } = await import("./market.server");
const { certifyCivicPlace } = await import("./civic-place.server");
const { sweepWeddings } = await import("./wedding-sweep.server");

const TAG = "0189_strassenarchiv_wirtschaftsintegritaet", PREV = "0188_steingrube_umsetzen";
const D = 864e5, H = 3.6e6, MIN = 6e4;
const FOOD = "array['fisher','hunter','granary','dairy']";
/** jsonb parameters go to postgres.js as they are (it serializes them from the ::jsonb cast) */
const j = <T,>(x: T) => x;
const iso = (t: number) => new Date(t).toISOString();
let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0x189000 + ++n).toString(16).padStart(12, "0")}`;
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);
const url = (name: string) => { const u = new globalThis.URL(BASE!); u.pathname = `/${name}`; return u.toString(); };

type V = { id: string; owner: string; created: number; realm: string; x: number; y: number };

/** Fixture and query helpers bound to one database. */
function kit(sql: postgres.Sql) {
  /** next free patch per map (every realm is a map of its own) */
  const spots = new Map<string, number>();
  /** A village with owner, placed on its own patch of the map (far from every other test village unless x/y are given). */
  const village = async (o: { id?: string; name?: string; ageDays?: number; created?: number; realm?: string; x?: number; y?: number; owner?: string } = {}): Promise<V> => {
    const id = o.id ?? uid(), owner = o.owner ?? uid(), realm = o.realm ?? "europe", created = o.created ?? Date.now() - (o.ageDays ?? 10) * D;
    const placed = o.x !== undefined && o.y !== undefined, k = spots.get(realm) ?? 0;
    if (!placed) spots.set(realm, k + 1);
    const x = o.x ?? 20 + (k % 12) * 40, y = o.y ?? 20 + Math.floor(k / 12) * 36;
    if (y > 500) throw new Error("test map full");
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at)
        values (${id}, ${owner}, 'Test', ${o.name ?? "Dorf " + k}, ${x}, ${y}, ${realm}, ${iso(created)})`;
    });
    return { id, owner, created, realm, x, y };
  };
  /** A neighbour `dx, dy` tiles away from `v` (same map). */
  const neighbour = (v: V, dx: number, dy: number, o: { ageDays?: number; created?: number; owner?: string; realm?: string; id?: string; name?: string } = {}) =>
    village({ ...o, realm: o.realm ?? v.realm, x: v.x + dx, y: v.y + dy, ...(o.created === undefined && o.ageDays === undefined ? { created: v.created } : {}) });
  /** A road decision of `a` towards `b` at `at` (around the guard, with a chosen instant; `micros` adds microseconds). */
  const road = async (a: V, b: V, at: number, micros = 0) => {
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx.unsafe(`insert into public.first_roads (seed_id, target_id, user_id, created_at) values ($1, $2, $3, $4::timestamptz + $5 * interval '1 microsecond')`,
        [a.id, b.id, a.owner, iso(at), micros] as never[]);
    });
  };
  const buy = async (v: V, item: string, at: number) => {
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.owner}, ${item}, 0, ${iso(at)})`;
    });
  };
  /** The player gives up his village (the real function, the real role). */
  const abandon = (v: V, tx0?: postgres.TransactionSql) => {
    const go = async (tx: postgres.TransactionSql) => {
      await tx`select set_config('test.uid', ${v.owner}, true), set_config('test.role', 'authenticated', true)`;
      await tx.unsafe("set local role authenticated");
      await tx`select public.abandon_village(${v.id})`;
      await tx.unsafe("reset role");
    };
    return tx0 ? go(tx0) : sql.begin(go);
  };
  /** Account deletion / inactivity purge (the real function as the trusted server). */
  const purge = (owner: string) => sql.begin(async (tx) => {
    await tx.unsafe("set local role service_role");
    await tx`select public.purge_user_data(${owner})`;
  });
  /** A village disappears as it did BEFORE migration 0189: its roads are gone without an archive (triggers off). */
  const vanishLegacy = (v: V) => sql.begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`delete from public.first_roads where seed_id = ${v.id} or target_id = ${v.id}`;
    await tx`delete from public.purchases where seed_id = ${v.id}`;
    await tx`delete from public.seeds where id = ${v.id}`;
  });
  const asServer = (f: (tx: postgres.TransactionSql) => Promise<unknown>) => err(sql.begin(async (tx) => { await tx.unsafe("set local role service_role"); await f(tx); }));
  const asRole = (role: string, f: (tx: postgres.TransactionSql) => Promise<unknown>) => err(sql.begin(async (tx) => { await tx.unsafe(`set local role ${role}`); await f(tx); }));

  const wealth = async (v: V | string, ts: number[]): Promise<number[]> => {
    const id = typeof v === "string" ? v : v.id, out: number[] = [];
    for (const t of ts) out.push((await sql.unsafe(`select public.village_civic_wealth($1, $2::timestamptz) w`, [id, iso(t)] as never[]))[0]!["w"] as number);
    return out;
  };
  const sqlWeddings = async (v: V, at: number): Promise<[number, number][]> =>
    (await sql.unsafe(`select t, dowry from public.village_wedding_list($1, $2::timestamptz, ${FOOD}) order by t`, [v.id, iso(at)] as never[]))
      .map((r) => [(r["t"] as Date).getTime(), r["dowry"] as number]);
  const balance = async (v: V) => (await sql`select public.village_balance(${v.id}) b`)[0]!["b"] as number;
  const archive = async (v: V | string): Promise<{ done: number; ended: number }[]> =>
    (await sql`select done_at, ended_at from public.road_archive where seed_id = ${typeof v === "string" ? v : v.id} order by done_at, id`)
      .map((r) => ({ done: (r["done_at"] as Date).getTime(), ended: (r["ended_at"] as Date).getTime() }));
  const rev = async (v: V | string) => Number((await sql`select coalesce((select rev from public.village_world_rev where seed_id = ${typeof v === "string" ? v : v.id}), 0) r`)[0]!["r"]);
  const roadDoneSql = async (a: V, b: V) => ((await sql`select public.road_done(${a.id}, ${b.id}) t`)[0]!["t"] as Date | null)?.getTime() ?? null;
  const integrity = async () => Object.fromEntries((await sql`select pruefung, fehler from public.economy_integrity_check()`).map((r) => [r["pruefung"] as string, Number(r["fehler"])]));
  const rowsOf = async (table: string, where = "") => (await sql.unsafe(`select coalesce(string_agg(x::text, '|' order by x::text), '') s from public.${table} x ${where}`))[0]!["s"] as string;
  const snapshot = async (tables: string[]) => { const h = createHash("sha256"); for (const t of tables) h.update(t + ":" + await rowsOf(t)); return h.digest("hex"); };

  /** The village as the trusted server sees it right now (real loadEconomyInput + economyWorldAt). */
  const tsSeed = async (v: V, now = Date.now()): Promise<Seed> => {
    const input = await loadEconomyInput(v.realm);
    setRealm(v.realm as import("@/game/time").Realm);
    const s = economyWorldAt(input, now).find((x) => x.id === v.id);
    if (!s) throw new Error("village not in the server world");
    return s;
  };
  const tsWeddings = (s: Seed, at: number): [number, number][] => weddingCalendar(s, at).map((w) => [w.at, w.dowry]);
  return { village, neighbour, road, buy, abandon, purge, vanishLegacy, asServer, asRole, wealth, sqlWeddings, balance, archive, rev, roadDoneSql, integrity, rowsOf, snapshot, tsSeed, tsWeddings };
}

d("0189 Straßenarchiv, Buchungssicherheit und Hochzeitsintegrität (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `sa189_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql;
  let k: ReturnType<typeof kit>;
  /** booked money records; the completeness proof (wedding_settlement) moves its instant with every settlement and is compared only where none runs */
  const MONEY = ["wedding_receipts", "tax_receipts", "purchases"], PROOF = [...MONEY, "wedding_settlement"];

  beforeAll(async () => {
    await buildFullSchema(BASE!, DB);
    sql = postgres(url(DB), { max: 6, onnotice: () => {} });
    pg.sql = sql;
    // live has this table (purge_user_data deletes from it) but no migration creates it — stand-in only
    await sql.unsafe("create table if not exists public.build_mail (user_id uuid primary key, enabled boolean, lang text)");
    await sql.unsafe("insert into public.tax_cutover (singleton, at) values (true, now() - interval '3 days') on conflict do nothing");
    k = kit(sql);
    resetWeddingSwitchCache();
  }, 300000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DB); });
  afterEach(() => { pg.before = null; });

  /** S with a finished road to each neighbour; returns the instants worth looking at. */
  const linked = async (o: { ageDays?: number; neighbours?: number; realm?: string } = {}) => {
    const s = await k.village({ ageDays: o.ageDays ?? 10, ...(o.realm ? { realm: o.realm } : {}) });
    const ns: V[] = [];
    for (let i = 0; i < (o.neighbours ?? 2); i++) {
      const nb = await k.neighbour(s, 3 + i, 4);            // 5 … tiles: the minimum build time of 8 hours
      // odd neighbours decide towards S, even ones are decided by S: both directions count
      if (i % 2) await k.road(nb, s, s.created + (i + 1) * 3 * H); else await k.road(s, nb, s.created + (i + 1) * 3 * H);
      ns.push(nb);
    }
    return { s, ns };
  };

  // =================================================== A Straßenarchiv ===================================================
  it("A1 abandon_village: the survivor keeps every historic wealth value, dowry and wedding instant; the road ends at the deletion", async () => {
    const { s, ns } = await linked({ ageDays: 10 });
    const [n1, n2] = ns as [V, V];
    const done1 = (await k.roadDoneSql(s, n1))!;
    expect(done1).toBe(s.created + 3 * H + 8 * H);
    const now0 = Date.now();
    const T = [done1 - 1, done1, s.created + 2 * D, s.created + 5 * D, s.created + 8 * D, now0 - 1000];
    const w0 = await k.wealth(s, T), wed0 = await k.sqlWeddings(s, now0), bal0 = await k.balance(s);
    expect(w0[0]! + 10).toBe(w0[1]);                                              // the road counts from its finish on
    expect(wed0[0]).toEqual([s.created + 2 * D, Math.floor(20 + 0.6 * w0[2]!)]);
    const before = await k.tsSeed(s, now0);
    expect(T.map((t) => civicWealth(before, t))).toEqual(w0);                     // SQL = TypeScript before the deletion
    expect(k.tsWeddings(before, now0)).toEqual(wed0);

    await k.abandon(n1);

    const a = await k.archive(s);
    expect(a.length).toBe(1);
    expect(a[0]!.done).toBe(done1);                                               // the binding finish = what road_done said
    expect(a[0]!.ended).toBeGreaterThan(now0);
    expect(a[0]!.ended).toBeLessThanOrEqual(Date.now() + 2);
    expect(await k.archive(n1)).toEqual([]);                                      // nothing left of the deleted village
    expect(await k.rev(s)).toBe(1);
    expect(await k.rev(n2)).toBe(0);                                              // an uninvolved village is untouched
    expect(await k.wealth(s, T)).toEqual(w0);                                     // history unchanged
    expect(await k.sqlWeddings(s, now0)).toEqual(wed0);
    expect(await k.balance(s)).toBe(bal0);
    const later = a[0]!.ended + 5000;
    expect((await k.wealth(s, [later]))[0]).toBe(w0[5]! - 10);                    // after the deletion the road is gone
    const after = await k.tsSeed(s, later);
    expect(after.worldRev).toBe(1);
    expect([...T, a[0]!.ended - 1, a[0]!.ended, later].map((t) => civicWealth(after, t)))
      .toEqual(await k.wealth(s, [...T, a[0]!.ended - 1, a[0]!.ended, later]));    // SQL = TypeScript after it, at every instant
    expect(k.tsWeddings(after, now0)).toEqual(wed0);
    expect(await k.integrity()).toEqual(expect.objectContaining({ archiv_ohne_dorf: 0, marke_ohne_dorf: 0, archiv_ohne_marke: 0, strasse_ohne_dorf: 0 }));
  });

  it("A2 purge_user_data (account deletion and inactivity purge): the same, for a road decided by the neighbour", async () => {
    const { s, ns } = await linked({ ageDays: 9 });
    const [n1, n2] = ns as [V, V];
    const done2 = (await k.roadDoneSql(n2, s))!, now0 = Date.now();
    const T = [done2 - 1, done2, s.created + 2 * D, s.created + 6 * D, now0 - 1000];
    const w0 = await k.wealth(s, T), wed0 = await k.sqlWeddings(s, now0);
    await k.purge(n2.owner);
    expect((await sql`select 1 from public.seeds where id = ${n2.id}`).length).toBe(0);
    const a = await k.archive(s);
    expect(a.map((r) => r.done)).toEqual([done2]);
    expect(await k.wealth(s, T)).toEqual(w0);
    expect(await k.sqlWeddings(s, now0)).toEqual(wed0);
    const seed = await k.tsSeed(s);
    expect(T.map((t) => civicWealth(seed, t))).toEqual(w0);
    // the living road to n1 is untouched
    expect(await k.roadDoneSql(s, n1)).toBe(s.created + 3 * H + 8 * H);
    expect((await k.wealth(s, [Date.now() + 5000]))[0]).toBe(w0[4]! - 10);
  });

  it("A3 several villages of one account (two maps, linked to each other and to others): every survivor keeps its road, nothing of the account is left", async () => {
    const owner = uid();
    const u1 = await k.village({ owner, realm: "europe", ageDays: 8 }), u2 = await k.village({ owner, realm: "lab", ageDays: 8 });
    const s1 = await k.neighbour(u1, 6, 0), s2 = await k.neighbour(u2, 0, 6);
    await k.road(u1, s1, u1.created + 2 * H); await k.road(s1, u1, u1.created + 4 * H);   // both sides: the rest halves
    await k.road(s2, u2, u2.created + 2 * H);
    await k.road(u1, u2, u1.created + 5 * H); await k.road(u2, u1, u1.created + 5 * H);   // the account's own villages, linked
    const d1 = (await k.roadDoneSql(u1, s1))!, d2 = (await k.roadDoneSql(u2, s2))!;
    expect(d1).toBe(u1.created + 4 * H + 3 * H);                                           // 8 h from 2 h; joined at 4 h: 6 h left, halved
    await k.purge(owner);
    expect((await k.archive(s1)).map((r) => r.done)).toEqual([d1]);
    expect((await k.archive(s2)).map((r) => r.done)).toEqual([d2]);
    expect(await k.archive(u1)).toEqual([]); expect(await k.archive(u2)).toEqual([]);
    expect(Number((await sql`select count(*) c from public.road_archive a where not exists (select 1 from public.seeds s where s.id = a.seed_id)`)[0]!["c"])).toBe(0);
    expect(Number((await sql`select count(*) c from public.village_world_rev v where v.seed_id in (${u1.id}, ${u2.id})`)[0]!["c"])).toBe(0);
    expect([await k.rev(s1), await k.rev(s2)]).toEqual([1, 1]);
    for (const [name, bad] of Object.entries(await k.integrity())) expect(bad, name).toBe(0);
  });

  it("A4 directed rows and duplicates: one archive row per survivor, built from the earliest decision of each side — whatever the row order", async () => {
    const results: number[] = [];
    for (const order of [0, 1]) {
      const s = await k.village({ ageDays: 6 }), nb = await k.neighbour(s, 0, 20);         // 20 tiles: 10 hours
      const t0 = s.created + 10 * H, t1 = s.created + 14 * H;                               // joined after 4 h: 6 h left, halved
      const rows: [V, V, number][] = [[s, nb, t0], [nb, s, t1], [s, nb, t0 + 30 * MIN], [nb, s, t1 + 2 * H], [s, nb, t0 + 5 * H]];
      for (const [a, b, at] of order ? [...rows].reverse() : rows) await k.road(a, b, at);
      const done = (await k.roadDoneSql(s, nb))!;
      expect(done).toBe(t1 + 3 * H);
      await k.abandon(nb);
      const a = await k.archive(s);
      expect(a.length).toBe(1);
      expect(a[0]!.done).toBe(done);
      results.push(a[0]!.done - s.created);
    }
    expect(results[0]).toBe(results[1]);
  });

  it("A4 a road is removed only as a whole pair: a partial deletion is refused and leaves everything as it was", async () => {
    const s = await k.village({ ageDays: 6 }), nb = await k.neighbour(s, 5, 0);
    await k.road(s, nb, s.created + H); await k.road(nb, s, s.created + 2 * H);
    const done = await k.roadDoneSql(s, nb);
    expect(await err(sql`delete from public.first_roads where seed_id = ${s.id} and target_id = ${nb.id}`)).toMatch(/roads are removed only as a whole pair/);
    expect(Number((await sql`select count(*) c from public.first_roads where seed_id in (${s.id}, ${nb.id})`)[0]!["c"])).toBe(2);
    expect(await k.roadDoneSql(s, nb)).toBe(done);
    expect(await k.archive(s)).toEqual([]);
    expect(await k.rev(s)).toBe(0);
  });

  it("A5 an unfinished road lapses with its partner: no archive row, but the survivor's world revision moves", async () => {
    const s = await k.village({ ageDays: 6 }), nb = await k.neighbour(s, 5, 0);
    await k.road(s, nb, Date.now() - 2 * H);                                                // 8 hours needed, 2 passed
    const T = [s.created + 2 * D, Date.now() - 1000], w0 = await k.wealth(s, T);
    await k.abandon(nb);
    expect(await k.archive(s)).toEqual([]);
    expect(await k.rev(s)).toBe(1);
    expect(await k.wealth(s, T)).toEqual(w0);
    expect((await k.wealth(s, [Date.now() + 10 * H]))[0]).toBe(w0[1]);                      // it never comes to count
  });

  it("A6 the exact boundary: counts at done_at and one millisecond before ended_at, not before done_at and not at ended_at — SQL and TypeScript alike", async () => {
    const { s, ns } = await linked({ ageDays: 6, neighbours: 1 });
    await k.abandon(ns[0]!);
    const [a] = await k.archive(s);
    const T = [a!.done - 1, a!.done, a!.ended - 1, a!.ended, a!.ended + 1];
    const w = await k.wealth(s, T);
    // the village crosses no age step between the two ends of each pair, so the only difference is the road
    expect([w[1]! - w[0]!, w[2]! - w[3]!, w[4]! - w[3]!]).toEqual([10, 10, 0]);
    const seed = await k.tsSeed(s);
    expect(seed.civicRoads).toEqual([{ at: a!.done, until: a!.ended }]);
    expect(T.map((t) => civicWealth(seed, t))).toEqual(w);
    // stored on full milliseconds, so the microseconds of a database instant never decide differently from TypeScript
    expect(Number((await sql`select count(*) c from public.road_archive where done_at <> date_trunc('milliseconds', done_at) or ended_at <> date_trunc('milliseconds', ended_at)`)[0]!["c"])).toBe(0);
    expect((await sql.unsafe(`select public.village_civic_wealth($1, $2::timestamptz - interval '1 microsecond') w`, [s.id, iso(a!.ended)] as never[]))[0]!["w"]).toBe(w[2]);
  });

  it("A7 both villages of a road deleted, one after the other and in one transaction: no rows without a village, no bonus for anyone gone", async () => {
    // one after the other; a third village T linked to S keeps S's road when S goes
    const s = await k.village({ ageDays: 6 }), nb = await k.neighbour(s, 5, 0), t = await k.neighbour(s, 0, 5);
    await k.road(s, nb, s.created + H); await k.road(t, s, s.created + H);
    await k.abandon(nb);
    expect((await k.archive(s)).length).toBe(1);
    await k.abandon(s);
    expect(await k.archive(s)).toEqual([]);                                                 // gone with the village (CASCADE)
    expect((await k.archive(t)).map((r) => r.done)).toEqual([s.created + 9 * H]);
    // in one transaction
    const a = await k.village({ ageDays: 6 }), b = await k.neighbour(a, 5, 0);
    await k.road(a, b, a.created + H);
    await sql.begin(async (tx) => { await k.abandon(a, tx); await k.abandon(b, tx); });
    expect(Number((await sql`select count(*) c from public.road_archive where seed_id in (${a.id}, ${b.id})`)[0]!["c"])).toBe(0);
    expect(Number((await sql`select count(*) c from public.village_world_rev where seed_id in (${a.id}, ${b.id})`)[0]!["c"])).toBe(0);
    for (const [name, bad] of Object.entries(await k.integrity())) expect(bad, name).toBe(0);
  });

  it("A8 no double points: living and archived roads share the cap of 30, and an archived road never counts twice", async () => {
    const { s, ns } = await linked({ ageDays: 6, neighbours: 4 });
    const t = Date.now() - 1000, base = (await k.wealth(s, [s.created + H]))[0]!;          // before any road: no road points
    const stage = (await k.wealth(s, [t]))[0]! - 30;                                        // four finished roads: capped at 30
    await k.abandon(ns[0]!);                                                                // three living + one archived
    expect((await k.wealth(s, [t]))[0]).toBe(stage + 30);
    const later = () => Date.now() + 2000;
    expect((await k.wealth(s, [later()]))[0]).toBe(stage + 30);                             // three living ones still fill the cap
    await k.abandon(ns[1]!);
    expect((await k.wealth(s, [later()]))[0]).toBe(stage + 20);                             // two living, two ended
    expect((await k.wealth(s, [t]))[0]).toBe(stage + 30);                                   // history: four roads, capped
    expect((await k.archive(s)).length).toBe(2);
    const seed = await k.tsSeed(s);
    expect([t, later()].map((x) => civicWealth(seed, x))).toEqual(await k.wealth(s, [t, later()]));
    expect(base).toBeLessThan(stage + 30);
  });

  it("A9 a deletion that is rolled back leaves no archive row and no revision", async () => {
    const { s, ns } = await linked({ ageDays: 6, neighbours: 1 });
    const before = await k.snapshot(["road_archive", "village_world_rev", "first_roads", "seeds"]);
    await expect(sql.begin(async (tx) => {
      await k.abandon(ns[0]!, tx);
      expect((await tx`select 1 from public.road_archive where seed_id = ${s.id}`).length).toBe(1);   // written inside the transaction …
      throw new Error("abort");
    })).rejects.toThrow("abort");
    expect(await k.snapshot(["road_archive", "village_world_rev", "first_roads", "seeds"])).toBe(before); // … and gone with it
    expect(await k.rev(s)).toBe(0);
  });

  it("A10 rights: no client reads the archive, nobody writes it by hand, entries are immutable and leave only with their village", async () => {
    const { s, ns } = await linked({ ageDays: 6, neighbours: 1 });
    await k.abandon(ns[0]!);
    for (const role of ["anon", "authenticated"]) {
      expect(await k.asRole(role, (tx) => tx`select * from public.road_archive`)).toMatch(/permission denied/);
      expect(await k.asRole(role, (tx) => tx`select * from public.village_world_rev`)).toMatch(/permission denied/);
      expect(await k.asRole(role, (tx) => tx`select public.economy_integrity_check()`)).toMatch(/permission denied/);
    }
    expect(await k.asServer((tx) => tx`select * from public.road_archive`)).toBe("ok");
    expect(await k.asServer((tx) => tx`insert into public.road_archive (seed_id, done_at, ended_at) values (${s.id}, now() - interval '2 days', now())`)).toMatch(/permission denied/);
    expect(await k.asServer((tx) => tx`update public.road_archive set ended_at = now() + interval '1 year' where seed_id = ${s.id}`)).toMatch(/permission denied/);
    expect(await k.asServer((tx) => tx`delete from public.road_archive where seed_id = ${s.id}`)).toMatch(/permission denied/);
    expect(await k.asServer((tx) => tx`update public.village_world_rev set rev = 99 where seed_id = ${s.id}`)).toMatch(/permission denied/);
    // also the owner of the tables cannot rewrite history
    expect(await err(sql`update public.road_archive set ended_at = ended_at + interval '1 day' where seed_id = ${s.id}`)).toMatch(/road archive rows are immutable/);
    expect(await err(sql`delete from public.road_archive where seed_id = ${s.id}`)).toMatch(/road archive rows are kept/);
    expect((await k.archive(s)).length).toBe(1);
  });

  // =============================================== B Buchungssicherheit ===============================================
  /** Books every due wedding of the village through the real settlement; returns the stored receipts. */

  // ---- several villages and several roads in ONE statement ----
  it("A11 one DELETE over several villages and several roads: every survivor archived, each finished road exactly once per survivor, unfinished ones never", async () => {
    const s1 = await k.village({ ageDays: 6 });
    const x1 = await k.neighbour(s1, 5, 0), x2 = await k.neighbour(s1, 0, 5), s2 = await k.neighbour(s1, 5, 5), s3 = await k.neighbour(s1, 10, 5), s4 = await k.neighbour(s1, 10, 0);
    const t0 = s1.created, recent = Date.now() - H;                                    // decided an hour ago: 8 hours of building not over
    await k.road(s1, x1, t0 + H);                                                      // S1–X1 finished (S1 decided)
    await k.road(x2, s1, t0 + 2 * H);                                                  // S1–X2 finished (X2 decided)
    await k.road(s2, x1, t0 + H, 250); await k.road(x1, s2, t0 + 3 * H, 750);          // S2–X1 finished, both sides, with microseconds
    await k.road(s2, x2, recent);                                                      // S2–X2 unfinished
    await k.road(x1, s3, recent);                                                      // S3–X1 unfinished
    await k.road(s3, x2, t0 + 4 * H);                                                  // S3–X2 finished
    await k.road(x1, x2, t0 + H); await k.road(x2, x1, t0 + H);                        // X1–X2: both leave
    await k.road(s1, s2, t0 + H);                                                      // S1–S2: not part of the deletion, stays
    await k.road(s4, x1, recent); await k.road(s4, x2, recent);                        // S4: only unfinished roads
    const done = { s1x1: (await k.roadDoneSql(s1, x1))!, s1x2: (await k.roadDoneSql(s1, x2))!, s2x1: (await k.roadDoneSql(s2, x1))!, s3x2: (await k.roadDoneSql(s3, x2))! };
    expect(await k.roadDoneSql(s2, x2)).toBeGreaterThan(Date.now());
    // S3 holds a wedding receipt dated ahead: its roads must end after it, the others' at the deletion
    const ahead = Date.now() + 2 * MIN;
    expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_receipts_book_v2($1, $2::jsonb, 0)`, [s3.id,
      j([{ wedding_index: 0, occurred_at: iso(ahead), dowry: 44, is_grand: true, is_town: false, version: 1, next_at: iso(ahead + 9 * D) }])] as never[]))).toBe("ok");
    const survivors = [s1, s2, s3, s4], T = [t0 + 2 * D, t0 + 4 * D, Date.now() - 1000];
    const before = [] as number[][]; for (const v of survivors) before.push(await k.wealth(v, T));
    const weddings = [] as [number, number][][]; for (const v of survivors) weddings.push(await k.sqlWeddings(v, Date.now()));
    const others = await k.rowsOf("road_archive", `where seed_id not in ('${survivors.map((v) => v.id).join("','")}')`);

    const t1 = Date.now();
    await sql.begin(async (tx) => {                                                    // ONE statement for both villages and all nine roads
      const gone = await tx`delete from public.first_roads where seed_id in (${x1.id}, ${x2.id}) or target_id in (${x1.id}, ${x2.id}) returning seed_id`;
      expect(gone.length).toBe(11);
      await tx`delete from public.seeds where id in (${x1.id}, ${x2.id})`;
    });
    const t2 = Date.now();

    const a1 = await k.archive(s1), a2 = await k.archive(s2), a3 = await k.archive(s3), a4 = await k.archive(s4);
    expect(a1.map((r) => r.done)).toEqual([done.s1x1, done.s1x2].sort((a, b) => a - b));        // two roads, each once
    expect(a2.map((r) => r.done)).toEqual([done.s2x1]);                                           // the two-sided road once, not once per row
    expect(a3.map((r) => r.done)).toEqual([done.s3x2]);
    expect(a4).toEqual([]);                                                                       // unfinished roads are not archived
    expect(Number((await sql`select count(*) c from public.road_archive where seed_id in (${x1.id}, ${x2.id})`)[0]!["c"])).toBe(0);
    expect(await k.rowsOf("road_archive", `where seed_id not in ('${survivors.map((v) => v.id).join("','")}')`)).toBe(others);   // nobody else touched
    // one deletion instant for the whole statement; S3's roads end one millisecond after its booked wedding
    const ended = a1[0]!.ended;
    expect(ended).toBeGreaterThan(t1 - 1); expect(ended).toBeLessThanOrEqual(t2 + 2);
    expect([a1[1]!.ended, a2[0]!.ended]).toEqual([ended, ended]);
    expect(a3[0]!.ended).toBe(ahead + 1);
    // every affected survivor moved by exactly one revision — also S4, whose unfinished roads lapsed
    expect([await k.rev(s1), await k.rev(s2), await k.rev(s3), await k.rev(s4)]).toEqual([1, 1, 1, 1]);
    // history unchanged for every survivor, in SQL and TypeScript; the living road S1–S2 still counts
    for (const [i, v] of survivors.entries()) {
      expect(await k.wealth(v, T), `wealth ${i}`).toEqual(before[i]);
      const now = Date.now(), seed = await k.tsSeed(v, now);
      expect(T.map((t) => civicWealth(seed, t)), `ts wealth ${i}`).toEqual(before[i]);
      expect((await k.sqlWeddings(v, now)).slice(0, weddings[i]!.length), `weddings ${i}`).toEqual(weddings[i]);
      expect(k.tsWeddings(seed, now), `ts weddings ${i}`).toEqual(await k.sqlWeddings(v, now));
    }
    const after = await k.wealth(s1, [ended - 1, ended]);
    expect(after[0]! - after[1]!).toBe(20);                                                       // both archived roads end together; S1–S2 remains
    expect((await k.wealth(s1, [ended]))[0]! - (await k.wealth(s4, [ended]))[0]!).toBe(10);       // (S4 has nothing: S1 keeps its living road)
    for (const [name, bad] of Object.entries(await k.integrity())) expect(bad, name).toBe(0);
  });

  it("A12 one DELETE that would split a pair among several villages is refused as a whole: no archive row, no revision, every road still there", async () => {
    const s = await k.village({ ageDays: 6 }), x1 = await k.neighbour(s, 5, 0), x2 = await k.neighbour(s, 0, 5);
    await k.road(s, x1, s.created + H); await k.road(x1, s, s.created + H); await k.road(x2, s, s.created + H);
    const roads = await k.rowsOf("first_roads"), arch = await k.rowsOf("road_archive"), revs = await k.rowsOf("village_world_rev");
    // all rows DECIDED BY x1 and x2: the pair S–X2 goes whole, of the pair S–X1 only one direction → the statement fails
    expect(await err(sql`delete from public.first_roads where seed_id in (${x1.id}, ${x2.id})`)).toMatch(/roads are removed only as a whole pair/);
    expect([await k.rowsOf("first_roads"), await k.rowsOf("road_archive"), await k.rowsOf("village_world_rev")]).toEqual([roads, arch, revs]);
  });

  it("A13 lock order: deletions with overlapping villages, a multi-village DELETE and bookings at the same time never deadlock, and the result is exact", async () => {
    const conns = Array.from({ length: 6 }, () => postgres(url(DB), { max: 1, onnotice: () => {} }));
    try {
      for (let round = 0; round < 8; round++) {
        // creation order (= id order, the lock order) changes every round
        const make = async () => k.village({ ageDays: 6 });
        const order = [0, 1, 2, 3, 4].map((i) => (i * (round % 4 + 1) + round) % 5);
        const base = await make(), vs: V[] = [];
        const at: [number, number][] = [[5, 0], [0, 5], [5, 5], [10, 0], [10, 5]];
        const made = new Map<number, V>();
        for (const i of order) made.set(i, await k.neighbour(base, at[i]![0], at[i]![1]));
        for (let i = 0; i < 5; i++) vs.push(made.get(i)!);
        const [s1, s2, x1, x2, x3] = vs as [V, V, V, V, V];
        for (const x of [x1, x2, x3]) { await k.road(x, s1, base.created + H); await k.road(s2, x, base.created + H); await k.road(x, s2, base.created + 2 * H); }
        await k.road(x1, x2, base.created + H); await k.road(x2, x1, base.created + H); await k.road(x2, x3, base.created + H);
        const settle = (c: postgres.Sql, v: V) => err(c.begin(async (tx) => {
          await tx.unsafe("set local role service_role");
          await tx.unsafe(`select public.wedding_settle_v2($1, '[]'::jsonb, now(), 0)`, [v.id] as never[]);
        }));
        const out = await Promise.all([
          err(conns[0]!.begin((tx) => k.abandon(x1, tx))),
          err(conns[1]!.begin((tx) => k.abandon(x2, tx))),
          err(conns[2]!.begin(async (tx) => {                                          // a multi-village statement in the middle of it
            await tx`delete from public.first_roads where seed_id = ${x3.id} or target_id = ${x3.id}`;
            await tx`delete from public.seeds where id = ${x3.id}`;
          })),
          settle(conns[3]!, s1), settle(conns[4]!, s2), settle(conns[5]!, s1),
        ]);
        expect(out.filter((m) => /deadlock/i.test(m)), `round ${round}: ${out.join(" | ")}`).toEqual([]);
        expect(out.slice(0, 3), `round ${round}`).toEqual(["ok", "ok", "ok"]);
        for (const m of out.slice(3)) expect(m === "ok" || /economy world stale/.test(m), m).toBe(true);
        // every finished road once per survivor, whatever the interleaving; three deletions = three revisions
        expect((await k.archive(s1)).length, `round ${round}`).toBe(3);
        expect((await k.archive(s2)).length, `round ${round}`).toBe(3);
        expect([await k.rev(s1), await k.rev(s2)]).toEqual([3, 3]);
        expect(Number((await sql`select count(*) c from public.road_archive where seed_id in (${x1.id}, ${x2.id}, ${x3.id})`)[0]!["c"])).toBe(0);
        expect(Number((await sql`select count(*) c from public.first_roads where ${x1.id} in (seed_id, target_id) or ${x2.id} in (seed_id, target_id) or ${x3.id} in (seed_id, target_id)`)[0]!["c"])).toBe(0);
      }
      for (const [name, bad] of Object.entries(await k.integrity())) expect(bad, name).toBe(0);
    } finally { for (const c of conns) await c.end(); }
  }, 120000);

  it("A14 lock order, deterministically: a deletion takes the village locks in ascending id order — while it waits for one village it holds every lower one and no higher one", async () => {
    const x = await k.village({ ageDays: 6 }), ns: V[] = [];
    // created in an order that is NOT the id order of the roads' rows
    for (const [dx, dy] of [[5, 0], [0, 5], [5, 5], [10, 0], [10, 5]] as const) ns.push(await k.neighbour(x, dx, dy));
    for (const i of [3, 0, 4, 1, 2]) { if (i % 2) await k.road(ns[i]!, x, x.created + H); else await k.road(x, ns[i]!, x.created + H); }
    const ids = [x, ...ns].map((v) => v.id).sort();
    const keys = new Map((await sql`select id, public.wedding_lock_key(id) k from public.seeds where id in ${sql(ids)}`).map((r) => [String(r["k"]), r["id"] as string]));
    const holder = postgres(url(DB), { max: 1, onnotice: () => {} }), deleter = postgres(url(DB), { max: 1, onnotice: () => {} });
    const before = [await k.rowsOf("first_roads"), await k.rowsOf("road_archive"), await k.rowsOf("village_world_rev")];
    try {
      for (const stop of [ids[5]!, ids[3]!, ids[0]!]) for (const way of ["abandon_village", "one DELETE"] as const) {
        let release!: () => void; const held = new Promise<void>((r) => { release = r; });
        let ready!: () => void; const locked = new Promise<void>((r) => { ready = r; });
        const holding = holder.begin(async (tx) => { await tx`select pg_advisory_xact_lock(public.wedding_lock_key(${stop}))`; ready(); await held; });
        await locked;
        let pid = 0;
        const deletion = err(deleter.begin(async (tx) => {
          pid = (await tx`select pg_backend_pid() p`)[0]!["p"] as number;
          if (way === "abandon_village") await k.abandon(x, tx);
          else await tx`delete from public.first_roads where seed_id = ${x.id} or target_id = ${x.id}`;
          throw new Error("undo");                                                     // the deletion is only observed, never committed
        }));
        const locks = async () => (await sql`select ((l.classid::bigint << 32) | l.objid::bigint)::text k, l.granted from pg_locks l where l.locktype = 'advisory' and l.pid = ${pid}`)
          .map((r) => ({ id: keys.get(r["k"] as string), granted: r["granted"] as boolean }))
          .filter((l) => l.id !== undefined);                                          // since 0191 abandon_village also holds the one shared abandon lock – no village lock
        let seen = await locks();
        for (let i = 0; i < 200 && !seen.some((l) => !l.granted); i++) { await new Promise((r) => setTimeout(r, 10)); seen = await locks(); }
        expect(seen.filter((l) => !l.granted).map((l) => l.id), `${way}: waits for`).toEqual([stop]);
        expect(seen.filter((l) => l.granted).map((l) => l.id).sort(), `${way}: holds while waiting for ${stop}`).toEqual(ids.filter((id) => id < stop));
        release(); await holding;
        expect(await deletion).toBe("undo");
      }
      expect([await k.rowsOf("first_roads"), await k.rowsOf("road_archive"), await k.rowsOf("village_world_rev")]).toEqual(before);
    } finally { await holder.end(); await deleter.end(); }
  });

  // ---- deletions of neighbouring villages at the same time: every table and trigger of the deletion functions ----
  /** waits until `n` sessions of this database wait for a lock */
  const blocked = async (n: number) => {
    for (let i = 0; i < 500; i++) {
      const c = Number((await sql`select count(*) c from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`)[0]!["c"]);
      if (c >= n) return;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error(`never saw ${n} waiting sessions`);
  };
  it("A15 two neighbours of one village deleted at the same time, one having visited the other: before 0191 PostgreSQL could stop ONE deletion as a deadlock; since 0191 (shared abandon lock) the second deletion waits for the first and both go through, each archived exactly once", async () => {
    // S has a finished road to X1 and to X2; X1 and X2 have no road to each other; X2 once visited X1.
    const s = await k.village({ ageDays: 6 }), x1 = await k.neighbour(s, 5, 0), x2 = await k.neighbour(s, 0, 5);
    await k.road(x1, s, s.created + H); await k.road(s, x2, s.created + 2 * H);
    await sql`insert into public.village_visits (visitor_seed, visited_seed) values (${x2.id}, ${x1.id})`;
    const done = [(await k.roadDoneSql(s, x1))!, (await k.roadDoneSql(s, x2))!];
    const h = postgres(url(DB), { max: 1, onnotice: () => {} }), a = postgres(url(DB), { max: 1, onnotice: () => {} }), b = postgres(url(DB), { max: 1, onnotice: () => {} });
    try {
      // The interleaving that deadlocked before 0191, made deterministic with S's village lock held by a third session:
      //   deletion 1 (X1) stops in the archive trigger; deletion 2 (X2) used to delete its visit rows and stop in the
      //   trigger behind it, holding the row deletion 1's foreign key needs. Since 0191 deletion 2 waits at the shared
      //   abandon lock BEFORE it holds any row (migration 0191, aufgabe-sperre-0191.pg.test.ts), so nothing crosses.
      let release!: () => void; const held = new Promise<void>((r) => { release = r; });
      let ready!: () => void; const locked = new Promise<void>((r) => { ready = r; });
      const holding = h.begin(async (tx) => { await tx`select pg_advisory_xact_lock(public.wedding_lock_key(${s.id}))`; ready(); await held; });
      await locked;
      const d1 = err(a.begin((tx) => k.abandon(x1, tx)));
      await blocked(1);
      const d2 = err(b.begin((tx) => k.abandon(x2, tx)));
      await blocked(2);
      // deletion 2 holds no row yet: its visit row is still there and unlocked
      expect(Number((await sql`select count(*) c from public.village_visits where visitor_seed = ${x2.id}`)[0]!["c"])).toBe(1);
      release(); await holding;
      expect(await Promise.all([d1, d2])).toEqual(["ok", "ok"]);
      expect((await sql`select count(*) c from public.seeds where id in (${x1.id}, ${x2.id})`)[0]!["c"]).toBe("0");
      expect((await k.archive(s)).map((r) => r.done).sort()).toEqual([...done].sort());   // each road archived exactly once
      expect(await k.rev(s)).toBe(2);
      expect(Number((await sql`select count(*) c from public.road_archive where seed_id in (${x1.id}, ${x2.id})`)[0]!["c"])).toBe(0);
      expect(Number((await sql`select count(*) c from public.village_visits where visitor_seed = ${x2.id}`)[0]!["c"])).toBe(0);
      for (const [name, bad] of Object.entries(await k.integrity())) expect(bad, name).toBe(0);
    } finally { await h.end(); await a.end(); await b.end(); }
  });

  it("A16 a road decided towards a village while it is being deleted: the deletion fails on the foreign key and is rolled back whole — no archive row, no revision, every road still there", async () => {
    const s = await k.village({ ageDays: 6 }), x = await k.neighbour(s, 5, 0), late = await k.neighbour(s, 5, 5);
    await k.road(x, s, s.created + H);
    const state = async () => [await k.rowsOf("first_roads", `where '${x.id}' in (seed_id::text, target_id::text)`), await k.archive(s), await k.rev(s), await k.rev(late)];
    const h = postgres(url(DB), { max: 1, onnotice: () => {} }), a = postgres(url(DB), { max: 1, onnotice: () => {} });
    try {
      let release!: () => void; const held = new Promise<void>((r) => { release = r; });
      let ready!: () => void; const locked = new Promise<void>((r) => { ready = r; });
      const holding = h.begin(async (tx) => { await tx`select pg_advisory_xact_lock(public.wedding_lock_key(${s.id}))`; ready(); await held; });
      await locked;
      const deletion = err(a.begin((tx) => k.abandon(x, tx)));                         // has deleted X's roads, waits in the archive trigger
      await blocked(1);
      await k.road(late, x, Date.now() - MIN);                                         // a neighbour decides a road to X and commits
      const during = await state();
      release(); await holding;
      expect(await deletion).toMatch(/violates foreign key constraint "first_roads_target_id_fkey"/);
      expect(await state()).toEqual(during);                                           // X, its old road and the new one: all there
      expect(await k.archive(s)).toEqual([]);
      expect([await k.rev(s), await k.rev(late)]).toEqual([0, 0]);
      for (const [name, bad] of Object.entries(await k.integrity())) expect(bad, name).toBe(0);
      await k.abandon(x);                                                              // repeated: both roads go as whole pairs, the finished one is archived
      expect((await k.archive(s)).length).toBe(1);
      expect(await k.archive(late)).toEqual([]);
      expect([await k.rev(s), await k.rev(late)]).toEqual([1, 1]);
    } finally { await h.end(); await a.end(); }
  });

  const settle = async (v: V) => {
    const now = Date.now(), seed = await k.tsSeed(v, now);
    const r = await settleWeddings(seed, now);
    expect(weddingSettlementProblem(r)).toBeNull();
    return bookedReceipts(v.id);
  };
  const linkedNeighbour = async (v: V): Promise<V | null> => {
    const r = (await sql`select n.id, n.user_id, n.realm, n.x, n.y, n.created_at from public.first_roads f join public.seeds n on n.id = case when f.seed_id = ${v.id} then f.target_id else f.seed_id end
      where ${v.id} in (f.seed_id, f.target_id) limit 1`)[0];
    return r ? { id: r["id"] as string, owner: r["user_id"] as string, realm: r["realm"] as string, x: r["x"] as number, y: r["y"] as number, created: (r["created_at"] as Date).getTime() } : null;
  };
  const diffRows = async (v: V) => (await sql`select * from public.wedding_receipt_diff(${v.id}) where receipt_at is not null`).length;

  it("B1 wedding booked BEFORE the deletion: receipts, SQL calendar and recomputation still agree afterwards — the regression of the original fault", async () => {
    const { s, ns } = await linked({ ageDays: 12 });
    const booked = await settle(s);
    expect(booked.length).toBeGreaterThan(0);
    expect(booked[0]!.dowry).toBe(Math.floor(20 + 0.6 * (await k.wealth(s, [s.created + 2 * D]))[0]!));
    const money = await k.snapshot(MONEY);
    await k.abandon(ns[0]!);
    await k.purge(ns[1]!.owner);
    // every road of the village is gone now; before 0189 this is where the receipt and the recomputation parted
    const now = Date.now(), seed = await k.tsSeed(s, now);
    expect(seed.roads ?? []).toEqual([]);
    expect(planReceipts(seed, booked, now).quarantine).toBeNull();
    const again = await settleWeddings(seed, now);
    expect(weddingSettlementProblem(again)).toBeNull();
    expect(again.inserted).toBe(0);
    expect(await activeQuarantine(s.id)).toBeNull();
    expect(await diffRows(s)).toBe(0);                                              // receipts = SQL calendar
    expect(await k.snapshot(MONEY)).toBe(money);                                    // nothing booked, nothing changed
  });

  it("B2 wedding computed before and booked AFTER a deletion: refused as stale, nothing written; read again → consistent", async () => {
    const { s, ns } = await linked({ ageDays: 12 });
    const now = Date.now(), stale = await k.tsSeed(s, now);                          // the server read its inputs …
    expect(stale.worldRev).toBe(0);
    await k.abandon(ns[0]!);                                                         // … then the neighbour is deleted …
    const e = await settleWeddings(stale, now).then(() => null, (x: unknown) => x);  // … and the booking arrives
    expect(isWorldStale(e)).toBe(true);
    expect(await bookedReceipts(s.id)).toEqual([]);
    expect(await activeQuarantine(s.id)).toBeNull();
    const booked = await settle(s);                                                  // read again, compute again
    expect(booked.length).toBeGreaterThan(0);
    expect(await diffRows(s)).toBe(0);
    const seed = await k.tsSeed(s);
    expect(planReceipts(seed, booked, Date.now()).quarantine).toBeNull();
  });

  it("B3 the version mark: a matching revision books, an old or missing one is refused; the unchecked calls are closed once the checked ones are in use", async () => {
    const { s, ns } = await linked({ ageDays: 4, neighbours: 1 });
    const row = (i: number, at: number, next: number) => ({ wedding_index: i, occurred_at: iso(at), dowry: 44, is_grand: true, is_town: false, version: 1, next_at: iso(next) });
    const first = [row(0, s.created + 2 * D, s.created + 9 * D)];
    expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_receipts_book_v2($1, $2::jsonb, $3)`, [s.id, j(first), null] as never[]))).toMatch(/economy world stale/);
    expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_receipts_book_v2($1, $2::jsonb, 7)`, [s.id, j(first)] as never[]))).toMatch(/economy world stale/);
    expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_receipts_book_v2($1, $2::jsonb, 0)`, [s.id, j(first)] as never[]))).toBe("ok");
    expect((await sql`select strict_since is not null as strict from public.economy_sync_state`)[0]!["strict"]).toBe(true);
    await k.abandon(ns[0]!);                                                          // revision 0 → 1
    const through = iso(Date.now());
    expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_settle_v2($1, '[]'::jsonb, $2::timestamptz, 0)`, [s.id, through] as never[]))).toMatch(/economy world stale/);
    expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_settle_v2($1, '[]'::jsonb, $2::timestamptz, 1)`, [s.id, through] as never[]))).toBe("ok");
    expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_quarantine_set_v2($1, 'legacy_divergent', '{0}', '{}'::jsonb, 0)`, [s.id] as never[]))).toMatch(/economy world stale/);
    // the former calls (a server version from before 0189) no longer book
    expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_settle($1, '[]'::jsonb, $2::timestamptz)`, [s.id, through] as never[]))).toMatch(/server outdated/);
    expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_receipts_book($1, $2::jsonb)`, [s.id, j(first)] as never[]))).toMatch(/server outdated/);
    expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_quarantine_set($1, 'legacy_divergent', '{0}', '{}'::jsonb)`, [s.id] as never[]))).toMatch(/server outdated/);
    expect(await k.asServer((tx) => tx`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at) values (${s.id}, 1, 1, 1, 1, now())`)).toMatch(/server outdated/);
    expect(await activeQuarantine(s.id)).toBeNull();
    for (const role of ["anon", "authenticated"]) {
      expect(await k.asRole(role, (tx) => tx.unsafe(`select public.wedding_settle_v2($1, '[]'::jsonb, now(), 1)`, [s.id] as never[]))).toMatch(/permission denied/);
      expect(await k.asRole(role, (tx) => tx.unsafe(`select public.tax_receipts_book($1, '[]'::jsonb, 1)`, [s.id] as never[]))).toMatch(/permission denied/);
    }
  });

  it("B4 deletion and booking in parallel: the booking waits for the deletion's village lock and is then refused as stale", async () => {
    const { s, ns } = await linked({ ageDays: 4, neighbours: 1 });
    const a = postgres(url(DB), { max: 1, onnotice: () => {} }), b = postgres(url(DB), { max: 1, onnotice: () => {} });
    try {
      let release!: () => void, deleted!: () => void;
      const hold = new Promise<void>((r) => { release = r; }), started = new Promise<void>((r) => { deleted = r; });
      const deletion = a.begin(async (tx) => { await k.abandon(ns[0]!, tx); deleted(); await hold; });
      await started;                                                                  // the deletion holds S's village lock, uncommitted
      let done = false;
      const booking = err(b.begin(async (tx) => {
        await tx.unsafe("set local role service_role");
        await tx.unsafe(`select public.wedding_settle_v2($1, '[]'::jsonb, now(), 0)`, [s.id] as never[]);
      })).then((m) => { done = true; return m; });
      await new Promise((r) => setTimeout(r, 400));
      expect(done).toBe(false);                                                       // waiting, not answered from the old state
      release(); await deletion;
      expect(await booking).toMatch(/economy world stale/);
      expect(await k.rev(s)).toBe(1);
    } finally { await a.end(); await b.end(); }
  });

  it("B5 booking and deletion in parallel, the booking first — and a receipt dated ahead: the road ends after the last booked wedding", async () => {
    const { s, ns } = await linked({ ageDays: 4, neighbours: 1 });
    const ahead = Date.now() + 2 * MIN;                                              // the receipt guard allows up to five minutes ahead (server clocks)
    const rows = [{ wedding_index: 0, occurred_at: iso(ahead), dowry: 44, is_grand: true, is_town: false, version: 1, next_at: iso(ahead + 9 * D) }];
    const a = postgres(url(DB), { max: 1, onnotice: () => {} }), b = postgres(url(DB), { max: 1, onnotice: () => {} });
    try {
      let release!: () => void, booked!: () => void;
      const hold = new Promise<void>((r) => { release = r; }), started = new Promise<void>((r) => { booked = r; });
      const booking = a.begin(async (tx) => {
        await tx.unsafe("set local role service_role");
        await tx.unsafe(`select public.wedding_receipts_book_v2($1, $2::jsonb, 0)`, [s.id, j(rows)] as never[]);
        booked(); await hold;
      });
      await started;
      let done = false;
      const deletion = b.begin(async (tx) => { await k.abandon(ns[0]!, tx); }).then(() => { done = true; });
      await new Promise((r) => setTimeout(r, 400));
      expect(done).toBe(false);                                                       // the deletion waits for the booking
      release(); await booking; await deletion;
    } finally { await a.end(); await b.end(); }
    const [arch] = await k.archive(s);
    expect(arch!.ended).toBe(ahead + 1);                                              // exactly one millisecond after the booked wedding
    const w = await k.wealth(s, [ahead, ahead + 1]);
    expect(w[0]! - w[1]!).toBe(10);                                                   // the booked wedding still has its road
  });

  it("B6 tax days: booked before a deletion they stay; after it the old mark is refused and the new one books; booked days are never rewritten", async () => {
    const { s, ns } = await linked({ ageDays: 6, neighbours: 1 });
    const day = (d0: number, income: number, at = s.created + d0 * D) => ({ day: d0, population: 9, households: 3, income, assessed_at: iso(at), version: 1 });
    const book = (rows: unknown[], r: number | null) => k.asServer((tx) => tx.unsafe(`select public.tax_receipts_book($1, $2::jsonb, $3)`, [s.id, j(rows), r] as never[]));
    expect(await book([day(1, 5), day(2, 6)], 0)).toBe("ok");
    const first = await k.rowsOf("tax_receipts", `where seed_id = '${s.id}'`);
    await k.abandon(ns[0]!);
    expect(await book([day(3, 7)], 0)).toMatch(/economy world stale/);
    expect(await book([day(3, 7)], null)).toMatch(/economy world stale/);
    expect(await k.rowsOf("tax_receipts", `where seed_id = '${s.id}'`)).toBe(first);                 // nothing written by the refused call
    expect(await book([day(1, 999), day(2, 999), day(3, 7)], 1)).toBe("ok");                        // read again: the new mark books
    const rows = await sql`select day, income from public.tax_receipts where seed_id = ${s.id} order by day`;
    expect(rows.map((r) => [r["day"], r["income"]])).toEqual([[1, 5], [2, 6], [3, 7]]);              // booked days kept as booked
    // a day whose assessment lies ahead of the database clock waits for the next sync
    const res = (await sql.begin(async (tx) => { await tx.unsafe("set local role service_role");
      return tx.unsafe(`select public.tax_receipts_book($1, $2::jsonb, 1) r`, [s.id, j([day(4, 8), day(5, 9, Date.now() + 5 * MIN)])] as never[]); }))[0]!["r"];
    expect(res).toEqual({ inserted: 1, already: 0, deferred: 1 });
    expect(await book([{ ...day(6, 1), income: null }], 1)).toMatch(/tax booking row incomplete/);
    expect(await book([{ ...day(6, 1), version: 2 }], 1)).toMatch(/tax booking row incomplete/);
  });

  it("B7 the real treasury sync books weddings and tax days through the checked calls, carries the own archived roads, and a second sync changes nothing", async () => {
    const { s, ns } = await linked({ ageDays: 12 });
    await k.abandon(ns[0]!);
    const r1 = await calculateTreasury(s.id, s.realm);
    expect(r1.roadArchive).toEqual((await k.archive(s)).map((a) => ({ at: a.done, until: a.ended })));
    const receipts = await bookedReceipts(s.id);
    expect(receipts.length).toBeGreaterThan(0);
    expect(await diffRows(s)).toBe(0);
    const tax = await sql`select day, income from public.tax_receipts where seed_id = ${s.id} order by day`;
    const cut = ((await sql`select at from public.tax_cutover`)[0]!["at"] as Date).getTime(), firstDay = Math.max(1, Math.ceil((cut - s.created) / D));
    expect(tax.map((x) => x["day"])).toEqual(Array.from({ length: 12 - firstDay + 1 }, (_, i) => firstDay + i));   // the days since the cut-over, each once
    expect(tax.every((x) => x["income"] === 3)).toBe(true);
    const money = await k.snapshot(MONEY);
    const r2 = await calculateTreasury(s.id, s.realm);
    expect(await k.snapshot(MONEY)).toBe(money);
    expect(r2.balance).toBe(r1.balance);
    expect(r2).toMatchObject({ seed: s.id, settled: true });
  });


  const retryRows = async (realm: string) => (await sql`select seed_id, attempts, message from public.wedding_audit_retry where realm = ${realm} order by seed_id`)
    .map((r) => [r["seed_id"] as string, Number(r["attempts"]), r["message"] as string] as const);
  const cursorOf = async (realm: string): Promise<[string | null, number] | null> => { const r = (await sql`select after_seed, rounds from public.wedding_audit_state where realm = ${realm}`)[0]; return r ? [r["after_seed"] as string | null, Number(r["rounds"])] : null; };
  // ---- the world keeps changing (fail closed) ----
  /** One real deletion that moves `s`: a new village decides a road to `s` and is given up at once. */
  const churn = async (s: V) => { const x = await k.neighbour(s, 25, 25, { ageDays: 1 }); await k.road(x, s, Date.now() - MIN); await k.abandon(x); };
  const WRITES = ["wedding_receipts", "tax_receipts", "wedding_settlement", "wedding_quarantine", "purchases", "encounters", "market_sales", "rank_certificates", "civic_place_certs"];
  const staleLog = async (s: V) => Number((await sql`select coalesce(sum(seen), 0) n from public.integrity_events where kind = 'world_stale' and seed_id = ${s.id}`)[0]!["n"]);

  it("B8 the world changes during every read: exactly three attempts, then world_stale — nothing is returned and nothing is booked", async () => {
    const { s } = await linked({ ageDays: 12 });
    let reads = 0;
    pg.before = async (op) => { if (op.kind === "read" && op.name === "village_world_rev") { reads++; await churn(s); } };
    const money = await k.snapshot(WRITES);
    const e = await loadEconomyInput(s.realm).then(() => null, (x: unknown) => x);
    expect(e).toBeInstanceOf(WeddingSettlementError);
    expect(isWorldStale(e)).toBe(true);
    expect(WORLD_READS).toBe(3);
    expect(reads).toBe(2 * WORLD_READS);                                               // before and after, three times — not a fourth
    expect(await k.rev(s)).toBe(reads);                                                // (every read saw a real deletion)
    // the treasury sync tries once more as a whole, then answers the error: no balance, no receipt, no tax day
    reads = 0;
    await expect(calculateTreasury(s.id, s.realm)).rejects.toMatchObject({ reason: "world_stale" });
    expect(reads).toBe(4 * WORLD_READS);
    expect(await staleLog(s)).toBe(1);
    expect(await bookedReceipts(s.id)).toEqual([]);
    expect(await k.snapshot(WRITES)).toBe(money);
    // calm again: the same sync books, consistent with the database
    pg.before = null;
    const r = await calculateTreasury(s.id, s.realm);
    expect(r).toMatchObject({ seed: s.id, settled: true });
    expect((await bookedReceipts(s.id)).length).toBeGreaterThan(0);
    expect(await diffRows(s)).toBe(0);
  });

  it("B9 every caller under a permanently changing world: encounter, market, Nothilfe, rank and placement certificate, Ratsbuch settlement, sweep, audit — none writes", async () => {
    const { s } = await linked({ ageDays: 12 });
    let reads = 0;
    pg.before = async (op) => { if (op.kind === "read" && op.name === "village_world_rev") { reads++; await churn(s); } };
    const money = await k.snapshot(WRITES), cursor = (await cursorOf("europe")) ?? [null, 0];
    const stale = (p: Promise<unknown>) => p.then(() => "returned", (x: unknown) => (isWorldStale(x) ? "world_stale" : String(x)));
    expect(await bookEncounter(s.id, s.realm, s.owner, "beggar", "give")).toEqual({ ok: false, code: "pending" });
    expect(await bookMarket(s.id, s.realm, s.owner)).toEqual({ ok: false, code: "fail" });   // (FT2-2: every sale reads the world — the server decides its size)
    expect(await bookNothilfe(s.id, s.realm, s.owner, "f", Date.now())).toEqual({ ok: false, code: "pending" });
    expect(await stale(certifyRank(s.id, s.realm))).toBe("world_stale");
    expect(await stale(certifyCivicPlace(s.id, s.realm, s.owner, "church" as never, s.x + 1, s.y + 1))).toBe("world_stale");
    // (before the wedding switch this call loads nothing; after it, it must not answer "settled")
    const spend = await settleBeforeSpendById(s.id, Date.now()).then((x) => x, (x: unknown) => x);
    expect(spend === null ? reads % (2 * WORLD_READS) === 0 : isWorldStale(spend)).toBe(true);
    const sweep = await sweepWeddings({ realm: s.realm, apply: true, after: null });
    expect(sweep).toMatchObject({ checked: 0, inserted: 0, next: null, halted: { reason: "world_stale" } });
    const audit = await auditWeddings({ realm: s.realm, apply: true });
    expect(audit).toMatchObject({ checked: 0, findings: [], halted: { reason: "world_stale" } });
    expect(reads % (2 * WORLD_READS)).toBe(0);                                         // every caller stopped after its three attempts
    expect(reads).toBeGreaterThanOrEqual(7 * 2 * WORLD_READS);
    pg.before = null;
    expect(await k.snapshot(WRITES)).toBe(money);
    // the audit cursor did not move (only the time of the attempt)
    expect(await cursorOf("europe")).toEqual(cursor);
    expect(Number((await sql`select count(*) c from public.integrity_events where kind = 'world_stale' and fingerprint = 'audit:europe'`)[0]!["c"])).toBe(1);
  });

  it("B10 two changes in a row, then calm: the third attempt returns the latest world, and what is booked from it matches the database", async () => {
    const { s, ns } = await linked({ ageDays: 12, neighbours: 3 });
    let reads = 0;
    // the neighbours leave exactly between reading the inputs and the closing check of attempts one and two
    pg.before = async (op) => { if (op.kind === "read" && op.name === "village_world_rev") { reads++; if (reads === 2) await k.abandon(ns[0]!); if (reads === 4) await k.abandon(ns[1]!); } };
    const input = await loadEconomyInput(s.realm);
    expect(reads).toBe(6);
    expect(input.worldRev?.find((r) => r.seed_id === s.id)?.rev).toBe(2);
    expect((input.roadArchive ?? []).filter((r) => r.seed_id === s.id).length).toBe(2);         // not the state of attempt one or two
    reads = 0; pg.before = null;
    const r = await calculateTreasury(s.id, s.realm);
    expect(r.roadArchive.length).toBe(2);
    expect(await diffRows(s)).toBe(0);
    const booked = await bookedReceipts(s.id);
    expect(booked.map((b) => [Date.parse(b.occurred_at), b.dowry])).toEqual((await k.sqlWeddings(s, Date.now())).slice(0, booked.length));
    expect(planReceipts(await k.tsSeed(s), booked, Date.now()).quarantine).toBeNull();
  });

  it("B11 the world changes after a clean read, right before each booking — twice: both bookings are refused, nothing is written; then calm books", async () => {
    const { s } = await linked({ ageDays: 12 });
    const calls: string[] = [];
    pg.before = async (op) => {
      if (op.kind === "rpc" && /^(wedding_receipts_book_v2|wedding_settle_v2|tax_receipts_book)$/.test(op.name)) { calls.push(op.name); await churn(s); }
    };
    const money = await k.snapshot(WRITES);
    await expect(calculateTreasury(s.id, s.realm)).rejects.toMatchObject({ reason: "world_stale" });
    expect(calls.length).toBe(2);                                                      // the sync and its one repetition, each stopped at its first booking
    expect(await k.snapshot(WRITES)).toBe(money);
    expect(await staleLog(s)).toBe(1);
    pg.before = null;
    const r = await calculateTreasury(s.id, s.realm);
    expect(r.settled).toBe(true);
    expect(await diffRows(s)).toBe(0);
  });

  it("B12 a tax day the database defers (server clock ahead) is not reported as settled; the next sync books it", async () => {
    // day 12 of this village ends three seconds from now
    const s = await k.village({ created: Date.now() + 3000 - 12 * D });
    const days = async () => (await sql`select day from public.tax_receipts where seed_id = ${s.id} order by day`).map((x) => x["day"] as number);
    const real = Date.now;
    const spy = vi.spyOn(Date, "now").mockImplementation(() => real() + 2 * MIN);       // the server's clock runs two minutes ahead of the database
    let first: Awaited<ReturnType<typeof calculateTreasury>>;
    try { first = await calculateTreasury(s.id, s.realm); } finally { spy.mockRestore(); }
    const d1 = await days();
    expect(d1).not.toContain(12);                                                      // for the database day 12 is not over: it waits …
    expect(first.settled).toBe(false);                                                 // … and the answer does not claim "settled"
    await new Promise((r) => setTimeout(r, 3200));
    const second = await calculateTreasury(s.id, s.realm);                             // the day is over for both clocks
    expect(await days()).toEqual([...d1, 12]);
    expect(second.settled).toBe(true);
  });

  // ---- every booking path ----
  it("B13 the database knows no unchecked way to book a wedding or a tax day: every writer is checked, closed, or only removes a village's rows", async () => {
    const rows = await sql`
      select p.proname as name, position('economy_world_check' in p.prosrc) > 0 as checked, position('server outdated' in p.prosrc) > 0 as gated
        from pg_proc p where p.pronamespace = 'public'::regnamespace
         and p.prosrc ~* '(insert\\s+into|update|delete\\s+from)\\s+(public\\.)?(wedding_receipts|wedding_settlement|tax_receipts|wedding_quarantine)\\M' order by 1`;
    const writers = Object.fromEntries(rows.map((r) => [r["name"] as string, r["checked"] ? "checked" : r["gated"] ? "closed once strict" : "other"]));
    expect(writers).toEqual({
      purge_user_data: "other",                    // deletes the rows of a deleted account's villages
      tax_receipts_book: "checked",
      wedding_quarantine_release: "other",         // administration: lifts a quarantine, books nothing
      wedding_quarantine_set: "closed once strict",
      wedding_receipts_book: "closed once strict",
      wedding_settle: "closed once strict",
    });
    // the only callers of the closed functions are the checked ones (which check the revision first)
    const callers = await sql`
      select p.proname as name, position('economy_world_check' in p.prosrc) > 0 as checked from pg_proc p where p.pronamespace = 'public'::regnamespace
         and p.prosrc ~* '(wedding_receipts_book|wedding_settle|wedding_quarantine_set)\\s*\\(' and p.proname not in ('wedding_receipts_book', 'wedding_quarantine_set') order by 1`;
    expect(callers.map((r) => [r["name"], r["checked"]])).toEqual([["wedding_quarantine_set_v2", true], ["wedding_receipts_book_v2", true], ["wedding_settle", false], ["wedding_settle_v2", true]]);
    for (const fn of ["wedding_receipts_book_v2", "wedding_settle_v2", "wedding_quarantine_set_v2", "tax_receipts_book"]) {
      const src = (await sql`select prosrc from pg_proc where proname = ${fn} and pronamespace = 'public'::regnamespace`)[0]!["prosrc"] as string;
      const check = src.indexOf("economy_world_check"), firstWrite = src.search(/insert\s+into|update\s+public|PERFORM public\.wedding_(receipts_book|settle|quarantine_set)\(|public\.wedding_(receipts_book|settle|quarantine_set)\(/i);
      expect(check, fn).toBeGreaterThan(-1);
      expect(firstWrite === -1 || check < firstWrite, `${fn}: the revision is checked before the first write`).toBe(true);
    }
    // direct table writes: no client role, and the trusted server only through the functions (this database is strict by now)
    expect((await sql`select strict_since from public.economy_sync_state`)[0]!["strict_since"]).not.toBeNull();
    const { s } = await linked({ ageDays: 6, neighbours: 1 });
    expect(await k.asServer((tx) => tx.unsafe(`select public.tax_receipts_book($1, $2::jsonb, 0)`, [s.id, j([{ day: 1, population: 1, households: 1, income: 1, assessed_at: iso(s.created + D), version: 1 }])] as never[]))).toBe("ok");
    const w = { wedding_index: 0, occurred_at: iso(s.created + 2 * D), dowry: 38, is_grand: true, is_town: false, version: 1, next_at: iso(s.created + 9 * D) };
    const attempts: [string, (tx: postgres.TransactionSql) => Promise<unknown>][] = [
      ["tax insert", (tx) => tx`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at) values (${s.id}, 2, 1, 1, 1, now())`],
      ["tax update", (tx) => tx`update public.tax_receipts set income = 99 where seed_id = ${s.id}`],
      ["receipt insert", (tx) => tx`insert into public.wedding_receipts (seed_id, wedding_index, occurred_at, dowry, is_grand, is_town, version) values (${s.id}, 0, now(), 38, true, false, 1)`],
      ["receipt update", (tx) => tx`update public.wedding_receipts set dowry = 99 where seed_id = ${s.id}`],
      ["settlement insert", (tx) => tx`insert into public.wedding_settlement (seed_id, settled_through, quiet_until, anchor_index) values (${s.id}, now(), now() + interval '1 day', 0)`],
      ["quarantine insert", (tx) => tx`insert into public.wedding_quarantine (seed_id, reason, indices) values (${s.id}, 'legacy_divergent', '{0}')`],
      ["old receipts call", (tx) => tx.unsafe(`select public.wedding_receipts_book($1, $2::jsonb)`, [s.id, j([w])] as never[])],
      ["old settle call", (tx) => tx.unsafe(`select public.wedding_settle($1, '[]'::jsonb, now())`, [s.id] as never[])],
      ["old quarantine call", (tx) => tx.unsafe(`select public.wedding_quarantine_set($1, 'legacy_divergent', '{0}'::integer[], '{}'::jsonb)`, [s.id] as never[])],
    ];
    const state = await k.snapshot(WRITES);
    for (const role of ["service_role", "authenticated", "anon"]) for (const [name, f] of attempts) {
      const m = await k.asRole(role, f);
      // a client's UPDATE finds no row at all (row-level security: read-only, own rows) — "ok" with nothing changed
      if (!(role !== "service_role" && / update$/.test(name) && m === "ok")) expect(m, `${role}: ${name}`).toMatch(/server outdated|permission denied|row-level security/);
      expect(await k.snapshot(WRITES), `${role}: ${name}`).toBe(state);
    }
    // and no checked call without, or with an old, revision
    await k.abandon((await linkedNeighbour(s))!);
    for (const [name, f] of [
      ["receipts", (tx: postgres.TransactionSql, r: number | null) => tx.unsafe(`select public.wedding_receipts_book_v2($1, $2::jsonb, $3)`, [s.id, j([w]), r] as never[])],
      ["settle", (tx: postgres.TransactionSql, r: number | null) => tx.unsafe(`select public.wedding_settle_v2($1, '[]'::jsonb, now(), $2)`, [s.id, r] as never[])],
      ["quarantine", (tx: postgres.TransactionSql, r: number | null) => tx.unsafe(`select public.wedding_quarantine_set_v2($1, 'legacy_divergent', '{0}'::integer[], '{}'::jsonb, $2)`, [s.id, r] as never[])],
      ["tax", (tx: postgres.TransactionSql, r: number | null) => tx.unsafe(`select public.tax_receipts_book($1, $2::jsonb, $3)`, [s.id, j([{ day: 3, population: 1, households: 1, income: 1, assessed_at: iso(s.created + 3 * D), version: 1 }]), r] as never[])],
    ] as const) for (const r of [0, null, 2]) expect(await k.asServer((tx) => f(tx, r)), `${name} with revision ${r}`).toMatch(/economy world stale/);
    expect(await k.snapshot(WRITES)).toBe(state);
  });

  it("B14 a computation that carries no revision cannot book on the migrated database: the former calls are closed, nothing is written", async () => {
    const { s } = await linked({ ageDays: 12 });
    const { worldRev: _rev, ...bare } = await k.tsSeed(s);                             // as if a code path had forgotten the mark
    void _rev;
    const state = await k.snapshot(WRITES);
    const out = await settleWeddings(bare as Seed, Date.now()).then((r) => weddingSettlementProblem(r)?.reason ?? "booked", (e: unknown) => (e instanceof Error ? e.message : String(e)));
    expect(out).not.toBe("booked");
    expect(await bookedReceipts(s.id)).toEqual([]);
    expect(await k.snapshot(WRITES)).toBe(state);
    expect(await k.asServer((tx) => tx`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at) values (${s.id}, 1, 1, 1, 1, now())`)).toMatch(/server outdated/);
  });

  // =============================================== C Hochzeitsintegrität ===============================================
  /** A village whose booked receipt no longer matches: its road vanished as before 0189 (no archive). */
  const diverged = async (o: { ageDays?: number; realm?: string } = {}) => {
    const { s, ns } = await linked({ ageDays: o.ageDays ?? 12, neighbours: 1, ...(o.realm ? { realm: o.realm } : {}) });
    const booked = await settle(s);
    await k.vanishLegacy(ns[0]!);
    return { s, booked };
  };

  it("C1 the audit checks every owned village whatever its owner does: batches, cursor in the database, rounds", async () => {
    const lab = async () => Number((await sql`select count(*) c from public.seeds where realm = 'asia' and user_id is not null`)[0]!["c"]);
    for (let i = 0; i < 5; i++) await k.village({ realm: "asia", ageDays: 5 + i });                 // no visit, no activity row, no sync
    expect(Number((await sql`select count(*) c from public.user_activity`)[0]!["c"])).toBe(0);
    const total = await lab();
    let checked = 0, calls = 0, next: string | null = null;
    do {
      const r = await auditWeddings({ realm: "asia", apply: true, limit: 2 });
      checked += r.checked; calls++; next = r.next;
      expect(r.errors).toEqual([]);
      expect(r.findings).toEqual([]);
    } while (next !== null && calls < 10);
    expect(checked).toBe(total);
    expect(calls).toBe(Math.ceil(total / 2));
    const st = (await sql`select after_seed, rounds from public.wedding_audit_state where realm = 'asia'`)[0]!;
    expect([st["after_seed"], Number(st["rounds"])]).toEqual([null, 1]);                              // one full round, ready for the next
    const again = await auditWeddings({ realm: "asia", apply: true, limit: 200 });
    expect(again.checked).toBe(total);
    // without a realm the run takes the one checked longest ago — never the one just finished
    const auto = await auditWeddings({ apply: true, limit: 1 });
    expect(auto.realm).not.toBe("asia");
  });

  it("C2 a divergent old receipt is found, quarantined and logged; the village's further settlement is blocked in server and database", async () => {
    const { s, booked } = await diverged();
    const now = Date.now(), seed = await k.tsSeed(s, now);
    const dry = await auditVillage(seed, now, false);
    expect(dry).toEqual({ state: "finding", finding: { source: "typescript", reason: "legacy_divergent", indices: [0], recorded: false } });
    expect(await activeQuarantine(s.id)).toBeNull();                                                  // a dry run records nothing
    const money = await k.snapshot(PROOF);
    const found = await auditVillage(seed, now, true);
    expect(found).toEqual({ state: "finding", finding: { source: "typescript", reason: "legacy_divergent", indices: [0], recorded: true } });
    const q = await activeQuarantine(s.id);
    expect(q).toMatchObject({ reason: "legacy_divergent", indices: [0], recorded: true });
    const log = await sql`select kind, fingerprint, seen, details from public.integrity_events where seed_id = ${s.id}`;
    expect(log.map((l) => [l["kind"], l["fingerprint"], l["seen"]])).toEqual([["wedding_divergence", "legacy_divergent:0", 1]]);
    expect(await k.snapshot(PROOF)).toBe(money);                                                      // the audit booked nothing
    expect(await bookedReceipts(s.id)).toEqual(booked);
    // server: every settlement stops
    const r = await settleWeddings(await k.tsSeed(s), Date.now());
    expect(weddingSettlementProblem(r)?.reason).toBe("quarantined");
    await expect(calculateTreasury(s.id, s.realm)).rejects.toMatchObject({ reason: "quarantined" });
    // database: no receipt and no tax day, whoever asks
    const rv = await k.rev(s);
    expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_settle_v2($1, '[]'::jsonb, now(), $2)`, [s.id, rv] as never[]))).toMatch(/quarantined/);
    expect(await k.asServer((tx) => tx.unsafe(`select public.tax_receipts_book($1, $2::jsonb, $3)`,
      [s.id, j([{ day: 11, population: 1, households: 1, income: 1, assessed_at: iso(s.created + 11 * D), version: 1 }]), rv] as never[]))).toMatch(/quarantined/);
    expect(await k.snapshot(PROOF)).toBe(money);
    // again: already held, nothing new
    expect(await auditVillage(await k.tsSeed(s), Date.now(), true)).toEqual({ state: "held", reason: "legacy_divergent" });
    expect(Number((await sql`select count(*) c from public.wedding_quarantine where seed_id = ${s.id}`)[0]!["c"])).toBe(1);
    expect(Number((await sql`select count(*) c from public.integrity_events where seed_id = ${s.id}`)[0]!["c"])).toBe(1);
  });

  it("C3 a quarantine that cannot be written never lets the settlement run on: nothing is booked, the failure is logged for good", async () => {
    const { s } = await diverged();
    const money = await k.snapshot(PROOF);
    await sql.unsafe("revoke execute on function public.wedding_quarantine_set_v2(uuid, text, integer[], jsonb, bigint) from service_role");
    try {
      const r = await settleWeddings(await k.tsSeed(s), Date.now());
      expect(r.quarantine).toMatchObject({ reason: "legacy_divergent", recorded: false });
      expect(weddingSettlementProblem(r)?.reason).toBe("receipt_divergence");                         // every caller stops on this
      expect(r.inserted).toBe(0);
      await expect(calculateTreasury(s.id, s.realm)).rejects.toMatchObject({ reason: "receipt_divergence" });
      const audit = await auditVillage(await k.tsSeed(s), Date.now(), true);
      expect(audit).toMatchObject({ state: "finding", finding: { recorded: false } });
      expect(await activeQuarantine(s.id)).toBeNull();
      expect(await k.snapshot(PROOF)).toBe(money);                                                    // no receipt, no tax day, no proof
      const log = await sql`select kind, seen from public.integrity_events where seed_id = ${s.id}`;
      expect(log.map((l) => l["kind"])).toEqual(["quarantine_write_failed"]);
      expect(Number(log[0]!["seen"])).toBeGreaterThanOrEqual(3);                                       // one line, counted — not a line per attempt
    } finally {
      await sql.unsafe("grant execute on function public.wedding_quarantine_set_v2(uuid, text, integer[], jsonb, bigint) to service_role");
    }
    // once the record can be written again, the next check sets it
    expect(await auditVillage(await k.tsSeed(s), Date.now(), true)).toMatchObject({ state: "finding", finding: { recorded: true } });
  });

  it("C4 SQL against TypeScript: a receipt the SQL calendar computes differently is found although TypeScript confirms it (sql_divergent)", async () => {
    const { s } = await linked({ ageDays: 12, neighbours: 1 });
    const booked = await settle(s);
    const now = Date.now();
    expect(await auditVillage(await k.tsSeed(s, now), now, true)).toEqual({ state: "clean" });
    // the database starts to compute differently (here: ten points more wealth); TypeScript and the receipts stay as they are
    const def = (await sql`select pg_get_functiondef('public.village_civic_wealth(uuid,timestamptz)'::regprocedure) d`)[0]!["d"] as string;
    await sql.unsafe(def.replace("RETURN greatest(0,least(100,wealth));", "RETURN greatest(0,least(100,wealth + 10));"));
    try {
      const seed = await k.tsSeed(s, now);
      expect(planReceipts(seed, booked, now).quarantine).toBeNull();                                  // TypeScript sees nothing
      const r = await auditVillage(seed, now, true);
      expect(r).toEqual({ state: "finding", finding: { source: "sql", reason: "sql_divergent", indices: booked.map((b) => b.wedding_index), recorded: true } });
      expect(await activeQuarantine(s.id)).toMatchObject({ reason: "sql_divergent" });
      expect((await sql`select kind from public.integrity_events where seed_id = ${s.id}`).map((l) => l["kind"])).toEqual(["wedding_sql_divergence"]);
    } finally { await sql.unsafe(def); }
  });

  it("C5 the audit is idempotent and never touches money: two full runs over a map with clean, divergent and quarantined villages", async () => {
    const tables = [...PROOF, "road_archive", "village_world_rev", "first_roads", "seeds"];
    const clean = (await linked({ ageDays: 12 })).s; await settle(clean);
    const bad = (await diverged()).s;
    const money = await k.snapshot(tables), balances = [await k.balance(clean), await k.balance(bad)];
    const run = async () => {
      const out = { checked: 0, findings: [] as string[], held: 0, errors: 0 };
      await sql`delete from public.wedding_audit_state where realm = 'europe'`;
      for (let i = 0, next: string | null = "start"; next !== null && i < 50; i++) {
        const r = await auditWeddings({ realm: "europe", apply: true, limit: 25 });
        out.checked += r.checked; out.held += r.held; out.errors += r.errors.length; out.findings.push(...r.findings.map((f) => f.seed)); next = r.next;
      }
      return out;
    };
    const first = await run();
    expect(first.errors).toBe(0);
    expect(first.findings).toContain(bad.id);
    expect(first.findings).not.toContain(clean.id);
    const q = await k.rowsOf("wedding_quarantine"), log = await k.rowsOf("integrity_events");
    const second = await run();
    expect(second.checked).toBe(first.checked);
    expect(second.findings).toEqual([]);                                                              // everything found is held now
    expect(second.held).toBe(first.held + first.findings.length);
    expect(await k.rowsOf("wedding_quarantine")).toBe(q);
    expect(await k.rowsOf("integrity_events")).toBe(log);
    expect(await k.snapshot(tables)).toBe(money);
    expect([await k.balance(clean), await k.balance(bad)]).toEqual(balances);
  });


  // ---- a check that fails is repeated; the cursor never loses a village (helpers retryRows / cursorOf above) ----
  /** counts the checks per village (every check starts with one read of the village's quarantine) and fails the chosen ones */
  const watch = (fail: (seed: string, nth: number) => boolean) => {
    const seen = new Map<string, number>();
    pg.before = async (op) => {
      if (op.kind !== "read" || op.name !== "wedding_quarantine" || !op.eq["seed_id"]) return;
      const id = op.eq["seed_id"], nth = (seen.get(id) ?? 0) + 1;
      seen.set(id, nth);
      return fail(id, nth) ? "connection reset" : undefined;
    };
    return seen;
  };

  it("C6 a temporary error does not count as checked: the village is noted, repeated first by every run until it succeeds, and nobody else is repeated", async () => {
    const R = "us-east", vs: V[] = [];
    for (let i = 0; i < 5; i++) vs.push(await k.village({ realm: R, ageDays: 5 }));
    const [v0, v1, v2, v3, v4] = vs as [V, V, V, V, V];
    let broken = true;
    const seen = watch((id) => broken && id === v1.id);
    const run = () => auditWeddings({ realm: R, apply: true, limit: 2 });
    const r1 = await run();
    expect([r1.checked, r1.errors.map((e) => e.seed), r1.pending, r1.next, r1.halted]).toEqual([1, [v1.id], [v1.id], v1.id, null]);
    expect(await retryRows(R)).toEqual([[v1.id, 1, "Wedding quarantine unavailable"]]);
    expect(await cursorOf(R)).toEqual([v1.id, 0]);                                    // the cursor may pass it: it is noted
    const logged = async () => (await sql`select kind, seen from public.integrity_events where seed_id = ${v1.id}`).map((l) => [l["kind"], Number(l["seen"])]);
    expect(await logged()).toEqual([["audit_error", 1]]);
    const r2 = await run();                                                           // still failing: first again, then the next village
    expect([r2.retried, r2.checked, r2.pending, r2.next]).toEqual([[v1.id], 1, [v1.id], v2.id]);
    expect(await retryRows(R)).toEqual([[v1.id, 2, "Wedding quarantine unavailable"]]);
    expect(await logged()).toEqual([["audit_error", 2]]);                             // the log stays: one line, counted
    broken = false;
    const r3 = await run();                                                           // it works again: checked, and off the list
    expect([r3.retried, r3.checked, r3.errors, r3.pending, r3.next]).toEqual([[v1.id], 2, [], [], v3.id]);
    expect(await retryRows(R)).toEqual([]);
    const r4 = await run();
    expect([r4.retried, r4.checked, r4.next]).toEqual([[], 1, null]);
    expect(await cursorOf(R)).toEqual([null, 1]);
    // the whole round: every village checked successfully exactly once, the failing one two more times before that
    expect([v0, v1, v2, v3, v4].map((v) => seen.get(v.id))).toEqual([1, 3, 1, 1, 1]);
    expect(await logged()).toEqual([["audit_error", 2]]);
  });

  it("C7 a world that changed under the check and a quarantine that could not be written are no successful checks either: noted, repeated, then recorded", async () => {
    const R = "us-east-2", GRANT = "execute on function public.wedding_quarantine_set_v2(uuid, text, integer[], jsonb, bigint)";
    const a = (await diverged({ realm: R })).s, b = (await diverged({ realm: R })).s;
    const helper = await k.village({ realm: R, ageDays: 1 });
    await k.road(helper, a, Date.now() - MIN);
    const money = await k.snapshot(MONEY);
    // (1) a neighbour's deletion commits between the audit's read and its quarantine record for a → refused as stale
    let once = true;
    pg.before = async (op) => { if (op.kind === "rpc" && op.name === "wedding_quarantine_set_v2" && op.args["_seed"] === a.id && once) { once = false; await k.abandon(helper); } return undefined; };
    const ids = (await sql`select id::text id from public.seeds where realm = ${R} and user_id is not null order by id::text`).map((x) => x["id"] as string);
    const r1 = await auditWeddings({ realm: R, apply: true, limit: ids.indexOf(a.id) + 1 });   // … up to and including a
    expect([r1.deferred, r1.pending, r1.findings, r1.next]).toEqual([1, [a.id], [], a.id]);
    expect(await activeQuarantine(a.id)).toBeNull();
    expect(await retryRows(R)).toEqual([[a.id, 1, "world changed during the check"]]);
    // (2) now the quarantine cannot be written at all: a (repeated first) and b are found, but neither is held
    await sql.unsafe(`revoke ${GRANT} from service_role`);
    try {
      const r2 = await auditWeddings({ realm: R, apply: true, limit: 200 });
      expect(r2.retried).toEqual([a.id]);
      expect(r2.findings.map((f) => [f.seed, f.recorded]).sort()).toEqual([[a.id, false], [b.id, false]].sort());
      expect([...r2.pending].sort()).toEqual([a.id, b.id].sort());
      expect(r2.checked).toBe(r2.clean + r2.held);                                     // neither counts as checked
      expect((await retryRows(R)).map((x) => [x[0], x[1], x[2]]).sort()).toEqual([[a.id, 2, "quarantine not recorded"], [b.id, 1, "quarantine not recorded"]].sort());
      expect([await activeQuarantine(a.id), await activeQuarantine(b.id)]).toEqual([null, null]);
    } finally { await sql.unsafe(`grant ${GRANT} to service_role`); }
    // (3) the record works again: both are repeated first, held, and leave the list
    const r3 = await auditWeddings({ realm: R, apply: true, limit: 200 });
    expect([...r3.retried].sort()).toEqual([a.id, b.id].sort());
    expect(r3.findings.map((f) => [f.seed, f.recorded]).sort()).toEqual([[a.id, true], [b.id, true]].sort());
    expect(await retryRows(R)).toEqual([]);
    expect((await activeQuarantine(a.id))?.reason).toBe("legacy_divergent");
    expect((await activeQuarantine(b.id))?.reason).toBe("legacy_divergent");
    expect(await k.snapshot(MONEY)).toBe(money);                                       // the audit never books
  });

  it("C8 if a failure cannot even be noted, the run stops in front of that village and the next run resumes exactly there; a noted village leaves the list with its village", async () => {
    const R = "us-west", vs: V[] = [];
    for (let i = 0; i < 4; i++) vs.push(await k.village({ realm: R, ageDays: 5 }));
    const [v0, v1, v2, v3] = vs as [V, V, V, V];
    let broken = true;
    const seen = watch((id) => broken && (id === v1.id || id === v3.id));
    const rounds0 = (await cursorOf(R))?.[1] ?? 0;                                    // (an earlier automatic run may have passed this empty map)
    await sql.unsafe("revoke execute on function public.wedding_audit_retry_set(uuid, text, text) from service_role");
    try {
      const r1 = await auditWeddings({ realm: R, apply: true });
      expect([r1.checked, r1.next, r1.halted, r1.pending]).toEqual([1, v0.id, { reason: "retry_unrecorded", seed: v1.id }, [v1.id]]);
      expect(await cursorOf(R)).toEqual([v0.id, rounds0]);                            // in front of the village that failed
      expect(seen.get(v2.id)).toBeUndefined();                                        // nothing behind it was passed
      const r1b = await auditWeddings({ realm: R, apply: true });                     // again: stopped at its first village, the cursor stays, no round counted
      expect([r1b.checked, r1b.next, r1b.halted?.seed]).toEqual([0, v0.id, v1.id]);
      expect(await cursorOf(R)).toEqual([v0.id, rounds0]);
    } finally {
      await sql.unsafe("grant execute on function public.wedding_audit_retry_set(uuid, text, text) to service_role");
    }
    const r2 = await auditWeddings({ realm: R, apply: true });                        // noting works: v1 and v3 are noted, v2 checked, round finished
    expect([r2.checked, r2.pending, r2.next, r2.halted]).toEqual([1, [v1.id, v3.id], null, null]);
    expect((await retryRows(R)).map((x) => x[0])).toEqual([v1.id, v3.id]);
    await k.abandon(v3);                                                              // a noted village that is deleted takes its note along
    expect((await retryRows(R)).map((x) => x[0])).toEqual([v1.id]);
    // a noted village that lost its owner (possible only by a manual change) is not audited — but its note is kept
    const ghost = await k.village({ realm: R, ageDays: 5 });
    await sql`select public.wedding_audit_retry_set(${ghost.id}, ${R}, 'x')`;
    const owner = async (id: string | null) => sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`update public.seeds set user_id = ${id} where id = ${ghost.id}`; });
    await owner(null);
    broken = false;
    const r3 = await auditWeddings({ realm: R, apply: true });
    expect(r3.retried).toEqual([v1.id]);
    expect(await retryRows(R)).toEqual([[ghost.id, 1, "x"]]);                         // v1 is off the list; the ownerless village's note stays untouched
    expect(seen.get(ghost.id)).toBeUndefined();
    expect([seen.get(v0.id), seen.get(v2.id)]).toEqual([2, 2]);                       // two rounds, one successful check each: never repeated within a round
    expect((await cursorOf(R))![1]).toBe(rounds0 + 2);
    await owner(ghost.owner);                                                         // it has an owner again: the next run repeats it first, and the note goes
    const r4 = await auditWeddings({ realm: R, apply: true });
    expect([r4.retried, r4.pending]).toEqual([[ghost.id], []]);
    expect(await retryRows(R)).toEqual([]);
  });

  it("C9 two audit runs at the same time: both start from the same cursor, only one moves it, no village is skipped, and one run's failure stays noted", async () => {
    const R = "europe-3", vs: V[] = [];
    for (let i = 0; i < 6; i++) vs.push(await k.village({ realm: R, ageDays: 5 }));
    let arrived = 0, open!: () => void;
    const both = new Promise<void>((r) => { open = r; });
    const seen = new Map<string, number>();
    pg.before = async (op) => {
      if (op.kind === "read" && op.name === "wedding_quarantine" && op.eq["seed_id"]) {
        const id = op.eq["seed_id"], nth = (seen.get(id) ?? 0) + 1;
        seen.set(id, nth);
        if (id === vs[1]!.id && nth === 1) return "connection reset";                  // fails for whichever run gets there first, works for the other
      }
      // both runs have finished their batch before either moves the cursor
      if (op.kind === "rpc" && op.name === "wedding_audit_advance") { if (++arrived === 2) open(); await both; }
      return undefined;
    };
    const [ra, rb] = await Promise.all([auditWeddings({ realm: R, apply: true, limit: 3 }), auditWeddings({ realm: R, apply: true, limit: 3 })]);
    expect([ra.next, rb.next]).toEqual([vs[2]!.id, vs[2]!.id]);
    expect(await cursorOf(R)).toEqual([vs[2]!.id, 0]);                                // moved once, to the same place — not twice, not past unchecked villages
    expect(ra.errors.length + rb.errors.length).toBe(1);
    expect(await retryRows(R)).toEqual([[vs[1]!.id, 1, "Wedding quarantine unavailable"]]);   // the failure of one run is not erased by the other's success
    pg.before = async (op) => { if (op.kind === "read" && op.name === "wedding_quarantine" && op.eq["seed_id"]) seen.set(op.eq["seed_id"], (seen.get(op.eq["seed_id"]) ?? 0) + 1); };
    const r3 = await auditWeddings({ realm: R, apply: true, limit: 200 });
    expect([r3.retried, r3.next, r3.errors]).toEqual([[vs[1]!.id], null, []]);
    expect(await retryRows(R)).toEqual([]);
    expect(vs.map((v) => seen.get(v.id))).toEqual([2, 3, 2, 1, 1, 1]);                // every village at least once, the second half exactly once
    // a cursor that another run moved meanwhile is never overwritten: the slower run's result is simply dropped
    expect((await sql`select public.wedding_audit_advance(${R}, ${vs[0]!.id}::uuid, ${vs[5]!.id}::uuid) ok`)[0]!["ok"]).toBe(false);
  });

  // ================================================== D Bauzeit ==================================================
  it("D1 build hours: SQL road_hours = TypeScript roadHours for every pair of map coordinates (0 … MAP − 1 = 1023 in both directions, the bounds of seeds.x/y since migration 0197)", async () => {
    const rows = await sql`select dx, dy, public.road_hours(0, 0, dx, dy) h from generate_series(0, ${MAP - 1}::integer) dx, generate_series(0, ${MAP - 1}::integer) dy where dy >= dx`;
    expect(rows.length).toBe(MAP * (MAP + 1) / 2);
    let bad = 0;
    for (const r of rows) if (roadHours({ x: 0, y: 0 }, { x: r["dx"] as number, y: r["dy"] as number }) !== r["h"]) bad++;
    expect(bad).toBe(0);
    // the former trouble spots: whole distances whose half ends on .5 (database rounded to even) and the offsets where Math.hypot misses the whole number
    const h = async (dx: number, dy: number) => (await sql`select public.road_hours(10, 10, ${10 + dx}, ${10 + dy}) h`)[0]!["h"];
    expect([await h(0, 17), await h(8, 15), await h(0, 21), await h(0, 25), await h(20, 99), await h(45, 108), await h(3, 4), await h(0, 16), await h(0, 18)])
      .toEqual([9, 9, 11, 13, 51, 59, 8, 8, 9]);
    expect(await h(-8, -15)).toBe(9);
  });

  it("D2 finish instant: SQL road_done = TypeScript roadDone to the millisecond — one side, both sides, microseconds, odd halves, the half-distance cases", async () => {
    const cases: { dx: number; dy: number; a: number | null; b: number | null; ma?: number; mb?: number }[] = [
      { dx: 0, dy: 17, a: 0, b: null }, { dx: 8, dy: 15, a: null, b: 0 }, { dx: 0, dy: 21, a: 0, b: 3 * H }, { dx: 20, dy: 99, a: 0, b: null },
      { dx: 45, dy: 108, a: 0, b: 50 * H }, { dx: 3, dy: 4, a: 0, b: 1 }, { dx: 3, dy: 4, a: 0, b: 7 * H + 59 * MIN + 59999 },   // odd rest: half a millisecond
      { dx: 3, dy: 4, a: 0, b: 8 * H }, { dx: 3, dy: 4, a: 0, b: 8 * H - 1 }, { dx: 6, dy: 8, a: 5 * H, b: 0 },
      { dx: 3, dy: 4, a: 0, b: H, ma: 999, mb: 1 }, { dx: 0, dy: 17, a: 0, b: 2 * H + 333, ma: 500, mb: 499 }, { dx: 30, dy: 40, a: 0, b: 12 * H + 1, ma: 123, mb: 987 },
    ];
    for (const c of cases) {
      const s = await k.village({ ageDays: 5 }), nb = await k.neighbour(s, c.dx, c.dy);
      const base = s.created + H;
      if (c.a !== null) await k.road(s, nb, base + c.a, c.ma ?? 0);
      if (c.b !== null) await k.road(nb, s, base + c.b, c.mb ?? 0);
      const dbDone = await k.roadDoneSql(s, nb);
      expect(await k.roadDoneSql(nb, s), JSON.stringify(c)).toBe(dbDone);
      // as PostgREST renders it: an ISO string with microseconds, which Date.parse cuts to milliseconds
      const rows = await sql`select seed_id, target_id, to_char(created_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as at from public.first_roads where seed_id in (${s.id}, ${nb.id})`;
      const roads = (id: string) => rows.filter((r) => r["seed_id"] === id).map((r) => ({ target: r["target_id"] as string, at: Date.parse(r["at"] as string) }));
      const A = { id: s.id, x: s.x, y: s.y, user_id: s.owner, roads: roads(s.id) } as unknown as Seed, B = { id: nb.id, x: nb.x, y: nb.y, user_id: nb.owner, roads: roads(nb.id) } as unknown as Seed;
      expect(roadDone(A, B), JSON.stringify(c)).toBe(dbDone);
      expect(Number.isInteger(dbDone)).toBe(true);
      // and the archive stores exactly this instant
      await k.abandon(nb);
      const arch = await k.archive(s);
      expect(arch.map((x) => x.done), JSON.stringify(c)).toEqual(dbDone! < Date.now() ? [dbDone] : []);
    }
  });

  // ========================================= H die vier historischen Fälle =========================================
  // Production reference values (2026-12-04). The fixtures rebuild the mechanism with the real village ids: the receipt
  // was booked while a finished road stood; the neighbour was then deleted the old way (roads gone, no archive); the
  // recomputation is ten wealth points — six Mark — lower. The values are references, never targets: nothing here (and
  // nothing in migration 0189) changes a receipt, credits a dowry or releases a quarantine.
  const HISTORIC = [
    { name: "Thunis Hideout", id: "048e29db-1c34-4a72-b534-d7f777fa666a", booked: 68, rebuilt: 62, index: 1 },
    { name: "Starigard", id: "ce7d6d61-3fa1-426d-b5da-6a5351e702c9", booked: 56, rebuilt: 50, index: 0 },
    { name: "Antifanti", id: "d3a5c831-3ae7-4ae2-989a-52c444b23513", booked: 50, rebuilt: 44, index: 0 },
    { name: "Hinterwald", id: "1a691725-6bed-4a41-925b-0a28a3c3c0df", booked: 44, rebuilt: 38, index: 0 },
  ] as const;

  it("H1 the four historic cases: booked value and today's recomputation as in production; found, held, logged — and left exactly as they are", async () => {
    const built: { c: (typeof HISTORIC)[number]; v: V }[] = [];
    for (const c of HISTORIC) {
      // roads finished before the wedding in question; one of them leads to the village that is deleted later
      const roads = c.name === "Thunis Hideout" ? 3 : c.name === "Starigard" ? 3 : c.name === "Antifanti" ? 2 : 1;
      const v = await k.village({ id: c.id, name: c.name, realm: "europe-2", ageDays: c.index === 1 ? 20 : 12 });
      const nbs: V[] = [];
      for (let i = 0; i < roads; i++) { const nb = await k.neighbour(v, 3 + i, 4); nbs.push(nb); await k.road(v, nb, v.created + (i + 1) * H); }
      if (c.name === "Thunis Hideout") {
        // 80 points at the second wedding: 35 (age) + 30 (roads) + library 10 + dairy 5; the lost road was finished after the first wedding
        await k.buy(v, "library", v.created + 3 * D); await k.buy(v, "dairy", v.created + 3 * D);
        const late = await k.neighbour(v, 0, 9);
        await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`delete from public.first_roads where seed_id = ${v.id} and target_id = ${nbs[2]!.id}`; });
        await k.road(v, late, v.created + 4 * D);
        nbs[2] = late;
      }
      built.push({ c, v });
      const receipts = await settle(v);
      const r = receipts.find((x) => x.wedding_index === c.index);
      expect(r?.dowry, c.name).toBe(c.booked);
      await k.vanishLegacy(nbs[nbs.length - 1]!);                                          // the pre-0189 loss
      const seed = await k.tsSeed(v);
      const again = weddingCalendar(seed, Date.now()).find((w) => w.k === c.index);
      expect(again?.dowry, c.name).toBe(c.rebuilt);
      expect((await k.sqlWeddings(v, Date.now()))[c.index]![1], c.name).toBe(c.rebuilt);   // SQL says the same as TypeScript today
      expect(c.booked - c.rebuilt).toBe(6);
      expect(await k.archive(v)).toEqual([]);                                              // the archive cannot bring back what was lost before it existed
    }
    const receiptsBefore = await k.rowsOf("wedding_receipts", `where seed_id in (${HISTORIC.map((c) => `'${c.id}'`).join(",")})`);
    const balances = await Promise.all(built.map((b) => k.balance(b.v)));

    // three of them are quarantined by their owner's own sync, as in production; Hinterwald's owner is inactive
    for (const { c, v } of built.filter((b) => b.c.name !== "Hinterwald")) {
      await expect(calculateTreasury(v.id, v.realm), c.name).rejects.toMatchObject({ reason: "quarantined" });
      expect(await activeQuarantine(v.id), c.name).toMatchObject({ reason: "legacy_divergent", indices: [c.index] });
    }
    const hinterwald = built.find((b) => b.c.name === "Hinterwald")!.v;
    expect(await activeQuarantine(hinterwald.id)).toBeNull();                              // latent: nobody looked

    // the regular check finds the latent case and leaves the held ones alone
    const quarantineBefore = await k.rowsOf("wedding_quarantine", `where seed_id <> '${hinterwald.id}'`);
    const dry = await auditWeddings({ realm: "europe-2", limit: 200 });
    expect(dry.findings).toEqual([{ seed: hinterwald.id, source: "typescript", reason: "legacy_divergent", indices: [0], recorded: false }]);
    expect(dry.held).toBe(3);
    expect(await activeQuarantine(hinterwald.id)).toBeNull();
    const run = await auditWeddings({ realm: "europe-2", apply: true, limit: 200 });
    expect(run.findings).toEqual([{ seed: hinterwald.id, source: "typescript", reason: "legacy_divergent", indices: [0], recorded: true }]);
    expect(await activeQuarantine(hinterwald.id)).toMatchObject({ reason: "legacy_divergent", indices: [0] });
    expect(await k.rowsOf("wedding_quarantine", `where seed_id <> '${hinterwald.id}'`)).toBe(quarantineBefore);

    // nothing was corrected, credited, re-booked or released — now or by further runs
    await auditWeddings({ realm: "europe-2", apply: true, limit: 200 });
    for (const { v } of built) await calculateTreasury(v.id, v.realm).catch(() => null);
    expect(await k.rowsOf("wedding_receipts", `where seed_id in (${HISTORIC.map((c) => `'${c.id}'`).join(",")})`)).toBe(receiptsBefore);
    expect(await Promise.all(built.map((b) => k.balance(b.v)))).toEqual(balances);
    const ids = `(${HISTORIC.map((c) => `'${c.id}'`).join(",")})`;
    expect(Number((await sql.unsafe(`select count(*) c from public.wedding_quarantine where released_at is null and seed_id in ${ids}`))[0]!["c"])).toBe(4);
    expect(Number((await sql`select count(*) c from public.wedding_quarantine where released_at is not null`)[0]!["c"])).toBe(0);
    expect(Number((await sql.unsafe(`select count(*) c from public.tax_receipts where seed_id in ${ids}`))[0]!["c"])).toBe(0);
    expect(Number((await sql.unsafe(`select count(*) c from public.road_archive where seed_id in ${ids}`))[0]!["c"])).toBe(0);
  });

  it("Z the database is sound after everything above: every integrity check reports zero", async () => {
    for (const [name, bad] of Object.entries(await k.integrity())) expect(bad, name).toBe(0);
    expect(Number((await sql`select count(*) c from public.road_archive a where not exists (select 1 from public.seeds s where s.id = a.seed_id)`)[0]!["c"])).toBe(0);
    // the audit's bookkeeping: no client reads or writes it, the server writes it only through its functions
    const priv = await sql`
      select t.name, r.role, string_agg(p.priv, ',' order by p.priv) filter (where has_table_privilege(r.role, 'public.' || t.name, p.priv)) as has
        from (values ('wedding_audit_state'), ('wedding_audit_retry'), ('village_world_rev'), ('economy_sync_state')) t(name),
             (values ('anon'), ('authenticated'), ('service_role')) r(role), (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) p(priv)
       group by 1, 2 order by 1, 2`;
    for (const r of priv) expect(r["has"], `${r["name"]} ${r["role"]}`).toBe(r["role"] === "service_role" ? "SELECT" : null);
    const exec = await sql`
      select p.proname as name, has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE') as client,
             has_function_privilege('service_role', p.oid, 'EXECUTE') as server
        from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('wedding_audit_advance', 'wedding_audit_touch', 'wedding_audit_retry_set', 'wedding_audit_retry_clear') order by 1`;
    expect(exec.map((r) => [r["name"], r["client"], r["server"]])).toEqual([["wedding_audit_advance", false, true], ["wedding_audit_retry_clear", false, true],
      ["wedding_audit_retry_set", false, true], ["wedding_audit_touch", false, true]]);
    expect(Number((await sql`select count(*) c from public.wedding_audit_retry r where not exists (select 1 from public.seeds s where s.id = r.seed_id)`)[0]!["c"])).toBe(0);
  });
});

// ======================================================= M die Migration selbst =======================================================
d("0189 Migration: Bestand unverändert, Prüfung der Live-Definitionen, sicherer Abbruch (vollständiges Schema bis 0188)", () => {
  const VOR = `sa189_vor_${process.pid}`;
  const dbs: string[] = [];
  const admin = () => postgres(BASE!, { max: 1, onnotice: () => {} });
  const fresh = async (label: string) => {
    const name = `sa189_${label}_${process.pid}`;
    const a = admin();
    try { await a.unsafe(`drop database if exists ${name} with (force)`); await a.unsafe(`create database ${name} template ${VOR}`); } finally { await a.end(); }
    dbs.push(name);
    return postgres(url(name), { max: 4, onnotice: () => {} });
  };
  const apply = (sql: postgres.Sql) => sql.unsafe(migration(TAG));
  /** Everything the migration may touch, as one hash: functions (text, owner, ACL, config), constraints, triggers, tables. */
  const catalog = async (sql: postgres.Sql) => (await sql`
    select md5(string_agg(x, E'\n' order by x)) h from (
      select 'fn ' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ') ' || pg_get_userbyid(p.proowner) || ' ' || coalesce(p.proacl::text, '-') || ' ' ||
             p.prosecdef::text || ' ' || coalesce(array_to_string(p.proconfig, ','), '') || ' ' || md5(p.prosrc) x from pg_proc p where p.pronamespace = 'public'::regnamespace
      union all select 'con ' || conrelid::regclass::text || ' ' || conname || ' ' || pg_get_constraintdef(oid) from pg_constraint where connamespace = 'public'::regnamespace
      union all select 'trg ' || tgrelid::regclass::text || ' ' || tgname || ' ' || tgenabled::text from pg_trigger where not tgisinternal
      union all select 'rel ' || c.relname || ' ' || coalesce(c.relacl::text, '-') || ' ' || c.relrowsecurity::text from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'S')
    ) q`)[0]!["h"] as string;

  beforeAll(async () => { await buildFullSchema(BASE!, VOR, PREV); }, 300000);
  afterAll(async () => { for (const name of [...dbs, VOR]) await dropDatabase(BASE!, name); });

  /** Villages with roads, purchases and wedding receipts as a database before 0189 holds them. */
  const populate = async (sql: postgres.Sql) => {
    const k = kit(sql), out: V[] = [];
    for (let i = 0; i < 6; i++) {
      const s = await k.village({ ageDays: 20 + i * 9 });
      const n1 = await k.neighbour(s, 3 + i, 4), n2 = await k.neighbour(s, 0, 12 + i * 2);      // whole even distances: no half hours, none of the changed ones
      await k.road(s, n1, s.created + (5 + i) * H, 137 * i); await k.road(n1, s, s.created + (9 + i) * H, 911);
      await k.road(n2, s, s.created + 30 * H);
      if (i % 2) await k.buy(s, "library", s.created + 4 * D);
      out.push(s, n1, n2);
    }
    return { k, villages: out };
  };
  const state = async (sql: postgres.Sql, k: ReturnType<typeof kit>, vs: V[]) => {
    const now = Date.now(), out: unknown[] = [];
    for (const v of vs) out.push([await k.balance(v), await k.sqlWeddings(v, now), await k.wealth(v, [v.created + 2 * D, v.created + 10 * D, now - 1000])]);
    return JSON.stringify(out);
  };

  it("M1 on a populated database: archive empty, every balance, wedding calendar and wealth value as before, no row of any money table touched; rerun changes nothing", async () => {
    const sql = await fresh("m1");
    try {
      const { k, villages } = await populate(sql);
      const tables = ["purchases", "tax_receipts", "wedding_receipts", "wedding_settlement", "wedding_quarantine", "first_roads", "seeds", "charters"];
      const rows = await k.snapshot(tables), before = await state(sql, k, villages);
      await apply(sql);
      expect(Number((await sql`select count(*) c from public.road_archive`)[0]!["c"])).toBe(0);
      expect(Number((await sql`select count(*) c from public.village_world_rev`)[0]!["c"])).toBe(0);
      expect((await sql`select strict_since from public.economy_sync_state`)[0]!["strict_since"]).toBeNull();
      expect(await k.snapshot(tables)).toBe(rows);
      expect(await state(sql, k, villages)).toBe(before);
      for (const [name, bad] of Object.entries(await k.integrity())) expect(bad, name).toBe(0);
      const cat = await catalog(sql);
      await apply(sql);                                                                          // rerun
      expect(await catalog(sql)).toBe(cat);
      expect(await k.snapshot(tables)).toBe(rows);
      expect(await state(sql, k, villages)).toBe(before);
    } finally { await sql.end(); }
  });

  it("M2 between migration and the new server: the former calls keep working until the first checked booking, then they are closed", async () => {
    const sql = await fresh("m2");
    try {
      const k = kit(sql), s = await k.village({ ageDays: 5 });
      await apply(sql);
      const row = [{ wedding_index: 0, occurred_at: iso(s.created + 2 * D), dowry: 38, is_grand: true, is_town: false, version: 1, next_at: iso(s.created + 9 * D) }];
      expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_receipts_book($1, $2::jsonb)`, [s.id, j(row)] as never[]))).toBe("ok");
      expect(await k.asServer((tx) => tx`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at) values (${s.id}, 1, 1, 1, 1, now())`)).toBe("ok");
      expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_settle($1, '[]'::jsonb, now())`, [s.id] as never[]))).toBe("ok");
      expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_settle_v2($1, '[]'::jsonb, now(), 0)`, [s.id] as never[]))).toBe("ok");   // the new server arrives
      expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_settle($1, '[]'::jsonb, now())`, [s.id] as never[]))).toMatch(/server outdated/);
      expect(await k.asServer((tx) => tx`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at) values (${s.id}, 2, 1, 1, 1, now())`)).toMatch(/server outdated/);
      expect(await k.asServer((tx) => tx.unsafe(`select public.tax_receipts_book($1, $2::jsonb, 0)`,
        [s.id, j([{ day: 2, population: 1, households: 1, income: 1, assessed_at: iso(s.created + 2 * D), version: 1 }])] as never[]))).toBe("ok");
    } finally { await sql.end(); }
  });

  it("M5 legitimate bookings are unchanged: the same villages synced by the former calls (before 0189) and by the checked calls (after it) get identical receipts, tax days, proofs and balances", async () => {
    const sqlA0 = await fresh("m5a");
    let villages: V[];
    try {
      villages = (await populate(sqlA0)).villages;
      await sqlA0.unsafe("insert into public.tax_cutover (singleton, at) values (true, now() - interval '40 days') on conflict do nothing");
    } finally { await sqlA0.end(); }
    // an exact copy of the populated database for the second way
    const a = admin();
    try { await a.unsafe(`drop database if exists sa189_m5b_${process.pid} with (force)`); await a.unsafe(`create database sa189_m5b_${process.pid} template sa189_m5a_${process.pid}`); } finally { await a.end(); }
    dbs.push(`sa189_m5b_${process.pid}`);
    const sqlA = postgres(url(`sa189_m5a_${process.pid}`), { max: 4, onnotice: () => {} }), sqlB = postgres(url(`sa189_m5b_${process.pid}`), { max: 4, onnotice: () => {} });
    const T = Date.now();
    const spy = vi.spyOn(Date, "now").mockImplementation(() => T);                     // both ways compute at the same instant
    const calls = new Set<string>();
    pg.before = async (op) => { if (op.kind !== "read") calls.add(`${op.kind}:${op.name}`); return undefined; };
    const sync = async (sql: postgres.Sql) => {
      pg.sql = sql; resetWeddingSwitchCache(); calls.clear();
      const answers: unknown[] = [];
      for (let round = 0; round < 2; round++) for (const v of villages) {              // twice: the tax days come in batches
        const r = await calculateTreasury(v.id, v.realm);
        if (round) answers.push([r.balance, r.daily, r.population, r.earned, r.settled, r.pending]);
      }
      const k = kit(sql);
      return {
        answers: JSON.stringify(answers),
        receipts: await k.rowsOf("wedding_receipts"),
        tax: await k.rowsOf("tax_receipts"),
        proof: (await sql`select seed_id, settled_through, quiet_until, anchor_index from public.wedding_settlement order by seed_id`).map((r) => Object.values(r).join("|")).join("\n"),
        quarantine: await k.rowsOf("wedding_quarantine"),
        balances: JSON.stringify(await Promise.all(villages.map((v) => k.balance(v)))),
        used: [...calls].sort(),
      };
    };
    try {
      const before = await sync(sqlA);                                                 // no 0189: the former calls
      expect(before.used).toContain("rpc:wedding_settle");
      expect(before.used).toContain("write:tax_receipts");
      expect(before.used.some((c) => /_v2|tax_receipts_book|economy/.test(c))).toBe(false);
      await apply(sqlB);
      const after = await sync(sqlB);                                                  // with 0189: the checked calls
      expect(after.used).toContain("rpc:wedding_settle_v2");
      expect(after.used).toContain("rpc:tax_receipts_book");
      expect(after.used.some((c) => c === "rpc:wedding_settle" || c === "rpc:wedding_receipts_book" || c === "write:tax_receipts")).toBe(false);
      expect(before.receipts.length).toBeGreaterThan(100);
      expect(before.tax.length).toBeGreaterThan(100);
      expect(after.receipts).toBe(before.receipts);
      expect(after.tax).toBe(before.tax);
      expect(after.proof).toBe(before.proof);
      expect(after.quarantine).toBe(before.quarantine);
      expect(after.quarantine).toBe("");
      expect(after.balances).toBe(before.balances);
      expect(after.answers).toBe(before.answers);
    } finally { spy.mockRestore(); pg.before = null; await sqlA.end(); await sqlB.end(); }
  }, 120000);

  /** Runs a read-only check script of docs/sql/0189 as it is (one connection, statement by statement); rows by their `art`. */
  const runScript = async (sql: postgres.Sql, file: string, readOnly = true) => {
    const text = readFileSync(join(__dirname, "..", "..", "docs", "sql", "0189", file), "utf8").split("\n").filter((l) => !l.trimStart().startsWith("--")).join("\n");
    const statements = text.split(/;\s*\n/).map((x) => x.trim()).filter(Boolean);
    expect(statements[0]).toBe("BEGIN TRANSACTION READ ONLY");
    expect(statements[statements.length - 1]!.replace(/;$/, "")).toBe("ROLLBACK");
    // a read-only script has exactly one transaction, and it is read-only
    if (readOnly) expect(statements.filter((x) => /^(BEGIN|COMMIT|UPDATE|INSERT|DELETE|ALTER|DROP|CREATE)\b/i.test(x))).toEqual(["BEGIN TRANSACTION READ ONLY"]);
    const out: Record<string, Record<string, unknown>[]> = {};
    const c = await sql.reserve();
    try {
      for (const st of statements) for (const row of await c.unsafe(st)) (out[String(row["art"])] ??= []).push(row);
    } finally { c.release(); }
    return out;
  };

  it("D3 publish guard for the build time: the pre-check names every road that can be affected and every booked wedding in its window; after the migration the post-check names each village the new server would quarantine — and no booking is changed", async () => {
    const sql = await fresh("d3");
    try {
      const k = kit(sql);
      await sql.unsafe("create schema if not exists drizzle; create table if not exists drizzle.__drizzle_migrations (id serial primary key, hash text, created_at bigint)");
      pg.sql = sql; resetWeddingSwitchCache();
      const now = Date.now();
      /** A village whose weddings were booked by a server that built the road to `(dx, dy)` one hour faster than the uniform rule. */
      const bookedOneHourShort = async (dx: number, dy: number, hoursNew: number) => {
        const v = await k.village({ ageDays: 60 }), nb = await k.neighbour(v, dx, dy);
        const w = (await k.sqlWeddings(v, now)).find(([t]) => t - v.created > (hoursNew + 2) * H)!;   // a wedding late enough for the road to be finished at it
        await k.road(v, nb, w[0] - (hoursNew - 1) * H - 30 * MIN);                                     // short rule: finished 30 minutes before it; uniform rule: 30 minutes after
        const seed = await k.tsSeed(v, now);
        expect(seed.worldRev).toBeUndefined();                                                         // a database before 0189
        expect(seed.civicRoads).toEqual([{ at: w[0] + 30 * MIN }]);
        const short: Seed = { ...seed, civicRoads: seed.civicRoads!.map((r) => ({ at: r.at - H })) };
        expect(weddingSettlementProblem(await settleWeddings(short, now))).toBeNull();                 // booked through the former calls
        const booked = await bookedReceipts(v.id), hit = booked.find((b) => Date.parse(b.occurred_at) === w[0])!;
        expect(hit.dowry).toBe(w[1] + 6);                                                              // with the road bonus
        return { v, nb, wedding: w[0], index: hit.wedding_index, dowry: hit.dowry, followers: booked.filter((b) => Date.parse(b.occurred_at) > w[0]).length };
      };
      const known = await bookedOneHourShort(27, 120, 62);     // 123 tiles: Math.hypot misses the whole number in V8 (61 instead of 62 hours); SQL always said 62
      const maybe = await bookedOneHourShort(0, 19, 10);       // 19 tiles: correct in V8 — affected only if another runtime rounded differently
      // roads without a booked wedding in their window, and distances where nothing changes
      const calm = await k.village({ ageDays: 60 });
      const c17 = await k.neighbour(calm, 0, 17), c101 = await k.neighbour(calm, 20, 99), c20 = await k.neighbour(calm, 0, 20), c5 = await k.neighbour(calm, 3, 4), c13 = await k.neighbour(calm, 5, 12);
      for (const nb of [c17, c101, c20, c5, c13]) await k.road(calm, nb, calm.created + 9 * D + 7 * H);
      expect(weddingSettlementProblem(await settleWeddings(await k.tsSeed(calm, now), now))).toBeNull();
      const tables = ["wedding_receipts", "wedding_settlement", "tax_receipts", "purchases", "wedding_quarantine", "first_roads", "seeds"];
      const rows = await k.snapshot(tables);

      // the script's list of offsets where the former code (Math.round(Math.hypot(…) / 2)) differs from the uniform rule is the one this runtime computes
      // (0 … 511 on purpose: the list is part of the applied check package of 0189 and stays as it ran. A road is at most 120 tiles long
      //  (first_road_guard), so the further offsets of the 1024 map — 64 in all — can never be a road; D1 covers the whole map.)
      const former: string[] = [];
      for (let dx = 0; dx < 512; dx++) for (let dy = dx; dy < 512; dy++)
        if (Math.max(8, Math.round(Math.hypot(dx, dy) * 0.5)) !== roadHours({ x: 0, y: 0 }, { x: dx, y: dy })) former.push(`(${dx},${dy})`);
      const listed = /WITH v8\(dx, dy\) AS \(VALUES ([^\n]*(?:\n[^\n]*){2})\),\npaare/.exec(readFileSync(join(__dirname, "..", "..", "docs", "sql", "0189", "01_vorher.sql"), "utf8"))![1]!.replace(/\s/g, "").split("),(").map((x) => `(${x.replace(/[()]/g, "")})`);
      expect(listed.sort()).toEqual(former.sort());
      expect(former.length).toBe(31);

      // ---------- 01_vorher.sql (before the migration) ----------
      const pre = await runScript(sql, "01_vorher.sql");
      expect(pre["pruefung"]!.map((r) => r["ok"])).toEqual(pre["pruefung"]!.map(() => true));
      const pair = (r: Record<string, unknown>) => `${Math.min(r["dx"] as number, r["dy"] as number)}/${Math.max(r["dx"] as number, r["dy"] as number)}`;
      const road = [...(pre["bauzeit_sql"] ?? []), ...(pre["bauzeit_ts"] ?? []), ...(pre["bauzeit_ts_moeglich"] ?? [])]
        .map((r) => [r["art"], pair(r), r["entfernung"], r["stunden_sql_alt"], r["stunden_neu"], r["sql_aendert_sich"], r["ts_v8_bekannt"], Number(r["belege_im_fenster"]), Number(r["folgebelege"])]);
      expect(road.sort()).toEqual([
        ["bauzeit_sql", "0/17", 17, 8, 9, true, false, 0, 0],                    // database changes; no wedding in the window
        ["bauzeit_sql", "20/99", 101, 50, 51, true, true, 0, 0],                 // database and (V8) server code change; no wedding in the window
        ["bauzeit_ts", "27/120", 123, 62, 62, false, true, 1, known.followers],  // server code only (V8) — a booked wedding in the window: STOP S3
        ["bauzeit_ts_moeglich", "0/19", 19, 10, 10, false, false, 1, maybe.followers],   // only if the runtime differed — a booked wedding in the window: STOP S4
      ].sort());                                                                 // 20, 5 and 13 tiles: not listed, nothing can change
      expect(known.followers).toBeGreaterThan(0);
      expect(pre["beleg_im_fenster"]!.map((r) => [r["dorf"], r["wedding_index"], (r["occurred_at"] as Date).getTime(), r["mitgift"], r["strasse_zu"], Number(r["folgebelege"]), r["schon_in_quarantaene"]]).sort()).toEqual([
        [known.v.id, known.index, known.wedding, known.dowry, known.nb.id, known.followers, false],
        [maybe.v.id, maybe.index, maybe.wedding, maybe.dowry, maybe.nb.id, maybe.followers, false],
      ].sort());
      // both already differ from the SQL calendar today (the database never built these roads faster)
      expect(pre["belege_gegen_sql_vorher"]!.map((r) => r["dorf"]).sort()).toEqual([known.v.id, maybe.v.id].sort());
      expect(await k.snapshot(tables)).toBe(rows);                                // the script reads only

      // ---------- the migration: goes through (no SQL value moves), changes no booking ----------
      await apply(sql);
      expect(await k.snapshot(tables)).toBe(rows);

      // ---------- 02_nachher.sql (after the migration, BEFORE publishing the server) ----------
      const post = await runScript(sql, "02_nachher.sql");
      expect(post["pruefung"]!.map((r) => r["ok"])).toEqual(post["pruefung"]!.map(() => true));
      expect(post["integritaet"]!.map((r) => r["ok"])).toEqual(post["integritaet"]!.map(() => true));
      expect(post["belege_gegen_sql"]!.map((r) => [r["dorf"], r["erster_index"], r["schon_in_quarantaene"]]).sort()).toEqual([[known.v.id, known.index, false], [maybe.v.id, maybe.index, false]].sort());
      expect(Number(post["belege_gegen_sql"]!.find((r) => r["dorf"] === known.v.id)!["abweichende_belege"])).toBe(1 + known.followers);   // the wedding in the window and every one after it
      expect(await k.snapshot(tables)).toBe(rows);

      // ---------- what publishing would do: exactly the named villages are found by the new server, the others are clean ----------
      resetWeddingSwitchCache();
      const check = async (v: V) => auditVillage(await k.tsSeed(v, now), now, false);
      expect(await check(known.v)).toMatchObject({ state: "finding", finding: { source: "typescript", recorded: false } });
      expect(await check(maybe.v)).toMatchObject({ state: "finding", finding: { source: "typescript", recorded: false } });
      expect(await check(calm)).toEqual({ state: "clean" });
      for (const v of [known.nb, maybe.nb, c17, c101, c20]) expect(await check(v)).toEqual({ state: "clean" });
      expect(await k.snapshot(tables)).toBe(rows);                                // a dry run: nothing recorded, nothing booked, nothing changed
    } finally { await sql.end(); }
  }, 120000);

  /** Runs a whole script of docs/sql/0189 that contains a DO block as one batch on one connection. */
  const runWhole = async (sql: postgres.Sql, file: string): Promise<string> => {
    const text = readFileSync(join(__dirname, "..", "..", "docs", "sql", "0189", file), "utf8");
    const c = await sql.reserve();
    try { await c.unsafe(text); return "ok"; }
    catch (e) { await c.unsafe("rollback"); return (e as Error).message; }
    finally { c.release(); }
  };

  it("M6 baseline without 0189: two villages that visited each other, deleted at the same time, already deadlock today — one deletion is stopped and rolled back whole, the repetition succeeds", async () => {
    const sql = await fresh("m6"), name = `sa189_m6_${process.pid}`;
    const h = postgres(url(name), { max: 1, onnotice: () => {} }), a = postgres(url(name), { max: 1, onnotice: () => {} }), b = postgres(url(name), { max: 1, onnotice: () => {} });
    try {
      expect((await sql`select to_regclass('public.road_archive') r`)[0]!["r"]).toBeNull();     // a database before the migration
      const k = kit(sql), x1 = await k.village({ ageDays: 6 }), x2 = await k.village({ ageDays: 6 });
      await sql`insert into public.village_visits (visitor_seed, visited_seed) values (${x1.id}, ${x2.id}), (${x2.id}, ${x1.id})`;
      await k.buy(x1, "library", x1.created + D);
      const waiting = async (n: number) => {
        for (let i = 0; i < 500; i++) {
          if (Number((await sql`select count(*) c from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`)[0]!["c"]) >= n) return;
          await new Promise((r) => setTimeout(r, 10));
        }
        throw new Error("never blocked");
      };
      // deletion 1 is held at its purchases (after it deleted its own visit rows); deletion 2 runs up to its village row,
      // whose foreign key needs the visit row deletion 1 holds; released, deletion 1 needs the visit row deletion 2 holds
      let release!: () => void; const held = new Promise<void>((r) => { release = r; });
      let ready!: () => void; const locked = new Promise<void>((r) => { ready = r; });
      const holding = h.begin(async (tx) => { await tx`select 1 from public.purchases where seed_id = ${x1.id} for update`; ready(); await held; });
      await locked;
      const d1 = err(a.begin((tx) => k.abandon(x1, tx)));
      await waiting(1);
      const d2 = err(b.begin((tx) => k.abandon(x2, tx)));
      await waiting(2);
      release(); await holding;
      const out = await Promise.all([d1, d2]);
      expect([...out].sort()[0]).toMatch(/deadlock detected/);
      expect(out.filter((m) => m === "ok").length).toBe(1);
      const kept = out[0] === "ok" ? x2 : x1;
      expect((await sql`select id from public.seeds where id in (${x1.id}, ${x2.id})`).map((r) => r["id"])).toEqual([kept.id]);
      await k.abandon(kept);
      expect((await sql`select count(*) c from public.seeds where id in (${x1.id}, ${x2.id})`)[0]!["c"]).toBe("0");

      // The constellation of A15 (common road neighbour, only ONE of the two visited the other) does NOT deadlock
      // before 0189, in the same interleaving: deletion 2 needs nothing deletion 1 holds. With 0189 it can (A15).
      const s = await k.village({ ageDays: 6 }), y1 = await k.neighbour(s, 5, 0), y2 = await k.neighbour(s, 0, 5);
      await k.road(y1, s, s.created + H); await k.road(s, y2, s.created + 2 * H);
      await sql`insert into public.village_visits (visitor_seed, visited_seed) values (${y2.id}, ${y1.id})`;
      await k.buy(y1, "library", y1.created + D);
      let release2!: () => void; const held2 = new Promise<void>((r) => { release2 = r; });
      let ready2!: () => void; const locked2 = new Promise<void>((r) => { ready2 = r; });
      const holding2 = h.begin(async (tx) => { await tx`select 1 from public.purchases where seed_id = ${y1.id} for update`; ready2(); await held2; });
      await locked2;
      const e1 = err(a.begin((tx) => k.abandon(y1, tx)));
      await waiting(1);
      expect(await err(b.begin((tx) => k.abandon(y2, tx)))).toBe("ok");                // runs through while deletion 1 is still held
      release2(); await holding2;
      expect(await e1).toBe("ok");
    } finally { await h.end(); await a.end(); await b.end(); await sql.end(); }
  });

  it("M7 rollback of the server (03_rollback_server.sql): until the switch is reset the former calls stay closed; after it they work again, bookings of the new calls stand, and exactly the villages the script names fall into quarantine with the former code", async () => {
    const sql = await fresh("m7");
    try {
      const k = kit(sql);
      await sql.unsafe("insert into public.tax_cutover (singleton, at) values (true, now() - interval '3 days') on conflict do nothing");
      await apply(sql);
      pg.sql = sql; resetWeddingSwitchCache();
      const a = await k.village({ ageDays: 12 }), na = await k.neighbour(a, 3, 4), b = await k.village({ ageDays: 12 });
      await k.road(a, na, a.created + 3 * H);
      // the new server works: checked bookings (the switch is set), then A's neighbour is deleted and archived
      const ra = await calculateTreasury(a.id, a.realm), rb = await calculateTreasury(b.id, b.realm);
      expect((await sql`select strict_since from public.economy_sync_state`)[0]!["strict_since"]).not.toBeNull();
      await k.abandon(na);
      expect((await calculateTreasury(a.id, a.realm)).balance).toBe(ra.balance);                 // with the archive nothing moves
      const tables = ["wedding_receipts", "tax_receipts", "purchases"];
      const booked = await k.snapshot(tables), receiptsA = await bookedReceipts(a.id), receiptsB = await bookedReceipts(b.id);
      expect(receiptsA.length).toBeGreaterThan(0);
      /** the village as the FORMER server code computes it: no archive, no revision */
      const former = async (v: V): Promise<Seed> => {
        const { worldRev: _rev, ...seed } = await k.tsSeed(v);
        void _rev;
        return { ...seed, civicRoads: (seed.civicRoads ?? []).filter((r) => r.until === undefined) };
      };
      // step 2 of the instruction (former server published, switch not yet reset): it books nothing, changes nothing
      const closed = await settleWeddings(await former(b), Date.now()).then((r) => weddingSettlementProblem(r)?.reason ?? "booked", (e: unknown) => (e as Error).message);
      expect(closed).not.toBe("booked");
      expect(await k.asServer((tx) => tx`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at) values (${b.id}, 99, 1, 1, 1, now())`)).toMatch(/server outdated/);
      expect(await k.snapshot(tables)).toBe(booked);

      // steps 3–5: the script
      const run = await runScript(sql, "03_rollback_server.sql", false);
      expect(run["lage"]![0]!["strikt_seit"]).not.toBeNull();
      expect([Number(run["lage"]![0]!["archivzeilen"]), Number(run["lage"]![0]!["doerfer_mit_archiv"])]).toEqual([1, 1]);
      expect(run["rollback_quarantaene"]!.map((r) => [r["dorf"], Number(r["archivierte_strassen"]), Number(r["betroffene_belege"]) > 0, r["schon_in_quarantaene"]])).toEqual([[a.id, 1, true, false]]);
      expect(run["kontrolle"]![0]).toMatchObject({ strikt_seit: null, alte_wege_offen: true });
      expect(await k.snapshot(tables)).toBe(booked);                                             // the reset touches no booking
      expect([await k.balance(a), await k.balance(b)]).toEqual([ra.balance, rb.balance]);

      // the former calls work again and continue what the new calls booked
      const okB = await settleWeddings(await former(b), Date.now());
      expect(weddingSettlementProblem(okB)).toBeNull();
      expect(await bookedReceipts(b.id)).toEqual(receiptsB);
      expect(await k.asServer((tx) => tx`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at) values (${b.id}, 99, 1, 1, 1, now())`)).toBe("ok");
      // the limit the script names: A lost a neighbour after the migration; the former code does not know the archive
      const badA = await settleWeddings(await former(a), Date.now());
      expect(badA.quarantine).toMatchObject({ reason: "legacy_divergent", recorded: true });
      expect((await activeQuarantine(a.id))?.reason).toBe("legacy_divergent");
      expect(await bookedReceipts(a.id)).toEqual(receiptsA);                                     // held, not changed
      expect(await k.balance(a)).toBe(ra.balance);
      expect(await activeQuarantine(b.id)).toBeNull();

      // forward again: the first checked booking of the new server closes the former calls by itself; the quarantine stays
      await calculateTreasury(b.id, b.realm);
      expect((await sql`select strict_since from public.economy_sync_state`)[0]!["strict_since"]).not.toBeNull();
      expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_settle($1, '[]'::jsonb, now())`, [b.id] as never[]))).toMatch(/server outdated/);
      await expect(calculateTreasury(a.id, a.realm)).rejects.toMatchObject({ reason: "quarantined" });
    } finally { await sql.end(); }
  }, 120000);

  it("M8 rollback of the migration (04_rollback_migration.sql): refused once the switch is set or a road is archived; otherwise the schema is exactly the one before 0189, no row is touched, and the migration can be applied again", async () => {
    // ---- the guards ----
    const g = await fresh("m8g");
    try {
      const k = kit(g), { villages } = await populate(g);
      await apply(g);
      const cat = await catalog(g), s = villages[0]!, n1 = villages[1]!;
      expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_settle_v2($1, '[]'::jsonb, now(), 0)`, [s.id] as never[]))).toBe("ok");
      expect(await runWhole(g, "04_rollback_migration.sql")).toMatch(/strict_since ist gesetzt/);
      await g`update public.economy_sync_state set strict_since = null`;
      await k.abandon(n1);                                                                       // a finished road is archived
      expect(await runWhole(g, "04_rollback_migration.sql")).toMatch(/road_archive enthält 1 Straße\(n\) – gesperrt/);
      expect(await catalog(g)).toBe(cat);                                                        // both refusals changed nothing
      expect((await k.archive(s)).length).toBe(1);
    } finally { await g.end(); }
    // ---- the rollback itself ----
    const sql = await fresh("m8");
    try {
      const { k, villages } = await populate(sql);
      const tables = ["purchases", "tax_receipts", "wedding_receipts", "wedding_settlement", "wedding_quarantine", "first_roads", "seeds", "charters"];
      const cat0 = await catalog(sql), rows0 = await k.snapshot(tables), state0 = await state(sql, k, villages);
      await apply(sql);
      const cat1 = await catalog(sql);
      expect(cat1).not.toBe(cat0);
      expect(await runWhole(sql, "04_rollback_migration.sql")).toBe("ok");
      expect(await catalog(sql)).toBe(cat0);                                                     // functions, rights, constraints, triggers, tables: as before 0189
      expect(await k.snapshot(tables)).toBe(rows0);
      expect(await state(sql, k, villages)).toBe(state0);
      const s = villages[0]!;
      expect(await k.asServer((tx) => tx.unsafe(`select public.wedding_settle($1, '[]'::jsonb, now())`, [s.id] as never[]))).toBe("ok");   // the former calls, without any gate
      expect(await runWhole(sql, "04_rollback_migration.sql")).toMatch(/nicht \(vollständig\) eingespielt/);   // a second run finds nothing to roll back
      const proof = await k.rowsOf("wedding_settlement");
      await apply(sql);                                                                          // and forward again
      expect(await catalog(sql)).toBe(cat1);
      expect(await k.rowsOf("wedding_settlement")).toBe(proof);
    } finally { await sql.end(); }
  }, 120000);

  it("M3 safe abort: if the uniform build time would move a booked dowry or a balance, the migration stops and leaves everything as it was", async () => {
    const sql = await fresh("m3");
    try {
      const k = kit(sql), s = await k.village({ ageDays: 9 }), nb = await k.neighbour(s, 0, 17);   // 17 tiles: 8.5 → the old SQL said 8 hours, the uniform rule 9
      await k.road(s, nb, s.created + 2 * D - 8 * H - 30 * MIN);                                     // finished half an hour before the first wedding (old) / after it (new)
      const now = Date.now(), wed = await k.sqlWeddings(s, now), bal = await k.balance(s), cat = await catalog(sql);
      expect(wed[0]![1]).toBe(Math.floor(20 + 0.6 * 40));                                             // with the road: 40 points → 44 Mark
      const message = await err(apply(sql));
      expect(message).toMatch(/0189: die einheitliche Bauzeit würde Kasse oder Hochzeitskalender von 2 Dorf/);   // both ends of the road
      expect(message).toContain(s.id);
      // nothing of the switch took effect: old definitions, old values
      expect((await sql`select position('public.road_finish(' in pg_get_functiondef('public.road_done(uuid,uuid)'::regprocedure)) p`)[0]!["p"]).toBe(0);
      expect((await sql`select position('road_archive' in pg_get_functiondef('public.village_civic_wealth(uuid,timestamptz)'::regprocedure)) p`)[0]!["p"]).toBe(0);
      expect(await k.sqlWeddings(s, now)).toEqual(wed);
      expect(await k.balance(s)).toBe(bal);
      expect(await catalog(sql)).toBe(cat);                                                           // one transaction: not even the new tables stay
    } finally { await sql.end(); }
  });

  it("M4 unexpected live definitions abort before anything changes: road_done, village_civic_wealth and both deletion functions", async () => {
    const swap = async (sql: postgres.Sql, fn: string, from: string, to: string) => {
      const def = (await sql.unsafe(`select pg_get_functiondef('${fn}'::regprocedure) d`))[0]!["d"] as string;
      if (!def.includes(from)) throw new Error(`fixture: ${fn} lacks ${from}`);
      await sql.unsafe(def.replace(from, to));
    };
    const cases: [string, string, string, string, RegExp][] = [
      ["rd", "public.road_done(uuid,uuid)", "* 0.5))::int", "* 0.50))::int", /road_done hat nicht die erwartete Fassung/],
      ["cw", "public.village_civic_wealth(uuid,timestamptz)", "<= _at)) + 25 + stage*5", "<= _at)) + 25 + stage * 5", /village_civic_wealth hat nicht den erwarteten Straßenterm/],
      ["ab", "public.abandon_village(uuid)", "DELETE FROM first_roads WHERE seed_id = _seed OR target_id = _seed;", "DELETE FROM first_roads WHERE seed_id = _seed;", /abandon_village\(uuid\) löscht Straßen nicht wie erwartet/],
      ["pu", "public.purge_user_data(uuid)", "DELETE FROM first_roads WHERE seed_id = _seed OR target_id = _seed;", "DELETE FROM first_roads WHERE target_id = _seed OR seed_id = _seed;", /purge_user_data\(uuid\) löscht Straßen nicht wie erwartet/],
    ];
    for (const [label, fn, from, to, want] of cases) {
      const sql = await fresh(`m4${label}`);
      try {
        await swap(sql, fn, from, to);
        const cat = await catalog(sql);
        expect(await err(apply(sql)), fn).toMatch(want);
        expect(await catalog(sql), fn).toBe(cat);
      } finally { await sql.end(); }
    }
  });
});
