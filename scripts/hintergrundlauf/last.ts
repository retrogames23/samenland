/**
 * Lasttest des Hintergrundlaufs `supply-sweep` (docs/ft4-e1-lasttest.md): der echte Servercode gegen ein lokales Wegwerf-PostgreSQL mit
 * vollständigem Schema, an künstlichen Dörfern (scripts/chronik-120/welt.ts). Keine Spielerdaten, kein Zugriff auf die Produktion: Eine Adresse,
 * die nicht auf 127.0.0.1 oder localhost zeigt, wird abgelehnt.
 *
 * Die Uhr des Servercodes ist gestellt: Der Stichtag liegt STICHTAG in der Vergangenheit, jeder Lauf bekommt seine Uhrzeit. So lassen sich Tage im
 * Takt von 15 Minuten durchspielen. Die Laufzeit selbst misst der Code wie in der Produktion.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { KOPPLUNG_TEST } from "@/game/versorgung/kopplung";
import { KOPPLUNGSSTART_TEST } from "@/game/versorgung/kopplungsstart";
import type { Realm } from "@/game/time";
import { clearPlanCaches, planDemandCfg } from "@/game/world";
import { hintergrundlauf } from "@/lib/fortschreibung.server";
import { PLATFORM } from "@/lib/full-schema.testkit";
import { calculateTreasury } from "@/lib/treasury.server";
import { chronikWelt } from "../chronik-120/welt";
import { zugang } from "./klient";

const TAG = 864e5, MIN = 60_000, EchteUhr = Date, iso = (t: number) => new EchteUhr(t).toISOString();
export const STICHTAG = EchteUhr.UTC(2026, 11, 21), BEGINN_STEUER = "2026-10-31T02:43:22.050255Z";
/** Dörfer je Karte wie im Bestand vom 26.12.2026 (277). Alle sind am Stichtag aus der Schonfrist: der ungünstigste Fall. */
/** jüngstes Dorf in Tagen, vier Tage nach dem Stichtag: Auch es hat die Schonfrist von 45 Tagen am Stichtag hinter sich. */
const ALTER_AB = 51;
const KARTEN: [Realm, number][] = [["europe", 89], ["europe-2", 60], ["europe-3", 60], ["asia", 28], ["us-east", 18], ["europe-4", 16], ["us-west", 6]];
/** Offene Steuertage am Stichtag, Verteilung wie im Bestand: 145 besuchte, 40 länger nicht besuchte, 92 nie besuchte Dörfer; zusammen 4.421. */
const offeneTage = (rang: number) => (rang < 92 ? 34 : rang < 131 ? 27 : rang < 132 ? 47 : rang < 229 ? 1 : 2);

let versatz = 0;
function stelleUhr() {
  const jetzt = () => EchteUhr.now() + versatz;
  globalThis.Date = class extends EchteUhr { constructor(...a: unknown[]) { if (a.length) super(...(a as [number])); else super(jetzt()); } static override now() { return jetzt(); } } as DateConstructor;
}
const uhrAuf = (t: number) => { versatz = t - EchteUhr.now(); };

type Messung = { zahl: number; ms: number; hoechstens: number };
const verbinde = (url: string, latenz: number, abbruchNach: number) => {
  const h = new URL(url).hostname; if (h !== "127.0.0.1" && h !== "localhost") throw new Error("nur ein lokales PostgreSQL");
  const sql = postgres(url, { max: 8, onnotice: () => {} }), ops = new Map<string, Messung>(); let buchungen = 0; zugang.sql = sql;
  zugang.before = async (op) => { if (op.name === "dorftag_book" && ++buchungen === abbruchNach) { setTimeout(() => process.kill(process.pid, "SIGKILL"), latenz); } if (latenz) await new Promise((r) => setTimeout(r, latenz)); };
  const unsafe = sql.begin.bind(sql); // time of every statement in its own transaction = how long it can hold a lock
  (sql as { begin: unknown }).begin = async (f: (tx: postgres.TransactionSql) => Promise<unknown>) => { let text = "?"; const t0 = performance.now();
    try { return await unsafe(async (tx) => { const alt = tx.unsafe.bind(tx); (tx as { unsafe: unknown }).unsafe = (q: string, ...r: unknown[]) => { text = /public\.([a-z_0-9]+)/.exec(q)?.[1] ?? text; return (alt as (...x: unknown[]) => unknown)(q, ...r); }; return f(tx); }); }
    finally { const ms = performance.now() - t0, m = ops.get(text) ?? { zahl: 0, ms: 0, hoechstens: 0 }; m.zahl++; m.ms += ms; m.hoechstens = Math.max(m.hoechstens, ms); ops.set(text, m); } };
  return { sql, ops };
};
const vorbereiten = () => { stelleUhr(); planDemandCfg.since = STICHTAG - 19 * TAG; clearPlanCaches(); for (const [k] of KARTEN) KOPPLUNG_TEST.add(k);
  // Regelfassung 3 mit allen neuen Wirkungen ab dem Stichtag, oder mit REGEL=2 die bisherige
  if (process.env["REGEL"] === "2") KOPPLUNGSSTART_TEST.alteRegel = true; else KOPPLUNGSSTART_TEST.ab = STICHTAG; };

