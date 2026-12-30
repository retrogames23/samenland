// Validation tool of the offline simulation (simulation/validierung.ts + the SimConfig set-ups) on the immutability
// rule of world.ts seedGuard: every purchase, road and monument instalment replaces the village (copy-on-write), the
// model of the built rules reads the current village, and the guard stays on. Short runs — regular suite.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { clearStructureCaches, seedGuard, type Seed } from "./world";
import { householdsOf } from "./households";
import { roadsFor, townRank } from "./rank";
import { setRealm } from "./time";
import { MONUMENT_PRICES_NEW, monumentStepPrice } from "./monument-price";
import { FT2_1_SINCE, isTitleItem } from "./ft2-1";
import { GELDPAKET_SINCE, GELDPAKET_TEST } from "./geldpaket";
import type { BuiltOptions } from "./simulation/built";
import { simulate } from "./simulation/engine";
import { PROFILES, LOCATIONS } from "./simulation/profiles";
import { NEIGHBOUR_DISTANCE, PASSIVE_SOURCE, START, canonical, configHash, customScenario, d15Plan, deriveV2Stop, existingResult, runScenario, scenarios, type Scen } from "./simulation/validierung";
import type { SimConfig, SimResult } from "./simulation/types";

const DAY = 864e5, c0 = Date.parse(START), DAYS = 150;
const cfg: SimConfig = { profile: { ...PROFILES.regelmaessig, monumentsFrom: 0 }, charter: "farm", location: "grain", start: START, neighbourDistance: NEIGHBOUR_DISTANCE,
  days: DAYS, track: true, built: true, monumentPlan: d15Plan() };
/** The village as a new process would build it from the engine's own final purchase list — fresh objects throughout. */
const fresh = (r: SimResult): Seed[] => {
  const [x, y] = LOCATIONS["grain"]!.at;
  const s: Seed = { id: `00000000-sim-${cfg.profile.key}-farm-grain`, name: "Sim", owner: "sim", x, y, hue: 0, realm: "europe", user_id: "sim", created_at: new Date(c0).toISOString(),
    charter: { path: "farm", at: c0 + DAY }, bought: r.finalBought!.map((b) => ({ ...b })), roads: [{ target: "nb1", at: c0 + 14 * DAY }, { target: "nb2", at: c0 + 45 * DAY }], civicRoads: [{ at: c0 + 14 * DAY }, { at: c0 + 45 * DAY }] };
  const nb = (id: string, dx: number): Seed => ({ id, name: id, owner: "nb", x: x + dx, y, hue: 0, realm: "europe", created_at: new Date(c0 - 60 * DAY).toISOString() });
  return [s, nb("nb1", NEIGHBOUR_DISTANCE), nb("nb2", -NEIGHBOUR_DISTANCE)];
};

