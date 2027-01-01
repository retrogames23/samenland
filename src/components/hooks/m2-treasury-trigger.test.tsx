// @vitest-environment jsdom
// M2 (Kassenabgleich-Paket): der Kassenabgleich des eigenen Dorfs hängt an der Signatur der EIGENEN Kassenzeilen
// (src/lib/treasury-signature.ts), nicht mehr an den sechs Listen der ganzen Karte.
// Der echte useTreasurySync läuft hier zusammen mit den Listen, wie Game.tsx sie führt (dieselben Umformungen für
// Realtime-Zeilen, Neuladungen und gelöschte Dörfer). Ersetzt ist nur der Server: er rechnet den Kassenstand aus seinen
// eigenen Zeilen, so wie village_balance_walk sie für ein Dorf summiert. Geprüft wird deshalb nicht nur, ob abgeglichen
// wird, sondern ob der bestätigte Kassenstand, den der Spieler sieht, danach stimmt.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { useMemo, useRef, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { Seed } from "@/game/world";
import type { Purchase } from "@/game/economy";
import type { Gift } from "@/game/gifts";
import type { QuestClaim } from "@/game/quests";
import { detachSeed, snapRows, withoutSeed } from "@/game/realtime";
import { princelyClaims, type PrincelyRow } from "@/game/princely";
import { wonderClaims } from "@/game/wonders";
import { confirmedBalance } from "@/lib/treasury-confirmed";
import { NOTHING_LATE, SyncTrigger, treasurySignature } from "@/lib/treasury-signature";

const settle = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@/lib/treasury.functions", () => ({ settleTreasury: settle }));
vi.mock("@/lib/fresh-auth", () => ({
  fresh: <A extends unknown[], R>(f: (...a: A) => Promise<R>) => f,
}));
const { useTreasurySync } = await import("./useTreasurySync");

const ME = "village-me",
  NB = "village-neighbour",
  FAR = "village-far",
  USER = "user-1";
const T = "2026-12-10T10:00:00Z",
  START = 1000,
  MIN = 60_000;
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
const seed = (sid: string, user: string | null, name = sid) =>
  ({
    id: sid,
    user_id: user,
    name,
    realm: "europe",
    x: 1,
    y: 1,
    created_at: "2026-10-01T00:00:00Z",
  }) as unknown as Seed;

/** The server's own rows — the truth. Its balance is what village_balance_walk sums for a village from these tables. */
const server: Lists = {
  purchases: [],
  gifts: [],
  encounters: [],
  works: [],
  moves: [],
  claims: [],
};
const balanceOf = (v: string) =>
  START -
  server.purchases.filter((r) => r.seed_id === v).reduce((a, r) => a + r.cost, 0) -
  server.encounters.filter((r) => r.seed_id === v).reduce((a, r) => a + r.cost, 0) -
  server.works.filter((r) => r.seed_id === v).reduce((a, r) => a + r.cost, 0) -
  server.moves.filter((r) => r.seed_id === v).reduce((a, r) => a + r.cost, 0) +
  server.gifts.reduce(
    (a, g) => a + (g.to_seed === v ? g.amount : g.from_seed === v ? -g.amount : 0),
    0,
  ) +
  server.claims.filter((r) => r.seed_id === v).reduce((a, r) => a + r.reward, 0);
const answerFor = (v: string) => ({
  seed: v,
  balance: balanceOf(v),
  daily: 0,
  population: 0,
  earned: 0,
  active: true,
  settled: true,
  pending: false,
  receipts: {},
  roadArchive: [],
});

