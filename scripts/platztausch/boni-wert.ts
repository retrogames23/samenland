/**
 * Offline-Werkzeug (docs/wachstumsboni-alternativen.md): Was bringt eine Wachstumsstunde in Mark, und was brächten andere Wirkungen? Je Lage und Dorfalter
 * das Dorf eines regelmäßig spielenden Schulzen: Tagessteuer, Wohlstand, Wert eines Wohlstandspunkts je Tag und einer Wachstumsstunde im ersten Jahr danach.
 *   npx tsx scripts/platztausch/boni-wert.ts <grain|workshop|gateway> <Tage, mit Komma>
 */
import { householdsOf } from "../../src/game/households";
import { sharesFromProsperity, sickLoss } from "../../src/game/prosperity";
import { assessHomesWith, residentTax, taxSharesAt } from "../../src/game/resident-tax";
import { sharesAt } from "../../src/game/prosperity";
import { sickChance } from "../../src/game/sickness";
import { d15Plan, NEIGHBOUR_DISTANCE } from "../../src/game/simulation/validierung";
import { simulate, regelwechsel } from "../../src/game/simulation/engine";
import { LOCATIONS, PROFILES } from "../../src/game/simulation/profiles";
import { townRank } from "../../src/game/rank";
import type { CharterPath, Seed } from "../../src/game/world";
const [ort = "grain", tage = "20,75"] = process.argv.slice(2), D = 864e5, satzung = ({ grain: "farm", workshop: "craft", gateway: "trade" } as Record<string, CharterPath>)[ort]!, start = Date.UTC(2026, 11, 26);
const profile = { ...PROFILES["regelmaessig"]!, ausbau: PROFILES["regelmaessig"]!.civic }, [x, y] = LOCATIONS[ort]!.at;
for (const tag of tage.split(",").map(Number)) {
  const r = simulate({ profile, charter: satzung, location: ort, days: tag, start: new Date(start).toISOString(), neighbourDistance: NEIGHBOUR_DISTANCE, built: true, heute: true, monumentPlan: d15Plan() }); regelwechsel();
  const nb = (id: string, dx: number): Seed => ({ id, name: id, owner: "nb", x: x + dx, y, hue: 0, realm: "europe", created_at: new Date(start - 60 * D).toISOString() });
  const nbs = [nb("nb1", NEIGHBOUR_DISTANCE), nb("nb2", -NEIGHBOUR_DISTANCE)], wege = [[14, "nb1"], [45, "nb2"]] as const, t = start + tag * D, H = 24;
  const dorf = (stunden: number): Seed => ({ id: "sim", name: "Sim", owner: "sim", x, y, hue: 0, realm: "europe", user_id: "sim", created_at: new Date(start).toISOString(), charter: { path: satzung, at: start + D }, bought: r.finalBought!.filter((b) => b.at <= t),
    roads: wege.map(([d, q]) => ({ target: q, at: start + d * D })), civicRoads: wege.map(([d]) => ({ at: start + d * D })), ...(stunden ? { decisions: [{ event: "journeyman", choice: "host", cost: 30, at: t - 3 * D }] } : {}) }) as unknown as Seed;
  const s = dorf(0), w = [s, ...nbs], homes = householdsOf(s, w, t), pop = homes.reduce((n, h) => n + h.size, 0), p = sharesAt(s, w, t, pop).wealth, krank = sickChance(s, t);
  const mitP = (n: number) => { const a = assessHomesWith(homes, sharesFromProsperity(p + n)); return a - sickLoss(a, krank); }, basis = mitP(0);
  // Wachstum: der Geselle (+15 % für 72 Stunden = 10,8 Wachstumsstunden), Mehrsteuer im Mittel der folgenden 360 Tage, alle 30 Tage gemessen
  const g = dorf(1), gw = [g, ...nbs]; let mehr = 0; const proben = 18; for (let i = 0; i < proben; i++) { const q = t + (i * 20 + 1) * D; mehr += residentTax(g, gw, q).income - residentTax(s, w, q).income; }
  console.log([ort, tag, townRank(s, w, t), homes.length, pop, residentTax(s, w, t).income, p.toFixed(1), [1, 2, 5, 10, 20].map((n) => (mitP(n) - basis)).join("/"), "je Stunde und Jahr " + (mehr / proben * 360 / 10.8).toFixed(0)].join(";"));
}