describe("simulation set-ups work copy-on-write (seedGuard stays on)", () => {
  let r: SimResult;
  beforeAll(() => { r = simulate(cfg); });

  it("the guard is on before, during and after a regular run — the tool never switches it off", () => {
    expect(seedGuard.on).toBe(true);
    simulate({ ...cfg, days: 20 });
    expect(seedGuard.on).toBe(true);
    for (const f of ["engine.ts", "built.ts", "diagnose.ts", "validierung.ts", "rank-metrics.ts"])
      expect(readFileSync(new URL(`./simulation/${f}`, import.meta.url), "utf8"), f).not.toMatch(/seedGuard\s*\.\s*on\s*=|import[^;]*\bseedGuard\b/);
  });
  it("monument instalments (D15 plan) are booked and every finished step stands on the village", () => {
    const steps = r.bought.filter((b) => /^(harvest|belfry)\d$/.test(b.item));
    expect(steps.length).toBeGreaterThanOrEqual(2);
    expect(r.ledger.some((l) => l.source.startsWith("mon:"))).toBe(true);
    for (const b of steps) expect(r.finalBought!.find((q) => q.item === b.item)?.at, b.item).toBe(c0 + b.day * DAY);
  });
  it("repeated purchases stay visible in full: every purchase of the run is on the final village, none lost, none twice", () => {
    const items = r.finalBought!.map((b) => b.item);
    for (const b of r.bought) expect(items, b.item).toContain(b.item);
    expect(new Set(items).size).toBe(items.length);
    expect(r.finalBought!.length).toBeGreaterThan(r.bought.length);            // the built model's own rows (Gemeindebau, Stiftung) are there too
  });
  it("roads are seen by the caches on the day they are opened", () => {
    const ways = (day: number) => r.track!.find((t) => t.day === day)!.ways;
    expect([ways(10), ways(20), ways(40), ways(50)]).toEqual([0, 1, 1, 2]);
  });
  it("the model of the built rules sees the changes: a Stiftung opens only after its Bau stands on the current village", () => {
    const waage = r.built!.civic.find((c) => c.item === "waage1")!;
    expect(waage.doneDay).not.toBeNull();
    expect(r.finalBought!.some((b) => b.item === "waage1")).toBe(true);
    const first = r.built!.stift.rows[0]!;
    expect(first, "a Stiftung was opened").toBeTruthy();
    expect(Date.parse(first.opened_at)).toBeGreaterThanOrEqual(c0 + waage.doneDay! * DAY);
  });
  it("the run reports what a fresh computation gives: households, citizens, rank and trade ways", () => {
    setRealm("europe");
    clearStructureCaches();
    GELDPAKET_TEST["europe"] = Infinity;                                        // the run plays without the Geldpaket, so does the fresh computation
    const seeds = fresh(r), now = c0 + DAYS * DAY, h = householdsOf(seeds[0]!, seeds, now), end = r.track!.at(-1)!;
    expect({ homes: r.households, citizens: r.population }).toEqual({ homes: h.length, citizens: h.reduce((n, q) => n + q.size, 0) });
    expect({ day: end.day, rank: end.rank, ways: end.ways }).toEqual({ day: DAYS, rank: townRank(seeds[0]!, seeds, now), ways: roadsFor(seeds[0]!, seeds, now) });
    delete GELDPAKET_TEST["europe"];
  });
  it("a second run in the same process gives the same result, byte for byte", () => expect(JSON.stringify(simulate(cfg))).toBe(JSON.stringify(r)));
  it("the rank track ends on the last simulated day and carries the metrics for every rank", () => {
    const odd = simulate({ ...cfg, days: 47 });
    expect(odd.track!.at(-1)!.day).toBe(47);
    expect(odd.rankMetrics![2]).toMatchObject({ firstReachedDay: odd.rankDays[2], endDay: 47, stillAtTargetAtEnd: true });
    expect(odd.rankMetrics![5]!.firstReachedDay).toBeNull();
    expect(simulate({ ...cfg, days: 47, track: false }).rankMetrics).toBeUndefined();
  });
});

describe("V2: the login stop is derived from the reference run", () => {
  const base: SimConfig = { profile: PROFILES.regelmaessig, charter: "farm", location: "grain", start: START, neighbourDistance: NEIGHBOUR_DISTANCE, days: 800, track: true, built: true, monumentPlan: d15Plan() };
  const s: Scen = { id: "T-V2-dorf", test: "V2", cfg: base, v2: { targetRank: 2, afterDays: 30, referenceDays: 60 } };
  it("stop day = the first day the reference run counts the target rank; the stopped run lasts afterDays longer", () => {
    const d = deriveV2Stop(s);
    expect(d.stopDay).toBe(d.reference.rankDays[2]);
    expect(d.cfg).toMatchObject({ loginUntil: d.stopDay, days: d.stopDay + 30 });
    expect(d.reference.config.loginUntil).toBeUndefined();
    expect(deriveV2Stop(s)).toEqual(d);                                         // reproducible
  });
  it("after the stop nothing is bought or paid, and the rank at the stop is the target rank", () => {
    const j = runScenario(s);
    expect(j.v2).toMatchObject({ targetRank: 2, stopDay: j.loginUntil, afterDays: 30 });
    expect(j.afterStop).toMatchObject({ rankAtStop: 2, spent: 0 });
    expect(j.afterStop!.rankMin).toBeGreaterThanOrEqual(2);
    expect(j.lastDay).toBe(j.loginUntil! + 30);
    expect(j.config.monumentPlan?.instalments).toBe(true);
  });
  it("a target rank the reference run never reaches is an error, not a guessed day", () =>
    expect(() => deriveV2Stop({ ...s, v2: { targetRank: 4, afterDays: 30, referenceDays: 40 } })).toThrow(/erreicht Rang 4/));
});

