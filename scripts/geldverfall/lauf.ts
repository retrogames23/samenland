/**
 * Offline-Werkzeug (docs/versuch-geldverfall.md): ein Dorf mit einer der Regelvarianten bis zur Hansestadt, höchstens <Tage>. Nichts im Spiel benutzt diese Datei.
 *   npx tsx scripts/geldverfall/lauf.ts <Ausgabeordner> <Variante> <Dorf> <Spieler> [Tage]
 * Variante: stand (abgeschaltete PRs, fünf Stiftungen), a, b, c, ab, abc; januar = ohne Nahrungskopplung und ohne die abgeschalteten PRs.
 * Spieler: alles, alle4, alle14 (geben restlos aus), zuerst (große Bauten vor Stiftungen), klug (wie zuerst, legt vorher das Geld für den nächsten gewöhnlichen Kauf zurück), sparer (legt zurück, stiftet kaum, baut keine Monumente).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { simulate } from "../../src/game/simulation/engine";
import { verfallsgrund } from "../../src/game/simulation/angebot";
import { PROFILES } from "../../src/game/simulation/profiles";
import { d15Plan } from "../../src/game/simulation/validierung";
import { KOPPLUNGSSTART_TEST } from "../../src/game/versorgung/kopplungsstart";
import { VERSUCH } from "../../src/game/versuch";

type Dorf = { ort: string; satzung: string; wege: 0 | 1 | 2; start: string; tage: number; /** Dorftag, ab dem die Kopplung gilt (Bestandsdorf) */ ab?: number };
export const DOERFER: Record<string, Dorf> = {
  "korn-2": { ort: "grain", satzung: "farm", wege: 2, start: "2027-03-01", tage: 700 }, "werk-2": { ort: "workshop", satzung: "craft", wege: 2, start: "2027-03-01", tage: 700 },
  "tor-2": { ort: "gateway", satzung: "trade", wege: 2, start: "2027-03-01", tage: 700 },
  "korn-1": { ort: "grain", satzung: "farm", wege: 1, start: "2027-03-01", tage: 600 }, "tor-1": { ort: "gateway", satzung: "trade", wege: 1, start: "2027-03-01", tage: 700 },
  "korn-0": { ort: "grain", satzung: "farm", wege: 0, start: "2027-03-01", tage: 500 }, "werk-0": { ort: "workshop", satzung: "craft", wege: 0, start: "2027-03-01", tage: 500 },
  "korn-2-winter": { ort: "grain", satzung: "farm", wege: 2, start: "2027-11-01", tage: 700 }, "werk-2-sommer": { ort: "workshop", satzung: "culture", wege: 2, start: "2027-07-10", tage: 700 },
  "tor-2-bestand": { ort: "gateway", satzung: "trade", wege: 2, start: "2026-11-20", tage: 800, ab: 376 },   // Kopplung erst ab 01.12.2027, vorher Stiftungen mit Wachstum
};
const [ziel, variante, dorf, spieler, tage] = process.argv.slice(2) as string[], D = DOERFER[dorf!], S: Record<string, object> = {
  alles: { loginEvery: 1 }, alle4: { loginEvery: 4 }, alle14: { loginEvery: 14 }, zuerst: { loginEvery: 1 }, klug: { loginEvery: 1 }, sparer: { loginEvery: 1, monumentsFrom: null, reserve: 500 } };
if (!ziel || !D || !S[spieler!] || !/^(stand|a|b|c|ab|abc|januar)$/.test(variante ?? "")) { console.error("Aufruf: siehe Kopf der Datei"); process.exit(2); }
if (variante !== "stand" && variante !== "januar") Object.assign(VERSUCH, { stiftFrei: variante!.includes("a"), grossAbKleinstadt: variante!.includes("b"), preisOhneStiftung: variante!.includes("c") });
const t0 = Date.parse(`${D.start}T00:00:00Z`), T0 = Date.now(); if (variante !== "januar") KOPPLUNGSSTART_TEST.ab = t0 + (D.ab ? D.ab - 1 : 0) * 864e5;
const r = simulate({ profile: { ...PROFILES.optimierer, key: "optimierer", reserve: 0, wondersPerWeek: 0, visitsPerWeek: 0, princeEvery: null, ausbau: true, ...S[spieler!] } as never,
  charter: D.satzung as never, location: D.ort, start: `${D.start}T00:00:00Z`, days: Number(tage ?? D.tage), stopAfterHanse: 0, neighbourDistance: 40, neighbours: D.wege, heute: true, angebot: true, monumentPlan: d15Plan(),
  built: { geldpaket: true, meister: true, ...(spieler === "sparer" ? { civicShare: 0.1, stiftShare: 0.02 } : { civicShare: 1, stiftShare: 0.5, restlos: true, stiftZuletzt: spieler === "zuerst" || spieler === "klug", spart: spieler === "klug" }) }, ...(variante === "januar" ? {} : { zuzug: D.ab ? { ab: D.ab } : {} }) });
