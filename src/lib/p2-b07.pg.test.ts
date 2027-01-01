// P2-B07 (docs/p2-b07-rangpruefung.md): Rang nur bei der ersten Rate. Prüft die Vorlage docs/sql/p2-b07 gegen das vollständige Schema; sie steht nicht im Journal.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: P2-B07 DB tests must run");
const d = BASE ? describe : describe.skip, DB = `b07_${process.pid}_${Date.now()}`;
const datei = (f: string) => readFileSync(new globalThis.URL(`../../docs/sql/p2-b07/${f}`, import.meta.url), "utf8");
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);
let n = 0; const uid = () => `00000000-0000-0000-0000-${(0xb07000 + ++n).toString(16).padStart(12, "0")}`;

d("P2-B07 Rangprüfung nur bei der ersten Rate (vollständiges Schema)", () => {
  let sql: postgres.Sql; type V = { id: string; owner: string; x: number; y: number };
  beforeAll(async () => { sql = postgres(await buildFullSchema(BASE!, DB), { max: 2, onnotice: () => {} }); }, 180000);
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

  it("davor: Nach einem Rangverlust lässt sich die begonnene erste Stufe nicht weiter bezahlen; Vorlage ändert genau zwei Funktionen, zweiter Lauf ohne Wirkung, Rücknahme auf den Stand davor", async () => {
    const v = await dorf(4); expect(await err(kauf(v, "cathedral1:r1", 1000))).toBe("ok"); await rang(v, 3); expect(await err(kauf(v, "cathedral1:r2", 1000))).toMatch(/rank too low/);
    expect(await zustand()).toEqual(["davor", "davor"]);
    const a = await stand(); await sql.unsafe(datei("migration_vorlage.sql")); const b = await stand(); expect(await zustand()).toEqual(["danach", "danach"]); expect(b.split(",").filter((x, i) => x !== a.split(",")[i])).toHaveLength(2);
    await sql.unsafe(datei("migration_vorlage.sql")); expect(await stand()).toBe(b); expect(await err(kauf(v, "cathedral1:r2", 1000))).toBe("ok");
    await sql.unsafe(datei("ruecknahme_vorlage.sql")); expect(await stand()).toBe(a); await sql.unsafe(datei("migration_vorlage.sql")); expect(await stand()).toBe(b);
  }, 120000);
  it("danach: erste Rate und Kauf ohne Raten verlangen den Rang; begonnen geht es bis zur fertigen Stufe weiter; Reihenfolge, Betrag und Rest prüft die Datenbank wie bisher", async () => {
    const klein = await dorf(3); expect(await err(kauf(klein, "cathedral1:r1", 1000))).toMatch(/rank too low/); expect(await err(kauf(klein, "cathedral1:r2", 1000))).toMatch(/previous step open/);
    expect(await err(kauf(klein, "cathedral1", 28000))).toMatch(/rank too low/); expect(await err(kauf(klein, "theater1:r1", 1000))).toBe("ok");
    const v = await dorf(4); expect(await err(kauf(v, "cathedral1:r1", 1000))).toBe("ok"); await rang(v, 2);
    expect(await err(kauf(v, "cathedral1:r1", 1000))).not.toBe("ok"); expect(await err(kauf(v, "cathedral1:r3", 1000))).toMatch(/previous step open/); expect(await err(kauf(v, "cathedral1:r2", 27001))).toMatch(/bad amount/);
    expect(await err(kauf(v, "cathedral1:r2", 20000))).toBe("ok"); expect(await err(kauf(v, "cathedral1", 7000))).toBe("ok"); expect(await err(kauf(v, "university1:r1", 1000))).toMatch(/rank too low/);
  }, 120000);
  it("weicht eine Funktion ab, ändert die Vorlage nichts", async () => {
    await sql.unsafe(datei("ruecknahme_vorlage.sql")); const def = (await sql`select pg_get_functiondef('public.monument_deposit_price(uuid, text, integer)'::regprocedure) d`)[0]!["d"] as string;
    await sql.unsafe(def.replace("'unknown item'", "'unknown  item'")); const a = await stand(); expect(await err(sql.unsafe(datei("migration_vorlage.sql")))).toMatch(/weicht ab/); expect(await stand()).toBe(a); expect(await zustand()).toEqual(["abweichend", "davor"]); await sql.unsafe(def);
  }, 60000);

  // P2-B10 (PR #291) ändert dieselbe Funktion an anderer Stelle. Seine Vorlage liegt nicht auf diesem Zweig; nachgestellt sind ihre drei Änderungen.
  // Die Prüfsummen 45b9…, 662a… und 89d9… in zustand.sql sind die, die jene Vorlage selbst verlangt: Stimmt die Nachstellung nicht, ist dieser Test rot.
  const PREIS = ["WHEN 'rank3' THEN 800\n", "WHEN 'rank3' THEN coalesce((SELECT CASE WHEN now() >= public.meister_since(s.realm) THEN 2400 END FROM public.seeds s WHERE s.id = NEW.seed_id), 800)\n"] as const;
  const STOFF = ["coalesce(public.monument_base_price(NEW.item), NEW.cost)", "coalesce(public.monument_base_price(NEW.item), CASE WHEN NEW.item = 'rank3' THEN 800 END, NEW.cost)"] as const;
  const ersetze = async (fn: string, alt: string, neu: string) => { const f = (await sql`select pg_get_functiondef(${fn}::regprocedure) d`)[0]!["d"] as string; expect(f).toContain(alt); await sql.unsafe(f.replaceAll(alt, neu)); };
  const GUARD = "public.purchase_guard()", STOFFE = "public.purchase_material()";
  const schalter = (an: boolean) => sql.unsafe(an ? "create function public.meister_since(_realm text) returns timestamptz language sql immutable set search_path to 'public' as $$SELECT CASE WHEN coalesce(_realm, '') <> '' THEN timestamptz '2027-01-19 00:00:00+00' END$$" : "drop function public.meister_since(text)");
  const b10 = async (an: boolean) => { if (an) await schalter(true); await ersetze(GUARD, PREIS[an ? 0 : 1], PREIS[an ? 1 : 0]); await ersetze(STOFFE, STOFF[an ? 0 : 1], STOFF[an ? 1 : 0]); if (!an) await schalter(false); };
  const lies = async () => (await sql.unsafe(datei("zustand.sql"))).map((r) => [r["zustand"], r["p2_b10"]]);

  it("gemeinsamer Lauf mit P2-B10: nach beiden meldet die Prüfabfrage zweimal danach, auch nach einer Wiederholung; Rücknahme nur rückwärts und auf den Stand davor", async () => {
    await sql.unsafe(datei("ruecknahme_vorlage.sql")); const davor = await stand(); expect(await lies()).toEqual([["davor", null], ["davor", false]]);
    await sql.unsafe(datei("migration_vorlage.sql")); const nurB07 = await stand(); expect(await lies()).toEqual([["danach", null], ["danach", false]]);
    await b10(true); const beide = await stand(); expect(await lies()).toEqual([["danach", null], ["danach", true]]);
    await sql.unsafe(datei("migration_vorlage.sql")); expect(await stand()).toBe(beide); expect(await lies()).toEqual([["danach", null], ["danach", true]]);
    // die Rücknahme von P2-B07 geht nicht, solange P2-B10 darüber liegt
    expect(await err(sql.unsafe(datei("ruecknahme_vorlage.sql")))).toMatch(/purchase_guard fehlt oder weicht ab/); expect(await stand()).toBe(beide);
    await b10(false); expect(await stand()).toBe(nurB07); expect(await lies()).toEqual([["danach", null], ["danach", false]]);
    await sql.unsafe(datei("ruecknahme_vorlage.sql")); expect(await stand()).toBe(davor); expect(await lies()).toEqual([["davor", null], ["davor", false]]);
  }, 120000);
  it("echte Abweichungen nach dem gemeinsamen Lauf fallen auf: fremde Änderung, halber P2-B10-Stand, fehlender Schalter, halbes P2-B07, fehlende Funktion", async () => {
    await sql.unsafe(datei("migration_vorlage.sql")); await b10(true); const beide = await stand();
    const probe = async (kaputt: () => Promise<unknown>, heil: () => Promise<unknown>, erwartet: string[]) => { await kaputt(); expect(await zustand()).toEqual(erwartet); await heil(); expect(await stand()).toBe(beide); expect(await zustand()).toEqual(["danach", "danach"]); };
    // der Preis des Meisters ist ein anderer als beschlossen; alles Übrige stimmt
    await probe(() => ersetze(GUARD, "THEN 2400 END", "THEN 2500 END"), () => ersetze(GUARD, "THEN 2500 END", "THEN 2400 END"), ["danach", "abweichend"]);
    await probe(() => ersetze(STOFFE, STOFF[1], STOFF[0]), () => ersetze(STOFFE, STOFF[0], STOFF[1]), ["danach", "abweichend"]);
    await probe(() => ersetze(GUARD, PREIS[1], PREIS[0]), () => ersetze(GUARD, PREIS[0], PREIS[1]), ["danach", "abweichend"]);
    await probe(() => schalter(false), () => schalter(true), ["danach", "abweichend"]);
    await probe(() => ersetze("public.monument_deposit_price(uuid, text, integer)", "mstep = 1 AND n = 1", "mstep = 1"), () => ersetze("public.monument_deposit_price(uuid, text, integer)", "IF mstep = 1 THEN\n    need_rank", "IF mstep = 1 AND n = 1 THEN\n    need_rank"), ["davor", "danach"]);
    await sql.unsafe("alter function public.monument_deposit_price(uuid, text, integer) rename to weg"); expect(await zustand()).toEqual(["fehlt", "danach"]); await sql.unsafe("alter function public.weg(uuid, text, integer) rename to monument_deposit_price");
    await b10(false);
  }, 120000);
  it("falsche Reihenfolge: P2-B10 zuerst meldet abweichend, und die Vorlage bricht ab, ohne etwas zu ändern", async () => {
    await sql.unsafe(datei("ruecknahme_vorlage.sql")); await b10(true); const a = await stand(); expect(await lies()).toEqual([["davor", null], ["abweichend", true]]);
    expect(await err(sql.unsafe(datei("migration_vorlage.sql")))).toMatch(/purchase_guard fehlt oder weicht ab/); expect(await stand()).toBe(a); await b10(false); expect(await zustand()).toEqual(["davor", "davor"]);
  }, 60000);
});
