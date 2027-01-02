// FT3-3 P3 (docs/ft3-3-p3-kassenabgleich.md): migration 0219 (versorgungsstand) and the food supply inside the treasury
// sync, against a throw-away PostgreSQL with the COMPLETE schema. BUILD_MAIL_TEST_PG=postgres://… ; own databases. Never
// point this at a shared or production database. An active switch exists in these databases only.
//
// Everything runs through the real sync (calculateTreasury); nothing is booked by hand except where a test says so.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";
import { ohneSchonfrist } from "./schonfrist.testkit";
import { economyWorldAt } from "@/game/economy-world";
import { inRealm } from "@/game/time";
import { versorgungszeilen } from "@/game/versorgung/versorgungszeilen";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: FT3-3 P3 DB tests must run");
const d = BASE ? describe : describe.skip;

const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null }));
vi.mock("@/game/versorgung/kopplung", async (echt) => (await import("./kopplung.testkit")).nurLab(await echt()));   // the uncoupled path
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));
const { loadEconomyInput, calculateTreasury, resetWeddingSwitchCache } = await import("./treasury.server");
(await import("@/game/versorgung/kopplungsstart")).KOPPLUNGSSTART_TEST.alteRegel = true;   // hier rechnet eine öffentliche Karte nach Regelfassung 2
const { versorgungAbgleich, letzterStand } = await import("./versorgung.server");

