// M2: the signature of the own village's money rows — what makes a treasury sync due besides the minute tick.
// T15–T23 at the level of the lists Game.tsx holds, T34–T38 for the numbers; the hook-level cases are in
// src/components/hooks/m2-treasury-trigger.test.tsx. T24 (no UPDATE/DELETE on booked rows) is the database's own rule,
// tested in eingangswaechter-0195.pg.test.ts.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { treasurySignature, type TreasuryRows } from "./treasury-signature";
import { detachSeed, mergeRows, snapRows, withoutSeed } from "@/game/realtime";
import { giftBalance, type Gift } from "@/game/gifts";
import { referralClaims, visitClaims, type Purchase } from "@/game/economy";
import { princelyClaims, type PrincelyRow } from "@/game/princely";
import { wonderClaims, type WonderFind } from "@/game/wonders";
import type { QuestClaim } from "@/game/quests";

const ME = "village-me",
  NB = "village-neighbour",
  FAR = "village-far";
type Enc = {
  id: string;
  seed_id: string;
  event: string;
  choice: string;
  cost: number;
  created_at: string;
};
type Work = {
  id: string;
  seed_id: string;
  partner_id: string | null;
  work: string;
  cost: number;
  created_at: string;
};
type Move = {
  id: string;
  seed_id: string;
  item: string;
  x: number;
  y: number;
  cost: number;
  created_at: string;
};
type Lists = {
  purchases: Purchase[];
  gifts: Gift[];
  encounters: Enc[];
  works: Work[];
  moves: Move[];
  claims: QuestClaim[];
};
const T = "2026-12-10T10:00:00Z";
let serial = 0;
const id = (p: string) => `${p}-${++serial}`;
const purchase = (seed: string, cost: number, item = "bakery"): Purchase => ({
  id: id("p"),
  seed_id: seed,
  item,
  cost,
  created_at: T,
});
const gift = (from: string | null, to: string | null, amount: number): Gift => ({
  id: id("g"),
  from_seed: from,
  to_seed: to,
  kind: "gift",
  amount,
  note: 0,
  created_at: T,
});
const enc = (seed: string, cost: number): Enc => ({
  id: id("e"),
  seed_id: seed,
  event: "merchant",
  choice: "inn",
  cost,
  created_at: T,
});
const work = (seed: string, partner: string | null, cost: number): Work => ({
  id: id("w"),
  seed_id: seed,
  partner_id: partner,
  work: "bridge",
  cost,
  created_at: T,
});
const move = (seed: string, cost: number): Move => ({
  id: id("m"),
  seed_id: seed,
  item: "bakery",
  x: 1,
  y: 2,
  cost,
  created_at: T,
});
const claim = (seed: string, reward: number): QuestClaim => ({
  id: id("q"),
  seed_id: seed,
  quest: "np",
  reward,
  created_at: T,
});
const empty = (): Lists => ({
  purchases: [],
  gifts: [],
  encounters: [],
  works: [],
  moves: [],
  claims: [],
});
const sig = (l: TreasuryRows, village: string | null = ME) => treasurySignature(village, l);
/** A village with something in every source — own rows, rows of others, gifts in both directions. */
const world = (): Lists => ({
  purchases: [purchase(ME, 120), purchase(ME, 330), purchase(NB, 500), purchase(FAR, 80)],
  gifts: [gift(NB, ME, 50), gift(ME, NB, 30), gift(NB, FAR, 70)],
  encounters: [enc(ME, 15), enc(NB, 20)],
  works: [work(ME, NB, 200), work(NB, ME, 200)],
  moves: [move(ME, 50), move(FAR, 100)],
  claims: [claim(ME, 40), claim(ME, 60), claim(NB, 40)],
});

describe("treasurySignature: lesbar, je Quelle Anzahl und Summe der eigenen Zeilen", () => {
  it("zeigt jede Quelle einzeln: Käufe, Geschenke (eingehend +, ausgehend −), Begegnungen, Werke, Umzüge, Belohnungen", () => {
    expect(sig(world())).toBe("p2:450|g2:20|e1:15|w1:200|m1:50|c2:100");
    expect(sig(empty())).toBe("p0:0|g0:0|e0:0|w0:0|m0:0|c0:0");
  });
  it("ohne eigenes Dorf gibt es nichts abzugleichen", () => {
    expect(sig(world(), null)).toBe("");
    expect(treasurySignature(undefined, world())).toBe("");
    expect(treasurySignature("", world())).toBe("");
  });
  it("ein anderes Dorf hat eine andere Signatur aus denselben Listen", () => {
    expect(sig(world(), NB)).toBe("p1:500|g3:-90|e1:20|w1:200|m0:0|c1:40");
  });
});

