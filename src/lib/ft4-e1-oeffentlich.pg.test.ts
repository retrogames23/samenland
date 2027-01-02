// FT4 E1, public maps (docs/ft4-e1-oeffentlich.md): migration 0227 (the switch date of the eleven public maps), its read-only check, its
// rollback, and the delivered coupling, against throw-away PostgreSQL databases with the COMPLETE schema. BUILD_MAIL_TEST_PG=postgres://… ;
// own databases. Never point this at a shared or production database. No test depends on the date on which it runs.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase, journalTags } from "./full-schema.testkit";
import { imJournal, mitVersorgungslauf, STICHTAG, versorgungsSql } from "./versorgung-lauf.testkit";
import { REALMS, type Realm } from "@/game/time";
import { gekoppelteKarten, OEFFENTLICH_AB } from "@/game/versorgung/kopplung";
import { ersterTag, vollendeteTage } from "@/game/versorgung/versorgungstag";
import { REGEL } from "@/game/versorgung/versorgungszeilen";
import { clearPlanCaches, planDemandCfg } from "@/game/world";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: FT4 E1 public tests must run");
const d = BASE ? describe : describe.skip;
const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null }));
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));
const { calculateTreasury, resetWeddingSwitchCache } = await import("./treasury.server");
(await import("@/game/versorgung/kopplungsstart")).KOPPLUNGSSTART_TEST.alteRegel = true;   // hier rechnet eine öffentliche Karte nach Regelfassung 2
const { hintergrundlauf } = await import("./fortschreibung.server");

