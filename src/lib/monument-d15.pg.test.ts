// D15 – Monumentpreise bis zur Hansestadt (migration 0172) against a throw-away PostgreSQL with the COMPLETE schema
// (full-schema.testkit.ts: every journal migration, files unchanged). BUILD_MAIL_TEST_PG=postgres://… ; own database.
//
// The delivered switch (lab 2026-12-01, public 2100) is tested as delivered; for the rules after the cut-over the test
// moves only monument_price_since('lab') into the past (the clock cannot be moved), nothing else.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";
import { MONUMENT_LAB_SINCE, MONUMENT_SINCE, MONUMENT_PRICES_NEW, MONUMENT_PRICES_OLD, monumentSince } from "@/game/monument-price";
import { MONUMENTS } from "@/game/economy";
import { materialOf } from "@/game/resources";
import { countsAsBuilding } from "@/game/civic";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: D15 DB tests must run");
const d = BASE ? describe : describe.skip;
const DB = `d15_${process.pid}_${Date.now()}`;
let n = 0, jn = 0;
const uid = () => `00000000-0000-0000-0000-${(0xd15000 + ++n).toString(16).padStart(12, "0")}`;
type V = { id: string; owner: string; x: number; y: number };
/** A minimal live journal as drizzle keeps it, so the check package can read it. */
const journal = async (q: postgres.Sql, tags: string[]) => {
  await q.unsafe("create schema if not exists drizzle; create table if not exists drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)");
  for (const t of tags) await q`insert into drizzle.__drizzle_migrations (hash, created_at) values (${createHash("sha256").update(migration(t)).digest("hex")}, ${++jn})`;
};
const pruefpaket = async (q: postgres.Sql, file: string) => {
  const text = readFileSync(new globalThis.URL(`../../docs/sql/0172/${file}`, import.meta.url), "utf8");
  expect(text).toMatch(/^BEGIN TRANSACTION READ ONLY;$/m);
  expect(text.trimEnd().endsWith("ROLLBACK;")).toBe(true);
  expect(text).toContain(createHash("sha256").update(migration("0172_monumentpreise_d15")).digest("hex"));
  const sets = (await q.unsafe(text)) as unknown as Record<string, unknown>[][];
  return sets.flat().filter((r) => r["art"] === "pruefung") as { pruefung: string; ok: boolean; befund: string }[];
};
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);

