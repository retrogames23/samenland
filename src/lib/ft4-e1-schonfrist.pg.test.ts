// FT4 E1, 30 days of Schonfrist (docs/ft4-e1-schonfrist.md): migration 0225 with its check and rollback, and the rule on both sides – code
// and database – against throw-away PostgreSQL databases with the COMPLETE schema. BUILD_MAIL_TEST_PG=postgres://… ; own databases.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";
import { economyWorldAt } from "@/game/economy-world";
import { residentTax } from "@/game/resident-tax";
import { inRealm } from "@/game/time";
import { KOPPLUNG_TEST } from "@/game/versorgung/kopplung";
import { ANFANG_VERBRAUCHSTAGE, SCHONFRIST_TAGE, schonfristCfg, vollendeteTage } from "@/game/versorgung/versorgungstag";
import { clearPlanCaches, planDemandCfg } from "@/game/world";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: Schonfrist tests must run");
const d = BASE ? describe : describe.skip;
const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null }));
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));
const { loadEconomyInput, calculateTreasury, resetWeddingSwitchCache } = await import("./treasury.server");
const { hintergrundlauf, rechneDorftag } = await import("./fortschreibung.server");

const MIG = "0225_ft4_e1_schonfrist", VOR = "0224_apply_0223_ft4_e1_lab_stichtag", TAG = 864e5, iso = (t: number) => new Date(t).toISOString();
const skript = (n: string) => readFileSync(new globalThis.URL(`../../docs/sql/${n}.sql`, import.meta.url), "utf8"), M = migration(MIG), RUECK = skript("0225/ruecknahme");
const err = async (p: PromiseLike<unknown>) => { try { await p; return "kein Fehler"; } catch (e) { return (e as Error).message; } };
type Z = Record<string, unknown>;

it("eine Anweisung, nach 0224; Code und Datenbank nennen dieselbe Zahl", () => {
  const tags = journalTags(), code = (t: string) => t.replace(/--.*$/gm, ""); expect(tags.indexOf(MIG)).toBeGreaterThan(tags.indexOf(VOR));
  for (const t of [M, RUECK]) { expect(code(t).match(/^DO \$/gm)).toHaveLength(1); expect(t).not.toContain("statement-breakpoint"); expect(code(t)).not.toMatch(/\b(COMMIT|ROLLBACK|CASCADE|TRUNCATE|DROP|ALTER|INSERT|UPDATE|DELETE)\b/); }
  expect(SCHONFRIST_TAGE).toBe(30); expect(schonfristCfg.tage).toBe(30); expect(M).toContain(`greatest(${SCHONFRIST_TAGE}, floor(`);
});

