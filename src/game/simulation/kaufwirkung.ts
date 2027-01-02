/**
 * Was ein einzelner Kauf bringt (docs/wirtschaftsumbau-abnahmematrix.md): dasselbe Dorf mit und ohne diesen einen Kauf, danach kauft es nichts mehr. Offline-Werkzeug.
 * CLI: tsx src/game/simulation/kaufwirkung.ts <standort> <tag> [dauer] [spielweise] → CSV. Gemessen wird nur, was die Spielregeln selbst rechnen:
 * Steuer, Haushalte, Krankheit, Wohlstand, Holz- und Steinlager, Tagesmengen, Kontorpreis, Material und der knappste Nahrungsvorrat eines Jahres
 * (Dorf wie am Ende des Zeitraums, Normaljahr). Der Zuzug selbst ist nicht an die Nahrung gekoppelt; Brände, Bauzeiten und Truhe fehlen hier.
 */
import { pathToFileURL } from "node:url";
import { simulate, offerFor, regelwechsel } from "./engine";
import { LOCATIONS, PROFILES } from "./profiles";
import { NEIGHBOUR_DISTANCE, d15Plan } from "./validierung";
import { AUSBAU_PRICE, AUSBAU_RANK } from "../ausbau";
import { townCharacter } from "../character";
import { CIVIC, civicNeed, isCivicStage } from "../civic";
import { MONUMENT_PRICES_NEW } from "../monument-price";
import { FOUNTAIN_PRICE, FOUNTAIN_RANK } from "../civic-fountain";
import { wohlstandAt } from "../prosperity";
import { STEINGRUBE, STEINGRUBE_PRICE, materialOf, resourceRates } from "../resources";
import { sickChance } from "../sickness";
import { waageFactor } from "../stiftung";
import { residentTax } from "../resident-tax";
import { dorftag, HUNDERTSTEL, leererBestand } from "../versorgung/dorftag";
import { saisonAn } from "../versorgung/eingabe";
import { parameterSatz } from "../versorgung/parameter";
import { TAG_MS, anfangsbestand, tagesmitte, tageseingabe } from "../versorgung/versorgungstag";
import { dauerhaft } from "../versorgung/zuzug";
import { GELDPAKET_TEST } from "../geldpaket";
import { MEISTER_TEST } from "../meister";
import type { CharterPath, Seed } from "../world";

const DAY = 864e5;
export type Kaufzeile = { item: string; preis: number; steuerTag: number; steuerSumme: number; buerger: number; haushalte: number; wenigsteHaushalte: number; /** Prozentpunkte weniger Kranke, Mittel */ gesuender: number;
  wohlstand: number; holzJeTag: number; steinJeTag: number; holzlager: number; steinlager: number; /** Prozent billiger */ kontor: number; materialHolz: number; materialStein: number;
  /** knappster Vorrat im zweiten Jahr in Tagen des Bedarfs, Unterschied; ungedeckte Tage, Unterschied (negativ = weniger Mangel) */ vorratTage: number; mangelTage: number };

