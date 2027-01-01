// FT4 E1, rule 3 (docs/ft4-e1-grunddorf.md, switched off): the template docs/sql/ft4-grunddorf and the booking of coupled days across
// the change from rule 2 to rule 3, against a throw-away PostgreSQL with the COMPLETE schema. BUILD_MAIL_TEST_PG=postgres://… ; own
// database. Never point this at a shared or production database.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";
import { ohneSchonfrist } from "./schonfrist.testkit";
import { economyWorldAt } from "@/game/economy-world";
import { residentTax } from "@/game/resident-tax";
import { inRealm } from "@/game/time";
import { GRUNDDORF_TEST } from "@/game/versorgung/grunddorf-ab";
import { KOPPLUNG_TEST } from "@/game/versorgung/kopplung";
import { ersterTag, tagesende, vollendeteTage } from "@/game/versorgung/versorgungstag";
import { gekoppelteZeilen } from "@/game/versorgung/zulassungen";
import { clearPlanCaches, planDemandCfg } from "@/game/world";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: FT4 Grunddorf DB tests must run");
const d = BASE ? describe : describe.skip;
const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null }));
vi.mock("@/game/versorgung/kopplung", async (echt) => (await import("./kopplung.testkit")).nurLab(await echt()));
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));
const { loadEconomyInput, resetWeddingSwitchCache } = await import("./treasury.server");
(await import("@/game/versorgung/kopplungsstart")).KOPPLUNGSSTART_TEST.alteRegel = true;   // hier rechnet eine öffentliche Karte nach Regelfassung 2
const { hintergrundlauf } = await import("./fortschreibung.server");
const { ladeVersorgungslage } = await import("./versorgungslage.server");

const TAG = 864e5, H = 36e5, iso = (t: number) => new Date(t).toISOString(), datei = (f: string) => readFileSync(new globalThis.URL(`../../docs/sql/ft4-grunddorf/${f}.sql`, import.meta.url), "utf8");