describe("T15/T16 je Quelle: eine fremde Zeile ändert nichts, eine eigene immer", () => {
  const add: Record<keyof Lists, (seed: string) => (l: Lists) => Lists> = {
    purchases: (seed) => (l) => ({ ...l, purchases: [...l.purchases, purchase(seed, 90)] }),
    gifts: (seed) => (l) => ({
      ...l,
      gifts: [...l.gifts, gift(seed, FAR === seed ? NB : FAR, 25)],
    }),
    encounters: (seed) => (l) => ({ ...l, encounters: [...l.encounters, enc(seed, 15)] }),
    works: (seed) => (l) => ({ ...l, works: [...l.works, work(seed, FAR, 150)] }),
    moves: (seed) => (l) => ({ ...l, moves: [...l.moves, move(seed, 50)] }),
    claims: (seed) => (l) => ({ ...l, claims: [...l.claims, claim(seed, 30)] }),
  };
  for (const source of Object.keys(add) as (keyof Lists)[]) {
    it(`${source}: Zeile eines anderen Dorfs → gleiche Signatur; eigene Zeile → andere Signatur`, () => {
      const base = world(),
        before = sig(base);
      expect(sig(add[source](NB)(base))).toBe(before);
      expect(sig(add[source](FAR)(base))).toBe(before);
      expect(sig(add[source](ME)(base))).not.toBe(before);
    });
  }
  it("auch eine eigene Zeile mit Betrag 0 (kostenlose Antwort, kostenloser Umzug) zählt: die Anzahl steigt", () => {
    const base = world(),
      before = sig(base);
    expect(sig({ ...base, encounters: [...base.encounters, enc(ME, 0)] })).not.toBe(before);
    expect(sig({ ...base, moves: [...base.moves, move(ME, 0)] })).not.toBe(before);
    expect(sig({ ...base, purchases: [...base.purchases, purchase(ME, 0, "spital1")] })).not.toBe(
      before,
    ); // completion marker rows cost nothing
  });
});

describe("T17/T18 Geschenke", () => {
  it("eingehend zählt positiv, ausgehend negativ – wie in der Kassenfunktion und in giftBalance", () => {
    const l = { ...empty(), gifts: [gift(NB, ME, 80), gift(ME, NB, 30), gift(ME, FAR, 5)] };
    expect(sig(l)).toBe("p0:0|g3:45|e0:0|w0:0|m0:0|c0:0");
    expect(giftBalance(ME, l.gifts)).toBe(45);
  });
  it("T36 ein eingehendes und ein ausgehendes Geschenk gleichen Betrags: Summe 0, aber Anzahl 2 – anders als ohne Geschenke", () => {
    const l = { ...empty(), gifts: [gift(NB, ME, 40), gift(ME, NB, 40)] };
    expect(sig(l)).toBe("p0:0|g2:0|e0:0|w0:0|m0:0|c0:0");
    expect(sig(l)).not.toBe(sig(empty()));
  });
  it("T18 ein Geschenk zwischen zwei anderen Dörfern ändert nichts", () => {
    const base = world();
    expect(sig({ ...base, gifts: [...base.gifts, gift(NB, FAR, 999), gift(FAR, NB, 1)] })).toBe(
      sig(base),
    );
  });
  it("die Summe der Signatur ist für jedes Dorf giftBalance – in jeder Mischung", () => {
    const gs = [
      gift(ME, NB, 10),
      gift(NB, ME, 25),
      gift(FAR, ME, 5),
      gift(NB, FAR, 60),
      gift(null, ME, 7),
      gift(ME, null, 3),
      gift(null, null, 99),
    ];
    for (const v of [ME, NB, FAR]) {
      const g = /\|g(\d+):(-?\d+)\|/.exec(sig({ ...empty(), gifts: gs }, v))!;
      expect(Number(g[2])).toBe(giftBalance(v, gs));
      expect(Number(g[1])).toBe(gs.filter((x) => x.to_seed === v || x.from_seed === v).length);
    }
  });
});

