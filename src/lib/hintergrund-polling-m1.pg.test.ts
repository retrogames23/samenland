// M1 (Hintergrund-Polling, docs/hintergrund-polling-m1.md): was es für die Buchungen heißt, dass ein verborgener Tab
// nicht mehr abgleicht — gegen ein Wegwerf-PostgreSQL mit dem VOLLSTÄNDIGEN Schema (full-schema.testkit.ts) und mit dem
// ECHTEN Kassenabgleich des Servers (calculateTreasury über pg-supabase.testkit.ts, Rolle service_role).
//
// Ein Dorf „war fünf Tage weg“: fünf Steuertage und fünf Rohstofftage sind offen. Geprüft wird:
//   T  Truhenmail: Ohne Abgleich wächst der gebuchte Kassenstand nicht, also kommt keine Mail. Nach dem nächsten
//      erfolgreichen Abgleich sieht der nächste Lauf der bestehenden Route den gebuchten Stand und holt die Mail nach.
//   P  Parallele Nachholung: Kassenabgleich (settleTreasury → resource_refresh_try) und Rohstoffabfrage
//      (resource_overview_v2) buchen dieselben offenen Rohstoff- und Gemeindebautage. Die Dorfzeile ist die Sperre:
//      gleich in welcher Reihenfolge und wie viele gleichzeitig — es entsteht derselbe Stand wie bei einem einzelnen
//      Aufruf, kein Tag doppelt, kein Zähler doppelt.
//   G  Gemeindebau: Ein nachgeholter Tag kauft am Kontor nur mit Geld, das damals gebucht in der Truhe lag
//      (civic_cash_from, 0148), und der Abgleich bucht die Rohstofftage VOR den Steuertagen. Ein Dorf mit durchgehend
//      sichtbarem Tab kauft deshalb früher als ein Dorf, das dieselben Tage nachholt. Das ist die von Stephan am
//      10.12.2026 akzeptierte Folge; dieser Test hält sie fest — samt dem, was NICHT passiert: kein Geld geht verloren,
//      das Kontingent bleibt erhalten, und der nächste gebuchte Tag holt den Kauf nach.
//
// Zeit: Die Datenbank liest now(). Die offenen Tage liegen deshalb in der Vergangenheit (das Dorf ist 13 Tage alt, der
// Steuerbeginn liegt am Anfang des Fensters), und der Vergleichslauf „Tab durchgehend sichtbar“ bucht dieselben Tage
// einzeln in zeitlicher Reihenfolge über dieselben Datenbankfunktionen (tax_receipts_book, resource_refresh_at).
// Kein Test hängt an der Tageszeit: Die Steuertage eines Dorfs werden zur Uhrzeit „jetzt − 1 h“ fällig.
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildFullSchema, dropDatabase } from "./full-schema.testkit";
import { CLIENT_PROTOCOL } from "./client-protocol";
import { CHEST_BASE, CHEST_WARN } from "@/game/economy";

const BASE = process.env["BUILD_MAIL_TEST_PG"];
if (!BASE && (process.env["CI"] || process.env["REQUIRE_PG"]))
  throw new Error("BUILD_MAIL_TEST_PG missing: M1 DB tests must run");
const d = BASE ? describe : describe.skip;

type Mail = {
  template: string;
  to: string;
  data: Record<string, unknown>;
  key: string | undefined;
};
const pg = vi.hoisted(() => ({
  sql: null as unknown as import("postgres").Sql,
  before: null as import("./pg-supabase.testkit").PgBefore | null,
  /** daily tax the mocked assessment returns */
  tax: 200,
  /** true while the chest-mail route runs: its own reads and its update use the small builder below */
  route: false,
  mails: [] as Mail[],
  mailFails: false,
}));

