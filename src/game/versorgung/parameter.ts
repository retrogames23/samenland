/**
 * FT3-1 Rechenkern – Parameterkatalog (docs/ft3-1-rechenkern.md, docs/ft3-2-kalibrierung.md).
 *
 * Jede Zahl, die der Rechenkern braucht, steht hier mit Status und Quelle. Der Kern selbst setzt keine Zahl
 * (dorftag.ts liest ausschließlich über `wert()`); fehlt ein Wert, bricht er mit ParameterFehlt ab.
 *
 * Status: B beschlossen (Stephan). Seit FT3-2 (Beschluss Stephan 21.12.2026: Z1, Z2, M1, M2, K1–K3, B1–B4) ist jeder
 * Parameter beschlossen. `nachweis` sagt, worauf ein FT3-2-Wert ruht – er ändert nichts am Beschluss:
 *   gemessen   aus Spieldaten hergeleitet und in Kalibrierungsläufen geprüft (docs/ft3-2-kalibrierung.md 4, 5),
 *   empfohlen  begründete Wahl; gerechnete Alternativen ohne Unterschied in der Versorgung,
 *   vorlaeufig als vorläufige Annahme übernommen, NICHT empirisch belegt (Z1) – bei neuer Grundlage zu prüfen.
 * Regeln aus FT3-1 (C3, E4, C9, C1) tragen keinen Nachweis: sie sind Produktregeln, keine Kalibrierung.
 * Die Status M, A, O bleiben für künftige Parameter erhalten.
 */
export type Status = "B" | "M" | "A" | "O";
export type Nachweis = "gemessen" | "empfohlen" | "vorlaeufig";
export type ParameterEintrag = { status: Status; quelle: string; einheit: string; wert?: number; nachweis?: Nachweis };

const B = (wert: number, quelle: string, einheit: string): ParameterEintrag => ({ status: "B", quelle, einheit, wert });
/** Ein in FT3-2 beschlossener Wert mit seinem Nachweis. */
const F = (wert: number, nachweis: Nachweis, quelle: string, einheit: string): ParameterEintrag => ({ status: "B", quelle: `FT3-2 ${quelle}`, einheit, wert, nachweis });

/** Jahreszeiten in der Reihenfolge von season.ts (meteorologisch, UTC). */
export const JAHRESZEITEN = ["winter", "fruehling", "sommer", "herbst"] as const;
export type Jahreszeit = (typeof JAHRESZEITEN)[number];
/** Roh erzeugte Waren mit Saisonfaktor: Getreide vom Acker und aus dem Garten, Weideertrag, Fisch, Wild. */
export const SAISONWAREN = ["getreide", "weide", "fisch", "wild"] as const;
export type Saisonware = (typeof SAISONWAREN)[number];
const saisonName = (w: Saisonware, j: Jahreszeit) => `saison_${w}_${j}` as const;
type SaisonParameter = `saison_${Saisonware}_${Jahreszeit}`;