/** The lists and the wiring of Game.tsx: map-wide state, the signature in a memo, the sync on the signature. */
const MAP = "europe";
function useGame(start: { seeds: Seed[]; lists: Lists; mine: string; late?: boolean }) {
  const [seeds, setSeeds] = useState(start.seeds);
  const [mine, setMine] = useState(start.mine);
  const [purchases, setPurchases] = useState(start.lists.purchases);
  const [gifts, setGifts] = useState(start.lists.gifts);
  const [encounters, setEncounters] = useState(start.lists.encounters);
  const [works, setWorks] = useState(start.lists.works);
  const [moves, setMoves] = useState(start.lists.moves);
  const [claims, setClaims] = useState(start.lists.claims);
  const my = seeds.find((s) => s.id === mine);
  const treasurySig = useMemo(
    () => treasurySignature(my?.id, { purchases, gifts, encounters, works, moves, claims }),
    [my?.id, purchases, gifts, encounters, works, moves, claims],
  );
  const [late, setLate] = useState(start.late ? NOTHING_LATE : { g: MAP, m: MAP, c: MAP });
  const trigger = useRef(new SyncTrigger());
  const sync = useTreasurySync(my, USER, [trigger.current.key(my?.id, MAP, treasurySig, late)]);
  // the same reducers as the realtime handlers and loads of Game.tsx
  const add =
    <R extends { id: string }>(set: (f: (s: R[]) => R[]) => void) =>
    (n: R) =>
      set((s) => (s.some((x) => x.id === n.id) ? s : [...s, n]));
  return {
    ...sync,
    treasurySig,
    my,
    rt: {
      purchase: add(setPurchases),
      gift: add(setGifts),
      encounter: add(setEncounters),
      move: add(setMoves),
    },
    addWork: (n: Work) => setWorks((s) => [...s, n]),
    addClaims: (n: QuestClaim[]) => setClaims((c) => [...c, ...n]),
    setClaims,
    /** refreshPop: seeds and the population inputs replaced by full snapshots — new arrays, new objects */
    refreshPop: (order: "same" | "reversed" = "same") => {
      const copy = <R,>(rows: R[]) => {
        const c = rows.map((r) => ({ ...r }));
        return order === "reversed" ? c.reverse() : c;
      };
      setSeeds((s) => snapRows(copy(s), () => true));
      setEncounters((s) => snapRows(copy(s), () => true));
      setWorks((s) => snapRows(copy(s), () => true));
      setPurchases((s) => snapRows(copy(s), () => true));
    },
    /** seeds DELETE of another village, as the realtime handler applies it */
    villageDeleted: (gone: string) => {
      setSeeds((s) => s.filter((x) => x.id !== gone));
      setEncounters((r) => withoutSeed(r, gone, "seed_id"));
      setWorks((r) => detachSeed(r, gone, ["seed_id"], ["partner_id"]));
      setPurchases((r) => withoutSeed(r, gone, "seed_id"));
      setGifts((r) => detachSeed(r, gone, [], ["from_seed", "to_seed"]));
    },
    rename: (sid: string, name: string) =>
      setSeeds((s) => s.map((x) => (x.id === sid ? ({ ...x, name } as Seed) : x))),
    setMine,
    /** the lists a map load brings after the village: rows and arrival in one step, as Game.tsx sets them */
    arrive: (l: Partial<Pick<Lists, "gifts" | "moves" | "claims">>) => {
      if (l.gifts) (setGifts(l.gifts), setLate((x) => ({ ...x, g: MAP })));
      if (l.moves) (setMoves(l.moves), setLate((x) => ({ ...x, m: MAP })));
      if (l.claims) (setClaims(l.claims), setLate((x) => ({ ...x, c: MAP })));
    },
  };
}

const settleAll = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
  await vi.advanceTimersByTimeAsync(0);
  for (let i = 0; i < 12; i++) await Promise.resolve();
};
const flush = () => act(settleAll);
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
    await settleAll();
  });
const syncs = () => settle.mock.calls.length;

