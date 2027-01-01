// FT4 E1, 45 days of Schonfrist (docs/ft4-e1-schonfrist.md): migrations 0225 (30 days) and 0228 (45 days) with their checks and rollbacks, and the rule on both sides – code
// and database – against throw-away PostgreSQL databases with the COMPLETE schema. BUILD_MAIL_TEST_PG=postgres://… ; own databases.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";
import { FRIST_45, imJournal, mitVersorgungslauf, STICHTAG, versorgungsSql } from "./versorgung-lauf.testkit";
import { economyWorldAt } from "@/game/economy-world";
import { residentTax } from "@/game/resident-tax";
import { inRealm } from "@/game/time";
import { KOPPLUNG_TEST } from "@/game/versorgung/kopplung";
import { ANFANG_VERBRAUCHSTAGE, ersterTag, SCHONFRIST_GRENZTAG, SCHONFRIST_TAGE, schonfristCfg, vollendeteTage } from "@/game/versorgung/versorgungstag";
import { clearPlanCaches, planDemandCfg } from "@/game/world";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: Schonfrist tests must run");
const d = BASE ? describe : describe.skip;
const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null }));
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));
const { loadEconomyInput, calculateTreasury, resetWeddingSwitchCache } = await import("./treasury.server");
(await import("@/game/versorgung/kopplungsstart")).KOPPLUNGSSTART_TEST.alteRegel = true;   // hier rechnet eine öffentliche Karte nach Regelfassung 2
const { hintergrundlauf, rechneDorftag, schreibeFort } = await import("./fortschreibung.server");

const STUFEN = [{ nr: "0225", MIG: "0225_ft4_e1_schonfrist", VOR: "0224_apply_0223_ft4_e1_lab_stichtag", vorher: [], tage: 30 }, { nr: "0228", MIG: FRIST_45, VOR: "0226_apply_0225_ft4_e1_schonfrist", vorher: [STICHTAG], tage: 45 }] as const, TAG = 864e5, iso = (t: number) => new Date(t).toISOString();
/** 0225 from the journal, 0227 and 0228 also while they are set aside (docs/versorgung-zurueckgestellt.md) */
const migrationOderAblage = (t: string) => (t === STICHTAG || t === FRIST_45 ? versorgungsSql(t) : migration(t));
const skript = (n: string) => readFileSync(new globalThis.URL(`../../docs/sql/${n}.sql`, import.meta.url), "utf8");
const err = async (p: PromiseLike<unknown>) => { try { await p; return "kein Fehler"; } catch (e) { return (e as Error).message; } };
type Z = Record<string, unknown>;

it("je eine Anweisung, 0225 nach 0224 und 0228 nach 0227; Code und Datenbank nennen dieselbe Frist und dieselben Grenztage", () => {
  const tags = journalTags(), code = (t: string) => t.replace(/--.*$/gm, "");
  for (const { nr, MIG, VOR, vorher } of STUFEN) { const tag = MIG === FRIST_45 ? imJournal(MIG) : MIG; if (tag) for (const v of [VOR, ...vorher.map(imJournal)]) expect(tags.indexOf(tag)).toBeGreaterThan(tags.indexOf(v!));
    for (const t of [migrationOderAblage(MIG), skript(`${nr}/ruecknahme`)]) { expect(code(t).match(/^DO \$/gm)).toHaveLength(1); expect(t).not.toContain("statement-breakpoint"); expect(code(t)).not.toMatch(/\b(COMMIT|ROLLBACK|CASCADE|TRUNCATE|DROP|ALTER|INSERT|UPDATE|DELETE)\b/); } }
  const M = migrationOderAblage(FRIST_45); expect(SCHONFRIST_TAGE).toBe(45); expect(schonfristCfg.tage).toBe(45); expect(M).toContain(`gruendung + interval '${SCHONFRIST_TAGE * 24} hours'`);
  expect(M).toContain(`WHEN 9 THEN ${SCHONFRIST_GRENZTAG[8]} WHEN 10 THEN ${SCHONFRIST_GRENZTAG[9]} ELSE 31 END`); expect(Object.keys(SCHONFRIST_GRENZTAG)).toEqual(["8", "9"]);
});

