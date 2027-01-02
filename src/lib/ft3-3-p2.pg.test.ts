// FT3-3 P2 (docs/ft3-3-p2-buchungszeilen.md): reading the switch and preparing the booking rows with the server's own
// reads, against a throw-away PostgreSQL with the COMPLETE schema. BUILD_MAIL_TEST_PG=postgres://… ; own database. Never
// point this at a shared or production database.
//
// The delivered switch (NULL on every map) is tested as delivered; an active switch exists in this database only.
// This file never calls versorgung_book: rows are compared with the database's own row check (versorgung_zeile_fehler,
// reads nothing). That the same rows are accepted by the booking is shown in ft3-3-p1.pg.test.ts B1a.
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";
import { ohneSchonfrist } from "./schonfrist.testkit";
import { economyWorldAt } from "@/game/economy-world";
import { inRealm, REALMS } from "@/game/time";
import { gekoppelteZeilen, zulassungenIn } from "@/game/versorgung/zulassungen";
import { WAREN } from "@/game/versorgung/dorftag";
import { zeilenfehler, type Versorgungsstand, type Versorgungszeile } from "@/game/versorgung/versorgungszeilen";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: FT3-3 P2 DB tests must run");
const d = BASE ? describe : describe.skip;

const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null }));
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));
const { loadEconomyInput, calculateTreasury, resetWeddingSwitchCache } = await import("./treasury.server");
(await import("@/game/versorgung/kopplungsstart")).KOPPLUNGSSTART_TEST.alteRegel = true;   // hier rechnet eine öffentliche Karte nach Regelfassung 2
const { schalterNeuPruefen, versorgungStichtag, versorgungVorbereiten } = await import("./versorgung.server");