/** Saisonverläufe Winter/Frühling/Sommer/Herbst (FT3-2, Register 4.7). */
const SAISON: Record<Saisonware, [readonly [number, number, number, number], Nachweis, string]> = {
  getreide: [[0.1, 0.5, 1.2, 2.2], "gemessen", "Z1 (Verlauf der alten Vorratskammer; Lagerbedarf daraus gemessen)"],
  weide: [[0.1, 0.5, 1.2, 2.2], "empfohlen", "Z1 (wie Getreide)"],
  fisch: [[0.5, 1, 1.2, 1], "vorlaeufig", "Z1 (alte Vorratskammer, nicht validiert)"],
  wild: [[0.8, 1, 1, 1.3], "vorlaeufig", "Z1 (alte Vorratskammer, nicht validiert)"],
};
const saison = Object.fromEntries(SAISONWAREN.flatMap((w) => JAHRESZEITEN.map((j, i) =>
  [saisonName(w, j), F(SAISON[w][0][i]!, SAISON[w][1], SAISON[w][2], "Faktor auf den Ertrag")]))) as Record<SaisonParameter, ParameterEintrag>;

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
  // Hochwasser (C1, K1): Reichweite unverändert (disasters.ts); die Erntedankhalle 3 halbiert den Ausfall.
  erntedankhalle3Milderung: B(0.5, "C1", "verbleibender Anteil des Ernteausfalls mit fertiger Erntedankhalle 3"),
  hochwasserAusfall: F(1, "empfohlen", "K1 (Wirkung gemessen, 4.9)", "Anteil der Erzeugung einer betroffenen Kachel, der ausfällt"),
  erholungsTage: F(14, "empfohlen", "K1 (Wirkung gemessen, 4.9)", "Tage nach dem Ende der Flut, in denen die Kachel weiter ausfällt"),
  // Leuchtturm 1 (C2, K2): Winterfang wie im Frühling; Versorgungswirkung in den Läufen nicht messbar.
  leuchtturmWinterFisch: F(1, "vorlaeufig", "K2 (Wirkung nicht messbar)", "Saisonfaktor Fisch im Winter mit fertigem Leuchtturm 1"),
  // Erzeugung je Arbeitskraft und Tag
  ertragAcker: F(6, "gemessen", "Z1", "Getreide je Bauer und Tag auf dem Acker"),
  ertragGarten: F(6, "gemessen", "Z1", "Getreide je Bauer und Tag im Garten"),
  ertragWeide: F(6, "gemessen", "Z1", "Weideertrag je Bauer und Tag (Getreide, mit Molkerei Milch)"),
  ertragFisch: F(5, "vorlaeufig", "Z1 (alte Vorratskammer, nicht validiert)", "Fisch je Fischer und Tag"),
  ertragWild: F(2, "vorlaeufig", "Z1 (alte Vorratskammer, nicht validiert)", "Wild je Jäger und Tag"),
  kraefteJeFeld: F(1, "gemessen", "Z1", "Arbeitskräfte, die eine Feldkachel voll bewirtschaften"),
  winterreserveAnteil: F(0.2, "gemessen", "Z1", "Aufschlag auf den Bedarf für die Zahl der Bauern"),
  // Verarbeitung (C4, C10; B2–B4)
  muehleJeKraft: F(500, "gemessen", "Z1 (aus der Besetzung des Spiels)", "Getreide, das ein Müller je Tag mahlt"),
  baeckerJeKraft: F(300, "gemessen", "Z1 (aus der Besetzung des Spiels)", "Mehl, das ein Bäcker je Tag verbäckt"),
  kaeserJeKraft: F(100, "vorlaeufig", "Z1 (Annahme, nicht validiert)", "Milch, die ein Käser je Tag verarbeitet"),
  mehlJeGetreide: F(1, "empfohlen", "Z1", "Mehl je gemahlener Getreideeinheit"),
  brotJeMehl: F(1, "empfohlen", "Z1", "Brot je verbackener Mehleinheit"),
  kaeseJeMilch: F(1, "gemessen", "Z1 (P1)", "Käse je verarbeiteter Milcheinheit"),
  mehlvorratTage: F(1, "gemessen", "M1 (B3)", "Tage Backbedarf, bis zu denen die Mühle Mehl vorhält"),
  kaesevorratTage: F(120, "gemessen", "M2 (B5)", "Tage Bedarf, bis zu denen die Käser Käse vorhalten"),
  // Lager (R12, C7, C8): Getreidegrenze in Tagen BREIbedarf der Esser (nicht Brotverbrauch); feste Garben je Bau.
  getreideGrundgrenzeTage: F(160, "gemessen", "Z2", "Tage des Breibedarfs der Esser"),
  bonusKornspeicher: F(10000, "empfohlen", "K3 (Wirkung gemessen, 4.4)", "Garben"),
  bonusSpeicher2: F(7500, "empfohlen", "K3 (Wirkung gemessen, 4.4)", "Garben"),
  bonusSpeicher3: F(7500, "empfohlen", "K3 (Wirkung gemessen, 4.4)", "Garben"),
  bonusBauernmarkGeselle: F(5000, "empfohlen", "K3 (Wirkung gemessen, 4.4)", "Garben"),
  ...saison,
} as const satisfies Record<string, ParameterEintrag>;

export type ParameterName = keyof typeof PARAMETER;
/** Die Werte, mit denen ein Tag gerechnet wird (parameterSatz: die beschlossenen Werte des Katalogs). */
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

/** Beschlossene Werte des Katalogs, ergänzt um übergebene Werte für Parameter ohne Wert. Ein übergebener Wert darf
 *  einen beschlossenen nicht ändern. Das ist der einzige Parametersatz für das Spiel. */
export function parameterSatz(werte: Parameter = {}): Parameter {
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
 * NUR für Tests und Offline-Prüfläufe (kalibrierung/): die beschlossenen Werte mit abweichenden Werten überschrieben,
 * Namen und Bereiche geprüft. Nie im Spiel verwenden (versorgung.test.ts prüft, wer es importiert).
 */
export function pruefSatz(abweichung: Parameter): Parameter {
  for (const name of Object.keys(abweichung)) if (!(name in PARAMETER)) throw new Error(`Versorgung: unbekannter Parameter ${name}`);
  for (const [name, v] of Object.entries(abweichung) as [ParameterName, number][]) pruefeBereich(name, v);
  return { ...parameterSatz(), ...abweichung };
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
