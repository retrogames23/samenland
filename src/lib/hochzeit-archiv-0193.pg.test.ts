// Migration 0193 (vier historische Hochzeitsabweichungen: je eine belegte Archivzeile, danach Freigabe der Quarantäne)
// against a throw-away PostgreSQL with the COMPLETE schema (full-schema.testkit.ts: every journal migration, unchanged).
// BUILD_MAIL_TEST_PG=postgres://… ; own databases. Never point this at a shared or production database.
//
// The four villages are rebuilt from the read-only production snapshot of 2026-12-06 09:20:13 UTC, reduced to what
// decides the wedding calendar (hochzeit-archiv-0193.fixture.json). Purchases carry no price, tax receipts the amount 1, every other
// booking is left out, so the chests here are not the production chests — the CHANGE of each chest is, and the calendars are
// the production calendars to the millisecond. The real server code (loadEconomyInput, planReceipts, settleWeddings,
// calculateTreasury) runs against the database through pg-supabase.testkit.ts.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";
import { economyWorldAt } from "@/game/economy-world";
import { setRealm, type Realm } from "@/game/time";
import { planReceipts } from "@/game/wedding-receipts";
import { weddingCalendar } from "@/game/weddings";

type Fixture = {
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
  tax_receipts: {
    seed_id: string;
    day: number;
    population: number;
    households: number;
    income: number;
    assessed_at: string;
    version: number;
  }[];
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
  wedding_quarantine: {
    seed_id: string;
    reason: string;
    indices: number[];
    details: Record<string, unknown>;
    detected_at: string;
  }[];
};
const fixture = JSON.parse(
  readFileSync(join(__dirname, "hochzeit-archiv-0193.fixture.json"), "utf8"),
) as Fixture;

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: 0193 DB tests must run");
const d = BASE ? describe : describe.skip;

const pg = vi.hoisted(() => ({
  sql: null as unknown as import("postgres").Sql,
  before: null as import("./pg-supabase.testkit").PgBefore | null,
}));
vi.mock("@/game/versorgung/kopplung", async (echt) => (await import("./kopplung.testkit")).nurLab(await echt()));   // the uncoupled path
vi.mock("@/integrations/supabase/client.server", async () =>
  (await import("./pg-supabase.testkit")).pgSupabase(pg),
);
// tax formulas are out of scope here (the copy holds nine villages, not the maps): the booking path is
vi.mock("@/game/resident-tax", () => ({
  residentTax: () => ({ population: 5, households: 2, income: 3 }),
}));
const { loadEconomyInput, settleWeddings, calculateTreasury, bookedReceipts, activeQuarantine } =
  await import("./treasury.server");

const TAG = "0193_hochzeit_archiv_vier_doerfer";
/** The release note, worded by Stephan on 2026-12-06 — immutable once written. */
const RELEASE_NOTE =
  "Fachliche Freigabe durch Stephan; technische Ausführung mit Migration 0193. Beweisauswertung Phase 3 vom 06.12.2026: Zum Belegzeitpunkt zählte eine inzwischen verlorene fertige Straße.";
const FOOD = "array['fisher','hunter','granary','dairy']";
const SINCE = "timestamptz '2026-11-12 00:00:00+00'",
  SNAPSHOT = "timestamptz '2026-12-06 09:20:13.425081+00'";
const TEMPLATE = `h0193_tpl_${process.pid}`;
const url = (name: string) => {
  const u = new globalThis.URL(BASE!);
  u.pathname = `/${name}`;
  return u.toString();
};
const err = (p: PromiseLike<unknown>) =>
  Promise.resolve(p).then(
    () => "ok",
    (e: Error) => e.message,
  );
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** What the evidence (samenland-beweisauswertung-phase3.zip) established, per village. */
const PROVEN = [
  {
    name: "Thunis Hideout",
    id: "048e29db-1c34-4a72-b534-d7f777fa666a",
    realm: "europe-2",
    from: "2026-12-01T03:06:59.922Z",
    to: "2026-12-01T03:06:59.923Z",
    index: 1,
    fields: ["dowry", "next_at"],
    plusAtSnapshot: 6,
    calendar: [
      ["2026-11-16T14:06:59.922Z", 38],
      ["2026-12-01T03:06:59.922Z", 68],
      ["2026-12-06T16:06:59.922Z", 62],
      ["2026-12-12T05:06:59.922Z", 62],
      ["2026-12-17T09:06:59.922Z", 62],
    ],
  },
  {
    name: "Starigard",
    id: "ce7d6d61-3fa1-426d-b5da-6a5351e702c9",
    realm: "europe-3",
    from: "2026-11-23T22:19:53.546Z",
    to: "2026-11-23T22:19:53.547Z",
    index: 0,
    fields: ["dowry"],
    plusAtSnapshot: 71,
    calendar: [
      ["2026-11-23T22:19:53.546Z", 56],
      ["2026-12-06T02:19:53.546Z", 65],
      ["2026-12-11T20:19:53.546Z", 65],
      ["2026-12-17T02:19:53.546Z", 65],
    ],
  },
  {
    name: "Antifanti",
    id: "d3a5c831-3ae7-4ae2-989a-52c444b23513",
    realm: "europe-2",
    from: "2026-11-22T14:31:04.483Z",
    to: "2026-11-22T14:31:04.484Z",
    index: 0,
    fields: ["dowry"],
    plusAtSnapshot: 59,
    calendar: [
      ["2026-11-22T14:31:04.483Z", 50],
      ["2026-12-06T05:31:04.483Z", 53],
      ["2026-12-13T01:31:04.483Z", 53],
      ["2026-12-19T04:31:04.483Z", 53],
    ],
  },
  {
    name: "Hinterwald",
    id: "1a691725-6bed-4a41-925b-0a28a3c3c0df",
    realm: "europe-3",
    from: "2026-11-26T12:07:19.724Z",
    to: "2026-11-26T12:07:19.725Z",
    index: 0,
    fields: ["dowry"],
    plusAtSnapshot: 6,
    calendar: [
      ["2026-11-26T12:07:19.724Z", 44],
      ["2026-12-11T16:07:19.724Z", 47],
      ["2026-12-19T02:07:19.724Z", 47],
    ],
  },
] as const;
const CAL_UNTIL = "timestamptz '2026-12-20 00:00:00+00'";
/** An unrelated village with its own quarantine and its own divergent receipt: 0193 must not touch it. */
const OTHER = "00000000-0000-4000-8000-0000000193ff",
  OTHER_OWNER = "00000000-0000-4000-8000-00000019a2ff";
