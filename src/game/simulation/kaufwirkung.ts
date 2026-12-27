/**
 * Was ein einzelner Kauf bringt (docs/wirtschaftsumbau-abnahmematrix.md): dasselbe Dorf mit und ohne diesen einen Kauf, danach kauft es nichts mehr. Offline-Werkzeug.
 * CLI: tsx src/game/simulation/kaufwirkung.ts <standort> <tag> [monate] → CSV. Gemessen wird nur, was die Spielregeln selbst rechnen
 * (residentTax, Haushalte). Ohne Nahrungskopplung; Lager, Kontorpreise, Brände und Bauzeiten stehen nicht in Steuer oder Haushalten und fehlen hier.
 */
import { pathToFileURL } from "node:url";
import { simulate, offerFor } from "./engine";
import { LOCATIONS, PROFILES } from "./profiles";
import { NEIGHBOUR_DISTANCE, d15Plan } from "./validierung";
import { AUSBAU_PRICE, AUSBAU_RANK } from "../ausbau";
import { townCharacter } from "../character";
import { CIVIC } from "../civic";
import { MONUMENT_PRICES_NEW } from "../monument-price";
import { sickChance } from "../sickness";
import { residentTax } from "../resident-tax";
import { setRealm } from "../time";
import type { CharterPath, Seed } from "../world";

const DAY = 864e5;
export type Kaufzeile = { item: string; preis: number; steuerTag: number; steuerSumme: number; buerger: number; haushalte: number; wenigsteHaushalte: number; /** Prozentpunkte weniger Kranke, Mittel */ gesuender: number };

/** `tag`: Tag des Kaufs; die Käufe bis dahin sind die eines regelmäßig spielenden Dorfs. */
export function kaufwirkung(location: string, charter: CharterPath, tag: number, dauer = 180, schritt = 10): { zeilen: Kaufzeile[]; steuer: number; haushalte: number; buerger: number } {
  const start = Date.UTC(2026, 11, 26), profile = { ...PROFILES.regelmaessig, ausbau: true };
  const r = simulate({ profile, charter, location, days: tag, start: new Date(start).toISOString(), neighbourDistance: NEIGHBOUR_DISTANCE, built: true, heute: true, monumentPlan: d15Plan() });
  setRealm("europe");
  const [x, y] = LOCATIONS[location]!.at, jetzt = start + tag * DAY, way = townCharacter({ x, y }).main;
  const nb = (id: string, dx: number): Seed => ({ id, name: id, owner: "nb", x: x + dx, y, hue: 0, realm: "europe", created_at: new Date(start - 60 * DAY).toISOString() });
  const nbs = [nb("nb1", NEIGHBOUR_DISTANCE), nb("nb2", -NEIGHBOUR_DISTANCE)], wege = [[14, "nb1"], [45, "nb2"]] as const;
  const dorf = (bought: NonNullable<Seed["bought"]>): Seed => ({ id: `00000000-sim-${profile.key}-${charter}-${location}`, name: "Sim", owner: "sim", x, y, hue: 0, realm: "europe", user_id: "sim", created_at: new Date(start).toISOString(),
    charter: { path: charter, at: start + DAY }, bought, roads: wege.map(([d, t]) => ({ target: t, at: start + d * DAY })), civicRoads: wege.map(([d]) => ({ at: start + d * DAY })) });
  const lauf = (bought: NonNullable<Seed["bought"]>) => { const s = dorf(bought), w = [s, ...nbs]; return Array.from({ length: Math.floor(dauer / schritt) }, (_, i) => { const t = jetzt + (i + 1) * schritt * DAY; return { ...residentTax(s, w, t), krank: sickChance(s, t) }; }); };
  const basis = r.finalBought!.filter((b) => b.at <= jetzt), hat = new Set(basis.map((b) => b.item)), ohne = lauf(basis);
  const rang = Math.max(...Object.entries(r.rankDays).filter(([, d]) => d <= tag).map(([k]) => Number(k)));
  const preis = new Map<string, number>();
  for (const o of offerFor(charter, way)) if (o.rank <= rang && !/^(chest|title)/.test(o.item)) preis.set(o.item, o.cost);
  for (const [m, ps] of Object.entries(MONUMENT_PRICES_NEW)) ps.forEach((p, i) => { if (preis.has(`${m}${i + 1}`)) preis.set(`${m}${i + 1}`, p); });
  for (const [k, p] of Object.entries(AUSBAU_PRICE)) if (!k.startsWith("herberge") && AUSBAU_RANK[k]! <= rang) preis.set(k, p);
  for (const [k, c] of Object.entries(CIVIC)) if (c.rank <= rang) preis.set(k, c.price);
  const zeilen: Kaufzeile[] = [];
  for (const [item, p] of preis) {
    // schon gekauft: die Wirkung ist der Unterschied zum Dorf ohne diesen Kauf; sonst zum Dorf mit ihm (Folgestufen eines Monuments fallen mit weg)
    const reihe = item.match(/^([a-z]+)([1-9])$/), folge = (b: string) => !!reihe && b.startsWith(reihe[1]!) && Number(b.slice(reihe[1]!.length)) > Number(reihe[2]);
    const da = hat.has(item), a = da ? basis.filter((b) => !folge(b.item)) : [...basis, { item, at: jetzt }], b = da ? basis.filter((q) => q.item !== item && !folge(q.item)) : basis;
    if (!da && reihe && Number(reihe[2]) > 1 && !hat.has(`${reihe[1]}${Number(reihe[2]) - 1}`) && item !== "granary2" && item !== "backhaus2") continue;
    const mit = da && a.length === basis.length ? ohne : lauf(a), vor = da ? lauf(b) : ohne, d = mit.map((m, i) => ({ s: m.income - vor[i]!.income, h: m.households - vor[i]!.households, b: m.population - vor[i]!.population, k: vor[i]!.krank - m.krank })), n = d.length, m = (f: (q: (typeof d)[number]) => number) => d.reduce((q, z) => q + f(z), 0) / n;
    zeilen.push({ item, preis: p, steuerTag: +m((q) => q.s).toFixed(1), steuerSumme: Math.round(m((q) => q.s) * dauer), buerger: +m((q) => q.b).toFixed(1), haushalte: +m((q) => q.h).toFixed(1), wenigsteHaushalte: Math.min(...d.map((q) => q.h)), gesuender: +(100 * m((q) => q.k)).toFixed(2) });
  }
  return { zeilen, steuer: ohne[0]!.income, haushalte: ohne[0]!.households, buerger: ohne[0]!.population };
}

function main([ort = "grain", tag = "75", dauer = "180"]: string[]) {
  const satzung = ({ grain: "farm", workshop: "craft", gateway: "trade" } as Record<string, CharterPath>)[ort] ?? "farm", r = kaufwirkung(ort, satzung, Number(tag), Number(dauer));
  console.log("standort;tag;tagessteuer;kauf;preis;steuer_je_tag;steuer_im_zeitraum;buerger;haushalte;wenigste_haushalte;kranke_prozentpunkte_weniger;zurueckverdient_nach_tagen");
  for (const z of r.zeilen.sort((a, b) => b.steuerTag / b.preis - a.steuerTag / a.preis)) console.log([ort, tag, r.steuer, z.item, z.preis, z.steuerTag, z.steuerSumme, z.buerger, z.haushalte, z.wenigsteHaushalte, z.gesuender, z.steuerTag > 0 ? Math.round(z.preis / z.steuerTag) : ""].join(";"));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
