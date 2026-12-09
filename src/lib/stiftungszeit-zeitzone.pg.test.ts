// The time zone of database tests, and the known time-zone dependence of the Stiftungszeit in SQL.
// BUILD_MAIL_TEST_PG=postgres://… ; own databases. Never point this at a shared or production database.
//
//   U  the test environment: every database test session runs in UTC, whatever the server's own zone is
//   Z  the known point (docs/zeitzone-datenbanktests.md): migration 0165 computes the Stiftungszeit with
//      `timestamptz + interval '14 days'` / `'28 days'` — calendar days of the SESSION time zone — while TypeScript adds
//      fixed 336 / 672 hours (stiftungszeit.ts). In a UTC session both agree. In a session with daylight saving time they
//      differ by exactly one hour when a clock change lies in the span. This file states that difference with fixed
//      instants around both changes (2026-10-25 and 2027-03-28) and with EXPLICIT session zones (UTC and Europe/Berlin),
//      so the central UTC setting cannot hide it.
// Nothing here is repaired: 0165 stays as it is. If the SQL is ever changed to fixed intervals (336 and 672 hours, its own
// decision and migration), the Berlin expectations of Z2–Z5 become those of UTC and Z6 names the new text.
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { STIFT_MAX_MS, STIFT_MS, stiftCloseAllowed, stiftExtend } from "@/game/stiftungszeit";
import { withSessionTimeZone, withUtcSession } from "@/test/db-timezone";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: the time zone tests must run");
const d = BASE ? describe : describe.skip;
const H = 3.6e6;
const err = (p: PromiseLike<unknown>) =>
  Promise.resolve(p).then(
    () => "ok",
    (e: Error) => e.message,
  );

/** Close instants (UTC) and what the two clock changes of Europe/Berlin do to the 14 and the 28 calendar days after them. */
const CASES = [
  // autumn 2026: summer time ends on 2026-10-25 01:00 UTC — a calendar day of that span has 25 hours
  {
    name: "Herbst: 14 Tage enden vor der Umstellung",
    done: "2026-10-10T12:00:00Z",
    berlin: [336, 673],
  },
  { name: "Herbst: Umstellung in den 14 Tagen", done: "2026-10-20T12:00:00Z", berlin: [337, 673] },
  {
    name: "Herbst: Umstellung nur in den 28 Tagen",
    done: "2026-10-05T12:00:00Z",
    berlin: [336, 673],
  },
  {
    name: "Herbst: eine Stunde nach der Umstellung",
    done: "2026-10-25T02:00:00Z",
    berlin: [336, 672],
  },
  // spring 2027: summer time begins on 2027-03-28 01:00 UTC — a calendar day of that span has 23 hours
  {
    name: "Frühjahr: Umstellung in den 14 Tagen",
    done: "2027-03-20T12:00:00Z",
    berlin: [335, 671],
  },
  {
    name: "Frühjahr: Umstellung nur in den 28 Tagen",
    done: "2027-03-05T12:00:00Z",
    berlin: [336, 671],
  },
  {
    name: "Frühjahr: eine Stunde nach der Umstellung",
    done: "2027-03-28T02:00:00Z",
    berlin: [336, 672],
  },
  // far from any change
  {
    name: "Winter: keine Umstellung in Reichweite",
    done: "2026-12-06T22:00:00Z",
    berlin: [336, 672],
  },
] as const;

