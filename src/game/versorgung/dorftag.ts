/**
 * FT3-1a Rechenkern „Dorftag“ (docs/ft3-1-rechenkern.md; Produktentscheidungen C1–C11 vom 20.12.2026).
 *
 * Eine reine, deterministische Funktion: ein Tag eines Dorfs, ohne Datenbank, ohne Uhr, ohne eigenen Kalender.
 * Nicht verdrahtet – kein Spielpfad ruft sie auf; Buchung und Speicherort (FT3-3, C12) sind ausdrücklich offen.
 *
 * Mengen in ganzen Hundertsteln einer Einheit (1 Garbe, 1 Mehl, 1 Brot …), damit Server und Simulation
 * dasselbe rechnen. Jede kalibrierbare Zahl kommt aus `parameter` (parameter.ts); im Rechenteil stehen nur die
 * benannten Strukturkonstanten unten.
 *
 * Ablauf (Soll-Architektur, Abschnitt „Ablauf eines Tages“):
 *   1 Arbeitskräfte (R6, C10)  2 Roherzeugung je Kachel mit Saison (R14), Hochwasser (C1), Leuchtturm (C2)
 *   3 Verarbeitung Mühle → Bäcker, Molkerei (C4, C10)  4 Verbrauch: Verderbliches, dann Käse, Mehl, Brei (C3, C9)
 *   5 Verderb der Tageswaren (C6)  6 Getreidegrenze mit Getreidelagerbonus (R12, C7, C8)  7 Ausgabe, Erhaltung (R3)
 */
import { wert, saisonParameter, JAHRESZEITEN, type Parameter, type Saisonware } from "./parameter";

/** Ein Ganzes in Hundertsteln. */
export const HUNDERTSTEL = 100;
/** Neutraler Faktor (keine Minderung, kein Aufschlag). */
const EINS = 1;

/** Lagerware (C6: Getreide, Mehl, Käse) und Tageswaren (Brot, Fisch, Wild verderben am Tagesende). */
export const WAREN = ["getreide", "mehl", "brot", "fisch", "wild", "kaese"] as const;
export type Ware = (typeof WAREN)[number];
export const LAGERWAREN: readonly Ware[] = ["getreide", "mehl", "kaese"];
export const TAGESWAREN: readonly Ware[] = ["brot", "fisch", "wild"];
/** Zwischenprodukt der Molkerei, kein Bestand: nur so viel Weideertrag wird Milch, wie die Käser am Tag verarbeiten (FT3-2). */
export type Zwischenware = "milch";

export type Bestand = Readonly<Record<Ware, number>>;
export const leererBestand = (): Record<Ware, number> => ({ getreide: 0, mehl: 0, brot: 0, fisch: 0, wild: 0, kaese: 0 });

/** Saisongewichte des Tages (season.ts seasonAt, umbenannt; Summe 1). */
export type Saison = Readonly<Record<(typeof JAHRESZEITEN)[number], number>>;

/** Wer im Dorf ist. Schulze isst nie (C11); Abwesende nicht (R8); Gäste nach Gästeration (C3); Einzug zählt am selben Tag (W2). */
export type Rolle = "buerger" | "gesinde" | "waise" | "gast" | "schulze";
export type Person = Readonly<{ rolle: Rolle; abwesend?: boolean }>;

export type Feldart = "acker" | "garten" | "weide";
/** Eine Feldkachel; `betroffen` = Anteil des Tages unter Hochwasser oder in der Erholungsphase (0 … 1, eingabe.ts). */
export type Feld = Readonly<{ kachel: number; art: Feldart; betroffen: number }>;

export type Gebaeude = Readonly<{
  /** Arbeitsplätze, die Gebäude bereitstellen (aus dem Roster bzw. den Bauten). */
  fischer: number; jaeger: number; muehle: number; baecker: number; kaeser: number;
  /** Molkerei vorhanden: Weideertrag wird Milch für den Käser statt Getreide. */
  molkerei: boolean;
  /** fertige Stufen (stepsDone / lighthouseDone) */
  erntedankhalle3: boolean; leuchtturm1: boolean;
  /** Getreidelagerbonus (R13, C8): gekaufte Bausteine */
  kornspeicher: boolean; speicher2: boolean; speicher3: boolean; bauernmarkGeselle: boolean;
}>;

