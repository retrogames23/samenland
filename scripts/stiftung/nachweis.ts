/**
 * Nachweise zur Stiftung mit Wachstum (docs/stiftung-wachstum.md), an der umgesetzten Regel: Alles läuft durch den Spielcode, nur der Schalter
 * (stiftungszeit.ts STIFT_NEU_TEST) wird umgelegt. Keine Produktionsdaten, kein Netz, keine Datenbank.
 *
 * Je Dorf ein Lauf der Simulation mit der neuen Regel. Danach werden DIESELBEN Käufe und Zahlungen Tag für Tag dreimal ausgewertet:
 *   leer  – ohne die Stiftungszeilen
 *   alt   – mit den Zeilen, neue Regel aus (Krankheit und Kontor wie heute)
 *   neu   – mit den Zeilen, neue Regel an
 * 1 Wachstum:      neu gegen alt, täglich Bürger, Haushalte und Steuer, jeden fünften Tag der Rang. Nie weniger, am Ende mehr.
 * 2 Nebenwirkung:  neu gegen alt müssen Krankheitsrisiko, Kontorfaktor und die Steuer beider Nachbardörfer an jedem Tag gleich sein.
 * 3 Nahrung:       dieselben Zeilen gekoppelt (FT4 E1, gekoppelteZeilen): kein Mangeltag mehr; Haushalte neu gegen alt.
 * Dazu drei freie Läufe (nie stiften, heutige Regel, neue Regel), in denen das Geld dafür woanders fehlt.
 */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { simulate } from "@/game/simulation/engine";
import { LOCATIONS, PROFILES } from "@/game/simulation/profiles";
import { d15Plan } from "@/game/simulation/validierung";
import type { SimConfig } from "@/game/simulation/types";
import { residentTax } from "@/game/resident-tax";
import { townRank } from "@/game/rank";
import { sickChance } from "@/game/sickness";
import { waageFactor } from "@/game/stiftung";
import { STIFT_NEU_TEST } from "@/game/stiftungszeit";
import { setRealm } from "@/game/time";
import { gekoppelteZeilen } from "@/game/versorgung/zulassungen";
import type { Seed } from "@/game/world";

const D = 864e5;
/** Die Kennung bestimmt Größe und Berufe der Haushalte. `--kennung` rechnet dieselben Käufe für ein anderes Dorf, zur Probe auf Zufall. */
let kennung = "";
export const FAELLE = [["grain", "farm", "regelmaessig", "2026-12-26"], ["workshop", "craft", "regelmaessig", "2026-12-26"], ["gateway", "trade", "regelmaessig", "2026-12-26"], ["grain", "culture", "regelmaessig", "2026-12-26"],
  ["grain", "farm", "gelegenheit", "2026-12-26"], ["grain", "farm", "optimierer", "2026-12-26"], ["grain", "farm", "sparsam", "2026-12-26"],
  ["grain", "farm", "regelmaessig", "2027-03-20"], ["grain", "farm", "regelmaessig", "2027-06-21"], ["grain", "farm", "regelmaessig", "2027-09-28"]] as const;
export type Fall = (typeof FAELLE)[number];

export const grund = ([ort, satzung, profil, start]: Fall, tage: number): SimConfig => ({ start: `${start}T00:00:00Z`, neighbourDistance: 40, monumentPlan: d15Plan(), heute: true, days: tage, rankEvery: 1, location: ort, charter: satzung,
  profile: { ...PROFILES[profil], ausbau: PROFILES[profil].civic } });
const schalter = (an: boolean) => { if (an) STIFT_NEU_TEST["europe"] = 0; else delete STIFT_NEU_TEST["europe"]; };
type Kauf = NonNullable<Seed["bought"]>[number];
type Tag = { buerger: number; haushalte: number; steuer: number; rang: number | null; krank: number; kontor: number; nachbarn: number };