const VOR = "0226_apply_0225_ft4_e1_schonfrist", WANN = "2027-01-09 00:00:00+00", LAB = "2027-01-05 00:00:00+00", T = Date.UTC(2027, 0, 9);
const skript = (n: string) => readFileSync(new globalThis.URL(`../../docs/sql/${n}.sql`, import.meta.url), "utf8"), M = versorgungsSql(STICHTAG), RUECK = skript("0227/ruecknahme");
const code = (t: string) => t.replace(/--.*$/gm, "");
const H = 3.6e6, TAG = 24 * H, iso = (t: number) => new Date(t).toISOString(), am = (t: number) => iso(t).replace("T", " ").replace(/\.\d+Z$/, "+00");
/** the same file with its one date moved */
const verlegt = (text: string, t: number) => { expect(code(text).split(WANN)).toHaveLength(2); return text.replaceAll(WANN, am(t)); };
const err = async (p: PromiseLike<unknown>) => { try { await p; return "kein Fehler"; } catch (e) { return (e as Error).message; } };
let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0xf47000 + ++n).toString(16).padStart(12, "0")}`;
type Z = Record<string, unknown>;
type V = { id: string; realm: Realm; created: number };
const village = async (q: postgres.Sql, realm: Realm, ageDays: number, buy = true): Promise<V> => {
  const v = { id: uid(), realm, created: Date.now() - ageDays * TAG - 5 * H }, owner = uid();
  await q.begin(async (tx) => { await tx`set local session_replication_role = replica`;
    await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${v.id}, ${owner}, 'Test', ${"Dorf " + n}, ${500 + (n % 12) * 20}, 260, ${realm}, ${iso(v.created)})`;
    if (buy) for (const [i, item] of ["fisher", "hunter", "granary", "herbs"].entries()) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${owner}, ${item}, 0, ${iso(v.created + (i + 1) * 8 * H)})`; });
  return v;
};

it("Dateien: eine Anweisung, dasselbe Datum in Migration, Prüfung, Rücknahme und Code; der Stichtag liegt im zulässigen Fenster", () => {
  const tags = journalTags(), ein = imJournal(STICHTAG); if (ein) expect(tags.indexOf(ein)).toBeGreaterThan(tags.indexOf(VOR));
  for (const t of [M, RUECK]) { expect(code(t).match(/^DO \$/gm)).toHaveLength(1); expect(code(t)).not.toMatch(/\b(COMMIT|ROLLBACK|CASCADE|CONCURRENTLY|TRUNCATE|DROP|ALTER|INSERT|UPDATE|DELETE)\b|^BEGIN;/m); expect(t).not.toContain("statement-breakpoint"); }
  for (const t of [M, RUECK, skript("0227/zustand")]) expect([...code(t).matchAll(/timestamptz '([^']*)'/g)].map((x) => x[1]).sort()).toEqual([LAB, LAB, WANN]);
  const z = code(skript("0227/zustand")).trim(); expect(z).toMatch(/^BEGIN TRANSACTION READ ONLY;/); expect(z).toMatch(/ROLLBACK;$/);
  // planning goal Stephan 27.12.2026: 9 January 2027, 00:00 UTC; the migration refuses to run after 7 January, 00:00 UTC
  expect([OEFFENTLICH_AB, Date.parse(WANN.replace(" ", "T") + ":00")]).toEqual([T, T]); expect(code(M)).toContain("clock_timestamp() > ab - interval '48 hours'"); expect(iso(T - 48 * H)).toBe("2027-01-07T00:00:00.000Z");
  // decision Stephan 22.12.2026: 1 December to end of February or 1 June to 21 September
  const m = new Date(T).getUTCMonth() + 1, tag = new Date(T).getUTCDate(); expect(m === 12 || m <= 2 || (m >= 6 && m <= 8) || (m === 9 && tag <= 21)).toBe(true);
  // every public map of the game, in the code and in the migration
  expect([...gekoppelteKarten()].sort()).toEqual([...REALMS, "lab"].sort());
  expect([...code(M).match(/ARRAY\[('us-west'[^\]]*)\]/)![1]!.matchAll(/'([^']+)'/g)].map((x) => x[1]).sort()).toEqual([...REALMS].sort());
});

d("Migration 0227 (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `ft4oeff_${process.pid}_${Date.now()}`, notiz: string[] = []; let q: postgres.Sql;
  beforeAll(async () => { q = postgres(await buildFullSchema(BASE!, DB, VOR), { max: 1, onnotice: (m) => notiz.push(String(m["message"])) }); }, 300000);
  afterAll(async () => { await q?.end(); await dropDatabase(BASE!, DB); });
  const zustand = async () => ((await q.unsafe(skript("0227/zustand"))) as unknown as Z[][]).flat().find((r) => "zustand" in r)!;
  const alles = async () => {
    const t = (await q`select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' order by 1`).map((x) => x["relname"] as string), z: string[] = [];
    for (const x of t) z.push(`${x} ${(await q.unsafe(`select count(*) || ' ' || coalesce(md5(string_agg(t::text, '|' order by t::text)), '') z from public."${x}" t`))[0]!["z"]}`);
    return [...z, ...(await q`select p.oid::regprocedure || ' ' || md5(pg_get_functiondef(p.oid)) || p.proowner || coalesce(p.proacl::text, '') z from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' order by 1`).map((x) => x["z"] as string)];
  };
  const seit = async (r: string | null) => (await q`select public.versorgung_since(${r}) t`)[0]!["t"] as Date | null;
  /** each case runs in a transaction that is undone */
  const probe = async (f: () => Promise<void>) => { await q.unsafe("begin"); try { await f(); } finally { await q.unsafe("rollback"); } };
  const versuch = async (text: string) => { await q.unsafe("savepoint v"); const e = await err(q.unsafe(text)); await q.unsafe("rollback to savepoint v"); return e; };
  const besitzerdorf = () => q.unsafe("set local session_replication_role = replica; insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (gen_random_uuid(), gen_random_uuid(), 'Test', 'Dorf', 400, 260, 'europe', now() - interval '9 days'); set local session_replication_role = origin");

  const labtag = (karte: string) => `set local session_replication_role = replica; insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values ('00000000-0000-0000-0000-0000000f47ff', gen_random_uuid(), 'Test', 'Dorf', 440, 260, '${karte}', now() - interval '90 days');
    insert into public.versorgung_tage (seed_id, tag, art, bis, getreide, mehl, kaese, esser, gaeste, bedarf, ungedeckt, beleg, regel) values ('00000000-0000-0000-0000-0000000f47ff', 80, 'start', now(), 0, 0, 0, 0, 0, 0, 0, '{}', 2); set local session_replication_role = origin`;

  it("setzt den Stichtag auf jeder öffentlichen Karte, lab behält seinen, sonst ändert sich nichts; ein zweiter Lauf tut nichts; Rücknahme auf den Stand davor", async () => {
    const vor = await zustand(), labVor = Date.UTC(2027, 0, 5); expect(vor).toMatchObject({ zustand: "davor", ausfuehren: "service_role", schonfrist_0225: true });
    for (const r of REALMS) expect(await seit(r), r).toBeNull(); expect(+(await seit("lab"))!).toBe(labVor);
    const a = await alles(); await q.unsafe(M); const b = await alles();
    expect(a.filter((x) => !b.includes(x)).map((x) => x.split("(")[0])).toEqual(["versorgung_since"]); expect(b).toHaveLength(a.length);
    for (const r of REALMS) expect(+(await seit(r))!, r).toBe(T); expect(+(await seit("lab"))!).toBe(labVor); for (const r of ["LAB", "lab-2", "europe-6", "", null]) expect(await seit(r), String(r)).toBeNull();
    expect(await zustand()).toMatchObject({ zustand: "danach", ausfuehren: "service_role", katalog: vor["katalog"] }); expect((await q`show search_path`)[0]!["search_path"]).toBe('"$user", public');
    expect(await q`select r.rolname from pg_roles r where r.rolname in ('anon', 'authenticated') and has_function_privilege(r.oid, 'public.versorgung_since(text)', 'EXECUTE')`).toHaveLength(0);
    notiz.length = 0; await q.unsafe(M); expect(notiz.join()).toContain("bereits eingespielt"); expect(await alles()).toEqual(b);
    await q.unsafe(RUECK.replace(/clock_timestamp\(\) >= /, `timestamptz '${am(T - H)}' >= `)); expect(await zustand()).toMatchObject({ zustand: "davor", katalog: vor["katalog"] }); expect(await alles()).toEqual(a);
  }, 60000);

  it("gebuchte Tage in lab stören nicht; bricht ohne Änderung ab: öffentliches Dorf mit Versorgungstag, weniger als 48 Stunden, anderer Schalter, fehlende 0221 oder 0225", async () => {
    const a = await alles(), jetzt = Date.now();
    await probe(async () => {
      expect(await versuch(verlegt(M, jetzt - 5 * TAG))).toBe("kein Fehler");   // a database without owner villages (CI) may run late
      await besitzerdorf();
      expect(await versuch(verlegt(M, jetzt + 47 * H))).toMatch(/0227: weniger als 48 Stunden/); expect(await versuch(verlegt(M, jetzt - TAG))).toMatch(/0227: weniger als 48 Stunden/); expect(await versuch(verlegt(M, jetzt + 49 * H))).toBe("kein Fehler");
      const ferne = verlegt(M, jetzt + 30 * TAG);
      const nach = async (vorher: string, was = ferne) => { await q.unsafe("savepoint w"); await q.unsafe(vorher); const e = await versuch(was); await q.unsafe("rollback to savepoint w"); return e; };
      const schalter = (t: string) => `create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$${t}$$`;
      expect(await nach(labtag("lab"))).toBe("kein Fehler"); expect(await nach(labtag("europe"))).toMatch(/0227: ein öffentliches Dorf hat schon/);
      expect(await nach(schalter("SELECT NULL::timestamptz"))).toMatch(/0227: versorgung_since steht unerwartet/);
      expect(await nach("drop function public.dorftag_book(uuid, jsonb, jsonb, bigint, integer)")).toMatch(/0227: zuzug_staende oder dorftag_book/);
      expect(await nach("create or replace function public.versorgung_book(_seed uuid, _rows jsonb, _world_rev bigint, _nach_tag integer) returns jsonb language plpgsql security definer set search_path to 'public' as $$ begin return null; end $$")).toMatch(/0227: versorgung_book ist nicht die Fassung aus 0225/);
      // rollback: only from exactly this state, only before the date, never once a public village has begun
      expect(await versuch(RUECK)).toMatch(/Rücknahme 0227: versorgung_since steht nicht/);
      const zurueck = verlegt(RUECK, jetzt + 49 * H); await q.unsafe(verlegt(M, jetzt + 49 * H)); expect(await versuch(zurueck)).toBe("kein Fehler");
      expect(await nach(labtag("lab"), zurueck)).toBe("kein Fehler"); expect(await nach(labtag("asia"), zurueck)).toMatch(/Rücknahme 0227: ein öffentliches Dorf/);
    });
    await probe(async () => { await q.unsafe(verlegt(M, jetzt - TAG)); expect(await versuch(verlegt(RUECK, jetzt - TAG))).toMatch(/Rücknahme 0227: der Stichtag ist erreicht/); });
    expect(await alles()).toEqual(a);
  }, 60000);
});