async function aufbau(url: string, wurzel: string) {
  const u = new URL(url), name = u.pathname.slice(1), admin = new URL(url); if (!/^last_[a-z0-9_]+$/.test(name)) throw new Error("Datenbankname muss mit last_ beginnen"); admin.pathname = "/postgres";
  const a = postgres(admin.toString(), { max: 1, onnotice: () => {} }); await a.unsafe(`drop database if exists ${name} with (force)`); await a.unsafe(`create database ${name}`); await a.unsafe(`alter database ${name} set timezone to 'UTC'`); await a.end();
  const { sql } = verbinde(url, 0, 0), dir = path.join(wurzel, "drizzle/migrations"); await sql.unsafe(PLATFORM);
  for (const e of (JSON.parse(readFileSync(path.join(dir, "meta/_journal.json"), "utf8")) as { entries: { tag: string }[] }).entries) await sql.unsafe(readFileSync(path.join(dir, `${e.tag}.sql`), "utf8"));
  // Schonfrist von 45 Tagen wie im Code (zurückgestellt, docs/versorgung-zurueckgestellt.md); die Dörfer sind älter (abAlter), damit alle zugleich dran sind
  for (const d of ["0227_ft4_e1_oeffentlicher_stichtag", "0228_ft4_e1_schonfrist_45"]) await sql.unsafe(readFileSync(path.join(wurzel, `docs/sql/0227-0228/zurueckgestellt/${d}.sql`), "utf8"));
  await sql.unsafe(`create or replace function public.versorgung_since(_realm text) returns timestamptz language sql stable set search_path to 'public' as $$ SELECT CASE WHEN _realm <> 'lab' THEN timestamptz '${iso(STICHTAG)}' END $$`);
  await sql.unsafe(readFileSync(path.join(wurzel, "docs/sql/ft4-grunddorf/vorlage.sql"), "utf8"));
  await sql.unsafe(readFileSync(path.join(wurzel, "docs/sql/zwillingsbau/migration_vorlage.sql"), "utf8").replace("'__STICHTAG__'", `'${iso((Math.floor(EchteUhr.now() / TAG) + 30) * TAG)}'`));
  let n = 0; const uuid = (art: number) => `${art.toString(16).padStart(8, "0")}-0000-4000-8000-${(++n).toString(16).padStart(12, "0")}`, zaehler: Record<string, number> = {}, alle: { id: string; c: number }[] = [];
  const fuege = async (tabelle: string, l: Record<string, unknown>[]) => { zaehler[tabelle] = (zaehler[tabelle] ?? 0) + l.length; if (!l.length) return; const sp = Object.keys(l[0]!).join(", ");
    for (let i = 0; i < l.length; i += 500) await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx.unsafe(`insert into public.${tabelle} (${sp}) select ${sp} from jsonb_populate_recordset(null::public.${tabelle}, $1::jsonb)`, [l.slice(i, i + 500)] as never[]); }); };
  for (const [k, [karte, doerfer]] of KARTEN.entries()) {
    const w = chronikWelt({ bis: STICHTAG + 4 * TAG, startwert: k + 1, dichte: 0.5, karte, doerfer, abAlter: ALTER_AB }), id = new Map(w.seeds.map((s) => [s.id, uuid(k + 1)])), wer = (z: { seed_id: string }) => ({ seed_id: id.get(z.seed_id)!, user_id: id.get(z.seed_id)! });
    await fuege("seeds", w.seeds.map((s) => ({ id: id.get(s.id)!, user_id: id.get(s.id)!, owner: "Test", name: s.name, x: s.x, y: s.y, realm: karte, created_at: s.created_at }))); alle.push(...w.seeds.map((s) => ({ id: id.get(s.id)!, c: Date.parse(s.created_at) })));
    await fuege("purchases", w.purchases.map((z) => ({ id: uuid(90), ...wer(z), item: z.item, cost: 0, created_at: z.created_at }))); await fuege("blessings", w.blessings.map((z) => ({ id: uuid(91), ...wer(z), kind: "bell", created_at: z.created_at })));
    await fuege("charters", w.charters.map((z) => ({ id: uuid(92), ...wer(z), path: z.path, created_at: z.created_at }))); await fuege("encounters", w.encounters.map((z) => ({ id: uuid(93), ...wer(z), event: z.event, choice: z.choice, cost: 0, created_at: z.created_at })));
    await fuege("first_roads", w.roads.map((z) => ({ id: uuid(94), ...wer(z), target_id: id.get(z.target_id)!, created_at: z.created_at })));
  }
  await sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await tx`insert into public.tax_cutover (singleton, at) values (true, ${BEGINN_STEUER}) on conflict (singleton) do update set at = excluded.at`; });
  // booked tax days up to the gap; the amounts do not matter for the run
  const mische = [...alle].sort((x, y) => (x.id.slice(-3) < y.id.slice(-3) ? -1 : x.id.slice(-3) > y.id.slice(-3) ? 1 : x.id < y.id ? -1 : 1)); let offen = 0; const quittungen: Record<string, unknown>[] = [];
  mische.forEach((s, i) => { const erster = Math.max(1, Math.ceil((Date.parse(BEGINN_STEUER) - s.c) / TAG)), letzter = Math.floor((STICHTAG - s.c) / TAG), luecke = Math.min(offeneTage(i), letzter - erster + 1); offen += luecke;
    for (let d = erster; d <= letzter - luecke; d++) quittungen.push({ seed_id: s.id, day: d, population: 100, households: 30, income: 300, assessed_at: iso(s.c + d * TAG), version: 1 }); });
  await fuege("tax_receipts", quittungen); await sql.unsafe("analyze"); console.log(JSON.stringify({ doerfer: alle.length, offeneSteuertage: offen, ...zaehler })); await sql.end();
}