/** `geldpaket`: mit den Regeln des Geldpakets gemessen. `tag`: Tag des Kaufs; die Käufe bis dahin sind die eines regelmäßig spielenden Dorfs. */
export function kaufwirkung(location: string, charter: CharterPath, tag: number, dauer = 180, schritt = 10, spielweise: keyof typeof PROFILES = "regelmaessig", geldpaket = false): { zeilen: Kaufzeile[]; steuer: number; haushalte: number; buerger: number } {
  // the rule holds for the whole measurement; the purchases before it are those of a village without it. The caches never carry over.
  // P2-B10 (meister.ts) is off for the whole measurement, whatever the calendar says.
  const alt = GELDPAKET_TEST["europe"], malt = MEISTER_TEST["europe"];
  MEISTER_TEST["europe"] = Infinity;
  GELDPAKET_TEST["europe"] = geldpaket ? 0 : Infinity;
  try { return messen(location, charter, tag, dauer, schritt, spielweise); } finally { if (alt === undefined) delete GELDPAKET_TEST["europe"]; else GELDPAKET_TEST["europe"] = alt; if (malt === undefined) delete MEISTER_TEST["europe"]; else MEISTER_TEST["europe"] = malt; regelwechsel(); }
}
function messen(location: string, charter: CharterPath, tag: number, dauer: number, schritt: number, spielweise: keyof typeof PROFILES): { zeilen: Kaufzeile[]; steuer: number; haushalte: number; buerger: number } {
  const start = Date.UTC(2026, 11, 26), profile = { ...PROFILES[spielweise]!, ausbau: PROFILES[spielweise]!.civic };
  const r = simulate({ profile, charter, location, days: tag, start: new Date(start).toISOString(), neighbourDistance: NEIGHBOUR_DISTANCE, built: true, heute: true, monumentPlan: d15Plan() });
  regelwechsel();
  const [x, y] = LOCATIONS[location]!.at, jetzt = start + tag * DAY, way = townCharacter({ x, y }).main;
  const nb = (id: string, dx: number): Seed => ({ id, name: id, owner: "nb", x: x + dx, y, hue: 0, realm: "europe", created_at: new Date(start - 60 * DAY).toISOString() });
  const nbs = [nb("nb1", NEIGHBOUR_DISTANCE), nb("nb2", -NEIGHBOUR_DISTANCE)], wege = [[14, "nb1"], [45, "nb2"]] as const;
  const dorf = (bought: NonNullable<Seed["bought"]>): Seed => ({ id: `00000000-sim-${profile.key}-${charter}-${location}`, name: "Sim", owner: "sim", x, y, hue: 0, realm: "europe", user_id: "sim", created_at: new Date(start).toISOString(),
    charter: { path: charter, at: start + DAY }, bought, roads: wege.map(([d, t]) => ({ target: t, at: start + d * DAY })), civicRoads: wege.map(([d]) => ({ at: start + d * DAY })) });
  /** Werte am Ende des Zeitraums, die nicht in der Steuer stehen */
  const fest = (bought: NonNullable<Seed["bought"]>) => {
    const s = dorf(bought), welt = [s, ...nbs], bis = jetzt + dauer * DAY, own = new Set(bought.filter((b) => b.at <= bis).map((b) => b.item)), res = resourceRates(own, way, true), P = parameterSatz();
    const d = tag + dauer, e = tageseingabe({ dorf: s, welt, tag: d, bestand: leererBestand() }).eingabe, f = dauerhaft(e), t0 = tagesmitte(s, d);
    let b = anfangsbestand(e.personen.length, new Date(t0).getUTCMonth()), vorrat = Infinity, mangel = 0;
    for (let i = 0; i < 730; i++) { const q = dorftag({ ...f, saison: saisonAn(t0 + i * TAG_MS), bestand: b }, P); b = q.bestand; if (i >= 365) { vorrat = Math.min(vorrat, (q.bestand.getreide + q.bestand.mehl + q.bestand.kaese) / Math.max(1, q.bedarf)); if (q.ungedeckt > 0) mangel++; } }
    return { holz: res.wood.rate, stein: res.stone.rate, holzlager: res.wood.cap, steinlager: res.stone.cap, kontor: 100 * waageFactor(s, bis), vorrat, mangel };
  };
  const lauf = (bought: NonNullable<Seed["bought"]>) => { const s = dorf(bought), w = [s, ...nbs]; return Array.from({ length: Math.floor(dauer / schritt) }, (_, i) => { const t = jetzt + (i + 1) * schritt * DAY; const x = residentTax(s, w, t); return { ...x, krank: sickChance(s, t), wohl: wohlstandAt(s, w, t, x.population) }; }); };
  const basis = r.finalBought!.filter((b) => b.at <= jetzt), hat = new Set(basis.map((b) => b.item)), ohne = lauf(basis), ohneFest = fest(basis);
  const rang = Math.max(...Object.entries(r.rankDays).filter(([, d]) => d <= tag).map(([k]) => Number(k)));
  const preis = new Map<string, number>();
  for (const o of offerFor(charter, way, jetzt)) if (o.rank <= rang && !/^(chest|title)/.test(o.item)) preis.set(o.item, o.cost);
  for (const [m, ps] of Object.entries(MONUMENT_PRICES_NEW)) ps.forEach((p, i) => { if (preis.has(`${m}${i + 1}`)) preis.set(`${m}${i + 1}`, p); });
  for (const [k, p] of Object.entries(AUSBAU_PRICE)) if (!k.startsWith("herberge") && AUSBAU_RANK[k]! <= rang) preis.set(k, p);
  preis.set(STEINGRUBE, STEINGRUBE_PRICE); if (rang >= FOUNTAIN_RANK) for (const [k, p] of Object.entries(FOUNTAIN_PRICE)) preis.set(k, p);
  for (const [k, c] of Object.entries(CIVIC)) if (c.rank <= rang) preis.set(k, c.price);
  const zeilen: Kaufzeile[] = [];
  for (const [item, p] of preis) {
    // schon gekauft: die Wirkung ist der Unterschied zum Dorf ohne diesen Kauf; sonst zum Dorf mit ihm (Folgestufen eines Monuments fallen mit weg)
    const reihe = item.match(/^([a-z]+)([1-9])$/), folge = (b: string) => !!reihe && b.startsWith(reihe[1]!) && Number(b.slice(reihe[1]!.length)) > Number(reihe[2]);
    const da = hat.has(item), a = da ? basis.filter((b) => !folge(b.item)) : [...basis, { item, at: jetzt }], b = da ? basis.filter((q) => q.item !== item && !folge(q.item)) : basis;
    if (!da && reihe && Number(reihe[2]) > 1 && !hat.has(`${reihe[1]}${Number(reihe[2]) - 1}`) && item !== "granary2" && item !== "backhaus2") continue;
    const mit = da && a.length === basis.length ? ohne : lauf(a), vor = da ? lauf(b) : ohne, d = mit.map((m, i) => ({ s: m.income - vor[i]!.income, h: m.households - vor[i]!.households, b: m.population - vor[i]!.population, k: vor[i]!.krank - m.krank, w: m.wohl - vor[i]!.wohl })), n = d.length, m = (f: (q: (typeof d)[number]) => number) => d.reduce((q, z) => q + f(z), 0) / n;
    const fm = mit === ohne ? ohneFest : fest(a), fv = da ? fest(b) : ohneFest, mat = isCivicStage(item) ? civicNeed(item) : materialOf(item, "europe", jetzt) ?? { wood: 0, stone: 0 };
    zeilen.push({ item, preis: p, steuerTag: +m((q) => q.s).toFixed(1), steuerSumme: Math.round(m((q) => q.s) * dauer), buerger: +m((q) => q.b).toFixed(1), haushalte: +m((q) => q.h).toFixed(1), wenigsteHaushalte: Math.min(...d.map((q) => q.h)), gesuender: +(100 * m((q) => q.k)).toFixed(2), wohlstand: +m((q) => q.w).toFixed(2),
      holzJeTag: fm.holz - fv.holz, steinJeTag: fm.stein - fv.stein, holzlager: fm.holzlager - fv.holzlager, steinlager: fm.steinlager - fv.steinlager, kontor: +(fv.kontor - fm.kontor).toFixed(1), materialHolz: mat.wood, materialStein: mat.stone,
      vorratTage: +(fm.vorrat - fv.vorrat).toFixed(1), mangelTage: fm.mangel - fv.mangel });
  }
  return { zeilen, steuer: ohne[0]!.income, haushalte: ohne[0]!.households, buerger: ohne[0]!.population };
}

