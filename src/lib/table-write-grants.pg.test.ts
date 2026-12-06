// The ratchet for table write privileges (decision Stephan 2026-12-06) against a throw-away PostgreSQL with the
// complete schema. BUILD_MAIL_TEST_PG=postgres://… ; own database. Never point this at a shared or production database.
//
// A new table that anon or authenticated may INSERT into, UPDATE, DELETE from or TRUNCATE fails here until it is
// entered in APPROVED_WRITE_GRANTS with a reason and a release. The 41 tables of the stock (LEGACY_WRITE_GRANTS) stay
// as they are; the list may only shrink. Rule and background: AGENTS.md, docs/produktionsabweichungen.md, and the
// annotated list docs/tabellenrechte-bestand.md.
//
// What counts is the EFFECTIVE privilege of the role: granted to the role itself, to PUBLIC, to a role it is a member
// of, or on single columns (INSERT/UPDATE) — and on views as well as tables (R5 proves each way is seen).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";
import { APPROVED_WRITE_GRANTS, LEGACY_WRITE_GRANTS, type WriteGrant } from "./table-write-grants";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: the table rights ratchet must run");
const d = BASE ? describe : describe.skip;

type Row = WriteGrant & { rls: boolean; effAnon: string; effAuthenticated: string };
/** a/w: table or any column (has_any_column_privilege covers both); d/D exist on the table only. All four include PUBLIC and memberships. */
const letters = (
  role: string,
) => `concat(case when has_any_column_privilege('${role}', c.oid, 'INSERT') then 'a' end, case when has_any_column_privilege('${role}', c.oid, 'UPDATE') then 'w' end,
  case when has_table_privilege('${role}', c.oid, 'DELETE') then 'd' end, case when has_table_privilege('${role}', c.oid, 'TRUNCATE') then 'D' end)`;
/** What row level security lets the role do with its privilege: only commands a policy of that role (or of PUBLIC) exists for. */
const effective = (role: string) => {
  const pol = (cmd: string) =>
    `exists (select 1 from pg_policy p where p.polrelid = c.oid and p.polcmd in ('${cmd}', '*') and (0 = any (p.polroles) or (select oid from pg_roles where rolname = '${role}') = any (p.polroles)))`;
  return `concat(case when has_any_column_privilege('${role}', c.oid, 'INSERT') and ${pol("a")} then 'a' end, case when has_any_column_privilege('${role}', c.oid, 'UPDATE') and ${pol("w")} then 'w' end,
    case when has_table_privilege('${role}', c.oid, 'DELETE') and ${pol("d")} then 'd' end)`;
};
const QUERY = `select c.relname t, ${letters("anon")} anon, ${letters("authenticated")} auth, c.relrowsecurity rls, ${effective("anon")} eff_anon, ${effective("authenticated")} eff_auth
  from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f') order by 1`;
const read = async (q: {
  unsafe: (s: string) => PromiseLike<Record<string, unknown>[]>;
}): Promise<Record<string, Row>> =>
  Object.fromEntries(
    (await q.unsafe(QUERY)).map((r) => [
      r["t"] as string,
      {
        anon: r["anon"] as string,
        authenticated: r["auth"] as string,
        rls: r["rls"] as boolean,
        effAnon: r["eff_anon"] as string,
        effAuthenticated: r["eff_auth"] as string,
      },
    ]),
  );
const writableOf = (all: Record<string, Row>) =>
  Object.fromEntries(
    Object.entries(all)
      .filter(([, g]) => g.anon !== "" || g.authenticated !== "")
      .map(([t, g]) => [t, { anon: g.anon, authenticated: g.authenticated }]),
  );

