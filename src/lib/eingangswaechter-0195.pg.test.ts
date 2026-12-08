// Migration 0195 (Wächter für alle Kasseneingänge) against a throw-away PostgreSQL with the complete schema.
// BUILD_MAIL_TEST_PG=postgres://… ; own databases. Never point this at a shared or production database.
//
// The chest (village_balance) and the weddings in it are recomputed from sixteen tables on every read; changing or
// deleting one of those rows afterwards changes past balances. 0195 makes booked rows immutable in the database, for
// every role, with a few narrow lifecycle exceptions.
//   F   form and journal
//   M   the migration: exactly what it adds, repetition, deviating start states
//   U   UPDATE: refused on every protected table (owner and service_role); every allowed lifecycle change still works
//   T   TRUNCATE: refused on every protected table
//   D   DELETE: refused while the village exists, passes together with the village; tax_cutover never; seeds by right
//   K   the four foreign-key cascades (first village, second village, both) and finance_orphan_cleanup
//   P   the eight functions of the game that update or delete in these tables work as before
//   N3  past balances compute the same after later actions
//   N6  a missing, disabled or changed guard is an integrity error; service_role can switch nothing off
//   H   the four wedding cases of migration 0193 under the guards
//   Z   the read-only state scripts (0195, 0193, 0189)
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
const OLD_INTEGRITY = "ec13cb939a5132dcef9d9cf356478fd4",
  NEW_INTEGRITY = "a5497074f87bac3946ae5aba0f91cdb1";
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

const ROW_TABLES = [
  "purchases",
  "charters",
  "encounters",
  "building_moves",
  "quest_claims",
  "market_sales",
  "wonder_finds",
  "tax_receipts",
] as const;
const ALL_TABLES = [
  "seeds",
  ...ROW_TABLES,
  "first_roads",
  "tax_cutover",
  "twin_works",
  "gifts",
  "referrals",
  "village_visits",
  "princely_tasks",
] as const;
const TRIGGERS = 47;

type Sql = postgres.Sql;
type V = { id: string; user: string };