/** Every table a correction could touch, for "nothing else changed". */
const TABLES = [
  "seeds",
  "purchases",
  "charters",
  "first_roads",
  "tax_receipts",
  "wedding_receipts",
  "wedding_quarantine",
  "wedding_settlement",
  "road_archive",
  "village_world_rev",
  "economy_sync_state",
  "integrity_events",
  "encounters",
  "gifts",
  "wonder_finds",
];

d("Migration 0193 – vier historische Hochzeitsabweichungen", () => {
  const dbs: string[] = [];
  beforeAll(async () => {
    // up to the companion migration of 0193: the file itself expects the nine integrity checks of its time (0195 adds five)
    await buildFullSchema(BASE!, TEMPLATE, "0194_apply_0193_hochzeit_archiv_vier_doerfer");
  }, 240000);
  afterAll(async () => {
    for (const n of dbs) await dropDatabase(BASE!, n);
    await dropDatabase(BASE!, TEMPLATE);
  });

  /** A fresh database with the fixture; `skip` leaves a village (and its rows) out. */
  const fresh = async (label: string, opt: { skip?: string; data?: boolean } = {}) => {
    const name = `h0193_${label}_${process.pid}`,
      admin = postgres(BASE!, { max: 1, onnotice: () => {} });
    await admin.unsafe(`create database "${name}" template "${TEMPLATE}"`);
    await admin.end();
    dbs.push(name);
    const sql = postgres(url(name), { max: 4, onnotice: () => {} });
    if (opt.data === false) return sql;
    const keep = <T extends { seed_id: string }>(rows: T[]) =>
      rows.filter((r) => r.seed_id !== opt.skip);
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      // the switch of the checked booking paths as in production (0189 live, strict since 2026-12-05)
      await tx`update public.economy_sync_state set strict_since = '2026-12-05T12:22:55.816342+00:00'`;
      // tax receipts since the production cutover (a fresh build sets it to its own build time: no open day then)
      await tx`update public.tax_cutover set at = '2026-10-31T02:43:22.050255+00:00'`;
      for (const s of fixture.seeds)
        if (s.id !== opt.skip)
          await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${s.id}, ${s.owner}, 'Test', ${s.name}, ${s.x}, ${s.y}, ${s.realm}, ${s.created_at})`;
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${OTHER}, ${OTHER_OWNER}, 'Test', 'Unbeteiligt', 20, 20, 'europe-3', '2026-11-20T08:00:00.000+00:00')`;
      const owner = Object.fromEntries(fixture.seeds.map((s) => [s.id, s.owner]));
      for (const p of keep(fixture.purchases))
        await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${p.seed_id}, ${owner[p.seed_id]!}, ${p.item}, 0, ${p.created_at})`;
      for (const c of keep(fixture.charters))
        await tx`insert into public.charters (seed_id, user_id, path, created_at) values (${c.seed_id}, ${owner[c.seed_id]!}, ${c.path}, ${c.created_at})`;
      for (const r of fixture.first_roads)
        if (r.seed_id !== opt.skip && r.target_id !== opt.skip)
          await tx`insert into public.first_roads (seed_id, target_id, user_id, created_at) values (${r.seed_id}, ${r.target_id}, ${owner[r.seed_id]!}, ${r.created_at})`;
      for (const t of keep(fixture.tax_receipts))
        await tx`insert into public.tax_receipts (seed_id, day, population, households, income, assessed_at, version) values (${t.seed_id}, ${t.day}, ${t.population}, ${t.households}, ${t.income}, ${t.assessed_at}, ${t.version})`;
      for (const r of keep(fixture.wedding_receipts))
        await tx`insert into public.wedding_receipts (seed_id, wedding_index, occurred_at, dowry, is_grand, is_town, version, next_at)
                 values (${r.seed_id}, ${r.wedding_index}, ${r.occurred_at}, ${r.dowry}, ${r.is_grand}, ${r.is_town}, ${r.version}, ${r.next_at})`;
      for (const q of keep(fixture.wedding_quarantine))
        await tx`insert into public.wedding_quarantine (seed_id, reason, indices, details, detected_at) values (${q.seed_id}, ${q.reason}, ${q.indices}, ${tx.json(q.details as never)}, ${q.detected_at})`;
      // the unrelated village: a receipt that fits no calendar, and its own active quarantine
      await tx`insert into public.wedding_receipts (seed_id, wedding_index, occurred_at, dowry, is_grand, is_town, version) values (${OTHER}, 0, '2026-11-22T08:00:00.000+00:00', 44, true, false, 1)`;
      await tx`insert into public.wedding_quarantine (seed_id, reason, indices, details, detected_at) values (${OTHER}, 'legacy_divergent', '{0}', '{}', '2026-12-02T08:00:00+00:00')`;
    });
    return sql;
  };
  /** Runs the migration file as it is; returns "ok" or the error, and the notices. */
  const run = async (sql: postgres.Sql, text = migration(TAG)) => {
    const notices: string[] = [],
      c = postgres(url(sql.options.database), {
        max: 1,
        onnotice: (n) => notices.push(String(n["message"])),
      });
    try {
      return { result: await err(c.unsafe(text)), notices };
    } finally {
      await c.end();
    }
  };
  const DOCS = join(__dirname, "..", "..", "docs", "sql", "0193");
  const ROLLBACK_DRAFT = readFileSync(join(DOCS, "02_ruecknahme_entwurf.sql"), "utf8");
  /** docs/sql/0193/01_zustand.sql as it is (read-only): the "stand" per village, and the function comparison. */
  const zustand = async (sql: postgres.Sql) => {
    // the script opens its own read-only transaction: a connection of its own
    const one = postgres(url(sql.options.database), { max: 1, onnotice: () => {} });
    const sets = (await one
      .unsafe(readFileSync(join(DOCS, "01_zustand.sql"), "utf8"))
      .finally(() => one.end())) as unknown as Record<string, unknown>[][];
    const of = (art: string) => sets.find((s) => s[0]?.["art"] === art) ?? [];
    return {
      stand: Object.fromEntries(of("dorf").map((r) => [String(r["dorf"]), String(r["stand"])])),
      functions: of("funktion").map((r) => String(r["stand"])),
      integrity: of("integritaet").map((r) => Number(r["fehler"])),
    };
  };
  const NAMES = PROVEN.map((p) => p.name);
  const all = (stand: string) => Object.fromEntries(NAMES.map((n) => [n, stand]));
  const rows = async (sql: postgres.Sql, table: string, where = "") =>
    (
      await sql.unsafe(
        `select coalesce(string_agg(x::text, '|' order by x::text), '') s from public.${table} x ${where}`,
      )
    )[0]!["s"] as string;
  const snapshot = async (sql: postgres.Sql, tables = TABLES, where = "") => {
    const h = createHash("sha256");
    for (const t of tables) h.update(t + ":" + (await rows(sql, t, where)));
    return h.digest("hex");
  };
  const state = async (sql: postgres.Sql, id: string) => {
    const r = (
      await sql.unsafe(`select public.village_balance_walk('${id}', ${SINCE}, ${SNAPSHOT}) snap,
        public.village_balance_walk('${id}', ${SINCE}, timestamptz '2026-12-08 12:00:00+00') d8, public.village_balance_walk('${id}', ${SINCE}, ${CAL_UNTIL}) d20,
        (select count(*) from public.wedding_quarantine q where q.seed_id = '${id}' and q.released_at is null)::int quarantined,
        (select count(*) from public.wedding_receipt_diff('${id}') x where x.receipt_at is not null)::int divergent,
        coalesce((select rev from public.village_world_rev w where w.seed_id = '${id}'), 0)::int rev`)
    )[0]!;
    const archive = (
      await sql`select done_at, ended_at from public.road_archive where seed_id = ${id} order by id`
    ).map((a) => [(a["done_at"] as Date).toISOString(), (a["ended_at"] as Date).toISOString()]);
    const calendar = (
      await sql.unsafe(
        `select t, dowry from public.village_wedding_list('${id}', ${CAL_UNTIL}, ${FOOD}) order by t`,
      )
    ).map((x) => [(x["t"] as Date).toISOString(), Number(x["dowry"])]);
    return {
      snap: Number(r["snap"]),
      d8: Number(r["d8"]),
      d20: Number(r["d20"]),
      quarantined: Number(r["quarantined"]),
      divergent: Number(r["divergent"]),
      rev: Number(r["rev"]),
      archive,
      calendar,
    };
  };
  /** The village as the trusted server sees it (real loadEconomyInput + economyWorldAt). */
  const tsSeed = async (sql: postgres.Sql, v: { id: string; realm: string }, now: number) => {
    pg.sql = sql;
    const input = await loadEconomyInput(v.realm);
    setRealm(v.realm as Realm);
    const s = economyWorldAt(input, now).find((x) => x.id === v.id);
    if (!s) throw new Error("village not in the server world");
    return s;
  };

  it("F form: ONE DO statement without an EXCEPTION part or a statement breakpoint, no data-changing word outside the two inserts, journal entry 193 after the companion migration 0192", () => {
    const m = migration(TAG),
      code = m
        .split("\n")
        .filter((l) => !l.trimStart().startsWith("--"))
        .join("\n")
        .trim();
    expect(code.startsWith("DO $samenland_0193_atomar$")).toBe(true);
    expect(code.endsWith("END $samenland_0193_atomar$;")).toBe(true);
    expect(m.split("$samenland_0193_atomar$").length).toBe(3);
    for (const bad of [
      "statement-breakpoint",
      "EXCEPTION WHEN",
      "COMMIT",
      "ROLLBACK",
      "SAVEPOINT",
      "UPDATE public.wedding",
      "DELETE",
      "TRUNCATE",
      "ALTER ",
      "CREATE ",
      "DROP ",
      "tax_receipts",
    ])
      expect(code.includes(bad), bad).toBe(false);
    expect((code.match(/INSERT INTO/g) ?? []).length).toBe(2); // road_archive and village_world_rev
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
    expect([e.idx, before.tag]).toEqual([193, "0192_apply_0191_aufgabe_sperre"]);
    expect(e.when).toBeGreaterThan(before.when);
    // exactly the four proven villages and intervals
    for (const p of PROVEN) {
      expect(m, p.name).toContain(`'${p.id}'::uuid`);
      expect(m, p.name).toContain(
        `timestamptz '${p.from.replace("T", " ").replace("Z", "+00")}', timestamptz '${p.to.replace("T", " ").replace("Z", "+00")}'`,
      );
    }
    expect((m.match(/'[0-9a-f-]{36}'::uuid/g) ?? []).length).toBe(4);
  });

  it("N a database without the four villages (every fresh build, every test database): nothing happens", async () => {
    const sql = await fresh("n", { data: false });
    try {
      const before = await snapshot(sql);
      const r = await run(sql);
      expect(r.result).toBe("ok");
      expect(r.notices.join("\n")).toMatch(
        /0193: fertig – 0 korrigiert, 0 bereits korrigiert, 4 nicht vorhanden/,
      );
      expect(await snapshot(sql)).toBe(before);
      expect((await zustand(sql)).stand).toEqual(all("fehlt"));
    } finally {
      await sql.end();
    }
  });

  it("V before: database and server see exactly the production finding — one divergent receipt per village, the quarantine the server recorded, six Mark", async () => {
    const sql = await fresh("v");
    try {
      const now = Date.now();
      const z = await zustand(sql);
      expect(z.stand).toEqual(all("davor"));
      expect(
        [...new Set(z.functions)],
        "the functions 0193 relies on, as fingerprinted in the check script",
      ).toEqual(["gleich"]);
      for (const p of PROVEN) {
        const s = await state(sql, p.id);
        expect([s.quarantined, s.divergent, s.archive.length, s.rev], p.name).toEqual([1, 1, 0, 0]);
        const diff = (
          await sql`select idx, receipt_dowry, sql_dowry, receipt_at = sql_at as same_time from public.wedding_receipt_diff(${p.id}) where receipt_at is not null`
        )[0]!;
        expect(
          [
            Number(diff["idx"]),
            Number(diff["receipt_dowry"]) - Number(diff["sql_dowry"]),
            diff["same_time"],
          ],
          p.name,
        ).toEqual([p.index, 6, true]);
        // the TypeScript calendar of the server finds the same: reason, index and fields as stored in production
        const plan = planReceipts(await tsSeed(sql, p, now), await bookedReceipts(p.id), now);
        expect(plan.quarantine, p.name).toEqual({ reason: "legacy_divergent", indices: [p.index] });
        expect(plan.audit.changed, p.name).toEqual([{ index: p.index, fields: p.fields }]);
      }
    } finally {
      await sql.end();
    }
  }, 120000);

  it("K the correction: exactly one archive row per village with the proven interval, quarantine released with a note, receipts and tax receipts untouched, every chest up by the proven amount, calendars as proven — in SQL and in TypeScript; a second run changes nothing; no other village is touched", async () => {
    const sql = await fresh("k");
    try {
      const before = Object.fromEntries(
        await Promise.all(PROVEN.map(async (p) => [p.id, await state(sql, p.id)] as const)),
      );
      const untouched = [
        "wedding_receipts",
        "tax_receipts",
        "purchases",
        "charters",
        "first_roads",
        "seeds",
        "wedding_settlement",
        "integrity_events",
        "economy_sync_state",
      ];
      const keptBefore = await snapshot(sql, untouched),
        otherBefore = await snapshot(
          sql,
          [
            "wedding_receipts",
            "wedding_quarantine",
            "road_archive",
            "village_world_rev",
            "tax_receipts",
          ],
          `where x.seed_id = '${OTHER}'`,
        );
      const otherState = await state(sql, OTHER);
      // the five neighbour villages of the two maps: calendar, chest and marks in SQL, calendar in TypeScript
      const neighbours = fixture.seeds.filter((s) => !PROVEN.some((p) => p.id === s.id));
      const until = Date.parse("2026-12-20T00:00:00Z");
      const neighbourView = async () => {
        const out: unknown[] = [];
        for (const n of neighbours)
          out.push([
            n.id,
            await state(sql, n.id),
            weddingCalendar(await tsSeed(sql, n, until), until).map((w) => [w.at, w.dowry]),
          ]);
        return JSON.stringify(out);
      };
      const neighboursBefore = await neighbourView();
      // The real tax assessment (not the stand-in above) of every tax day up to 20.12. It does not read the archive row,
      // but it reads the wedding calendar: a wedding brings joy (no sickness then, weddings.ts festJoy), so a follow-up
      // wedding that moves can move the sick loss of single LATER days by a few Mark. Residents, households and the
      // assessment itself never change, and no day before the first moved wedding changes at all.
      const { residentTax: realTax } =
        await vi.importActual<typeof import("@/game/resident-tax")>("@/game/resident-tax");
      const DAY = 86400000;
      type Tax = { population: number; households: number; assessed: number; income: number };
      const taxView = async () => {
        const out: [string, number, Tax][] = [];
        for (const p of PROVEN) {
          pg.sql = sql;
          const input = await loadEconomyInput(p.realm);
          setRealm(p.realm as Realm);
          const created = Date.parse(input.seeds.find((s) => s.id === p.id)!.created_at);
          for (let d = 1; created + d * DAY <= until; d++) {
            const world = economyWorldAt(input, created + d * DAY);
            out.push([
              p.id,
              created + d * DAY,
              realTax(
                world.find((s) => s.id === p.id)!,
                world,
                created + d * DAY,
              ),
            ]);
          }
        }
        return out;
      };
      const taxBefore = await taxView();
      expect(taxBefore.length).toBeGreaterThan(90);
      expect(neighbours.length).toBe(5);
      const r = await run(sql);
      expect(r.result).toBe("ok");
      expect(r.notices.join("\n")).toMatch(
        /0193: fertig – 4 korrigiert, 0 bereits korrigiert, 0 nicht vorhanden/,
      );
      const now = Date.now();
      for (const p of PROVEN) {
        const s = await state(sql, p.id),
          b = before[p.id]!;
        expect(s.archive, p.name).toEqual([[p.from, p.to]]);
        expect([s.quarantined, s.divergent, s.rev], p.name).toEqual([0, 0, 1]);
        expect(s.snap - b.snap, `${p.name} at the snapshot`).toBe(p.plusAtSnapshot);
        expect([s.d8 - b.d8, s.d20 - b.d20], `${p.name} lasting`).toEqual([6, 6]);
        expect(s.calendar, p.name).toEqual(p.calendar);
        const seed = await tsSeed(sql, p, now);
        expect(
          weddingCalendar(seed, Date.parse("2026-12-20T00:00:00Z")).map((w) => [
            new Date(w.at).toISOString(),
            w.dowry,
          ]),
          `${p.name} TypeScript`,
        ).toEqual(p.calendar);
        expect(planReceipts(seed, await bookedReceipts(p.id), now).quarantine, p.name).toBeNull();
        const q =
          await sql`select released_at, release_note from public.wedding_quarantine where seed_id = ${p.id}`;
        expect(q.length, p.name).toBe(1);
        expect(String(q[0]!["release_note"]), p.name).toBe(RELEASE_NOTE);
      }
      expect(await snapshot(sql, untouched)).toBe(keptBefore);
      expect(Number((await sql`select count(*) n from public.road_archive`)[0]!["n"])).toBe(4);
      expect(
        (await sql`select pruefung from public.economy_integrity_check() where fehler <> 0`).length,
      ).toBe(0);
      // the unrelated village: still quarantined, still divergent, no archive row, no revision, same chest
      expect(
        await snapshot(
          sql,
          [
            "wedding_receipts",
            "wedding_quarantine",
            "road_archive",
            "village_world_rev",
            "tax_receipts",
          ],
          `where x.seed_id = '${OTHER}'`,
        ),
      ).toBe(otherBefore);
      expect(await state(sql, OTHER)).toEqual(otherState);
      expect(otherState.quarantined).toBe(1);
      expect(await neighbourView()).toBe(neighboursBefore);
      const taxAfter = await taxView();
      let moved = 0;
      for (const [i, [id, at, tax]] of taxAfter.entries()) {
        const was = taxBefore[i]![2],
          p = PROVEN.find((x) => x.id === id)!,
          label = `${p.name} ${new Date(at).toISOString()}`;
        expect([tax.population, tax.households, tax.assessed], label).toEqual([
          was.population,
          was.households,
          was.assessed,
        ]);
        // the first instant at which the two calendars differ in time (the dowry of the booked receipt alone moves no tax)
        const then = before[id]!.calendar.map(([t]) => Date.parse(String(t))),
          now2 = p.calendar.map(([t]) => Date.parse(t));
        const firstMoved = Math.min(
          ...then.filter((t) => !now2.includes(t)),
          ...now2.filter((t) => !then.includes(t)),
          Infinity,
        );
        if (at <= firstMoved) expect(tax.income, label).toBe(was.income);
        else if (tax.income !== was.income) {
          moved++;
          expect(Math.abs(tax.income - was.income), label).toBeLessThanOrEqual(
            Math.ceil(0.05 * tax.assessed),
          );
        }
      }
      expect(moved, "single later days move with the wedding joy").toBeGreaterThan(0);
      const z = await zustand(sql);
      expect(z.stand).toEqual(all("danach"));
      expect(z.integrity.length).toBe(9);
      expect(z.integrity.every((n) => n === 0)).toBe(true);
      // idempotent
      const whole = await snapshot(sql);
      const again = await run(sql);
      expect(again.result).toBe("ok");
      expect(again.notices.join("\n")).toMatch(
        /0193: fertig – 0 korrigiert, 4 bereits korrigiert, 0 nicht vorhanden/,
      );
      expect(await snapshot(sql)).toBe(whole);
    } finally {
      await sql.end();
    }
  }, 180000);

  it("S after the correction the regular sync of the real server works again: no quarantine, the following weddings are booked at the proven instants, open tax days are booked, booked receipts and tax days stay as they were", async () => {
    const sql = await fresh("s");
    try {
      expect((await run(sql)).result).toBe("ok");
      pg.sql = sql;
      const now = Date.now();
      for (const p of PROVEN) {
        const taxBefore = await rows(sql, "tax_receipts", `where x.seed_id = '${p.id}'`),
          receiptsBefore =
            await sql`select wedding_index, occurred_at, dowry from public.wedding_receipts where seed_id = ${p.id} order by 1`;
        // the server books at most seven open tax days per sync: the client syncs again until it is settled
        let a = await calculateTreasury(p.id, p.realm);
        for (let i = 0; i < 400 && !a.settled; i++) a = await calculateTreasury(p.id, p.realm);
        expect([a.settled, a.pending], p.name).toEqual([true, false]);
        expect(a.roadArchive, p.name).toEqual([
          { at: Date.parse(p.from), until: Date.parse(p.to) },
        ]);
        expect(await activeQuarantine(p.id), p.name).toBeNull();
        const receipts = (
          await sql`select wedding_index, occurred_at, dowry from public.wedding_receipts where seed_id = ${p.id} order by 1`
        ).map((x) => [(x["occurred_at"] as Date).toISOString(), Number(x["dowry"])]);
        // every wedding of the proven calendar that lies in the past is booked now, exactly as proven
        const due = p.calendar.filter(([t]) => Date.parse(t) <= now);
        expect(receipts.slice(0, due.length), p.name).toEqual(due);
        expect(receipts.slice(0, receiptsBefore.length), p.name).toEqual(
          receiptsBefore.map((x) => [(x["occurred_at"] as Date).toISOString(), Number(x["dowry"])]),
        );
        // booked tax days unchanged, the open ones booked up to today
        const taxAfter = await rows(sql, "tax_receipts", `where x.seed_id = '${p.id}'`);
        for (const line of taxBefore.split("|")) expect(taxAfter.includes(line), p.name).toBe(true);
        const days = (
          await sql`select count(*)::int n, max(day)::int m, floor(extract(epoch from (now() - (select created_at from public.seeds where id = ${p.id}))) / 86400)::int today from public.tax_receipts where seed_id = ${p.id}`
        )[0]!;
        expect([days["n"], days["m"]], p.name).toEqual([days["today"], days["today"]]);
        expect(
          Number((await sql`select count(*) n from public.wedding_receipt_diff(${p.id})`)[0]!["n"]),
          p.name,
        ).toBe(0);
        expect((await zustand(sql)).stand[p.name], p.name).toMatch(/^danach/);
        // the server's own check stays silent on a second sync
        expect(
          (await settleWeddings(await tsSeed(sql, p, Date.now()), Date.now(), { apply: false }))
            .quarantine,
          p.name,
        ).toBeNull();
      }
      // the tool running 0193 a second time AFTER the villages have booked on: nothing happens, nothing fails
      const whole = await snapshot(sql);
      const again = await run(sql);
      expect(again.result).toBe("ok");
      expect(again.notices.join("\n")).toMatch(
        /0193: fertig – 0 korrigiert, 4 bereits korrigiert, 0 nicht vorhanden/,
      );
      expect(await snapshot(sql)).toBe(whole);
    } finally {
      await sql.end();
    }
  }, 240000);

  it("M a village that no longer exists is skipped; the others are corrected", async () => {
    const hinterwald = PROVEN[3];
    const sql = await fresh("m", { skip: hinterwald.id });
    try {
      const r = await run(sql);
      expect(r.result).toBe("ok");
      expect(r.notices.join("\n")).toMatch(/Hinterwald .* ist nicht vorhanden – übersprungen/);
      expect(r.notices.join("\n")).toMatch(
        /0193: fertig – 3 korrigiert, 0 bereits korrigiert, 1 nicht vorhanden/,
      );
      expect(Number((await sql`select count(*) n from public.road_archive`)[0]!["n"])).toBe(3);
    } finally {
      await sql.end();
    }
  });

  /** Every state that is not the proven one: the migration refuses and NOTHING changes — also not for the other three. */
  const DEVIATIONS: [string, (sql: postgres.Sql) => Promise<unknown>][] = [
    [
      "a receipt with another dowry",
      (q) =>
        q.begin(async (tx) => {
          await tx`set local session_replication_role = replica`;
          await tx`update public.wedding_receipts set dowry = 45 where seed_id = ${PROVEN[3].id}`;
        }),
    ],
    [
      "a receipt at another instant",
      (q) =>
        q.begin(async (tx) => {
          await tx`set local session_replication_role = replica`;
          await tx`update public.wedding_receipts set occurred_at = occurred_at + interval '1 millisecond' where seed_id = ${PROVEN[2].id}`;
        }),
    ],
    [
      "an additional receipt",
      (q) =>
        q.begin(async (tx) => {
          await tx`set local session_replication_role = replica`;
          await tx`insert into public.wedding_receipts (seed_id, wedding_index, occurred_at, dowry, is_grand, is_town, version) values (${PROVEN[1].id}, 1, '2026-12-06T02:19:53.546+00:00', 65, true, false, 1)`;
        }),
    ],
    [
      "a receipt missing",
      (q) =>
        q.begin(async (tx) => {
          await tx`set local session_replication_role = replica`;
          await tx`delete from public.wedding_receipts where seed_id = ${PROVEN[0].id} and wedding_index = 0`;
        }),
    ],
    [
      "another next_at",
      (q) =>
        q.begin(async (tx) => {
          await tx`set local session_replication_role = replica`;
          await tx`update public.wedding_receipts set next_at = next_at + interval '1 hour' where seed_id = ${PROVEN[0].id} and wedding_index = 1`;
        }),
    ],
    [
      "the quarantine already released by hand",
      (q) =>
        q`select public.wedding_quarantine_release(${PROVEN[1].id}, 'von Hand freigegeben, Test')`,
    ],
    [
      "a quarantine with other indices",
      (q) =>
        q.begin(async (tx) => {
          await tx`set local session_replication_role = replica`;
          await tx`update public.wedding_quarantine set indices = '{0,1}' where seed_id = ${PROVEN[0].id}`;
        }),
    ],
    [
      "a quarantine for another reason",
      (q) =>
        q.begin(async (tx) => {
          await tx`set local session_replication_role = replica`;
          await tx`update public.wedding_quarantine set reason = 'sql_divergent' where seed_id = ${PROVEN[2].id}`;
        }),
    ],
    [
      "an archive row already there (another interval)",
      (q) =>
        q`insert into public.road_archive (seed_id, done_at, ended_at) values (${PROVEN[3].id}, '2026-11-25T00:00:00Z', '2026-11-27T00:00:00Z')`,
    ],
    [
      "the proven archive row there, but the quarantine still active (half done)",
      (q) =>
        q`insert into public.road_archive (seed_id, done_at, ended_at) values (${PROVEN[3].id}, ${PROVEN[3].from}, ${PROVEN[3].to})`,
    ],
    [
      "the divergence gone for another reason (a purchase dated back)",
      (q) =>
        q.begin(async (tx) => {
          await tx`set local session_replication_role = replica`;
          await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${PROVEN[3].id}, ${fixture.seeds.find((s) => s.id === PROVEN[3].id)!.owner}, 'library', 0, '2026-11-25T00:00:00Z')`;
        }),
    ],
  ];
  it("R every deviating start state is refused and rolled back whole: no archive row, no release, no revision — for none of the four villages", async () => {
    for (const [i, [label, change]] of DEVIATIONS.entries()) {
      const sql = await fresh(`r${i}`);
      try {
        await change(sql);
        const before = await snapshot(sql);
        const r = await run(sql);
        expect(r.result, label).toMatch(
          /0193: .* – Ausgangszustand nicht wie belegt .*Nichts geändert/,
        );
        expect(await snapshot(sql), label).toBe(before);
        expect(Object.values((await zustand(sql)).stand), label).toContain("abweichend");
      } finally {
        await sql.end();
        await dropDatabase(BASE!, `h0193_r${i}_${process.pid}`);
      }
    }
  }, 300000);

  it("R2 an error after the first villages were corrected takes everything back (one statement)", async () => {
    const sql = await fresh("r2");
    try {
      // the last village in lock order (Antifanti, d3a5…) deviates: three corrections are already done when it is reached
      await sql.begin(async (tx) => {
        await tx`set local session_replication_role = replica`;
        await tx`update public.wedding_receipts set dowry = 51 where seed_id = ${PROVEN[2].id}`;
      });
      const before = await snapshot(sql);
      const r = await run(sql);
      expect(r.result).toMatch(/0193: Antifanti .* – Ausgangszustand nicht wie belegt/);
      expect(r.notices.filter((n) => / korrigiert – Archivzeile/.test(n)).length).toBe(3);
      expect(await snapshot(sql)).toBe(before);
      expect(sha(migration(TAG))).toMatch(/^[0-9a-f]{64}$/);
    } finally {
      await sql.end();
    }
  });

  it("U1 Rücknahme-Entwurf, bevor ein Dorf wieder abgeglichen hat: der Zustand vor 0193 – keine Archivzeile, wieder eine aktive Quarantäne (neue Zeile, die freigegebene bleibt), Belege und Steuerquittungen unberührt, Schutz-Trigger wieder an; ein zweiter Lauf tut nichts", async () => {
    const sql = await fresh("u1");
    try {
      pg.sql = sql;
      const kept = [
        "wedding_receipts",
        "tax_receipts",
        "purchases",
        "charters",
        "first_roads",
        "seeds",
        "wedding_settlement",
      ];
      const keptBefore = await snapshot(sql, kept);
      const before = Object.fromEntries(
        await Promise.all(PROVEN.map(async (p) => [p.id, await state(sql, p.id)] as const)),
      );
      expect((await run(sql)).result).toBe("ok");
      // the guard: nobody deletes an archive row of an existing village by hand
      expect(
        await err(sql`delete from public.road_archive where seed_id = ${PROVEN[0].id}`),
      ).toMatch(/road archive rows are kept/);
      const r = await run(sql, ROLLBACK_DRAFT);
      expect(r.result).toBe("ok");
      expect(r.notices.join("\n")).toMatch(
        /0193-Rücknahme: fertig – 4 zurückgenommen, 0 im Zustand vor 0193, 0 nicht vorhanden/,
      );
      expect((await zustand(sql)).stand).toEqual(all("davor"));
      const now = Date.now();
      for (const p of PROVEN) {
        const s = await state(sql, p.id),
          b = before[p.id]!;
        expect([s.archive.length, s.quarantined, s.divergent, s.rev], p.name).toEqual([0, 1, 1, 2]);
        expect([s.snap, s.d8, s.d20, s.calendar], p.name).toEqual([
          b.snap,
          b.d8,
          b.d20,
          b.calendar,
        ]);
        const q =
          await sql`select reason, indices, released_at is not null as released, details from public.wedding_quarantine where seed_id = ${p.id} order by id`;
        expect(
          q.map((x) => [x["reason"], x["indices"], x["released"]]),
          p.name,
        ).toEqual([
          ["legacy_divergent", [p.index], true],
          ["legacy_divergent", [p.index], false],
        ]);
        expect((q[1]!["details"] as { ruecknahme: string }).ruecknahme, p.name).toBe("0193");
        // the server finds the village quarantined and divergent again, as before 0193
        expect(await activeQuarantine(p.id), p.name).not.toBeNull();
        expect(
          planReceipts(await tsSeed(sql, p, now), await bookedReceipts(p.id), now).quarantine,
          p.name,
        ).toEqual({ reason: "legacy_divergent", indices: [p.index] });
      }
      expect(await snapshot(sql, kept)).toBe(keptBefore);
      expect(
        (await sql`select tgenabled from pg_trigger where tgname = 'road_archive_guard'`)[0]![
          "tgenabled"
        ],
      ).toBe("O");
      expect(
        (await sql`select pruefung from public.economy_integrity_check() where fehler <> 0`).length,
      ).toBe(0);
      const whole = await snapshot(sql);
      const again = await run(sql, ROLLBACK_DRAFT);
      expect(again.result).toBe("ok");
      expect(again.notices.join("\n")).toMatch(
        /0193-Rücknahme: fertig – 0 zurückgenommen, 4 im Zustand vor 0193, 0 nicht vorhanden/,
      );
      expect(await snapshot(sql)).toBe(whole);
    } finally {
      await sql.end();
    }
  }, 180000);

  it("U2 Rücknahme-Entwurf, nachdem der reguläre Abgleich gebucht hat: verweigert und ändert nichts – die neuen Belege hängen an der Archivzeile", async () => {
    const sql = await fresh("u2");
    try {
      expect((await run(sql)).result).toBe("ok");
      pg.sql = sql;
      const starigard = PROVEN[1];
      await calculateTreasury(starigard.id, starigard.realm); // books the follow-up wedding of 2026-12-06 02:19:53.546
      expect(
        Number(
          (
            await sql`select count(*) n from public.wedding_receipts where seed_id = ${starigard.id}`
          )[0]!["n"],
        ),
      ).toBeGreaterThan(1);
      const before = await snapshot(sql);
      const r = await run(sql, ROLLBACK_DRAFT);
      expect(r.result).toMatch(
        /0193-Rücknahme: Starigard .* – keine automatische Rücknahme .*Nichts geändert/,
      );
      expect(await snapshot(sql)).toBe(before);
      expect(
        (await sql`select tgenabled from pg_trigger where tgname = 'road_archive_guard'`)[0]![
          "tgenabled"
        ],
      ).toBe("O");
      expect(Number((await sql`select count(*) n from public.road_archive`)[0]!["n"])).toBe(4);
    } finally {
      await sql.end();
    }
  }, 180000);
});