describe("login stop: after loginUntil the player does nothing, the world goes on", () => {
  // every login effect switched on: quests, decrees, wonders, visits, repeat projects, monuments from day 0, built rules
  const P = { ...PROFILES.optimierer, monumentsFrom: 0, repeat: true, princeEvery: 7 }, STOP = 60, DAYS = 150;   // decrees every 7th login: the twelve rewards last past the stop
  const run: SimConfig = { profile: P, charter: "farm", location: "grain", start: START, neighbourDistance: NEIGHBOUR_DISTANCE, days: DAYS, track: true, built: true, monumentPlan: d15Plan() };
  let full: SimResult, cut: SimResult;
  beforeAll(() => { full = simulate(run); cut = simulate({ ...run, loginUntil: STOP }); });
  const src = (r: SimResult, from: number, re: RegExp) => r.ledger.filter((l) => l.day > from && re.test(l.source));

  it("the full run does all of it after day 60 — so the test would notice", () => {
    for (const re of [/^quest$/, /^prince$/, /^wonder$/, /^visit$/, /^mon:/, /^(spital|waage)\d:r$/, /^stift:/])
      expect(src(full, STOP, re).length, String(re)).toBeGreaterThan(0);
    expect(full.bought.some((b) => b.day > STOP)).toBe(true);
  });
  it("up to the stop the stopped run is the full run", () => {
    expect(cut.ledger.filter((l) => l.day <= STOP)).toEqual(full.ledger.filter((l) => l.day <= STOP));
    expect(cut.daily.filter((d) => d.day <= STOP)).toEqual(full.daily.filter((d) => d.day <= STOP));
  });
  it("after the stop: no purchase, monument instalment, Gemeindebau payment, Stiftung, quest, decree, wonder or visit", () => {
    expect(cut.bought.filter((b) => b.day > STOP)).toEqual([]);
    for (const re of [/^quest$/, /^prince$/, /^wonder$/, /^visit$/, /^mon:/, /:r$/, /^stift:/]) expect(src(cut, STOP, re), String(re)).toEqual([]);
    expect(cut.ledger.filter((l) => l.day > STOP && !PASSIVE_SOURCE.test(l.source))).toEqual([]);
    for (const k of ["quest", "prince", "wonder", "visit"]) expect(cut.bySource[k] ?? 0, k).toBe(cut.ledger.filter((l) => l.day <= STOP && l.source === k).reduce((a, l) => a + l.amount, 0));
    expect(cut.built!.stift.rows.every((q) => Date.parse(q.opened_at) <= Date.parse(START) + STOP * DAY)).toBe(true);
    expect(cut.built!.civic.every((c) => c.openedDay <= STOP)).toBe(true);
  });
  it("an instalment paid before the stop stays where it is: the open monument step is neither finished nor refunded", () => {
    const part = simulate({ ...run, loginUntil: 103 }), rows = part.ledger.filter((l) => l.source.startsWith("mon:")), open = [...new Set(rows.map((l) => l.source.slice(4)))].filter((i) => !part.bought.some((b) => b.item === i));
    expect(open.length, "a step was begun and not finished").toBe(1);
    expect(part.finalBought!.some((b) => b.item === open[0])).toBe(false);
    expect(rows.every((l) => l.day <= 103)).toBe(true);
  });
  it("no trade road is decided after the stop: a stop before day 45 leaves one road, a later stop two", () => {
    const ways = (until: number) => simulate({ ...run, days: 60, loginUntil: until, built: undefined as never, monumentPlan: undefined as never }).track!.at(-1)!.ways;
    expect([ways(10), ways(30), ways(45)]).toEqual([0, 1, 2]);
  });
  it("time goes on: tax and dowries are booked every day, the town keeps growing, the stores keep producing", () => {
    const late = cut.daily.filter((d) => d.day > STOP);
    expect(late.length).toBe(DAYS - STOP);
    expect(late.every((d) => d.tax > 0)).toBe(true);
    expect(late.at(-1)!.population).toBeGreaterThan(late[0]!.population);
    expect(src(cut, STOP, /^dowry$/).length).toBeGreaterThan(0);
    const stock = cut.built!.daily;
    expect(stock.at(-1)!.wood).toBeGreaterThanOrEqual(stock.find((q) => q.day === STOP)!.wood);
  });
});