d("D15 Monumentpreise, Raten, Bestandsschutz, Material (0172, complete schema)", () => {
  let sql: postgres.Sql;
  beforeAll(async () => { sql = postgres(await buildFullSchema(BASE!, DB), { max: 4, onnotice: () => {} }); }, 180000);
  afterAll(async () => { await sql.end(); await dropDatabase(BASE!, DB); });

  /** A village five days old with money, store and a fresh rank certificate; `had` = earlier rows as [item, created_at]. */
  const village = async (o: { realm?: string; rank?: number; money?: number; had?: [string, string][] } = {}): Promise<V> => {
    const id = uid(), owner = uid(), x = 100 + (n % 80) * 5, y = 200;
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${owner}, 'Test', ${"Dorf " + n}, ${x}, ${y}, ${o.realm ?? "lab"}, now() - interval '5 days')`;
      await tx`insert into public.village_sites (seed_id, way, certified_at) values (${id}, 'grain', now() - interval '4 days')`;
      await tx`insert into public.rank_certificates (seed_id, rank, citizens, ways, certified_at) values (${id}, ${o.rank ?? 5}, 3000, 2, now())`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, 'test_money', ${-(o.money ?? 400000)}, '2026-11-01T00:00:00Z')`;
      for (const [item, at] of o.had ?? []) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at, x, y) values (${id}, ${owner}, ${item}, 0, ${at}, ${item.endsWith("1") ? x + 2 : null}, ${item.endsWith("1") ? y : null})`;
    });
    await sql`select public.resource_refresh_try(${id}, (now() at time zone 'utc')::date)`;
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      for (const r of ["wood", "stone"]) await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${id}, ${r}, 90, 'prod', ${"test-" + ++n}, now())`;
    });
    return { id, owner, x, y };
  };
  type Row = { cost: number; material: { wood: [number, number]; stone: [number, number]; kontor: number } | null };
  const buy = (v: V, item: string, cost: number | null = null, place = false) => sql.begin(async (tx) => {
    await tx`select set_config('test.uid', ${v.owner}, true), set_config('test.role', 'authenticated', true)`;
    await tx.unsafe("set local role authenticated");
    return (await tx`insert into public.purchases (seed_id, user_id, item, cost, x, y, kontor_max) values (${v.id}, ${v.owner}, ${item}, ${cost ?? 0}, ${place ? v.x + 2 : null}, ${place ? v.y : null}, 100000) returning cost, material`)[0] as unknown as Row;
  });
  const balance = async (v: V) => (await sql`select public.village_balance(${v.id}) b`)[0]!["b"] as number;
  const stock = async (v: V) => (await sql`select public.resource_stock(${v.id}, 'wood') w, public.resource_stock(${v.id}, 'stone') s`)[0] as unknown as { w: number; s: number };
  /** The clock cannot be moved, so the test moves the switch: every map on one instant, in the past (active) or far ahead (before the cut-over). */
  const setSince = (ts: string) => sql.unsafe(`CREATE OR REPLACE FUNCTION public.monument_price_since(_realm text) RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path TO 'public'
    AS $$ SELECT CASE WHEN _realm IS NULL OR _realm = '' THEN timestamptz '2100-01-04 00:00:00+00' ELSE timestamptz '${ts}' END $$`);
  const activateLab = () => setSince("2026-11-20 00:00:00+00");

  it("D0 Prüfpaket: 01_vorher auf dem Stand vor 0172 und 02_nachher auf dem vollständigen Stand zeigen nur ok; die Migration lässt sich wiederholen", async () => {
    const before = `${DB}_vor`;
    const q = postgres(await buildFullSchema(BASE!, before, "0171_begleitmigration_0171"), { max: 1, onnotice: () => {} });
    try {
      const tags = journalTags();
      await journal(q, tags.slice(0, tags.indexOf("0172_monumentpreise_d15")));
      const vor = await pruefpaket(q, "01_vorher.sql");
      expect(vor.length).toBeGreaterThanOrEqual(8);
      expect(vor.filter((r) => !r.ok)).toEqual([]);
      const guard = async () => (await q`select md5(pg_get_functiondef('public.purchase_guard()'::regprocedure)) || md5(pg_get_functiondef('public.purchase_material()'::regprocedure)) h`)[0]!["h"];
      await q.unsafe(migration("0172_monumentpreise_d15")); await q.unsafe(migration("0173_begleitmigration_0173"));
      const once = await guard();
      await q.unsafe(migration("0172_monumentpreise_d15"));                             // a second run changes nothing
      expect(await guard()).toBe(once);
      await journal(q, ["0172_monumentpreise_d15", "0173_begleitmigration_0173"]);
      const nach = await pruefpaket(q, "02_nachher.sql");
      expect(nach.length).toBeGreaterThanOrEqual(14);
      expect(nach.filter((r) => !r.ok)).toEqual([]);
    } finally { await q.end(); await dropDatabase(BASE!, before); }
  }, 180000);

  it("D6 Migration 0176 (öffentliche Aktivierung): prüft vor der Änderung, bricht bei Abweichung ohne Änderung ab, lässt sich wiederholen; Prüfpaket", async () => {
    const name = `${DB}_pub`;
    const q = postgres(await buildFullSchema(BASE!, name, "0175_market_sales_server_only"), { max: 1, onnotice: () => {} });
    const since = async (r: string) => ((await q`select public.monument_price_since(${r}) t`)[0]!["t"] as Date).toISOString();
    const M = migration("0176_monumentpreise_oeffentlich"), PH = "2100-01-04T00:00:00.000Z", CUT = "2026-12-01T00:00:00.000Z";
    const paket = async (file: string) => {
      const text = readFileSync(new globalThis.URL(`../../docs/sql/0176/${file}`, import.meta.url), "utf8");
      expect(text).toMatch(/^BEGIN TRANSACTION READ ONLY;$/m);
      expect(text.trimEnd().endsWith("ROLLBACK;")).toBe(true);
      expect(text).toContain(createHash("sha256").update(M).digest("hex"));
      return ((await q.unsafe(text)) as unknown as Record<string, unknown>[][]).flat().filter((r) => r["art"] === "pruefung") as { pruefung: string; ok: boolean }[];
    };
    try {
      const tags = journalTags();
      await journal(q, tags.slice(0, tags.indexOf("0176_monumentpreise_oeffentlich")));
      expect([await since("lab"), await since("europe")]).toEqual([CUT, PH]);
      const id = uid(), owner = uid();
      const seed = async (realm: string) => { const sid = uid(); await q.begin(async (tx) => { await tx`set local session_replication_role = replica`;
        await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm) values (${sid}, ${uid()}, 'T', ${"P" + n}, ${100 + (n % 80) * 5}, 300, ${realm})`; }); return sid; };
      const row = (sid: string, item: string, at: string) => q.begin(async (tx) => { await tx`set local session_replication_role = replica`;
        await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${sid}, ${owner}, ${item}, 800, ${at})`; });
      void id;
      const eu = await seed("europe-2"), lab = await seed("lab");
      // allowed and untouched: old public purchases before the cut-over, and lab purchases after it
      await row(eu, "cathedral1", "2026-11-30T23:59:59Z"); await row(lab, "theater1", "2026-12-02T00:00:00Z");
      const vor = await paket("01_vorher.sql");
      expect(vor.length).toBeGreaterThanOrEqual(6);
      expect(vor.filter((r) => !r.ok)).toEqual([]);
      // a) a public monument step bought at the old price after the cut-over: abort, nothing changed
      await row(eu, "cathedral2", "2026-12-01T00:00:00Z");
      expect(await err(q.unsafe(M))).toMatch(/D15 0176: nach dem Stichtag/);
      expect((await paket("01_vorher.sql")).filter((r) => !r.ok).length).toBe(1);
      expect([await since("lab"), await since("europe"), await since("europe-2")]).toEqual([CUT, PH, PH]);
      await q`delete from public.purchases where seed_id = ${eu} and item = 'cathedral2'`;
      // b) a public instalment row already exists: abort
      await row(eu, "cathedral2:r1", "2026-11-30T12:00:00Z");
      expect(await err(q.unsafe(M))).toMatch(/D15 0176: auf einer öffentlichen Karte existiert bereits eine Monumentrate/);
      await q`delete from public.purchases where seed_id = ${eu} and item = 'cathedral2:r1'`;
      // c) lab not on the expected date: abort
      await q.unsafe(`CREATE OR REPLACE FUNCTION public.monument_price_since(_realm text) RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$ SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2026-12-05 00:00:00+00' ELSE timestamptz '2100-01-04 00:00:00+00' END $$`);
      expect(await err(q.unsafe(M))).toMatch(/D15 0176: lab steht nicht auf dem Stichtag/);
      await q.unsafe(migration("0172_monumentpreise_d15").match(/CREATE OR REPLACE FUNCTION public\.monument_price_since[\s\S]*?END \$\$;/)![0]);
      expect([await since("lab"), await since("europe")]).toEqual([CUT, PH]);
      // success: every map on the cut-over; no row and no balance touched; a second run changes nothing
      const snap = async () => (await q`select md5(coalesce(string_agg(id::text || item || cost::text || created_at::text, ',' order by id), '')) h, count(*)::int c from public.purchases`)[0];
      const before = await snap();
      await q.unsafe(M); await q.unsafe(migration("0177_begleitmigration_0177"));
      for (const r of ["lab", "europe", "us-west", "us-east", "asia", "europe-2", "asia-7"]) expect(await since(r), r).toBe(CUT);
      expect(await snap()).toEqual(before);
      const def = async () => (await q`select md5(pg_get_functiondef('public.monument_price_since(text)'::regprocedure)) h`)[0]!["h"];
      const once = await def();
      await q.unsafe(M);
      expect(await def()).toBe(once);
      expect(await q`select has_function_privilege('authenticated', 'public.monument_price_since(text)', 'EXECUTE') a, has_function_privilege('service_role', 'public.monument_price_since(text)', 'EXECUTE') s`).toEqual([{ a: false, s: true }]);
      await journal(q, ["0176_monumentpreise_oeffentlich", "0177_begleitmigration_0177"]);
      const nach = await paket("02_nachher.sql");
      expect(nach.length).toBeGreaterThanOrEqual(6);
      expect(nach.filter((r) => !r.ok)).toEqual([]);
    } finally { await q.end(); await dropDatabase(BASE!, name); }
  }, 180000);

  it("D1 Auslieferung: Schalter 01.12.2026 auf jeder Karte (0176: öffentlich = lab); Begleitmigrationen; Preislisten in Datenbank und TypeScript gleich der Tabelle", async () => {
    const tags = journalTags(), at = tags.indexOf("0172_monumentpreise_d15");
    expect(tags[at + 1]).toBe("0173_begleitmigration_0173");
    expect(migration("0173_begleitmigration_0173")).toBe("SELECT 1;");
    const since = async (r: string) => ((await sql`select public.monument_price_since(${r}) t`)[0]!["t"] as Date).getTime();
    expect(await since("lab")).toBe(MONUMENT_LAB_SINCE);
    expect(MONUMENT_LAB_SINCE).toBe(Date.UTC(2026, 11, 1));
    expect(tags[tags.indexOf("0176_monumentpreise_oeffentlich") + 1]).toBe("0177_begleitmigration_0177");
    expect(migration("0177_begleitmigration_0177")).toBe("SELECT 1;");
    for (const r of ["europe", "us-west", "us-east", "asia", "europe-2", "us-west-2", "us-east-2", "asia-2"]) { expect(await since(r), r).toBe(MONUMENT_LAB_SINCE); expect(monumentSince(r), r).toBe(MONUMENT_LAB_SINCE); }
    expect(((await sql`select public.monument_price_since(null) t`)[0]!["t"] as Date).getTime()).toBe(MONUMENT_SINCE);
    expect(monumentSince(null)).toBe(MONUMENT_SINCE);
    // the binding table of the order (D15, Variante F), step by step
    const TABLE: Record<string, number[]> = {
      belfry: [400, 500, 600, 700], harvest: [4500, 6000, 7500], guildtower: [4500, 6000, 7500], lighthouse: [450, 6000, 7500], theater: [5000, 7000, 9000],
      cathedral: [28000, 35000, 42000, 49000, 56000], university: [24500, 31500, 38500, 45500], exchange: [24500, 31500, 38500, 45500], orangery: [17500, 24500, 31500],
      opera: [1200, 1500, 1800, 2100],   // Hansestadt phase: untouched
    };
    expect(MONUMENT_PRICES_NEW).toEqual(TABLE);
    for (const [k, list] of Object.entries(TABLE)) for (let i = 0; i < list.length; i++) {
      const r = (await sql`select public.monument_new_price(${k + (i + 1)}) neu, public.monument_base_price(${k + (i + 1)}) alt`)[0]!;
      expect(r["neu"], k + (i + 1)).toBe(list[i]);
      expect(r["alt"], k + (i + 1)).toBe(MONUMENTS[k as keyof typeof MONUMENTS].prices[i]);
      expect(MONUMENT_PRICES_OLD[k]![i]).toBe(MONUMENTS[k as keyof typeof MONUMENTS].prices[i]);
    }
    expect((await sql`select public.monument_new_price('lighthouse1') p`)[0]!["p"]).toBe(450);
    expect((await sql`select public.monument_base_price('hunter') p`)[0]!["p"]).toBeNull();
  });

  it("D2 vor dem Stichtag (jede Karte): alter Preis, kein Ratenweg, nichts ändert sich", async () => {
    await setSince("2099-01-01 00:00:00+00");
    const v = await village({ realm: "europe" });
    const b0 = await balance(v);
    expect((await buy(v, "cathedral1", null, true)).cost).toBe(800);
    expect((await buy(v, "cathedral2")).cost).toBe(1000);
    expect(await err(buy(v, "cathedral3:r1", 100))).toMatch(/not now/);
    expect(await balance(v)).toBe(b0 - 1800);
  });

  it("D3 nach dem Stichtag (lab): neue Preise, Material auf dem alten Preis, Raten in Teilbeträgen, Fertigstellung erst mit der Stufenzeile", async () => {
    await activateLab();
    const v = await village();
    const b0 = await balance(v), s0 = await stock(v);
    // step 1 at the new price; material = that of the OLD price (800 → 20 wood, 13 stone), all from the store
    const c1 = await buy(v, "cathedral1", null, true);
    expect(c1.cost).toBe(28000);
    expect(materialOf("cathedral1")).toEqual({ wood: 20, stone: 13 });
    expect(c1.material).toEqual({ wood: [20, 0], stone: [13, 0], kontor: 0 });
    expect(await stock(v)).toEqual({ w: s0.w - 20, s: s0.s - 13 });
    // instalments towards step 2 (35.000): order, amount limits, repeat
    expect(await err(buy(v, "cathedral2:r2", 100))).toMatch(/previous step open/);
    expect(await err(buy(v, "cathedral2:r1", 0))).toMatch(/bad amount/);
    expect(await err(buy(v, "cathedral2:r1", 35001))).toMatch(/bad amount/);
    expect(await err(buy(v, "cathedral3:r1", 100))).toMatch(/previous step open/);      // step 2 not bought yet
    expect((await buy(v, "cathedral2:r1", 5000)).cost).toBe(5000);
    expect((await buy(v, "cathedral2:r1", 5000).then(() => "ok", () => "refused"))).toBe("refused");
    expect((await buy(v, "cathedral2:r2", 20000)).cost).toBe(20000);
    expect(await err(buy(v, "cathedral2:r3", 10001))).toMatch(/bad amount/);            // more than the rest
    // not finished by instalments alone: no step row yet
    expect((await sql`select count(*)::int c from public.purchases where seed_id = ${v.id} and item = 'cathedral2'`)[0]!["c"]).toBe(0);
    expect(await balance(v)).toBe(b0 - 28000 - 25000);
    // the step row costs the rest; material again from the old price (1.000 → 25 wood, 17 stone)
    const c2 = await buy(v, "cathedral2");
    expect(c2.cost).toBe(10000);
    expect(c2.material).toEqual({ wood: [25, 0], stone: [17, 0], kontor: 0 });
    expect(await balance(v)).toBe(b0 - 28000 - 35000);
    expect(await err(buy(v, "cathedral2:r3", 1))).toMatch(/step already paid/);
    // a step paid in full by instalments: the step row is free of money (the material is still taken)
    expect((await buy(v, "theater1:r1", 5000)).cost).toBe(5000);
    expect((await buy(v, "theater1", null, true)).cost).toBe(0);
    // unchanged prices: Glockenturm, lighthouse step 1 (sea way), Oper
    expect((await buy(v, "belfry1", null, true)).cost).toBe(400);
    expect((await buy(v, "opera1", null, true)).cost).toBe(1200);
    const sea = await village();
    expect((await buy(sea, "lighthouse1", null, true)).cost).toBe(450);
    expect((await buy(sea, "lighthouse2")).cost).toBe(6000);
    // instalment rows are money only: no building for quests and decrees
    expect(countsAsBuilding("cathedral2:r1", 100)).toBe(false);
    expect(countsAsBuilding("cathedral2", 100)).toBe(true);
    for (const f of ["public.quest_guard()", "public.princely_task_met(uuid,text,timestamp with time zone)"])
      expect((await sql`select pg_get_functiondef(${f}::regprocedure) d`)[0]!["d"] as string).toContain("'^[a-z]+[1-9]:r[1-9][0-9]*$'");
  });

  it("D4 Raten: Kassenstand, Rang und Weg werden wie beim Kauf geprüft", async () => {
    await activateLab();
    const poor = await village({ money: 300 });
    const cash = await balance(poor);
    expect(cash).toBeLessThan(5000);
    expect(await err(buy(poor, "theater1:r1", cash + 1))).toMatch(/not enough money|settlement pending/);
    expect((await buy(poor, "theater1:r1", cash)).cost).toBe(cash);
    expect(await balance(poor)).toBe(0);
    const small = await village({ rank: 3 });
    expect(await err(buy(small, "cathedral1:r1", 100))).toMatch(/rank too low/);
    expect((await buy(small, "theater1:r1", 100)).cost).toBe(100);
    const way = await village();
    expect((await buy(way, "harvest1:r1", 100)).cost).toBe(100);
    expect(await err(buy(way, "lighthouse1:r1", 100))).toMatch(/wrong way/);
    expect(await err(buy(way, "hunter:r1", 100))).toMatch(/unknown item/);
    expect(await err(buy(way, "cathedral9:r1", 100))).toMatch(/unknown item/);
  });

  it("D5 Bestandsschutz: vor dem Stichtag begonnene Monumente werden zu alten Preisen fertig; gekaufte Stufen bleiben unverändert", async () => {
    await activateLab();
    const v = await village({ had: [["cathedral1", "2026-11-10T00:00:00Z"], ["cathedral2", "2026-11-11T00:00:00Z"], ["harvest1", "2026-11-19T23:59:59Z"]] });
    const before = await sql`select item, cost, created_at from public.purchases where seed_id = ${v.id} order by item`;
    const b0 = await balance(v);
    expect((await buy(v, "cathedral3")).cost).toBe(1200);
    expect(await err(buy(v, "cathedral4:r1", 1401))).toMatch(/bad amount/);             // old total 1.400
    expect((await buy(v, "cathedral4:r1", 400)).cost).toBe(400);
    expect((await buy(v, "cathedral4")).cost).toBe(1000);
    expect((await buy(v, "harvest2")).cost).toBe(600);
    // a monument not yet begun: new price
    expect((await buy(v, "university1", null, true)).cost).toBe(24500);
    expect(await balance(v)).toBe(b0 - 1200 - 1400 - 600 - 24500);
    const after = await sql`select item, cost, created_at from public.purchases where seed_id = ${v.id} and created_at < now() - interval '1 hour' order by item`;
    expect(after).toEqual(before);
    // begun exactly at the cut-over instant: new price
    const edge = await village({ had: [["theater1", "2026-11-20T00:00:00Z"]] });
    expect((await buy(edge, "theater2")).cost).toBe(7000);
    // a public map counts exactly like lab: old monument old price, new monument new price, instalments open
    const pub = await village({ realm: "europe", had: [["cathedral1", "2026-11-10T00:00:00Z"]] });
    expect((await buy(pub, "cathedral2")).cost).toBe(1000);
    expect((await buy(pub, "theater1:r1", 1000)).cost).toBe(1000);
    expect((await buy(pub, "theater1", null, true)).cost).toBe(4000);
    expect((await buy(pub, "exchange1", null, true)).cost).toBe(24500);
  });
});