const MIG = "0219_ft3_3_versorgungsstand", PREV = "0218_apply_0217_ft2_3_ortstag";
const H = 3.6e6, TAG = 24 * H, iso = (t: number) => new Date(t).toISOString();
const skript = (name: string) => readFileSync(new globalThis.URL(`../../docs/sql/${name}.sql`, import.meta.url), "utf8");
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);
let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0xf37000 + ++n).toString(16).padStart(12, "0")}`;
type V = { id: string; owner: string; created: number };

d("FT3-3 P3: Versorgung im Kassenabgleich (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `ft33p3_${process.pid}_${Date.now()}`, DB2 = `${DB}_m`;
  let sql: postgres.Sql, url = "", ops: string[] = [];
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  beforeAll(async () => {
    url = await buildFullSchema(BASE!, DB);
    sql = postgres(url, { max: 16, onnotice: () => {} });
    pg.sql = sql;
    await ohneSchonfrist(sql);
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`;
      await tx`insert into public.tax_cutover (singleton, at) values (true, now() - interval '4 days') on conflict (singleton) do update set at = excluded.at`; });
    resetWeddingSwitchCache();
  }, 300000);
  afterAll(async () => { log.mockRestore(); await sql?.end(); await dropDatabase(BASE!, DB); await dropDatabase(BASE!, DB2); });
  const schalter = (inhalt: string) => sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ ${inhalt} $$`);
  const stichtag = (t: number | null) => schalter(t == null ? "SELECT NULL::timestamptz" : `SELECT CASE WHEN _realm = 'europe' THEN timestamptz '${iso(t)}' END`);
  type Op = Parameters<import("./pg-supabase.testkit").PgBefore>[0];
  /** records every statement of the server; `eingriff` may change the database first or answer with an error */
  const mit = (eingriff?: (op: Op) => Promise<string | void> | string | void) => { ops = []; pg.before = async (op) => { ops.push(`${op.kind} ${op.name}`); return eingriff?.(op); }; };
  beforeEach(async () => { mit(); log.mockClear(); await stichtag(null); });
  // whatever a test did: no gap, no broken day, no foreign right in the booked history
  afterEach(async () => { pg.before = null;
    const p = await sql`select pruefung, anzahl::int a from public.versorgung_pruefung() where art = 'fehler' and anzahl > 0`; expect(p).toHaveLength(0); });

  const village = async (o: { ageDays?: number } = {}): Promise<V> => {
    const id = uid(), owner = uid(), created = Date.now() - (o.ageDays ?? 12) * TAG - 5 * H;
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`;
      await tx.unsafe(`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values ($1, $2, 'Test', $3, $4, $5, 'europe', $6::timestamptz + interval '321 microseconds')`,
        [id, owner, "Dorf " + n, 500 + ((n >> 1) % 12) * 20, 260 + Math.floor((n >> 1) / 12) * 20, iso(created)] as never[]);
      for (const [i, item] of ["fisher", "hunter", "granary", "herbs"].entries())
        await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, ${item}, 0, ${iso(created + (i + 1) * 8 * H)})`;
    });
    return { id, owner, created };
  };
  const sync = (v: V) => calculateTreasury(v.id, "europe");
  const zeilen = async (v: V) => (await sql`select tag, art, bis, getreide::float8 getreide, mehl::float8 mehl, kaese::float8 kaese, esser, gaeste, bedarf::float8 bedarf, ungedeckt::float8 ungedeckt, regel, beleg
    from public.versorgung_tage where seed_id = ${v.id} order by tag`).map((z) => ({ ...z, bis: iso(+(z["bis"] as Date)) })) as unknown as { tag: number; art: string }[];
  /** the whole history in one pure computation (P2), without the sync */
  const soll = async (v: V, T: number) => {
    const alt = pg.before; pg.before = null; const input = await loadEconomyInput("europe"); pg.before = alt;
    const dorf = input.seeds.find((s) => s.id === v.id)!;
    return inRealm("europe", () => versorgungszeilen({ dorf, stichtag: T, jetzt: Date.now(), nach: null, hoechstens: 31, weltAm: (t) => economyWorldAt(input, t) })).zeilen;
  };
  const kasse = async (v: V) => ({
    steuer: await sql`select day, population, households, income, assessed_at, version from public.tax_receipts where seed_id = ${v.id} order by day`, kaeufe: await sql`select id, item, cost from public.purchases where seed_id = ${v.id} order by id`,
    lager: await sql`select id, resource, amount, kind, ref from public.resource_ledger where seed_id = ${v.id} order by id`, stand: (await sql`select public.village_balance(${v.id}) b`)[0]!["b"],
  });
  const dienst = (f: (tx: postgres.TransactionSql) => Promise<unknown>) => sql.begin(async (tx) => { await tx.unsafe("set local role service_role"); await f(tx); });
  const quarantaene = (v: V) => dienst((tx) => tx`select public.wedding_quarantine_set_v2(${v.id}, 'verify_failed', array[0], '{}'::jsonb, coalesce((select rev from public.village_world_rev where seed_id = ${v.id}), 0))`);
  const freigabe = (v: V) => dienst((tx) => tx`select public.wedding_quarantine_release(${v.id}, 'Test: geprüft und freigegeben')`);
  const neueWelt = (v: V) => sql.begin(async (tx) => { await tx`set local session_replication_role = replica`;
    await tx`insert into public.village_world_rev (seed_id, rev) values (${v.id}, 1) on conflict (seed_id) do update set rev = village_world_rev.rev + 1`; });
  const versorgung = () => ops.filter((o) => /versorgung/.test(o));
  const gemeldet = () => log.mock.calls.filter((c) => c[0] === "Versorgung nicht gebucht").map((c) => c[1]);
  /** a direct run of the supply step, to see its answer */
  const schritt = async (v: V, o: { jetzt?: number; zeitgrenze?: number } = {}) => versorgungAbgleich({ id: v.id, input: await loadEconomyInput("europe"), jetzt: Date.now(), ...o });

  // ------------------------------------------------------------------------------------- L Lesefunktion (Migration 0219)
  it("L1 Migration: legt genau eine Funktion an, ändert sonst nichts, erkennt den zweiten Lauf und fremde Stände; P1 bleibt nachweisbar unverändert; die Rücknahme stellt den Stand davor her", async () => {
    const u = await buildFullSchema(BASE!, DB2, PREV), q = postgres(u, { max: 1, onnotice: () => {} });
    const alles = async () => (await q`
      select 'f ' || p.oid::regprocedure || md5(pg_get_functiondef(p.oid)) || coalesce(p.proacl::text, '') z from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
      union all select 'r ' || c.relname || c.relkind::text || c.relrowsecurity || coalesce(c.relacl::text, '') from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'i', 'S')
      union all select 'd ' || defaclrole::text || defaclobjtype::text || defaclacl::text from pg_default_acl
      union all select 't ' || pg_get_triggerdef(oid) || tgenabled::text from pg_trigger where not tgisinternal order by 1`).map((x) => x["z"] as string);
    const lies = async (name: string) => ((await q.unsafe(skript(name))) as unknown as Record<string, unknown>[][]).flat().find((r) => "zustand" in r)!;
    try {
      const davor = await alles();
      expect((await lies("ft3-3-p3/zustand"))["zustand"]).toBe("davor");
      expect(await lies("ft3-3-p1/zustand")).toMatchObject({ zustand: "danach", schalter: "kein Stichtag" });
      await q.unsafe(migration(MIG));
      expect(await lies("ft3-3-p3/zustand")).toMatchObject({ zustand: "danach", ausfuehrbar_fuer: null });
      expect(await lies("ft3-3-p1/zustand")).toMatchObject({ zustand: "danach", schalter: "kein Stichtag", unerwartet: null });
      const danach = await alles();
      expect(davor.filter((x) => !danach.includes(x))).toEqual([]);
      const neu = danach.filter((x) => !davor.includes(x)); expect(neu).toHaveLength(1); expect(neu[0]).toMatch(/^f versorgungsstand\(uuid\)/);
      await q.unsafe(migration(MIG)); await q.unsafe(migration("0215_ft3_3_versorgung_tage"));                 // both know their own state
      expect(await alles()).toEqual(danach);
      await q.unsafe("grant execute on function public.versorgungsstand(uuid) to authenticated");
      expect(await lies("ft3-3-p3/zustand")).toMatchObject({ zustand: "abweichend", ausfuehrbar_fuer: "authenticated" });
      expect(await err(q.unsafe(migration(MIG)))).toMatch(/0219: versorgungsstand ist schon vorhanden und weicht ab/);
      await q.unsafe(skript("ft3-3-p3/ruecknahme"));
      expect(await alles()).toEqual(davor);
      // a role that would get the right by default: refused, nothing left behind
      await q.unsafe("alter default privileges in schema public grant execute on functions to pg_monitor");
      expect(await err(q.unsafe(migration(MIG)))).toMatch(/0219: Funktion oder Rechte wie nicht vorgesehen/);
      expect((await lies("ft3-3-p3/zustand"))["zustand"]).toBe("davor");
      await q.unsafe("alter default privileges in schema public revoke execute on functions from pg_monitor");
      // platform defaults as in production (sandbox_exec included): withdrawn by the migration
      await q.unsafe("do $$ begin if not exists (select 1 from pg_roles where rolname = 'sandbox_exec') then create role sandbox_exec nologin bypassrls; end if; end $$; alter default privileges in schema public grant execute on functions to anon, authenticated, service_role, sandbox_exec");
      await q.unsafe(migration(MIG));
      expect(await lies("ft3-3-p3/zustand")).toMatchObject({ zustand: "danach", ausfuehrbar_fuer: null });
    } finally { await q.end(); }
  }, 300000);
  it("L2 Rechte: nur service_role führt die Lesefunktion aus, anon, authenticated und sandbox_exec nicht; die Tabelle bleibt auch dem Server verschlossen", async () => {
    const v = await village(); await stichtag(Date.now() - 3 * TAG); await sync(v);
    await sql.unsafe("do $$ begin if not exists (select 1 from pg_roles where rolname = 'sandbox_exec') then create role sandbox_exec nologin bypassrls; end if; end $$; grant usage on schema public to sandbox_exec");
    const als = (rolle: string, text: string) => err(sql.begin(async (tx) => { await tx`select set_config('test.uid', ${v.owner}, true)`; await tx.unsafe(`set local role ${rolle}`); await tx.unsafe(text); }));
    for (const r of ["anon", "authenticated", "sandbox_exec"]) expect(await als(r, `select public.versorgungsstand('${v.id}')`), r).toMatch(/permission denied for function versorgungsstand/);
    expect(await als("service_role", `select public.versorgungsstand('${v.id}')`)).toBe("ok");
    expect(await als("service_role", "select 1 from public.versorgung_tage")).toMatch(/permission denied for table versorgung_tage/);
    const [f] = await sql`select prosecdef, provolatile::text v, proconfig::text c from pg_proc where oid = 'public.versorgungsstand(uuid)'::regprocedure`;
    expect(f).toEqual({ prosecdef: true, v: "s", c: "{search_path=public,lock_timeout=2s}" });
  });
  it("L3 Inhalt: genau vier Werte des höchsten gebuchten Tags; NULL nur ohne gebuchten Tag; fehlendes Argument und beschädigte Historie sind Fehler; eine gesperrte Tabelle hält höchstens zwei Sekunden auf", async () => {
    const v = await village(), leer = await village(); await stichtag(Date.now() - 4 * TAG); await sync(v);
    const letzte = (await zeilen(v)).at(-1) as unknown as Record<string, number>;
    const [r] = await sql`select public.versorgungsstand(${v.id}) s, public.versorgungsstand(${leer.id}) l`;
    expect(r!["s"]).toEqual({ tag: letzte["tag"], getreide: letzte["getreide"], mehl: letzte["mehl"], kaese: letzte["kaese"] });
    expect(r!["l"]).toBeNull();
    expect(await letzterStand(v.id)).toEqual(r!["s"]); expect(await letzterStand(leer.id)).toBeNull();
    expect(await err(sql`select public.versorgungsstand(null)`)).toMatch(/Dorf fehlt/);
    const kaputt = await err(sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`delete from public.versorgung_tage where seed_id = ${v.id} and art = 'tag'`; await tx`select public.versorgungsstand(${v.id})`; }));
    expect(kaputt).toMatch(/Anfangsbestand ohne Versorgungstag/);
    let frei!: () => void, innen!: () => void; const halt = new Promise<void>((x) => { frei = x; }), drin = new Promise<void>((x) => { innen = x; });
    const umbau = sql.begin(async (tx) => { await tx.unsafe("lock table public.versorgung_tage in access exclusive mode"); innen(); await halt; });
    await drin; const t0 = Date.now();
    try { await expect(letzterStand(v.id)).rejects.toThrow(/lock timeout/); expect(Date.now() - t0).toBeLessThan(4000); } finally { frei(); await umbau; }
  });

  // ---------------------------------------------------------------------------------------------- A Abgleich
  it("A1 Schalter NULL: der Abgleich liest zusätzlich nur den Schalter; Ergebnis und Kasse wie ohne die Versorgung; keine Zeile", async () => {
    const v = await village();
    const r = await sync(v), mitSchalter = [...ops];
    expect(r.settled).toBe(true); expect(r.pending).toBe(false);
    expect(mitSchalter.at(-1)).toBe("rpc versorgung_since"); expect(versorgung()).toEqual(["rpc versorgung_since"]);
    const k = await kasse(v);
    // the same sync without the supply step (its module replaced by nothing): same answer, same statements before it
    vi.doMock("./versorgung.server", () => ({ versorgungAbgleich: async () => ({ status: "aus" }) }));
    mit(); const ohne = await sync(v), opsOhne = [...ops]; vi.doUnmock("./versorgung.server");
    mit(); const wieder = await sync(v);
    expect(wieder).toEqual(ohne); expect(ops).toEqual([...opsOhne, "rpc versorgung_since"]);
    expect(await kasse(v)).toEqual(k); expect(await zeilen(v)).toEqual([]); expect(log).not.toHaveBeenCalled();
  });
  it("A2 Erstaktivierung: Anfangsbestand E9 und alle fälligen Tage, gleich der reinen Rechnung; gebucht erst nach Hochzeit und Steuer", async () => {
    const v = await village(), T = Date.now() - 4 * TAG; await stichtag(T);
    const vor = await sync(v);
    expect(await zeilen(v)).toEqual(await soll(v, T));
    const z = await zeilen(v); expect(z[0]).toMatchObject({ art: "start" }); expect(z.slice(1).every((x) => x.art === "tag")).toBe(true); expect(z).toHaveLength(5);
    expect(versorgung()).toEqual(["rpc versorgung_since", "rpc versorgungsstand", "rpc versorgung_book"]);
    const stelle = (o: string) => ops.lastIndexOf(o);
    expect(stelle("rpc wedding_settle_v2")).toBeGreaterThan(-1); expect(stelle("rpc tax_receipts_book")).toBeGreaterThan(stelle("rpc wedding_settle_v2"));
    expect(ops.indexOf("rpc versorgung_since")).toBeGreaterThan(stelle("rpc tax_receipts_book"));
    expect(vor.settled).toBe(true); expect(log).not.toHaveBeenCalled();
  });
  it("A3 Fortsetzung: ein gebuchter Bestand wird gelesen und weitergeführt, kein zweiter Anfangsbestand; ist nichts fällig, wird nicht gebucht", async () => {
    const v = await village(), T = Date.now() - 5 * TAG; await stichtag(T);
    expect((await schritt(v, { jetzt: Date.now() - 3 * TAG })).status).toBe("gebucht");              // the state of three days ago
    const erste = await zeilen(v); expect(erste.length).toBeLessThan(5);
    mit(); await sync(v);
    const alle = await zeilen(v); expect(alle).toEqual(await soll(v, T)); expect(alle.slice(0, erste.length)).toEqual(erste); expect(alle.filter((z) => z.art === "start")).toHaveLength(1);
    mit(); await sync(v);
    expect(versorgung()).toEqual(["rpc versorgung_since", "rpc versorgungsstand"]);
    expect(await zeilen(v)).toEqual(alle);
  });
  it("A4 Nachholen von 20 Tagen: je Abgleich höchstens sieben, lückenlos, am Ende gleich der einen Rechnung", async () => {
    const v = await village({ ageDays: 24 }), T = Date.now() - 20 * TAG; await stichtag(T);
    const zahl: number[] = [];
    for (let i = 0; i < 4; i++) { await sync(v); zahl.push((await zeilen(v)).filter((z) => z.art === "tag").length); }
    expect(zahl).toEqual([7, 14, 20, 20]);
    expect(await zeilen(v)).toEqual(await soll(v, T));
  });
  it("A5 gleichzeitige Abgleiche desselben Dorfs (zwei, dann acht): jeder Abgleich gelingt, jeder Tag steht genau einmal da", async () => {
    for (const zahl of [2, 8]) {
      const v = await village(), T = Date.now() - 5 * TAG; await stichtag(T);
      const r = await Promise.all(Array.from({ length: zahl }, () => sync(v)));
      expect(r.every((x) => x.settled && !x.pending)).toBe(true);
      await sync(v);
      expect(await zeilen(v)).toEqual(await soll(v, T));
      expect(log).not.toHaveBeenCalled();
    }
  });
  it("A6 ein unvollständiger Abgleich rechnet keine Versorgung: solange Steuertage ausstehen, bleibt sie zurück", async () => {
    const v = await village({ ageDays: 24 }), T = Date.now() - 3 * TAG; await stichtag(T);
    const cut = async (tage: number) => sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`update public.tax_cutover set at = now() - ${tage} * interval '1 day'`; });
    try {
      await cut(12);
      expect((await sync(v)).settled).toBe(false); expect(versorgung()).toEqual([]);
      expect((await sync(v)).settled).toBe(true); expect(await zeilen(v)).toHaveLength(4);
    } finally { await cut(4); }
  });

  // ------------------------------------------------------------------------------------- S Antworten der Buchung
  // the situation arises between the preparation and the booking: the hook changes the database right before versorgung_book
  const kurzVorher = (f: () => Promise<unknown>) => { let einmal = true; mit(async (op) => { if (op.name === "versorgung_book" && einmal) { einmal = false; await f(); } }); };
  const nachher = async (v: V, T: number) => { mit(); await sync(v); expect(await zeilen(v)).toEqual(await soll(v, T)); };

  it("S1 gebucht · aus · kein_dorf · nichts_faellig", async () => {
    const T = Date.now() - 3 * TAG, v = await village(); await stichtag(T);
    kurzVorher(() => stichtag(null));
    expect(await schritt(v)).toEqual({ status: "aus" }); expect(await zeilen(v)).toEqual([]);
    await stichtag(T);
    // the server's clock runs ahead of the database: every prepared day is still open there
    mit(); await stichtag(Date.now() - 2 * H);
    expect(await schritt(v, { jetzt: v.created + 13 * TAG })).toEqual({ status: "nichts_faellig" }); expect(await zeilen(v)).toEqual([]);
    expect(versorgung()).toContain("rpc versorgung_book");
    await stichtag(T);
    expect(await schritt(v)).toEqual({ status: "gebucht" }); expect(await zeilen(v)).toEqual(await soll(v, T));
    expect(await schritt(v)).toEqual({ status: "nichts_faellig" });
    const weg = await village();
    kurzVorher(() => sql.begin(async (tx) => { await tx`select set_config('test.uid', ${weg.owner}, true), set_config('test.role', 'authenticated', true)`; await tx.unsafe("set local role authenticated"); await tx`select public.abandon_village(${weg.id})`; }));
    expect(await schritt(weg)).toEqual({ status: "kein_dorf" });
    expect(log).not.toHaveBeenCalled();
  });
  it("S2 besetzt: kein Warten, der Abgleich ist fertig; der nächste holt nach", async () => {
    const v = await village(), T = Date.now() - 3 * TAG; await stichtag(T); await sync(v); await stichtag(null);
    const w = await village(); await stichtag(T);
    let frei!: () => void; const halt = new Promise<void>((x) => { frei = x; }); let sperre: Promise<unknown> = Promise.resolve();
    kurzVorher(() => new Promise<void>((drin) => { sperre = sql.begin(async (tx) => { await tx`select pg_advisory_xact_lock(public.wedding_lock_key(${w.id}))`; drin(); await halt; }); }));
    const t0 = Date.now(), r = await sync(w);
    expect(r.settled).toBe(true); expect(Date.now() - t0).toBeLessThan(5000);
    expect(ops.filter((o) => o === "rpc versorgung_book")).toHaveLength(1); expect(await zeilen(w)).toEqual([]);
    frei(); await sperre; await nachher(w, T); expect(log).not.toHaveBeenCalled();
  });
  it("S3 ueberholt: der Stand wird neu gelesen und einmal von dort gerechnet; bleibt es dabei, endet der Versuch ohne Schleife", async () => {
    const v = await village(), T = Date.now() - 5 * TAG; await stichtag(T);
    const andererLauf = async (jetzt: number) => { const alt = pg.before; pg.before = null; expect((await schritt(v, { jetzt })).status).toBe("gebucht"); pg.before = alt; };
    kurzVorher(() => andererLauf(Date.now() - 2 * TAG));                                             // books the first days only
    await sync(v);
    expect(versorgung()).toEqual(["rpc versorgung_since", "rpc versorgungsstand", "rpc versorgung_book", "rpc versorgung_since", "rpc versorgungsstand", "rpc versorgung_book"]);
    expect(await zeilen(v)).toEqual(await soll(v, T));
    const w = await village(); let k = 0;
    mit(async (op) => { if (op.name !== "versorgung_book") return; const alt = pg.before, tag = 4 - k++; pg.before = null; expect((await versorgungAbgleich({ id: w.id, input: await loadEconomyInput("europe"), jetzt: Date.now() - tag * TAG })).status).toBe("gebucht"); pg.before = alt; });
    expect(await schritt(w)).toEqual({ status: "ueberholt" }); expect(k).toBe(2);                     // every attempt was overtaken
    await nachher(w, T); expect(log).not.toHaveBeenCalled();
  });
  it("S4 welt_veraltet: die Welt ändert sich vor der Rechnung oder erst vor der Buchung – nichts gebucht; der nächste Abgleich lädt neu und bucht mit dem neuen Weltstand", async () => {
    const T = Date.now() - 3 * TAG; await stichtag(T);
    const a = await village(), input = await loadEconomyInput("europe"); await neueWelt(a);
    mit(); expect(await versorgungAbgleich({ id: a.id, input, jetzt: Date.now() })).toEqual({ status: "welt_veraltet" });
    expect(versorgung()).toEqual(["rpc versorgung_since"]); expect(await zeilen(a)).toEqual([]);
    await nachher(a, T);
    const b = await village(); kurzVorher(() => neueWelt(b));
    const r = await sync(b); expect(r.settled).toBe(true);
    expect(ops.filter((o) => o === "rpc versorgung_book")).toHaveLength(1); expect(await zeilen(b)).toEqual([]);
    await nachher(b, T); expect(log).not.toHaveBeenCalled();
  });
  it("S5 quarantaene: vor der Rechnung und erst vor der Buchung – nichts gebucht; nach der Freigabe holen die Abgleiche jeden Tag lückenlos nach", async () => {
    const v = await village({ ageDays: 20 }), T = Date.now() - 12 * TAG; await stichtag(T);
    await schritt(v, { jetzt: Date.now() - 9 * TAG }); const erste = await zeilen(v); expect(erste.length).toBeGreaterThan(2);
    kurzVorher(() => quarantaene(v));
    expect(await schritt(v)).toEqual({ status: "quarantaene" });
    mit(); expect(await schritt(v)).toEqual({ status: "quarantaene" }); expect(versorgung()).toEqual(["rpc versorgung_since"]);
    expect(await err(sync(v))).toMatch(/quarantined/);                                               // the sync itself stops as before
    expect(await zeilen(v)).toEqual(erste);
    await freigabe(v);
    for (let i = 0; i < 3; i++) await sync(v);
    const alle = await zeilen(v); expect(alle.slice(0, erste.length)).toEqual(erste); expect(alle).toEqual(await soll(v, T));
    expect(alle.map((z) => z.tag)).toEqual(alle.map((_, i) => alle[0]!.tag + i));
  });

  // -------------------------------------------------------------------------------------------- F Fehlerbereich
  it("F1 jeder Fehler der Versorgung bleibt für sich: Schalter, Stand, Buchung, fehlende Funktion, unbekannte Antwort, ungültige Zeilen – Antwort, Kasse und Kauf wie ohne Versorgung; protokolliert mit Art; danach geht es weiter", async () => {
    const v = await village(), nachbar = await village(), T = Date.now() - 3 * TAG;
    const ohne = await sync(v), k = await kasse(v); await stichtag(T);
    const wirf = (name: string) => () => mit((op) => (op.name === name ? "connection lost" : undefined));
    const ersetzt = (text: string) => async () => { mit(); await sql.unsafe(text); };
    const stand = (r: string) => `create or replace function public.versorgungsstand(_seed uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$ select ${r}::jsonb $$`;
    const original = (await sql`select pg_get_functiondef('public.versorgungsstand(uuid)'::regprocedure) a, pg_get_functiondef('public.versorgung_book(uuid, jsonb, bigint, integer)'::regprocedure) b`)[0]!;
    const buchung = (r: string) => `create or replace function public.versorgung_book(_seed uuid, _rows jsonb, _world_rev bigint, _nach_tag integer) returns jsonb language plpgsql security definer set search_path to 'public' as $$ begin ${r} end $$`;
    const faelle: [string, () => unknown, string][] = [
      ["Schalter nicht lesbar", wirf("versorgung_since"), "datenbank"], ["Schalter ohne Zeitpunkt", async () => { mit(); await schalter("SELECT 'infinity'::timestamptz"); }, "datenbank"],
      ["Stand nicht lesbar", wirf("versorgungsstand"), "datenbank"], ["Buchung nicht erreichbar", wirf("versorgung_book"), "datenbank"],
      ["Lesefunktion fehlt (Migration nicht eingespielt)", ersetzt("drop function public.versorgungsstand(uuid)"), "datenbank"],
      ["Stand unvollständig", ersetzt(stand(`'{"tag": 3, "getreide": 5}'`)), "datenbank"], ["Stand negativ", ersetzt(stand(`'{"tag": 3, "getreide": -5, "mehl": 0, "kaese": 0}'`)), "datenbank"],
      ["Stand vor dem ersten Tag", ersetzt(stand(`'{"tag": 1, "getreide": 5, "mehl": 0, "kaese": 0}'`)), "zeilen"],
      ["Stand eines nie gebuchten Tags", ersetzt(stand(`'{"tag": 11, "getreide": 5, "mehl": 0, "kaese": 0}'`)), "zeilen"],
      ["Datenbank weist eine Zeile ab", ersetzt(buchung("raise exception 'versorgung: Zeile 2 ungültig (erhaltung: mehl)';")), "zeilen"],
      ["Datenbankfehler beim Buchen", ersetzt(buchung("return (select 1 / 0)::text::jsonb;")), "datenbank"],
      ["unbekannte Antwort", ersetzt(buchung(`return '{"status": "fertig"}'::jsonb;`)), "datenbank"], ["leere Antwort", ersetzt(buchung("return null;")), "datenbank"],
    ];
    for (const [name, stelle, art] of faelle) {
      log.mockClear(); await stelle();
      try {
        expect(await sync(v), name).toEqual(ohne);
        expect(gemeldet(), name).toEqual([art]);
        expect(await kasse(v), name).toEqual(k); expect(await zeilen(v), name).toEqual([]);
      } finally { await sql.unsafe(original["a"] as string); await sql.unsafe(original["b"] as string); }
      await sql.unsafe("revoke all on function public.versorgungsstand(uuid) from public; grant execute on function public.versorgungsstand(uuid) to service_role"); await stichtag(T);
    }
    // a purchase right after a failed supply booking
    mit((op) => (op.name === "versorgung_book" ? "connection lost" : undefined)); await sync(v);
    expect(await err(sql.begin(async (tx) => { await tx`select set_config('test.uid', ${v.owner}, true), set_config('test.role', 'authenticated', true)`; await tx.unsafe("set local role authenticated");
      await tx`insert into public.gifts (from_seed, to_seed, user_id, kind) values (${v.id}, ${nachbar.id}, ${v.owner}, 'gift')`; }))).toBe("ok");
    expect((await kasse(v)).stand).toBe((k.stand as number) - 25);
    await nachher(v, T);
  });
  it("F2 Zeitgrenze: antwortet die Datenbank der Versorgung nicht, endet der Schritt trotzdem; eine später doch noch ankommende Buchung schadet nicht", async () => {
    const v = await village(), T = Date.now() - 3 * TAG; await stichtag(T);
    let los!: () => void; const haengt = new Promise<void>((x) => { los = x; });
    mit(async (op) => { if (op.name === "versorgung_book") await haengt; });
    const auf = setTimeout(los, 8000);                                                                // so a missing limit fails instead of hanging
    try { expect(await schritt(v, { zeitgrenze: 700 })).toEqual({ status: "fehler", art: "zeit" }); expect(gemeldet()).toEqual(["zeit"]); expect(await zeilen(v)).toEqual([]); }
    finally { clearTimeout(auf); los(); }
    await vi.waitFor(async () => expect((await zeilen(v)).length).toBeGreaterThan(0), { timeout: 5000 });
    await nachher(v, T);
  });
  it("F3 keine Spielwirkung: mit gebuchter Versorgung sind Steuer, Einwohner und Kasse Tag für Tag wie ohne", async () => {
    const v = await village({ ageDays: 16 }), ohne = await sync(v), k = await kasse(v);
    await stichtag(Date.now() - 10 * TAG); await sync(v); await sync(v);
    expect((await zeilen(v)).length).toBeGreaterThan(9);
    const mitV = await sync(v);
    expect(mitV).toEqual(ohne); expect(await kasse(v)).toEqual(k);
    expect((await sql`select anzahl::int a from public.versorgung_pruefung(${v.id}) where pruefung = 'einwohner_wie_steuer'`)[0]!["a"]).toBe(0);
  });
});
