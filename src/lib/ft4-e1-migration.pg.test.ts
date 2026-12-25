// FT4 E1 (docs/ft4-e1-migration.md): migration 0221 (zuzug_staende, dorftag_book), its read-only checks and the rollback,
// against throw-away PostgreSQL databases with the COMPLETE schema. BUILD_MAIL_TEST_PG=postgres://… ; own databases.
// Never point this at a shared or production database.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: FT4 E1 migration tests must run");
const d = BASE ? describe : describe.skip;
const MIG = "0221_ft4_e1_dorftag", skript = (n: string) => readFileSync(new globalThis.URL(`../../docs/sql/${n}.sql`, import.meta.url), "utf8");
const TAG = 864e5, iso = (t: number) => new Date(t).toISOString(), NULLSCHALTER = "SELECT NULL::timestamptz";
type Q = postgres.Sql; type Z = Record<string, unknown>;
const err = async (p: PromiseLike<unknown>) => { try { await p; return "kein Fehler"; } catch (e) { return (e as Error).message; } };
const NEU = "p.proname in ('zuzug_staende', 'dorftag_book')", RUECK = "0221/03_ruecknahme";

it("Journal und Dateien passen zusammen: eine Anweisung, keine Transaktionsbefehle, kein CASCADE, Prüfpaket vollständig", () => {
  const tags = journalTags(), m = migration(MIG), code = (t: string) => t.replace(/--.*$/gm, "");
  expect(tags.indexOf(MIG)).toBe(tags.indexOf("0220_apply_0219_ft3_3_versorgungsstand") + 1);
  for (const t of [m, skript(RUECK)]) { expect(code(t).match(/^DO \$/gm)).toHaveLength(1); expect(code(t)).not.toMatch(/\b(COMMIT|ROLLBACK|CASCADE|CONCURRENTLY|TRUNCATE)\b|^BEGIN;/m); expect(t).not.toContain("statement-breakpoint"); }
  expect(code(m)).not.toMatch(/\b(DROP|ALTER|INSERT|UPDATE|DELETE|CREATE (OR REPLACE|TABLE|INDEX|TRIGGER|POLICY))\b/);
  // the checks before the run ask word for word what the migration asks
  const pruef = (t: string) => t.slice(t.indexOf("SELECT * FROM (VALUES"), t.indexOf(") AS x(pruefung, ist, soll)"));
  expect(pruef(m).length).toBeGreaterThan(3000); expect(pruef(skript("0221/01_vorher"))).toBe(pruef(m)); expect(pruef(skript("0221/02_nachher"))).toBe(pruef(m));
  for (const n of ["01_vorher", "02_nachher", "04_ruecknahme_pruefung", "05_zeilen"]) { const t = code(skript("0221/" + n)).trim(); expect(t).toMatch(/^BEGIN TRANSACTION READ ONLY;/); expect(t).toMatch(/ROLLBACK;$/); }
});