describe("T19 Gemeinschaftswerk: jedes Dorf zahlt seine eigene Zeile", () => {
  it("das Werk des Partners (ich bin partner_id) ändert die eigene Signatur nicht, die eigene Zeile schon", () => {
    const base = world(),
      before = sig(base);
    expect(sig({ ...base, works: [...base.works, work(NB, ME, 300)] })).toBe(before);
    expect(sig({ ...base, works: [...base.works, work(ME, NB, 300)] })).not.toBe(before);
  });
  it("die Kassenfunktion liest twin_works nur über seed_id (Migration 0118) und die Einfügeregel heißt «Owners pay their half» (0013)", () => {
    const walk = readFileSync(
      new URL("../../drizzle/migrations/0118_building_moves.sql", import.meta.url),
      "utf8",
    );
    expect(walk).toContain(
      "SELECT created_at, -cost, 't'||id FROM public.twin_works WHERE seed_id=_seed",
    );
    expect(walk).not.toMatch(/twin_works[^\n]*partner_id/);
    const twin = readFileSync(
      new URL("../../drizzle/migrations/0013_twin_towns.sql", import.meta.url),
      "utf8",
    );
    expect(twin).toMatch(
      /CREATE POLICY "Owners pay their half" ON public\.twin_works FOR INSERT TO authenticated\s+WITH CHECK \(user_id = auth\.uid\(\) AND EXISTS \(SELECT 1 FROM public\.seeds s WHERE s\.id = seed_id AND s\.user_id = auth\.uid\(\)\)\)/,
    );
  });
});

describe("die Signatur deckt genau die Zeilen, die village_balance_walk für ein Dorf summiert (Migration 0118)", () => {
  const walk = readFileSync(
    new URL("../../drizzle/migrations/0118_building_moves.sql", import.meta.url),
    "utf8",
  );
  it("Ausgaben über seed_id, Geschenke über to_seed/from_seed mit Vorzeichen, Belohnungen je empfangendem Dorf", () => {
    for (const line of [
      "SELECT created_at t, -cost v, 'p'||id k FROM public.purchases WHERE seed_id=_seed",
      "UNION ALL SELECT created_at, -cost, 'e'||id FROM public.encounters WHERE seed_id=_seed",
      "UNION ALL SELECT created_at, -cost, 't'||id FROM public.twin_works WHERE seed_id=_seed",
      "UNION ALL SELECT created_at, -cost, 'b'||id FROM public.building_moves WHERE seed_id=_seed",
      "UNION ALL SELECT created_at, CASE WHEN to_seed=_seed THEN amount ELSE -amount END, 'g'||id FROM public.gifts WHERE to_seed=_seed OR from_seed=_seed",
      "UNION ALL SELECT created_at, reward, 'q'||id FROM public.quest_claims WHERE seed_id=_seed",
      "UNION ALL SELECT created_at, reward, 'm'||id FROM public.market_sales WHERE seed_id=_seed",
      "UNION ALL SELECT created_at, reward, 'f'||id FROM public.referrals WHERE referrer_seed=_seed OR referee_seed=_seed",
      "UNION ALL SELECT created_at, reward, 'v'||id FROM public.village_visits WHERE visitor_seed=_seed",
      "UNION ALL SELECT created_at, reward, 'o'||id FROM public.wonder_finds WHERE seed_id=_seed",
      "UNION ALL SELECT done_at, reward, 'z'||id FROM public.princely_tasks WHERE seed_id=_seed AND done_at IS NOT NULL",
    ])
      expect(walk).toContain(line);
  });
  it("die Belohnungstabellen kommen im Client als claims mit dem empfangenden Dorf an: Einladung für beide Seiten, Besuch für den Besucher, Wunder für den Finder, Erlass für sein Dorf", () => {
    const claims: QuestClaim[] = [
      ...referralClaims([
        { id: "r1", referrer_seed: ME, referee_seed: NB, reward: 50, created_at: T },
      ]),
      ...visitClaims([
        { id: "v1", visitor_seed: ME, visited_seed: NB, reward: 40, created_at: T },
        { id: "v2", visitor_seed: NB, visited_seed: ME, reward: 75, created_at: T },
      ]),
      ...wonderClaims([
        {
          id: "o1",
          seed_id: ME,
          site: "s",
          realm: "europe",
          first: true,
          reward: 100,
          created_at: T,
        },
      ]),
      ...princelyClaims([
        { id: "z1", seed_id: ME, step: 1, task: "build", reward: 200, accepted_at: T, done_at: T },
      ]),
    ];
    expect(sig({ ...empty(), claims })).toBe("p0:0|g0:0|e0:0|w0:0|m0:0|c4:390"); // 50 + 40 + 100 + 200; being visited pays nothing
    expect(sig({ ...empty(), claims }, NB)).toBe("p0:0|g0:0|e0:0|w0:0|m0:0|c2:125"); // 50 + 75
  });
});