d(
  "Tabellenrechte: Schreibrechte von anon und authenticated nur mit Begründung (vollständiges Schema, echtes PostgreSQL)",
  () => {
    const name = `twg_${process.pid}_${Date.now()}`;
    let sql: postgres.Sql;
    let actual: Record<string, Row> = {};
    beforeAll(async () => {
      await buildFullSchema(BASE!, name);
      const u = new globalThis.URL(BASE!);
      u.pathname = `/${name}`;
      sql = postgres(u.toString(), { max: 1, onnotice: () => {} });
      actual = await read(sql);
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

    it("R1 no table outside the two lists gives anon or authenticated a write privilege", () => {
      const listed = expected();
      expect(
        Object.keys(writableOf(actual)).filter((t) => !(t in listed)),
        "new table with write privileges: REVOKE them, or enter it in APPROVED_WRITE_GRANTS with reason and release",
      ).toEqual([]);
    });
    it("R2 no listed table has a privilege beyond its entry, and the lists state exactly what the database grants", () => {
      // equal letter for letter: a widened grant fails, and so does an entry a migration has already tightened (then shorten the list)
      expect(writableOf(actual)).toEqual(expected());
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

    it("R5 the check sees every way a write privilege can arise: default privileges, PUBLIC, a single column, a role membership, a view — and not a table that was revoked", async () => {
      class Undo extends Error {}
      let seen: Record<string, WriteGrant> = {};
      // one transaction that is rolled back: the probe tables, the probe role and the membership of anon never exist outside it
      await sql
        .begin(async (tx) => {
          await tx.unsafe(`
        create table public.rp_default (id integer primary key, v text);
        create table public.rp_revoked (id integer primary key, v text);
        revoke all on table public.rp_revoked from public, anon, authenticated; grant select on table public.rp_revoked to authenticated;
        create table public.rp_public (id integer primary key, v text);
        revoke all on table public.rp_public from anon, authenticated; grant insert, delete on table public.rp_public to public;
        create table public.rp_column (id integer primary key, v text);
        revoke all on table public.rp_column from public, anon, authenticated;
        grant update (v) on table public.rp_column to authenticated; grant insert (v) on table public.rp_column to anon;
        create table public.rp_member (id integer primary key, v text);
        revoke all on table public.rp_member from public, anon, authenticated;
        create role rp_role nologin; grant update, truncate on table public.rp_member to rp_role; grant rp_role to anon;
        create view public.rp_view as select id, v from public.rp_revoked;
        create view public.rp_view_revoked as select id, v from public.rp_revoked;
        revoke all on table public.rp_view_revoked from public, anon, authenticated;`);
          seen = Object.fromEntries(
            Object.entries(writableOf(await read(tx))).filter(([t]) => t.startsWith("rp_")),
          );
          throw new Undo();
        })
        .catch((e: unknown) => {
          if (!(e instanceof Undo)) throw e;
        });
      expect(seen).toEqual({
        rp_default: { anon: "awdD", authenticated: "awdD" }, // Supabase's default privileges: what a CREATE TABLE without REVOKE leaves
        rp_public: { anon: "ad", authenticated: "ad" }, // granted to PUBLIC only
        rp_column: { anon: "a", authenticated: "w" }, // granted on one column only
        rp_member: { anon: "wD", authenticated: "" }, // granted to a role anon is a member of
        rp_view: { anon: "awdD", authenticated: "awdD" }, // a view gets the same default privileges
      });
      // every one of them is outside the lists, so R1 would name it; the revoked table and view are not reported
      const listed = expected();
      expect(Object.keys(seen).filter((t) => t in listed)).toEqual([]);
      // nothing is left behind
      expect(
        (
          await sql.unsafe(
            "select (select count(*) from pg_class where relname like 'rp\\_%')::int + (select count(*) from pg_roles where rolname = 'rp_role')::int n",
          )
        )[0]!["n"],
      ).toBe(0);
      expect(await read(sql)).toEqual(actual);
    });

    it("R6 the annotated list docs/tabellenrechte-bestand.md names exactly the stock, with the privileges and the effective writes the database shows", () => {
      const doc = readFileSync(
        join(__dirname, "..", "..", "docs", "tabellenrechte-bestand.md"),
        "utf8",
      );
      const cell = (s: string) => (s.trim() === "–" ? "" : s.trim().replace(/`/g, ""));
      const rows = Object.fromEntries(
        [...doc.matchAll(/^\| `(\w+)` \|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|/gm)].map((m) => [
          m[1]!,
          {
            anon: cell(m[2]!),
            authenticated: cell(m[3]!),
            effAnon: cell(m[4]!),
            effAuthenticated: cell(m[5]!),
          },
        ]),
      );
      expect(Object.keys(rows).sort()).toEqual(Object.keys(LEGACY_WRITE_GRANTS).sort());
      const fromDb = Object.fromEntries(
        Object.keys(LEGACY_WRITE_GRANTS).map((t) => [
          t,
          {
            anon: actual[t]!.anon,
            authenticated: actual[t]!.authenticated,
            effAnon: actual[t]!.effAnon,
            effAuthenticated: actual[t]!.effAuthenticated,
          },
        ]),
      );
      expect(rows).toEqual(fromDb);
      // the two sentences of the finding
      const eff = Object.values(fromDb);
      expect([
        eff.filter((g) => g.effAnon !== "").length,
        eff.filter((g) => g.effAuthenticated !== "").length,
        eff.filter((g) => g.effAuthenticated === "").length,
      ]).toEqual([0, 20, 21]);
      expect(doc).toContain("kann in 20 Tabellen wirksam schreiben");
      expect(doc).toContain("In 21 Tabellen ist das Schreibprivileg wirkungslos");
    });
  },
);
