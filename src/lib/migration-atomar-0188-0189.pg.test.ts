// Migrations 0188 and 0189 in their one-statement form (atomare Fassung), against a throw-away PostgreSQL with the
// complete schema up to 0187. BUILD_MAIL_TEST_PG=postgres://… ; own databases. Never point this at a shared or
// production database.
//
// What is shown here:
//   F  the form: one DO statement per file, the former file embedded byte for byte, no handler that could swallow an error
//   D  the regular way (the installed Drizzle migrator): both run, both are registered with the hash of the new file
//   E  an error at the very end of either statement leaves no schema change and no registry row — with the migrator
//      (one transaction for the run) and without any transaction at all (statement by statement, autocommit)
//   W  repetition and partial states
// The rules of 0189 themselves are tested in strassenarchiv-0189.pg.test.ts (which applies the same files).
// Local PostgreSQL only (16.x here): the production server runs 17.11, which these tests have NOT run against.
import { createHash } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: migration DB tests must run");
const d = BASE ? describe : describe.skip;

const DIR = join(__dirname, "..", "..", "drizzle", "migrations");
const T187 = "0187_revoke_princely_task_met_client",
  T188 = "0188_steingrube_umsetzen",
  T189 = "0189_strassenarchiv_wirtschaftsintegritaet",
  // the companion migration that triggered the migration worker (commit 3154ba3): `SELECT 1`, no schema or data change
  T190 = "0190_apply_0188_0189_produktionsfreigabe";
/** This file proves 0188 and 0189. Its migrator runs read the journal up to and including 0190; later migrations
 *  (which need both) have their own tests and must not change what is proven here. */
const LAST_IDX = 190;
/** SHA-256 of the files as they were reviewed, tested and merged with PR #117 (main ed9cceb) — the embedded text. */
const FORMER = {
  [T188]: "ba156e20d79a4c7bece0bc26b151dead413bd8cda94e430b770310d7e41b5614",
  [T189]: "095fc4acfafa77725fe11413ddb4b63dc6520437cc6571e36355e65433820fb6",
} as const;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const journal = () =>
  (
    JSON.parse(readFileSync(join(DIR, "meta", "_journal.json"), "utf8")) as {
      entries: { idx: number; when: number; tag: string }[];
    }
  ).entries;
const whenOf = (tag: string) => journal().find((e) => e.tag === tag)!.when;
const tagOf = (t: string) => t.slice(0, 4);
/** The text between the two EXECUTE markers of a one-statement file. */
const embedded = (tag: string) => {
  const s = migration(tag),
    m = `$samenland_${tagOf(tag)}_text$`,
    a = s.indexOf(`EXECUTE ${m}`) + `EXECUTE ${m}`.length,
    b = s.lastIndexOf(`${m};`);
  return { whole: s, inner: s.slice(a, b), wrapper: s.slice(0, a) + s.slice(b) };
};
/** The same file with a deliberate error (or any statement) as the LAST thing the statement does. */
const withLast = (tag: string, plpgsql: string) => {
  const s = migration(tag),
    end = `END $samenland_${tagOf(tag)}_atomar$;`;
  expect(s.split(end).length).toBe(2);
  return s.replace(end, `  ${plpgsql}\n${end}`);
};
const err = (p: PromiseLike<unknown>) =>
  Promise.resolve(p).then(
    () => "ok",
    (e: Error & { cause?: Error }) => String(e.cause?.message ?? e.message),
  );
const url = (name: string) => {
  const u = new globalThis.URL(BASE!);
  u.pathname = `/${name}`;
  return u.toString();
};

const CATALOG = `
  select md5(string_agg(x, E'\\n' order by x)) h from (
    select 'fn ' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ') ' || pg_get_userbyid(p.proowner) || ' ' || coalesce(p.proacl::text, '-') || ' ' ||
           p.prosecdef::text || ' ' || coalesce(array_to_string(p.proconfig, ','), '') || ' ' || md5(p.prosrc) x from pg_proc p where p.pronamespace = 'public'::regnamespace
    union all select 'con ' || conrelid::regclass::text || ' ' || conname || ' ' || pg_get_constraintdef(oid) from pg_constraint where connamespace = 'public'::regnamespace
    union all select 'trg ' || tgrelid::regclass::text || ' ' || tgname || ' ' || tgenabled::text from pg_trigger where not tgisinternal
    union all select 'rel ' || c.relname || ' ' || c.relkind::text || ' ' || coalesce(c.relacl::text, '-') || ' ' || c.relrowsecurity::text from pg_class c where c.relnamespace = 'public'::regnamespace
    union all select 'pol ' || tablename || ' ' || policyname from pg_policies where schemaname = 'public'
    union all select 'tmp ' || c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname like 'pg_temp%'
  ) q`;

