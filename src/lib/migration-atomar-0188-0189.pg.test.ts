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
  T189 = "0189_strassenarchiv_wirtschaftsintegritaet";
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
  });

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
  it("F2 journal: entries, order and timestamps are untouched; the registry hash is the hash of the new file", () => {
    const j = journal();
    expect(j.length).toBe(190);
    expect(j.slice(-3).map((e) => [e.idx, e.tag, e.when])).toEqual([
      [187, T187, 1796305613758],
      [188, T188, 1796380701635],
      [189, T189, 1796405371232],
    ]);
    expect(sha(migration(T188))).not.toBe(FORMER[T188]);
    expect(sha(migration(T189))).not.toBe(FORMER[T189]);
  });

  // ====================================================== D der reguläre Weg (Drizzle) ======================================================
  it("D1 the installed migrator applies 0188 and 0189 and registers both with the new hashes; the schema equals the former files applied in one transaction", async () => {
    const sql = await fresh("d1"),
      ref = await fresh("d1ref");
    try {
      const before = await registry(sql);
      expect(await run(sql, folder())).toBe("ok");
      expect(await registry(sql)).toEqual([
        ...before,
        `${sha(migration(T188))}/${whenOf(T188)}`,
        `${sha(migration(T189))}/${whenOf(T189)}`,
      ]);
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
  const verdict = async (sql: postgres.Sql) => {
    const r = await script(sql, "0189/05_zustand.sql");
    expect(r["zustand_1"]![0]!["migration_0189"]).toBe(r["zustand_2"]![0]!["migration_0189"]);
    const z = r["zustand_2"]![0]!;
    return [
      String(z["migration_0188"]).split(" ")[0],
      String(z["migration_0189"]).split(" ")[0],
      Number(z["objekte_vorhanden"]),
      Number(r["laeuft"]![0]!["laeuft_noch"]),
    ];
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
      expect(notices.join(" ")).toMatch(/0189: bereits vollständig eingespielt \(32 von 32\)/);
      expect(await catalog(sql)).toBe(c2);
    } finally {
      await sql.end();
    }
  });
  it("W2 order: 0189 without 0188 is refused and changes nothing", async () => {
    const sql = await fresh("w2");
    try {
      const cat = await catalog(sql);
      expect(await err(sql.unsafe(migration(T189)))).toMatch(/0189: Migration 0188 fehlt/);
      expect(await catalog(sql)).toBe(cat);
    } finally {
      await sql.end();
    }
  });
  it("W3 partial states: one missing or one leftover place of 0189 is refused, never repaired, never built upon", async () => {
    const sql = await fresh("w3");
    try {
      expect(await err(sql.unsafe(migration(T188)))).toBe("ok");
      // 1 of 32: a leftover table (as a statement-by-statement run without transaction could have left it)
      await sql.unsafe("create table public.road_archive (id bigint)");
      let cat = await catalog(sql);
      expect(await err(sql.unsafe(migration(T189)))).toMatch(/0189: TEILZUSTAND – 1 von 32/);
      expect(await catalog(sql)).toBe(cat);
      await sql.unsafe("drop table public.road_archive");
      // 31 of 32: everything but one function
      expect(await err(sql.unsafe(migration(T189)))).toBe("ok");
      await sql.unsafe("drop function public.wedding_audit_touch(text)");
      cat = await catalog(sql);
      expect(await err(sql.unsafe(migration(T189)))).toMatch(/0189: TEILZUSTAND – 31 von 32/);
      expect(await catalog(sql)).toBe(cat);
      // 0188: an unexpected price is refused by the embedded pre-check
      const w = await fresh("w3b");
      try {
        const def = (
          await w`select pg_get_functiondef('public.move_price(text)'::regprocedure) d`
        )[0]!["d"] as string;
        await w.unsafe(
          def.replace("ELSE NULL END", "WHEN _item = 'steingrube' THEN 70 ELSE NULL END"),
        );
        const c = await catalog(w);
        expect(await err(w.unsafe(migration(T188)))).toMatch(
          /0188: move_price\(steingrube\) steht unerwartet auf 70/,
        );
        expect(await catalog(w)).toBe(c);
      } finally {
        await w.end();
      }
    } finally {
      await sql.end();
    }
  });
});
