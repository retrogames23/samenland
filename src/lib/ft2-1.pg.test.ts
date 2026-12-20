// FT2-1 (migration 0207): Ehrenämter kostenlos, Herberge 2/3 eingestellt, kostenlose Titel zählen nicht als Kauf —
// against a throw-away PostgreSQL with the COMPLETE schema (full-schema.testkit.ts). BUILD_MAIL_TEST_PG=postgres://… .
// The delivered switch (ft2_1_since = NULL on every map) is tested as delivered; for the rules from T the test replaces
// ft2_1_since only (the clock cannot be moved), exactly as a later activation migration would.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";
import { FT2_1_SINCE, FT2_1_TEST, ft21Since } from "@/game/ft2-1";
import { REALMS } from "@/game/time";
import { TITLE_PRICE, titlePrice, type TitleStep } from "@/game/economy";
import { materialOf } from "@/game/resources";
import { countsAsBuilding } from "@/game/civic";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: FT2-1 DB tests must run");
const d = BASE ? describe : describe.skip;
const DB = `ft21_${process.pid}_${Date.now()}`;
const M0207 = migration("0207_ft2_1_ehrenaemter_herberge");
const M0209 = migration("0209_ft2_1_stichtag");
const UPTO_0208 = "0208_apply_0207_ft2_1_ehrenaemter_herberge";
const T_SQL = "2026-12-21 00:00:00+00";
/** 0209 with another instant (a run after T cannot wait for the clock) — the instant is the only difference to the file */
const m0209At = (ts: string) => { const out = M0209.replaceAll(T_SQL, ts); expect(out.split(ts).length - 1).toBe(M0209.split(T_SQL).length - 1); return out; };
const RUECKNAHME = readFileSync(new globalThis.URL("../../docs/sql/0209/ruecknahme.sql", import.meta.url), "utf8");
const zustand0209 = async (q: postgres.Sql) => {
  const text = readFileSync(new globalThis.URL("../../docs/sql/0209/zustand.sql", import.meta.url), "utf8");
  const sets = (await q.unsafe(text)) as unknown as Record<string, unknown>[][];
  return sets.flat().find((r) => "zustand" in r)!["zustand"] as string;
};
const sinceBody = async (q: postgres.Sql) => (await q`select p.prosrc, obj_description(p.oid, 'pg_proc') c, p.oid::int o from pg_proc p where p.oid = to_regprocedure('public.ft2_1_since(text)')`)[0];
/** an instant `min` minutes after the database clock, as a SQL literal */
const inMinutes = async (q: postgres.Sql, min: number) => (await q`select to_char((clock_timestamp() + make_interval(mins => ${min})) at time zone 'utc', 'YYYY-MM-DD HH24:MI:SS') || '+00' t`)[0]!["t"] as string;

