// Migration 0232 (ritter_sitze, sitz_bauen) und der echte Serverweg buildSitz gegen ein Wegwerf-PostgreSQL mit vollem Schema.
// BUILD_MAIL_TEST_PG=postgres://… ; eigene Datenbank. Nie auf eine geteilte oder die Produktionsdatenbank richten.
//   F  Form, zweiter Lauf, fremder Stand      S  Serverweg: Recht, Platz, Wiederholung, belegte Kacheln
//   R  Rechte                                 K  Gleichzeitigkeit, Löschen des Dorfs, sonst bewegt sich nichts
//   G  Schutz der vier Kacheln: gefälschte Käufe, Umsetzungen, Pflanzungen und Gemeindebauten, jede Rolle, alte Clients
//   A  Prüfung und Buchung gehören zusammen: Jede Änderung dazwischen ergibt `stale`, laufende Schreiber werden abgewartet
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { FOOT2, MAP, SPECIAL_KIND, specialSites, type Seed } from "@/game/world";
import { sitzTiles } from "@/game/sitz-ebene";
import { buildFullSchema, dropDatabase, journalTags, migration } from "./full-schema.testkit";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: Rittersitz DB tests must run");
const d = BASE ? describe : describe.skip;
const TAG = "0232_ritter_sitze";

const pg = vi.hoisted(() => ({
  sql: null as unknown as import("postgres").Sql,
  before: null as import("./pg-supabase.testkit").PgBefore | null,
}));
vi.mock("@/integrations/supabase/client.server", async () =>
  (await import("./pg-supabase.testkit")).pgSupabase(pg),
);
const { buildSitz, sitzeDerKarte } = await import("./sitz.server");
const { certifyCivicPlace } = await import("./civic-place.server");
const { loadEconomyInput } = await import("./treasury.server");
const { economyWorldAt } = await import("@/game/economy-world");
const { canPlaceSitz } = await import("@/game/rittersitz");
const { canPlaceCivic } = await import("@/game/civic-site");
const { inRealm } = await import("@/game/time");

const WEG = readFileSync("docs/sql/0232/ruecknahme_entwurf.sql", "utf8");
const err = (p: PromiseLike<unknown>) =>
  Promise.resolve(p).then(
    () => "ok",
    (e: Error) => e.message,
  );

describe("0232: Form", () => {
  it("läuft nach 0226, 0230 und 0231, jede mit späterem Zeitstempel; 0227 und 0228 stehen nicht davor", () => {
    const tags = journalTags();
    const j = JSON.parse(readFileSync("drizzle/migrations/meta/_journal.json", "utf8")) as {
      entries: { tag: string; when: number }[];
    };
    const kette = tags.filter((t) => t >= "0226" && t <= TAG);
    // 0227 und 0228 sind zurückgestellt und kommen unter Nummern nach dieser zurück (docs/versorgung-zurueckgestellt.md)
    expect(kette.map((t) => t.slice(0, 4))).toEqual(["0226", "0230", "0231", "0232"]);
    const when = kette.map((t) => j.entries.find((e) => e.tag === t)!.when);
    expect(when).toEqual([...when].sort((a, b) => a - b));
    expect(new Set(when).size).toBe(when.length);
  });
  it("ein DO-Block, der kein bestehendes Objekt ändert", () => {
    const bare = migration(TAG).replace(/--.*$/gm, "").trim();
    expect(bare.startsWith("DO $samenland_0232_sitz$")).toBe(true);
    expect(bare.endsWith("END\n$samenland_0232_sitz$;")).toBe(true);
    expect(migration(TAG)).not.toMatch(/statement-breakpoint|\bCOMMIT\b|\bROLLBACK\b|CONCURRENTLY/);
    expect(bare).not.toMatch(
      /ALTER TABLE public\.(?!ritter_sitze)|DROP |CREATE OR REPLACE|(?<!INSERT OR )UPDATE |DELETE FROM/,
    );
  });
});

