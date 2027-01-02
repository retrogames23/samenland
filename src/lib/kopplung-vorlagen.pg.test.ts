// The templates that belong to the common instant of the food coupling against the complete schema (P2-B10 is part of it since migration 0242): they do not
// get in each other's way in either order, a second run changes nothing, and everything stays switched off. BUILD_MAIL_TEST_PG=postgres://…
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { describe, expect, it } from "vitest";
import { KOPPLUNGS_SCHALTER } from "@/game/versorgung/kopplungsstart";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: the template tests must run");
const d = BASE ? describe : describe.skip, lies = (p: string) => readFileSync(new globalThis.URL(`../../docs/sql/${p}.sql`, import.meta.url), "utf8");
const VORLAGEN = ["ersatzwirkungen/vorlage", "ft4-grunddorf/vorlage", "stiftung-abgabe/vorlage", "grossbauten-kleinstadt/vorlage", "zwillingsbau/migration_vorlage"];
const text = (p: string) => lies(p).replace("'__STICHTAG__'", `'${new Date((Math.floor(Date.now() / 864e5) + 30) * 864e5).toISOString()}'`);

d("Vorlagen der gemeinsamen Kopplung", () => {
  it.each([["in der geplanten Reihenfolge", VORLAGEN], ["in umgekehrter Reihenfolge", [...VORLAGEN].reverse()]])("laufen nacheinander %s, auch ein zweites Mal ohne Wirkung", async (_, folge) => {
    const DB = `vorl_${process.pid}_${Date.now()}`, sql = postgres(await buildFullSchema(BASE!, DB), { max: 1, onnotice: () => {} });
    try {
      const abdruck = async () => (await sql`select md5(string_agg(p.oid::regprocedure::text || md5(pg_get_functiondef(p.oid)) || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) h from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'`)[0]!["h"];
      const schalter = async () => (await sql`select p.proname n from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like '%\\_since' order by 1`).map((r) => r["n"] as string), vorher = await schalter();
      for (const v of folge) await sql.unsafe(text(v)); const danach = await abdruck();
      for (const v of folge) await sql.unsafe(text(v)); expect(await abdruck()).toBe(danach);
      for (const v of ["ersatzwirkungen", "stiftung-abgabe", "grossbauten-kleinstadt"]) { const r = ((await sql.unsafe(lies(`${v}/zustand`)).simple()) as unknown as Record<string, unknown>[][]).flat().find((z) => z && "zustand" in z)!; expect(r, v).toMatchObject({ zustand: "danach", fremde_rechte: "0" }); }
      // every new switch is in the list the server compares with the code, and the server may read it
      expect((await schalter()).filter((n) => !vorher.includes(n))).toEqual([...KOPPLUNGS_SCHALTER].sort());
      for (const n of KOPPLUNGS_SCHALTER) expect((await sql`select has_function_privilege('service_role', ${`public.${n}(text)`}, 'EXECUTE') s, has_function_privilege('authenticated', ${`public.${n}(text)`}, 'EXECUTE') c`)[0], n).toEqual({ s: true, c: false });
      expect(await sql`select public.ersatz_since('europe') a, public.stift_abgabe_since('europe') b, public.versorgung_since('europe') c, public.grossbau_since('europe') d`).toEqual([{ a: null, b: null, c: null, d: null }]);
    } finally { await sql.end(); await dropDatabase(BASE!, DB); }
  }, 200000);
});