describe("T20/T21 Wunderfunde und Fürstenerlasse, die für die ganze Karte geladen werden", () => {
  const find = (seed: string, reward: number): WonderFind => ({
    id: id("o"),
    seed_id: seed,
    site: "quelle",
    realm: "europe",
    first: false,
    reward,
    created_at: T,
  });
  const decree = (seed: string, done: boolean, reward = 150): PrincelyRow => ({
    id: id("z"),
    seed_id: seed,
    step: 1,
    task: "build",
    reward,
    accepted_at: T,
    done_at: done ? T : null,
  });
  it("T20 fremder Wunderfund und fremder erledigter Erlass: keine Änderung", () => {
    const base = world(),
      before = sig(base);
    expect(sig({ ...base, claims: [...base.claims, ...wonderClaims([find(NB, 100)])] })).toBe(
      before,
    );
    expect(sig({ ...base, claims: [...base.claims, ...princelyClaims([decree(NB, true)])] })).toBe(
      before,
    );
  });
  it("T21 ein eigener Erlass zählt erst, wenn er erledigt ist – dann als Zugang (die einzige kassenwirksame Änderung an einer bestehenden Zeile)", () => {
    const base = world(),
      before = sig(base);
    const open = decree(ME, false);
    expect(sig({ ...base, claims: [...base.claims, ...princelyClaims([open])] })).toBe(before); // accepted, not done: no money yet
    const done = sig({
      ...base,
      claims: [...base.claims, ...princelyClaims([{ ...open, done_at: T }])],
    });
    expect(done).not.toBe(before);
    expect(done).toBe("p2:450|g2:20|e1:15|w1:200|m1:50|c3:250");
  });
  it("eigener Wunderfund: Zugang", () => {
    const base = world();
    expect(sig({ ...base, claims: [...base.claims, ...wonderClaims([find(ME, 100)])] })).toBe(
      "p2:450|g2:20|e1:15|w1:200|m1:50|c3:200",
    );
  });
});

describe("T22 ein fremdes Dorf wird gelöscht: Zeilen verschwinden, Seiten eigener Buchungen werden leer – die eigene Kasse bleibt", () => {
  it("dieselben Umformungen wie in Game.tsx (withoutSeed / detachSeed) lassen die Signatur stehen", () => {
    const base = world(),
      before = sig(base);
    const after: Lists = {
      purchases: withoutSeed(base.purchases, NB, "seed_id"),
      gifts: detachSeed(base.gifts, NB, [], ["from_seed", "to_seed"]),
      encounters: withoutSeed(base.encounters, NB, "seed_id"),
      works: detachSeed(base.works, NB, ["seed_id"], ["partner_id"]),
      moves: withoutSeed(base.moves, NB, "seed_id"),
      claims: base.claims.filter((c) => c.seed_id !== NB),
    };
    expect(after.gifts.some((g) => g.from_seed === null && g.to_seed === ME)).toBe(true); // the gift I received stays, its sender is gone
    expect(after.gifts.some((g) => g.to_seed === null && g.from_seed === ME)).toBe(true); // the gift I gave stays as my expense
    expect(after.works.find((w) => w.seed_id === ME)?.partner_id).toBeNull();
    expect(sig(after)).toBe(before);
    expect(giftBalance(ME, after.gifts)).toBe(giftBalance(ME, base.gifts));
  });
});

