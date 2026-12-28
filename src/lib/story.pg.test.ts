// Migration 0230 (story_state, story_apply) against a throw-away PostgreSQL with the complete schema.
// BUILD_MAIL_TEST_PG=postgres://… ; own databases. Never point this at a shared or production database.
//
//   F   form of the migration, second run, foreign objects
//   S   the whole knight story through the real server code (storyService + databaseStore), compared step by step with
//       the in-memory store of the unit tests: same rules, same result
//   R   rights: nobody writes directly or calls story_apply; only the owner of a knighted village reads his own row
//   K   real concurrency: same action twice, two actions at once, two first starts, a village given up meanwhile
//   T   the day of the map (realm_day_start) on two maps
//   V   versions: old tab, old row (carried over in the same transaction), newer row
//   L   limits and broken calls leave no trace; giving up the village or the account removes the row
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { memoryStore } from "@/game/story/memory-store";
import { RITTER } from "@/game/story/regeln/ritter";
import { rowOf } from "@/game/story/row";
import { anyRule, permitted, resolve, type AnyRule } from "@/game/story/rules";
import { storyService } from "@/game/story/service";
import type { StoryRow } from "@/game/story/store";
import { buildFullSchema, dropDatabase, migration } from "./full-schema.testkit";
import { databaseStore } from "./story.server";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: story DB tests must run");
const d = BASE ? describe : describe.skip;
const TAG = "0230_story_state";
const R = anyRule(RITTER);
type Sql = postgres.Sql;
const err = (p: PromiseLike<unknown>) =>
  Promise.resolve(p).then(
    () => "ok",
    (e: Error) => e.message,
  );

describe("0230: form", () => {
  it("is one DO statement that touches no existing object", () => {
    const bare = migration(TAG).replace(/--.*$/gm, "").trim();
    expect(bare.startsWith("DO $samenland_0230_story$")).toBe(true);
    expect(bare.endsWith("END\n$samenland_0230_story$;")).toBe(true);
    expect(migration(TAG)).not.toMatch(/statement-breakpoint|\bCOMMIT\b|\bROLLBACK\b|CONCURRENTLY/);
    expect(bare).not.toMatch(
      /ALTER TABLE public\.(?!story_state)|DROP |CREATE OR REPLACE|PUBLICATION/,
    );
  });
});

