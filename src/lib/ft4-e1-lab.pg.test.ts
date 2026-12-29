// FT4 E1, test map `lab` (docs/ft4-e1-lab.md): migration 0223 (the switch date of `lab`), its read-only check and its rollback, and the
// coupling of `lab` alone (as delivered until the public date, now through kopplung.testkit.ts) against throw-away PostgreSQL databases with the COMPLETE schema. BUILD_MAIL_TEST_PG=postgres://… ; own
// databases. Never point this at a shared or production database. No test depends on the date on which it runs.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";
import { economyWorldAt } from "@/game/economy-world";
import { residentTax } from "@/game/resident-tax";
import { inRealm, REALMS, type Realm } from "@/game/time";
import { gekoppelteKarten } from "@/game/versorgung/kopplung";
import { ersterTag, vollendeteTage } from "@/game/versorgung/versorgungstag";
import { REGEL } from "@/game/versorgung/versorgungszeilen";
import { clearPlanCaches, planDemandCfg } from "@/game/world";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: FT4 E1 lab tests must run");
const d = BASE ? describe : describe.skip;
const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null }));
vi.mock("@/game/versorgung/kopplung", async (echt) => (await import("./kopplung.testkit")).nurLab(await echt()));   // the uncoupled path
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));
const { loadEconomyInput, calculateTreasury, resetWeddingSwitchCache } = await import("./treasury.server");
const { hintergrundlauf } = await import("./fortschreibung.server");

