/**
 * E9 für Neugründungen mit 30 Tagen Schonfrist (docs/ft4-e1-schonfrist.md). Reine Messung, kein Spielcode. Je Dorf und Gründungstag:
 * 31 Dorftage der Simulation, dann bleibt das Dorf stehen (Kriterium Stephan 24.12.2026: Normaljahr, ohne Wachstum, ohne Gäste kein Mangel)
 * und wird ab dem ersten Versorgungstag 365 Tage mit dem Anfangsbestand E9 gerechnet.
 *   npx esbuild src/game/versorgung/kalibrierung/e9-schonfrist-lauf.ts --bundle --platform=node --format=cjs --alias:@=./src --outfile=/tmp/e9s.cjs
 *   TZ=UTC node /tmp/e9s.cjs <Jahr> <erster Tag im Jahr> <Schrittweite in Tagen> <Schonfrist, 0 = Versorgung ab Tag 1> <Vergleich 0, 1 oder 2> <bis Tag im Jahr>    → CSV
 */
import { simulate } from "../../simulation/engine";
import { LOCATIONS, PROFILES } from "../../simulation/profiles";
import { setRealm } from "../../time";
import type { Seed } from "../../world";
import { dorftag, leererBestand } from "../dorftag";
import { saisonAn } from "../eingabe";
import { parameterSatz } from "../parameter";
import { anfangsbestand, ANFANG_VERBRAUCHSTAGE, tageseingabe, tagesmitte, TAG_MS } from "../versorgungstag";

const SZENARIEN = [["regelmaessig", "farm", "grain"], ["regelmaessig", "craft", "workshop"], ["regelmaessig", "trade", "gateway"], ["regelmaessig", "trade", "gateway-river"],
  ["regelmaessig", "craft", "workshop-tight"], ["regelmaessig", "farm", "grain-trap"], ["sparsam", "farm", "grain"], ["sparsam", "craft", "workshop"],
  ["sparsam", "trade", "gateway-river"], ["optimierer", "farm", "grain"], ["optimierer", "trade", "gateway"], ["optimierer", "trade", "gateway-river"],
  ["gelegenheit", "craft", "workshop"], ["gelegenheit", "farm", "grain-free"]] as const;
const [jahr = 2027, von = 0, schritt = 1, frist0 = 30, vergleich = 0, letzter = 365] = process.argv.slice(2).map(Number), P = parameterSatz();
setRealm("europe");
console.log("profil;satzung;standort;gruendung;beginn_monat;esser;felder;e9_tage;mangeltage;erster_mangel;laengster;ungedeckt_mahlzeiten;nach_ernte_noch_mangel");
for (let k = von; k < letzter; k += schritt) for (const [p, c, o] of SZENARIEN) {
  const c0 = Date.UTC(jahr, 0, 1 + k), ende = new Date(c0 + frist0 * TAG_MS), j = ende.getUTCFullYear();
  // Vergleiche, keine Regeln: 1 = endet die Schonfrist zwischen 22. September und 30. November, dann erst am 1. Dezember;
  // 2 = endet sie in der zweiten Hälfte des Septembers oder Oktobers, dann erst am nächsten Monatsersten
  const m = ende.getUTCMonth(), ziel = vergleich === 1 && +ende >= Date.UTC(j, 8, 22) && +ende < Date.UTC(j, 11, 1) ? Date.UTC(j, 11, 1) : vergleich === 2 && (m === 8 || m === 9) && ende.getUTCDate() > 15 ? Date.UTC(j, m + 1, 1) : null;
  const frist = ziel === null ? frist0 : Math.round((ziel - c0) / TAG_MS), tag = frist + 1;
  const [x, y] = LOCATIONS[o]!.at, bis = c0 + tag * TAG_MS;
  const r = simulate({ profile: PROFILES[p], charter: c, location: o, days: tag, start: new Date(c0).toISOString(), neighbourDistance: 40 });
  const roads = [14, 45].map((d, i) => ({ target: `nb${i + 1}`, at: c0 + d * TAG_MS })).filter((q) => q.at <= bis);
  const s = { id: `00000000-sim-${p}-${c}-${o}`, name: "Sim", owner: "sim", x, y, hue: 0, realm: "europe", user_id: "sim", created_at: new Date(c0).toISOString(), charter: { path: c, at: c0 + TAG_MS },
    bought: r.finalBought!.filter((b) => b.at < bis || tag === 1), roads, civicRoads: roads.map((q) => ({ at: q.at })) } as unknown as Seed;
  const nb = (id: string, dx: number) => ({ id, name: id, owner: "nb", x: x + dx, y, hue: 0, realm: "europe", created_at: new Date(c0 - 60 * TAG_MS).toISOString() }) as Seed;
  const { eingabe } = tageseingabe({ dorf: s, welt: [s, nb("nb1", 40), nb("nb2", -40)], tag, bestand: leererBestand() });
  const dorf = { ...eingabe, personen: eingabe.personen.filter((q) => q.rolle !== "gast"), felder: eingabe.felder.map((f) => ({ ...f, betroffen: 0 })) }, monat = new Date(c0 + frist * TAG_MS).getUTCMonth();
  let b = anfangsbestand(dorf.personen.length, monat), n = 0, erster = 0, lauf = 0, lang = 0, fehlt = 0, spaet = 0;
  for (let i = 0; i < 365; i++) {
    const e = dorftag({ ...dorf, bestand: b, saison: saisonAn(tagesmitte(s, tag + i)) }, P); b = e.bestand;
    if (e.ungedeckt > 0) { n++; erster ||= i + 1; lang = Math.max(lang, ++lauf); fehlt += e.ungedeckt; if (i >= 270) spaet++; } else lauf = 0;
  }
  console.log([p, c, o, s.created_at.slice(0, 10), monat + 1, dorf.personen.length, dorf.felder.length, ANFANG_VERBRAUCHSTAGE[monat], n, erster, lang, (fehlt / 100).toFixed(1), spaet].join(";"));
}
