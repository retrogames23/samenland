// FT4 E1 (docs/ft4-e1-hintergrundlauf.md): coupled villages are carried on day by day – by the background pass and by the
// owner's sync – against a throw-away PostgreSQL with the COMPLETE schema plus the two functions of docs/sql/ft4-e1/bedarf.sql
// (no migration yet). BUILD_MAIL_TEST_PG=postgres://… ; own database. Never point this at a shared or production database.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";
import { ohneSchonfrist } from "./schonfrist.testkit";
import { economyWorldAt } from "@/game/economy-world";
import { residentTax } from "@/game/resident-tax";
import { inRealm } from "@/game/time";
import { KOPPLUNG_TEST } from "@/game/versorgung/kopplung";
import { ersterTag, vollendeteTage } from "@/game/versorgung/versorgungstag";
import { gekoppelteZeilen } from "@/game/versorgung/zulassungen";
import { clearPlanCaches, planDemandCfg } from "@/game/world";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: FT4 E1 DB tests must run");
const d = BASE ? describe : describe.skip;
const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null }));
vi.mock("@/game/versorgung/kopplung", async (echt) => (await import("./kopplung.testkit")).nurLab(await echt()));   // the uncoupled path
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));
const { loadEconomyInput, calculateTreasury, resetWeddingSwitchCache } = await import("./treasury.server");
(await import("@/game/versorgung/kopplungsstart")).KOPPLUNGSSTART_TEST.alteRegel = true;   // hier rechnet eine öffentliche Karte nach Regelfassung 2
const { hintergrundlauf, kartenweise, ladeZuzug, reihe } = await import("./fortschreibung.server");
const { ladeVersorgungslage } = await import("./versorgungslage.server");

