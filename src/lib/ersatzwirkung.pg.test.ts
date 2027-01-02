// Ersatzwirkungen (docs/sql/ersatzwirkungen, a template outside the journal) against a throw-away PostgreSQL with the complete schema. BUILD_MAIL_TEST_PG=postgres://…
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";
import { ERSATZ } from "@/game/ersatzwirkung";
import { ENCOUNTERS } from "@/game/encounters";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: Ersatzwirkungen DB tests must run");
const d = BASE ? describe : describe.skip;
const skript = (n: string) => readFileSync(new globalThis.URL(`../../docs/sql/ersatzwirkungen/${n}.sql`, import.meta.url), "utf8");
let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0xe50000 + ++n).toString(16).padStart(12, "0")}`;
type V = { id: string; owner: string };

d("Vorlage Ersatzwirkungen", () => {
  const DB = `ew_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql, davor: string, danach: string, zweimal: string, zurueck: string;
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
  const stand = async (v: V, frei: number | null) => { await sql`select public.resource_refresh_try(${v.id}, (now() at time zone 'UTC')::date)`;
    await sql`select public.resource_book(${v.id}, r, m, 'start', 'test:stand', now()) from (select r, (case when ${frei === null} then 10 else floor(public.resource_cap(${v.id}, r, now()))::int - ${frei ?? 0}::int end) - floor(public.resource_stock(${v.id}, r))::int as m from unnest(array['wood','stone']) r) x where m <> 0`; };
  /** As the later activation would: only this one function. Lab since 30 days, every other map off. */
  const an = () => sql.unsafe("create or replace function public.ersatz_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $f$ select case when _realm = 'lab' then now() - interval '30 days' end $f$");

  beforeAll(async () => {
    sql = postgres(await buildFullSchema(BASE!, DB), { max: 4, onnotice: () => {} });
    davor = await abdruck(); expect((await zustand())["zustand"]).toBe("davor");
    await sql.unsafe(skript("vorlage")); danach = await abdruck(); await sql.unsafe(skript("vorlage")); zweimal = await abdruck();
    expect(await zustand()).toMatchObject({ zustand: "danach", fremde_rechte: "0" });
    await sql.unsafe(skript("ruecknahme")); zurueck = await abdruck(); await sql.unsafe(skript("vorlage"));
    // a new function with other contents, another attribute, an extra one or one more right is seen by the check, and the template refuses; each is undone
    const def = async (f: string) => (await sql`select pg_get_functiondef(${f}::regprocedure) d`)[0]!["d"] as string, antwort = await def("public.ersatz_answer(text,text)");
    for (const [was, falsch, heil] of [["price", antwort.replace("'host', 30", "'host', 31"), antwort], ["attribute", antwort.replace("IMMUTABLE", "STABLE"), antwort],
      ["right", "grant execute on function public.ersatz_answer(text, text) to anon", "revoke execute on function public.ersatz_answer(text, text) from anon"],
      ["overload", "create function public.ersatz_answer(_event text) returns integer language sql as 'select 1'", "drop function public.ersatz_answer(text)"]] as const) {
      await sql.unsafe(falsch); expect((await zustand())["zustand"], was).toBe("abweichend"); if (was !== "right") await expect(sql.unsafe(skript("vorlage")), was).rejects.toThrow(/unerwarteter Zustand/); await sql.unsafe(heil);
    }
    expect((await zustand())["zustand"]).toBe("danach"); expect(await abdruck()).toBe(danach);
    // the questions of the village need their own instant (0237), which may lie ahead of the test day
    await sql.unsafe("create or replace function public.dorffragen_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $f$ select case when _realm <> '' then now() - interval '60 days' end $f$");
  }, 240000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DB); });

  it("M1 eine Anweisung, zweimal einspielbar, exakt zurücknehmbar; ein fremder Zustand bricht ab", async () => {
    expect(skript("vorlage").replace(/--.*$/gm, "").trim()).toMatch(/^DO \$ersatz\$[\s\S]*\$ersatz\$;$/);
    expect(danach).not.toBe(davor); expect(zweimal).toBe(danach); expect(zurueck).toBe(davor);
    const c = await sql.reserve();
    try { await c.unsafe("begin"); await c.unsafe("drop function public.ersatz_answer(text, text)"); await expect(c.unsafe(skript("vorlage"))).rejects.toThrow(/unerwarteter Zustand/); } finally { await c.unsafe("rollback"); c.release(); }
  });
  it("M2 Preise und Gaben gleich wie in ersatzwirkung.ts, auch für jede Antwort ohne Ersatz", async () => {
    for (const [e, cs] of Object.entries(ENCOUNTERS)) for (const c of Object.keys(cs)) {
      const a = ERSATZ[e]?.[c], db = (await sql`select * from public.ersatz_answer(${e}, ${c})`)[0];
      expect(db ? { ...db } : null, `${e}:${c}`).toEqual(a ? { cost: a.cost, wood: a.res?.wood ?? 0, stone: a.res?.stone ?? 0 } : null);
    }
  });
  it("A0 eingespielt, aber ohne Stichtag: alles wie bisher", async () => {
    const v = await village(); await stand(v, null);
    expect(await book(v, "journeyman", "host")).toBe(30); expect([await boons(v), await gifts(v)]).toEqual([1, []]); await pass(v, 7);
    expect(await book(v, "steg", "carpenter")).toBe(50); expect([await boons(v), await gifts(v)]).toEqual([2, []]);
  });
  it("W1 ab dem Stichtag bucht jede Antwort ihren Preis und ihre Gabe und kein Wachstum; eine Karte ohne Stichtag bleibt, wie sie ist", async () => {
    await an(); expect((await zustand())["zustand"]).toBe("aktiv");
    for (const [e, cs] of Object.entries(ERSATZ)) for (const [c, a] of Object.entries(cs)) {
      if (e === "wedding") continue; // needs a wedding of the village; its row is compared in M2
      const v = await village(); await stand(v, null);
      expect(await book(v, e, c), `${e}:${c}`).toBe(a.cost);
      expect([await boons(v), await gifts(v)], `${e}:${c}`).toEqual([0, [...(a.res?.wood ? [`wood:${a.res.wood}`] : []), ...(a.res?.stone ? [`stone:${a.res.stone}`] : [])]]);
    }
    const o = await village("europe"); await stand(o, null);
    expect(await book(o, "harvest", "feast")).toBe(20); expect([await boons(o), await gifts(o)]).toEqual([1, []]);
  });
  it("W2 keine Pause und keine andere Kaufsperre: bezahlte Gaben von Besuchern folgen so dicht aufeinander, wie Besucher kommen; die Material-Angebote behalten ihre eigene Pause", async () => {
    const v = await village(); await stand(v, null);
    for (const [e, c] of [["journeyman", "host"], ["harvest", "feast"], ["widow", "shelter"], ["monk", "copy"], ["merchant", "inn"], ["fair", "visit"]] as const) { expect(await book(v, e, c), `${e}:${c}`).toBe(ERSATZ[e]![c]!.cost); await pass(v, 7); }
    expect(await book(v, "merchant", "market")).toBe(60); await pass(v, 7); expect(await book(v, "fair", "stall")).toContain("resource pause");
  });
  it("W3 volles Lager: eine bezahlte Gabe wird ohne Buchung abgelehnt, eine kostenlose nie; sechs frühere Boni sperren nichts mehr", async () => {
    const v = await village(); await stand(v, 0);
    expect(await book(v, "journeyman", "settle")).toContain("store full"); expect([await kasse(v), await gifts(v)]).toEqual([0, []]);
    expect(await book(v, "bier", "frei")).toBe(0); expect(await gifts(v)).toEqual([]);
    const w = await village("europe"); // six growth boons where the rule is off …
    for (const [e, c] of [["journeyman", "settle"], ["widow", "shelter"], ["surveyor", "map"], ["orphan", "adopt"], ["monk", "copy"], ["ruin", "shrine"]] as const) { expect(typeof (await book(w, e, c)), e).toBe("number"); await pass(w, 7); }
    expect(await book(w, "merchant", "inn")).toContain("boons full");
    await sql.unsafe("create or replace function public.ersatz_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $f$ select now() - interval '1 second' $f$");
    await stand(w, null); // … and the moment it begins
    expect([await boons(w), await book(w, "merchant", "inn"), await gifts(w)]).toEqual([0, 15, ["wood:6"]]);
    await an();
  });
  it("R1 nach einem erreichten Stichtag verweigert sich die Rücknahme", async () => { await village(); await expect(sql.unsafe(skript("ruecknahme"))).rejects.toThrow(/Stichtag ist erreicht/); });
  it("R2 auch nach dem Zurücksetzen auf NULL verweigert sie sich: Der Schalter wurde seit dem Einspielen ersetzt", async () => {
    await sql.unsafe("create or replace function public.ersatz_since(_realm text) returns timestamptz language sql immutable set search_path to 'public' as $f$ SELECT NULL::timestamptz $f$");
    const vor = await abdruck(); await expect(sql.unsafe(skript("ruecknahme"))).rejects.toThrow(/schon einmal gesetzt/); expect(await abdruck()).toBe(vor); await an();
  });
});
