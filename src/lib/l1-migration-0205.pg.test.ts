// Migration 0205 (L1-Gründungsschutz) – Freigabeprüfung gegen ein echtes PostgreSQL (BUILD_MAIL_TEST_PG=postgres://…;
// eigene Wegwerf-Datenbanken). Ergänzt founding-world.pg.test.ts (Weltzustand, laufende Schreiber, 40001) um:
//   A  Form und Zustände der Migration: eine Anweisung, Journal, zweiter Lauf ohne Änderung, Teilzustand, abweichende
//      Funktion, fehlende Spalte, ein Trigger nach seeds_founding_cert, der NEW verändern könnte → Abbruch ohne Änderung
//   B  Rechte: Clients können Zertifikate weder lesen, schreiben, löschen noch über eine Funktion erzeugen; die vier
//      Funktionen sind für sie nicht ausführbar
//   C  direkte manipulierte Anfragen: fremder Spieler, andere Id/Lage/Karte, mitgeschickte Gründungszeit, mehrere Zeilen,
//      Wiederverwendung, Rolle nur in der Datenbank oder nur im JWT
//   D  fehlende, ungültige und veraltete Zertifikate
//   E  parallele Gründungen über getrennte Verbindungen
//   F  Admin- und Dienstwege: Gründungszeit immer serverseitig
// Ersetzt l1-gruendung.pg.test.ts (Entwurf auf einem Teilschema); dessen Fälle stehen hier auf dem vollen Schema.
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildFullSchema, dropDatabase, journalTags } from "./full-schema.testkit";
import { foundingWorldSig } from "./founding-sig";
import type { EconomyWorld } from "@/game/economy-world";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"])) throw new Error("BUILD_MAIL_TEST_PG missing: L1 DB tests must run");
const d = BASE ? describe : describe.skip;
const TAG = "0205_l1_gruendungsschutz";
const MIGRATION = readFileSync(new globalThis.URL(`../../drizzle/migrations/${TAG}.sql`, import.meta.url), "utf8");
const JOURNAL = JSON.parse(readFileSync(new globalThis.URL("../../drizzle/migrations/meta/_journal.json", import.meta.url), "utf8")) as { entries: { idx: number; when: number; tag: string }[] };
const ZUSTAND = readFileSync(new globalThis.URL("../../docs/sql/l1-gruendung/0205_zustand.sql", import.meta.url), "utf8");
const REALM = "europe-5", OTHER = "asia-2";
let n = 0;
const uid = () => `00000000-0000-4000-8000-${(0xb00000 + ++n).toString(16).padStart(12, "0")}`;
const FAKE_SIG = "0".repeat(64);
type J = Record<string, unknown>;
const msg = (e: Error & { code?: string }) => e.message;

