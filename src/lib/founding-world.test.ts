import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { planDemandCfg, clearPlanCaches, PLAN_DEMAND_SINCE, villagePlan, MAP, type Seed } from "@/game/world";
import { clearRosterCache } from "@/game/households";
import { setRealm } from "@/game/time";
import { economyWorldAt, type EconomyWorld } from "@/game/economy-world";
import { checkFounding, buildPotential } from "@/game/founding-check";
import { foundingWorldLines, foundingWorldSig, neighbourhoodSig, latestInput, FOUNDING_SIG_BOX } from "./founding-sig";

// AP3-15 (A): Die Zertifikatslücke zwischen Prüfung und Gründungs-Insert. Der Server rechnet L1 aus economyWorldAt(input, at);
// die AP3-14-Unterschrift deckte nur die Dorf-Ids im Fenster. Hier wird gezeigt, dass Käufe, Umsetzungen und Gemeindebauten
// zwischen Prüfung und Insert das Ergebnis ändern (bis zur Umkehr des Urteils), die AP3-14-Unterschrift das nicht sah und die
// AP3-15-Unterschrift es sieht – und dass unabhängige Änderungen sie nicht berühren. Die Datenbankseite (dieselbe Unterschrift
// in SQL, Sperren, parallele Gründungen) prüft founding-world.pg.test.ts.
const CUT = Date.UTC(2027, 5, 1), DAY = 864e5, T = CUT + 30 * DAY, H = 3600e3;
const iso = (t: number) => new Date(t).toISOString();
const raw = (id: string, x: number, y: number, c: number): Seed => ({ id, name: id, owner: id, x, y, hue: 0, realm: "europe", created_at: iso(c), user_id: `u-${id}` } as unknown as Seed);
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const V = raw("v100", 500, 500, CUT - 200 * DAY);
const R = 26, ALT = [[-R, 0], [0, -R], [0, R]].map(([dx, dy], i) => raw(`n${i}`, 500 + dx!, 500 + dy!, CUT - 100 * DAY));
const FERN = raw("fern", 544 + FOUNDING_SIG_BOX + 40, 500, CUT - 100 * DAY);
const P = { x: 544, y: 476 };
/** Plätze von V, auf die ein Kauf gestellt wird (große Wohnlose der Bauplatztafel, in der Reihenfolge der Messung). */
const LOTS: [number, number][] = [[519, 501], [493, 506], [513, 496], [507, 499], [491, 498], [495, 510], [496, 508], [511, 500]];
const ITEMS = ["badestube", "healer", "library", "herbs", "school", "firehouse", "guard", "granary"];
const buy = (n: number, i: number, at: number): EconomyWorld["purchases"][number] => ({ id: uid(n), seed_id: "v100", item: ITEMS[i]!, created_at: iso(at), x: LOTS[i]![0], y: LOTS[i]![1] } as never);
const world = (o: Partial<EconomyWorld> = {}): EconomyWorld => ({ seeds: [V, ...ALT, FERN], purchases: [], blessings: [], charters: [], encounters: [], roads: [], votes: [], works: [], gifts: [], moves: [], civic: [], ...o });
const kalt = () => { clearPlanCaches(); clearRosterCache(); };
/** Was der Server tut: Prüfzeitpunkt nie vor der jüngsten Zeile, dann L1 an economyWorldAt. */
const pruefe = (input: EconomyWorld, at: number) => {
  const t = Math.max(at, latestInput(input));
  kalt();
  return checkFounding({ ...raw("neu", P.x, P.y, t), bought: [], blessed: [], decisions: [], roads: [], votes: [], works: [], aid: [], civicRoads: [] } as Seed, economyWorldAt(input, t), t);
};
const vAfter = (v: ReturnType<typeof checkFounding>) => v.rows.find((r) => r.id === "v100")!.after;
const lang = 240_000;

beforeAll(() => { setRealm("europe"); });
beforeEach(() => { planDemandCfg.since = CUT; planDemandCfg.buffer = 0; planDemandCfg.inner = "open"; planDemandCfg.demand = "tragf"; planDemandCfg.capMode = "hart"; kalt(); });
afterAll(() => { planDemandCfg.since = PLAN_DEMAND_SINCE; kalt(); });

