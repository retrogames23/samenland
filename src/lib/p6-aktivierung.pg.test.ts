// P6 – öffentliche Aktivierung der neuen Wirtschaft (migration 0182) against a throw-away PostgreSQL with the COMPLETE
// schema (full-schema.testkit.ts). BUILD_MAIL_TEST_PG=postgres://… ; own database, dropped afterwards.
// Tested: only the three switches change (definition, never rights), every public map gets the common instant, lab and
// map-less seeds stay, the pre-checks refuse a database that already holds public rows of the new economy, the
// migration can be applied twice, the Prüfpaket, and that TypeScript names the same instant.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ankaufStartFits, buildFullSchema, dbClock, dropDatabase, journalTags, migration } from "./full-schema.testkit";
import { ECONOMY_NEVER, ECONOMY_PUBLIC_SINCE } from "@/game/economy-since";
import { RESOURCES_LAB_SINCE, RESOURCES_SINCE, resourcesSince } from "@/game/resources";
import { GEMEINWESEN_LAB_SINCE, GEMEINWESEN_SINCE, gemeinwesenSince } from "@/game/gemeinwesen";
import { STIFT_SINCE, STIFT_SINCE_LAB, stiftSince } from "@/game/stiftungszeit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: P6 DB tests must run");
const d = BASE ? describe : describe.skip;
const TAG = "0182_wirtschaft_oeffentlich", COMPANION = "0183_begleitmigration_0183";
const CUT = "2026-12-04T00:00:00.000Z", OFF = "2100-01-04T00:00:00.000Z";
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
    // the historical live path: 0151 ran in November 2026, so the live lab Ankauf start lies before the public instant
    // (a database built today would carry "tomorrow" — that path is test N1/N2 below)
    // (written exactly as 0151 writes it, so the Rücknahme test below can compare definitions)
    await sql.unsafe("CREATE OR REPLACE FUNCTION public.ankauf_since(_realm text)\n RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public'\nAS $b$ SELECT CASE WHEN _realm = 'lab' THEN '2026-11-27 00:00:00+00'::timestamptz ELSE '2100-01-04 00:00:00+00'::timestamptz END $b$");
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      // the public village has NO owner (like the journal's three sample villages), the lab village has one: with the
      // instant passed, an OWNED public village would stop the migration (test B1) — these do not
      for (const [id, realm, owner] of [[pub, "europe", null], [lab, "lab", lab]] as const)
        await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${owner}, 'T', ${"Dorf " + realm}, 300, 300, ${realm}, '2026-11-01T00:00:00Z')`;
    });
    before = await fns(sql);
    labAnkauf = await since("ankauf_since", "lab");
    vorher = await paket("01_vorher.sql");
  }, 240000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DB); });

  it("A1 Vorprüfung: eine öffentliche Rohstoffbuchung, Gemeindebaustufe, Stiftungsstufe oder Kaufzeile der neuen Wirtschaft stoppt die Migration ohne Änderung – auch bei einem Dorf ohne Besitzer", async () => {
    // the pre-check package is green on the untouched database (unless the instant has passed: then it says so)
    const late = Date.now() >= Date.parse(CUT);
    expect(vorher.filter((c) => c["ok"] !== true).map((c) => c["pruefung"])).toEqual(late ? ["der Stichtag 04.12.2026 00:00 UTC liegt noch in der Zukunft"] : []);
    // `pub` is a public village WITHOUT an owner: the calendar check does not count it, the stock checks do
    expect((await sql`select user_id from public.seeds where id = ${pub}`)[0]!["user_id"]).toBeNull();
    const bad = async (ins: (tx: postgres.TransactionSql) => Promise<unknown>, del: string, msg: RegExp) => {
      await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await ins(tx); });
      expect(await err(sql.unsafe(migration(TAG)))).toMatch(msg);
      await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx.unsafe(del); });
      expect(await since("resources_since", "europe")).toBe(OFF);
    };
    await bad((tx) => tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${pub}, 'wood', 1, 'prod', 'x', now())`, `delete from public.resource_ledger where seed_id = '${pub}'`, /Rohstoffbuchungen auf öffentlichen Karten/);
    await bad((tx) => tx`insert into public.civic_stages (seed_id, item, price, budget, need_wood, need_stone, build_days) values (${pub}, 'spital1', 10000, 0, 50, 33, 21)`, `delete from public.civic_stages where seed_id = '${pub}'`, /Gemeindebaustufen auf öffentlichen Karten/);
    await bad((tx) => tx`insert into public.stift_stages (seed_id, bau, nr, price) values (${pub}, 'spital', 1, 100)`, `delete from public.stift_stages where seed_id = '${pub}'`, /Stiftungsstufen auf öffentlichen Karten/);
    for (const item of ["steingrube", "ankauf:20261205", "stift:spital:1", "spital1"])
      await bad((tx) => tx`insert into public.purchases (seed_id, user_id, item, cost) values (${pub}, ${lab}, ${item}, 0)`, `delete from public.purchases where seed_id = '${pub}'`, /Kaufzeilen der neuen Wirtschaft/);
    // the same rows on lab do not stop it (lab is active already)
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${lab}, 'wood', 1, 'prod', 'x', now())`; });
  });

  it("B1 Besitzerprüfung: ein öffentliches Dorf MIT Besitzer löst die Stichtagssperre aus, sobald der Stichtag erreicht ist; ohne Besitzer nicht", async () => {
    const late = Date.now() >= Date.parse(CUT), owned = "00000000-0000-0000-0000-0000000a0003";
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${owned}, ${owned}, 'T', 'Spielerdorf', 310, 300, 'europe', '2026-11-01T00:00:00Z')`; });
    const res = await err(sql.unsafe(migration(TAG)));
    // (before the instant the migration would simply apply; the suite runs after it)
    expect(late).toBe(true);
    expect(res).toMatch(/P6 0182: der Stichtag 2026-12-04 00:00 UTC ist erreicht/);
    for (const f of ["resources_since", "ankauf_since", "stift_since"]) expect(await since(f, "europe"), f).toBe(OFF);
    expect([...(await fns(sql))].map(([f, v]) => f + v.h + v.a).sort()).toEqual([...before].map(([f, v]) => f + v.h + v.a).sort());
    // the test's own negative case is removed again; the migration is then applied in A2 on what is left
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`delete from public.seeds where id = ${owned}`; });
    // what remains public has no owner: the journal's three sample villages and `pub`
    expect((await sql`select count(*)::int n, count(user_id)::int owned from public.seeds where realm is distinct from 'lab'`)[0]).toMatchObject({ n: 4, owned: 0 });
  });

  it("A2 Migration: genau die drei Schalter ändern ihre Definition; Rechte, Eigentümer und alle anderen Funktionen bleiben; zweimal einspielbar", async () => {
    // the unchanged file on the database as it stands — public villages without an owner, the instant passed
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
    // no village was touched
    expect((await sql`select count(*)::int n from public.seeds`)[0]!["n"]).toBe(5);
  });

  it("A3 Schalter: jede öffentliche Karte 04.12.2026 00:00 UTC, lab unverändert, Dorf ohne Karte nie; Datenbank und TypeScript gleich", async () => {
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

  it("N1 Neuaufbau: alle Migrationen des Journals lassen sich auf einer leeren Datenbank der Reihe nach einspielen – ohne jede Hilfe, auch nach dem Stichtag", async () => {
    const name = `${DB}_neu`;
    // every journal migration, files unchanged, in journal order, nothing set aside (full-schema.testkit buildFullSchema)
    const t0 = await dbClock(BASE!);
    const u = await buildFullSchema(BASE!, name);
    const t1 = await dbClock(BASE!);
    const q = postgres(u, { max: 1, onnotice: () => {} });
    try {
      const at = async (f: string, r: string) => ((await q.unsafe(`select public.${f}($1) t`, [r]))[0]!["t"] as Date).toISOString();
      for (const f of ["resources_since", "ankauf_since", "stift_since"]) expect(await at(f, "europe")).toBe(CUT);
      // the lab Ankauf start is whatever 0151 gave this fresh database (the UTC day start after it ran): kept as it is.
      // Measured against the span of the build, not the time of this check — the build may cross a UTC midnight
      // (full-schema.pg.test.ts "0151 über UTC-Mitternacht")
      const lab = Date.parse(await at("ankauf_since", "lab"));
      expect(lab % 864e5).toBe(0);
      expect(ankaufStartFits(lab, t0, t1)).toBe(true);
      expect(await at("resources_since", "lab")).toBe(new Date(RESOURCES_LAB_SINCE).toISOString());
    } finally { await q.end(); await dropDatabase(BASE!, name); }
  }, 240000);

  it("N2 Lab-Ankauf am oder nach dem Stichtag: mit einem Dorf MIT Besitzer bleibt die Prüfung streng; nur mit besitzerlosen Dörfern (Neuaufbau) gilt der Wert und bleibt, wie er ist", async () => {
    const tags = journalTags(), name = `${DB}_spaet`;
    const u = await buildFullSchema(BASE!, name, tags[tags.indexOf(TAG) - 1]);
    const q = postgres(u, { max: 1, onnotice: () => {} });
    try {
      // as 0151 would leave it in a database built in 2027
      await q.unsafe(`create or replace function public.ankauf_since(_realm text) returns timestamptz language sql stable set search_path to 'public'
        as $f$ select case when _realm = 'lab' then '2027-03-10 00:00:00+00'::timestamptz else '2100-01-04 00:00:00+00'::timestamptz end $f$`);
      // with an OWNED village (here on lab) the strict check holds: such a value is not the live state
      await q.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${lab}, ${lab}, 'T', 'Lab', 300, 300, 'lab', '2026-11-01T00:00:00Z')`; });
      expect(await err(q.unsafe(migration(TAG)))).toMatch(/ankauf_since\(lab\) steht unerwartet/);
      expect(((await q`select public.resources_since('europe') t`)[0]!["t"] as Date).toISOString()).toBe(OFF);
      await q.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`delete from public.seeds where user_id is not null`; });
      // only the journal's three ownerless sample villages are left: the migration applies and the lab value stays exactly as it was
      expect((await q`select count(*)::int n, count(user_id)::int owned from public.seeds`)[0]).toMatchObject({ n: 3, owned: 0 });
      await q.unsafe(migration(TAG));
      expect(((await q`select public.ankauf_since('lab') t`)[0]!["t"] as Date).toISOString()).toBe("2027-03-10T00:00:00.000Z");
      for (const f of ["resources_since", "ankauf_since", "stift_since"]) expect(((await q.unsafe(`select public.${f}('europe') t`))[0]!["t"] as Date).toISOString()).toBe(CUT);
      expect(((await q`select public.ankauf_since('') t`)[0]!["t"] as Date).toISOString()).toBe(OFF);
      await q.unsafe(migration(TAG));   // and again
      expect(((await q`select public.ankauf_since('lab') t`)[0]!["t"] as Date).toISOString()).toBe("2027-03-10T00:00:00.000Z");
    } finally { await q.end(); await dropDatabase(BASE!, name); }
  }, 240000);

  it("T1 UTC-Tagesgrenze: vor dem Stichtag bucht kein Aufrufer der Rohstoffbuchung etwas; am Stichtag der Startvorrat genau einmal, die erste Förderung am UTC-Tag danach", async () => {
    // an own database whose public instant is set by the test: "tomorrow 00:00 UTC" (ahead), then "today 00:00 UTC" (reached)
    const tags = journalTags(), name = `${DB}_tag`;
    const u = await buildFullSchema(BASE!, name);
    const q = postgres(u, { max: 2, onnotice: () => {} });
    const since = (day: string) => q.unsafe(`create or replace function public.resources_since(_realm text) returns timestamptz language sql stable set search_path to 'public'
      as $f$ select case when _realm = 'lab' then '2026-11-23 00:00:00+00'::timestamptz when _realm is null or _realm = '' then '2100-01-04 00:00:00+00'::timestamptz else (${day})::timestamptz end $f$`);
    const v = "00000000-0000-0000-0000-0000000a0009";
    const led = async () => (await q`select resource, kind, amount::float8 a, (at at time zone 'utc')::date::text d from public.resource_ledger where seed_id = ${v} order by at, resource`).map((r) => `${r["d"]} ${r["kind"]} ${r["resource"]} ${r["a"]}`);
    const today = new Date().toISOString().slice(0, 10), day = (n: number) => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10);
    try {
      expect(tags.includes(TAG)).toBe(true);
      await q.begin(async (tx) => { await tx`set local session_replication_role = replica`;
        await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${v}, ${v}, 'T', 'Dorf', 300, 300, 'europe', '2026-10-01T00:00:00Z')`;
        await tx`insert into public.village_sites (seed_id, way, certified_at) values (${v}, 'grain', '2026-10-02T00:00:00Z')`; });
      // instant ahead (tomorrow's UTC day start): every caller leaves the ledger empty, today and asked for later days alike
      await since(`'${day(1)} 00:00:00+00'`);
      expect((await q`select public.resource_refresh_try(${v}, ${today}::date) r`)[0]!["r"]).toBe("inactive");
      await q`select public.resource_refresh_at(${v}, ${today}::date)`;
      await q.begin(async (tx) => { await tx`select set_config('test.uid', ${v}, true), set_config('test.role', 'authenticated', true)`; await tx.unsafe("set local role authenticated");
        const o = (await tx`select public.resource_overview_v2(${v}, 999) o`)[0]!["o"] as { active: boolean }; expect(o.active).toBe(false); });
      expect(await led()).toEqual([]);
      // instant reached (today's UTC day start): the start stock once, dated at the instant; no production for the day of the instant
      await since(`'${today} 00:00:00+00'`);
      await q`select public.resource_refresh_try(${v}, ${today}::date)`;
      await q`select public.resource_refresh_try(${v}, ${today}::date)`;
      await q`select public.resource_refresh_at(${v}, ${today}::date)`;
      expect(await led()).toEqual([`${today} start stone 30`, `${today} start wood 60`]);
      // the first production is the UTC day after the instant; repeated and parallel calls never double a day
      await Promise.all([q`select public.resource_refresh_at(${v}, ${day(1)}::date)`, q`select public.resource_refresh_at(${v}, ${day(1)}::date)`]);
      await q`select public.resource_refresh_at(${v}, ${day(1)}::date)`;
      const rows = await led();
      expect(rows.filter((r) => r.includes(" start "))).toEqual([`${today} start stone 30`, `${today} start wood 60`]);
      const prod = rows.filter((r) => r.includes(" prod "));
      expect(prod.length).toBeGreaterThanOrEqual(1);
      expect(prod.every((r) => r.startsWith(day(1)))).toBe(true);   // none for the day of the instant itself
      expect(prod.filter((r) => r.includes(" wood ")).length).toBe(1);   // one booking per resource and day, however often asked
      expect(prod.filter((r) => r.includes(" stone ")).length).toBeLessThanOrEqual(1);
    } finally { await q.end(); await dropDatabase(BASE!, name); }
  }, 240000);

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