d("Alle öffentlichen Karten über den Stichtag (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `ft4oeffk_${process.pid}_${Date.now()}`, since = planDemandCfg.since; let sql: postgres.Sql;
  const setze = (t: number) => sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT timestamptz '${iso(t)}' $$`);
  beforeAll(async () => {
    planDemandCfg.since = Date.now() - 200 * TAG; clearPlanCaches(); sql = postgres(await mitVersorgungslauf(await buildFullSchema(BASE!, DB)), { max: 8, onnotice: () => {} }); pg.sql = sql; pg.before = null;
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.tax_cutover (singleton, at) values (true, now() - interval '60 days') on conflict (singleton) do update set at = excluded.at`; });
    resetWeddingSwitchCache();
  }, 300000);
  afterAll(async () => { planDemandCfg.since = since; clearPlanCaches(); await sql?.end(); await dropDatabase(BASE!, DB); });

  it("vor dem Stichtag nur Steuer, danach lückenlos Versorgung und Steuer auf jeder Karte; ein Dorf in der Schonfrist bleibt draußen; der Besuch bucht nichts doppelt", async () => {
    const dorf: V[] = []; for (const r of [...REALMS, "lab"] as Realm[]) dorf.push(await village(sql, r, 40)); const jung = await village(sql, "europe", 5);
    const lauf = async (fertig: (r: Awaited<ReturnType<typeof hintergrundlauf>>) => boolean) => { for (let i = 0; i < 60; i++) { const r = await hintergrundlauf(); expect(r.fehler).toEqual([]); if (fertig(r)) return r; } throw new Error("nicht fertig geworden"); };
    const alle = [...dorf, jung], tage = (v: V) => vollendeteTage({ created_at: iso(v.created) }, Date.now());
    const steuer = async (v: V) => (await sql`select day from public.tax_receipts where seed_id = ${v.id} order by day`).map((x) => x["day"] as number), bis = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
    await setze(Date.now() + 2 * TAG); await lauf((r) => r.rueckstand === 0 && r.doerfer === 0);
    expect((await sql`select 1 from public.versorgung_tage`)).toHaveLength(0); for (const v of alle) expect(await steuer(v), v.realm).toEqual(bis(tage(v)));
    // the date passes: the days since then are booked again, coupled
    const T0 = Date.now() - 2 * TAG; await setze(T0);
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; for (const v of dorf) await tx`delete from public.tax_receipts where seed_id = ${v.id} and day >= ${ersterTag({ created_at: iso(v.created) }, T0)}`; });
    await lauf((r) => r.dran === 0);
    for (const v of dorf) { const e = ersterTag({ created_at: iso(v.created) }, T0), z = (await sql`select tag from public.versorgung_tage where seed_id = ${v.id} order by tag`).map((x) => x["tag"]);
      expect(z, v.realm).toEqual(Array.from({ length: tage(v) - e + 2 }, (_, i) => e - 1 + i)); expect(await steuer(v), v.realm).toEqual(bis(tage(v))); }
    expect(await sql`select 1 from public.versorgung_tage where seed_id = ${jung.id}`).toHaveLength(0);
    expect(await sql`select pruefung from public.versorgung_pruefung() where art = 'fehler' and anzahl > 0`).toHaveLength(0); expect(await sql`select pruefung from public.economy_integrity_check() where fehler > 0`).toHaveLength(0);
    const n = (await sql`select (select count(*) from public.tax_receipts) || '/' || (select count(*) from public.versorgung_tage) z`)[0]!["z"];
    for (const v of alle) expect(await calculateTreasury(v.id, v.realm), v.realm).toMatchObject({ settled: true, pending: false });
    expect((await sql`select (select count(*) from public.tax_receipts) || '/' || (select count(*) from public.versorgung_tage) z`)[0]!["z"]).toBe(n);
  }, 240000);
});