let visibility: DocumentVisibilityState = "visible";
beforeEach(() => {
  vi.useFakeTimers();
  serial = 0;
  for (const k of Object.keys(server) as (keyof Lists)[]) server[k].length = 0;
  settle.mockReset();
  settle.mockImplementation(async ({ data }: { data: { seed: string } }) => answerFor(data.seed));
  visibility = "visible";
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** A map with three villages; the server and the client start with the same rows. */
function mount() {
  server.purchases.push(purchase(ME, 120), purchase(NB, 500));
  server.gifts.push(gift(NB, ME, 50));
  server.encounters.push(enc(ME, 15));
  server.works.push(work(ME, NB, 200));
  server.claims.push(claim(ME, 40));
  const lists: Lists = {
    purchases: [...server.purchases],
    gifts: [...server.gifts],
    encounters: [...server.encounters],
    works: [...server.works],
    moves: [],
    claims: [...server.claims],
  };
  return renderHook(() =>
    useGame({ seeds: [seed(ME, USER), seed(NB, "user-2"), seed(FAR, "user-3")], lists, mine: ME }),
  );
}
const shown = (h: ReturnType<typeof mount>) => confirmedBalance(h.result.current.accounting, ME);

describe("M2: fremde Änderungen lösen keinen Kassenabgleich aus, eigene immer", () => {
  it("Ausgangslage: ein Abgleich beim Start, der bestätigte Stand ist der des Servers", async () => {
    const h = mount();
    await flush();
    expect(syncs()).toBe(1);
    expect(shown(h)).toBe(START - 120 + 50 - 15 - 200 + 40);
    expect(h.result.current.treasurySig).toBe("p1:120|g1:50|e1:15|w1:200|m0:0|c1:40");
  });

  it("T15 eine fremde Zeile in jeder der sechs Quellen: kein Abgleich – und der gezeigte Stand bleibt der richtige", async () => {
    const h = mount();
    await flush();
    const before = shown(h);
    const foreign: (() => void)[] = [
      () => {
        const r = purchase(NB, 900);
        server.purchases.push(r);
        h.result.current.rt.purchase(r);
      },
      () => {
        const r = gift(NB, FAR, 70);
        server.gifts.push(r);
        h.result.current.rt.gift(r);
      },
      () => {
        const r = enc(FAR, 20);
        server.encounters.push(r);
        h.result.current.rt.encounter(r);
      },
      () => {
        const r = work(FAR, NB, 300);
        server.works.push(r);
        h.result.current.addWork(r);
      },
      () => {
        const r = move(NB, 50);
        server.moves.push(r);
        h.result.current.rt.move(r);
      },
      () => {
        const r = claim(FAR, 100);
        server.claims.push(r);
        h.result.current.addClaims([r]);
      },
    ];
    for (const change of foreign) {
      await act(async () => {
        change();
        await settleAll();
      });
      expect(syncs()).toBe(1);
      expect(shown(h)).toBe(before);
      expect(shown(h)).toBe(balanceOf(ME)); // nothing was missed: the server says the same
    }
  });

  it("T16 eine eigene Zeile in jeder der sechs Quellen: genau ein Abgleich, danach zeigt die Truhe den neuen Stand", async () => {
    const h = mount();
    await flush();
    const own: [() => void, number][] = [
      [
        () => {
          const r = purchase(ME, 90);
          server.purchases.push(r);
          h.result.current.rt.purchase(r);
        },
        -90,
      ],
      [
        () => {
          const r = gift(ME, FAR, 25);
          server.gifts.push(r);
          h.result.current.rt.gift(r);
        },
        -25,
      ],
      [
        () => {
          const r = enc(ME, 15);
          server.encounters.push(r);
          h.result.current.rt.encounter(r);
        },
        -15,
      ],
      [
        () => {
          const r = work(ME, FAR, 150);
          server.works.push(r);
          h.result.current.addWork(r);
        },
        -150,
      ],
      [
        () => {
          const r = move(ME, 50);
          server.moves.push(r);
          h.result.current.rt.move(r);
        },
        -50,
      ],
      [
        () => {
          const r = claim(ME, 30);
          server.claims.push(r);
          h.result.current.addClaims([r]);
        },
        +30,
      ],
    ];
    let n = syncs(),
      balance = shown(h)!;
    for (const [change, delta] of own) {
      await act(async () => {
        change();
        await settleAll();
      });
      expect(syncs()).toBe(++n);
      balance += delta;
      expect(shown(h)).toBe(balance);
    }
  });

  it("T17 ein eingehendes Geschenk hebt den bestätigten Stand, ein ausgehendes senkt ihn – je ein Abgleich", async () => {
    const h = mount();
    await flush();
    const base = shown(h)!;
    await act(async () => {
      const r = gift(FAR, ME, 80);
      server.gifts.push(r);
      h.result.current.rt.gift(r);
      await settleAll();
    });
    expect(syncs()).toBe(2);
    expect(shown(h)).toBe(base + 80);
    await act(async () => {
      const r = gift(ME, NB, 30);
      server.gifts.push(r);
      h.result.current.rt.gift(r);
      await settleAll();
    });
    expect(syncs()).toBe(3);
    expect(shown(h)).toBe(base + 50);
  });

  it("T18 ein Geschenk zwischen zwei anderen Dörfern: kein Abgleich", async () => {
    const h = mount();
    await flush();
    await act(async () => {
      const r = gift(NB, FAR, 400);
      server.gifts.push(r);
      h.result.current.rt.gift(r);
      await settleAll();
    });
    expect(syncs()).toBe(1);
    expect(shown(h)).toBe(balanceOf(ME));
  });

  it("T19 das Gemeinschaftswerk des Partners (ich bin partner_id) belastet meine Truhe nicht und löst nichts aus", async () => {
    const h = mount();
    await flush();
    await act(async () => {
      const r = work(NB, ME, 200);
      server.works.push(r);
      h.result.current.addWork(r);
      await settleAll();
    });
    expect(syncs()).toBe(1);
    expect(shown(h)).toBe(balanceOf(ME));
  });

  it("T20/T21 fremder Wunderfund und fremder Erlass: nichts; der eigene Erlass löst erst mit der Erledigung aus und wird dann gutgeschrieben", async () => {
    const h = mount();
    await flush();
    const base = shown(h)!;
    const foreignFind = wonderClaims([
      {
        id: "o-1",
        seed_id: NB,
        site: "quelle",
        realm: "europe",
        first: true,
        reward: 100,
        created_at: T,
      },
    ]);
    const foreignDecree = princelyClaims([
      { id: "z-1", seed_id: FAR, step: 1, task: "build", reward: 150, accepted_at: T, done_at: T },
    ]);
    server.claims.push(...foreignFind, ...foreignDecree);
    await act(async () => {
      h.result.current.addClaims([...foreignFind, ...foreignDecree]);
      await settleAll();
    });
    expect(syncs()).toBe(1);
    const mineOpen: PrincelyRow = {
      id: "z-2",
      seed_id: ME,
      step: 1,
      task: "build",
      reward: 150,
      accepted_at: T,
      done_at: null,
    };
    await act(async () => {
      h.result.current.addClaims(princelyClaims([mineOpen]));
      await settleAll();
    }); // accepted, not done: no claim yet
    expect(syncs()).toBe(1);
    const done = princelyClaims([{ ...mineOpen, done_at: T }]);
    server.claims.push(...done);
    await act(async () => {
      h.result.current.addClaims(done);
      await settleAll();
    });
    expect(syncs()).toBe(2);
    expect(shown(h)).toBe(base + 150);
  });

  it("T22 ein fremdes Dorf wird gelöscht – seine Zeilen verschwinden, die Seiten meiner Geschenke und Werke werden leer: kein Abgleich, gleicher Stand", async () => {
    const h = mount();
    await flush();
    const base = shown(h);
    // what the database does for village NB (0159: CASCADE for its own rows, SET NULL for the counterpart columns)
    server.purchases.splice(
      0,
      server.purchases.length,
      ...withoutSeed(server.purchases, NB, "seed_id"),
    );
    server.gifts.splice(
      0,
      server.gifts.length,
      ...detachSeed(server.gifts, NB, [], ["from_seed", "to_seed"]),
    );
    server.works.splice(
      0,
      server.works.length,
      ...detachSeed(server.works, NB, ["seed_id"], ["partner_id"]),
    );
    await act(async () => {
      h.result.current.villageDeleted(NB);
      await settleAll();
    });
    expect(syncs()).toBe(1);
    expect(shown(h)).toBe(base);
    expect(balanceOf(ME)).toBe(base); // the received gift and the paid work still count
  });

  it("T23 inhaltsgleiche Neuladung (refreshPop: neue Arrays, neue Objekte, auch in anderer Reihenfolge; alle Dorf-Objekte ersetzt): kein Abgleich", async () => {
    const h = mount();
    await flush();
    const myBefore = h.result.current.my;
    await act(async () => {
      h.result.current.refreshPop("same");
      await settleAll();
    });
    await act(async () => {
      h.result.current.refreshPop("reversed");
      await settleAll();
    });
    expect(h.result.current.my).not.toBe(myBefore); // the Seed object really was replaced, as on every wake-up
    expect(syncs()).toBe(1);
    expect(shown(h)).toBe(balanceOf(ME));
  });

  it("T37 ein lokal vorgemerkter Eintrag wird beim Laden durch die gespeicherte Zeile ersetzt: ein Abgleich für die Gutschrift, keiner für den Austausch", async () => {
    const h = mount();
    await flush();
    const stored = claim(ME, 40);
    server.claims.push(stored);
    await act(async () => {
      h.result.current.addClaims([{ ...stored, id: "local-v-village-far" }]);
      await settleAll();
    });
    expect(syncs()).toBe(2);
    const balance = shown(h);
    await act(async () => {
      h.result.current.setClaims([...server.claims].reverse());
      await settleAll();
    }); // the load brings the stored ids
    expect(syncs()).toBe(2);
    expect(shown(h)).toBe(balance);
  });

  it("der Name des eigenen Dorfs ändert sich (neues Seed-Objekt, gleiche ID): kein Abgleich", async () => {
    const h = mount();
    await flush();
    await act(async () => {
      h.result.current.rename(ME, "Neuer Name");
      await settleAll();
    });
    expect(syncs()).toBe(1);
  });

  it("Dorfwechsel: für das neue Dorf wird sofort abgeglichen", async () => {
    server.purchases.push(purchase(ME, 120), purchase("village-lab", 300));
    const lists: Lists = {
      purchases: [...server.purchases],
      gifts: [],
      encounters: [],
      works: [],
      moves: [],
      claims: [],
    };
    const h = renderHook(() =>
      useGame({ seeds: [seed(ME, USER), seed("village-lab", USER)], lists, mine: ME }),
    );
    await flush();
    expect(confirmedBalance(h.result.current.accounting, ME)).toBe(START - 120);
    await act(async () => {
      h.result.current.setMine("village-lab");
      await settleAll();
    });
    expect(syncs()).toBe(2);
    expect(confirmedBalance(h.result.current.accounting, "village-lab")).toBe(START - 300);
    expect(confirmedBalance(h.result.current.accounting, ME)).toBeNull();
  });
});

describe("M2 ändert die Auslöser, nicht den Takt (seit M1: der Takt läuft nur im sichtbaren Tab)", () => {
  it("der Minutentakt läuft im sichtbaren Tab weiter und holt, was kein Auslöser gemeldet hat", async () => {
    const h = mount();
    await flush();
    expect(syncs()).toBe(1);
    for (let i = 0; i < 5; i++) await pass(MIN);
    expect(syncs()).toBe(6);
    // a booking the client has no row for (e.g. a tax day): the next tick shows it
    server.claims.push(claim(ME, 77));
    await pass(MIN);
    expect(shown(h)).toBe(balanceOf(ME));
  });

  it("M1: im verborgenen Tab ruht der Takt; bei der Rückkehr holt genau ein Abgleich nach, was kein Auslöser gemeldet hat", async () => {
    const h = mount();
    await flush();
    expect(syncs()).toBe(1);
    visibility = "hidden";
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await settleAll();
    });
    // a booking the client has no row for arrives while nobody looks
    server.claims.push(claim(ME, 77));
    for (let i = 0; i < 5; i++) await pass(MIN);
    expect(syncs()).toBe(1);
    visibility = "visible";
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await settleAll();
    });
    expect(syncs()).toBe(2);
    expect(shown(h)).toBe(balanceOf(ME));
    await pass(MIN);
    expect(syncs()).toBe(3);
  });

  it("eine fremde Zeile und eine Neuladung verschieben den Takt nicht: der nächste Abgleich kommt 60 s nach dem letzten Anlass, nicht später", async () => {
    const h = mount();
    await flush();
    await pass(40_000);
    await act(async () => {
      const r = purchase(NB, 900);
      server.purchases.push(r);
      h.result.current.rt.purchase(r);
      h.result.current.refreshPop();
      await settleAll();
    });
    expect(syncs()).toBe(1);
    await pass(19_000);
    expect(syncs()).toBe(1);
    await pass(1_000);
    expect(syncs()).toBe(2); // at 60 s from the start; formerly the foreign row reset the timer
  });

  it("eine eigene Zeile gleicht sofort ab und stellt den Takt neu – wie bisher", async () => {
    const h = mount();
    await flush();
    await pass(40_000);
    await act(async () => {
      const r = purchase(ME, 10);
      server.purchases.push(r);
      h.result.current.rt.purchase(r);
      await settleAll();
    });
    expect(syncs()).toBe(2);
    await pass(59_000);
    expect(syncs()).toBe(2);
    await pass(1_000);
    expect(syncs()).toBe(3);
  });

  it("mehrere eigene Zeilen während eines laufenden Abgleichs: coalescedRefresh bleibt – ein laufender und genau ein folgender", async () => {
    const h = mount();
    await flush();
    const held: (() => void)[] = [];
    settle.mockImplementation(
      ({ data }: { data: { seed: string } }) =>
        new Promise((res) => held.push(() => res(answerFor(data.seed)))),
    );
    for (const cost of [10, 20, 30]) {
      await act(async () => {
        const r = purchase(ME, cost);
        server.purchases.push(r);
        h.result.current.rt.purchase(r);
        await settleAll();
      });
    }
    expect(held).toHaveLength(1); // the first runs, the others wait behind it
    await act(async () => {
      held.shift()!();
      await settleAll();
    });
    expect(held).toHaveLength(1); // exactly one follow-up
    await act(async () => {
      held.shift()!();
      await settleAll();
    });
    expect(held).toHaveLength(0);
    expect(syncs()).toBe(3);
    expect(shown(h)).toBe(balanceOf(ME)); // and it carries all three purchases
  });

  it("Seitenstart: die Listen treffen nacheinander ein – höchstens ein laufender und ein folgender Abgleich, am Ende der richtige Stand", async () => {
    server.purchases.push(purchase(ME, 120));
    server.gifts.push(gift(NB, ME, 50));
    server.encounters.push(enc(ME, 15));
    server.claims.push(claim(ME, 40));
    server.moves.push(move(ME, 50));
    const held: (() => void)[] = [];
    settle.mockImplementation(
      ({ data }: { data: { seed: string } }) =>
        new Promise((res) => held.push(() => res(answerFor(data.seed)))),
    );
    const h = renderHook(() =>
      useGame({
        seeds: [seed(ME, USER)],
        lists: { purchases: [], gifts: [], encounters: [], works: [], moves: [], claims: [] },
        mine: ME,
      }),
    );
    await flush();
    await act(async () => {
      h.result.current.rt.encounter(server.encounters[0]!);
      await settleAll();
    });
    await act(async () => {
      h.result.current.rt.purchase(server.purchases[0]!);
      await settleAll();
    });
    await act(async () => {
      h.result.current.rt.gift(server.gifts[0]!);
      await settleAll();
    });
    await act(async () => {
      h.result.current.addClaims(server.claims);
      h.result.current.rt.move(server.moves[0]!);
      await settleAll();
    });
    expect(held).toHaveLength(1);
    await act(async () => {
      held.shift()!();
      await settleAll();
    });
    expect(held).toHaveLength(1);
    await act(async () => {
      held.shift()!();
      await settleAll();
    });
    expect(syncs()).toBe(2);
    expect(confirmedBalance(h.result.current.accounting, ME)).toBe(START - 120 + 50 - 15 + 40 - 50);
  });
});

