// P2-B10 (docs/meister.md): Preis des Meisterrechts 2.400 statt 800 Mark ab dem Stichtag, Material unverändert. Prüft die Migration 0242
// gegen das vollständige Schema bis 0240, ohne und mit P2-B07. Der Code ist die Vergleichsgröße (rankPrice, materialOf).
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { rankPrice } from "@/game/economy";
import { MEISTER_SINCE, MEISTER_TEST } from "@/game/meister";
import { materialOf } from "@/game/resources";
import type { CharterPath } from "@/game/world";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: P2-B10 DB tests must run");
const d = BASE ? describe : describe.skip, DB = `b10_${process.pid}_${Date.now()}`, DAY = 864e5;
const datei = (f: string) => readFileSync(new globalThis.URL(`../../docs/sql/p2-b10/${f}`, import.meta.url), "utf8");
const tag = (n: number) => new Date(Math.floor(Date.now() / DAY + n) * DAY).toISOString().replace("T", " ").replace(".000Z", "+00");
const TAG = "0242_p2_b10_meister", TAG07 = "0241_p2_b07_rangpruefung", DAVOR = "0240_apply_0239_ausgang_gedaechtnis", M = migration(TAG);
const T_VORLAGE = "2027-01-19 00:00:00+00";
const vorlage = (t: string) => M.replaceAll(T_VORLAGE, t);
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);
/** P2-B07 (PR #266, docs/p2-b07-rangpruefung.md) ändert dieselbe Funktion an anderer Stelle. */
const B07: [string, string] = ["  IF mkey IS NOT NULL AND mstep = 1 THEN\n    need_rank := CASE mkey", "  IF mkey IS NOT NULL AND mstep = 1 AND public.monument_paid(NEW.seed_id, NEW.item) = 0 THEN\n    need_rank := CASE mkey"];
let n = 0; const uid = () => `00000000-0000-0000-0000-${(0xb10000 + ++n).toString(16).padStart(12, "0")}`;