const art = (s: string) => (/^stift:/.test(s) ? "stiftung" : /^(spital|waage)/.test(s) ? "gemeindebau" : /^(mon:)?(cathedral|university|exchange|orangery)/.test(s) ? /(cathedral|university|exchange|orangery)/.exec(s)![1]! : /^(mon:)?(belfry|theater|harvest|guildtower|lighthouse|opera)/.test(s) ? "uebrige_monumente" : /^chest/.test(s) ? "truhe" : s === "raid" ? "raub" : "gewoehnlich");
const ausgaben: Record<string, number> = {}; for (const b of r.ledger) if (b.kind === "debit") ausgaben[art(b.source)] = (ausgaben[art(b.source)] ?? 0) + b.amount;
const A = r.angebot!, login = A.filter((a) => a.login), rang: Record<string, object> = {};
for (const k of [1, 2, 3, 4, 5]) { const d = r.daily.filter((x) => x.rank === k), a = login.filter((x) => r.daily[x.day - 1]?.rank === k); if (d.length) rang[k] = { ab: d[0]!.day, tage: d.length, einnahmen: d.reduce((n, x) => n + x.income, 0), verfall: d.reduce((n, x) => n + x.lost, 0), ausgaben: d.reduce((n, x) => n + x.spent, 0), offenMittel: Math.round(a.reduce((n, x) => n + x.offen, 0) / Math.max(1, a.length)), ohneAngebot: a.filter((x) => x.posten === 0).length, besuche: a.length }; }
const stiftEin = A.reduce((n, a) => n + a.stiftAbgabe, 0);
mkdirSync(ziel, { recursive: true });
writeFileSync(`${ziel}/${variante}_${dorf}_${spieler}.json`, JSON.stringify({ variante, dorf, spieler, kleinstadt: r.rankDays[3] ?? null, handelsstadt: r.rankDays[4] ?? null, hansestadt: r.hansestadtDay, tage: r.daily.length,
  einnahmen: r.gross, verfall: r.lost, grund: verfallsgrund(A, r.daily), ausgabenGesamt: r.spent, ausgaben, rang, stiftungen: r.built!.stift.closes, stiftEin, monumente: r.bought.filter((b) => /^(cathedral|university|exchange|orangery|theater|harvest|guildtower|lighthouse|belfry)/.test(b.item)).map((b) => [b.item, b.day]),
  stift: r.built!.stift.rows.map((x) => [x.bau, x.nr, x.price, Math.round((Date.parse(x.opened_at) - t0) / 864e5), x.closedDay]), mangeltage: (r.zuzug ?? []).filter((z) => z.ungedeckt > 0).length,
  grenzen: (r.zuzug ?? []).map((z) => z.grenze), tag: r.daily.map((d, i) => [d.day, d.rank, d.population, d.households, d.tax, d.balance, d.cap, d.lost, d.spent, A[i]!.offen, A[i]!.zahlbar, A[i]!.posten, A[i]!.stiftAbgabe, +A[i]!.krank.toFixed(4), A[i]!.kontor, +A[i]!.wohlstand.toFixed(2)]), sek: Math.round((Date.now() - T0) / 1000) }));
console.log(variante, dorf, spieler, "Kleinstadt", r.rankDays[3], "Hanse", r.hansestadtDay, "Verfall", r.lost, r.gross, JSON.stringify(verfallsgrund(A, r.daily)), JSON.stringify(ausgaben), "Stift", stiftEin, `${Math.round((Date.now() - T0) / 1000)}s`);