d("0195 Wächter für alle Kasseneingänge (vollständiges Schema, echtes PostgreSQL)", () => {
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
  /** Fixture rows are written past the business guards (price, rank, distance): INSERT is not what 0195 guards. */
  const raw = (sql: Sql, run: (tx: postgres.TransactionSql) => Promise<unknown>) =>
    sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await run(tx);
    });
  const village = async (sql: Sql, created: number, pos: readonly [number, number]): Promise<V> => {
    const n = ++vn,
      id = uuid(n, "a"),
      user = uuid(n, "b");
    await raw(sql, async (tx) => {
      await tx`insert into auth.users (id, email) values (${user}, ${"u" + n + "@test"}) on conflict do nothing`;
      await tx`insert into public.seeds (id, name, owner, x, y, hue, created_at, user_id, realm) values (${id}, ${"Dorf" + n}, ${"S" + n}, ${pos[0]}, ${pos[1]}, 10, ${iso(created)}, ${user}, 'europe')`;
    });
    return { id, user };
  };
  const buy = (sql: Sql, v: V, item: string, at: number, cost = 0) =>
    raw(
      sql,
      (tx) =>
        tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.user}, ${item}, ${cost}, ${iso(at)})`,
    );
  const charter = (sql: Sql, v: V, path: string, at: number) =>
    raw(
      sql,
      (tx) =>
        tx`insert into public.charters (seed_id, user_id, path, created_at) values (${v.id}, ${v.user}, ${path}, ${iso(at)})`,
    );
  const road = (sql: Sql, a: V, b: V, at: number) =>
    raw(sql, async (tx) => {
      for (const [x, y] of [
        [a, b],
        [b, a],
      ] as const)
        await tx`insert into public.first_roads (seed_id, user_id, target_id, created_at) values (${x.id}, ${x.user}, ${y.id}, ${iso(at)})`;
    });
  /**
   * Two villages (a, b) with one row in every chest table: a's own bookings, and the four kinds of rows that tie a to b
   * (twin work, gift each way, referral, visit each way). Founded 30 days ago.
   */
  const world = async (sql: Sql) => {
    const now = Date.now(),
      t0 = now - 30 * D;
    const a = await village(sql, t0, [100, 100]),
      b = await village(sql, t0, [103, 100]);
    await charter(sql, a, "craft", t0 + 2 * D);
    await buy(sql, a, "school", t0 + 3 * D, 40);
    await buy(sql, a, "fisher", t0 + 4 * D, 30);
    await road(sql, a, b, t0 + 5 * D);
    await raw(sql, async (tx) => {
      const at = iso(t0 + 6 * D);
      for (let day = 1; day <= 5; day++)
        await tx`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at, version) values (${a.id}, ${day}, 5, 2, 7, ${iso(t0 + day * D)}, 1)`;
      await tx`insert into public.encounters (seed_id, user_id, event, choice, cost, created_at) values (${a.id}, ${a.user}, 'merchant', 'inn', 15, ${at})`;
      await tx`insert into public.building_moves (seed_id, user_id, item, x, y, cost, created_at) values (${a.id}, ${a.user}, 'school', 101, 101, 20, ${at})`;
      await tx`insert into public.quest_claims (seed_id, user_id, quest, reward, created_at) values (${a.id}, ${a.user}, 'q1', 25, ${at})`;
      await tx`insert into public.market_sales (seed_id, user_id, day, reward, created_at) values (${a.id}, ${a.user}, ${iso(t0 + 6 * D).slice(0, 10)}, 12, ${at})`;
      await tx`insert into public.wonder_finds (seed_id, site, realm, first, reward, created_at) values (${a.id}, 'w1', 'europe', true, 50, ${at})`;
      await tx`insert into public.twin_works (seed_id, partner_id, user_id, work, cost, created_at) values (${a.id}, ${b.id}, ${a.user}, 'bridge', 30, ${at})`;
      await tx`insert into public.twin_works (seed_id, partner_id, user_id, work, cost, created_at) values (${b.id}, ${a.id}, ${b.user}, 'bridge', 30, ${at})`;
      await tx`insert into public.gifts (from_seed, to_seed, user_id, kind, amount, note, created_at) values (${a.id}, ${b.id}, ${a.user}, 'gift', 10, 0, ${at})`;
      await tx`insert into public.gifts (from_seed, to_seed, user_id, kind, amount, note, created_at) values (${b.id}, ${a.id}, ${b.user}, 'gift', 20, 0, ${at})`;
      await tx`insert into public.referrals (referrer_seed, referee_seed, referee_user, reward, created_at) values (${a.id}, ${b.id}, ${b.user}, 50, ${at})`;
      await tx`insert into public.village_visits (visitor_seed, visited_seed, reward, created_at) values (${a.id}, ${b.id}, 5, ${at})`;
      await tx`insert into public.village_visits (visitor_seed, visited_seed, reward, created_at) values (${b.id}, ${a.id}, 5, ${at})`;
      await tx`insert into public.princely_tasks (seed_id, step, task, reward, accepted_at, done_at) values (${a.id}, 1, 'court', 60, ${at}, ${at})`;
      await tx`insert into public.princely_tasks (seed_id, step, task, reward, accepted_at) values (${a.id}, 2, 'road', 80, ${at})`;
    });
    return { a, b, now, t0 };
  };
  const asService = <T>(sql: Sql, run: (tx: postgres.TransactionSql) => Promise<T>) =>
    sql.begin(async (tx) => {
      await tx`set local role service_role`;
      return run(tx);
    });
  const both = async (sql: Sql, stmt: string) => [
    await err(sql.unsafe(stmt)),
    await err(asService(sql, (tx) => tx.unsafe(stmt))),
  ];
  const rows = async (sql: Sql, table: string) =>
    (
      await sql.unsafe(
        `select coalesce(md5(string_agg(x::text, '|' order by x::text)), '') h, count(*)::int n from public.${table} x`,
      )
    )[0] as unknown as { h: string; n: number };
  const data = async (sql: Sql) =>
    JSON.stringify(await Promise.all(ALL_TABLES.map((t) => rows(sql, t))));
  const count = async (sql: Sql, table: string, where = "true") =>
    Number((await sql.unsafe(`select count(*) n from public.${table} where ${where}`))[0]!["n"]);
  const integrity = async (sql: Sql) =>
    Object.fromEntries(
      (await sql`select pruefung, fehler from public.economy_integrity_check()`).map((r) => [
        String(r["pruefung"]),
        Number(r["fehler"]),
      ]),
    );
  const GUARDS = Object.fromEntries([
    ...ALL_TABLES.map((t) => [`waechter_${t}`, 0]),
    ["waechter_umgehung", 0],
  ]) as Record<string, number>;
  const guards = async (sql: Sql) => {
    const all = await integrity(sql);
    return Object.fromEntries(Object.keys(GUARDS).map((k) => [k, all[k]]));
  };
  const balance = async (sql: Sql, v: V) =>
    Number((await sql`select public.village_balance(${v.id}) b`)[0]!["b"]);
  /** The catalogue picture a migration may change: functions and triggers with their full definitions, and table rights. */
  const catalogue = async (sql: Sql) => ({
    functions: Object.fromEntries(
      (
        await sql`select p.oid::regprocedure::text sig, md5(p.prosrc) || '|' || p.prosecdef::text || '|' || coalesce(array_to_string(p.proconfig, ','), '') || '|' || coalesce(p.proacl::text, '') def
        from pg_proc p where p.pronamespace = 'public'::regnamespace`
      ).map((r) => [String(r["sig"]), String(r["def"])]),
    ),
    triggers: Object.fromEntries(
      (
        await sql`select c.relname || '.' || t.tgname k, pg_get_triggerdef(t.oid) || '|' || t.tgenabled::text def
        from pg_trigger t join pg_class c on c.oid = t.tgrelid where c.relnamespace = 'public'::regnamespace and not t.tgisinternal`
      ).map((r) => [String(r["k"]), String(r["def"])]),
    ),
    rights: Object.fromEntries(
      (
        await sql`select table_name || '.' || grantee k, string_agg(privilege_type, ',' order by privilege_type) v from information_schema.role_table_grants
        where table_schema = 'public' and grantee in ('anon', 'authenticated', 'service_role') group by 1`
      ).map((r) => [String(r["k"]), String(r["v"])]),
    ),
  });
  const runFile = async (name: string) => {
    const notices: string[] = [],
      c = connect(name, notices);
    return { result: await err(c.unsafe(migration(TAG))), notices };
  };
  const abandon = (sql: Sql, v: V) =>
    sql.begin(async (tx) => {
      await tx.unsafe(`set local test.uid = '${v.user}'`);
      await tx`select public.abandon_village(${v.id})`;
    });
  const purge = (sql: Sql, v: V) => sql`select public.purge_user_data(${v.user})`;

  it("F form: ONE DO statement without an EXCEPTION part or a statement breakpoint; journal entry 195 after 0194; no data statement, no session switch; one trigger set per table", () => {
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
      "current_setting",
      "pg_temp",
    ])
      expect(code.includes(bad), bad).toBe(false);
    for (const t of ALL_TABLES) {
      expect(
        code.includes(
          `CREATE TRIGGER economy_input_immutable AFTER UPDATE ON public.${t} FOR EACH ROW`,
        ),
        t,
      ).toBe(true);
      expect(
        code.includes(
          `CREATE TRIGGER economy_input_no_truncate BEFORE TRUNCATE ON public.${t} FOR EACH STATEMENT`,
        ),
        t,
      ).toBe(true);
      expect(
        code.includes(
          `CREATE CONSTRAINT TRIGGER economy_input_delete_guard AFTER DELETE ON public.${t} DEFERRABLE INITIALLY DEFERRED FOR EACH ROW`,
        ),
        t,
      ).toBe(t !== "seeds");
    }
    expect((code.match(/^ {2}CREATE (CONSTRAINT )?TRIGGER economy_input_/gm) ?? []).length).toBe(
      TRIGGERS,
    );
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

  it("M the migration adds exactly four functions and 47 triggers, takes DELETE on seeds from the three game roles and extends the integrity check by its own rows — nothing else changes, no row is touched; a second run does nothing; a deviating start state is refused whole", async () => {
    const { sql, name } = await fresh("m", PREV);
    const w = await world(sql);
    const before = await catalogue(sql),
      dataBefore = await data(sql),
      oldRows = await integrity(sql),
      chest = await balance(sql, w.a);
    expect(Object.keys(oldRows).length).toBe(9);
    const oldBody = String(
      (
        await sql`select prosrc from pg_proc where oid = 'public.economy_integrity_check()'::regprocedure`
      )[0]!["prosrc"],
    );

    const first = await runFile(name);
    expect(first.result).toBe("ok");
    expect(first.notices.join("\n")).toMatch(
      /0195: fertig – vier Funktionen, 47 Wächter auf 16 Tabellen, Integritätsprüfung erweitert \(waechter_umgehung: 0\)/,
    );
    const after = await catalogue(sql);
    expect(
      Object.keys(after.functions)
        .filter((k) => !(k in before.functions))
        .sort(),
    ).toEqual([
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
    const added = Object.keys(after.triggers)
      .filter((k) => !(k in before.triggers))
      .sort();
    expect(added.length).toBe(TRIGGERS);
    expect(added).toEqual(
      ALL_TABLES.flatMap((t) => [
        `${t}.economy_input_immutable`,
        `${t}.economy_input_no_truncate`,
        ...(t === "seeds" ? [] : [`${t}.economy_input_delete_guard`]),
      ]).sort(),
    );
    expect(
      Object.keys(before.triggers).filter((k) => after.triggers[k] !== before.triggers[k]),
    ).toEqual([]);
    // rights: exactly DELETE on seeds is gone for the three roles
    const rightsChanged = Object.keys(before.rights)
      .filter((k) => after.rights[k] !== before.rights[k])
      .sort();
    expect(rightsChanged).toEqual(["seeds.anon", "seeds.authenticated", "seeds.service_role"]);
    for (const k of rightsChanged)
      expect(after.rights[k], k).toBe(
        before.rights[k]!.split(",")
          .filter((p) => p !== "DELETE")
          .join(","),
      );
    // the integrity check: the former body character for character, then one line; rights, SECURITY DEFINER, search_path kept
    const fn = (
      await sql`select prosrc, md5(prosrc) m, prosecdef, proconfig, provolatile, proacl::text acl from pg_proc where oid = 'public.economy_integrity_check()'::regprocedure`
    )[0]!;
    expect(fn["prosrc"]).toBe(
      oldBody + "  UNION ALL SELECT g.pruefung, g.fehler FROM public.economy_guard_check() g\n",
    );
    expect(fn["m"]).toBe(NEW_INTEGRITY);
    expect([fn["prosecdef"], fn["proconfig"], fn["provolatile"]]).toEqual([
      true,
      ["search_path=public"],
      "s",
    ]);
    expect(String(fn["acl"])).toBe(before.functions["economy_integrity_check()"]!.split("|")[3]);
    expect(await integrity(sql)).toEqual({ ...oldRows, ...GUARDS });
    expect(Object.keys(await integrity(sql)).length).toBe(26);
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
    expect(await balance(sql, w.a)).toBe(chest);

    const again = await runFile(name);
    expect(again.result).toBe("ok");
    expect(again.notices.join("\n")).toMatch(/0195: bereits eingespielt/);
    expect(await catalogue(sql)).toEqual(after);

    await sql`drop trigger economy_input_immutable on public.seeds`;
    const partial = await catalogue(sql);
    expect((await runFile(name)).result).toMatch(
      /0195: Ausgangszustand nicht wie erwartet \(schon vorhandene Wächter-Objekte: 50 von 51/,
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

  it("U UPDATE is refused on every protected table for the owner and for service_role alike and leaves every row as it was — a booked amount, an instant, a village, also an update that changes nothing; exactly the lifecycle changes still work", async () => {
    const { sql } = await fresh("u");
    const w = await world(sql),
      before = await data(sql);
    const a = `'${w.a.id}'`,
      b = `'${w.b.id}'`;
    const FORBIDDEN: [string, RegExp][] = [
      // whole rows: also an update that changes nothing
      ...ROW_TABLES.map((t): [string, RegExp] => [
        `update public.${t} set seed_id = seed_id where seed_id = ${a}`,
        new RegExp(`economy input is immutable: ${t}`),
      ]),
      [
        `update public.purchases set cost = cost - 1 where seed_id = ${a} and item = 'school'`,
        /immutable: purchases/,
      ],
      [
        `update public.purchases set created_at = created_at - interval '1 day' where seed_id = ${a} and item = 'school'`,
        /immutable: purchases/,
      ],
      [
        `update public.purchases set item = 'guildhall' where seed_id = ${a} and item = 'school'`,
        /immutable: purchases/,
      ],
      [
        `update public.purchases set seed_id = ${b} where seed_id = ${a} and item = 'school'`,
        /immutable: purchases/,
      ],
      [
        `update public.purchases set user_id = '${w.b.user}' where seed_id = ${a} and item = 'school'`,
        /immutable: purchases/,
      ],
      [
        `update public.purchases set id = gen_random_uuid() where seed_id = ${a} and item = 'school'`,
        /immutable: purchases/,
      ],
      [`update public.charters set path = 'trade' where seed_id = ${a}`, /immutable: charters/],
      [`update public.encounters set cost = 0 where seed_id = ${a}`, /immutable: encounters/],
      [
        `update public.building_moves set cost = 0 where seed_id = ${a}`,
        /immutable: building_moves/,
      ],
      [
        `update public.quest_claims set reward = 500 where seed_id = ${a}`,
        /immutable: quest_claims/,
      ],
      [
        `update public.market_sales set reward = 500 where seed_id = ${a}`,
        /immutable: market_sales/,
      ],
      [
        `update public.wonder_finds set reward = 500 where seed_id = ${a}`,
        /immutable: wonder_finds/,
      ],
      [
        `update public.tax_receipts set income = 500 where seed_id = ${a} and day = 1`,
        /immutable: tax_receipts/,
      ],
      [
        `update public.first_roads set created_at = created_at - interval '1 day' where seed_id = ${a}`,
        /immutable: first_roads/,
      ],
      [
        `update public.first_roads set target_id = seed_id where seed_id = ${a}`,
        /immutable: first_roads/,
      ],
      [`update public.tax_cutover set at = at - interval '1 day'`, /immutable: tax_cutover/],
      // seeds: the six fixed columns
      [`update public.seeds set x = x + 1 where id = ${a}`, /immutable: seeds\.x/],
      [`update public.seeds set y = y + 1 where id = ${a}`, /immutable: seeds\.y/],
      [
        `update public.seeds set created_at = created_at - interval '1 day' where id = ${a}`,
        /immutable: seeds\.created_at/,
      ],
      [`update public.seeds set realm = 'lab' where id = ${a}`, /immutable: seeds\.realm/],
      [`update public.seeds set user_id = null where id = ${a}`, /immutable: seeds\.user_id/],
      [
        `update public.seeds set user_id = gen_random_uuid() where id = ${a}`,
        /immutable: seeds\.user_id/,
      ],
      [`update public.seeds set name = 'X', x = x + 1 where id = ${a}`, /immutable: seeds\.x/],
      // twin works: money, instant, village; the partner only through the cascade
      [`update public.twin_works set cost = 0 where seed_id = ${a}`, /immutable: twin_works/],
      [
        `update public.twin_works set created_at = now() where seed_id = ${a}`,
        /immutable: twin_works/,
      ],
      [
        `update public.twin_works set seed_id = ${b} where seed_id = ${a}`,
        /immutable: twin_works|duplicate key/,
      ],
      [
        `update public.twin_works set partner_id = null where seed_id = ${a}`,
        /twin_works\.partner_id is emptied only when its village is deleted/,
      ],
      [
        `update public.twin_works set partner_id = ${a} where seed_id = ${a}`,
        /twin_works\.partner_id is emptied only/,
      ],
      // gifts and referrals
      [`update public.gifts set amount = 500 where from_seed = ${a}`, /immutable: gifts/],
      [`update public.gifts set created_at = now() where from_seed = ${a}`, /immutable: gifts/],
      [`update public.gifts set kind = 'aid' where from_seed = ${a}`, /immutable: gifts/],
      [
        `update public.gifts set from_seed = null where from_seed = ${a}`,
        /gifts\.from_seed is emptied only/,
      ],
      [
        `update public.gifts set to_seed = null where from_seed = ${a}`,
        /gifts\.to_seed is emptied only/,
      ],
      [
        `update public.gifts set to_seed = ${a} where from_seed = ${a}`,
        /gifts\.to_seed is emptied only/,
      ],
      [
        `update public.gifts set from_seed = null, to_seed = null where from_seed = ${a}`,
        /gifts\.(from|to)_seed is emptied only/,
      ],
      [
        `update public.referrals set reward = 500 where referrer_seed = ${a}`,
        /immutable: referrals/,
      ],
      [
        `update public.referrals set referrer_seed = null where referrer_seed = ${a}`,
        /referrals\.referrer_seed is emptied only/,
      ],
      [
        `update public.referrals set referee_seed = null where referrer_seed = ${a}`,
        /referrals\.referee_seed is emptied only/,
      ],
      // visits
      [
        `update public.village_visits set reward = 500 where visitor_seed = ${a}`,
        /immutable: village_visits/,
      ],
      [
        `update public.village_visits set created_at = now() where visitor_seed = ${a}`,
        /immutable: village_visits/,
      ],
      [
        `update public.village_visits set visitor_seed = ${b} where visitor_seed = ${a}`,
        /immutable: village_visits|duplicate key/,
      ],
      [
        `update public.village_visits set visited_seed = null where visitor_seed = ${a}`,
        /village_visits\.visited_seed is emptied only/,
      ],
      // princely tasks: a booked task not at all; an open one keeps reward and village, and is closed only "now"
      [
        `update public.princely_tasks set reward = 500 where seed_id = ${a} and step = 1`,
        /princely_tasks is booked/,
      ],
      [
        `update public.princely_tasks set done_at = null where seed_id = ${a} and step = 1`,
        /princely_tasks is booked/,
      ],
      [
        `update public.princely_tasks set done_at = now() where seed_id = ${a} and step = 1`,
        /princely_tasks is booked/,
      ],
      [
        `update public.princely_tasks set task = 'court' where seed_id = ${a} and step = 1`,
        /princely_tasks is booked/,
      ],
      [
        `update public.princely_tasks set reward = 500 where seed_id = ${a} and step = 2`,
        /immutable: princely_tasks\.reward/,
      ],
      [
        `update public.princely_tasks set seed_id = ${b} where seed_id = ${a} and step = 2`,
        /immutable: princely_tasks\.seed_id/,
      ],
      [
        `update public.princely_tasks set done_at = now() - interval '10 days' where seed_id = ${a} and step = 2`,
        /princely_tasks\.done_at is set to the time of the booking only/,
      ],
      [
        `update public.princely_tasks set done_at = now(), reward = 500 where seed_id = ${a} and step = 2`,
        /immutable: princely_tasks\.reward/,
      ],
    ];
    for (const [stmt, message] of FORBIDDEN) {
      const [owner, service] = await both(sql, stmt);
      expect(owner, `owner: ${stmt}`).toMatch(message);
      expect(service, `service_role: ${stmt}`).toMatch(message);
    }
    expect(await data(sql)).toBe(before);

    // the lifecycle changes that stay: every one as service_role (the trusted server)
    const ALLOWED = [
      `update public.seeds set name = 'Neuer Name', renamed_at = now(), owner = 'Neu', hue = 20, mayor_age = 40, mayor_traits = array['kind'] where id = ${a}`,
      `update public.seeds set user_id = user_id, x = x, realm = realm where id = ${a}`,
      `update public.village_visits set last_at = now() where visitor_seed = ${a}`,
      `update public.princely_tasks set task = 'court', accepted_at = now(), swapped_at = now() where seed_id = ${a} and step = 2`,
      `update public.princely_tasks set done_at = now() where seed_id = ${a} and step = 2`,
    ];
    for (const stmt of ALLOWED)
      expect(await err(asService(sql, (tx) => tx.unsafe(stmt))), stmt).toBe("ok");
    expect(
      await err(
        sql.unsafe(
          `update public.princely_tasks set task = 'road' where seed_id = ${a} and step = 2`,
        ),
      ),
      "closed now",
    ).toMatch(/princely_tasks is booked/);
    expect(await count(sql, "princely_tasks", `seed_id = ${a} and done_at is not null`)).toBe(2);
    // every function of the schema that updates one of the sixteen tables — the list this test was written against
    const fns = (
      await sql`select p.oid::regprocedure::text sig from pg_proc p where p.pronamespace = 'public'::regnamespace
        and p.prosrc ~* ${"update\\s+(only\\s+)?(public\\.)?(" + ALL_TABLES.join("|") + ")\\M"}`
    )
      .map((r) => String(r["sig"]))
      .sort();
    expect(fns).toEqual(
      [
        "claim_visit(uuid,uuid)",
        "princely_audience(uuid)",
        "princely_swap(uuid)",
        "rename_seed(uuid,text)",
        "update_mayor(uuid,text,text,integer,text[])",
      ].sort(),
    );
  }, 300000);

  it("T TRUNCATE is refused on every protected table — alone, with RESTART IDENTITY, several at once and through TRUNCATE seeds CASCADE; for the owner and for service_role", async () => {
    const { sql } = await fresh("t");
    await world(sql);
    const before = await data(sql);
    const stmts = [
      ...ALL_TABLES.filter((t) => t !== "seeds").map((t) => `truncate public.${t}`),
      "truncate public.purchases restart identity",
      "truncate public.first_roads, public.purchases, public.charters, public.gifts",
      "truncate public.seeds cascade",
      `truncate ${ALL_TABLES.map((t) => "public." + t).join(", ")} cascade`,
    ];
    for (const stmt of stmts) {
      const [owner, service] = await both(sql, stmt);
      expect(owner, `owner: ${stmt}`).toMatch(
        /economy input is kept: [a-z_]+ cannot be truncated|cannot truncate a table referenced in a foreign key constraint/,
      );
      if (!stmt.includes("gifts") || stmt.includes("cascade") || stmt.includes(","))
        expect(
          await err(sql.unsafe(stmt + (stmt.includes("cascade") ? "" : " cascade"))),
          `owner, cascade: ${stmt}`,
        ).toMatch(/economy input is kept: [a-z_]+ cannot be truncated/);
      expect(service, `service_role: ${stmt}`).toMatch(
        /cannot be truncated|permission denied|cannot truncate a table referenced/,
      );
    }
    expect(await data(sql)).toBe(before);
  }, 300000);

  it("D DELETE: while the village exists every lone delete fails at the end of the transaction (or at once when the check is pulled forward) and removes nothing; together with the village it passes — for every table; tax_cutover never; a village itself only by its owner functions", async () => {
    const { sql } = await fresh("d");
    const w = await world(sql),
      before = await data(sql);
    const a = `'${w.a.id}'`;
    const LONE: [string, string, RegExp][] = [
      ...ROW_TABLES.map((t): [string, string, RegExp] => [
        t,
        `seed_id = ${a}`,
        new RegExp(`${t} rows leave only with their village`),
      ]),
      ["twin_works", `seed_id = ${a}`, /twin_works rows leave only with their village/],
      [
        "village_visits",
        `visitor_seed = ${a}`,
        /village_visits rows leave only with their village/,
      ],
      ["princely_tasks", `seed_id = ${a}`, /princely_tasks rows leave only with their village/],
      [
        "first_roads",
        `seed_id = ${a} or target_id = ${a}`,
        /first_roads rows leave only with one of their villages/,
      ],
      ["gifts", `from_seed = ${a}`, /gifts rows are removed only when both villages are gone/],
      [
        "referrals",
        `referrer_seed = ${a}`,
        /referrals rows are removed only when both villages are gone/,
      ],
      ["tax_cutover", "true", /tax_cutover rows are never deleted/],
    ];
    for (const [table, where, message] of LONE) {
      const [owner, service] = await both(sql, `delete from public.${table} where ${where}`);
      expect(owner, `owner: ${table}`).toMatch(message);
      expect(service, `service_role: ${table}`).toMatch(message);
      // inside a longer transaction the rows are gone only until its end; the check cannot be pushed past it
      expect(
        await err(
          sql.begin(async (tx) => {
            await tx.unsafe(`delete from public.${table} where ${where}`);
            await tx`set constraints all deferred`;
            expect(
              Number(
                (await tx.unsafe(`select count(*) n from public.${table} where ${where}`))[0]!["n"],
              ),
              table,
            ).toBe(0);
          }),
        ),
        table,
      ).toMatch(message);
      expect(
        await err(
          sql.begin(async (tx) => {
            await tx`set constraints all immediate`;
            await tx.unsafe(`delete from public.${table} where ${where}`);
          }),
        ),
        table,
      ).toMatch(message);
    }
    expect(await data(sql)).toBe(before);
    // a village: the game roles have no DELETE on seeds any more; the owner functions still delete (P)
    expect(
      await err(asService(sql, (tx) => tx.unsafe(`delete from public.seeds where id = ${a}`))),
    ).toMatch(/permission denied for table seeds/);
    expect(await count(sql, "seeds", `id = ${a}`)).toBe(1);
    // together with the village, rows first — the order the game's functions use — every table at once
    const WITH_VILLAGE = LONE.filter(([t]) => !["gifts", "referrals", "tax_cutover"].includes(t));
    await sql.begin(async (tx) => {
      for (const [table, where] of WITH_VILLAGE)
        await tx.unsafe(`delete from public.${table} where ${where}`);
      await tx.unsafe(`delete from public.seeds where id = ${a}`);
    });
    for (const [table, where] of WITH_VILLAGE)
      expect(await count(sql, table, where), table).toBe(0);
    expect(await count(sql, "tax_cutover")).toBe(1);
    expect(await count(sql, "road_archive", `seed_id = '${w.b.id}'`)).toBe(1); // 0189: the survivor's finished road went into the archive
    // the foreign-key cascade alone (tables with ON DELETE CASCADE)
    const c = await village(sql, w.t0, [120, 120]);
    await buy(sql, c, "school", w.t0 + D);
    await charter(sql, c, "farm", w.t0 + 2 * D);
    await raw(
      sql,
      (tx) =>
        tx`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at, version) values (${c.id}, 1, 5, 2, 7, ${iso(w.t0 + D)}, 1)`,
    );
    expect(await err(sql`delete from public.seeds where id = ${c.id}`)).toBe("ok");
    expect([
      await count(sql, "purchases", `seed_id = '${c.id}'`),
      await count(sql, "charters", `seed_id = '${c.id}'`),
      await count(sql, "tax_receipts", `seed_id = '${c.id}'`),
    ]).toEqual([0, 0, 0]);
    expect(Object.values(await integrity(sql)).every((n) => n === 0)).toBe(true);
  }, 300000);

  it("K the four foreign-key cascades: deleting the first village empties exactly its side and keeps the survivor's money rows and balance; deleting the second removes what belongs to nobody (finance_orphan_cleanup); a direct emptying of the same columns stays refused", async () => {
    for (const how of ["abandon", "purge"] as const) {
      const { sql } = await fresh(`k_${how}`);
      const w = await world(sql);
      const a = `'${w.a.id}'`,
        b = `'${w.b.id}'`;
      const money = async (v: V) =>
        (
          await sql`select
          (select coalesce(sum(case when to_seed = ${v.id} then amount else -amount end), 0) from public.gifts where to_seed = ${v.id} or from_seed = ${v.id})::int gifts,
          (select coalesce(sum(reward), 0) from public.referrals where referrer_seed = ${v.id} or referee_seed = ${v.id})::int referrals,
          (select coalesce(sum(reward), 0) from public.village_visits where visitor_seed = ${v.id})::int visits,
          (select coalesce(sum(cost), 0) from public.twin_works where seed_id = ${v.id})::int twin`
        )[0]!;
      const bBefore = await money(w.b);
      expect(bBefore).toEqual({ gifts: -10, referrals: 50, visits: 5, twin: 30 });
      // the survivor's chest of the past (the road it loses now stays in its archive)
      const past = iso(w.now - H);
      const chestBefore = Number(
        (await sql`select public.village_balance_walk(${w.b.id}, ${iso(w.t0)}, ${past}) v`)[0]![
          "v"
        ],
      );

      // first village
      await (how === "abandon" ? abandon(sql, w.a) : purge(sql, w.a));
      expect(await count(sql, "seeds", `id = ${a}`)).toBe(0);
      expect(await money(w.b), "the survivor's own money rows").toEqual(bBefore);
      expect(
        Number(
          (await sql`select public.village_balance_walk(${w.b.id}, ${iso(w.t0)}, ${past}) v`)[0]![
            "v"
          ],
        ),
      ).toBe(chestBefore);
      expect(
        (await sql`select from_seed, to_seed, amount from public.gifts order by amount`).map(
          (r) => [r["from_seed"], r["to_seed"], r["amount"]],
        ),
      ).toEqual([
        [null, w.b.id, 10],
        [w.b.id, null, 20],
      ]);
      expect(
        (await sql`select referrer_seed, referee_seed, reward from public.referrals`).map((r) => [
          r["referrer_seed"],
          r["referee_seed"],
          r["reward"],
        ]),
      ).toEqual([[null, w.b.id, 50]]);
      expect(
        (await sql`select visitor_seed, visited_seed from public.village_visits`).map((r) => [
          r["visitor_seed"],
          r["visited_seed"],
        ]),
      ).toEqual([[w.b.id, null]]);
      expect(
        (await sql`select seed_id, partner_id from public.twin_works`).map((r) => [
          r["seed_id"],
          r["partner_id"],
        ]),
      ).toEqual([[w.b.id, null]]);
      // the survivor's rows are as immutable as before; what the cascade did cannot be done by hand for a living village
      for (const stmt of [
        `update public.gifts set to_seed = null where to_seed = ${b}`,
        `update public.gifts set from_seed = null where from_seed = ${b}`,
        `update public.gifts set from_seed = ${b} where from_seed is null`,
        `update public.referrals set referee_seed = null where referee_seed = ${b}`,
        `update public.village_visits set visited_seed = ${b} where visited_seed is null`,
        `update public.twin_works set partner_id = ${b} where partner_id is null`,
        `update public.gifts set amount = 1 where to_seed = ${b}`,
      ]) {
        const [owner, service] = await both(sql, stmt);
        expect(owner, stmt).toMatch(/economy input is immutable/);
        expect(service, stmt).toMatch(/economy input is immutable/);
      }
      for (const stmt of [
        `delete from public.gifts where to_seed = ${b}`,
        `delete from public.referrals where referee_seed = ${b}`,
      ])
        expect((await both(sql, stmt)).join(" / "), stmt).toMatch(
          /removed only when both villages are gone.*removed only when both villages are gone/,
        );
      expect(Object.values(await integrity(sql)).every((n) => n === 0)).toBe(true);

      // second village: gifts and referrals now belong to nobody and are cleaned up; visits and twin works leave with their village
      await (how === "abandon" ? abandon(sql, w.b) : purge(sql, w.b));
      expect([
        await count(sql, "gifts"),
        await count(sql, "referrals"),
        await count(sql, "village_visits"),
        await count(sql, "twin_works"),
        await count(sql, "seeds", `id in (${a}, ${b})`),
      ]).toEqual([0, 0, 0, 0, 0]);
      expect(Object.values(await integrity(sql)).every((n) => n === 0)).toBe(true);

      // both villages in ONE transaction
      const v = await world(sql);
      await sql.begin(async (tx) => {
        await tx`select public.purge_user_data(${v.a.user})`;
        await tx`select public.purge_user_data(${v.b.user})`;
      });
      expect([
        await count(sql, "gifts"),
        await count(sql, "referrals"),
        await count(sql, "village_visits"),
        await count(sql, "twin_works"),
      ]).toEqual([0, 0, 0, 0]);
    }
  }, 600000);

  it("P the functions of the game that update or delete in the protected tables work as before: abandon_village, purge_user_data, rename_seed, update_mayor, claim_visit, princely_audience, princely_swap, and finance_orphan_cleanup inside the cascade", async () => {
    const { sql } = await fresh("p");
    const w = await world(sql);
    const as = <T>(v: V, run: (tx: postgres.TransactionSql) => Promise<T>) =>
      sql.begin(async (tx) => {
        await tx.unsafe(`set local test.uid = '${v.user}'`);
        await tx`set local role authenticated`;
        return run(tx);
      });
    // none of these may fail on a guard (their own business rules may refuse — that is not what this test is about)
    const calls: [string, () => Promise<string>][] = [
      [
        "rename_seed",
        () => err(as(w.a, (tx) => tx`select public.rename_seed(${w.a.id}, 'Neustadt')`)),
      ],
      [
        "update_mayor",
        () =>
          err(
            as(
              w.a,
              (tx) =>
                tx`select public.update_mayor(${w.a.id}, 'Schulze Anna', 'f', 44, array[]::text[])`,
            ),
          ),
      ],
      [
        "claim_visit",
        () => err(as(w.a, (tx) => tx`select public.claim_visit(${w.a.id}, ${w.b.id})`)),
      ],
      ["princely_swap", () => err(as(w.a, (tx) => tx`select public.princely_swap(${w.a.id})`))],
      [
        "princely_audience",
        () => err(as(w.a, (tx) => tx`select public.princely_audience(${w.a.id})`)),
      ],
    ];
    const visitBefore = (
      await sql`select reward, created_at from public.village_visits where visitor_seed = ${w.a.id}`
    )[0]!;
    const booked = JSON.stringify(
      await sql`select * from public.princely_tasks where seed_id = ${w.a.id} and step = 1`,
    );
    for (const [name, call] of calls) expect(await call(), name).not.toMatch(/economy input/);
    const visitAfter = (
      await sql`select reward, created_at from public.village_visits where visitor_seed = ${w.a.id}`
    )[0]!;
    expect([visitAfter["reward"], String(visitAfter["created_at"])]).toEqual([
      visitBefore["reward"],
      String(visitBefore["created_at"]),
    ]);
    expect(
      JSON.stringify(
        await sql`select * from public.princely_tasks where seed_id = ${w.a.id} and step = 1`,
      ),
    ).toBe(booked);
    expect(
      Number(
        (
          await sql`select reward from public.princely_tasks where seed_id = ${w.a.id} and step = 2`
        )[0]!["reward"],
      ),
    ).toBe(80);
    // the two control tables stay as they were: wedding_settle advances the settlement (insert, then the upsert's update),
    // wedding_quarantine_release closes a quarantine — both as the trusted server
    await raw(
      sql,
      (tx) =>
        tx`insert into public.wedding_receipts (seed_id, wedding_index, occurred_at, dowry, is_grand, is_town, version, next_at)
          values (${w.a.id}, 1, ${iso(w.t0 + 8 * D)}, 30, false, false, 1, ${iso(w.now + 5 * D)})`,
    );
    const settle = (through: number) =>
      err(
        asService(
          sql,
          (tx) =>
            tx`select public.wedding_settle(${w.a.id}, ${tx.json([] as never)}, ${iso(through)})`,
        ),
      );
    expect([await settle(w.now - 2 * D), await settle(w.now - D)]).toEqual(["ok", "ok"]);
    expect(
      await count(
        sql,
        "wedding_settlement",
        `seed_id = '${w.a.id}' and settled_through = '${iso(w.now - D)}'`,
      ),
    ).toBe(1);
    await sql`insert into public.wedding_quarantine (seed_id, reason) values (${w.a.id}, 'verify_failed')`;
    expect(
      await err(
        asService(
          sql,
          (tx) =>
            tx`select public.wedding_quarantine_release(${w.a.id}, 'Test: Freigabe unter den Wächtern von 0195')`,
        ),
      ),
    ).toBe("ok");
    expect(
      await count(sql, "wedding_quarantine", `seed_id = '${w.a.id}' and released_at is not null`),
    ).toBe(1);
    // abandon_village as the owner; a stranger cannot
    expect(await err(as(w.b, (tx) => tx`select public.abandon_village(${w.a.id})`))).not.toBe("ok");
    expect(await count(sql, "seeds", `id = '${w.a.id}'`)).toBe(1);
    const neighbourBefore = (
      await sql.unsafe(
        `select t, dowry from public.village_wedding_list('${w.b.id}', now(), ${FOOD}) order by t`,
      )
    ).map((r) => [String(r["t"]), Number(r["dowry"])]);
    expect(await err(as(w.a, (tx) => tx`select public.abandon_village(${w.a.id})`))).toBe("ok");
    for (const t of [...ROW_TABLES, "princely_tasks"])
      expect(await count(sql, t, `seed_id = '${w.a.id}'`), t).toBe(0);
    expect([
      await count(sql, "seeds", `id = '${w.a.id}'`),
      await count(sql, "first_roads"),
      await count(sql, "road_archive", `seed_id = '${w.b.id}'`),
    ]).toEqual([0, 0, 1]);
    const neighbourAfter = (
      await sql.unsafe(
        `select t, dowry from public.village_wedding_list('${w.b.id}', now(), ${FOOD}) order by t`,
      )
    ).map((r) => [String(r["t"]), Number(r["dowry"])]);
    expect(neighbourAfter.slice(0, neighbourBefore.length)).toEqual(neighbourBefore);
    // purge_user_data as the trusted server (service_role)
    expect(await err(asService(sql, (tx) => tx`select public.purge_user_data(${w.b.user})`))).toBe(
      "ok",
    );
    expect([
      await count(sql, "seeds", `id = '${w.b.id}'`),
      await count(sql, "gifts"),
      await count(sql, "referrals"),
      await count(sql, "twin_works"),
      await count(sql, "village_visits"),
    ]).toEqual([0, 0, 0, 0, 0]);
    expect(Object.values(await integrity(sql)).every((n) => n === 0)).toBe(true);
    // the list of deleting functions this test was written against
    const fns = (
      await sql`select p.oid::regprocedure::text sig from pg_proc p where p.pronamespace = 'public'::regnamespace
        and p.prosrc ~* ${"delete\\s+from\\s+(only\\s+)?(public\\.)?(" + ALL_TABLES.join("|") + ")\\M"}`
    )
      .map((r) => String(r["sig"]))
      .sort();
    expect(fns).toEqual([
      "abandon_village(uuid)",
      "finance_orphan_cleanup()",
      "purge_user_data(uuid)",
    ]);
  }, 300000);

  it("N3 past balances, wealth and wedding calendars compute the same again and again, also after later bookings of every kind, a later road and the loss of two neighbours", async () => {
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
    expect(
      new Set((JSON.parse(first) as { chest: number[] }).chest).size,
      "the chest moves over the past",
    ).toBeGreaterThan(3);
    for (let i = 0; i < 20; i++) expect(await picture(), `repetition ${i}`).toBe(first);
    // later bookings of every kind, all dated now (the game's guards set created_at themselves)
    await buy(sql, w.a, "guildhall", w.now, 100);
    await buy(sql, w.a, "hunter", w.now, 30);
    await road(sql, w.a, c, w.now);
    await charter(sql, e, "trade", w.now);
    await road(sql, w.a, e, w.now);
    await raw(sql, async (tx) => {
      const at = iso(w.now);
      await tx`insert into public.encounters (seed_id, user_id, event, choice, cost, created_at) values (${w.a.id}, ${w.a.user}, 'fair', 'visit', 20, ${at})`;
      await tx`insert into public.gifts (from_seed, to_seed, user_id, kind, amount, note, created_at) values (${c.id}, ${w.a.id}, ${c.user}, 'gift', 40, 0, ${at})`;
      await tx`insert into public.quest_claims (seed_id, user_id, quest, reward, created_at) values (${w.a.id}, ${w.a.user}, 'q2', 25, ${at})`;
      await tx`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at, version) values (${w.a.id}, 30, 5, 2, 9, ${at}, 1)`;
    });
    expect(await picture(), "after later bookings").toBe(first);
    await purge(sql, w.b); // the road neighbour, gift partner, referee, visitor and twin partner of the past is deleted
    expect(await picture(), "after the neighbour is gone").toBe(first);
    await purge(sql, c);
    expect(await picture(), "after a second neighbour is gone").toBe(first);
    // what would have changed it is refused
    for (const stmt of [
      `update public.purchases set created_at = '${iso(w.t0 + D)}' where seed_id = '${w.a.id}' and item = 'guildhall'`,
      `update public.purchases set cost = 0 where seed_id = '${w.a.id}' and item = 'school'`,
      `delete from public.purchases where seed_id = '${w.a.id}' and item = 'school'`,
      `delete from public.tax_receipts where seed_id = '${w.a.id}' and day = 2`,
      `update public.gifts set amount = 500 where to_seed = '${w.a.id}'`,
      `update public.seeds set user_id = null where id = '${w.a.id}'`,
      `update public.charters set path = 'trade' where seed_id = '${w.a.id}'`,
    ])
      expect(await err(sql.unsafe(stmt)), stmt).toMatch(/economy input is (immutable|kept)/);
    expect(await picture()).toBe(first);
  }, 300000);

  it("N6 a missing, disabled, renamed or differently defined guard, a widened exception, a changed trigger function and a returned right are integrity errors on exactly that table; a role that could switch triggers off is reported; service_role can switch nothing off itself, and no session setting does", async () => {
    const { sql } = await fresh("n6");
    expect(await guards(sql)).toEqual(GUARDS);
    const mk = (t: string, name: string) =>
      String(
        (
          migration(TAG)
            .split("\n")
            .find((l) => l.includes(` ${name} `) && l.includes(` ON public.${t} `)) ?? ""
        ).trim(),
      );
    const BROKEN: [string, string, string, string][] = [
      [
        "disabled",
        "alter table public.purchases disable trigger economy_input_immutable",
        "purchases",
        "alter table public.purchases enable trigger economy_input_immutable",
      ],
      [
        "replica only",
        "alter table public.seeds enable replica trigger economy_input_immutable",
        "seeds",
        "alter table public.seeds enable trigger economy_input_immutable",
      ],
      [
        "dropped",
        "drop trigger economy_input_no_truncate on public.first_roads",
        "first_roads",
        mk("first_roads", "economy_input_no_truncate"),
      ],
      [
        "delete guard dropped",
        "drop trigger economy_input_delete_guard on public.tax_receipts",
        "tax_receipts",
        mk("tax_receipts", "economy_input_delete_guard"),
      ],
      [
        "only the name left (fires on another event)",
        "drop trigger economy_input_immutable on public.charters; create trigger economy_input_immutable after insert on public.charters for each row execute function public.economy_input_immutable('row')",
        "charters",
        "drop trigger economy_input_immutable on public.charters; " +
          mk("charters", "economy_input_immutable"),
      ],
      [
        "only some columns",
        "drop trigger economy_input_immutable on public.encounters; create trigger economy_input_immutable after update of event on public.encounters for each row execute function public.economy_input_immutable('row')",
        "encounters",
        "drop trigger economy_input_immutable on public.encounters; " +
          mk("encounters", "economy_input_immutable"),
      ],
      [
        "with a condition",
        "drop trigger economy_input_immutable on public.quest_claims; create trigger economy_input_immutable after update on public.quest_claims for each row when (false) execute function public.economy_input_immutable('row')",
        "quest_claims",
        "drop trigger economy_input_immutable on public.quest_claims; " +
          mk("quest_claims", "economy_input_immutable"),
      ],
      [
        "a wider exception: one more free column",
        "drop trigger economy_input_immutable on public.village_visits; create trigger economy_input_immutable after update on public.village_visits for each row execute function public.economy_input_immutable('free', 'last_at,reward', 'visited_seed')",
        "village_visits",
        "drop trigger economy_input_immutable on public.village_visits; " +
          mk("village_visits", "economy_input_immutable"),
      ],
      [
        "a wider exception: one fixed column less",
        "drop trigger economy_input_immutable on public.seeds; create trigger economy_input_immutable after update on public.seeds for each row execute function public.economy_input_immutable('fixed', 'id,created_at,realm,x,y')",
        "seeds",
        "drop trigger economy_input_immutable on public.seeds; " +
          mk("seeds", "economy_input_immutable"),
      ],
      [
        "a wider exception: gifts may go with one village",
        "drop trigger economy_input_delete_guard on public.gifts; create constraint trigger economy_input_delete_guard after delete on public.gifts deferrable initially deferred for each row execute function public.economy_input_delete_guard('seed', 'from_seed')",
        "gifts",
        "drop trigger economy_input_delete_guard on public.gifts; " +
          mk("gifts", "economy_input_delete_guard"),
      ],
      [
        "delete guard not deferred to the end",
        "drop trigger economy_input_delete_guard on public.purchases; create constraint trigger economy_input_delete_guard after delete on public.purchases for each row execute function public.economy_input_delete_guard('seed', 'seed_id')",
        "purchases",
        "drop trigger economy_input_delete_guard on public.purchases; " +
          mk("purchases", "economy_input_delete_guard"),
      ],
      [
        "another function behind the name",
        "create function public.nichts() returns trigger language plpgsql as $$ begin return null; end $$; drop trigger economy_input_no_truncate on public.tax_cutover; create trigger economy_input_no_truncate before truncate on public.tax_cutover for each statement execute function public.nichts()",
        "tax_cutover",
        "drop trigger economy_input_no_truncate on public.tax_cutover; " +
          mk("tax_cutover", "economy_input_no_truncate") +
          " drop function public.nichts()",
      ],
      [
        "DELETE on seeds given back",
        "grant delete on public.seeds to service_role",
        "seeds",
        "revoke delete on public.seeds from service_role",
      ],
    ];
    for (const [label, breakIt, table, repair] of BROKEN) {
      expect(repair.length, label).toBeGreaterThan(20);
      await sql.unsafe(breakIt);
      expect(await guards(sql), label).toEqual({ ...GUARDS, [`waechter_${table}`]: 1 });
      await sql.unsafe(repair);
      expect(await guards(sql), `${label} — repaired`).toEqual(GUARDS);
    }
    // a trigger function emptied, without SECURITY DEFINER, with another search_path, or callable by a game role: every table that uses it reports it
    const usedBy = (deleteGuard: boolean) =>
      Object.fromEntries(
        ALL_TABLES.filter((t) => !deleteGuard || t !== "seeds").map((t) => [`waechter_${t}`, 1]),
      );
    const body = String(
      (
        await sql`select pg_get_functiondef('public.economy_input_immutable()'::regprocedure) d`
      )[0]!["d"],
    );
    await sql.unsafe(
      `create or replace function public.economy_input_immutable() returns trigger language plpgsql security definer set search_path to 'public' as $$ begin return null; end $$`,
    );
    expect(await guards(sql)).toEqual({ ...GUARDS, ...usedBy(false) });
    await sql.unsafe(body);
    expect(await guards(sql)).toEqual(GUARDS);
    await sql.unsafe("alter function public.economy_input_delete_guard() security invoker");
    expect(await guards(sql)).toEqual({ ...GUARDS, ...usedBy(true) });
    await sql.unsafe("alter function public.economy_input_delete_guard() security definer");
    await sql.unsafe(
      "alter function public.economy_input_no_truncate() set search_path to public, pg_temp",
    );
    expect(await guards(sql)).toEqual({ ...GUARDS, ...usedBy(false) });
    await sql.unsafe(
      "alter function public.economy_input_no_truncate() set search_path to 'public'",
    );
    await sql.unsafe("grant execute on function public.economy_input_immutable() to service_role");
    expect(await guards(sql)).toEqual({ ...GUARDS, ...usedBy(false) });
    await sql.unsafe(
      "revoke execute on function public.economy_input_immutable() from service_role",
    );
    expect(await guards(sql)).toEqual(GUARDS);

    // service_role: no way to switch a guard off, and no session setting does it
    for (const stmt of [
      "alter table public.purchases disable trigger economy_input_immutable",
      "drop trigger economy_input_immutable on public.seeds",
      "set local session_replication_role = replica",
      "alter table public.first_roads disable trigger all",
      "alter table public.gifts disable trigger user",
      "create or replace function public.economy_input_immutable() returns trigger language plpgsql as $$ begin return null; end $$",
      "drop function public.economy_input_no_truncate() cascade",
      "grant delete on public.seeds to service_role",
    ])
      expect(
        await err(
          asService(sql, async (tx) => {
            await tx.unsafe(stmt);
            // a GRANT without the right to grant only warns: the right must still be missing
            if (
              stmt.startsWith("grant") &&
              !(
                await tx`select has_table_privilege('service_role', 'public.seeds', 'DELETE') h`
              )[0]!["h"]
            )
              throw new Error("permission denied (nothing granted)");
          }),
        ),
        stmt,
      ).toMatch(/must be owner|permission denied/);
    const w = await world(sql);
    for (const setting of [
      "samenland.sync_v2",
      "samenland.ankauf",
      "samenland.civic",
      "samenland.stift",
      "samenland.village_delete",
      "samenland.economy_input",
    ])
      expect(
        await err(
          asService(sql, async (tx) => {
            await tx.unsafe(`set local ${setting} = '1'`);
            await tx`update public.tax_receipts set income = 1 where seed_id = ${w.a.id}`;
          }),
        ),
        setting,
      ).toMatch(/economy input is immutable: tax_receipts/);
    expect(await guards(sql)).toEqual(GUARDS);
    // a role that owns one of the tables could switch its triggers off: reported
    await sql.unsafe("alter table public.gifts owner to service_role");
    expect(await guards(sql)).toEqual({ ...GUARDS, waechter_umgehung: 1 });
    await sql.unsafe("alter table public.gifts owner to current_user");
    try {
      await sql.unsafe("grant set on parameter session_replication_role to authenticated");
      expect(await guards(sql)).toEqual({ ...GUARDS, waechter_umgehung: 1 });
    } finally {
      await sql.unsafe("revoke set on parameter session_replication_role from authenticated");
    }
    expect(await guards(sql)).toEqual(GUARDS);
    // the controlled way stays open to a migration: the owner switches ONE guard off inside its transaction and on again
    await sql.begin(async (tx) => {
      await tx`alter table public.purchases disable trigger economy_input_immutable`;
      await tx`update public.purchases set cost = cost where seed_id = ${w.a.id}`;
      await tx`alter table public.purchases enable trigger economy_input_immutable`;
    });
    expect(await guards(sql)).toEqual(GUARDS);
  }, 300000);

  it("H the four wedding cases of migration 0193 under the guards: the correction's rows stand, the booked dowries are the proven ones, and nothing can move them", async () => {
    const { sql } = await fresh("h");
    const fx = JSON.parse(
      readFileSync(join(__dirname, "hochzeit-archiv-0193.fixture.json"), "utf8"),
    ) as {
      seeds: {
        id: string;
        name: string;
        x: number;
        y: number;
        created_at: string;
        realm: string;
        owner: string;
      }[];
      purchases: { seed_id: string; item: string; created_at: string }[];
      charters: { seed_id: string; path: string; created_at: string }[];
      first_roads: { seed_id: string; target_id: string; created_at: string }[];
      wedding_receipts: {
        seed_id: string;
        wedding_index: number;
        occurred_at: string;
        dowry: number;
        is_grand: boolean;
        is_town: boolean;
        version: number;
        next_at: string | null;
      }[];
    };
    const owner = Object.fromEntries(fx.seeds.map((s) => [s.id, s.owner]));
    await raw(sql, async (tx) => {
      for (const s of fx.seeds) {
        await tx`insert into auth.users (id, email) values (${s.owner}, ${s.owner + "@test"}) on conflict do nothing`;
        await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${s.id}, ${s.owner}, 'Test', ${s.name}, ${s.x}, ${s.y}, ${s.realm}, ${s.created_at})`;
      }
      for (const p of fx.purchases)
        await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${p.seed_id}, ${owner[p.seed_id]!}, ${p.item}, 0, ${p.created_at})`;
      for (const c of fx.charters)
        await tx`insert into public.charters (seed_id, user_id, path, created_at) values (${c.seed_id}, ${owner[c.seed_id]!}, ${c.path}, ${c.created_at})`;
      for (const r of fx.first_roads)
        await tx`insert into public.first_roads (seed_id, target_id, user_id, created_at) values (${r.seed_id}, ${r.target_id}, ${owner[r.seed_id]!}, ${r.created_at})`;
      for (const r of fx.wedding_receipts)
        await tx`insert into public.wedding_receipts (seed_id, wedding_index, occurred_at, dowry, is_grand, is_town, version, next_at)
          values (${r.seed_id}, ${r.wedding_index}, ${r.occurred_at}, ${r.dowry}, ${r.is_grand}, ${r.is_town}, ${r.version}, ${r.next_at})`;
    });
    // the four archive rows of 0193, written as the migration wrote them (INSERT is not guarded; the mark as its trigger does)
    const CASES = [
      {
        id: "048e29db-1c34-4a72-b534-d7f777fa666a",
        from: "2026-12-01T03:06:59.922Z",
        to: "2026-12-01T03:06:59.923Z",
        booked: [38, 68],
      },
      {
        id: "ce7d6d61-3fa1-426d-b5da-6a5351e702c9",
        from: "2026-11-23T22:19:53.546Z",
        to: "2026-11-23T22:19:53.547Z",
        booked: [56],
      },
      {
        id: "d3a5c831-3ae7-4ae2-989a-52c444b23513",
        from: "2026-11-22T14:31:04.483Z",
        to: "2026-11-22T14:31:04.484Z",
        booked: [50],
      },
      {
        id: "1a691725-6bed-4a41-925b-0a28a3c3c0df",
        from: "2026-11-26T12:07:19.724Z",
        to: "2026-11-26T12:07:19.725Z",
        booked: [44],
      },
    ];
    const divergent = async (id: string) =>
      Number(
        (
          await sql`select count(*) n from public.wedding_receipt_diff(${id}) d where d.receipt_at is not null`
        )[0]!["n"],
      );
    for (const c of CASES)
      expect(await divergent(c.id), "before: the one divergent receipt").toBe(1);
    for (const c of CASES) {
      await sql`insert into public.road_archive (seed_id, done_at, ended_at) values (${c.id}, ${c.from}, ${c.to})`;
      await sql`insert into public.village_world_rev (seed_id, rev) values (${c.id}, 1) on conflict (seed_id) do update set rev = public.village_world_rev.rev + 1`;
    }
    const UNTIL = "2026-12-06T00:00:00Z"; // the evidence's own horizon: before every later action of this test
    const picture = async () =>
      JSON.stringify(
        await Promise.all(
          CASES.map(async (c) => ({
            divergent: await divergent(c.id),
            calendar: (
              await sql.unsafe(
                `select t, dowry from public.village_wedding_list('${c.id}', timestamptz '${UNTIL}', ${FOOD}) order by t`,
              )
            ).map((r) => [String(r["t"]), Number(r["dowry"])]),
          })),
        ),
      );
    const proven = await picture();
    for (const [i, c] of CASES.entries()) {
      const p = (JSON.parse(proven) as { divergent: number; calendar: [string, number][] }[])[i]!;
      expect(p.divergent, c.id).toBe(0);
      expect(
        p.calendar.slice(0, c.booked.length).map((x) => x[1]),
        c.id,
      ).toEqual(c.booked);
    }
    // a later road change (a neighbour is deleted), a later purchase — the past stays
    const neighbour = fx.seeds.find((s) => !CASES.some((c) => c.id === s.id))!;
    await sql`select public.purge_user_data(${neighbour.owner})`;
    await raw(
      sql,
      (tx) =>
        tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${CASES[0]!.id}, ${owner[CASES[0]!.id]!}, 'guildhall', 0, now())`,
    );
    expect(await picture()).toBe(proven);
    // every attempt to move the inputs or the records of the past is refused
    for (const stmt of [
      `update public.purchases set created_at = created_at - interval '30 days' where seed_id = '${CASES[1]!.id}'`,
      `delete from public.purchases where seed_id = '${CASES[2]!.id}'`,
      `update public.first_roads set created_at = created_at - interval '30 days'`,
      `update public.seeds set created_at = created_at - interval '1 day' where id = '${CASES[3]!.id}'`,
      `update public.road_archive set ended_at = ended_at + interval '1 day'`,
      `delete from public.road_archive where seed_id = '${CASES[0]!.id}'`,
      `update public.wedding_receipts set dowry = 62 where seed_id = '${CASES[0]!.id}'`,
      `delete from public.wedding_receipts where seed_id = '${CASES[0]!.id}'`,
    ])
      expect(await err(sql.unsafe(stmt)), stmt).not.toBe("ok");
    expect(await picture()).toBe(proven);
    expect(Object.values(await integrity(sql)).every((n) => n === 0)).toBe(true);
  }, 300000);

  it("Z the state scripts (read-only): 0195 says davor / danach / abweichend; the scripts of 0193 and 0189 accept the extended integrity check as the expected state and still name any other change", async () => {
    const read = (rel: string) =>
      readFileSync(join(__dirname, "..", "..", "docs", "sql", rel), "utf8");
    const sets = async (name: string, rel: string) =>
      (await connect(name).unsafe(read(rel))) as unknown as Record<string, unknown>[][];
    const of = (s: Record<string, unknown>[][], art: string) =>
      s.find((x) => x[0]?.["art"] === art) ?? [];
    const stand = async (name: string) => {
      const s = await sets(name, "0195/01_zustand.sql");
      return {
        stand: String(of(s, "stand")[0]!["stand"]),
        integrity: of(s, "integritaet").length,
        bypass: of(s, "umgehung").length,
        tables: of(s, "bestand").length,
      };
    };
    const before = await fresh("z", PREV);
    await before.sql.unsafe(
      "create schema if not exists drizzle; create table if not exists drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)",
    );
    await before.sql`insert into drizzle.__drizzle_migrations (hash, created_at) values ('6930af46deca6e1cf2e817e02b6ca88e2c6294cbe4a5a5c681fe212b3e066d30', 1796380701635), ('79619319095948d35690cb1680dc58e6b7924091170d07391e1b91c6abf97844', 1796405371232)`;
    const z189 = async () =>
      String(of(await sets(before.name, "0189/05_zustand.sql"), "zustand_2")[0]!["migration_0189"]);
    const f193 = async () =>
      Object.fromEntries(
        of(await sets(before.name, "0193/01_zustand.sql"), "funktion").map((r) => [
          String(r["sig"]),
          String(r["stand"]),
        ]),
      );
    expect(await stand(before.name)).toEqual({
      stand: "davor",
      integrity: 9,
      bypass: 0,
      tables: 16,
    });
    expect(await z189()).toBe(
      "eingespielt und registriert (vollständig committed, erwartete Fassung)",
    );
    expect([...new Set(Object.values(await f193()))]).toEqual(["gleich"]);
    const hash = await data(before.sql);
    expect((await runFile(before.name)).result).toBe("ok");
    expect(await stand(before.name)).toEqual({
      stand: "danach",
      integrity: 26,
      bypass: 0,
      tables: 16,
    });
    expect(await data(before.sql)).toBe(hash);
    // 0189 and 0193: the one expected change is named as expected, everything else stays 'gleich'
    expect(await z189()).toBe(
      "eingespielt und registriert (vollständig committed, erwartete Fassung; economy_integrity_check() seit Migration 0195 um die Wächterzeilen erweitert)",
    );
    const f = await f193();
    expect(f["economy_integrity_check()"]).toBe("gleich (Stand 0195)");
    expect([
      ...new Set(
        Object.entries(f)
          .filter(([k]) => k !== "economy_integrity_check()")
          .map(([, v]) => v),
      ),
    ]).toEqual(["gleich"]);
    // …and they still tell a real deviation: the integrity check in any OTHER version, or a second changed place
    const body = String(
      (
        await before.sql`select pg_get_functiondef('public.economy_integrity_check()'::regprocedure) d`
      )[0]!["d"],
    );
    await before.sql.unsafe(
      `create or replace function public.economy_integrity_check() returns table(pruefung text, fehler bigint) language sql stable security definer set search_path to 'public' as $$ select 'x'::text, 0::bigint $$`,
    );
    expect(await z189()).toMatch(/^TEILZUSTAND: registriert=true, 31 von 32/);
    expect((await f193())["economy_integrity_check()"]).toBe("ANDERS");
    await before.sql.unsafe(body);
    const hours = String(
      (
        await before.sql`select pg_get_functiondef('public.road_hours(integer,integer,integer,integer)'::regprocedure) d`
      )[0]!["d"],
    );
    await before.sql.unsafe(hours.replace("AS $function$", "AS $function$ -- changed\n"));
    expect(await z189()).toMatch(/^TEILZUSTAND: registriert=true, 30 von 32/);
    await before.sql.unsafe(hours);
    expect(await z189()).toMatch(/seit Migration 0195 um die Wächterzeilen erweitert/);
    await before.sql`drop trigger economy_input_delete_guard on public.charters`;
    expect((await stand(before.name)).stand).toBe("abweichend");
  }, 300000);
});
