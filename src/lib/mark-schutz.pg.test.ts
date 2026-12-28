// Migration 0229 (Schutz der Mark) against a throw-away PostgreSQL with the complete schema.
// BUILD_MAIL_TEST_PG=postgres://… ; own databases. Never point this at a shared or production database.
//
//   F   form and journal: one statement, no transaction command, the files under docs/sql/0229 name the same fields
//   G   the same geometry as the game: MARK_NW tile by tile around all eleven fields, lab free; the 2×2 list = FOOT2
//   I   INSERT on all three tables: all edges of all eleven maps, back tiles of the 2×2 buildings
//   U   UPDATE and UPSERT, as owner, stranger and service_role; the villages themselves cannot be moved
//   C   the forged client requests of 28.12.2026 (Störwerder) with all real guards in place; the server's own rows pass
//   R   rights, SECURITY DEFINER, search_path
//   A   abort: something in the field already, foreign objects, missing guard, lock held – always without any change
//   Z   second run, unchanged rows, nothing else moves; the take-back script
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MARK_H, MARK_NW, MARK_W } from "@/game/mark-field";
import { REALM_TZ } from "@/game/time";
import { FOOT2, FOOT2_BACK, SPECIAL_KIND } from "@/game/world";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: mark protection DB tests must run");
const d = BASE ? describe : describe.skip;

const TAG = "0229_mark_schutz";
const FIELDS = Object.entries(MARK_NW).map(([realm, [x, y]]) => ({ realm, x, y }));
const BIG = Object.keys(SPECIAL_KIND)
  .filter((k) => FOOT2.has(SPECIAL_KIND[k]!))
  .sort();
const TABLES = ["purchases", "building_moves", "plantings"] as const;
type Table = (typeof TABLES)[number];
type Sql = postgres.Sql;
const sqlFile = (f: string) =>
  readFileSync(new globalThis.URL(`../../docs/sql/0229/${f}.sql`, import.meta.url), "utf8");
const err = (p: PromiseLike<unknown>) =>
  Promise.resolve(p).then(
    () => "ok",
    (e: Error) => e.message,
  );
