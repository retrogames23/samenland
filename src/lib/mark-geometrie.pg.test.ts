// The ground a building really covers in the game against the three places in SQL that know it: the guard of migration
// 0230, the stock check inside that migration and docs/sql/0230/abgleich.sql.
// BUILD_MAIL_TEST_PG=postgres://… ; own database. Never point this at a shared or production database.
//
// Nothing here is a second list to maintain: the tiles come from what the game does with a bought or moved building
// (specialSites), the field from inMark, and the SQL is run, not read. A fifth 2×2 building, a new shape, a dropped back
// tile or a shifted edge on either side therefore fails without anyone thinking of this file.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CIVIC_STAGES } from "@/game/civic";
import { COURT_N, courtSite } from "@/game/court";
import { inMark, MARK_H, MARK_NW, MARK_W } from "@/game/mark-field";
import { footprint } from "@/game/placement";
import { moveCost } from "@/game/relocate";
import { asRealm, inRealm } from "@/game/time";
import { MAP, MONUMENT_DEFS, SPECIAL_KIND, specialSites, type Seed } from "@/game/world";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: mark geometry DB tests must run");
const d = BASE ? describe : describe.skip;

const TAG = "0230_mark_schutz";
type Tile = readonly [x: number, y: number];
const FIELDS = Object.entries(MARK_NW).map(([realm, [x, y]]) => ({ realm, x, y }));
const ITEMS = Object.keys(SPECIAL_KIND);
const CHAINS = ["spital", "waage"] as const;
/** Purchase rows of the same buildings that never stand anywhere themselves: later monument steps and civic stages. */
const LATER = [
  ...Object.entries(MONUMENT_DEFS).flatMap(([k, m]) =>
    Array.from({ length: m.n - 1 }, (_, i) => `${k}${i + 2}`),
  ),
  ...CIVIC_STAGES,
];
const sorted = (t: Iterable<Tile>) => [...t].map(([x, y]) => `${x},${y}`).sort();
const village = (more: Partial<Seed>) =>
  ({
    id: "geo",
    x: 600,
    y: 600,
    name: "G",
    created_at: "2026-01-01T00:00:00Z",
    hue: 0,
    ...more,
  }) as unknown as Seed;
/** Every tile the game gives the village's bought buildings, from `at` on. */
const tilesOf = (s: Seed, at = 0) =>
  sorted(
    [...specialSites(s)]
      .filter(([, v]) => v.at >= at)
      .map(([k]) => [k % MAP, Math.floor(k / MAP)] as const),
  );

describe("Grundflächen im Spiel", () => {
  it("jeder kaufbare Bau belegt gekauft und umgesetzt genau die Kacheln, die footprint nennt", () => {
    const many: string[] = [];
    for (const item of ITEMS) {
      const bought = [{ item, at: 5, x: 610, y: 605 }];
      const tiles = tilesOf(village({ bought }));
      expect(tiles, item).toEqual(sorted(footprint(item, 610, 605)));
      const moves = [{ item, at: 9, x: 590, y: 595 }];
      expect(tilesOf(village({ bought, moves }), 9), item).toEqual(
        sorted(footprint(item, 590, 595)),
      );
      if (tiles.length > 1) many.push(item);
    }
    expect(many.sort()).toEqual(["beginen", "cathedral1", "orangery1", "university1"]);
  });

  it("Gemeindebauten belegen eine Kachel; spätere Stufen haben nie einen eigenen Platz, auch nicht mit Koordinaten", () => {
    for (const chain of CHAINS)
      expect(tilesOf(village({ civic: [{ chain, x: 610, y: 605, at: 5 }] }))).toEqual(["610,605"]);
    expect(LATER).toEqual(expect.arrayContaining(["cathedral2", "cathedral5", "spital3"]));
    for (const item of LATER) {
      expect(moveCost(item), item).toBeNull();
      expect(tilesOf(village({ bought: [{ item, at: 5, x: 610, y: 605 }] })), item).toEqual([]);
    }
  });

  it("der Fürstenhof, die einzige andere mehrkachelige Anlage, liegt auf keiner Karte im Feld", () => {
    for (const f of FIELDS)
      inRealm(asRealm(f.realm), () => {
        const c = courtSite();
        for (let y = c.y - 1; y <= c.y + COURT_N; y++)
          for (let x = c.x - 1; x <= c.x + COURT_N; x++)
            if (inMark(x, y)) throw new Error(`${f.realm} ${x},${y}`);
      });
  });
});

