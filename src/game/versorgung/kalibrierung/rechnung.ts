/**
 * FT3-2 Kalibrierung, Schritt 2 (offline): rechnet jede Momentaufnahme (proben.ts) mit dem FT3-1-Rechenkern über
 * mehrere Jahre und fasst das zweite Jahr zusammen (eingeschwungener Zustand). Keine eigene Versorgungsregel: jeder Tag
 * ist `dorftag`; Saison aus season.ts (saisonAn), Hochwasser über ueberdeckterAnteil wie eingabe.ts betroffenheit.
 *
 * Modellannahmen der Rechnung (docs/ft3-2-kalibrierung.md, Abschnitt „Annahmen“):
 *  A1 Das Dorf bleibt ab der Momentaufnahme unverändert (Personen, Felder, Bauten, Stellen) – Stationärtest je Größe.
 *  A2 Esser = alle Bürger der Haushalte (einschließlich Gesinde); kein Schulze, keine Gäste, keine Abwesenden.
 *  A3 Arbeitskräfte = Bürger von 16 bis 65 Jahren (die Altersgrenzen des Spiels in people.ts).
 *  A4 Stellen für Fischer, Jäger, Müller, Bäcker, Käser = die Zahl der Personen, die das Spiel heute in diesen Berufen
 *     beschäftigt (townOf); Käser = Personen mit Arbeitsplatz in der Molkerei.
 *  A5 Anfangsbestand 0 am Tag der Momentaufnahme; ausgewertet wird das zweite Jahr.
 */
import { dorftag, leererBestand, WAREN, HUNDERTSTEL, type Bestand, type Feld, type Gebaeude, type Person } from "../dorftag";
import { saisonAn, ueberdeckterAnteil } from "../eingabe";
import { parameterSatz, wert, type Parameter } from "../parameter";
import type { VersorgungsProbe } from "../../simulation/versorgung-probe";

const TAG_MS = 864e5;
/** Mittag des Tages: Saisonwert des Tages (season.ts ist stetig; der Mittag ist der Tagesmittelwert bis auf Rundung). */
const MITTAG_MS = TAG_MS / 2;
const JAHR = 365;

export type Variante = Readonly<{
  /** Ertragsminderung in jedem Jahr (dauerhaft ungünstig): Faktor auf jeden Rohertrag. */
  ertragsfaktor?: number;
  /** Missjahr: nur im ausgewerteten (letzten) Jahr dieser Faktor auf jeden Rohertrag, die Jahre davor normal. */
  missjahr?: number;
  /** Molkerei so behandeln, als gäbe es keine (Prüfung der Weide-Regel). */
  ohneMolkerei?: boolean;
  /** Mühle und Bäcker abschalten (Dorf ohne Verarbeitung, E4-Prüfung). */
  ohneVerarbeitung?: boolean;
  /** Fischer und Jäger abschalten. */
  ohneFischJagd?: boolean;
  /** Getreidelagerbonus ignorieren (Nachweis „ohne Kornspeicher versorgt“). */
  ohneLagerbonus?: boolean;
  /** Zusätzliche Arbeitskräfte-Obergrenze als Anteil der Erwachsenen (Konkurrenz mit anderen Berufen). */
  kraefteAnteil?: number;
  /** Synthetisches Hochwasser: Anteil der Felder, der jedes Jahr am selben Tag überflutet wird (Belastungsfall). */
  flutAnteil?: number; flutTag?: number; flutDauerTage?: number;
  /** Jahre der Rechnung (ausgewertet wird das letzte volle Jahr). */
  jahre?: number;
}>;

export type Jahreswert = {
  bedarf: number; ungedeckt: number; mangelTage: number; laengsterMangel: number;
  bauernMittel: number; bauernMax: number; erwachsene: number; arbeitMax: number;
  getreideMin: number; getreideMax: number; getreideGrenze: number; grenzeErreichtTage: number;
  verdorbenGetreide: number; erzeugtGetreide: number; milchVerdorben: number; milchErzeugt: number; mehlMax: number; kaeseMax: number; verdorbenTageswaren: number;
  weide: number; kaeseMittel: number; kaeseEnde: number; kaeseErzeugt: number; kaeseVerbraucht: number; milchUnterWeideTage: number;
  verbrauchtGetreide: number; verbrauchtBrot: number;
  anteil: Record<string, number>; jahr1Ungedeckt: number; jahr1MangelTage: number;
};