/** Village and owner of the n-th field. */
const V = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, "0")}`;
const O = (n: number) => `00000000-0000-4000-a000-${String(n).padStart(12, "0")}`;

describe("0229: form", () => {
  const text = migration(TAG);
  const bare = text.replace(/--.*$/gm, "").trim();
  it("is one DO statement without transaction commands or break marks, after 0227 in the journal", () => {
    expect(bare.startsWith("DO $samenland_0229_mark$")).toBe(true);
    expect(bare.endsWith("END $samenland_0229_mark$;")).toBe(true);
    expect(bare.split("$samenland_0229_mark$")).toHaveLength(3);
    expect(text).not.toMatch(/statement-breakpoint|\bCOMMIT\b|\bROLLBACK\b|CONCURRENTLY/);
    expect(bare).not.toMatch(/\b(UPDATE|DELETE FROM|INSERT INTO|TRUNCATE)\s+public\./);
    const tags = journalTags();
    expect(tags.indexOf(TAG)).toBeGreaterThan(tags.indexOf("0227_ft4_e1_oeffentlicher_stichtag"));
  });
  it("migration and check script carry exactly the corners of MARK_NW", () => {
    const want = FIELDS.map((f) => `${f.realm},${f.x},${f.y}`).sort();
    for (const t of [text, sqlFile("abgleich")]) {
      const found = [...t.matchAll(/\('([a-z0-9-]+)', (\d+), (\d+)\)/g)].map((m) =>
        m.slice(1, 4).join(","),
      );
      expect(found.sort()).toEqual(want);
    }
  });
});

d("0229 Schutz der Mark (vollständiges Schema, echtes PostgreSQL)", () => {
  const stamp = `${process.pid}_${Date.now()}`;
  const TEMPLATE = `ms_tpl_${stamp}`;
  const dbs: string[] = [TEMPLATE];
  const open: Sql[] = [];
  const connect = (name: string, notices?: string[]) => {
    const u = new globalThis.URL(BASE!);
    u.pathname = `/${name}`;
    const s = postgres(u.toString(), {
      max: 1,
      onnotice: (n) => notices?.push(String(n["message"])),
    });
    open.push(s);
    return s;
  };
  /** A copy of the schema right before 0229, with one village beside every field. */
  const before = async (label: string, notices?: string[]) => {
    const name = `ms_${label}_${stamp}`;
    dbs.push(name);
    const admin = postgres(BASE!, { max: 1, onnotice: () => {} });
    try {
      await admin.unsafe(`create database ${name} template ${TEMPLATE}`);
    } finally {
      await admin.end();
    }
    return { sql: connect(name, notices), name };
  };
  const run = (sql: Sql) => sql.unsafe(migration(TAG));
  beforeAll(async () => {
    const tags = journalTags();
    const url = await buildFullSchema(BASE!, TEMPLATE, tags[tags.indexOf(TAG) - 1]);
    const s = postgres(url, { max: 1, onnotice: () => {} });
    try {
      await s.unsafe("set session_replication_role = replica");
      const all = [...FIELDS, { realm: "lab", x: 637, y: 461 }];
      for (const [n, f] of all.entries())
        await s`insert into public.seeds (id, name, owner, x, y, hue, realm, user_id, created_at)
          values (${V(n)}, ${`T${n}`}, 'T', ${f.x - 20}, ${f.y - 20}, 1, ${f.realm}, ${O(n)}, now() - interval '30 days')`;
    } finally {
      await s.end();
    }
  }, 600_000);
  afterAll(async () => {
    for (const s of open) await s.end({ timeout: 5 }).catch(() => {});
    if (BASE) for (const name of dbs) await dropDatabase(BASE, name);
  });

  /** One attempt, always undone. `alone`: only the new trigger answers (the shop's own rules are switched off). */
  const attempt = async (
    sql: Sql,
    table: Table,
    n: number,
    x: number,
    y: number,
    item = "herbs",
    alone = true,
  ) => {
    let out = "";
    await sql
      .begin(async (tx) => {
        if (alone && table !== "plantings") {
          await tx.unsafe(`alter table public.${table} disable trigger user`);
          await tx.unsafe(`alter table public.${table} enable trigger mark_guard`);
        }
        out = await err(
          table === "plantings"
            ? tx`insert into public.plantings (seed_id, kind, x, y) values (${V(n)}, 'tree', ${x}, ${y})`
            : tx`insert into ${tx(`public.${table}`)} (seed_id, user_id, item, cost, x, y) values (${V(n)}, ${O(n)}, ${item}, 1, ${x}, ${y})`,
        );
        throw new Error("undo");
      })
      .catch((e: Error) => {
        if (e.message !== "undo" && !out) throw e;
      });
    return out;
  };
  /** Runs `f` as a signed-in player or as the server, always undone. */
  const as = async (
    sql: Sql,
    role: "authenticated" | "service_role",
    uid: string,
    f: (tx: postgres.TransactionSql) => PromiseLike<unknown>,
  ) => {
    let out = "";
    let rows = -1;
    await sql
      .begin(async (tx) => {
        await tx.unsafe(`set local role ${role}`);
        await tx`select set_config('test.uid', ${uid}, true), set_config('test.role', ${role}, true)`;
        out = await err(
          Promise.resolve(f(tx)).then((r) => {
            rows = (r as { count?: number }).count ?? -1;
          }),
        );
        throw new Error("undo");
      })
      .catch(() => {});
    return { out, rows };
  };

  describe("nach dem Lauf", () => {
    let sql: Sql;
    const notices: string[] = [];
    beforeAll(async () => {
      sql = (await before("nach", notices)).sql;
      await run(sql);
    }, 120_000);

    it("G: mark_blocked and the game agree tile by tile, three tiles beyond every edge; every other map is free", async () => {
      for (const f of FIELDS) {
        const rows =
          await sql`select x, y from generate_series(${f.x - 3}::int, ${f.x + MARK_W + 2}::int) x,
          generate_series(${f.y - 3}::int, ${f.y + MARK_H + 2}::int) y where public.mark_blocked(${f.realm}, x, y)`;
        expect(rows.length, f.realm).toBe(MARK_W * MARK_H);
        for (const r of rows) {
          const i = r["x"] - f.x;
          const j = r["y"] - f.y;
          if (i < 0 || j < 0 || i >= MARK_W || j >= MARK_H)
            throw new Error(`${f.realm} ${r["x"]},${r["y"]}`);
        }
      }
      // the whole raster of every map: 3,744 tiles with a field, none in lab or on a map the database does not know
      for (const realm of [...Object.keys(REALM_TZ), "unknown"]) {
        const [r] =
          await sql`select count(*)::int n from generate_series(0, 1023) x, generate_series(0, 1023) y
          where x between 300 and 800 and y between 300 and 840 and public.mark_blocked(${realm}, x, y)`;
        expect(r!["n"], realm).toBe(realm in MARK_NW ? 3744 : 0);
      }
    }, 300_000);

    it("G: the 2×2 list of the guard is FOOT2 of the game, and so is that of the check script", async () => {
      const [g] = await sql`select prosrc from pg_proc where proname = 'mark_guard'`;
      const list = (t: string) =>
        [...t.matchAll(/IN \(('[a-z0-9]+'(?:, '[a-z0-9]+')*)\)/g)].map((m) =>
          m[1]!.replace(/'/g, "").split(", ").sort(),
        );
      const lists = [
        ...list(g!["prosrc"]),
        ...list(migration(TAG)),
        ...list(sqlFile("abgleich")),
      ].filter((l) => l.includes("beginen"));
      expect(lists).toHaveLength(5);
      for (const l of lists) expect(l).toEqual(BIG);
      expect([...FOOT2_BACK].sort()).toEqual([
        [-1, -1],
        [-1, 0],
        [0, -1],
      ]);
    });

    it.each(TABLES)(
      "I: %s – refused on the inner edge, accepted beside it, on all four sides of all eleven fields",
      async (table) => {
        for (const [n, f] of FIELDS.entries()) {
          const [x1, y1] = [f.x + MARK_W - 1, f.y + MARK_H - 1];
          const inside = [
            [f.x, f.y + 9],
            [x1, f.y + 9],
            [f.x + 9, f.y],
            [f.x + 9, y1],
            [f.x, f.y],
            [x1, y1],
          ];
          const beside = [
            [f.x - 1, f.y + 9],
            [x1 + 1, f.y + 9],
            [f.x + 9, f.y - 1],
            [f.x + 9, y1 + 1],
            [f.x - 1, f.y - 1],
            [x1 + 1, y1 + 1],
          ];
          for (const [x, y] of inside)
            expect(await attempt(sql, table, n, x!, y!), `${f.realm} ${x},${y}`).toBe(
              "mark reserved",
            );
          for (const [x, y] of beside)
            expect(await attempt(sql, table, n, x!, y!), `${f.realm} ${x},${y}`).toBe("ok");
        }
        expect(await attempt(sql, table, FIELDS.length, 650, 480), "lab").toBe("ok");
      },
      120_000,
    );

    it.each(["purchases", "building_moves"] as const)(
      "I: %s – a 2×2 building may not reach into the field with a back tile",
      async (table) => {
        for (const [n, f] of FIELDS.entries()) {
          const [x1, y1] = [f.x + MARK_W, f.y + MARK_H]; // first column right of, first row below the field
          for (const item of BIG)
            for (const [x, y] of [
              [x1, f.y + 5],
              [f.x + 5, y1],
              [x1, y1],
              [x1, f.y],
              [f.x, y1],
            ])
              expect(
                await attempt(sql, table, n, x!, y!, item),
                `${f.realm} ${item} ${x},${y}`,
              ).toBe("mark reserved");
          for (const [x, y] of [
            [x1 + 1, f.y + 5],
            [f.x + 5, y1 + 1],
            [f.x - 1, f.y + 5],
            [f.x + 5, f.y - 1],
          ])
            expect(await attempt(sql, table, n, x!, y!, BIG[0]!), `${f.realm} ${x},${y}`).toBe(
              "ok",
            );
        }
      },
      120_000,
    );

    it("U: a planting cannot be moved into the field – not by the server either; players cannot update at all", async () => {
      const f = FIELDS[2]!;
      await sql`insert into public.plantings (id, seed_id, kind, x, y) values (${V(900)}, ${V(2)}, 'tree', ${f.x - 1}, ${f.y + 3})`;
      const server = (q: (tx: postgres.TransactionSql) => PromiseLike<unknown>) =>
        as(sql, "service_role", "", q);
      expect(
        (await server((tx) => tx`update public.plantings set x = ${f.x} where id = ${V(900)}`)).out,
      ).toBe("mark reserved");
      expect(
        (
          await server(
            (tx) =>
              tx`update public.plantings set x = ${f.x + 5}, y = ${f.y + 5} where id = ${V(900)}`,
          )
        ).out,
      ).toBe("mark reserved");
      expect(
        await server((tx) => tx`update public.plantings set x = ${f.x - 2} where id = ${V(900)}`),
      ).toEqual({ out: "ok", rows: 1 });
      // the same tile lies in the field of another map: handing the row to a village there is refused as well
      const g = FIELDS[1]!;
      await sql`insert into public.plantings (id, seed_id, kind, x, y) values (${V(901)}, ${V(2)}, 'tree', ${g.x + 4}, ${g.y + 4})`;
      expect(
        (
          await server(
            (tx) => tx`update public.plantings set seed_id = ${V(1)} where id = ${V(901)}`,
          )
        ).out,
      ).toBe("mark reserved");
      // the owner: no policy for UPDATE, so no row is reached
      expect(
        await as(
          sql,
          "authenticated",
          O(2),
          (tx) => tx`update public.plantings set x = ${f.x} where id = ${V(900)}`,
        ),
      ).toEqual({ out: "ok", rows: 0 });
      const up = (tx: postgres.TransactionSql, x: number, id = V(900)) =>
        tx`insert into public.plantings (id, seed_id, kind, x, y) values (${id}, ${V(2)}, 'tree', ${x}, ${f.y + 3}) on conflict (id) do update set x = excluded.x, y = excluded.y`;
      expect((await server((tx) => up(tx, f.x))).out).toBe("mark reserved");
      expect((await server((tx) => up(tx, f.x, V(902)))).out).toBe("mark reserved");
      // the inserted row is harmless, only the conflict branch aims at the field
      expect(
        (
          await server(
            (tx) =>
              tx`insert into public.plantings (id, seed_id, kind, x, y) values (${V(900)}, ${V(2)}, 'tree', 1, 1) on conflict (id) do update set x = ${f.x + 1}`,
          )
        ).out,
      ).toBe("mark reserved");
      expect(await server((tx) => up(tx, f.x - 3))).toEqual({ out: "ok", rows: 1 });
      expect((await as(sql, "authenticated", O(2), (tx) => up(tx, f.x))).out).toBe("mark reserved");
      expect((await as(sql, "authenticated", O(2), (tx) => up(tx, f.x - 3))).out).toMatch(
        /row-level security/,
      );
    });

    it("U: purchases and building_moves: every UPDATE and every UPSERT into the field is refused, also for the server", async () => {
      const f = FIELDS[2]!;
      await sql.unsafe("set session_replication_role = replica");
      for (const t of ["purchases", "building_moves"])
        await sql`insert into ${sql(`public.${t}`)} (id, seed_id, user_id, item, cost, x, y, created_at) values (${V(910)}, ${V(2)}, ${O(2)}, 'herbs', 90, ${f.x - 1}, ${f.y + 3}, now() - interval '9 days')`;
      await sql.unsafe("set session_replication_role = origin");
      for (const t of ["purchases", "building_moves"] as const) {
        const upd = (tx: postgres.TransactionSql) =>
          tx`update ${tx(`public.${t}`)} set x = ${f.x + 1} where id = ${V(910)}`;
        expect((await as(sql, "service_role", "", upd)).out, t).toBe(
          `economy input is immutable: ${t}`,
        );
        expect((await as(sql, "authenticated", O(2), upd)).rows, t).toBeLessThanOrEqual(0);
        const ups = (
          tx: postgres.TransactionSql,
        ) => tx`insert into ${tx(`public.${t}`)} (id, seed_id, user_id, item, cost, x, y) values (${V(910)}, ${V(2)}, ${O(2)}, 'herbs', 90, ${f.x + 1}, ${f.y + 3})
          on conflict (id) do update set x = excluded.x`;
        for (const [role, uid] of [
          ["service_role", ""],
          ["authenticated", O(2)],
        ] as const)
          expect((await as(sql, role, uid, ups)).out, `${t} ${role}`).not.toBe("ok");
        const [row] = await sql`select x, y from ${sql(`public.${t}`)} where id = ${V(910)}`;
        expect(row).toEqual({ x: f.x - 1, y: f.y + 3 });
      }
      // a village cannot carry its rows into a field: its place and its map are fixed (0195)
      for (const set of [sql`x = 10`, sql`realm = 'asia'`])
        expect(await err(sql`update public.seeds set ${set} where id = ${V(2)}`)).toMatch(
          /economy input is immutable: seeds/,
        );
    });

    it("C: civic sites stay closed to players and carry no row of the three tables; rows without a place pass", async () => {
      expect(
        (
          await as(
            sql,
            "authenticated",
            O(2),
            (tx) =>
              tx`insert into public.civic_sites (seed_id, chain, realm, x, y) values (${V(2)}, 'spital', 'europe-3', 570, 610)`,
          )
        ).out,
      ).toMatch(/permission denied|row-level security/);
      // the server's own bookings (Ankauf, Raten, Stiftung) have no place: no function that writes the three tables names x or y
      const f =
        await sql`select proname, prosrc from pg_proc where pronamespace = 'public'::regnamespace
        and prosrc ~* '(insert into|update|merge into)\\s+(public\\.)?(purchases|building_moves|plantings)\\M' order by 1`;
      expect(f.map((r) => r["proname"])).toEqual([
        "ankauf_book",
        "civic_day",
        "stift_close",
        "stift_deposit",
      ]);
      for (const r of f) {
        expect(r["prosrc"]).not.toMatch(
          /update\s+(public\.)?(purchases|building_moves|plantings)\b/i,
        );
        for (const m of (r["prosrc"] as string).matchAll(
          /insert into (?:public\.)?(?:purchases|building_moves|plantings)\s*\(([^)]*)\)/gi,
        ))
          expect(m[1]!.split(",").map((c) => c.trim())).not.toContain("x");
      }
      let out = "";
      await sql
        .begin(async (tx) => {
          await tx.unsafe("alter table public.purchases disable trigger user");
          await tx.unsafe("alter table public.purchases enable trigger mark_guard");
          out = await err(
            tx`insert into public.purchases (seed_id, user_id, item, cost) values (${V(0)}, ${O(0)}, 'rank2', 250)`,
          );
          throw new Error("undo");
        })
        .catch(() => {});
      expect(out).toBe("ok");
    });

    it("R: definer, search_path, no EXECUTE for any role; the check script says so; the trigger works all the same", async () => {
      const zustand = async () =>
        (await sql.unsafe(sqlFile("zustand"))).flat().filter((r) => r && "objekt" in r);
      const rows = await zustand();
      expect(rows).toHaveLength(5);
      for (const r of rows) expect(r).toMatchObject({ vorhanden: true, passt: true });
      for (const role of ["anon", "authenticated", "service_role"])
        for (const f of ["mark_blocked(text,integer,integer)", "mark_guard()"]) {
          const [r] =
            await sql`select has_function_privilege(${role}, ${`public.${f}`}, 'execute') p`;
          expect(r!["p"], `${role} ${f}`).toBe(false);
        }
      // a table of the same name in the caller's temporary schema does not deceive the guard
      const f = FIELDS[2]!;
      const r = await as(sql, "authenticated", O(2), async (tx) => {
        await tx.unsafe("create temp table seeds (id uuid, realm text)");
        await tx`insert into pg_temp.seeds values (${V(2)}, 'lab')`;
        return tx`insert into public.plantings (seed_id, kind, x, y) values (${V(2)}, 'tree', ${f.x}, ${f.y})`;
      });
      expect(r.out).toBe("mark reserved");
    });

    it("Z: a second run does nothing", async () => {
      const objects = () =>
        sql`select oid::text, xmin::text from pg_proc where proname in ('mark_blocked', 'mark_guard') union all select oid::text, xmin::text from pg_trigger where tgname = 'mark_guard' order by 1`;
      const was = await objects();
      notices.length = 0;
      await run(sql);
      expect(notices).toEqual(["0229: bereits eingespielt – nichts getan"]);
      expect(await objects()).toEqual(was);
    });
  });

  it("C: the forged requests on Störwerder pass every guard of today and fail with 0229", async () => {
    const { sql } = await before("faelschung");
    const [seed, uid] = [V(800), O(800)];
    await sql.unsafe("set session_replication_role = replica");
    await sql`insert into public.seeds (id, name, owner, x, y, hue, realm, user_id, created_at) values (${seed}, 'S', 'S', 647, 557, 1, 'europe-3', ${uid}, now() - interval '30 days')`;
    await sql`insert into public.purchases (seed_id, user_id, item, cost, x, y, created_at) values (${seed}, ${uid}, 'herbs', 90, 650, 557, now() - interval '20 days')`;
    await sql.unsafe("set session_replication_role = origin");
    const forged = async () => [
      (
        await as(
          sql,
          "authenticated",
          uid,
          (tx) =>
            tx`insert into public.purchases (seed_id, user_id, item, x, y) values (${seed}, ${uid}, 'hunter', 610, 600)`,
        )
      ).out,
      (
        await as(
          sql,
          "authenticated",
          uid,
          (tx) =>
            tx`insert into public.building_moves (seed_id, user_id, item, x, y) values (${seed}, ${uid}, 'herbs', 612, 600)`,
        )
      ).out,
      (
        await as(
          sql,
          "authenticated",
          uid,
          (tx) =>
            tx`insert into public.plantings (seed_id, kind, x, y) values (${seed}, 'tree', 570, 610)`,
        )
      ).out,
    ];
    const honest = async () => [
      (
        await as(
          sql,
          "authenticated",
          uid,
          (tx) =>
            tx`insert into public.purchases (seed_id, user_id, item, x, y) values (${seed}, ${uid}, 'hunter', 651, 560)`,
        )
      ).out,
      (
        await as(
          sql,
          "authenticated",
          uid,
          (tx) =>
            tx`insert into public.building_moves (seed_id, user_id, item, x, y) values (${seed}, ${uid}, 'herbs', 652, 560)`,
        )
      ).out,
      (
        await as(
          sql,
          "authenticated",
          uid,
          (tx) =>
            tx`insert into public.plantings (seed_id, kind, x, y) values (${seed}, 'tree', 653, 560)`,
        )
      ).out,
    ];
    expect(await forged()).toEqual(["ok", "ok", "ok"]);
    expect(await honest()).toEqual(["ok", "ok", "ok"]);
    await run(sql);
    expect(await forged()).toEqual(["mark reserved", "mark reserved", "mark reserved"]);
    expect(await honest()).toEqual(["ok", "ok", "ok"]);
  }, 120_000);

  /** Everything the migration must leave alone: functions, triggers, rights, policies, constraints and the rows themselves. */
  const catalog = async (sql: Sql) => {
    const rows = await sql.unsafe(`
      select 'f ' || p.oid::regprocedure || md5(p.prosrc) || coalesce(p.proacl::text, '-') z from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname not in ('mark_blocked', 'mark_guard')
      union all select 't ' || pg_get_triggerdef(t.oid) || t.tgenabled::text from pg_trigger t join pg_class c on c.oid = t.tgrelid where c.relnamespace = 'public'::regnamespace and not t.tgisinternal and t.tgname <> 'mark_guard'
      union all select 'r ' || c.relname || coalesce(c.relacl::text, '-') || c.relrowsecurity from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
      union all select 'p ' || tablename || policyname || cmd || coalesce(qual, '') || coalesce(with_check, '') from pg_policies where schemaname = 'public'
      union all select 'k ' || conrelid::regclass || conname || pg_get_constraintdef(oid) from pg_constraint where connamespace = 'public'::regnamespace
      order by 1`);
    const data = [];
    for (const t of [...TABLES, "civic_sites", "seeds"])
      data.push(
        await sql.unsafe(`select ctid::text, xmin::text, t::text v from public.${t} t order by 1`),
      );
    return JSON.stringify([rows, data]);
  };
  const ours = async (sql: Sql) =>
    Number(
      (
        await sql`select (select count(*) from pg_proc where proname in ('mark_blocked', 'mark_guard')) + (select count(*) from pg_trigger where tgname = 'mark_guard') n`
      )[0]!["n"],
    );

  it("Z: nothing else moves; the take-back script removes exactly the five objects", async () => {
    const { sql } = await before("sonst");
    await sql`insert into public.plantings (seed_id, kind, x, y) values (${V(3)}, 'tree', 5, 5)`;
    const was = await catalog(sql);
    await run(sql);
    expect(await catalog(sql)).toBe(was);
    expect(await ours(sql)).toBe(5);
    await sql.unsafe(sqlFile("ruecknahme"));
    expect(await catalog(sql)).toBe(was);
    expect(await ours(sql)).toBe(0);
    await run(sql);
    expect(await ours(sql)).toBe(5);
  }, 120_000);

  describe("A: Abbruch ohne jede Änderung", () => {
    const f = FIELDS[0]!;
    const row = (t: string, item: string, x: number, y: number) => (sql: Sql) =>
      sql`insert into ${sql(`public.${t}`)} (seed_id, user_id, item, cost, x, y) values (${V(0)}, ${O(0)}, ${item}, 1, ${x}, ${y})`;
    const cases: [string, (sql: Sql) => PromiseLike<unknown>, string][] = [
      ["Kauf", row("purchases", "herbs", f.x, f.y), `europe Kauf herbs ${f.x},${f.y}`],
      [
        "Umsetzung",
        row("building_moves", "herbs", f.x + 71, f.y + 51),
        `europe Umsetzung herbs ${f.x + 71},${f.y + 51}`,
      ],
      [
        "2×2-Rückkachel",
        row("purchases", "cathedral1", f.x + 72, f.y + 52),
        `europe Kauf cathedral1 ${f.x + 72},${f.y + 52}`,
      ],
      [
        "Pflanzung",
        (sql) =>
          sql`insert into public.plantings (seed_id, kind, x, y) values (${V(0)}, 'tree', ${f.x + 3}, ${f.y + 3})`,
        `europe Pflanzung tree ${f.x + 3},${f.y + 3}`,
      ],
      [
        "Gemeindebau",
        (sql) =>
          sql`insert into public.civic_sites (seed_id, chain, realm, x, y) values (${V(0)}, 'spital', 'europe', ${f.x + 3}, ${f.y + 3})`,
        `europe Gemeindebau spital ${f.x + 3},${f.y + 3}`,
      ],
      [
        "Dorfkern",
        (sql) =>
          sql`insert into public.seeds (id, name, owner, x, y, hue, realm, user_id) values (${V(700)}, 'M', 'M', ${f.x + 9}, ${f.y + 9}, 1, 'europe', ${O(700)})`,
        `europe Dorfkern Dorf ${f.x + 9},${f.y + 9}`,
      ],
    ];
    it.each(cases.map((c, i) => [c[0], i] as const))(
      "schon im Feld: %s",
      async (_, i) => {
        const { sql } = await before(`voll${i}`);
        await sql.unsafe("set session_replication_role = replica");
        await cases[i]![1](sql);
        await sql.unsafe("set session_replication_role = origin");
        const was = await catalog(sql);
        const msg = await err(run(sql));
        expect(msg).toContain("0229: 1 Eintrag/Einträge liegen schon im Feld der Mark");
        expect(msg).toContain(cases[i]![2]);
        expect(await ours(sql)).toBe(0);
        expect(await catalog(sql)).toBe(was);
        // the read-only check names the same row
        const found = (await sql.unsafe(sqlFile("abgleich")))
          .flat()
          .filter((r) => r && "karte" in r);
        expect(
          found.map((r) => `${r["karte"]} ${r["art"]} ${r["was"]} ${r["x"]},${r["y"]}`),
        ).toEqual([cases[i]![2]]);
      },
      120_000,
    );

    it("fremde Objekte gleichen Namens, fehlender Wächter aus 0195", async () => {
      const { sql } = await before("fremd");
      const tries: [string, string, RegExp][] = [
        [
          "create function public.mark_blocked(_realm text, _x integer, _y integer) returns boolean language sql as 'select false'",
          "drop function public.mark_blocked(text, integer, integer)",
          /schon in anderer Form/,
        ],
        [
          "create trigger mark_guard before insert on public.plantings for each row execute function public.sapling_guard()",
          "drop trigger mark_guard on public.plantings",
          /schon in anderer Form/,
        ],
        [
          "alter table public.purchases disable trigger economy_input_immutable",
          "alter table public.purchases enable trigger economy_input_immutable",
          /Wächter gegen UPDATE/,
        ],
      ];
      for (const [make, undo, want] of tries) {
        await sql.unsafe(make);
        const n = await ours(sql);
        expect(await err(run(sql))).toMatch(want);
        expect(await ours(sql)).toBe(n);
        await sql.unsafe(undo);
      }
      await run(sql);
      // half taken back: refused instead of silently completed
      await sql.unsafe("drop trigger mark_guard on public.plantings");
      expect(await err(run(sql))).toMatch(/schon in anderer Form/);
    }, 120_000);

    it("Sperrzeitgrenze: ein offener Schreiber hält den Lauf höchstens fünf Sekunden auf, dann Abbruch und Rollback", async () => {
      const { sql, name } = await before("sperre");
      const other = connect(name);
      await other.unsafe("begin");
      await other`insert into public.plantings (seed_id, kind, x, y) values (${V(3)}, 'tree', 6, 6)`;
      const t0 = Date.now();
      expect(await err(run(sql))).toMatch(/lock timeout/);
      const ms = Date.now() - t0;
      expect(ms).toBeGreaterThan(4500);
      expect(ms).toBeLessThan(15_000);
      expect(await ours(sql)).toBe(0);
      await other.unsafe("rollback");
      await run(sql);
      expect(await ours(sql)).toBe(5);
      expect((await sql`show lock_timeout`)[0]!["lock_timeout"]).toBe("0"); // the limit held for the run only
    }, 60_000);

    it("Fehler nach dem Lauf in derselben Transaktion: alles zurückgerollt", async () => {
      const { sql } = await before("rollback");
      const was = await catalog(sql);
      const msg = await err(
        sql.begin(async (tx) => {
          await tx.unsafe(migration(TAG));
          await tx.unsafe("select 1/0"); // e.g. a later migration of the same worker run fails
        }),
      );
      expect(msg).toMatch(/division by zero/);
      expect(await ours(sql)).toBe(0);
      expect(await catalog(sql)).toBe(was);
    }, 60_000);
  });
});
