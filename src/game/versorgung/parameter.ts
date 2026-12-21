/**
 * FT3-1 Rechenkern – Parameterkatalog (docs/ft3-1-rechenkern.md; Arbeitspaket „FT3-1“ vom 20.12.2026).
 *
 * Jede Zahl, die der Rechenkern braucht, steht hier mit Status und Quelle. Der Kern selbst setzt keine Zahl
 * (dorftag.ts liest ausschließlich über `wert()`); fehlt ein Wert, bricht er mit ParameterFehlt ab.
 *
 * Status: B beschlossen (Stephan) · M gemessen · A Modellannahme · O offen. Nur B-Parameter tragen hier einen Wert.
 * Alle übrigen werden in FT3-2 kalibriert und bis dahin ausdrücklich vom Aufrufer gesetzt; Tests verwenden dafür als
 * Testwerte gekennzeichnete Zahlen (versorgung.test.ts TESTWERTE), nie die Werte der alten Vorratskammer als Vorgabe.
 */
export type Status = "B" | "M" | "A" | "O";
export type ParameterEintrag = { status: Status; quelle: string; einheit: string; wert?: number };

const B = (wert: number, quelle: string, einheit: string): ParameterEintrag => ({ status: "B", quelle, einheit, wert });
const offen = (status: Exclude<Status, "B">, quelle: string, einheit: string): ParameterEintrag => ({ status, quelle, einheit });

/** Jahreszeiten in der Reihenfolge von season.ts (meteorologisch, UTC). */
export const JAHRESZEITEN = ["winter", "fruehling", "sommer", "herbst"] as const;
export type Jahreszeit = (typeof JAHRESZEITEN)[number];
/** Roh erzeugte Waren mit Saisonfaktor: Getreide vom Acker und aus dem Garten, Weideertrag, Fisch, Wild. */
export const SAISONWAREN = ["getreide", "weide", "fisch", "wild"] as const;
export type Saisonware = (typeof SAISONWAREN)[number];
const saisonName = (w: Saisonware, j: Jahreszeit) => `saison_${w}_${j}` as const;
type SaisonParameter = `saison_${Saisonware}_${Jahreszeit}`;

const saison = Object.fromEntries(SAISONWAREN.flatMap((w) => JAHRESZEITEN.map((j) => [saisonName(w, j), offen("A", "Beschluss 6; FT3-2", "Faktor auf den Ertrag")]))) as Record<SaisonParameter, ParameterEintrag>;

export const PARAMETER = {
  // Verbrauch (C3, C11): eine Mahlzeit je Esser und Tag, kein Winterzuschlag; ein Gast eine Mahlzeit.
  mahlzeitenJeEsser: B(1, "C3", "Mahlzeiten je Esser und Tag"),
  mahlzeitenJeGast: B(1, "C3", "Mahlzeiten je anwesendem Gast und Tag"),
  // Nährwerte (E4, C9)
  naehrwertBrei: B(0.5, "E4", "Mahlzeiten je Getreideeinheit als Brei"),
  naehrwertBrot: B(1, "E4", "Mahlzeiten je Brot"),
  naehrwertFisch: B(1, "C9", "Mahlzeiten je Fisch"),
  naehrwertWild: B(1, "C9", "Mahlzeiten je Wild"),
  naehrwertKaese: B(1, "C9", "Mahlzeiten je Käse"),
  naehrwertMehlOhneBaecker: B(0.5, "C9", "Mahlzeiten je Mehl, das nicht verbacken wird"),
  // Hochwasser (C1): die Erntedankhalle 3 halbiert den Ausfall; Ausfallstärke und Erholungsphase kalibriert FT3-2.
  erntedankhalle3Milderung: B(0.5, "C1", "verbleibender Anteil des Ernteausfalls mit fertiger Erntedankhalle 3"),
  hochwasserAusfall: offen("O", "C1; FT3-2", "Anteil der Erzeugung einer betroffenen Kachel, der ausfällt"),
  erholungsTage: offen("O", "C1; FT3-2", "Tage nach dem Ende der Flut, in denen die Kachel weiter ausfällt"),
  // Leuchtturm 1 (C2): ersetzt den Winterfaktor der Fischerei; Stärke kalibriert FT3-2.
  leuchtturmWinterFisch: offen("O", "C2; FT3-2", "Saisonfaktor Fisch im Winter mit fertigem Leuchtturm 1"),
  // Erzeugung je Arbeitskraft und Tag (Punkte 1 bis 3)
  ertragAcker: offen("A", "Punkt 1, 3; FT3-2", "Getreide je Bauer und Tag auf dem Acker"),
  ertragGarten: offen("A", "Punkt 1, 3; FT3-2", "Getreide je Bauer und Tag im Garten"),
  ertragWeide: offen("A", "Punkt 1, 3; FT3-2", "Weideertrag je Bauer und Tag (Getreide, mit Molkerei Milch)"),
  ertragFisch: offen("A", "Punkt 1; FT3-2", "Fisch je Fischer und Tag"),
  ertragWild: offen("A", "Punkt 1; FT3-2", "Wild je Jäger und Tag"),
  kraefteJeFeld: offen("A", "Punkt 2; FT3-2", "Arbeitskräfte, die eine Feldkachel voll bewirtschaften"),
  winterreserveAnteil: offen("O", "E5; am AP2-Zielregelwerk zu prüfen", "Aufschlag auf den Bedarf für die Zahl der Bauern"),
  // Verarbeitung (C4, C10)
  muehleJeKraft: offen("A", "FT3-2", "Getreide, das ein Müller je Tag mahlt"),
  baeckerJeKraft: offen("A", "FT3-2", "Mehl, das ein Bäcker je Tag verbäckt"),
  kaeserJeKraft: offen("A", "FT3-2", "Milch, die ein Käser je Tag verarbeitet"),
  mehlJeGetreide: offen("A", "FT3-2", "Mehl je gemahlener Getreideeinheit"),
  brotJeMehl: offen("A", "FT3-2", "Brot je verbackener Mehleinheit"),
  kaeseJeMilch: offen("A", "FT3-2", "Käse je verarbeiteter Milcheinheit"),
  mehlvorratTage: offen("O", "FT3-2 Befund B3; Entscheidung M1", "Tage Backkapazität, bis zu denen die Mühle Mehl vorhält"),
  kaesevorratTage: offen("O", "FT3-2 Befund B5; Entscheidung M2", "Tage Bedarf, bis zu denen die Käser Käse vorhalten"),
  // Lager (R12, C7, C8)
  getreideGrundgrenzeTage: offen("M", "AP3-2a: 140 oder 160; Punkt 4", "Tage des Breibedarfs der Esser"),
  bonusKornspeicher: offen("A", "Beschlüsse 2, 3; C8; K3", "Garben"),
  bonusSpeicher2: offen("A", "Beschlüsse 2, 3; C8; K3", "Garben"),
  bonusSpeicher3: offen("A", "Beschlüsse 2, 3; C8; K3", "Garben"),
  bonusBauernmarkGeselle: offen("A", "Beschluss 2 („+40 Garben“); C8; K3", "Garben"),
  ...saison,
} as const satisfies Record<string, ParameterEintrag>;