function main([ort = "grain", tag = "75", dauer = "180", spielweise = "regelmaessig"]: string[]) {
  const satzung = ({ grain: "farm", workshop: "craft", gateway: "trade" } as Record<string, CharterPath>)[ort] ?? "farm", r = kaufwirkung(ort, satzung, Number(tag), Number(dauer), 10, spielweise as keyof typeof PROFILES);
  console.log("standort;tag;tagessteuer;kauf;preis;steuer_je_tag;steuer_im_zeitraum;buerger;haushalte;wenigste_haushalte;kranke_prozentpunkte_weniger;zurueckverdient_nach_tagen;spielweise;wohlstand;holz_je_tag;stein_je_tag;holzlager;steinlager;kontor_prozent_billiger;material_holz;material_stein;knappster_vorrat_tage;mangeltage_im_jahr");
  for (const z of r.zeilen.sort((a, b) => b.steuerTag / b.preis - a.steuerTag / a.preis)) console.log([ort, tag, r.steuer, z.item, z.preis, z.steuerTag, z.steuerSumme, z.buerger, z.haushalte, z.wenigsteHaushalte, z.gesuender, z.steuerTag > 0 ? Math.round(z.preis / z.steuerTag) : "", spielweise, z.wohlstand, z.holzJeTag, z.steinJeTag, z.holzlager, z.steinlager, z.kontor, z.materialHolz, z.materialStein, z.vorratTage, z.mangelTage].join(";"));
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