d("P2-B10 Meisterrecht: Preis und Material (vollständiges Schema)", () => {
  let sql: postgres.Sql; type V = { id: string; owner: string };
  beforeAll(async () => { sql = postgres(await buildFullSchema(BASE!, DB, DAVOR), { max: 1, onnotice: () => {} }); }, 180000);
  afterAll(async () => { await sql.end(); await dropDatabase(BASE!, DB); });
  afterEach(() => { delete MEISTER_TEST["lab"]; });
  const alsBesitzer = <R>(f: (tx: postgres.TransactionSql) => Promise<R>) => sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; return f(tx); });
  const dorf = async (path: CharterPath, geld = 100000, holz = 90): Promise<V> => {
    const id = uid(), owner = uid();
    await alsBesitzer(async (tx) => {
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${owner}, 'Test', ${"Dorf " + n}, ${100 + (n % 80) * 5}, 200, 'lab', now() - interval '5 days')`;
      await tx`insert into public.charters (seed_id, user_id, path, created_at) values (${id}, ${owner}, ${path}, now() - interval '4 days')`;
      await tx`insert into public.village_sites (seed_id, way, certified_at) values (${id}, 'grain', now() - interval '4 days')`;
      await tx`insert into public.rank_certificates (seed_id, rank, citizens, ways, certified_at) values (${id}, 4, 3000, 2, now())`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, 'test_money', ${-geld}, '2026-11-01T00:00:00Z')`;
      for (const it of ["chest2", "chest3", "chest4", "herbs", "belfry1", "belfry2", "belfry3", "belfry4", ...["guildhall", "markethall", "library", "dairy"], "rank2"]) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, ${it}, 0, now() - interval '3 days')`;
    });
    await sql`select public.resource_refresh_try(${id}, (now() at time zone 'utc')::date)`;
    if (holz) await alsBesitzer(async (tx) => { for (const r of ["wood", "stone"]) await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${id}, ${r}, ${holz}, 'prod', ${"test-" + ++n}, now())`; });
    return { id, owner };
  };
  const kauf = (v: V, item: string, kontor: number | null = null) => sql.begin(async (tx) => {
    await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: v.owner, role: "authenticated" })}, true)`;
    return (await tx`insert into public.purchases (seed_id, user_id, item, kontor_max) values (${v.id}, ${v.owner}, ${item}, ${kontor}) returning cost, material`)[0]! as unknown as { cost: number; material: { wood: number[]; stone: number[]; kontor: number } };
  });
  const stand = async () => (await sql`select string_agg(p.oid::regprocedure || ' ' || md5(pg_get_functiondef(p.oid) || coalesce(p.proacl::text, '')), E'\n' order by p.oid::regprocedure::text collate "C") s from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind <> 'a'`)[0]!["s"] as string;
  const lies = async () => { const r = (await sql.unsafe(datei("zustand.sql")) as unknown as Record<string, unknown>[][]).flat().find((x) => x["zustand"])!; return { zustand: r["zustand"], b07: r["p2_b07"], katalog: r["katalog"] }; };
  const b07 = async (an: boolean) => { const f = (await sql`select pg_get_functiondef('public.purchase_guard()'::regprocedure) f`)[0]!["f"] as string; await sql.unsafe(an ? f.replace(...B07) : f.replace(B07[1], B07[0])); };
  const zurueck = () => alsBesitzer(async (tx) => { await tx`update public.seeds set user_id = null`; }).then(() => sql.unsafe(datei("ruecknahme_vorlage.sql")));

  it("die Migration steht im Journal direkt nach 0241 und nennt genau einmal denselben Stichtag wie der Code: 19.01.2027, 00:00 UTC; nur ein UTC-Tagesbeginn wird angenommen", async () => {
    const t = journalTags(), i = t.indexOf(DAVOR); expect(t.slice(i + 1, i + 3)).toEqual([TAG07, TAG]); expect(t.filter((x) => x.includes("p2_b10"))).toEqual([TAG]); expect(MEISTER_SINCE).toBe(Date.UTC(2027, 0, 19));
    expect(M.match(/timestamptz '\d{4}[^']*'/g)).toEqual([`timestamptz '${T_VORLAGE}'`]); expect(Date.parse(T_VORLAGE.replace(" ", "T").replace("+00", "Z"))).toBe(MEISTER_SINCE);
    const a = await stand();
    expect(await err(sql.unsafe(vorlage("2030-01-01 05:00:00+00")))).toMatch(/kein UTC-Tagesbeginn/); expect(await stand()).toBe(a); expect((await lies()).zustand).toBe("davor");
  }, 60000);

  it("vor dem Stichtag gilt der alte Preis; genau zwei Funktionen geändert, eine neue ohne Recht für Spieler; zweiter Lauf ohne Wirkung, anderer Stichtag abgelehnt; Rücknahme auf den Stand davor", async () => {
    const a = await stand(), z = await lies(); await sql.unsafe(vorlage(tag(30))); const b = await stand(), y = await lies();
    expect([z.zustand, y.zustand, y.b07]).toEqual(["davor", "danach", false]); expect(y.katalog).toBe(z.katalog);
    expect(b.split("\n").filter((x) => !a.split("\n").includes(x)).map((x) => x.split("(")[0]).sort()).toEqual(["meister_since", "purchase_guard", "purchase_material"]);
    expect((await sql`select public.meister_since('europe') = public.meister_since('lab') g, public.meister_since('') is null l, public.meister_since(null) is null o, has_function_privilege('anon', 'public.meister_since(text)', 'execute') an, has_function_privilege('authenticated', 'public.meister_since(text)', 'execute') au, has_function_privilege('service_role', 'public.meister_since(text)', 'execute') s`)[0]).toEqual({ g: true, l: true, o: true, an: false, au: false, s: true });
    const v = await dorf("farm"); expect(await kauf(v, "rank3")).toMatchObject({ cost: 800, material: { wood: [20, 0], stone: [13, 0], kontor: 0 } });
    await sql.unsafe(vorlage(tag(30))); expect(await stand()).toBe(b); expect(await err(sql.unsafe(vorlage(tag(31))))).toMatch(/anderen Stichtag/);
    await sql.unsafe(datei("ruecknahme_vorlage.sql")); expect(await stand()).toBe(a); await sql.unsafe(datei("ruecknahme_vorlage.sql")); expect(await stand()).toBe(a);
  }, 120000);

  it("Schranke: mit Besitzer-Dörfern weniger als 6 Stunden vor oder nach dem Stichtag kein Lauf und nach ihm keine Rücknahme", async () => {
    await dorf("farm"); const a = await stand(); expect(await err(sql.unsafe(vorlage(tag(0))))).toMatch(/6 Stunden/); expect(await stand()).toBe(a);
  }, 60000);

  it.each([false, true])("ab dem Stichtag in allen vier Satzungen 2.400 Mark, 20 Holz und 13 Stein, wie der Code; einmal je Dorf (mit P2-B07: %s)", async (mitB07) => {
    if (mitB07) await b07(true);
    // Lauf wie auf Produktion vor dem Stichtag, der hier schon vorbei ist: ohne Besitzer-Dörfer
    await alsBesitzer((tx) => tx`update public.seeds set user_id = null`); const a = await stand(); await sql.unsafe(vorlage(tag(-1))); MEISTER_TEST["lab"] = Date.now() - DAY; expect((await lies())).toMatchObject({ zustand: "danach", b07: mitB07 });
    for (const p of ["farm", "craft", "trade", "culture"] as const) {
      const v = await dorf(p), need = materialOf("rank3", "lab", Date.now())!; const r = await kauf(v, "rank3");
      expect(r, p).toMatchObject({ cost: rankPrice("rank3", "lab", Date.now()), material: { wood: [need.wood, 0], stone: [need.stone, 0], kontor: 0 } }); expect(r.cost).toBe(2400);
      expect((await sql`select resource, sum(amount)::int a from public.resource_ledger where seed_id = ${v.id} and kind = 'build' group by 1 order by 1`).map((x) => [x["resource"], x["a"]])).toEqual([["stone", -13], ["wood", -20]]);
      expect(await err(kauf(v, "rank3"))).not.toBe("ok"); expect((await sql`select count(*)::int c from public.purchases where seed_id = ${v.id} and item = 'rank3'`)[0]!["c"]).toBe(1);
    }
    // andere Preise und ihr Material unverändert
    const v = await dorf("trade"); await alsBesitzer((tx) => tx`delete from public.purchases where seed_id = ${v.id} and item = 'rank2'`); expect(await kauf(v, "rank2")).toMatchObject({ cost: 250, material: { wood: [6, 0], stone: [0, 0] } });
    // zu wenig Geld für den neuen, genug für den alten Preis; fehlendes Material kauft das Kontor nur bis zur bestätigten Grenze
    expect(await err(kauf(await dorf("farm", 1500), "rank3"))).toMatch(/not enough money/);
    const leer = await dorf("craft", 100000, 0); await alsBesitzer((tx) => tx`delete from public.resource_ledger where seed_id = ${leer.id}`); expect(await err(kauf(leer, "rank3"))).toMatch(/material short/);
    const teuer = await kauf(leer, "rank3", 5000); expect(teuer.material).toMatchObject({ wood: [20, 20], stone: [13, 13] }); expect(teuer.cost).toBe(2400 + teuer.material.kontor);
    expect(await err(sql.unsafe(datei("ruecknahme_vorlage.sql")))).toMatch(/Stichtag ist vorbei/); await zurueck(); expect(await stand()).toBe(a); if (mitB07) await b07(false);
  }, 120000);

  it("weicht eine der Funktionen ab, ändert die Migration nichts", async () => {
    await alsBesitzer((tx) => tx`update public.seeds set user_id = null`);
    for (const f of ["purchase_guard", "purchase_material"]) {
      const def = (await sql`select pg_get_functiondef(p.oid) f from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = ${f}`)[0]!["f"] as string;
      await sql.unsafe(def.replace("BEGIN\n", "BEGIN\n  -- fremd\n")); const a = await stand();
      expect(await err(sql.unsafe(vorlage(tag(30))))).toMatch(new RegExp(`${f} fehlt oder weicht ab`)); expect(await stand()).toBe(a); expect((await lies()).zustand).toBe("abweichend"); await sql.unsafe(def);
    }
    expect((await lies()).zustand).toBe("davor");
  }, 60000);
});
