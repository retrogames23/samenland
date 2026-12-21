/**
 * FT3-2 Kalibrierung: benannte Parametersätze und Varianten der Prüfläufe. `basis` ist der BESCHLOSSENE Satz aus
 * parameter.ts (Beschluss Stephan 21.12.2026); jeder andere Satz weicht davon nur für einen Prüflauf ab (pruefSatz) und
 * ist KEIN Spielwert. Herkunft der Zahlen: docs/ft3-2-kalibrierung.md.
 */
import { JAHRESZEITEN, parameterSatz, saisonParameter, type Parameter, type Saisonware } from "../parameter";
import type { Variante } from "./rechnung";

type Saison4 = readonly [number, number, number, number];
const saison = (w: Saisonware, f: Saison4) => Object.fromEntries(JAHRESZEITEN.map((j, i) => [saisonParameter(w, j), f[i]!]));

/** Abweichende Saisonverläufe für Prüfläufe (Winter, Frühling, Sommer, Herbst). */
export const SAISON = {
  /** Weide (Milch/Heu): Frühling und Sommer stark, Winter Stallhaltung. Mittel 1. Geprüft, nicht beschlossen. */
  weide: [0.4, 1.2, 1.4, 1.0],
} as const satisfies Record<string, Saison4>;

/** Der beschlossene FT3-2-Parametersatz (alle Werte aus parameter.ts, Status B). */
export const BESCHLUSS: Parameter = parameterSatz();
const basis: Parameter = BESCHLUSS;

const mit = (x: Parameter): Parameter => ({ ...basis, ...x });

export const SAETZE: Record<string, Parameter> = {
  basis,
  e4: mit({ ertragAcker: 4, ertragGarten: 4, ertragWeide: 4 }),
  e5: mit({ ertragAcker: 5, ertragGarten: 5, ertragWeide: 5 }),
  e7: mit({ ertragAcker: 7, ertragGarten: 7, ertragWeide: 7 }),
  wr0: mit({ winterreserveAnteil: 0 }),
  wr10: mit({ winterreserveAnteil: 0.1 }),
  wr30: mit({ winterreserveAnteil: 0.3 }),
  g120: mit({ getreideGrundgrenzeTage: 120 }),
  g140: mit({ getreideGrundgrenzeTage: 140 }),
  g200: mit({ getreideGrundgrenzeTage: 200 }),
  /** keine wirksame Getreidegrenze: misst den Lagerbedarf */
  gOffen: mit({ getreideGrundgrenzeTage: 1e6 }),
  kjf05: mit({ kraefteJeFeld: 0.5 }),
  kjf2: mit({ kraefteJeFeld: 2 }),
  weideEigen: mit({ ...saison("weide", SAISON.weide) }),
  /** Mühle wie in FT3-1 (mahlt bis zur Kapazität) */
  mehlFT31: mit({ mehlvorratTage: 1e6 }),
  /** Verarbeitung wie die alte Vorratskammer (Müller 10, Bäcker 12 je Kopf und Tag) */
  verarbAlt: mit({ muehleJeKraft: 10, baeckerJeKraft: 12 }),
  kaese05: mit({ kaeseJeMilch: 0.5 }),
  kv60: mit({ kaesevorratTage: 60 }),
  kv90: mit({ kaesevorratTage: 90 }),
  kvOffen: mit({ kaesevorratTage: 1e6 }),
  kv160: mit({ kaesevorratTage: 160 }),
  leuchtturm08: mit({ leuchtturmWinterFisch: 0.8 }),
  ohneBonus: mit({ bonusKornspeicher: 0, bonusSpeicher2: 0, bonusSpeicher3: 0, bonusBauernmarkGeselle: 0 }),
  bonusAlt: mit({ bonusKornspeicher: 80, bonusSpeicher2: 60, bonusSpeicher3: 60, bonusBauernmarkGeselle: 40 }),
  ausfall05: mit({ hochwasserAusfall: 0.5 }),
  erholung30: mit({ erholungsTage: 30 }),
};

export const VARIANTEN: Record<string, Variante> = {
  normal: {},
  schlecht: { ertragsfaktor: 0.8 },
  sehrSchlecht: { ertragsfaktor: 0.65 },
  missjahr20: { missjahr: 0.8 },
  missjahr35: { missjahr: 0.65 },
  missjahr50: { missjahr: 0.5 },
  missjahr20j5: { missjahr: 0.8, jahre: 5 },
  missjahr35j5: { missjahr: 0.65, jahre: 5 },
  normalj5: { jahre: 5 },
  ohneMolkereiMiss35j5: { missjahr: 0.65, jahre: 5, ohneMolkerei: true },
  ohneMolkereiNormalj5: { jahre: 5, ohneMolkerei: true },
  ohneFischJagdMiss35j5: { missjahr: 0.65, jahre: 5, ohneFischJagd: true },
  missjahr50j5: { missjahr: 0.5, jahre: 5 },
  ohneMolkereiMiss50j5: { missjahr: 0.5, jahre: 5, ohneMolkerei: true },
  breiMissjahr20j5: { missjahr: 0.8, jahre: 5, ohneVerarbeitung: true },
  breiNormalj5: { jahre: 5, ohneVerarbeitung: true },
  flut20j5: { flutAnteil: 0.2, flutTag: 60, flutDauerTage: 2, jahre: 5 },
  ohneMolkerei: { ohneMolkerei: true },
  ohneVerarbeitung: { ohneVerarbeitung: true },
  ohneFischJagd: { ohneFischJagd: true },
  ohneLagerbonus: { ohneLagerbonus: true },
  konkurrenz60: { kraefteAnteil: 0.6 },
  konkurrenz40: { kraefteAnteil: 0.4 },
  flut20: { flutAnteil: 0.2, flutTag: 60, flutDauerTage: 2 },
  flut20herbst: { flutAnteil: 0.2, flutTag: 270, flutDauerTage: 2 },
};