d("0230 story_state (vollständiges Schema, echtes PostgreSQL)", () => {
  const DB = `story_${process.pid}_${Date.now()}`;
  let sql: Sql;
  let n = 0;
  type V = { id: string; user: string };
  const village = async (o: { realm?: string; knight?: boolean } = {}): Promise<V> => {
    const v = { id: randomUUID(), user: randomUUID() };
    n++;
    await sql`insert into auth.users (id) values (${v.user})`;
    await sql`alter table public.seeds disable trigger user`;
    await sql`insert into public.seeds (id, name, owner, x, y, hue, realm, user_id, created_at)
      values (${v.id}, ${`S${n}`}, 'O', ${100 + n * 7}, 200, 1, ${o.realm ?? "europe"}, ${v.user}, now() - interval '90 days')`;
    await sql`alter table public.seeds enable trigger user`;
    if (o.knight !== false) await sql`insert into public.knighthoods (seed_id) values (${v.id})`;
    return v;
  };
  /** One request of the real server code: story_apply as service_role, each call its own transaction and connection. */
  const dienst = (rules: AnyRule[] = [R]) =>
    storyService(
      rules,
      databaseStore(async (_f, a) => {
        try {
          const [r] = await sql.begin(async (tx) => {
            await tx`set local role service_role`;
            return tx`select public.story_apply(_user => ${a["_user"] as string}, _seed => ${a["_seed"] as string}, _story => ${a["_story"] as string},
              _access => ${a["_access"] as string}, _pace => ${a["_pace"] as string}, _first => ${a["_first"] as string}, _version => ${a["_version"] as number},
              _rev => ${a["_rev"] as number}, _action => ${a["_action"] as string}, _t => ${sql.json(a["_t"] as never)}, _basis => ${a["_basis"] ? sql.json(a["_basis"] as never) : null}) as r`;
          });
          return { data: r!["r"], error: null };
        } catch (e) {
          return { data: null, error: { message: (e as Error).message } };
        }
      }),
    );
  const row = async (v: V): Promise<StoryRow | null> => {
    const [z] =
      await sql`select to_jsonb(s) as z from public.story_state s where seed_id = ${v.id}`;
    return z ? rowOf(z["z"]) : null;
  };
  const q = (
    v: V,
    action: string,
    outcome: string,
    rev: number,
    actionId: string = randomUUID(),
    version = 1,
  ) => ({
    village: v.id,
    story: "ritter",
    version,
    action,
    outcome,
    actionId,
    rev,
  });
  const gestern = (v: V) =>
    sql`update public.story_state set task_started_at = task_started_at - interval '2 days' where seed_id = ${v.id}`;
  /** Every action and outcome the rules allow right now. */
  const moeglich = (r: StoryRow | null, rule = R) => {
    const step = r?.step ?? rule.first;
    return Object.entries(rule.steps[step]?.actions ?? {}).flatMap(([a, x]) =>
      Object.keys(x.outcomes).flatMap((o) =>
        permitted(resolve(rule, a, o)!, r?.facts ?? {}) ? [[a, o] as const] : [],
      ),
    );
  };
  const bis = async (v: V, step: string) => {
    const s = dienst();
    for (let r = await row(v); (r?.step ?? R.first) !== step; r = await row(v)) {
      const [a, o] = moeglich(r)[0]!;
      const e = await s.act(v.user, q(v, a, o, r?.rev ?? 0));
      if (e.code !== "ok") throw new Error(`${a}/${o}: ${e.code}`);
      await gestern(v);
    }
  };

  beforeAll(async () => {
    sql = postgres(await buildFullSchema(BASE!, DB), { max: 12, onnotice: () => {} });
  }, 180_000);
  afterAll(async () => {
    await sql?.end();
    if (BASE) await dropDatabase(BASE, DB);
  });

  it("S  the whole story, three ways through: every answer equals the in-memory store, wait on every new task", async () => {
    for (const wahl of [0, 1, 2]) {
      const v = await village();
      const uhr = { t: Date.UTC(2027, 0, 1) };
      const echt = dienst();
      const probe = storyService(
        [R],
        memoryStore({
          clock: { now: () => uhr.t, dayStart: () => Math.floor(uhr.t / 864e5) * 864e5 },
          villages: { [v.id]: v.user },
          knights: [v.id],
        }),
      );
      let tage = 0;
      for (let r: StoryRow | null = null; !r?.done;) {
        const m = moeglich(r);
        const [a, o] = m[Math.min(wahl, m.length - 1)]!;
        const anfrage = q(v, a, o, r?.rev ?? 0);
        if (r && R.steps[r.step]!.actions[a]!.startsTask) {
          const w = [await echt.act(v.user, anfrage), await probe.act(v.user, anfrage)];
          expect(
            w.map((x) => x.code),
            a,
          ).toEqual(["wait", "wait"]);
          expect(await row(v)).toEqual(r);
          await gestern(v);
          uhr.t += 2 * 864e5;
          tage++;
        }
        const [x, y] = [await echt.act(v.user, anfrage), await probe.act(v.user, anfrage)];
        const kern = (z: StoryRow | null) =>
          z && { ...z, taskStartedAt: null, events: z.events.map((e) => e.key) };
        expect(x.code, `${a}/${o}`).toBe("ok");
        expect(kern(x.row), `${a}/${o}`).toEqual(kern(y.row));
        r = x.row;
      }
      expect(tage).toBe(23);
      const ende = (await row(v))!;
      expect(ende).toMatchObject({ step: "end", done: true, rev: 74 });
      expect(ende.events).toHaveLength(7);
      const [g] =
        await sql`select octet_length(facts::text) as f, cardinality(applied_actions) as a from public.story_state where seed_id = ${v.id}`;
      expect(Number(g!["f"])).toBeLessThan(2048);
      expect(g!["a"]).toBe(8);
      // finished is finished
      expect((await echt.act(v.user, q(v, "r24_brief", "done", 74))).code).toBe("stale");
      expect(await row(v)).toEqual(ende);
    }
  }, 120_000);

  it("S  nothing else in the database moves while the story is played", async () => {
    const v = await village();
    const andere = async () =>
      JSON.stringify(
        await sql`select (select count(*) from public.purchases) p, (select count(*) from public.princely_tasks) t, (select count(*) from public.knighthoods) k,
        (select count(*) from public.encounters) e, (select count(*) from public.quest_claims) c, (select to_jsonb(s) from public.seeds s where id = ${v.id}) s`,
      );
    const vor = await andere();
    await bis(v, "r06_start");
    expect(await andere()).toBe(vor);
  });

  describe("R  rights", () => {
    const als = <T>(role: string, uid: string, f: (tx: postgres.TransactionSql) => Promise<T>) =>
      sql.begin(async (tx) => {
        await tx.unsafe(`set local role ${role}`);
        await tx`select set_config('test.uid', ${uid}, true)`;
        return f(tx);
      });
    it("only the owner of a knighted village reads, only his own row", async () => {
      const [a, b] = [await village(), await village()];
      for (const v of [a, b]) await dienst().act(v.user, q(v, "r01_annahme", "done", 0));
      const lies = (role: string, uid: string) =>
        als(
          role,
          uid,
          (tx) => tx`select seed_id from public.story_state where seed_id in (${a.id}, ${b.id})`,
        );
      expect((await lies("authenticated", a.user)).map((x) => x["seed_id"])).toEqual([a.id]);
      expect(await lies("authenticated", randomUUID())).toHaveLength(0);
      expect(await err(lies("anon", ""))).toMatch(/permission denied/);
      await sql`delete from public.knighthoods where seed_id = ${a.id}`;
      expect(await lies("authenticated", a.user)).toHaveLength(0);
      expect(await dienst().act(a.user, q(a, "r01_audienz", "recht", 1))).toEqual({
        code: "denied",
        row: null,
      });
    });
    it("no role writes the table directly, and no player calls story_apply", async () => {
      const v = await village();
      await dienst().act(v.user, q(v, "r01_annahme", "done", 0));
      const vor = await row(v);
      for (const role of ["anon", "authenticated", "service_role"])
        for (const s of [
          `update public.story_state set step = 'end', done_at = now()`,
          `delete from public.story_state`,
          `truncate public.story_state`,
          `insert into public.story_state select * from public.story_state`,
        ])
          expect(await err(als(role, v.user, (tx) => tx.unsafe(s))), `${role}: ${s}`).toMatch(
            /permission denied/,
          );
      for (const role of ["anon", "authenticated"])
        expect(
          await err(
            als(
              role,
              v.user,
              (tx) =>
                tx`select public.story_apply(${v.user}::uuid, ${v.id}::uuid, 'ritter', 'owner', 'none', 'r01_start', 1, 1, ${randomUUID()}::uuid, '{"step":"r01_hof","next":"end"}'::jsonb)`,
            ),
          ),
        ).toMatch(/permission denied/);
      expect(await row(v)).toEqual(vor);
      const [p] =
        await sql`select count(*)::int as n from pg_publication_tables where tablename = 'story_state'`;
      expect(p!["n"]).toBe(0);
    });
    it("stranger, village without accolade, unknown village: denied, without a row and without a trace", async () => {
      const [a, b, c] = [await village(), await village(), await village({ knight: false })];
      const nichts = { code: "denied", row: null };
      expect(await dienst().act(b.user, q(a, "r01_annahme", "done", 0))).toEqual(nichts);
      expect(await dienst().act(c.user, q(c, "r01_annahme", "done", 0))).toEqual(nichts);
      expect(
        await dienst().act(a.user, q({ id: randomUUID(), user: a.user }, "r01_annahme", "done", 0)),
      ).toEqual(nichts);
      expect([await row(a), await row(c)]).toEqual([null, null]);
    });
  });

  describe("K  real concurrency", () => {
    it("ten parallel requests: one id books once, different ids book once, also at the very first start", async () => {
      for (const step of ["r01_start", "r06_abelke"]) {
        const [a, o] = step === "r01_start" ? ["r01_annahme", "done"] : ["r06_abelke", "done"];
        for (const gleich of [true, false]) {
          const v = await village();
          if (step !== "r01_start") await bis(v, step);
          const rev = (await row(v))?.rev ?? 0;
          const id = randomUUID();
          const r = await Promise.all(
            Array.from({ length: 10 }, () =>
              dienst().act(v.user, q(v, a!, o!, rev, gleich ? id : randomUUID())),
            ),
          );
          const zahl = (c: string) => r.filter((x) => x.code === c).length;
          expect([zahl("ok"), zahl(gleich ? "already" : "stale")]).toEqual([1, 9]);
          expect((await row(v))!.rev).toBe(rev + 1);
        }
      }
    });
    it("two decisions at once: exactly one is stored; an item is consumed once", async () => {
      const v = await village();
      await bis(v, "r05_nagel");
      const rev = (await row(v))!.rev;
      const nagel = await Promise.all(
        [1, 2, 3].map(() => dienst().act(v.user, q(v, "r05_vorlegen", "done", rev))),
      );
      expect(nagel.map((x) => x.code).sort()).toEqual(["ok", "stale", "stale"]);
      const urteil = await Promise.all(
        ["busse", "zeuge"].map((o) => dienst().act(v.user, q(v, "r05_urteilen", o, rev + 1))),
      );
      expect(urteil.map((x) => x.code).sort()).toEqual(["ok", "stale"]);
      expect((await row(v))!.facts["kraemer"]).toBe(urteil[0]!.code === "ok" ? "busse" : "zeuge");
      expect((await row(v))!.facts["radnagel"]).toBeUndefined();
    });
    it("a second request waits for the first transaction instead of reading its unfinished state", async () => {
      const v = await village();
      await dienst().act(v.user, q(v, "r01_annahme", "done", 0));
      let frei = () => {};
      const halten = new Promise<void>((f) => (frei = f));
      let dran = () => {};
      const begonnen = new Promise<void>((f) => (dran = f));
      const erste = sql
        .begin(async (tx) => {
          await tx`select public.story_apply(${v.user}::uuid, ${v.id}::uuid, 'ritter', 'knight', 'none', 'r01_start', 1, 1, ${randomUUID()}::uuid, ${sql.json(resolve(R, "r01_audienz", "recht") as never)})`;
          dran();
          await halten;
          throw new Error("zurück");
        })
        .catch((e: Error) => e.message);
      await begonnen;
      let fertig = false;
      const zweite = dienst()
        .act(v.user, q(v, "r01_audienz", "frieden", 1))
        .then((x) => ((fertig = true), x));
      await new Promise((f) => setTimeout(f, 300));
      expect(fertig).toBe(false);
      frei();
      expect(await erste).toBe("zurück");
      expect((await zweite).code).toBe("ok"); // the first one was rolled back and left nothing
      expect((await row(v))!.facts["haltung"]).toBe("frieden");
    });
  });

  it("T  the day of the map decides, on two maps: one microsecond before its start frees the next task", async () => {
    for (const realm of ["us-west", "asia-2"]) {
      const v = await village({ realm });
      await bis(v, "r02_start");
      const setze = (vor: string) =>
        sql`update public.story_state set task_started_at = public.realm_day_start(${v.id}) - ${vor}::interval where seed_id = ${v.id}`;
      const rev = (await row(v))!.rev;
      await setze("0");
      expect((await dienst().act(v.user, q(v, "r02_auftakt", "done", rev))).code).toBe("wait");
      await setze("1 microsecond");
      expect((await dienst().act(v.user, q(v, "r02_auftakt", "done", rev))).code).toBe("ok");
      // the task that was begun today may be finished today
      expect((await dienst().act(v.user, q(v, "r02_kerbholz", "done", rev + 1))).code).toBe("ok");
    }
    const [z] =
      await sql`select count(distinct public.realm_day_start(id))::int as n from public.seeds where realm in ('us-west', 'asia-2')`;
    expect(z!["n"]).toBe(2);
  });

  it("V  versions: old tab, old row carried over together with the action, missing way over, newer row", async () => {
    // Version 2 renames the open step of version 1 and keeps the facts
    const neu = anyRule({
      ...R,
      version: 2,
      steps: Object.fromEntries(
        Object.entries(R.steps).map(([k, s]) => [
          k === "r02_kerbholz" ? "r02_holz" : k,
          k === "r02_start"
            ? {
                ...s,
                actions: {
                  r02_auftakt: {
                    startsTask: true,
                    outcomes: { done: { check: "weak", next: "r02_holz" } },
                  },
                },
              }
            : s,
        ]),
      ),
      upgrades: {
        1: (p: { step: string; facts: object }) => ({
          step: p.step === "r02_kerbholz" ? "r02_holz" : p.step,
          facts: p.facts,
        }),
      },
    });
    const v = await village();
    await bis(v, "r02_kerbholz");
    const vor = (await row(v))!;
    expect((await dienst([neu]).act(v.user, q(v, "r02_kerbholz", "done", vor.rev))).code).toBe(
      "reload",
    ); // old tab, new server
    expect(await row(v)).toEqual(vor);
    const { upgrades: _u, ...ohne } = neu;
    expect(
      (
        await dienst([ohne as AnyRule]).act(
          v.user,
          q(v, "r02_kerbholz", "done", vor.rev, randomUUID(), 2),
        )
      ).code,
    ).toBe("reload");
    const paar = await Promise.all(
      [1, 2].map(() =>
        dienst([neu]).act(v.user, q(v, "r02_kerbholz", "done", vor.rev, randomUUID(), 2)),
      ),
    );
    expect(paar.map((x) => x.code).sort()).toEqual(["ok", "stale"]);
    const nach = (await row(v))!;
    expect(nach).toMatchObject({
      version: 2,
      step: "r02_entscheid",
      rev: vor.rev + 1,
      facts: { ...vor.facts, kerbholz: true },
    });
    // the server was rolled back to version 1: the newer row stays untouched
    expect((await dienst().act(v.user, q(v, "r02_entscheid", "aufschub", nach.rev))).code).toBe(
      "reload",
    );
    expect(await row(v)).toEqual(nach);
  });

  it("L  limits and broken calls end in an error without a trace", async () => {
    const v = await village();
    await dienst().act(v.user, q(v, "r01_annahme", "done", 0));
    const vor = await row(v);
    const ruf = (t: object) =>
      err(
        sql`select public.story_apply(${v.user}::uuid, ${v.id}::uuid, 'ritter', 'knight', 'none', 'r01_start', 1, 1, ${randomUUID()}::uuid, ${sql.json(t as never)})`,
      );
    expect(await ruf({ step: "r01_hof" })).toMatch(/unvollständig/);
    expect(await ruf({ step: "r01_hof", next: "Nicht Erlaubt" })).toMatch(/story_state_step_check/);
    expect(await ruf({ step: "r01_hof", next: "r02_start", set: { x: "y".repeat(9000) } })).toMatch(
      /story_state_facts_check/,
    );
    expect(await row(v)).toEqual(vor);
  });

  it("L  giving up the village and deleting the account remove the row", async () => {
    const [a, b] = [await village(), await village()];
    for (const v of [a, b]) await dienst().act(v.user, q(v, "r01_annahme", "done", 0));
    await sql.begin(async (tx) => {
      await tx`set local role authenticated`;
      await tx`select set_config('test.uid', ${a.user}, true)`;
      await tx`select public.abandon_village(${a.id})`;
    });
    expect(await row(a)).toBeNull();
    // purge_user_data deletes from public.build_mail, a table of the hosted database the journal does not create
    await sql`create table if not exists public.build_mail (user_id uuid)`;
    await sql`select public.purge_user_data(${b.user})`;
    expect(await row(b)).toBeNull();
  });

  it("F  second run changes nothing; a different object with this name stops it", async () => {
    const stand = async () =>
      JSON.stringify(
        await sql`select md5(prosrc) m, proacl::text a from pg_proc where proname = 'story_apply'`,
      );
    const vor = await stand();
    expect(await err(sql.unsafe(migration(TAG)))).toBe("ok");
    expect(await stand()).toBe(vor);
    const r = await err(
      sql.begin(async (tx) => {
        await tx`drop function public.story_apply`;
        await tx`create function public.story_apply(a int) returns int language sql as 'select 1'`;
        await tx.unsafe(migration(TAG));
      }),
    );
    expect(r).toMatch(/unerwartetem Stand/);
    expect(await stand()).toBe(vor);
  });

  it("F  the read-only check of docs/sql/0230 passes on the migrated database and sees a widened right", async () => {
    const file = new globalThis.URL("../../docs/sql/0230/zustand.sql", import.meta.url);
    const u = new globalThis.URL(BASE!);
    u.pathname = `/${DB}`;
    // the script opens its own read-only transaction: it needs a connection of its own
    const eigen = postgres(u.toString(), { max: 1, onnotice: () => {} });
    const zustand = async () => {
      const r = (await eigen.unsafe(readFileSync(file, "utf8"))).flat() as unknown[];
      return (r as { objekt?: string; vorhanden: boolean; passt: boolean }[]).filter(
        (x) => x?.objekt,
      );
    };
    const gut = await zustand();
    expect(gut).toHaveLength(7);
    expect(gut.filter((r) => !r.vorhanden || !r.passt)).toEqual([]);
    await sql`grant insert on public.story_state to authenticated`;
    expect((await zustand()).filter((r) => !r.passt)).toHaveLength(1);
    await sql`revoke insert on public.story_state from authenticated`;
    await eigen.end();
  });
});
