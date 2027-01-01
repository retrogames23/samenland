// FT2-3 Ortstag (migration 0217) against a throw-away PostgreSQL with the COMPLETE schema (full-schema.testkit.ts).
// BUILD_MAIL_TEST_PG=postgres://… ; own databases. Never point this at a shared or production database.
//
// The database clock cannot be moved, so the behaviour tests let market_guard — its body untouched — find now() in a test schema
// (search_path uhr, pg_catalog, public). The migration's own time limit is tested by moving its instant relative to the real clock,
// so that no test depends on the date on which it runs.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";
import { withSessionTimeZone } from "@/test/db-timezone";
import { FT2_3_DAY, marketDate, realmDate } from "@/game/ft2-3";
import { REALM_TZ, type Realm } from "@/game/time";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: FT2-3 DB tests must run");
const d = BASE ? describe : describe.skip;
const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null, userId: "" }));
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));
// loaded once beforehand: the two bookings at once in V6 would otherwise load it at the same moment, and the test runner then hands one of them a half loaded module
await import("./fortschreibung.server");
const { bookMarket } = await import("./market.server");

const ALL = Object.keys(REALM_TZ) as Realm[];
const M = migration("0217_ft2_3_ortstag");
const UPTO = "0216_apply_0215_ft3_3_versorgung_tage";
const file = (p: string) => readFileSync(new globalThis.URL(`../../docs/sql/0217/${p}`, import.meta.url), "utf8");
const BACK = file("ruecknahme.sql");
const M0114 = migration("0114_new_islands_overflow_chain");
/** market_guard exactly as migration 0114 delivers it */
const GUARD_OLD = M0114.slice(M0114.indexOf("CREATE OR REPLACE FUNCTION public.market_guard()"), M0114.indexOf("END $function$;") + "END $function$;".length);
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);
/** `text` with the first switch moved to `hours` from the real now */
const moved = (text: string, hours: number) => {
  const t = new Date(Date.now() + hours * 3600e3).toISOString();
  expect(text.split("timestamptz '2027-01-03 15:00:00+00'").length).toBe(2);
  return text.replace("timestamptz '2027-01-03 15:00:00+00'", `timestamptz '${t}'`);
};
const state = async (q: postgres.Sql) => {
  const r = await q.reserve();
  try { return ((await r.unsafe(file("zustand.sql"))) as unknown as Record<string, unknown>[][]).flat().find((x) => "zustand" in x)!; } finally { r.release(); }
};
let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0xf23000 + ++n).toString(16).padStart(12, "0")}`;
type V = { id: string; owner: string; realm: Realm };
const village = async (q: postgres.Sql, realm: Realm, created = "2026-06-01T00:00:00Z"): Promise<V> => {
  const v = { id: uid(), owner: uid(), realm };
  await q.begin(async (tx) => {
    await tx`set local session_replication_role = replica`;
    await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${v.id}, ${v.owner}, 'Test', ${"Markt " + n}, ${100 + (n % 150) * 5}, ${200 + Math.floor(n / 150) * 5}, ${realm}, ${created})`;
  });
  return v;
};
const guardFacts = async (q: postgres.Sql) => (await q`select md5(p.prosrc) m, p.proowner::int o, p.prosecdef d, p.proconfig::text c, p.proacl::text a from pg_proc p where p.oid = 'public.market_guard()'::regprocedure`)[0]!;

