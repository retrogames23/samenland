/**
 * Offline-Werkzeug (docs/handelsbauten-stiftung-alternativen.md): Was bringen Markthalle, Börse, Oper und Leuchtturm heute, und was brächten andere
 * Wirkungen? Modelldorf ohne Kopplung, Stand der Käufe am Messtag eingefroren. Nichts im Spiel benutzt diese Datei.
 *   npx tsx scripts/ersatzwirkung/handelsbauten.ts <grain|workshop|gateway> <Satzung> <regelmaessig|gelegenheit> <Dorftage, mit Komma>
 * DORF: Wert anderer Wirkungen am Messtag in Mark je Tag; Markt, Kontor und Ankauf als Mittel der 90 Tage davor.
 * BAU: derselbe Bau mit und ohne seine Wachstumswirkung, Mehrsteuer der 365 Tage danach (Mittel aus 6 Proben) und gewonnene Dorfstunden.
 */
import { householdsOf } from "../../src/game/households";
import { sharesAt, sharesFromProsperity, sickLoss } from "../../src/game/prosperity";
import { assessHomesWith, residentTax } from "../../src/game/resident-tax";
import { townRank } from "../../src/game/rank";
import { sickChance } from "../../src/game/sickness";
import { d15Plan, NEIGHBOUR_DISTANCE } from "../../src/game/simulation/validierung";
import { simulate, regelwechsel } from "../../src/game/simulation/engine";
import { LOCATIONS, PROFILES } from "../../src/game/simulation/profiles";
import { GELDPAKET_TEST } from "../../src/game/geldpaket";
import { setRealm } from "../../src/game/time";
import { effAge, teileWachstum, type CharterPath, type Seed } from "../../src/game/world";

const [ort = "grain", satzung = "trade", profil = "regelmaessig", tage = "20,75"] = process.argv.slice(2), D = 864e5, start = Date.UTC(2026, 11, 26);
const P = PROFILES[profil]!, [x, y] = LOCATIONS[ort]!.at, messtage = tage.split(",").map(Number);
setRealm("europe");
const r = simulate({ profile: { ...P, ausbau: P.civic }, charter: satzung as CharterPath, location: ort, days: Math.max(...messtage), start: new Date(start).toISOString(), neighbourDistance: NEIGHBOUR_DISTANCE, built: { geldpaket: true }, heute: true, monumentPlan: d15Plan() });
regelwechsel(); GELDPAKET_TEST["europe"] = start;
const nb = (id: string, dx: number) => ({ id, name: id, owner: "nb", x: x + dx, y, hue: 0, realm: "europe", created_at: new Date(start - 60 * D).toISOString() }) as Seed;
const nbs = [nb("nb1", NEIGHBOUR_DISTANCE), nb("nb2", -NEIGHBOUR_DISTANCE)], wege = [[14, "nb1"], [45, "nb2"]] as const;
const BAU: Record<string, { rang: number; stufen: string[] }> = {
  markethall: { rang: 1, stufen: ["markethall"] }, lighthouse: { rang: 3, stufen: ["lighthouse1", "lighthouse2", "lighthouse3"] },
  exchange: { rang: 4, stufen: ["exchange1", "exchange2", "exchange3", "exchange4"] }, opera: { rang: 5, stufen: ["opera1", "opera2", "opera3", "opera4"] },
};
console.log("DORF;lage;satzung;spielweise;dorftag;rang;haushalte;buerger;tagessteuer;wohlstand;punkt_1;punkte_3;punkte_5;markt_mark;maerkte_je_tag;kontor_mark;ankauf_mark");
console.log("BAU;lage;satzung;spielweise;dorftag;rang;haushalte;bau;steuer_1_jahr;davon_wachstum;haushalte_mehr;stunden_sofort;stunden_nach_360_tagen");
for (const tag of messtage) {
  const t = start + tag * D, kauf = r.finalBought!.filter((b) => b.at <= t && !b.item.startsWith("stift:")), buch = r.ledger.filter((l) => l.day > tag - 90 && l.day <= tag), n90 = Math.min(90, tag);
  const dorf = (ohne: string | null, plus: string[]): Seed[] => [{ id: "sim", name: "Sim", owner: "sim", x, y, hue: 0, realm: "europe", user_id: "sim", created_at: new Date(start).toISOString(), charter: { path: satzung, at: start + D },
    bought: [...kauf.filter((b) => !ohne || !b.item.startsWith(ohne)), ...plus.map((item, i) => ({ item, at: t - 30 * D + i * 1000 }))], roads: wege.map(([d, q]) => ({ target: q, at: start + d * D })), civicRoads: wege.map(([d]) => ({ at: start + d * D })) } as unknown as Seed, ...nbs];
  const steuer = (w: Seed[], q: number) => residentTax(w[0]!, w, q).income, w0 = dorf(null, []), homes = householdsOf(w0[0]!, w0, t), pop = homes.reduce((n, h) => n + h.size, 0), p = sharesAt(w0[0]!, t, pop).wealth, krank = sickChance(w0[0]!, t), rang = townRank(w0[0]!, w0, t);
  const mitPunkten = (m: number) => { const a = assessHomesWith(homes, sharesFromProsperity(p + m)); return a - sickLoss(a, krank); }, summe = (f: (l: (typeof buch)[number]) => boolean) => (buch.filter(f).reduce((n, l) => n + Math.abs(l.amount), 0) / n90).toFixed(2);
  console.log(["DORF", ort, satzung, profil, tag, rang, homes.length, pop, steuer(w0, t), p.toFixed(1), ...[1, 3, 5].map((m) => mitPunkten(m) - mitPunkten(0)),
    summe((l) => l.source === "market"), (buch.filter((l) => l.source === "market").length / n90).toFixed(2), summe((l) => l.kind === "debit" && /:k|kontor/.test(l.source)), summe((l) => l.source === "ankauf")].join(";"));
  for (const [bau, b] of Object.entries(BAU)) {
    if (rang < b.rang || (bau === "markethall" && satzung !== "trade") || (bau === "lighthouse" && ort !== "gateway")) continue;
    const ohne = dorf(bau, []), mit = dorf(bau, b.stufen), still = teileWachstum(dorf(bau, b.stufen), ohne); let voll = 0, rest = 0, hh = 0;
    for (let i = 1; i <= 6; i++) { const q = t + (i * 60 - 30) * D, a = steuer(ohne, q); voll += steuer(mit, q) - a; rest += steuer(still, q) - a; hh += householdsOf(mit[0]!, mit, q).length - householdsOf(ohne[0]!, ohne, q).length; }
    const std = (q: number) => (effAge(mit[0]!, mit, q) - effAge(ohne[0]!, ohne, q)).toFixed(1);
    console.log(["BAU", ort, satzung, profil, tag, rang, homes.length, bau, Math.round(voll / 6 * 365), Math.round((voll - rest) / 6 * 365), (hh / 6).toFixed(1), std(t), std(t + 360 * D)].join(";"));
  }
}