d("FT4 E1 Regelfassung 3 (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `ft4grund_${process.pid}_${Date.now()}`, since = planDemandCfg.since, T = Date.now() - 6 * TAG, AB = T + 2 * TAG;
  const dorf = [12, 1].map((alter, i) => ({ id: `00000000-0000-0000-0000-0000006d000${i}`, owner: `00000000-0000-0000-0000-0000006e000${i}`, created: Date.now() - alter * TAG - 5 * H }));
  let sql: postgres.Sql;
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const fehler = async (p: Promise<unknown>) => { try { await p; return "ok"; } catch (e) { return (e as Error).message; } };
  const zeilen = (id: string) => sql<{ tag: number; art: string; regel: number; esser: number; beleg: { bewohner: number; grund?: Record<string, number>; zuzug?: { haushalte: number; bau: number } } }[]>`select tag, art, regel, esser, beleg from public.versorgung_tage where seed_id = ${id} order by tag`;
  const durch = async () => { for (let i = 0; i < 40 && (await hintergrundlauf()).offen; i++); };

  beforeAll(async () => {
    planDemandCfg.since = Date.now() - 200 * TAG; GRUNDDORF_TEST.ab = AB; clearPlanCaches(); KOPPLUNG_TEST.add("europe");
    sql = postgres(await buildFullSchema(BASE!, DB), { max: 8, onnotice: () => {} }); pg.sql = sql; await ohneSchonfrist(sql);
    await sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT CASE WHEN _realm = 'europe' THEN timestamptz '${iso(T)}' END $$`);
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`;
      await tx`insert into public.tax_cutover (singleton, at) values (true, now() - interval '60 days') on conflict (singleton) do update set at = excluded.at`;
      for (const t of ["purchases", "seeds"]) await tx.unsafe(`delete from public.${t}`);
      for (const [i, v] of dorf.entries()) {
        await tx.unsafe("insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values ($1, $2, 'Test', $3, $4, 260, 'europe', $5)", [v.id, v.owner, `Dorf ${i}`, 500 + i * 60, iso(v.created)] as never[]);
        for (const [k, item] of ["fisher", "hunter", "granary", "herbs"].entries()) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.owner}, ${item}, 0, ${iso(v.created + (k + 1) * 4 * H)})`;
      } });
    resetWeddingSwitchCache();
  }, 300000);
  afterAll(async () => { log.mockRestore(); planDemandCfg.since = since; GRUNDDORF_TEST.ab = null; KOPPLUNG_TEST.clear(); clearPlanCaches(); await sql?.end(); await dropDatabase(BASE!, DB); });

  it("ohne die Lesefunktion: der erste Tag nach neuer Regel ist gebucht, danach kein halber Tag und kein stiller Neubeginn", async () => {
    for (let i = 0; i < 30; i++) await hintergrundlauf({ frist: 1 });   // one or two days per run: the state is read anew each time
    const z = await zeilen(dorf[0]!.id), neu = z.filter((x) => x.regel === 3);
    expect(neu.length).toBeGreaterThan(0); expect(log.mock.calls.flat().join(" ")).toMatch(/Grunddorf nicht lesbar/); const vorher = z.length;
    await hintergrundlauf(); expect((await zeilen(dorf[0]!.id)).length).toBe(vorher); expect(z.at(-1)!.tag).toBeLessThan(vollendeteTage({ created_at: iso(dorf[0]!.created) }, Date.now()));
    expect((await sql`select count(*)::int n from public.tax_receipts where seed_id = ${dorf[0]!.id} and day > ${z.at(-1)!.tag}`)[0]!["n"]).toBe(0);
  }, 120000);

  it("Vorlage: legt genau eine Funktion an, nur der Server darf sie ausführen; zweiter Lauf ändert nichts; eine abweichende Fassung bricht ab; Rücknahme nur ohne gebuchte Tage", async () => {
    const alle = async () => (await sql`select p.oid::regprocedure::text f, md5(p.prosrc) m, p.proacl::text a from pg_proc p where p.pronamespace = 'public'::regnamespace order by 1`).map((r) => `${r["f"]} ${r["m"]} ${r["a"]}`);
    const vorher = await alle(); await sql.unsafe(datei("vorlage")); const danach = await alle();
    expect(danach.filter((x) => !vorher.includes(x)).map((x) => x.split(" ")[0])).toEqual(["grunddorfstand(uuid)"]); expect(vorher.every((x) => danach.includes(x))).toBe(true);
    await sql.unsafe(datei("vorlage")); expect(await alle()).toEqual(danach);
    for (const r of ["anon", "authenticated"]) expect(await fehler(sql.begin(async (tx) => { await tx.unsafe(`set local role ${r}`); await tx`select public.grunddorfstand(${dorf[0]!.id})`; })), r).toMatch(/permission denied/);
    expect((await sql.unsafe(datei("zustand")))[0]).toMatchObject({ vorhanden: true, nur_lesend_definer: true, server_darf: true, spieler_duerfen: false, tage_ohne_passenden_beleg: "0" });
    expect(await fehler(sql.unsafe(datei("ruecknahme")))).toMatch(/Keine Rücknahme/);
    const probe = async (aendern: string) => fehler(sql.begin(async (tx) => { await tx.unsafe(aendern); await tx.unsafe(datei("vorlage")); throw new Error("durchgelaufen"); }));
    expect(await probe("grant execute on function public.grunddorfstand(uuid) to authenticated")).toMatch(/authenticated darf/);
    expect(await probe("create or replace function public.grunddorfstand(_seed uuid) returns jsonb language sql stable security definer set search_path to 'public' set lock_timeout to '2s' as $$ select null::jsonb $$")).toMatch(/weicht ab/);
    expect(await alle()).toEqual(danach);
  }, 60000);

  it("Wechsel mitten in der Historie: alte Tage bleiben, ab dem Zeitpunkt Regelfassung 3; gebucht ist, was eine Rechnung in einem Zug ergibt; Steuer und Versorgung zählen dieselben Bewohner", async () => {
    await durch(); const input = await loadEconomyInput("europe"), { zulassungen: _z, gebuchtBis: _g, ...roh } = input;
    for (const v of dorf) {
      const s = roh.seeds.find((x) => x.id === v.id)!, ist = await zeilen(v.id), letzter = vollendeteTage(s, Date.now());
      const soll = inRealm("europe", () => gekoppelteZeilen({ dorf: s, stichtag: T, jetzt: Date.now(), nach: null, hoechstens: 31, weltAm: (t) => economyWorldAt(roh, t) }));
      expect(ist.map((z) => [z.tag, z.art, z.regel, z.esser, z.beleg])).toEqual(JSON.parse(JSON.stringify(soll.zeilen.map((z) => [z.tag, z.art, z.regel, z.esser, z.beleg]))));
      expect(ist.filter((z) => z.art === "tag").map((z) => z.tag)).toEqual(Array.from({ length: letzter - ersterTag(s, T) + 1 }, (_, i) => ersterTag(s, T) + i));
      for (const z of ist) { expect(z.regel).toBe(tagesende(s, z.tag) >= AB ? 3 : 2); if (z.art === "tag") expect(!!z.beleg.grund).toBe(z.regel === 3); }
      const stand = (await sql`select public.grunddorfstand(${v.id}) j`)[0]!["j"]; expect(stand).toEqual(JSON.parse(JSON.stringify(soll.grund)));
      for (const r of await sql<{ day: number; population: number }[]>`select day, population from public.tax_receipts where seed_id = ${v.id}`) if (r.day >= ersterTag(s, T)) { const t = tagesende(s, r.day);
        expect(inRealm("europe", () => { const w = economyWorldAt(input, t); return residentTax(w.find((x) => x.id === v.id)!, w, t).population; })).toBe(r.population); expect(ist.find((z) => z.tag === r.day)!.beleg.bewohner).toBe(r.population); }
    }
    expect(new Set((await zeilen(dorf[0]!.id)).map((z) => z.regel))).toEqual(new Set([2, 3]));
    expect(await sql`select pruefung from public.versorgung_pruefung() where (art = 'fehler' or pruefung = 'einwohner_wie_steuer') and anzahl > 0`).toHaveLength(0);
    expect((await ladeVersorgungslage(dorf[0]!.id, "europe"))?.art).toBe("lage");
  }, 120000);
});