d("FT2-3 migration 0217 (complete schema up to 0216)", () => {
  const DB = `ft23m_${process.pid}_${Date.now()}`;
  let q: postgres.Sql;
  beforeAll(async () => {
    q = postgres(await buildFullSchema(BASE!, DB, UPTO), { max: 3, onnotice: () => {} });
    for (const r of ["europe", "us-west", "asia"] as Realm[]) { const v = await village(q, r); await q`insert into public.market_sales (seed_id, user_id, small) values (${v.id}, ${v.owner}, true)`; }
  }, 600000);
  afterAll(async () => { await q?.end(); if (BASE) await dropDatabase(BASE, DB); });
  const rows = async () => JSON.stringify(await q`select * from public.market_sales order by id`);
  const integrity = async () => JSON.stringify(await q`select pruefung, fehler from public.economy_integrity_check() order by 1`);

  it("M1 refuses when owner villages exist and fewer than 48 hours remain — nothing changed", async () => {
    const before = await guardFacts(q);
    expect(await state(q)).toMatchObject({ zustand: "davor", stichtag: "fehlt", passt: false, karten: "12", sperre_ok: true });
    expect(await err(q.unsafe(moved(M, 47.99)))).toMatch(/weniger als 48 Stunden/);
    expect(await err(q.unsafe(moved(M, -5)))).toMatch(/weniger als 48 Stunden/);
    expect(await guardFacts(q)).toEqual(before);
    expect((await q`select to_regprocedure('public.ft2_3_since(text)') f`)[0]!["f"]).toBeNull();
  });
  it("M2 refuses another guard body, a missing lock and a disabled trigger — nothing changed", async () => {
    const before = await guardFacts(q), go = moved(M, 49);
    await q.unsafe(GUARD_OLD.replace("THEN 6 ", "THEN 7 "));
    expect(await err(q.unsafe(go))).toMatch(/unerwarteter Ausgangszustand/);
    expect((await state(q))["zustand"]).toBe("abweichend");
    await q.unsafe(GUARD_OLD);
    expect(await guardFacts(q)).toEqual(before);
    await q`alter table public.market_sales disable trigger market_guard`;
    expect(await err(q.unsafe(go))).toMatch(/Trigger von market_guard/);
    await q`alter table public.market_sales enable trigger market_guard`;
    await q`alter table public.market_sales drop constraint market_sales_seed_id_day_key`;
    expect(await err(q.unsafe(go))).toMatch(/UNIQUE \(seed_id, day\)/);
    expect((await state(q))["sperre_ok"]).toBe(false);
    await q`alter table public.market_sales add constraint market_sales_seed_id_day_key unique (seed_id, day)`;
    expect((await q`select to_regprocedure('public.ft2_3_since(text)') f`)[0]!["f"]).toBeNull();
  });
  it("M3 applies with 48 hours and more: only the booking day changes; rows, rights and integrity stay; a second run does nothing", async () => {
    const [g0, r0, i0] = [await guardFacts(q), await rows(), await integrity()];
    await q.unsafe(moved(M, 48.05));
    const g1 = await guardFacts(q);
    expect({ ...g1, m: "" }).toEqual({ ...g0, m: "" });
    expect(g1["m"]).not.toBe(g0["m"]);
    expect(await rows()).toBe(r0);
    expect(await integrity()).toBe(i0);
    expect(await state(q)).toMatchObject({ zustand: "danach", stichtag: FT2_3_DAY, passt: true, client_darf: false, server_darf: true, sperre_ok: true });
    await q.unsafe(moved(M, -100)); // already applied: no limit, no change
    expect(await guardFacts(q)).toEqual(g1);
  });
  it("M4 rollback before the first switch restores 0114 exactly; from 15 minutes before it refuses", async () => {
    const r0 = await rows(), g1 = await guardFacts(q);
    expect(await err(q.unsafe(moved(BACK, 0.2)))).toMatch(/erreicht oder zu nah/);
    expect(await guardFacts(q)).toEqual(g1);
    await q.unsafe(moved(BACK, 1));
    expect(await state(q)).toMatchObject({ zustand: "davor", stichtag: "fehlt" });
    expect(await rows()).toBe(r0);
    await q.unsafe(moved(BACK, -1)); // nothing applied: no change
    await q.unsafe(moved(M, 72));    // and it can be applied again
    expect((await state(q))["zustand"]).toBe("danach");
  });
});

