// Lauf 2 (docs/lauf2-0230-0232.md): 0230 → 0231 → 0232 → Begleitmigration in EINEM Lauf, mit dem echten Drizzle-Migrator und dem unveränderten
// SQL auf dem vollen Schema bis 0228. 0229 und die Begleitmigration von Lauf 2 sind nachgestellt, wie Lovable sie anlegt (`SELECT 1;`).
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: Lauf 2 must run");
const d = BASE ? describe : describe.skip;
type Eintrag = { idx: number; version: string; when: number; tag: string; breakpoints: boolean };
type Journal = { entries: Eintrag[] };
const { erneuert, PAKET } = createRequire(import.meta.url)("../../scripts/lauf2-journal.cjs") as {
  erneuert: (
    basis: Journal,
    tag: string,
    produktion: number,
    sqlVon: (tag: string) => string,
    jetzt: number,
  ) => Journal;
  PAKET: [string, string][];
};
const alle = (JSON.parse(readFileSync("drizzle/migrations/meta/_journal.json", "utf8")) as Journal)
  .entries;
const bis0228 = alle.filter((x) => x.idx <= 228);
const begleit = (idx: number, when: number): Eintrag => ({
  idx,
  version: "7",
  when,
  tag: `${String(idx).padStart(4, "0")}_apply_nachgestellt`,
  breakpoints: true,
});
const paketTags = PAKET.map(([t]) => t);
/** 0229 entsteht nach allen heutigen Zeitkennungen, so wie in Wirklichkeit. */
const W1 = Math.max(...alle.map((x) => x.when)) + 1000;
const nach1: Journal = { entries: [...bis0228, begleit(229, W1)] };
const sqlVon = (tag: string) =>
  tag.includes("_apply_nachgestellt") ? "SELECT 1;" : migration(tag);