for (const { nr, MIG, VOR, vorher, tage } of STUFEN) d(`Migration ${nr} (vollständiges Schema bis ${VOR.slice(0, 4)}, echtes PostgreSQL)`, () => {
  const M = migrationOderAblage(MIG), RUECK = skript(`${nr}/ruecknahme`), DB = `schonfrist${nr}_${process.pid}_${Date.now()}`, notiz: string[] = []; let q: postgres.Sql;
  beforeAll(async () => { q = postgres(await buildFullSchema(BASE!, DB, VOR), { max: 1, onnotice: (m) => notiz.push(String(m["message"])) }); for (const t of vorher) await q.unsafe(migrationOderAblage(t)); }, 300000);
  afterAll(async () => { await q?.end(); await dropDatabase(BASE!, DB); });
  const zustand = async () => ((await q.unsafe(skript(`${nr}/zustand`))) as unknown as Z[][]).flat().find((r) => "zustand" in r)!;
  const probe = async (vorher: string, was: string) => { await q.unsafe("begin"); try { await q.unsafe(vorher); return await err(q.unsafe(was)); } finally { await q.unsafe("rollback"); } };

  it("ändert genau eine Funktion, behält Rechte; ein zweiter Lauf tut nichts; die Rücknahme stellt den alten Stand Zeichen für Zeichen her", async () => {
    const def = async () => (await q`select p.oid::text o, pg_get_functiondef(p.oid) d, p.proacl::text a from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' order by p.oid`).map((x) => ({ ...x }));
    const a = await def(), v = await zustand(); expect(v).toMatchObject({ zustand: "davor", ausfuehren: "service_role", frueh: "0" });
    await q.unsafe(M); const b = await def(), anders = b.filter((x, i) => JSON.stringify(x) !== JSON.stringify(a[i]));
    expect(b).toHaveLength(a.length); expect(anders).toHaveLength(1); expect(anders[0]!["d"]).toContain("FUNCTION public.versorgung_book("); expect(anders[0]!["a"]).toBe(a.find((x) => x["o"] === anders[0]!["o"])!["a"]);
    expect(await zustand()).toMatchObject({ zustand: "danach", ausfuehren: "service_role", frueh: "0", katalog: v["katalog"] }); expect((await q`show search_path`)[0]!["search_path"]).toBe('"$user", public');
    notiz.length = 0; await q.unsafe(M); expect(notiz.join()).toContain(`${nr}: bereits eingespielt`); expect(await def()).toEqual(b);
    await q.unsafe(RUECK); expect(await def()).toEqual(a); expect(await zustand()).toMatchObject({ zustand: "davor", katalog: v["katalog"] });
  }, 60000);
  it("bricht ohne Änderung ab: abweichende Funktion, ein zu früh begonnenes Dorf; Rücknahme nicht mehr, wenn ein Dorf nach der Schonfrist begonnen hat", async () => {
    // lab has its reference date (0223); an opening stock after it belongs to a village that came out of its Schonfrist
    const start = (tag: number, nachStichtag = false) => `set local session_replication_role = replica; insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values ('00000000-0000-0000-0000-000000f45001', gen_random_uuid(), 'T', 'D', 400, 260, 'lab', now());
      insert into public.versorgung_tage (seed_id, tag, art, bis, getreide, mehl, kaese, esser, gaeste, bedarf, ungedeckt, beleg, regel) values ('00000000-0000-0000-0000-000000f45001', ${tag}, 'start', public.versorgung_since('lab') + interval '${nachStichtag ? 20 : -20} hours', 0, 0, 0, 0, 0, 0, 0, '{}', 2); set local session_replication_role = origin`;
    expect(await probe("create or replace function public.versorgung_book(_seed uuid, _rows jsonb, _world_rev bigint, _nach_tag integer) returns jsonb language sql as $$ select null::jsonb $$", M)).toContain(`${nr}: versorgung_book fehlt oder weicht ab`);
    expect(await probe(start(tage - 1), M)).toContain(`${nr}: ein Dorf hat seine Versorgung schon vor Tag ${tage} begonnen`); expect(await probe(start(58), M)).toBe("kein Fehler");
    await q.unsafe(M); expect(await probe(start(tage, true), RUECK)).toContain(`Rücknahme ${nr}: ein Dorf hat`); expect(await probe(start(58), RUECK)).toBe("kein Fehler");
  }, 60000);
});

