// FT3-3 P1 (migration 0215): versorgung_tage, versorgung_book, versorgung_pruefung – against a throw-away PostgreSQL with
// the COMPLETE schema (full-schema.testkit.ts). BUILD_MAIL_TEST_PG=postgres://… ; own databases. Never point this at a
// shared or production database.
//
// The delivered switch (versorgung_since = NULL on every map) is tested as delivered. For everything behind it the test
// replaces versorgung_since only, exactly as a later activation migration would. The rows are computed by the REAL day
// function (versorgungstag.ts) from the REAL server world (loadEconomyInput, economyWorldAt) through pg-supabase.testkit.ts.
// `zeile`/`startzeile` below are test helpers: the row builder of the game is a later package (P2).
//
// Groups: M migration · R rights · B booking · Q quarantine · E residents · K chest and purchases · U immutability,
// deletion · V invalid rows · P history check
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";
import { ohneSchonfrist } from "./schonfrist.testkit";
import { economyWorldAt } from "@/game/economy-world";
import { inRealm, REALMS } from "@/game/time";
import { rosterOf } from "@/game/people";
import { anfangsbestandFuer, ANFANG_VERBRAUCHSTAGE, breibedarfJeTag, ersterTag, tagesanfang, tagesende, TAG_MS, versorgungskette, type Tagesbeleg } from "@/game/versorgung/versorgungstag";
import { leererBestand, WAREN } from "@/game/versorgung/dorftag";
import { versorgungszeilen } from "@/game/versorgung/versorgungszeilen";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: FT3-3 P1 DB tests must run");
const d = BASE ? describe : describe.skip;

const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null }));
vi.mock("@/game/versorgung/kopplung", async (echt) => (await import("./kopplung.testkit")).nurLab(await echt()));   // the uncoupled path
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));
const { loadEconomyInput, calculateTreasury, resetWeddingSwitchCache } = await import("./treasury.server");