d("Migration 0221 (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `ft4e1m_${process.pid}_${Date.now()}`; let q: Q, n = 0;
  beforeAll(async () => { q = postgres(await buildFullSchema(BASE!, DB, "0220_apply_0219_ft3_3_versorgungsstand"), { max: 1, onnotice: (m) => notiz.push(String(m["message"])) }); }, 300000);
  afterAll(async () => { await q?.end(); await dropDatabase(BASE!, DB); });
  const notiz: string[] = [];
  const lies = async (name: string) => (await q.unsafe(skript(name))) as unknown as Z[][];
  const zustand = async () => (await lies("0221/01_vorher")).flat().find((r) => "zustand" in r)!;
  const katalog = async (name = "0221/01_vorher") => (await lies(name)).flat().find((r) => "katalog" in r)!["katalog"];
  /** every row of every table in public, and every function with its rights */
  const alles = async () => {
    const t = (await q`select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' order by 1`).map((x) => x["relname"] as string), z: string[] = [];
    for (const x of t) z.push(`${x} ${(await q.unsafe(`select count(*) || ' ' || coalesce(md5(string_agg(t::text, '|' order by t::text)), '') z from public."${x}" t`))[0]!["z"]}`);
    return [...z, ...(await q`select p.oid::regprocedure || ' ' || md5(pg_get_functiondef(p.oid)) || coalesce(p.proacl::text, '') z from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' order by 1`).map((x) => x["z"] as string)];
  };
  /** run `f` in a transaction that is always undone: each case starts from the state before the migration */
  const probe = async (f: () => Promise<void>) => { await q.unsafe("begin"); try { await f(); } finally { await q.unsafe("rollback"); } };
  const versuch = async (text: string) => { await q.unsafe("savepoint v"); const e = await err(q.unsafe(text)); await q.unsafe("rollback to savepoint v"); return e; };
  const uid = () => `00000000-0000-0000-0000-${(0xf42000 + ++n).toString(16).padStart(12, "0")}`;
  const dorf = async (tage: number) => { const id = uid(), t0 = Date.now() - tage * TAG - 36e5; await q.unsafe("set local session_replication_role = replica");
    await q.unsafe("insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values ($1, $2, 'Test', $3, $4, 260, 'europe', $5)", [id, uid(), "Dorf " + n, 400 + n, iso(t0)] as never[]); await q.unsafe("set local session_replication_role = origin"); return { id, t0 }; };
  const schalter = (t: string) => q.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$${t}$$`);
  const waren = Object.fromEntries(["getreide", "mehl", "brot", "fisch", "wild", "kaese"].map((w) => [w, { erzeugt: 0, aus: 0, ein: 0, verbraucht: 0, verdorben: 0 }]));

  it("Erstinstallation: genau zwei Funktionen kommen dazu, sonst ändert sich nichts; vorher „davor“, nachher „danach“", async () => {
    const v = await lies("0221/01_vorher"), pruef = v.find((r) => r[0] && "ok" in r[0])!;
    expect(await zustand()).toMatchObject({ zustand: "davor", fingerabdruck: null }); expect(pruef).toHaveLength(10); expect(pruef.filter((r) => r["ok"] !== true)).toEqual([]);
    const davor = await alles(), k = await katalog();
    await q.unsafe(migration(MIG));
    const danach = await alles(); expect(davor.filter((x) => !danach.includes(x))).toEqual([]);
    expect(danach.filter((x) => !davor.includes(x)).map((x) => x.split("(")[0])).toEqual(["dorftag_book", "zuzug_staende"]);
    const nach = await lies("0221/02_nachher"), f = nach.find((r) => r[0] && "funktion" in r[0])!;
    expect(nach.flat().find((r) => "zustand" in r)).toMatchObject({ zustand: "danach", ausfuehrbar_fuer: null }); expect(nach.find((r) => r[0] && "ok" in r[0])!.every((r) => r["ok"] === true)).toBe(true);
    expect(f.map((r) => [r["security_definer"], r["ausfuehren"]])).toEqual([[true, "service_role"], [true, "service_role"]]); expect(f.every((r) => String(r["einstellungen"]).startsWith("search_path=public"))).toBe(true);
    expect(await katalog("0221/02_nachher")).toBe(k); expect((await q`show search_path`)[0]!["search_path"]).toBe('"$user", public');
    for (const p of ["ft3-3-p1/zustand", "ft3-3-p3/zustand"]) expect((await lies(p)).flat().find((r) => "zustand" in r)).toMatchObject({ zustand: "danach" });   // 0215 and 0219 still recognise themselves
    expect((await lies("0221/05_zeilen")).flat().find((r) => "zeilen" in r)).toMatchObject({ zeilen: "0", zulassungen: "0" });
  }, 60000);

  it("Wiederholung: der zweite Lauf erkennt den Stand und tut nichts, auch wenn inzwischen Versorgung läuft", async () => {
    const vor = await alles(); notiz.length = 0; await q.unsafe(migration(MIG)); expect(notiz.join()).toContain("0221: bereits eingespielt"); expect(await alles()).toEqual(vor);
    await probe(async () => { await schalter("SELECT now()"); notiz.length = 0; await q.unsafe(migration(MIG)); expect(notiz.join()).toContain("bereits eingespielt"); });
  }, 60000);

  it("Rechte: anon, authenticated und sandbox_exec führen nichts aus, der Server beides; auch bei den Standardrechten der Plattform", async () => {
    await q.unsafe(skript(RUECK));
    await probe(async () => {
      await q.unsafe("do $$ begin if not exists (select 1 from pg_roles where rolname = 'sandbox_exec') then create role sandbox_exec nologin bypassrls; end if; end $$; alter default privileges in schema public grant execute on functions to anon, authenticated, service_role, sandbox_exec");
      await q.unsafe(migration(MIG));
      const r = await q.unsafe(`select r.rolname, p.proname, has_function_privilege(r.oid, p.oid, 'EXECUTE') darf from pg_proc p, pg_roles r where ${NEU} and r.rolname in ('anon', 'authenticated', 'sandbox_exec', 'service_role')`);
      expect(r).toHaveLength(8); for (const x of r) expect(x["darf"], `${x["rolname"]} ${x["proname"]}`).toBe(x["rolname"] === "service_role");
      for (const rolle of ["anon", "authenticated", "sandbox_exec"]) for (const s of ["select public.zuzug_staende('europe')", "select public.dorftag_book(null, '[]', '{}', 0, null)"]) expect(await versuch(`set local role ${rolle}; ${s}`)).toMatch(/permission denied for function/);
      await q.unsafe("set local role service_role"); expect((await q.unsafe("select public.zuzug_staende('europe') j"))[0]!["j"]).toEqual([]); expect(await versuch("select * from public.versorgung_tage")).toMatch(/permission denied/); await q.unsafe("reset role");
      // a right granted later is seen by the check, by a second run and by the rollback
      await q.unsafe("grant execute on function public.dorftag_book(uuid, jsonb, jsonb, bigint, integer) to authenticated");
      expect(await versuch(migration(MIG))).toMatch(/0221: dorftag_book oder zuzug_staende ist schon vorhanden und weicht ab/); expect(await versuch(skript(RUECK))).toMatch(/Rücknahme 0221: Funktionen oder Rechte weichen ab/);
    });
    await probe(async () => { await q.unsafe("alter default privileges in schema public grant execute on functions to pg_monitor"); expect(await versuch(migration(MIG))).toMatch(/0221: Funktionen oder Rechte wie nicht vorgesehen/); });
  }, 60000);

  it("falscher Ausgangszustand: jeder Fall bricht mit Nennung der Stelle ab und lässt nichts zurück", async () => {
    const vor = await alles(), faelle: [string, string, RegExp][] = [
      ["nur eine der beiden", "create function public.zuzug_staende(_realm text) returns jsonb language sql as $$ select null::jsonb $$", /schon vorhanden und weicht ab/],
      ["fremde Überladung", "create function public.dorftag_book(_seed uuid) returns jsonb language sql as $$ select null::jsonb $$", /schon vorhanden und weicht ab/],
      ["Steuerbuchung geändert", "create or replace function public.tax_receipts_book(_seed uuid, _rows jsonb, _world_rev bigint) returns jsonb language plpgsql security definer set search_path to 'public' as $$ begin return null; end $$", /unerwarteter Ausgangszustand – tax_receipts_book: /],
      ["Steuerbuchung für Spieler offen", "grant execute on function public.tax_receipts_book(uuid, jsonb, bigint) to authenticated", /unerwarteter Ausgangszustand – tax_receipts_book: /],
      ["zweite Steuerbuchung", "create function public.tax_receipts_book(_seed uuid) returns jsonb language sql as $$ select null::jsonb $$", /unerwarteter Ausgangszustand – tax_receipts_book: /],
      ["Versorgungsbuchung ohne SECURITY DEFINER", "alter function public.versorgung_book(uuid, jsonb, bigint, integer) security invoker", /unerwarteter Ausgangszustand – Versorgung: Tabelle/],
      ["Tabellenrecht an versorgung_tage", "grant insert on public.versorgung_tage to authenticated", /unerwarteter Ausgangszustand – Versorgung: Tabelle/],
      ["versorgungsstand fehlt", "drop function public.versorgungsstand(uuid)", /versorgungsstand \(0219\): fehlt/],
      ["Weltprüfung geändert", "alter function public.economy_world_check(uuid, bigint) set search_path to 'public', 'pg_temp'", /unerwarteter Ausgangszustand – economy_world_check: /],
      ["Spalte an tax_receipts", "alter table public.tax_receipts add column fremd integer", /unerwarteter Ausgangszustand – tax_receipts: Spalten/],
      ["Wächter ausgeschaltet", "alter table public.tax_receipts disable trigger tax_receipts_sync_guard", /unerwarteter Ausgangszustand – tax_receipts: Spalten/],
      ["Stichtag gesetzt", "create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$SELECT now()$$", /Stichtag je Karte: SELECT now\(\) statt keiner/],
      ["anderer Eigentümer", "do $$ begin create role fremd_ft4 nologin; end $$; grant create on schema public to fremd_ft4; alter table public.seeds owner to fremd_ft4", /ein Eigentümer für alle Tabellen und Buchungen: nein/],
    ];
    for (const [name, stoerung, meldung] of faelle) await probe(async () => {
      await q.unsafe(stoerung); expect(await versuch(migration(MIG)), name).toMatch(meldung);
      const p = await q.unsafe(`select count(*)::int a from pg_proc p where ${NEU}`); expect(p[0]!["a"], name).toBe(/weicht ab$/.test(meldung.source) ? 1 : 0);
    });
    await probe(async () => { const v = await dorf(3); await q.unsafe("set local session_replication_role = replica"); await q.unsafe("insert into public.versorgung_tage (seed_id, tag, art, bis, getreide, mehl, kaese, esser, gaeste, bedarf, ungedeckt, beleg, regel) values ($1, 1, 'tag', now(), 0, 0, 0, 1, 0, 0, 0, '{}', 1)", [v.id] as never[]); await q.unsafe("set local session_replication_role = origin");
      expect(await versuch(migration(MIG))).toMatch(/0221: versorgung_tage ist nicht leer/); });
    expect(await alles()).toEqual(vor); expect((await zustand())["zustand"]).toBe("davor");
  }, 120000);

  /** a village whose first supply day is due, with the rows and the tax line of that day */
  const lage = async () => {
    const v = await dorf(2), bis1 = v.t0 + TAG, bis2 = v.t0 + 2 * TAG; await schalter(`SELECT timestamptz '${iso(v.t0 + TAG / 2)}'`);
    return { v, bis1, bis2 };
  };
  const buche = (id: string, rows: unknown, steuer: unknown, nach: number | null) => q.unsafe("select public.dorftag_book($1, $2::text::jsonb, $3::text::jsonb, 0, $4) j", [id, JSON.stringify(rows), JSON.stringify(steuer), nach] as never[]).then((r) => r[0]!["j"] as Z);
  const steuer = (day: number, bis: number, o: Z = {}) => ({ day, population: 0, households: 0, income: 7, assessed_at: iso(bis), version: 1, ...o });
  const stand = async (id: string) => (await q.unsafe("select (select count(*)::int from public.versorgung_tage where seed_id = $1) versorgung, (select count(*)::int from public.tax_receipts where seed_id = $1) steuer", [id] as never[]))[0]!;
  /** the opening stock and the first supply day of an empty village: the smallest rows versorgung_zeile_fehler accepts */
  const zeilen = (bis1: number, zuzug: boolean) => { const z = { esser: 0, gaeste: 0, bedarf: 0, ungedeckt: 0, getreide: 0, mehl: 0, kaese: 0, regel: 1 };
    return [{ ...z, tag: 0, art: "start", bis: iso(bis1 - TAG), beleg: { monat: 12, tage: 0, jeTag: 0 } }, { ...z, tag: 1, art: "tag", bis: iso(bis1), beleg: { waren, bewohner: 0, waisen: 0, grenze: 0, milch: 0, ...(zuzug ? { zuzug: { haushalte: 3, bau: 4 } } : {}) } }]; };

  it("Buchen: ein Dorftag ganz oder gar nicht – scheitert die Steuer, ist auch die Versorgung nicht gebucht; ohne Stichtag bucht nichts", async () => {
    await q.unsafe(migration(MIG));
    await probe(async () => {
      const { v, bis1, bis2 } = await lage(), rows = zeilen(bis1, true), sp = async (f: () => Promise<unknown>) => { await q.unsafe("savepoint s"); const e = await err(f()); await q.unsafe("rollback to savepoint s"); expect(await stand(v.id)).toEqual({ versorgung: 0, steuer: 0 }); return e; };
      await q.unsafe("insert into public.tax_cutover (singleton, at) values (true, now() - interval '30 days') on conflict (singleton) do nothing");
      expect(await sp(() => buche(v.id, rows, steuer(1, bis1, { income: -1 }), null))).toMatch(/tax_receipts_income_check/);           // the database refuses the tax row
      expect(await sp(() => buche(v.id, rows, steuer(1, bis1, { households: null }), null))).toMatch(/tax booking row incomplete/);
      expect(await sp(() => buche(v.id, rows, steuer(2, bis1), null))).toMatch(/nicht denselben Tag/); expect(await sp(() => buche(v.id, rows, steuer(1, bis2), null))).toMatch(/nicht denselben Tag/);
      expect(await sp(() => buche(v.id, rows, steuer(1, bis1, { population: 5 }), null))).toMatch(/dieselben Einwohner/); expect(await sp(() => buche(v.id, rows, null, null))).toMatch(/nicht denselben Tag/);
      expect(await sp(() => buche(v.id, [...rows, { ...rows[1], tag: 2 }], steuer(1, bis1), null))).toMatch(/genau ein Versorgungstag/);
      expect(await sp(async () => { await q.unsafe("insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at) values ($1, 1, 0, 0, 7, $2)", [v.id, iso(bis1)] as never[]); await buche(v.id, rows, steuer(1, bis1), null); })).toMatch(/Steuertag 1 ist schon gebucht/);
      await q.unsafe("savepoint aus"); await schalter(NULLSCHALTER); expect(await buche(v.id, rows, steuer(1, bis1), null)).toMatchObject({ status: "aus" }); expect(await stand(v.id)).toEqual({ versorgung: 0, steuer: 0 }); await q.unsafe("rollback to savepoint aus");
      // the good day: both, once; a repeat books nothing and says so
      expect(await buche(v.id, rows, steuer(1, bis1), null)).toMatchObject({ status: "gebucht", letzter_tag: 1 }); expect(await stand(v.id)).toEqual({ versorgung: 2, steuer: 1 });
      expect(await buche(v.id, rows, steuer(1, bis1), null)).toMatchObject({ status: "ueberholt" }); expect(await stand(v.id)).toEqual({ versorgung: 2, steuer: 1 });
      expect((await q.unsafe("select public.zuzug_staende('europe') j"))[0]!["j"]).toEqual([{ seed_id: v.id, letzter: 1, zulassungen: [[1, 3, 4]] }]); expect((await q.unsafe("select public.zuzug_staende('europe-4') j"))[0]!["j"]).toEqual([]);
    });
  }, 60000);

  it("Rücknahme: bricht bei gespeicherter Zulassung, bei jedem Stichtag und bei abweichender Funktion ab; sonst stellt sie den Stand davor her und lässt sich wiederholen", async () => {
    const mit = await alles(), k = await katalog();
    await probe(async () => {
      const { v, bis1 } = await lage(); expect(await versuch(skript(RUECK))).toMatch(/eine Karte hat einen Stichtag/);                    // active map, nothing booked yet
      await q.unsafe("insert into public.tax_cutover (singleton, at) values (true, now() - interval '30 days') on conflict (singleton) do nothing");
      await buche(v.id, zeilen(bis1, true), steuer(1, bis1), null); expect(await versuch(skript(RUECK))).toMatch(/1 gespeicherte Zulassungen/);
      await schalter(NULLSCHALTER); expect(await versuch(skript(RUECK))).toMatch(/1 gespeicherte Zulassungen/);                            // data alone is enough
    });
    await probe(async () => { await schalter("SELECT timestamptz '2099-01-01'"); expect(await versuch(skript(RUECK))).toMatch(/Stichtag/); });
    for (const s of ["alter function public.zuzug_staende(text) set search_path to 'public', 'pg_temp'", "drop function public.zuzug_staende(text)", "create function public.zuzug_staende() returns jsonb language sql as $$ select null::jsonb $$"])
      await probe(async () => { await q.unsafe(s); expect(await versuch(skript(RUECK))).toMatch(/Funktionen oder Rechte weichen ab/); });
    await probe(async () => { await q.unsafe("create view public.haengt_daran as select public.zuzug_staende('europe') j"); expect(await versuch(skript(RUECK))).toMatch(/other objects depend on it/); });   // no CASCADE
    expect(await alles()).toEqual(mit);
    const p = (await lies("0221/04_ruecknahme_pruefung")).flat(); expect(p.find((r) => "zustand" in r)).toMatchObject({ zustand: "danach" }); expect(p.find((r) => "stichtag" in r)).toMatchObject({ stichtag: "keiner" });
    await q.unsafe(skript(RUECK)); expect((await zustand())["zustand"]).toBe("davor"); expect(await katalog("0221/04_ruecknahme_pruefung")).toBe(k);
    expect(await alles()).toEqual(mit.filter((x) => !/^(dorftag_book|zuzug_staende)\(/.test(x)));
    notiz.length = 0; await q.unsafe(skript(RUECK)); expect(notiz.join()).toContain("nichts getan");
    await q.unsafe(migration(MIG)); expect(await alles()).toEqual(mit);                                                                    // and forward again
  }, 60000);

  it("Rücknahme wartet auf eine laufende Buchung und sieht deren Zulassung", async () => {
    const u = new globalThis.URL(BASE!); u.pathname = `/${DB}`; const b = postgres(u.toString(), { max: 1, onnotice: () => {} }), id = uid();
    try {
      await b.unsafe("begin; set local session_replication_role = replica");
      await b.unsafe("insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values ($1, $2, 'Test', 'Dorf W', 700, 260, 'europe', now() - interval '3 days')", [id, uid()] as never[]);
      await b.unsafe("insert into public.versorgung_tage (seed_id, tag, art, bis, getreide, mehl, kaese, esser, gaeste, bedarf, ungedeckt, beleg, regel) values ($1, 1, 'tag', now(), 0, 0, 0, 1, 0, 0, 0, '{\"zuzug\":{\"haushalte\":1,\"bau\":1}}', 1)", [id] as never[]);
      const r = err(q.unsafe(skript(RUECK))); await new Promise((f) => setTimeout(f, 400)); await b.unsafe("commit"); expect(await r).toMatch(/1 gespeicherte Zulassungen/); expect((await zustand())["zustand"]).toBe("danach");
    } finally { await b.unsafe("rollback").catch(() => {}); await b.end(); }
  }, 60000);
});
