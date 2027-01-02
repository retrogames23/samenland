// Zwillingsbau und Nahrung (docs/zwillingsbau-absicherung.md, Abschnitt 5): vollständige Versorgungstage zweier gekoppelter Zwillingsdörfer, gebucht vom
// echten Hintergrundlauf gegen ein Wegwerf-PostgreSQL mit vollem Schema – vor der Zahlung, mit einer bezahlten Hälfte und mit fertigem Bau.
// Kopplung und Zwillingsbau beginnen zum selben Zeitpunkt (versorgung/kopplungsstart.ts), nach Regelfassung 3 und mit allen neuen Wirkungen.
// Platz und Zahlungen entstehen über den echten Serverweg payTwinWork. BUILD_MAIL_TEST_PG=postgres://… ; nie eine geteilte oder die der Produktion.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";
import { ohneSchonfrist } from "./schonfrist.testkit";
import { economyWorldAt, type EconomyWorld } from "@/game/economy-world";
import { townTiles } from "@/game/households";
import { KOPPLUNGSSTART_TEST } from "@/game/versorgung/kopplungsstart";
import { inRealm } from "@/game/time";
import { KOPPLUNG_TEST } from "@/game/versorgung/kopplung";
import { clearPlanCaches, planDemandCfg, WORK_BUILD } from "@/game/world";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: twin work supply DB tests must run");
const d = BASE ? describe : describe.skip;
const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql, before: null as import("./pg-supabase.testkit").PgBefore | null }));
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));
const { payTwinWork } = await import("./zwilling.server");
const { loadEconomyInput, resetWeddingSwitchCache } = await import("./treasury.server");
const { hintergrundlauf, rechneDorftag } = await import("./fortschreibung.server");

/** Mehr trägt kein Feld an einem Tag (Hundertstel Garben), großzügig nach oben. */
const FELDTAG = 2_000;
const TAG = 864e5, iso = (t: number) => new Date(t).toISOString();
type V = { id: string; user: string; created: number };
type Tag = { tag: number; ende: number; versorgung: Record<string, unknown>; steuer: { population: number; households: number; income: number } };