// The server's database client: the PostgREST stand-in every trusted-server test uses. The chest-mail route needs a few
// calls the stand-in does not have (neq, like, update, auth.admin); they are added here for its tables only.
vi.mock("@/integrations/supabase/client.server", async () => {
  const base = (await import("./pg-supabase.testkit")).pgSupabase(pg).supabaseAdmin;
  const ident = (s: string) => {
    if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error(`bad identifier ${s}`);
    return s;
  };
  const forRoute = (table: string) => {
    const where: string[] = [],
      params: unknown[] = [];
    let cols = "*",
      tail = "",
      set: Record<string, unknown> | null = null;
    const p = (v: unknown) => {
      params.push(v);
      return `$${params.length}`;
    };
    const exec = async () => {
      const cond = where.length ? ` where ${where.join(" and ")}` : "";
      try {
        if (set) {
          const keys = Object.keys(set).map(ident);
          await pg.sql.unsafe(
            `update public.${ident(table)} set ${keys.map((k) => `${k} = ${p(set![k])}`).join(", ")}${cond}`,
            params as never[],
          );
          return { data: null, error: null };
        }
        const rows = await pg.sql.unsafe(
          `select to_jsonb(row_) as j from (select ${cols} from public.${ident(table)}${cond}${tail}) row_`,
          params as never[],
        );
        return { data: rows.map((r) => r["j"]), error: null };
      } catch (e) {
        return { data: null, error: { message: (e as Error).message } };
      }
    };
    const q = {
      select(c: string) {
        cols = c
          .split(",")
          .map((x) => ident(x.trim()))
          .join(", ");
        return q;
      },
      update(v: Record<string, unknown>) {
        set = v;
        return q;
      },
      eq(k: string, v: unknown) {
        where.push(`${ident(k)}::text = ${p(String(v))}`);
        return q;
      },
      neq(k: string, v: unknown) {
        where.push(`${ident(k)}::text <> ${p(String(v))}`);
        return q;
      },
      gt(k: string, v: unknown) {
        where.push(`${ident(k)}::text > ${p(String(v))}`);
        return q;
      },
      in(k: string, v: unknown[]) {
        where.push(
          v.length ? `${ident(k)}::text in (${v.map((x) => p(String(x))).join(", ")})` : "false",
        );
        return q;
      },
      like(k: string, v: string) {
        where.push(`${ident(k)} like ${p(v)}`);
        return q;
      },
      order(k: string) {
        tail += `${tail.includes("order by") ? "," : " order by"} ${ident(k)}`;
        return q;
      },
      limit(n: number) {
        tail += ` limit ${Math.floor(n)}`;
        return q;
      },
      then<A, B>(ok?: ((v: unknown) => A) | null, bad?: ((e: unknown) => B) | null) {
        return exec().then(ok, bad);
      },
    };
    return q;
  };
  return {
    supabaseAdmin: {
      from: (table: string) => (pg.route ? forRoute(table) : base.from(table)),
      rpc: base.rpc,
      auth: {
        admin: {
          getUserById: async (id: string) => ({
            data: { user: { email: `${id}@example.test` } },
            error: null,
          }),
        },
      },
    },
  };
});
// the amount of a tax day is not what is tested here: every day is assessed at pg.tax
vi.mock("@/game/resident-tax", () => ({
  residentTax: () => ({ population: 50, households: 10, income: pg.tax }),
}));
vi.mock("@/lib/email-templates/send-email", () => ({
  sendTemplateEmail: async (
    template: string,
    to: string,
    o: { templateData: Record<string, unknown>; idempotencyKey?: string },
  ) => {
    if (pg.mailFails) throw new Error("mail gateway down");
    pg.mails.push({ template, to, data: o.templateData, key: o.idempotencyKey });
    return { sent: true };
  },
}));

const { calculateTreasury, resetWeddingSwitchCache } = await import("./treasury.server");
const { Route } = await import("@/routes/api/public/chest-mail");
type Handler = (ctx: { request: Request }) => Promise<Response>;
const chestMailRoute = (Route.options as unknown as { server: { handlers: { POST: Handler } } })
  .server.handlers.POST;

const D = 864e5,
  H = 3.6e6;
const NOW = Date.now();
/** start of the current UTC day; the five open days are DAY0 − 4 … DAY0 */
const DAY0 = Math.floor(NOW / D) * D;
const OPEN_DAYS = 5;
const WIN = DAY0 - (OPEN_DAYS - 1) * D;
/** receipts are booked from here: one hour before the first open day */
const CUT = WIN - H;
/** Every village: 13 days old, its tax days fall due at the time of day "now − 1 h". At that age the first wedding
 *  (about two days after the founding) lies well before the window and the second (about 18 days) well after it — a
 *  dowry inside the window would be income of its own. The fixture checks this for every village it builds. */
const CREATED = NOW - 13 * D - H;
const FOOD = "array['fisher','hunter','granary','dairy']";
const iso = (t: number) => new Date(t).toISOString();
const date = (t: number) => iso(t).slice(0, 10);
const ymd = (t: number) => date(t).replaceAll("-", "");
const C = CLIENT_PROTOCOL;
let n = 0;
const uid = () => `00000000-0000-0000-0000-${(0x3a1000 + ++n).toString(16).padStart(12, "0")}`;
const url = (name: string) => {
  const u = new globalThis.URL(BASE!);
  u.pathname = `/${name}`;
  return u.toString();
};
type V = { id: string; owner: string; name: string };
type Stage = {
  wood_got: number;
  stone_got: number;
  kontor_spent: number;
  material_at: Date | null;
  done_at: Date | null;
};

