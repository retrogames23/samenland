// Test support (Paket B): a throw-away database with the COMPLETE schema — every migration of the drizzle journal, in
// journal order, files unchanged — so the real guards (purchase_guard, gift_guard, encounter_guard, twin_work_guard,
// building_move_guard), purchase_material, the resource and Gemeindebau booking and the A2/B wedding functions run
// together. Only the parts Supabase itself provides (roles, auth, storage, the realtime publication) are stand-ins.
// Never point this at a shared or production database: it creates and drops its own database.
import { readFileSync } from "node:fs";
import postgres from "postgres";

const DIR = new globalThis.URL("../../drizzle/migrations/", import.meta.url);
export const PLATFORM = `
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text, created_at timestamptz not null default now(),
  last_sign_in_at timestamptz, raw_user_meta_data jsonb default '{}'::jsonb);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create or replace function auth.role() returns text language sql stable as $$ select nullif(current_setting('test.role', true), '') $$;
grant usage on schema auth to anon, authenticated, service_role;
create schema if not exists storage;
create table if not exists storage.buckets (id text primary key, name text, public boolean default false);
create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
create or replace function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
alter table storage.objects enable row level security;
do $$ begin if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then create publication supabase_realtime; end if; end $$;
grant usage on schema public to anon, authenticated, service_role;
-- Supabase's default privileges for objects the postgres role creates in public (as on the hosted platform): every new
-- table, sequence and function is granted to anon, authenticated and service_role unless a migration revokes it.
-- (Functions additionally carry PostgreSQL's own EXECUTE for PUBLIC.) This makes the local rights match production.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

/** Tags of the journal in order. */
export function journalTags(): string[] {
  const j = JSON.parse(readFileSync(new globalThis.URL("meta/_journal.json", DIR), "utf8")) as { entries: { tag: string }[] };
  return j.entries.map((e) => e.tag);
}
export const migration = (tag: string) => readFileSync(new globalThis.URL(`${tag}.sql`, DIR), "utf8");

/** Test fixture: simulates the lab Ankauf start the live database had before 0182. Not a repair of 0182 (docs/offen-p6-neuaufbau.md). */
export const AS_LIVE_BEFORE_0182 = `DO $d$ BEGIN
  IF public.ankauf_since('lab') >= timestamptz '2026-12-03 00:00:00+00' THEN
    CREATE OR REPLACE FUNCTION public.ankauf_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public'
    AS $f$ SELECT CASE WHEN _realm = 'lab' THEN '2026-11-27 00:00:00+00'::timestamptz ELSE '2100-01-04 00:00:00+00'::timestamptz END $f$;
  END IF; END $d$;`;
/** Creates `name` from scratch and applies every journal migration (optionally only up to and including `upTo`). */
export async function buildFullSchema(adminUrl: string, name: string, upTo?: string): Promise<string> {
  const admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
  try {
    await admin.unsafe(`drop database if exists ${name} with (force)`);
    await admin.unsafe(`create database ${name}`);
  } finally { await admin.end(); }
  const u = new globalThis.URL(adminUrl); u.pathname = `/${name}`;
  const sql = postgres(u.toString(), { max: 1, onnotice: () => {} });
  try {
    await sql.unsafe(PLATFORM);
    for (const tag of journalTags()) {
      // TEST FIXTURE ONLY — NOT A FIX. The live database got its lab Ankauf start when 0151 ran in November 2026; a
      // database built today gets "tomorrow", and 0182 (public activation) then refuses to run. This line only SIMULATES
      // the historical live state so the tests can build a schema. A real new environment still cannot apply 0182:
      // that is an open technical point (docs/offen-p6-neuaufbau.md) and needs its own order. Migration files unchanged.
      if (tag === "0182_wirtschaft_oeffentlich") await sql.unsafe(AS_LIVE_BEFORE_0182);
      try { await sql.unsafe(migration(tag)); } catch (e) { throw new Error(`migration ${tag}: ${(e as Error).message}`); }
      if (tag === upTo) break;
    }
  } finally { await sql.end(); }
  return u.toString();
}
export async function dropDatabase(adminUrl: string, name: string) {
  const admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
  try { await admin.unsafe(`drop database if exists ${name} with (force)`); } finally { await admin.end(); }
}