const TAG = "0215_ft3_3_versorgung_tage", PREV = "0214_apply_0211_0212_0213_ft2_4";
const H = 3.6e6;
const iso = (t: number) => new Date(t).toISOString();
let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0xf33000 + ++n).toString(16).padStart(12, "0")}`;
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);
const skript = (name: string) => readFileSync(new globalThis.URL(`../../docs/sql/ft3-3-p1/${name}.sql`, import.meta.url), "utf8");
const zustand = async (url: string, um: (t: string) => string = (t) => t) => {
  const q = postgres(url, { max: 1, onnotice: () => {} });
  try { return ((await q.unsafe(um(skript("zustand")))) as unknown as Record<string, unknown>[][]).flat().find((r) => "zustand" in r)!; } finally { await q.end(); }
};

type V = { id: string; owner: string; created: number };
type Zeile = Record<string, unknown> & { tag: number; art: string; beleg: Record<string, unknown> };
type Antwort = { status: string; gebucht: number; aufgeschoben?: number; letzter_tag?: number | null };

/** one booking row from a day of the real day function */
const zeile = (b: Tagesbeleg): Zeile => {
  const e = b.ergebnis;
  return { tag: b.tag, art: "tag", bis: iso(b.bis), getreide: b.ende.getreide, mehl: b.ende.mehl, kaese: b.ende.kaese,
    esser: e.esser, gaeste: e.gaeste, bedarf: e.bedarf, ungedeckt: e.ungedeckt, regel: 2,
    beleg: { bewohner: b.bewohner, waisen: b.waisen, grenze: e.getreidegrenze, milch: e.milch.verarbeitet,
      waren: Object.fromEntries(WAREN.map((w) => [w, { erzeugt: e.erzeugt[w], aus: e.verarbeitetAus[w], ein: e.verarbeitetEin[w], verbraucht: e.verbraucht[w], verdorben: e.verdorben[w] }])) } };
};
const startzeile = (v: { created_at: string }, a: ReturnType<typeof anfangsbestandFuer>): Zeile => ({
  tag: a.tag - 1, art: "start", bis: iso(tagesende(v, a.tag - 1)), getreide: a.bestand.getreide, mehl: 0, kaese: 0,
  esser: a.esser, gaeste: 0, bedarf: 0, ungedeckt: 0, regel: 2,
  beleg: { monat: a.monat + 1, tage: ANFANG_VERBRAUCHSTAGE[a.monat], jeTag: breibedarfJeTag(a.esser) },
});

d("FT3-3 P1 (0215): Buchungsgrundlage der Versorgung (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `ft33p1_${process.pid}_${Date.now()}`, DB2 = `${DB}_m`, DB3 = `${DB}_r`;
  /** internal roles of the hosted platform, rebuilt: sandbox_exec as documented (docs/p4-stiftungen.md), one that comes later */
  const INTERN = `ft33_intern_${process.pid}`, KUENFTIG = `ft33_kuenftig_${process.pid}`;
  let sql: postgres.Sql, url = "";
  beforeAll(async () => {
    url = await buildFullSchema(BASE!, DB);
    sql = postgres(url, { max: 12, onnotice: () => {} });
    pg.sql = sql;
    await ohneSchonfrist(sql);
    await sql.unsafe("create table if not exists public.build_mail (user_id uuid primary key, enabled boolean, lang text)");
    // tax receipts from four days ago on (the journal sets the cutover to the moment it runs, the row itself is guarded)
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`;
      await tx`insert into public.tax_cutover (singleton, at) values (true, now() - interval '4 days') on conflict (singleton) do update set at = excluded.at`; });
    resetWeddingSwitchCache();
  }, 300000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DB); await dropDatabase(BASE!, DB2); await dropDatabase(BASE!, DB3);
    const a = postgres(BASE!, { max: 1, onnotice: () => {} }); await a.unsafe(`drop role if exists ${INTERN}`); await a.unsafe(`drop role if exists ${KUENFTIG}`); await a.end(); });

  /** the later activation, on `europe` only; null = as delivered */
  const stichtag = (t: number | null) => sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public'
    as $$ ${t == null ? "SELECT NULL::timestamptz" : `SELECT CASE WHEN _realm = 'europe' THEN timestamptz '${iso(t)}' END`} $$`);
  beforeEach(async () => { pg.before = null; await stichtag(null); });

  const village = async (o: { ageDays?: number; created?: number; realm?: string } = {}): Promise<V> => {
    // full-millisecond creation plus microseconds in the row: the server reads milliseconds, the database must agree
    // on habitable land of the map (x 500 … 720, y 260 … 560); `rechne` insists on residents
    const id = uid(), owner = uid(), created = o.created ?? Date.now() - (o.ageDays ?? 12) * TAG_MS - 5 * H;
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx.unsafe(`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values ($1, $2, 'Test', $3, $4, $5, $6, $7::timestamptz + interval '321 microseconds')`,
        [id, owner, "Dorf " + n, 500 + ((n >> 1) % 12) * 20, 260 + Math.floor((n >> 1) / 12) * 20, o.realm ?? "europe", iso(created)] as never[]);
    });
    return { id, owner, created };
  };
  /** purchases `items` one per day from the founding on (around the guards, cost 0) – without them hardly anyone moves in */
  const kauf = (v: V, items: string[]) => sql.begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    for (const [i, item] of items.entries()) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.owner}, ${item}, 0, ${iso(v.created + (i + 1) * 8 * H)})`;
  });
  const welt = async (v: V) => {
    const input = await loadEconomyInput("europe"), dorf = input.seeds.find((s) => s.id === v.id)!;
    return { input, dorf, rev: input.worldRev?.find((r) => r.seed_id === v.id)?.rev ?? 0 };
  };
  /** start row and days first … last as the real server world gives them */
  const rechne = async (v: V, T: number, bisTag: number) => {
    const { input, dorf, rev } = await welt(v);
    return inRealm("europe", () => {
      const erster = ersterTag(dorf, T), w = economyWorldAt(input, tagesende(dorf, erster)), x = w.find((s) => s.id === v.id)!;
      const a = anfangsbestandFuer({ dorf: x, welt: w, stichtag: T });
      const belege = versorgungskette({ dorf, weltAm: (t) => economyWorldAt(input, t), vonTag: erster, bisTag, bestand: a.bestand });
      if (a.esser < 5 || a.bestand.getreide <= 0 && ANFANG_VERBRAUCHSTAGE[a.monat]! > 0) throw new Error("test village without residents");
      return { erster, start: startzeile(dorf, a), tage: belege.map(zeile), belege, rev: Number(rev), dorf };
    });
  };
  const server = async <T,>(q: postgres.Sql | postgres.TransactionSql, f: (tx: postgres.TransactionSql) => Promise<T>): Promise<T> =>
    (q as postgres.Sql).begin(async (tx) => { await tx.unsafe("set local role service_role"); return f(tx); }) as Promise<T>;
  const buche = (v: V | string, rows: unknown, nach: number | null, rev: number | null = 0): Promise<Antwort> =>
    server(sql, async (tx) => (await tx`select public.versorgung_book(${typeof v === "string" ? v : v.id}, ${tx.json(rows as never)}, ${rev}, ${nach}) r`)[0]!["r"] as Antwort);
  const gebucht = async (v: V | string) => await sql`select tag, art, getreide::int getreide, mehl::int mehl, kaese::int kaese, esser, gaeste, bedarf::int bedarf, ungedeckt::int ungedeckt, beleg, regel from public.versorgung_tage where seed_id = ${typeof v === "string" ? v : v.id} order by tag`;
  const ohneBis = (z: Zeile[]) => z.map(({ bis: _b, ...r }) => r);
  const pruefung = async (v: V | null) => Object.fromEntries((await server(sql, (tx) => tx`select pruefung, art, anzahl::int anzahl from public.versorgung_pruefung(${v?.id ?? null})`)).map((r) => [r["pruefung"], r["anzahl"]])) as Record<string, number>;
  const SAUBER = { kette: 0, zeile: 0, tagesgrenze: 0, start_ohne_tag: 0, fremdes_tabellenrecht: 0, sandbox_exec_zugriff: 0, fremdes_schreibrecht: 0 };
  const alsSpieler = (owner: string, f: (tx: postgres.TransactionSql) => Promise<unknown>) => err(sql.begin(async (tx) => {
    await tx`select set_config('test.uid', ${owner}, true), set_config('test.role', 'authenticated', true)`;
    await tx.unsafe("set local role authenticated"); await f(tx);
  }));
  const kasse = async (v: V) => ({
    steuer: await sql`select * from public.tax_receipts where seed_id = ${v.id} order by day`, kaeufe: await sql`select id, item, cost from public.purchases where seed_id = ${v.id} order by id`,
    lager: await sql`select id, resource, amount, kind, ref from public.resource_ledger where seed_id = ${v.id} order by id`, hochzeit: await sql`select * from public.wedding_receipts where seed_id = ${v.id} order by wedding_index`,
    stand: (await sql`select public.village_balance(${v.id}) b`)[0]!["b"],
  });
  /** a village with its first supply day `alt` days ago */
  const vorbereitet = async (alt: number, o: { ageDays?: number; items?: string[] } = {}) => {
    const v = await village(o); if (o.items) await kauf(v, o.items);
    const T = Date.now() - alt * TAG_MS;
    const letzter = Math.floor((Date.now() - v.created) / TAG_MS), r = await rechne(v, T, letzter);
    await stichtag(T);
    return { v, T, letzter, ...r };
  };

  // ------------------------------------------------------------------------------------------------ M Migration
  it("M1 ausgeliefert: kein Stichtag auf irgendeiner Karte, keine Zeile; mit gültigen Zeilen antwortet die Buchung 'aus' und schreibt nichts", async () => {
    for (const r of [...REALMS, "lab", "", null]) expect((await sql`select public.versorgung_since(${r}) t`)[0]!["t"], String(r)).toBeNull();
    const p = await vorbereitet(3);
    await stichtag(null);
    expect(await buche(p.v, [p.start, ...p.tage], null)).toEqual({ status: "aus", gebucht: 0 });
    expect((await sql`select count(*)::int c from public.versorgung_tage`)[0]!["c"]).toBe(0);
  });
  it("M2 die Migration legt nur ihre sechs Objekte an, ändert kein bestehendes und erkennt den zweiten Lauf; die Rücknahme stellt den Stand davor her", async () => {
    const u = await buildFullSchema(BASE!, DB2, PREV), q = postgres(u, { max: 1, onnotice: () => {} });
    const alles = async () => await q`
      select 'f ' || p.oid::regprocedure || md5(pg_get_functiondef(p.oid)) || coalesce(p.proacl::text, '') z from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
      union all select 'r ' || c.relname || c.relkind::text || c.relrowsecurity || coalesce(c.relacl::text, '') from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'i', 'S')
      union all select 'c ' || conrelid::regclass || conname || pg_get_constraintdef(oid) from pg_constraint where connamespace = 'public'::regnamespace
      union all select 't ' || pg_get_triggerdef(oid) || tgenabled::text from pg_trigger where not tgisinternal
      union all select 'p ' || polrelid::regclass || polname || coalesce(pg_get_expr(polqual, polrelid), '') from pg_policy order by 1`.then((r) => r.map((x) => x["z"] as string));
    try {
      expect((await zustand(u))["zustand"]).toBe("davor");
      const davor = await alles(), pfad = (await q`show search_path`)[0]!["search_path"];
      await q.unsafe(migration(TAG));
      expect(await zustand(u)).toMatchObject({ zustand: "danach", schalter: "kein Stichtag", unerwartet: null });
      expect((await q`show search_path`)[0]!["search_path"]).toBe(pfad);
      const danach = await alles();
      expect(davor.filter((x) => !danach.includes(x))).toEqual([]);
      expect(danach.filter((x) => !davor.includes(x) && !/versorgung_/.test(x))).toEqual([]);
      await q.unsafe(migration(TAG));                                                      // zweiter Lauf: nichts
      expect(await alles()).toEqual(danach);
      await q.unsafe("alter table public.versorgung_tage disable trigger economy_input_immutable");
      expect((await zustand(u))["zustand"]).toBe("abweichend");
      expect(await err(q.unsafe(migration(TAG)))).toMatch(/0215: unerwarteter Ausgangszustand/);
      await q.unsafe("alter table public.versorgung_tage enable trigger economy_input_immutable");
      await q.unsafe(skript("ruecknahme"));
      expect(await alles()).toEqual(davor);
    } finally { await q.end(); }
  }, 300000);
  it("M3 die Rücknahme bricht ab, sobald ein Stichtag gesetzt oder ein Tag gebucht ist", async () => {
    const p = await vorbereitet(2);
    expect(await err(sql.unsafe(skript("ruecknahme")))).toMatch(/Stichtag/);
    await buche(p.v, [p.start, ...p.tage], null, p.rev);
    await stichtag(null);
    expect(await err(sql.unsafe(skript("ruecknahme")))).toMatch(/es sind Versorgungstage gebucht/);
  });

  // --------------------------------------------------------------------------------------------------- R Rechte
  it("R1 der Besitzer liest seine Bestände; ein anderer Spieler, ein unbekannter und der Besucher ohne Anmeldung lesen nichts", async () => {
    const p = await vorbereitet(3), fremd = await village();
    expect((await buche(p.v, [p.start, ...p.tage], null, p.rev)).status).toBe("gebucht");
    let c = -1;
    const zaehle = async (tx: postgres.TransactionSql) => { c = (await tx`select count(*)::int c from public.versorgung_tage where seed_id = ${p.v.id}`)[0]!["c"] as number; };
    expect(await alsSpieler(p.v.owner, zaehle)).toBe("ok"); expect(c).toBe(p.tage.length + 1);
    for (const o of [fremd.owner, uid()]) { expect(await alsSpieler(o, zaehle)).toBe("ok"); expect(c).toBe(0); }
    expect(await err(sql.begin(async (tx) => { await tx.unsafe("set local role anon"); await zaehle(tx); }))).toMatch(/permission denied/);
    // nothing of it stands in the publicly readable village row, and the table is not sent out as live changes
    expect((await sql`select count(*)::int c from information_schema.columns where table_name = 'seeds' and column_name ~ 'versorg|getreide|vorrat'`)[0]!["c"]).toBe(0);
    expect((await sql`select count(*)::int c from pg_publication_tables where tablename = 'versorgung_tage'`)[0]!["c"]).toBe(0);
  });
  it("R2 niemand schreibt direkt, auch der Server nicht; der Server liest auch nicht direkt; Buchung, Prüfung und Schalter führt nur er aus, Zeilenprüfung und Schreibschutz niemand", async () => {
    const p = await vorbereitet(2);
    await buche(p.v, [p.start, ...p.tage], null, p.rev);
    for (const role of ["anon", "authenticated", "service_role"]) for (const text of [
      `insert into public.versorgung_tage select * from public.versorgung_tage`, `update public.versorgung_tage set getreide = 0`,
      `delete from public.versorgung_tage`, `truncate public.versorgung_tage`])
      expect(await err(sql.begin(async (tx) => { await tx`select set_config('test.uid', ${p.v.owner}, true)`; await tx.unsafe(`set local role ${role}`); await tx.unsafe(text); })), `${role}: ${text}`).toMatch(/permission denied/);
    for (const role of ["anon", "service_role"]) expect(await err(sql.begin(async (tx) => { await tx.unsafe(`set local role ${role}`); await tx`select 1 from public.versorgung_tage`; })), role).toMatch(/permission denied/);
    const rechte = await sql`select p.proname f, r.rolle, has_function_privilege(r.rolle, p.oid, 'EXECUTE') darf from pg_proc p, (values ('anon'), ('authenticated'), ('service_role')) r(rolle) where p.proname like 'versorgung\\_%'`;
    expect(rechte.filter((x) => x["darf"]).map((x) => `${x["rolle"]} ${x["f"]}`).sort()).toEqual(["service_role versorgung_book", "service_role versorgung_pruefung", "service_role versorgung_since"]);
    expect(rechte).toHaveLength(15);
  });

  /** a database up to 0214 in which every new table and function is handed to the platform roles by default, as in production (report 2026-12-22) */
  const mitStandardrechten = async (vorher = "", rolle = "sandbox_exec") => {
    const u = await buildFullSchema(BASE!, DB3, PREV), q = postgres(u, { max: 4, onnotice: () => {} });
    await q.unsafe(`do $$ declare r text; begin foreach r in array array['sandbox_exec', 'supabase_read_only_user', '${INTERN}', '${KUENFTIG}'] loop
        if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I nologin bypassrls', r); end if;
        execute format('grant usage on schema public to %I', r); end loop;
        if not pg_has_role('supabase_read_only_user', 'pg_read_all_data', 'USAGE') then grant pg_read_all_data to supabase_read_only_user; end if; end $$;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
      alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
      alter default privileges in schema public grant select, insert on tables to ${rolle};
      alter default privileges in schema public grant select, usage on sequences to ${rolle}; ${vorher}`);
    return { u, q };
  };
  /** every default privilege, table right and membership of the database, in a fixed order */
  const alleRechte = async (q: postgres.Sql) => (await q`
      select 'd ' || pg_get_userbyid(d.defaclrole) || d.defaclnamespace::text || d.defaclobjtype::text || ' ' || a.grantee::regrole || a.privilege_type || a.is_grantable z from pg_default_acl d, aclexplode(d.defaclacl) a
      union all select 'c ' || c.oid::regclass || ' ' || a.grantee::regrole || a.privilege_type || a.is_grantable from pg_class c, aclexplode(c.relacl) a where c.relnamespace = 'public'::regnamespace
      union all select 'f ' || p.oid::regprocedure || ' ' || a.grantee::regrole || a.privilege_type from pg_proc p, aclexplode(p.proacl) a where p.pronamespace = 'public'::regnamespace order by 1`).map((x) => x["z"] as string);
  const versuche = (q: postgres.Sql, rolle: string, id: string) => Promise.all([
    "select * from public.versorgung_tage", "select count(getreide) from public.versorgung_tage",
    `insert into public.versorgung_tage (seed_id, tag, art, bis, getreide, mehl, kaese, esser, gaeste, bedarf, ungedeckt, beleg, regel) values ('${id}', 900, 'tag', now() - interval '1 day', 1, 0, 0, 1, 0, 100, 0, '{}', 1)`,
    "update public.versorgung_tage set regel = 2", "delete from public.versorgung_tage", "truncate public.versorgung_tage",
    `select public.versorgung_book('${id}', '[]'::jsonb, 0, null)`, "select * from public.versorgung_pruefung()", "select public.versorgung_since('europe')",
  ].map((t) => err(q.begin(async (tx) => { await tx.unsafe(`set local role ${rolle}`); await tx.unsafe(t); }))));

  it("R3 sandbox_exec kann nach der Migration weder lesen noch schreiben noch ausführen, supabase_read_only_user liest und schreibt nicht, der Besitzer liest nur Eigenes; das Buchen geht", async () => {
    const { u, q } = await mitStandardrechten(), id = uid(), owner = uid();
    try {
      // the default rights are real: a table made without revokes is open to the role
      await q.unsafe("create table public.zz_probe (a integer)");
      expect(await q`select has_table_privilege('sandbox_exec', 'public.zz_probe', 'SELECT') l, has_table_privilege('sandbox_exec', 'public.zz_probe', 'INSERT') s`).toEqual([{ l: true, s: true }]);
      expect((await zustand(u))["sandbox_standardrecht"]).toBe("INSERT (Ersteller postgres), SELECT (Ersteller postgres)");
      expect(await zustand(u)).toMatchObject({ zustand: "davor", sandbox_exec: "keine Tabelle", unerwartet: null });
      await q.unsafe(migration(TAG));
      const z = await zustand(u);
      expect(z).toMatchObject({ zustand: "danach", unerwartet: null, sandbox_exec: "kein Zugriff", sandbox_standardrecht: null,
        plattform_leser: "liest alle Zeilen (pg_read_all_data, BYPASSRLS) – erlaubter Plattform-Leser" });
      expect(z["zugriffe"]).toContain("supabase_read_only_user: liest alle Zeilen (pg_read_all_data, BYPASSRLS) – erlaubter Plattform-Leser");
      expect(z["zugriffe"]).not.toContain("sandbox_exec");
      expect(await q`select a.privilege_type p, pg_get_userbyid(a.grantee)::text r from pg_class c, aclexplode(c.relacl) a where c.oid = 'public.versorgung_tage'::regclass and a.grantee <> c.relowner`).toEqual([{ p: "SELECT", r: "authenticated" }]);
      // a real booking through the function, as the server (one resident-free day is enough: the rights are the subject)
      const c = Math.floor(Date.now() / 1000) * 1000 - 3 * TAG_MS - H;
      await q.begin(async (tx) => { await tx`set local session_replication_role = replica`;
        await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${owner}, 'Test', 'Rechte', 500, 340, 'europe', ${iso(c)})`; });
      await q.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT timestamptz '${iso(c - H)}' $$`);
      const nichts = Object.fromEntries(WAREN.map((w) => [w, { erzeugt: 0, aus: 0, ein: 0, verbraucht: 0, verdorben: 0 }]));
      const rows = [{ tag: 0, art: "start", bis: iso(c), getreide: 0, mehl: 0, kaese: 0, esser: 0, gaeste: 0, bedarf: 0, ungedeckt: 0, regel: 1, beleg: { monat: 1, tage: 0, jeTag: 0 } },
        ...[1, 2].map((t) => ({ tag: t, art: "tag", bis: iso(c + t * TAG_MS), getreide: 0, mehl: 0, kaese: 0, esser: 0, gaeste: 0, bedarf: 0, ungedeckt: 0, regel: 1, beleg: { bewohner: 0, waisen: 0, grenze: 0, milch: 0, waren: nichts } }))];
      const r = await server(q, async (tx) => (await tx`select public.versorgung_book(${id}, ${tx.json(rows as never)}, 0, null) r`)[0]!["r"]);
      expect(r).toEqual({ status: "gebucht", gebucht: 2, aufgeschoben: 0, letzter_tag: 2 });
      for (const e of await versuche(q, "sandbox_exec", id)) expect(e).toMatch(/permission denied/);
      const leser = await versuche(q, "supabase_read_only_user", id);
      expect(leser.slice(0, 2)).toEqual(["ok", "ok"]);
      for (const e of leser.slice(2)) expect(e).toMatch(/permission denied/);
      const sieht = async (rolle: string, wer = "") => q.begin(async (tx) => { await tx`select set_config('test.uid', ${wer}, true)`; await tx.unsafe(`set local role ${rolle}`); return (await tx`select count(*)::int c from public.versorgung_tage`)[0]!["c"]; });
      expect([await sieht("supabase_read_only_user"), await sieht("authenticated", owner), await sieht("authenticated", uid())]).toEqual([3, 3, 0]);
      expect(await q`select pruefung from public.versorgung_pruefung() where art = 'fehler' and anzahl > 0 or pruefung = 'leser_ungeklaert' and anzahl > 0`).toEqual([]);
      expect(await q`select count(*)::int c from public.versorgung_tage where seed_id = ${id}`).toEqual([{ c: 3 }]);
      // the state script works with the limited rights of such a role and does not run the switch: it shows its text
      await q.unsafe("create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT NULL::timestamptz $$");
      const lese = async () => { const z = await q.reserve(); try { await z.unsafe("set role sandbox_exec"); return ((await z.unsafe(skript("zustand"))) as unknown as Record<string, unknown>[][]).flat().find((x) => "zustand" in x)!; } finally { await z.unsafe("reset role"); z.release(); } };
      expect(await lese()).toMatchObject({ zustand: "danach", schalter: "kein Stichtag", unerwartet: null, sandbox_exec: "kein Zugriff" });
      await stichtagIn(q, "2027-01-10");
      expect((await lese())["schalter"]).toContain("2027-01-10");
    } finally { await q.end(); }
  }, 300000);
  const stichtagIn = (q: postgres.Sql, tag: string) => q.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT timestamptz '${tag}' $$`);

  it("R4 künftige Rolle: spätere Default Privileges erreichen die Tabelle nicht; ein ausdrückliches Recht fällt auf, und selbst dann kann sie nichts schreiben", async () => {
    const { u, q } = await mitStandardrechten(), id = uid();
    const fremd = async () => (await q`select anzahl::int a from public.versorgung_pruefung() where pruefung = 'fremdes_tabellenrecht'`)[0]!["a"];
    try {
      await q.unsafe(migration(TAG));
      await q.begin(async (tx) => { await tx`set local session_replication_role = replica`;
        await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${uid()}, 'Test', 'Rechte', 500, 340, 'europe', now() - interval '9 days')`; });
      await q.unsafe(`do $$ begin if not exists (select 1 from pg_roles where rolname = '${KUENFTIG}') then create role ${KUENFTIG} nologin bypassrls; end if; end $$;
        grant usage on schema public to ${KUENFTIG}; alter default privileges in schema public grant all on tables to ${KUENFTIG}; alter default privileges in schema public grant execute on functions to ${KUENFTIG}`);
      for (const e of await versuche(q, KUENFTIG, id)) expect(e).toMatch(/permission denied/);
      expect([await fremd(), (await zustand(u))["zustand"]]).toEqual([0, "danach"]);
      // somebody hands the rights out by name later – the owner can always do that
      await q.unsafe(`grant all on all tables in schema public to ${KUENFTIG}`);
      expect(await fremd()).toBeGreaterThan(5);
      const z = await zustand(u);
      expect(z["zustand"]).toBe("abweichend"); expect(z["unerwartet"]).toContain(`${KUENFTIG} INSERT direkt`);
      const v = await versuche(q, KUENFTIG, id);
      expect(v[0]).toBe("ok");                                    // reading cannot be stopped then, only noticed
      expect(v[2]).toMatch(/Buchung nur über versorgung_book/);
      expect(v[5]).toMatch(/cannot be truncated/);
      expect(await q`select count(*)::int c from public.versorgung_tage`).toEqual([{ c: 0 }]);
      await q.unsafe(`revoke all on public.versorgung_tage from ${KUENFTIG}; grant select (getreide) on public.versorgung_tage to ${KUENFTIG}`);
      expect([await fremd(), (await zustand(u))["zustand"], (await zustand(u))["unerwartet"]]).toEqual([1, "abweichend", `${KUENFTIG} SELECT (getreide) direkt`]);
      await q.unsafe(`revoke all (getreide) on public.versorgung_tage from ${KUENFTIG}; grant select on public.versorgung_tage to service_role`);
      expect([await fremd(), (await zustand(u))["unerwartet"]]).toEqual([1, "service_role SELECT direkt"]);
      expect(await err(q.unsafe(migration(TAG)))).toMatch(/unerwarteter Ausgangszustand/);
      await q.unsafe("revoke all on public.versorgung_tage from service_role; grant execute on function public.versorgung_since(text) to authenticated");
      expect((await zustand(u))["zustand"]).toBe("abweichend");   // a right on a function counts as well
      // a default right of sandbox_exec that comes back later is a deviation too
      await q.unsafe("revoke all on function public.versorgung_since(text) from authenticated");
      expect((await zustand(u))["zustand"]).toBe("danach");
      await q.unsafe("alter default privileges in schema public grant select on tables to sandbox_exec");
      expect(await zustand(u)).toMatchObject({ zustand: "abweichend", sandbox_standardrecht: "SELECT (Ersteller postgres)" });
    } finally { await q.end(); }
  }, 300000);
  /** replaces outside the check function only: its text is part of the fingerprint */
  const nurAblauf = (t: string, um: (t: string) => string) => {
    const a = t.indexOf("CREATE FUNCTION public.versorgung_pruefung"), e = t.indexOf("REVOKE ALL ON FUNCTION", a);
    if (a < 0 || e < 0) throw new Error("check function not found in 0215");
    return um(t.slice(0, a)) + t.slice(a, e) + um(t.slice(e));
  };
  it("R5 sandbox_exec über eine Mitgliedschaft oder nach SET ROLE: die Migration bricht ab und hinterlässt nichts; zustand.sql nennt den Weg", async () => {
    // Memberships hold for the whole server and other test files build the schema at the same time, so sandbox_exec itself is
    // never made a member: this file's own role takes its place in the default rights, the migration and the state script.
    const { u, q } = await mitStandardrechten("", INTERN), um = (t: string) => t.replaceAll("sandbox_exec", INTERN), text = nurAblauf(migration(TAG), um);
    const wege: [string, string, RegExp][] = [
      [`grant pg_read_all_data to ${INTERN}`, `revoke pg_read_all_data from ${INTERN}`, /: \S+ SELECT nach SET ROLE pg_read_all_data, \S+ SELECT wirksam\. Nichts geändert/],
      [`grant pg_read_all_data to ${INTERN} with inherit false, set true`, `revoke pg_read_all_data from ${INTERN}`, /: \S+ SELECT nach SET ROLE pg_read_all_data\. Nichts geändert/],
      [`grant pg_write_all_data to ${KUENFTIG}; grant ${KUENFTIG} to ${INTERN} with inherit false, set true`, `revoke ${KUENFTIG} from ${INTERN}; revoke pg_write_all_data from ${KUENFTIG}`, new RegExp(`${INTERN} INSERT nach SET ROLE ${KUENFTIG}`)],
    ];
    try {
      const davor = await alleRechte(q);
      for (const [her, weg, meldung] of wege) {
        await q.unsafe(her);
        expect(await err(q.unsafe(text)), her).toMatch(meldung);
        expect((await zustand(u, um))["zustand"]).toBe("davor");
        expect(await alleRechte(q)).toEqual(davor);                // the default right is back as well: one transaction
        await q.unsafe(weg);
      }
      await q.unsafe(text);
      expect(await zustand(u, um)).toMatchObject({ zustand: "danach", unerwartet: null });
      for (const e of await versuche(q, INTERN, uid())) expect(e).toMatch(/permission denied/);
      for (const [her, weg] of wege) {                             // the same ways, opened afterwards
        await q.unsafe(her);
        const z = await zustand(u, um);
        expect(z["zustand"], her).toBe("abweichend"); expect(z["unerwartet"], her).toContain(INTERN); expect(z["zugriffe"]).toContain("NICHT ERLAUBT");
        await q.unsafe(weg);
      }
    } finally { for (const [, weg] of wege) await q.unsafe(weg).catch(() => {}); await q.end(); }
  }, 300000);
  it("R6 unbekannte Rolle mit Schreibrecht – als Standardrecht, direkt oder geerbt – und ein unerwartetes Standardrecht von sandbox_exec: klarer Abbruch ohne Änderung; ein weiterer Leser der Plattform hält nicht auf", async () => {
    const { u, q } = await mitStandardrechten(), text = migration(TAG);
    const faelle: [string, string, RegExp][] = [
      [`alter default privileges in schema public grant all on tables to ${INTERN}`, `alter default privileges in schema public revoke all on tables from ${INTERN}`, new RegExp(`nicht vorgesehene Rechte an versorgung_tage: .*${INTERN} INSERT direkt`)],
      [`grant pg_write_all_data to ${INTERN}`, `revoke pg_write_all_data from ${INTERN}`, new RegExp(`${INTERN} INSERT wirksam`)],
      [`alter default privileges in schema public grant execute on functions to ${INTERN}`, `alter default privileges in schema public revoke execute on functions from ${INTERN}`, new RegExp(`${INTERN} EXECUTE versorgung_book`)],
      ["alter default privileges in schema public grant update on tables to sandbox_exec", "alter default privileges in schema public revoke update on tables from sandbox_exec", /unerwartetes Standardrecht von sandbox_exec an neuen Tabellen: INSERT, SELECT, UPDATE /],
    ];
    try {
      const davor = await alleRechte(q);
      for (const [her, weg, meldung] of faelle) {
        await q.unsafe(her); const mit = await alleRechte(q);
        expect(await err(q.unsafe(text)), her).toMatch(meldung);
        expect(await alleRechte(q)).toEqual(mit);
        await q.unsafe(weg);
      }
      expect(await alleRechte(q)).toEqual(davor);
      expect((await zustand(u))["zustand"]).toBe("davor");
      await q.unsafe(`grant pg_read_all_data to ${INTERN}`);
      await q.unsafe(text);
      const z = await zustand(u);
      expect(z).toMatchObject({ zustand: "danach", unerwartet: null });
      expect(z["zugriffe"]).toContain(`${INTERN}: liest alle Zeilen (pg_read_all_data, BYPASSRLS) – ungeklärt`);
      const p = async (name: string) => (await q`select anzahl::int a from public.versorgung_pruefung() where pruefung = ${name}`)[0]!["a"];
      expect([await p("leser_ungeklaert"), await p("fremdes_schreibrecht")]).toEqual([1, 0]);
      await q.unsafe(`grant pg_write_all_data to ${INTERN}`);
      expect(await p("fremdes_schreibrecht")).toBe(1);
      expect(await zustand(u)).toMatchObject({ zustand: "abweichend", unerwartet: `${INTERN} schreibt (pg_read_all_data, BYPASSRLS)` });
    } finally { await q.unsafe(`revoke pg_read_all_data, pg_write_all_data from ${INTERN}`).catch(() => {}); await q.end(); }
  }, 300000);
  it("R7 Standardrecht: sandbox_exec bekommt an neuen Tabellen von postgres nichts mehr, alle anderen Rechte bleiben; die Rücknahme gibt genau dieses eine zurück", async () => {
    const { u, q } = await mitStandardrechten("create table public.zz_alt (a integer);");
    const rechte = async (t: string) => (await q`select a.grantee::regrole::text || ' ' || a.privilege_type z from pg_class c, aclexplode(c.relacl) a where c.oid = ${t}::regclass and a.grantee <> c.relowner order by 1`).map((x) => x["z"] as string);
    try {
      const davor = await alleRechte(q);
      await q.unsafe(migration(TAG));
      const danach = await alleRechte(q), weg = davor.filter((x) => !danach.includes(x));
      expect(weg).toHaveLength(2);
      for (const x of weg) expect(x).toMatch(/^d postgres\d+r sandbox_exec(SELECT|INSERT)false$/);
      expect(danach.filter((x) => !davor.includes(x) && !/versorgung_/.test(x))).toEqual([]);
      await q.unsafe("create table public.zz_neu (a integer)");
      const alt = await rechte("public.zz_alt"), neu = await rechte("public.zz_neu");
      expect(alt.filter((x) => !neu.includes(x))).toEqual(["sandbox_exec INSERT", "sandbox_exec SELECT"]);
      expect(neu.filter((x) => !alt.includes(x))).toEqual([]);
      for (const v of ["select * from public.zz_neu", "insert into public.zz_neu values (1)"])
        expect(await err(q.begin(async (tx) => { await tx.unsafe("set local role sandbox_exec"); await tx.unsafe(v); }))).toMatch(/permission denied/);
      await q.unsafe("drop table public.zz_neu");
      await q.unsafe(migration(TAG));                                                      // zweiter Lauf: nichts
      expect(await alleRechte(q)).toEqual(danach);
      // somebody changed the default right in the meantime: the way back does not guess
      await q.unsafe("alter default privileges in schema public grant select on tables to sandbox_exec");
      expect(await err(q.unsafe(skript("ruecknahme")))).toMatch(/seither verändert \(SELECT\)\. Nichts geändert/);
      await q.unsafe("alter default privileges in schema public revoke select on tables from sandbox_exec");
      await q.unsafe(skript("ruecknahme"));
      expect(await alleRechte(q)).toEqual(davor);
      expect((await zustand(u))["zustand"]).toBe("davor");
      // without such a default right the migration withdraws nothing, and the way back grants nothing
      await q.unsafe("alter default privileges in schema public revoke select, insert on tables from sandbox_exec");
      const ohne = await alleRechte(q);
      await q.unsafe(migration(TAG)); await q.unsafe(skript("ruecknahme"));
      expect(await alleRechte(q)).toEqual(ohne);
    } finally { await q.end(); }
  }, 300000);

  // -------------------------------------------------------------------------------------------------- B Buchung
  it("B1 Erstbuchung: Anfangsbestand E9 am Tag davor und der erste Versorgungstag, genau wie gerechnet; allein bucht der Anfangsbestand nicht", async () => {
    const p = await vorbereitet(3);
    expect(p.start.tag).toBe(p.erster - 1);
    expect(await buche(p.v, [p.start], null, p.rev)).toMatchObject({ status: "nichts_faellig", gebucht: 0 });
    expect(await gebucht(p.v)).toHaveLength(0);
    expect(await buche(p.v, [p.start, p.tage[0]], null, p.rev)).toEqual({ status: "gebucht", gebucht: 1, aufgeschoben: 0, letzter_tag: p.erster });
    expect(await gebucht(p.v)).toEqual(ohneBis([p.start, p.tage[0]!]));
    expect(await pruefung(p.v)).toMatchObject(SAUBER);
  });
  it("B1a P2: der Zeilenbau des Spiels liefert genau die Zeilen, die diese Datei bucht (Bestandsdorf und Neugründung)", async () => {
    const T = Date.now() - 6 * TAG_MS, neu = await village({ ageDays: 3 }), alt = await vorbereitet(20, { ageDays: 24, items: ["fisher", "hunter", "granary"] });
    for (const [v, t, r] of [[alt.v, alt.T, alt], [neu, T, await rechne(neu, T, 3)]] as const) {
      const { input, dorf } = await welt(v);
      const p2 = inRealm("europe", () => versorgungszeilen({ dorf, stichtag: t, jetzt: Date.now(), nach: null, hoechstens: 31, weltAm: (x) => economyWorldAt(input, x) }));
      expect(p2).toEqual({ zeilen: [r.start, ...r.tage], offen: 0 });
    }
  });
  it("B2 neues Dorf nach dem Stichtag: Anfangsbestand am Tag 0, Versorgung ab Tag 1", async () => {
    const T = Date.now() - 6 * TAG_MS, v = await village({ ageDays: 3 }), r = await rechne(v, T, 3);
    await stichtag(T);
    expect([r.start.tag, r.erster]).toEqual([0, 1]);
    expect(await buche(v, [r.start, ...r.tage], null, r.rev)).toMatchObject({ status: "gebucht", gebucht: 3, letzter_tag: 3 });
    expect(await pruefung(v)).toMatchObject(SAUBER);
  });
  it("B3 wiederholte Buchung desselben Tages: 'ueberholt', keine Zeile dazu, keine geändert – auch mit anderen Werten; der Anfangsbestand kommt nie zweimal", async () => {
    const p = await vorbereitet(4);
    await buche(p.v, [p.start, p.tage[0], p.tage[1]], null, p.rev);
    const davor = await sql`select * from public.versorgung_tage where seed_id = ${p.v.id} order by tag`;
    expect(await buche(p.v, [p.start, p.tage[0], p.tage[1]], null, p.rev)).toEqual({ status: "ueberholt", gebucht: 0, letzter_tag: p.erster + 1 });
    expect((await buche(p.v, [p.tage[1]], p.erster, p.rev)).status).toBe("ueberholt");
    expect((await buche(p.v, [{ ...p.tage[1]!, regel: 2 }], p.erster, p.rev)).status).toBe("ueberholt");
    expect(await err(buche(p.v, [p.start], p.erster + 1, p.rev))).toMatch(/start nicht am Anfang/);
    expect(await sql`select * from public.versorgung_tage where seed_id = ${p.v.id} order by tag`).toEqual(davor);
  });
  it("B4 zwei parallele Buchungen: die zweite wartet nicht ('besetzt'), danach 'ueberholt'; acht zugleich ergeben jeden Tag genau einmal", async () => {
    const p = await vorbereitet(4), rows = [p.start, ...p.tage];
    let frei!: () => void; const halt = new Promise<void>((r) => { frei = r; });
    let innen!: () => void; const drin = new Promise<void>((r) => { innen = r; });
    const erste = server(sql, async (tx) => {
      const r = (await tx`select public.versorgung_book(${p.v.id}, ${tx.json(rows as never)}, ${p.rev}, null) r`)[0]!["r"] as Antwort;
      innen(); await halt; return r;
    });
    await drin;
    expect(await buche(p.v, rows, null, p.rev)).toEqual({ status: "besetzt", gebucht: 0 });
    frei();
    expect((await erste).status).toBe("gebucht");
    expect((await buche(p.v, rows, null, p.rev)).status).toBe("ueberholt");
    const o = await vorbereitet(4), alle = await Promise.all(Array.from({ length: 8 }, () => buche(o.v, [o.start, ...o.tage], null, o.rev)));
    expect(alle.filter((a) => a.status === "gebucht")).toHaveLength(1);
    expect(alle.every((a) => ["gebucht", "besetzt", "ueberholt"].includes(a.status))).toBe(true);
    expect(await gebucht(o.v)).toEqual(ohneBis([o.start, ...o.tage]));
  });
  it("B5 Nachholen: 40 Tage in Blöcken zu 7 ergeben dieselben Zeilen wie die eine Kette; eine Lücke, eine falsche Reihenfolge und ein nie gebuchter Vortag sind Fehler", async () => {
    const p = await vorbereitet(40, { ageDays: 45 });
    expect(p.tage.length).toBeGreaterThanOrEqual(40);
    expect(await err(buche(p.v, p.tage, 3, p.rev))).toMatch(/Tag 3 ist nicht gebucht|1 bis 32/);
    expect(await err(buche(p.v, [p.start, p.tage[0], p.tage[2]], null, p.rev))).toMatch(/ungültig \(kette\)/);
    expect(await err(buche(p.v, [p.start, p.tage[1], p.tage[0]], null, p.rev))).toMatch(/ungültig \(kette\)/);
    expect(await err(buche(p.v, [p.tage[0]], null, p.rev))).toMatch(/ungültig \(kette\)/);        // kein Tag ohne Anfangsbestand
    expect(await gebucht(p.v)).toHaveLength(0);
    let nach: number | null = null;
    for (let i = 0; i < p.tage.length; i += 7) {
      const r = await buche(p.v, [...(i ? [] : [p.start]), ...p.tage.slice(i, i + 7)], nach, p.rev);
      expect(r.status).toBe("gebucht"); nach = r.letzter_tag!;
    }
    expect(await err(buche(p.v, [p.tage.at(-1)], nach! + 1, p.rev))).toMatch(/ist nicht gebucht/);
    expect(await gebucht(p.v)).toEqual(ohneBis([p.start, ...p.tage]));
    expect(await pruefung(p.v)).toMatchObject(SAUBER);
  });
  it("B6 ein noch nicht vollendeter Tag wird aufgeschoben, die fälligen davor werden gebucht; mehr als 32 Zeilen, keine Zeile oder kein Feld sind Fehler", async () => {
    const v = await village({ ageDays: 5 }), T = Date.now() - 2 * TAG_MS, r = await rechne(v, T, 7);
    await stichtag(T);
    const faellig = r.tage.filter((z) => Date.parse(z["bis"] as string) <= Date.now()).length;
    expect(await buche(v, [r.start, ...r.tage], null, r.rev)).toEqual({ status: "gebucht", gebucht: faellig, aufgeschoben: r.tage.length - faellig, letzter_tag: 5 });
    expect(await buche(v, [r.tage.at(-1 - 1)], 5, r.rev)).toMatchObject({ status: "nichts_faellig", gebucht: 0, letzter_tag: 5 });
    for (const falsch of [[], {}, null, Array.from({ length: 33 }, () => r.start)]) expect(await err(buche(v, falsch, null, r.rev))).toMatch(/1 bis 32 Zeilen/);
  });
  it("B7 veralteter oder fehlender Weltstand bucht nichts und stellt die Sperre der Steuerbuchung nicht scharf", async () => {
    const p = await vorbereitet(3), strict = async () => (await sql`select strict_since from public.economy_sync_state`)[0]?.["strict_since"] ?? null;
    const davor = await strict();
    expect(await buche(p.v, [p.start, ...p.tage], null, p.rev + 1)).toEqual({ status: "welt_veraltet", gebucht: 0 });
    expect(await buche(p.v, [p.start, ...p.tage], null, null)).toEqual({ status: "welt_veraltet", gebucht: 0 });
    expect((await buche(p.v, [p.start, ...p.tage], null, p.rev)).status).toBe("gebucht");
    expect(await strict()).toEqual(davor);
  });

  // ----------------------------------------------------------------------------------------------- Q Quarantäne
  it("Q1 während der Hochzeitsquarantäne wird kein Tag gebucht; danach werden alle ausstehenden Tage lückenlos nachgeholt, gleich einem Dorf ohne Quarantäne", async () => {
    const p = await vorbereitet(9, { ageDays: 14 });
    expect(await buche(p.v, [p.start, ...p.tage.slice(0, 3)], null, p.rev)).toMatchObject({ status: "gebucht", gebucht: 3 });
    await server(sql, (tx) => tx`select public.wedding_quarantine_set_v2(${p.v.id}, 'verify_failed', array[0], '{}'::jsonb, ${p.rev})`);
    const nach = p.erster + 2;
    for (const rows of [[p.tage[3]], p.tage.slice(3)]) expect(await buche(p.v, rows, nach, p.rev)).toEqual({ status: "quarantaene", gebucht: 0 });
    expect(await gebucht(p.v)).toHaveLength(4);
    await server(sql, (tx) => tx`select public.wedding_quarantine_release(${p.v.id}, 'Test: geprüft und freigegeben')`);
    // no day may be skipped after the release
    expect(await err(buche(p.v, p.tage.slice(4), nach, p.rev))).toMatch(/ungültig \(kette\)/);
    // recomputed from the world after the release, from the last booked day on
    const neu = await rechne(p.v, p.T, p.letzter);
    expect(await buche(p.v, neu.tage.slice(3), nach, neu.rev)).toMatchObject({ status: "gebucht", gebucht: p.tage.length - 3, letzter_tag: p.letzter });
    expect(await gebucht(p.v)).toEqual(ohneBis([p.start, ...p.tage]));
    expect(await pruefung(p.v)).toMatchObject({ ...SAUBER, waehrend_quarantaene: 0 });
  });
  it("Q2 Quarantäne schon vor dem ersten Tag: auch der Anfangsbestand wartet; die Quarantäne eines anderen Dorfs hält nichts auf", async () => {
    const p = await vorbereitet(3), o = await village();
    await server(sql, (tx) => tx`select public.wedding_quarantine_set_v2(${p.v.id}, 'unanchored', array[]::integer[], '{}'::jsonb, 0)`);
    expect((await buche(p.v, [p.start, ...p.tage], null, p.rev)).status).toBe("quarantaene");
    const r = await rechne(o, p.T, 12);
    expect((await buche(o, [r.start, ...r.tage], null, r.rev)).status).toBe("gebucht");
    await server(sql, (tx) => tx`select public.wedding_quarantine_release(${p.v.id}, 'Test: geprüft und freigegeben')`);
    expect((await buche(p.v, [p.start, ...p.tage], null, p.rev)).status).toBe("gebucht");
  });

  // ------------------------------------------------------------------------------------------------ E Bewohner
  it("E1 Einzug am selben Tag: der gebuchte Tag zählt die Bewohner zum Tagesende voll, auch beim Nachholen; Einwohner wie in der Steuerquittung", async () => {
    const p = await vorbereitet(20, { ageDays: 24, items: ["fisher", "hunter", "granary", "herbs", "well"] }), { input } = await welt(p.v);
    await buche(p.v, [p.start, ...p.tage], null, p.rev);
    const zeilen = await gebucht(p.v); let einzuege = 0;
    inRealm("europe", () => { for (const z of zeilen.filter((x) => x["art"] === "tag")) {
      const am = (t: number) => { const w = economyWorldAt(input, t), x = w.find((s) => s.id === p.v.id); return x ? rosterOf(x, w, t).people.length : 0; };
      const anfang = am(tagesanfang(p.dorf, z["tag"] as number)), ende = am(tagesende(p.dorf, z["tag"] as number));
      if (ende > anfang) einzuege++;
      const b = z["beleg"] as { bewohner: number; waisen: number };
      expect(b.bewohner).toBe(ende);
      expect(z["bedarf"]).toBe(((z["esser"] as number) + (z["gaeste"] as number)) * 100);
    } });
    expect(einzuege).toBeGreaterThan(5);
    for (let i = 0; i < 4; i++) await calculateTreasury(p.v.id, "europe");
    expect((await sql`select count(*)::int c from public.tax_receipts where seed_id = ${p.v.id}`)[0]!["c"]).toBeGreaterThan(2);
    expect(await pruefung(p.v)).toMatchObject({ ...SAUBER, einwohner_wie_steuer: 0 });
  });
  it("E2 Bewohner und Waisen ergeben die Esser, der Anfangsbestand gehört zu den Essern des ersten Tages – sonst keine Buchung", async () => {
    const p = await vorbereitet(3), t = p.tage[0]!;
    expect(await err(buche(p.v, [p.start, { ...t, beleg: { ...t.beleg, bewohner: (t.beleg["bewohner"] as number) + 1 } }], null, p.rev))).toMatch(/ungültig \(esser\)/);
    expect(await err(buche(p.v, [{ ...p.start, esser: (p.start["esser"] as number) + 1 }, t], null, p.rev))).toMatch(/esser des anfangsbestands/);
    expect(await gebucht(p.v)).toHaveLength(0);
  });

  // ------------------------------------------------------------------------------------------ K Kasse und Käufe
  it("K1 eine fehlgeschlagene Versorgungsbuchung lässt Kasse, Steuer, Hochzeiten und Lager unberührt; Abgleich und Kauf gehen danach wie vorher", async () => {
    const p = await vorbereitet(3), nachbar = await village();
    // since P3 the sync books the supply itself (ft3-3-p3.pg.test.ts); this test books by hand, so its syncs run without a switch date
    const abgleich = async () => { await stichtag(null); const r = await calculateTreasury(p.v.id, "europe"); await stichtag(p.T); return r; };
    for (let i = 0; i < 3; i++) await abgleich();
    const davor = await kasse(p.v);
    expect(davor.steuer.length).toBeGreaterThan(2);
    expect(await err(buche(p.v, [p.start, { ...p.tage[0]!, getreide: 1 }], null, p.rev))).toMatch(/ungültig/);
    expect(await kasse(p.v)).toEqual(davor);
    expect((await abgleich()).settled).toBe(true);
    expect((await kasse(p.v)).steuer).toEqual(davor.steuer);
    const gabe = () => alsSpieler(p.v.owner, (tx) => tx`insert into public.gifts (from_seed, to_seed, user_id, kind) values (${p.v.id}, ${nachbar.id}, ${p.v.owner}, 'gift')`);
    expect(await gabe()).toBe("ok");
    expect((await kasse(p.v)).stand).toBe((davor.stand as number) - 25);
    // and a successful booking changes nothing of it either
    const vor = await kasse(p.v);
    expect((await buche(p.v, [p.start, ...p.tage], null, p.rev)).status).toBe("gebucht");
    expect(await kasse(p.v)).toEqual(vor);
  });
  it("K2 die Versorgung wartet auf keine Sperre: hält ein Kauf die Dorfsperre oder die Dorfzeile, kommt sofort 'besetzt'", async () => {
    const p = await vorbereitet(3);
    for (const sperre of [`select pg_advisory_xact_lock(public.wedding_lock_key('${p.v.id}'))`, `select 1 from public.seeds where id = '${p.v.id}' for update`]) {
      let frei!: () => void; const halt = new Promise<void>((r) => { frei = r; });
      let innen!: () => void; const drin = new Promise<void>((r) => { innen = r; });
      const kauf = sql.begin(async (tx) => { await tx.unsafe(sperre); innen(); await halt; });
      await drin;
      const r = await server(sql, async (tx) => { await tx.unsafe("set local statement_timeout = '2s'"); return (await tx`select public.versorgung_book(${p.v.id}, ${tx.json([p.start, ...p.tage] as never)}, ${p.rev}, null) r`)[0]!["r"]; });
      expect(r, sperre).toEqual({ status: "besetzt", gebucht: 0 });
      frei(); await kauf;
    }
    expect((await buche(p.v, [p.start, ...p.tage], null, p.rev)).status).toBe("gebucht");
  });
  it("K3 läuft eine Versorgungsbuchung, wartet die Steuerbuchung nur auf ihr Ende und bucht dann", async () => {
    const p = await vorbereitet(3);
    let frei!: () => void; const halt = new Promise<void>((r) => { frei = r; });
    let innen!: () => void; const drin = new Promise<void>((r) => { innen = r; });
    const v1 = server(sql, async (tx) => { await tx`select public.versorgung_book(${p.v.id}, ${tx.json([p.start, ...p.tage] as never)}, ${p.rev}, null)`; innen(); await halt; });
    await drin;
    let fertig = false;
    const steuer = calculateTreasury(p.v.id, "europe").then((r) => { fertig = true; return r; });
    await new Promise((r) => setTimeout(r, 300));
    expect(fertig).toBe(false);
    frei(); await v1;
    expect((await steuer).seed).toBe(p.v.id);
    expect((await sql`select count(*)::int c from public.tax_receipts where seed_id = ${p.v.id}`)[0]!["c"]).toBeGreaterThan(0);
  });

  // ------------------------------------------------------------------------------ U Unveränderlichkeit, Löschung
  it("U1 gebuchte Tage sind auch für den Eigentümer der Tabelle fest: kein UPDATE, kein DELETE, kein TRUNCATE; kein zweiter Anfangsbestand", async () => {
    const p = await vorbereitet(3);
    await buche(p.v, [p.start, ...p.tage], null, p.rev);
    expect(await err(sql`update public.versorgung_tage set ungedeckt = 0 where seed_id = ${p.v.id}`)).toMatch(/economy input is immutable: versorgung_tage/);
    expect(await err(sql`delete from public.versorgung_tage where seed_id = ${p.v.id} and tag = ${p.erster}`)).toMatch(/leave only with their village/);
    expect(await err(sql`truncate public.versorgung_tage`)).toMatch(/cannot be truncated/);
    expect(await err(sql`insert into public.versorgung_tage (seed_id, tag, art, bis, getreide, mehl, kaese, esser, gaeste, bedarf, ungedeckt, beleg, regel) values (${p.v.id}, 99, 'start', now(), 0, 0, 0, 0, 0, 0, 0, '{}', 1)`)).toMatch(/versorgung_tage_ein_start/);
    expect(await gebucht(p.v)).toEqual(ohneBis([p.start, ...p.tage]));
  });
  it("U2 gelöschtes Dorf: seine Zeilen gehen mit ihm (Aufgabe und Kontolöschung), andere bleiben; danach 'kein_dorf'", async () => {
    const T = Date.now() - 3 * TAG_MS, a = await village(), b = await village(), c = await village();
    await stichtag(T);
    for (const v of [a, b, c]) { const r = await rechne(v, T, 12); expect((await buche(v, [r.start, ...r.tage], null, r.rev)).status).toBe("gebucht"); }
    const r = await rechne(a, T, 12);
    expect(await alsSpieler(a.owner, (tx) => tx`select public.abandon_village(${a.id})`)).toBe("ok");
    await server(sql, (tx) => tx`select public.purge_user_data(${b.owner})`);
    expect([(await gebucht(a)).length, (await gebucht(b)).length]).toEqual([0, 0]);
    expect((await gebucht(c)).length).toBeGreaterThan(3);
    expect(await buche(a, [r.start, ...r.tage], null, 0)).toEqual({ status: "kein_dorf", gebucht: 0 });
  });
  it("U3 Löschung und Buchung zugleich: läuft die Löschung, bucht die Versorgung nichts; läuft die Buchung, gelingt die Löschung danach vollständig", async () => {
    const p = await vorbereitet(3), rows = [p.start, ...p.tage];
    let frei!: () => void; let halt = new Promise<void>((r) => { frei = r; });
    let innen!: () => void; let drin = new Promise<void>((r) => { innen = r; });
    const buchung = server(sql, async (tx) => { await tx`select public.versorgung_book(${p.v.id}, ${tx.json(rows as never)}, ${p.rev}, null)`; innen(); await halt; });
    await drin;
    const weg = alsSpieler(p.v.owner, (tx) => tx`select public.abandon_village(${p.v.id})`);
    await new Promise((r) => setTimeout(r, 150));
    frei(); await buchung;
    expect(await weg).toBe("ok");
    expect(await gebucht(p.v)).toHaveLength(0);
    const o = await vorbereitet(3);
    halt = new Promise<void>((r) => { frei = r; }); drin = new Promise<void>((r) => { innen = r; });
    const weg2 = alsSpieler(o.v.owner, async (tx) => { await tx`select public.abandon_village(${o.v.id})`; innen(); await halt; });
    await drin;
    expect(await buche(o.v, [o.start, ...o.tage], null, o.rev)).toEqual({ status: "besetzt", gebucht: 0 });
    frei(); expect(await weg2).toBe("ok");
    expect(await gebucht(o.v)).toHaveLength(0);
  });

  // ---------------------------------------------------------------------------- V fehlende und falsche Angaben
  it("V1 jede fehlende, gebrochene oder negative Angabe eines Tages verwirft die ganze Buchung", async () => {
    const p = await vorbereitet(3), t = p.tage[1]!, waren = t.beleg["waren"] as Record<string, Record<string, number>>;
    const ohne = (o: Record<string, unknown>, k: string) => { const { [k]: _w, ...r } = o; return r; };
    const faelle: [string, unknown, RegExp][] = [
      ...["tag", "getreide", "mehl", "kaese", "esser", "gaeste", "bedarf", "ungedeckt", "regel", "bis", "beleg"].map((k) => [`ohne ${k}`, ohne(t, k), new RegExp(`fehlt: ${k}`)] as [string, unknown, RegExp]),
      ...["bewohner", "waisen", "grenze", "milch"].map((k) => [`ohne beleg.${k}`, { ...t, beleg: ohne(t.beleg, k) }, new RegExp(`fehlt: beleg.${k}`)] as [string, unknown, RegExp]),
      ...WAREN.map((w) => [`ohne ${w}`, { ...t, beleg: { ...t.beleg, waren: ohne(waren, w) } }, new RegExp(`fehlt: ${w}.erzeugt`)] as [string, unknown, RegExp]),
      ["ohne verdorben", { ...t, beleg: { ...t.beleg, waren: { ...waren, brot: ohne(waren["brot"]!, "verdorben") } } }, /fehlt: brot.verdorben/],
      ["Text statt Zahl", { ...t, getreide: "12" }, /fehlt: getreide/], ["gebrochen", { ...t, mehl: 0.5 }, /keine ganze Zahl: mehl/], ["negativ", { ...t, kaese: -1 }, /keine ganze Zahl: kaese/],
      ["leere Zeile", null, /zeile fehlt/], ["unbekannte Art", { ...t, art: "x" }, /\(art\)/], ["übergroßer Beleg", { ...t, beleg: { ...t.beleg, x: "a".repeat(5000) } }, /beleg zu groß/],
      ["falsches Tagesende", { ...t, bis: iso(Date.parse(t["bis"] as string) + 1) }, /endet nicht um/],
    ];
    for (const [name, z, re] of faelle) expect(await err(buche(p.v, [p.start, p.tage[0], z], null, p.rev)), name).toMatch(re);
    expect(await gebucht(p.v)).toHaveLength(0);                                            // auch die gültigen Zeilen davor nicht
    expect((await buche(p.v, [p.start, ...p.tage], null, p.rev)).status).toBe("gebucht");
  });
  it("V2 keine Nahrung aus dem Nichts: verletzte Erhaltung, falsche Herkunft, Getreide über der Grenze und ein falscher Anfangsbestand werden abgewiesen", async () => {
    const p = await vorbereitet(3), t = p.tage[0]!, waren = t.beleg["waren"] as Record<string, Record<string, number>>;
    const mit = (w: string, x: Record<string, number>, oben: Record<string, unknown> = {}, b: Record<string, unknown> = {}) => ({ ...t, ...oben, beleg: { ...t.beleg, ...b, waren: { ...waren, [w]: { ...waren[w], ...x } } } });
    const faelle: [unknown[], RegExp][] = [
      [[p.start, { ...t, getreide: (t["getreide"] as number) + 100 }], /erhaltung: getreide/],
      [[p.start, { ...t, mehl: (t["mehl"] as number) + 100 }], /erhaltung: mehl/],
      ...(["brot", "fisch", "wild"].map((w) => [[p.start, mit(w, { verdorben: waren[w]!["verdorben"]! + 1 })], new RegExp(`erhaltung: ${w}`)] as [unknown[], RegExp])),
      [[p.start, mit("kaese", { aus: waren["kaese"]!["aus"]! + 5 }, { kaese: (t["kaese"] as number) + 5 }, { milch: 0 })], /herkunft: kaese/],
      [[p.start, mit("kaese", { erzeugt: 5 }, { kaese: (t["kaese"] as number) + 5 })], /herkunft: kaese/],
      [[p.start, mit("mehl", { aus: waren["mehl"]!["aus"]! + 5 }, { mehl: (t["mehl"] as number) + 5 })], /herkunft: mehl/],
      [[p.start, { ...t, beleg: { ...t.beleg, grenze: Math.max(0, (t["getreide"] as number) - 1) } }], /getreidegrenze/],
      [[p.start, { ...t, ungedeckt: (t["bedarf"] as number) + 1 }], /ungedeckt über bedarf/],
      [[{ ...p.start, getreide: (p.start["getreide"] as number) + 100 }, t], /anfangsbestand/],
      [[{ ...p.start, mehl: 100 }, t], /start trägt mehr als Getreide/],
      [[{ ...p.start, tag: p.start.tag - 1, bis: iso(tagesende(p.dorf, p.start.tag - 1)) }, t], /ungültig \(kette\)|Anfangsbestand am Tag/],
    ];
    for (const [rows, re] of faelle) expect(await err(buche(p.v, rows, null, p.rev)), String(re)).toMatch(re);
    expect(await gebucht(p.v)).toHaveLength(0);
  });
  it("V3 Mangel wird nur festgehalten: ein Tag ohne Vorrat bucht den ungedeckten Bedarf, nichts wird negativ", async () => {
    const v = await village({ ageDays: 6 }), T = Date.now() - 3 * TAG_MS, r = await rechne(v, T, 6);
    await stichtag(T);
    const { input } = await welt(v);
    const belege = inRealm("europe", () => versorgungskette({ dorf: r.dorf, weltAm: (t) => economyWorldAt(input, t), vonTag: r.erster, bisTag: 6, bestand: leererBestand() }));
    const leer = { ...r.start, getreide: 0, beleg: { ...r.start.beleg, tage: 0 } };
    expect((await buche(v, [leer, ...belege.map(zeile)], null, r.rev)).status).toBe("gebucht");
    const z = await gebucht(v);
    expect(z.map((x) => x["ungedeckt"])).toEqual([0, ...belege.map((b) => b.ergebnis.ungedeckt)]);
    expect(await pruefung(v)).toMatchObject(SAUBER);
  });

  // ------------------------------------------------------------------------------------------------ P Prüfung
  // triggers off for this transaction only (the database owner's way around every guard), always rolled back
  const verfaelscht = async (v: V, text: string) => {
    let r: Record<string, number> = {};
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx.unsafe(text.replaceAll("$S", `'${v.id}'`));
      r = Object.fromEntries((await tx`select pruefung, anzahl::int a from public.versorgung_pruefung(${v.id})`).map((x) => [x["pruefung"], x["a"]]));
      throw new Error("zurück");
    }).catch((e: Error) => { if (e.message !== "zurück") throw e; });
    return r;
  };
  it("P1 die Prüffunktion findet Brüche in Kette, Tagesgrenze und Warenrechnung, Buchungen während einer Quarantäne und fremde Tabellenrechte; für alle Dörfer dieser Datei meldet sie keinen Fehler", async () => {
    expect(await pruefung(null)).toMatchObject(SAUBER);
    const p = await vorbereitet(6);
    await buche(p.v, [p.start, ...p.tage], null, p.rev);
    const t = "public.versorgung_tage", tag = p.erster + 2;
    expect(await verfaelscht(p.v, `delete from ${t} where seed_id = $S and tag = ${tag}`)).toMatchObject({ kette: 1 });
    expect(await verfaelscht(p.v, `delete from ${t} where seed_id = $S and art = 'start'`)).toMatchObject({ kette: 1 });
    expect(await verfaelscht(p.v, `delete from ${t} where seed_id = $S and art = 'tag'`)).toMatchObject({ start_ohne_tag: 1 });
    expect((await verfaelscht(p.v, `update ${t} set mehl = mehl + 1 where seed_id = $S and tag = ${tag}`))["zeile"]).toBeGreaterThan(0);
    expect(await verfaelscht(p.v, `update ${t} set bis = bis - interval '1 hour' where seed_id = $S and tag = ${tag}`)).toMatchObject({ tagesgrenze: 1 });
    expect(await verfaelscht(p.v, `insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at) values ($S, ${tag}, 9999, 1, 0, now())`)).toMatchObject({ ...SAUBER, einwohner_wie_steuer: 1 });
    expect(await verfaelscht(p.v, `insert into public.wedding_quarantine (seed_id, reason, detected_at) values ($S, 'unanchored', now() - interval '1 day')`)).toMatchObject({ ...SAUBER, waehrend_quarantaene: p.tage.length + 1 });
    await stichtag(null);
    expect(await pruefung(p.v)).toMatchObject({ ...SAUBER, karte_ohne_stichtag: p.tage.length + 1, zeilen: p.tage.length + 1 });
  });
  it("P2 bekannte Grenzen der Prüffunktion: ein abgeschnittenes Ende und in sich stimmige Änderungen meldet sie NICHT (Aufgabe der Nachrechnung in P4)", async () => {
    const p = await vorbereitet(6), t = "public.versorgung_tage", tag = p.erster + 2;
    await buche(p.v, [p.start, ...p.tage], null, p.rev);
    for (const text of [`delete from ${t} where seed_id = $S and tag = ${p.letzter}`, `delete from ${t} where seed_id = $S`,
      `update ${t} set bedarf = bedarf * 2 where seed_id = $S and tag = ${tag}`, `update ${t} set gaeste = gaeste + 1 where seed_id = $S and tag = ${tag}`,
      `update ${t} set esser = esser + 1, beleg = jsonb_set(beleg, '{bewohner}', to_jsonb((beleg ->> 'bewohner')::int + 1)) where seed_id = $S and tag = ${tag}`,
      `update ${t} set beleg = jsonb_set(beleg, '{monat}', '7') where seed_id = $S and art = 'start'`])
      expect(await verfaelscht(p.v, text), text).toMatchObject(SAUBER);
  });
});