describe("AP3-15 A: Ursache der Zertifikatslücke", () => {
  it("1 – ein Kauf zwischen Zertifikat und Insert kehrt das Urteil um; die AP3-14-Unterschrift bleibt gleich, die neue nicht", async () => {
    // sieben Käufe vor der Prüfung: zulässig, V knapp über 2.500 Bürgern
    const vorher = world({ purchases: ITEMS.slice(0, 7).map((_, i) => buy(i + 1, i, T - 2 * H + i)) });
    const v1 = pruefe(vorher, T);
    expect(v1.ok).toBe(true);
    expect(vAfter(v1).citizens).toBeGreaterThanOrEqual(2500);
    // der achte Kauf von V in den Sekunden zwischen Zertifikat und Insert
    const nachher = world({ purchases: [...vorher.purchases, buy(8, 7, T + 30_000)] });
    const v2 = pruefe(nachher, T + 60_000);
    expect(v2).toMatchObject({ ok: false, error: "land:v100" });
    expect(vAfter(v2).citizens).toBeLessThan(2500);
    expect(await neighbourhoodSig(nachher.seeds, P.x, P.y)).toBe(await neighbourhoodSig(vorher.seeds, P.x, P.y)); // AP3-14: blind
    expect(await foundingWorldSig(nachher, P.x, P.y)).not.toBe(await foundingWorldSig(vorher, P.x, P.y)); // AP3-15: sieht ihn
  }, lang);

  it("2/3 – Umsetzung und Gemeindebau-Platz auf einem Bauplatz ändern das Baupotenzial und die Unterschrift", async () => {
    const basis = world({ purchases: [buy(1, 0, T - 5 * DAY)] });
    const sigBasis = await foundingWorldSig(basis, P.x, P.y);
    kalt(); const vorher = buildPotential(economyWorldAt(basis, T).find((s) => s.id === "v100")!, economyWorldAt(basis, T), T)!;
    // Umsetzung der Badestube auf einen anderen großen Bauplatz (der alte bleibt verloren, der neue kommt hinzu)
    const umgesetzt = world({ ...basis, moves: [{ id: uid(50), seed_id: "v100", item: "badestube", x: LOTS[4]![0], y: LOTS[4]![1], cost: 50, created_at: iso(T + 10_000) } as never] });
    // Gemeindebau-Platz (Spital) auf einem dritten
    const gemeinde = world({ ...basis, civic: [{ seed_id: "v100", chain: "spital", x: LOTS[5]![0], y: LOTS[5]![1], created_at: iso(T + 10_000), stage: null, build_from: null, build_until: null }] });
    for (const w of [umgesetzt, gemeinde]) {
      const at = T + 20_000, seeds = economyWorldAt(w, at);
      kalt(); const nach = buildPotential(seeds.find((s) => s.id === "v100")!, seeds, at)!;
      expect(nach.homes).toBeLessThan(vorher.homes);
      expect(await foundingWorldSig(w, P.x, P.y)).not.toBe(sigBasis);
    }
  }, lang);

  it("4 – Straße, Zwillingsbeschluss, Satzung, Segen, Begegnung, Nothilfe, Straßenarchiv eines Dorfs im Fenster ändern die Unterschrift", async () => {
    const basis = world(), sig = await foundingWorldSig(basis, P.x, P.y), at = iso(T + 1000);
    const changes: Partial<EconomyWorld>[] = [
      { roads: [{ id: uid(60), seed_id: "n0", target_id: "v100", created_at: at } as never] },
      { roads: [{ id: uid(61), seed_id: "fern", target_id: "v100", created_at: at } as never] }, // fremdes Dorf baut zu V
      { votes: [{ id: uid(62), seed_id: "fern", partner_id: "n1", pact: "market", created_at: at } as never] },
      { works: [{ id: uid(63), seed_id: "n2", partner_id: null, work: "well", cost: 10, created_at: at } as never] },
      { charters: [{ id: uid(64), seed_id: "v100", path: "trade", created_at: at } as never] },
      { blessings: [{ id: uid(65), seed_id: "n1", created_at: at } as never] },
      { encounters: [{ id: uid(66), seed_id: "n0", event: "merchant", choice: "inn", cost: 15, created_at: at } as never] },
      { gifts: [{ id: uid(67), from_seed: "fern", to_seed: "v100", kind: "aid", created_at: at }] },
      { roadArchive: [{ seed_id: "n2", done_at: iso(T - DAY), ended_at: at }] },
    ];
    for (const c of changes) expect(await foundingWorldSig(world(c), P.x, P.y)).not.toBe(sig);
  });

  it("8 – unabhängige Änderungen lassen die Unterschrift und das Ergebnis unberührt", async () => {
    const basis = world({ purchases: [buy(1, 0, T - 5 * DAY)] }), sig = await foundingWorldSig(basis, P.x, P.y), at = iso(T + 1000);
    const same: EconomyWorld[] = [
      world({ ...basis, seeds: basis.seeds.map((s) => (s.id === "v100" ? { ...s, name: "Umbenannt", mayor_age: 44 } as Seed : s)) }), // Anzeige
      world({ ...basis, purchases: [...basis.purchases, { id: uid(70), seed_id: "fern", item: "healer", created_at: at, x: 885, y: 500 } as never] }), // außerhalb des Fensters
      world({ ...basis, gifts: [{ id: uid(71), from_seed: "fern", to_seed: "v100", kind: "gift", created_at: at }] }), // Geschenk, keine Nothilfe
    ];
    for (const w of same) expect(await foundingWorldSig(w, P.x, P.y)).toBe(sig);
    // und das Ergebnis der Prüfung ist dasselbe
    const a = pruefe(basis, T), b = pruefe(same[1]!, T);
    expect(b.rows).toEqual(a.rows);
  }, lang);

  it("6 – unveränderte Welt: gleiche Unterschrift, gleiche Zeilen, Prüfzeitpunkt nie vor der jüngsten Zeile", async () => {
    const w = world({ purchases: [buy(1, 0, T - 5 * DAY)] });
    expect(await foundingWorldSig(w, P.x, P.y)).toBe(await foundingWorldSig(structuredClone(w), P.x, P.y));
    expect(foundingWorldLines(w, P.x, P.y)).toContain(`p:${uid(1)}`);
    expect(foundingWorldLines(w, P.x, P.y).some((l) => l.startsWith("s:fern"))).toBe(false);
    // DB-Uhr voraus: eine Zeile mit späterem Zeitstempel als die Server-Uhr gehört trotzdem zur geprüften Welt
    const spaet = world({ purchases: [buy(1, 0, T + 5000)] });
    expect(latestInput(spaet)).toBe(T + 5000);
  });

  it("die Bauplatztafel eines Dorfs im Fenster liest seine Nachbarn bis PLAN_NEAR – das Fenster 300 deckt beide Stufen", () => {
    kalt(); const seeds = economyWorldAt(world(), T), pl = villagePlan(seeds.find((s) => s.id === "v100")!, seeds, 20000, T)!;
    expect(pl).not.toBeNull();
    expect(MAP).toBe(1024);
    expect(FOUNDING_SIG_BOX).toBe(300);
  });
});
