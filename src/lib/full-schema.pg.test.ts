// A regular rebuild from the journal — every migration, file unchanged, in journal order, nothing set aside — and the
// owner check of the two calendar-guarded migrations 0182 (P6) and 0184 (Begegnungspaket).
// BUILD_MAIL_TEST_PG=postgres://… ; own databases, dropped afterwards.
//
// Background (2026-12-04): a database built from the journal always holds three public villages — migration 0000
// inserts the sample villages Moosbach, Lindenau and Kleeheim, 0012 puts them on "europe". They have no owner. The
// calendar checks of 0182 and 0184 count only villages WITH an owner (user_id IS NOT NULL), so a new environment can be
// built after the public instant 2026-12-04 00:00 UTC, while a database with a player's public village is still refused.
// The stock checks (resource rows, Gemeindebau and Stiftung stages, purchase rows, priced answers) do not ask for the owner.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { ankaufStartFits, buildFullSchema, dbClock, dropDatabase, journalTags, migration, nextUtcDayStart } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: full-schema DB tests must run");
const d = BASE ? describe : describe.skip;
const P6 = "0182_wirtschaft_oeffentlich", PACK = "0184_begegnungspaket", CUT = "2026-12-04T00:00:00.000Z", OFF = "2100-01-04T00:00:00.000Z";
const SAMPLES = ["Kleeheim", "Lindenau", "Moosbach"];
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const err = (p: PromiseLike<unknown>) => Promise.resolve(p).then(() => "ok", (e: Error) => e.message);