/** Eingaben des Kerns aus einer Momentaufnahme (A2–A4). */
export function eingabeAus(p: VersorgungsProbe, v: Variante) {
  const personen: Person[] = Array.from({ length: p.buerger }, () => ({ rolle: "buerger" as const }));
  const j = p.jobs as Record<string, number | undefined>;
  const g = p.gekauft;
  const gebaeude: Gebaeude = {
    fischer: v.ohneFischJagd ? 0 : j["fisher"] ?? 0, jaeger: v.ohneFischJagd ? 0 : j["hunter"] ?? 0,
    muehle: v.ohneVerarbeitung ? 0 : j["miller"] ?? 0, baecker: v.ohneVerarbeitung ? 0 : j["baker"] ?? 0,
    kaeser: v.ohneVerarbeitung ? 0 : p.kaeser,
    molkerei: !v.ohneMolkerei && g.molkerei, erntedankhalle3: g.erntedankhalle3, leuchtturm1: g.leuchtturm1,
    kornspeicher: !v.ohneLagerbonus && g.kornspeicher, speicher2: !v.ohneLagerbonus && g.speicher2,
    speicher3: !v.ohneLagerbonus && g.speicher3, bauernmarkGeselle: !v.ohneLagerbonus && g.farm && g.rank2,
  };
  const grenze = v.kraefteAnteil === undefined ? p.erwachsene : Math.floor(p.erwachsene * v.kraefteAnteil);
  return { personen, gebaeude, arbeitskraefte: grenze };
}

/**
 * Ertragsminderung eines ungünstigen Jahres: auf die Saisonfaktoren aller Rohwaren, nicht auf die Ertragsparameter –
 * die Zahl der Bauern (Ziel aus ertragAcker) weiß von der Missernte nichts, wie im Spiel.
 */
function minderung(p: Parameter, f: number): Parameter {
  if (f === 1) return p;
  const out: Record<string, number> = { ...p } as Record<string, number>;
  for (const n of Object.keys(out)) if (n.startsWith("saison_")) out[n] = out[n]! * f;
  return out as Parameter;
}

