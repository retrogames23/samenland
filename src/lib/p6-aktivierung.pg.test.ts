// P6 – öffentliche Aktivierung der neuen Wirtschaft (migration 0182) against a throw-away PostgreSQL with the COMPLETE
// schema (full-schema.testkit.ts). BUILD_MAIL_TEST_PG=postgres://… ; own database, dropped afterwards.
// Tested: only the three switches change (definition, never rights), every public map gets the common instant, lab and
// map-less seeds stay, the pre-checks refuse a database that already holds public rows of the new economy, the
// migration can be applied twice, the Prüfpaket, and that TypeScript names the same instant.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AS_LIVE_BEFORE_0182, buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";
import { ECONOMY_NEVER, ECONOMY_PUBLIC_SINCE } from "@/game/economy-since";
import { RESOURCES_LAB_SINCE, RESOURCES_SINCE, resourcesSince } from "@/game/resources";
import { GEMEINWESEN_LAB_SINCE, GEMEINWESEN_SINCE, gemeinwesenSince } from "@/game/gemeinwesen";
import { STIFT_SINCE, STIFT_SINCE_LAB, stiftSince } from "@/game/stiftungszeit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: P6 DB tests must run");
const d = BASE ? describe : describe.skip;
const TAG = "0182_wirtschaft_oeffentlich", COMPANION = "0183_begleitmigration_0183";
const CUT = "2026-12-03T00:00:00.000Z", OFF = "2100-01-04T00:00:00.000Z";
const PUBLIC = ["europe", "us-west", "us-east", "asia", "europe-2", "europe-3", "us-west-2", "us-east-2", "asia-2"];
type J = Record<string, unknown>;
const iso = (v: unknown) => (v as Date).toISOString();
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);
const fns = async (q: postgres.Sql) => new Map((await q`select p.oid::regprocedure::text f, md5(pg_get_functiondef(p.oid)) h, coalesce(p.proacl::text, '') || '|' || p.provolatile::text || '|' || p.prosecdef::text || '|' || pg_get_userbyid(p.proowner)::text a
  from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace where ns.nspname = 'public' and p.prokind = 'f'`).map((r) => [r["f"] as string, { h: r["h"] as string, a: r["a"] as string }]));

