// Begegnungspaket (migration 0184) against a throw-away PostgreSQL with the COMPLETE schema (full-schema.testkit.ts).
// BUILD_MAIL_TEST_PG=postgres://… ; own database, dropped afterwards. The switch compares with now(): the test database
// overrides encounter_pack_since AFTER the migration ran (lab: long active, europe: not yet) so both sides of the
// instant are tested at any date; the delivered dates themselves are pinned in M1 and in begegnungspaket.test.ts.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";
import { ENCOUNTERS, PACK_ANSWERS, RES_PAUSE_DAYS, choiceOf, choicesOf, type EventKey } from "@/game/encounters";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: Begegnungspaket DB tests must run");
const d = BASE ? describe : describe.skip;
const TAG = "0184_begegnungspaket", COMPANION = "0185_begleitmigration_0185";
type J = Record<string, unknown>;
type V = { id: string; owner: string };
let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0xb00000 + ++n).toString(16).padStart(12, "0")}`;
const fns = async (q: postgres.Sql) => new Map((await q`select p.oid::regprocedure::text f, md5(pg_get_functiondef(p.oid)) || '|' || coalesce(p.proacl::text, '') h
  from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace where ns.nspname = 'public' and p.prokind = 'f'`).map((r) => [r["f"] as string, r["h"] as string]));

d("Begegnungspaket (0184)", () => {
  const DB = `bp_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql;
  let before = new Map<string, string>(), after = new Map<string, string>();
  let vorher: J[] = [], nachher: J[] = [], delivered: Record<string, string> = {};

  const village = async (realm: string, rank = 5): Promise<V> => {
    const id = uid(), owner = uid();
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${owner}, 'T', ${"Dorf " + n}, ${100 + n}, 300, ${realm}, now() - interval '100 days')`;
      await tx`insert into public.village_sites (seed_id, way, certified_at) values (${id}, 'grain', now() - interval '99 days')`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, 'test_money', -5000, now() - interval '90 days')`;
      await tx`insert into public.rank_certificates (seed_id, rank, citizens, ways, certified_at) values (${id}, ${rank}, 0, 0, now())`;
    });
    return { id, owner };
  };
  /** One answer as the trusted server books it; returns the booked cost or the guard's message. */
  const book = (v: V, event: string, choice: string) => sql.begin(async (tx) => {
    await tx`select set_config('test.role', 'service_role', true)`;
    return Number((await tx`insert into public.encounters (seed_id, user_id, event, choice) values (${v.id}, ${v.owner}, ${event}, ${choice}) returning cost`)[0]!["cost"]);
  }).then((c) => c as number | string, (e: Error) => e.message);
  /** Let `hours` pass for the village's stored answers (the visitor gap is six hours). */
  const pass = (v: V, hours: number) => sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`update public.encounters set created_at = created_at - make_interval(hours => ${hours}) where seed_id = ${v.id}`; });
  /** An answer stored earlier (before the pack), as it lies in the table. */
  const stored = (v: V, event: string, choice: string, cost: number, hoursAgo: number) => sql.begin(async (tx) => { await tx`set local session_replication_role = replica`;
    await tx`insert into public.encounters (seed_id, user_id, event, choice, cost, created_at) values (${v.id}, ${v.owner}, ${event}, ${choice}, ${cost}, now() - make_interval(hours => ${hoursAgo}))`; });
  const boons = async (v: V) => Number((await sql`select public.active_boons(${v.id}, clock_timestamp()) c`)[0]!["c"]);
  const rows = async (v: V) => Number((await sql`select count(*) c from public.encounters where seed_id = ${v.id}`)[0]!["c"]);
  const stock = async (v: V) => { const r = (await sql`select public.resource_stock(${v.id}, 'wood') w, public.resource_stock(${v.id}, 'stone') s`)[0]!; return [Number(r["w"]), Number(r["s"])]; };
  const ledger = async (v: V) => (await sql`select resource, amount from public.resource_ledger where seed_id = ${v.id} and kind = 'encounter' order by at, resource desc`).map((r) => `${r["resource"]}:${r["amount"]}`);
  const spent = async (v: V) => Number((await sql`select coalesce(sum(cost), 0) c from public.encounters where seed_id = ${v.id}`)[0]!["c"]);
  const journal = async (tags: string[]) => {
    await sql.unsafe("create schema if not exists drizzle; create table if not exists drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)");
    for (const t of tags) await sql`insert into drizzle.__drizzle_migrations (hash, created_at) values (${createHash("sha256").update(migration(t)).digest("hex")}, ${Date.now()})`;
  };
  /** Every row a check file returns; `map` moves instants in its text (controlled dates instead of the calendar). */
  const paketRows = async (file: string, map: (text: string) => string = (x) => x) => {
    const text = readFileSync(new globalThis.URL(`../../docs/sql/0184/${file}`, import.meta.url), "utf8");
    expect(text).toMatch(/^BEGIN TRANSACTION READ ONLY;$/m);
    expect(text.trimEnd().endsWith("ROLLBACK;")).toBe(true);
    expect(text.replace(/--.*$/gm, "").replace(/'[^']*'/g, "''")).not.toMatch(/\b(insert|update|delete|create|alter|drop|grant|revoke|truncate|commit)\b/i);
    expect(text).toContain(createHash("sha256").update(migration(TAG)).digest("hex"));
    const run = map(text);
    const conn = await sql.reserve();
    let sets: J[][];
    try { sets = (await conn.unsafe(run).simple()) as unknown as J[][]; } finally { conn.release(); }
    return sets.flat().filter((r) => r && typeof r === "object" && typeof r["art"] === "string");
  };
  const paket = async (file: string) => (await paketRows(file)).filter((r) => r["art"] === "pruefung");

  beforeAll(async () => {
    const tags = journalTags(), at = tags.indexOf(TAG);
    expect(at).toBeGreaterThan(0);
    expect(tags.slice(at, at + 2)).toEqual([TAG, COMPANION]);
    expect(migration(COMPANION)).toBe("SELECT 1;");
    sql = postgres(await buildFullSchema(BASE!, DB, tags[at - 1]), { max: 6, onnotice: () => {} });
    await journal(tags.slice(0, at));
    before = await fns(sql);
    vorher = await paket("01_vorher.sql");
    // the file as it is, on the database as the journal builds it: its three sample villages are public but have no
    // owner, so the public instant (passed) does not stop it
    await sql.unsafe(migration(TAG));
    await sql.unsafe(migration(COMPANION));
    await journal([TAG, COMPANION]);
    after = await fns(sql);
    for (const r of ["lab", "europe", "asia-2"]) delivered[r] = ((await sql`select public.encounter_pack_since(${r}) t`)[0]!["t"] as Date).toISOString();
    nachher = await paket("02_nachher.sql");
    delivered["null"] = ((await sql`select public.encounter_pack_since(null) t`)[0]!["t"] as Date).toISOString();
    // from here on: lab is long past its instant, europe has not reached it (see the header)
    await sql.unsafe(`create or replace function public.encounter_pack_since(_realm text) returns timestamptz language sql immutable set search_path to 'public'
      as $f$ select case when _realm = 'lab' then timestamptz '2026-01-01 00:00:00+00' else timestamptz '2100-01-04 00:00:00+00' end $f$`);
  }, 240000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DB); });

  it("M1 Migration: Schalter, Wirkungstabelle, nur der Wächter und active_boons ändern sich; zweimal einspielbar; Prüfpaket", async () => {
    expect(delivered).toEqual({ lab: "2026-12-03T00:00:00.000Z", europe: "2026-12-04T00:00:00.000Z", "asia-2": "2026-12-04T00:00:00.000Z", null: "2100-01-04T00:00:00.000Z" });
    expect([...before].filter(([f, h]) => after.get(f) !== h).map(([f]) => f).sort()).toEqual(["active_boons(uuid,timestamp with time zone)", "encounter_guard()"]);
    expect([...after.keys()].filter((f) => !before.has(f)).sort()).toEqual(["encounter_pack_since(text)", "encounter_resources(uuid,text,integer,integer)"]);
    const fx = (await sql`select event, choice, growth::float8 g, hours, min_cost from public.boon_effects order by event, choice`).map((r) => `${r["event"]}:${r["choice"]}:${r["g"]}:${r["hours"]}:${r["min_cost"]}`);
    // the eleven of the table (min_cost 0, unchanged) and the three new answers with their price as threshold
    const eleven = (Object.keys(ENCOUNTERS) as EventKey[]).flatMap((e) => choicesOf(e).map((c) => ({ e, c, f: choiceOf(e, c)!.fx as { h?: number; growth?: number } })).filter((x) => x.f.growth).map((x) => `${x.e}:${x.c}:${x.f.growth}:${x.f.h}:0`));
    const three = Object.entries(PACK_ANSWERS).flatMap(([e, cs]) => Object.entries(cs).filter(([, p]) => p.fx).map(([c, p]) => `${e}:${c}:${p.fx!.growth}:${p.fx!.h}:${p.cost}`));
    expect(eleven.length).toBe(11);
    expect(fx).toEqual([...eleven, ...three].sort());
    expect(vorher.length).toBeGreaterThanOrEqual(5);
    // (once the public instant has passed, the package says so — the only check that may then be false)
    expect(vorher.filter((c) => c["ok"] !== true).map((c) => c["pruefung"])).toEqual(Date.now() >= Date.parse("2026-12-04T00:00:00Z") ? ["der öffentliche Stichtag, 04.12.2026 00:00 UTC, liegt noch in der Zukunft"] : []);
    const nach = nachher;
    expect(nach.length).toBeGreaterThanOrEqual(8);
    expect(nach.filter((c) => c["ok"] !== true).map((c) => `${c["pruefung"]} / ${c["befund"]}`)).toEqual([]);
    // the migration applied again changes nothing (it returns early and re-states the same definitions)
    const guard = (await sql`select md5(pg_get_functiondef('public.encounter_guard()'::regprocedure)) h`)[0]!["h"];
    await sql.unsafe(migration(TAG));
    expect((await sql`select md5(pg_get_functiondef('public.encounter_guard()'::regprocedure)) h`)[0]!["h"]).toBe(guard);
    await sql.unsafe(`create or replace function public.encounter_pack_since(_realm text) returns timestamptz language sql immutable set search_path to 'public'
      as $f$ select case when _realm = 'lab' then timestamptz '2026-01-01 00:00:00+00' else timestamptz '2100-01-04 00:00:00+00' end $f$`);
  });

  it("V1 vor dem Stichtag: die fünf Antworten kosten nichts und wirken nicht; keine Obergrenze; kein Rohstoffgeschäft", async () => {
    const v = await village("europe");
    for (const [e, c] of [["merchant", "inn"], ["fair", "visit"], ["harvest", "feast"], ["merchant", "market"], ["fair", "stall"]] as const) {
      expect(await book(v, e, c), `${e}:${c}`).toBe(0);
      await pass(v, 7);
    }
    expect(await boons(v)).toBe(0);
    expect(await ledger(v)).toEqual([]);
    // seven boons at once: nothing is refused before the instant
    for (const [e, c] of [["journeyman", "settle"], ["widow", "shelter"], ["surveyor", "map"], ["orphan", "adopt"], ["monk", "copy"], ["ruin", "shrine"], ["journeyman", "host"]] as const) {
      expect(typeof (await book(v, e, c)), `${e}:${c}`).toBe("number");
      await pass(v, 7);
    }
    expect(await boons(v)).toBe(7);
  });

  it("B1 ab dem Stichtag: Preise der fünf Antworten; die drei Wachstumsantworten zählen als Bonus; Ablehnungen bleiben kostenlos", async () => {
    const v = await village("lab");
    for (const [e, c, cost] of [["merchant", "inn", 15], ["fair", "visit", 20], ["harvest", "feast", 20]] as const) {
      expect(await book(v, e, c), `${e}:${c}`).toBe(cost);
      await pass(v, 7);
    }
    expect(await boons(v)).toBe(3);
    for (const [e, c] of [["merchant", "pass"], ["fair", "stay"], ["harvest", "store"]] as const) { expect(await book(v, e, c)).toBe(0); await pass(v, 7); }
    expect(await boons(v)).toBe(3);
    // 72 hours: after three days the first of them has ended
    await pass(v, 72 - 6 * 7 + 1);
    expect(await boons(v)).toBe(2);
    // the eleven keep their prices
    expect(await book(v, "journeyman", "host")).toBe(30);
    // a stored free answer from before the instant is no boon (nothing acts backwards)
    const o = await village("lab");
    await stored(o, "merchant", "inn", 0, 10); await stored(o, "harvest", "feast", 0, 20); await stored(o, "fair", "visit", 0, 30);
    expect(await boons(o)).toBe(0);
  });

  it("A1 Obergrenze: bei sechs laufenden Boni ist jede Antwort mit Wachstumsbonus gesperrt – bezahlt, kostenlos oder mit Geld; Ablehnungen und Rohstoffe bleiben offen", async () => {
    const v = await village("lab");
    for (const [e, c] of [["journeyman", "settle"], ["widow", "shelter"], ["surveyor", "map"], ["orphan", "adopt"], ["monk", "copy"]] as const) { expect(typeof (await book(v, e, c))).toBe("number"); await pass(v, 7); }
    expect(await book(v, "merchant", "inn")).toBe(15);   // the sixth: a new answer counts like the old ones
    await pass(v, 7);
    expect(await boons(v)).toBe(6);
    const n0 = await rows(v), m0 = await spent(v);
    for (const [e, c] of [["journeyman", "host"], ["ruin", "shrine"], ["fair", "visit"], ["harvest", "feast"], ["gast", "frei"], ["stoerer", "dulden"], ["lichtstube", "reigen"], ["wedding", "feast"]] as const)
      expect(await book(v, e, c), `${e}:${c}`).toMatch(/boons full|no wedding|too soon|not now/);
    // the three answers named in the release are refused for the limit itself
    for (const [e, c] of [["gast", "frei"], ["stoerer", "dulden"], ["journeyman", "host"], ["fair", "visit"]] as const) expect(await book(v, e, c), `${e}:${c}`).toMatch(/boons full/);
    expect([await rows(v), await spent(v)]).toEqual([n0, m0]);
    // refusals and narrative answers stay open, and so does a resource deal
    expect(await book(v, "journeyman", "pass")).toBe(0); await pass(v, 7);
    expect(await book(v, "gast", "streng")).toBe(0); await pass(v, 7);
    expect(await book(v, "merchant", "market")).toBe(60); await pass(v, 7);
    expect(await boons(v)).toBe(6);
    // a place frees itself when a boon ends: merchant:inn runs 72 hours
    await pass(v, 72 - 4 * 7 + 1);
    expect(await boons(v)).toBe(5);
    expect(await book(v, "journeyman", "host")).toBe(30);
  });

  it("A2 laufende Boni werden nicht gekürzt: acht Boni aus der Zeit vor dem Stichtag zählen weiter, nur neue sind gesperrt", async () => {
    const v = await village("lab");
    for (const [e, c, cost] of [["journeyman", "settle", 80], ["widow", "shelter", 40], ["surveyor", "map", 40], ["orphan", "adopt", 20], ["monk", "copy", 45], ["ruin", "shrine", 60], ["lichtstube", "reigen", 0], ["stoerer", "dulden", -10]] as const)
      await stored(v, e, c, cost, 10);
    expect(await boons(v)).toBe(8);
    expect(await book(v, "journeyman", "host")).toMatch(/boons full/);
    expect(await rows(v)).toBe(8);   // nothing removed, nothing changed
    expect(await boons(v)).toBe(8);
    await pass(v, 111);   // 121 hours: monk, ruin, lichtstube (120 h) and stoerer (96 h) have ended
    expect(await boons(v)).toBe(4);
    expect(await book(v, "journeyman", "host")).toBe(30);
  });

  it("C1 Rohstoffgeschäft: Preis, Gutschrift ins Lager, gemeinsame Pause von 14 Tagen für Händler und Jahrmarkt", async () => {
    const v = await village("lab");
    await sql`select public.resource_refresh_try(${v.id}, (now() at time zone 'utc')::date)`;
    const [w0, s0] = (await stock(v)) as [number, number];
    // spend some stock first so the delivery fits whatever the production of 100 days filled
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${v.id}, 'wood', ${-Math.min(w0, 40)}, 'build', 't1', now()), (${v.id}, 'stone', ${-Math.min(s0, 20)}, 'build', 't1', now())`; });
    const [w1, s1] = (await stock(v)) as [number, number];
    expect(await book(v, "merchant", "market")).toBe(60);
    expect(await stock(v)).toEqual([w1 + 12, s1 + 6]);
    expect(await ledger(v)).toEqual(["wood:12", "stone:6"]);
    await pass(v, 7);
    // the fair inside the pause: refused, nothing booked, no money
    const m0 = await spent(v), n0 = await rows(v);
    expect(await book(v, "fair", "stall")).toMatch(/resource pause/);
    expect(await book(v, "merchant", "market")).toMatch(/resource pause/);
    expect([await spent(v), await rows(v), (await ledger(v)).length]).toEqual([m0, n0, 2]);
    // the growth answers of both visitors stay open during the pause
    expect(await book(v, "fair", "visit")).toBe(20); await pass(v, 7);
    expect(await book(v, "merchant", "inn")).toBe(15);
    // one hour before the pause ends still refused, afterwards the fair delivers
    await pass(v, RES_PAUSE_DAYS * 24 - 7 - 7 - 1);
    expect(await book(v, "fair", "stall")).toMatch(/resource pause/);
    await pass(v, 2);
    expect(await book(v, "fair", "stall")).toBe(50);
    expect(await ledger(v)).toEqual(["wood:12", "stone:6", "wood:10", "stone:5"]);
    expect(await stock(v)).toEqual([w1 + 22, s1 + 11]);
    // never an Ankauf from a delivery
    expect(Number((await sql`select count(*) c from public.purchases where seed_id = ${v.id} and item like 'ankauf:%' and created_at > now() - interval '1 hour'`)[0]!["c"])).toBe(0);
  });

  it("C2 die Pause beginnt nur mit einem bezahlten Geschäft: Ablehnung, Wachstumsantwort und eine frühere kostenlose Antwort lösen sie nicht aus", async () => {
    const v = await village("lab");
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${v.id}, 'wood', -30, 'build', 't1', now()), (${v.id}, 'stone', -15, 'build', 't1', now())`; }).catch(() => {});
    await stored(v, "merchant", "market", 0, 48);   // before the pack: free, no deal
    await stored(v, "fair", "stall", 0, 40);
    expect(await book(v, "merchant", "pass")).toBe(0); await pass(v, 7);
    expect(await book(v, "fair", "stay")).toBe(0); await pass(v, 7);
    expect(await book(v, "merchant", "inn")).toBe(15); await pass(v, 7);
    expect(await book(v, "fair", "stall")).toBe(50);
    await pass(v, 7);
    expect(await book(v, "merchant", "market")).toMatch(/resource pause/);
  });

  it("C3 Lagergrenze: nur was hineinpasst wird gutgeschrieben; passt nichts, wird nichts gebucht und keine Pause beginnt", async () => {
    const v = await village("lab");
    await sql`select public.resource_refresh_try(${v.id}, (now() at time zone 'utc')::date)`;
    const cap = async (r: string) => Number((await sql`select public.resource_cap(${v.id}, ${r}, now()) c`)[0]!["c"]);
    const fill = async (wood: number, stone: number) => { const [w, s] = (await stock(v)) as [number, number], cw = await cap("wood"), cs = await cap("stone");
      await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) select ${v.id}::uuid, r, m, 'build', ref, now() from (values ('wood', ${Math.floor(cw) - wood - w}::int, ${"f" + ++n}), ('stone', ${Math.floor(cs) - stone - s}::int, ${"g" + n})) x(r, m, ref) where m <> 0`; }); };   // a store that is full already needs no row
    await fill(0, 0);   // full to the brim
    const n0 = await rows(v);
    expect(await book(v, "merchant", "market")).toMatch(/store full/);
    expect([await rows(v), (await ledger(v)).length]).toEqual([n0, 0]);
    await fill(4, 20);   // room for 4 wood and 20 stone
    expect(await book(v, "merchant", "market")).toBe(60);   // no pause had begun
    expect(await ledger(v)).toEqual(["wood:4", "stone:6"]);
    const [w, s] = await stock(v);
    expect([w, s]).toEqual([Math.floor(await cap("wood")), Math.floor(await cap("stone")) - 14]);
  });

  it("R1 Rechte: Spieler rufen weder den Schalter noch das Rohstoffgeschäft auf und buchen keine Antwort selbst", async () => {
    const v = await village("lab");
    const tryAs = (role: string, q: string) => sql.begin(async (tx) => { await tx`select set_config('test.uid', ${v.owner}, true), set_config('test.role', ${role}, true)`; await tx.unsafe(`set local role ${role}`); return tx.unsafe(q); }).then(() => "ok", (e: Error) => e.message);
    for (const role of ["anon", "authenticated"]) {
      expect(await tryAs(role, `select public.encounter_resources('${v.id}', 'x', 12, 6)`), role).toMatch(/permission denied/);
      expect(await tryAs(role, `select public.encounter_pack_since('lab')`), role).toMatch(/permission denied/);
      expect(await tryAs(role, `insert into public.encounters (seed_id, user_id, event, choice) values ('${v.id}', '${v.owner}', 'merchant', 'market')`), role).toMatch(/server only|permission denied|row-level security/);
      expect(await tryAs(role, `select public.active_boons('${v.id}', now())`), role).toMatch(/permission denied/);
    }
    expect(await ledger(v)).toEqual([]);
  });

  it("G1 Einspielsperre: nach dem öffentlichen Stichtag bricht die Migration mit öffentlichen Dörfern ab; nur mit Lab-Dörfern (Lab-Ausnahme) lässt sie sich einspielen", async () => {
    // the delivered text, with the public instant moved into the past (now() cannot be moved)
    const PUB = "DECLARE pub constant timestamptz := timestamptz '2026-12-04 00:00:00+00';";
    expect(migration(TAG).split(PUB).length).toBe(2);
    const late = migration(TAG).replace(PUB, "DECLARE pub constant timestamptz := timestamptz '2020-01-01 00:00:00+00';");
    const tags = journalTags(), name = `${DB}_g`;
    const q = postgres(await buildFullSchema(BASE!, name, tags[tags.indexOf(TAG) - 1]), { max: 1, onnotice: () => {} });
    try {
      const seed = (realm: string) => q.begin(async (tx) => {
        await tx`set local session_replication_role = replica`;
        await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${uid()}, ${uid()}, 'T', ${"Dorf " + realm}, 300, 300, ${realm}, '2026-11-01T00:00:00Z')`;
      });
      await seed("lab"); await seed("europe");
      const fnsBefore = await fns(q);
      expect(await q.unsafe(late).then(() => "", (e: Error) => e.message)).toMatch(/öffentliche Stichtag 2026-12-04 00:00 UTC ist erreicht/);
      expect(await fns(q)).toEqual(fnsBefore);
      // the unchanged file refuses it just the same once the real instant has passed (a public village WITH an owner)
      if (Date.now() >= Date.parse("2026-12-04T00:00:00Z")) {
        expect(await q.unsafe(migration(TAG)).then(() => "", (e: Error) => e.message)).toMatch(/öffentliche Stichtag 2026-12-04 00:00 UTC ist erreicht/);
        expect(await fns(q)).toEqual(fnsBefore);
      }
      // without the owned public village it applies: the lab village and the journal's three ownerless sample villages
      // (public, on "europe") do not stop it — the pack then simply acts on lab from the moment it is applied
      await q.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`delete from public.seeds where realm is distinct from 'lab' and user_id is not null`; });
      expect((await q`select count(*)::int n from public.seeds where realm is distinct from 'lab' and user_id is null`)[0]!["n"]).toBe(3);
      await q.unsafe(late);
      expect(((await q`select public.encounter_pack_since('lab') t`)[0]!["t"] as Date).toISOString()).toBe("2026-12-03T00:00:00.000Z");
      expect(((await q`select public.encounter_pack_since('europe') t`)[0]!["t"] as Date).toISOString()).toBe("2026-12-04T00:00:00.000Z");
    } finally { await q.end(); await dropDatabase(BASE!, name); }
  }, 240000);

  it("G3 Die Prüfung auf Antworten mit Preis fragt nicht nach dem Besitzer: auch ein besitzerloses Dorf stoppt die Migration", async () => {
    // public instant moved into the past, so the calendar check is passed for want of an owned public village — the
    // stock check then finds a priced answer of the pack on an OWNERLESS public village, dated after that instant
    const PUB_AT = "2026-12-04 00:00:00+00";
    const past = migration(TAG).replaceAll(PUB_AT, "2020-01-02 00:00:00+00");
    const tags = journalTags(), name = `${DB}_o`;
    const q = postgres(await buildFullSchema(BASE!, name, tags[tags.indexOf(TAG) - 1]), { max: 1, onnotice: () => {} });
    try {
      const sample = (await q`select id from public.seeds where user_id is null and realm = 'europe' order by name limit 1`)[0]!["id"] as string;
      expect((await q`select count(*)::int n from public.seeds where user_id is not null`)[0]!["n"]).toBe(0);
      const fnsBefore = await fns(q);
      await q.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.encounters (seed_id, user_id, event, choice, cost, created_at) values (${sample}, ${uid()}, 'merchant', 'inn', 15, now())`; });
      expect(await q.unsafe(past).then(() => "", (e: Error) => e.message)).toMatch(/seit dem Paketzeitpunkt ihrer Karte tragen gespeicherte Antworten des Pakets schon einen Preis/);
      expect(await fns(q)).toEqual(fnsBefore);
      // the same answer without a price is no obstacle
      await q.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`update public.encounters set cost = 0 where seed_id = ${sample}`; });
      await q.unsafe(past);
      expect(((await q`select public.encounter_pack_since('europe') t`)[0]!["t"] as Date).toISOString()).toBe("2020-01-02T00:00:00.000Z");
    } finally { await q.end(); await dropDatabase(BASE!, name); }
  }, 240000);

  it("G2 Einspielen im Fenster zwischen Lab-Stichtag und öffentlichem Stichtag, mit Lab- und öffentlichen Dörfern: läuft durch, lab wirkt ab dem Einspielen, öffentliche Dörfer bleiben unverändert; nach dem öffentlichen Stichtag Abbruch", async () => {
    // Controlled instants instead of the system clock: the delivered text with both instants moved.
    //   window: lab instant long past (2020-01-01), public instant far ahead (2099-01-01)
    //   late:   both instants past (2020-01-01, 2020-01-02)
    const LAB_AT = "2026-12-03 00:00:00+00", PUB_AT = "2026-12-04 00:00:00+00";
    expect(migration(TAG).split(LAB_AT).length).toBe(3);   // the guard and the switch
    expect(migration(TAG).split(PUB_AT).length).toBe(3);   // the guard and the switch
    const moved = (lab: string, pub: string) => migration(TAG).replaceAll(LAB_AT, lab).replaceAll(PUB_AT, pub);
    const windowText = moved("2020-01-01 00:00:00+00", "2099-01-01 00:00:00+00"), lateText = moved("2020-01-01 00:00:00+00", "2020-01-02 00:00:00+00");
    const tags = journalTags(), name = `${DB}_w`, main = sql;
    const q = postgres(await buildFullSchema(BASE!, name, tags[tags.indexOf(TAG) - 1]), { max: 2, onnotice: () => {} });
    sql = q;   // the helpers above work on this database for the length of this test
    try {
      const L = await village("lab"), P = await village("europe");
      // both carry an answer from before the pack: free then, one of the pack's answers now
      await stored(L, "merchant", "inn", 0, 10); await stored(P, "merchant", "inn", 0, 10);
      const snap = async (v: V) => (await q`select md5(coalesce((select jsonb_agg(to_jsonb(s) order by s.id)::text from public.seeds s where s.id = ${v.id}), '') ||
        coalesce((select jsonb_agg(to_jsonb(e) order by e.created_at, e.event)::text from public.encounters e where e.seed_id = ${v.id}), '') ||
        coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at, x.item)::text from public.purchases x where x.seed_id = ${v.id}), '') ||
        coalesce((select jsonb_agg(to_jsonb(l) order by l.at, l.resource)::text from public.resource_ledger l where l.seed_id = ${v.id}), '') ||
        coalesce((select jsonb_agg(to_jsonb(c) order by c.rank)::text from public.rank_certificates c where c.seed_id = ${v.id}), '')) h`)[0]!["h"] as string;
      const before = { fns: await fns(q), L: await snap(L), P: await snap(P) };

      // after the public instant, with a public village: refused, nothing changed
      expect(await q.unsafe(lateText).then(() => "", (e: Error) => e.message)).toMatch(/öffentliche Stichtag 2026-12-04 00:00 UTC ist erreicht/);
      expect({ fns: await fns(q), L: await snap(L), P: await snap(P) }).toEqual(before);

      // in the window, with lab AND public villages: it applies
      await q.unsafe(windowText);
      const since = async (r: string) => ((await q`select public.encounter_pack_since(${r}) t`)[0]!["t"] as Date).toISOString();
      expect([await since("lab"), await since("europe"), await since("asia-2")]).toEqual(["2020-01-01T00:00:00.000Z", "2099-01-01T00:00:00.000Z", "2099-01-01T00:00:00.000Z"]);
      // no stored row of either village changed, and the earlier free answers count for nothing
      expect({ L: await snap(L), P: await snap(P) }).toEqual({ L: before.L, P: before.P });
      expect([await boons(L), await boons(P)]).toEqual([0, 0]);

      // lab: the pack acts from the moment it was applied — the next answer costs the pack price and counts as a boon
      await pass(L, 7); await pass(P, 7);
      expect(await book(L, "fair", "visit")).toBe(20);
      expect(await boons(L)).toBe(1);
      // public village: exactly as before — free, no boon, no resource deal, nothing else booked
      expect(await book(P, "fair", "visit")).toBe(0);
      expect(await boons(P)).toBe(0);
      await pass(P, 7);
      expect(await book(P, "merchant", "market")).toBe(0);
      expect(await ledger(P)).toEqual([]);
      expect(await spent(P)).toBe(0);
      expect(await rows(P)).toBe(3);
    } finally { sql = main; await q.end(); await dropDatabase(BASE!, name); }
  }, 240000);

  it("H1 Altbestand: gespeicherte Antworten der fünf Paketwahlen mit Preis – gleich wie viele – blockieren die Migration nicht, bleiben unverändert und zählen weder als Bonus noch als Rohstoffgeschäft; neue bezahlte Antworten zählen", async () => {
    // Controlled instants (never the calendar): the delivered texts with both instants moved.
    const LAB_AT = "2026-12-03 00:00:00+00", PUB_AT = "2026-12-04 00:00:00+00";
    const moved = (lab: string, pub: string) => (text: string) => text.replaceAll(LAB_AT, lab).replaceAll(PUB_AT, pub);
    const ahead = moved("2099-01-01 00:00:00+00", "2099-01-02 00:00:00+00");          // every stored row lies before its map's instant
    const labPast = moved("2020-01-01 00:00:00+00", "2099-01-02 00:00:00+00");        // lab rows lie after lab's instant
    const tags = journalTags(), at = tags.indexOf(TAG), name = `${DB}_h`, main = sql;
    const q = postgres(await buildFullSchema(BASE!, name, tags[at - 1]), { max: 2, onnotice: () => {} });
    sql = q;   // the helpers above work on this database for the length of this test
    try {
      await journal(tags.slice(0, at));
      // --- stock of the kind live shows: rows of the five answers with a price from earlier price lists, lab and public.
      // Their number is no rule (live: 115 on 2026-12-02 13:58 UTC): the test counts what it stores itself and holds for any number.
      const E = await village("europe"), L = await village("lab"), VB = await village("lab"), VP = await village("lab"), VE = await village("europe");
      const FIVE = [["merchant", "market"], ["merchant", "inn"], ["fair", "stall"], ["fair", "visit"], ["harvest", "feast"]] as const;
      const PRICES = [15, 20, 50, 60, 400, -30];
      let pricedRows = 0;
      const priced = async (v: V, event: string, choice: string, cost: number, hoursAgo: number) => { expect(cost).not.toBe(0); await stored(v, event, choice, cost, hoursAgo); pricedRows++; };
      const BULK = 97;   // any number: nothing below names the total
      for (let i = 0; i < BULK; i++) { const [e, c] = FIVE[i % 5]!; await priced(E, e, c, PRICES[i % PRICES.length]!, 24 * (30 + i * 4)); }
      for (let i = 0; i < 4; i++) { const [e, c] = FIVE[i]!; await priced(L, e, c, PRICES[i]!, 24 * (40 + i)); }
      // would run as boons today if they counted (inside 72 hours, far above the pack's price)
      await priced(VB, "merchant", "inn", 400, 7); await priced(VB, "fair", "visit", 300, 7); await priced(VB, "harvest", "feast", 250, 7);
      // would start the pause today if they counted (inside 14 days, paid)
      await priced(VP, "merchant", "market", 60, 96); await priced(VP, "fair", "stall", 500, 120);
      // exactly the pack's own prices, on a public map
      await priced(VE, "merchant", "inn", 15, 7); await priced(VE, "fair", "visit", 20, 7); await priced(VE, "harvest", "feast", 20, 7); await priced(VE, "merchant", "market", 60, 7); await priced(VE, "fair", "stall", 50, 7);
      // five of the eleven existing boons run in VB
      for (const [i, [e, c]] of ([["journeyman", "settle"], ["widow", "shelter"], ["surveyor", "map"], ["orphan", "adopt"], ["monk", "copy"]] as const).entries()) await stored(VB, e, c, choiceOf(e, c)!.cost, 8 + i);
      // and plenty of the same answers without a price (the ordinary case)
      await stored(E, "merchant", "inn", 0, 9000); await stored(L, "fair", "visit", 0, 9000);
      const old = (await q`select id from public.encounters where cost <> 0 and (event, choice) in (('merchant','market'),('merchant','inn'),('fair','stall'),('fair','visit'),('harvest','feast'))`).map((r) => r["id"] as string);
      const N = old.length;
      expect(N).toBe(pricedRows);            // exactly the priced rows this test stored, whatever their number
      expect(N).toBeGreaterThan(0);
      const snap = async (withTime: boolean) => (await q`select md5(string_agg(e.id::text || ':' || e.seed_id::text || ':' || e.user_id::text || ':' || e.event || ':' || e.choice || ':' || e.cost::text || ${withTime}::text || case when ${withTime} then e.created_at::text else '' end, ',' order by e.id)) h, count(*)::int n, sum(e.cost)::int s from public.encounters e where e.id = any(${old})`)[0]!;
      const bestand = async () => (await q`select count(*)::int n, coalesce(sum(cost), 0)::int s, md5(coalesce(string_agg(id::text || ':' || cost::text, ',' order by id), '')) h from public.encounters`)[0]!;
      const s0 = await snap(true), b0 = await bestand(), f0 = await fns(q);
      const snapAt0 = snap(false);   // ids, villages, answers and prices before anything ran

      // --- the read-only pre-check names every one of these rows as stock and is green
      const vor = await paketRows("01_vorher.sql", ahead);
      expect(vor.filter((r) => r["art"] === "pruefung" && r["ok"] !== true).map((r) => r["pruefung"])).toEqual([]);
      expect(vor.filter((r) => r["art"] === "pruefung").map((r) => r["befund"])).toContain(`${N} Zeilen Altbestand mit Preis vor dem Paketzeitpunkt`);
      const ges = vor.find((r) => r["art"] === "altbestand_gesamt")!;
      expect([Number(ges["zeilen"]), Number(ges["summe_cost"])]).toEqual([N, s0["s"]]);
      const groups = vor.filter((r) => r["art"] === "altbestand");
      expect(groups.reduce((a, r) => a + Number(r["zeilen"]), 0)).toBe(N);
      expect([...new Set(groups.map((r) => r["welt"]))].sort()).toEqual(["europe", "lab"]);
      expect([await snap(true), await bestand()]).toEqual([s0, b0]);   // the check itself changes nothing

      // --- a priced row ON OR AFTER its map's instant still stops the migration (here: lab's instant moved before lab's rows)
      expect(await q.unsafe(labPast(migration(TAG))).then(() => "", (e: Error) => e.message)).toMatch(/seit dem Paketzeitpunkt ihrer Karte tragen gespeicherte Antworten des Pakets schon einen Preis/);
      expect((await paketRows("01_vorher.sql", labPast)).filter((r) => r["art"] === "pruefung" && r["ok"] !== true).map((r) => r["pruefung"])).toEqual(["seit dem Paketzeitpunkt ihrer Karte trägt keine Antwort des Pakets einen Preis (Altbestand davor ist zulässig, siehe altbestand)"]);
      expect([await snap(true), await bestand(), await fns(q)]).toEqual([s0, b0, f0]);

      // --- with every row before its instant the migration applies, and no stored row changes
      await q.unsafe(ahead(migration(TAG)));
      await q.unsafe(migration(COMPANION));
      await journal([TAG, COMPANION]);
      expect([await snap(true), await bestand()]).toEqual([s0, b0]);
      const nach = await paketRows("02_nachher.sql", ahead);
      expect(nach.filter((r) => r["art"] === "pruefung" && r["ok"] !== true).map((r) => r["pruefung"])).toEqual([]);
      const gesN = nach.find((r) => r["art"] === "altbestand_gesamt")!;
      expect([Number(gesN["zeilen"]), Number(gesN["summe_cost"]), gesN["pruefsumme"]]).toEqual([N, s0["s"], ges["pruefsumme"]]);

      // --- the pack starts one hour ago on every map: every stored row is older, some by hours only
      const start = async (back: string) => {
        const S = ((await q.unsafe(`select (now() - interval '${back}')::text t`))[0]!["t"]) as string;
        await q.unsafe(`create or replace function public.encounter_pack_since(_realm text) returns timestamptz language sql immutable set search_path to 'public'
          as $f$ select case when _realm is null or _realm = '' then timestamptz '2100-01-04 00:00:00+00' else timestamptz '${S}' end $f$`);
      };
      await start("1 hour");
      // stock with a high price is no boon: VB runs its five existing boons and nothing else, VE none
      expect([await boons(VB), await boons(VE), await boons(E), await boons(L)]).toEqual([5, 0, 0, 0]);
      // so the sixth boon is still free to take — and then the limit of six holds
      expect(await book(VB, "journeyman", "host")).toBe(30);
      expect(await boons(VB)).toBe(6);
      await pass(VB, 7);
      for (const [e, c] of [["merchant", "inn"], ["fair", "visit"], ["gast", "frei"]] as const) expect(await book(VB, e, c), `${e}:${c}`).toMatch(/boons full/);
      // a new paid answer of the pack counts as a boon, on a public map too
      expect(await book(VE, "merchant", "inn")).toBe(15);
      expect(await boons(VE)).toBe(1);

      // --- the pack starts three days ago: VP's paid market (4 days) and stall (5 days) are stock inside the 14 days
      await start("3 days");
      await q`select public.resource_refresh_try(${VP.id}, (now() at time zone 'utc')::date)`;
      const [w0, st0] = (await stock(VP)) as [number, number];
      await q.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${VP.id}, 'wood', ${-Math.min(w0, 40)}, 'build', 'h1', now()), (${VP.id}, 'stone', ${-Math.min(st0, 20)}, 'build', 'h1', now())`; });
      const [w1, st1] = (await stock(VP)) as [number, number];
      expect(await book(VP, "merchant", "market")).toBe(60);              // no pause from the stock
      expect(await stock(VP)).toEqual([w1 + 12, st1 + 6]);
      expect(await ledger(VP)).toEqual(["wood:12", "stone:6"]);
      await pass(VP, 7);
      // the new deal starts the shared pause: the fair's stall is closed, and so is the market
      expect(await book(VP, "fair", "stall")).toMatch(/resource pause/);
      expect(await book(VP, "merchant", "market")).toMatch(/resource pause/);
      expect(await ledger(VP)).toEqual(["wood:12", "stone:6"]);

      // --- every stored row is what it was: same ids, villages, answers and prices (their time was only moved by this test's own clock)
      const s1 = await snap(false);
      expect([s1["n"], s1["s"]]).toEqual([N, s0["s"]]);
      expect(s1["h"]).toBe((await snapAt0)["h"]);
    } finally { sql = main; await q.end(); await dropDatabase(BASE!, name); }
  }, 300000);
});
