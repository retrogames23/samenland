// P2-B07 (docs/p2-b07-rangpruefung.md): Rang nur bei der ersten Rate. Prüft die Migration 0241 gegen das vollständige Schema bis 0240. Der gemeinsame Lauf mit P2-B10: p2-b07-p2-b10.pg.test.ts.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: P2-B07 DB tests must run");
const d = BASE ? describe : describe.skip, DB = `b07_${process.pid}_${Date.now()}`;
const datei = (f: string) => readFileSync(new globalThis.URL(`../../docs/sql/p2-b07/${f}`, import.meta.url), "utf8");
const TAG = "0241_p2_b07_rangpruefung", DAVOR = "0240_apply_0239_ausgang_gedaechtnis", M = migration(TAG);
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);
let n = 0; const uid = () => `00000000-0000-0000-0000-${(0xb07000 + ++n).toString(16).padStart(12, "0")}`;

d("P2-B07 Rangprüfung nur bei der ersten Rate (vollständiges Schema)", () => {
  let sql: postgres.Sql; type V = { id: string; owner: string; x: number; y: number };
  beforeAll(async () => { sql = postgres(await buildFullSchema(BASE!, DB, DAVOR), { max: 2, onnotice: () => {} }); }, 180000);
  afterAll(async () => { await sql.end(); await dropDatabase(BASE!, DB); });
  const dorf = async (rank: number): Promise<V> => {
    const id = uid(), owner = uid(), x = 100 + (n % 80) * 5, y = 200;
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${owner}, 'Test', ${"Dorf " + n}, ${x}, ${y}, 'lab', now() - interval '5 days')`;
      await tx`insert into public.village_sites (seed_id, way, certified_at) values (${id}, 'grain', now() - interval '4 days')`;
      await tx`insert into public.rank_certificates (seed_id, rank, citizens, ways, certified_at) values (${id}, ${rank}, 3000, 2, now())`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, 'test_money', -400000, '2026-11-01T00:00:00Z')`; });
    await sql`select public.resource_refresh_try(${id}, (now() at time zone 'utc')::date)`;
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; for (const r of ["wood", "stone"]) await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${id}, ${r}, 90, 'prod', ${"test-" + ++n}, now())`; });
    return { id, owner, x, y };
  };
  const rang = (v: V, r: number) => sql`update public.rank_certificates set rank = ${r}, certified_at = now() where seed_id = ${v.id}`;
  const kauf = (v: V, item: string, cost: number) => sql.begin(async (tx) => { await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: v.owner, role: "authenticated" })}, true)`;
    const erste = /^[a-z]+1$/.test(item); return (await tx`insert into public.purchases (seed_id, user_id, item, cost, x, y) values (${v.id}, ${v.owner}, ${item}, ${cost}, ${erste ? v.x + 2 : null}, ${erste ? v.y : null}) returning cost`)[0]!["cost"]; });
  const stand = async () => (await sql`select string_agg(md5(pg_get_functiondef(p.oid) || coalesce(p.proacl::text, '')), ',' order by p.oid) s, count(*) filter (where false) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind <> 'a'`)[0]!["s"] as string;

  const zustand = async () => (await sql.unsafe(datei("zustand.sql"))).map((r) => r["zustand"]);

  it("steht im Journal direkt nach 0240", () => { const t = journalTags(); expect(t[t.indexOf(DAVOR) + 1]).toBe(TAG); });
  it("davor: Nach einem Rangverlust lässt sich die begonnene erste Stufe nicht weiter bezahlen; die Migration ändert genau zwei Funktionen, zweiter Lauf ohne Wirkung, Rücknahme auf den Stand davor", async () => {
    const v = await dorf(4); expect(await err(kauf(v, "cathedral1:r1", 1000))).toBe("ok"); await rang(v, 3); expect(await err(kauf(v, "cathedral1:r2", 1000))).toMatch(/rank too low/);
    expect(await zustand()).toEqual(["davor", "davor"]);
    const a = await stand(); await sql.unsafe(M); const b = await stand(); expect(await zustand()).toEqual(["danach", "danach"]); expect(b.split(",").filter((x, i) => x !== a.split(",")[i])).toHaveLength(2);
    await sql.unsafe(M); expect(await stand()).toBe(b); expect(await err(kauf(v, "cathedral1:r2", 1000))).toBe("ok");
    await sql.unsafe(datei("ruecknahme_vorlage.sql")); expect(await stand()).toBe(a); await sql.unsafe(M); expect(await stand()).toBe(b);
  }, 120000);
  it("danach: erste Rate und Kauf ohne Raten verlangen den Rang; begonnen geht es bis zur fertigen Stufe weiter; Reihenfolge, Betrag und Rest prüft die Datenbank wie bisher", async () => {
    const klein = await dorf(3); expect(await err(kauf(klein, "cathedral1:r1", 1000))).toMatch(/rank too low/); expect(await err(kauf(klein, "cathedral1:r2", 1000))).toMatch(/previous step open/);
    expect(await err(kauf(klein, "cathedral1", 28000))).toMatch(/rank too low/); expect(await err(kauf(klein, "theater1:r1", 1000))).toBe("ok");
    const v = await dorf(4); expect(await err(kauf(v, "cathedral1:r1", 1000))).toBe("ok"); await rang(v, 2);
    expect(await err(kauf(v, "cathedral1:r1", 1000))).not.toBe("ok"); expect(await err(kauf(v, "cathedral1:r3", 1000))).toMatch(/previous step open/); expect(await err(kauf(v, "cathedral1:r2", 27001))).toMatch(/bad amount/);
    expect(await err(kauf(v, "cathedral1:r2", 20000))).toBe("ok"); expect(await err(kauf(v, "cathedral1", 7000))).toBe("ok"); expect(await err(kauf(v, "university1:r1", 1000))).toMatch(/rank too low/);
  }, 120000);
  it("weicht eine Funktion ab, ändert die Migration nichts", async () => {
    await sql.unsafe(datei("ruecknahme_vorlage.sql")); const def = (await sql`select pg_get_functiondef('public.monument_deposit_price(uuid, text, integer)'::regprocedure) d`)[0]!["d"] as string;
    await sql.unsafe(def.replace("'unknown item'", "'unknown  item'")); const a = await stand(); expect(await err(sql.unsafe(M))).toMatch(/weicht ab/); expect(await stand()).toBe(a); expect(await zustand()).toEqual(["abweichend", "davor"]); await sql.unsafe(def);
  }, 60000);
});