const MIG = "0223_ft4_e1_lab_stichtag", VOR = "0222_apply_0221_ft4_e1_dorftag", WANN = "2027-01-05 00:00:00+00", T = Date.UTC(2027, 0, 5);
const skript = (n: string) => readFileSync(new globalThis.URL(`../../docs/sql/${n}.sql`, import.meta.url), "utf8"), M = migration(MIG), RUECK = skript("0223/ruecknahme");
const code = (t: string) => t.replace(/--.*$/gm, "");
const H = 3.6e6, TAG = 24 * H, iso = (t: number) => new Date(t).toISOString(), am = (t: number) => iso(t).replace("T", " ").replace(/\.\d+Z$/, "+00");
/** the same file with its one date moved */
const verlegt = (text: string, t: number) => { expect(code(text).split(WANN)).toHaveLength(2); return text.replaceAll(WANN, am(t)); };
const err = async (p: PromiseLike<unknown>) => { try { await p; return "kein Fehler"; } catch (e) { return (e as Error).message; } };
let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0xf43000 + ++n).toString(16).padStart(12, "0")}`;
type Z = Record<string, unknown>;
type V = { id: string; realm: Realm; created: number };
const village = async (q: postgres.Sql, realm: Realm, ageDays: number, buy = true): Promise<V> => {
  const v = { id: uid(), realm, created: Date.now() - ageDays * TAG - 5 * H }, owner = uid();
  await q.begin(async (tx) => { await tx`set local session_replication_role = replica`;
    await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${v.id}, ${owner}, 'Test', ${"Dorf " + n}, ${500 + (n % 12) * 20}, 260, ${realm}, ${iso(v.created)})`;
    if (buy) for (const [i, item] of ["fisher", "hunter", "granary", "herbs"].entries()) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${owner}, ${item}, 0, ${iso(v.created + (i + 1) * 8 * H)})`; });
  return v;
};

it("Dateien: eine Anweisung, ein Datum, dasselbe in Migration, Prüfung und Rücknahme; der Stichtag liegt im zulässigen Fenster", () => {
  const tags = journalTags(); expect(tags.indexOf(MIG)).toBeGreaterThan(tags.indexOf(VOR));
  for (const t of [M, RUECK]) { expect(code(t).match(/^DO \$/gm)).toHaveLength(1); expect(code(t)).not.toMatch(/\b(COMMIT|ROLLBACK|CASCADE|CONCURRENTLY|TRUNCATE|DROP|ALTER|INSERT|UPDATE|DELETE)\b|^BEGIN;/m); expect(t).not.toContain("statement-breakpoint"); }
  for (const t of [M, RUECK, skript("0223/zustand")]) expect([...code(t).matchAll(/timestamptz '([^']*)'/g)].map((x) => x[1])).toEqual([WANN]);
  const z = code(skript("0223/zustand")).trim(); expect(z).toMatch(/^BEGIN TRANSACTION READ ONLY;/); expect(z).toMatch(/ROLLBACK;$/);
  // decision Stephan 26.12.2026: 5 January 2027, 00:00 UTC; the migration refuses to run later than 48 hours before, i.e. after 3 January, 00:00 UTC
  expect(iso(T)).toBe("2027-01-05T00:00:00.000Z"); expect(code(M)).toContain("clock_timestamp() > ab - interval '48 hours'"); expect(iso(T - 48 * H)).toBe("2027-01-03T00:00:00.000Z");
  // decision Stephan 22.12.2026: 1 December to end of February or 1 June to 21 September
  expect(Date.parse(WANN.replace(" ", "T") + ":00")).toBe(T); const m = new Date(T).getUTCMonth() + 1, tag = new Date(T).getUTCDate();
  expect(m === 12 || m <= 2 || (m >= 6 && m <= 8) || (m === 9 && tag <= 21)).toBe(true);
});

d("Migration 0223 (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `ft4lab_${process.pid}_${Date.now()}`, notiz: string[] = []; let q: postgres.Sql;
  beforeAll(async () => { q = postgres(await buildFullSchema(BASE!, DB, VOR), { max: 1, onnotice: (m) => notiz.push(String(m["message"])) }); }, 300000);
  afterAll(async () => { await q?.end(); await dropDatabase(BASE!, DB); });
  const zustand = async () => ((await q.unsafe(skript("0223/zustand"))) as unknown as Z[][]).flat().find((r) => "zustand" in r)!;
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

  it("setzt genau den Stichtag von lab; jede öffentliche Karte bleibt NULL, sonst ändert sich nichts; ein zweiter Lauf tut nichts", async () => {
    const vor = await zustand(); expect(vor).toMatchObject({ zustand: "davor", ausfuehren: "service_role" });
    for (const r of [...REALMS, "lab"]) expect(await seit(r), r).toBeNull();
    const a = await alles(); await q.unsafe(M); const b = await alles();
    expect(a.filter((x) => !b.includes(x)).map((x) => x.split("(")[0])).toEqual(["versorgung_since"]); expect(b).toHaveLength(a.length);
    expect(+(await seit("lab"))!).toBe(T); for (const r of [...REALMS, "LAB", "lab-2", "", null]) expect(await seit(r), String(r)).toBeNull();
    expect(await zustand()).toMatchObject({ zustand: "danach", ausfuehren: "service_role", katalog: vor["katalog"] }); expect((await q`show search_path`)[0]!["search_path"]).toBe('"$user", public');
    // 0215 still recognises itself: its fingerprint leaves out the text of the switch on purpose
    expect(((await q.unsafe(skript("ft3-3-p1/zustand"))) as unknown as Z[][]).flat().find((r) => "zustand" in r)).toMatchObject({ zustand: "danach" });
    expect(await q`select r.rolname from pg_roles r where r.rolname in ('anon', 'authenticated') and has_function_privilege(r.oid, 'public.versorgung_since(text)', 'EXECUTE')`).toHaveLength(0);
    notiz.length = 0; await q.unsafe(M); expect(notiz.join()).toContain("bereits eingespielt"); expect(await alles()).toEqual(b);
    await q.unsafe(RUECK.replace(/clock_timestamp\(\) >= /, `timestamptz '${am(T - H)}' >= `)); expect(await zustand()).toMatchObject({ zustand: "davor", katalog: vor["katalog"] }); expect(await alles()).toEqual(a);
  }, 60000);

  it("bricht ohne Änderung ab: weniger als 48 Stunden mit Besitzer-Dörfern, anderer Schalter, fehlende 0221, gebuchte Tage", async () => {
    const a = await alles(), jetzt = Date.now();
    await probe(async () => {
      expect(await versuch(verlegt(M, jetzt - 5 * TAG))).toBe("kein Fehler");   // a database without owner villages (CI) may run late
      await besitzerdorf();
      expect(await versuch(verlegt(M, jetzt + 47 * H))).toMatch(/0223: weniger als 48 Stunden/); expect(await versuch(verlegt(M, jetzt - TAG))).toMatch(/0223: weniger als 48 Stunden/); expect(await versuch(verlegt(M, jetzt + 49 * H))).toBe("kein Fehler");
      const ferne = verlegt(M, jetzt + 30 * TAG);
      const nach = async (vorher: string) => { await q.unsafe("savepoint w"); await q.unsafe(vorher); const e = await versuch(ferne); await q.unsafe("rollback to savepoint w"); return e; };
      const schalter = (t: string) => `create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$${t}$$`;
      expect(await nach(schalter("SELECT CASE WHEN _realm = 'europe' THEN now() END"))).toMatch(/0223: versorgung_since steht unerwartet/);
      expect(await nach("drop function public.dorftag_book(uuid, jsonb, jsonb, bigint, integer)")).toMatch(/0223: zuzug_staende oder dorftag_book/);
      expect(await nach("grant execute on function public.zuzug_staende(text) to authenticated")).toMatch(/0223: zuzug_staende oder dorftag_book/);
      expect(await nach(`insert into public.versorgung_tage (seed_id, tag, art, bis, getreide, mehl, kaese, esser, gaeste, bedarf, ungedeckt, beleg, regel) select id, 0, 'start', now(), 0, 0, 0, 0, 0, 0, 0, '{}', 2 from public.seeds limit 1`)).toMatch(/0223: versorgung_tage ist nicht leer/);
      // rollback: only from exactly this state and only before the date
      expect(await versuch(RUECK)).toMatch(/Rücknahme 0223: versorgung_since steht nicht/);
      await q.unsafe(verlegt(M, jetzt + 49 * H)); expect(await versuch(verlegt(RUECK, jetzt + 49 * H))).toBe("kein Fehler");
    });
    await probe(async () => { await q.unsafe(verlegt(M, jetzt - TAG)); expect(await versuch(verlegt(RUECK, jetzt - TAG))).toMatch(/Rücknahme 0223: der Stichtag ist erreicht/); });
    expect(await alles()).toEqual(a);
  }, 60000);
});

d("Nur lab gekoppelt, öffentliche Karten wie zuvor (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `ft4labk_${process.pid}_${Date.now()}`, since = planDemandCfg.since; let sql: postgres.Sql, ops: string[] = [], lab: V, europa: V;
  const stichtag = (t: number | null) => sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT ${t === null ? "NULL::timestamptz" : `CASE WHEN _realm = 'lab' THEN timestamptz '${iso(t)}' END`} $$`);
  beforeAll(async () => {
    planDemandCfg.since = Date.now() - 200 * TAG; clearPlanCaches(); sql = postgres(await buildFullSchema(BASE!, DB), { max: 8, onnotice: () => {} }); pg.sql = sql;
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.tax_cutover (singleton, at) values (true, now() - interval '60 days') on conflict (singleton) do update set at = excluded.at`; });
    resetWeddingSwitchCache();
  }, 300000);
  afterAll(async () => { planDemandCfg.since = since; clearPlanCaches(); await sql?.end(); await dropDatabase(BASE!, DB); });
  beforeEach(async () => {
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; for (const t of ["versorgung_tage", "tax_receipts", "purchases", "seeds"]) await tx.unsafe(`delete from public.${t}`); });
    lab = await village(sql, "lab", 54); europa = await village(sql, "europe", 54); ops = []; pg.before = async (op) => { ops.push(`${op.kind} ${op.name}`); };
  });
  const steuer = async (v: V) => [...await sql`select day, population, households, income from public.tax_receipts where seed_id = ${v.id} order by day`].map((x) => ({ ...x }));
  const tage = (v: V) => vollendeteTage({ created_at: iso(v.created) }, Date.now());
  /** what an uncoupled village of the same world pays */
  const ungekoppelt = async (v: V) => { const alt = pg.before; pg.before = null; const { zulassungen: _z, gebuchtBis: _g, ...ein } = await loadEconomyInput(v.realm); pg.before = alt;
    return inRealm(v.realm, () => Array.from({ length: tage(v) }, (_, i) => { const t = v.created + (i + 1) * TAG, w = economyWorldAt(ein, t), r = residentTax(w.find((s) => s.id === v.id)!, w, t); return { day: i + 1, population: r.population, households: r.households, income: r.income }; })); };
  /** one sync books at most seven tax days: the client calls again until it is settled */
  const abgleich = async (v: V) => { let r = await calculateTreasury(v.id, v.realm); for (let i = 0; i < 9 && !r.settled; i++) r = await calculateTreasury(v.id, v.realm); return r; };
  const gebucht = async () => Number((await sql`select count(*) n from public.versorgung_tage`)[0]!["n"]);

  it("lab ohne Stichtag und mit künftigem Stichtag: dieselben Steuertage wie ungekoppelt, kein Versorgungstag; der Hintergrundlauf holt vor einem künftigen Stichtag nur Steuertage nach und bucht ohne Stichtag nichts", async () => {
    expect(gekoppelteKarten()).toEqual(["lab"]);
    for (const t of [null, Date.now() + 3 * TAG]) {
      await stichtag(t); await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`delete from public.tax_receipts`; });
      expect(await hintergrundlauf()).toMatchObject({ dran: 0, tage: 0, fehler: [] }); expect([...new Set(ops.filter((o) => /book/.test(o)))]).toEqual(t ? ["rpc tax_receipts_book"] : []);
      expect(await abgleich(lab)).toMatchObject({ settled: true, pending: false }); expect(await steuer(lab)).toEqual(await ungekoppelt(lab)); expect(await gebucht()).toBe(0);
      expect(ops.filter((o) => /dorftag_book|versorgung_book/.test(o))).toEqual([]); ops = [];
    }
  }, 60000);

  it("lab ab dem Stichtag: gekoppelte Tage mit Regelfassung 2; Europa fragt und bucht weder Zuzug noch Versorgung und zahlt wie bisher", async () => {
    const T0 = Date.now() - 4 * TAG; await stichtag(T0);
    for (let i = 0; i < 10; i++) { const r = await hintergrundlauf(); expect(r.fehler).toEqual([]); if (!r.offen && i) break; }
    const z = await sql`select t.tag, t.art, t.regel, s.realm from public.versorgung_tage t join public.seeds s on s.id = t.seed_id order by t.tag`, erster = ersterTag({ created_at: iso(lab.created) }, T0);
    expect(REGEL).toBe(2); expect(z.every((x) => x["realm"] === "lab" && x["regel"] === 2)).toBe(true); expect(z.map((x) => x["tag"])).toEqual(Array.from({ length: tage(lab) - erster + 2 }, (_, i) => erster - 1 + i));
    expect(await sql`select pruefung from public.versorgung_pruefung() where art = 'fehler' and anzahl > 0`).toHaveLength(0);
    ops = []; const r = await abgleich(europa); expect(r.settled).toBe(true); expect("fortschritt" in r).toBe(false); expect(await steuer(europa)).toEqual(await ungekoppelt(europa));
    expect(ops.filter((o) => /zuzug|dorftag|versorgung/.test(o))).toEqual(["rpc versorgung_since"]); expect(await gebucht()).toBe(z.length);
  }, 60000);

  it("Nachweispaket docs/sql/ft4-lab-nachweis: nur lesend; alles in Ordnung nach echten Läufen, jede Störung fällt genau in ihrer Zeile auf", async () => {
    const T0 = Math.floor((Date.now() - 4 * TAG) / 60000) * 60000, NACHWEIS = skript("ft4-lab-nachweis/01_dorftage"), WANN_KURZ = "2027-01-05 00:00";
    for (const t of [NACHWEIS, skript("ft4-lab-nachweis/02_zeitplan")]) { const c = t.replace(/--.*$/gm, "").trim(); expect(c).toMatch(/^BEGIN TRANSACTION READ ONLY;/); expect(c).toMatch(/ROLLBACK;$/); expect(c).not.toMatch(/\b(insert|update|delete|alter|drop|grant|create)\b/i); }
    expect(NACHWEIS.split(WANN_KURZ)).toHaveLength(2);
    // the same query, inside the transaction of a case that is undone
    const abfrage = NACHWEIS.replace(WANN_KURZ, new Date(T0).toISOString().slice(0, 16).replace("T", " ")).replace(/^BEGIN TRANSACTION READ ONLY;$/m, "").replace(/^SET LOCAL.*$/m, "").replace(/^ROLLBACK;$/m, "");
    const falsch = async (stoerung = "") => { let r: number[] = []; await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; if (stoerung) await tx.unsafe(stoerung);
      r = (await tx.unsafe(abfrage)).filter((x) => x["ok"] === false).map((x) => Number(x["nr"])); throw new Error("zurück"); }).catch((e: Error) => { if (e.message !== "zurück") throw e; }); return r; };
    await stichtag(T0); expect(await falsch()).toEqual([4, 5]);                       // nothing booked yet
    for (let i = 0; i < 10; i++) { const r = await hintergrundlauf(); expect(r.fehler).toEqual([]); if (!r.offen && i) break; }
    expect(await falsch()).toEqual([]);
    const letzter = `(select max(tag) from public.versorgung_tage)`;
    expect(await falsch(`delete from public.versorgung_tage where tag = ${letzter}`)).toEqual([4, 8]);
    expect(await falsch(`delete from public.tax_receipts where day = ${letzter} and seed_id = '${lab.id}'`)).toEqual([5, 8]);
    expect(await falsch(`update public.versorgung_tage set regel = 1 where tag = ${letzter}`)).toEqual([7]);
    expect(await falsch(`update public.tax_receipts set households = households + 1000 where day = ${letzter} and seed_id = '${lab.id}'`)).toEqual([10]);
    expect(await falsch(`update public.versorgung_tage set seed_id = '${europa.id}'`)).toEqual(expect.arrayContaining([3, 4, 8]));
  }, 60000);
});