describe("T23/T34/T37 gleicher Inhalt, andere Gestalt: keine Änderung", () => {
  it("T34 dieselben Zeilen in anderer Reihenfolge", () => {
    const base = world(),
      before = sig(base);
    const turned: Lists = {
      purchases: [...base.purchases].reverse(),
      gifts: [...base.gifts].reverse(),
      encounters: [...base.encounters].reverse(),
      works: [...base.works].reverse(),
      moves: [...base.moves].reverse(),
      claims: [...base.claims].reverse(),
    };
    expect(sig(turned)).toBe(before);
  });
  it("T23 eine inhaltsgleiche Neuladung als Schnappschuss (snapRows) oder Zusammenführung (mergeRows) mit neuen Objekten", () => {
    const base = world(),
      before = sig(base),
      all = () => true;
    const copy = <R>(rows: R[]) => rows.map((r) => ({ ...r }));
    expect(
      sig({
        ...base,
        purchases: snapRows(copy(base.purchases).reverse(), all),
        encounters: snapRows(copy(base.encounters), all),
        works: snapRows(copy(base.works), all),
      }),
    ).toBe(before);
    expect(sig({ ...base, gifts: mergeRows(copy(base.gifts).reverse(), base.gifts, all) })).toBe(
      before,
    );
  });
  it("T37 ein lokal angelegter Eintrag mit vorläufiger ID wird durch den gespeicherten mit gleichem Betrag ersetzt", () => {
    const base = world();
    const local = visitClaims([
      { id: "local-v-village-far", visitor_seed: ME, visited_seed: FAR, reward: 40, created_at: T },
    ]);
    const stored = visitClaims([
      {
        id: "7f0c1c9e-1111-4222-8333-444455556666",
        visitor_seed: ME,
        visited_seed: FAR,
        reward: 40,
        created_at: "2026-12-10T10:00:01Z",
      },
    ]);
    expect(local[0]!.id).not.toBe(stored[0]!.id);
    expect(sig({ ...base, claims: [...base.claims, ...local] })).toBe(
      sig({ ...base, claims: [...stored, ...base.claims] }),
    );
  });
  it("die vorläufige Einladungsprämie (lokal 50, referrer leer) und die gespeicherte Zeile ergeben dieselbe Signatur", () => {
    const base = world();
    const local = referralClaims([
      { id: "local-x", referrer_seed: "", referee_seed: ME, reward: 50, created_at: T },
    ]); // as Game.tsx adds it after claim_invite
    const stored = referralClaims([
      { id: "r-9", referrer_seed: NB, referee_seed: ME, reward: 50, created_at: T },
    ]);
    expect(sig({ ...base, claims: [...base.claims, ...local] })).toBe(
      sig({ ...base, claims: [...base.claims, ...stored] }),
    );
  });
  it("korrigiert die gespeicherte Zeile einen lokal geschätzten Betrag, ändert sich die Signatur (ein Abgleich, der den echten Stand holt)", () => {
    const base = world();
    const local = [
      ...base.claims,
      { id: "local-1", seed_id: ME, quest: "visit:x", reward: 40, created_at: T },
    ];
    const stored = [
      ...base.claims,
      { id: "real-1", seed_id: ME, quest: "visit:x", reward: 50, created_at: T },
    ];
    expect(sig({ ...base, claims: local })).not.toBe(sig({ ...base, claims: stored }));
  });
});

