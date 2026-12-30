// The artificial map behind the 120-day chronicle measurement (docs/ft2-5-chronik-120.md): always the same map, its state of
// 21.12.2026 is the beginning of the later one and resembles the real map, and the window really is 120 days long.
// Counts only, no times: those come from scripts/chronik-120/messen.mjs.
import { afterAll, expect, it } from "vitest";
import { HEUTE, TAG_120, chronikWelt } from "../../../scripts/chronik-120/welt";
import { CHRON_MAX, chronicle } from "../chronicle";
import { economyWorldAt } from "../economy-world";
import { FT2_5_SINCE, FT2_5_TEST } from "../ft2-5";
import { links } from "../world";

const TAG = 864e5, LISTEN = ["purchases", "blessings", "encounters", "roads", "charters"] as const;
const heute = chronikWelt({ bis: HEUTE }), spaeter = chronikWelt({ bis: TAG_120 });
afterAll(() => { delete FT2_5_TEST["europe"]; });

it("gleicher Startwert, gleiche Karte; der frühere Stand ist der Anfang des späteren", () => {
  expect(chronikWelt({ bis: HEUTE })).toEqual(heute);
  expect(spaeter.seeds).toEqual(heute.seeds);
  for (const l of LISTEN) expect(spaeter[l].filter((r) => Date.parse(r.created_at) <= HEUTE), l).toEqual(heute[l]);
});
it("am 21.12.2026 höchstens 15 % neben den Summen der echten Karte (89 Dörfer)", () => {
  expect(heute.seeds).toHaveLength(89);
  for (const [n, echt] of [[heute.purchases.length, 1110], [heute.blessings.length, 1267], [heute.encounters.length, 1540], [heute.roads.length, 210], [links(economyWorldAt(heute, HEUTE)).length, 161]] as const)
    expect(Math.abs(n / echt - 1)).toBeLessThan(0.15);
});
it("das Fenster ist 120 Tage lang; die neue Regel nimmt keinen Gesellen weg und ändert sonst nichts", () => {
  expect(FT2_5_SINCE).toBeNull();
  const welt = economyWorldAt(spaeter, TAG_120);
  // ein Dorf mit vielen Käufen und eines ohne Herberge: nur dort kann die Rangregel mehr Gesellen schicken
  const reihe = [...welt].sort((a, b) => b.bought!.length - a.bought!.length || (a.id < b.id ? -1 : 1));
  const still = reihe.find((s) => !s.bought!.some((b) => b.item === "herberge") && (s.roads?.length ?? 0) + links(welt).filter((l) => l.a.id === s.id || l.b.id === s.id).length > 0 && Date.parse(s.created_at) <= TAG_120 - CHRON_MAX)!;
  for (const s of [reihe[0]!, still]) {
    delete FT2_5_TEST["europe"]; const alt = chronicle(s, welt, 0, TAG_120);
    FT2_5_TEST["europe"] = 0; const neu = chronicle(s, welt, 0, TAG_120);
    expect((alt.to - alt.from) / TAG).toBe(120);
    const walz = (c: typeof alt) => c.events.reduce((n, e) => n + (e.code === "journeyman" ? 1 : e.code === "journeymen" ? e.n : 0), 0), rest = (c: typeof alt) => c.events.filter((e) => !e.code.startsWith("journeym"));
    expect(walz(neu)).toBeGreaterThanOrEqual(walz(alt));
    expect(walz(alt)).toBeGreaterThan(0);
    expect(rest(neu)).toEqual(rest(alt));
    expect([neu.taler, neu.popFrom, neu.popTo]).toEqual([alt.taler, alt.popFrom, alt.popTo]);
  }
});