d(
  "Zeitzone der Datenbanktests und bekannte Zeitzonenabhängigkeit der Stiftungszeit (vollständiges Schema, echtes PostgreSQL)",
  () => {
    const DB = `tz_${process.pid}_${Date.now()}`;
    const dbs: string[] = [DB],
      open: postgres.Sql[] = [];
    let url = "";
    const connect = (u: string) => {
      const s = postgres(u, { max: 1, onnotice: () => {} });
      open.push(s);
      return s;
    };
    const zone = async (s: postgres.Sql) => (await s`show timezone`)[0]!["TimeZone"] as string;
    /** The address of database `name` on the test server, with everything else of the test address. */
    const at = (name: string) => {
      const u = new globalThis.URL(BASE!);
      u.pathname = `/${name}`;
      return u.toString();
    };
    const bare = (u: string) => {
      const x = new globalThis.URL(u);
      x.search = "";
      return x.toString();
    };
    let utc: postgres.Sql, berlin: postgres.Sql;

    beforeAll(async () => {
      url = await buildFullSchema(BASE!, DB);
      // the two sessions of part Z name their zone themselves — independent of the central setting
      utc = connect(withSessionTimeZone(url, "UTC"));
      berlin = connect(withSessionTimeZone(url, "Europe/Berlin"));
    }, 600_000);
    afterAll(async () => {
      for (const s of open) await s.end({ timeout: 5 }).catch(() => {});
      if (BASE) for (const name of dbs) await dropDatabase(BASE, name);
    });

    // ============================================================ U test environment ============================================================
    it("U1 the address of the database tests names UTC (set centrally in src/test/setup.ts before any test file reads it)", () => {
      expect(new globalThis.URL(BASE!).searchParams.get("TimeZone")).toBe("UTC");
      // the rule itself: an address without a zone gets UTC; one that names a zone keeps it; nothing else of the address changes
      expect(withUtcSession("postgres://u:p%40w@host:5432/db")).toBe(
        "postgres://u:p%40w@host:5432/db?TimeZone=UTC",
      );
      expect(withUtcSession("postgres://u@host/db?sslmode=require")).toBe(
        "postgres://u@host/db?sslmode=require&TimeZone=UTC",
      );
      expect(withUtcSession("postgres://u@host/db?TimeZone=Europe%2FBerlin")).toBe(
        "postgres://u@host/db?TimeZone=Europe%2FBerlin",
      );
      expect(withUtcSession("postgres://u@host/db?options=-c%20TimeZone%3DAsia%2FTokyo")).toBe(
        "postgres://u@host/db?options=-c%20TimeZone%3DAsia%2FTokyo",
      );
      expect([withUtcSession(undefined), withUtcSession(""), withUtcSession("kein url")]).toEqual([
        undefined,
        "",
        "kein url",
      ]);
      expect(withSessionTimeZone("postgres://u@host/db?TimeZone=UTC", "Europe/Berlin")).toBe(
        "postgres://u@host/db?TimeZone=Europe%2FBerlin",
      );
    });
    it("U2 every way a test opens a database gives a UTC session: the server address, a database of the test kit, a database a test creates itself, a copy of a template — and a database of the test kit even without the address", async () => {
      const admin = connect(BASE!);
      const own = `${DB}_own`,
        copy = `${DB}_copy`;
      dbs.push(own, copy);
      await admin.unsafe(`create database ${own}`);
      await admin.unsafe(`create database ${copy} template ${own}`);
      const seen = {
        server: await zone(admin),
        testkit: await zone(connect(url)),
        own: await zone(connect(at(own))),
        copy: await zone(connect(at(copy))),
        testkitWithoutAddressZone: await zone(connect(bare(url))), // only the setting stored in the database by buildFullSchema
      };
      expect(seen).toEqual({
        server: "UTC",
        testkit: "UTC",
        own: "UTC",
        copy: "UTC",
        testkitWithoutAddressZone: "UTC",
      });
      expect(
        (
          await admin.unsafe(
            `select s.setconfig::text c from pg_db_role_setting s join pg_database b on b.oid = s.setdatabase where b.datname = '${DB}' and s.setrole = 0`,
          )
        )[0]?.["c"],
      ).toBe("{TimeZone=UTC}");
      // the zone the server itself is configured with plays no part (it is Europe/Berlin on the machine these tests were written on)
      const server = (
        await admin.unsafe("select reset_val from pg_settings where name = 'TimeZone'")
      )[0]!["reset_val"] as string;
      expect(server).toBe("UTC"); // what a RESET would give this session: the address, not the server file
    });

    // ============================================================ Z the known dependence ============================================================
    it("Z1 the two sessions of this part run in the zone they name: UTC and Europe/Berlin", async () => {
      expect([await zone(utc), await zone(berlin)]).toEqual(["UTC", "Europe/Berlin"]);
      // the clock changes this file is about, as Europe/Berlin has them
      const off = async (t: string) =>
        (await berlin.unsafe(`select extract(timezone from timestamptz '${t}')::int / 3600 h`))[0]![
          "h"
        ];
      expect([
        await off("2026-10-25T00:59:59Z"),
        await off("2026-10-25T01:00:00Z"),
        await off("2027-03-28T00:59:59Z"),
        await off("2027-03-28T01:00:00Z"),
      ]).toEqual([2, 1, 1, 2]);
    });

    const hours = async (s: postgres.Sql, done: string) => {
      const r = (
        await s.unsafe(
          `select extract(epoch from (t + interval '14 days') - t) / 3600 a, extract(epoch from (t + interval '28 days') - t) / 3600 b from (select timestamptz '${done}' t) x`,
        )
      )[0]!;
      return [Number(r["a"]), Number(r["b"])];
    };
    it("Z2 UTC session: the SQL expressions of 0165 (done + interval '14 days' / '28 days') are exactly TypeScript's fixed 336 and 672 hours, at every instant", async () => {
      for (const c of CASES) {
        const t = Date.parse(c.done);
        expect(await hours(utc, c.done), c.name).toEqual([
          (stiftExtend(t, null) - t) / H,
          STIFT_MAX_MS / H,
        ]);
      }
      expect([STIFT_MS / H, STIFT_MAX_MS / H]).toEqual([336, 672]);
    });
    it("Z3 Europe/Berlin session — KNOWN DIFFERENCE: the same SQL expressions give 337 / 673 hours across the autumn change and 335 / 671 across the spring change; TypeScript stays at 336 / 672", async () => {
      const got: Record<string, number[]> = {},
        want: Record<string, number[]> = {};
      for (const c of CASES) {
        got[c.name] = await hours(berlin, c.done);
        want[c.name] = [...c.berlin];
      }
      expect(got).toEqual(want);
      // the difference to TypeScript is never more than one hour, and only where a clock change lies in the span
      const differing = CASES.filter((c) => c.berlin[0] !== 336 || c.berlin[1] !== 672).map(
        (c) => c.name,
      );
      expect(differing.length).toBe(5);
      for (const c of CASES)
        expect(
          Math.max(Math.abs(c.berlin[0] - 336), Math.abs(c.berlin[1] - 672)),
          c.name,
        ).toBeLessThanOrEqual(1);
    });

    /** A closed Stiftung stage of a sample village with fixed instants, written past the guards (they are not the subject): only the CHECK constraints count. */
    let nr = 0;
    const stage = (s: postgres.Sql, done: string, untilMs: number) =>
      err(
        s.begin(async (tx) => {
          await tx`set local session_replication_role = replica`;
          await tx.unsafe(`insert into public.stift_stages (seed_id, bau, nr, price, paid, opened_at, funded_at, done_at, until_at, kontor, wood_store, stone_store)
      select id, 'spital', ${++nr}, 2000, 2000, timestamptz '${done}', timestamptz '${done}', timestamptz '${done}', timestamptz '${new Date(untilMs).toISOString()}', 0, 30, 20 from public.seeds order by id limit 1`);
        }),
      );
    it("Z4 the constraint stift_stages_until, UTC session: every end TypeScript computes is accepted — the shortest (14 days) and the longest allowed (28 days), at every instant", async () => {
      for (const c of CASES) {
        const t = Date.parse(c.done);
        expect(stiftCloseAllowed(t, t + STIFT_MS), c.name).toBe(true);
        expect(
          [
            await stage(utc, c.done, stiftExtend(t, null)),
            await stage(utc, c.done, t + STIFT_MAX_MS),
          ],
          c.name,
        ).toEqual(["ok", "ok"]);
        // one millisecond less or more is outside
        expect(await stage(utc, c.done, t + STIFT_MS - 1)).toMatch(
          /violates check constraint "stift_stages_until"/,
        );
        expect(await stage(utc, c.done, t + STIFT_MAX_MS + 1)).toMatch(
          /violates check constraint "stift_stages_until"/,
        );
      }
    });
    it("Z5 the same constraint, Europe/Berlin session — KNOWN DIFFERENCE: an end TypeScript computes is refused when a clock change lies in the span (14-day end in autumn, 28-day end in spring)", async () => {
      const got: Record<string, string[]> = {},
        want: Record<string, string[]> = {};
      for (const c of CASES) {
        const t = Date.parse(c.done);
        const a = await stage(berlin, c.done, stiftExtend(t, null)),
          b = await stage(berlin, c.done, t + STIFT_MAX_MS);
        got[c.name] = [a, b].map((x) =>
          x === "ok"
            ? "ok"
            : /violates check constraint "stift_stages_until"/.test(x)
              ? "abgelehnt"
              : x,
        );
        // the lower bound is 14 calendar days, the upper bound 28: an end of 336 h is refused where 14 days are 337 h, one of 672 h where 28 days are 671 h
        want[c.name] = [
          c.berlin[0] > 336 ? "abgelehnt" : "ok",
          c.berlin[1] < 672 ? "abgelehnt" : "ok",
        ];
      }
      expect(got).toEqual(want);
      expect(
        Object.entries(got)
          .filter(([, v]) => v.includes("abgelehnt"))
          .map(([k]) => k),
      ).toEqual([
        "Herbst: Umstellung in den 14 Tagen",
        "Frühjahr: Umstellung in den 14 Tagen",
        "Frühjahr: Umstellung nur in den 28 Tagen",
      ]);
      // this is what stiftung.pg.test.ts S4/K5 ran into on a server in Europe/Berlin: a row that is valid in UTC …
      const done = "2026-10-20T12:00:00Z",
        t = Date.parse(done),
        before = nr;
      expect(await stage(utc, done, t + STIFT_MS)).toBe("ok");
      // … is refused by the very same constraint as soon as a Berlin session touches it, although nothing of it changes
      const touch = (s: postgres.Sql) =>
        err(
          s.begin(async (tx) => {
            await tx`set local session_replication_role = replica`;
            await tx.unsafe(`update public.stift_stages set paid = paid where nr = ${before + 1}`);
          }),
        );
      expect(await touch(berlin)).toMatch(/violates check constraint "stift_stages_until"/);
      expect(await touch(utc)).toBe("ok");
    });
    it("Z6 where the dependence sits: the constraint and stift_close of 0165 say interval '14 days' / '28 days'; TypeScript says 14 × 86 400 000 ms", async () => {
      const con = (
        await utc.unsafe(
          "select pg_get_constraintdef(oid) d from pg_constraint where conname = 'stift_stages_until'",
        )
      )[0]!["d"] as string;
      expect(con).toBe(
        "CHECK (((until_at IS NULL) OR ((until_at >= (done_at + '14 days'::interval)) AND (until_at <= (done_at + '28 days'::interval)))))",
      );
      const src = (
        await utc.unsafe(
          "select prosrc s from pg_proc where proname = 'stift_close' and pronamespace = 'public'::regnamespace",
        )
      )[0]!["s"] as string;
      expect(src).toContain("nu := greatest(done, coalesce(prev, done)) + interval '14 days';");
      expect(src).toContain(
        "IF nu > done + interval '28 days' THEN RAISE EXCEPTION 'store full'; END IF;",
      );
      expect([STIFT_MS, STIFT_MAX_MS]).toEqual([14 * 864e5, 28 * 864e5]);
    });
  },
);