d("Migration 0225 (vollständiges Schema bis 0224, echtes PostgreSQL)", () => {
  const DB = `schonfrist_${process.pid}_${Date.now()}`, notiz: string[] = []; let q: postgres.Sql;
  beforeAll(async () => { q = postgres(await buildFullSchema(BASE!, DB, VOR), { max: 1, onnotice: (m) => notiz.push(String(m["message"])) }); }, 300000);
  afterAll(async () => { await q?.end(); await dropDatabase(BASE!, DB); });
  const zustand = async () => ((await q.unsafe(skript("0225/zustand"))) as unknown as Z[][]).flat().find((r) => "zustand" in r)!;
  const probe = async (vorher: string, was: string) => { await q.unsafe("begin"); try { await q.unsafe(vorher); return await err(q.unsafe(was)); } finally { await q.unsafe("rollback"); } };

  it("ändert genau eine Funktion, behält Rechte; ein zweiter Lauf tut nichts; die Rücknahme stellt den alten Stand Zeichen für Zeichen her", async () => {
    const def = async () => (await q`select p.oid::text o, pg_get_functiondef(p.oid) d, p.proacl::text a from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' order by p.oid`).map((x) => ({ ...x }));
    const a = await def(), v = await zustand(); expect(v).toMatchObject({ zustand: "davor", ausfuehren: "service_role", frueh: "0" });
    await q.unsafe(M); const b = await def(), anders = b.filter((x, i) => JSON.stringify(x) !== JSON.stringify(a[i]));
    expect(b).toHaveLength(a.length); expect(anders).toHaveLength(1); expect(anders[0]!["d"]).toContain("FUNCTION public.versorgung_book("); expect(anders[0]!["a"]).toBe(a.find((x) => x["o"] === anders[0]!["o"])!["a"]);
    expect(await zustand()).toMatchObject({ zustand: "danach", ausfuehren: "service_role", frueh: "0", katalog: v["katalog"] }); expect((await q`show search_path`)[0]!["search_path"]).toBe('"$user", public');
    notiz.length = 0; await q.unsafe(M); expect(notiz.join()).toContain("0225: bereits eingespielt"); expect(await def()).toEqual(b);
    await q.unsafe(RUECK); expect(await def()).toEqual(a); expect(await zustand()).toMatchObject({ zustand: "davor", katalog: v["katalog"] });
  }, 60000);
  it("bricht ohne Änderung ab: abweichende Funktion, ein vor Tag 30 begonnenes Dorf; Rücknahme nicht mehr nach einem Beginn an Tag 30", async () => {
    const start = (tag: number) => `set local session_replication_role = replica; insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values ('00000000-0000-0000-0000-000000f45001', gen_random_uuid(), 'T', 'D', 400, 260, 'lab', now());
      insert into public.versorgung_tage (seed_id, tag, art, bis, getreide, mehl, kaese, esser, gaeste, bedarf, ungedeckt, beleg, regel) values ('00000000-0000-0000-0000-000000f45001', ${tag}, 'start', now(), 0, 0, 0, 0, 0, 0, 0, '{}', 2); set local session_replication_role = origin`;
    expect(await probe("create or replace function public.versorgung_book(_seed uuid, _rows jsonb, _world_rev bigint, _nach_tag integer) returns jsonb language sql as $$ select null::jsonb $$", M)).toMatch(/0225: versorgung_book fehlt oder weicht ab/);
    expect(await probe(start(29), M)).toMatch(/0225: ein Dorf hat seine Versorgung schon vor Tag 30 begonnen/); expect(await probe(start(58), M)).toBe("kein Fehler");
    await q.unsafe(M); expect(await probe(start(30), RUECK)).toMatch(/Rücknahme 0225: ein Dorf hat/); expect(await probe(start(58), RUECK)).toBe("kein Fehler");
  }, 60000);
});

