// FT3-3 P4: the two read-only SQL files of the E9 check (docs/sql/ft3-3-e9-bestand), against a throw-away PostgreSQL with the
// COMPLETE schema, and the way through to the offline evaluation (scripts/e9-bestand). BUILD_MAIL_TEST_PG=postgres://… ;
// own database, invented villages. Never point this at a shared or production database.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DATENSAETZE, leseExport } from "../../scripts/e9-bestand/einlesen";
import { werteAus } from "../../scripts/e9-bestand/auswertung";
import { ganzesJahr, stichtage, zeitraumFuer } from "../../scripts/e9-bestand/rechnung";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: E9 SQL tests must run");
const d = BASE ? describe : describe.skip;

const pg = vi.hoisted(() => ({ sql: null as unknown as import("postgres").Sql }));
vi.mock("@/integrations/supabase/client.server", async () => (await import("./pg-supabase.testkit")).pgSupabase(pg));
const { loadEconomyInput, calculateTreasury, resetWeddingSwitchCache } = await import("./treasury.server");

const TAG = 86_400_000, iso = (t: number) => new Date(t).toISOString();
const datei = (n: string) => readFileSync(new globalThis.URL(`../../docs/sql/ft3-3-e9-bestand/${n}.sql`, import.meta.url), "utf8");
const TABELLE: Record<string, string> = { roads: "first_roads", votes: "twin_votes", works: "twin_works", civic: "civic_sites", roadArchive: "road_archive", worldRev: "village_world_rev", steuer: "tax_receipts" };