describe("D15 monument plan against the game's own price rule (monument-price.ts)", () => {
  const c0 = Date.parse(START);
  for (const [name, P] of [["regelmaessig", { ...PROFILES.regelmaessig, monumentsFrom: 0 }], ["optimierer", { ...PROFILES.optimierer, monumentsFrom: 0 }]] as const)
    it(`${name}: every finished step costs the live D15 price (+ Kontor material), is paid once, above the reserve, and stands only when paid in full`, () => {
      const r = simulate({ profile: P, charter: "farm", location: "grain", start: START, neighbourDistance: NEIGHBOUR_DISTANCE, days: 180, track: true, built: true, monumentPlan: d15Plan() });
      const steps = r.bought.filter((b) => /^(belfry|theater|harvest|guildtower|lighthouse|cathedral|university|exchange|orangery|opera)\d$/.test(b.item)), before: { item: string; at: number }[] = [];
      expect(steps.length).toBeGreaterThanOrEqual(6);
      expect(new Set(steps.map((b) => b.item.replace(/\d$/, ""))).size).toBeGreaterThanOrEqual(2);
      for (const b of steps) {
        const rows = r.ledger.filter((l) => l.source === `mon:${b.item}`), paid = rows.reduce((a, l) => a + l.amount, 0), live = monumentStepPrice(b.item, before, "europe", c0 + b.day * DAY);
        expect(paid, `${b.item}: paid = booked cost`).toBe(b.cost);
        expect(b.cost, `${b.item}: at least the live price`).toBeGreaterThanOrEqual(live);
        expect(b.cost - live, `${b.item}: the rest is Kontor material, a fraction of the price`).toBeLessThan(Math.max(60, live * 0.2));
        expect(rows.every((l) => l.kind === "debit" && l.day <= b.day && l.balance >= P.reserve), `${b.item}: rows`).toBe(true);
        expect(rows.at(-1)!.day, `${b.item}: stands on the day of the last instalment`).toBe(b.day);
        expect(r.finalBought!.filter((q) => q.item === b.item).map((q) => q.at), `${b.item}: once on the village`).toEqual([c0 + b.day * DAY]);
        before.push({ item: b.item, at: c0 + b.day * DAY });
      }
      // steps of one monument in order, never the next before the previous stands
      for (const b of steps) { const n = +b.item.slice(-1); if (n > 1) expect(steps.find((q) => q.item === `${b.item.slice(0, -1)}${n - 1}`)!.day, b.item).toBeLessThanOrEqual(b.day); }
      // what is paid into a step that never got finished is not booked as a purchase
      const open = [...new Set(r.ledger.filter((l) => l.source.startsWith("mon:")).map((l) => l.source.slice(4)))].filter((i) => !steps.some((b) => b.item === i));
      for (const i of open) expect(r.finalBought!.some((q) => q.item === i), i).toBe(false);
    });
  it("the plan holds exactly the game's D15 table; without instalments a step is one payment of that price", () => {
    const plan = d15Plan();
    for (const [m, ps] of Object.entries(MONUMENT_PRICES_NEW)) ps.forEach((p, i) => expect(plan.prices[`${m}${i + 1}`], `${m}${i + 1}`).toBe(p));
    expect(Object.keys(plan.prices).length).toBe(Object.values(MONUMENT_PRICES_NEW).reduce((a, ps) => a + ps.length, 0));
    const one = simulate({ profile: { ...PROFILES.regelmaessig, monumentsFrom: 0 }, charter: "farm", location: "grain", start: START, neighbourDistance: NEIGHBOUR_DISTANCE, days: 140, monumentPlan: { ...plan, instalments: false } });
    expect(one.ledger.some((l) => l.source.startsWith("mon:"))).toBe(false);
    expect(one.bought.find((b) => b.item === "harvest1")?.cost).toBe(MONUMENT_PRICES_NEW["harvest"]![0]);
  });
});