d("0188 und 0189 als je eine Anweisung (vollständiges Schema bis 0187, echtes PostgreSQL)", () => {
  const TEMPLATE = `atomar_basis_${process.pid}`;
  const dbs: string[] = [];
  let tmp = "";
  const admin = () => postgres(BASE!, { max: 1, onnotice: () => {} });
  /** A fresh copy of the database at 0187, with a registry as the live one has it (last row = 0187). */
  const fresh = async (label: string) => {
    const name = `atomar_${label}_${process.pid}`,
      a = admin();
    try {
      await a.unsafe(`drop database if exists ${name} with (force)`);
      await a.unsafe(`create database ${name} template ${TEMPLATE}`);
    } finally {
      await a.end();
    }
    dbs.push(name);
    return postgres(url(name), { max: 2, onnotice: () => {} });
  };
  const catalog = async (sql: postgres.Sql) => (await sql.unsafe(CATALOG))[0]!["h"] as string;
  const registry = async (sql: postgres.Sql) =>
    (await sql`select hash, created_at from drizzle.__drizzle_migrations order by id`).map(
      (r) => `${r["hash"]}/${r["created_at"]}`,
    );
  const price = async (sql: postgres.Sql) =>
    (await sql`select public.move_price('steingrube') p`)[0]!["p"] as number | null;
  const has0189 = async (sql: postgres.Sql) =>
    (
      await sql`select to_regclass('public.road_archive') is not null as t, to_regprocedure('public.road_hours(integer,integer,integer,integer)') is not null as f,
    exists (select 1 from pg_trigger where tgname = 'first_roads_archive') as g`
    )[0]!;
  /** A migrations folder as the migrator reads it: the repository's, with single files replaced. */
  const folder = (replace: Record<string, string> = {}) => {
    const dir = mkdtempSync(join(tmp, "mig-"));
    cpSync(DIR, dir, { recursive: true });
    // the journal the migrator reads ends with 0190 (see LAST_IDX); files of later migrations stay unread
    const file = join(dir, "meta", "_journal.json"),
      j = JSON.parse(readFileSync(file, "utf8")) as { entries: { idx: number }[] };
    j.entries = j.entries.filter((e) => e.idx <= LAST_IDX);
    writeFileSync(file, JSON.stringify(j));
    for (const [tag, text] of Object.entries(replace)) writeFileSync(join(dir, `${tag}.sql`), text);
    return dir;
  };
  const run = (sql: postgres.Sql, dir: string) =>
    err(migrate(drizzle(sql), { migrationsFolder: dir }));

  beforeAll(async () => {
    tmp = mkdtempSync(join(tmpdir(), "samenland-atomar-"));
    await buildFullSchema(BASE!, TEMPLATE, T187);
    const sql = postgres(url(TEMPLATE), { max: 1, onnotice: () => {} });
    try {
      await sql.unsafe(
        "create schema drizzle; create table drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)",
      );
      await sql`insert into drizzle.__drizzle_migrations (hash, created_at) values (${sha(migration(T187))}, ${whenOf(T187)})`;
    } finally {
      await sql.end();
    }
  }, 300000);
  afterAll(async () => {
    for (const name of [...dbs, TEMPLATE]) await dropDatabase(BASE!, name);
    if (tmp) rmSync(tmp, { recursive: true, force: true });
  }, 300000); // dropping several dozen databases can take longer than the default ten seconds when other files run

  // =============================================================== F die Form ===============================================================
  it("F1 each file is exactly one DO statement around the former file, byte for byte; nothing can swallow an error", () => {
    for (const tag of [T188, T189]) {
      const { whole, inner, wrapper } = embedded(tag),
        n = tagOf(tag);
      expect(sha(inner), `${tag}: embedded text`).toBe(FORMER[tag as keyof typeof FORMER]);
      const code = whole
        .split("\n")
        .filter(
          (l, i, all) => !(l.startsWith("--") && all.slice(0, i).every((x) => x.startsWith("--"))),
        )
        .join("\n"); // without the head comment
      expect(code.startsWith(`DO $samenland_${n}_atomar$\n`), tag).toBe(true);
      expect(code.endsWith(`\nEND $samenland_${n}_atomar$;\n`), tag).toBe(true);
      expect(
        whole.split(`$samenland_${n}_atomar$`).length,
        `${tag}: the outer quote opens and closes once`,
      ).toBe(3);
      expect(
        whole.split(`$samenland_${n}_text$`).length,
        `${tag}: the text quote opens and closes once`,
      ).toBe(3);
      expect(whole).not.toContain("statement-breakpoint"); // the migrator would split there
      expect(wrapper).not.toMatch(/\bEXCEPTION\s+WHEN\b/i); // no handler: every error leaves the statement
      expect(wrapper).not.toMatch(/\b(COMMIT|ROLLBACK|SAVEPOINT)\b/i);
      expect(inner).not.toMatch(/^\s*(COMMIT|ROLLBACK|BEGIN)\s*;/im); // the embedded file controls no transaction either
      expect(inner).not.toMatch(/CONCURRENTLY|VACUUM/i);
    }
  });
  it("F2 journal: entries, order and timestamps are untouched – 191 entries up to 0190 (the companion migration of the production release), later migrations only append; the registry hash is the hash of the new file", () => {
    const j = journal();
    // 191 entries on main since commit 3154ba3 (0190); a later migration appends and changes nothing before it
    expect(j.length).toBeGreaterThanOrEqual(191);
    expect(j.slice(0, 191).map((e) => e.idx)).toEqual(Array.from({ length: 191 }, (_, i) => i));
    expect(j.slice(187, 191).map((e) => [e.idx, e.tag, e.when])).toEqual([
      [187, T187, 1796305613758],
      [188, T188, 1796380701635],
      [189, T189, 1796405371232],
      [190, T190, 1796473365246],
    ]);
    for (let i = 1; i < j.length; i++)
      expect(j[i]!.when, j[i]!.tag).toBeGreaterThan(j[i - 1]!.when);
    expect(sha(migration(T188))).not.toBe(FORMER[T188]);
    expect(sha(migration(T189))).not.toBe(FORMER[T189]);
    // 0190 changes nothing: comments and one SELECT 1
    expect(
      migration(T190)
        .split("\n")
        .filter((l) => l.trim() && !l.startsWith("--"))
        .join("\n")
        .trim(),
    ).toBe("SELECT 1;");
  });

  // ====================================================== D der reguläre Weg (Drizzle) ======================================================
  it("D1 the installed migrator applies 0188 and 0189 (and the empty companion 0190) and registers them with the new hashes – four registered migrations with 0187; the schema equals the former files applied in one transaction", async () => {
    const sql = await fresh("d1"),
      ref = await fresh("d1ref");
    try {
      const before = await registry(sql);
      expect(await run(sql, folder())).toBe("ok");
      expect(await registry(sql)).toEqual([
        ...before,
        `${sha(migration(T188))}/${whenOf(T188)}`,
        `${sha(migration(T189))}/${whenOf(T189)}`,
        `${sha(migration(T190))}/${whenOf(T190)}`,
      ]);
      expect(before).toHaveLength(1); // 0187, registered by the fixture
      expect(await registry(sql)).toHaveLength(4);
      expect(await price(sql)).toBe(50);
      expect(
        (
          await sql`select count(*) c, coalesce(sum(fehler), 0) f from public.economy_integrity_check()`
        )[0],
      ).toMatchObject({ c: "9", f: "0" });
      expect(
        (await sql`select strict_since from public.economy_sync_state`)[0]!["strict_since"],
      ).toBeNull();
      // reference: the former multi-statement files, each as one transaction
      await ref.begin((tx) => tx.unsafe(embedded(T188).inner));
      await ref.begin((tx) => tx.unsafe(embedded(T189).inner));
      expect(await catalog(sql)).toBe(await catalog(ref));
      // a second run of the migrator finds nothing to do
      const cat = await catalog(sql),
        reg = await registry(sql);
      expect(await run(sql, folder())).toBe("ok");
      expect([await catalog(sql), await registry(sql)]).toEqual([cat, reg]);
    } finally {
      await sql.end();
      await ref.end();
    }
  });

  // =============================================== E Fehler am Ende: nichts bleibt zurück ===============================================
  it("E1 migrator, error at the very end of the 0188 statement: no schema change, no registry row", async () => {
    const sql = await fresh("e1");
    try {
      const cat = await catalog(sql),
        reg = await registry(sql);
      expect(
        await run(
          sql,
          folder({
            [T188]: withLast(T188, "RAISE EXCEPTION 'absichtlicher Fehler am Ende von 0188';"),
          }),
        ),
      ).toMatch(/absichtlicher Fehler am Ende von 0188/);
      expect([await catalog(sql), await registry(sql), await price(sql)]).toEqual([cat, reg, null]);
    } finally {
      await sql.end();
    }
  });
  it("E2 migrator, error at the very end of the 0189 statement: no schema change, no registry row — 0188 of the same run is taken back too", async () => {
    const sql = await fresh("e2");
    try {
      const cat = await catalog(sql),
        reg = await registry(sql);
      expect(
        await run(
          sql,
          folder({
            [T189]: withLast(T189, "RAISE EXCEPTION 'absichtlicher Fehler am Ende von 0189';"),
          }),
        ),
      ).toMatch(/absichtlicher Fehler am Ende von 0189/);
      expect([await catalog(sql), await registry(sql), await price(sql)]).toEqual([cat, reg, null]);
      expect(await has0189(sql)).toEqual({ t: false, f: false, g: false });
    } finally {
      await sql.end();
    }
  });
  it("E3 WITHOUT any transaction (each file sent alone, autocommit): the failing statement takes back everything it did, what was committed before stays", async () => {
    const sql = await fresh("e3");
    try {
      const cat0 = await catalog(sql);
      expect(
        await err(
          sql.unsafe(withLast(T188, "RAISE EXCEPTION 'absichtlicher Fehler am Ende von 0188';")),
        ),
      ).toMatch(/absichtlicher Fehler am Ende von 0188/);
      expect([await catalog(sql), await price(sql)]).toEqual([cat0, null]);
      expect(await err(sql.unsafe(migration(T188)))).toBe("ok"); // 0188 for real, committed on its own
      const cat1 = await catalog(sql);
      expect(cat1).not.toBe(cat0);
      expect(
        await err(
          sql.unsafe(withLast(T189, "RAISE EXCEPTION 'absichtlicher Fehler am Ende von 0189';")),
        ),
      ).toMatch(/absichtlicher Fehler am Ende von 0189/);
      expect(await catalog(sql)).toBe(cat1); // all 32 places of 0189 gone again, 0188 untouched
      expect(await has0189(sql)).toEqual({ t: false, f: false, g: false });
      expect(await price(sql)).toBe(50);
    } finally {
      await sql.end();
    }
  });
  it("E4 a statement timeout and a terminated backend at the very end of 0189 leave nothing either (no transaction around it)", async () => {
    const sql = await fresh("e4"),
      other = postgres(url(`atomar_e4_${process.pid}`), { max: 1, onnotice: () => {} });
    try {
      expect(await err(sql.unsafe(migration(T188)))).toBe("ok");
      const cat = await catalog(sql);
      // timeout
      const timed = await err(
        other.begin(async (tx) => {
          await tx.unsafe("set local statement_timeout = '1500ms'");
          await tx.unsafe(withLast(T189, "PERFORM pg_sleep(30);"));
        }),
      );
      expect(timed).toMatch(/statement timeout/);
      expect(await catalog(sql)).toBe(cat);
      // terminated backend: the statement runs on its own (autocommit) and is killed while it sleeps at its end
      const running = err(other.unsafe(withLast(T189, "PERFORM pg_sleep(30);")));
      let pid = 0;
      for (let i = 0; i < 300 && !pid; i++) {
        pid = Number(
          (
            await sql`select pid from pg_stat_activity where pid <> pg_backend_pid() and wait_event = 'PgSleep' and datname = current_database()`
          )[0]?.["pid"] ?? 0,
        );
        if (!pid) await new Promise((r) => setTimeout(r, 20));
      }
      expect(pid).toBeGreaterThan(0);
      await sql`select pg_terminate_backend(${pid})`;
      expect(await running).not.toBe("ok");
      await new Promise((r) => setTimeout(r, 300));
      expect(await catalog(sql)).toBe(cat);
      expect(await has0189(sql)).toEqual({ t: false, f: false, g: false });
    } finally {
      await sql.end();
      await other.end({ timeout: 1 });
    }
  }, 60000);
  it("E5 an error of the embedded migration itself comes through unchanged and leaves nothing: unexpected live definition of road_done", async () => {
    const sql = await fresh("e5");
    try {
      expect(await err(sql.unsafe(migration(T188)))).toBe("ok");
      const def = (
        await sql`select pg_get_functiondef('public.road_done(uuid,uuid)'::regprocedure) d`
      )[0]!["d"] as string;
      expect(def).toContain("GREATEST(8, round(");
      await sql.unsafe(def.replace("GREATEST(8, round(", "GREATEST(9, round(")); // a live definition the migration does not expect
      const cat = await catalog(sql);
      expect(await err(sql.unsafe(migration(T189)))).toMatch(
        /0189: road_done hat nicht die erwartete Fassung \(0029\)/,
      );
      expect(await catalog(sql)).toBe(cat); // also the tables and the trigger created before that check
      expect(await has0189(sql)).toEqual({ t: false, f: false, g: false });
    } finally {
      await sql.end();
    }
  });

  // ================================================== Z Zustandsbestimmung und Vorprüfung ==================================================
  /** Runs a read-only script of docs/sql as it is, statement by statement on one connection; rows by their `art`. */
  const script = async (sql: postgres.Sql, file: string) => {
    const text = readFileSync(join(__dirname, "..", "..", "docs", "sql", file), "utf8")
      .split("\n")
      .filter((l) => !l.trimStart().startsWith("--"))
      .join("\n");
    const statements = text
      .split(/;\s*\n/)
      .map((x) => x.trim())
      .filter(Boolean);
    expect(statements[0]).toBe("BEGIN TRANSACTION READ ONLY");
    expect(statements[statements.length - 1]!.replace(/;$/, "")).toBe("ROLLBACK");
    expect(
      statements.filter((x) =>
        /^(BEGIN|COMMIT|UPDATE|INSERT|DELETE|ALTER|DROP|CREATE|GRANT|REVOKE|TRUNCATE)\b/i.test(x),
      ),
    ).toEqual(["BEGIN TRANSACTION READ ONLY"]);
    const out: Record<string, Record<string, unknown>[]> = {},
      c = await sql.reserve();
    try {
      for (const st of statements)
        for (const row of await c.unsafe(st)) (out[String(row["art"])] ??= []).push(row);
      return out;
    } catch (e) {
      await c.unsafe("rollback");
      throw e;
    } finally {
      c.release();
    }
  };
  // "laeuft_noch" of the script counts matching active statements on the whole SERVER (pg_stat_activity is not per
  // database). When many test files share one server, another file's statement can match for a moment (anything that
  // names road_archive) — seen on the 4-core CI runner. Such a foreign statement is not this test's subject: the script
  // is read again until the count is free of them. A matching statement in THIS database is never waited away, and the
  // expected values stay exact.
  const verdict = async (sql: postgres.Sql) => {
    for (let i = 0; ; i++) {
      const r = await script(sql, "0189/05_zustand.sql");
      expect(r["zustand_1"]![0]!["migration_0189"]).toBe(r["zustand_2"]![0]!["migration_0189"]);
      const z = r["zustand_2"]![0]!;
      const running = Number(r["laeuft"]![0]!["laeuft_noch"]);
      const own = Number(
        (
          await sql`select count(*)::int n from pg_stat_activity a where a.pid <> pg_backend_pid() and a.state <> 'idle'
            and a.datname = current_database()
            and (a.query like '%$samenland_018%_atomar$%' or a.query like '%m0189_patch%' or a.query like '%road_archive%')`
        )[0]!["n"],
      );
      if (running === 0 || own > 0 || i >= 100)
        return [
          String(z["migration_0188"]).split(" ")[0],
          String(z["migration_0189"]).split(" ")[0],
          Number(z["stellen_passen"]),
          running,
        ];
      await new Promise((r2) => setTimeout(r2, 100));
    }
  };
  it("Z1 05_zustand.sql (read-only) tells the three states apart: not applied, completely applied and registered, partial — and a migration still running", async () => {
    const sql = await fresh("z1"),
      other = postgres(url(`atomar_z1_${process.pid}`), { max: 1, onnotice: () => {} });
    try {
      expect(await verdict(sql)).toEqual(["nicht", "nicht", 0, 0]);
      // an error at the end: still "not applied"
      expect(
        await run(
          sql,
          folder({ [T189]: withLast(T189, "RAISE EXCEPTION 'absichtlicher Fehler';") }),
        ),
      ).toMatch(/absichtlicher Fehler/);
      expect(await verdict(sql)).toEqual(["nicht", "nicht", 0, 0]);
      // while the migration runs: the script sees it and refuses to judge (lock timeout) instead of reporting a stale state
      const slow = err(run(other, folder({ [T189]: withLast(T189, "PERFORM pg_sleep(6);") })));
      for (let i = 0; i < 400; i++) {
        if (
          (
            await sql`select 1 from pg_stat_activity where wait_event = 'PgSleep' and datname = current_database()`
          ).length
        )
          break;
        await new Promise((r) => setTimeout(r, 20));
      }
      const during = await script(sql, "0189/05_zustand.sql").then(
        (r) => `judged: ${String(r["zustand_2"]?.[0]?.["migration_0189"])}`,
        (e: Error) => e.message,
      );
      expect(during).toMatch(/lock timeout/);
      expect(await slow).toBe("ok");
      // all 32 places are there, but the registered hash is that of an ALTERED file (the one with the pause): not accepted as applied
      expect(await verdict(sql)).toEqual(["eingespielt", "TEILZUSTAND:", 32, 0]);
    } finally {
      await sql.end();
      await other.end({ timeout: 1 });
    }
    const real = await fresh("z1b");
    try {
      expect(await run(real, folder())).toBe("ok");
      expect(await verdict(real)).toEqual(["eingespielt", "eingespielt", 32, 0]);
      // a partial state is named as such
      await real.unsafe("drop function public.wedding_audit_touch(text)");
      expect(await verdict(real)).toEqual(["eingespielt", "TEILZUSTAND:", 31, 0]);
    } finally {
      await real.end();
    }
  }, 60000);
  it("Z2 a database in which a FORMER file of 0188 or 0189 was registered is caught by the pre-checks (docs/sql/0188 and 0189, 01_vorher.sql)", async () => {
    const sql = await fresh("z2");
    try {
      const flag = async (file: string, name: RegExp) =>
        (await script(sql, file))["pruefung"]!.find((r) => name.test(String(r["pruefung"])))!["ok"];
      expect([
        await flag("0188/01_vorher.sql", /0188 noch nicht im Journal/),
        await flag("0189/01_vorher.sql", /0189 steht nicht im Journal/),
      ]).toEqual([true, true]);
      await sql`insert into drizzle.__drizzle_migrations (hash, created_at) values (${FORMER[T188]}, ${whenOf(T188)})`;
      expect(await flag("0188/01_vorher.sql", /0188 noch nicht im Journal/)).toBe(false);
      await sql`insert into drizzle.__drizzle_migrations (hash, created_at) values (${FORMER[T189]}, ${whenOf(T189)})`;
      expect(await flag("0189/01_vorher.sql", /0189 steht nicht im Journal/)).toBe(false);
    } finally {
      await sql.end();
    }
  });

  // ================================================== W Wiederholung und Teilzustände ==================================================
  it("W1 repetition: a second execution of either file changes nothing and raises no error", async () => {
    const sql = await fresh("w1");
    try {
      expect(await err(sql.unsafe(migration(T188)))).toBe("ok");
      const c1 = await catalog(sql);
      expect(await err(sql.unsafe(migration(T188)))).toBe("ok");
      expect(await catalog(sql)).toBe(c1);
      expect(await err(sql.unsafe(migration(T189)))).toBe("ok");
      const c2 = await catalog(sql);
      const notices: string[] = [],
        again = postgres(url(`atomar_w1_${process.pid}`), {
          max: 1,
          onnotice: (n) => {
            notices.push(String(n["message"]));
          },
        });
      try {
        expect(await err(again.unsafe(migration(T189)))).toBe("ok");
      } finally {
        await again.end();
      }
      expect(notices.join(" ")).toMatch(
        /0189: bereits vollständig in der erwarteten Fassung eingespielt \(32 von 32\)/,
      );
      expect(await catalog(sql)).toBe(c2);
    } finally {
      await sql.end();
    }
  });
  it("W2 order: 0189 without 0188 is refused and changes nothing", async () => {
    const sql = await fresh("w2");
    try {
      const cat = await catalog(sql);
      expect(await err(sql.unsafe(migration(T189)))).toMatch(
        /0189: Migration 0188 liegt nicht vollständig vor/,
      );
      expect(await catalog(sql)).toBe(cat);
    } finally {
      await sql.end();
    }
  });
  it("W3 partial states: one missing or one leftover place of 0189 is refused, never repaired, never built upon", async () => {
    const sql = await fresh("w3");
    try {
      expect(await err(sql.unsafe(migration(T188)))).toBe("ok");
      // a leftover table (as a statement-by-statement run without transaction could have left it) — present, but not the expected one
      await sql.unsafe("create table public.road_archive (id bigint)");
      let cat = await catalog(sql);
      expect(await err(sql.unsafe(migration(T189)))).toMatch(
        /0189: TEILZUSTAND ODER ABWEICHUNG – 0 von 32 Stellen in der erwarteten Fassung, 31 fehlen, 1 weichen ab\..*tabelle road_archive weicht ab/,
      );
      expect(await catalog(sql)).toBe(cat);
      await sql.unsafe("drop table public.road_archive");
      // 31 of 32: everything but one function
      expect(await err(sql.unsafe(migration(T189)))).toBe("ok");
      await sql.unsafe("drop function public.wedding_audit_touch(text)");
      cat = await catalog(sql);
      expect(await err(sql.unsafe(migration(T189)))).toMatch(
        /0189: TEILZUSTAND ODER ABWEICHUNG – 31 von 32 Stellen in der erwarteten Fassung, 1 fehlen, 0 weichen ab\..*funktion wedding_audit_touch\(text\) fehlt/,
      );
      expect(await catalog(sql)).toBe(cat);
    } finally {
      await sql.end();
    }
  });

  // ============================================ W4/W5 der verschärfte Wiederholungsschutz ============================================
  /** Only the registry row of 0187 stays: the migrator will try 0188 and 0189 again. */
  const forget = (sql: postgres.Sql) =>
    sql`delete from drizzle.__drizzle_migrations where created_at >= ${whenOf(T188)}`;
  const registered = async (sql: postgres.Sql) =>
    Number(
      (
        await sql`select count(*) n from drizzle.__drizzle_migrations where created_at >= ${whenOf(T188)}`
      )[0]!["n"],
    );
  /** move_price with ONE price changed, everything else as it is. */
  const setPrice = async (sql: postgres.Sql, item: string, value: number | null) => {
    const def = (
      await sql`select pg_get_functiondef('public.move_price(text)'::regprocedure) d`
    )[0]!["d"] as string;
    expect(def.split("SELECT CASE").length).toBe(2);
    await sql.unsafe(
      def.replace(
        "SELECT CASE",
        `SELECT CASE WHEN _item = '${item}' THEN ${value === null ? "NULL::integer" : value}`,
      ),
    );
  };
  const DEVIATIONS: [string, number | null][] = [
    ["steingrube", 70],
    ["herbs", 21],
    ["backhaus", 51],
    ["school", 99],
    ["belfry1", 151],
    ["rank2", 5],
    ["herbs", null],
  ];
  it("W4 0188 counts as applied only when ALL six check prices are exact; any deviation — after or before the migration — is refused, nothing is skipped, nothing registered", async () => {
    const zustand188 = async (sql: postgres.Sql) =>
      String((await script(sql, "0189/05_zustand.sql"))["zustand_2"]![0]!["migration_0188"]).split(
        ":",
      )[0];
    for (const [i, [item, value]] of DEVIATIONS.entries()) {
      // (a) the state AFTER 0188 with one deviating price: not "already applied"
      const sql = await fresh(`w4a${i}`);
      try {
        expect(await run(sql, folder())).toBe("ok");
        await forget(sql);
        await setPrice(sql, item, value);
        const cat = await catalog(sql);
        expect(await err(sql.unsafe(migration(T188))), `${item} after`).toMatch(
          /0188: ABWEICHUNG – move_price liegt weder im Stand vor 0188 noch im Stand nach 0188 vor/,
        );
        expect(await run(sql, folder()), `${item} after, migrator`).toMatch(/0188: ABWEICHUNG/);
        expect([await catalog(sql), await registered(sql)]).toEqual([cat, 0]);
        // 0189 does not accept such a 0188 either
        expect(await err(sql.unsafe(migration(T189)))).toMatch(
          /0189: (Migration 0188 liegt nicht vollständig vor|TEILZUSTAND ODER ABWEICHUNG)/,
        );
        expect(await zustand188(sql)).toBe("WIDERSPRUCH");
      } finally {
        await sql.end();
      }
      // (b) the state BEFORE 0188 with one deviating price: the migration is not executed
      const pre = await fresh(`w4b${i}`);
      try {
        await setPrice(pre, item, value);
        const cat = await catalog(pre);
        expect(await err(pre.unsafe(migration(T188))), `${item} before`).toMatch(
          /0188: ABWEICHUNG/,
        );
        expect(await run(pre, folder())).toMatch(/0188: ABWEICHUNG/);
        expect([await catalog(pre), await registered(pre)]).toEqual([cat, 0]);
        expect(await zustand188(pre)).toBe("WIDERSPRUCH");
      } finally {
        await pre.end();
      }
    }
    // positive: steingrube deviating to exactly 50 is the applied state; the six exact prices return without doing anything
    const ok = await fresh("w4ok");
    try {
      expect(await run(ok, folder())).toBe("ok");
      const cat = await catalog(ok);
      expect(await err(ok.unsafe(migration(T188)))).toBe("ok");
      expect(await catalog(ok)).toBe(cat);
      expect(await zustand188(ok)).toBe("eingespielt und registriert");
    } finally {
      await ok.end();
    }
  }, 240000);

  /** Drops a trigger and creates it again from its own definition with ONE change; table, function, timing, events and state must stay. */
  const triggerRow = async (q: postgres.Sql, name: string) =>
    (
      await q`select pg_get_triggerdef(t.oid) d, t.tgrelid::regclass::text r, t.tgfoid::regprocedure::text f, t.tgtype y, t.tgenabled e
               from pg_trigger t where t.tgname = ${name} and not t.tgisinternal`
    )[0]!;
  const triggerState = async (q: postgres.Sql, name: string) =>
    String((await triggerRow(q, name))["d"]);
  const retrigger = async (
    q: postgres.Sql,
    name: string,
    table: string,
    change: (def: string) => string,
  ) => {
    const before = await triggerRow(q, name),
      next = change(String(before["d"]));
    expect(next, name).not.toBe(String(before["d"]));
    await q.unsafe(`drop trigger ${name} on public.${table}`);
    await q.unsafe(next);
    const after = await triggerRow(q, name);
    // exactly the gap of the earlier check: these four properties are unchanged, only the definition differs
    expect([after["r"], after["f"], after["y"], after["e"]], name).toEqual([
      before["r"],
      before["f"],
      before["y"],
      before["e"],
    ]);
    expect(String(after["d"]), name).not.toBe(String(before["d"]));
  };
  /** Every way in which a place of 0189 can be present but NOT in the expected version. [label, place named in the finding, mutation] */
  const def = async (sql: postgres.Sql, sig: string) =>
    (await sql`select pg_get_functiondef(${sig}::regprocedure) d`)[0]!["d"] as string;
  const MUTATIONS: [string, string, (sql: postgres.Sql, old: postgres.Sql) => Promise<unknown>][] =
    [
      [
        "function: same name, other signature",
        "funktion wedding_audit_touch(text) weicht ab",
        async (q) => {
          await q.unsafe("drop function public.wedding_audit_touch(text)");
          await q.unsafe(
            "create function public.wedding_audit_touch(_a text, _b integer) returns void language sql as $$ select $$",
          );
        },
      ],
      [
        "function: an additional overload",
        "funktion road_hours(integer,integer,integer,integer) weicht ab",
        (q) =>
          q.unsafe(
            "create function public.road_hours(_a integer) returns integer language sql as $$ select 1 $$",
          ),
      ],
      [
        "function: other body",
        "funktion wedding_audit_touch(text) weicht ab",
        async (q) => {
          const d0 = await def(q, "public.wedding_audit_touch(text)");
          expect(d0.split("BEGIN").length).toBeGreaterThan(1);
          await q.unsafe(d0.replace("BEGIN", "BEGIN -- anders"));
        },
      ],
      [
        "function: SECURITY DEFINER removed",
        "funktion economy_world_check(uuid,bigint) weicht ab",
        (q) => q.unsafe("alter function public.economy_world_check(uuid, bigint) security invoker"),
      ],
      [
        "function: search_path changed",
        "funktion integrity_event(text,uuid,text,jsonb) weicht ab",
        (q) =>
          q.unsafe(
            "alter function public.integrity_event(text, uuid, text, jsonb) set search_path to public, pg_temp",
          ),
      ],
      [
        "function: volatility changed",
        "funktion road_hours(integer,integer,integer,integer) weicht ab",
        (q) =>
          q.unsafe("alter function public.road_hours(integer, integer, integer, integer) stable"),
      ],
      [
        "function: execute granted to anon",
        "funktion tax_receipts_book(uuid,jsonb,bigint) weicht ab",
        (q) =>
          q.unsafe(
            "grant execute on function public.tax_receipts_book(uuid, jsonb, bigint) to anon",
          ),
      ],
      [
        "function: execute revoked from service_role",
        "funktion wedding_settle_v2(uuid,jsonb,timestamp with time zone,bigint) weicht ab",
        (q) =>
          q.unsafe(
            "revoke execute on function public.wedding_settle_v2(uuid, jsonb, timestamptz, bigint) from service_role",
          ),
      ],
      [
        "trigger: on another table",
        "trigger first_roads_archive weicht ab",
        async (q) => {
          await q.unsafe("drop trigger first_roads_archive on public.first_roads");
          await q.unsafe(
            "create trigger first_roads_archive before delete on public.tax_receipts for each row execute function public.first_roads_archive()",
          );
        },
      ],
      [
        "trigger: a second one of the same name elsewhere",
        "trigger first_roads_archive weicht ab",
        (q) =>
          q.unsafe(
            "create trigger first_roads_archive before delete on public.tax_receipts for each row execute function public.first_roads_archive()",
          ),
      ],
      [
        "trigger: other function",
        "trigger tax_receipts_sync_guard weicht ab",
        async (q) => {
          const t = (
            await q`select pg_get_triggerdef(t.oid) d from pg_trigger t where t.tgname = 'tax_receipts_sync_guard' and t.tgrelid = 'public.tax_receipts'::regclass`
          )[0]!["d"] as string;
          expect(t).toContain("tax_receipts_sync_guard()");
          await q.unsafe("drop trigger tax_receipts_sync_guard on public.tax_receipts");
          await q.unsafe(t.replace("tax_receipts_sync_guard()", "road_archive_guard()"));
        },
      ],
      [
        "trigger: other events",
        "trigger first_roads_archive weicht ab",
        async (q) => {
          await q.unsafe("drop trigger first_roads_archive on public.first_roads");
          await q.unsafe(
            "create trigger first_roads_archive after update on public.first_roads for each row execute function public.first_roads_archive()",
          );
        },
      ],
      [
        "trigger: disabled",
        "trigger road_archive_guard weicht ab",
        (q) => q.unsafe("alter table public.road_archive disable trigger road_archive_guard"),
      ],
      [
        "table: additional column",
        "tabelle integrity_events weicht ab",
        (q) => q.unsafe("alter table public.integrity_events add column zusatz text"),
      ],
      [
        "table: column missing",
        "tabelle wedding_audit_retry weicht ab",
        async (q) => {
          const c = (
            await q`select a.attname n from pg_attribute a where a.attrelid = 'public.wedding_audit_retry'::regclass and a.attnum > 0 and not a.attisdropped
                          and not exists (select 1 from pg_constraint k where k.conrelid = a.attrelid and a.attnum = any (k.conkey)) order by a.attnum desc limit 1`
          )[0]!["n"] as string;
          await q.unsafe(`alter table public.wedding_audit_retry drop column ${c}`);
        },
      ],
      [
        "table: column type changed",
        "tabelle village_world_rev weicht ab",
        async (q) => {
          const c = (
            await q`select a.attname n from pg_attribute a where a.attrelid = 'public.village_world_rev'::regclass and a.atttypid = 'bigint'::regtype and a.attnum > 0 limit 1`
          )[0]!["n"] as string;
          await q.unsafe(`alter table public.village_world_rev alter column ${c} type numeric`);
        },
      ],
      [
        "table: NOT NULL dropped",
        "tabelle road_archive weicht ab",
        async (q) => {
          const c = (
            await q`select a.attname n from pg_attribute a where a.attrelid = 'public.road_archive'::regclass and a.attnotnull and a.attnum > 0
                          and not exists (select 1 from pg_constraint k where k.conrelid = a.attrelid and k.contype = 'p' and a.attnum = any (k.conkey)) limit 1`
          )[0]!["n"] as string;
          await q.unsafe(`alter table public.road_archive alter column ${c} drop not null`);
        },
      ],
      [
        "table: additional constraint",
        "tabelle wedding_audit_state weicht ab",
        (q) =>
          q.unsafe("alter table public.wedding_audit_state add constraint zusatz check (true)"),
      ],
      [
        "table: index missing or added",
        "tabelle road_archive weicht ab",
        async (q) => {
          const c = (
            await q`select a.attname n from pg_attribute a where a.attrelid = 'public.road_archive'::regclass and a.attnum > 0 and not a.attisdropped order by a.attnum limit 1`
          )[0]!["n"] as string;
          await q.unsafe(`create index zusatz_idx on public.road_archive (${c})`);
        },
      ],
      [
        "table: row level security switched",
        "tabelle economy_sync_state weicht ab",
        async (q) => {
          const on = (
            await q`select relrowsecurity r from pg_class where oid = 'public.economy_sync_state'::regclass`
          )[0]!["r"] as boolean;
          await q.unsafe(
            `alter table public.economy_sync_state ${on ? "disable" : "enable"} row level security`,
          );
        },
      ],
      [
        "table: write privilege granted",
        "tabelle road_archive weicht ab",
        (q) => q.unsafe("grant insert on public.road_archive to authenticated"),
      ],
      // ---- complete trigger definitions: everything else (table, function, tgtype, tgenabled) stays as it is ----
      [
        "trigger: WHEN condition added (row trigger, delete or update)",
        "trigger road_archive_guard weicht ab",
        (q) =>
          retrigger(q, "road_archive_guard", "road_archive", (t) =>
            t.replace(
              "FOR EACH ROW EXECUTE",
              "FOR EACH ROW WHEN ((pg_trigger_depth() < 1)) EXECUTE",
            ),
          ),
      ],
      [
        "trigger: WHEN condition added (row trigger, insert or update)",
        "trigger tax_receipts_sync_guard weicht ab",
        (q) =>
          retrigger(q, "tax_receipts_sync_guard", "tax_receipts", (t) =>
            t.replace(
              "FOR EACH ROW EXECUTE",
              "FOR EACH ROW WHEN ((new.seed_id IS NOT NULL)) EXECUTE",
            ),
          ),
      ],
      [
        "trigger: WHEN condition added (statement trigger)",
        "trigger first_roads_archive weicht ab",
        (q) =>
          retrigger(q, "first_roads_archive", "first_roads", (t) =>
            t.replace(
              "FOR EACH STATEMENT EXECUTE",
              "FOR EACH STATEMENT WHEN ((pg_trigger_depth() < 1)) EXECUTE",
            ),
          ),
      ],
      [
        "trigger: WHEN condition changed (same shape, other condition)",
        "trigger road_archive_guard weicht ab",
        async (q) => {
          // the expected trigger has no WHEN; two different conditions must both deviate, and from each other
          await retrigger(q, "road_archive_guard", "road_archive", (t) =>
            t.replace(
              "FOR EACH ROW EXECUTE",
              "FOR EACH ROW WHEN ((pg_trigger_depth() < 1)) EXECUTE",
            ),
          );
          const one = await triggerState(q, "road_archive_guard");
          await retrigger(q, "road_archive_guard", "road_archive", (t) =>
            t.replace("pg_trigger_depth() < 1", "pg_trigger_depth() < 2"),
          );
          expect(await triggerState(q, "road_archive_guard")).not.toBe(one);
        },
      ],
      [
        "trigger: an argument",
        "trigger road_archive_guard weicht ab",
        (q) =>
          retrigger(q, "road_archive_guard", "road_archive", (t) =>
            t.replace("road_archive_guard()", "road_archive_guard('zusatz')"),
          ),
      ],
      [
        "trigger: two arguments",
        "trigger tax_receipts_sync_guard weicht ab",
        (q) =>
          retrigger(q, "tax_receipts_sync_guard", "tax_receipts", (t) =>
            t.replace("tax_receipts_sync_guard()", "tax_receipts_sync_guard('a', 'b')"),
          ),
      ],
      [
        "trigger: UPDATE restricted to a column list",
        "trigger tax_receipts_sync_guard weicht ab",
        (q) =>
          retrigger(q, "tax_receipts_sync_guard", "tax_receipts", (t) =>
            t.replace("INSERT OR UPDATE ON", "INSERT OR UPDATE OF seed_id ON"),
          ),
      ],
      [
        "trigger: transition table under another name",
        "trigger first_roads_archive weicht ab",
        (q) =>
          retrigger(q, "first_roads_archive", "first_roads", (t) =>
            t.replace("OLD TABLE AS gone", "OLD TABLE AS weg"),
          ),
      ],
      // ---- complete definitions: CHECK expressions, defaults, foreign keys, indexes, policies ----
      [
        "check: road_archive_interval with another condition",
        "tabelle road_archive weicht ab",
        async (q) => {
          await q.unsafe("alter table public.road_archive drop constraint road_archive_interval");
          await q.unsafe(
            "alter table public.road_archive add constraint road_archive_interval check (done_at <= ended_at)",
          );
        },
      ],
      [
        "check: integrity_events_kind_check allows one more kind",
        "tabelle integrity_events weicht ab",
        async (q) => {
          await q.unsafe(
            "alter table public.integrity_events drop constraint integrity_events_kind_check",
          );
          await q.unsafe(
            "alter table public.integrity_events add constraint integrity_events_kind_check check (kind in ('wedding_divergence', 'wedding_sql_divergence', 'quarantine_write_failed', 'audit_error', 'world_stale', 'sonstiges'))",
          );
        },
      ],
      [
        "check: village_world_rev_rev_check loosened",
        "tabelle village_world_rev weicht ab",
        async (q) => {
          await q.unsafe(
            "alter table public.village_world_rev drop constraint village_world_rev_rev_check",
          );
          await q.unsafe(
            "alter table public.village_world_rev add constraint village_world_rev_rev_check check (rev >= 0)",
          );
        },
      ],
      [
        "check: economy_sync_state_singleton_check without effect",
        "tabelle economy_sync_state weicht ab",
        async (q) => {
          await q.unsafe(
            "alter table public.economy_sync_state drop constraint economy_sync_state_singleton_check",
          );
          await q.unsafe(
            "alter table public.economy_sync_state add constraint economy_sync_state_singleton_check check (singleton or not singleton)",
          );
        },
      ],
      [
        "check: wedding_audit_retry_attempts_check not validated",
        "tabelle wedding_audit_retry weicht ab",
        async (q) => {
          await q.unsafe(
            "alter table public.wedding_audit_retry drop constraint wedding_audit_retry_attempts_check",
          );
          await q.unsafe(
            "alter table public.wedding_audit_retry add constraint wedding_audit_retry_attempts_check check (attempts > 0) not valid",
          );
        },
      ],
      [
        "foreign key: other delete rule",
        "tabelle road_archive weicht ab",
        async (q) => {
          await q.unsafe(
            "alter table public.road_archive drop constraint road_archive_seed_id_fkey",
          );
          await q.unsafe(
            "alter table public.road_archive add constraint road_archive_seed_id_fkey foreign key (seed_id) references public.seeds(id) on delete restrict",
          );
        },
      ],
      [
        "default: other value (integrity_events.seen)",
        "tabelle integrity_events weicht ab",
        (q) => q.unsafe("alter table public.integrity_events alter column seen set default 2"),
      ],
      [
        "default: other expression (wedding_audit_state.updated_at)",
        "tabelle wedding_audit_state weicht ab",
        (q) =>
          q.unsafe(
            "alter table public.wedding_audit_state alter column updated_at set default clock_timestamp()",
          ),
      ],
      [
        "default: dropped (village_world_rev.changed_at)",
        "tabelle village_world_rev weicht ab",
        (q) =>
          q.unsafe("alter table public.village_world_rev alter column changed_at drop default"),
      ],
      [
        "default: added where none is expected (road_archive.done_at)",
        "tabelle road_archive weicht ab",
        (q) => q.unsafe("alter table public.road_archive alter column done_at set default now()"),
      ],
      [
        "default: other value (economy_sync_state.singleton)",
        "tabelle economy_sync_state weicht ab",
        (q) =>
          q.unsafe(
            "alter table public.economy_sync_state alter column singleton set default false",
          ),
      ],
      [
        "index: other expression",
        "tabelle integrity_events weicht ab",
        async (q) => {
          await q.unsafe("drop index public.integrity_events_once");
          await q.unsafe(
            "create unique index integrity_events_once on public.integrity_events (kind, seed_id, fingerprint)",
          );
        },
      ],
      [
        "index: predicate added",
        "tabelle road_archive weicht ab",
        async (q) => {
          await q.unsafe("drop index public.road_archive_seed_idx");
          await q.unsafe(
            "create index road_archive_seed_idx on public.road_archive (seed_id) where ended_at > done_at",
          );
        },
      ],
      [
        "policy: other USING expression",
        "tabelle integrity_events weicht ab",
        (q) =>
          q.unsafe(
            'alter policy "Admins read integrity events" on public.integrity_events using (true)',
          ),
      ],
      [
        "policy: other role",
        "tabelle integrity_events weicht ab",
        (q) =>
          q.unsafe(
            'alter policy "Admins read integrity events" on public.integrity_events to public',
          ),
      ],
      [
        "policy: an additional one with WITH CHECK",
        "tabelle wedding_audit_state weicht ab",
        (q) =>
          q.unsafe(
            "create policy zusatz on public.wedding_audit_state for insert to authenticated with check (true)",
          ),
      ],
      [
        "admission: one MORE reason allowed, sql_divergent still present",
        "zulassung wedding_quarantine_reason_check nicht in der Fassung von 0189",
        async (q) => {
          await q.unsafe(
            "alter table public.wedding_quarantine drop constraint wedding_quarantine_reason_check",
          );
          await q.unsafe(
            "alter table public.wedding_quarantine add constraint wedding_quarantine_reason_check check (reason in ('legacy_divergent', 'unanchored', 'chain_break', 'verify_failed', 'sql_divergent', 'sonstiges'))",
          );
        },
      ],
      [
        "admission: a reason missing, sql_divergent still present",
        "zulassung wedding_quarantine_reason_check nicht in der Fassung von 0189",
        async (q) => {
          await q.unsafe(
            "alter table public.wedding_quarantine drop constraint wedding_quarantine_reason_check",
          );
          await q.unsafe(
            "alter table public.wedding_quarantine add constraint wedding_quarantine_reason_check check (reason in ('legacy_divergent', 'unanchored', 'chain_break', 'sql_divergent'))",
          );
        },
      ],
      [
        "admission: condition under another name",
        "zulassung wedding_quarantine_reason_check fehlt",
        (q) =>
          q.unsafe(
            "alter table public.wedding_quarantine rename constraint wedding_quarantine_reason_check to grund_check",
          ),
      ],
      [
        "conversion: road_done back in its former implementation",
        "umstellung road_done(uuid,uuid) nicht in der Fassung von 0189",
        async (q, old) => q.unsafe(await def(old, "public.road_done(uuid,uuid)")),
      ],
      [
        "conversion: village_civic_wealth with another implementation",
        "umstellung village_civic_wealth(uuid,timestamp with time zone) nicht in der Fassung von 0189",
        async (q) => {
          const d0 = await def(q, "public.village_civic_wealth(uuid,timestamptz)");
          await q.unsafe(d0.replace("BEGIN", "BEGIN -- anders"));
        },
      ],
      [
        "conversion: the gate removed from wedding_settle",
        "umstellung wedding_settle(uuid,jsonb,timestamp with time zone) nicht in der Fassung von 0189",
        async (q, old) => q.unsafe(await def(old, "public.wedding_settle(uuid,jsonb,timestamptz)")),
      ],
      [
        "admission: quarantine reason sql_divergent not allowed",
        "zulassung wedding_quarantine_reason_check nicht in der Fassung von 0189",
        async (q) => {
          const k = (
            await q`select k.conname n, pg_get_constraintdef(k.oid) d from pg_constraint k where k.conrelid = 'public.wedding_quarantine'::regclass and k.contype = 'c' and pg_get_constraintdef(k.oid) like '%sql_divergent%'`
          )[0]!;
          const d1 = String(k["d"]).replace(
            /,\s*'sql_divergent'::text|'sql_divergent'::text,\s*/,
            "",
          );
          expect(d1).not.toContain("sql_divergent");
          await q.unsafe(
            `alter table public.wedding_quarantine drop constraint "${String(k["n"])}"`,
          );
          await q.unsafe(
            `alter table public.wedding_quarantine add constraint "${String(k["n"])}" ${d1}`,
          );
        },
      ],
    ];
  it("W5 0189 counts as applied only when all 32 places exist IN THE EXPECTED VERSION: every deviating function, trigger, table or conversion is named and refused; nothing is executed, nothing becomes registrable; 05_zustand.sql judges by the same criteria", async () => {
    const old = await fresh("w5old"); // the state before 0188 and 0189
    try {
      for (const [i, [label, place, mutate]] of MUTATIONS.entries()) {
        const sql = await fresh(`w5_${i}`);
        try {
          expect(await run(sql, folder()), label).toBe("ok");
          expect((await verdict(sql)).slice(0, 3), label).toEqual([
            "eingespielt",
            "eingespielt",
            32,
          ]);
          await forget(sql); // as if the registration had never happened: the migrator tries both again
          await mutate(sql, old);
          const cat = await catalog(sql);
          const direct = await err(sql.unsafe(migration(T189)));
          expect(direct, label).toMatch(
            /0189: TEILZUSTAND ODER ABWEICHUNG – 31 von 32 Stellen in der erwarteten Fassung/,
          );
          expect(direct, label).toContain(place);
          expect(await run(sql, folder()), `${label}, migrator`).toMatch(
            /0189: TEILZUSTAND ODER ABWEICHUNG/,
          );
          expect([await catalog(sql), await registered(sql)], label).toEqual([cat, 0]);
          const z = (await script(sql, "0189/05_zustand.sql"))["zustand_2"]![0]!;
          expect(String(z["migration_0189"]), label).toMatch(
            /^TEILZUSTAND: registriert=false, 31 von 32/,
          );
          expect(String(z["befund"]), label).toContain(place);
        } finally {
          await sql.end();
          await dropDatabase(BASE!, `atomar_w5_${i}_${process.pid}`);
        }
      }
    } finally {
      await old.end();
    }
  }, 600000);
  it("W6 a leftover of a broken run that looks right is not built upon either: one place in the expected version, 31 missing", async () => {
    const sql = await fresh("w6"),
      done = await fresh("w6done");
    try {
      expect(await run(done, folder())).toBe("ok");
      expect(await err(sql.unsafe(migration(T188)))).toBe("ok");
      await sql.unsafe(await def(done, "public.road_hours(integer,integer,integer,integer)"));
      await sql.unsafe(
        "revoke all on function public.road_hours(integer, integer, integer, integer) from public, anon, authenticated, service_role",
      );
      const cat = await catalog(sql);
      expect(await err(sql.unsafe(migration(T189)))).toMatch(
        /0189: TEILZUSTAND ODER ABWEICHUNG – 1 von 32 Stellen in der erwarteten Fassung, 31 fehlen, 0 weichen ab/,
      );
      expect(await catalog(sql)).toBe(cat);
    } finally {
      await sql.end();
      await done.end();
    }
  });
  it("F3 the state check of 0189 is word for word the same query in the migration file and (twice) in docs/sql/0189/05_zustand.sql; both name the six check prices", () => {
    const m = migration(T189),
      tag = "$samenland_0189_pruef$",
      query = m.slice(m.indexOf(tag) + tag.length, m.lastIndexOf(tag)).trim(),
      z = readFileSync(
        join(__dirname, "..", "..", "docs", "sql", "0189", "05_zustand.sql"),
        "utf8",
      );
    expect(m.split(tag).length).toBe(3);
    expect(query.startsWith("WITH soll(art, stelle, soll) AS (VALUES")).toBe(true);
    expect(
      (query.match(/^ {2}\('(tabelle|funktion|trigger|umstellung|zulassung)', /gm) ?? []).length,
    ).toBe(32);
    expect(z.split(query).length).toBe(3);
    expect(m.split("EXECUTE pruef INTO").length).toBe(3); // before and after the embedded migration
    // the definitions are printed with an empty search_path in both places; the migration restores the former one each time
    expect(
      m.split(
        "  suchpfad := current_setting('search_path');\n  PERFORM set_config('search_path', '', true);\n  EXECUTE pruef INTO passt, fehlt, weicht_ab, erwartet, befund;\n  PERFORM set_config('search_path', suchpfad, true);\n",
      ).length,
    ).toBe(3);
    expect(z.split("SET LOCAL search_path = '';").length).toBe(2);
    expect(z.indexOf("SET LOCAL search_path = '';")).toBeLessThan(z.indexOf("WITH pruef AS ("));
    // triggers: the complete definition and the catalog fields behind it
    for (const part of [
      "pg_get_triggerdef(t.oid)",
      "t.tgnargs",
      "encode(t.tgargs, 'hex')",
      "t.tgattr::text",
      "t.tgqual IS NOT NULL",
      "t.tgconstraint <> 0",
      "t.tgdeferrable",
      "t.tginitdeferred",
      "t.tgoldtable",
      "t.tgnewtable",
      "t.tgparentid <> 0",
      "t.tgtype",
      "t.tgenabled",
    ]) {
      expect(query, part).toContain(part);
      expect(z.split(part).length, part).toBe(3);
    }
    expect(
      (
        query.match(
          /^ {2}\('trigger', '[a-z_]+', '[a-z_]+\|t\|\d+\|O\|CREATE TRIGGER [^']+ EXECUTE FUNCTION public\.[a-z_]+\(\)\|0\|\|\|f\|f\|f\|f\|[a-z-]+\|-\|f'\)/gm,
        ) ?? []
      ).length,
    ).toBe(3);
    for (const part of [
      "pg_get_expr(d.adbin, d.adrelid)",
      "pg_get_constraintdef(k.oid)",
      "pg_get_indexdef(i.indexrelid)",
      "pg_get_expr(pl.polqual, pl.polrelid)",
      "pg_get_expr(pl.polwithcheck, pl.polrelid)",
    ])
      expect(query, part).toContain(part);
    expect(query).toContain(
      "('zulassung', 'wedding_quarantine_reason_check', 'CHECK ((reason = ANY (ARRAY[''legacy_divergent''::text, ''unanchored''::text, ''chain_break''::text, ''verify_failed''::text, ''sql_divergent''::text])))')",
    );
    const prices =
      "ARRAY[public.move_price('steingrube'), public.move_price('herbs'), public.move_price('backhaus'), public.move_price('school'), public.move_price('belfry1'), public.move_price('rank2')]";
    expect(migration(T188).split(prices).length).toBe(3);
    expect(m.split(prices).length).toBe(2);
    expect(z.split(prices).length).toBe(3);
    for (const text of [migration(T188), m, z])
      expect(text).toContain("ARRAY[50, 20, 50, 100, 150, NULL]::integer[]");
    expect(z).toContain(sha(migration(T188)));
    expect(z).toContain(sha(m));
  });
});
