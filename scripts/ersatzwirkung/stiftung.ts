/**
 * Offline-Werkzeug (docs/stiftung-mit-kopplung.md): Was bringt eine Stiftung, was kostet sie, und was brächten andere Wirkungen? Modelldorf eines
 * regelmäßig spielenden Schulzen mit fertigem Spital 1 und Waage 1, ohne Kopplung. Nichts im Spiel benutzt diese Datei.
 *   npx tsx scripts/ersatzwirkung/stiftung.ts <grain|workshop|gateway> <Dorftage, mit Komma>
 * Alle Werte in Mark. „14 T“ = Summe der 14 Tage einer Stiftung, „je Tag“ = am Messtag, „1. Jahr“ = Mittel aus 18 Proben über 360 Tage.
 */
import { householdsOf } from "../../src/game/households";
import { sharesAt, sharesFromProsperity, sickLoss } from "../../src/game/prosperity";
import { assessHomesWith, residentTax } from "../../src/game/resident-tax";
import { sickChance } from "../../src/game/sickness";
import { d15Plan, NEIGHBOUR_DISTANCE } from "../../src/game/simulation/validierung";
import { simulate, regelwechsel } from "../../src/game/simulation/engine";
import { LOCATIONS, PROFILES } from "../../src/game/simulation/profiles";
import { GELDPAKET_TEST } from "../../src/game/geldpaket";
import { setRealm } from "../../src/game/time";
import type { CharterPath, Seed } from "../../src/game/world";

const [ort = "grain", tage = "75,200"] = process.argv.slice(2), D = 864e5, satzung = ({ grain: "farm", workshop: "craft", gateway: "trade" } as Record<string, CharterPath>)[ort]!, start = Date.UTC(2026, 11, 26);
const profile = { ...PROFILES["regelmaessig"]!, ausbau: PROFILES["regelmaessig"]!.civic }, [x, y] = LOCATIONS[ort]!.at;
setRealm("europe");
console.log("lage;dorftag;haushalte;tagessteuer;wohlstand;preis_4;preis_7;material;heute_wachstum_1_jahr;heute_krankheit_14T;punkt_1_je_tag;punkte_2_je_tag;punkte_5_je_tag;punkte_10_je_tag;punkte_5_14T;punkte_10_14T;steuer_10_prozent_14T;gesund_14T");
for (const tag of tage.split(",").map(Number)) {
  const r = simulate({ profile, charter: satzung, location: ort, days: tag, start: new Date(start).toISOString(), neighbourDistance: NEIGHBOUR_DISTANCE, built: true, heute: true, monumentPlan: d15Plan() }); regelwechsel();
  GELDPAKET_TEST["europe"] = start;
  const nb = (id: string, dx: number): Seed => ({ id, name: id, owner: "nb", x: x + dx, y, hue: 0, realm: "europe", created_at: new Date(start - 60 * D).toISOString() }) as Seed;
  const nbs = [nb("nb1", NEIGHBOUR_DISTANCE), nb("nb2", -NEIGHBOUR_DISTANCE)], wege = [[14, "nb1"], [45, "nb2"]] as const, t = start + tag * D;
  const kauf = r.finalBought!.filter((b) => b.at <= t && !b.item.startsWith("stift:"));
  const dorf = (stift: boolean): Seed[] => [{ id: "sim", name: "Sim", owner: "sim", x, y, hue: 0, realm: "europe", user_id: "sim", created_at: new Date(start).toISOString(), charter: { path: satzung, at: start + D },
    bought: [...kauf, ...["spital1", "waage1"].filter((i) => !kauf.some((b) => b.item === i)).map((item) => ({ item, at: t - 30 * D })), ...(stift ? [{ item: "stift:spital:1", at: t }] : [])],
    roads: wege.map(([d, q]) => ({ target: q, at: start + d * D })), civicRoads: wege.map(([d]) => ({ at: start + d * D })) } as unknown as Seed, ...nbs];
  const ohne = dorf(false), mit = dorf(true), ein = (w: Seed[], q: number) => residentTax(w[0]!, w, q);
  const basis = ein(ohne, t), lage = (q: number) => { const homes = householdsOf(ohne[0]!, ohne, q), pop = homes.reduce((n, h) => n + h.size, 0); return { homes, p: sharesAt(ohne[0]!, q, pop).wealth, krank: sickChance(ohne[0]!, q) }; };
  const punkte = (q: number, n: number) => { const l = lage(q), f = (m: number) => { const a = assessHomesWith(l.homes, sharesFromProsperity(Math.min(100, l.p + m))); return a - sickLoss(a, l.krank); }; return f(n) - f(0); };
  const vierzehn = (f: (q: number) => number) => { let n = 0; for (let i = 0; i < 14; i++) n += f(t + (i + 0.5) * D); return Math.round(n); };
  // Wachstum allein: nach dem Ende der Stiftung bleibt nur das gewonnene Alter des Dorfs; die Proben beginnen danach
  let mehr = 0; for (let i = 0; i < 18; i++) { const q = t + (15 + i * 20) * D; mehr += ein(mit, q).income - ein(ohne, q).income; }
  const krank = (f: (s: Seed, q: number) => number) => vierzehn((q) => { const l = lage(q), a = assessHomesWith(l.homes, sharesFromProsperity(l.p)); return sickLoss(a, l.krank) - sickLoss(a, f(mit[0]!, q)); });
  console.log([ort, tag, basis.households, basis.income, lage(t).p.toFixed(1), basis.income * 4, basis.income * 7, 30 * 4 + 20 * 6, Math.round(mehr / 18 * 360), krank((s, q) => sickChance(s, q)),
    ...[1, 2, 5, 10].map((n) => punkte(t, n)), vierzehn((q) => punkte(q, 5)), vierzehn((q) => punkte(q, 10)), vierzehn((q) => ein(ohne, q).income * 0.1), krank(() => 0)].join(";"));
}