function welt([ort, satzung, , start]: Fall, alle: readonly Kauf[], now: number): Seed[] {
  const c0 = Date.parse(start), [x, y] = LOCATIONS[ort]!.at, roads = [14, 45].map((d, i) => ({ target: `nb${i + 1}`, at: c0 + d * D })).filter((q) => q.at <= now);
  const nb = (id: string, dx: number) => ({ id, name: id, owner: "nb", user_id: "nb", x: x + dx, y, hue: 0, realm: "europe", created_at: new Date(c0 - 60 * D).toISOString() }) as Seed;
  return [{ id: kennung || `00000000-sim-${ort}-${satzung}`, name: "Sim", owner: "sim", x, y, hue: 0, realm: "europe", user_id: "sim", created_at: new Date(c0).toISOString(), ...(now >= c0 + D ? { charter: { path: satzung, at: c0 + D } } : {}),
    bought: alle.filter((b) => b.at <= now), roads, civicRoads: roads.map((q) => ({ at: q.at })) } as unknown as Seed, nb("nb1", 40), nb("nb2", -40)];
}
export function auswerten(f: Fall, alle: readonly Kauf[], tage: number, neu: boolean): Tag[] {
  setRealm("europe"); schalter(neu);
  try { return Array.from({ length: tage }, (_, i) => { const now = Date.parse(f[3]) + (i + 1) * D, w = welt(f, alle, now), s = w[0]!, t = residentTax(s, w, now);
    return { buerger: t.population, haushalte: t.households, steuer: t.income, rang: (i + 1) % 5 ? null : townRank(s, w, now), krank: sickChance(s, now), kontor: waageFactor(s, now), nachbarn: residentTax(w[1]!, w, now).income + residentTax(w[2]!, w, now).income }; });
  } finally { schalter(false); }
}
export function gekoppelt(f: Fall, alle: readonly Kauf[], tage: number, neu: boolean) {
  setRealm("europe"); schalter(neu);
  try {
    const c0 = Date.parse(f[3]), dorf = welt(f, [], c0)[0]!, z: { tag: number; haushalte: number; ungedeckt: number }[] = []; let nach: { tag: number; getreide: number; mehl: number; kaese: number } | null = null; const zu: NonNullable<Seed["zuzug"]>[number][] = [];
    for (;;) {
      const r = gekoppelteZeilen({ dorf, stichtag: c0, jetzt: c0 + tage * D, nach, hoechstens: 20, weltAm: (t) => { const w = welt(f, alle, t); return zu.length ? [{ ...w[0]!, zuzug: zu.filter((q) => q.at <= t) }, w[1]!, w[2]!] : w; } });
      if (!r.zeilen.length) return z;
      for (const q of r.zeilen) if (q.art === "tag") { const h = (q.beleg as { zuzug?: { haushalte: number } }).zuzug; z.push({ tag: q.tag, haushalte: h?.haushalte ?? z.at(-1)!.haushalte, ungedeckt: q.ungedeckt }); }   // ohne Eintrag: unverändert
      const l = r.zeilen.at(-1)!; nach = { tag: l.tag, getreide: l.getreide, mehl: l.mehl, kaese: l.kaese }; zu.splice(0, zu.length, ...r.stand!.dorf.zuzug!);
    }
  } finally { schalter(false); }
}
const stift = (b: Kauf) => /^stift:/.test(b.item), summe = (l: readonly number[]) => l.reduce((a, b) => a + b, 0), bei = <T,>(l: readonly T[], t: number) => l[Math.min(t, l.length) - 1]!;