describe("T35/T38 Zahlen: Vorzeichen, Null, fehlende Beträge, große Summen", () => {
  it("T35 negative Kosten (Ankauf ist eine Einnahme) gehen mit Vorzeichen ein; Betrag 0 zählt als Zeile", () => {
    const l = {
      ...empty(),
      purchases: [
        purchase(ME, 300),
        purchase(ME, -12, "ankauf:20261209"),
        purchase(ME, -8, "ankauf:20261210"),
        purchase(ME, 0, "waage1"),
      ],
    };
    expect(sig(l)).toBe("p4:280|g0:0|e0:0|w0:0|m0:0|c0:0");
  });
  it("T35 ein fehlender oder unbrauchbarer Betrag eines lokalen Eintrags zählt als 0 – die Zeile zählt trotzdem", () => {
    const rows = [
      { seed_id: ME },
      { seed_id: ME, cost: null },
      { seed_id: ME, cost: undefined },
      { seed_id: ME, cost: Number.NaN },
      { seed_id: ME, cost: Number.POSITIVE_INFINITY },
      { seed_id: ME, cost: 7 },
    ];
    expect(
      sig({
        ...empty(),
        purchases: rows,
        moves: [{ seed_id: ME }],
        claims: [{ seed_id: ME, reward: null }],
      }),
    ).toBe("p6:7|g0:0|e0:0|w0:0|m1:0|c1:0");
    expect(sig({ ...empty(), gifts: [{ to_seed: ME }, { from_seed: ME, amount: null }] })).toBe(
      "p0:0|g2:0|e0:0|w0:0|m0:0|c0:0",
    );
  });
  it("eine Summe von 0 erscheint nie als «-0»", () => {
    expect(sig({ ...empty(), gifts: [gift(ME, NB, 0)] })).toBe("p0:0|g1:0|e0:0|w0:0|m0:0|c0:0");
    expect(sig({ ...empty(), purchases: [purchase(ME, -5), purchase(ME, 5)] })).toBe(
      "p2:0|g0:0|e0:0|w0:0|m0:0|c0:0",
    );
  });
  it("T38 Beträge am Höchstwert des Datenbanktyps (integer) und sehr viele Zeilen: exakte Summe, in jeder Reihenfolge", () => {
    const INT_MAX = 2_147_483_647,
      n = 4000;
    const rows = Array.from({ length: n }, (_, i) => purchase(ME, i % 2 ? INT_MAX : INT_MAX - 1));
    const expected = BigInt(n / 2) * BigInt(INT_MAX) + BigInt(n / 2) * BigInt(INT_MAX - 1);
    expect(expected < BigInt(Number.MAX_SAFE_INTEGER)).toBe(true);
    const a = sig({ ...empty(), purchases: rows }),
      b = sig({ ...empty(), purchases: [...rows].reverse() });
    expect(a).toBe(`p${n}:${expected}|g0:0|e0:0|w0:0|m0:0|c0:0`);
    expect(b).toBe(a);
    // the whole range of the type times a million rows still lies inside the safe integers
    expect(BigInt(INT_MAX) * 1_000_000n < BigInt(Number.MAX_SAFE_INTEGER)).toBe(true);
  });
  it("die Beträge sind in allen elf Tabellen ganze Zahlen (integer NOT NULL) – die Annahme hinter der exakten Summe", () => {
    const dir = new URL("../../drizzle/migrations/", import.meta.url);
    const files = readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .map((f) => readFileSync(new URL(f, dir), "utf8"));
    const col: [string, string][] = [
      ["purchases", "cost"],
      ["gifts", "amount"],
      ["encounters", "cost"],
      ["twin_works", "cost"],
      ["building_moves", "cost"],
      ["quest_claims", "reward"],
      ["market_sales", "reward"],
      ["referrals", "reward"],
      ["village_visits", "reward"],
      ["wonder_finds", "reward"],
      ["princely_tasks", "reward"],
    ];
    for (const [table, column] of col) {
      const create = new RegExp(`CREATE TABLE (IF NOT EXISTS )?public\\.${table} \\(`);
      const sql = files.find((f) => create.test(f));
      expect(sql, `CREATE TABLE ${table}`).toBeDefined();
      const start = sql!.search(create);
      const body = sql!.slice(start, sql!.indexOf(");", start));
      expect(body, `${table}.${column}`).toMatch(
        new RegExp(`\\b${column} integer NOT NULL DEFAULT \\d+`),
      );
      // and no later migration changes the column's type
      const retype = new RegExp(
        `ALTER TABLE (ONLY )?public\\.${table}\\s+ALTER COLUMN "?${column}"?\\s+(SET DATA )?TYPE`,
        "i",
      );
      expect(
        files.some((f) => retype.test(f)),
        `${table}.${column} retyped`,
      ).toBe(false);
    }
  });
});