describe("Laden der Karte: Geschenke, Umzüge und Belohnungen kommen nach dem Dorf an", () => {
  function load() {
    server.purchases.push(purchase(ME, 120));
    server.gifts.push(gift(NB, ME, 50), gift(ME, NB, 10));
    server.claims.push(claim(ME, 40));
    server.moves.push({ id: "mv1", seed_id: ME, cost: 50 } as (typeof server.moves)[number]);
    return renderHook(() =>
      useGame({
        seeds: [seed(ME, USER), seed(NB, "user-2")],
        lists: { purchases: [...server.purchases], gifts: [], encounters: [], works: [], moves: [], claims: [] },
        mine: ME,
        late: true,
      }),
    );
  }
  const arriveAll = (h: ReturnType<typeof load>) => {
    act(() => h.result.current.arrive({ moves: [...server.moves] }));
    act(() => h.result.current.arrive({ gifts: [...server.gifts] }));
    act(() => h.result.current.arrive({ claims: [...server.claims] }));
  };

  it("ein Abgleich statt zwei, und er zeigt schon den ganzen Stand", async () => {
    const h = load();
    await flush();
    arriveAll(h);
    await flush();
    expect(syncs()).toBe(1);
    expect(shown(h)).toBe(START - 120 + 50 - 10 + 40 - 50);
  });

  it("danach löst jede neue eigene Zeile dieser Quellen sofort aus", async () => {
    const h = load();
    await flush();
    arriveAll(h);
    await flush();
    const g = gift(NB, ME, 70);
    server.gifts.push(g);
    act(() => h.result.current.rt.gift(g));
    await flush();
    expect(syncs()).toBe(2);
    const c = claim(ME, 25);
    server.claims.push(c);
    act(() => h.result.current.addClaims([c]));
    await flush();
    expect(syncs()).toBe(3);
  });

  it("dieselbe Karte noch einmal gelesen: ein inzwischen eingegangenes Geschenk löst aus, gleiche Zeilen nicht", async () => {
    const h = load();
    await flush();
    arriveAll(h);
    await flush();
    act(() => h.result.current.arrive({ gifts: server.gifts.map((x) => ({ ...x })) }));
    await flush();
    expect(syncs()).toBe(1);
    server.gifts.push(gift(NB, ME, 70));
    act(() => h.result.current.arrive({ gifts: [...server.gifts] }));
    await flush();
    expect(syncs()).toBe(2);
  });

  it("kommt eine Liste nie an, löst eine neue eigene Zeile trotzdem aus", async () => {
    const h = load();
    await flush();
    const g = gift(NB, ME, 70);
    server.gifts.push(g);
    act(() => h.result.current.rt.gift(g));
    await flush();
    expect(syncs()).toBe(2);
  });

  it("ein anderes Dorf beginnt von vorn: die alte Karte gilt für die neue nicht als angekommen", () => {
    const t = new SyncTrigger();
    const all = { g: "europe", m: "europe", c: "europe" };
    expect(t.key(ME, "europe", "p1:9|g1:5|e0:0|w0:0|m0:0|c0:0", all)).toBe("p1:9|g-|e0:0|w0:0|m-|c-");
    expect(t.key(ME, "europe", "p1:9|g2:8|e0:0|w0:0|m0:0|c0:0", all)).toBe("p1:9|g2:8|e0:0|w0:0|m-|c-");
    expect(t.key(NB, "asia", "p0:0|g0:0|e0:0|w0:0|m0:0|c0:0", all)).toBe("p0:0|g-|e0:0|w0:0|m-|c-");
    expect(t.key(NB, "asia", "p0:0|g3:7|e0:0|w0:0|m0:0|c0:0", { ...all, g: "asia" })).toBe("p0:0|g-|e0:0|w0:0|m-|c-");
    expect(t.key(null, null, "", all)).toBe("");
  });
});

