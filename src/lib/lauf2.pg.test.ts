// Ritterlauf (docs/lauf2-0230-0232.md): 0230 → 0231 → 0232 → Begleitmigration in EINEM Lauf, mit dem echten Drizzle-Migrator, dem unveränderten SQL
// und den Zeitkennungen des Journals auf dem Stand der Produktion (0226). Danach kommt die zurückgestellte Versorgung (0227, 0228) mit dem Werkzeug
// zurück ins Journal und läuft (docs/versorgung-zurueckgestellt.md). Begleitmigrationen sind nachgestellt, wie Lovable sie anlegt (`SELECT 1;`).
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
import { versorgungsSql } from "./versorgung-lauf.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: Ritterlauf must run");
const d = BASE ? describe : describe.skip;
type Eintrag = { idx: number; version: string; when: number; tag: string; breakpoints: boolean };
type Journal = { entries: Eintrag[] };
const { eingereiht } = createRequire(import.meta.url)("../../scripts/versorgung-einreihen.cjs") as {
  eingereiht: (
    j: Journal,
    produktion: number,
    sqlVon: (tag: string) => string,
    ablage: (tag: string) => string,
    jetzt: number,
  ) => { journal: Journal; namen: [string, string][] };
};
const alle = (JSON.parse(readFileSync("drizzle/migrations/meta/_journal.json", "utf8")) as Journal)
  .entries;
const bis0226 = alle.filter((x) => x.idx <= 226);
const ritter = alle.filter((x) => x.idx >= 230 && x.idx <= 232);
const begleit = (idx: number, when: number): Eintrag => ({
  idx,
  version: "7",
  when,
  tag: `${String(idx).padStart(4, "0")}_apply_nachgestellt`,
  breakpoints: true,
});
/** Der jüngste gebuchte Eintrag der Produktion. */
const W0 = bis0226.at(-1)!.when;
/** Lovable legt die Begleitmigration nach allen dreien an. */
const paket: Journal = {
  entries: [...bis0226, ...ritter, begleit(233, ritter.at(-1)!.when + 1000)],
};
const sqlVon = (tag: string) =>
  tag.includes("_apply_nachgestellt") ? "SELECT 1;" : migration(tag);
const ablage = (tag: string) => versorgungsSql(tag);

d("Ritterlauf: 0230, 0231 und 0232 gemeinsam (vollständiges Schema, echter Migrator)", () => {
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
        await sql`select hash, created_at from drizzle.__drizzle_migrations where created_at > ${W0} order by id`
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
  beforeAll(async () => {
    await buildFullSchema(BASE!, VORLAGE, "0226_apply_0225_ft4_e1_schonfrist");
    await mit(VORLAGE, async (sql) => {
      await sql.unsafe(
        "create schema drizzle; create table drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)",
      );
      await sql`insert into drizzle.__drizzle_migrations (hash, created_at) values ('bis 0226', ${W0})`;
    });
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
    await lauf(db, paket);
    const soll = paket.entries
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
    await lauf(db, paket);
    expect(await gebucht(db)).toEqual(soll);
  }, 60_000);

  it("danach die Versorgung: wieder eingereiht als 0234 und 0235, beide laufen, alle Prüfungen passen; vor ihrem Lauf bleibt sie unberührt", async () => {
    const db = await kopie("lauf2_versorgung");
    const versorgung = () =>
      mit(
        db,
        async (sql) =>
          (await sql.unsafe(readFileSync("docs/sql/0227-0228/zustand.sql", "utf8")))
            .flat()
            .find((r) => r && "zustand" in r) as unknown as Record<string, unknown>,
      );
    await lauf(db, paket);
    const vorher = await versorgung();
    expect(vorher).toMatchObject({ zustand: "davor", frueh: "0" });
    const letzter = paket.entries.at(-1)!;
    const { journal, namen } = eingereiht(paket, letzter.when, sqlVon, ablage, letzter.when + 1000);
    expect(namen.map(([, neu]) => neu.slice(0, 4))).toEqual(["0234", "0235"]);
    const inhalt = (tag: string) => {
      const n = namen.find(([, neu]) => neu === tag);
      return n ? ablage(n[0]) : sqlVon(tag);
    };
    const ganz = { entries: [...journal.entries, begleit(236, letzter.when + 5000)] };
    await lauf(db, ganz, inhalt);
    expect(await gebucht(db)).toHaveLength(7);
    expect(await versorgung()).toMatchObject({ zustand: "danach", katalog: vorher["katalog"] });
    for (const n of ["0230", "0231", "0232"])
      expect(
        (await lesend(db, `${n}/zustand.sql`)).filter((r) => r["passt"] !== true),
        n,
      ).toEqual([]);
  }, 60_000);

  it("liefe vorher eine andere Migration mit späterer Zeitkennung, würden alle drei ohne Fehler übersprungen: dann neu planen", async () => {
    const db = await kopie("lauf2_alt");
    const fremd = begleit(229, ritter.at(-1)!.when + 1000);
    await lauf(db, { entries: [...bis0226, fremd] });
    await lauf(db, { entries: [...bis0226, fremd, ...ritter] });
    expect(await gebucht(db)).toHaveLength(1);
    expect(
      (await lesend(db, "lauf2-0230-0232/voraussetzungen.sql")).filter((r) => r["ok"] !== true),
    ).toEqual([]);
  }, 60_000);

  it("scheitert 0232, ist auch von 0230 und 0231 nichts eingespielt und nichts gebucht; der nächste Lauf führt alles aus", async () => {
    const db = await kopie("lauf2_abbruch");
    await mit(db, (sql) => sql.unsafe("create table public.ritter_sitze (fremd integer)"));
    await expect(lauf(db, paket)).rejects.toThrow();
    expect(await gebucht(db)).toEqual([]);
    const offen = (await lesend(db, "lauf2-0230-0232/voraussetzungen.sql")).filter(
      (r) => r["ok"] !== true,
    );
    expect(offen.map((r) => r["ist"])).toEqual(["ritter_sitze"]);
    await mit(db, (sql) => sql.unsafe("drop table public.ritter_sitze"));
    await lauf(db, paket);
    expect(await gebucht(db)).toHaveLength(4);
  }, 60_000);
});