describe("Eigenschaft über zufällige Abläufe: die Signatur ändert sich genau dann, wenn sich die eigenen Kassenzeilen ändern", () => {
  /** What village_balance_walk reads for one village from these six lists, computed independently of the signature. */
  const ownLedger = (v: string, l: Lists) => {
    const rows: number[] = [];
    for (const p of l.purchases) if (p.seed_id === v) rows.push(-p.cost);
    for (const e of l.encounters) if (e.seed_id === v) rows.push(-e.cost);
    for (const w of l.works) if (w.seed_id === v) rows.push(-w.cost);
    for (const m of l.moves) if (m.seed_id === v) rows.push(-m.cost);
    for (const g of l.gifts)
      if (g.to_seed === v || g.from_seed === v) rows.push(g.to_seed === v ? g.amount : -g.amount);
    for (const c of l.claims) if (c.seed_id === v) rows.push(c.reward);
    return { count: rows.length, net: rows.reduce((a, b) => a + b, 0) };
  };
  it("3 Karten × 400 Schritte: fremde Zeilen, Umsortieren, Neuladen und Löschen fremder Dörfer lösen nie aus; jede eigene Zeile löst aus", () => {
    let seedNo = 20261210;
    const rnd = () => {
      seedNo = (seedNo * 1664525 + 1013904223) >>> 0;
      return seedNo / 2 ** 32;
    };
    const pick = <X>(xs: X[]) => xs[Math.floor(rnd() * xs.length)]!;
    let ownSteps = 0,
      foreignSteps = 0;
    for (let map = 0; map < 3; map++) {
      let l = world();
      let villages = [ME, NB, FAR, "v4", "v5", "v6"];
      for (let step = 0; step < 400; step++) {
        const before = sig(l),
          ledgerBefore = ownLedger(ME, l);
        const who = pick(villages),
          other = pick(villages.filter((x) => x !== who)),
          amt = Math.floor(rnd() * 400) - (rnd() < 0.1 ? 60 : 0);
        const op = Math.floor(rnd() * 10);
        if (op === 0) l = { ...l, purchases: [...l.purchases, purchase(who, amt)] };
        else if (op === 1) l = { ...l, gifts: [...l.gifts, gift(who, other, Math.abs(amt))] };
        else if (op === 2)
          l = { ...l, encounters: [...l.encounters, enc(who, Math.abs(amt) % 60)] };
        else if (op === 3) l = { ...l, works: [...l.works, work(who, other, Math.abs(amt))] };
        else if (op === 4) l = { ...l, moves: [...l.moves, move(who, 50)] };
        else if (op === 5) l = { ...l, claims: [...l.claims, claim(who, Math.abs(amt))] };
        else if (op === 6)
          l = {
            purchases: [...l.purchases].reverse(),
            gifts: [...l.gifts].sort(() => rnd() - 0.5),
            encounters: l.encounters.map((x) => ({ ...x })),
            works: [...l.works].reverse(),
            moves: l.moves.map((x) => ({ ...x })),
            claims: [...l.claims].reverse(),
          };
        else if (op === 7)
          l = {
            ...l,
            purchases: snapRows(
              l.purchases.map((x) => ({ ...x })),
              () => true,
            ),
            gifts: mergeRows(
              l.gifts.map((x) => ({ ...x })),
              l.gifts,
              () => true,
            ),
          };
        else if (op === 8 && villages.length > 3) {
          const gone = pick(villages.filter((x) => x !== ME));
          villages = villages.filter((x) => x !== gone);
          l = {
            purchases: withoutSeed(l.purchases, gone, "seed_id"),
            gifts: detachSeed(l.gifts, gone, [], ["from_seed", "to_seed"]),
            encounters: withoutSeed(l.encounters, gone, "seed_id"),
            works: detachSeed(l.works, gone, ["seed_id"], ["partner_id"]),
            moves: withoutSeed(l.moves, gone, "seed_id"),
            claims: l.claims.filter((c) => c.seed_id !== gone),
          };
        } else villages = [...villages, `v${villages.length + step + 10}`];
        const after = sig(l),
          ledgerAfter = ownLedger(ME, l);
        const ownChanged =
          ledgerAfter.count !== ledgerBefore.count || ledgerAfter.net !== ledgerBefore.net;
        if (ownChanged) ownSteps++;
        else foreignSteps++;
        expect(after !== before, `map ${map} step ${step} op ${op}`).toBe(ownChanged);
        // and the signature's totals are the ledger's: same number of rows, same net amount (purchases etc. are expenses)
        const parts = Object.fromEntries(
          after.split("|").map((x) => {
            const m = /^([a-z])(\d+):(-?\d+)$/.exec(x)!;
            return [m[1], { n: Number(m[2]), s: Number(m[3]) }];
          }),
        ) as Record<string, { n: number; s: number }>;
        expect(
          parts["p"]!.n +
            parts["g"]!.n +
            parts["e"]!.n +
            parts["w"]!.n +
            parts["m"]!.n +
            parts["c"]!.n,
        ).toBe(ledgerAfter.count);
        expect(
          parts["g"]!.s +
            parts["c"]!.s -
            parts["p"]!.s -
            parts["e"]!.s -
            parts["w"]!.s -
            parts["m"]!.s,
        ).toBe(ledgerAfter.net);
      }
    }
    expect(ownSteps).toBeGreaterThan(100); // both kinds of step really occurred
    expect(foreignSteps).toBeGreaterThan(400);
  });
});
