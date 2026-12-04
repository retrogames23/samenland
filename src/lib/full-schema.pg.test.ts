// The test kit's full schema build (full-schema.testkit.ts) and the calendar-guarded migrations 0182 / 0184.
// BUILD_MAIL_TEST_PG=postgres://… ; own databases, dropped afterwards.
//
// Finding (2026-12-04): from the public instant 2026-12-04 00:00 UTC on, a plain rebuild from the journal stops at 0182 —
// its pre-checks refuse a database with (public) villages once the instant has passed, and a database built from the
// journal always has some: migration 0000 inserts three sample villages and 0012 puts them on "europe". Every database
// test that builds the schema past 0181 was blocked by that. The kit now applies these two migrations as on a database
// without villages (applyMigration) — test setup only; the migrations and their guards are unchanged.
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { CALENDAR_GUARDED, applyMigration, buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: full-schema DB tests must run");
const d = BASE ? describe : describe.skip;
const P6 = "0182_wirtschaft_oeffentlich", PACK = "0184_begegnungspaket", CUT = "2026-12-04T00:00:00.000Z", OFF = "2100-01-04T00:00:00.000Z";
const SAMPLES = ["Kleeheim", "Lindenau", "Moosbach"];
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);

d("Testaufbau: vollständiges Schema und die stichtagsgebundenen Migrationen 0182 / 0184", () => {
  const DB = `fs_${process.pid}_${Date.now()}`, made: string[] = [];
  const open = async (name: string, upTo?: string) => { made.push(name); return postgres(await buildFullSchema(BASE!, name, upTo), { max: 2, onnotice: () => {} }); };
  afterAll(async () => { for (const n of made) await dropDatabase(BASE!, n); });
  /** every village, every column */
  const seeds = (q: postgres.Sql) => q`select s.name, s.realm, md5(to_jsonb(s)::text) row from public.seeds s order by s.id`;
  const since = async (q: postgres.Sql, f: string, r: string) => ((await q.unsafe(`select public.${f}($1) t`, [r]))[0]!["t"] as Date).toISOString();
  const late = Date.now() >= Date.parse(CUT);

  it("Ursache: jede aus dem Journal gebaute Datenbank enthält drei öffentliche Beispieldörfer (Migration 0000, Karte europe aus 0012)", async () => {
    expect(migration("0000_migration")).toMatch(/INSERT INTO public\.seeds \(name, owner, x, y, hue, created_at\) VALUES\s+\('Moosbach'/);
    expect(migration("0012_realms_and_admin")).toMatch(/ADD COLUMN realm text NOT NULL DEFAULT 'europe'/);
    const tags = journalTags(), q = await open(`${DB}_vor`, tags[tags.indexOf(P6) - 1]);
    try {
      const rows = await seeds(q);
      expect(rows.map((r) => r["name"]).sort()).toEqual(SAMPLES);
      expect([...new Set(rows.map((r) => r["realm"]))]).toEqual(["europe"]);
      expect(await since(q, "resources_since", "europe")).toBe(OFF);
    } finally { await q.end(); }
  }, 240000);

  it("Reproduktion: die unveränderte Migration 0182 lehnt diese Datenbank seit dem Stichtag ab – die Sperre bleibt, wie sie ist", async () => {
    const tags = journalTags(), q = await open(`${DB}_plain`, tags[tags.indexOf(P6) - 1]);
    try {
      const before = await seeds(q), res = await err(q.unsafe(migration(P6)));
      if (late) {
        expect(res).toMatch(/P6 0182: der Stichtag 2026-12-04 00:00 UTC ist erreicht/);
        expect(await since(q, "resources_since", "europe")).toBe(OFF);         // refused: nothing switched
        // without public villages (as the guard's comment expects of a fresh environment) the same file applies
        await q.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`delete from public.seeds where realm is distinct from 'lab'`; });
        expect(await err(q.unsafe(migration(P6)))).toBe("ok");
        expect(await since(q, "resources_since", "europe")).toBe(CUT);
      } else {
        expect(res).toBe("ok");                                                 // before the instant a plain rebuild still works
        expect(await seeds(q)).toEqual(before);
      }
    } finally { await q.end(); }
  }, 240000);

  it("Test-Setup: der vollständige Aufbau gelingt; die Beispieldörfer sind danach unverändert öffentlich, die Schalter stehen auf dem Stichtag", async () => {
    expect([...CALENDAR_GUARDED]).toEqual([P6, PACK]);
    const tags = journalTags(), q = await open(`${DB}_voll`);
    try {
      const rows = await seeds(q);
      expect(rows.map((r) => r["name"]).sort()).toEqual(SAMPLES);
      expect([...new Set(rows.map((r) => r["realm"]))]).toEqual(["europe"]);
      for (const f of ["resources_since", "ankauf_since", "stift_since"]) expect(await since(q, f, "europe"), f).toBe(CUT);
      expect(await since(q, "encounter_pack_since", "europe")).toBe(CUT);
      expect(await since(q, "encounter_pack_since", "lab")).toBe("2026-12-03T00:00:00.000Z");
      // the lab Ankauf start is what 0151 gave this fresh database (the next UTC day start) — 0182 kept it
      const lab = Date.parse(await since(q, "ankauf_since", "lab"));
      expect(lab % 864e5).toBe(0); expect(lab).toBeGreaterThan(Date.now()); expect(lab - Date.now()).toBeLessThanOrEqual(864e5);
      // no helper object is left behind, and the session is back in its normal role
      expect((await q`select count(*)::int n from pg_class where relname = 'kit_seeds'`)[0]!["n"]).toBe(0);
      expect((await q`show session_replication_role`)[0]!["session_replication_role"]).toBe("origin");
      // the build equals a build up to 0181 plus the remaining migrations applied by the kit: same villages, every column
      const part = await open(`${DB}_teil`, tags[tags.indexOf(P6) - 1]);
      try {
        const before = await seeds(part);
        for (const t of tags.slice(tags.indexOf(P6))) await applyMigration(part, t);
        expect(await seeds(part)).toEqual(before);
        expect(await since(part, "resources_since", "europe")).toBe(CUT);
      } finally { await part.end(); }
    } finally { await q.end(); }
  }, 360000);

  it("Test-Setup: scheitert eine so eingespielte Migration, stehen die Dörfer trotzdem wieder auf ihrer Karte", async () => {
    const tags = journalTags(), q = await open(`${DB}_fehl`, tags[tags.indexOf(P6) - 1]);
    try {
      // 0182 refuses a lab Ankauf start that is not a UTC day start (its own pre-check, independent of the calendar)
      await q.unsafe(`create or replace function public.ankauf_since(_realm text) returns timestamptz language sql stable set search_path to 'public'
        as $f$ select case when _realm = 'lab' then '2026-11-27 10:30:00+00'::timestamptz else '2100-01-04 00:00:00+00'::timestamptz end $f$`);
      const before = await seeds(q);
      expect(await err(applyMigration(q, P6))).toMatch(/ankauf_since\(lab\) steht unerwartet/);
      expect(await seeds(q)).toEqual(before);
      expect(await since(q, "resources_since", "europe")).toBe(OFF);
      expect((await q`select count(*)::int n from pg_class where relname = 'kit_seeds'`)[0]!["n"]).toBe(0);
    } finally { await q.end(); }
  }, 240000);
});
