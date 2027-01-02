// Vorlage Großbauten ab Kleinstadt (docs/sql/grossbauten-kleinstadt, außerhalb des Journals, Beschluss B vom 02.01.2027) gegen das vollständige Schema: der Rang für die
// erste Stufe, als Kauf und als erste Rate, für jeden Rang und jedes Monument gleich wie im Code. BUILD_MAIL_TEST_PG=postgres://…
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { monumentRank } from "@/game/economy";
import { HANDELSABGABE_TEST } from "@/game/handelsabgabe-ab";
import { MONUMENT_KEYS } from "@/game/world";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: Großbauten DB tests must run");
const d = BASE ? describe : describe.skip, DB = `gross_${process.pid}_${Date.now()}`;
const skript = (f: string) => readFileSync(new globalThis.URL(`../../docs/sql/grossbauten-kleinstadt/${f}.sql`, import.meta.url), "utf8");
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);
let n = 0; const uid = () => `00000000-0000-0000-0000-${(0xb9000 + ++n).toString(16).padStart(12, "0")}`;

d("Vorlage Großbauten ab Kleinstadt", () => {
  let sql: postgres.Sql; type V = { id: string; owner: string; x: number; y: number };
  const zustand = async () => ((await sql.unsafe(skript("zustand")).simple()) as unknown as Record<string, unknown>[][]).flat().find((r) => r && "zustand" in r)!;
  const stand = async () => (await sql`select string_agg(p.oid::regprocedure::text || md5(pg_get_functiondef(p.oid)) || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text) s from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'`)[0]!["s"] as string;
  const ab = (wann: string) => sql.unsafe(`create or replace function public.grossbau_since(_realm text) returns timestamptz language sql immutable set search_path to 'public' as $f$ SELECT CASE WHEN _realm = 'lab' THEN ${wann} END $f$`);
  beforeAll(async () => {
    sql = postgres(await buildFullSchema(BASE!, DB), { max: 1, onnotice: () => {} }); const davor = await stand(); expect((await zustand())["zustand"]).toBe("davor");
    await sql.unsafe(skript("vorlage")); const danach = await stand(); expect(danach).not.toBe(davor); expect(await zustand()).toMatchObject({ zustand: "danach", fremde_rechte: "0" }); await sql.unsafe(skript("vorlage")); expect(await stand()).toBe(danach);
    await sql.unsafe(skript("ruecknahme")); expect(await stand()).toBe(davor); expect((await zustand())["zustand"]).toBe("davor"); await sql.unsafe(skript("vorlage")); expect(await stand()).toBe(danach);
  }, 180000);
  afterAll(async () => { delete HANDELSABGABE_TEST["lab"]; await sql.end(); await dropDatabase(BASE!, DB); });
  const dorf = async (rank: number, way: string): Promise<V> => {
    const id = uid(), owner = uid(), x = 100 + (n % 80) * 5, y = 200;
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${owner}, 'Test', ${"Dorf " + n}, ${x}, ${y}, 'lab', now() - interval '5 days')`;
      await tx`insert into public.village_sites (seed_id, way, certified_at) values (${id}, ${way}, now() - interval '4 days')`;
      await tx`insert into public.rank_certificates (seed_id, rank, citizens, ways, certified_at) values (${id}, ${rank}, 3000, 2, now())`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, 'test_money', -400000, '2026-11-01T00:00:00Z')`; });
    await sql`select public.resource_refresh_try(${id}, (now() at time zone 'utc')::date)`;
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; for (const r of ["wood", "stone"]) await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${id}, ${r}, 900, 'prod', ${"test-" + ++n}, now())`; });
    return { id, owner, x, y };
  };
  const kauf = (v: V, item: string, cost: number) => sql.begin(async (tx) => { await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: v.owner, role: "authenticated" })}, true)`;
    const erste = /^[a-z]+1$/.test(item); await tx`insert into public.purchases (seed_id, user_id, item, cost, x, y) values (${v.id}, ${v.owner}, ${item}, ${cost}, ${erste ? v.x + 2 : null}, ${erste ? v.y : null})`; });
  const WEG: Record<string, string> = { harvest: "grain", guildtower: "workshop", lighthouse: "gateway" };
  /** every monument at ranks 2 to 5, as a first instalment and as a whole purchase */
  const probe = async (at: number) => { for (const rank of [2, 3, 4, 5]) for (const k of MONUMENT_KEYS) { const v = await dorf(rank, WEG[k] ?? "grain"), soll = rank >= monumentRank(k, "lab", at);
    const rate = await err(kauf(v, `${k}1:r1`, 100)), ganz = await err(kauf(await dorf(rank, WEG[k] ?? "grain"), `${k}1`, 1)); expect(rate, `${k} Rang ${rank}`)[soll ? "toBe" : "toMatch"](soll ? "ok" : /rank too low/); if (soll) expect(ganz, `${k} Rang ${rank}`).not.toMatch(/rank too low/); else expect(ganz, `${k} Rang ${rank}`).toMatch(/rank too low/); } };

  it("eingespielt ohne Stichtag, und bis zum Stichtag: die vier weiter erst ab Handelsstadt", async () => { delete HANDELSABGABE_TEST["lab"]; await probe(Date.now()); await ab("now() + interval '1 hour'"); HANDELSABGABE_TEST["lab"] = Date.now() + 36e5; const v = await dorf(3, "grain"); expect(await err(kauf(v, "cathedral1:r1", 100))).toMatch(/rank too low/); }, 120000);
  it("ab dem Stichtag: ab Kleinstadt, im Dorf weiter nicht; jeder andere Rang bleibt; Code und Datenbank gleich", async () => { await ab("now() - interval '1 hour'"); HANDELSABGABE_TEST["lab"] = Date.now() - 36e5; expect((await zustand())["zustand"]).toBe("aktiv"); await probe(Date.now()); }, 120000);
  it("gekauft wird zum vollen Preis und mit Material wie bisher; die Reihenfolge der Stufen bleibt", async () => {
    const v = await dorf(3, "grain"); expect(await err(kauf(v, "university2:r1", 100))).toMatch(/previous step open/); const preis = Number((await sql`select public.monument_step_price(${v.id}, 'university1') p`)[0]!["p"]), holz = async () => Number((await sql`select public.resource_stock(${v.id}, 'wood') w`)[0]!["w"]), h = await holz();
    expect(await err(kauf(v, "university1:r1", preis + 1))).toMatch(/bad amount/); expect(await err(kauf(v, "university1", preis))).toBe("ok"); expect(await holz()).toBeLessThan(h); expect(Number((await sql`select cost from public.purchases where seed_id = ${v.id} and item = 'university1'`)[0]!["cost"])).toBe(preis);
  }, 60000);
  it("weicht eine Funktion ab, ändert die Vorlage nichts; nach dem Stichtag keine Rücknahme", async () => {
    expect(await err(sql.unsafe(skript("ruecknahme")))).toMatch(/Stichtag ist erreicht/); await ab("NULL::timestamptz"); await sql.unsafe("create or replace function public.grossbau_since(_realm text) returns timestamptz language sql immutable set search_path to 'public' as $f$ SELECT NULL::timestamptz $f$"); expect(await err(sql.unsafe(skript("ruecknahme")))).toMatch(/schon einmal gesetzt/);
    // another content of the new function itself is seen as well
    const rang = (await sql`select pg_get_functiondef('public.grossbau_rang(uuid)'::regprocedure) d`)[0]!["d"] as string; expect((await zustand())["zustand"]).toBe("danach"); await sql.unsafe(rang.replace("THEN 3 ELSE 4", "THEN 3 ELSE 3")); expect((await zustand())["zustand"]).toBe("abweichend"); expect(await err(sql.unsafe(skript("vorlage")))).toMatch(/unerwarteter Zustand/); await sql.unsafe(rang);
    const def = (await sql`select pg_get_functiondef('public.monument_deposit_price(uuid, text, integer)'::regprocedure) d`)[0]!["d"] as string; await sql.unsafe(def.replace("'unknown item'", "'unknown  item'")); const a = await stand(); expect(await err(sql.unsafe(skript("vorlage")))).toMatch(/unerwarteter Zustand/); expect(await stand()).toBe(a); expect((await zustand())["zustand"]).toBe("abweichend");
  }, 60000);
});