describe("scenario list and run identity", () => {
  const S = scenarios();
  it("every regular scenario stands on 40 tiles or more, founded 2026-11-30 (HEUTE: 2026-12-26), with the D15 plan; ids are unique", () => {
    expect(new Set(S.map((s) => s.id)).size).toBe(S.length);
    for (const s of S.filter((q) => !q.historic)) {
      expect(s.cfg.neighbourDistance, s.id).toBeGreaterThanOrEqual(NEIGHBOUR_DISTANCE);
      if (s.test === "GESAMT" || s.test === "GELDPAKET") expect(["2026-11-20T00:00:00Z", "2027-01-10T00:00:00Z", "2027-07-10T00:00:00Z"], s.id).toContain(s.cfg.start); else expect(s.cfg.start, s.id).toBe(s.test === "HEUTE" ? "2026-12-26T00:00:00Z" : START);
      expect(s.cfg.monumentPlan?.instalments, s.id).toBe(true);
    }
    for (const t of ["V2", "ANNAHME", "PROFIL"]) expect(S.filter((s) => s.test === t).length, t).toBeGreaterThan(0);
  });
  it("the 15-tile runs exist only as marked history: group HIST15, id prefix, historic flag", () => {
    const near = S.filter((s) => (s.cfg.neighbourDistance ?? 15) < NEIGHBOUR_DISTANCE);
    expect(near.length).toBeGreaterThan(0);
    for (const s of near) expect([s.id.startsWith("HIST15-"), s.test, s.historic], s.id).toEqual([true, "HIST15", true]);
    expect(customScenario(`J:x:${Buffer.from(JSON.stringify({ charter: "farm", location: "grain", neighbourDistance: 15 })).toString("base64")}`).historic).toBe(true);
    expect(customScenario(`J:x:${Buffer.from(JSON.stringify({ charter: "farm", location: "grain" })).toString("base64")}`).cfg.neighbourDistance).toBe(NEIGHBOUR_DISTANCE);
  });
  it("HEUTE plays the rules in force since 21.12.2026: free titles without material, one market sale per login day, no retired Herberge step; the older groups do not", () => {
    const H = S.filter((s) => s.test === "HEUTE"); expect(H.length).toBe(21); for (const s of S) expect(!!s.cfg.heute, s.id).toBe(["HEUTE", "GESAMT", "GELDPAKET"].includes(s.test));
    const G = S.filter((s) => s.test === "GESAMT"); expect(G).toHaveLength(30); for (const s of G) expect(s.cfg, s.id).toHaveProperty("zuzug");   // GESAMT: dieselben Regeln, immer mit Nahrungskopplung
    // GELDPAKET: die Läufe von GESAMT, nur mit dem Geldpaket ab seinem Zeitpunkt
    const P = S.filter((s) => s.test === "GELDPAKET"); expect(P.map((s) => s.id.replace("GELDPAKET", "GESAMT"))).toEqual(G.map((s) => s.id));
    P.forEach((s, i) => { const { geldpaket, ...built } = s.cfg.built as BuiltOptions, g = G[i]!.cfg; expect(geldpaket).toBe(GELDPAKET_SINCE); expect({ ...s.cfg, built }).toEqual({ ...g, built: typeof g.built === "object" ? g.built : {} }); });
    for (const s of H) expect(Date.parse(s.cfg.start!), s.id).toBeGreaterThanOrEqual(FT2_1_SINCE!);
    const cfg = { ...H.find((s) => s.id === "HEUTE-grain-regelmaessig")!.cfg, days: 120 }, r = simulate(cfg), titel = r.bought.filter((b) => isTitleItem(b.item));
    expect(titel.length).toBeGreaterThan(0); expect(titel.every((b) => b.cost === 0)).toBe(true);
    expect(r.ledger.filter((l) => l.source === "market")).toHaveLength(119); expect(new Set(r.ledger.filter((l) => l.source === "market").map((l) => l.amount))).toEqual(new Set([6, 15, 20]));
    expect(r.finalBalance).toBe(r.booked - r.spent + (r.bySource["raid"] ?? 0));
    const { heute: _h, ...frueher } = cfg, f = simulate(frueher); expect(f.bySource["market"]).toBeUndefined(); expect(f.bought.filter((b) => isTitleItem(b.item)).every((b) => b.cost > 0)).toBe(true);
  }, 120000);
  it("V2 has no stop day written down; V3 (iv) runs long enough to reach its rank", () => {
    for (const s of S.filter((q) => q.test === "V2")) { expect(s.v2, s.id).toBeTruthy(); expect(s.cfg.loginUntil, s.id).toBeUndefined(); }
    expect(S.find((s) => s.id === "V3-iv-kueste-0")!.cfg).toMatchObject({ neighbours: 0, days: 1100, location: "gateway", charter: "trade" });
  });
  it("the configuration hash depends on the configuration only, not on key order; the result names run, hash and full parameters", () => {
    const a = S.find((s) => s.id === "V4-grain-farm")!, b = { ...a, cfg: Object.fromEntries(Object.entries(a.cfg).reverse()) as SimConfig };
    expect(configHash(b)).toBe(configHash(a));
    expect(configHash({ ...a, cfg: { ...a.cfg, neighbourDistance: 41 } })).not.toBe(configHash(a));
    expect(canonical({ b: 1, a: undefined, c: [{ z: 1, y: 2 }] })).toBe('{"b":1,"c":[{"y":2,"z":1}]}');
    const j = runScenario({ id: "T-kurz", test: "T", cfg: { ...a.cfg, days: 20 } });
    expect(j.runId).toBe(`T-kurz@${j.configHash.slice(0, 12)}`);
    expect(j.config).toMatchObject({ days: 20, neighbourDistance: 40, start: START, location: "grain", charter: "farm" });
    expect(j.setup).toMatchObject({ neighbourDistance: 40, neighbourTowns: 2, roads: 2, d15Instalments: true, regular: true });
    expect(j.hansestadt).toMatchObject({ target: 5, firstReachedDay: null, stillAtTargetAtEnd: false, firstHeldFor30Days: null });
    expect(runScenario({ id: "T-passiv", test: "T", cfg: { ...a.cfg, days: 20, passive: true } }).setup.roads).toBe(0);   // no login, no road
  });
});

