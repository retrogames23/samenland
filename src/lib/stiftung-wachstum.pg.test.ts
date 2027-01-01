// Migration 0234 (Stiftung mit Wachstum, docs/stiftung-wachstum.md) against a throw-away PostgreSQL with the complete schema. BUILD_MAIL_TEST_PG=postgres://…
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { stiftGrowthHours, stiftNeuSince, stiftOpenLock, stiftPrice, type StiftRow } from "@/game/stiftung";
import { GELDPAKET_SINCE, GELDPAKET_TEST } from "@/game/geldpaket";
import { REALMS } from "@/game/time";
import { clearPlanCaches, planDemandCfg } from "@/game/world";
import { CLIENT_PROTOCOL as C } from "./client-protocol";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";

const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null }));
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));
const { loadEconomyInput, resetWeddingSwitchCache } = await import("./treasury.server");
(await import("@/game/versorgung/kopplungsstart")).KOPPLUNGSSTART_TEST.alteRegel = true;   // hier rechnet eine öffentliche Karte nach Regelfassung 2
const { schreibeFort } = await import("./fortschreibung.server");
const { KOPPLUNG_TEST } = await import("@/game/versorgung/kopplung");

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: Stiftung DB tests must run");
const d = BASE ? describe : describe.skip, D = 864e5, H = 3.6e6, iso = (t: number) => new Date(t).toISOString(), id = (n: number) => `00000000-0000-0000-0000-${(0xf58000 + n).toString(16).padStart(12, "0")}`;
const TAG = "0234_stiftung_wachstum", M = migration(TAG), skript = (n: string) => readFileSync(new globalThis.URL(`../../docs/sql/0234/${n}.sql`, import.meta.url), "utf8"), RUECK = skript("ruecknahme");
type J = Record<string, unknown>;