d(
  "M1 – Truhenmail, parallele Nachholung und Gemeindebau (vollständiges Schema, echtes PostgreSQL, echter Kassenabgleich)",
  () => {
    const DB = `m1_${process.pid}_${Date.now()}`;
    let sql: postgres.Sql;
    const replica = <R>(f: (tx: postgres.TransactionSql) => Promise<R>) =>
      sql.begin(async (tx) => {
        await tx`set local session_replication_role = replica`;
        return f(tx);
      });
    const balance = async (v: V) =>
      (await sql`select public.village_balance(${v.id}) b`)[0]!["b"] as number;
    const walk = async (v: V, t: number) =>
      (
        await sql`select public.village_balance_walk(${v.id}, '2026-11-12 00:00:00+00', ${iso(t)}) b`
      )[0]!["b"] as number;
    const stock = async (v: V, t?: number) =>
      (t === undefined
        ? await sql`select public.resource_stock(${v.id}, 'wood') w, public.resource_stock(${v.id}, 'stone') s`
        : await sql`select public.resource_stock(${v.id}, 'wood', ${iso(t)}) w, public.resource_stock(${v.id}, 'stone', ${iso(t)}) s`)[0] as unknown as {
        w: number;
        s: number;
      };
    const stage = async (v: V) =>
      (
        await sql`select wood_got, stone_got, kontor_spent, material_at, done_at from public.civic_stages where seed_id = ${v.id}`
      )[0] as unknown as Stage;
    const quota = async (v: V) =>
      (
        await sql`select wood, stone, through_day::text from public.civic_quota where seed_id = ${v.id}`
      )[0] as unknown as { wood: number; stone: number; through_day: string };
    const kontorRows = async (v: V) =>
      (
        await sql`select item, cost, created_at from public.purchases where seed_id = ${v.id} and item ~ '^spital1:k[0-9]{8}$' order by item`
      ).map((r) => ({
        item: r["item"] as string,
        cost: r["cost"] as number,
        at: (r["created_at"] as Date).getTime(),
      }));
    const taxRows = async (v: V) =>
      (
        await sql`select day, income, assessed_at from public.tax_receipts where seed_id = ${v.id} order by day`
      ).map((r) => ({
        day: r["day"] as number,
        income: r["income"] as number,
        at: (r["assessed_at"] as Date).getTime(),
      }));
    /** The tax days a sync books for a village of this file: every day whose instant lies between CUT and now. */
    const taxDays = () => {
      const first = Math.max(1, Math.ceil((CUT - CREATED) / D)),
        last = Math.floor((Date.now() - CREATED) / D);
      return Array.from({ length: last - first + 1 }, (_, i) => first + i).map((day) => ({
        day,
        at: CREATED + day * D,
      }));
    };

    /**
     * A village that "was away for five days": 13 days old, wood and stone booked through the day before the window with
     * the store at exactly 40/30 (what a Gemeindebau leaves for ordinary buildings), an empty quota and an EMPTY chest at
     * the start of the window. No wedding falls into the window (checked), no raid ever comes
     * (a guard since the founding). With `stage`: Spital 1, fully paid two days before the window, needing 14 wood and
     * 6 stone, Kontor limit 2000 — more than the store can give in five days, less than the quota of four.
     */
    const village = async (o: { stage?: boolean } = {}): Promise<V> => {
      const v: V = { id: uid(), owner: uid(), name: `Dorf ${n}` };
      await replica(async (tx) => {
        await tx`insert into public.seeds (id, user_id, owner, name, x, y, realm, created_at)
        values (${v.id}, ${v.owner}, 'Schulze', ${v.name}, ${40 + (n % 40) * 22}, ${40 + Math.floor(n / 40) * 30}, 'europe', ${iso(CREATED)})`;
        await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.owner}, 'guard', 0, ${iso(CREATED)})`;
        await tx`insert into public.village_sites (seed_id, way, certified_at) values (${v.id}, 'grain', ${iso(CREATED + D)})`;
      });
      // precondition of every comparison below: no wedding between the start of the window and three days from now
      const weddings = (
        await sql.unsafe(
          `select count(*)::int c from public.village_wedding_list($1::uuid, $2::timestamptz, ${FOOD}) l where l.t >= $3::timestamptz`,
          [v.id, iso(DAY0 + 3 * D), iso(CUT - 3 * H)],
        )
      )[0]!["c"] as number;
      expect(weddings, "a wedding falls into the test window: choose another village age").toBe(0);
      // wood and stone through the day before the window, then the store set to 40/30 and the quota to nothing
      expect(
        (await sql`select public.resource_refresh_try(${v.id}, ${date(WIN - D)}::date) r`)[0]!["r"],
      ).toBe("booked");
      const s = await stock(v, WIN - 2 * H);
      const b = await walk(v, CUT - 2 * H);
      await replica(async (tx) => {
        await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${v.id}, 'wood', ${40 - s.w}, 'prod', 'test-wood', ${iso(WIN - 2 * H)})`;
        await tx`insert into public.resource_ledger (seed_id, resource, amount, kind, ref, at) values (${v.id}, 'stone', ${30 - s.s}, 'prod', 'test-stone', ${iso(WIN - 2 * H)})`;
        await tx`update public.civic_quota set wood = 0, stone = 0 where seed_id = ${v.id}`;
        // the chest is empty when the window starts
        if (b > 0)
          await tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.owner}, 'test_money', ${b}, ${iso(CUT - 2 * H)})`;
        if (o.stage)
          await tx`insert into public.civic_stages (seed_id, item, price, budget, need_wood, need_stone, build_days, wood_got, stone_got, kontor_spent, opened_at, funded_at)
          values (${v.id}, 'spital1', 400, 2000, 14, 6, 3, 0, 0, 0, ${iso(WIN - 3 * D)}, ${iso(WIN - 2 * D)})`;
      });
      expect(await stock(v, WIN - H)).toEqual({ w: 40, s: 30 });
      expect(await balance(v)).toBe(0);
      expect(
        (
          await sql`select through_day::text t from public.resource_state where seed_id = ${v.id}`
        )[0]!["t"],
      ).toBe(date(WIN - D));
      expect(await taxRows(v)).toEqual([]);
      return v;
    };

    /** The player's own request, as PostgREST runs it: role authenticated, auth.uid() = owner. */
    const overview = (v: V) =>
      sql.begin(async (tx) => {
        await tx`select set_config('test.uid', ${v.owner}, true), set_config('test.role', 'authenticated', true)`;
        await tx.unsafe("set local role authenticated");
        return (await tx`select public.resource_overview_v2(${v.id}, ${C}) r`)[0]!["r"] as {
          wood: { stock: number };
          stone: { stock: number };
          pending?: boolean;
        };
      });
    /** The trusted server's sync (settleTreasury → calculateTreasury): weddings, resource days, tax days, balance. */
    const sync = (v: V) => calculateTreasury(v.id, "europe");

    /** Everything a catch-up writes for one village, without ids — two villages with the same history compare equal. */
    const booked = async (v: V) => ({
      ledger: (
        await sql`select resource, amount, kind, ref, at from public.resource_ledger where seed_id = ${v.id} and ref not like 'test-%' order by at, resource, kind, ref`
      ).map(
        (r) =>
          `${iso((r["at"] as Date).getTime())} ${r["resource"]} ${r["kind"]} ${r["ref"]} ${r["amount"]}`,
      ),
      kontor: (await kontorRows(v)).map((r) => `${r.item}=${r.cost}@${iso(r.at)}`),
      marker: (
        await sql`select created_at from public.purchases where seed_id = ${v.id} and item = 'spital1'`
      ).map((r) => iso((r["created_at"] as Date).getTime())),
      stage: (await stage(v)) ?? null,
      quota: await quota(v),
      through: (
        await sql`select through_day::text t from public.resource_state where seed_id = ${v.id}`
      )[0]!["t"],
      stock: await stock(v),
    });
    /** The counters of the stage must be what the ledger says: a day booked twice would show here even if no row is double. */
    const consistent = async (v: V) => {
      const st = await stage(v);
      const used = (
        await sql`select resource, -sum(amount)::int n from public.resource_ledger where seed_id = ${v.id} and kind = 'civic' group by resource`
      ).reduce((a, r) => ({ ...a, [r["resource"] as string]: r["n"] as number }), {
        wood: 0,
        stone: 0,
      } as Record<string, number>);
      expect({ wood: st.wood_got, stone: st.stone_got }).toEqual({
        wood: used["wood"],
        stone: used["stone"],
      });
      expect(st.kontor_spent).toBe((await kontorRows(v)).reduce((a, r) => a + r.cost, 0));
      const doubles =
        await sql`select resource, kind, ref, count(*) c from public.resource_ledger where seed_id = ${v.id} group by 1, 2, 3 having count(*) > 1`;
      expect(doubles).toHaveLength(0);
      // one production row per day and resource at most, one quota day per day
      const prod =
        await sql`select resource, ref, count(*)::int c from public.resource_ledger where seed_id = ${v.id} and kind = 'prod' and ref not like 'test-%' group by 1, 2`;
      expect(prod.every((r) => r["c"] === 1)).toBe(true);
    };
    const waiting = async () =>
      (
        await sql`select count(*)::int c from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`
      )[0]!["c"] as number;
    const until = async (f: () => Promise<boolean>, what: string) => {
      for (let i = 0; i < 400; i++) {
        if (await f()) return;
        await new Promise((r) => setTimeout(r, 15));
      }
      throw new Error(`timeout: ${what}`);
    };
    /** Holds the village row lock (the lock every resource booking takes) until `release` is called. */
    const holdVillage = async (v: V) => {
      const c = postgres(url(DB), { max: 1, onnotice: () => {} });
      await c.unsafe("begin");
      await c.unsafe("select 1 from public.seeds where id = $1 for update", [v.id]);
      return async () => {
        await c.unsafe("commit");
        await c.end();
      };
    };

    beforeAll(async () => {
      await buildFullSchema(BASE!, DB);
      sql = postgres(url(DB), { max: 12, onnotice: () => {} });
      pg.sql = sql;
      const fn = (name: string, body: string) =>
        sql.unsafe(`create or replace function public.${name}(_realm text) returns timestamptz
        language sql immutable set search_path to 'public' as $$ select ${body} $$`);
      // wood, stone and Gemeindebauten run for the whole test window whatever today's date is; no Ankauf (store far below its cap)
      await fn("resources_since", `timestamptz '${iso(NOW - 300 * D)}'`);
      await fn("ankauf_since", "timestamptz '2100-01-04 00:00:00+00'");
      // receipts are booked from one hour before the window: five open tax days for every village of this file
      // (a migration sets the start to the moment the schema is built; the row is immutable outside replica mode)
      await replica((tx) =>
        tx.unsafe(
          `insert into public.tax_cutover (singleton, at) values (true, '${iso(CUT)}') on conflict (singleton) do update set at = excluded.at`,
        ),
      );
      expect(((await sql`select at from public.tax_cutover`)[0]!["at"] as Date).getTime()).toBe(
        CUT,
      );
      resetWeddingSwitchCache();
    }, 300000);
    afterAll(async () => {
      await sql?.end();
      await dropDatabase(BASE!, DB);
    });
    beforeEach(() => {
      pg.tax = 200;
      pg.route = false;
      pg.mails = [];
      pg.mailFails = false;
      process.env["LOVABLE_CRON_SECRET"] = "s3cret";
    });

    // ====================================================================================================================
    describe("T Truhenmail", () => {
      const runMail = async () => {
        pg.route = true;
        try {
          const res = await chestMailRoute({
            request: new Request("https://x/api/public/chest-mail", {
              method: "POST",
              headers: { authorization: "Bearer s3cret" },
            }),
          });
          expect(res.status).toBe(200);
          return ((await res.json()) as { sent: number }).sent;
        } finally {
          pg.route = false;
        }
      };
      const optIn = (v: V) =>
        sql`insert into public.chest_mail (user_id, enabled, lang) values (${v.owner}, true, 'de')`;
      const lastSent = async (v: V) =>
        (await sql`select last_sent_at from public.chest_mail where user_id = ${v.owner}`)[0]![
          "last_sent_at"
        ] as Date | null;

      it("T1 ohne Abgleich keine Mail: der gebuchte Kassenstand wächst nicht, solange niemand abgleicht – so für jeden geschlossenen und seit M1 für jeden verborgenen Tab", async () => {
        pg.tax = 300;
        const v = await village();
        await optIn(v);
        // five tax days are due and none is booked: the chest the route reads is empty
        expect(taxDays()).toHaveLength(OPEN_DAYS);
        expect((await sql`select public.village_balance_checked(${v.id}) c`)[0]!["c"]).toEqual({
          balance: 0,
          settled: true,
        });
        for (let run = 0; run < 3; run++) expect(await runMail()).toBe(0);
        expect(pg.mails).toEqual([]);
        expect(await lastSent(v)).toBeNull();
      });

      it("T2 nach dem nächsten erfolgreichen Abgleich holt der nächste Lauf die Mail nach – einmal, mit dem gebuchten Stand", async () => {
        pg.tax = 300;
        const v = await village();
        await optIn(v);
        expect(await runMail()).toBe(0);
        // the player is back: the tab is visible again and syncs once (M1)
        const answer = await sync(v);
        expect(answer).toMatchObject({ seed: v.id, settled: true, pending: false });
        // five days at 300 would be 1500: the chest holds its cap
        expect(answer.balance).toBe(CHEST_BASE);
        expect(answer.balance).toBeGreaterThanOrEqual(CHEST_BASE * CHEST_WARN);
        expect((await taxRows(v)).map((r) => r.day)).toEqual(taxDays().map((t) => t.day));
        // the next run of the existing route — nothing was changed in it
        expect(await runMail()).toBe(1);
        expect(pg.mails).toHaveLength(1);
        expect(pg.mails[0]).toMatchObject({
          template: "chest-full",
          to: `${v.owner}@example.test`,
          data: { lang: "de", mayor: "Schulze", town: v.name, cash: CHEST_BASE, cap: CHEST_BASE },
        });
        expect(await lastSent(v)).not.toBeNull();
        // not again within the three days of the route
        expect(await runMail()).toBe(0);
        expect(await runMail()).toBe(0);
        expect(pg.mails).toHaveLength(1);
        // after three days with a chest that is still full the route writes again, as before
        await sql`update public.chest_mail set last_sent_at = now() - interval '3 days 1 hour' where user_id = ${v.owner}`;
        expect(await runMail()).toBe(1);
        expect(pg.mails).toHaveLength(2);
      });

      it("T3 ein Lauf, dessen Versand scheitert, vermerkt nichts: der nächste Lauf versucht es wieder", async () => {
        pg.tax = 300;
        const v = await village();
        await optIn(v);
        await sync(v);
        pg.mailFails = true;
        expect(await runMail()).toBe(0);
        expect(await lastSent(v)).toBeNull();
        pg.mailFails = false;
        expect(await runMail()).toBeGreaterThanOrEqual(1);
        expect(pg.mails.filter((m) => m.to === `${v.owner}@example.test`)).toHaveLength(1);
      });

      it("T4 wer nach der Rückkehr gleich ausgibt, bekommt keine Mail mehr: sie richtet sich nach dem Stand beim Lauf, nicht nach dem verpassten Zeitpunkt", async () => {
        pg.tax = 300;
        const v = await village();
        await optIn(v);
        await sync(v);
        await replica(
          (tx) =>
            tx`insert into public.purchases (seed_id, user_id, item, cost, created_at) values (${v.id}, ${v.owner}, 'test_spend', 500, now())`,
        );
        expect(await balance(v)).toBe(CHEST_BASE - 500);
        expect(await runMail()).toBe(0);
        expect(pg.mails.filter((m) => m.to === `${v.owner}@example.test`)).toEqual([]);
      });
    });

    // ====================================================================================================================
    describe("P parallele Nachholung durch Kassenabgleich und Rohstoffabfrage", () => {
      /** The comparison: one single request catches the same five days up. */
      const serial = async () => {
        const v = await village({ stage: true });
        expect(
          (await sql`select public.resource_refresh_try(${v.id}, ${date(DAY0)}::date) r`)[0]!["r"],
        ).toBe("booked");
        return v;
      };

      it("P0 Aufbau: beide Wege rufen dieselbe Buchung, und die nimmt die Dorfzeile als Sperre, bevor sie den Buchungsstand ein zweites Mal liest", async () => {
        const def = (n: string) =>
          sql
            .unsafe(`select pg_get_functiondef('${n}'::regprocedure) s`)
            .then((r) => r[0]!["s"] as string);
        const tryFn = await def("public.resource_refresh_try(uuid,date)");
        const lock = tryFn.indexOf("FROM public.seeds s WHERE s.id = _seed FOR UPDATE"),
          again = tryFn.lastIndexOf(
            "SELECT st.through_day INTO thru FROM public.resource_state st WHERE st.seed_id = _seed",
          ),
          loop = tryFn.indexOf("WHILE d <= _today LOOP");
        expect(lock).toBeGreaterThan(0);
        expect(again).toBeGreaterThan(lock); // the state is read again under the lock …
        expect(tryFn.slice(again, loop)).toContain(
          "IF thru IS NOT NULL AND thru >= _today THEN RETURN 'current'; END IF;",
        ); // … and a caught-up village is left alone
        expect(loop).toBeGreaterThan(again);
        expect(tryFn.slice(loop)).toContain("PERFORM public.civic_day(_seed, d, d0);");
        // a second lock of the same row: every ledger insert takes it in its guard — also the two start rows the booking
        // writes BEFORE it looks at the booking state again. Checked in a scratch database on 2026-12-10: without the
        // lock in resource_refresh_try the tests of this block still pass (this second lock carries), without both
        // locks P2, P3 and P5 fail.
        const guard = await def("public.resource_ledger_guard()");
        expect(guard).toContain("PERFORM 1 FROM public.seeds WHERE id = NEW.seed_id FOR UPDATE;");
        const start = tryFn.indexOf(
          "PERFORM public.resource_book(_seed, 'wood', 60, 'start', 'start', t0);",
        );
        expect(start).toBeGreaterThan(lock);
        expect(start).toBeLessThan(again);
        expect(
          (
            await sql`select tgname from pg_trigger where tgrelid = 'public.resource_ledger'::regclass and not tgisinternal and tgenabled = 'O'`
          ).map((r) => r["tgname"]),
        ).toContain("resource_ledger_guard");
        // the client's read and the server's sync both end in this one function
        expect(await def("public.resource_overview_v2(uuid,integer)")).toContain(
          "public.resource_refresh_try(_seed, (now() AT TIME ZONE 'UTC')::date)",
        );
        const server = (await import("node:fs")).readFileSync(
          new globalThis.URL("./treasury.server.ts", import.meta.url),
          "utf8",
        );
        expect(server).toContain(
          'untyped.rpc("resource_refresh_try", { _seed: id, _today: new Date().toISOString().slice(0, 10) })',
        );
        // the rows themselves are unique per day as well
        const idx = (
          await sql`select indexdef from pg_indexes where schemaname = 'public' and indexname in
        ('resource_ledger_seed_id_resource_kind_ref_key', 'purchases_civic_once', 'tax_receipts_pkey', 'civic_quota_pkey', 'resource_state_pkey')`
        ).map((r) => r["indexdef"] as string);
        expect(idx).toHaveLength(5);
        expect(idx.every((i) => i.startsWith("CREATE UNIQUE INDEX"))).toBe(true);
      });

      for (const first of ["Kassenabgleich", "Rohstoffabfrage"] as const)
        it(`P1 beide warten an der Dorfsperre, ${first} zuerst: einer bucht die fünf Tage, der andere findet nichts mehr – derselbe Stand wie bei einem einzelnen Aufruf`, async () => {
          const reference = await booked(await serial());
          const v = await village({ stage: true });
          const release = await holdVillage(v);
          const base = await waiting();
          let a: Promise<unknown>, b: Promise<unknown>;
          if (first === "Kassenabgleich") {
            a = sync(v);
            await until(
              async () => (await waiting()) >= base + 1,
              "the sync waits for the village lock",
            );
            b = overview(v);
          } else {
            b = overview(v);
            await until(
              async () => (await waiting()) >= base + 1,
              "the overview waits for the village lock",
            );
            a = sync(v);
          }
          await until(async () => (await waiting()) >= base + 2, "both wait for the village lock");
          // nothing is booked while the lock is held
          expect(
            (
              await sql`select through_day::text t from public.resource_state where seed_id = ${v.id}`
            )[0]!["t"],
          ).toBe(date(WIN - D));
          await release();
          const [answer, shown] = (await Promise.all([a, b])) as [
            Awaited<ReturnType<typeof sync>>,
            Awaited<ReturnType<typeof overview>>,
          ];
          expect(answer).toMatchObject({ seed: v.id, settled: true, pending: false });
          expect(await booked(v)).toEqual(reference);
          await consistent(v);
          // the player sees the stock after the five days, whoever booked them
          expect(shown.wood.stock).toBe((await stock(v)).w);
          expect((await booked(v)).through).toBe(date(DAY0));
          // five tax days, each once; the days of the absence bought nothing at the Kontor (their taxes came after them)
          expect((await taxRows(v)).map((r) => r.day)).toEqual(taxDays().map((t) => t.day));
          expect(await kontorRows(v)).toEqual([]);
          expect(await balance(v)).toBe(OPEN_DAYS * pg.tax);
        });

      it("P2 ein Kassenabgleich und sechs Rohstoffabfragen zugleich, ohne gestellte Reihenfolge, fünf Durchgänge: immer derselbe Stand", async () => {
        const reference = await booked(await serial());
        for (let round = 0; round < 5; round++) {
          const v = await village({ stage: true });
          const calls: Promise<unknown>[] = [];
          for (let i = 0; i < 7; i++) calls.push(i === round % 7 ? sync(v) : overview(v));
          const out = await Promise.allSettled(calls);
          expect(
            out
              .filter((o) => o.status === "rejected")
              .map((o) => String((o as PromiseRejectedResult).reason)),
          ).toEqual([]);
          expect(await booked(v), `round ${round}`).toEqual(reference);
          await consistent(v);
          expect((await taxRows(v)).map((r) => r.day)).toEqual(taxDays().map((t) => t.day));
          expect(await balance(v)).toBe(OPEN_DAYS * pg.tax);
        }
      });

      it("P3 zwei Kassenabgleiche zugleich (zwei Geräte) und vier Rohstoffabfragen: kein Tag doppelt, kein Steuertag doppelt, derselbe Stand", async () => {
        const reference = await booked(await serial());
        const v = await village({ stage: true });
        const out = await Promise.allSettled([
          sync(v),
          overview(v),
          sync(v),
          overview(v),
          overview(v),
          overview(v),
        ]);
        // a sync that loses the race for the same booking may fail closed (the client simply syncs again a minute later);
        // at least one succeeds, and a later one finds everything booked
        expect(
          out
            .slice(0, 1)
            .concat(out.slice(2, 3))
            .some((o) => o.status === "fulfilled"),
        ).toBe(true);
        expect(
          out.filter((_, i) => i !== 0 && i !== 2).every((o) => o.status === "fulfilled"),
        ).toBe(true);
        const after = await sync(v);
        expect(after).toMatchObject({ settled: true, pending: false, balance: OPEN_DAYS * pg.tax });
        expect(await booked(v)).toEqual(reference);
        await consistent(v);
        const tax = await taxRows(v);
        expect(tax.map((r) => r.day)).toEqual(taxDays().map((t) => t.day));
        expect(tax.every((r) => r.income === pg.tax)).toBe(true);
      });

      it("P5 die Buchung selbst, zehnmal zugleich neben Abgleich und Rohstoffabfrage: höchstens ein Aufruf bucht die Tage, alle anderen finden sie gebucht", async () => {
        // resource_refresh_try says what it did. With the village lock and the second look at the booking state under
        // it, exactly one caller runs the day loop. (Without BOTH village locks of P0 all ten report 'booked' and P2
        // finds extra ledger rows; unique rows, the quota's day mark and the stage's row lock alone do not suffice.)
        const reference = await booked(await serial());
        for (let round = 0; round < 3; round++) {
          const v = await village({ stage: true });
          // each call in a transaction of its own, so each has its own connection (plain queries of one pool may be
          // sent down one connection one after the other, which would prove nothing)
          const direct = Array.from({ length: 10 }, () =>
            sql.begin(
              async (tx) =>
                (await tx`select public.resource_refresh_try(${v.id}, ${date(DAY0)}::date) r`)[0]![
                  "r"
                ] as string,
            ),
          );
          const [results] = await Promise.all([Promise.all(direct), sync(v), overview(v)]);
          const bookedBy = results.filter((r) => r === "booked").length;
          expect(bookedBy).toBeLessThanOrEqual(1); // none when the sync or the overview got there first
          expect(results.filter((r) => r === "current")).toHaveLength(10 - bookedBy);
          expect(await booked(v), `round ${round}`).toEqual(reference);
          await consistent(v);
        }
      });

      it("P4 ein zweiter Abgleich und eine zweite Rohstoffabfrage danach ändern nichts mehr", async () => {
        const v = await village({ stage: true });
        await Promise.all([sync(v), overview(v)]);
        const before = {
          booked: await booked(v),
          tax: await taxRows(v),
          balance: await balance(v),
        };
        await Promise.all([sync(v), overview(v), overview(v)]);
        expect({
          booked: await booked(v),
          tax: await taxRows(v),
          balance: await balance(v),
        }).toEqual(before);
      });
    });

    // ====================================================================================================================
    describe("G Gemeindebau: durchgehend sichtbarer Tab gegen nachgeholte Tage", () => {
      /**
       * "The tab stayed visible": every tax day is booked when it falls due and every resource day at its start — the
       * same database calls the sync and the resource read make, one by one in the order of their instants.
       */
      const visibleAllAlong = async (v: V) => {
        const due = taxDays();
        const book = async (rows: { day: number; at: number }[]) => {
          if (!rows.length) return;
          const r = (
            await sql`select public.tax_receipts_book(${v.id}, ${sql.json(rows.map((t) => ({ day: t.day, population: 50, households: 10, income: pg.tax, assessed_at: iso(t.at), version: 1 })) as never)}, 0) r`
          )[0]!["r"] as { inserted: number; deferred: number };
          expect(r).toMatchObject({ inserted: rows.length, deferred: 0 });
        };
        let done = 0;
        for (let k = 0; k < OPEN_DAYS; k++) {
          const d0 = WIN + k * D;
          const upTo = due.filter((t) => t.at <= d0).length;
          await book(due.slice(done, upTo)); // what the minute tick had booked by this midnight
          done = upTo;
          await sql`select public.resource_refresh_at(${v.id}, ${date(d0)}::date)`; // the day's own booking
        }
        await book(due.slice(done));
      };

      it("G1 dieselben fünf Tage, dieselben Steuern: der sichtbare Tab kauft täglich am Kontor und hat das Material im Fenster beisammen; das nachholende Dorf kauft an diesen Tagen nichts", async () => {
        const seen = await village({ stage: true }),
          away = await village({ stage: true });
        await visibleAllAlong(seen);
        // the absent village comes back: ONE real sync catches everything up — resource days first, then the tax days
        const answer = await sync(away);
        expect(answer).toMatchObject({ seed: away.id, settled: true, pending: false });

        // both booked the same tax days with the same amounts, both booked the same five resource days
        expect(await taxRows(away)).toEqual(await taxRows(seen));
        expect((await taxRows(seen)).map((r) => r.income)).toEqual(Array(OPEN_DAYS).fill(pg.tax));
        expect((await booked(away)).through).toBe(date(DAY0));
        expect((await booked(seen)).through).toBe(date(DAY0));
        const prod = async (v: V) =>
          (
            await sql`select resource, ref, amount from public.resource_ledger where seed_id = ${v.id} and kind = 'prod' and ref not like 'test-%' and at >= ${iso(WIN)} order by ref, resource`
          ).map((r) => `${r["ref"]} ${r["resource"]} ${r["amount"]}`);
        expect(await prod(away)).toEqual(await prod(seen));

        // the visible tab: a Kontor purchase on at least two days, each within the money booked by then, material complete
        const a = await stage(seen),
          aRows = await kontorRows(seen);
        expect(aRows.length).toBeGreaterThanOrEqual(2);
        expect(a.kontor_spent).toBeGreaterThan(0);
        expect({ wood: a.wood_got, stone: a.stone_got }).toEqual({ wood: 14, stone: 6 });
        expect(a.material_at).not.toBeNull();
        expect(a.material_at!.getTime()).toBeLessThanOrEqual(DAY0);
        // the absent village: the five days found an empty chest — their own taxes were booked after them
        const b = await stage(away);
        expect(await kontorRows(away)).toEqual([]);
        expect(b.kontor_spent).toBe(0);
        expect(b.material_at).toBeNull();
        expect(b.done_at).toBeNull();
        // it got only what the store held above 40/30: the day's own production
        expect(b.wood_got).toBeLessThan(14);
        expect(b.wood_got).toBeLessThanOrEqual(OPEN_DAYS);
        expect(b.wood_got).toBeLessThan(a.wood_got);

        // what is NOT lost
        //  - money: every Mark of tax is in the chest or was spent at the Kontor
        expect(await balance(away)).toBe(OPEN_DAYS * pg.tax);
        expect((await balance(seen)) + a.kontor_spent).toBe(OPEN_DAYS * pg.tax);
        expect(await balance(seen)).toBeGreaterThanOrEqual(0);
        //  - the quota: four wood and three stone for each of the five days are still there
        expect(await quota(away)).toEqual({
          wood: 4 * OPEN_DAYS,
          stone: 3 * OPEN_DAYS,
          through_day: date(DAY0),
        });
        await consistent(seen);
        await consistent(away);
      });

      it("G2 der nächste gebuchte Tag holt den Kauf nach: das Material ist dann beisammen – später als beim sichtbaren Tab, aber vollständig, und der Bau wird um dieselbe Zeit später fertig", async () => {
        const seen = await village({ stage: true }),
          away = await village({ stage: true });
        await visibleAllAlong(seen);
        await sync(away);
        const a = await stage(seen);
        expect((await stage(away)).material_at).toBeNull();
        // tomorrow's booking (the first one after the return), for both
        const tomorrow = DAY0 + D;
        for (const v of [seen, away])
          await sql`select public.resource_refresh_at(${v.id}, ${date(tomorrow)}::date)`;
        const b = await stage(away);
        expect({ wood: b.wood_got, stone: b.stone_got }).toEqual({ wood: 14, stone: 6 });
        expect(b.material_at!.getTime()).toBe(tomorrow);
        const rows = await kontorRows(away);
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({ item: `spital1:k${ymd(tomorrow)}`, at: tomorrow + 1000 });
        expect(b.kontor_spent).toBe(rows[0]!.cost);
        expect(b.kontor_spent).toBeLessThanOrEqual(OPEN_DAYS * pg.tax);
        // the visible tab was finished with its material earlier, and nothing changed for it tomorrow
        expect(await stage(seen)).toEqual(a);
        expect(a.material_at!.getTime()).toBeLessThan(b.material_at!.getTime());
        // three build days from the material: the delay of the material is the delay of the building
        expect(a.done_at!.getTime() - a.material_at!.getTime()).toBe(3 * D);
        expect(b.done_at!.getTime() - b.material_at!.getTime()).toBe(3 * D);
        expect(b.done_at!.getTime() - a.done_at!.getTime()).toBe(
          b.material_at!.getTime() - a.material_at!.getTime(),
        );
        // money: nothing vanished on either way (tomorrow's Kontor row is dated tomorrow: the chest is read just after it)
        expect((await walk(away, tomorrow + 2000)) + b.kontor_spent).toBe(OPEN_DAYS * pg.tax);
        expect(await balance(away)).toBe(OPEN_DAYS * pg.tax); // today nothing has been paid yet
        expect((await balance(seen)) + a.kontor_spent).toBe(OPEN_DAYS * pg.tax);
        await consistent(seen);
        await consistent(away);
      });

      it("G3 ohne offene Stufe gibt es keinen Unterschied: Lager, Kontingent und Kasse sind nach beiden Wegen gleich", async () => {
        const seen = await village(),
          away = await village();
        await visibleAllAlong(seen);
        await sync(away);
        const strip = async (v: V) => {
          const s = await booked(v);
          return {
            ledger: s.ledger,
            quota: s.quota,
            through: s.through,
            stock: s.stock,
            tax: await taxRows(v),
            balance: await balance(v),
          };
        };
        expect(await strip(away)).toEqual(await strip(seen));
      });
    });
  },
);