describe("an existing result file is reused only for the same configuration AND the same tool commit", () => {
  const HASH = "a".repeat(64), OTHER = "b".repeat(64), C1 = "1".repeat(40), C2 = "2".repeat(40), file = { configHash: HASH, tool: { commit: C1 } };
  it("same configuration hash and same tool commit: may be skipped", () => expect(existingResult(file, HASH, C1)).toBe("skip"));
  it("same configuration hash, other tool commit: error, the result is stale", () => {
    expect(() => existingResult(file, HASH, C2)).toThrow(/veraltet/);
    expect(() => existingResult(file, HASH, C2)).toThrow(new RegExp(`${C1}.*${C2}`));
    expect(() => existingResult({ configHash: HASH }, HASH, C1)).toThrow(/veraltet.*ohne Angabe/);            // a file from before the commit was recorded
  });
  it("other configuration hash: error, another configuration — whatever the commit", () => {
    expect(() => existingResult(file, OTHER, C1)).toThrow(/anderen Konfiguration/);
    expect(() => existingResult(file, OTHER, C2)).toThrow(/anderen Konfiguration/);
    expect(() => existingResult({}, HASH, C1)).toThrow(/anderen Konfiguration \(ohne Kennung\)/);
    expect(() => existingResult(null, HASH, C1)).toThrow(/anderen Konfiguration/);
  });
  it("a tool state that cannot be named exactly is never reused, even when both sides say the same", () => {
    for (const c of [`${C1}+geändert`, "unbekannt"]) expect(() => existingResult({ configHash: HASH, tool: { commit: c } }, HASH, c), c).toThrow(/nicht eindeutig/);
  });
  it("the command line: skip, stale, other configuration, and FORCE=1 as the only overwrite", async () => {
    const { mkdtempSync, readFileSync: read, writeFileSync: write } = await import("node:fs"), { tmpdir } = await import("node:os"), { join } = await import("node:path"), { execFileSync } = await import("node:child_process");
    const out = mkdtempSync(join(tmpdir(), "sim-val-")), arg = `J:T-cli:${Buffer.from(JSON.stringify({ charter: "farm", location: "grain", days: 12 })).toString("base64")}`;
    const tsx = new URL("../../node_modules/.bin/tsx", import.meta.url).pathname, tool = new URL("./simulation/validierung.ts", import.meta.url).pathname;
    const cli = (env: Record<string, string>) => { try { return { ok: true, text: execFileSync(tsx, [tool, arg], { env: { ...process.env, SIM_OUT: out, ...env }, stdio: ["ignore", "pipe", "pipe"] }).toString() }; } catch (e) { return { ok: false, text: String((e as { stderr?: Buffer }).stderr) }; } };
    const f = join(out, "T-cli.json"), load = () => JSON.parse(read(f, "utf8"));
    expect(cli({ SIM_COMMIT: C1 }).ok).toBe(true);                                                           // first run writes the file
    expect(load().tool.commit).toBe(C1);
    write(f, JSON.stringify({ ...load(), marke: "alt" }));
    expect(cli({ SIM_COMMIT: C1 })).toMatchObject({ ok: true, text: expect.stringContaining("vorhanden") });   // same hash, same commit: skipped
    expect(load().marke).toBe("alt");
    expect(cli({ SIM_COMMIT: C2 })).toMatchObject({ ok: false, text: expect.stringContaining("veraltet") });   // same hash, other commit: error
    expect(load().marke, "the stale file is not overwritten").toBe("alt");
    expect(cli({ SIM_COMMIT: C1, D15: "0" })).toMatchObject({ ok: false, text: expect.stringContaining("anderen Konfiguration") });   // other configuration, same name
    expect(load().marke).toBe("alt");
    expect(cli({ SIM_COMMIT: C2, FORCE: "1" }).ok).toBe(true);                                                // only FORCE=1 recomputes and overwrites
    expect([load().marke, load().tool.commit]).toEqual([undefined, C2]);
  });
});