const zusammen = (ops: Map<string, Messung>) => Object.fromEntries([...ops].sort((a, b) => b[1].ms - a[1].ms).slice(0, 12).map(([k, m]) => [k, `${m.zahl} × ${(m.ms / m.zahl).toFixed(1)} ms, höchstens ${m.hoechstens.toFixed(0)}`]));
async function stand(sql: postgres.Sql, jetzt: number) {
  const [s] = await sql`select (select count(*)::int from public.tax_receipts) steuer, (select count(*)::int from public.versorgung_tage where art = 'tag') versorgung, (select count(*)::int from public.seeds) doerfer,
    (select count(*)::int from public.seeds s, generate_series(greatest(1, ceil(extract(epoch from ${BEGINN_STEUER}::timestamptz - s.created_at) / 86400)::int), floor(extract(epoch from ${iso(jetzt)}::timestamptz - s.created_at) / 86400)::int) d where s.user_id is not null and not exists (select 1 from public.tax_receipts t where t.seed_id = s.id and t.day = d)) offen,
    (select count(*)::int from public.versorgung_tage v where v.art = 'tag' and not exists (select 1 from public.tax_receipts t where t.seed_id = v.seed_id and t.day = v.tag)) halb,
    (select count(*)::int from (select seed_id from public.versorgung_tage group by seed_id having count(*) <> max(tag) - min(tag) + 1) l) luecken`; return s!;
}
export async function main(args: string[], wurzel: string) {
  const [was, url = "", ...rest] = args, f = Object.fromEntries(rest.map((x) => x.replace(/^--/, "").split("="))) as Record<string, string>, z = (k: string, v: number) => (f[k] === undefined ? v : Number(f[k]));
  if (was === "aufbau") return aufbau(url, wurzel);
  vorbereiten(); const { sql, ops } = verbinde(url, z("latenz", 0), z("abbruch", 0));
  if (was === "folge") { // passes every `takt` minutes from `von` hours after the reference date until nothing is open or `stunden` have passed
    const von = STICHTAG + z("von", 0) * 60 * MIN, ende = von + z("stunden", 96) * 60 * MIN, takt = z("takt", 15) * MIN; let i = 0;
    for (let t = von; t <= ende; t += takt) { uhrAuf(t); const cpu = process.cpuUsage(), r = await hintergrundlauf(), c = process.cpuUsage(cpu); i++; const s = f["jeder"] && i % Number(f["jeder"]) ? null : await stand(sql, t);
      console.log(JSON.stringify({ lauf: i, stunde: (t - STICHTAG) / 36e5, ...r, fehler: r.fehler.length, cpu: Math.round((c.user + c.system) / 1000), haldeMB: Math.round(process.memoryUsage().heapUsed / 1048576), ...(s ? { offeneSteuer: s["offen"], halb: s["halb"], luecken: s["luecken"] } : {}) }));
      if (f["bis"] === "leer" && s && !s["offen"]) break; }
  } else if (was === "besuch") { // what an owner's sync costs at this time
    for (const id of rest.filter((x) => !x.startsWith("--"))) { uhrAuf(STICHTAG + z("stunde", 24) * 60 * MIN); const [s] = await sql`select realm from public.seeds where id = ${id}`, t0 = performance.now(), r = await calculateTreasury(id, s!["realm"] as string); console.log(JSON.stringify({ ms: Math.round(performance.now() - t0), settled: r.settled, fortschritt: r.fortschritt ?? null })); }
  } else if (was === "stand") console.log(JSON.stringify(await stand(sql, STICHTAG + z("stunde", 24) * 60 * MIN)));
  else if (was === "pruefung") console.log(JSON.stringify([await stand(sql, STICHTAG + z("stunde", 24) * 60 * MIN), await sql`select pruefung, art, anzahl::int from public.versorgung_pruefung() where (art = 'fehler' or pruefung = 'einwohner_wie_steuer') and anzahl > 0`, await sql`select pruefung, fehler::int from public.economy_integrity_check() where fehler > 0`]));
  else throw new Error("aufbau | folge | besuch | stand | pruefung <postgres-Adresse>");
  if (was !== "stand") console.log("ANWEISUNGEN " + JSON.stringify(zusammen(ops))); await sql.end();
}