d("P6 – öffentliche Aktivierung der neuen Wirtschaft (0182)", () => {
  const DB = `p6_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql;
  let before: Awaited<ReturnType<typeof fns>>, after: Awaited<ReturnType<typeof fns>>;
  let vorher: J[] = [], labAnkauf = "";
  const pub = "00000000-0000-0000-0000-0000000a0001", lab = "00000000-0000-0000-0000-0000000a0002";
  const since = async (f: string, realm: string | null) => iso((await sql.unsafe(`select public.${f}($1) t`, [realm]))[0]!["t"]);
  const journal = async (tags: string[]) => {
    await sql.unsafe("create schema if not exists drizzle; create table if not exists drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)");
    for (const t of tags) await sql`insert into drizzle.__drizzle_migrations (hash, created_at) values (${createHash("sha256").update(migration(t)).digest("hex")}, ${Date.now()})`;
  };
  const paket = async (file: string) => {
    const text = readFileSync(new globalThis.URL(`../../docs/sql/0182/${file}`, import.meta.url), "utf8");
    expect(text).toMatch(/^BEGIN TRANSACTION READ ONLY;$/m);
    expect(text.trimEnd().endsWith("ROLLBACK;")).toBe(true);
    expect(text.replace(/--.*$/gm, "").replace(/'[^']*'/g, "''")).not.toMatch(/\b(insert|update|delete|create|alter|drop|grant|revoke|truncate|commit)\b/i);
    expect(text).toContain(createHash("sha256").update(migration(TAG)).digest("hex"));
    const conn = await sql.reserve();
    let sets: J[][];
    try { sets = (await conn.unsafe(text).simple()) as unknown as J[][]; } finally { conn.release(); }
    return sets.flat().filter((r) => r && typeof r === "object" && r["art"] === "pruefung");
  };

  beforeAll(async () => {
    const tags = journalTags(), at = tags.indexOf(TAG);
    expect(at).toBeGreaterThan(0);
    expect(tags.slice(at, at + 2)).toEqual([TAG, COMPANION]);
    expect(migration(COMPANION)).toBe("SELECT 1;");
    sql = postgres(await buildFullSchema(BASE!, DB, tags[at - 1]), { max: 4, onnotice: () => {} });
    await journal(tags.slice(0, at));
    await sql.unsafe(AS_LIVE_BEFORE_0182);   // the state of the live database when 0182 was written (see the test kit)
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      for (const [id, realm] of [[pub, "europe"], [lab, "lab"]] as const)
        await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${id}, 'T', ${"Dorf " + realm}, 300, 300, ${realm}, '2026-11-01T00:00:00Z')`;
    });
    before = await fns(sql);
    labAnkauf = await since("ankauf_since", "lab");
    vorher = await paket("01_vorher.sql");
  }, 240000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DB); });

  it("A1 Vorprüfung: eine öffentliche Rohstoffbuchung, Gemeindebaustufe oder Kaufzeile der neuen Wirtschaft stoppt die Migration ohne Änderung", async () => {
    // the pre-check package is green on the untouched database (unless the instant has passed: then it says so)
    const late = Date.now() >= Date.parse(CUT);
    expect(vorher.filter((c) => c["ok"] !== true).map((c) => c["pruefung"])).toEqual(late ? ["der Stichtag 03.12.2026 00:00 UTC liegt noch in der Zukunft"] : []);
    const bad = async (ins: (tx: postgres.TransactionSql) => Promise<unknown>, del: string, msg: RegExp) => {
      await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await ins(tx); });
      if (!late) expect(await err(sql.unsafe(migration(TAG)))).toMatch(msg);
      else expect(await err(sql.unsafe(migration(TAG)))).toMatch(/P6 0182/);
      await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx.unsafe(del); });
      expect(await since("resources_since", "europe")).toBe(OFF);
    };
    await bad((tx) => tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${pub}, 'wood', 1, 'prod', 'x', now())`, `delete from public.resource_ledger where seed_id = '${pub}'`, /Rohstoffbuchungen auf öffentlichen Karten/);
    await bad((tx) => tx`insert into public.purchases (seed_id, user_id, item, cost) values (${pub}, ${pub}, 'steingrube', 150)`, `delete from public.purchases where seed_id = '${pub}'`, /Kaufzeilen der neuen Wirtschaft/);
    // the same rows on lab do not stop it (lab is active already)
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${lab}, 'wood', 1, 'prod', 'x', now())`; });
  });

  it("A2 Migration: genau die drei Schalter ändern ihre Definition; Rechte, Eigentümer und alle anderen Funktionen bleiben; zweimal einspielbar", async () => {
    const late = Date.now() >= Date.parse(CUT);
    if (late) {
      // after the instant a database with public villages is refused (nothing may start backwards); the rest of this
      // test then runs on the database without its public village, as a fresh environment would be
      expect(await err(sql.unsafe(migration(TAG)))).toMatch(/Stichtag 2026-12-03 00:00 UTC ist erreicht/);
      await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`delete from public.seeds where id = ${pub}`; });
    }
    await sql.unsafe(migration(TAG));
    await sql.unsafe(migration(COMPANION));
    await journal([TAG, COMPANION]);
    after = await fns(sql);
    const changed = [...before].filter(([f, v]) => after.get(f)!.h !== v.h).map(([f]) => f).sort();
    expect(changed).toEqual(["ankauf_since(text)", "resources_since(text)", "stift_since(text)"]);
    expect([...before].filter(([f, v]) => after.get(f)!.a !== v.a).map(([f]) => f)).toEqual([]);
    expect([...after.keys()].filter((f) => !before.has(f))).toEqual([]);
    await sql.unsafe(migration(TAG));
    expect([...(await fns(sql))].map(([f, v]) => f + v.h + v.a).sort()).toEqual([...after].map(([f, v]) => f + v.h + v.a).sort());
  });

  it("A3 Schalter: jede öffentliche Karte 03.12.2026 00:00 UTC, lab unverändert, Dorf ohne Karte nie; Datenbank und TypeScript gleich", async () => {
    expect(new Date(ECONOMY_PUBLIC_SINCE).toISOString()).toBe(CUT);
    expect(new Date(ECONOMY_NEVER).toISOString()).toBe(OFF);
    expect([RESOURCES_SINCE, GEMEINWESEN_SINCE, STIFT_SINCE]).toEqual([ECONOMY_PUBLIC_SINCE, ECONOMY_PUBLIC_SINCE, ECONOMY_PUBLIC_SINCE]);
    for (const r of [...PUBLIC, "unknown", "LAB", "lab-2"]) {
      for (const f of ["resources_since", "ankauf_since", "stift_since"]) expect(await since(f, r), `${f} ${r}`).toBe(CUT);
      expect([resourcesSince(r), gemeinwesenSince(r), stiftSince(r)].map((t) => new Date(t).toISOString()), r).toEqual([CUT, CUT, CUT]);
    }
    expect(await since("resources_since", "lab")).toBe(new Date(RESOURCES_LAB_SINCE).toISOString());
    expect(await since("stift_since", "lab")).toBe(new Date(STIFT_SINCE_LAB).toISOString());
    expect(await since("ankauf_since", "lab")).toBe(labAnkauf);
    expect([resourcesSince("lab"), gemeinwesenSince("lab"), stiftSince("lab")]).toEqual([RESOURCES_LAB_SINCE, GEMEINWESEN_LAB_SINCE, STIFT_SINCE_LAB]);
    for (const r of [null, ""]) {
      for (const f of ["resources_since", "ankauf_since", "stift_since"]) expect(await since(f, r), `${f} ${r}`).toBe(OFF);
      expect([resourcesSince(r), gemeinwesenSince(r), stiftSince(r)]).toEqual([ECONOMY_NEVER, ECONOMY_NEVER, ECONOMY_NEVER]);
    }
    // a UTC day start: every tax and resource day runs entirely under one rule set
    expect(ECONOMY_PUBLIC_SINCE % 864e5).toBe(0);
  });

  it("A4 Prüfpaket nachher: jede Prüfung ok; das Vorher-Paket lehnt die eingespielte Datenbank ab; Rücknahmeskript nur vor dem Stichtag", async () => {
    const nach = await paket("02_nachher.sql");
    expect(nach.length).toBeGreaterThanOrEqual(6);
    expect(nach.filter((c) => c["ok"] !== true)).toEqual([]);
    expect((await paket("01_vorher.sql")).filter((c) => c["ok"] !== true).length).toBeGreaterThanOrEqual(2);
    const back = readFileSync(new globalThis.URL("../../docs/sql/0182/03_ruecknahme_vor_stichtag.sql", import.meta.url), "utf8");
    const conn = await sql.reserve();
    let r: string;
    try { r = await err(conn.unsafe(back).simple()); if (r !== "ok") await conn.unsafe("rollback"); } finally { conn.release(); }
    if (Date.now() >= Date.parse(CUT)) expect(r).toMatch(/Stichtag erreicht/);
    else {
      expect(r).toBe("ok");
      for (const f of ["resources_since", "ankauf_since", "stift_since"]) expect(await since(f, "europe")).toBe(OFF);
      expect(await since("ankauf_since", "lab")).toBe(labAnkauf);
      // rights and every other function as before the migration
      expect([...(await fns(sql))].map(([f, v]) => f + v.h + v.a).sort()).toEqual([...before].map(([f, v]) => f + v.h + v.a).sort());
      await sql.unsafe(migration(TAG));
      expect(await since("resources_since", "europe")).toBe(CUT);
    }
  });
});