d("0232 ritter_sitze (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `sitz_${process.pid}_${Date.now()}`;
  let sql: postgres.Sql;
  type V = { id: string; user: string; x: number; y: number };
  let n = 0;
  const village = async (
    o: {
      id?: string;
      x?: number;
      y?: number;
      realm?: string;
      knight?: boolean;
      done?: boolean;
    } = {},
  ): Promise<V> => {
    n++;
    const v = {
      id: o.id ?? randomUUID(),
      user: randomUUID(),
      x: o.x ?? 60 + (n % 13) * 70,
      y: o.y ?? 60 + Math.floor(n / 13) * 70,
    };
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`insert into auth.users (id) values (${v.user})`;
      await tx`insert into public.seeds (id, name, owner, x, y, hue, realm, user_id, created_at)
        values (${v.id}, ${`S${n}`}, 'O', ${v.x}, ${v.y}, 1, ${o.realm ?? "asia"}, ${v.user}, now() - interval '40 days')`;
      if (o.knight !== false) await tx`insert into public.knighthoods (seed_id) values (${v.id})`;
      await tx`insert into public.story_state (seed_id, story, access, story_version, step, facts, events, rev, applied_actions, started_at, updated_at, done_at)
        values (${v.id}, 'ritter', 'knight', 1, ${o.done === false ? "r24_brief" : "end"}, '{}', '[]', 74, array[gen_random_uuid()], now(), now(), ${o.done === false ? null : new Date()})`;
    });
    return v;
  };
  type Antwort = { code: string; row: { x: number; y: number } | null };
  const sig = async (realm: string, x: number, y: number) =>
    (await sql`select public.founding_world_sig(${realm}, ${x}, ${y}) s`)[0]!["s"] as string;
  /** sitz_bauen mit der Unterschrift des Augenblicks, wie der Server sie nach bestandener Prüfung schickt. */
  const rpc = async (
    v: V,
    x: number,
    y: number,
    o: { user?: string; sig?: string; at?: Date } = {},
  ): Promise<Antwort> => {
    const [k] = await sql`select realm from public.seeds where id = ${v.id}`;
    const s = o.sig ?? (await sig((k?.["realm"] as string) ?? "asia", x, y));
    const [r] =
      await sql`select public.sitz_bauen(${o.user ?? v.user}::uuid, ${v.id}::uuid, ${x}, ${y}, ${s}, ${o.at ?? sql`clock_timestamp()`}) as r`;
    return r!["r"] as Antwort;
  };
  const fixture = (f: (tx: postgres.TransactionSql) => Promise<unknown>) =>
    sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await f(tx);
    });
  /** Ein Schreibversuch als Rolle, immer zurückgenommen. */
  const als = async (
    role: string,
    uid: string,
    f: (tx: postgres.TransactionSql) => PromiseLike<unknown>,
  ) => {
    let out = "";
    await sql
      .begin(async (tx) => {
        await tx.unsafe(`set local role ${role}`);
        await tx`select set_config('test.uid', ${uid}, true), set_config('test.role', ${role}, true)`;
        out = await err(f(tx));
        throw new Error("zurück");
      })
      .catch(() => {});
    return out;
  };
  /** Wartet, bis eine Sitzung auf eine Sperre wartet. */
  const wartet = async () => {
    for (let i = 0; i < 200; i++) {
      const [r] =
        await sql`select count(*)::int n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`;
      if (r!["n"]) return;
      await new Promise((ok) => setTimeout(ok, 20));
    }
    throw new Error("niemand wartet");
  };
  const reihen = async () => (await sql`select * from public.ritter_sitze order by seed_id`).length;

  beforeAll(async () => {
    sql = postgres(await buildFullSchema(BASE!, DB), { max: 12, onnotice: () => {} });
    pg.sql = sql;
  }, 180_000);
  afterAll(async () => {
    await sql?.end();
    if (BASE) await dropDatabase(BASE, DB);
  });

  it("F  zweiter Lauf ändert nichts, fremder Stand bricht ab, die Zustandsabfrage besteht", async () => {
    const nur = await sql.reserve();
    const alle = await nur.unsafe(readFileSync("docs/sql/0232/zustand.sql", "utf8"));
    nur.release();
    const zeilen = (alle as unknown as Record<string, unknown>[][]).find((r) => r.length)!;
    expect(zeilen.length).toBe(13);
    for (const z of zeilen)
      expect([z["objekt"], z["vorhanden"], z["passt"]]).toEqual([z["objekt"], true, true]);
    expect(await err(sql.unsafe(migration(TAG)))).toBe("ok");
    const zurueck = "zurück";
    for (const [aendern, soll] of [
      [
        "alter function public.sitz_bauen(uuid,uuid,integer,integer,text,timestamptz) rename to sitz_alt",
        /unerwartetem Stand/,
      ],
      ["drop table public.ritter_sitze", /unerwartetem Stand/],
      ["drop trigger sitz_guard on public.plantings", /unerwartetem Stand/],
      ["alter table public.purchases disable trigger sitz_guard", /unerwartetem Stand/],
      [`${WEG}; drop table public.story_state`, /Voraussetzung fehlt/],
      [`${WEG}; drop trigger mark_guard on public.purchases`, /Voraussetzung fehlt .*0230/],
      [
        `${WEG}; drop trigger founding_world_touch on public.purchases`,
        /Voraussetzung fehlt .*0205/,
      ],
      [WEG, /^zurück$/],
    ] as const)
      expect(
        await err(
          sql.begin(async (tx) => {
            await tx.unsafe(aendern);
            await tx.unsafe(migration(TAG));
            throw new Error(zurueck);
          }),
        ),
      ).toMatch(soll);
  });

  it("F  Rücknahme-Entwurf: ohne Sitz sauber und danach wieder einspielbar, mit Sitz verweigert", async () => {
    const zurueck = readFileSync("docs/sql/0232/ruecknahme_entwurf.sql", "utf8");
    const v = await village();
    const probe = (mitSitz: boolean) =>
      err(
        sql.begin(async (tx) => {
          if (mitSitz)
            await tx`insert into public.ritter_sitze (seed_id, realm, x, y) values (${v.id}, 'asia', 300, 300)`;
          await tx.unsafe(zurueck);
          await tx.unsafe(migration(TAG));
          throw new Error("zurück");
        }),
      );
    expect(await probe(false)).toBe("zurück");
    expect(await probe(true)).toMatch(/Es stehen Rittersitze/);
  });

  it("S  Serverweg: baut auf freiem Platz, Wiederholung nennt den stehenden Sitz, alles andere lehnt ab", async () => {
    // feste Kennung: Sie bestimmt den Grundriss, und nicht jeder lässt einen Platz, der für Sitz und Gemeindebau zugleich taugt
    const v = await village({
      id: "5172a000-0000-4000-8000-000000000001",
      x: 525,
      y: 902,
      realm: "europe",
    });
    const input = await loadEconomyInput("europe", { moves: true });
    const [frei, belegt, beide] = inRealm("europe", () => {
      const seeds = economyWorldAt(input, Date.now());
      const s = seeds.find((q) => q.id === v.id)!;
      const out: [number, number][] = [];
      let voll: [number, number] | null = null;
      let doppelt = 0;
      for (let y = v.y - 29; y <= v.y + 29; y++)
        for (let x = v.x - 30; x <= v.x + 30; x++) {
          const e = canPlaceSitz(x, y, s, seeds, Date.now(), [], []);
          if (e === null) {
            const auchBau = canPlaceCivic("spital", x, y, s, seeds, Date.now(), []) === null;
            if (auchBau) doppelt++;
            out[auchBau ? "unshift" : "push"]([x, y]);
          }
          if (e === "plan") voll ??= [x, y];
        }
      return [out, voll!, doppelt] as const;
    });
    expect(frei.length).toBeGreaterThan(20);
    expect(beide).toBeGreaterThan(3); // die ersten taugen auch für einen Gemeindebau
    const [x, y] = frei[0]!;
    const vor = await reihen();
    expect(await buildSitz(randomUUID(), v.id, x, y)).toEqual({ ok: false, error: "denied" });
    expect(await buildSitz(v.user, v.id, ...belegt)).toEqual({ ok: false, error: "plan" });
    expect(await buildSitz(v.user, v.id, v.x, v.y + 30)).toEqual({ ok: false, error: "far" });
    const baum = await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      return tx`insert into public.plantings (seed_id, kind, x, y) values (${v.id}, 'tree', ${x - 1}, ${y}) returning id`;
    });
    expect(await buildSitz(v.user, v.id, x, y)).toEqual({ ok: false, error: "taken" });
    await sql.begin(async (tx) => {
      await tx`set local session_replication_role = replica`;
      await tx`delete from public.plantings where id = ${baum[0]!["id"] as string}`;
    });
    expect(await reihen()).toBe(vor);
    expect((await certifyCivicPlace(v.id, "europe", v.user, "spital", x, y)).ok).toBe(true);
    expect(await buildSitz(v.user, v.id, x, y)).toMatchObject({
      ok: true,
      row: { seed_id: v.id, x, y },
    });
    expect(await buildSitz(v.user, v.id, ...frei[1]!)).toMatchObject({
      ok: false,
      error: "placed",
      row: { x, y },
    });
    expect((await sitzeDerKarte("europe")).map((r) => [r.seed_id, r.x, r.y])).toEqual([
      [v.id, x, y],
    ]);
    // danach sperrt die Burg ihre Kacheln für einen Gemeindebau
    expect(await certifyCivicPlace(v.id, "europe", v.user, "spital", x, y)).toEqual({
      ok: false,
      error: "taken",
    });
  }, 120_000);

  it("S  ohne Ritterschlag, ohne beendete Geschichte, fremdes oder unbekanntes Dorf: abgelehnt ohne Zeile", async () => {
    const vor = await reihen();
    const a = await village({ knight: false });
    const b = await village({ done: false });
    const c = await village();
    const platz = (v: V) => [v.x + 20, v.y] as const;
    expect((await rpc(a, ...platz(a))).code).toBe("denied");
    expect((await rpc(b, ...platz(b))).code).toBe("denied");
    expect((await rpc(c, ...platz(c), { user: a.user })).code).toBe("denied");
    expect((await rpc({ ...c, id: randomUUID() }, ...platz(c))).code).toBe("denied");
    expect(await buildSitz(b.user, b.id, ...platz(b))).toEqual({ ok: false, error: "denied" });
    // auch wer die Unterschrift kennt, kommt an den festen Grenzen nicht vorbei
    expect((await rpc(c, c.x + 30, c.y)).code).toBe("far");
    expect((await rpc(c, c.x - 29, c.y)).code).toBe("far"); // die hintere Kachel liegt zu weit
    expect((await rpc(c, c.x + 10, c.y)).code).toBe("plan");
    expect((await rpc(c, c.x + 11, c.y)).code).toBe("plan"); // die hintere Kachel liegt zu nah
    expect(await reihen()).toBe(vor);
  });

  it("R  alle lesen, niemand schreibt direkt, kein Spieler ruft die Funktion auf", async () => {
    const v = await village();
    expect((await rpc(v, v.x + 20, v.y)).code).toBe("ok");
    const alsText = (role: string, s: string) =>
      err(
        sql.begin(async (tx) => {
          await tx.unsafe(`set local role ${role}`);
          await tx`select set_config('test.uid', ${v.user}, true)`;
          await tx.unsafe(s);
        }),
      );
    for (const role of ["anon", "authenticated", "service_role"]) {
      expect(await alsText(role, "select * from public.ritter_sitze")).toBe("ok");
      for (const s of [
        "update public.ritter_sitze set x = 3",
        "delete from public.ritter_sitze",
        "truncate public.ritter_sitze",
        "insert into public.ritter_sitze select * from public.ritter_sitze",
      ])
        expect(await alsText(role, s), `${role}: ${s}`).toMatch(/permission denied/);
    }
    for (const role of ["anon", "authenticated"])
      expect(
        await alsText(
          role,
          `select public.sitz_bauen('${v.user}', '${v.id}', 700, 700, '', now())`,
        ),
      ).toMatch(/permission denied/);
  });

  it("K  gleichzeitig: ein Dorf baut einmal, zwei Burgen überdecken sich nie, auf zwei Karten stört nichts", async () => {
    const v = await village();
    const r = await Promise.all(Array.from({ length: 10 }, (_, i) => rpc(v, v.x + 15 + i, v.y)));
    expect(r.filter((x) => x.code === "ok")).toHaveLength(1);
    expect(r.filter((x) => x.code === "placed")).toHaveLength(9);
    // vier Dörfer um dieselbe Mitte
    const vs: V[] = [];
    for (const [i, j] of [
      [-18, -18],
      [18, -18],
      [-18, 18],
      [18, 18],
    ] as const)
      vs.push(await village({ x: 500 + i, y: 600 + j }));
    const e = await Promise.all(vs.map((w, i) => rpc(w, 500 + (i % 3), 600 + (i % 2))));
    expect(e.filter((x) => x.code === "ok")).toHaveLength(1);
    expect(e.filter((x) => x.code === "taken")).toHaveLength(3);
    const fern = await village({ realm: "us-west", x: 480, y: 580 });
    expect((await rpc(fern, 500, 600)).code).toBe("ok");
  });

  it("K  eine Kachel eines Gemeindebaus oder einer Pflanzung ist belegt; auf einer anderen Karte stört sie nicht", async () => {
    const [a, b] = [await village(), await village()];
    const fern = await village({ realm: "us-west" });
    const [x, y] = [b.x + 20, b.y + 5];
    await fixture(
      (tx) =>
        tx`insert into public.civic_sites (seed_id, chain, realm, x, y) values (${a.id}, 'spital', 'asia', ${x}, ${y})`,
    );
    for (const [i, j] of [
      [0, 0],
      [1, 1],
      [1, 0],
      [0, 1],
    ] as const)
      expect((await rpc(b, x + i, y + j)).code).toBe("taken");
    await fixture(
      (tx) =>
        tx`insert into public.plantings (seed_id, kind, x, y) values (${a.id}, 'tree', ${x - 2}, ${y - 2})`,
    );
    expect((await rpc(b, x - 1, y - 1)).code).toBe("taken");
    await fixture(
      (tx) =>
        tx`insert into public.plantings (seed_id, kind, x, y) values (${fern.id}, 'tree', ${x - 4}, ${y})`,
    );
    expect((await rpc(b, x - 4, y)).code).toBe("ok");
  });

  it("G  sitz_belegt nennt genau die vier Kacheln des Spiels, nur auf der eigenen Karte; die 2×2-Liste ist FOOT2", async () => {
    const v = await village();
    const [x, y] = [v.x + 20, v.y + 3];
    expect((await rpc(v, x, y)).code).toBe("ok");
    const r =
      await sql`select a, b from generate_series(${x - 5}::int, ${x + 5}::int) a, generate_series(${y - 5}::int, ${y + 5}::int) b where public.sitz_belegt('asia', a, b)`;
    const soll = sitzTiles(x, y).map(([a, b]) => `${a},${b}`);
    expect(r.map((q) => `${q["a"]},${q["b"]}`).sort()).toEqual([...soll].sort());
    expect((await sql`select public.sitz_belegt('asia-2', ${x}, ${y}) b`)[0]!["b"]).toBe(false);
    const gross = Object.keys(SPECIAL_KIND).filter((k) => FOOT2.has(SPECIAL_KIND[k]!));
    const inSql = /IN \(('beginen'[^)]*)\)/.exec(migration(TAG))![1]!;
    expect(inSql.replace(/'/g, "").split(", ").sort()).toEqual(gross.sort());
  });

  it("G  gefälschte Anfragen: Spieler und Dienstrolle, Kauf, Umsetzung, Pflanzung, UPDATE und UPSERT scheitern an allen vier Kacheln; daneben geht alles", async () => {
    const v = await village();
    const [x, y] = [v.x + 15, v.y + 3];
    const id = randomUUID();
    await fixture(async (tx) => {
      await tx`insert into public.purchases (id, seed_id, user_id, item, cost, x, y, created_at) values (${id}, ${v.id}, ${v.user}, 'herbs', 90, ${v.x + 3}, ${v.y}, now() - interval '30 days')`;
      await tx`insert into public.plantings (id, seed_id, kind, x, y) values (${id}, ${v.id}, 'tree', ${v.x + 4}, ${v.y})`;
    });
    // mit allen echten Wächtern: Preis, Kasse, Reichweite, Zeilenschutz
    const wege = (a: number, b: number) =>
      [
        (tx) =>
          tx`insert into public.purchases (seed_id, user_id, item, x, y) values (${v.id}, ${v.user}, 'hunter', ${a}, ${b})`,
        (tx) =>
          tx`insert into public.building_moves (seed_id, user_id, item, x, y) values (${v.id}, ${v.user}, 'herbs', ${a}, ${b})`,
        (tx) =>
          tx`insert into public.plantings (seed_id, kind, x, y) values (${v.id}, 'tree', ${a}, ${b})`,
      ] as ((tx: postgres.TransactionSql) => PromiseLike<unknown>)[];
    const alle = async (a: number, b: number) => {
      const out: string[] = [];
      for (const role of ["authenticated", "service_role"])
        for (const w of wege(a, b)) out.push(await als(role, v.user, w));
      return out;
    };
    const frei = Array(6).fill("ok");
    // ohne Burg gehen dieselben Anfragen durch: Allein der neue Wächter hält sie auf
    expect(await alle(x, y)).toEqual(frei);
    expect((await rpc(v, x, y)).code).toBe("ok");
    for (const [a, b] of sitzTiles(x, y))
      expect(await alle(a, b), `${a},${b}`).toEqual(Array(6).fill("seat reserved"));
    for (const [a, b] of [
      [x + 1, y],
      [x, y + 1],
      [x - 2, y - 1],
      [x - 1, y - 2],
    ] as const)
      expect(await alle(a, b), `${a},${b}`).toEqual(frei);

    const server = (f: (tx: postgres.TransactionSql) => PromiseLike<unknown>) =>
      als("service_role", "", f);
    expect(
      await server((tx) => tx`update public.plantings set x = ${x}, y = ${y} where id = ${id}`),
    ).toBe("seat reserved");
    expect(
      await server(
        (tx) =>
          tx`insert into public.plantings (id, seed_id, kind, x, y) values (${id}, ${v.id}, 'tree', 1, 1) on conflict (id) do update set x = ${x}, y = ${y}`,
      ),
    ).toBe("seat reserved");
    expect(
      await server((tx) => tx`update public.purchases set x = ${x}, y = ${y} where id = ${id}`),
    ).toBe("seat reserved");
    for (const role of ["authenticated", "service_role"])
      expect(
        await als(
          role,
          v.user,
          (
            tx,
          ) => tx`insert into public.purchases (id, seed_id, user_id, item, cost, x, y) values (${id}, ${v.id}, ${v.user}, 'hunter', 90, ${v.x + 3}, ${v.y})
            on conflict (id) do update set x = ${x}, y = ${y}`,
        ),
        role,
      ).not.toBe("ok");
    // eine Momentaufnahme von vor dem Bau kann den Wächter nicht umgehen
    expect(
      await err(
        sql.begin(
          "isolation level repeatable read",
          (tx) =>
            tx`insert into public.plantings (seed_id, kind, x, y) values (${v.id}, 'tree', ${x}, ${y})`,
        ),
      ),
    ).toBe("seat check needs read committed");
  }, 60_000);

  it("G  ein 2×2-Bau berührt die Burg auch mit keiner hinteren Kachel; ein Kauf ohne Platz bleibt möglich", async () => {
    const v = await village();
    const [x, y] = [v.x + 15, v.y + 3];
    expect((await rpc(v, x, y)).code).toBe("ok");
    const versuch = async (t: string, item: string, a: number | null, b: number | null) => {
      let out = "";
      await sql
        .begin(async (tx) => {
          await tx.unsafe(
            `alter table public.${t} disable trigger user; alter table public.${t} enable trigger sitz_guard`,
          );
          out = await err(
            tx`insert into ${tx(`public.${t}`)} (seed_id, user_id, item, cost, x, y) values (${v.id}, ${v.user}, ${item}, 1, ${a}, ${b})`,
          );
          throw new Error("zurück");
        })
        .catch(() => {});
      return out;
    };
    for (const t of ["purchases", "building_moves"])
      for (const item of ["beginen", "cathedral1", "orangery1", "university1"]) {
        for (let j = -2; j <= 2; j++)
          for (let i = -2; i <= 2; i++)
            expect(await versuch(t, item, x + i, y + j), `${t} ${item} ${i},${j}`).toBe(
              Math.abs(i) < 2 && Math.abs(j) < 2 ? "seat reserved" : "ok",
            );
      }
    expect(await versuch("purchases", "herbs", null, null)).toBe("ok");
  }, 60_000);

  it("G  Steingrube ohne Platz: Der direkte Kauf geht durch, der errechnete Standort liegt nie auf einer Burg, eigener oder fremder", async () => {
    const grube = (s: Seed) => {
      const k = [...specialSites(s)].find(([, q]) => q.kind === "quarry")?.[0];
      return k === undefined ? null : ([k % MAP, Math.floor(k / MAP)] as const);
    };
    const welt = async (moves: boolean) => {
      const input = await loadEconomyInput("us-west", { moves });
      return { input, seeds: inRealm("us-west", () => economyWorldAt(input, Date.now() + 1000)) };
    };
    /** Kauf wie aus einem veränderten Client: Tabelle direkt, ohne Kacheln, mit allen echten Wächtern und als diese Rolle. */
    const kauf = (v: V, role: string, x: number | null = null, y: number | null = null) =>
      err(
        sql.begin(async (tx) => {
          await tx.unsafe(`set local role ${role}`);
          await tx`select set_config('test.uid', ${v.user}, true), set_config('test.role', ${role}, true)`;
          await tx`insert into public.purchases (seed_id, user_id, item, x, y) values (${v.id}, ${v.user}, 'steingrube', ${x}, ${y})`;
        }),
      );
    const raster = n; // eigene Dorfplätze: das Raster der übrigen Tests bleibt
    // eigene Burg, dann die eines anderen Dorfs; gebucht über die Datenbankfunktion, die Burg soll genau über dem Platz stehen
    for (const fremd of [false, true]) {
      const v = await village({ x: fremd ? 482 : 782, y: 454, realm: "us-west" });
      const vor = await welt(true);
      if (!fremd) expect(vor.input.sitze).toBeUndefined(); // niemand sucht: Der Server liest die Burgen gar nicht erst
      const q = inRealm("us-west", () => {
        const s = vor.seeds.find((w) => w.id === v.id)!;
        return grube({ ...s, bought: [{ item: "steingrube", at: Date.now() }] })!;
      });
      const [dx, dy] = [Math.sign(q[0] - v.x) || 1, Math.sign(q[1] - v.y) || 1];
      const herr = fremd
        ? await village({ x: q[0] + 18 * dx, y: q[1] + 18 * dy, realm: "us-west" })
        : v;
      let burg: readonly [number, number] | null = null;
      for (const [i, j] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const) {
        const platz = [q[0] + i, q[1] + j] as const;
        const ok = (await rpc(herr, ...platz)).code === "ok";
        if (ok) burg = platz;
        if (ok) break;
      }
      expect(burg, "eine Burg genau über dem errechneten Platz").not.toBeNull();
      // mit Platzangabe hält der Wächter jede der vier Kacheln, für jede Rolle
      for (const [a, b] of sitzTiles(...burg!))
        for (const role of ["authenticated", "service_role"])
          expect(await kauf(v, role, a, b), `${role} ${a},${b}`).toBe("seat reserved");
      expect(await kauf(v, fremd ? "service_role" : "authenticated")).toBe("ok");
      const [zeile] =
        await sql`select x, y, cost from public.purchases where seed_id = ${v.id} and item = 'steingrube'`;
      expect(zeile).toEqual({ x: null, y: null, cost: 150 });
      let steht: readonly [number, number] = q;
      for (const moves of [false, true]) {
        const nach = await welt(moves);
        expect(nach.input.sitze!.some((r) => r.seed_id === herr.id)).toBe(true);
        steht = inRealm("us-west", () => {
          const s = nach.seeds.find((w) => w.id === v.id)!;
          const { burgen: _weg, ...blind } = s;
          expect(grube(blind)).toEqual(q); // ohne die Korrektur läge sie genau unter der Burg
          return grube(s)!;
        });
        expect(sitzTiles(...burg!).map(String)).not.toContain(String(steht));
      }
      // und umgekehrt: Auf die nun stehende Grube baut niemand eine Burg
      const nachbar = await village({ x: v.x - 45 * dx, y: v.y, realm: "us-west" });
      const { seeds } = await welt(true);
      inRealm("us-west", () => {
        const h = {
          ...seeds.find((w) => w.id === nachbar.id)!,
          x: steht[0] + 15 * dx,
          y: steht[1],
        };
        expect(canPlaceSitz(...steht, h, seeds, Date.now(), [], [])).not.toBeNull();
      });
    }
    n = raster;
  }, 180_000);

  it("G  Gemeindebau: ein vor der Burg ausgestelltes Zertifikat lässt sich auf ihren Kacheln nicht mehr einlösen", async () => {
    const v = await village();
    const [x, y] = [v.x + 15, v.y + 3];
    await fixture(
      (tx) =>
        tx`insert into public.civic_place_certs (seed_id, chain, user_id, realm, x, y, issued_at) values (${v.id}, 'spital', ${v.user}, 'asia', ${x - 1}, ${y}, now())`,
    );
    const einloesen = () =>
      als(
        "service_role",
        v.user,
        (tx) => tx`select public.civic_place_redeem(${v.id}::uuid, 'spital')`,
      );
    expect(await einloesen()).toBe("ok");
    expect((await rpc(v, x, y)).code).toBe("ok");
    expect(await einloesen()).toBe("seat reserved");
  });

  it("A  jede Änderung zwischen Prüfung und Buchung ergibt stale, ebenso eine alte oder künftige Prüfung; nichts wird gebucht", async () => {
    const v = await village();
    const nb = await village();
    const [x, y] = [v.x + 20, v.y];
    const vor = await reihen();
    const aenderungen: ((tx: postgres.TransactionSql) => Promise<unknown>)[] = [
      (tx) =>
        tx`insert into public.purchases (seed_id, user_id, item, cost, x, y) values (${nb.id}, ${nb.user}, 'hunter', 1, ${nb.x + 3}, ${nb.y})`,
      (tx) =>
        tx`insert into public.building_moves (seed_id, user_id, item, cost, x, y) values (${v.id}, ${v.user}, 'herbs', 1, ${x}, ${y})`,
      (tx) =>
        tx`insert into public.first_roads (seed_id, user_id, target_id) values (${v.id}, ${v.user}, ${nb.id})`,
      (tx) =>
        tx`insert into public.civic_sites (seed_id, chain, realm, x, y) values (${nb.id}, 'waage', 'asia', ${nb.x + 5}, ${nb.y})`,
      (tx) =>
        tx`insert into public.seeds (id, name, owner, x, y, hue, realm, user_id) values (${randomUUID()}, 'Neu', 'N', ${v.x + 3}, ${v.y + 45}, 1, 'asia', ${randomUUID()})`,
    ];
    for (const [i, f] of aenderungen.entries()) {
      const alt = await sig("asia", x, y);
      await fixture(f);
      expect((await rpc(v, x, y, { sig: alt })).code, `Änderung ${i}`).toBe("stale");
    }
    expect((await rpc(v, x, y, { at: new Date(Date.now() - 61_000) })).code).toBe("stale");
    expect((await rpc(v, x, y, { at: new Date(Date.now() + 60_000) })).code).toBe("stale");
    expect(await reihen()).toBe(vor);
  });

  it("A  laufende Schreiber: Die Burg wartet auf Kauf und Pflanzung und sieht sie; Kauf und Pflanzung warten auf die Burg und scheitern", async () => {
    for (const art of ["kauf", "baum"] as const) {
      const v = await village();
      const [x, y] = [v.x + 15, v.y + 3];
      const schreib = (tx: postgres.TransactionSql | postgres.ReservedSql) =>
        art === "kauf"
          ? tx`insert into public.purchases (seed_id, user_id, item, x, y) values (${v.id}, ${v.user}, 'hunter', ${x}, ${y})`
          : tx`insert into public.plantings (seed_id, kind, x, y) values (${v.id}, 'tree', ${x}, ${y})`;
      const s = await sig("asia", x, y);
      // 1) der Schreiber war zuerst da
      const a = await sql.reserve();
      await a`begin`;
      await schreib(a);
      const burg = rpc(v, x, y, { sig: s });
      await wartet();
      await a`commit`;
      a.release();
      expect((await burg).code, art).toBe(art === "kauf" ? "stale" : "taken");
      // 2) die Burg war zuerst da
      const w = await village();
      const [p, q] = [w.x + 15, w.y + 3];
      const s2 = await sig("asia", p, q);
      const b = await sql.reserve();
      await b`begin`;
      const [r] =
        await b`select public.sitz_bauen(${w.user}::uuid, ${w.id}::uuid, ${p}, ${q}, ${s2}, clock_timestamp()) as r`;
      expect((r!["r"] as Antwort).code).toBe("ok");
      const spaeter = err(
        art === "kauf"
          ? sql`insert into public.purchases (seed_id, user_id, item, x, y) values (${w.id}, ${w.user}, 'hunter', ${p - 1}, ${q})`
          : sql`insert into public.plantings (seed_id, kind, x, y) values (${w.id}, 'tree', ${p - 1}, ${q})`,
      );
      await wartet();
      await b`commit`;
      b.release();
      expect(await spaeter, art).toBe("seat reserved");
    }
  }, 60_000);

  it("A  viele gleichzeitig: Käufe, Pflanzungen und Burgen auf denselben Kacheln, nie steht beides", async () => {
    for (let runde = 0; runde < 6; runde++) {
      const v = await village();
      const [x, y] = [v.x + 15, v.y + 3];
      const s = await sig("asia", x, y);
      const r = await Promise.all([
        rpc(v, x, y, { sig: s }).then((a) => a.code),
        ...sitzTiles(x, y).map(([a, b]) =>
          err(
            sql`insert into public.plantings (seed_id, kind, x, y) values (${v.id}, 'tree', ${a}, ${b})`,
          ),
        ),
        err(
          sql`insert into public.purchases (seed_id, user_id, item, x, y) values (${v.id}, ${v.user}, 'hunter', ${x}, ${y})`,
        ),
      ]);
      const burg = r[0] === "ok";
      if (burg) expect(r.slice(1)).toEqual(Array(5).fill("seat reserved"));
      else expect(["stale", "taken"]).toContain(r[0]);
      const [z] =
        await sql`select (select count(*)::int from public.ritter_sitze where seed_id = ${v.id}) b,
        (select count(*)::int from public.plantings where seed_id = ${v.id}) + (select count(*)::int from public.purchases where seed_id = ${v.id} and x is not null) f`;
      expect(z!["b"] === 0 || z!["f"] === 0).toBe(true);
    }
  }, 60_000);

  it("A  echter Serverweg: Ändert sich die Welt nach der Prüfung, liest er neu; ändert sie sich immer, baut er nicht", async () => {
    const v = await village({ x: 525, y: 702, realm: "us-east" });
    const input = await loadEconomyInput("us-east", { moves: true });
    const platz = inRealm("us-east", () => {
      const seeds = economyWorldAt(input, Date.now());
      const s = seeds.find((q) => q.id === v.id)!;
      for (let b = v.y - 29; b <= v.y + 29; b++)
        for (let a = v.x - 29; a <= v.x + 29; a++)
          if (canPlaceSitz(a, b, s, seeds, Date.now(), [], []) === null) return [a, b] as const;
      return null;
    })!;
    let buchungen = 0;
    const stoeren = (bis: number) => {
      buchungen = 0;
      pg.before = async (op) => {
        if (op.name !== "sitz_bauen" || ++buchungen > bis) return;
        await fixture(
          (tx) =>
            tx`insert into public.blessings (seed_id, user_id, kind) values (${v.id}, ${v.user}, 'bell')`,
        );
      };
    };
    try {
      stoeren(99);
      expect(await err(buildSitz(v.user, v.id, ...platz))).toMatch(/kept changing/);
      expect(buchungen).toBe(4);
      expect(await sql`select 1 from public.ritter_sitze where seed_id = ${v.id}`).toHaveLength(0);
      stoeren(1);
      expect(await buildSitz(v.user, v.id, ...platz)).toMatchObject({ ok: true });
      expect(buchungen).toBe(2);
    } finally {
      pg.before = null;
    }
  }, 120_000);

  it("K  Bauen bewegt sonst nichts; mit dem Dorf verschwindet der Sitz", async () => {
    const v = await village();
    const andere = async () =>
      JSON.stringify(
        await sql`select (select count(*) from public.purchases) p, (select count(*) from public.resource_ledger) l, (select count(*) from public.tax_receipts) t,
          (select count(*) from public.encounters) e, (select to_jsonb(s) from public.seeds s where id = ${v.id}) s, (select to_jsonb(q) from public.story_state q where seed_id = ${v.id}) q,
          public.village_balance(${v.id}) b`,
      );
    const vor = await andere();
    expect((await rpc(v, v.x + 20, v.y)).code).toBe("ok");
    expect(await andere()).toBe(vor);
    await sql.begin(async (tx) => {
      await tx`select set_config('test.uid', ${v.user}, true)`;
      await tx`select public.abandon_village(${v.id}::uuid)`;
    });
    expect(await sql`select 1 from public.ritter_sitze where seed_id = ${v.id}`).toHaveLength(0);
  });
});