export function rechne(probe: VersorgungsProbe, werte: Parameter, v: Variante = {}): Jahreswert {
  const p = minderung(parameterSatz(werte), v.ertragsfaktor ?? 1);
  const pMiss = minderung(p, v.missjahr ?? 1);
  const { personen, gebaeude, arbeitskraefte } = eingabeAus(probe, v);
  const erholung = wert(p, "erholungsTage") * TAG_MS;
  // Hochwasserzeiträume je Feldkachel (dieselben Fluten wie die Häuser, disasters.ts floods; Probe bis 400 Tage voraus)
  const zeitraeume = new Map<number, [number, number][]>();
  for (const f of probe.fluten) for (const k of f.felder) {
    const z = zeitraeume.get(k) ?? []; z.push([f.at, f.end + erholung]); zeitraeume.set(k, z);
  }
  const jahre = v.jahre ?? 2;
  let bestand: Bestand = leererBestand();
  const leer = (): Jahreswert => ({ bedarf: 0, ungedeckt: 0, mangelTage: 0, laengsterMangel: 0, bauernMittel: 0, bauernMax: 0,
    erwachsene: probe.erwachsene, arbeitMax: 0, getreideMin: Infinity, getreideMax: 0, getreideGrenze: 0, grenzeErreichtTage: 0,
    verdorbenGetreide: 0, erzeugtGetreide: 0, milchVerdorben: 0, milchErzeugt: 0, mehlMax: 0, kaeseMax: 0, verdorbenTageswaren: 0, weide: 0, kaeseMittel: 0, kaeseEnde: 0, kaeseErzeugt: 0, kaeseVerbraucht: 0, milchUnterWeideTage: 0, verbrauchtGetreide: 0, verbrauchtBrot: 0, anteil: {}, jahr1Ungedeckt: 0, jahr1MangelTage: 0 });
  let w = leer(), lauf = 0, jahr1U = 0, jahr1M = 0;
  const flutFelder = v.flutAnteil ? new Set(probe.felder.slice(0, Math.round(probe.felder.length * v.flutAnteil)).map(([k]) => k)) : null;
  for (let d = 0; d < jahre * JAHR; d++) {
    if (d % JAHR === 0) { if (d === JAHR) { jahr1U = w.ungedeckt; jahr1M = w.mangelTage; } w = leer(); lauf = 0; }
    const von = probe.now + d * TAG_MS, bis = von + TAG_MS;
    const felder: Feld[] = probe.felder.map(([kachel, art]) => {
      const z = [...(zeitraeume.get(kachel) ?? [])];
      if (flutFelder?.has(kachel)) for (let y = 0; y < jahre + 1; y++) {
        const a = probe.now + (y * JAHR + (v.flutTag ?? 60)) * TAG_MS;
        z.push([a, a + (v.flutDauerTage ?? 2) * TAG_MS + erholung]);
      }
      return { kachel, art, betroffen: z.length ? ueberdeckterAnteil(z, von, bis) : 0 };
    });
    const r = dorftag({ saison: saisonAn(von + MITTAG_MS), personen, arbeitskraefte, felder, gebaeude, bestand }, d >= (jahre - 1) * JAHR ? pMiss : p);
    bestand = r.bestand;
    w.bedarf += r.bedarf; w.ungedeckt += r.ungedeckt;
    if (r.ungedeckt > 0) { w.mangelTage++; lauf++; w.laengsterMangel = Math.max(w.laengsterMangel, lauf); } else lauf = 0;
    w.bauernMittel += r.arbeit.bauern / JAHR; w.bauernMax = Math.max(w.bauernMax, r.arbeit.bauern);
    const arbeit = r.arbeit.bauern + r.arbeit.fischer + r.arbeit.jaeger + r.arbeit.mueller + r.arbeit.baecker + r.arbeit.kaeser;
    w.arbeitMax = Math.max(w.arbeitMax, arbeit);
    w.getreideMin = Math.min(w.getreideMin, r.bestand.getreide); w.getreideMax = Math.max(w.getreideMax, r.bestand.getreide);
    w.getreideGrenze = r.getreidegrenze; if (r.verdorben.getreide > 0) w.grenzeErreichtTage++;
    w.verdorbenGetreide += r.verdorben.getreide; w.erzeugtGetreide += r.erzeugt.getreide;
    w.milchVerdorben += r.milch.verdorben; w.milchErzeugt += r.milch.erzeugt;
    w.mehlMax = Math.max(w.mehlMax, r.bestand.mehl); w.kaeseMax = Math.max(w.kaeseMax, r.bestand.kaese);
    w.verdorbenTageswaren += r.verdorben.brot + r.verdorben.fisch + r.verdorben.wild;
    w.weide += r.milch.weide; w.kaeseMittel += r.bestand.kaese / JAHR; w.kaeseEnde = r.bestand.kaese;
    w.kaeseErzeugt += r.verarbeitetAus.kaese; w.kaeseVerbraucht += r.verbraucht.kaese;
    if (r.milch.erzeugt < r.milch.weide) w.milchUnterWeideTage++;
    w.verbrauchtGetreide += r.verbraucht.getreide; w.verbrauchtBrot += r.verbraucht.brot;
    // Mahlzeiten je Ware (verbraucht × Nährwert), nur zur Zusammensetzung
    const nw: Record<string, number> = { brot: wert(p, "naehrwertBrot"), fisch: wert(p, "naehrwertFisch"), wild: wert(p, "naehrwertWild"),
      kaese: wert(p, "naehrwertKaese"), mehl: wert(p, "naehrwertMehlOhneBaecker"), getreide: wert(p, "naehrwertBrei") };
    for (const ware of WAREN) w.anteil[ware] = (w.anteil[ware] ?? 0) + r.verbraucht[ware] * nw[ware]!;
  }
  for (const ware of WAREN) w.anteil[ware] = w.bedarf ? +(w.anteil[ware]! / w.bedarf).toFixed(3) : 0;
  w.jahr1Ungedeckt = jahr1U; w.jahr1MangelTage = jahr1M;
  return w;
}

/** Bedarf eines Tages in Tagen Breibedarf (für Lagerangaben). */
export const tageBrei = (menge: number, esser: number, p: Parameter) =>
  esser ? menge / (esser * wert(p, "mahlzeitenJeEsser") / wert(p, "naehrwertBrei") * HUNDERTSTEL) : 0;