d("FT3-3 P4: lesendes SQL der E9-Bestandsprüfung (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `e9sql_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql, eine: postgres.Sql, n = 0;
  const uid = () => `00000000-0000-0000-0000-${(0xe90000 + ++n).toString(16).padStart(12, "0")}`;
  const doerfer: Record<string, string[]> = { europe: [], asia: [] }, spieler: string[] = [];
  /** inserts a row without triggers and fills required columns the test does not care about */
  const zeile = async (tabelle: string, werte: Record<string, unknown>) => {
    const spalten = await sql`select column_name c, data_type t from information_schema.columns where table_schema = 'public' and table_name = ${tabelle} and is_nullable = 'NO' and column_default is null and is_identity = 'NO'`;
    const alles = { ...Object.fromEntries(spalten.map((s) => [s["c"], s["t"] === "uuid" ? uid() : /int|numeric|double|real/.test(s["t"] as string) ? 1 : s["t"] === "boolean" ? false : /timestamp/.test(s["t"] as string) ? new Date(0).toISOString() : "x"])), ...werte } as Record<string, unknown>, k = Object.keys(alles);
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx.unsafe(`insert into public.${tabelle} (${k.join(", ")}) values (${k.map((_, i) => `$${i + 1}`).join(", ")})`, Object.values(alles) as never[]); });
  };
  const stand = async () => (await sql`select md5(string_agg(z, ',' order by z)) m from (select 'seeds' || s::text z from public.seeds s union all select 'k' || p::text from public.purchases p union all select 'q' || t::text from public.tax_receipts t) x`)[0]!["m"];
  const lies = async (name: string, von = "", zu = "") => ((await eine.unsafe(datei(name).replace(von, zu))) as unknown as Record<string, unknown>[][]).filter((r) => r.length);

  beforeAll(async () => {
    const u = await buildFullSchema(BASE!, DB); sql = postgres(u, { max: 4, onnotice: () => {} }); eine = postgres(u, { max: 1, onnotice: () => {} }); pg.sql = sql;
    await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.tax_cutover (singleton, at) values (true, now() - interval '6 days') on conflict (singleton) do update set at = excluded.at`; await tx`delete from public.seeds`; });   // villages some migrations bring along
    resetWeddingSwitchCache();
    for (const realm of ["europe", "asia"]) for (let i = 0; i < 4; i++) {
      const id = uid(), user = i === 3 ? null : uid(), c = Date.now() - (9 + i) * TAG; doerfer[realm]!.push(id); if (user) spieler.push(user);
      await zeile("seeds", { id, user_id: user, owner: "Geheimer Schulze", name: "Geheimdorf", realm, x: 500 + i * 45, y: 260, created_at: iso(c).replace("Z", "321Z") });
      const t = (tage: number) => iso(c + tage * TAG + i * 1000);
      for (const [k, item] of ["fisher", "hunter", "granary"].entries()) await zeile("purchases", { seed_id: id, ...(user ? { user_id: user } : {}), item, cost: 0, created_at: t(1 + k / 2) });
      await zeile("blessings", { seed_id: id, kind: "bell", created_at: t(2) }); await zeile("charters", { seed_id: id, path: "farm", created_at: t(2) });
      await zeile("encounters", { seed_id: id, event: "orphan", choice: "adopt", cost: 40, created_at: t(6) });
      const andere = doerfer[realm]![i - 1];
      if (andere) {
        await zeile("first_roads", { seed_id: id, target_id: andere, created_at: t(3) }); await zeile("gifts", { from_seed: id, to_seed: andere, kind: "gift", created_at: t(5) });
        await zeile("twin_votes", { seed_id: id, partner_id: andere, pact: "trade", created_at: t(7) }); await zeile("twin_works", { seed_id: id, partner_id: andere, work: "bridge", cost: 1, created_at: t(7.5) });
      }
      if (i === 1) { await zeile("civic_sites", { seed_id: id, chain: "spital", realm, x: 520, y: 300, created_at: t(4) }); await zeile("road_archive", { seed_id: id, done_at: t(3), ended_at: t(5) }); await zeile("village_world_rev", { seed_id: id, rev: 2 }); }
    }
    await zeile("gifts", { from_seed: null, to_seed: doerfer["europe"]![0], kind: "gift", created_at: iso(Date.now() - 2 * TAG) });
    for (const realm of ["europe", "asia"] as const) for (const id of doerfer[realm]!.slice(0, 3)) await calculateTreasury(id, realm);   // real receipts
  }, 300000);
  afterAll(async () => { await sql?.end(); await eine?.end(); await dropDatabase(BASE!, DB); });

  it("beide Dateien lesen nur: READ ONLY, enden mit ROLLBACK, enthalten keine schreibende Anweisung und ändern nichts", async () => {
    const vorher = await stand();
    for (const name of ["01_umfang_lesend", "02_export_lesend"]) {
      const code = datei(name).split("\n").filter((z) => !z.startsWith("--")).join("\n").trim();
      expect(code).toMatch(/^BEGIN TRANSACTION READ ONLY;/); expect(code).toMatch(/ROLLBACK;$/);
      expect(code).not.toMatch(/\b(insert|update|delete|truncate|create|alter|drop|grant|revoke|commit|call|do|copy|set)\b/i);
      expect(code).not.toMatch(/\b(owner|email|auth\.|user_id(?! IS NOT NULL))/); expect(code).not.toMatch(/x\.name\b/);
      await lies(name);
    }
    expect(await stand()).toBe(vorher);
  });
  it("der Export ist Zeile für Zeile loadEconomyInput, in derselben Reihenfolge, nur mit Dörfern der Karte und ohne Namen, Konten oder Spielerkennungen", async () => {
    for (const realm of ["europe", "asia"]) {
      const [[zeileJson]] = (await lies("02_export_lesend", "'europe'::text", `'${realm}'::text`)) as [[{ welt: Record<string, unknown> }]], welt = zeileJson.welt, text = JSON.stringify(welt);
      const server = await loadEconomyInput(realm) as unknown as Record<string, Record<string, unknown>[]>;
      const ohne = (r: Record<string, unknown>[], ...weg: string[]) => r.map((z) => Object.fromEntries(Object.entries(z).filter(([k]) => !weg.includes(k))));
      const zeit = (r: unknown) => JSON.parse(JSON.stringify(r, (k, v: unknown) => (typeof v === "string" && /_at$|^build_/.test(k) ? new Date(v).toISOString() : v))) as unknown;
      expect(zeit(welt["seeds"])).toEqual(zeit(server["seeds"]!.map((s) => ({ id: s["id"], x: s["x"], y: s["y"], realm: s["realm"], created_at: s["created_at"], hat_spieler: s["user_id"] !== null }))));
      for (const k of ["purchases", "blessings", "charters", "roads", "votes", "works", "gifts", "civic", "roadArchive", "worldRev"]) { expect(server[k]!.length, k).toBeGreaterThan(0); 
        // the server reads the world revisions of every map and looks up its own villages; the export has only those
        expect(zeit(welt[k]), k).toEqual(zeit(k === "worldRev" ? server[k]!.filter((z) => doerfer[realm]!.includes(z["seed_id"] as string)) : server[k])); }
      expect(zeit(welt["encounters"])).toEqual(zeit(ohne(server["encounters"]!, "user_id")));
      const q = await sql`select count(*)::int c from public.tax_receipts where seed_id = any(${doerfer[realm]!})`; expect((welt["steuer"] as unknown[]).length).toBe(q[0]!["c"]); expect(q[0]!["c"]).toBeGreaterThan(10);
      expect(Object.keys(welt).sort()).toEqual(["anzahl", "exportiert", "fassung", "realm", ...DATENSAETZE].sort());
      expect(welt["anzahl"]).toEqual(Object.fromEntries(DATENSAETZE.map((k) => [k, (welt[k] as unknown[]).length])));
      for (const geheim of ["Geheim", ...spieler, ...doerfer[realm === "asia" ? "europe" : "asia"]!]) expect(text).not.toContain(geheim);
    }
  });
  it("vom Export bis zum Ergebnis: Die Auswertung nimmt beide Karten an, die echten Quittungen des Kassenabgleichs stimmen, jedes Dorf ist gerechnet", async () => {
    const exporte = []; for (const realm of ["europe", "asia"]) { const [[r]] = (await lies("02_export_lesend", "'europe'::text", `'${realm}'::text`)) as [[{ welt: unknown }]]; exporte.push({ quelle: realm, text: JSON.stringify(r.welt) }); }
    expect(leseExport(exporte[0]!.text, "europe").hinweise).toEqual(["Geschenke ohne Absender (Absenderdorf gelöscht)"]);
    const r = werteAus({ exporte });
    // the whole range of the tool, two years: every admissible date is calculated for every village, each with its own following year (29 February 2028 among them)
    const tage = stichtage(zeitraumFuer(Math.max(...r.welten.map((w) => w.exportiert)))).map((x) => x.stichtag); expect(tage.length).toBeGreaterThanOrEqual(2 * 203); expect(ganzesJahr(r.zeitraum)).toBe(true);
    for (const x of r.doerfer) { expect(x.fenster.map((f) => f.stichtag)).toEqual(tage); for (const f of x.fenster) expect(f.r.bedarf).toBeGreaterThan(0); }
    expect(r.doerfer).toHaveLength(8); expect(r.abgleich.bestaetigt.size).toBe(6); expect(r.abgleich.zeilen.every((z) => z.gebucht === z.berechnet)).toBe(true);
    expect(r.doerfer.filter((x) => !x.spieler)).toHaveLength(2); expect(r.doerfer.some((x) => x.waisen === 1)).toBe(true);
  }, 300000);   // about 70 s, 125 s on a slow CI machine: the limit only stops a hang, the calculation is not cut
  it("Stufe 1 nennt je Karte die genauen Zeilenzahlen aller 13 Datensätze und die Verteilung der Dörfer, sonst nichts", async () => {
    const [verteilung, umfang] = await lies("01_umfang_lesend") as [Record<string, unknown>[], Record<string, unknown>[]];
    expect(verteilung.reduce((s, r) => s + Number(r["doerfer"]), 0)).toBe(8);
    expect(verteilung.every((r) => r["altersklasse"] === "1: unter 30 Tage")).toBe(true); expect(new Set(verteilung.map((r) => r["groessenklasse"])).size).toBeGreaterThan(1);
    for (const realm of ["europe", "asia"]) for (const k of DATENSAETZE) {
      const t = TABELLE[k] ?? k, feld = t === "seeds" ? "id" : t === "gifts" ? "to_seed" : "seed_id", [soll] = await sql.unsafe(`select count(*)::int c from public.${t} where ${feld} = any($1)`, [doerfer[realm]!] as never[]);
      expect(Number(umfang.find((r) => r["realm"] === realm && r["datensatz"] === t)!["zeilen"]), `${realm} ${t}`).toBe(soll!["c"]);
    }
    const text = JSON.stringify([verteilung, umfang]); for (const x of [...doerfer["europe"]!, ...doerfer["asia"]!, ...spieler, "Geheim"]) expect(text).not.toContain(x);
  });
});
