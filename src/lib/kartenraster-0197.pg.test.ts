// Migration 0197 (Kartenraster 1024) against a throw-away PostgreSQL with the complete schema.
// BUILD_MAIL_TEST_PG=postgres://… ; own databases. Never point this at a shared or production database.
//
// The map is MAP = 1024 tiles wide (src/game/world.ts). Migrations 0000/0001 bound seeds.x/y and plantings.x/y to
// 0 … 511; production has carried 0 … 1023 since the map grew (outside the journal). 0197 brings every database to the
// production state and changes nothing where that state already holds.
//   F   form and journal
//   N   a new database: the four constraints are replaced, the bounds are MAP − 1 inside and MAP outside
//   P   the production state: nothing changes — same catalog rows (oid, xmin), no lock on the tables, rows untouched
//   Z   a second run changes nothing
//   G   a mixed state: only the old constraints are replaced
//   U   an unknown definition: abort before ANY change (ten deviations)
//   R   nothing else moves: rights, policies, triggers, functions, every other constraint, the integrity check
//   S   the read-only state script docs/sql/0197/01_zustand.sql
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MAP } from "@/game/world";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: 0197 DB tests must run");
const d = BASE ? describe : describe.skip;

const TAG = "0197_kartenraster_1024",
  PREV = "0196_apply_0195_wirtschaft_eingangswaechter";
const FOUR = [
  ["seeds", "x"],
  ["seeds", "y"],
  ["plantings", "x"],
  ["plantings", "y"],
] as const;
const cname = (t: string, c: string) => `${t}_${c}_check`;
const OLD = (c: string) => `CHECK (((${c} >= 0) AND (${c} <= 511)))`;
const NEW = (c: string) => `CHECK (((${c} >= 0) AND (${c} < 1024)))`;
const err = (p: PromiseLike<unknown>) =>
  Promise.resolve(p).then(
    () => "ok",
    (e: Error) => e.message,
  );
type Sql = postgres.Sql;