d("FT2-3 behaviour (complete schema as delivered)", () => {
  const DB = `ft23v_${process.pid}_${Date.now()}`;
  let q: postgres.Sql, url = "";
  beforeAll(async () => {
    url = await buildFullSchema(BASE!, DB);
    q = postgres(url, { max: 6, onnotice: () => {} });
    pg.sql = q;
    expect(await state(q)).toMatchObject({ zustand: "danach", passt: true });
    await q.unsafe(`create schema uhr; create table uhr.t (z timestamptz); insert into uhr.t values (now());
      create function uhr.now() returns timestamptz language sql stable as $$ select coalesce(nullif(current_setting('uhr.z', true), '')::timestamptz, (select z from uhr.t)) $$;
      alter function public.market_guard() set search_path to uhr, pg_catalog, public`);
  }, 600000);
  afterAll(async () => { await q?.end(); if (BASE) await dropDatabase(BASE, DB); });
  const clockAt = (iso: string) => q`update uhr.t set z = ${iso}`;
  /** a sale at `iso`: "day/reward", or "besetzt" when the lock refuses it */
  const sell = async (v: V, iso: string, small = false, c: postgres.Sql = q) => {
    await clockAt(iso);
    try { const [r] = await c`insert into public.market_sales (seed_id, user_id, small, day) values (${v.id}, ${v.owner}, ${small}, '2001-01-01') returning day::text, reward`; return `${r!["day"]}/${r!["reward"]}`; }
    catch (e) { if ((e as { code?: string }).code === "23505") return "besetzt"; throw e; }
  };

  it("V1 database = code on every map: switch day, and the booking day around every midnight 2026–2028 and hour by hour around the switch", async () => {
    for (const r of ALL) expect((await q`select public.ft2_3_since(${r})::text s`)[0]!["s"], r).toBe(FT2_3_DAY);
    expect((await q`select public.ft2_3_since(null) a, public.ft2_3_since('') b`)[0]).toEqual({ a: null, b: null });
    for (const r of ["us-west", "us-east", "europe", "asia"] as Realm[]) {
      const db = await q<{ e: number; l: string; m: string }[]>`select extract(epoch from g)::float8 e, (g at time zone ${REALM_TZ[r]})::date::text l,
        (case when (g at time zone ${REALM_TZ[r]})::date >= public.ft2_3_since(${r}) then (g at time zone ${REALM_TZ[r]})::date else (g at time zone 'utc')::date end)::text m
        from (select generate_series(timestamptz '2026-01-01', '2029-01-01', interval '30 minutes') g union all select generate_series(timestamptz '2027-01-02', '2027-01-06', interval '1 minute')) x`;
      const bad = db.filter((x) => realmDate(r, x.e * 1000) !== x.l || marketDate(r, x.e * 1000) !== x.m);
      expect(bad, r).toEqual([]);
      expect(db.length).toBeGreaterThan(58000);
    }
  }, 120000);

  it("V2 switch day per zone: the last second before and the first after midnight; the day a caller names is never taken", async () => {
    const at: [Realm, string, string, string][] = [
      ["asia", "2027-01-03T14:59:59Z", "2027-01-03/15", "2027-01-03T15:00:00Z"],
      ["asia-2", "2027-01-03T14:59:59Z", "2027-01-03/15", "2027-01-03T15:00:00Z"],
      ["europe", "2027-01-03T22:59:59Z", "2027-01-03/15", "2027-01-03T23:00:00Z"],
      ["europe-5", "2027-01-03T22:59:59Z", "2027-01-03/15", "2027-01-03T23:00:00Z"],
      ["lab", "2027-01-03T22:59:59Z", "2027-01-03/15", "2027-01-03T23:00:00Z"],
    ];
    for (const [r, before, label, after] of at) {
      const v = await village(q, r);
      expect(await sell(v, before), r).toBe(label);
      expect(await sell(v, after), r).toBe("2027-01-04/15");
      expect(await sell(v, "2027-01-04T10:00:00Z"), r).toBe("besetzt");
    }
    // US: a sale up to the UTC midnight before leaves the 4th free …
    for (const [r, after] of [["us-east", "2027-01-04T05:00:00Z"], ["us-west-2", "2027-01-04T08:00:00Z"]] as [Realm, string][]) {
      const v = await village(q, r);
      expect(await sell(v, "2027-01-03T23:59:59Z")).toBe("2027-01-03/15");
      expect(await sell(v, after)).toBe("2027-01-04/15");
    }
    // … an evening sale after it has used the 4th: one sale lost, no exception (Stephan, 22.12.2026), free again on the 5th
    for (const [r, eve, next] of [["us-east-2", "2027-01-04T00:00:00Z", "2027-01-05T05:00:00Z"], ["us-west", "2027-01-04T01:00:00Z", "2027-01-05T08:00:00Z"]] as [Realm, string, string][]) {
      const v = await village(q, r);
      expect(await sell(v, eve)).toBe("2027-01-04/15");
      expect(await sell(v, "2027-01-04T20:00:00Z")).toBe("besetzt");
      expect(await sell(v, new Date(Date.parse(next) - 1000).toISOString())).toBe("besetzt");
      expect(await sell(v, next)).toBe("2027-01-05/15");
    }
  });

  it("V2b US west, the exact edge: a sale at 15:59:59 leaves the 4th free, one at 16:00:00 uses it — refused from local midnight, one sale lost, free again on the 5th", async () => {
    const before = "2027-01-03T23:59:59Z", edge = "2027-01-04T00:00:00Z", last = "2027-01-04T07:59:59Z", midnight = "2027-01-04T08:00:00Z";
    expect((await q`select array(select to_char(t at time zone 'America/Los_Angeles', 'DD HH24:MI:SS') from unnest(${[before, edge, last, midnight]}::timestamptz[]) t) w`)[0]!["w"])
      .toEqual(["03 15:59:59", "03 16:00:00", "03 23:59:59", "04 00:00:00"]);
    for (const r of ["us-west", "us-west-2"] as Realm[]) {
      // 15:59:59: the 3rd; Monday is open at midnight — nothing lost
      const early = await village(q, r);
      expect(await sell(early, before), r).toBe("2027-01-03/15");
      expect(await sell(early, midnight), r).toBe("2027-01-04/15");
      // 16:00:00: already the 4th; refused at midnight and all Monday, open on the 5th — the accepted single loss (15 Mark)
      const late = await village(q, r);
      expect(await sell(late, edge), r).toBe("2027-01-04/15");
      for (const t of [last, midnight, "2027-01-04T20:00:00Z", "2027-01-05T07:59:59Z"]) expect(await sell(late, t), `${r} ${t}`).toBe("besetzt");
      expect(await sell(late, "2027-01-05T08:00:00Z"), r).toBe("2027-01-05/15");
      // both on Sunday (the old UTC rule allows it before the switch): Monday is refused as well
      const both = await village(q, r);
      expect([await sell(both, before), await sell(both, edge), await sell(both, midnight)], r).toEqual(["2027-01-03/15", "2027-01-04/15", "besetzt"]);
    }
  });

  it("V3 the old gap is closed: 00:30 and 02:00 in Berlin, 08:00 and 10:00 in Tokyo, 15:00 and 17:00 in Los Angeles are one day", async () => {
    for (const [r, a, b, day] of [["europe", "2027-01-05T23:30:00Z", "2027-01-06T01:00:00Z", "2027-01-06"], ["asia", "2027-01-05T23:00:00Z", "2027-01-06T01:00:00Z", "2027-01-06"], ["us-west", "2027-01-06T23:00:00Z", "2027-01-07T01:00:00Z", "2027-01-06"]] as [Realm, string, string, string][]) {
      const v = await village(q, r);
      expect(await sell(v, a), r).toBe(`${day}/15`);
      expect(await sell(v, b), r).toBe("besetzt");
    }
  });

  it("V4 Saturday pays 20 exactly once, Friday and Sunday 15, the small sale always 6", async () => {
    const v = await village(q, "us-west"), e = await village(q, "europe"), k = await village(q, "europe");
    // Los Angeles, Saturday 9 January: 00:00 = 08:00 UTC, 23:59 = 07:59 UTC of the 10th
    expect(await sell(v, "2027-01-09T07:59:00Z")).toBe("2027-01-08/15");
    expect(await sell(v, "2027-01-09T08:00:00Z")).toBe("2027-01-09/20");
    expect(await sell(v, "2027-01-10T07:59:00Z")).toBe("besetzt");
    expect(await sell(v, "2027-01-10T08:00:00Z")).toBe("2027-01-10/15");
    expect(await sell(e, "2027-01-08T22:59:00Z")).toBe("2027-01-08/15");
    expect(await sell(e, "2027-01-08T23:00:00Z")).toBe("2027-01-09/20");
    expect(await sell(e, "2027-01-09T12:00:00Z")).toBe("besetzt");
    expect(await sell(k, "2027-01-09T12:00:00Z", true)).toBe("2027-01-09/6");
    const young = await village(q, "europe", "2027-01-05T12:00:00Z");
    await clockAt("2027-01-06T11:00:00Z");
    expect(await err(q`insert into public.market_sales (seed_id, user_id, small) values (${young.id}, ${young.owner}, false)`)).toMatch(/village too young/);
  });

  it("V5 the session's time zone does not matter (Berlin session = UTC session)", async () => {
    const b = postgres(withSessionTimeZone(url, "Europe/Berlin"), { max: 1, onnotice: () => {} });
    try {
      expect((await b`show timezone`)[0]!["TimeZone"]).toBe("Europe/Berlin");
      for (const at of ["2027-01-02T23:30:00Z", "2027-01-04T07:59:59Z", "2027-01-04T08:00:00Z", "2027-01-06T07:30:00Z"]) {
        const x = await village(q, "us-west"), y = await village(q, "us-west");
        expect(await sell(x, at, false, b)).toBe(await sell(y, at));
      }
    } finally { await b.end(); }
  });

  it("V6 the server path: two clicks at once book one sale, the other is told 'today'; after the map's midnight it is open again", async () => {
    const v = await village(q, "europe", "2026-12-01T00:00:00Z");
    await clockAt("2027-01-05T23:30:00Z");
    const two = await Promise.all([bookMarket(v.id, v.realm, v.owner), bookMarket(v.id, v.realm, v.owner)]);
    expect(two.filter((r) => r.ok).map((r) => (r.ok ? r.row.day : ""))).toEqual(["2027-01-06"]);
    expect(two.filter((r) => !r.ok)).toEqual([{ ok: false, code: "today" }]);
    expect((await q`select count(*)::int c from public.market_sales where seed_id = ${v.id}`)[0]!["c"]).toBe(1);
    await clockAt("2027-01-06T22:59:59Z");
    expect(await bookMarket(v.id, v.realm, v.owner)).toEqual({ ok: false, code: "today" });
    await clockAt("2027-01-06T23:00:00Z");
    expect(await bookMarket(v.id, v.realm, v.owner)).toMatchObject({ ok: true, row: { day: "2027-01-07" } });
  }, 120000);

  it("V7 random players on all twelve maps: no two sales on one map day from the switch; before it every booking as with 0114; the test sees the fault of a common UTC switch", async () => {
    await q.unsafe(`create table uhr.dorf (id uuid primary key, realm text, tz text, nr int);
      create table uhr.versuche (nr int, z timestamptz); select setseed(0.27);
      insert into uhr.versuche select n, g + random() * interval '20 minutes' from generate_series(1, 40) n, generate_series(timestamptz '2027-01-01 00:00+00', '2027-01-08', interval '30 minutes') g where random() < 0.08;
      create table uhr.erg (lauf text, seed_id uuid, day date, reward int, created_at timestamptz);
      create procedure uhr.lauf(_l text) language plpgsql as $$ declare a record; begin
        for a in select d.id, v.z from uhr.dorf d join uhr.versuche v using (nr) order by d.id, v.z loop
          perform set_config('uhr.z', a.z::text, true);
          begin insert into public.market_sales (seed_id, user_id) values (a.id, a.id); exception when unique_violation then null; end;
        end loop;
        insert into uhr.erg select _l, m.seed_id, m.day, m.reward, m.created_at from public.market_sales m join uhr.dorf d on d.id = m.seed_id;
        set local session_replication_role = replica;
        delete from public.market_sales where seed_id in (select id from uhr.dorf);
        set local session_replication_role = origin;
      end $$`);
    for (const r of ALL) for (let i = 1; i <= 40; i++) { const v = await village(q, r); await q`insert into uhr.dorf values (${v.id}, ${r}, ${REALM_TZ[r]}, ${i})`; }
    const search = () => q`alter function public.market_guard() set search_path to uhr, pg_catalog, public`;
    const doubles = async (l: string) => Object.fromEntries((await q`select d.realm, count(*)::int c from (select e.seed_id from uhr.erg e join uhr.dorf d on d.id = e.seed_id where e.lauf = ${l}
      and (e.created_at at time zone d.tz)::date >= ${FT2_3_DAY!} group by e.seed_id, (e.created_at at time zone d.tz)::date having count(*) > 1) x join uhr.dorf d on d.id = x.seed_id group by 1`).map((x) => [x["realm"], x["c"]]));
    await q`call uhr.lauf('neu')`;
    expect(await doubles("neu")).toEqual({});
    const [c] = await q`select count(*)::int c, count(*) filter (where e.day <> (e.created_at at time zone d.tz)::date)::int falsch,
      count(*) filter (where (e.reward = 20) <> (extract(dow from e.created_at at time zone d.tz) = 6))::int lohn from uhr.erg e join uhr.dorf d on d.id = e.seed_id where (e.created_at at time zone d.tz)::date >= ${FT2_3_DAY!}`;
    expect(c!["c"]).toBeGreaterThan(1000);
    expect([c!["falsch"], c!["lohn"]]).toEqual([0, 0]);

    // the guard of 0114 on the same attempts: identical before each map's switch, and with double sales after it
    const [cur] = await q`select pg_get_functiondef('public.market_guard()'::regprocedure) f`;
    await q.unsafe(GUARD_OLD); await search();
    await q`call uhr.lauf('alt')`;
    const diff = await q`with x as (select e.* from uhr.erg e join uhr.dorf d on d.id = e.seed_id where (e.created_at at time zone d.tz)::date < ${FT2_3_DAY!})
      (select seed_id, day, reward, created_at from x where lauf = 'neu' except select seed_id, day, reward, created_at from x where lauf = 'alt')
      union all (select seed_id, day, reward, created_at from x where lauf = 'alt' except select seed_id, day, reward, created_at from x where lauf = 'neu')`;
    expect(diff.length).toBe(0);
    expect(Object.keys(await doubles("alt")).length).toBeGreaterThan(0);

    // counter-proof: all maps at 00:00 UTC, unprotected — Asia sells twice on its 4th of January
    await q.unsafe(cur!["f"] as string);
    const [since] = await q`select pg_get_functiondef('public.ft2_3_since(text)'::regprocedure) f`;
    await q.unsafe(`create or replace function public.ft2_3_since(_realm text) returns date language sql stable as $$ select case when uhr.now() >= timestamptz '2027-01-04 00:00+00' then date '2000-01-01' end $$`);
    await q`call uhr.lauf('utc')`;
    expect((await doubles("utc"))["asia"]).toBeGreaterThan(0);
    await q.unsafe(since!["f"] as string);
    expect((await state(q))["zustand"]).toBe("danach");
  }, 300000);

  it("V8 the read-only check after the switch: clean on the rows of V2–V6, and it reports a planted double, wrong day and wrong reward", async () => {
    const run = async () => { const r = await q.reserve(); try { return ((await r.unsafe(file("nachpruefung.sql"))) as unknown as Record<string, unknown>[][]).flat().filter((x) => "tz" in x); } finally { r.release(); } };
    const clean = await run();
    expect(clean.map((x) => x["tz"])).toEqual(["America/Los_Angeles", "America/New_York", "Asia/Tokyo", "Europe/Berlin"]);
    for (const x of clean) { expect(Number(x["verkaeufe_neu"])).toBeGreaterThan(0); expect([x["doppelt"], x["tag_falsch"], x["lohn_falsch"]]).toEqual(["0", "0", "0"]); }
    const v = await village(q, "asia");
    expect(await sell(v, "2027-01-12T01:00:00Z")).toBe("2027-01-12/15");
    await q.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.market_sales (seed_id, user_id, small, day, reward, created_at) values (${v.id}, ${v.owner}, false, '2027-01-11', 20, '2027-01-12T02:00:00Z')`;
    });
    expect((await run()).find((x) => x["tz"] === "Asia/Tokyo")).toMatchObject({ doppelt: "1", tag_falsch: "1", lohn_falsch: "1" });
  });
});
