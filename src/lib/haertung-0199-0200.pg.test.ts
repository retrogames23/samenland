// Migrations 0199 and 0200 (Härtung H1/H2) against a throw-away PostgreSQL with the complete schema.
// BUILD_MAIL_TEST_PG=postgres://… ; own databases. Never point this at a shared or production database.
//
// 0199 takes EXECUTE on village_estate_tax(uuid, timestamptz) from PUBLIC, anon and authenticated: the function runs
// with the owner's rights and gave every signed-in player the tax total of ANY village, past the RLS of tax_receipts.
// 0200 does the same for tax_receipt_start(): anon's default privilege had survived migration 0052.
// Neither grants anything. service_role keeps exactly what it had — a right it never had is not created, and a right
// it would lose with PUBLIC makes the migration abort.
//   F  form and journal: two entries after 0198, one DO block each, no GRANT, no transaction statement
//   V  the state before: who can execute what
//   N  0199, then 0200: anon and authenticated are refused, PUBLIC holds nothing; one migration does not touch the other's function
//   D  SECURITY DEFINER callers go on working for a role that has no right on the inner function
//   S  service_role: the effective right is the same before and after — kept, not created, and never lost silently
//   U  unexpected states: abort, nothing changed
//   Z  a second and a third run change nothing
//   R  nothing else moves: every other function, every table right, bodies and settings
//   J  the whole journal ends in the target state
//   P  the read-only state script docs/sql/0199/01_zustand.sql
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: 0199/0200 DB tests must run");
const d = BASE ? describe : describe.skip;

const PREV = "0198_apply_0197_kartenraster_1024",
  T199 = "0199_haertung_village_estate_tax",
  T200 = "0200_haertung_tax_receipt_start";
const ESTATE = "public.village_estate_tax(uuid, timestamp with time zone)",
  START = "public.tax_receipt_start()";
const err = (p: PromiseLike<unknown>) =>
  Promise.resolve(p).then(
    () => "ok",
    (e: Error) => e.message,
  );
type Q = { unsafe: (s: string) => PromiseLike<Record<string, unknown>[]> };
type Rights = {
  anon: boolean;
  authenticated: boolean;
  service_role: boolean;
  public: boolean;
  acl: string;
};

/** Who can execute `sig` (effective rights: own grant, PUBLIC, memberships), whether PUBLIC holds anything, and the raw ACL. */
const rights = async (q: Q, sig: string): Promise<Rights> => {
  const r = (
    await q.unsafe(`select has_function_privilege('anon', p.oid, 'EXECUTE') a, has_function_privilege('authenticated', p.oid, 'EXECUTE') u,
      has_function_privilege('service_role', p.oid, 'EXECUTE') s,
      exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x where x.grantee = 0) pub, p.proacl::text acl
      from pg_proc p where p.oid = '${sig}'::regprocedure`)
  )[0]!;
  return {
    anon: r["a"] as boolean,
    authenticated: r["u"] as boolean,
    service_role: r["s"] as boolean,
    public: r["pub"] as boolean,
    acl: r["acl"] as string,
  };
};
/** Everything about every function of public but nothing that the two migrations may change elsewhere: one line per signature. */
const functionReport = async (q: Q) =>
  (
    await q.unsafe(`select p.oid::regprocedure::text || ' | ' || coalesce(p.proacl::text, '-') || ' | ' || md5(p.prosrc) || ' | ' || p.prosecdef::text || ' | ' ||
      coalesce(p.proconfig::text, '-') || ' | ' || p.provolatile::text || ' | ' || p.proowner::regrole::text l from pg_proc p where p.pronamespace = 'public'::regnamespace order by 1`)
  ).map((r) => r["l"] as string);
const tableReport = async (q: Q) =>
  (
    await q.unsafe(`select c.relname || ' | ' || coalesce(c.relacl::text, '-') || ' | ' || c.relrowsecurity::text l from pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'S', 'p', 'm') order by 1`)
  ).map((r) => r["l"] as string);
const executable = async (q: Q) =>
  Number(
    (
      await q.unsafe(`select count(*)::int n from pg_proc p where p.pronamespace = 'public'::regnamespace
        and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE'))`)
    )[0]!["n"],
  );