d("Migration 0234", () => {
  const DB = `stiftneu_${process.pid}_${Date.now()}`; let sql: postgres.Sql, eins: postgres.Sql;
  const probe = async (...s: string[]) => { let m = "ok"; await sql.begin(async (tx) => { try { for (const x of s) await tx.savepoint((sp) => sp.unsafe(x)); } catch (e) { m = (e as Error).message; } throw new Error("zurück"); }).catch((e: Error) => { if (e.message !== "zurück") throw e; }); return m; };
  const zustand = async () => ((await eins.unsafe(skript("zustand"))) as unknown as J[][]).flat().find((r) => "zustand" in r)!;
  const schalter = (wann: string) => sql.unsafe(`create or replace function public.stift_neu_since(_realm text) returns timestamptz language sql immutable set search_path to 'public' as $$ SELECT CASE WHEN _realm = 'europe' THEN ${wann} END $$`);
  beforeAll(async () => { const url = await buildFullSchema(BASE!, DB, "0233_apply_0230_0231_0232_ritterlauf"); sql = postgres(url, { max: 4, onnotice: () => {} }); eins = postgres(url, { max: 1, onnotice: () => {} }); }, 300000);
  afterAll(async () => { KOPPLUNG_TEST.clear(); for (const k of Object.keys(GELDPAKET_TEST)) delete GELDPAKET_TEST[k]; await sql?.end(); await eins?.end(); await dropDatabase(BASE!, DB); });

  it("eine Anweisung; ändert nur die beiden Funktionen, setzt den Zeitpunkt des Geldpakets, schreibt keine Zeile; wiederholbar und rücknehmbar", async () => {
    expect(journalTags()).toContain(TAG); expect(M).not.toContain("statement-breakpoint"); expect(M.replace(/--.*$/gm, "").trim()).toMatch(/^DO \$samenland_0234_stiftung\$[\s\S]*END \$samenland_0234_stiftung\$;$/);
    const vor = await zustand(); expect(vor["zustand"]).toBe("davor");
    for (const kaputt of ["create function public.stift_neu(_seed uuid) returns boolean language sql as 'select true'", "alter function public.stift_open(uuid, text, integer) rename to stift_open_x", "do $x$ begin execute replace(pg_get_functiondef('public.stift_open(uuid,text,integer)'::regprocedure), '4 *', '5 *'); end $x$"]) expect(await probe(kaputt, M)).toMatch(/^0234: .*Nichts geändert/);
    expect(await probe(M, RUECK, M)).toBe("ok"); await sql.unsafe(M); await sql.unsafe(M);
    const nach = await zustand(); expect(nach).toMatchObject({ zustand: "danach", schalter: "SELECT CASE WHEN coalesce(_realm, '') <> '' THEN timestamptz '2027-01-09 00:00:00+00' END", katalog: vor["katalog"] });
    for (const r of [...REALMS, null]) expect(((await sql`select public.stift_neu_since(${r}) t`)[0]!["t"] as Date | null)?.getTime() ?? null).toBe(stiftNeuSince(r)); expect(GELDPAKET_SINCE).toBe(Date.UTC(2027, 0, 9));
    const recht = await sql`select f.proname f, r.rolname r from pg_proc f, pg_roles r where f.proname in ('stift_neu', 'stift_neu_since') and r.rolname in ('anon', 'authenticated', 'service_role') and has_function_privilege(r.oid, f.oid, 'EXECUTE') order by 1, 2`; expect(recht.map((x) => `${x["f"]} ${x["r"]}`)).toEqual(["stift_neu_since service_role"]);
    expect(await probe("create or replace function public.stift_neu_since(_realm text) returns timestamptz language sql immutable set search_path to 'public' as $$ SELECT now() $$", RUECK)).toMatch(/anderen Zeitpunkt/);
    expect(await probe(RUECK, RUECK)).toBe("ok");
    // villages with an owner: the run needs 6 hours before the instant, the rollback only works before it (the instant moved into the past here)
    const besitz = "set local session_replication_role = replica; insert into public.seeds (id, user_id, owner, name, x, y, realm) values ('00000000-0000-0000-0000-000000f58fff', '00000000-0000-0000-0000-000000f58ffe', 'T', 'Frist', 500, 500, 'europe'); set local session_replication_role = origin", alt = (x: string) => x.replaceAll("2027-01-09 00:00:00+00", "2020-01-01 00:00:00+00");
    expect(await probe(besitz, RUECK, alt(M))).toMatch(/mindestens 6 Stunden/); expect(await probe(RUECK, alt(M))).toBe("ok"); expect(await probe(RUECK, alt(M), besitz, alt(RUECK))).toMatch(/gilt schon/);
  });

  it("Öffnen: ohne Stichtag wie heute; ab dem Stichtag 7 Tagessteuern und schon nach voller Bezahlung; Vorrang, Material und Abschluss unverändert; Code und Datenbank entscheiden gleich", async () => {
    const NOW = Date.now(), T = iso(NOW - 40 * D); let n = 0;
    await sql.unsafe(`create or replace function public.stift_since(_realm text) returns timestamptz language sql immutable set search_path to 'public' as $$ select timestamptz '${T}' $$`); await sql.unsafe(`create or replace function public.resources_since(_realm text) returns timestamptz language sql immutable set search_path to 'public' as $$ select timestamptz '${T}' $$`);
    const replika = (f: (tx: postgres.TransactionSql) => Promise<unknown>) => sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await f(tx); });
    /** Waage 1 opened; `bezahlt` = fully paid, material not in yet, so it does not stand */
    const dorf = async (bezahlt: boolean, realm = "europe") => { const v = id(++n), o = id(500 + n);
      await replika(async (tx) => { await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${v}, ${o}, 'Test', ${"Dorf " + n}, ${100 + n * 45}, 140, ${realm}, ${iso(NOW - 60 * D)})`; await tx`insert into public.village_sites (seed_id, way, certified_at) values (${v}, 'grain', ${iso(NOW - 59 * D)})`;
        await tx`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at, version) values (${v}, 58, 50, 10, 500, ${iso(NOW - D)}, 1)`; await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v}, ${o}, 'test_money', -9000, '2026-11-01T00:00:00Z')`;
        await tx`insert into public.civic_stages (seed_id, item, price, budget, need_wood, need_stone, build_days, wood_got, stone_got, kontor_spent, opened_at, funded_at) values (${v}, 'waage1', 12000, 0, 60, 40, 14, 60, 39, 0, ${iso(NOW - 3 * D)}, ${bezahlt ? iso(NOW - 2 * D) : null})`; });
      await sql`select public.resource_refresh_try(${v}, ${iso(NOW).slice(0, 10)}::date)`; return { v, o, realm }; };
    type V = Awaited<ReturnType<typeof dorf>>;
    const spieler = (v: V, q: string) => sql.begin(async (tx) => { await tx`select set_config('test.uid', ${v.o}, true), set_config('test.role', 'authenticated', true)`; await tx.unsafe("set local role authenticated"); return (await tx.unsafe(`select ${q} r`))[0]!["r"] as J; }).catch((e: Error) => e.message);
    const oeffnen = (v: V) => spieler(v, `public.stift_open('${v.v}', 'waage', ${C})`), karte = async (v: V) => (await spieler(v, `public.stift_overview('${v.v}', ${C})`)) as J & { waage: J };
    const code = async (v: V) => { const civic = (await sql`select item, price, funded_at from public.civic_stages where seed_id = ${v.v}`).map((r) => ({ item: r["item"] as "waage1", price: r["price"] as number, funded_at: r["funded_at"] ? (r["funded_at"] as Date).toISOString() : null }));
      return stiftOpenLock({ realm: v.realm, seed: { bought: [] }, bau: "waage", rows: [] as StiftRow[], civic, civicPaid: 0, lastTax: 500, now: Date.now() })?.why ?? null; };
    const a = await dorf(true), b = await dorf(false), asien = await dorf(true, "asia"); expect(await oeffnen(a)).toBe("bau missing"); expect(await code(a)).toBe("bau"); expect(await karte(a)).toMatchObject({ neu: false, price: 2000, waage: { built: false, lock: "bau" } });
    await schalter(`timestamptz '${iso(NOW + D)}'`); GELDPAKET_TEST["europe"] = NOW + D; expect(await oeffnen(a)).toBe("bau missing"); expect(await code(a)).toBe("bau");   // a date ahead changes nothing yet
    await schalter(`timestamptz '${iso(NOW - H)}'`); GELDPAKET_TEST["europe"] = NOW - H;
    expect(await karte(a)).toMatchObject({ neu: true, price: stiftPrice(500, true), waage: { built: true, lock: null } }); expect(await code(a)).toBeNull(); expect(await oeffnen(a)).toEqual({ bau: "waage", nr: 1, price: 3500 });
    expect(await oeffnen(b)).toBe("bau missing"); expect(await code(b)).toBe("bau"); expect(await oeffnen(asien)).toBe("bau missing"); expect(await code(asien)).toBe("bau"); expect(await spieler(a, `public.stift_open('${a.v}', 'spital', ${C})`)).toBe("bau missing");
    // paying and closing: the unchanged path, the site keeps its reserved stone, the end is 14 days after the close; the growth counts from the close
    await replika(async (tx) => { await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${a.v}, 'wood', 200, 'prod', 't-w', now()), (${a.v}, 'stone', 200, 'prod', 't-s', now())`; });
    expect(await spieler(a, `public.stift_deposit('${a.v}', 'waage', 1, 3500, ${C})`)).toMatchObject({ paid: 3500, funded: true }); const zu = (await spieler(a, `public.stift_close('${a.v}', 'waage', 0, ${C})`)) as J; expect(zu).toMatchObject({ kontor: 0, store: { wood: 30, stone: 20 } });
    const z = await sql`select item, created_at from public.purchases where seed_id = ${a.v}`, at = Date.parse(zu["done"] as string), s = { realm: "europe" as const, bought: z.map((r) => ({ item: r["item"] as string, at: (r["created_at"] as Date).getTime() })) };
    expect(Date.parse(zu["until"] as string)).toBe(at + 14 * D); expect(stiftGrowthHours(s, at + 14 * D)).toBeCloseTo(33.6, 6); expect(stiftGrowthHours(s, at + 90 * D)).toBeCloseTo(33.6, 6);
  }, 120000);

  it("Nahrungskopplung (FT4 E1): ein gestiftetes Dorf wird Tag für Tag gebucht, wächst schneller als dasselbe Dorf ohne neue Regel, ohne Mangel und ohne Verdrängung; Einwohner und Steuer passen zusammen", async () => {
    const T = Date.UTC(2026, 9, 1), JETZT = Date.UTC(2026, 11, 20), since = planDemandCfg.since; planDemandCfg.since = Date.UTC(2026, 0, 1); clearPlanCaches(); KOPPLUNG_TEST.add("us-west"); pg.sql = sql;
    try {
      await sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT CASE WHEN _realm = 'us-west' THEN timestamptz '${iso(T)}' END $$`);
      // one village, founded 1 July, booked twice from 1 October on: with the rule in force, then (rows removed) with the new one
      const C1 = Date.UTC(2026, 6, 1), kauf: [string, number][] = [["fisher", 1], ["hunter", 2], ["granary", 3], ["herbs", 4], ["stift:spital:1", 80], ["stift:waage:1", 82], ["stift:spital:2", 92], ["stift:waage:2", 95], ["stift:spital:3", 107], ["stift:waage:3", 109]], v = id(900), realm = "us-west" as const;
      await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.tax_cutover (singleton, at) values (true, ${iso(T)}) on conflict (singleton) do update set at = excluded.at`; await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${v}, ${v}, 'Test', 'Zwilling', 512, 300, ${realm}, ${iso(C1)})`; for (const [item, tag] of kauf) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v}, ${v}, ${item}, 0, ${iso(C1 + tag * D)})`; });
      resetWeddingSwitchCache(); const ende: number[] = [];
      for (const neu of [false, true]) {
        if (neu) { GELDPAKET_TEST[realm] = T; await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`delete from public.versorgung_tage where seed_id = ${v}`; await tx`delete from public.tax_receipts where seed_id = ${v}`; }); }
        const r = await schreibeFort({ id: v, input: await loadEconomyInput(realm), stichtag: T, jetzt: JETZT, ende: Infinity }); expect(r).toMatchObject({ status: "fertig", tage: 80 });
        const z = await sql`select v.tag, v.ungedeckt::float8 u, v.beleg, t.households h from public.versorgung_tage v join public.tax_receipts t on t.seed_id = v.seed_id and t.day = v.tag where v.seed_id = ${v} and v.art = 'tag' order by v.tag`; expect(z).toHaveLength(80); expect(z.filter((x) => x["u"] > 0)).toEqual([]);
        const h = z.flatMap((x) => ((x["beleg"] as { zuzug?: { haushalte: number } }).zuzug ? [(x["beleg"] as { zuzug: { haushalte: number } }).zuzug.haushalte] : [])); expect(h.every((x, i) => !i || x >= h[i - 1]!)).toBe(true); ende.push(h.at(-1)!);   // admissions: one row only on a day that changes them
      }
      expect(ende[1]).toBeGreaterThan(ende[0]!); expect(await sql`select pruefung from public.versorgung_pruefung() where (art = 'fehler' or pruefung = 'einwohner_wie_steuer') and anzahl > 0`).toHaveLength(0);
    } finally { KOPPLUNG_TEST.clear(); delete GELDPAKET_TEST["us-west"]; planDemandCfg.since = since; clearPlanCaches(); }
  }, 300000);
});
