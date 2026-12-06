// The ratchet for table write privileges (decision Stephan 2026-12-06) against a throw-away PostgreSQL with the
// complete schema. BUILD_MAIL_TEST_PG=postgres://… ; own database. Never point this at a shared or production database.
//
// A new table that anon or authenticated may INSERT into, UPDATE, DELETE from or TRUNCATE fails here until it is
// entered in APPROVED_WRITE_GRANTS with a reason and a release. The 41 tables of the stock (LEGACY_WRITE_GRANTS) stay
// as they are; the list may only shrink. Rule and background: AGENTS.md, docs/produktionsabweichungen.md.
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";
import { APPROVED_WRITE_GRANTS, LEGACY_WRITE_GRANTS, type WriteGrant } from "./table-write-grants";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: the table rights ratchet must run");
const d = BASE ? describe : describe.skip;

d(
  "Tabellenrechte: Schreibrechte von anon und authenticated nur mit Begründung (vollständiges Schema, echtes PostgreSQL)",
  () => {
    const name = `twg_${process.pid}_${Date.now()}`;
    let sql: postgres.Sql;
    let actual: Record<string, WriteGrant & { rls: boolean }> = {};
    beforeAll(async () => {
      await buildFullSchema(BASE!, name);
      const u = new globalThis.URL(BASE!);
      u.pathname = `/${name}`;
      sql = postgres(u.toString(), { max: 1, onnotice: () => {} });
      const letters = (
        role: string,
      ) => `concat(case when has_table_privilege('${role}', c.oid, 'INSERT') then 'a' end, case when has_table_privilege('${role}', c.oid, 'UPDATE') then 'w' end,
      case when has_table_privilege('${role}', c.oid, 'DELETE') then 'd' end, case when has_table_privilege('${role}', c.oid, 'TRUNCATE') then 'D' end)`;
      const rows =
        await sql.unsafe(`select c.relname t, ${letters("anon")} anon, ${letters("authenticated")} auth, c.relrowsecurity rls
      from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f') order by 1`);
      actual = Object.fromEntries(
        rows.map((r) => [
          r["t"] as string,
          {
            anon: r["anon"] as string,
            authenticated: r["auth"] as string,
            rls: r["rls"] as boolean,
          },
        ]),
      );
    }, 600_000);
    afterAll(async () => {
      await sql?.end({ timeout: 5 }).catch(() => {});
      if (BASE) await dropDatabase(BASE, name);
    });

    const expected = (): Record<string, WriteGrant> => ({
      ...LEGACY_WRITE_GRANTS,
      ...Object.fromEntries(
        Object.entries(APPROVED_WRITE_GRANTS).map(([t, g]) => [
          t,
          { anon: g.anon, authenticated: g.authenticated },
        ]),
      ),
    });
    const writable = () =>
      Object.fromEntries(
        Object.entries(actual)
          .filter(([, g]) => g.anon !== "" || g.authenticated !== "")
          .map(([t, g]) => [t, { anon: g.anon, authenticated: g.authenticated }]),
      );

    it("R1 no table outside the two lists gives anon or authenticated a write privilege", () => {
      const listed = expected();
      expect(
        Object.keys(writable()).filter((t) => !(t in listed)),
        "new table with write privileges: REVOKE them, or enter it in APPROVED_WRITE_GRANTS with reason and release",
      ).toEqual([]);
    });
    it("R2 no listed table has a privilege beyond its entry, and the lists state exactly what the database grants", () => {
      // equal letter for letter: a widened grant fails, and so does an entry a migration has already tightened (then shorten the list)
      expect(writable()).toEqual(expected());
    });
    it("R3 the stock is frozen at 41 tables and may only shrink; every approved table states its reason and release", () => {
      expect(Object.keys(LEGACY_WRITE_GRANTS).length).toBeLessThanOrEqual(41);
      for (const [t, g] of Object.entries(LEGACY_WRITE_GRANTS)) {
        expect(
          /^a?w?d?D?$/.test(g.anon) &&
            /^a?w?d?D?$/.test(g.authenticated) &&
            (g.anon + g.authenticated).length > 0,
          t,
        ).toBe(true);
        expect(t in APPROVED_WRITE_GRANTS, `${t} is listed twice`).toBe(false);
      }
      for (const [t, g] of Object.entries(APPROVED_WRITE_GRANTS)) {
        expect(
          g.reason.trim().length >= 20 && g.released.trim().length > 0,
          `${t}: reason and release`,
        ).toBe(true);
        expect(/^a?w?d?D?$/.test(g.anon) && /^a?w?d?D?$/.test(g.authenticated), t).toBe(true);
      }
    });
    it("R4 every table that gives anon or authenticated a write privilege has row level security switched on", () => {
      expect(
        Object.entries(actual)
          .filter(([, g]) => (g.anon !== "" || g.authenticated !== "") && !g.rls)
          .map(([t]) => t),
      ).toEqual([]);
    });
    it("R5 the check itself: a new table with default privileges is found, a revoked one is not", async () => {
      const found = async (t: string) =>
        (
          await sql.unsafe(
            `select has_table_privilege('anon', 'public.${t}', 'INSERT') or has_table_privilege('authenticated', 'public.${t}', 'INSERT') w`,
          )
        )[0]!["w"];
      await sql.unsafe("create table public.ratchet_probe_offen (id integer primary key)");
      await sql.unsafe(
        "create table public.ratchet_probe_eng (id integer primary key); revoke all on table public.ratchet_probe_eng from public, anon, authenticated; grant select on table public.ratchet_probe_eng to authenticated",
      );
      expect([await found("ratchet_probe_offen"), await found("ratchet_probe_eng")]).toEqual([
        true,
        false,
      ]);
      await sql.unsafe("drop table public.ratchet_probe_offen, public.ratchet_probe_eng");
    });
  },
);
