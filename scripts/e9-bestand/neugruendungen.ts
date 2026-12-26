/**
 * E9 für Neugründungen (docs/ft4-e1-schonfrist.md), ohne Produktionsdaten. Zwei Prüfungen an 14 Dörfern der Simulation:
 *
 * `stehend` – das Kriterium (Stephan 24.12.2026): Das Dorf wächst bis zu seinem ersten Versorgungstag wie im Spiel, bekommt E9 und bleibt dann
 *   365 Tage stehen. Kein Mangel im Normaljahr, ohne Gäste, an keinem Gründungstag, keine Toleranz.
 * `gekoppelt` – die Regel im laufenden Spiel: Zuzug, Dorfplan und Nahrung nach FT4 E1 vom Gründungstag an, mit Käufen, Gästen und Wachstum.
 *   Kein E9-Kriterium, sondern die Gegenprobe, dass die Regel auch im gekoppelten Dorf trägt.
 *
 * Beginn, Monat und Vorrat kommen aus dem Spielcode (ersterTag, anfangsbestandFuer) und werden gegen den abgeschriebenen Beschluss geprüft;
 * weicht einer ab, hält die Prüfung an. `30` und `ohne` sind Vergleiche ohne Verlängerung bzw. ohne Schonfrist, keine Regeln des Spiels.
 */
import { simulate } from "@/game/simulation/engine";
import { LOCATIONS, PROFILES } from "@/game/simulation/profiles";
import { setRealm } from "@/game/time";
import { leererBestand } from "@/game/versorgung/dorftag";
import { anfangsbestand, anfangsbestandFuer, schonfristEnde, tageseingabe, tagesanfang, TAG_MS } from "@/game/versorgung/versorgungstag";
import type { Seed } from "@/game/world";
import { beschlussGarben, beschlussMonat, beschlussSchonfristEnde } from "./beschluss";
import { ERTRAEGE, reihe, type Ertrag, type Reihe } from "./rechnung";

export const DOERFER = [["regelmaessig", "farm", "grain"], ["regelmaessig", "craft", "workshop"], ["regelmaessig", "trade", "gateway"], ["regelmaessig", "trade", "gateway-river"],
  ["regelmaessig", "craft", "workshop-tight"], ["regelmaessig", "farm", "grain-trap"], ["sparsam", "farm", "grain"], ["sparsam", "craft", "workshop"],
  ["sparsam", "trade", "gateway-river"], ["optimierer", "farm", "grain"], ["optimierer", "trade", "gateway"], ["optimierer", "trade", "gateway-river"],
  ["gelegenheit", "craft", "workshop"], ["gelegenheit", "farm", "grain-free"]] as const;
export const REGELN = ["spiel", "30", "ohne"] as const;
export type Regel = (typeof REGELN)[number];
export type Dorf = (typeof DOERFER)[number];
export type Fall = Readonly<{ dorf: Dorf; gruendung: number; beginn: number; /** Ende der Schonfrist */ ab: number; tag: number; monat: number; esser: number; e9: number; r: Reihe }>;

const gleich = (was: string, spiel: number, beschluss: number) => { if (spiel !== beschluss) throw new Error(`Unabhängige Nachrechnung weicht ab – ${was}: Spiel ${spiel}, Beschluss ${beschluss}. Prüfung angehalten`); };
const nachbar = (id: string, x: number, y: number, c0: number) => ({ id, name: id, owner: "nb", x, y, hue: 0, realm: "europe", created_at: new Date(c0 - 60 * TAG_MS).toISOString() }) as Seed;