d("0205 L1-Gründungsschutz: Form und Zustände der Migration", () => {
  const DB = `l1m0205a_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql;
  const objekte = async (s: postgres.Sql | postgres.TransactionSql) => (await s`select
      (select count(*)::int from pg_class where oid = to_regclass('public.founding_certs'))
    + (select count(*)::int from pg_proc where pronamespace = 'public'::regnamespace and proname in ('founding_lock_key', 'founding_world_sig', 'founding_world_touch', 'seed_founding_cert'))
    + (select count(*)::int from pg_trigger where not tgisinternal and tgname in ('founding_world_touch', 'seeds_founding_cert')) as n`)[0]!["n"] as number;
  /** Migration in einer Transaktion, die danach immer zurückgerollt wird; Ergebnis „ok“ oder die Fehlermeldung. */
  const probe = async (vorher: (tx: postgres.TransactionSql) => Promise<unknown>) => {
    let out = "";
    await sql.begin(async (tx) => {
      await vorher(tx);
      out = await tx.unsafe(MIGRATION).then(() => "ok", msg);
      throw new Error("rollback");
    }).catch(() => undefined);
    return out;
  };

  beforeAll(async () => {
    // Stand vor 0205: alle Journal-Migrationen bis 0204 (wie die Produktion am 18.12.2026)
    const url = await buildFullSchema(BASE!, DB, "0204_apply_0202_0203_europa_v");
    sql = postgres(url, { max: 2, onnotice: () => {} });
  }, 600_000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DB); });

  it("Form: genau eine DO-Anweisung ohne BEGIN/COMMIT/CONCURRENTLY; Journaleintrag mit späterem when als sein Vorgänger und leerem Snapshot", () => {
    const code = MIGRATION.split("\n").filter((l) => !l.startsWith("--")).join("\n").trim();
    expect(code.startsWith("DO $samenland_0205_atomar$")).toBe(true);
    expect(code.endsWith("END $samenland_0205_atomar$;")).toBe(true);
    expect(code.split("$samenland_0205_atomar$").length).toBe(3); // ein Block, keine zweite Anweisung
    expect(MIGRATION).not.toMatch(/statement-breakpoint|\bCOMMIT\b|\bROLLBACK\b|\bSAVEPOINT\b|CONCURRENTLY|\bEXCEPTION\s+WHEN\b/i);
    // 0205 wird über seinen Tag gesucht: nach dem Lauf folgt ihr die Begleitmigration (0206), 0205 ist nicht mehr die letzte
    const e = JOURNAL.entries;
    const i = e.findIndex((x) => x.tag === TAG);
    expect(i).toBeGreaterThan(0);
    expect(e.filter((x) => x.tag === TAG)).toHaveLength(1);
    expect(e[i]!.idx).toBe(e[i - 1]!.idx + 1);
    expect(e[i]!.when).toBeGreaterThan(e[i - 1]!.when);
    expect(journalTags()).toContain(TAG);
    const snap = JSON.parse(readFileSync(new globalThis.URL(`../../drizzle/migrations/meta/0205_snapshot.json`, import.meta.url), "utf8")) as J;
    const prev = JSON.parse(readFileSync(new globalThis.URL(`../../drizzle/migrations/meta/0204_snapshot.json`, import.meta.url), "utf8")) as J;
    expect(snap["prevId"]).toBe(prev["id"]);
    expect(snap["tables"]).toEqual({});
  });

  it("Teilzustand: eine vorhandene Tabelle founding_certs → Abbruch, nichts angelegt", async () => {
    const r = await probe((tx) => tx.unsafe("create table public.founding_certs (user_id uuid)"));
    expect(r).toMatch(/^0205: Teilzustand \(1 Objekte vorhanden\): Spalten von founding_certs weichen ab – nichts geändert$/);
    expect(await objekte(sql)).toBe(0);
  });

  it("Teilzustand: eine gleichnamige Funktion → Abbruch, nichts angelegt", async () => {
    const r = await probe((tx) => tx.unsafe("create function public.founding_lock_key(_realm text) returns bigint language sql as $$ select 1::bigint $$"));
    expect(r).toMatch(/^0205: Teilzustand/);
    expect(await objekte(sql)).toBe(0);
  });

  it("fehlende Eingabespalte → Abbruch", async () => {
    expect(await probe((tx) => tx.unsafe("alter table public.gifts rename column to_seed to to_seed_x"))).toBe("0205: Spalte public.gifts.to_seed fehlt – nichts geändert");
  });

  it("ein BEFORE-INSERT-Trigger nach seeds_founding_cert, der NEW verändern kann → Abbruch, alles zurückgenommen", async () => {
    const r = await probe((tx) => tx.unsafe(`
      create function public.zz_shift() returns trigger language plpgsql as $$ begin NEW.x := NEW.x + 1; return NEW; end $$;
      create trigger seeds_zz_shift before insert on public.seeds for each row execute function public.zz_shift();`));
    expect(r).toBe("0205: nach seeds_founding_cert läuft ein BEFORE-INSERT-Trigger, der NEW verändern kann (seeds_zz_shift) – alles zurückgenommen");
    // ein Trigger, der NEW nicht anfasst, stört nicht
    expect(await probe((tx) => tx.unsafe(`
      create function public.zz_read() returns trigger language plpgsql as $$ begin PERFORM 1; return NEW; end $$;
      create trigger seeds_zz_read before insert on public.seeds for each row execute function public.zz_read();`))).toBe("ok");
    expect(await objekte(sql)).toBe(0);
  });

  /** Die lesende Zustandsprüfung, wie sie vor und nach dem Lauf über Lovable ausgeführt wird (READ ONLY). */
  const zustand = () => sql.begin(async (tx) => { await tx.unsafe("set transaction read only"); return (await tx.unsafe(ZUSTAND)) as unknown as J[]; });

  it("erster Lauf legt alles an; zweiter Lauf ändert nichts; eine danach veränderte Funktion → Abbruch", async () => {
    const davor = await zustand();
    expect(new Set(davor.map((r) => r["zustand"]))).toEqual(new Set(["davor"]));
    expect(davor[0]!["objekte_von_18"]).toBe("0");
    await sql.unsafe(MIGRATION);
    const danach = await zustand();
    expect(danach.filter((r) => r["ok"] !== true)).toEqual([]);
    expect(new Set(danach.map((r) => r["zustand"]))).toEqual(new Set(["eingespielt"]));
    expect(danach.length).toBe(25); // 4 Tabelle + 4 Funktionen + 1 + 13 Trigger + 1 Summe + Reihenfolge + RLS seeds
    expect(await objekte(sql)).toBe(18); // Tabelle, vier Funktionen, dreizehn Trigger (zwölf founding_world_touch, seeds_founding_cert)
    const oids = async () => (await sql`select string_agg(oid::text, ',' order by oid) s from (
      select oid from pg_proc where pronamespace = 'public'::regnamespace and proname like 'founding%' or proname = 'seed_founding_cert'
      union all select oid from pg_trigger where tgname in ('founding_world_touch', 'seeds_founding_cert')
      union all select oid from pg_class where oid = to_regclass('public.founding_certs')) q`)[0]!["s"];
    const vor = await oids();
    const notices: string[] = [];
    const s2 = postgres(new globalThis.URL(`/${DB}`, BASE!).toString().replace(/\/[^/]*$/, `/${DB}`), { max: 1, onnotice: (x) => { notices.push(String(x["message"])); } });
    try { await s2.unsafe(MIGRATION); } finally { await s2.end(); }
    expect(notices.some((x) => x.includes("liegt bereits vollständig in dieser Fassung vor"))).toBe(true);
    expect(await oids()).toBe(vor);
    // abweichender Rumpf (z. B. von Hand ersetzt) wird erkannt
    const r = await probe((tx) => tx.unsafe("create or replace function public.founding_lock_key(_realm text) returns bigint language sql immutable set search_path to public as $$ select 1::bigint $$"));
    expect(r).toBe("0205: Teilzustand (18 Objekte vorhanden): public.founding_lock_key(text) weicht ab (Rumpf, SECURITY DEFINER, Volatilität oder search_path) – nichts geändert");
    // ein Client-Recht an der Tabelle wird erkannt
    expect(await probe((tx) => tx.unsafe("grant select on public.founding_certs to authenticated"))).toMatch(/authenticated hat ein Recht an founding_certs/);
    // ein abgeschalteter Trigger wird erkannt
    expect(await probe((tx) => tx.unsafe("alter table public.seeds disable trigger seeds_founding_cert"))).toMatch(/Trigger weichen ab/);
  });
});

d("0205 L1-Gründungsschutz: Rechte, manipulierte Anfragen, Zertifikate, Parallelität, Admin", () => {
  const DB = `l1m0205b_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql;
  let url = "";
  const fx = (f: (tx: postgres.TransactionSql) => Promise<unknown>) => sql.begin(async (tx) => { await tx`set local session_replication_role = replica`; await f(tx); });
  const seed = async (x: number, y: number, realm = REALM) => {
    const id = uid();
    await fx((tx) => tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${uid()}, 'T', ${"D" + n}, ${x}, ${y}, ${realm}, now() - interval '50 days')`);
    return id;
  };
  const load = async (realm = REALM): Promise<EconomyWorld> => {
    const all = async (q: string) => ((await sql.unsafe(`select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) j from (${q}) t`))[0]!["j"]) as never;
    return {
      seeds: await all(`select * from public.seeds where realm = '${realm}'`),
      purchases: await all("select id, seed_id, item, created_at, x, y from public.purchases"),
      blessings: await all("select id, seed_id, created_at from public.blessings"),
      charters: await all("select id, seed_id, path, created_at from public.charters"),
      encounters: await all("select * from public.encounters"),
      roads: await all("select id, seed_id, target_id, created_at from public.first_roads"),
      votes: await all("select id, seed_id, partner_id, pact, created_at from public.twin_votes"),
      works: await all("select id, seed_id, partner_id, work, cost, created_at from public.twin_works"),
      gifts: await all("select id, from_seed, to_seed, kind, created_at from public.gifts"),
      moves: await all("select id, seed_id, item, x, y, cost, created_at from public.building_moves"),
      civic: await all(`select seed_id, chain, x, y, created_at, stage, build_from, build_until from public.civic_sites where realm = '${realm}'`),
      roadArchive: await all("select seed_id, done_at, ended_at from public.road_archive"),
    };
  };
  /** Das Zertifikat, wie certifyFounding es mit service_role schreibt. */
  const cert = async (user: string, id: string, x: number, y: number, o: { realm?: string; issued?: string; sig?: string } = {}) => {
    const realm = o.realm ?? REALM, sig = o.sig ?? (await foundingWorldSig(await load(realm), x, y));
    const [r] = await sql.begin(async (tx) => {
      await tx`select set_config('test.role', 'service_role', true)`;
      await tx.unsafe("set local role service_role");
      return tx`insert into public.founding_certs (user_id, realm, seed_id, x, y, sig, issued_at) values (${user}, ${realm}, ${id}, ${x}, ${y}, ${sig}, ${o.issued ?? sql`now()`})
        on conflict (user_id, realm) do update set seed_id = excluded.seed_id, x = excluded.x, y = excluded.y, sig = excluded.sig, issued_at = excluded.issued_at returning issued_at`;
    });
    return r!["issued_at"] as Date;
  };
  /** Anfrage eines Clients: JWT-Rolle und Datenbankrolle wie bei PostgREST (role → SET LOCAL ROLE). */
  const asClient = <T,>(user: string | null, f: (tx: postgres.TransactionSql) => Promise<T>, o: { jwtRole?: string; dbRole?: string | null } = {}) => sql.begin(async (tx) => {
    await tx`select set_config('test.uid', ${user ?? ""}, true), set_config('test.role', ${o.jwtRole ?? "authenticated"}, true)`;
    if (o.dbRole !== null) await tx.unsafe(`set local role ${o.dbRole ?? "authenticated"}`);
    return f(tx);
  });
  const found = (user: string, id: string, x: number, y: number, o: { realm?: string; owner?: string; createdAt?: string; jwtRole?: string; dbRole?: string | null } = {}) =>
    asClient(user, (tx) => o.createdAt
      ? tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${id}, ${o.owner ?? user}, 'T', ${"N" + id.slice(-4)}, ${x}, ${y}, ${o.realm ?? REALM}, ${o.createdAt})`
      : tx`insert into public.seeds (id, user_id, owner, name, x, y, realm) values (${id}, ${o.owner ?? user}, 'T', ${"N" + id.slice(-4)}, ${x}, ${y}, ${o.realm ?? REALM})`, o)
      .then(() => "ok", msg);
  const createdAt = async (id: string) => ((await sql`select created_at from public.seeds where id = ${id}`)[0]!["created_at"] as Date).getTime();
  const certCount = async (user: string) => (await sql`select count(*)::int c from public.founding_certs where user_id = ${user}`)[0]!["c"] as number;
  const makeAdmin = async () => {
    const adm = uid();
    await sql`insert into auth.users (id, email) values (${adm}, ${adm + "@example.com"})`;
    await sql`insert into public.user_roles (user_id, role) values (${adm}, 'admin')`;
    return adm;
  };

  beforeAll(async () => {
    url = await buildFullSchema(BASE!, DB); // mit 0205 aus dem Journal
    sql = postgres(url, { max: 8, onnotice: () => {} });
    await seed(400, 400); await seed(400, 400, OTHER);
  }, 600_000);
  afterAll(async () => { await sql?.end(); await dropDatabase(BASE!, DB); });
  beforeEach(async () => { await sql`delete from public.founding_certs`; });

  // ---------- B Rechte ----------
  it("B – Clients (authenticated, anon) können Zertifikate weder lesen noch schreiben, ändern, löschen oder leeren", async () => {
    const u = uid(); await cert(u, uid(), 500, 500);
    for (const role of ["authenticated", "anon"]) {
      const as = (q: string) => asClient(u, (tx) => tx.unsafe(q), { jwtRole: role, dbRole: role }).then(() => "ok", msg);
      expect(await as("select * from public.founding_certs")).toBe("permission denied for table founding_certs");
      expect(await as(`insert into public.founding_certs (user_id, realm, seed_id, x, y, sig) values ('${u}', '${REALM}', '${uid()}', 1, 1, '${FAKE_SIG}')`)).toBe("permission denied for table founding_certs");
      expect(await as("update public.founding_certs set issued_at = now()")).toBe("permission denied for table founding_certs");
      expect(await as("delete from public.founding_certs")).toBe("permission denied for table founding_certs");
      expect(await as("truncate public.founding_certs")).toBe("permission denied for table founding_certs");
    }
    expect(await certCount(u)).toBe(1);
  });

  it("B – die vier Funktionen sind für Clients nicht ausführbar; service_role darf nur die Unterschrift lesen", async () => {
    for (const role of ["authenticated", "anon"]) {
      const as = (q: string) => asClient(uid(), (tx) => tx.unsafe(q), { jwtRole: role, dbRole: role }).then(() => "ok", msg);
      expect(await as(`select public.founding_world_sig('${REALM}', 1, 1)`)).toBe("permission denied for function founding_world_sig");
      expect(await as(`select public.founding_lock_key('${REALM}')`)).toBe("permission denied for function founding_lock_key");
    }
    const [r] = await sql`select
      has_function_privilege('authenticated', 'public.seed_founding_cert()', 'EXECUTE') a, has_function_privilege('anon', 'public.founding_world_touch()', 'EXECUTE') b,
      has_function_privilege('service_role', 'public.founding_world_sig(text,integer,integer)', 'EXECUTE') s,
      exists (select 1 from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x where p.proname in ('founding_lock_key','founding_world_sig','founding_world_touch','seed_founding_cert') and x.grantee = 0) pub`;
    expect(r).toEqual({ a: false, b: false, s: true, pub: false });
  });

  it("B – keine Funktion, die ein Client ausführen kann, schreibt in founding_certs (Zertifikate nur über den Server)", async () => {
    const rows = await sql`select p.oid::regprocedure::text f from pg_proc p join pg_namespace s on s.oid = p.pronamespace
      where s.nspname not in ('pg_catalog', 'information_schema') and p.prosrc ~* 'founding_certs'
        and (has_function_privilege('authenticated', p.oid, 'EXECUTE') or has_function_privilege('anon', p.oid, 'EXECUTE'))`;
    expect(rows).toEqual([]);
  });

  // ---------- C manipulierte Anfragen ----------
  it("C – ohne Zertifikat: auch mit gültigem Platz, mit mitgeschickter Id oder Zeit abgelehnt", async () => {
    const u = uid();
    expect(await found(u, uid(), 600, 600)).toBe("founding certificate missing");
    expect(await found(u, uid(), 600, 600, { createdAt: "2020-01-01T00:00:00Z" })).toBe("founding certificate missing");
    expect((await sql`select count(*)::int c from public.seeds where user_id = ${u}`)[0]!["c"]).toBe(0);
  });

  it("C – Zertifikat eines anderen Spielers, andere Id, andere Lage, andere Karte: abgelehnt, das Zertifikat bleibt unverbraucht", async () => {
    const a = uid(), b = uid(), id = uid();
    await cert(a, id, 620, 620);
    expect(await found(b, id, 620, 620)).toBe("founding certificate missing"); // b hat keins
    expect(await found(b, id, 620, 620, { owner: a })).toBe("founding certificate mismatch"); // im Namen von a: user_id ≠ auth.uid() (vor der RLS-Prüfung, die es ebenfalls ablehnt)
    expect(await found(a, uid(), 620, 620)).toBe("founding certificate mismatch"); // andere Id
    expect(await found(a, id, 621, 620)).toBe("founding certificate mismatch"); // andere Lage
    expect(await found(a, id, 620, 619)).toBe("founding certificate mismatch");
    expect(await found(a, id, 620, 620, { realm: OTHER })).toBe("founding certificate missing"); // Zertifikat gilt nur für seine Karte
    expect(await certCount(a)).toBe(1); // abgelehnt = zurückgerollt
    expect(await found(a, id, 620, 620)).toBe("ok");
    expect(await certCount(a)).toBe(0); // verbraucht
  });

  it("C – ein Zertifikat gilt genau einmal (keine Wiederverwendung, auch nicht für ein zweites Dorf eines Admins)", async () => {
    const adm = await makeAdmin(), id = uid();
    await cert(adm, id, 640, 100);
    expect(await found(adm, id, 640, 100)).toBe("ok");
    expect(await found(adm, uid(), 640, 180)).toBe("founding certificate missing");
  });

  it("C – mehrere Zeilen in einer Anfrage: jede braucht ihr eigenes Zertifikat, sonst scheitert die ganze Anfrage", async () => {
    const adm = await makeAdmin(), i1 = uid(), i2 = uid();
    await cert(adm, i1, 700, 100);
    const r = await asClient(adm, (tx) => tx`insert into public.seeds (id, user_id, owner, name, x, y, realm) values
      (${i1}, ${adm}, 'T', 'M1', 700, 100, ${REALM}), (${i2}, ${adm}, 'T', 'M2', 700, 200, ${REALM})`).then(() => "ok", msg);
    expect(r).toBe("founding certificate missing");
    expect((await sql`select count(*)::int c from public.seeds where id in (${i1}, ${i2})`)[0]!["c"]).toBe(0);
  });

  it("C – Client-Rolle wird an JWT UND Datenbankrolle erkannt: ein Dienst-JWT unter der Rolle authenticated hilft nicht", async () => {
    const u = uid();
    expect(await found(u, uid(), 720, 300, { jwtRole: "service_role", dbRole: "authenticated" })).toBe("founding certificate missing");
    expect(await found(u, uid(), 720, 300, { jwtRole: "authenticated", dbRole: null })).toBe("founding certificate missing");
    expect(await found(u, uid(), 720, 300, { jwtRole: "", dbRole: "authenticated" })).toBe("founding certificate missing");
  });

  it("C – ein bestehendes Dorf lässt sich nicht verlegen: kein Client-Update (RLS), Lage und Gründungszeit für jede Rolle fest (0195)", async () => {
    const u = uid(), id = uid(); await cert(u, id, 860, 860);
    expect(await found(u, id, 860, 860)).toBe("ok");
    const n0 = await asClient(u, (tx) => tx`update public.seeds set x = 10, y = 10, realm = ${OTHER}, created_at = now() - interval '9 days' where id = ${id} returning id`);
    expect(n0.length).toBe(0); // keine UPDATE-Richtlinie: nichts getroffen
    for (const role of ["service_role", null]) {
      const r = await sql.begin(async (tx) => {
        if (role) { await tx`select set_config('test.role', ${role}, true)`; await tx.unsafe(`set local role ${role}`); }
        await tx`update public.seeds set x = 10 where id = ${id}`;
      }).then(() => "ok", msg);
      expect(r).toMatch(/economy input is immutable: seeds/);
    }
    const [s] = await sql`select x, y, realm from public.seeds where id = ${id}`;
    expect(s).toEqual({ x: 860, y: 860, realm: REALM });
  });

  it("C – anon darf überhaupt nicht in seeds einfügen", async () => {
    expect(await found(uid(), uid(), 730, 330, { jwtRole: "anon", dbRole: "anon" })).toMatch(/permission denied for table seeds/);
  });

  // ---------- D Zertifikate ----------
  it("D – ungültige Unterschrift (andere Welt), Prüfzeitpunkt in der Zukunft: veraltet", async () => {
    const u = uid(), id = uid();
    await cert(u, id, 750, 750, { sig: FAKE_SIG });
    expect(await found(u, id, 750, 750)).toBe("founding stale");
    await cert(u, id, 750, 750, { issued: new Date(Date.now() + 60_000).toISOString() });
    expect(await found(u, id, 750, 750)).toBe("founding stale");
  });

  it("D – keine gültige Unterschrift ohne die Form des Servers (64 Hex-Zeichen)", async () => {
    expect(await cert(uid(), uid(), 1, 1, { sig: "x" }).then(() => "ok", msg)).toMatch(/founding_certs_sig_check/);
  });

  it("D – abgelaufen nach 120 Sekunden; davor gültig, Gründungszeit = Prüfzeitpunkt", async () => {
    const u = uid(), id = uid();
    await cert(u, id, 780, 600, { issued: new Date(Date.now() - 121_000).toISOString() });
    expect(await found(u, id, 780, 600)).toBe("founding certificate expired");
    const at = await cert(u, id, 780, 600, { issued: new Date(Date.now() - 100_000).toISOString() });
    expect(await found(u, id, 780, 600)).toBe("ok");
    expect(await createdAt(id)).toBe(at.getTime());
  });

  it("D – veraltet: ein Dorf entsteht seit der Prüfung im Fenster (300 Felder); außerhalb oder auf anderer Karte nicht", async () => {
    const u = uid(), id = uid();
    await cert(u, id, 200, 800);
    await seed(450, 1000); // > 300 entfernt in y? |1000-800| = 200, |450-200| = 250 → im Fenster
    expect(await found(u, id, 200, 800)).toBe("founding stale");
    await cert(u, id, 200, 800);
    await seed(560, 800); await seed(200, 800, OTHER); // außerhalb (360) und andere Karte
    expect(await found(u, id, 200, 800)).toBe("ok");
  });

  // ---------- E Parallelität ----------
  it("E – zwei parallele Gründungen im selben Fenster mit Zertifikaten vom selben Stand: genau eine gelingt", async () => {
    const a = uid(), b = uid(), ia = uid(), ib = uid();
    await cert(a, ia, 900, 500); await cert(b, ib, 950, 520);
    const r = await Promise.all([found(a, ia, 900, 500), found(b, ib, 950, 520)]);
    expect(r.filter((x) => x === "ok")).toHaveLength(1);
    expect(r.filter((x) => x === "founding stale")).toHaveLength(1);
  });

  it("E – zehn parallele Gründungen im selben Fenster: genau eine gelingt, kein Fehler außer 'founding stale'", async () => {
    const ps = Array.from({ length: 10 }, (_, i) => ({ u: uid(), id: uid(), x: 100 + i * 5, y: 100 }));
    for (const p of ps) await cert(p.u, p.id, p.x, p.y);
    const r = await Promise.all(ps.map((p) => found(p.u, p.id, p.x, p.y)));
    expect(r.filter((x) => x === "ok")).toHaveLength(1);
    expect(r.filter((x) => x !== "ok").every((x) => x === "founding stale")).toBe(true);
  });

  it("E – parallele Gründungen weit auseinander auf derselben Karte und auf verschiedenen Karten gelingen beide", async () => {
    const a = uid(), b = uid(), c = uid(), ia = uid(), ib = uid(), ic = uid();
    await cert(a, ia, 50, 300); await cert(b, ib, 980, 300); await cert(c, ic, 50, 300, { realm: OTHER });
    expect(await Promise.all([found(a, ia, 50, 300), found(b, ib, 980, 300), found(c, ic, 50, 300, { realm: OTHER })])).toEqual(["ok", "ok", "ok"]);
  });

  it("E – eine Gründung hält die Kartensperre: eine zweite derselben Karte wartet, eine auf einer anderen Karte nicht", async () => {
    const a = uid(), b = uid(), c = uid(), ia = uid(), ib = uid(), ic = uid();
    await cert(a, ia, 300, 50); await cert(b, ib, 900, 50); await cert(c, ic, 300, 120, { realm: OTHER });
    let go!: () => void; const gate = new Promise<void>((r) => { go = r; });
    let held!: () => void; const holding = new Promise<void>((r) => { held = r; });
    const first = asClient(a, async (tx) => {
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm) values (${ia}, ${a}, 'T', 'Erst', 300, 50, ${REALM})`;
      held(); await gate;
    }).then(() => "ok", msg);
    await holding;
    let doneB = false;
    const second = found(b, ib, 900, 50).then((r) => { doneB = true; return r; });
    expect(await found(c, ic, 300, 120, { realm: OTHER })).toBe("ok");
    await new Promise((r) => setTimeout(r, 300));
    expect(doneB).toBe(false);
    go();
    expect(await first).toBe("ok");
    expect(await second).toBe("ok"); // weit auseinander: die Unterschrift um (900,50) ist unverändert
  });

  // ---------- F Admin- und Dienstwege ----------
  it("F – Admin über die Spieloberfläche: Zertifikat nötig; mitgeschickte Gründungszeit (Vergangenheit, Zukunft) weicht dem Prüfzeitpunkt", async () => {
    const adm = await makeAdmin();
    expect(await found(adm, uid(), 150, 650)).toBe("founding certificate missing");
    const i1 = uid(), at1 = await cert(adm, i1, 150, 650);
    expect(await found(adm, i1, 150, 650, { createdAt: "2020-01-01T00:00:00Z" })).toBe("ok");
    expect(await createdAt(i1)).toBe(at1.getTime());
    const i2 = uid(), at2 = await cert(adm, i2, 150, 650, { realm: OTHER });
    expect(await found(adm, i2, 150, 650, { realm: OTHER, createdAt: "2099-01-01T00:00:00Z" })).toBe("ok");
    expect(await createdAt(i2)).toBe(at2.getTime());
  });

  it("F – Spieler mit mitgeschickter Gründungszeit: Prüfzeitpunkt", async () => {
    const u = uid(), id = uid(), at = await cert(u, id, 820, 900);
    expect(await found(u, id, 820, 900, { createdAt: "2021-06-01T00:00:00Z" })).toBe("ok");
    expect(await createdAt(id)).toBe(at.getTime());
  });

  it("F – Dienstweg (service_role) und Migration/SQL-Editor brauchen kein Zertifikat; die Gründungszeit setzt die Datenbank (now())", async () => {
    const srv = uid();
    const [t] = await sql.begin(async (tx) => {
      await tx`select set_config('test.role', 'service_role', true)`; await tx.unsafe("set local role service_role");
      await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at) values (${srv}, ${uid()}, 'T', 'Srv', 160, 1000, ${REALM}, '2020-01-01T00:00:00Z')`;
      return tx`select now() as t`;
    });
    expect(await createdAt(srv)).toBe((t!["t"] as Date).getTime());
    const mig = uid();
    const [t2] = await sql.begin(async (tx) => {
      await tx`insert into public.seeds (id, owner, name, x, y, realm, created_at) values (${mig}, 'T', 'Mig', 170, 1010, ${REALM}, '2020-01-01T00:00:00Z')`;
      return tx`select now() as t`;
    });
    expect(await createdAt(mig)).toBe((t2!["t"] as Date).getTime());
  });

  it("Reihenfolge der BEFORE-INSERT-Trigger auf seeds: seed_owner_guard, seeds_founding_cert, seeds_realm_full", async () => {
    const rows = await sql`select tgname from pg_trigger where tgrelid = 'public.seeds'::regclass and not tgisinternal
      and (tgtype & 1) = 1 and (tgtype & 2) = 2 and (tgtype & 4) = 4 order by tgname collate "C"`;
    expect(rows.map((r) => r["tgname"])).toEqual(["seed_owner_guard", "seeds_founding_cert", "seeds_realm_full"]);
  });
});