const H = 3.6e6, TAG = 24 * H, iso = (t: number) => new Date(t).toISOString();
let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0xf41000 + ++n).toString(16).padStart(12, "0")}`;
type V = { id: string; owner: string; created: number };

it("Reihenfolge: ältester offener Tag zuerst; jeder zweite Lauf beginnt an einer wandernden Stelle, sodass jedes Dorf einmal vorn steht", () => {
  const l = ["a", "b", "c"].map((id, i) => ({ id, offenAb: 10 - i })), Q = 15 * 60_000, vorn = (t: number) => reihe(l, t * Q)[0]!.id;
  expect(reihe(l, 0).map((x) => x.id)).toEqual(["c", "b", "a"]); expect([0, 2, 4].map(vorn)).toEqual(["c", "c", "c"]); expect(new Set([1, 3, 5].map(vorn)).size).toBe(3); expect(reihe([], Q)).toEqual([]);
  const k = (l: string[]) => kartenweise(l.map((x) => ({ karte: x[0]!, x }))).map((x) => x.x); expect(k(["b1", "a1", "b2", "c1", "a2"])).toEqual(["b1", "b2", "a1", "c1", "a2"]); expect(k([])).toEqual([]);
});

d("FT4 E1: gekoppelte Dörfer fortschreiben (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `ft4e1_${process.pid}_${Date.now()}`, since = planDemandCfg.since, T = Date.now() - 6 * TAG;
  let sql: postgres.Sql, ops: string[] = [], dorf: V[] = [];
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  type Op = Parameters<import("./pg-supabase.testkit").PgBefore>[0];
  const mit = (eingriff?: (op: Op) => Promise<string | void> | string | void) => { ops = []; pg.before = async (op) => { ops.push(`${op.kind} ${op.name}`); return eingriff?.(op); }; };
  beforeAll(async () => {
    planDemandCfg.since = Date.now() - 200 * TAG; clearPlanCaches();   // the villages below are founded under the demand plan
    sql = postgres(await buildFullSchema(BASE!, DB), { max: 16, onnotice: () => {} }); pg.sql = sql; await ohneSchonfrist(sql);
    // migration 0221 (its own PR) creates the same two functions; until it is merged this file stands in for it
    if (!(await sql`select to_regprocedure('public.dorftag_book(uuid,jsonb,jsonb,bigint,integer)') f`)[0]!["f"]) await sql.unsafe(readFileSync(new globalThis.URL("../../docs/sql/ft4-e1/bedarf.sql", import.meta.url), "utf8"));
    await sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT CASE WHEN _realm = 'europe' THEN timestamptz '${iso(T)}' END $$`);
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`;
      await tx`insert into public.tax_cutover (singleton, at) values (true, now() - interval '60 days') on conflict (singleton) do update set at = excluded.at`; });
    resetWeddingSwitchCache();
  }, 300000);
  afterAll(async () => { log.mockRestore(); planDemandCfg.since = since; clearPlanCaches(); await sql?.end(); await dropDatabase(BASE!, DB); });
  const village = async (ageDays: number): Promise<V> => {
    const id = uid(), owner = uid(), created = Date.now() - ageDays * TAG - 5 * H;
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`;
      await tx.unsafe(`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values ($1, $2, 'Test', $3, $4, 260, 'europe', $5::timestamptz + interval '321 microseconds')`, [id, owner, "Dorf " + n, 500 + (n % 12) * 20, iso(created)] as never[]);
      for (const [i, item] of ["fisher", "hunter", "granary", "herbs"].entries()) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, ${item}, 0, ${iso(created + (i + 1) * 8 * H)})`;
    });
    return { id, owner, created };
  };
  // two villages from before the supply day, one founded after it, one founded yesterday
  beforeEach(async () => {
    KOPPLUNG_TEST.add("europe"); mit(); log.mockClear();
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; for (const t of ["versorgung_tage", "tax_receipts", "purchases", "seeds"]) await tx.unsafe(`delete from public.${t}`); });
    dorf = [await village(12), await village(9), await village(5), await village(1)];
  });
  afterEach(async () => { KOPPLUNG_TEST.clear(); pg.before = null;
    expect(await sql`select pruefung, anzahl::int a from public.versorgung_pruefung() where (art = 'fehler' or pruefung = 'einwohner_wie_steuer') and anzahl > 0`).toHaveLength(0); });

  const versorgung = async (v: V) => (await sql`select tag, art, bis, getreide::float8 getreide, mehl::float8 mehl, kaese::float8 kaese, esser, gaeste, bedarf::float8 bedarf, ungedeckt::float8 ungedeckt, regel, beleg from public.versorgung_tage where seed_id = ${v.id} order by tag`).map((z) => ({ ...z, bis: iso(+(z["bis"] as Date)) }));
  const steuer = (v: V) => sql<{ day: number; population: number; households: number; income: number }[]>`select day, population, households, income from public.tax_receipts where seed_id = ${v.id} order by day`;
  const ab = (v: V) => ersterTag({ created_at: iso(v.created) }, T), bis = (v: V) => vollendeteTage({ created_at: iso(v.created) }, Date.now());
  const tage = (von: number, letzter: number) => Array.from({ length: letzter - von + 1 }, (_, i) => von + i);
  /** never half a day: every supply day has its tax day and the other way round */
  const ganzeTage = async () => { for (const v of dorf) { const s = (await versorgung(v)).filter((z) => (z as unknown as { art: string }).art === "tag").map((z) => (z as unknown as { tag: number }).tag); expect((await steuer(v)).map((x) => x.day).filter((x) => x >= ab(v))).toEqual(s); } };
  /** everything booked: complete, once, and exactly what one uninterrupted calculation gives */
  const vollstaendig = async () => {
    const alt = pg.before; pg.before = null; const input = await loadEconomyInput("europe"); pg.before = alt;
    const { zulassungen: _z, gebuchtBis: _g, ...roh } = input;
    for (const v of dorf) {
      const s = roh.seeds.find((x) => x.id === v.id)!, soll = inRealm("europe", () => gekoppelteZeilen({ dorf: s, stichtag: T, jetzt: Date.now(), nach: null, hoechstens: 31, weltAm: (t) => economyWorldAt(roh, t) }));
      expect(await versorgung(v)).toEqual(JSON.parse(JSON.stringify(soll.zeilen))); expect((await steuer(v)).map((x) => x.day)).toEqual(tage(1, bis(v)));
      // W2 and all viewers: whoever reads the stored state finds the residents the tax was booked with, on every supply day
      for (const z of await steuer(v)) if (z.day >= ab(v)) { const t = v.created + z.day * TAG, r = inRealm("europe", () => { const w = economyWorldAt(input, t); return residentTax(w.find((x) => x.id === v.id)!, w, t); }); expect([r.population, r.households, r.income]).toEqual([z.population, z.households, z.income]); }
    }
  };

  it("FT5: die Versorgungslage zeigt genau den gebuchten Stand, vor der ersten Buchung und auf ungekoppelten Karten nichts – und bucht nie", async () => {
    const [a] = dorf as [V]; expect(await ladeVersorgungslage(a.id, "europe")).toBeNull();
    for (let i = 0; i < 40 && (await hintergrundlauf()).offen; i++);
    const zeilen = await versorgung(a), z = zeilen.at(-1) as unknown as Record<string, number>, l = await ladeVersorgungslage(a.id, "europe"); if (l?.art !== "lage") throw new Error("keine Lage");
    expect([l.tag, l.getreide, l.mehl, l.kaese]).toEqual([z["tag"], ...["getreide", "mehl", "kaese"].map((w) => Math.floor(z[w]! / 100))]); expect(l.grenze).toBeGreaterThan(0);
    expect(await versorgung(a)).toEqual(zeilen); expect(await ladeVersorgungslage(a.id, "asia")).toBeNull(); expect(await ladeVersorgungslage(a.id, "europe", T - 1)).toBeNull();
  }, 120000);

  it("Ausfall, abgeschnittene Läufe, Wiederanlauf mit mehreren Dörfern: nie ein halber Tag, am Ende lückenlos, einmalig und wie in einem Zug gerechnet; danach bucht ein Lauf nichts mehr", async () => {
    let k = 0; mit((op) => (op.name === "dorftag_book" && ++k === 3 ? "connection lost" : undefined));
    const erster = await hintergrundlauf(); expect(erster).toMatchObject({ dran: 4 }); expect(erster.fehler).toHaveLength(1); expect(erster.offen).toBeGreaterThan(0); await ganzeTage();
    mit((op) => (op.name === "versorgungsstand" ? "database is starting up" : undefined)); expect((await hintergrundlauf()).tage).toBe(0); await ganzeTage();
    mit(); let laeufe = 0, offen = Infinity;
    while (offen && laeufe++ < 60) { const r = await hintergrundlauf({ frist: 1 }); expect(r.fehler).toEqual([]); expect(r.offen).toBeLessThanOrEqual(offen); offen = r.offen; await ganzeTage(); }
    expect(offen).toBe(0); expect(laeufe).toBeGreaterThan(2); await vollstaendig();
    mit(); expect(await hintergrundlauf()).toMatchObject({ dran: 0, tage: 0, offen: 0 }); expect(ops.some((o) => /book/.test(o))).toBe(false);
  }, 120000);

  it("gleichzeitig: drei Hintergrundläufe und der Besuch zweier Besitzer buchen jeden Tag genau einmal", async () => {
    await Promise.all([hintergrundlauf(), hintergrundlauf(), hintergrundlauf(), calculateTreasury(dorf[0]!.id, "europe"), calculateTreasury(dorf[2]!.id, "europe")]);
    await ganzeTage(); for (let i = 0; i < 5 && (await hintergrundlauf()).offen; i++); await vollstaendig();
  }, 120000);

  it("Stichtag steht bevor: der Lauf holt nur ältere Steuertage nach, mit denselben Werten wie der Besuch des Besitzers, und bucht keine Versorgung", async () => {
    const setze = (t: number) => sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT CASE WHEN _realm = 'europe' THEN timestamptz '${iso(t)}' END $$`);
    await setze(Date.now() + 2 * TAG);
    try {
      let r = await hintergrundlauf(); expect(r).toMatchObject({ dran: 0, tage: 0, rueckstand: 4, fehler: [] }); for (let i = 0; i < 6 && r.rueckstand; i++) r = await hintergrundlauf();
      expect(r).toMatchObject({ rueckstand: 0, doerfer: 0 }); const nachgeholt = await Promise.all(dorf.map(steuer));
      dorf.forEach((v, i) => expect(nachgeholt[i]!.map((x) => x.day)).toEqual(tage(1, bis(v)))); expect((await sql`select 1 from public.versorgung_tage`).length).toBe(0);
      await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`delete from public.tax_receipts`; });
      for (const v of dorf) for (let i = 0; i < 3; i++) await calculateTreasury(v.id, "europe");
      expect(await Promise.all(dorf.map(steuer))).toEqual(nachgeholt);
    } finally { await setze(T); }
  }, 60000);

  it("Schalter aus oder verschoben, nachdem Tage gebucht sind: nichts wird ungekoppelt gebucht; steht er wieder wie zuvor, geht es lückenlos weiter wie in einem Zug", async () => {
    const setze = (t: number | null) => sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT ${t === null ? "NULL::timestamptz" : `CASE WHEN _realm = 'europe' THEN timestamptz '${iso(t)}' END`} $$`);
    const v = dorf[0]!, stand = async () => [await versorgung(v), await steuer(v)];
    // nur dieses Dorf: eines ohne gebuchten Versorgungstag bucht bei ausgeschaltetem Schalter zu Recht reine Steuertage
    dorf = [v]; await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`delete from public.seeds where id <> ${v.id}`; await tx`delete from public.purchases where seed_id <> ${v.id}`; });
    for (let i = 0; i < 20 && !(await versorgung(v)).length; i++) await hintergrundlauf({ frist: 1 }); const vorher = await stand(); expect(vorher[0]!.length).toBeGreaterThan(0); expect(vorher[1]!.length).toBeLessThan(bis(v));
    try { for (const t of [null, T + 3 * TAG]) { await setze(t); await calculateTreasury(v.id, "europe"); await hintergrundlauf(); expect(await stand()).toEqual(vorher); } } finally { await setze(T); }
    for (let i = 0; i < 40 && (await hintergrundlauf()).offen; i++); await ganzeTage(); await vollstaendig();
  }, 120000);

  it("W2 am Tag des Zuzugs: Haushalte der Zulassung, der Steuer und die Esser der Versorgung steigen am selben Dorftag", async () => {
    for (let i = 0; i < 5 && (await hintergrundlauf()).offen; i++);
    let zuzuege = 0;
    for (const v of dorf) { const z = (await ladeZuzug("europe")).zulassungen!.filter((x) => x.seed_id === v.id), s = await steuer(v), e = (await versorgung(v)) as unknown as { tag: number; art: string; esser: number; beleg: { bewohner: number } }[];
      for (let i = 1; i < z.length; i++) if (z[i]!.haushalte > z[i - 1]!.haushalte) { const tag = z[i]!.tag, st = (d: number) => s.find((x) => x.day === d)!; zuzuege++;
        expect(st(tag).households).toBeGreaterThan(st(tag - 1).households); expect(e.find((x) => x.tag === tag && x.art === "tag")!.beleg.bewohner).toBe(st(tag).population); } }
    expect(zuzuege).toBeGreaterThan(0);
  }, 60000);

  it("scheitert die Steuer in der Datenbank, ist auch die Versorgung dieses Tages nicht gebucht; die übrigen Dörfer laufen weiter und der Besitzer kommt an seine Kasse", async () => {
    const v = dorf[0]!, tag = ab(v) + 1;
    await sql.unsafe(`create function public.test_kaputt() returns trigger language plpgsql as $$ begin if new.seed_id = '${v.id}' and new.day = ${tag} then raise exception 'disk full'; end if; return new; end $$; create trigger test_kaputt before insert on public.tax_receipts for each row execute function public.test_kaputt()`);
    try {
      const r = await hintergrundlauf(); expect(r.fehler).toEqual([v.id]); await ganzeTage(); expect((await steuer(v)).at(-1)!.day).toBe(tag - 1); expect((await steuer(dorf[1]!)).length).toBeGreaterThan(0);
      const k = await calculateTreasury(v.id, "europe"); expect(k).toMatchObject({ settled: true, pending: false, fortschritt: { status: "fehler", tage: 0 } }); expect(k.balance).toBeGreaterThan(0);
    } finally { await sql.unsafe("drop trigger test_kaputt on public.tax_receipts; drop function public.test_kaputt()"); }
    for (let i = 0; i < 5 && (await hintergrundlauf()).offen; i++); await vollstaendig();
  }, 60000);

  it("Hochzeitsquarantäne sperrt nur dieses Dorf und wird danach lückenlos nachgeholt", async () => {
    const v = dorf[1]!, dienst = (f: (tx: postgres.TransactionSql) => Promise<unknown>) => sql.begin(async (tx) => { await tx.unsafe("set local role service_role"); await f(tx); });
    await dienst((tx) => tx`select public.wedding_quarantine_set_v2(${v.id}, 'verify_failed', array[0], '{}'::jsonb, 0)`);
    let r = await hintergrundlauf(); for (let i = 0; i < 5 && r.offen > bis(v) - ab(v) + 1; i++) r = await hintergrundlauf();
    expect(r).toMatchObject({ gesperrt: 1, fehler: [], offen: bis(v) - ab(v) + 1 }); expect(await versorgung(v)).toEqual([]);
    await dienst((tx) => tx`select public.wedding_quarantine_release(${v.id}, 'Test: geprüft und freigegeben')`);
    for (let i = 0; i < 5 && (await hintergrundlauf()).offen; i++); await vollstaendig();
  }, 60000);

  it("ungekoppelt, wie jede öffentliche Karte ausgeliefert ist: keine zusätzliche Abfrage, der Abgleich bucht Steuer und Versorgung wie bisher getrennt, der Hintergrundlauf fragt nur den Schalter der Testkarte", async () => {
    KOPPLUNG_TEST.clear(); mit(); expect(await hintergrundlauf()).toMatchObject({ dran: 0, tage: 0 }); expect(ops).toEqual(["rpc versorgung_since"]);
    const v = dorf[2]!, r = await calculateTreasury(v.id, "europe"); expect("fortschritt" in r).toBe(false);
    expect(ops.filter((o) => /zuzug|dorftag/.test(o))).toEqual([]); expect(ops.filter((o) => /tax_receipts_book|versorgung_book/.test(o))).toEqual(["rpc tax_receipts_book", "rpc versorgung_book"]);
    const w = await loadEconomyInput("europe"); expect("zulassungen" in w || "gebuchtBis" in w).toBe(false);
  }, 60000);

  it("Rechte: nur der Server führt die beiden Funktionen aus; die Lesefunktion nennt keinen Vorrat", async () => {
    expect(await sql`select p.proname, r.rolname from pg_proc p, pg_roles r where p.proname in ('zuzug_staende', 'dorftag_book') and r.rolname in ('anon', 'authenticated') and has_function_privilege(r.oid, p.oid, 'EXECUTE')`).toHaveLength(0);
    await hintergrundlauf(); const j = (await sql`select public.zuzug_staende('europe') j`)[0]!["j"] as Record<string, unknown>[]; expect(j.length).toBeGreaterThan(0); for (const x of j) expect(Object.keys(x).sort()).toEqual(["letzter", "seed_id", "zulassungen"]);
  }, 60000);
});