d("0197 Kartenraster 1024 (vollständiges Schema, echtes PostgreSQL)", () => {
  const stamp = `${process.pid}_${Date.now()}`,
    TEMPLATE = `kr_tpl_${stamp}`;
  const dbs: string[] = [TEMPLATE],
    open: Sql[] = [];
  const urlOf = (name: string) => {
    const u = new globalThis.URL(BASE!);
    u.pathname = `/${name}`;
    return u.toString();
  };
  const connect = (name: string, notices?: string[]) => {
    const s = postgres(urlOf(name), {
      max: 1,
      onnotice: (n) => notices?.push(String(n["message"])),
      connection: { TimeZone: "UTC" },
    });
    open.push(s);
    return s;
  };
  /** A copy of the schema as it is before 0197 (journal up to the companion of 0195). */
  const before = async (label: string, notices?: string[]) => {
    const name = `kr_${label}_${stamp}`;
    dbs.push(name);
    const admin = postgres(BASE!, { max: 1, onnotice: () => {} });
    try {
      await admin.unsafe(`create database ${name} template ${TEMPLATE}`);
    } finally {
      await admin.end();
    }
    return { sql: connect(name, notices), name };
  };
  beforeAll(async () => {
    await buildFullSchema(BASE!, TEMPLATE, PREV);
  }, 600_000);
  afterAll(async () => {
    for (const s of open) await s.end({ timeout: 5 }).catch(() => {});
    if (BASE) for (const name of dbs) await dropDatabase(BASE, name);
  });

  const run = (sql: Sql) => sql.unsafe(migration(TAG));
  /** The four constraints as the catalog holds them: the row identity (oid, xmin) shows whether one was created anew. */
  const four = async (sql: Sql) =>
    Object.fromEntries(
      (
        await sql.unsafe(`select c.conname n, c.oid::text oid, c.xmin::text xmin, pg_get_constraintdef(c.oid) def, c.convalidated ok
    from pg_constraint c where c.conrelid in ('public.seeds'::regclass, 'public.plantings'::regclass) and c.conname ~ '^(seeds|plantings)_[xy]_check$' order by 1`)
      ).map((r) => [
        r["n"] as string,
        `${r["oid"]}/${r["xmin"]} ${r["def"]}${r["ok"] ? "" : " NOT VALID"}`,
      ]),
    );
  const defs = async (sql: Sql) =>
    Object.fromEntries(
      Object.entries(await four(sql)).map(([n, v]) => [n, v.replace(/^\S+ /, "")]),
    );
  const allOld = Object.fromEntries(FOUR.map(([t, c]) => [cname(t, c), OLD(c)])),
    allNew = Object.fromEntries(FOUR.map(([t, c]) => [cname(t, c), NEW(c)]));
  /** Production carries the target definitions, created by hand: the same statement shape, outside the journal. */
  const likeProduction = async (sql: Sql, only: readonly (readonly [string, string])[] = FOUR) => {
    for (const [t, c] of only)
      await sql.unsafe(
        `alter table public.${t} drop constraint ${cname(t, c)}, add constraint ${cname(t, c)} check (${c} >= 0 and ${c} < 1024)`,
      );
  };
  let vn = 0;
  const uuid = (n: number, p: string) =>
    `${p.repeat(8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;
  /** A village and a planting at (x, y), written past the business guards (place, rank, distance): only the CHECK constraints count here. */
  const place = (sql: Sql, x: number, y: number) =>
    err(
      sql.begin(async (tx) => {
        const n = ++vn,
          id = uuid(n, "a"),
          user = uuid(n, "b");
        await tx`set local session_replication_role = replica`;
        await tx`insert into auth.users (id, email) values (${user}, ${"k" + n + "@test"})`;
        await tx`insert into public.seeds (id, name, owner, x, y, hue, user_id, realm) values (${id}, ${"Dorf" + n}, ${"S" + n}, ${x}, ${y}, 10, ${user}, 'europe')`;
        await tx`insert into public.plantings (seed_id, kind, x, y) values (${id}, 'tree', ${x}, ${y})`;
      }),
    );
  const rowsHash = async (sql: Sql) =>
    (
      await sql.unsafe(`select md5(coalesce((select string_agg(s::text, '|' order by s.id) from public.seeds s), '') || '#' ||
    coalesce((select string_agg(p::text, '|' order by p.id) from public.plantings p), '')) h, (select count(*)::int from public.seeds) s, (select count(*)::int from public.plantings) p`)
    )[0]!;
  /** Everything of the schema except the four constraints themselves: rights, policies, triggers, functions, constraints, indexes, columns. */
  const catalog = async (sql: Sql) =>
    (
      await sql.unsafe(`select md5(string_agg(z, E'\\n' order by z)) h, count(*)::int n from (
      select 'acl ' || c.oid::regclass::text || ' ' || coalesce(c.relacl::text, '-') || ' rls=' || c.relrowsecurity || '/' || c.relforcerowsecurity || ' owner=' || c.relowner::regrole::text z
        from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'S', 'f')
      union all select 'col ' || a.attrelid::regclass::text || '.' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' nn=' || a.attnotnull || ' acl=' || coalesce(a.attacl::text, '-')
        from pg_attribute a join pg_class c on c.oid = a.attrelid where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and a.attnum > 0 and not a.attisdropped
      union all select 'pol ' || p.polrelid::regclass::text || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') from pg_policy p
      union all select 'trg ' || t.tgrelid::regclass::text || ' ' || t.tgname || ' ' || t.tgenabled::text || ' ' || pg_get_triggerdef(t.oid) from pg_trigger t join pg_class c on c.oid = t.tgrelid where not t.tgisinternal and c.relnamespace = 'public'::regnamespace
      union all select 'fn ' || p.oid::regprocedure::text || ' ' || md5(pg_get_functiondef(p.oid)) || ' ' || coalesce(p.proacl::text, '-') || ' ' || p.proowner::regrole::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind in ('f', 'p')
      union all select 'con ' || k.conrelid::regclass::text || ' ' || k.conname || ' ' || k.oid || ' ' || pg_get_constraintdef(k.oid) || ' ' || k.convalidated from pg_constraint k
        where k.connamespace = 'public'::regnamespace and k.conrelid <> 0 and k.conname !~ '^(seeds|plantings)_[xy]_check$'
      union all select 'idx ' || i.indexrelid::regclass::text || ' ' || pg_get_indexdef(i.indexrelid) from pg_index i join pg_class c on c.oid = i.indrelid where c.relnamespace = 'public'::regnamespace
      union all select 'nsp ' || n.nspname || ' ' || coalesce(n.nspacl::text, '-') from pg_namespace n where n.nspname = 'public') q`)
    )[0]!;
  /** The four definitions exactly as production carries them (schema check of 2026-12-06, confirmed by Stephan) — written out, not built. */
  const PRODUCTION: Record<string, string> = {
    seeds_x_check: "CHECK (((x >= 0) AND (x < 1024)))",
    seeds_y_check: "CHECK (((y >= 0) AND (y < 1024)))",
    plantings_x_check: "CHECK (((x >= 0) AND (x < 1024)))",
    plantings_y_check: "CHECK (((y >= 0) AND (y < 1024)))",
  };
  /** Every row of every table of the game, and every sequence position: one checksum per table. */
  const allData = async (sql: Sql) => {
    const tables = (
      await sql.unsafe(
        "select c.relname t from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') order by 1",
      )
    ).map((r) => r["t"] as string);
    const out: Record<string, string> = {};
    for (const tab of tables) {
      const r = (
        await sql.unsafe(
          `select count(*)::int n, md5(coalesce(string_agg(x::text, '|' order by x::text), '')) h from public."${tab}" x`,
        )
      )[0]!;
      out[tab] = `${r["n"]}:${r["h"]}`;
    }
    out["(sequences)"] = String(
      (
        await sql.unsafe(
          "select coalesce(string_agg(sequencename || '=' || coalesce(last_value::text, '-'), ',' order by sequencename), '') s from pg_sequences where schemaname = 'public'",
        )
      )[0]!["s"],
    );
    return out;
  };
  /** Every privilege: of each relation, column, function and of the schema, each default privilege, and each policy with its roles and conditions. */
  const rights = async (sql: Sql) =>
    (
      await sql.unsafe(`select string_agg(z, E'\\n' order by z) a from (
        select 'rel ' || c.oid::regclass::text || ' ' || coalesce(c.relacl::text, '-') || ' owner=' || c.relowner::regrole::text || ' rls=' || c.relrowsecurity || '/' || c.relforcerowsecurity z from pg_class c where c.relnamespace = 'public'::regnamespace
        union all select 'col ' || a.attrelid::regclass::text || '.' || a.attname || ' ' || a.attacl::text from pg_attribute a join pg_class c on c.oid = a.attrelid where c.relnamespace = 'public'::regnamespace and a.attacl is not null
        union all select 'fn ' || p.oid::regprocedure::text || ' ' || coalesce(p.proacl::text, '-') || ' owner=' || p.proowner::regrole::text || ' definer=' || p.prosecdef from pg_proc p where p.pronamespace = 'public'::regnamespace
        union all select 'schema ' || coalesce(n.nspacl::text, '-') from pg_namespace n where n.nspname = 'public'
        union all select 'default ' || d.defaclrole::regrole::text || ' ' || d.defaclobjtype::text || ' ' || d.defaclacl::text from pg_default_acl d
        union all select 'policy ' || p.polrelid::regclass::text || ' ' || p.polname || ' ' || p.polcmd::text || ' ' || p.polroles::text || ' ' || coalesce(pg_get_expr(p.polqual, p.polrelid), '-') || ' ' || coalesce(pg_get_expr(p.polwithcheck, p.polrelid), '-') from pg_policy p) q`)
    )[0]!["a"] as string;
  const integrity = async (sql: Sql) =>
    (
      await sql.unsafe(
        "select count(*)::int n, coalesce(sum(fehler), 0)::int f from public.economy_integrity_check()",
      )
    )[0]!;

  // ================================================== F form ==================================================
  it("F form and journal: the last entry, later than every earlier one; one DO block, no statement breakpoint, nothing but the four constraints", () => {
    const j = JSON.parse(
      readFileSync(
        join(__dirname, "..", "..", "drizzle", "migrations", "meta", "_journal.json"),
        "utf8",
      ),
    ) as { entries: { idx: number; when: number; tag: string }[] };
    const tags = journalTags(),
      i = tags.indexOf(TAG);
    expect([i > 0, tags[i - 1]]).toEqual([true, PREV]);
    expect(j.entries[i]!.idx).toBe(197);
    // strictly after the last value of the journal before it (0196, the companion of 0195) — drizzle skips a migration that is not later
    expect([j.entries[i - 1]!.when, j.entries[i]!.when > 1796573867629]).toEqual([
      1796573867629,
      true,
    ]);
    // the snapshot continues the chain of the companion's snapshot
    const snap = (tag: string) =>
      JSON.parse(
        readFileSync(
          join(
            __dirname,
            "..",
            "..",
            "drizzle",
            "migrations",
            "meta",
            `${tag.slice(0, 4)}_snapshot.json`,
          ),
          "utf8",
        ),
      ) as { id: string; prevId: string };
    expect(snap(TAG).prevId).toBe(snap(PREV).id);
    // the target of the migration is, letter for letter, what production carries
    expect(allNew).toEqual(PRODUCTION);
    expect(j.entries[i]!.when).toBeGreaterThan(
      Math.max(...j.entries.slice(0, i).map((e) => e.when)),
    );
    const text = migration(TAG),
      code = text
        .split("\n")
        .filter((l) => !l.trimStart().startsWith("--"))
        .join("\n");
    expect(text).not.toContain("statement-breakpoint");
    expect((code.match(/\bDO \$do\$/g) ?? []).length).toBe(1);
    expect(code.replace(/\$do\$[\s\S]*\$do\$;/, "").trim()).toBe("DO"); // nothing outside the one block
    // inside: the only statement that changes anything is the ALTER TABLE of one of the four constraints
    expect(
      code.match(
        /\b(GRANT|REVOKE|INSERT|UPDATE|DELETE|TRUNCATE|CREATE|DROP TABLE|DISABLE|ENABLE|OWNER TO|SECURITY)\b/g,
      ) ?? [],
    ).toEqual([]);
    expect((code.match(/ALTER TABLE/g) ?? []).length).toBe(1);
    for (const [, c] of FOUR) {
      expect(text).toContain(NEW(c));
    }
    // the bound of the database is the map of the game
    expect([MAP, NEW("x")]).toEqual([1024, `CHECK (((x >= 0) AND (x < ${MAP})))`]);
  });

  // ================================================== N a new database ==================================================
  it("N1 a new database: before 0197 the bounds are 0 … 511; 0197 replaces all four; afterwards MAP − 1 is inside and MAP, −1 are outside — for both tables and both columns", async () => {
    const notices: string[] = [],
      { sql } = await before("n1", notices);
    expect(await defs(sql)).toEqual(allOld);
    expect(await place(sql, 511, 511)).toBe("ok");
    expect(await place(sql, 512, 100)).toMatch(/violates check constraint "seeds_x_check"/);
    expect(await place(sql, 100, 512)).toMatch(/violates check constraint "seeds_y_check"/);
    const rows = await rowsHash(sql),
      cat = await catalog(sql),
      id0 = await four(sql);
    await run(sql);
    expect(notices.filter((n) => n.startsWith("0197"))).toEqual([
      "0197: 4 Constraint(s) ersetzt, 0 bereits im Zielzustand",
    ]);
    expect(await defs(sql)).toEqual(allNew);
    for (const n of Object.keys(id0)) expect((await four(sql))[n], n).not.toBe(id0[n]); // really created anew
    expect(await rowsHash(sql)).toEqual(rows); // no row touched
    expect(await catalog(sql)).toEqual(cat); // nothing else of the schema
    expect(await place(sql, MAP - 1, MAP - 1)).toBe("ok");
    expect(await place(sql, 0, 0)).toBe("ok");
    expect(await place(sql, 512, 777)).toBe("ok");
    expect(await place(sql, MAP, 5)).toMatch(/violates check constraint "seeds_x_check"/);
    expect(await place(sql, 5, MAP)).toMatch(/violates check constraint "seeds_y_check"/);
    expect(await place(sql, -1, 5)).toMatch(/violates check constraint "seeds_x_check"/);
    expect(await place(sql, 5, -1)).toMatch(/violates check constraint "seeds_y_check"/);
    // plantings on their own (the village inside, the planting outside)
    const plant = (x: number, y: number) =>
      err(
        sql.begin(async (tx) => {
          await tx`set local session_replication_role = replica`;
          await tx`insert into public.plantings (seed_id, kind, x, y) select id, 'tree', ${x}, ${y} from public.seeds order by id limit 1`;
        }),
      );
    expect([await plant(MAP - 1, 0), await plant(0, MAP - 1)]).toEqual(["ok", "ok"]);
    expect(await plant(MAP, 0)).toMatch(/violates check constraint "plantings_x_check"/);
    expect(await plant(0, MAP)).toMatch(/violates check constraint "plantings_y_check"/);
    expect(await plant(-1, 0)).toMatch(/violates check constraint "plantings_x_check"/);
    expect(await plant(0, -1)).toMatch(/violates check constraint "plantings_y_check"/);
    expect(await integrity(sql)).toEqual({ n: 26, f: 0 });
  }, 300_000);

  it("N2 the whole journal built from scratch ends in the target state", async () => {
    const name = `kr_n2_${stamp}`;
    dbs.push(name);
    await buildFullSchema(BASE!, name);
    const sql = connect(name);
    expect(await defs(sql)).toEqual(allNew);
    expect([
      await place(sql, MAP - 1, MAP - 1),
      (await place(sql, MAP, 0)).includes("seeds_x_check"),
    ]).toEqual(["ok", true]);
  }, 600_000);

  // ================================================== P the production state ==================================================
  it("P the production state stays exactly as it is: the four definitions letter for letter, same catalog rows (oid and xmin), nothing stronger than a read lock, every row of every table and every privilege untouched", async () => {
    const notices: string[] = [],
      { sql, name } = await before("p", notices);
    await likeProduction(sql);
    expect(await defs(sql)).toEqual(allNew);
    for (const [x, y] of [
      [800, 900],
      [MAP - 1, 0],
      [0, MAP - 1],
      [511, 512],
    ] as const)
      expect(await place(sql, x, y)).toBe("ok");
    const id0 = await four(sql),
      rows = await rowsHash(sql),
      cat = await catalog(sql);
    expect(await defs(sql)).toEqual(PRODUCTION); // exactly the four production definitions
    const data0 = await allData(sql),
      rights0 = await rights(sql);
    expect(Object.keys(data0).length).toBeGreaterThan(60);
    const files = async () =>
      (
        await sql.unsafe(
          "select string_agg(c.relname || ':' || c.relfilenode || ':' || c.xmin::text, ',' order by c.relname) f from pg_class c where c.oid in ('public.seeds'::regclass, 'public.plantings'::regclass)",
        )
      )[0]!["f"];
    const f0 = await files();
    // Another session holds both tables IN EXCLUSIVE MODE — that conflicts with every lock except ACCESS SHARE (the lock of a plain
    // read; reading a CHECK definition takes it). The migration runs through: it takes nothing stronger, so no writer ever waits for it.
    const blocker = connect(name);
    await blocker.begin(async (tx) => {
      await tx`lock table public.seeds, public.plantings in exclusive mode`;
      await sql.unsafe("set statement_timeout = '8s'");
      expect(await err(run(sql))).toBe("ok");
      await sql.unsafe("reset statement_timeout");
    });
    expect(notices.filter((n) => n.startsWith("0197"))).toEqual([
      "0197: 0 Constraint(s) ersetzt, 4 bereits im Zielzustand",
    ]);
    // Only a foreign structural change (ACCESS EXCLUSIVE) makes it wait: after 5 seconds it gives up, changes nothing and can be repeated.
    await blocker.begin(async (tx) => {
      await tx`lock table public.seeds in access exclusive mode`;
      const t0 = Date.now();
      expect(await err(run(sql))).toMatch(/lock timeout/);
      expect(Date.now() - t0).toBeLessThan(9000);
    });
    expect((await sql.unsafe("show lock_timeout"))[0]!["lock_timeout"]).toBe("0"); // the session keeps its own setting
    expect(await err(run(sql))).toBe("ok");
    expect(await four(sql)).toEqual(id0); // not one constraint row was rewritten
    expect(await files()).toBe(f0); // the tables themselves neither
    expect(await rowsHash(sql)).toEqual(rows);
    expect(rows["s"]).toBe(7); // three example villages of 0000 and the four placed above
    expect(await catalog(sql)).toEqual(cat); // rights, policies, triggers, functions, other constraints
    expect(await defs(sql)).toEqual(PRODUCTION); // still the four production definitions, letter for letter
    expect(await allData(sql)).toEqual(data0); // not one row of any table, no sequence moved
    expect(await rights(sql)).toBe(rights0); // not one privilege, owner, default privilege or policy
    // the two comparisons above are not blind: one more privilege and one more row each show up
    await sql.unsafe("grant insert on table public.plantings to anon");
    expect(await rights(sql)).not.toBe(rights0);
    await sql.unsafe("revoke insert on table public.plantings from anon");
    expect(await rights(sql)).toBe(rights0);
    expect(await place(sql, 1, 2)).toBe("ok");
    const data1 = await allData(sql);
    expect(
      Object.keys(data1)
        .filter((k) => data1[k] !== data0[k])
        .sort(),
    ).toEqual(["plantings", "seeds"]);
    expect(await integrity(sql)).toEqual({ n: 26, f: 0 });
  }, 300_000);

  // ================================================== Z a second run ==================================================
  it("Z a second and a third run change nothing", async () => {
    const notices: string[] = [],
      { sql } = await before("z", notices);
    await run(sql);
    const id1 = await four(sql),
      cat = await catalog(sql),
      rows = await rowsHash(sql);
    await run(sql);
    await run(sql);
    expect(notices.filter((n) => n.startsWith("0197")).slice(1)).toEqual(
      Array(2).fill("0197: 0 Constraint(s) ersetzt, 4 bereits im Zielzustand"),
    );
    expect(await four(sql)).toEqual(id1);
    expect([await catalog(sql), await rowsHash(sql)]).toEqual([cat, rows]);
  }, 300_000);

  // ================================================== G mixed ==================================================
  it("G a mixed state: the constraints already in the target state stay untouched, only the old ones are replaced", async () => {
    const notices: string[] = [],
      { sql } = await before("g", notices);
    await likeProduction(sql, [
      ["seeds", "x"],
      ["plantings", "y"],
    ]);
    const id0 = await four(sql);
    await run(sql);
    expect(notices.filter((n) => n.startsWith("0197"))).toEqual([
      "0197: 2 Constraint(s) ersetzt, 2 bereits im Zielzustand",
    ]);
    const id1 = await four(sql);
    expect(await defs(sql)).toEqual(allNew);
    expect([
      id1["seeds_x_check"] === id0["seeds_x_check"],
      id1["plantings_y_check"] === id0["plantings_y_check"],
      id1["seeds_y_check"] === id0["seeds_y_check"],
      id1["plantings_x_check"] === id0["plantings_x_check"],
    ]).toEqual([true, true, false, false]);
  }, 300_000);

  // ================================================== U unknown ==================================================
  describe("U an unknown definition aborts before any change", () => {
    const cases: [string, string, RegExp][] = [
      [
        "andere Obergrenze",
        "alter table public.plantings drop constraint plantings_y_check, add constraint plantings_y_check check (y >= 0 and y <= 2047)",
        /plantings_y_check hat eine unbekannte Definition – nichts geändert: CHECK \(\(\(y >= 0\) AND \(y <= 2047\)\)\)/,
      ],
      [
        "Obergrenze 1023 in anderer Schreibweise",
        "alter table public.seeds drop constraint seeds_x_check, add constraint seeds_x_check check (x >= 0 and x <= 1023)",
        /seeds_x_check hat eine unbekannte Definition/,
      ],
      [
        "andere Untergrenze",
        "alter table public.seeds drop constraint seeds_x_check, add constraint seeds_x_check check (x >= -1 and x < 1024)",
        /seeds_x_check hat eine unbekannte Definition/,
      ],
      [
        "weitere Bedingung",
        "alter table public.seeds drop constraint seeds_y_check, add constraint seeds_y_check check (y >= 0 and y < 1024 and y <> 77)",
        /seeds_y_check hat eine unbekannte Definition/,
      ],
      [
        "Zieldefinition, aber NOT VALID",
        "alter table public.seeds drop constraint seeds_y_check; alter table public.seeds add constraint seeds_y_check check (y >= 0 and y < 1024) not valid",
        /seeds_y_check hat eine unbekannte Definition/,
      ],
      [
        "Zieldefinition, aber NO INHERIT",
        "alter table public.plantings drop constraint plantings_x_check, add constraint plantings_x_check check (x >= 0 and x < 1024) no inherit",
        /plantings_x_check hat eine unbekannte Definition/,
      ],
      [
        "Name auf der anderen Spalte",
        "alter table public.seeds drop constraint seeds_x_check, add constraint seeds_x_check check (y >= 0 and y < 1024)",
        /seeds_x_check hat eine unbekannte Definition/,
      ],
      [
        "Constraint fehlt",
        "alter table public.plantings drop constraint plantings_x_check",
        /Constraint plantings_x_check fehlt – nichts geändert/,
      ],
      [
        "Constraint unter anderem Namen",
        "alter table public.seeds rename constraint seeds_x_check to seeds_x_range",
        /Constraint seeds_x_check fehlt – nichts geändert/,
      ],
      [
        "kein CHECK unter dem Namen",
        "alter table public.plantings drop constraint plantings_y_check, add constraint plantings_y_check unique (id, y)",
        /plantings_y_check hat eine unbekannte Definition/,
      ],
    ];
    it.each(cases)(
      "U %s",
      async (label, stmt, message) => {
        const notices: string[] = [],
          { sql } = await before(`u${cases.findIndex((c) => c[0] === label)}`, notices);
        await sql.unsafe(stmt);
        const id0 = await four(sql),
          cat = await catalog(sql),
          rows = await rowsHash(sql);
        const e = await err(run(sql));
        expect(e).toMatch(/^0197: /);
        expect(e).toMatch(message);
        expect(await four(sql)).toEqual(id0); // the three known ones are still the old rows
        expect(
          Object.values(await defs(sql)).filter((v) => v === OLD("x") || v === OLD("y")).length,
        ).toBeGreaterThanOrEqual(2);
        expect([await catalog(sql), await rowsHash(sql)]).toEqual([cat, rows]);
        expect(notices.filter((n) => n.startsWith("0197"))).toEqual([]);
      },
      300_000,
    );
    it("U production state with one unknown constraint: abort, the three target constraints stay the same rows", async () => {
      const { sql } = await before("up");
      await likeProduction(sql);
      await sql.unsafe(
        "alter table public.plantings drop constraint plantings_x_check, add constraint plantings_x_check check (x >= 0 and x < 2048)",
      );
      const id0 = await four(sql);
      expect(await err(run(sql))).toMatch(
        /0197: Constraint plantings_x_check hat eine unbekannte Definition – nichts geändert/,
      );
      expect(await four(sql)).toEqual(id0);
    }, 300_000);
  });

  // ================================================== R rights ==================================================
  it("R no table right changes: the privileges of every relation, column and function, the schema's and every policy are the same before and after — in a new database and in the production state", async () => {
    const a = await before("r1"),
      b = await before("r2");
    await likeProduction(b.sql);
    for (const { sql } of [a, b]) {
      const r0 = await rights(sql);
      expect(r0.split("\n").length).toBeGreaterThan(300);
      await run(sql);
      expect(await rights(sql)).toBe(r0);
    }
  }, 300_000);

  // ================================================== S state script ==================================================
  it("S the state script (read-only): alt / ziel / unbekannt, the announced action, the same oid before and after in the production state, and the occupancy of the tables", async () => {
    const text = readFileSync(
      join(__dirname, "..", "..", "docs", "sql", "0197", "01_zustand.sql"),
      "utf8",
    );
    expect(text).toMatch(/^BEGIN TRANSACTION READ ONLY;$/m);
    expect(text.trimEnd().endsWith("ROLLBACK;")).toBe(true);
    const code = text
      .split("\n")
      .filter((l) => !l.trimStart().startsWith("--"))
      .join("\n");
    expect(
      code.match(
        /\b(INSERT|UPDATE|DELETE|TRUNCATE|ALTER|CREATE|DROP|GRANT|REVOKE|SET|DO|CALL)\b/g,
      ) ?? [],
    ).toEqual([]);
    const state = async (sql: Sql) => {
      const sets = (await sql.unsafe(text)) as unknown as Record<string, unknown>[][];
      const c = sets.find((s) => s[0]?.["constraint_name"] !== undefined)!,
        t = sets.find((s) => s[0]?.["tabelle"] !== undefined)!;
      return {
        stand: c.map((r) => `${r["constraint_name"]}=${r["stand"]}/${r["aktion_0197"]}`),
        oid: c.map((r) => String(r["oid"])),
        occ: Object.fromEntries(
          t.map((r) => [
            r["tabelle"] as string,
            [
              Number(r["zeilen"]),
              Number(r["jenseits_511"]),
              Number(r["ausserhalb_0_1023"]),
              r["max_x"],
              r["max_y"],
            ],
          ]),
        ),
      };
    };
    const names = FOUR.map(([t, c]) => cname(t, c)).sort();
    // a new database
    const a = await before("s1");
    expect((await state(a.sql)).stand).toEqual(names.map((n) => `${n}=alt/ersetzen`));
    await run(a.sql);
    expect((await state(a.sql)).stand).toEqual(names.map((n) => `${n}=ziel/nichts`));
    // the production state: ziel before and after, and the very same constraints
    const b = await before("s2");
    await likeProduction(b.sql);
    expect(await place(b.sql, 900, 1000)).toBe("ok");
    const s0 = await state(b.sql);
    expect(s0.stand).toEqual(names.map((n) => `${n}=ziel/nichts`));
    expect(s0.occ).toEqual({ plantings: [1, 1, 0, 900, 1000], seeds: [4, 1, 0, 900, 1000] });
    await run(b.sql);
    expect(await state(b.sql)).toEqual(s0);
    // an unknown definition: the script announces the abort for all four
    const c = await before("s3");
    await c.sql.unsafe(
      "alter table public.seeds drop constraint seeds_y_check, add constraint seeds_y_check check (y >= 0 and y <= 4095)",
    );
    const s3 = await state(c.sql);
    expect(s3.stand).toEqual(
      names.map(
        (n) => `${n}=${n === "seeds_y_check" ? "unbekannt" : "alt"}/ABBRUCH (nichts wird geändert)`,
      ),
    );
    await c.sql.unsafe("alter table public.plantings drop constraint plantings_x_check");
    expect((await state(c.sql)).stand.filter((x) => x.includes("=unbekannt/")).length).toBe(2);
    // the script wrote nothing: it runs in a session that may only read
    const ro = postgres(urlOf(a.name), {
      max: 1,
      onnotice: () => {},
      connection: { default_transaction_read_only: true },
    });
    open.push(ro);
    expect(((await ro.unsafe(text)) as unknown as unknown[][]).length).toBeGreaterThanOrEqual(2);
  }, 300_000);
});