/** Das Kriterium für ein Dorf und einen Gründungszeitpunkt. */
export function stehend(dorf: Dorf, c0: number, regel: Regel = "spiel", ertrag: Ertrag = "normal"): Fall {
  setRealm("europe");
  const [p, c, o] = dorf, [x, y] = LOCATIONS[o]!.at, wer = `${dorf.join("/")}, Gründung ${new Date(c0).toISOString()}`, geboren = { created_at: new Date(c0).toISOString() };
  gleich(`${wer}, Ende der Schonfrist`, schonfristEnde(geboren), beschlussSchonfristEnde(c0));
  const ab = regel === "spiel" ? schonfristEnde(geboren) : regel === "30" ? c0 + 30 * TAG_MS : c0, tag = Math.floor((ab - c0) / TAG_MS) + 1, bis = c0 + tag * TAG_MS;
  const r = simulate({ profile: PROFILES[p], charter: c, location: o, days: tag, start: geboren.created_at, neighbourDistance: 40 });
  // dieselben zwei Straßen wie in der Simulation (engine.ts: Tag 14 und 45, von den Spielprofilen angenommen)
  const roads = [14, 45].map((d, i) => ({ target: `nb${i + 1}`, at: c0 + d * TAG_MS })).filter((q) => q.at <= bis);
  const s = { ...geboren, id: `00000000-sim-${p}-${c}-${o}`, name: "Sim", owner: "sim", x, y, hue: 0, realm: "europe", user_id: "sim", charter: { path: c, at: c0 + TAG_MS },
    bought: r.finalBought!.filter((b) => b.at < bis), roads, civicRoads: roads.map((q) => ({ at: q.at })) } as unknown as Seed, welt = [s, nachbar("nb1", x + 40, y, c0), nachbar("nb2", x - 40, y, c0)];
  const { personen, arbeitskraefte, felder, gebaeude } = tageseingabe({ dorf: s, welt, tag, bestand: leererBestand() }).eingabe, bleibend = personen.filter((q) => q.rolle !== "gast");
  const monat = new Date(ab).getUTCMonth() + 1, bestand = anfangsbestand(bleibend.length, monat - 1);
  gleich(`${wer}, Anfangsbestand`, bestand.getreide, beschlussGarben(bleibend.length, monat) * 100);
  if (regel === "spiel") { const a = anfangsbestandFuer({ dorf: s, welt, stichtag: 0 }); gleich(`${wer}, erster Versorgungstag`, a.tag, tag); gleich(`${wer}, Monat`, a.monat + 1, beschlussMonat(c0, 0)); gleich(`${wer}, Bestand`, a.bestand.getreide, bestand.getreide); }
  const fest = { personen: bleibend, arbeitskraefte, gebaeude, felder: felder.map((f) => ({ ...f, betroffen: 0 })) }, beginn = tagesanfang(s, tag);
  return { dorf, gruendung: c0, beginn, ab, tag, monat, esser: bleibend.length, e9: bestand.getreide, r: reihe(beginn, 365, bestand, () => fest, ERTRAEGE[ertrag], ab) };
}

export type Kopplung = Readonly<{ dorf: Dorf; gruendung: number; ertrag: Ertrag; ersterTag: number; haushalte: number[]; dorfAbTag: number | null; mangeltage: number; ersterMangel: number; ungedeckt: number; /** Haushalte weniger als am Vortag */ rueckgang: number; zuzugAmMangeltag: number }>;
export const KOPPLUNG_TAGE = 300, HAUSHALTE_AN = [30, 90, 180, 300] as const;
/** Dasselbe Dorf im laufenden, gekoppelten Spiel. */
export function gekoppelt(dorf: Dorf, c0: number, ertrag: Ertrag = "normal"): Kopplung {
  const [p, c, o] = dorf, r = simulate({ profile: PROFILES[p], charter: c, location: o, days: KOPPLUNG_TAGE, start: new Date(c0).toISOString(), neighbourDistance: 40, zuzug: ertrag === "normal" ? {} : { ertrag: () => ERTRAEGE[ertrag] } });
  const z = r.zuzug!, mangel = z.filter((x) => x.ungedeckt > 0), mehr = z.map((x, i) => (i ? x.haushalte - z[i - 1]!.haushalte : 0));
  return { dorf, gruendung: c0, ertrag, ersterTag: z[0]!.day, haushalte: HAUSHALTE_AN.map((d) => r.daily[d - 1]!.households), dorfAbTag: r.rankDays[2] ?? null, mangeltage: mangel.length, ersterMangel: mangel[0]?.day ?? 0, ungedeckt: mangel.reduce((s, x) => s + x.ungedeckt, 0),
    rueckgang: mehr.filter((x) => x < 0).length, zuzugAmMangeltag: z.filter((x, i) => x.ungedeckt > 0 && mehr[i]! > 0).length };
}

export const KOPF = "profil;satzung;standort;gruendung;ende_schonfrist;erster_tag;monat;esser;e9_garben;mangeltage;erster_mangel;laengster;ungedeckt_mahlzeiten;niedrigster_bestand_garben";
export const zeile = (f: Fall) => [...f.dorf, new Date(f.gruendung).toISOString().slice(0, 16), new Date(f.ab).toISOString().slice(0, 16), f.tag, f.monat, f.esser, f.e9 / 100, f.r.mangeltage, f.r.ersterMangel || "", f.r.laengster, f.r.ungedeckt / 100, f.r.niedrigster / 100].join(";");
export const KOPF_K = `profil;satzung;standort;gruendung;ertrag;erster_tag;${HAUSHALTE_AN.map((d) => `haushalte_${d}`).join(";")};dorf_ab_tag;mangeltage;erster_mangel;ungedeckt_mahlzeiten;tage_mit_rueckgang;zuzug_am_mangeltag`;
export const zeileK = (k: Kopplung) => [...k.dorf, new Date(k.gruendung).toISOString().slice(0, 16), k.ertrag, k.ersterTag, ...k.haushalte, k.dorfAbTag ?? "", k.mangeltage, k.ersterMangel || "", k.ungedeckt / 100, k.rueckgang, k.zuzugAmMangeltag].join(";");