// Game.tsx is mounted by no component test: this reads its source, so the wiring used above cannot change unnoticed.
describe("Verdrahtung in Game.tsx und useTreasurySync", () => {
  const game = readFileSync(resolve(process.cwd(), "src/components/Game.tsx"), "utf8");
  const hook = readFileSync(
    resolve(process.cwd(), "src/components/hooks/useTreasurySync.ts"),
    "utf8",
  );
  it("die Signatur wird in einem useMemo aus den sechs Listen und der Dorf-ID gebildet und ist die einzige Abhängigkeit des Abgleichs", () => {
    expect(game).toContain(
      "const treasurySig = useMemo(() => treasurySignature(my?.id, { purchases, gifts, encounters, works, moves, claims }), [my?.id, purchases, gifts, encounters, works, moves, claims]);",
    );
    expect(game).toContain("useTreasurySync(my, userId, [syncTrigger.current.key(my?.id, my?.realm, treasurySig, late)])");
    // each late list reports its arrival together with its rows
    expect(game).toMatch(/setMoves\(rows as MoveRow\[\]\); setLate\(\(l\) => \(\{ \.\.\.l, m: realmRef\.current \}\)\);/);
    expect(game).toMatch(/setGifts\(.*\); setLate\(\(l\) => \(\{ \.\.\.l, g: r \}\)\);/);
    expect(game).toMatch(/setClaimsReady\(true\); setLate\(\(l\) => \(\{ \.\.\.l, c: r \}\)\);/);
    expect(game).not.toMatch(/useTreasurySync\(my, userId, \[purchases/);
  });
  it("der Abgleich hängt an der Dorf-ID statt am Dorf-Objekt; der Takt ist 60 s und läuft seit M1 über useVisiblePoll", () => {
    expect(hook).toContain("key: [my?.id, my?.user_id, userId, ...deps],");
    expect(hook).not.toMatch(/\[my, userId, \.\.\.deps\]/);
    expect(hook).toContain("export const TREASURY_EVERY_MS = 60_000;");
    expect(hook).toContain("every: TREASURY_EVERY_MS,");
    expect(hook).toContain("useVisiblePoll({");
    // one place decides about timers and visibility (visible-poll.ts): the hook has neither of its own
    expect(hook).not.toMatch(/setInterval|setTimeout|visibilityState|document\.hidden/);
    expect(hook).toContain("coalescedRefresh(");
  });
});
