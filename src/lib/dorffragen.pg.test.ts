// Dorffragen (migration 0237, docs/dorffragen.md) against a throw-away PostgreSQL with the complete schema. BUILD_MAIL_TEST_PG=postgres://…
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";
import { DORFFRAGEN, DORFFRAGEN_SINCE } from "@/game/dorffragen";
import { ENCOUNTERS } from "@/game/encounters";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: Dorffragen DB tests must run");
const d = BASE ? describe : describe.skip, TAG = "0237_dorffragen";
const skript = (n: string) => readFileSync(new globalThis.URL(`../../docs/sql/0237/${n}.sql`, import.meta.url), "utf8");
let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0xdf0000 + ++n).toString(16).padStart(12, "0")}`;
type V = { id: string; owner: string };

d("Migration 0237", () => {
  const DB = `df_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql, davor: string, danach: string, zurueck: string, zweimal: string;
  const zustand = async () => {
    const c = await sql.reserve(); // the script opens its own read-only transaction
    try { return ((await c.unsafe(skript("zustand")).simple()) as unknown as Record<string, unknown>[][]).flat().find((r) => r && "zustand" in r)!; } finally { c.release(); }
  };
  const abdruck = async () => (await sql`select md5(string_agg(p.oid::regprocedure::text || md5(pg_get_functiondef(p.oid)) || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) h
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'`)[0]!["h"] as string;
  const village = async (realm = "lab", mark = 5000): Promise<V> => {
    const v = { id: uid(), owner: uid() };
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${v.id}, ${v.owner}, 'T', ${"Dorf " + n}, ${100 + n}, 300, ${realm}, now() - interval '100 days')`;
      await tx`insert into public.village_sites (seed_id, way, certified_at) values (${v.id}, 'grain', now() - interval '99 days')`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.owner}, 'test_money', ${-mark}, now() - interval '90 days')`;
      await tx`insert into public.rank_certificates (seed_id, rank, citizens, ways, certified_at) values (${v.id}, 5, 0, 0, now())`;
    });
    return v;
  };
  const book = (v: V, event: string, choice: string) => sql.begin(async (tx) => {
    await tx`select set_config('test.role', 'service_role', true)`;
    return Number((await tx`insert into public.encounters (seed_id, user_id, event, choice) values (${v.id}, ${v.owner}, ${event}, ${choice}) returning cost`)[0]!["cost"]);
  }).then((c) => c as number | string, (e: Error) => e.message);
  const pass = (v: V, hours: number) => sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`update public.encounters set created_at = created_at - make_interval(hours => ${hours}) where seed_id = ${v.id}`; });
  const boons = async (v: V) => Number((await sql`select public.active_boons(${v.id}, clock_timestamp()) c`)[0]!["c"]);
  const gifts = async (v: V) => (await sql`select resource, amount from public.resource_ledger where seed_id = ${v.id} and kind = 'encounter' order by resource desc`).map((r) => `${r["resource"]}:${Number(r["amount"])}`);
  const kasse = async (v: V) => Number((await sql`select coalesce(sum(cost), 0) c from public.encounters where seed_id = ${v.id}`)[0]!["c"]);
  /** The store up to its cap. */
  const fill = async (v: V, frei = 0) => { await sql`select public.resource_refresh_try(${v.id}, (now() at time zone 'UTC')::date)`;
    await sql`select public.resource_book(${v.id}, r, m, 'start', 'test:voll', now()) from (select r, floor(public.resource_cap(${v.id}, r, now()) - public.resource_stock(${v.id}, r))::int - ${frei}::int as m from unnest(array['wood','stone']) r) x where m <> 0`; };

  /** Open days booked, the store at 10 wood and 10 stone (a hundred days of production would otherwise fill it). */
  const leer = async (v: V) => { await sql`select public.resource_refresh_try(${v.id}, (now() at time zone 'UTC')::date)`;
    await sql`select public.resource_book(${v.id}, r, 10 - floor(public.resource_stock(${v.id}, r))::int, 'start', 'test:leer', now()) from unnest(array['wood','stone']) r`; };

  beforeAll(async () => {
    const tags = journalTags(), at = tags.indexOf(TAG);
    expect(at).toBeGreaterThan(0);
    sql = postgres(await buildFullSchema(BASE!, DB, tags[at - 1]), { max: 4, onnotice: () => {} });
    davor = await abdruck();
    expect((await zustand())["zustand"]).toBe("davor");
    await sql.unsafe(migration(TAG)); danach = await abdruck();
    await sql.unsafe(migration(TAG)); zweimal = await abdruck();
    expect(await zustand()).toMatchObject({ zustand: "danach", fremde_rechte: "0" });
    // the rollback leads back exactly; it needs the instant ahead, so once that has passed it must refuse
    if (Date.now() < DORFFRAGEN_SINCE) { await sql.unsafe(skript("ruecknahme")); zurueck = await abdruck(); expect((await zustand())["zustand"]).toBe("davor"); await sql.unsafe(migration(TAG)); }
    else { await expect(sql.unsafe(skript("ruecknahme"))).rejects.toThrow(/Stichtag ist erreicht/); zurueck = davor; }
  }, 240000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DB); });

  it("M1 eine Anweisung, zweimal einspielbar, exakt zurücknehmbar; ein fremder Zustand bricht ab", async () => {
    expect(migration(TAG).replace(/--.*$/gm, "").trim()).toMatch(/^DO \$samenland_0237\$[\s\S]*\$samenland_0237\$;$/);
    expect(danach).not.toBe(davor); expect(zweimal).toBe(danach); expect(zurueck).toBe(davor);
    const c = await sql.reserve();
    try {
      await c.unsafe("begin"); await c.unsafe("delete from public.boon_effects where event = 'gast'");
      await expect(c.unsafe(migration(TAG))).rejects.toThrow(/unerwarteter Zustand/);
    } finally { await c.unsafe("rollback"); c.release(); }
  });
  it("M2 Stichtage, Preise, Gaben und Boni gleich wie in dorffragen.ts", async () => {
    const [t] = await sql`select public.dorffragen_since('lab') l, public.dorffragen_since('europe') e, public.dorffragen_since('asia-2') a, public.dorffragen_since(null) n, public.dorffragen_since('') o`;
    expect([t!["l"], t!["e"], t!["a"]].map((x) => (x as Date).getTime())).toEqual([DORFFRAGEN_SINCE, DORFFRAGEN_SINCE, DORFFRAGEN_SINCE]);
    expect([t!["n"], t!["o"]]).toEqual([null, null]);
    const boon = new Map((await sql`select event || ':' || choice k, growth::float8 g, hours h, frage from public.boon_effects`).map((r) => [r["k"], r]));
    for (const [e, cs] of Object.entries(ENCOUNTERS)) for (const c of Object.keys(cs)) {
      const a = DORFFRAGEN[e]?.[c], db = (await sql`select * from public.dorffragen_answer(${e}, ${c})`)[0];
      expect(db ? { ...db } : null, `${e}:${c}`).toEqual(a ? { cost: a.cost, wood: a.res?.wood ?? 0, stone: a.res?.stone ?? 0 } : null);
      if (!a) continue;
      const b = boon.get(`${e}:${c}`);
      expect(b ? { h: b["h"], growth: b["g"] } : undefined, `${e}:${c}`).toEqual(a.fx);
    }
  });
  it("V1 vor dem Stichtag bleibt alles wie bisher, und eine frühere Antwort zählt auch danach nicht", async () => {
    await sql.unsafe("create or replace function public.dorffragen_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $f$ select case when _realm = 'lab' then now() - interval '30 days' else timestamptz '2100-01-01 00:00:00+00' end $f$");
    const v = await village("europe");
    expect(await book(v, "steg", "carpenter")).toBe(0); await pass(v, 169);
    expect(await book(v, "bier", "frei")).toBe(-10); await pass(v, 1);
    expect([await boons(v), await gifts(v)]).toEqual([0, []]);
    const w = await village(); // lab, answered before the instant
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.encounters (seed_id, user_id, event, choice, cost, created_at) values (${w.id}, ${w.owner}, 'steg', 'carpenter', 0, now() - interval '30 days 1 hour')`; });
    expect(Number((await sql`select public.active_boons(${w.id}, now() - interval '29 days') c`)[0]!["c"])).toBe(0);
  });
  it("W1 ab dem Stichtag: jede Antwort bucht ihren Preis, ihren Bonus und ihre Gabe", async () => {
    for (const [e, cs] of Object.entries(DORFFRAGEN)) for (const [c, a] of Object.entries(cs)) {
      const v = await village(); if (a.res) await leer(v);
      expect(await book(v, e, c), `${e}:${c}`).toBe(a.cost);
      expect(await boons(v), `${e}:${c}`).toBe(a.fx ? 1 : 0);
      expect(await gifts(v), `${e}:${c}`).toEqual([...(a.res?.wood ? [`wood:${a.res.wood}`] : []), ...(a.res?.stone ? [`stone:${a.res.stone}`] : [])]);
    }
  });
  it("W2 der Backtag bleibt mit eigenem Backhaus kostenlos und wirkt trotzdem; Besucher und Rhythmus sind unverändert", async () => {
    const v = await village();
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.owner}, 'backhaus', 0, now() - interval '9 days')`; });
    expect(await book(v, "backtag", "bake")).toBe(0); expect(await boons(v)).toBe(1); await pass(v, 7);
    expect(await book(v, "zaun", "holz")).toContain("too soon"); // seven days between two questions
    expect(await book(v, "journeyman", "host")).toBe(30);
  });
  it("L1 volles Lager: die Gabe verfällt ohne Ablehnung, die bezahlte Lieferung wird abgelehnt; ein Teil passt", async () => {
    const v = await village(); await fill(v);
    expect(await book(v, "strand", "berge")).toContain("store full");
    expect([await kasse(v), await gifts(v)]).toEqual([0, []]);
    expect(await book(v, "strand", "fischer")).toBe(0); expect(await gifts(v)).toEqual([]);
    const w = await village(); await fill(w, 4);
    expect(await book(w, "strand", "berge")).toBe(25); expect(await gifts(w)).toEqual(["wood:4"]);
  });
  it("G1 zu wenig Geld und sechs laufende Boni lehnen ab, ohne etwas zu buchen; die offene Antwort geht immer", async () => {
    const arm = await village("lab", 0); await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${arm.id}, ${arm.owner}, 'test_spent', 100000, now() - interval '1 hour')`; });
    expect(await book(arm, "hansetag", "gefolge")).toContain("not enough money");
    const v = await village();
    for (const [e, c] of [["journeyman", "settle"], ["widow", "shelter"], ["surveyor", "map"], ["orphan", "adopt"], ["monk", "copy"], ["ruin", "shrine"]] as const) { expect(typeof (await book(v, e, c)), e).toBe("number"); await pass(v, 7); }
    expect(await boons(v)).toBe(6);
    expect(await book(v, "hutewald", "mast")).toContain("boons full");
    expect(await book(v, "hutewald", "wild")).toBe(0);
  });
});