d(
  "0199/0200 Härtung: village_estate_tax und tax_receipt_start (vollständiges Schema, echtes PostgreSQL)",
  () => {
    const stamp = `${process.pid}_${Date.now()}`,
      TEMPLATE = `h12_tpl_${stamp}`;
    const dbs: string[] = [TEMPLATE],
      open: postgres.Sql[] = [];
    const urlOf = (name: string) => {
      const u = new globalThis.URL(BASE!);
      u.pathname = `/${name}`;
      return u.toString();
    };
    const connect = (name: string) => {
      const s = postgres(urlOf(name), { max: 1, onnotice: () => {} });
      open.push(s);
      return s;
    };
    /** A new database in the state before 0199 (journal up to 0198). */
    const fresh = async (tag: string) => {
      const name = `h12_${tag}_${stamp}`,
        admin = postgres(BASE!, { max: 1, onnotice: () => {} });
      try {
        await admin.unsafe(`create database ${name} template ${TEMPLATE}`);
      } finally {
        await admin.end();
      }
      dbs.push(name);
      return connect(name);
    };
    class Undo extends Error {}
    /** Runs `body` in a transaction that is always rolled back: probes (roles included) never outlive it. */
    const undone = async (
      sql: postgres.Sql,
      body: (tx: postgres.TransactionSql) => Promise<void>,
    ) =>
      sql
        .begin(async (tx) => {
          await body(tx);
          throw new Undo();
        })
        .catch((e: unknown) => {
          if (!(e instanceof Undo)) throw e;
        });
    /** Applies a migration file inside the transaction; an abort is rolled back to where the transaction stood. */
    const apply = (tx: postgres.TransactionSql, tag: string) =>
      err(tx.savepoint((sp) => sp.unsafe(migration(tag))));
    const as = (tx: postgres.TransactionSql, role: string, query: string) =>
      err(
        tx.savepoint(async (sp) => {
          await sp.unsafe(`set local role ${role}`);
          await sp.unsafe(query);
        }),
      );
    let before: postgres.Sql, seed: string;

    beforeAll(async () => {
      await buildFullSchema(BASE!, TEMPLATE, PREV);
      before = await fresh("before");
      seed = (await before`select id from public.seeds order by id limit 1`)[0]!["id"] as string;
    }, 600_000);
    afterAll(async () => {
      for (const s of open) await s.end({ timeout: 5 }).catch(() => {});
      if (BASE) for (const name of dbs.reverse()) await dropDatabase(BASE, name);
    });

    it("F form and journal: 0199 and 0200 follow 0198, each later than the one before; one DO block each, no GRANT, no transaction statement, exactly one signature", () => {
      const tags = journalTags();
      // 0199 directly after 0198 and 0200 directly after 0199. What follows 0200 is not this test's business: the run
      // that applies them adds a companion migration (0201), and later migrations come after that.
      const at = tags.indexOf(PREV);
      expect(at).toBeGreaterThanOrEqual(0);
      expect(tags.slice(at, at + 3)).toEqual([PREV, T199, T200]);
      const journal = JSON.parse(
        readFileSync(join(process.cwd(), "drizzle/migrations/meta/_journal.json"), "utf8"),
      ) as {
        entries: { tag: string; when: number }[];
      };
      const when = (t: string) => journal.entries.find((e) => e.tag === t)!.when;
      expect(when(T199)).toBeGreaterThan(when(PREV));
      expect(when(T200)).toBeGreaterThan(when(T199));
      for (const [tag, sig] of [
        [T199, ESTATE],
        [T200, START],
      ] as const) {
        const code = migration(tag)
          .split("\n")
          .filter((l) => !l.trim().startsWith("--"))
          .join("\n");
        expect(code.trim().startsWith("DO $do$"), tag).toBe(true);
        expect(code.trim().endsWith("END $do$;"), tag).toBe(true);
        expect(code.match(/\$do\$/g)?.length, tag).toBe(2);
        expect(code, tag).not.toContain("--> statement-breakpoint");
        // nothing is ever granted, to nobody; the one changing statement is the REVOKE
        expect(code, tag).not.toMatch(/\bGRANT\b/i);
        expect(code.match(/\bREVOKE\b/gi)?.length, tag).toBe(1);
        expect(code, tag).toContain("REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated");
        expect(code, tag).not.toMatch(/^\s*(BEGIN|COMMIT|ROLLBACK|START TRANSACTION)\s*;/im);
        expect(code, tag).not.toMatch(/\b(CREATE|ALTER|DROP|INSERT|UPDATE|DELETE|TRUNCATE)\b/i);
        expect(code, tag).toContain(`sig constant text := '${sig}';`);
      }
      // each file names only its own function
      expect(migration(T199)).not.toContain("tax_receipt_start(");
      expect(migration(T200)).not.toContain("village_estate_tax(");
    });

    it("V before: village_estate_tax is open to authenticated, tax_receipt_start to anon and authenticated; PUBLIC holds neither; service_role holds both by its own grant", async () => {
      expect(await rights(before, ESTATE)).toEqual({
        anon: false,
        authenticated: true,
        service_role: true,
        public: false,
        acl: "{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}",
      });
      expect(await rights(before, START)).toEqual({
        anon: true,
        authenticated: true,
        service_role: true,
        public: false,
        acl: "{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}",
      });
      expect(await executable(before)).toBe(73);
      // the leak 0199 closes: a signed-in player who owns nothing gets the tax total of a foreign village
      await undone(before, async (tx) => {
        expect(
          await as(tx, "authenticated", `select public.village_estate_tax('${seed}', now())`),
        ).toBe("ok");
        expect(await as(tx, "anon", `select public.tax_receipt_start()`)).toBe("ok");
      });
    });

    it("N 0199, then 0200: anon and authenticated are refused, PUBLIC holds nothing, service_role is unchanged; 0199 leaves tax_receipt_start alone", async () => {
      const sql = await fresh("n");
      const start0 = await rights(sql, START);
      const value = async (q: Q, role: string, call: string) => {
        let v: unknown;
        await (q as postgres.Sql).begin(async (tx) => {
          await tx.unsafe(`set local role ${role}`);
          v = (await tx.unsafe(`select ${call} v`))[0]!["v"];
        });
        return v === null ? null : String(v);
      };
      const taxBefore = await value(
          sql,
          "service_role",
          `public.village_estate_tax('${seed}', timestamptz '2027-01-01')`,
        ),
        startBefore = await value(sql, "service_role", "public.tax_receipt_start()");

      expect(await err(sql.unsafe(migration(T199)))).toBe("ok");
      expect(await rights(sql, ESTATE)).toEqual({
        anon: false,
        authenticated: false,
        service_role: true,
        public: false,
        acl: "{postgres=X/postgres,service_role=X/postgres}",
      });
      expect(await rights(sql, START)).toEqual(start0); // the other migration's function: untouched
      expect(await executable(sql)).toBe(72);
      await undone(sql, async (tx) => {
        for (const role of ["anon", "authenticated"])
          expect(
            await as(tx, role, `select public.village_estate_tax('${seed}', now())`),
            role,
          ).toMatch(/permission denied for function village_estate_tax/);
        expect(await as(tx, "anon", "select public.tax_receipt_start()")).toBe("ok"); // not yet
      });

      expect(await err(sql.unsafe(migration(T200)))).toBe("ok");
      expect(await rights(sql, START)).toEqual({
        anon: false,
        authenticated: false,
        service_role: true,
        public: false,
        acl: "{postgres=X/postgres,service_role=X/postgres}",
      });
      expect(await executable(sql)).toBe(71);
      await undone(sql, async (tx) => {
        for (const role of ["anon", "authenticated"]) {
          expect(await as(tx, role, "select public.tax_receipt_start()"), role).toMatch(
            /permission denied for function tax_receipt_start/,
          );
          expect(
            await as(tx, role, `select public.village_estate_tax('${seed}', now())`),
            role,
          ).toMatch(/permission denied for function village_estate_tax/);
        }
      });
      // service_role and the owner get the same answers as before; village_estate_tax still reaches tax_receipt_start inside
      expect(
        await value(
          sql,
          "service_role",
          `public.village_estate_tax('${seed}', timestamptz '2027-01-01')`,
        ),
      ).toBe(taxBefore);
      expect(await value(sql, "service_role", "public.tax_receipt_start()")).toBe(startBefore);
      expect(taxBefore).not.toBeNull();
      // has_role, the one function whose right a client needs, is as it was
      expect((await rights(sql, "public.has_role(uuid, public.app_role)")).authenticated).toBe(
        true,
      );
    });

    it("D SECURITY DEFINER callers go on working: a role with a right on the caller only gets the same result as before, and is refused the inner function", async () => {
      const sql = await fresh("d");
      const call = `select public.village_capped_tax_fast('${seed}', timestamptz '2027-01-01') v`;
      const expected = String((await sql.unsafe(call))[0]!["v"]);
      expect(await err(sql.unsafe(migration(T199)))).toBe("ok");
      expect(await err(sql.unsafe(migration(T200)))).toBe("ok");
      // the callers named by the catalog: exactly these two, both SECURITY DEFINER
      expect(
        (
          await sql.unsafe(`select p.proname n, p.prosecdef d from pg_proc p where p.pronamespace = 'public'::regnamespace
          and p.proname <> 'tax_receipt_start' and p.prosrc ~ '\\mtax_receipt_start\\s*\\(' order by 1`)
        ).map((r) => `${r["n"] as string} ${r["d"] as boolean}`),
      ).toEqual(["village_capped_tax_fast true", "village_estate_tax true"]);
      expect(
        (
          await sql.unsafe(`select count(*)::int n from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname <> 'village_estate_tax'
        and p.prosrc ~ '\\mvillage_estate_tax\\s*\\('`)
        )[0]!["n"],
      ).toBe(0);
      await undone(sql, async (tx) => {
        // a probe role and authenticated get the right on the CALLER only (inside this rolled-back transaction)
        await tx.unsafe(`create role h12_probe nologin; grant usage on schema public to h12_probe;
        grant execute on function public.village_capped_tax_fast(uuid, timestamp with time zone) to h12_probe, authenticated`);
        for (const role of ["h12_probe", "authenticated"]) {
          let got = "";
          expect(
            await err(
              tx.savepoint(async (sp) => {
                await sp.unsafe(`set local role ${role}`);
                got = String((await sp.unsafe(call))[0]!["v"]);
              }),
            ),
            role,
          ).toBe("ok");
          expect(got, role).toBe(expected);
          expect(await as(tx, role, "select public.tax_receipt_start()"), role).toMatch(
            /permission denied for function tax_receipt_start/,
          );
        }
      });
      expect(
        (await sql.unsafe("select count(*)::int n from pg_roles where rolname = 'h12_probe'"))[0]![
          "n"
        ],
      ).toBe(0);
      expect(Number(expected)).toBeGreaterThanOrEqual(0);
    });

    it("S service_role: the effective right is the same before and after — a direct grant stays, a missing right is NOT created, and a right that would vanish with PUBLIC or a membership aborts the migration", async () => {
      for (const [tag, sig, name] of [
        [T199, ESTATE, "village_estate_tax"],
        [T200, START, "tax_receipt_start"],
      ] as const) {
        // a) the stock: service_role holds its own grant — stays, the ACL entry is the same
        await undone(before, async (tx) => {
          expect((await rights(tx, sig)).service_role).toBe(true);
          expect(await apply(tx, tag)).toBe("ok");
          const r = await rights(tx, sig);
          expect([r.service_role, r.acl], name).toEqual([
            true,
            "{postgres=X/postgres,service_role=X/postgres}",
          ]);
        });
        // b) service_role had no right at all: it has none afterwards — nothing is granted
        await undone(before, async (tx) => {
          await tx.unsafe(`revoke all on function ${sig} from service_role`);
          expect((await rights(tx, sig)).service_role).toBe(false);
          expect(await apply(tx, tag)).toBe("ok");
          const r = await rights(tx, sig);
          expect([r.service_role, r.anon, r.authenticated, r.public, r.acl], name).toEqual([
            false,
            false,
            false,
            false,
            "{postgres=X/postgres}",
          ]);
        });
        // c) service_role had the right only through PUBLIC: the revoke would take it — abort, nothing changed
        await undone(before, async (tx) => {
          await tx.unsafe(
            `revoke all on function ${sig} from service_role; grant execute on function ${sig} to public`,
          );
          const was = await rights(tx, sig);
          expect([was.service_role, was.public]).toEqual([true, true]);
          expect(await apply(tx, tag), name).toMatch(
            /das Recht von service_role an .* hätte sich geändert \(vorher t, nachher f\)/,
          );
          expect(await rights(tx, sig), name).toEqual(was);
        });
        // d) … or only through a membership in authenticated: the same
        await undone(before, async (tx) => {
          await tx.unsafe(
            `revoke all on function ${sig} from service_role; grant authenticated to service_role`,
          );
          const was = await rights(tx, sig);
          expect(was.service_role).toBe(true);
          expect(await apply(tx, tag), name).toMatch(
            /das Recht von service_role an .* hätte sich geändert/,
          );
          expect(await rights(tx, sig), name).toEqual(was);
        });
      }
      // none of the probes outlived its transaction
      expect(await rights(before, ESTATE)).toMatchObject({
        authenticated: true,
        service_role: true,
      });
      expect(
        (
          await before.unsafe(
            "select count(*)::int n from pg_auth_members a join pg_roles r on r.oid = a.member where r.rolname = 'service_role'",
          )
        )[0]!["n"],
      ).toBe(0);
    });

    it("U unexpected states: the function is missing, the name exists twice, anon or authenticated keep the right another way — each time an abort and nothing changed", async () => {
      for (const [tag, sig, name, args] of [
        [T199, ESTATE, "village_estate_tax", "uuid, timestamp with time zone"],
        [T200, START, "tax_receipt_start", ""],
      ] as const) {
        const fn0 = await functionReport(before);
        // the function is not there
        await undone(before, async (tx) => {
          await tx.unsafe(`alter function ${sig} rename to ${name}_weg`);
          const was = await functionReport(tx);
          expect(await apply(tx, tag), name).toMatch(
            new RegExp(`Funktion public\\.${name}\\(.*\\) fehlt – nichts geändert`),
          );
          expect(await functionReport(tx)).toEqual(was);
        });
        // a second signature of the same name
        await undone(before, async (tx) => {
          await tx.unsafe(
            `create function public.${name}(${args ? args + ", " : ""}_zusatz integer) returns integer language sql stable as 'select 1'`,
          );
          const was = await functionReport(tx);
          expect(await apply(tx, tag), name).toMatch(
            new RegExp(
              `${name} ist 2 mal vorhanden \\(erwartet: genau eine Signatur\\) – nichts geändert`,
            ),
          );
          expect(await functionReport(tx)).toEqual(was);
        });
        // anon keeps the right through a role it is a member of
        await undone(before, async (tx) => {
          await tx.unsafe(
            `create role h12_weg nologin; grant execute on function ${sig} to h12_weg; grant h12_weg to anon`,
          );
          const was = await rights(tx, sig);
          expect(await apply(tx, tag), name).toMatch(
            /anon kann .* weiterhin ausführen \(anderer Rechteweg\) – alles zurückgenommen/,
          );
          expect(await rights(tx, sig)).toEqual(was);
        });
        // … and authenticated
        await undone(before, async (tx) => {
          await tx.unsafe(
            `create role h12_weg nologin; grant execute on function ${sig} to h12_weg; grant h12_weg to authenticated`,
          );
          const was = await rights(tx, sig);
          expect(await apply(tx, tag), name).toMatch(
            /authenticated kann .* weiterhin ausführen \(anderer Rechteweg\) – alles zurückgenommen/,
          );
          expect(await rights(tx, sig)).toEqual(was);
        });
        expect(await functionReport(before), name).toEqual(fn0);
      }
      expect(
        (
          await before.unsafe("select count(*)::int n from pg_roles where rolname like 'h12\\_%'")
        )[0]!["n"],
      ).toBe(0);
    });

    it("Z a second and a third run change nothing", async () => {
      const sql = await fresh("z");
      expect(await err(sql.unsafe(migration(T199)))).toBe("ok");
      expect(await err(sql.unsafe(migration(T200)))).toBe("ok");
      const fn = await functionReport(sql),
        tab = await tableReport(sql);
      for (let i = 0; i < 2; i++) {
        expect(await err(sql.unsafe(migration(T199)))).toBe("ok");
        expect(await err(sql.unsafe(migration(T200)))).toBe("ok");
        expect(await functionReport(sql)).toEqual(fn);
        expect(await tableReport(sql)).toEqual(tab);
      }
      // the order does not matter either: 0200 before 0199 ends in the same state
      const other = await fresh("z2");
      expect(await err(other.unsafe(migration(T200)))).toBe("ok");
      expect(await err(other.unsafe(migration(T199)))).toBe("ok");
      expect(await functionReport(other)).toEqual(fn);
    });

    it("R nothing else moves: of all functions only the ACL of the two changes — bodies, DEFINER, settings, owners and every table right stay", async () => {
      const sql = await fresh("r");
      const fn0 = await functionReport(sql),
        tab0 = await tableReport(sql);
      expect(fn0.length).toBeGreaterThan(160);
      expect(await err(sql.unsafe(migration(T199)))).toBe("ok");
      const fn1 = await functionReport(sql);
      expect(await err(sql.unsafe(migration(T200)))).toBe("ok");
      const fn2 = await functionReport(sql);
      const changed = (a: string[], b: string[]) =>
        a.filter((l, i) => l !== b[i]).map((l) => l.split(" | ")[0]);
      expect(fn1.length).toBe(fn0.length);
      expect(changed(fn0, fn1)).toEqual(["village_estate_tax(uuid,timestamp with time zone)"]);
      expect(changed(fn1, fn2)).toEqual(["tax_receipt_start()"]);
      // of the changed lines only the ACL differs
      const rest = (l: string) =>
        l
          .split(" | ")
          .filter((_, i) => i !== 1)
          .join(" | ");
      expect(fn2.map(rest)).toEqual(fn0.map(rest));
      expect(await tableReport(sql)).toEqual(tab0);
    });

    it("J the whole journal built from scratch ends in the target state", async () => {
      const name = `h12_full_${stamp}`;
      dbs.push(name);
      await buildFullSchema(BASE!, name);
      const sql = connect(name);
      for (const sig of [ESTATE, START])
        expect(await rights(sql, sig), sig).toEqual({
          anon: false,
          authenticated: false,
          service_role: true,
          public: false,
          acl: "{postgres=X/postgres,service_role=X/postgres}",
        });
      // 71 after 0200; 0211 adds the formula ft2_4_since (read by resource_cap, executable by anon) → 72; 0239 the client RPC stroll_memory_keep
      expect(await executable(sql)).toBe(73);
    }, 600_000);

    it("P the state script (read-only): vorher / ziel / unbekannt, the announced action, service_role the same before and after, and the warning when service_role would lose its right", async () => {
      const script = readFileSync(join(process.cwd(), "docs/sql/0199/01_zustand.sql"), "utf8");
      expect(script).toMatch(/^BEGIN TRANSACTION READ ONLY;$/m);
      expect(script.trim().endsWith("ROLLBACK;")).toBe(true);
      expect(
        script
          .split("\n")
          .filter((l) => !l.trim().startsWith("--"))
          .join("\n"),
      ).not.toMatch(/\b(GRANT|REVOKE|INSERT|UPDATE|DELETE|ALTER|CREATE|DROP|TRUNCATE)\b/i);
      const run = async (q: postgres.Sql | postgres.TransactionSql) => {
        const body = script
          .replace(/^BEGIN TRANSACTION READ ONLY;$/m, "")
          .replace(/^ROLLBACK;\s*$/m, "");
        const sets = (await q.unsafe(body)) as unknown as Record<string, unknown>[][];
        const first = sets[0]!;
        return {
          rows: first.map(
            (r) =>
              `${r["migration"] as string} ${r["stand"] as string} / ${r["aktion"] as string} / svc ${String(r["service_role_wirksam"])}`,
          ),
          md5: first.map((r) => r["rumpf_md5"] as string),
          callers: sets[1]!.map(
            (r) =>
              `${r["funktion"] as string} <- ${r["art"] as string} ${r["aufrufer"] as string} ${r["rechte"] as string}`,
          ),
          members: sets[2]!.length,
        };
      };
      const sql = await fresh("p");
      const v = await run(sql);
      expect(v.rows).toEqual([
        "0199 vorher / entziehen / svc true",
        "0200 vorher / entziehen / svc true",
      ]);
      expect(v.callers).toEqual([
        "tax_receipt_start <- funktion village_capped_tax_fast DEFINER",
        "tax_receipt_start <- funktion village_estate_tax DEFINER",
      ]);
      expect(v.members).toBe(0);
      // the script names in advance what the migration will refuse
      await undone(sql, async (tx) => {
        await tx.unsafe(
          `revoke all on function ${START} from service_role; grant execute on function ${START} to public`,
        );
        expect((await run(tx)).rows[1]).toBe(
          "0200 vorher / ABBRUCH (service_role verlöre das Recht) / svc true",
        );
        await tx.unsafe(
          `create function public.village_estate_tax(_x integer) returns integer language sql stable as 'select 1'`,
        );
        expect((await run(tx)).rows[0]).toBe(
          "0199 unbekannt / ABBRUCH (nichts wird geändert) / svc true",
        );
      });
      expect(await err(sql.unsafe(migration(T199)))).toBe("ok");
      expect((await run(sql)).rows).toEqual([
        "0199 ziel / nichts / svc true",
        "0200 vorher / entziehen / svc true",
      ]);
      expect(await err(sql.unsafe(migration(T200)))).toBe("ok");
      const n = await run(sql);
      expect(n.rows).toEqual(["0199 ziel / nichts / svc true", "0200 ziel / nichts / svc true"]);
      expect(n.md5).toEqual(v.md5);
      // the script itself runs in a read-only transaction
      expect(await err(sql.unsafe(script))).toBe("ok");
    });
  },
);