d("Neuaufbau aus dem Journal und die Besitzerprüfung von 0182 / 0184", () => {
  const DB = `fs_${process.pid}_${Date.now()}`, made: string[] = [];
  const open = async (name: string, upTo?: string) => { made.push(name); return postgres(await buildFullSchema(BASE!, name, upTo), { max: 2, onnotice: () => {} }); };
  afterAll(async () => { for (const n of made) await dropDatabase(BASE!, n); });
  /** every village, every column */
  const seeds = (q: postgres.Sql) => q`select s.name, s.realm, s.user_id, to_jsonb(s)::text row from public.seeds s order by s.name`;
  const since = async (q: postgres.Sql, f: string, r: string) => ((await q.unsafe(`select public.${f}($1) t`, [r]))[0]!["t"] as Date).toISOString();
  const before = (tag: string) => { const t = journalTags(); return t[t.indexOf(tag) - 1]!; };
  const owned = (q: postgres.Sql, realm: string, n = 1) => q.begin(async (tx) => {
    const id = `00000000-0000-0000-0000-0000000f000${n}`;
    await tx`set local session_replication_role = replica`;
    await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${id}, 'T', ${"Spielerdorf " + n}, ${300 + n}, 300, ${realm}, '2026-11-01T00:00:00Z')`;
    return id;
  });
  const disown = (q: postgres.Sql) => q.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`delete from public.seeds where user_id is not null`; });

  it("die Zeit des Tests liegt nach dem öffentlichen Stichtag; Migration 0000 und ihre Beispieldörfer sind unverändert", () => {
    expect(Date.now()).toBeGreaterThanOrEqual(Date.parse(CUT));
    expect(sha(migration("0000_migration"))).toBe("57447e41a85d844b13747e6fcc089aef8a71091e777c4806c909067884baa7ba");
    expect(migration("0000_migration")).toMatch(/INSERT INTO public\.seeds \(name, owner, x, y, hue, created_at\) VALUES\s+\('Moosbach'[^;]*'Lindenau'[^;]*'Kleeheim'/);
    expect(migration("0012_realms_and_admin")).toMatch(/ADD COLUMN realm text NOT NULL DEFAULT 'europe'/);
  });

  it("das Test-Setup spielt jede Migration unverändert ein: keine Sonderbehandlung, kein Beiseitelegen von Dörfern", () => {
    const kit = readFileSync(new globalThis.URL("./full-schema.testkit.ts", import.meta.url), "utf8");
    expect(kit).not.toMatch(/kit_seeds|CALENDAR_GUARDED|applyMigration|delete from public\.seeds|session_replication_role/i);
    expect(kit).toMatch(/await sql\.unsafe\(migration\(tag\)\)/);
  });

  it("1 vollständiger Neuaufbau nach dem Stichtag: alle Migrationen laufen regulär durch, die drei besitzerlosen Beispieldörfer bleiben", async () => {
    // the server clock around the whole build: 0151 ran somewhere in between
    const t0 = await dbClock(BASE!);
    const q = await open(`${DB}_voll`);
    const t1 = await dbClock(BASE!);
    try {
      const rows = await seeds(q);
      expect(rows.map((r) => r["name"])).toEqual(SAMPLES);
      expect(rows.map((r) => [r["realm"], r["user_id"]])).toEqual(SAMPLES.map(() => ["europe", null]));
      for (const f of ["resources_since", "ankauf_since", "stift_since", "encounter_pack_since"]) expect(await since(q, f, "europe"), f).toBe(CUT);
      expect(await since(q, "encounter_pack_since", "lab")).toBe("2026-12-03T00:00:00.000Z");
      // the lab Ankauf start is what 0151 gave this fresh database: an exact UTC day start, the one after the moment
      // 0151 ran — on or after the instant, accepted because no village has an owner, and kept as it is. Measured
      // against the span of the build, never against the time of this check: the build may end after a UTC midnight
      // (test "0151 über UTC-Mitternacht" below)
      const lab = Date.parse(await since(q, "ankauf_since", "lab"));
      expect(lab % 864e5).toBe(0);
      expect(ankaufStartFits(lab, t0, t1), `lab ${new Date(lab).toISOString()}, build ${new Date(t0).toISOString()} … ${new Date(t1).toISOString()}`).toBe(true);
      expect(lab).toBeGreaterThanOrEqual(Date.parse(CUT));
      // no village row is changed from 0182 to the end of the journal: a build up to 0181, then the remaining
      // migrations one by one (files unchanged) — every column of every village as before
      const part = await open(`${DB}_teil`, before(P6));
      try {
        const was = await seeds(part), tags = journalTags();
        expect(was.map((r) => r["name"])).toEqual(SAMPLES);
        for (const tag of tags.slice(tags.indexOf(P6))) await part.unsafe(migration(tag));
        expect(await seeds(part)).toEqual(was);
        expect(await since(part, "resources_since", "europe")).toBe(CUT);
      } finally { await part.end(); }
      // and both migrations can be applied again without a change (their own repeat guard)
      expect(await err(q.unsafe(migration(P6)))).toBe("ok");
      expect(await err(q.unsafe(migration(PACK)))).toBe("ok");
      expect(await since(q, "resources_since", "europe")).toBe(CUT);
    } finally { await q.end(); }
  }, 360000);

  it("2 Stichtagssperre von 0182: ein öffentliches Dorf MIT Besitzer stoppt die unveränderte Migration; ohne es läuft sie durch", async () => {
    const q = await open(`${DB}_p6`, before(P6));
    try {
      await owned(q, "europe");
      expect(await err(q.unsafe(migration(P6)))).toMatch(/P6 0182: der Stichtag 2026-12-04 00:00 UTC ist erreicht/);
      for (const f of ["resources_since", "ankauf_since", "stift_since"]) expect(await since(q, f, "europe"), f).toBe(OFF);
      // an owned village on an overflow map counts just the same
      await disown(q); await owned(q, "asia-2", 2);
      expect(await err(q.unsafe(migration(P6)))).toMatch(/P6 0182: der Stichtag 2026-12-04 00:00 UTC ist erreicht/);
      await disown(q);
      expect(await err(q.unsafe(migration(P6)))).toBe("ok");
      expect(await since(q, "resources_since", "europe")).toBe(CUT);
    } finally { await q.end(); }
  }, 240000);

  it("3 Stichtagssperre von 0184: ein öffentliches Dorf MIT Besitzer stoppt die unveränderte Migration; ein Lab-Dorf mit Besitzer nicht", async () => {
    const q = await open(`${DB}_pack`, before(PACK));
    try {
      await owned(q, "europe");
      expect(await err(q.unsafe(migration(PACK)))).toMatch(/Begegnungspaket 0184: der öffentliche Stichtag 2026-12-04 00:00 UTC ist erreicht/);
      expect((await q`select to_regprocedure('public.encounter_pack_since(text)') is null as none`)[0]!["none"]).toBe(true);
      await disown(q); await owned(q, "lab", 2);
      expect(await err(q.unsafe(migration(PACK)))).toBe("ok");
      expect(await since(q, "encounter_pack_since", "europe")).toBe(CUT);
    } finally { await q.end(); }
  }, 240000);

  it("4 Bestandsprüfung von 0182 fragt nicht nach dem Besitzer: ein besitzerloses Dorf mit Wirtschaftsbuchungen stoppt die Migration", async () => {
    const q = await open(`${DB}_bestand`, before(P6));
    try {
      const sample = (await q`select id from public.seeds where name = 'Moosbach'`)[0]!["id"] as string;
      expect((await q`select count(*)::int n from public.seeds where user_id is not null`)[0]!["n"]).toBe(0);
      const cases: [string, string, RegExp][] = [
        [`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values ('${sample}', 'wood', 1, 'prod', 'x', now())`, "resource_ledger", /Rohstoffbuchungen auf öffentlichen Karten/],
        [`insert into public.civic_stages (seed_id, item, price, budget, need_wood, need_stone, build_days) values ('${sample}', 'spital1', 10000, 0, 50, 33, 21)`, "civic_stages", /Gemeindebaustufen auf öffentlichen Karten/],
        [`insert into public.stift_stages (seed_id, bau, nr, price) values ('${sample}', 'spital', 1, 100)`, "stift_stages", /Stiftungsstufen auf öffentlichen Karten/],
        [`insert into public.purchases (seed_id, user_id, item, cost) values ('${sample}', '00000000-0000-0000-0000-0000000f0009', 'steingrube', 150)`, "purchases", /Kaufzeilen der neuen Wirtschaft/],
        [`insert into public.purchases (seed_id, user_id, item, cost) values ('${sample}', '00000000-0000-0000-0000-0000000f0009', 'ankauf:20261205', -4)`, "purchases", /Kaufzeilen der neuen Wirtschaft/],
      ];
      for (const [ins, table, msg] of cases) {
        await q.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx.unsafe(ins); });
        expect(await err(q.unsafe(migration(P6))), ins).toMatch(msg);
        expect(await since(q, "resources_since", "europe")).toBe(OFF);
        await q.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx.unsafe(`delete from public.${table} where seed_id = '${sample}'`); });
      }
      expect(await err(q.unsafe(migration(P6)))).toBe("ok");
    } finally { await q.end(); }
  }, 240000);

  it("5 Lab-Ankauf am oder nach dem Stichtag: mit besitzerlosen Beispieldörfern angenommen, mit einem Dorf MIT Besitzer abgelehnt", async () => {
    const q = await open(`${DB}_ankauf`, before(P6));
    try {
      // a fresh database: 0151 set the lab Ankauf start to the next UTC day start — on or after the instant
      const lab = await since(q, "ankauf_since", "lab");
      expect(Date.parse(lab)).toBeGreaterThanOrEqual(Date.parse(CUT));
      // a village with an owner — on lab, so the calendar check on public villages is not what refuses here
      await owned(q, "lab");
      expect(await err(q.unsafe(migration(P6)))).toMatch(/P6 0182: ankauf_since\(lab\) steht unerwartet/);
      expect(await since(q, "resources_since", "europe")).toBe(OFF);
      await disown(q);
      expect(await err(q.unsafe(migration(P6)))).toBe("ok");
      expect(await since(q, "ankauf_since", "lab")).toBe(lab);
      // the other checks on that value stay as strict as they were, owner or not: a start that is no UTC day start
    } finally { await q.end(); }
    const r = await open(`${DB}_ankauf2`, before(P6));
    try {
      await r.unsafe(`create or replace function public.ankauf_since(_realm text) returns timestamptz language sql stable set search_path to 'public'
        as $f$ select case when _realm = 'lab' then '2026-11-27 10:30:00+00'::timestamptz else '2100-01-04 00:00:00+00'::timestamptz end $f$`);
      expect(await err(r.unsafe(migration(P6)))).toMatch(/P6 0182: ankauf_since\(lab\) steht unerwartet/);
    } finally { await r.end(); }
  }, 360000);

  it("0151 über UTC-Mitternacht: der Lab-Ankauf ist der UTC-Tagesbeginn nach der Ausführung von 0151; ein Aufbau, der über Mitternacht läuft, wird nicht fälschlich abgelehnt", async () => {
    const ms = (iso: string) => Date.parse(iso), M = ms("2026-12-05T00:00:00Z"), DAY = 864e5;
    // 1) the rule of 0151, from the file itself, evaluated by the database at fixed moments instead of now()
    const RULE = "date_trunc('day', now() AT TIME ZONE 'UTC') + interval '1 day'";
    expect(migration("0151_ankauf").split(RULE).length).toBe(2);
    const admin = postgres(BASE!, { max: 1, onnotice: () => {} });
    try {
      const expr = `to_char((${RULE.replace("now()", "$1::timestamptz")}), 'YYYY-MM-DD HH24:MI:SS') || '+00'`;
      for (const [ran, start] of [
        ["2026-12-04T00:00:00Z", "2026-12-05T00:00:00Z"], ["2026-12-04T02:19:41Z", "2026-12-05T00:00:00Z"],
        ["2026-12-04T23:59:59.999Z", "2026-12-05T00:00:00Z"], ["2026-12-05T00:00:00Z", "2026-12-06T00:00:00Z"],
        ["2026-12-05T00:00:00.001Z", "2026-12-06T00:00:00Z"], ["2026-12-31T23:59:59Z", "2027-01-01T00:00:00Z"],
      ] as const) {
        // in a session on another time zone, as the hosted database may be: the rule is in UTC whatever the session says
        const got = await admin.begin(async (tx) => { await tx`set local time zone 'Europe/Berlin'`; return ((await tx.unsafe(`select (${expr})::timestamptz t`, [ran]))[0]!["t"] as Date).getTime(); });
        expect(new Date(got).toISOString(), ran).toBe(new Date(ms(start)).toISOString());
        expect(nextUtcDayStart(ms(ran)), ran).toBe(got);
      }
    } finally { await admin.end(); }
    // 2) the check used on a rebuild (test 1, p6-aktivierung N1), with a build that crosses the midnight M
    const before = M - 40_000, after = M + 50_000;
    // 0151 ran before midnight: the start is M — already PAST when the build ends. Right, and accepted
    expect(ankaufStartFits(M, before, after)).toBe(true);
    expect(M).toBeLessThan(after);
    // 0151 ran after midnight: the start is the next midnight. Right, and accepted
    expect(ankaufStartFits(M + DAY, before, after)).toBe(true);
    // everything else is refused: a day too early or too late, and a start that is no exact UTC day start
    for (const bad of [M - DAY, M + 2 * DAY, M + 1, M - 1, M + 36e5, M + DAY - 1]) expect(ankaufStartFits(bad, before, after), String(bad)).toBe(false);
    // a build within one UTC day has exactly one right answer
    const a = ms("2026-12-04T02:09:00Z"), b = ms("2026-12-04T02:11:00Z");
    expect(ankaufStartFits(M, a, b)).toBe(true);
    for (const bad of [M - DAY, M + DAY, M + 1]) expect(ankaufStartFits(bad, a, b)).toBe(false);
    // the edges: a build that ends exactly at midnight, one that starts exactly at midnight
    expect(ankaufStartFits(M, M - 1000, M - 1)).toBe(true);
    expect(ankaufStartFits(M + DAY, M - 1000, M - 1)).toBe(false);
    expect(ankaufStartFits(M + DAY, M - 1000, M)).toBe(true);
    expect(ankaufStartFits(M, M, M + 1000)).toBe(false);
    expect(ankaufStartFits(M + DAY, M, M + 1000)).toBe(true);
    // the earlier form of the check ("the start lies ahead of the time of the check") refused the first case
    expect(M > after).toBe(false);
  });

  it("die Prüfpakete nennen den Hash der heutigen Datei und den der Fassung vom Live-Einspielen", () => {
    for (const [tag, dir, live] of [[P6, "0182", "95ebb6af60f2d207c30b87ecb919b75879bb227bf0ea1f9f07ac5af0afde5f35"], [PACK, "0184", "a0b8d4e687d7320fe32af39d4d983efa3945d24887437e0b26a13e8d3c48719b"]] as const) {
      const now = sha(migration(tag));
      expect(now).not.toBe(live);
      for (const f of ["01_vorher.sql", "02_nachher.sql"]) {
        const text = readFileSync(new globalThis.URL(`../../docs/sql/${dir}/${f}`, import.meta.url), "utf8");
        expect(text, `${dir}/${f}`).toContain(`m.hash IN ('${now}', '${live}')`);
        expect(text.match(/[0-9a-f]{64}/g), `${dir}/${f}`).toEqual([now, live]);
      }
    }
  });
});