export type Eingabe = Readonly<{
  saison: Saison;
  personen: readonly Person[];
  /** Arbeitskräfte des Dorfs an diesem Tag (ohne Abwesende); Verteilung macht der Kern. */
  arbeitskraefte: number;
  felder: readonly Feld[];
  gebaeude: Gebaeude;
  /** Bestand am Tagesanfang in Hundertsteln. */
  bestand: Bestand;
}>;

export type Arbeit = Readonly<{ bauern: number; fischer: number; jaeger: number; mueller: number; baecker: number; kaeser: number; uebrige: number }>;
export type Fluss = Record<Ware, number>;
export type Ergebnis = Readonly<{
  bestand: Bestand;
  erzeugt: Fluss; verarbeitetEin: Fluss; verarbeitetAus: Fluss; verbraucht: Fluss; verdorben: Fluss;
  /** weide = Weideertrag des Tages bei Molkerei (davon `erzeugt` als Milch, der Rest als Getreide in `erzeugt.getreide`). */
  milch: Readonly<{ weide: number; erzeugt: number; verarbeitet: number; verdorben: number }>;
  arbeit: Arbeit;
  esser: number; gaeste: number;
  /** Mahlzeiten in Hundertsteln */
  bedarf: number; gedeckt: number; ungedeckt: number;
  /** Getreidegrenze des Tages in Hundertsteln (Grundgrenze + Getreidelagerbonus) */
  getreidegrenze: number;
}>;

const h = (x: number) => Math.round(x * HUNDERTSTEL);
const leer = (): Fluss => leererBestand();

/** Saisonfaktor einer Rohware an diesem Tag; der Leuchtturm 1 ersetzt nur den Winteranteil der Fischerei (C2). */
export function saisonfaktor(p: Parameter, ware: Saisonware, saison: Saison, leuchtturm1: boolean): number {
  let f = 0;
  for (const j of JAHRESZEITEN) {
    const g = saison[j];
    if (!g) continue;
    const faktor = ware === "fisch" && j === "winter" && leuchtturm1 ? wert(p, "leuchtturmWinterFisch") : wert(p, saisonParameter(ware, j));
    f += g * faktor;
  }
  return f;
}

/** Esser (R7, R8, C11) und Gäste (C3). */
export function esserZahl(personen: readonly Person[]): { esser: number; gaeste: number } {
  let esser = 0, gaeste = 0;
  for (const x of personen) {
    if (x.rolle === "schulze") continue;
    if (x.rolle === "gast") { gaeste++; continue; }
    if (!x.abwesend) esser++;
  }
  return { esser, gaeste };
}

const ERTRAG = { acker: "ertragAcker", garten: "ertragGarten", weide: "ertragWeide" } as const;

