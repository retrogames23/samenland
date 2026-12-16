// Runs the real realm_full_guard migration against a throw-away PostgreSQL (BUILD_MAIL_TEST_PG=postgres://...).
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const URL = process.env["BUILD_MAIL_TEST_PG"];
if (!URL && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: realm guard DB tests must run");
const d = URL ? describe : describe.skip;
const file = (f: string) => readFileSync(new globalThis.URL(`../../drizzle/migrations/${f}`, import.meta.url), "utf8");
// the state in force before Europa V (0135 island + 0136 guard), then the two prepared migrations
const BEFORE = [file("0135_europa_iv_island.sql"), file("0136_europa_iv_realm_guard.sql")];
const ISLAND = file("0202_europa_v_island.sql"), GUARD = file("0203_europa_v_realm_guard.sql");

const VICTORIA = "00000000-0000-0000-0000-0000000000a1";
const JOHANNA = "00000000-0000-0000-0000-0000000000a2";
const UNVERIFIED = "00000000-0000-0000-0000-0000000000a3";
const STRANGER = "00000000-0000-0000-0000-0000000000a4";
const ADMIN = "00000000-0000-0000-0000-0000000000a5";

d("realm_full_guard (real PostgreSQL)", () => {
  const sql = postgres(URL!, { max: 1, onnotice: () => {} });
  const found = (uid: string, realm: string) =>
    sql.begin(async (tx) => {
      await tx`select set_config('test.uid', ${uid}, true)`;
      await tx`insert into public.seeds (realm, user_id) values (${realm}, ${uid})`;
      throw new Error("rollback");
    }).catch((e: Error & { code?: string }) => (e.message === "rollback" ? "ok" : e.message));
  const fill = (realm: string, n: number) => sql`insert into public.seeds (realm, user_id) select ${realm}, gen_random_uuid() from generate_series(1, ${n})`;

  beforeAll(async () => {
    await sql.unsafe(`
      drop schema if exists auth cascade; create schema auth;
      create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
      create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
      drop table if exists public.seeds cascade; drop table if exists public.user_roles cascade;
      create table public.seeds (id uuid primary key default gen_random_uuid(), realm text not null, user_id uuid, constraint seeds_realm_check check (realm <> ''));
      drop table if exists public.wonder_sites cascade; drop table if exists public.wonder_sites_away cascade;
      create table public.wonder_sites (key text primary key, kind text not null, x int not null, y int not null);
      create table public.user_roles (user_id uuid, role text);
      create or replace function public.has_role(_u uuid, _r text) returns boolean language sql stable as $$ select exists (select 1 from public.user_roles where user_id = _u and role = _r) $$;`);
    for (const m of BEFORE) await sql.unsafe(m);
    await sql.unsafe(`create trigger seeds_realm_full before insert on public.seeds for each row execute function public.realm_full_guard();`);
    await sql.unsafe(ISLAND); await sql.unsafe(GUARD);
    await sql`insert into auth.users values
      (${VICTORIA}, 'Victoria.Halper@gmail.com', now()), (${JOHANNA}, 'johanna.mellentin@gmail.com', now()),
      (${UNVERIFIED}, 'victoria.halper@gmail.com', null), (${STRANGER}, 'someone@example.com', now()), (${ADMIN}, 'admin@example.com', now())`;
    await sql`insert into public.user_roles values (${ADMIN}, 'admin')`;
  });
  beforeEach(async () => {
    await sql`alter table public.seeds disable trigger seeds_realm_full`;
    await sql`truncate public.seeds`;
    await fill("europe", 92); await fill("europe-2", 60); await fill("europe-3", 60); await fill("europe-4", 60); await fill("europe-5", 60);
    await sql`alter table public.seeds enable trigger seeds_realm_full`;
  });
  afterAll(async () => { await sql.end(); });

  it("both verified exception accounts may found on the full Europa I", async () => {
    expect(await found(VICTORIA, "europe")).toBe("ok");
    expect(await found(JOHANNA, "europe")).toBe("ok");
  });
  it("an unverified account with the same e-mail gets no exception", async () => {
    expect(await found(UNVERIFIED, "europe")).toBe("realm_full");
  });
  it("other accounts are refused, whatever the client claims", async () => {
    expect(await found(STRANGER, "europe")).toBe("realm_full");
    expect(await found("00000000-0000-0000-0000-0000000000ff", "europe")).toBe("realm_full");
  });
  it("the exception applies only to Europa I", async () => {
    expect(await found(VICTORIA, "europe-2")).toBe("realm_full");
  });
  it("admins stay exempt everywhere", async () => {
    expect(await found(ADMIN, "europe")).toBe("ok");
    expect(await found(ADMIN, "europe-2")).toBe("ok");
  });
  it("chained maps refuse from 60, the last map stays open", async () => {
    expect(await found(STRANGER, "europe-3")).toBe("realm_full"); // Europa III now leads on to Europa IV
    expect(await found(STRANGER, "europe-4")).toBe("realm_full"); // Europa IV now leads on to Europa V
    expect(await found(STRANGER, "europe-5")).toBe("ok"); // terminal map not guarded
    await sql`alter table public.seeds disable trigger seeds_realm_full`;
    await sql`delete from public.seeds where realm = 'europe-2' and ctid in (select ctid from public.seeds where realm = 'europe-2' limit 1)`;
    await sql`alter table public.seeds enable trigger seeds_realm_full`;
    expect(await found(STRANGER, "europe-2")).toBe("ok"); // 59 → room
    await fill("asia", 0);
    expect(await found(STRANGER, "asia")).toBe("ok");
  });

  // ---- the two prepared migrations themselves (0202, 0203) ----
  const state = async () => ({
    check: (await sql`select pg_get_constraintdef(oid) d from pg_constraint where conname = 'seeds_realm_check'`)[0]!["d"] as string,
    guard: (await sql`select pg_get_functiondef('public.realm_full_guard()'::regprocedure) d`)[0]!["d"] as string,
    wonders: Number((await sql`select count(*) n from public.wonder_sites`)[0]!["n"]),
    sec: (await sql`select prosecdef s from pg_proc where oid = 'public.realm_full_guard()'::regprocedure`)[0]!["s"] as boolean,
  });
  const fails = (q: string) => sql.unsafe(q).then(() => "ok", (e: Error) => e.message);
  it("each migration file is exactly one statement and opens no transaction of its own", () => {
    for (const m of [ISLAND, GUARD]) {
      const body = m.split("\n").filter((l) => !l.startsWith("--")).join("\n").trim();
      expect(body.startsWith("DO $do$")).toBe(true); expect(body.endsWith("END $do$;")).toBe(true);
      expect(body.match(/\$do\$/g)).toHaveLength(2);
      expect(/^\s*(BEGIN|COMMIT|ROLLBACK)\s*;/im.test(body)).toBe(false);
    }
  });
  it("0202 allows europe-5 and nothing unknown, and registers Wagrien's wonders next to Weserau's", async () => {
    await sql`alter table public.seeds disable trigger seeds_realm_full`;
    expect(await fails(`insert into public.seeds (realm) values ('europe-5')`)).toBe("ok");
    expect(await fails(`insert into public.seeds (realm) values ('europe-6')`)).toMatch(/seeds_realm_check/);
    await sql`alter table public.seeds enable trigger seeds_realm_full`;
    const keys = [...ISLAND.matchAll(/'(\w+:\d+:\d+)'/g)].map((m) => m[1]!);
    expect(keys.length).toBeGreaterThan(60);
    expect(Number((await sql`select count(*) n from public.wonder_sites where key = any(${keys})`)[0]!["n"])).toBe(keys.length);
    expect((await sql`select kind, x, y from public.wonder_sites where key = ${keys[0]!}`)[0]).toEqual({ kind: keys[0]!.split(":")[0], x: Number(keys[0]!.split(":")[1]), y: Number(keys[0]!.split(":")[2]) });
  });
  it("0203 changes exactly the list of guarded maps in the 0136 function, nothing else", async () => {
    const now = await state();
    await sql.unsafe(BEFORE[1]!); const old = (await state()).guard;
    await sql.unsafe(GUARD);
    expect((await state()).guard).toBe(now.guard);
    expect(now.guard).toBe(old.replace("'europe-3','us-west'", "'europe-3','europe-4','us-west'"));
    expect(now.guard).not.toBe(old); expect(now.sec).toBe(true);
  });
  it("running both a second time changes nothing", async () => {
    const a = await state();
    await sql.unsafe(ISLAND); await sql.unsafe(GUARD); await sql.unsafe(GUARD); await sql.unsafe(ISLAND);
    expect(await state()).toEqual(a);
  });
  it("0202 stops without any change when the allowed maps are not the expected list", async () => {
    await sql`truncate public.seeds`; // the europe-5 fixture rows would not fit the older lists
    await sql.unsafe(`alter table public.seeds drop constraint seeds_realm_check; alter table public.seeds add constraint seeds_realm_check check (realm in ('europe','lab','mars'))`);
    await sql`delete from public.wonder_sites`;
    const a = await state();
    expect(await fails(ISLAND)).toMatch(/0202: seeds_realm_check erlaubt .*nichts geändert/);
    expect(await state()).toEqual(a); expect(a.wonders).toBe(0);
    await sql.unsafe(`alter table public.seeds drop constraint seeds_realm_check; alter table public.seeds add constraint seeds_realm_check check (realm <> '')`);
    for (const m of [BEFORE[0]!, ISLAND]) await sql.unsafe(m);
  });
  it("0202 stops when the table of wonders is missing, and takes the new list back with it", async () => {
    await sql`truncate public.seeds`; // the europe-5 fixture rows would not fit the older lists
    await sql.unsafe(BEFORE[0]!); // back to the 0135 list
    await sql`alter table public.wonder_sites rename to wonder_sites_away`;
    const chk = async () => (await sql`select pg_get_constraintdef(oid) d from pg_constraint where conname = 'seeds_realm_check'`)[0]!["d"] as string;
    const check = await chk();
    expect(check).not.toContain("europe-5");
    expect(await fails(ISLAND)).toMatch(/0202: Tabelle wonder_sites fehlt/);
    expect(await chk()).toBe(check);
    await sql`alter table public.wonder_sites_away rename to wonder_sites`;
    await sql.unsafe(ISLAND);
    expect((await state()).check).toContain("europe-5");
  });
  it("0203 stops without any change when the guard is not the 0136 text", async () => {
    await sql.unsafe(BEFORE[1]!.replace("'europe','europe-2','europe-3','us-west'", "'europe','europe-2','us-west'"));
    const a = await state();
    expect(await fails(GUARD)).toMatch(/0203: realm_full_guard hat nicht den Text aus 0136.*nichts geändert/);
    expect(await state()).toEqual(a);
    await sql`alter table public.seeds disable trigger seeds_realm_full`; // a missing trigger stops it as well
    await sql.unsafe(BEFORE[1]!);
    await sql`drop trigger seeds_realm_full on public.seeds`;
    expect(await fails(GUARD)).toMatch(/0203: Trigger seeds_realm_full fehlt/);
    await sql.unsafe(`create trigger seeds_realm_full before insert on public.seeds for each row execute function public.realm_full_guard();`);
    await sql.unsafe(GUARD);
    expect((await state()).guard).toContain("'europe-3','europe-4','us-west'");
  });
});