d("Grundflächen: Spielcode gegen Migration 0230 und abgleich.sql", () => {
  const NAME = `mg_${process.pid}_${Date.now()}`;
  const V = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, "0")}`;
  const O = (n: number) => `00000000-0000-4000-a000-${String(n).padStart(12, "0")}`;
  let sql: postgres.Sql;

  beforeAll(async () => {
    const url = await buildFullSchema(BASE!, NAME, TAG);
    sql = postgres(url, { max: 1, onnotice: () => {} });
    await sql.unsafe("set session_replication_role = replica");
    for (const [n, f] of FIELDS.entries())
      await sql`insert into public.seeds (id, name, owner, x, y, hue, realm, user_id, created_at)
        values (${V(n)}, ${`T${n}`}, 'T', ${f.x - 20}, ${f.y - 20}, 1, ${f.realm}, ${O(n)}, now() - interval '30 days')`;
    await sql.unsafe("set session_replication_role = origin");
  }, 600_000);
  afterAll(async () => {
    await sql?.end({ timeout: 5 }).catch(() => {});
    if (BASE) await dropDatabase(BASE, NAME);
  });

  /** Tiles around one field: three outside and two inside every edge, all the way round. */
  const ring = (f: Tile) => {
    const out: Tile[] = [];
    for (let j = -3; j < MARK_H + 3; j++)
      for (let i = -3; i < MARK_W + 3; i++)
        if (i < 2 || j < 2 || i >= MARK_W - 2 || j >= MARK_H - 2) out.push([f[0] + i, f[1] + j]);
    return out;
  };
  /** The part of it near the four corners and across the middle of the four edges. */
  const rim = (f: Tile) =>
    ring(f).filter(([x, y]) => {
      const i = x - f[0];
      const j = y - f[1];
      const end = (v: number, n: number) => v < 2 || v >= n - 2;
      return (end(i, MARK_W) || i === 30) && (end(j, MARK_H) || j === 25);
    });
  const EXAMPLES = ["beginen", "cathedral1", "orangery1", "university1", "herbs", "fisher"];
  /** [field, item, x, y]: the whole ring for six buildings, corners and edges for every other one. */
  const probes = FIELDS.flatMap((f, n) =>
    [...ITEMS, ...CHAINS].flatMap((item) =>
      (EXAMPLES.includes(item) ? ring : rim)([f.x, f.y]).map(([x, y]) => [n, item, x, y] as const),
    ),
  );
  const key = (n: number, item: string, x: number, y: number) =>
    `${FIELDS[n]!.realm} ${item} ${x},${y}`;
  /** What the game says: does any tile of the building lie in the field? */
  const expected = () => {
    const out = new Set<string>();
    for (const [n, f] of FIELDS.entries())
      inRealm(asRealm(f.realm), () => {
        for (const [m, item, x, y] of probes)
          if (m === n && footprint(item, x, y).some(([a, b]) => inMark(a, b)))
            out.add(key(n, item, x, y));
      });
    return out;
  };
  const differ = (found: Set<string>, want: Set<string>) => ({
    onlySql: [...found].filter((k) => !want.has(k)).slice(0, 10),
    onlyGame: [...want].filter((k) => !found.has(k)).slice(0, 10),
  });
  const SAME = { onlySql: [], onlyGame: [] };
  const undone = async (f: (tx: postgres.TransactionSql) => Promise<void>) => {
    let done = false;
    await sql
      .begin(async (tx) => {
        await f(tx);
        done = true;
        throw new Error("undo");
      })
      .catch((e: Error) => {
        if (!done) throw e;
      });
  };
  const columns = () =>
    [
      probes.map((p) => V(p[0])),
      probes.map((p) => O(p[0])),
      probes.map((p) => p[1]),
      probes.map((p) => p[2]),
      probes.map((p) => p[3]),
    ] as const;

  it("die Proben decken alle elf Felder, alle Bauten und beide Antworten ab", () => {
    const want = expected();
    expect(FIELDS).toHaveLength(11);
    for (const [n, f] of FIELDS.entries())
      for (const item of [...ITEMS, ...CHAINS]) {
        const own = probes.filter((p) => p[0] === n && p[1] === item);
        const hit = own.filter((p) => want.has(key(...p))).length;
        expect(hit, `${f.realm} ${item}`).toBeGreaterThan(0);
        expect(hit, `${f.realm} ${item}`).toBeLessThan(own.length);
      }
  });

  it.each(["purchases", "building_moves"] as const)(
    "der Wächter weist auf %s genau die Zeilen ab, deren Grundfläche im Spiel ins Feld reicht",
    async (table) => {
      const found = new Set<string>();
      const other = new Set<string>();
      await undone(async (tx) => {
        await tx.unsafe(`alter table public.${table} disable trigger user`);
        await tx.unsafe(`alter table public.${table} enable trigger mark_guard`);
        // every row is tried alone and taken back at once, so no unique index speaks up
        await tx.unsafe(`create function pg_temp.probe(s uuid, o uuid, i text, _x integer, _y integer) returns text language plpgsql as $f$
          begin
            insert into public.${table} (seed_id, user_id, item, cost, x, y) values (s, o, i, 1, _x, _y);
            raise exception 'accepted';
          exception when others then return sqlerrm;
          end $f$`);
        const [s, o, i, x, y] = columns();
        const rows =
          await tx`select t.s, t.i, t.x, t.y, pg_temp.probe(t.s, t.o, t.i, t.x, t.y) answer
          from unnest(${s}::uuid[], ${o}::uuid[], ${i}::text[], ${x}::int[], ${y}::int[]) t(s, o, i, x, y)`;
        expect(rows).toHaveLength(probes.length);
        for (const r of rows) {
          const k = key(Number((r["s"] as string).slice(-12)), r["i"], r["x"], r["y"]);
          if (r["answer"] === "mark reserved") found.add(k);
          else if (r["answer"] !== "accepted") other.add(`${k}: ${r["answer"]}`);
        }
      });
      expect([...other].slice(0, 5)).toEqual([]);
      expect(differ(found, expected())).toEqual(SAME);
    },
    120_000,
  );

  it("die Bestandsprüfung der Migration und abgleich.sql nennen genau dieselben Zeilen wie das Spiel", async () => {
    const check = readFileSync(
      new globalThis.URL("../../docs/sql/0230/abgleich.sql", import.meta.url),
      "utf8",
    );
    const query = check.slice(check.indexOf("WITH m("), check.indexOf("ROLLBACK;"));
    // step 4 of the migration as it stands in the file: SELECT count(*), string_agg(…) INTO … FROM ( <this> ) z;
    const inside = migration(TAG).match(/INTO n, befund FROM \(([\s\S]*?)\) z;/)![1]!;
    const found = { migration: new Set<string>(), abgleich: new Set<string>() };
    await undone(async (tx) => {
      await tx.unsafe("set local session_replication_role = replica");
      const unique =
        await tx`select i.indexrelid::regclass::text z, c.conname, i.indrelid::regclass::text t
        from pg_index i left join pg_constraint c on c.conindid = i.indexrelid
        where i.indisunique and not i.indisprimary and i.indrelid in ('public.purchases'::regclass, 'public.building_moves'::regclass)`;
      for (const u of unique)
        await tx.unsafe(
          u["conname"]
            ? `alter table ${u["t"]} drop constraint "${u["conname"]}"`
            : `drop index ${u["z"]}`,
        );
      const [s, o, i, x, y] = columns();
      for (const table of ["purchases", "building_moves"])
        await tx`insert into ${tx(`public.${table}`)} (seed_id, user_id, item, cost, x, y)
          select * from (select t.s, t.o, t.i, 1, t.x, t.y from unnest(${s}::uuid[], ${o}::uuid[], ${i}::text[], ${x}::int[], ${y}::int[]) t(s, o, i, x, y)) r`;
      for (const r of await tx.unsafe(inside))
        found.migration.add(`${r["art"]}: ${r["karte"]} ${r["was"]} ${r["x"]},${r["y"]}`);
      for (const r of await tx.unsafe(query))
        found.abgleich.add(`${r["art"]}: ${r["karte"]} ${r["was"]} ${r["x"]},${r["y"]}`);
    });
    const want = new Set([...expected()].flatMap((k) => [`Kauf: ${k}`, `Umsetzung: ${k}`]));
    expect(differ(found.migration, want)).toEqual(SAME);
    expect(differ(found.abgleich, want)).toEqual(SAME);
  }, 120_000);

  it("umsetzen lässt die Datenbank nur Bauten, deren Grundfläche hier geprüft ist", async () => {
    const names = [...ITEMS, ...LATER, ...CHAINS];
    const rows =
      await sql`select n, public.move_price(n) price from unnest(${names}::text[]) n where public.move_price(n) is not null`;
    expect(rows.map((r) => r["n"]).sort()).toEqual(ITEMS.filter((i) => moveCost(i) != null).sort());
  });

  it("die Kaufprüfung nimmt für keine spätere Stufe Koordinaten an", async () => {
    const [n, f] = [0, FIELDS[0]!];
    for (const item of LATER) {
      let answer = "accepted";
      await undone(async (tx) => {
        await tx
          .savepoint(
            (sp) =>
              sp`insert into public.purchases (seed_id, user_id, item, x, y) values (${V(n)}, ${O(n)}, ${item}, ${f.x - 20}, ${f.y - 25})`,
          )
          .catch((e: Error) => (answer = e.message));
      });
      expect(answer, item).toBe(
        /^(spital|waage)/.test(item)
          ? "civic rows are booked by the server" // the server's own rows carry no place (mark-schutz.pg.test.ts C)
          : "bad position",
      );
    }
  }, 60_000);
});