d("Gemeinsamer Lauf von 0227 und 0228 (Beschluss Stephan, 29.12.2026; vollständiges Schema bis 0226)", () => {
  const DB = `schonfristg_${process.pid}_${Date.now()}`; let q: postgres.Sql;
  beforeAll(async () => { q = postgres(await buildFullSchema(BASE!, DB, "0226_apply_0225_ft4_e1_schonfrist"), { max: 1, onnotice: () => {} }); }, 300000);
  afterAll(async () => { await q?.end(); await dropDatabase(BASE!, DB); });
  const zustand = async () => ((await q.unsafe(skript("0227-0228/zustand"))) as unknown as Z[][]).flat().find((r) => "zustand" in r)!;
  const lauf = (tags: string[], vorher = "select 1") => err(q.begin(async (tx) => { await tx.unsafe(vorher); for (const t of tags) await tx.unsafe(migrationOderAblage(t)); }));
  const [A, B] = [STICHTAG, FRIST_45] as const;
  it("nur in der Folge 0227, 0228; scheitert 0228, bleibt auch 0227 aus; die gemeinsame Prüfung erkennt davor, danach und halbe Läufe", async () => {
    const rechte = { rechte_0227: "service_role", rechte_0228: "service_role", frueh: "0" }, v = await zustand(); expect(v).toMatchObject({ zustand: "davor", ...rechte });
    expect(await lauf([B, A])).toContain("0227: versorgung_book ist nicht die Fassung aus 0225"); expect(await zustand()).toMatchObject({ zustand: "davor", katalog: v["katalog"] });
    const frueh = `set local session_replication_role = replica; insert into public.versorgung_tage (seed_id, tag, art, bis, getreide, mehl, kaese, esser, gaeste, bedarf, ungedeckt, beleg, regel) values ('00000000-0000-0000-0000-000000f45002', 44, 'start', now(), 0, 0, 0, 0, 0, 0, 0, '{}', 2); set local session_replication_role = origin`;
    expect(await lauf([A, B], frueh)).toContain("0228: ein Dorf hat seine Versorgung schon vor Tag 45 begonnen"); expect(await zustand()).toMatchObject({ zustand: "davor", katalog: v["katalog"] });
    expect(await lauf([A])).toBe("kein Fehler"); expect(await zustand()).toMatchObject({ zustand: "abweichend", stichtag_0227: "danach", schonfrist_0228: "davor" });
    expect(await lauf([B])).toBe("kein Fehler"); expect(await zustand()).toMatchObject({ zustand: "danach", ...rechte, katalog: v["katalog"] });
  }, 60000);
});