export function dorftag(e: Eingabe, p: Parameter): Ergebnis {
  const g = e.gebaeude;
  const { esser, gaeste } = esserZahl(e.personen);
  const bedarf = h(esser * wert(p, "mahlzeitenJeEsser") + gaeste * wert(p, "mahlzeitenJeGast"));
  const bestand = { ...e.bestand };
  for (const w of WAREN) if (!Number.isInteger(bestand[w]) || bestand[w] < 0) throw new Error(`Versorgung: Anfangsbestand ${w} ungültig`);
  const erzeugt = leer(), ein = leer(), aus = leer(), verbraucht = leer(), verdorben = leer();

  // 1 Arbeitskräfte (R6): Bauern bis zum Bedarf samt Winterreserve, begrenzt durch die Felder.
  //   FT3-2 (docs/ft3-2-kalibrierung.md, Befund B2): der Bedarf wird in Getreide gerechnet, wie das Dorf es essen kann –
  //   soweit Mühle und Bäcker es zu Brot verarbeiten können (Kapazität ihrer Stellen), mit dem Nährwert des Brots,
  //   der Rest als Brei. Ohne Verarbeitung ist das der reine Breibedarf wie bisher.
  let frei = Math.max(0, Math.floor(e.arbeitskraefte));
  const jeFeld = wert(p, "kraefteJeFeld");
  const feldStellen = Math.floor(e.felder.length * jeFeld);
  const brotJeGetreide = wert(p, "mehlJeGetreide") * wert(p, "brotJeMehl") * wert(p, "naehrwertBrot");
  const brotMoeglich = Math.min(Math.max(0, g.muehle) * wert(p, "muehleJeKraft") * wert(p, "mehlJeGetreide"), Math.max(0, g.baecker) * wert(p, "baeckerJeKraft"))
    * wert(p, "brotJeMehl") * wert(p, "naehrwertBrot");
  const bedarfMahlzeiten = bedarf / HUNDERTSTEL;
  const alsBrot = brotJeGetreide > 0 ? Math.min(bedarfMahlzeiten, brotMoeglich) : 0;
  const getreideBedarf = (brotJeGetreide > 0 ? alsBrot / brotJeGetreide : 0) + (bedarfMahlzeiten - alsBrot) / wert(p, "naehrwertBrei");
  const ziel = Math.ceil(getreideBedarf * (EINS + wert(p, "winterreserveAnteil")) / wert(p, "ertragAcker"));
  const bauern = Math.min(frei, feldStellen, Number.isFinite(ziel) ? ziel : feldStellen);
  frei -= bauern;
  // dann Fischerei und Jagd (R6)
  const fischer = Math.min(frei, Math.max(0, g.fischer)); frei -= fischer;
  const jaeger = Math.min(frei, Math.max(0, g.jaeger)); frei -= jaeger;

  // 2 Roherzeugung. Bauern bestellen zuerst die unbetroffenen Kacheln, dann nach Kachelnummer (deterministisch).
  const s = e.saison;
  const ausfall = wert(p, "hochwasserAusfall") * (g.erntedankhalle3 ? wert(p, "erntedankhalle3Milderung") : EINS);
  const felder = [...e.felder].sort((a, b) => a.betroffen - b.betroffen || a.kachel - b.kachel);
  let rest = bauern, getreide = 0, weide = 0;
  for (const f of felder) {
    if (rest <= 0) break;
    const k = Math.min(rest, jeFeld);
    rest -= k;
    const saisonware: Saisonware = f.art === "weide" ? "weide" : "getreide";
    const menge = k * wert(p, ERTRAG[f.art]) * saisonfaktor(p, saisonware, s, g.leuchtturm1) * (EINS - ausfall * Math.min(EINS, Math.max(0, f.betroffen)));
    if (f.art === "weide" && g.molkerei) weide += menge; else getreide += menge;
  }
  const weideErtrag = h(weide);
  const fisch = h(fischer * wert(p, "ertragFisch") * saisonfaktor(p, "fisch", s, g.leuchtturm1));
  const wild = h(jaeger * wert(p, "ertragWild") * saisonfaktor(p, "wild", s, g.leuchtturm1));

  // 3 Verarbeitung (C4, C10): Müller, Bäcker, Käser – nur soweit Eingangsware vorhanden ist.
  //   FT3-2 (Befund B1): mit Molkerei geht vom Weideertrag nur so viel als Milch an die Käser, wie sie heute
  //   verarbeiten können; der Rest bleibt Getreide wie ohne Molkerei. So mindert die Molkerei die Versorgung nie.
  //   Die Zahl der Müller und Bäcker wird mit dem ganzen Weideertrag als möglichem Getreide geschätzt, die der Käser mit
  //   ihm als möglicher Milch (Obergrenzen; tatsächlich verarbeitet wird nur, was ankommt).
  //   Mehlvorrat (FT3-2 Befund B3, beschlossen M1 vom 21.12.2026: 1 Tag Backbedarf): die Mühle mahlt höchstens bis
  //   zu einem Mehlvorrat von `mehlvorratTage` Tagen des heutigen Backbedarfs. Mehl ist lagerfähig (C6) und fällt nicht
  //   unter die Getreidegrenze; die Grenze hält Getreidegrenze und Lagerboni wirksam (keine unbegrenzte Mehlbevorratung).
  const stellen = (n: number, eingang: number, jeKraft: number) =>
    Math.min(frei, Math.max(0, n), jeKraft > 0 ? Math.ceil(eingang / h(jeKraft)) : 0);
  const getreideMoeglich = bestand.getreide + h(getreide) + weideErtrag;
  const mueller = stellen(g.muehle, getreideMoeglich, wert(p, "muehleJeKraft")); frei -= mueller;
  const mehlMoeglich = bestand.mehl + Math.round(Math.min(getreideMoeglich, h(mueller * wert(p, "muehleJeKraft"))) * wert(p, "mehlJeGetreide"));
  const baecker = stellen(g.baecker, mehlMoeglich, wert(p, "baeckerJeKraft")); frei -= baecker;
  //   Käsevorrat (FT3-2 Befund B5, beschlossen M2 vom 21.12.2026: 120 Tage Bedarf): Milch nur, bis der Käsevorrat
  //   `kaesevorratTage` Tage Bedarf erreicht. Was nicht Milch wird, bleibt Getreide (B1) und fällt unter die Getreidegrenze.
  const kaeseJeMilch = wert(p, "kaeseJeMilch"), naehrwertKaese = wert(p, "naehrwertKaese");
  const kaeseZiel = naehrwertKaese > 0 ? Math.round(wert(p, "kaesevorratTage") * bedarf / naehrwertKaese) : 0;
  const milchRaum = kaeseJeMilch > 0 ? Math.ceil(Math.max(0, kaeseZiel - bestand.kaese) / kaeseJeMilch) : 0;
  const milchMoeglich = Math.min(weideErtrag, milchRaum);
  const kaeser = stellen(g.molkerei ? g.kaeser : 0, milchMoeglich, wert(p, "kaeserJeKraft")); frei -= kaeser;
  const milchErzeugt = Math.min(milchMoeglich, h(kaeser * wert(p, "kaeserJeKraft")));
  erzeugt.getreide = h(getreide) + weideErtrag - milchErzeugt;
  erzeugt.fisch = fisch;
  erzeugt.wild = wild;
  for (const w of WAREN) bestand[w] += erzeugt[w];
  //   FT3-2 (Befund B4): Brot verdirbt am Tagesende (C6), also backen die Bäcker nur, was heute als Brot gegessen wird –
  //   den Bedarf, soweit frischer Fisch und frisches Wild ihn nicht decken (diese verderben sonst ungegessen).
  const brotJeMehl = wert(p, "brotJeMehl"), naehrwertBrot = wert(p, "naehrwertBrot");
  const frisch = Math.round(fisch * wert(p, "naehrwertFisch") + wild * wert(p, "naehrwertWild"));
  const brotNoetig = naehrwertBrot > 0 ? Math.ceil(Math.max(0, bedarf - frisch) / naehrwertBrot) : 0;
  const mehlNoetig = brotJeMehl > 0 ? Math.ceil(brotNoetig / brotJeMehl) : 0;
  const backBedarf = Math.min(h(baecker * wert(p, "baeckerJeKraft")), mehlNoetig);
  const mehlZiel = Math.round(backBedarf * wert(p, "mehlvorratTage"));
  const mehlJeGetreide = wert(p, "mehlJeGetreide");
  const mahlenBisZiel = mehlJeGetreide > 0 ? Math.ceil(Math.max(0, mehlZiel - bestand.mehl) / mehlJeGetreide) : 0;
  const mahlen = Math.min(bestand.getreide, h(mueller * wert(p, "muehleJeKraft")), mahlenBisZiel);
  bestand.getreide -= mahlen; ein.getreide += mahlen;
  const mehl = Math.round(mahlen * mehlJeGetreide);
  bestand.mehl += mehl; aus.mehl += mehl;
  const backen = Math.min(bestand.mehl, backBedarf);
  bestand.mehl -= backen; ein.mehl += backen;
  const brot = Math.round(backen * brotJeMehl);
  bestand.brot += brot; aus.brot += brot;
  const milchVerarbeitet = milchErzeugt;
  const kaese = Math.round(milchVerarbeitet * kaeseJeMilch);
  bestand.kaese += kaese; aus.kaese += kaese;

  // 4 Verbrauch: Tageswaren zuerst, dann Käse, Mehl (ohne Bäcker halbe Mahlzeit), zuletzt Brei aus Getreide.
  const REIHE: readonly [Ware, number][] = [
    ["brot", wert(p, "naehrwertBrot")], ["fisch", wert(p, "naehrwertFisch")], ["wild", wert(p, "naehrwertWild")],
    ["kaese", wert(p, "naehrwertKaese")], ["mehl", wert(p, "naehrwertMehlOhneBaecker")], ["getreide", wert(p, "naehrwertBrei")],
  ];
  let offen = bedarf;
  for (const [w, nw] of REIHE) {
    if (offen <= 0 || nw <= 0 || bestand[w] <= 0) continue;
    const menge = Math.min(bestand[w], Math.ceil(offen / nw));
    bestand[w] -= menge; verbraucht[w] += menge;
    offen -= Math.min(offen, Math.round(menge * nw));
  }

  // 5 Verderb (C6): Tageswaren und nicht verarbeitete Milch.
  for (const w of TAGESWAREN) { verdorben[w] += bestand[w]; bestand[w] = 0; }
  const milchVerdorben = milchErzeugt - milchVerarbeitet;

  // 6 Getreidegrenze (R12, C7, C8): Grundgrenze in Tagen des Breibedarfs der Esser plus feste Garben je Baustein;
  //   darüber verdirbt Getreide. Andere Waren begrenzt sie nicht – für Mehl eine vorläufige Modellannahme bis FT3-2
  //   (siehe Schritt 3).
  const grund = h(wert(p, "getreideGrundgrenzeTage") * esser * wert(p, "mahlzeitenJeEsser") / wert(p, "naehrwertBrei"));
  const bonus = h((g.kornspeicher ? wert(p, "bonusKornspeicher") : 0) + (g.speicher2 ? wert(p, "bonusSpeicher2") : 0)
    + (g.speicher3 ? wert(p, "bonusSpeicher3") : 0) + (g.bauernmarkGeselle ? wert(p, "bonusBauernmarkGeselle") : 0));
  const getreidegrenze = grund + bonus;
  if (bestand.getreide > getreidegrenze) { verdorben.getreide += bestand.getreide - getreidegrenze; bestand.getreide = getreidegrenze; }

  const ergebnis: Ergebnis = {
    bestand, erzeugt, verarbeitetEin: ein, verarbeitetAus: aus, verbraucht, verdorben,
    milch: { weide: weideErtrag, erzeugt: milchErzeugt, verarbeitet: milchVerarbeitet, verdorben: milchVerdorben },
    arbeit: { bauern, fischer, jaeger, mueller, baecker, kaeser, uebrige: frei },
    esser, gaeste, bedarf, gedeckt: bedarf - offen, ungedeckt: offen, getreidegrenze,
  };
  pruefeErhaltung(e.bestand, ergebnis);
  return ergebnis;
}

/** R3 je Ware: Ende = Anfang + Erzeugung + Verarbeitung hinaus − Verarbeitung hinein − Verbrauch − Verderb, nie negativ. */
export function pruefeErhaltung(anfang: Bestand, r: Ergebnis): void {
  for (const w of WAREN) {
    const soll = anfang[w] + r.erzeugt[w] + r.verarbeitetAus[w] - r.verarbeitetEin[w] - r.verbraucht[w] - r.verdorben[w];
    if (soll !== r.bestand[w] || r.bestand[w] < 0 || !Number.isInteger(r.bestand[w])) throw new Error(`Versorgung: Erhaltung verletzt (${w})`);
  }
  if (r.milch.erzeugt !== r.milch.verarbeitet + r.milch.verdorben || r.milch.verdorben < 0 || r.milch.erzeugt > r.milch.weide) throw new Error("Versorgung: Erhaltung verletzt (milch)");
}
