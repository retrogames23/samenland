// AP3-14 (L1): der Trigger seeds_founding_cert aus dem Migrationsentwurf docs/sql/l1-gruendung gegen ein echtes PostgreSQL
// (BUILD_MAIL_TEST_PG=postgres://…; eigene Wegwerf-Datenbank je Lauf). Geprüft wird nur die Datenbankseite: Zertifikat
// fehlt / passt nicht / abgelaufen / Nachbarschaft geändert, parallele Gründungen, Ausnahmen für Server und Testdaten,
// und dass die Unterschrift in TypeScript (founding-sig.ts) und SQL dieselbe ist.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { neighbourhoodSig, foundingWorldSig } from "./founding-sig";
import type { EconomyWorld } from "@/game/economy-world";

const URL = process.env["BUILD_MAIL_TEST_PG"];
if (!URL && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: L1 DB tests must run");
const d = URL ? describe : describe.skip;
const ENTWURF = readFileSync(new globalThis.URL("../../docs/sql/l1-gruendung/ENTWURF_l1_gruendungspruefung.sql", import.meta.url), "utf8");
const DB = `l1_gruendung_${process.pid}`;
const A = "00000000-0000-0000-0000-00000000000a", B = "00000000-0000-0000-0000-00000000000b";
const id = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

d("L1: Gründungszertifikat in der Datenbank (Entwurf)", () => {
  const admin = postgres(URL!, { max: 1, onnotice: () => {} });
  let sql: postgres.Sql;
  const dbUrl = () => { const u = new globalThis.URL(URL!); u.pathname = `/${DB}`; return u.toString(); };
  /** Gründung als Spieler (authenticated) in einer eigenen Transaktion; „ok“ oder die Fehlermeldung. */
  const found = (s: postgres.Sql, uid: string, seed: string, x: number, y: number, realm = "europe") =>
    s.begin(async (tx) => {
      await tx`select set_config('test.uid', ${uid}, true), set_config('test.role', 'authenticated', true)`;
      await tx`insert into public.seeds (id, realm, user_id, x, y) values (${seed}, ${realm}, ${uid}, ${x}, ${y})`;
    }).then(() => "ok", (e: Error) => e.message);
  // AP3-15: das Zertifikat trägt die Unterschrift des L1-Weltzustands; hier gibt es nur Dörfer (die Eingabetabellen sind leer)
  const sigOf = async (x: number, y: number, realm = "europe") => foundingWorldSig({ seeds: await sql`select id::text as id, x, y from public.seeds where realm = ${realm}`, purchases: [], blessings: [], charters: [], encounters: [], roads: [], votes: [], works: [], gifts: [], moves: [], civic: [], roadArchive: [] } as unknown as EconomyWorld, x, y);
  const cert = async (uid: string, seed: string, x: number, y: number, o: { realm?: string; sig?: string; ageS?: number } = {}) => {
    const realm = o.realm ?? "europe", sig = o.sig ?? (await sigOf(x, y, realm));
    await sql`insert into public.founding_certs (user_id, realm, seed_id, x, y, sig, issued_at) values (${uid}, ${realm}, ${seed}, ${x}, ${y}, ${sig}, now() - make_interval(secs => ${o.ageS ?? 0}))
      on conflict (user_id, realm) do update set seed_id = excluded.seed_id, x = excluded.x, y = excluded.y, sig = excluded.sig, issued_at = excluded.issued_at`;
  };

  beforeAll(async () => {
    await admin.unsafe(`drop database if exists ${DB}`); await admin.unsafe(`create database ${DB}`);
    sql = postgres(dbUrl(), { max: 4, onnotice: () => {} });
    await sql.unsafe(`
      create schema auth;
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
      create function auth.role() returns text language sql stable as $$ select nullif(current_setting('test.role', true), '') $$;
      do $$ begin
        if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
        if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
        if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
      end $$;
      create table public.seeds (id uuid primary key default gen_random_uuid(), realm text not null, user_id uuid,
        x integer not null default 0 check (x >= 0 and x < 1024), y integer not null default 0 check (y >= 0 and y < 1024), created_at timestamptz not null default now());
      -- AP3-15: die L1-Eingabetabellen, nur mit den Spalten, die der Entwurf liest (das volle Schema: founding-world.pg.test.ts)
      create table public.purchases (id uuid primary key default gen_random_uuid(), seed_id uuid);
      create table public.building_moves (id uuid primary key default gen_random_uuid(), seed_id uuid);
      create table public.charters (id uuid primary key default gen_random_uuid(), seed_id uuid);
      create table public.encounters (id uuid primary key default gen_random_uuid(), seed_id uuid);
      create table public.blessings (id uuid primary key default gen_random_uuid(), seed_id uuid);
      create table public.first_roads (id uuid primary key default gen_random_uuid(), seed_id uuid, target_id uuid);
      create table public.twin_votes (id uuid primary key default gen_random_uuid(), seed_id uuid, partner_id uuid);
      create table public.twin_works (id uuid primary key default gen_random_uuid(), seed_id uuid, partner_id uuid);
      create table public.gifts (id uuid primary key default gen_random_uuid(), from_seed uuid, to_seed uuid, kind text);
      create table public.civic_sites (seed_id uuid, realm text, chain text, x int, y int, created_at timestamptz default now(), stage text, build_from timestamptz, build_until timestamptz);
      create table public.road_archive (id bigint generated always as identity primary key, seed_id uuid, done_at timestamptz, ended_at timestamptz);`);
    await sql.unsafe(ENTWURF);
  });
  afterAll(async () => { await sql?.end(); await admin.unsafe(`drop database if exists ${DB}`); await admin.end(); });
  beforeEach(async () => { await sql`delete from public.founding_certs`; await sql`delete from public.seeds`; });

  it("Unterschrift: TypeScript und SQL rechnen dieselbe (auch leer, auch mit Dörfern außerhalb des Fensters)", async () => {
    const leer = await sigOf(500, 500);
    const sqlSig = async () => (await sql`select public.founding_world_sig('europe', 500, 500) as h`)[0]!['h'];
    expect(await sqlSig()).toBe(leer);
    for (const [i, x, y] of [[1, 210, 500], [2, 790, 800], [3, 199, 500], [4, 500, 801], [5, 0, 0]] as const) await sql`insert into public.seeds (id, realm, x, y) values (${id(i)}, 'europe', ${x}, ${y})`;
    await sql`insert into public.seeds (id, realm, x, y) values (${id(9)}, 'europe-2', 500, 500)`;
    expect(await sqlSig()).toBe(await sigOf(500, 500));
    expect(await sigOf(500, 500)).not.toBe(leer);
    // die AP3-14-Fassung (nur Ids) grenzt das Fenster gleich ab: 300 drin, 301 draußen
    const ids = await neighbourhoodSig((await sql`select id::text as id, x, y from public.seeds where realm = 'europe'`) as unknown as { id: string; x: number; y: number }[], 500, 500);
    const [r] = await sql`select encode(sha256(convert_to(coalesce(string_agg(s.id::text, ',' order by s.id), ''), 'UTF8')), 'hex') as h from public.seeds s where s.realm = 'europe' and abs(s.x - 500) <= 300 and abs(s.y - 500) <= 300`;
    expect(r!['h']).toBe(ids);
  });

  it("ohne Zertifikat lehnt die Datenbank die Gründung ab; mit passendem gelingt sie und das Zertifikat ist verbraucht", async () => {
    expect(await found(sql, A, id(1), 100, 100)).toContain("founding certificate missing");
    await cert(A, id(1), 100, 100);
    expect(await found(sql, A, id(1), 100, 100)).toBe("ok");
    expect((await sql`select count(*)::int as n from public.founding_certs`)[0]!['n']).toBe(0);
  });

  it("fremde Id, andere Lage, anderer Spieler, abgelaufen: abgelehnt", async () => {
    await cert(A, id(1), 100, 100);
    expect(await found(sql, A, id(2), 100, 100)).toContain("mismatch");
    expect(await found(sql, A, id(1), 101, 100)).toContain("mismatch");
    expect(await found(sql, B, id(1), 100, 100)).toContain("missing");
    await cert(A, id(1), 100, 100, { ageS: 121 });
    expect(await found(sql, A, id(1), 100, 100)).toContain("expired");
    await cert(A, id(1), 100, 100, { ageS: 100 });
    expect(await found(sql, A, id(1), 100, 100)).toBe("ok");
  });

  it("ein Zertifikat gilt nur für seine Karte", async () => {
    await cert(A, id(1), 100, 100, { realm: "europe-2" });
    expect(await found(sql, A, id(1), 100, 100, "europe")).toContain("missing");
    expect(await found(sql, A, id(1), 100, 100, "europe-2")).toBe("ok");
  });

  it("neues Dorf im Fenster seit dem Zertifikat: veraltet; außerhalb des Fensters oder auf anderer Karte: gültig", async () => {
    await cert(A, id(1), 400, 400);
    await sql`insert into public.seeds (id, realm, x, y) values (${id(7)}, 'europe', 701, 400)`; // 301 Felder: außerhalb
    await sql`insert into public.seeds (id, realm, x, y) values (${id(8)}, 'europe-2', 450, 400)`; // andere Karte
    expect(await found(sql, A, id(1), 400, 400)).toBe("ok");
    await cert(B, id(2), 600, 600);
    await sql`insert into public.seeds (id, realm, x, y) values (${id(9)}, 'europe', 900, 300)`; // genau 300 je Achse: im Fenster
    expect(await found(sql, B, id(2), 600, 600)).toContain("founding stale");
  });

  it("ein aufgegebenes Dorf im Fenster macht das Zertifikat ebenfalls veraltet (nie zu großzügig)", async () => {
    await sql`insert into public.seeds (id, realm, x, y) values (${id(7)}, 'europe', 450, 400)`;
    await cert(A, id(1), 400, 400);
    await sql`delete from public.seeds where id = ${id(7)}`;
    expect(await found(sql, A, id(1), 400, 400)).toContain("founding stale");
  });

  it("zwei parallele Gründungen mit Zertifikaten vom selben Stand: die zweite wartet und wird als veraltet abgelehnt", async () => {
    await cert(A, id(1), 400, 400); await cert(B, id(2), 440, 400);
    let firstDone!: () => void; const held = new Promise<void>((r) => { firstDone = r; });
    let release!: () => void; const commit = new Promise<void>((r) => { release = r; });
    const t1 = sql.begin(async (tx) => {
      await tx`select set_config('test.uid', ${A}, true), set_config('test.role', 'authenticated', true)`;
      await tx`insert into public.seeds (id, realm, user_id, x, y) values (${id(1)}, 'europe', ${A}, 400, 400)`;
      firstDone(); await commit; // hält die Kartensperre bis zum Commit
    });
    await held;
    let secondFinished = false;
    const t2 = found(sql, B, id(2), 440, 400).then((r) => { secondFinished = true; return r; });
    await new Promise((r) => setTimeout(r, 300));
    expect(secondFinished).toBe(false); // wartet auf die Sperre der Karte
    release(); await t1;
    expect(await t2).toContain("founding stale");
    expect((await sql`select count(*)::int as n from public.seeds`)[0]!['n']).toBe(1);
  });

  it("parallele Gründungen auf verschiedenen Karten warten nicht aufeinander", async () => {
    await cert(A, id(1), 400, 400, { realm: "europe" }); await cert(B, id(2), 400, 400, { realm: "europe-2" });
    let release!: () => void; const commit = new Promise<void>((r) => { release = r; });
    let ready!: () => void; const held = new Promise<void>((r) => { ready = r; });
    const t1 = sql.begin(async (tx) => {
      await tx`select set_config('test.uid', ${A}, true), set_config('test.role', 'authenticated', true)`;
      await tx`insert into public.seeds (id, realm, user_id, x, y) values (${id(1)}, 'europe', ${A}, 400, 400)`;
      ready(); await commit;
    });
    await held;
    expect(await found(sql, B, id(2), 400, 400, "europe-2")).toBe("ok");
    release(); await t1;
  });

  it("Server (service_role), Migrationen und Testdaten (keine Anfragerolle) brauchen kein Zertifikat", async () => {
    await sql`insert into public.seeds (id, realm, x, y) values (${id(3)}, 'europe', 10, 10)`;
    await sql.begin(async (tx) => { await tx`select set_config('test.role', 'service_role', true)`; await tx`insert into public.seeds (id, realm, x, y) values (${id(4)}, 'europe', 20, 20)`; });
    expect((await sql`select count(*)::int as n from public.seeds`)[0]!['n']).toBe(2);
  });

  it("Spieler können Zertifikate weder lesen noch schreiben; die Triggerfunktion ist für sie nicht ausführbar", async () => {
    const [r] = await sql`select has_table_privilege('authenticated', 'public.founding_certs', 'INSERT') as i, has_table_privilege('authenticated', 'public.founding_certs', 'SELECT') as s,
      has_table_privilege('anon', 'public.founding_certs', 'INSERT') as ai, has_function_privilege('authenticated', 'public.seed_founding_cert()', 'EXECUTE') as f, has_table_privilege('service_role', 'public.founding_certs', 'INSERT') as srv`;
    expect(r).toEqual({ i: false, s: false, ai: false, f: false, srv: true });
  });

  it("der Entwurf lässt sich wiederholt einspielen, ohne etwas zu verändern", async () => {
    await cert(A, id(1), 100, 100);
    await sql.unsafe(ENTWURF);
    expect((await sql`select count(*)::int as n from public.founding_certs`)[0]!['n']).toBe(1);
    expect((await sql`select count(*)::int as n from pg_trigger where tgname = 'seeds_founding_cert' and not tgisinternal`)[0]!['n']).toBe(1);
  });
});