d("Schonfrist im Betrieb (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `schonfristb_${process.pid}_${Date.now()}`, since = planDemandCfg.since, T = Date.now() - 6 * TAG; let sql: postgres.Sql; const dorf: Record<number, { id: string; created: number }> = {};
  beforeAll(async () => {
    planDemandCfg.since = Date.now() - 200 * TAG; clearPlanCaches(); KOPPLUNG_TEST.add("europe"); sql = postgres(await mitVersorgungslauf(await buildFullSchema(BASE!, DB)), { max: 8, onnotice: () => {} }); pg.sql = sql;
    await sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT CASE WHEN _realm = 'europe' THEN timestamptz '${iso(T)}' END $$`);
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.tax_cutover (singleton, at) values (true, now() - interval '60 days') on conflict (singleton) do update set at = excluded.at`;
      // on the reference date 54, 42, 14 and not yet founded
      for (const [i, alter] of [60, 48, 20, 2].entries()) { const id = `00000000-0000-0000-0000-000000f4600${i}`, owner = `00000000-0000-0000-0000-000000f4700${i}`, created = Date.now() - alter * TAG - 5 * 3.6e6; dorf[alter] = { id, created };
        await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${owner}, 'Test', ${"Dorf " + i}, ${500 + i * 40}, 260, 'europe', ${iso(created)})`;
        for (const [k, item] of ["fisher", "hunter", "granary", "herbs"].entries()) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, ${item}, 0, ${iso(created + (k + 1) * 8 * 3.6e6)})`; } });
    resetWeddingSwitchCache();
  }, 300000);
  afterAll(async () => { KOPPLUNG_TEST.clear(); schonfristCfg.tage = SCHONFRIST_TAGE; planDemandCfg.since = since; clearPlanCaches(); await sql?.end(); await dropDatabase(BASE!, DB); });
  const zeilen = async (id: string) => (await sql`select tag, art, getreide::float8 getreide, esser, beleg from public.versorgung_tage where seed_id = ${id} order by tag`).map((x) => ({ ...x }) as Z);
  const steuer = async (id: string) => (await sql`select day, population, households, income from public.tax_receipts where seed_id = ${id} order by day`).map((x) => ({ ...x }));

  it("ein Dorf ab 45 Tagen beginnt am Stichtag, ein jüngeres an Tag 46, einmal und mit dem Vorrat für seine Größe dann; in der Schonfrist zahlt und wächst es wie ohne Versorgung", async () => {
    const { zulassungen: _z, gebuchtBis: _g, ...ein } = await loadEconomyInput("europe");
    for (let i = 0; i < 40; i++) { const r = await hintergrundlauf(); expect(r.fehler).toEqual([]); if (!r.offen) break; }
    for (const alter of [20, 2]) { let r = await calculateTreasury(dorf[alter]!.id, "europe"); for (let i = 0; i < 9 && !r.settled; i++) r = await calculateTreasury(dorf[alter]!.id, "europe"); expect(r.settled).toBe(true); }
    for (const [alter, erster] of [[60, 55], [48, 46]] as const) {
      const v = dorf[alter]!, z = await zeilen(v.id), monat = new Date(Math.max(T, v.created + 45 * TAG)).getUTCMonth(); expect(vollendeteTage({ created_at: iso(v.created) }, Date.now())).toBe(alter);
      expect(z.map((x) => [x["tag"], x["art"]])).toEqual([[erster - 1, "start"], ...Array.from({ length: alter - erster + 1 }, (_, i) => [erster + i, "tag"])]);
      expect(z[0]!["beleg"]).toMatchObject({ monat: monat + 1, tage: ANFANG_VERBRAUCHSTAGE[monat] }); expect(z[0]!["getreide"]).toBe(ANFANG_VERBRAUCHSTAGE[monat]! * Number(z[0]!["esser"]) * 200); expect((await steuer(v.id)).map((x) => x["day"])).toEqual(Array.from({ length: alter }, (_, i) => i + 1));
    }
    expect(Number((await zeilen(dorf[48]!.id))[0]!["esser"])).toBeGreaterThan(40);
    for (const alter of [20, 2]) { const v = dorf[alter]!; expect(await zeilen(v.id)).toEqual([]);
      expect(await steuer(v.id)).toEqual(inRealm("europe", () => Array.from({ length: alter }, (_, i) => { const t = v.created + (i + 1) * TAG, w = economyWorldAt(ein, t), r = residentTax(w.find((s) => s.id === v.id)!, w, t); return { day: i + 1, population: r.population, households: r.households, income: r.income }; }))); }
    expect(await sql`select pruefung from public.versorgung_pruefung() where (art = 'fehler' or pruefung = 'einwohner_wie_steuer') and anzahl > 0`).toHaveLength(0); expect((await hintergrundlauf()).dran).toBe(0);
  }, 120000);

  it("die Datenbank lehnt einen früheren Beginn ab, auch wenn ein alter Server ihn rechnet, und schreibt nichts", async () => {
    const v = dorf[20]!, input = await loadEconomyInput("europe"), vorher = await steuer(v.id); schonfristCfg.tage = 0;
    const t = inRealm("europe", () => rechneDorftag({ id: v.id, input, stichtag: T, jetzt: Date.now(), nach: null }))!; schonfristCfg.tage = SCHONFRIST_TAGE; expect(t.zeilen[0]).toMatchObject({ art: "start", tag: 14 });
    const rev = Number((await sql`select coalesce((select rev from public.village_world_rev where seed_id = ${v.id}), 0)::float8 r`)[0]!["r"]);
    expect(await err(sql.unsafe("select public.dorftag_book($1, $2::text::jsonb, $3::text::jsonb, $4, null)", [v.id, JSON.stringify(t.zeilen), JSON.stringify(t.steuer), rev] as never[]))).toMatch(/Anfangsbestand am Tag 14 statt 45/);
    expect(await zeilen(v.id)).toEqual([]); expect(await steuer(v.id)).toEqual(vorher);
  }, 60000);
});