let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0xf21000 + ++n).toString(16).padStart(12, "0")}`;
type V = { id: string; owner: string };
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);
const PAST = "2026-11-20 00:00:00+00";
/** The read-only state script docs/sql/0207/zustand.sql: its verdict ('davor' / 'danach' / 'abweichend'). */
const zustand = async (q: postgres.Sql) => {
  const text = readFileSync(new globalThis.URL("../../docs/sql/0207/zustand.sql", import.meta.url), "utf8");
  expect(text).toMatch(/^BEGIN TRANSACTION READ ONLY;$/m);
  expect(text.trimEnd().endsWith("ROLLBACK;")).toBe(true);
  const sets = (await q.unsafe(text)) as unknown as Record<string, unknown>[][];
  return sets.flat().find((r) => "zustand" in r)!["zustand"] as string;
};

d("FT2-1 (0207, complete schema)", () => {
  let sql: postgres.Sql;
  beforeAll(async () => { sql = postgres(await buildFullSchema(BASE!, DB), { max: 4, onnotice: () => {} }); }, 180000);
  afterAll(async () => { await sql.end(); await dropDatabase(BASE!, DB); });

  /** Sets T for every map; null = the state before 0209 (no T). The delivered state since 0209 is T_SQL. */
  const setSince = (ts: string | null) => sql.unsafe(`CREATE OR REPLACE FUNCTION public.ft2_1_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public'
    AS $$ SELECT ${ts == null ? "NULL::timestamptz" : `CASE WHEN _realm IS NULL OR _realm = '' THEN NULL ELSE timestamptz '${ts}' END`} $$`);

  /** A five-day-old craft village with store, a fresh rank certificate and the rows `had` (item, cost); `money`: a credit
   *  row so that purchases go through (left out where purchase rows are counted, since it is a row like any other). */
  const village = async (had: [string, number][] = [], money = true): Promise<V> => {
    const realm = "lab";
    const id = uid(), owner = uid(), x = 100 + (n % 80) * 5, y = 300;
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${owner}, 'Test', ${"Dorf " + n}, ${x}, ${y}, ${realm}, now() - interval '5 days')`;
      await tx`insert into public.village_sites (seed_id, way, certified_at) values (${id}, 'grain', now() - interval '4 days')`;
      await tx`insert into public.charters (seed_id, user_id, path) values (${id}, ${owner}, 'craft')`;
      await tx`insert into public.rank_certificates (seed_id, rank, citizens, ways, certified_at) values (${id}, 5, 3000, 2, now())`;
      if (money) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, 'test_money', -400000, '2026-11-01T00:00:00Z')`;
      for (const [i, [item, cost]] of had.entries())
        await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, ${item}, ${cost}, ${new Date(Date.parse("2026-11-02T00:00:00Z") + i * 3600e3).toISOString()})`;
    });
    await sql`select public.resource_refresh_try(${id}, (now() at time zone 'utc')::date)`;
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      for (const r of ["wood", "stone"]) await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${id}, ${r}, 90, 'prod', ${"test-" + ++n}, now())`;
    });
    return { id, owner };
  };
  type Row = { cost: number; material: { wood: [number, number]; stone: [number, number]; kontor: number } | null };
  /** A purchase as the client sends it: role authenticated through the real purchase_guard and purchase_material. */
  const buy = (v: V, item: string) => sql.begin(async (tx) => {
    await tx`select set_config('test.uid', ${v.owner}, true), set_config('test.role', 'authenticated', true)`;
    await tx.unsafe("set local role authenticated");
    return (await tx`insert into public.purchases (seed_id, user_id, item, cost, kontor_max) values (${v.id}, ${v.owner}, ${item}, 0, 100000) returning cost, material`)[0] as unknown as Row;
  });
  const balance = async (v: V) => (await sql`select public.village_balance(${v.id}) b`)[0]!["b"] as number;
  /** np exactly as quest_guard computes it (filter read from the live function text). */
  const np = async (id: string) => {
    const [r] = await sql`select pg_get_functiondef('public.quest_guard()'::regprocedure) as d`;
    const line = /SELECT count\(\*\) INTO np FROM purchases WHERE seed_id = NEW\.seed_id([^;]*);/.exec(r!["d"] as string)!;
    const [c] = await sql.unsafe(`select count(*)::int as n from public.purchases where seed_id = $1${line[1]!.replaceAll("NEW.seed_id", "$1")}`, [id]);
    return c!["n"] as number;
  };
  const tsCount = async (id: string) => ((await sql`select item, cost from public.purchases where seed_id = ${id}`) as unknown as { item: string; cost: number }[])
    .filter((r) => countsAsBuilding(r.item, r.cost)).length;
  const claim = async (v: V, quest: string, before: string[] = []) => {
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      for (const q of before) await tx`insert into public.quest_claims (seed_id, user_id, quest) values (${v.id}, ${v.owner}, ${q})`;
    });
    return err(sql`insert into public.quest_claims (seed_id, user_id, quest) values (${v.id}, ${v.owner}, ${quest})`);
  };
  const decree = async (id: string, since: string) =>
    (await sql`select public.princely_task_met(${id}, 'build', ${since}::timestamptz) as m`)[0]!["m"] as boolean;

  it("F0 ausgeliefert (0207 + 0209): jede Karte aus seeds_realm_check hat T = FT2_1_SINCE, ohne Karte NULL, nur service_role darf ausführen", async () => {
    const [con] = await sql`select pg_get_constraintdef(oid) d from pg_constraint where conname = 'seeds_realm_check'`;
    const maps = [...(con!["d"] as string).matchAll(/'([a-z0-9-]+)'::text/g)].map((m) => m[1]!).sort();
    expect(maps).toEqual([...REALMS, "lab"].sort());                      // Kartenabgleich: Datenbank = Code (12 Karten)
    for (const r of maps) {
      const [row] = await sql`select (extract(epoch from public.ft2_1_since(${r})) * 1000)::bigint as t`;
      expect(Number(row!["t"]), r).toBe(FT2_1_SINCE);
      expect(ft21Since(r), r).toBe(FT2_1_SINCE);                          // SQL = TypeScript
    }
    expect(await sql`select public.ft2_1_since(null) n, public.ft2_1_since('') e`).toEqual([{ n: null, e: null }]);
    expect(ft21Since(null)).toBeNull();
    expect(ft21Since("")).toBeNull();
    expect(await sql`select has_function_privilege('anon', 'public.ft2_1_since(text)', 'EXECUTE') a, has_function_privilege('authenticated', 'public.ft2_1_since(text)', 'EXECUTE') u, has_function_privilege('service_role', 'public.ft2_1_since(text)', 'EXECUTE') s`).toEqual([{ a: false, u: false, s: true }]);
    const before = await sinceBody(sql);
    const notes: string[] = [];
    const q = postgres(new globalThis.URL(`/${DB}`, BASE!).toString(), { max: 1, onnotice: (m) => notes.push(String(m["message"] ?? "")) });
    try { expect(await zustand0209(q)).toBe(`Stichtag ${T_SQL.slice(0, 10)}`); await q.unsafe(M0209); } finally { await q.end(); }
    expect(notes.join()).toContain("0209: Stichtag bereits gesetzt");
    expect(await sinceBody(sql)).toEqual(before);
  });

  it("F0b Wiederholung von 0207 auf dem Stand bis 0208 ändert nichts", async () => {
    const name = `${DB}_w0207`;
    const q = postgres(await buildFullSchema(BASE!, name, UPTO_0208), { max: 1, onnotice: () => {} });
    const notes: string[] = [];
    try {
      const defs = async () => (await q`select pg_get_functiondef('public.purchase_guard()'::regprocedure) || pg_get_functiondef('public.quest_guard()'::regprocedure) || pg_get_functiondef('public.princely_task_met(uuid, text, timestamptz)'::regprocedure) d`)[0]!["d"];
      const before = await defs();
      const r = postgres(new globalThis.URL(`/${name}`, BASE!).toString(), { max: 1, onnotice: (m) => notes.push(String(m["message"] ?? "")) });
      try { await r.unsafe(M0207); } finally { await r.end(); }
      expect(notes.join()).toContain("0207: bereits eingespielt");
      expect(await defs()).toBe(before);
    } finally { await q.end(); await dropDatabase(BASE!, name); }
  }, 180000);

  it("F1 ohne Stichtag: Titel kosten wie bisher (mit A1-Material), Herberge 2/3 bleiben kaufbar", async () => {
    await setSince(null);
    const v = await village([["markethall", 450], ["guildhall", 450], ["rank2", 250], ["belfry4", 700], ["rank3", 800], ["herberge", 420]]);
    const t1 = await buy(v, "title1");
    expect(t1.cost).toBe(500);
    expect([t1.material!.wood[0], t1.material!.stone[0]]).toEqual([materialOf("title1")!.wood, materialOf("title1")!.stone]);
    expect((await buy(v, "herberge2")).cost).toBe(500);
    expect((await buy(v, "herberge3")).cost).toBe(1100);
  });

  it("F2 unmittelbar vor T: bisherige Preise und Kaufmöglichkeiten", async () => {
    await sql.unsafe(`CREATE OR REPLACE FUNCTION public.ft2_1_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public' AS $$ SELECT now() + interval '1 hour' $$`);
    const v = await village([["guildhall", 450], ["rank2", 250], ["herberge", 420]]);
    expect((await buy(v, "title1")).cost).toBe(500);
    expect((await buy(v, "herberge2")).cost).toBe(500);
  });

  it("F3 ab T: Titel 0 Mark und 0 Material, Herberge 2/3 abgelehnt, Grundherberge und andere Ausbauten unverändert; SQL = TypeScript", async () => {
    await setSince(PAST);
    FT2_1_TEST["lab"] = Date.parse("2026-11-20T00:00:00Z");
    try {
      const v = await village([["guildhall", 450], ["rank2", 250], ["belfry4", 700], ["rank3", 800], ["backhaus", 260], ["granary", 300]]);
      const money = await balance(v);
      for (const st of ["title1", "title2", "title3"] as TitleStep[]) {
        const r = await buy(v, st);
        expect(r.cost).toBe(0);
        expect(r.cost).toBe(titlePrice(st, "lab", Date.now()));
        expect([r.material!.wood[0], r.material!.stone[0], r.material!.kontor]).toEqual([0, 0, 0]);
        expect(materialOf(st, "lab", Date.now())).toEqual({ wood: 0, stone: 0 });
      }
      expect(await balance(v)).toBe(money); // nichts abgebucht
      expect(await err(buy(v, "title1"))).toContain("step already paid"); // einmal je Stufe bleibt
      expect(await err(buy(v, "herberge2"))).toContain("previous step open"); // Reihenfolge vor dem Preis: Grundbau fehlt
      expect((await buy(v, "herberge")).cost).toBe(420); // Grundherberge bleibt kaufbar
      expect(await err(buy(v, "herberge2"))).toContain("item retired");
      expect((await buy(v, "backhaus2")).cost).toBe(400);
      expect((await buy(v, "granary2")).cost).toBe(450);
      // Voraussetzungen der Ehrenämter gelten weiter: ohne Zunftrang kein Titel, auch kostenlos
      const w = await village([["guildhall", 450]]);
      expect(await err(buy(w, "title1"))).toContain("rank missing");
      // eine Karte ohne gesetzten Stichtag (hier: der Stichtag gilt nur für Karten mit Namen) bleibt bei den alten Preisen
      expect(await sql`select public.ft2_1_since('') s`).toEqual([{ s: null }]);
    } finally {
      delete FT2_1_TEST["lab"];
      await setSince(T_SQL);
    }
  });

  it("F4 Zähler: bezahlte Titel zählen, kostenlose nicht; SQL (quest_guard np) = TypeScript countsAsBuilding", async () => {
    const paid = await village([["hunter", 100], ["title1", 500], ["title2", 1200]], false);
    const free = await village([["hunter", 100], ["title1", 0], ["title2", 0]], false);
    const mixed = await village([["hunter", 100], ["title1", 500], ["title2", 0], ["spital1", 0], ["rank2", 250]], false);
    expect([await np(paid.id), await np(free.id), await np(mixed.id)]).toEqual([3, 1, 4]);
    for (const v of [paid, free, mixed]) expect(await np(v.id)).toBe(await tsCount(v.id));
    // build / buy3 / buy6
    expect(await claim(free, "build")).toBe("ok");
    expect(await claim(free, "buy3", ["ten", "hamlet", "road"])).toContain("quest not done");
    expect(await claim(paid, "buy3", ["build", "ten", "hamlet", "road"])).toBe("ok");
    const six = await village([["bigstore", 380], ["hunter", 100], ["fisher", 140], ["title1", 500], ["title2", 0], ["title3", 0], ["dairy", 350]], false);
    expect(await np(six.id)).toBe(5);
    expect(await claim(six, "buy6", ["build", "ten", "hamlet", "road", "buy3", "fifty", "village", "roads2", "hundred", "town"])).toContain("quest not done");
    const sixPaid = await village([["bigstore", 380], ["hunter", 100], ["fisher", 140], ["title1", 500], ["title2", 1200], ["title3", 2500]], false);
    expect(await claim(sixPaid, "buy6", ["build", "ten", "hamlet", "road", "buy3", "fifty", "village", "roads2", "hundred", "town"])).toBe("ok");
  });

  it("F5 Erlass „build“: Kauf nach Annahme und Bestand ≥ 8 zählen kostenlose Titel nicht", async () => {
    // alle Zeilen ab 2026-11-02 stündlich; Erlass am 2026-11-02 00:30 angenommen
    const since = "2026-11-02T00:30:00Z";
    expect(await decree((await village([["hunter", 100], ["title1", 0]], false)).id, since)).toBe(false); // nur ein kostenloser Titel danach
    expect(await decree((await village([["hunter", 100], ["title1", 500]], false)).id, since)).toBe(true); // bezahlter Titel danach
    expect(await decree((await village([["hunter", 100], ["fisher", 140]], false)).id, since)).toBe(true); // gewöhnlicher Kauf danach
    // Bestand: 7 Käufe + 1 kostenloser Titel vor dem Erlass erreichen die 8 nicht, 7 + 1 bezahlter schon
    const seven: [string, number][] = ["hunter", "fisher", "herbs", "dairy", "backhaus", "granary", "healer"].map((i) => [i, 100]);
    const late = "2026-12-30T00:00:00Z";
    expect(await decree((await village([...seven, ["title1", 0]], false)).id, late)).toBe(false);
    expect(await decree((await village([...seven, ["title1", 500]], false)).id, late)).toBe(true);
  });

  it("F6 Bestand vor 0207 bleibt: Käufe, Aufgaben, Erlasse und Kassen unverändert; Integritätsprüfung gleich", async () => {
    const name = `${DB}_vor`;
    const q = postgres(await buildFullSchema(BASE!, name, "0206_apply_0205_l1_gruendungsschutz"), { max: 1, onnotice: () => {} });
    try {
      const id = uid(), owner = uid();
      await q.begin(async (tx) => {
        await tx`set local session_replication_role = replica`;
        await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${owner}, 'Alt', 'Altdorf', 50, 50, 'europe', now() - interval '60 days')`;
        for (const [item, cost] of [["hunter", 100], ["title1", 500], ["herberge", 420], ["herberge2", 500], ["herberge3", 1100]] as const)
          await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, ${item}, ${cost}, now() - interval '30 days')`;
        await tx`insert into public.quest_claims (seed_id, user_id, quest, reward) values (${id}, ${owner}, 'build', 30)`;
        await tx`insert into public.princely_tasks (seed_id, step, task, reward, done_at) values (${id}, 1, 'build', 40, now() - interval '10 days')`;
      });
      const snap = async () => (await q`select
        (select md5(string_agg(p.id::text || p.item || p.cost || p.created_at, ',' order by p.id)) from public.purchases p) p,
        (select md5(string_agg(c.id::text || c.quest || c.reward || c.created_at, ',' order by c.id)) from public.quest_claims c) c,
        (select md5(string_agg(t.id::text || t.task || t.reward || coalesce(t.done_at::text, ''), ',' order by t.id)) from public.princely_tasks t) t,
        public.village_balance(${id}) b,
        (select string_agg(pruefung || '=' || fehler, ',' order by pruefung) from public.economy_integrity_check()) i`)[0];
      const before = await snap();
      expect(await zustand(q)).toBe("davor");
      await q.unsafe(M0207);
      expect(await snap()).toEqual(before);
      expect(await zustand(q)).toBe("danach");
    } finally { await q.end(); await dropDatabase(BASE!, name); }
  }, 180000);

  it("F7 unerwarteter Ausgangszustand: Abbruch mit Angabe, nichts geändert", async () => {
    const name = `${DB}_abw`;
    const q = postgres(await buildFullSchema(BASE!, name, "0206_apply_0205_l1_gruendungsschutz"), { max: 1, onnotice: () => {} });
    try {
      // eine abweichende Fassung von princely_task_met (ein Zählfilter fehlt)
      await q.unsafe(`DO $x$ DECLARE d text; BEGIN d := pg_get_functiondef('public.princely_task_met(uuid, text, timestamptz)'::regprocedure);
        EXECUTE replace(d, $s$ AND item !~ '^[a-z]+[1-9]:r[1-9][0-9]*$')$s$ || chr(10) || $s$      OR$s$, $s$)$s$ || chr(10) || $s$      OR$s$); END $x$`);
      const pt = (await q`select pg_get_functiondef('public.princely_task_met(uuid, text, timestamptz)'::regprocedure) d`)[0]!["d"];
      const pg = (await q`select pg_get_functiondef('public.purchase_guard()'::regprocedure) d`)[0]!["d"];
      expect(await err(q.unsafe(M0207))).toMatch(/0207: unerwarteter Ausgangszustand.*princely_task_met Anker=1\/Marke=0/);
      expect(await q`select to_regprocedure('public.ft2_1_since(text)') is null n`).toEqual([{ n: true }]);
      expect((await q`select pg_get_functiondef('public.princely_task_met(uuid, text, timestamptz)'::regprocedure) d`)[0]!["d"]).toBe(pt);
      expect((await q`select pg_get_functiondef('public.purchase_guard()'::regprocedure) d`)[0]!["d"]).toBe(pg);
    } finally { await q.end(); await dropDatabase(BASE!, name); }
  }, 180000);

  it("F8 Kassenwalk: Setzen von T ändert keine Kasse, solange nichts gekauft wird", async () => {
    const v = await village([["hunter", 100], ["title1", 500], ["herberge", 420], ["herberge2", 500]]);
    await setSince(null);
    const off = await balance(v);
    await setSince(PAST);
    try { expect(await balance(v)).toBe(off); } finally { await setSince(T_SQL); }
    expect(TITLE_PRICE.title1).toBe(500);
  });
  /** a database built up to 0208 (FT2-1 without T), optionally with one village that has an owner (= production) */
  const db0208 = async (suffix: string, owned: boolean) => {
    const name = `${DB}_${suffix}`;
    const q = postgres(await buildFullSchema(BASE!, name, UPTO_0208), { max: 1, onnotice: () => {} });
    if (owned) await q.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${uid()}, ${uid()}, 'Prod', 'Prod', 320, 320, 'europe', now() - interval '30 days')`;
    });
    return { q, done: async () => { await q.end(); await dropDatabase(BASE!, name); } };
  };

  it("F9 0209 rechtzeitig (T zwei Stunden vor der Datenbankuhr): kein Stichtag → Stichtag; Wiederholung tut nichts (mit Besitzer-Dorf)", async () => {
    const { q, done } = await db0208("f9", true);
    try {
      const ahead = await inMinutes(q, 120);
      const m = m0209At(ahead);
      expect(await zustand0209(q)).toBe("kein Stichtag");
      await q.unsafe(m);
      expect((await sinceBody(q))!["prosrc"]).toContain(`timestamptz '${ahead}'`);
      const [r] = await q`select public.ft2_1_since('europe') = ${ahead}::timestamptz e, public.ft2_1_since('lab') = ${ahead}::timestamptz l, public.ft2_1_since('') is null x`;
      expect(r).toEqual({ e: true, l: true, x: true });
      const after = await sinceBody(q);
      await q.unsafe(m);
      expect(await sinceBody(q)).toEqual(after);
    } finally { await done(); }
  }, 180000);

  it("F9b die echte 0209 in einer Datenbank mit Besitzer-Dorf: vor T−15 min gesetzt, danach Abbruch ohne Änderung (gilt vor und nach T)", async () => {
    const { q, done } = await db0208("f9b", true);
    try {
      const [{ early }] = (await q`select clock_timestamp() <= ${T_SQL}::timestamptz - interval '15 minutes' early`) as unknown as [{ early: boolean }];
      const before = await sinceBody(q);
      const res = await err(q.unsafe(M0209));
      if (early) {
        expect(res).toBe("ok");
        expect(await zustand0209(q)).toBe(`Stichtag ${T_SQL.slice(0, 10)}`);
      } else {
        expect(res).toMatch(/0209: Stichtag .* liegt nicht mindestens 15 Minuten in der Zukunft/);
        expect(await sinceBody(q)).toEqual(before);
        expect(await zustand0209(q)).toBe("kein Stichtag");
      }
    } finally { await done(); }
  }, 180000);

  it("F10 0209 verspätet in einer Datenbank mit Besitzer-Dorf (Produktion): Abbruch, nichts geändert; 20 Minuten vorher geht", async () => {
    const { q, done } = await db0208("f10", true);
    try {
      const before = await sinceBody(q);
      for (const late of ["2026-12-19 00:00:00+00", "2000-01-01 00:00:00+00", await inMinutes(q, 10)])
        expect(await err(q.unsafe(m0209At(late))), late).toMatch(/0209: Stichtag .* liegt nicht mindestens 15 Minuten in der Zukunft/);
      expect(await sinceBody(q)).toEqual(before);                           // Rumpf, Kommentar, oid unverändert
      expect(await zustand0209(q)).toBe("kein Stichtag");
      expect(await err(q.unsafe(m0209At(await inMinutes(q, 20))))).toBe("ok");
    } finally { await done(); }
  }, 180000);

  it("F11 0209 nach T in einer Datenbank ohne Besitzer-Dörfer (CI, aus dem Journal gebaut): läuft durch", async () => {
    const { q, done } = await db0208("f11", false);
    try {
      expect(await q`select count(*)::int n from public.seeds where user_id is not null`).toEqual([{ n: 0 }]);
      expect(await err(q.unsafe(m0209At("2026-12-19 00:00:00+00")))).toBe("ok");
      expect((await sinceBody(q))!["prosrc"]).toContain("2026-12-19 00:00:00+00");
    } finally { await done(); }
  }, 180000);

  it("F12 0209 bei fremdem Rumpf: Abbruch ohne Änderung; in einem Lauf mit weiteren Anweisungen wird alles zurückgerollt", async () => {
    const { q, done } = await db0208("f12", true);
    try {
      await q.unsafe(`CREATE OR REPLACE FUNCTION public.ft2_1_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public' AS $$ SELECT now() $$`);
      const before = await sinceBody(q);
      expect(await err(q.unsafe(M0209))).toMatch(/0209: unerwarteter Rumpf/);
      expect(await sinceBody(q)).toEqual(before);
      // wie der Lovable-Worker: der ganze Lauf in EINER Transaktion – der Abbruch nimmt auch die Anweisung davor zurück
      expect(await err(q.begin(async (tx) => { await tx.unsafe("COMMENT ON FUNCTION public.ft2_1_since(text) IS 'vorher'"); await tx.unsafe(M0209); }))).toMatch(/0209: unerwarteter Rumpf/);
      expect(await sinceBody(q)).toEqual(before);
    } finally { await done(); }
  }, 180000);

  it("F13 Rücknahme nur vor T: Stichtag → NULL, Wiederholung tut nichts; nach T (Produktion) verweigert; fremder Rumpf → Abbruch", async () => {
    const { q, done } = await db0208("f13", true);
    try {
      // vor T: ein T 2 Stunden in der Zukunft der Datenbankuhr, Rücknahme für genau diesen Zeitpunkt
      const ahead = await inMinutes(q, 120);
      await q.unsafe(m0209At(ahead));
      expect(await err(q.unsafe(RUECKNAHME.replaceAll(T_SQL, ahead)))).toBe("ok");
      expect(await zustand0209(q)).toBe("kein Stichtag");
      expect(await q`select has_function_privilege('anon', 'public.ft2_1_since(text)', 'EXECUTE') a, has_function_privilege('authenticated', 'public.ft2_1_since(text)', 'EXECUTE') u, has_function_privilege('service_role', 'public.ft2_1_since(text)', 'EXECUTE') s`).toEqual([{ a: false, u: false, s: true }]);
      expect(await err(q.unsafe(RUECKNAHME.replaceAll(T_SQL, ahead)))).toBe("ok");   // nichts mehr zurückzunehmen
      // nach T: ein in der Vergangenheit liegendes T (in diese Datenbank ohne die 0209-Schranke gesetzt) wird nicht zurückgenommen
      const past = "2026-12-19 00:00:00+00";
      await q.unsafe(`CREATE OR REPLACE FUNCTION public.ft2_1_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public' AS $$ SELECT CASE WHEN _realm IS NULL OR _realm = '' THEN NULL::timestamptz ELSE timestamptz '${past}' END $$`);
      const set = await sinceBody(q);
      expect(await err(q.unsafe(RUECKNAHME.replaceAll(T_SQL, past)))).toMatch(/keine automatische Rücknahme nach T/);
      expect(await sinceBody(q)).toEqual(set);
      // fremder Rumpf
      await q.unsafe(`CREATE OR REPLACE FUNCTION public.ft2_1_since(_realm text) RETURNS timestamptz LANGUAGE sql STABLE SET search_path TO 'public' AS $$ SELECT now() $$`);
      expect(await err(q.unsafe(RUECKNAHME))).toMatch(/unerwarteter Rumpf/);
    } finally { await done(); }
  }, 180000);

});