d("Lauf 2: 0230, 0231 und 0232 gemeinsam (vollständiges Schema, echter Migrator)", () => {
  const VORLAGE = "lauf2_vorlage";
  const namen: string[] = [];
  const adresse = (name: string) => {
    const u = new globalThis.URL(BASE!);
    u.pathname = `/${name}`;
    return u.toString();
  };
  const mit = async <T>(name: string, f: (sql: postgres.Sql) => Promise<T>) => {
    const sql = postgres(adresse(name), { max: 1, onnotice: () => {} });
    try {
      return await f(sql);
    } finally {
      await sql.end();
    }
  };
  /** Ein Lauf des Workers: alles, was in diesem Journal aussteht. */
  const lauf = async (name: string, j: Journal, inhalt = sqlVon) => {
    const ordner = mkdtempSync(join(tmpdir(), "lauf2-"));
    try {
      mkdirSync(join(ordner, "meta"));
      writeFileSync(
        join(ordner, "meta/_journal.json"),
        JSON.stringify({ version: "7", dialect: "postgresql", entries: j.entries }),
      );
      for (const x of j.entries) writeFileSync(join(ordner, `${x.tag}.sql`), inhalt(x.tag));
      await mit(name, (sql) => migrate(drizzle(sql), { migrationsFolder: ordner }));
    } finally {
      rmSync(ordner, { recursive: true, force: true });
    }
  };
  const kopie = async (name: string) => {
    namen.push(name);
    await dropDatabase(BASE!, name);
    await mit("postgres", (sql) => sql.unsafe(`create database ${name} template ${VORLAGE}`));
    return name;
  };
  const gebucht = (name: string) =>
    mit(name, async (sql) =>
      (
        await sql`select hash, created_at from drizzle.__drizzle_migrations where created_at > ${W1} order by id`
      ).map((r) => [r["hash"], Number(r["created_at"])]),
    );
  const lesend = (name: string, datei: string) =>
    mit(
      name,
      async (sql) =>
        (await sql.unsafe(readFileSync(`docs/sql/${datei}`, "utf8")))
          .flat()
          .filter(
            (r) => r && typeof r === "object" && ("objekt" in r || "ok" in r || "karte" in r),
          ) as unknown as Record<string, unknown>[],
    );
  /** Zeitkennungen erneuert wie in Schritt 3, danach die Begleitmigration von Lauf 2. */
  const paket = () => {
    let j = nach1,
      jetzt = W1 + 1000;
    for (const t of paketTags) j = erneuert(j, t, W1, sqlVon, jetzt++);
    return { entries: [...j.entries, begleit(233, jetzt)] };
  };

  beforeAll(async () => {
    await buildFullSchema(BASE!, VORLAGE, "0228_ft4_e1_schonfrist_45");
    await mit(VORLAGE, async (sql) => {
      await sql.unsafe(
        "create schema drizzle; create table drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)",
      );
      await sql`insert into drizzle.__drizzle_migrations (hash, created_at) values ('bis 0228', ${bis0228.at(-1)!.when})`;
    });
    await lauf(VORLAGE, nach1);
  }, 180_000);
  afterAll(async () => {
    for (const n of [...namen, VORLAGE]) await dropDatabase(BASE!, n);
  });

  it("Voraussetzungen erfüllt, dann alle vier in einem Lauf und in der Folge 0230, 0231, 0232, Begleitmigration; alle Zustandsprüfungen passen", async () => {
    const db = await kopie("lauf2_gut");
    const vorher = await lesend(db, "lauf2-0230-0232/voraussetzungen.sql");
    expect(vorher).toHaveLength(7);
    expect(vorher.filter((r) => r["ok"] !== true)).toEqual([]);
    expect(await lesend(db, "0230/abgleich.sql")).toEqual([]);
    const j = paket();
    await lauf(db, j);
    const soll = j.entries
      .slice(-4)
      .map((x) => [createHash("sha256").update(sqlVon(x.tag)).digest("hex"), x.when]);
    expect(await gebucht(db)).toEqual(soll);
    for (const [n, zeilen] of [
      ["0230", 5],
      ["0231", 7],
    ] as const)
      expect(await lesend(db, `${n}/zustand.sql`), n).toHaveLength(zeilen);
    for (const n of ["0230", "0231", "0232"])
      expect(
        (await lesend(db, `${n}/zustand.sql`)).filter((r) => r["passt"] !== true),
        n,
      ).toEqual([]);
    // danach meldet die Vorprüfung genau, dass schon alles da ist; ein weiterer Lauf bucht nichts
    expect(
      (await lesend(db, "lauf2-0230-0232/voraussetzungen.sql"))
        .filter((r) => r["ok"] !== true)
        .map((r) => r["pruefpunkt"]),
    ).toEqual(["Noch nichts von 0230, 0231, 0232 vorhanden"]);
    await lauf(db, j);
    expect(await gebucht(db)).toEqual(soll);
  }, 60_000);

  it("mit den alten Zeitkennungen werden alle drei ohne Fehler übersprungen: deshalb erst nach 0229 erneuern", async () => {
    const db = await kopie("lauf2_alt");
    await lauf(db, {
      entries: [
        ...nach1.entries,
        ...alle
          .filter((x) => paketTags.includes(x.tag))
          .map((x, i) => ({ ...x, when: W1 - 100 + i })),
      ],
    });
    expect(await gebucht(db)).toEqual([]);
    expect(
      (await lesend(db, "lauf2-0230-0232/voraussetzungen.sql")).filter((r) => r["ok"] !== true),
    ).toEqual([]);
  }, 60_000);

  it("scheitert 0232, ist auch von 0230 und 0231 nichts eingespielt und nichts gebucht; der nächste Lauf führt alles aus", async () => {
    const db = await kopie("lauf2_abbruch");
    await mit(db, (sql) => sql.unsafe("create table public.ritter_sitze (fremd integer)"));
    await expect(lauf(db, paket())).rejects.toThrow();
    expect(await gebucht(db)).toEqual([]);
    const offen = (await lesend(db, "lauf2-0230-0232/voraussetzungen.sql")).filter(
      (r) => r["ok"] !== true,
    );
    expect(offen.map((r) => r["ist"])).toEqual(["ritter_sitze"]);
    await mit(db, (sql) => sql.unsafe("drop table public.ritter_sitze"));
    await lauf(db, paket());
    expect(await gebucht(db)).toHaveLength(4);
  }, 60_000);
});
