// Migration 0195 (Wächter für die Eingangsgrößen der Wirtschaftsrechnung) against a throw-away PostgreSQL with the
// complete schema. BUILD_MAIL_TEST_PG=postgres://… ; own databases. Never point this at a shared or production database.
//
// The wedding calendar and with it the chest are recomputed from seeds, purchases, charters and first_roads on every
// read; changing or deleting one of those rows afterwards changes the past. 0195 forbids that in the database, for
// every role.
//   F   form and journal
//   M   the migration: exactly what it adds, repetition, deviating start states
//   N1  forbidden updates (owner and service_role); allowed updates still work
//   N2  TRUNCATE
//   D   DELETE only together with the village (checked at the end of the transaction)
//   P   abandon_village and purge_user_data work as before
//   N3  a past instant computes the same after later actions
//   N6  a missing, disabled or changed guard is an integrity error; roles that could switch triggers off are reported
//   Z   the read-only state script
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { afterAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: 0195 DB tests must run");
const d = BASE ? describe : describe.skip;

const TAG = "0195_wirtschaft_eingangswaechter",
  PREV = "0194_apply_0193_hochzeit_archiv_vier_doerfer";
const OLD_INTEGRITY = "ec13cb939a5132dcef9d9cf356478fd4";
const TABLES = ["first_roads", "charters", "purchases", "seeds"] as const;
const FOOD = "array['fisher','hunter','granary','dairy']";
const H = 36e5,
  D = 24 * H;
const iso = (t: number) => new Date(t).toISOString();
const uuid = (n: number, p: string) =>
  `${p.repeat(8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;
const err = (p: PromiseLike<unknown>) =>
  Promise.resolve(p).then(
    () => "ok",
    (e: Error) => e.message,
  );

type Sql = postgres.Sql;
type V = { id: string; user: string };

d("0195 Wächter für die Eingangsgrößen (vollständiges Schema, echtes PostgreSQL)", () => {
  const stamp = `${process.pid}_${Date.now()}`;
  const dbs: string[] = [],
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
  const fresh = async (label: string, upTo?: string) => {
    const name = `ew_${label}_${stamp}`;
    dbs.push(name);
    await buildFullSchema(BASE!, name, upTo);
    const sql = connect(name);
    // purge_user_data deletes from public.build_mail, a table of the hosted database the journal does not create
    await sql.unsafe("create table if not exists public.build_mail (user_id uuid)");
    return { sql, name };
  };
  afterAll(async () => {
    for (const s of open) await s.end({ timeout: 5 }).catch(() => {});
    if (BASE) for (const name of dbs) await dropDatabase(BASE, name);
  });

  let vn = 0;
  /** Fixture rows are written past the business guards (price, rank, distance) — the guards of 0195 are not involved in an INSERT. */
  const village = async (sql: Sql, created: number, pos: readonly [number, number]): Promise<V> => {
    const n = ++vn,
      id = uuid(n, "a"),
      user = uuid(n, "b");
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into auth.users (id, email) values (${user}, ${"u" + n + "@test"}) on conflict do nothing`;
      await tx`insert into public.seeds (id, name, owner, x, y, hue, created_at, user_id, realm) values (${id}, ${"Dorf" + n}, ${"S" + n}, ${pos[0]}, ${pos[1]}, 10, ${iso(created)}, ${user}, 'europe')`;
    });
    return { id, user };
  };
  const buy = (sql: Sql, v: V, item: string, at: number) =>
    sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.user}, ${item}, 0, ${iso(at)})`;
    });
  const charter = (sql: Sql, v: V, path: string, at: number) =>
    sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into public.charters (seed_id, user_id, path, created_at) values (${v.id}, ${v.user}, ${path}, ${iso(at)})`;
    });
  const road = (sql: Sql, a: V, b: V, at: number) =>
    sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      for (const [x, y] of [
        [a, b],
        [b, a],
      ] as const)
        await tx`insert into public.first_roads (seed_id, user_id, target_id, created_at) values (${x.id}, ${x.user}, ${y.id}, ${iso(at)})`;
    });
  /** A village with a charter, purchases and a finished road to a neighbour, both founded 30 days ago. */
  const world = async (sql: Sql) => {
    const now = Date.now(),
      t0 = now - 30 * D;
    const a = await village(sql, t0, [100, 100]),
      b = await village(sql, t0, [103, 100]);
    await charter(sql, a, "craft", t0 + 2 * D);
    await buy(sql, a, "school", t0 + 3 * D);
    await buy(sql, a, "fisher", t0 + 4 * D);
    await road(sql, a, b, t0 + 5 * D);
    return { a, b, now, t0 };
  };
  const asService = <T>(sql: Sql, run: (tx: postgres.TransactionSql) => Promise<T>) =>
    sql.begin(async (tx) => {
      await tx`set local role service_role`;
      return run(tx);
    });
  const rows = async (sql: Sql, table: string) =>
    (
      await sql.unsafe(
        `select coalesce(md5(string_agg(x::text, '|' order by x::text)), '') h, count(*)::int n from public.${table} x`,
      )
    )[0] as unknown as { h: string; n: number };
  const data = async (sql: Sql) =>
    JSON.stringify(await Promise.all(TABLES.map((t) => rows(sql, t))));
  const integrity = async (sql: Sql) =>
    Object.fromEntries(
      (await sql`select pruefung, fehler from public.economy_integrity_check()`).map((r) => [
        String(r["pruefung"]),
        Number(r["fehler"]),
      ]),
    );
  const GUARDS = {
    waechter_first_roads: 0,
    waechter_charters: 0,
    waechter_purchases: 0,
    waechter_seeds: 0,
    waechter_umgehung: 0,
  };
  /** The catalogue picture a migration may change: functions and triggers with their full definitions. */
  const catalogue = async (sql: Sql) => ({
    functions: Object.fromEntries(
      (
        await sql`select p.oid::regprocedure::text sig, md5(p.prosrc) || '|' || p.prosecdef || '|' || coalesce(array_to_string(p.proconfig, ','), '') || '|' || coalesce(p.proacl::text, '') def
        from pg_proc p where p.pronamespace = 'public'::regnamespace`
      ).map((r) => [String(r["sig"]), String(r["def"])]),
    ),
    triggers: Object.fromEntries(
      (
        await sql`select c.relname || '.' || t.tgname k, pg_get_triggerdef(t.oid) || '|' || t.tgenabled::text def
        from pg_trigger t join pg_class c on c.oid = t.tgrelid where c.relnamespace = 'public'::regnamespace and not t.tgisinternal`
      ).map((r) => [String(r["k"]), String(r["def"])]),
    ),
  });
  const runFile = async (name: string) => {
    const notices: string[] = [],
      c = connect(name, notices);
    return { result: await err(c.unsafe(migration(TAG))), notices };
  };

  it("F form: ONE DO statement without an EXCEPTION part or a statement breakpoint; journal entry 195 after 0194; no data statement", () => {
    const m = migration(TAG),
      code = m
        .split("\n")
        .filter((l) => !l.trimStart().startsWith("--"))
        .join("\n")
        .trim();
    expect(code.startsWith("DO $samenland_0195_atomar$")).toBe(true);
    expect(code.endsWith("END $samenland_0195_atomar$;")).toBe(true);
    expect(m.split("$samenland_0195_atomar$").length).toBe(3);
    for (const bad of [
      "statement-breakpoint",
      "EXCEPTION WHEN",
      "COMMIT",
      "ROLLBACK",
      "SAVEPOINT",
      "INSERT INTO",
      "DELETE FROM",
      "UPDATE public",
      "DROP ",
      "ALTER TABLE",
      "TRUNCATE public",
    ])
      expect(code.includes(bad), bad).toBe(false);
    const j = (
      JSON.parse(
        readFileSync(
          join(__dirname, "..", "..", "drizzle", "migrations", "meta", "_journal.json"),
          "utf8",
        ),
      ) as { entries: { idx: number; tag: string; when: number }[] }
    ).entries;
    const e = j.find((x) => x.tag === TAG)!,
      before = j.find((x) => x.idx === e.idx - 1)!;
    expect([e.idx, before.tag]).toEqual([195, PREV]);
    expect(e.when).toBeGreaterThan(before.when);
  });

  it("M the migration adds exactly four functions and nine triggers and extends the integrity check by its own rows — nothing else changes, no row is touched; a second run does nothing; a deviating start state is refused whole", async () => {
    const { sql, name } = await fresh("m", PREV);
    const w = await world(sql);
    const before = await catalogue(sql),
      dataBefore = await data(sql),
      oldRows = await integrity(sql);
    expect(Object.keys(oldRows).length).toBe(9);
    const oldBody = String(
      (
        await sql`select prosrc from pg_proc where oid = 'public.economy_integrity_check()'::regprocedure`
      )[0]!["prosrc"],
    );

    const first = await runFile(name);
    expect(first.result).toBe("ok");
    expect(first.notices.join("\n")).toMatch(
      /0195: fertig – vier Funktionen, neun Wächter, Integritätsprüfung erweitert \(waechter_umgehung: 0\)/,
    );
    const after = await catalogue(sql);
    const addedFns = Object.keys(after.functions)
      .filter((k) => !(k in before.functions))
      .sort();
    expect(addedFns).toEqual([
      "economy_guard_check()",
      "economy_input_delete_guard()",
      "economy_input_immutable()",
      "economy_input_no_truncate()",
    ]);
    expect(
      Object.keys(after.functions).filter(
        (k) => k in before.functions && after.functions[k] !== before.functions[k],
      ),
    ).toEqual(["economy_integrity_check()"]);
    expect(Object.keys(before.functions).filter((k) => !(k in after.functions))).toEqual([]);
    expect(
      Object.keys(after.triggers)
        .filter((k) => !(k in before.triggers))
        .sort(),
    ).toEqual([
      "charters.economy_input_delete_guard",
      "charters.economy_input_immutable",
      "charters.economy_input_no_truncate",
      "first_roads.economy_input_immutable",
      "first_roads.economy_input_no_truncate",
      "purchases.economy_input_delete_guard",
      "purchases.economy_input_immutable",
      "purchases.economy_input_no_truncate",
      "seeds.economy_input_immutable",
    ]);
    expect(
      Object.keys(before.triggers).filter((k) => after.triggers[k] !== before.triggers[k]),
    ).toEqual([]);
    // the integrity check: the former body character for character, then one line; rights, SECURITY DEFINER, search_path kept
    const fn = (
      await sql`select prosrc, prosecdef, proconfig, provolatile, proacl::text acl from pg_proc where oid = 'public.economy_integrity_check()'::regprocedure`
    )[0]!;
    expect(fn["prosrc"]).toBe(
      oldBody + "  UNION ALL SELECT g.pruefung, g.fehler FROM public.economy_guard_check() g\n",
    );
    expect([fn["prosecdef"], fn["proconfig"], fn["provolatile"]]).toEqual([
      true,
      ["search_path=public"],
      "s",
    ]);
    expect(String(fn["acl"])).toBe(before.functions["economy_integrity_check()"]!.split("|")[3]);
    expect(await integrity(sql)).toEqual({ ...oldRows, ...GUARDS });
    // the new functions: nobody but the owner calls the trigger functions; the check is for service_role only
    const acl = Object.fromEntries(
      (
        await sql`select p.proname, has_function_privilege('anon', p.oid, 'EXECUTE') a, has_function_privilege('authenticated', p.oid, 'EXECUTE') u,
        has_function_privilege('service_role', p.oid, 'EXECUTE') s from pg_proc p where p.proname like 'economy_input_%' or p.proname = 'economy_guard_check'`
      ).map((r) => [String(r["proname"]), [r["a"], r["u"], r["s"]]]),
    );
    expect(acl).toEqual({
      economy_guard_check: [false, false, true],
      economy_input_delete_guard: [false, false, false],
      economy_input_immutable: [false, false, false],
      economy_input_no_truncate: [false, false, false],
    });
    expect(await data(sql)).toBe(dataBefore);
    // the wedding calendar of the village is what it was
    expect(
      (
        await sql.unsafe(
          `select count(*)::int n from public.village_wedding_list('${w.a.id}', now(), ${FOOD})`,
        )
      )[0]!["n"],
    ).toBeGreaterThan(2);

    // a second run
    const again = await runFile(name);
    expect(again.result).toBe("ok");
    expect(again.notices.join("\n")).toMatch(/0195: bereits eingespielt/);
    expect(await catalogue(sql)).toEqual(after);

    // deviating states: refused, nothing changed
    await sql`drop trigger economy_input_immutable on public.seeds`;
    const partial = await catalogue(sql);
    expect((await runFile(name)).result).toMatch(
      /0195: Ausgangszustand nicht wie erwartet \(schon vorhandene Wächter-Objekte: 12 von 13/,
    );
    expect(await catalogue(sql)).toEqual(partial);
    const other = await fresh("m2", PREV);
    await other.sql.unsafe(
      `create or replace function public.economy_integrity_check() returns table(pruefung text, fehler bigint) language sql stable security definer set search_path to 'public' as $$ select 'x'::text, 0::bigint $$`,
    );
    const changed = await catalogue(other.sql);
    expect((await runFile(other.name)).result).toMatch(
      /0195: Ausgangszustand nicht wie erwartet .*erwartet ec13cb93/,
    );
    expect(await catalogue(other.sql)).toEqual(changed);
    expect(OLD_INTEGRITY).toBe("ec13cb939a5132dcef9d9cf356478fd4");
  }, 600000);

  it("N1 forbidden updates are refused for the table owner and for service_role alike, and leave every row as it was; updates of other columns still work", async () => {
    const { sql } = await fresh("n1");
    const w = await world(sql),
      before = await data(sql);
    const FORBIDDEN: [string, RegExp][] = [
      [
        `update public.first_roads set created_at = created_at - interval '1 day' where seed_id = '${w.a.id}'`,
        /economy input is immutable: first_roads/,
      ],
      [
        `update public.first_roads set target_id = seed_id where seed_id = '${w.a.id}'`,
        /economy input is immutable: first_roads/,
      ],
      [
        `update public.first_roads set id = id where seed_id = '${w.a.id}'`,
        /economy input is immutable: first_roads/,
      ],
      [
        `update public.charters set path = 'trade' where seed_id = '${w.a.id}'`,
        /economy input is immutable: charters/,
      ],
      [
        `update public.charters set created_at = created_at - interval '1 day' where seed_id = '${w.a.id}'`,
        /economy input is immutable: charters/,
      ],
      [
        `update public.purchases set created_at = created_at - interval '1 day' where seed_id = '${w.a.id}' and item = 'school'`,
        /purchases\.seed_id, item, created_at/,
      ],
      [
        `update public.purchases set item = 'guildhall' where seed_id = '${w.a.id}' and item = 'school'`,
        /purchases\.seed_id, item, created_at/,
      ],
      [
        `update public.purchases set seed_id = '${w.b.id}' where seed_id = '${w.a.id}' and item = 'school'`,
        /purchases\.seed_id, item, created_at/,
      ],
      [
        `update public.seeds set x = x + 1 where id = '${w.a.id}'`,
        /seeds\.x, y, created_at, realm/,
      ],
      [
        `update public.seeds set y = y + 1 where id = '${w.a.id}'`,
        /seeds\.x, y, created_at, realm/,
      ],
      [
        `update public.seeds set created_at = created_at - interval '1 day' where id = '${w.a.id}'`,
        /seeds\.x, y, created_at, realm/,
      ],
      [
        `update public.seeds set realm = 'lab' where id = '${w.a.id}'`,
        /seeds\.x, y, created_at, realm/,
      ],
    ];
    for (const [stmt, message] of FORBIDDEN) {
      expect(await err(sql.unsafe(stmt)), `owner: ${stmt}`).toMatch(message);
      expect(await err(asService(sql, (tx) => tx.unsafe(stmt))), `service_role: ${stmt}`).toMatch(
        message,
      );
    }
    // a statement that hits a forbidden and an allowed column together is refused as a whole
    expect(
      await err(sql.unsafe(`update public.seeds set name = 'X', x = x + 1 where id = '${w.a.id}'`)),
    ).toMatch(/seeds\.x, y, created_at, realm/);
    expect(await data(sql)).toBe(before);

    // allowed: the game's own updates of other columns (rename, mayor) and columns of purchases that feed no calendar
    expect(
      await err(
        asService(sql, (tx) =>
          tx.unsafe(
            `update public.seeds set name = 'Neuer Name', renamed_at = now(), owner = 'Neu' where id = '${w.a.id}'`,
          ),
        ),
      ),
    ).toBe("ok");
    expect(
      await err(
        sql.unsafe(
          `update public.purchases set seed_id = seed_id, item = item, created_at = created_at where seed_id = '${w.a.id}'`,
        ),
      ),
    ).toBe("ok");
    expect((await sql`select name from public.seeds where id = ${w.a.id}`)[0]!["name"]).toBe(
      "Neuer Name",
    );
    // the real functions of the game that update seeds
    const fns = (
      await sql`select p.oid::regprocedure::text sig from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc ~* 'update\\s+(public\\.)?(seeds|purchases|charters|first_roads)\\M'`
    )
      .map((r) => String(r["sig"]))
      .sort();
    expect(
      fns,
      "every function that updates one of the four tables — none touches a protected column (bodies read for this test)",
    ).toEqual(["rename_seed(uuid,text)", "update_mayor(uuid,text,text,integer,text[])"]);
  }, 300000);

  it("N2 TRUNCATE is refused on first_roads, purchases and charters — alone, together, and through TRUNCATE seeds CASCADE; for the owner and for service_role", async () => {
    const { sql } = await fresh("n2");
    await world(sql);
    const before = await data(sql);
    for (const stmt of [
      "truncate public.first_roads",
      "truncate public.purchases",
      "truncate public.purchases restart identity",
      "truncate public.charters",
      "truncate public.first_roads, public.purchases, public.charters",
      "truncate public.seeds cascade",
    ]) {
      expect(await err(sql.unsafe(stmt)), `owner: ${stmt}`).toMatch(
        /economy input is kept: (first_roads|purchases|charters) cannot be truncated/,
      );
      expect(await err(asService(sql, (tx) => tx.unsafe(stmt))), `service_role: ${stmt}`).toMatch(
        /cannot be truncated|permission denied/,
      );
    }
    expect(await data(sql)).toBe(before);
  }, 300000);

  it("D DELETE on purchases and charters is allowed only together with the village: alone it fails at the end of the transaction (or at once when the check is pulled forward) and removes nothing; with the village in the same transaction it passes", async () => {
    const { sql } = await fresh("d");
    const w = await world(sql),
      before = await data(sql);
    for (const table of ["purchases", "charters"]) {
      const message = new RegExp(
        `economy input is kept: ${table} rows leave only with their village`,
      );
      expect(
        await err(sql.unsafe(`delete from public.${table} where seed_id = '${w.a.id}'`)),
        table,
      ).toMatch(message);
      expect(
        await err(
          asService(sql, (tx) =>
            tx.unsafe(`delete from public.${table} where seed_id = '${w.a.id}'`),
          ),
        ),
        table,
      ).toMatch(message);
      // inside a longer transaction the rows are gone only until the end; nothing can make the check go away
      expect(
        await err(
          sql.begin(async (tx) => {
            await tx.unsafe(`delete from public.${table} where seed_id = '${w.a.id}'`);
            await tx`set constraints all deferred`;
            expect(
              Number(
                (
                  await tx.unsafe(
                    `select count(*) n from public.${table} where seed_id = '${w.a.id}'`,
                  )
                )[0]!["n"],
              ),
            ).toBe(0);
          }),
        ),
        table,
      ).toMatch(message);
      expect(
        await err(
          sql.begin(async (tx) => {
            await tx`set constraints all immediate`;
            await tx.unsafe(`delete from public.${table} where seed_id = '${w.a.id}'`);
          }),
        ),
        table,
      ).toMatch(message);
    }
    expect(await data(sql)).toBe(before);
    // with the village: rows first, the village afterwards — the order the game's functions use
    await sql.begin(async (tx) => {
      await tx`delete from public.purchases where seed_id = ${w.a.id}`;
      await tx`delete from public.charters where seed_id = ${w.a.id}`;
      await tx`delete from public.first_roads where seed_id = ${w.a.id} or target_id = ${w.a.id}`;
      await tx`delete from public.seeds where id = ${w.a.id}`;
    });
    expect(Number((await sql`select count(*) n from public.purchases`)[0]!["n"])).toBe(0);
    // and through the foreign-key cascade alone
    const c = await village(sql, w.t0, [120, 120]);
    await buy(sql, c, "school", w.t0 + D);
    await charter(sql, c, "farm", w.t0 + 2 * D);
    expect(await err(sql`delete from public.seeds where id = ${c.id}`)).toBe("ok");
    expect(Number((await sql`select count(*) n from public.charters`)[0]!["n"])).toBe(0);
    // first_roads: DELETE stays what 0189 made it — a whole pair goes into the survivor's archive
    expect(
      Number(
        (await sql`select count(*) n from public.road_archive where seed_id = ${w.b.id}`)[0]!["n"],
      ),
    ).toBe(1);
  }, 300000);

  it("P abandon_village and purge_user_data work as before: the village and its purchases, charter and roads are gone, the neighbour keeps its history in the archive, the integrity check is clean", async () => {
    const { sql } = await fresh("p");
    for (const how of ["abandon", "purge"] as const) {
      const w = await world(sql);
      const neighbourBefore = (
        await sql.unsafe(
          `select t, dowry from public.village_wedding_list('${w.b.id}', now(), ${FOOD}) order by t`,
        )
      ).map((r) => [String(r["t"]), Number(r["dowry"])]);
      expect(neighbourBefore.length).toBeGreaterThan(2);
      if (how === "abandon")
        await sql.begin(async (tx) => {
          await tx.unsafe(`set local test.uid = '${w.a.user}'`);
          await tx`select public.abandon_village(${w.a.id})`;
        });
      else await sql`select public.purge_user_data(${w.a.user})`;
      const left = (
        await sql`select (select count(*) from public.seeds where id = ${w.a.id})::int s, (select count(*) from public.purchases where seed_id = ${w.a.id})::int p,
          (select count(*) from public.charters where seed_id = ${w.a.id})::int c, (select count(*) from public.first_roads where seed_id = ${w.a.id} or target_id = ${w.a.id})::int r,
          (select count(*) from public.road_archive where seed_id = ${w.b.id})::int a`
      )[0]!;
      expect([left["s"], left["p"], left["c"], left["r"], left["a"]], how).toEqual([0, 0, 0, 0, 1]);
      const neighbourAfter = (
        await sql.unsafe(
          `select t, dowry from public.village_wedding_list('${w.b.id}', now(), ${FOOD}) order by t`,
        )
      ).map((r) => [String(r["t"]), Number(r["dowry"])]);
      expect(neighbourAfter.slice(0, neighbourBefore.length), how).toEqual(neighbourBefore);
      expect(
        Object.values(await integrity(sql)).every((n) => n === 0),
        how,
      ).toBe(true);
    }
    // a caller without the village cannot abandon it — the ownership check of the function is untouched
    const w = await world(sql);
    expect(
      await err(
        sql.begin(async (tx) => {
          await tx.unsafe(`set local test.uid = '${w.b.user}'`);
          await tx`select public.abandon_village(${w.a.id})`;
        }),
      ),
    ).not.toBe("ok");
    expect(
      Number((await sql`select count(*) n from public.seeds where id = ${w.a.id}`)[0]!["n"]),
    ).toBe(1);
  }, 300000);

  it("N3 a past instant computes the same again and again, also after later purchases, a later road, a later charter and the loss of a neighbour", async () => {
    const { sql } = await fresh("n3");
    const w = await world(sql),
      c = await village(sql, w.t0, [100, 104]),
      e = await village(sql, w.t0, [97, 100]);
    const past = Array.from({ length: 12 }, (_, i) => w.t0 + (i + 1) * 2 * D + 7 * H);
    const picture = async () =>
      JSON.stringify({
        wealth: await Promise.all(
          past.map(async (t) =>
            Number(
              (await sql`select public.village_civic_wealth(${w.a.id}, ${iso(t)}) v`)[0]!["v"],
            ),
          ),
        ),
        calendar: (
          await sql.unsafe(
            `select t, dowry from public.village_wedding_list('${w.a.id}', '${iso(w.now - H)}', ${FOOD}) order by t`,
          )
        ).map((r) => [String(r["t"]), Number(r["dowry"])]),
        chest: await Promise.all(
          past.map(async (t) =>
            Number(
              (
                await sql`select public.village_balance_walk(${w.a.id}, ${iso(w.t0)}, ${iso(t)}) v`
              )[0]!["v"],
            ),
          ),
        ),
      });
    const first = await picture();
    for (let i = 0; i < 20; i++) expect(await picture(), `repetition ${i}`).toBe(first);
    // later actions, all dated now (the guards of the game set created_at themselves; nothing can be dated back afterwards)
    await buy(sql, w.a, "guildhall", w.now);
    await buy(sql, w.a, "hunter", w.now);
    await road(sql, w.a, c, w.now);
    await charter(sql, e, "trade", w.now);
    await road(sql, w.a, e, w.now);
    expect(await picture(), "after later purchases and roads").toBe(first);
    await sql`select public.purge_user_data(${w.b.user})`; // the road neighbour of the past is deleted
    expect(await picture(), "after the neighbour is gone").toBe(first);
    await sql`select public.purge_user_data(${c.user})`;
    expect(await picture(), "after a second neighbour is gone").toBe(first);
    // what would have changed it is refused
    expect(
      await err(
        sql.unsafe(
          `update public.purchases set created_at = '${iso(w.t0 + D)}' where seed_id = '${w.a.id}' and item = 'guildhall'`,
        ),
      ),
    ).toMatch(/economy input is immutable/);
    expect(
      await err(
        sql.unsafe(`delete from public.purchases where seed_id = '${w.a.id}' and item = 'school'`),
      ),
    ).toMatch(/leave only with their village/);
    expect(
      await err(
        sql.unsafe(`update public.charters set path = 'trade' where seed_id = '${w.a.id}'`),
      ),
    ).toMatch(/economy input is immutable/);
    expect(await picture()).toBe(first);
  }, 300000);

  it("N6 a missing, disabled, renamed or differently defined guard and a changed trigger function are integrity errors on exactly that table; a role that could switch triggers off is reported; service_role can switch nothing off itself", async () => {
    const { sql } = await fresh("n6");
    expect(await integrity(sql)).toMatchObject(GUARDS);
    const guards = async () => {
      const all = await integrity(sql);
      return Object.fromEntries(Object.keys(GUARDS).map((k) => [k, all[k]]));
    };
    const BROKEN: [string, string, Partial<typeof GUARDS>, string][] = [
      [
        "disabled",
        "alter table public.purchases disable trigger economy_input_immutable",
        { waechter_purchases: 1 },
        "alter table public.purchases enable trigger economy_input_immutable",
      ],
      [
        "replica only",
        "alter table public.seeds enable replica trigger economy_input_immutable",
        { waechter_seeds: 1 },
        "alter table public.seeds enable trigger economy_input_immutable",
      ],
      [
        "dropped",
        "drop trigger economy_input_no_truncate on public.first_roads",
        { waechter_first_roads: 1 },
        "create trigger economy_input_no_truncate before truncate on public.first_roads for each statement execute function public.economy_input_no_truncate()",
      ],
      [
        "only the name left (fires on another event)",
        "drop trigger economy_input_immutable on public.charters; create trigger economy_input_immutable after insert on public.charters for each row execute function public.economy_input_immutable()",
        { waechter_charters: 1 },
        "drop trigger economy_input_immutable on public.charters; create trigger economy_input_immutable after update on public.charters for each row execute function public.economy_input_immutable()",
      ],
      [
        "only some columns",
        "drop trigger economy_input_immutable on public.seeds; create trigger economy_input_immutable after update of name on public.seeds for each row execute function public.economy_input_immutable()",
        { waechter_seeds: 1 },
        "drop trigger economy_input_immutable on public.seeds; create trigger economy_input_immutable after update on public.seeds for each row execute function public.economy_input_immutable()",
      ],
      [
        "with a condition",
        "drop trigger economy_input_immutable on public.purchases; create trigger economy_input_immutable after update on public.purchases for each row when (false) execute function public.economy_input_immutable()",
        { waechter_purchases: 1 },
        "drop trigger economy_input_immutable on public.purchases; create trigger economy_input_immutable after update on public.purchases for each row execute function public.economy_input_immutable()",
      ],
      [
        "delete guard not deferred to the end",
        "drop trigger economy_input_delete_guard on public.purchases; create constraint trigger economy_input_delete_guard after delete on public.purchases for each row execute function public.economy_input_delete_guard()",
        { waechter_purchases: 1 },
        "drop trigger economy_input_delete_guard on public.purchases; create constraint trigger economy_input_delete_guard after delete on public.purchases deferrable initially deferred for each row execute function public.economy_input_delete_guard()",
      ],
      [
        "another function behind the name",
        "create function public.nichts() returns trigger language plpgsql as $$ begin return null; end $$; drop trigger economy_input_no_truncate on public.charters; create trigger economy_input_no_truncate before truncate on public.charters for each statement execute function public.nichts()",
        { waechter_charters: 1 },
        "drop trigger economy_input_no_truncate on public.charters; create trigger economy_input_no_truncate before truncate on public.charters for each statement execute function public.economy_input_no_truncate(); drop function public.nichts()",
      ],
    ];
    for (const [label, breakIt, expected, repair] of BROKEN) {
      await sql.unsafe(breakIt);
      expect(await guards(), label).toEqual({ ...GUARDS, ...expected });
      await sql.unsafe(repair);
      expect(await guards(), `${label} — repaired`).toEqual(GUARDS);
    }
    // the trigger function emptied: every table that uses it reports it
    const body = String(
      (
        await sql`select pg_get_functiondef('public.economy_input_immutable()'::regprocedure) d`
      )[0]!["d"],
    );
    await sql.unsafe(
      `create or replace function public.economy_input_immutable() returns trigger language plpgsql security definer set search_path to 'public' as $$ begin return null; end $$`,
    );
    expect(await guards()).toEqual({
      ...GUARDS,
      waechter_first_roads: 1,
      waechter_charters: 1,
      waechter_purchases: 1,
      waechter_seeds: 1,
    });
    await sql.unsafe(body);
    expect(await guards()).toEqual(GUARDS);
    // the same body without SECURITY DEFINER or with another search_path is not the guard either
    await sql.unsafe("alter function public.economy_input_delete_guard() security invoker");
    expect(await guards()).toEqual({ ...GUARDS, waechter_charters: 1, waechter_purchases: 1 });
    await sql.unsafe("alter function public.economy_input_delete_guard() security definer");
    await sql.unsafe(
      "alter function public.economy_input_no_truncate() set search_path to public, pg_temp",
    );
    expect(await guards()).toEqual({
      ...GUARDS,
      waechter_first_roads: 1,
      waechter_charters: 1,
      waechter_purchases: 1,
    });
    await sql.unsafe(
      "alter function public.economy_input_no_truncate() set search_path to 'public'",
    );
    expect(await guards()).toEqual(GUARDS);

    // service_role: no way to switch a guard off
    for (const stmt of [
      "alter table public.purchases disable trigger economy_input_immutable",
      "drop trigger economy_input_immutable on public.seeds",
      "set local session_replication_role = replica",
      "alter table public.first_roads disable trigger all",
      "create or replace function public.economy_input_immutable() returns trigger language plpgsql as $$ begin return null; end $$",
      "drop function public.economy_input_no_truncate() cascade",
    ])
      expect(await err(asService(sql, (tx) => tx.unsafe(stmt))), stmt).toMatch(
        /must be owner|permission denied/,
      );
    expect(await guards()).toEqual(GUARDS);
    // a role that owns one of the tables could switch its triggers off: reported
    await sql.unsafe("alter table public.charters owner to service_role");
    expect(await guards()).toEqual({ ...GUARDS, waechter_umgehung: 1 });
    await sql.unsafe("alter table public.charters owner to current_user");
    expect(await guards()).toEqual(GUARDS);
    // so is the right to set session_replication_role (cluster-wide grant: taken back in any case)
    try {
      await sql.unsafe("grant set on parameter session_replication_role to authenticated");
      expect(await guards()).toEqual({ ...GUARDS, waechter_umgehung: 1 });
    } finally {
      await sql.unsafe("revoke set on parameter session_replication_role from authenticated");
    }
    expect(await guards()).toEqual(GUARDS);
  }, 300000);

  it("Z the state script (read-only): davor on the schema before 0195, danach after it, abweichend on a partial state", async () => {
    const script = readFileSync(
      join(__dirname, "..", "..", "docs", "sql", "0195", "01_zustand.sql"),
      "utf8",
    );
    const stand = async (name: string) => {
      const sets = (await connect(name).unsafe(script)) as unknown as Record<string, unknown>[][];
      const of = (art: string) => sets.find((s) => s[0]?.["art"] === art) ?? [];
      return {
        stand: String(of("stand")[0]!["stand"]),
        integrity: of("integritaet").length,
        bypass: of("umgehung").length,
      };
    };
    const before = await fresh("z", PREV);
    expect(await stand(before.name)).toEqual({ stand: "davor", integrity: 9, bypass: 0 });
    const hash = await data(before.sql);
    expect((await runFile(before.name)).result).toBe("ok");
    expect(await stand(before.name)).toEqual({ stand: "danach", integrity: 14, bypass: 0 });
    expect(await data(before.sql)).toBe(hash);
    await before.sql`drop trigger economy_input_delete_guard on public.charters`;
    expect((await stand(before.name)).stand).toBe("abweichend");
  }, 300000);
});