d("Schonfrist im Betrieb (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `schonfristb_${process.pid}_${Date.now()}`, since = planDemandCfg.since, T = Date.now() - 6 * TAG; let sql: postgres.Sql; const dorf: Record<number, { id: string; created: number }> = {};
  beforeAll(async () => {
    planDemandCfg.since = Date.now() - 200 * TAG; clearPlanCaches(); KOPPLUNG_TEST.add("europe"); sql = postgres(await buildFullSchema(BASE!, DB), { max: 8, onnotice: () => {} }); pg.sql = sql;
    await sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT CASE WHEN _realm = 'europe' THEN timestamptz '${iso(T)}' END $$`);
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.tax_cutover (singleton, at) values (true, now() - interval '60 days') on conflict (singleton) do update set at = excluded.at`;
      // on the reference date 39, 27, 14 and not yet founded
      for (const [i, alter] of [45, 33, 20, 2].entries()) { const id = `00000000-0000-0000-0000-000000f4600${i}`, owner = `00000000-0000-0000-0000-000000f4700${i}`, created = Date.now() - alter * TAG - 5 * 3.6e6; dorf[alter] = { id, created };
        await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${owner}, 'Test', ${"Dorf " + i}, ${500 + i * 40}, 260, 'europe', ${iso(created)})`;
        for (const [k, item] of ["fisher", "hunter", "granary", "herbs"].entries()) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, ${item}, 0, ${iso(created + (k + 1) * 8 * 3.6e6)})`; } });
    resetWeddingSwitchCache();
  }, 300000);
  afterAll(async () => { KOPPLUNG_TEST.clear(); schonfristCfg.tage = SCHONFRIST_TAGE; planDemandCfg.since = since; clearPlanCaches(); await sql?.end(); await dropDatabase(BASE!, DB); });
  const zeilen = async (id: string) => (await sql`select tag, art, getreide::float8 getreide, esser, beleg from public.versorgung_tage where seed_id = ${id} order by tag`).map((x) => ({ ...x }) as Z);
  const steuer = async (id: string) => (await sql`select day, population, households, income from public.tax_receipts where seed_id = ${id} order by day`).map((x) => ({ ...x }));

  it("ein Dorf ab 30 Tagen beginnt am Stichtag, ein jüngeres an Tag 31, einmal und mit dem Vorrat für seine Größe dann; in der Schonfrist zahlt und wächst es wie ohne Versorgung", async () => {
    const { zulassungen: _z, gebuchtBis: _g, ...ein } = await loadEconomyInput("europe");
    for (let i = 0; i < 40; i++) { const r = await hintergrundlauf(); expect(r.fehler).toEqual([]); if (!r.offen) break; }
    for (const alter of [20, 2]) { let r = await calculateTreasury(dorf[alter]!.id, "europe"); for (let i = 0; i < 9 && !r.settled; i++) r = await calculateTreasury(dorf[alter]!.id, "europe"); expect(r.settled).toBe(true); }
    for (const [alter, erster] of [[45, 40], [33, 31]] as const) {
      const v = dorf[alter]!, z = await zeilen(v.id), monat = new Date(Math.max(T, v.created + 30 * TAG)).getUTCMonth(); expect(vollendeteTage({ created_at: iso(v.created) }, Date.now())).toBe(alter);
      expect(z.map((x) => [x["tag"], x["art"]])).toEqual([[erster - 1, "start"], ...Array.from({ length: alter - erster + 1 }, (_, i) => [erster + i, "tag"])]);
      expect(z[0]!["beleg"]).toMatchObject({ monat: monat + 1, tage: ANFANG_VERBRAUCHSTAGE[monat] }); expect(z[0]!["getreide"]).toBe(ANFANG_VERBRAUCHSTAGE[monat]! * Number(z[0]!["esser"]) * 200); expect((await steuer(v.id)).map((x) => x["day"])).toEqual(Array.from({ length: alter }, (_, i) => i + 1));
    }
    expect(Number((await zeilen(dorf[33]!.id))[0]!["esser"])).toBeGreaterThan(40);
    for (const alter of [20, 2]) { const v = dorf[alter]!; expect(await zeilen(v.id)).toEqual([]);
      expect(await steuer(v.id)).toEqual(inRealm("europe", () => Array.from({ length: alter }, (_, i) => { const t = v.created + (i + 1) * TAG, w = economyWorldAt(ein, t), r = residentTax(w.find((s) => s.id === v.id)!, w, t); return { day: i + 1, population: r.population, households: r.households, income: r.income }; }))); }
    expect(await sql`select pruefung from public.versorgung_pruefung() where (art = 'fehler' or pruefung = 'einwohner_wie_steuer') and anzahl > 0`).toHaveLength(0); expect((await hintergrundlauf()).dran).toBe(0);
  }, 120000);

  it("die Datenbank lehnt einen früheren Beginn ab, auch wenn ein alter Server ihn rechnet, und schreibt nichts", async () => {
    const v = dorf[20]!, input = await loadEconomyInput("europe"), vorher = await steuer(v.id); schonfristCfg.tage = 0;
    const t = inRealm("europe", () => rechneDorftag({ id: v.id, input, stichtag: T, jetzt: Date.now(), nach: null }))!; schonfristCfg.tage = SCHONFRIST_TAGE; expect(t.zeilen[0]).toMatchObject({ art: "start", tag: 14 });
    const rev = Number((await sql`select coalesce((select rev from public.village_world_rev where seed_id = ${v.id}), 0)::float8 r`)[0]!["r"]);
    expect(await err(sql.unsafe("select public.dorftag_book($1, $2::text::jsonb, $3::text::jsonb, $4, null)", [v.id, JSON.stringify(t.zeilen), JSON.stringify(t.steuer), rev] as never[]))).toMatch(/Anfangsbestand am Tag 14 statt 30/);
    expect(await zeilen(v.id)).toEqual([]); expect(await steuer(v.id)).toEqual(vorher);
  }, 60000);
});