const H = 3.6e6, TAG = 24 * H, iso = (t: number) => new Date(t).toISOString();
let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0xf35000 + ++n).toString(16).padStart(12, "0")}`;
type V = { id: string; owner: string; created: number };

d("FT3-3 P2: Schalter lesen und Buchungszeilen vorbereiten (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `ft33p2_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql, ops: string[] = [];
  beforeAll(async () => {
    sql = postgres(await buildFullSchema(BASE!, DB), { max: 6, onnotice: () => {} }); await ohneSchonfrist(sql);
    pg.sql = sql;
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`;
      await tx`insert into public.tax_cutover (singleton, at) values (true, now() - interval '4 days') on conflict (singleton) do update set at = excluded.at`; });
    resetWeddingSwitchCache();
  }, 300000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DB); });
  const stichtag = (t: number | null) => sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public'
    as $$ ${t == null ? "SELECT NULL::timestamptz" : `SELECT CASE WHEN _realm = 'europe' THEN timestamptz '${iso(t)}' END`} $$`);
  const mitschrift = async (op: { kind: string; name: string }) => { ops.push(`${op.kind} ${op.name}`); };
  beforeEach(async () => { ops = []; pg.before = mitschrift; await stichtag(null); });
  // P2 only reads: whatever a test did, no supply row exists and nothing was written or booked by the preparation
  afterEach(async () => {
    expect((await sql`select count(*)::int c from public.versorgung_tage`)[0]!["c"]).toBe(0);
    expect(ops.filter((o) => /versorgung_(book|tage)/.test(o))).toEqual([]);
  });

  const village = async (o: { ageDays?: number; realm?: string } = {}): Promise<V> => {
    const id = uid(), owner = uid(), created = Date.now() - (o.ageDays ?? 12) * TAG - 5 * H;
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`;
      await tx.unsafe(`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values ($1, $2, 'Test', $3, $4, 260, $5, $6::timestamptz + interval '321 microseconds')`,
        [id, owner, "Dorf " + n, 500 + ((n >> 1) % 12) * 20, o.realm ?? "europe", iso(created)] as never[]);
      if ((o.realm ?? "europe") === "europe") for (const [i, item] of ["fisher", "hunter", "granary", "herbs"].entries())
        await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, ${item}, 0, ${iso(created + (i + 1) * 8 * H)})`;
    });
    return { id, owner, created };
  };
  const bereite = async (v: V | string, nach: Versorgungsstand | null = null, hoechstens?: number, realm = "europe") =>
    versorgungVorbereiten({ id: typeof v === "string" ? v : v.id, input: await loadEconomyInput(realm), nach, ...(hoechstens ? { hoechstens } : {}) });
  const bereit = async (...a: Parameters<typeof bereite>) => { const r = await bereite(...a); if (r.status !== "bereit") throw new Error(r.status); return r; };
  const stand = (z: Versorgungszeile): Versorgungsstand => ({ tag: z.tag, getreide: z.getreide, mehl: z.mehl, kaese: z.kaese });
  const dbFehler = async (z: unknown, vor: unknown) => (await sql`select public.versorgung_zeile_fehler(${sql.json(z as never)}, ${vor === null ? null : sql.json(vor as never)}) f`)[0]!["f"] as string | null;
  const quarantaene = (v: V) => sql.begin(async (tx) => { await tx.unsafe("set local role service_role"); await tx`select public.wedding_quarantine_set_v2(${v.id}, 'verify_failed', array[0], '{}'::jsonb, 0)`; });
  const freigabe = (v: V) => sql.begin(async (tx) => { await tx.unsafe("set local role service_role"); await tx`select public.wedding_quarantine_release(${v.id}, 'Test: geprüft und freigegeben')`; });

  it("S1 ausgeliefert: der Schalter ist auf jeder Karte NULL; keine Zeile, keine Rechnung, keine weitere Abfrage; der Kassenabgleich liest (seit P3) nur den Schalter", async () => {
    for (const r of [...REALMS, "lab"] as const) expect(await versorgungStichtag(r as (typeof REALMS)[number]), r).toBeNull();
    const v = await village(), input = await loadEconomyInput("europe");
    ops = [];
    expect(await versorgungVorbereiten({ id: v.id, input, nach: null })).toEqual({ status: "aus", zeilen: [] });
    expect(ops).toEqual(["rpc versorgung_since"]);
    ops = [];
    const r = await calculateTreasury(v.id, "europe");
    expect(r.population).toBeGreaterThan(0);
    expect(ops.length).toBeGreaterThan(10); expect(ops.filter((o) => o.includes("versorgung"))).toEqual(["rpc versorgung_since"]);
  });
  it("S1a der letzte Stand wird erst gelesen, wenn Schalter, Weltstand und Quarantäne die Rechnung zulassen", async () => {
    const v = await village(), input = await loadEconomyInput("europe"); let gelesen = 0;
    const nach = async () => { gelesen++; return null; };
    expect((await versorgungVorbereiten({ id: v.id, input, nach })).status).toBe("aus");
    await stichtag(Date.now() - 3 * TAG); await quarantaene(v);
    expect((await versorgungVorbereiten({ id: v.id, input, nach })).status).toBe("quarantaene");
    expect(gelesen).toBe(0);
    await freigabe(v);
    expect((await versorgungVorbereiten({ id: v.id, input, nach })).status).toBe("bereit");
    expect(gelesen).toBe(1);
  });
  it("S2 ist der Schalter nicht lesbar oder kein Zeitpunkt, ist das ein Fehler – nie still „aus“ oder „an“", async () => {
    const v = await village(), input = await loadEconomyInput("europe");
    pg.before = async (op) => (op.name === "versorgung_since" ? "connection lost" : undefined);
    await expect(versorgungVorbereiten({ id: v.id, input, nach: null })).rejects.toThrow(/Schalter nicht lesbar/);
    pg.before = mitschrift;
    await sql.unsafe("create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT 'infinity'::timestamptz $$");
    await expect(versorgungVorbereiten({ id: v.id, input, nach: null })).rejects.toThrow(/keinen Zeitpunkt/);
  });
  it("S4 keine Zwischenphase: Weicht der Zeitpunkt der neuen Regeln vom Stichtag einer öffentlichen Karte ab, bucht der Server ab dem Stichtag nichts; `lab` ist ausgenommen", async () => {
    const { KOPPLUNGSSTART_TEST: start, KOPPLUNGS_SCHALTER } = await import("@/game/versorgung/kopplungsstart"), namen = KOPPLUNGS_SCHALTER as string[], weitere = namen.splice(0), T = Math.floor(Date.now()) - 3 * TAG, log = vi.spyOn(console, "error").mockImplementation(() => {});
    await stichtag(T); start.alteRegel = false;
    try {
      await expect(versorgungStichtag("europe")).rejects.toThrow(/passen nicht zusammen/); start.ab = T - 1; await expect(versorgungStichtag("europe")).rejects.toThrow(/passen nicht zusammen/);
      start.ab = T; expect(await versorgungStichtag("europe")).toBe(T);
      start.ab = null; const bald = Math.floor(Date.now()) + TAG; await stichtag(bald); log.mockClear(); expect(await versorgungStichtag("europe")).toBe(bald); expect(log).toHaveBeenCalledTimes(1);
      await sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT CASE WHEN _realm = 'lab' THEN timestamptz '2026-12-05 00:00:00+00' END $$`);
      expect(await versorgungStichtag("lab")).toBe(Date.UTC(2026, 11, 5)); expect(await versorgungStichtag("europe")).toBeNull();
    } finally { start.ab = null; start.alteRegel = true; namen.push(...weitere); log.mockRestore(); }
  });
  it("S5 gemeinsamer Zeitpunkt: Fehlt der Stichtag der Karte oder nennt ein weiterer Schalter einen anderen Zeitpunkt, bucht der Server ab dem Zeitpunkt nichts, auch nicht auf `lab`; ohne Zeitpunkt fragt er nichts zusätzlich", async () => {
    const k = await import("@/game/versorgung/kopplungsstart"), start = k.KOPPLUNGSSTART_TEST, namen = k.KOPPLUNGS_SCHALTER as string[], bisher = [...namen], log = vi.spyOn(console, "error").mockImplementation(() => {});
    const T = Math.floor(Date.now() / 1000) * 1000 - 3 * TAG, schalter = (wann: number | null) => sql.unsafe(`create or replace function public.test_since(_realm text) returns timestamptz language sql stable as $$ SELECT ${wann === null ? "NULL::timestamptz" : `to_timestamp(${wann / 1000})`} $$; grant execute on function public.test_since(text) to service_role`);
    start.alteRegel = false; namen.length = 0;
    try {
      start.ab = T; for (const r of ["europe", "lab"] as const) await expect(versorgungStichtag(r), r).rejects.toThrow(/passen nicht zusammen/);
      start.ab = Date.now() + TAG; expect(await versorgungStichtag("europe")).toBeNull();
      await stichtag(T); start.ab = T; expect(await versorgungStichtag("europe")).toBe(T);
      namen.push("test_since"); schalterNeuPruefen(); await expect(versorgungStichtag("europe")).rejects.toThrow(/passen nicht zusammen \(test_since\)/); // fehlt
      for (const falsch of [null, T + 1000]) { await schalter(falsch); await expect(versorgungStichtag("europe"), `${falsch}`).rejects.toThrow(/test_since/); }
      await schalter(T); ops = []; expect(await versorgungStichtag("europe")).toBe(T); expect(await versorgungStichtag("europe")).toBe(T); expect(ops.filter((o) => o === "rpc test_since")).toHaveLength(1); // der Erfolg wird kurz gemerkt
      // vor dem Zeitpunkt nur eine Meldung, der Abgleich läuft weiter
      const bald = Math.floor(Date.now() / 1000) * 1000 + TAG; await stichtag(bald); start.ab = bald; log.mockClear(); expect(await versorgungStichtag("europe")).toBe(bald); expect(log).toHaveBeenCalledTimes(1);
      start.ab = null; start.alteRegel = true; ops = []; await versorgungStichtag("europe"); expect(ops).toEqual(["rpc versorgung_since"]);
    } finally { start.ab = null; start.alteRegel = true; namen.length = 0; namen.push(...bisher); schalterNeuPruefen(); log.mockRestore(); await sql.unsafe("drop function if exists public.test_since(text)"); }
  });
  it("S3 der Schalter gilt je Karte: Europa an, ein Dorf auf einer anderen Karte bleibt aus", async () => {
    const T = Math.floor(Date.now()) - 3 * TAG, a = await village(), b = await village({ realm: "asia" });
    await stichtag(T);
    expect(await versorgungStichtag("europe")).toBe(T);
    expect((await bereite(a)).status).toBe("bereit");
    expect(await bereite(b, null, undefined, "asia")).toEqual({ status: "aus", zeilen: [] });
  });
  it("Z1 aktiver Schalter: Anfangsbestand und fällige Tage; jede Zeile besteht die Prüfung der Datenbank; erster Tag und Tagesenden wie in versorgung_book gerechnet", async () => {
    const v = await village({ ageDays: 14 }), T = Date.now() - 9 * TAG;
    await stichtag(T);
    const r = await bereit(v);
    expect(r).toMatchObject({ nachTag: null, weltstand: 0 });
    const [db] = await sql`select greatest(0, floor(extract(epoch from date_trunc('milliseconds', public.versorgung_since(realm)) - date_trunc('milliseconds', created_at)) / 86400))::int + 1 erster,
      floor(extract(epoch from now() - created_at) / 86400)::int letzter from public.seeds where id = ${v.id}`;
    const erster = db!["erster"] as number;
    expect(r.zeilen.map((z) => [z.art, z.tag])).toEqual([["start", erster - 1], ...Array.from({ length: 7 }, (_, i) => ["tag", erster + i])]);
    expect(r.offen).toBe((db!["letzter"] as number) - erster - 6);
    expect(r.zeilen[1]!.esser).toBeGreaterThan(5);
    let vor: Versorgungszeile | null = null;
    for (const z of r.zeilen) {
      expect(await dbFehler(z, vor), `Tag ${z.tag}`).toBeNull(); vor = z;
      expect((await sql`select date_trunc('milliseconds', created_at) + ${z.tag}::int * interval '24 hours' = ${z.bis}::text::timestamptz g from public.seeds where id = ${v.id}`)[0]!["g"]).toBe(true);
    }
    const weiter = await bereit(v, stand(r.zeilen.at(-1)!));
    expect(weiter.zeilen[0]).toMatchObject({ art: "tag", tag: erster + 7 }); expect(weiter).toMatchObject({ nachTag: erster + 6, offen: 0 });
    expect(await dbFehler(weiter.zeilen[0], vor)).toBeNull();
    expect(await bereite(v, stand(weiter.zeilen.at(-1)!))).toEqual({ status: "nichts_faellig", zeilen: [] });
  });
  it("Z3 FT4 E1: Zeilen mit Zulassung im Beleg bestehen die Prüfung der Datenbank unverändert, und die Zulassung lässt sich aus dem gespeicherten Beleg lesen", async () => {
    const v = await village({ ageDays: 14 }), input = await loadEconomyInput("europe"), jetzt = Date.now() + 20 * TAG, dorf = input.seeds.find((s) => s.id === v.id)!;
    const { zeilen } = inRealm("europe", () => gekoppelteZeilen({ dorf, stichtag: jetzt - 6 * TAG, jetzt, nach: null, weltAm: (t) => economyWorldAt(input, t) }));
    expect(zeilen.length).toBeGreaterThan(5);
    for (const [i, z] of zeilen.entries()) expect(await dbFehler(z, zeilen[i - 1] ?? null)).toBeNull();
    const gelesen = (await sql`select (e ->> 'tag')::int tag, (e -> 'beleg' -> 'zuzug' ->> 'haushalte')::int haushalte, (e -> 'beleg' -> 'zuzug' ->> 'bau')::int bau from jsonb_array_elements(${sql.json(zeilen as never)}) e where e -> 'beleg' ? 'zuzug' order by 1`).map((r) => ({ seed_id: v.id, tag: r["tag"], haushalte: r["haushalte"], bau: r["bau"] }));
    expect(gelesen.length).toBeGreaterThan(0); expect(gelesen).toEqual(zulassungenIn(v.id, zeilen));
  });
  it("Z2 die Prüfung im Server und versorgung_zeile_fehler in der Datenbank sagen zu jeder Verfälschung wörtlich dasselbe", async () => {
    const v = await village({ ageDays: 14 });
    await stichtag(Date.now() - 6 * TAG);
    const { zeilen } = await bereit(v), [s, t, u] = zeilen as [Versorgungszeile, Versorgungszeile, Versorgungszeile];
    const b = t.beleg as Record<string, unknown>, w = b["waren"] as Record<string, Record<string, number>>;
    const ohne = (o: object, k: string) => Object.fromEntries(Object.entries(o).filter(([x]) => x !== k));
    const ware = (name: string, x: object, oben: object = {}, beleg: object = {}) => ({ ...t, ...oben, beleg: { ...b, ...beleg, waren: { ...w, [name]: { ...w[name], ...x } } } });
    const faelle: [unknown, unknown][] = [
      [s, null], [t, s], [u, t], [s, t], [t, null], [u, s], [null, s], [[], s], [{ ...t, art: "x" }, s], [ohne(t, "art"), s],
      ...["tag", "getreide", "mehl", "kaese", "esser", "gaeste", "bedarf", "ungedeckt", "regel", "bis", "beleg"].flatMap((k) => [[ohne(t, k), s], [ohne(s, k), null], [{ ...t, [k]: -1 }, s], [{ ...t, [k]: 0.5 }, s], [{ ...t, [k]: "7" }, s], [{ ...t, [k]: 1e17 }, s], [{ ...t, [k]: null }, s]] as [unknown, unknown][]),
      ...["bewohner", "waisen", "grenze", "milch", "waren"].flatMap((k) => [[{ ...t, beleg: ohne(b, k) }, s], [{ ...t, beleg: { ...b, [k]: -1 } }, s], [{ ...t, beleg: { ...b, [k]: 0 } }, s]] as [unknown, unknown][]),
      ...["monat", "tage", "jeTag"].flatMap((k) => [[{ ...s, beleg: ohne(s.beleg, k) }, null], [{ ...s, beleg: { ...s.beleg, [k]: 13 } }, null], [{ ...s, beleg: { ...s.beleg, [k]: 0 } }, null]] as [unknown, unknown][]),
      ...["mehl", "kaese", "gaeste", "bedarf"].map((k) => [{ ...s, [k]: 100 }, null] as [unknown, unknown]),
      ...WAREN.flatMap((k) => [[{ ...t, beleg: { ...b, waren: ohne(w, k) } }, s], ...["erzeugt", "aus", "ein", "verbraucht", "verdorben"].flatMap((f) => [[ware(k, { [f]: w[k]![f]! + 5 }), s], [ware(k, { [f]: "x" }), s],
        [ware(k, { [f]: w[k]![f]! + 5 }, { [k]: Number((t as unknown as Record<string, number>)[k] ?? 0) + 5 }, { milch: 0, grenze: 1e9 }), s]])] as [unknown, unknown][]),
      [ware("mehl", { aus: 5, ein: 5, verbraucht: 0, verdorben: 0 }, { mehl: 0 }), { ...s }], [ware("getreide", { ein: 0, verbraucht: w["getreide"]!["verbraucht"]! + w["getreide"]!["ein"]! }), s],
      [{ ...t, ungedeckt: t.bedarf + 1 }, s], [t, { ...s, esser: s.esser + 1 }], [{ ...t, beleg: { ...b, grenze: Math.max(0, t.getreide - 1) } }, s],
      // the length limit is measured on the database's text form: just below and just above it
      ...[-1, 0, 1].map((x) => { const l = (JSON.stringify({ ...b, y: "" }).match(/[:,]/g)?.length ?? 0) + JSON.stringify({ ...b, y: "" }).length; return [{ ...t, beleg: { ...b, y: "a".repeat(4000 - l + x) } }, s] as [unknown, unknown]; }),
    ];
    const meldungen = new Set<string | null>();
    for (const [z, vor] of faelle) { const hier = zeilenfehler(z, vor); expect(hier, JSON.stringify(z)?.slice(0, 200)).toBe(await dbFehler(z, vor)); meldungen.add(hier); }
    expect(faelle.length).toBeGreaterThan(200); expect(meldungen.size).toBeGreaterThan(40);
    for (const m of [null, "kette", "art", "esser", "monat", "anfangsbestand", "getreidegrenze", "beleg zu groß", "erhaltung: getreide", "herkunft: getreide", "herkunft: kaese"]) expect(meldungen, String(m)).toContain(m);
  }, 60000);
  it("Q1 Hochzeitsquarantäne: keine Zeile, solange sie aktiv ist; danach alle Tage lückenlos nachgeholt, gleich der Rechnung ohne Quarantäne", async () => {
    const v = await village({ ageDays: 16 }), o = await village();
    await stichtag(Date.now() - 12 * TAG);
    const soll = (await bereit(v, null, 31)).zeilen, erste = (await bereit(v, null, 2)).zeilen;
    await quarantaene(v);
    expect(await bereite(v)).toEqual({ status: "quarantaene", zeilen: [] });
    expect(await bereite(v, stand(erste.at(-1)!))).toEqual({ status: "quarantaene", zeilen: [] });
    expect((await bereite(o)).status).toBe("bereit");                                      // another village is not held up
    await freigabe(v);
    const alle = [...erste]; let offen = 1;
    for (let i = 0; offen && i < 5; i++) { const r = await bereit(v, stand(alle.at(-1)!)); alle.push(...r.zeilen); offen = r.offen; }
    expect(alle).toEqual(soll); expect(alle).toHaveLength(13);
    expect(alle.map((z) => z.tag)).toEqual(alle.map((_, i) => alle[0]!.tag + i));
    // a quarantine that cannot be read stops with an error
    pg.before = async (op) => (op.name === "wedding_quarantine" ? "connection lost" : undefined);
    await expect(bereite(v)).rejects.toThrow(/quarantine unavailable/);
  });
  it("W1 veralteter Weltstand: Eingaben von vor einer Straßenlöschung geben keine Zeile; neu gelesen geht es mit dem neuen Weltstand weiter", async () => {
    const v = await village(), T = Date.now() - 4 * TAG;
    await stichtag(T);
    const alt = await loadEconomyInput("europe");
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.village_world_rev (seed_id, rev) values (${v.id}, 3)`; });
    expect(await versorgungVorbereiten({ id: v.id, input: alt, nach: null })).toEqual({ status: "welt_veraltet", zeilen: [] });
    expect(await bereit(v)).toMatchObject({ weltstand: 3 });
  });
  it("W2 fehlende Voraussetzungen: ohne Weltstand ein Fehler, Dorf nicht in der Welt ‚kein_dorf‘, Stichtag in der Zukunft ‚nichts_faellig‘", async () => {
    const v = await village();
    await stichtag(Date.now() - 4 * TAG);
    const { worldRev: _w, ...ohne } = await loadEconomyInput("europe");
    await expect(versorgungVorbereiten({ id: v.id, input: ohne as never, nach: null })).rejects.toThrow(/Weltstand fehlt/);
    expect(await bereite(uid())).toEqual({ status: "kein_dorf", zeilen: [] });
    await stichtag(Date.now() + 4 * TAG);
    expect(await bereite(v)).toEqual({ status: "nichts_faellig", zeilen: [] });
  });
});