export type ParameterName = keyof typeof PARAMETER;
/** Die Werte, mit denen ein Tag gerechnet wird: B-Werte aus dem Katalog, alle anderen vom Aufrufer. */
export type Parameter = Readonly<Partial<Record<ParameterName, number>>>;
export const saisonParameter = saisonName;

export class ParameterFehlt extends Error {
  constructor(readonly parameter: string) { super(`Versorgung: Parameter ${parameter} fehlt (Status ${PARAMETER[parameter as ParameterName]?.status ?? "?"})`); }
}

/** Parameter, die ein Anteil sind und nur Werte von 0 bis 1 annehmen dürfen. */
export const ANTEIL_PARAMETER: ReadonlySet<ParameterName> = new Set<ParameterName>(["hochwasserAusfall"]);

/** Ein gesetzter Wert außerhalb seines zulässigen Bereichs. */
export class ParameterUngueltig extends Error {
  constructor(readonly parameter: string, readonly wert: number) { super(`Versorgung: Parameter ${parameter} = ${wert} ungültig (zulässig 0 bis 1)`); }
}

const pruefeBereich = (name: ParameterName, v: number) => {
  if (ANTEIL_PARAMETER.has(name) && Number.isFinite(v) && (v < 0 || v > 1)) throw new ParameterUngueltig(name, v);
};

/** B-Werte des Katalogs, ergänzt um die übergebenen Werte. Ein übergebener Wert darf einen B-Wert nicht ändern. */
export function parameterSatz(werte: Parameter): Parameter {
  const out: Partial<Record<ParameterName, number>> = {};
  for (const [name, e] of Object.entries(PARAMETER) as [ParameterName, ParameterEintrag][]) {
    if (e.wert !== undefined) {
      const w = werte[name];
      if (w !== undefined && w !== e.wert) throw new Error(`Versorgung: ${name} ist beschlossen (${e.wert}) und nicht überschreibbar`);
      out[name] = e.wert;
    } else if (werte[name] !== undefined) { pruefeBereich(name, werte[name]!); out[name] = werte[name]; }
  }
  for (const name of Object.keys(werte)) if (!(name in PARAMETER)) throw new Error(`Versorgung: unbekannter Parameter ${name}`);
  return out;
}

/**
 * Liest einen Parameter; fehlt er oder ist er keine endliche, nicht negative Zahl, ein kontrollierter Fehler
 * (ParameterFehlt). Ein Anteil (ANTEIL_PARAMETER) über 1 ist ParameterUngueltig.
 */
export function wert(p: Parameter, name: ParameterName): number {
  const v = p[name];
  if (v === undefined || !Number.isFinite(v)) throw new ParameterFehlt(name);
  if (ANTEIL_PARAMETER.has(name)) pruefeBereich(name, v);
  else if (v < 0) throw new ParameterFehlt(name);
  return v;
}
