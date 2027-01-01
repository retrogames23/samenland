// P2-B07 (PR #266, Migration 0241) und P2-B10 (PR #291, Migration 0242) in einem Lauf gegen das vollständige Schema bis 0240 (docs/p2-b07-rangpruefung.md).
// Läuft in der CI auf PostgreSQL 16 und 17. Beide Migrationen ändern purchase_guard.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: P2-B07/P2-B10 DB tests must run");
const d = BASE ? describe : describe.skip, DB = `b0710_${process.pid}_${Date.now()}`, DAY = 864e5;
const pfad = (p: string) => fileURLToPath(new globalThis.URL(p, import.meta.url));
const B10 = pfad("../../docs/sql/p2-b10/"), B07 = pfad("../../docs/sql/p2-b07/");
const lies = (dir: string, f: string) => readFileSync(join(dir, `${f}.sql`), "utf8");
const TAG07 = "0241_p2_b07_rangpruefung", TAG10 = "0242_p2_b10_meister", DAVOR = "0240_apply_0239_ausgang_gedaechtnis";
const M07 = migration(TAG07), R07 = lies(B07, "ruecknahme_vorlage"), M10 = migration(TAG10), R10 = lies(B10, "ruecknahme_vorlage");
const STICHTAG = "2027-01-19 00:00:00+00", tag = (n: number) => new Date(Math.floor(Date.now() / DAY + n) * DAY).toISOString().slice(0, 10) + " 00:00:00+00";
/** P2-B10 mit Besitzer-Dörfern läuft nur bis sechs Stunden vor dem Stichtag: bis dahin das Original, danach dieselbe Datei mit einem späteren Tag. */
const M10_OFFEN = Date.now() < Date.UTC(2027, 0, 18, 17) ? M10 : M10.replaceAll(STICHTAG, tag(30));
/** Die Begleitmigration legt Lovable beim Lauf selbst an (docs/lovable-datenbankmigrationen.md, Abschnitt 2); hier nachgestellt. */
const BEGLEIT: [string, string] = ["0243_apply_0241_0242", "SELECT 1;"];
/** Prüfsummen (md5 von prosrc) der vier Funktionen. Weicht eine ab, erst klären, was sich geändert hat – nie nur die Zahl austauschen. */
const SUMMEN = {
  davor: { rate: "9f0fa98467caa1353b2577ae0d8efb96", kauf: "b881509d785080a8fe7fac9a8e130171", material: "6a4af51f841db4212a46473300a5fd9d", schalter: false },
  nurB07: { rate: "464d1321bd442043b366a6401de89521", kauf: "68f9a107b112ed33a20f5afa1571eb1e", material: "6a4af51f841db4212a46473300a5fd9d", schalter: false },
  beide: { rate: "464d1321bd442043b366a6401de89521", kauf: "45b93753cc3710c3df04e59fe8dcab7b", material: "89d9b7213a9446ba978ea00f33655704", schalter: true },
};
const fehler = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error & { cause?: Error }) => e.cause?.message ?? e.message);
d("P2-B07 und P2-B10 in einem Lauf (Originaldateien, vollständiges Schema bis 0240)", () => {
  let sql: postgres.Sql, n = 0; const ordner: string[] = [];
  const ROH = `${DB}_roh`, uid = () => `00000000-0000-0000-0000-${(0xb71000 + ++n).toString(16).padStart(12, "0")}`;
  const admin = async (q: string) => { const a = postgres(BASE!, { max: 1, onnotice: () => {} }); try { await a.unsafe(q); } finally { await a.end(); } };
  // ein fertiges Schema, jeder Test bekommt davon eine frische Kopie
  beforeAll(async () => { await buildFullSchema(BASE!, ROH, DAVOR); }, 180000);
  beforeEach(async () => {
    await sql?.end(); await admin(`drop database if exists ${DB} with (force)`); await admin(`create database ${DB} template ${ROH}`); await admin(`alter database ${DB} set timezone to 'UTC'`);
    const u = new globalThis.URL(BASE!); u.pathname = `/${DB}`; sql = postgres(u.toString(), { max: 1, onnotice: () => {} });
  }, 60000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DB); await dropDatabase(BASE!, ROH); for (const o of ordner) rmSync(o, { recursive: true, force: true }); });

  const summen = async () => (await sql`select (select md5(prosrc) from pg_proc where oid = to_regprocedure('public.monument_deposit_price(uuid, text, integer)')) rate, (select md5(prosrc) from pg_proc where oid = to_regprocedure('public.purchase_guard()')) kauf,
    (select md5(prosrc) from pg_proc where oid = to_regprocedure('public.purchase_material()')) material, to_regprocedure('public.meister_since(text)') is not null schalter`)[0]!;
  /** Jede Funktion in public mit Inhalt, Eigentümer und Rechten; dazu die Zahl der Zeilen in Käufen und Dörfern. */
  const stand = async () => new Map((await sql`select p.oid::regprocedure::text f, md5(pg_get_functiondef(p.oid) || p.proowner || coalesce(p.proacl::text, '')) h from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind <> 'a'
    union all select 'zeilen', (select count(*) from public.purchases) || '/' || (select count(*) from public.seeds) order by 1`).map((r) => [r["f"] as string, r["h"] as string]));
  const anders = (a: Map<string, string>, b: Map<string, string>) => [...new Set([...a.keys(), ...b.keys()])].filter((k) => a.get(k) !== b.get(k)).map((k) => k.split("(")[0]).sort();
  /** Beide Zustandsabfragen: [Ratenfunktion, Kauffunktion, p2_b10] aus #266 und [zustand, p2_b07] aus #291. */
  const zustaende = async () => {
    const a = await sql.unsafe(lies(B07, "zustand")), b = (await sql.unsafe(lies(B10, "zustand")) as unknown as Record<string, unknown>[][]).flat().find((r) => r["zustand"])!;
    expect(a.map((r) => r["name"])).toEqual(["monument_deposit_price", "purchase_guard"]); return { b07: [a[0]!["zustand"], a[1]!["zustand"], a[1]!["p2_b10"]], b10: [b["zustand"], b["p2_b07"]], katalog: b["katalog"], seit: b["meister_since"] };
  };
  const erwarte = async (b07: unknown[], b10: unknown[]) => expect(await zustaende()).toMatchObject({ b07, b10 });
  const DAVOR_Z: [unknown[], unknown[]] = [["davor", "davor", false], ["davor", false]], DANACH_Z: [unknown[], unknown[]] = [["danach", "danach", true], ["danach", true]];

  const dorf = async (rang: number) => {
    const id = uid(), owner = uid(), x = 100 + (n % 80) * 5, y = 200;
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${owner}, 'Test', ${"Dorf " + n}, ${x}, ${y}, 'lab', now() - interval '5 days')`;
      await tx`insert into public.village_sites (seed_id, way, certified_at) values (${id}, 'grain', now() - interval '4 days')`;
      await tx`insert into public.rank_certificates (seed_id, rank, citizens, ways, certified_at) values (${id}, ${rang}, 3000, 2, now())`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${id}, ${owner}, 'test_money', -400000, '2026-11-01T00:00:00Z')`; });
    await sql`select public.resource_refresh_try(${id}, (now() at time zone 'utc')::date)`; return { id, owner };
  };
  const rate = (v: Awaited<ReturnType<typeof dorf>>, item: string, cost: number) => fehler(sql.begin(async (tx) => { await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: v.owner, role: "authenticated" })}, true)`;
    await tx`insert into public.purchases (seed_id, user_id, item, cost) values (${v.id}, ${v.owner}, ${item}, ${cost})`; }));
  const rang = (v: { id: string }, r: number) => sql`update public.rank_certificates set rank = ${r}, certified_at = now() where seed_id = ${v.id}`;

  /** Ein Lauf wie bei Lovable: drizzle migrate() führt alle offenen Einträge in EINER Transaktion aus; die bisherigen gelten als eingespielt. */
  const vorbereitet = async () => sql.unsafe(`create schema if not exists drizzle; create table if not exists drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint); insert into drizzle.__drizzle_migrations (hash, created_at) values ('bisher', ${letzter()})`);
  type Eintrag = { idx: number; version: string; when: number; tag: string; breakpoints: boolean };
  const JOURNAL = JSON.parse(readFileSync(pfad("../../drizzle/migrations/meta/_journal.json"), "utf8")) as { entries: Eintrag[] }, BIS = JOURNAL.entries.findIndex((e) => e.tag === DAVOR) + 1;
  const letzter = () => JOURNAL.entries[BIS - 1]!.when;
  /** Der Migrationsordner mit genau diesen offenen Einträgen nach 0240. Steht ein Eintrag im Journal, gilt seine eigene Zeitkennung. */
  const offen = (dateien: [string, string][]) => {
    const o = mkdtempSync(join(tmpdir(), "p2-lauf-")); ordner.push(o); cpSync(pfad("../../drizzle/migrations"), o, { recursive: true }); let when = letzter();
    const neu = dateien.map(([tag, q]): Eintrag => { writeFileSync(join(o, `${tag}.sql`), q); when = Math.max(when + 1, JOURNAL.entries.find((e) => e.tag === tag)?.when ?? 0); return { idx: Number(tag.slice(0, 4)), version: "7", when, tag, breakpoints: true }; });
    writeFileSync(join(o, "meta/_journal.json"), JSON.stringify({ ...JOURNAL, entries: [...JOURNAL.entries.slice(0, BIS), ...neu] })); return () => migrate(drizzle(sql), { migrationsFolder: o });
  };
  const eingetragen = async () => (await sql`select count(*)::int c from drizzle.__drizzle_migrations`)[0]!["c"];

  it("beide stehen im Journal direkt nach 0240, 0241 vor 0242, mit steigender Zeitkennung", () => {
    const e = JOURNAL.entries.slice(BIS - 1, BIS + 2); expect(e.map((x) => x.tag)).toEqual([DAVOR, TAG07, TAG10]); expect(e.map((x) => x.idx)).toEqual([240, 241, 242]); expect(e[0]!.when < e[1]!.when && e[1]!.when < e[2]!.when).toBe(true);
  });
  it("Prüfsummen: das aktuelle Schema hat genau die Fassungen, die beide Migrationen erwarten, und danach genau die vorgesehenen", async () => {
    expect(await summen()).toEqual(SUMMEN.davor); await erwarte(...DAVOR_Z);
    const a = await stand(); await sql.unsafe(M07); const b = await stand(); expect(await summen()).toEqual(SUMMEN.nurB07); await erwarte(["danach", "danach", false], ["davor", true]); expect(anders(a, b)).toEqual(["monument_deposit_price", "purchase_guard"]);
    await sql.unsafe(M10); expect(await summen()).toEqual(SUMMEN.beide); expect(anders(b, await stand())).toEqual(["meister_since", "purchase_guard", "purchase_material"]); expect((await zustaende()).seit).toContain(STICHTAG);
    await sql.unsafe(R10); expect(anders(b, await stand())).toEqual([]); await sql.unsafe(R07); expect(anders(a, await stand())).toEqual([]);
  }, 60000);

  it("richtige Reihenfolge mit einem Besitzer-Dorf: ein Lauf, vorher davor, nachher danach; die Wiederholung ändert nichts; begonnene Monumente lassen sich nach einem Rangverlust fertig bezahlen", async () => {
    const v = await dorf(4); expect(await rate(v, "cathedral1:r1", 1000)).toBe("ok"); await rang(v, 3); expect(await rate(v, "cathedral1:r2", 1000)).toMatch(/rank too low/);
    await vorbereitet(); const a = await stand(), vor = await zustaende(); expect(vor).toMatchObject({ b07: DAVOR_Z[0], b10: DAVOR_Z[1] });
    const lauf = offen([[TAG07, M07], [TAG10, M10_OFFEN], BEGLEIT]); await lauf();
    const b = await stand(), nach = await zustaende(); expect(nach).toMatchObject({ b07: DANACH_Z[0], b10: DANACH_Z[1] }); expect(await summen()).toEqual(SUMMEN.beide); expect(await eingetragen()).toBe(4);
    expect(anders(a, b)).toEqual(["meister_since", "monument_deposit_price", "purchase_guard", "purchase_material"]);
    // der Katalogwert aus #291 ändert sich, weil P2-B07 monument_deposit_price ändert (so steht es in beiden Unterlagen)
    expect(nach.katalog).not.toBe(vor.katalog);
    await lauf(); expect(await eingetragen()).toBe(4); for (const q of [M07, M10_OFFEN, M10_OFFEN, M07]) { await sql.unsafe(q); expect(anders(b, await stand())).toEqual([]); } await erwarte(...DANACH_Z);
    expect(await rate(v, "cathedral1:r2", 1000)).toBe("ok"); expect(await rate(await dorf(3), "cathedral1:r1", 1000)).toMatch(/rank too low/);
  }, 60000);

  it("Rücknahme: rückwärts genau auf den Stand davor, danach ist derselbe Lauf wieder möglich; in falscher Reihenfolge bricht sie ab, ohne etwas zu ändern", async () => {
    await dorf(4); const a = await stand(); await sql.unsafe(M07); const mitte = await stand(); await sql.unsafe(M10_OFFEN); const b = await stand();
    expect(await fehler(sql.unsafe(R07))).toMatch(/P2-B07 Rücknahme: purchase_guard fehlt oder weicht ab/); expect(anders(b, await stand())).toEqual([]); await erwarte(...DANACH_Z);
    await sql.unsafe(R10); expect(anders(mitte, await stand())).toEqual([]); await erwarte(["danach", "danach", false], ["davor", true]); await sql.unsafe(R10); expect(anders(mitte, await stand())).toEqual([]);
    await sql.unsafe(R07); expect(anders(a, await stand())).toEqual([]); expect(await summen()).toEqual(SUMMEN.davor); await erwarte(...DAVOR_Z); await sql.unsafe(R07); expect(anders(a, await stand())).toEqual([]);
    await sql.unsafe(M07); await sql.unsafe(M10_OFFEN); expect(anders(b, await stand())).toEqual([]);
  }, 60000);

  it("falsche Reihenfolge: P2-B07 bricht ab, der ganze Lauf geht zurück; steht nur P2-B10, meldet die Abfrage aus #266 abweichend", async () => {
    await vorbereitet(); const a = await stand();
    expect(await fehler(offen([["0241_p2_b10_meister", M10], ["0242_p2_b07_rangpruefung", M07], BEGLEIT])())).toMatch(/P2-B07: purchase_guard fehlt oder weicht ab/);
    expect(anders(a, await stand())).toEqual([]); expect(await eingetragen()).toBe(1); await erwarte(...DAVOR_Z);
    await sql.unsafe(M10); await erwarte(["davor", "abweichend", true], ["danach", false]);
  }, 60000);

  it("zu spät, weniger als sechs Stunden vor dem Stichtag mit einem Besitzer-Dorf: der ganze Lauf geht zurück, auch P2-B07", async () => {
    await dorf(4); await vorbereitet(); const a = await stand();
    expect(await fehler(offen([[TAG07, M07], [TAG10, M10.replaceAll(STICHTAG, tag(0))], BEGLEIT])())).toMatch(/nicht mindestens 6 Stunden/);
    expect(anders(a, await stand())).toEqual([]); expect(await eingetragen()).toBe(1); await erwarte(...DAVOR_Z);
  }, 60000);

  it("weicht vor dem Lauf eine Funktion ab, ändert der Lauf nichts, und die zuständige Abfrage meldet es", async () => {
    await vorbereitet(); const FREMD: [string, RegExp, unknown[], unknown[]][] = [
      ["public.monument_deposit_price(uuid, text, integer)", /P2-B07: monument_deposit_price/, ["abweichend", "davor", false], ["davor", false]],
      ["public.purchase_guard()", /P2-B07: purchase_guard/, ["davor", "abweichend", false], ["abweichend", false]],
      ["public.purchase_material()", /P2-B10: purchase_material/, ["davor", "davor", false], ["abweichend", false]]];
    for (const [f, grund, b07, b10] of FREMD) {
      const def = (await sql`select pg_get_functiondef(${f}::regprocedure) q`)[0]!["q"] as string; expect(def).toContain("\nBEGIN\n"); await sql.unsafe(def.replace("\nBEGIN\n", "\nBEGIN\n  -- fremd\n")); const a = await stand();
      await erwarte(b07, b10); expect(await fehler(offen([[TAG07, M07], [TAG10, M10], BEGLEIT])())).toMatch(grund); expect(anders(a, await stand())).toEqual([]); expect(await eingetragen()).toBe(1); await sql.unsafe(def);
    }
    await erwarte(...DAVOR_Z);
  }, 60000);

  it("Fehlerzustände nach dem Lauf fallen auf: falscher Preis, altes Material, alter Preis, fehlender Schalter, halbes P2-B07, fehlende Funktion", async () => {
    await sql.unsafe(M07); await sql.unsafe(M10); const b = await stand();
    const ersetze = (f: string, alt: string, neu: string) => async () => { const q = (await sql`select pg_get_functiondef(${f}::regprocedure) q`)[0]!["q"] as string; expect(q.split(alt).length, alt).toBeGreaterThan(1); await sql.unsafe(q.replaceAll(alt, neu)); };
    const GUARD = "public.purchase_guard()", RATE = "public.monument_deposit_price(uuid, text, integer)", KAPUTT: [string, () => Promise<unknown>, unknown[], string][] = [
      ["falscher Preis", ersetze(GUARD, "THEN 2400 END", "THEN 2500 END"), ["danach", "abweichend"], "abweichend"],
      ["altes Material", ersetze("public.purchase_material()", "CASE WHEN NEW.item = 'rank3' THEN 800 END, ", ""), ["danach", "abweichend"], "abweichend"],
      ["alter Preis", ersetze(GUARD, "coalesce((SELECT CASE WHEN now() >= public.meister_since(s.realm) THEN 2400 END FROM public.seeds s WHERE s.id = NEW.seed_id), 800)", "800"), ["danach", "abweichend"], "abweichend"],
      ["Schalter fehlt", () => sql`drop function public.meister_since(text)`, ["danach", "abweichend"], "abweichend"],
      ["Rang bei jeder Rate", ersetze(RATE, "mstep = 1 AND n = 1", "mstep = 1"), ["davor", "danach"], "danach"],
      ["Rang beim Abschluss", ersetze(GUARD, " AND public.monument_paid(NEW.seed_id, NEW.item) = 0 THEN\n    need_rank", " THEN\n    need_rank"), ["danach", "abweichend"], "danach"],
      ["Ratenfunktion fehlt", () => sql.unsafe(`alter function ${RATE} rename to weg`), ["fehlt", "danach"], "danach"],
    ];
    for (const [was, kaputt, b07, b10] of KAPUTT) {
      await sql`begin`; await kaputt(); const z = await sql.unsafe(lies(B07, "zustand")); expect(z.map((r) => r["zustand"]), was).toEqual(b07);
      // die Abfrage aus #291 öffnet eine eigene Transaktion; hier zählt nur ihr SELECT
      const q = lies(B10, "zustand").replace("BEGIN TRANSACTION READ ONLY;", "").replace("SET LOCAL search_path TO public;", "").replace(/ROLLBACK;\s*$/, ""); expect((await sql.unsafe(q))[0]!["zustand"], was).toBe(b10); await sql`rollback`;
    }
    expect(anders(b, await stand())).toEqual([]); await erwarte(...DANACH_Z);
  }, 60000);
});