export function nachweis(f: Fall, tage: number) {
  const c = grund(f, tage), plan = simulate({ ...c, built: { stiftNeu: true } }), alle = plan.finalBought!, ohne = alle.filter((b) => !stift(b));
  const leer = auswerten(f, ohne, tage, false), alt = auswerten(f, alle, tage, false), neu = auswerten(f, alle, tage, true), paar = <K extends keyof Tag>(k: K) => neu.map((n, i) => [n[k], alt[i]![k]] as const);
  // gekoppelt mit dem Kaufplan eines gekoppelten Laufs, damit die Käufe zum gebremsten Dorf passen
  const kp = simulate({ ...c, built: { stiftNeu: true }, zuzug: {} }), kAlt = gekoppelt(f, kp.finalBought!, tage, false), kNeu = gekoppelt(f, kp.finalBought!, tage, true), fallend = (l: typeof kAlt) => l.filter((q, i) => i > 0 && q.haushalte < l[i - 1]!.haushalte).length;
  const frei = Object.fromEntries((["ungekoppelt", "gekoppelt"] as const).flatMap((k) => (["nie", "heute", "neu"] as const).map((v) => {
    const r = v === "neu" ? (k === "gekoppelt" ? kp : plan) : simulate({ ...c, built: v === "nie" ? { stiften: false } : {}, ...(k === "gekoppelt" ? { zuzug: {} } : {}) });
    return [`${k}, ${v}`, { hansestadt: r.hansestadtDay, steuer: summe(r.daily.map((q) => q.tax)), buerger: r.daily.at(-1)!.population, eingezahlt: r.built!.stift.deposits, verfallen: r.lostShare, mangeltage: r.zuzug?.filter((q) => q.ungedeckt > 0).length ?? null }]; })));
  return { fall: f.join("/"), tage, eingezahlt: plan.built!.stift.deposits, ersteStiftung: Math.round(((alle.find((b) => /^stift:[a-z]+:\d+$/.test(b.item))?.at ?? NaN) - Date.parse(f[3])) / D), stiftungstage: plan.built!.stift.endowedDays,
    wachstum: { buerger: [100, 200, 400, tage].map((t) => [t, bei(leer, t).buerger, bei(alt, t).buerger, bei(neu, t).buerger]), steuer: [summe(leer.map((q) => q.steuer)), summe(alt.map((q) => q.steuer)), summe(neu.map((q) => q.steuer))],
      tageWenigerBuerger: paar("buerger").filter(([n, a]) => n < a).length, tageWenigerHaushalte: paar("haushalte").filter(([n, a]) => n < a).length, tageWenigerRang: paar("rang").filter(([n, a]) => n !== null && a !== null && n < a).length, tageMehrBuerger: paar("buerger").filter(([n, a]) => n > a).length },
    nebenwirkung: { krankheit: paar("krank").filter(([n, a]) => n !== a).length, kontor: paar("kontor").filter(([n, a]) => n !== a).length, nachbarn: paar("nachbarn").filter(([n, a]) => n !== a).length },
    nahrung: { mangeltage: [kAlt, kNeu].map((l) => l.filter((q) => q.ungedeckt > 0).length), rueckgang: [fallend(kAlt), fallend(kNeu)], tageWenigerHaushalte: kNeu.filter((q, i) => q.haushalte < kAlt[i]!.haushalte).length, haushalte: [90, 180, 300, tage].map((t) => [t, ...[kAlt, kNeu].map((l) => l.find((q) => q.tag === Math.min(t, tage))?.haushalte ?? 0)]) },
    frei };
}
const HILFE = "node scripts/stiftung/start.mjs --ausgabe <leerer Ordner> [--tage 600] [--teil 1/2] [--fall 1] [--kennung 11111111-aaaa-4000-8000-000000000001]";
export function main(args: string[], codestand: string): number {
  const f: Record<string, string> = {}; for (let i = 0; i < args.length; i += 2) { const k = args[i]!.replace(/^--/, ""), v = args[i + 1]; if (!["ausgabe", "tage", "teil", "fall", "kennung"].includes(k) || v === undefined) throw new Error(HILFE); f[k] = v; }
  const [n, m] = (f["teil"] ?? "1/1").split("/").map(Number) as [number, number], tage = Number(f["tage"] ?? 600), aus = f["ausgabe"]; kennung = f["kennung"] ?? ""; if (!aus || !(n >= 1 && n <= m) || !Number.isInteger(tage) || tage < 60) throw new Error(HILFE);
  if (existsSync(aus) && readdirSync(aus).length) throw new Error(`Ausgabeordner ist nicht leer: ${aus}`); mkdirSync(aus, { recursive: true });
  const faelle = f["fall"] ? [FAELLE[Number(f["fall"]) - 1]!] : FAELLE.filter((_, i) => i % m === n - 1), l = faelle.map((x) => { const r = nachweis(x, tage); console.log(JSON.stringify(r)); return r; });
  writeFileSync(path.join(aus, "nachweis.json"), JSON.stringify({ codestand, faelle: l }, null, 1) + "\n"); return 0;
}