d("Zwillingsbau und Versorgungstag (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `zwvers_${process.pid}_${Date.now()}`;
  const plan = planDemandCfg.since, T = Math.floor(Date.now() / 1000) * 1000 - 12 * TAG;
  let sql: postgres.Sql;
  const fixture = <T,>(f: (tx: postgres.TransactionSql) => Promise<T>) => sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; return f(tx); });
  // feste Kennungen: Aus der Kennung würfelt das Spiel Straßen, Zäune und Felder; zufällige gäben in jedem Lauf ein anderes Dorf
  const dorf = async (id: string, x: number, y: number, tage: number): Promise<V> => {
    const user = randomUUID();
    await fixture(async (tx) => {
      await tx`insert into auth.users (id) values (${user})`;
      await tx`insert into public.seeds (id, name, owner, x, y, hue, realm, user_id, created_at) values (${id}, 'S', 'O', ${x}, ${y}, 1, 'europe', ${user}, now() - ${`${tage} days 5 hours`}::interval)`;
      for (const [i, item] of ["fisher", "hunter", "granary", "herbs"].entries()) await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${user}, ${item}, 0, now() - ${`${tage - 2 - i} days`}::interval)`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${user}, 'ankauf:20200101', -5000, now() - interval '1 hour')`;
    });
    return { id, user, created: 0 };
  };
  /** Alles Geschehene liegt danach `tage` Tage weiter zurück: So vergeht Zeit, ohne eine Uhr anzuhalten. */
  const vergehen = (tage: number) => fixture(async (tx) => {
    for (const t of ["seeds", "purchases", "first_roads", "twin_votes", "twin_works", "twin_sites"]) await tx.unsafe(`update public.${t} set created_at = created_at - interval '${tage} days'`);
  });

  beforeAll(async () => {
    planDemandCfg.since = Date.now() - 200 * TAG; clearPlanCaches(); // der Bedarfsplan gilt schon, wie im Spiel, sobald gekoppelt wird
    sql = postgres(await buildFullSchema(BASE!, DB), { max: 8, onnotice: () => {} }); pg.sql = sql; await ohneSchonfrist(sql);
    for (const v of ["ft4-grunddorf", "ersatzwirkungen", "stiftung-abgabe", "grossbauten-kleinstadt"]) await sql.unsafe(readFileSync(`docs/sql/${v}/vorlage.sql`, "utf8"));
    // every switch of the common instant, as the server compares them with the code (KOPPLUNGS_SCHALTER)
    for (const n of ["ersatz_since", "stift_abgabe_since", "grossbau_since"]) await sql.unsafe(`create or replace function public.${n}(_realm text) returns timestamptz language sql immutable set search_path to 'public' as $$ SELECT CASE WHEN _realm IS NOT NULL THEN timestamptz '${iso(T)}' END $$`);
    await sql.unsafe(readFileSync("docs/sql/zwillingsbau/migration_vorlage.sql", "utf8").replace("'__STICHTAG__'", `'${iso(T)}'`));
    KOPPLUNGSSTART_TEST.ab = T; KOPPLUNG_TEST.add("europe"); resetWeddingSwitchCache();
  }, 180_000);
  afterAll(async () => { KOPPLUNGSSTART_TEST.ab = null; KOPPLUNG_TEST.clear(); planDemandCfg.since = plan; clearPlanCaches(); await sql?.end(); if (BASE) await dropDatabase(BASE, DB); });

  it.each([["400", 400], ["090", 90]] as const)("Dörfer von %s Tagen: gebucht wird vor der Zahlung, mit einer Hälfte und mit fertigem Bau dasselbe wie in der Kontrollwelt", async (kennung, alter) => {
    await fixture(async (tx) => { for (const t of ["versorgung_tage", "tax_receipts", "twin_works", "twin_sites", "twin_votes", "first_roads", "purchases", "seeds"]) await tx.unsafe(`delete from public.${t}`); });
    const a = await dorf(`11111111-1111-4111-8111-111111111${kennung}`, 500, 340, alter), b = await dorf(`22222222-2222-4222-8222-222222222${kennung}`, 526, 334, alter);
    await fixture(async (tx) => {
      await tx`insert into public.first_roads (seed_id, target_id, user_id, created_at) values (${a.id}, ${b.id}, ${a.user}, now() - ${`${alter - 10} days`}::interval)`;
      for (const [p, q] of [[a, b], [b, a]] as const) await tx`insert into public.twin_votes (seed_id, partner_id, user_id, pact, created_at) values (${p.id}, ${q.id}, ${p.user}, 'trade', now() - interval '2 days')`;
    });
    const r = await payTwinWork(a.user, a.id, b.id, "hall"); if (!r.ok) throw new Error(r.error);
    await vergehen(3); expect(await payTwinWork(b.user, b.id, a.id, "hall")).toMatchObject({ ok: true }); await vergehen(6);
    await sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT CASE WHEN _realm = 'europe' THEN timestamptz '${iso(T)}' END $$`);
    await fixture((tx) => tx`insert into public.tax_cutover (singleton, at) values (true, ${iso(T - 2 * TAG)}) on conflict (singleton) do update set at = excluded.at`);
    const roh = await loadEconomyInput("europe"), jetzt = Date.now(), zahl = roh.works.map((w) => Date.parse((w as unknown as { created_at: string }).created_at)).sort((p, q) => p - q);
    const ab = Date.parse(roh.zwillinge![0]!.created_at), fertig = zahl[1]! + WORK_BUILD;
    /** dieselbe Rechnung wie der Lauf, Tag für Tag, auf einer anderen Welt */
    const rechne = (input: EconomyWorld, id: string): Tag[] => {
      const out: Tag[] = []; let grund: NonNullable<ReturnType<typeof rechneDorftag>>["grund"] = null, w: EconomyWorld = { ...input, zulassungen: [], gebuchtBis: {} }, nach: Parameters<typeof rechneDorftag>[0]["nach"] = null;
      for (;;) {
        const t = inRealm("europe", () => rechneDorftag({ id, input: w, stichtag: T, jetzt, nach, grund })); if (!t) return out;
        expect(t.zeilen.at(-1)!.regel).toBe(3); grund = t.grund;
        const z = t.zeilen.at(-1)!; nach = { tag: z.tag, getreide: z.getreide, mehl: z.mehl, kaese: z.kaese };
        w = { ...w, zulassungen: [...w.zulassungen!, ...t.neu], gebuchtBis: { [id]: z.tag } };
        out.push({ tag: z.tag, ende: Date.parse(z.bis), versorgung: JSON.parse(JSON.stringify(z)), steuer: { population: t.steuer.population, households: t.steuer.households, income: t.steuer.income } });
      }
    };
    const phase = (t: Tag) => (t.ende < ab ? "vor" : t.ende < fertig ? "halb" : "fertig"), felder = (input: EconomyWorld, id: string, t: number) => inRealm("europe", () => {
      const w = economyWorldAt(input, t), n = townTiles(w.find((s) => s.id === id)!, w, t).byKind; return (["field", "garden", "pasture"] as const).reduce((s, k) => s + (n.get(k)?.length ?? 0), 0); });
    // der echte Lauf bucht alle fälligen Tage beider Dörfer
    for (let i = 0; i < 40 && (await hintergrundlauf()).offen; i++);
    const pruefung = await sql`select pruefung, anzahl::int a from public.versorgung_pruefung() where art = 'fehler' and anzahl > 0`; expect(pruefung).toHaveLength(0);
    const ohneBau: EconomyWorld = { ...roh, zwillinge: [], works: [] }, weitWeg: EconomyWorld = { ...roh, zwillinge: roh.zwillinge!.map((z) => ({ ...z, x: 5, y: 5 })) };
    let weniger = 0, mehrSteuer = 0;
    for (const v of [a, b]) {
      const echt = rechne(roh, v.id), ohne = rechne(ohneBau, v.id), fern = rechne(weitWeg, v.id);
      expect(echt.map(phase).filter((p, i, l) => p !== l[i - 1])).toEqual(["vor", "halb", "fertig"]); expect(echt.filter((t) => phase(t) === "halb").length).toBeGreaterThanOrEqual(3); expect(echt.filter((t) => phase(t) === "fertig").length).toBeGreaterThanOrEqual(3);
      // 1. gebucht ist genau diese Rechnung: Versorgung und Steuer jedes Tages
      const zeilen = (await sql`select tag, bis, getreide::float8 getreide, mehl::float8 mehl, kaese::float8 kaese, esser, gaeste, bedarf::float8 bedarf, ungedeckt::float8 ungedeckt, beleg from public.versorgung_tage where seed_id = ${v.id} and art = 'tag' order by tag`).map((z) => ({ ...z, bis: iso(+(z["bis"] as Date)) }));
      expect(zeilen).toEqual(echt.map((t) => { const { art: _a, regel: _r, ...z } = t.versorgung; return z; }));
      expect((await sql`select day, population, households, income from public.tax_receipts where seed_id = ${v.id} and day >= ${echt[0]!.tag} order by day`).map((z) => ({ ...z }))).toEqual(echt.map((t) => ({ day: t.tag, ...t.steuer })));
      echt.forEach((t, i) => {
        const wo = `Tag ${t.tag} (${phase(t)})`;
        // 2. vor der Fertigstellung ändern Platz und bezahlte Hälfte nichts: weder Versorgung noch Haushalte noch Steuer
        if (phase(t) !== "fertig") { expect(t, wo).toEqual(ohne[i]); return; }
        // Tagesgrenze null (Entscheidung Stephan, 31.12.2026), streng und mit Nahrungskopplung: an jedem Tag dieselben Haushalte und Bewohner wie OHNE den Bau, nie weniger Steuer
        expect([t.steuer.households, t.steuer.population], wo).toEqual([ohne[i]!.steuer.households, ohne[i]!.steuer.population]); expect(t.steuer.income, wo).toBeGreaterThanOrEqual(ohne[i]!.steuer.income); mehrSteuer += t.steuer.income - ohne[i]!.steuer.income;
        // 3. danach gegen dieselbe Welt mit derselben Wirkung, in der der Bau weit draußen steht: dieselben Haushalte, Esser und Steuern, kein Mangel
        expect(t.steuer, wo).toEqual(fern[i]!.steuer); for (const k of ["esser", "gaeste", "bedarf", "ungedeckt"]) expect(t.versorgung[k], `${wo} ${k}`).toBe(fern[i]!.versorgung[k]);
        // der Bau steht auf höchstens einem Feld des Dorfs, und daneben kann je nach Dorf ein Garten zum Zaun oder ein Zierfeld zum Acker werden
        // (gemessen an 2032 zufälligen Paaren: Unterschied −1 bis 2 Felder, nie ein Haushalt); mehr als dieser Ertrag fehlt nie im Vorrat
        const f = felder(roh, v.id, t.ende), g = felder(weitWeg, v.id, t.ende), w = (q: Tag) => (q.versorgung["getreide"] as number); expect(g - f, wo).toBeGreaterThanOrEqual(-1); expect(g - f, wo).toBeLessThanOrEqual(2); weniger += g - f;
        expect(Math.abs(w(fern[i]!) - w(t)), wo).toBeLessThanOrEqual((i + 1) * 2 * FELDTAG);
      });
      expect(echt.every((t) => t.versorgung["ungedeckt"] === 0)).toBe(true);
    }
    expect(weniger, "der Bau verdrängt wirklich ein Feld").toBeGreaterThan(0); expect(mehrSteuer, "der Wohlstandspunkt bringt gebuchte Steuer").toBeGreaterThan(0);
  }, 180_000);
});