d("Herbst: Verlängerung bis zum nächsten Monatsersten (vollständiges Schema, echtes PostgreSQL)", () => {
  // past calendar days, so nothing here depends on the day the test runs; reference date of the map: 1 August 2026
  const DB = `schonfristh_${process.pid}_${Date.now()}`, since = planDemandCfg.since, T = Date.UTC(2026, 7, 1), JETZT = Date.UTC(2026, 11, 20); let sql: postgres.Sql;
  const id = (n: number) => `00000000-0000-0000-0000-${(0xf48000 + n).toString(16).padStart(12, "0")}`;
  /** founded, end of the Schonfrist, first supply day, month and days of the opening stock – written down by hand, not calculated */
  const TAFEL = [
    ["2026-08-01T10:00:00.000Z", 46, 9, 0], ["2026-08-01T23:59:59.999Z", 46, 9, 0],   // ends on 15 September: not extended
    ["2026-08-02T00:00:00.000Z", 61, 10, 17], ["2026-08-12T14:30:00.000Z", 50, 10, 17], ["2026-08-16T23:00:00.000Z", 46, 10, 17],   // 16 to 30 September: 1 October
    ["2026-08-17T00:00:00.000Z", 46, 10, 17], ["2026-08-26T23:59:59.999Z", 46, 10, 17],   // 1 to 10 October: not extended
    ["2026-08-27T00:00:00.000Z", 67, 11, 67], ["2026-09-08T14:00:00.000Z", 54, 11, 67], ["2026-09-16T23:59:59.999Z", 46, 11, 67],   // 11 to 31 October: 1 November
    ["2026-09-17T00:00:00.000Z", 46, 11, 67], ["2026-10-16T12:00:00.000Z", 46, 11, 67], ["2026-10-17T00:00:00.000Z", 46, 12, 112],
  ] as const;
  beforeAll(async () => {
    planDemandCfg.since = Date.UTC(2026, 0, 1); clearPlanCaches(); KOPPLUNG_TEST.add("europe"); sql = postgres(await mitVersorgungslauf(await buildFullSchema(BASE!, DB)), { max: 4, onnotice: () => {} }); pg.sql = sql;
    await sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT CASE WHEN _realm = 'europe' THEN timestamptz '${iso(T)}' END $$`);
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.tax_cutover (singleton, at) values (true, ${iso(T)}) on conflict (singleton) do update set at = excluded.at`;
      for (const [i, [g]] of TAFEL.entries()) { await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id(i)}, ${id(100 + i)}, 'Test', ${"Dorf " + i}, ${300 + (i % 7) * 60}, ${200 + Math.floor(i / 7) * 60}, 'europe', ${g})`;
        for (const [k, item] of ["fisher", "hunter", "granary", "herbs"].entries()) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id(i)}, ${id(100 + i)}, ${item}, 0, ${iso(Date.parse(g) + (k + 1) * 8 * 3.6e6)})`; } });
    resetWeddingSwitchCache();
  }, 300000);
  afterAll(async () => { KOPPLUNG_TEST.clear(); planDemandCfg.since = since; clearPlanCaches(); await sql?.end(); await dropDatabase(BASE!, DB); });

  it("Grenztage: Code, Datenbank und Buchung beginnen am selben Dorftag, mit Monat und Vorrat des Beginns; danach lückenlos bis Dezember, ohne Mangel und ohne Verdrängung", async () => {
    const input = await loadEconomyInput("europe");
    for (const [i, [g, erster, monat, tage]] of TAFEL.entries()) {
      expect(ersterTag({ created_at: g }, T), g).toBe(erster);
      const letzter = vollendeteTage({ created_at: g }, JETZT), r = await schreibeFort({ id: id(i), input, stichtag: T, jetzt: JETZT, ende: Infinity }); expect({ g, status: r.status, tage: r.tage }).toEqual({ g, status: "fertig", tage: letzter - erster + 1 });
      const z = await sql`select tag, art, getreide::float8 getreide, esser, ungedeckt::float8 ungedeckt, beleg from public.versorgung_tage where seed_id = ${id(i)} order by tag`;
      expect(z.map((x) => x["tag"])).toEqual(Array.from({ length: letzter - erster + 2 }, (_, k) => erster - 1 + k)); expect(z[0]).toMatchObject({ art: "start", beleg: { monat, tage } }); expect(z[0]!["getreide"]).toBe(tage * z[0]!["esser"] * 200);
      expect(z.filter((x) => x["ungedeckt"] > 0), g).toEqual([]);
      const h = z.flatMap((x) => (x["beleg"].zuzug ? [Number(x["beleg"].zuzug.haushalte)] : [])); expect(h.every((x, k) => !k || x >= h[k - 1]!)).toBe(true);
    }
    expect(await sql`select pruefung from public.versorgung_pruefung() where (art = 'fehler' or pruefung = 'einwohner_wie_steuer') and anzahl > 0`).toHaveLength(0);
  }, 300000);

  it("jeder Gründungstag eines Jahres zu drei Uhrzeiten: Die Datenbank nimmt genau den Anfangstag an, den der Code nennt, und keinen Tag früher oder später", async () => {
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`; const s = id(500); await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${s}, ${id(501)}, 'Test', 'Uhr', 900, 260, 'europe', ${iso(T)})`;
      // one probe per call: 'nichts_faellig' = accepted (an opening stock alone is never booked), otherwise the message
      await tx.unsafe(`create function pg_temp.probe(g timestamptz, n integer) returns text language plpgsql as $$ begin
        update public.seeds set created_at = g where id = '${s}';
        return public.versorgung_book('${s}', jsonb_build_array(jsonb_build_object('tag', n, 'art', 'start', 'bis', g + n * interval '24 hours', 'esser', 0, 'gaeste', 0, 'bedarf', 0, 'ungedeckt', 0, 'getreide', 0, 'mehl', 0, 'kaese', 0, 'regel', 2, 'beleg', jsonb_build_object('monat', 12, 'tage', 0, 'jeTag', 0))), 0, null) ->> 'status';
        exception when others then return sqlerrm; end $$`);
      const falsch: string[] = [];
      for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += TAG) for (const uhr of [0, 45_296_789, TAG - 1]) { const g = iso(t + uhr), n = ersterTag({ created_at: g }, T) - 1;
        const [r] = await tx.unsafe("select pg_temp.probe($1::timestamptz, $2) a, pg_temp.probe($1::timestamptz, $2 - 1) b, pg_temp.probe($1::timestamptz, $2 + 1) c", [g, n]);
        if (r!["a"] !== "nichts_faellig" || r!["b"] !== `versorgung: Anfangsbestand am Tag ${n - 1} statt ${n}` || r!["c"] !== `versorgung: Anfangsbestand am Tag ${n + 1} statt ${n}`) falsch.push(`${g} ${n} ${JSON.stringify(r)}`); }
      expect(falsch).toEqual([]);
      throw new Error("zurück");
    }).catch((e: Error) => { if (e.message !== "zurück") throw e; });
  }, 120000);
});
