/**
 * VERSUCH gegen erzwungenen Geldverfall (docs/versuch-geldverfall.md, Auftrag Stephan 02.01.2027). KEINE Spielregel und keine Freigabe:
 * Alle drei Schalter stehen auf false; nur Tests und die Werkzeuge in scripts/geldverfall stellen sie um. Ausgeschaltet gilt genau der Stand davor.
 * Es gibt dazu weder Migration noch Oberfläche: Die Datenbank kennt weiter höchstens fünf Stiftungen, die Wartezeit und den Rang Handelsstadt.
 * Eigenes Modul ohne Abhängigkeiten.
 */
export const VERSUCH = {
  /** A: Stiftungen mit Abgabe ohne Obergrenze je Dorf, ohne Pause und ohne Grenze der Stiftungszeit. Je Bau bleibt eine zugleich offen, das Material bleibt. */
  stiftFrei: false,
  /** B: Dom, Universität, Börse und Klostergarten schon ab Kleinstadt (Rang 3) statt ab Handelsstadt (Rang 4). Auch eine Auswahl ist möglich. */
  grossAbKleinstadt: false as boolean | readonly string[],
  /** C: Der Stiftungspreis rechnet mit der Tagessteuer ohne die Abgabe früherer Stiftungen. */
  preisOhneStiftung: false,
};
export const GROSSBAUTEN = ["cathedral", "university", "exchange", "orangery"] as const;
/** Rang, ab dem ein Monument käuflich ist; `rang` ist der geltende. */
export const monumentRang = (key: string, rang: number): number => {
  const v = VERSUCH.grossAbKleinstadt;
  return v !== false && (v === true ? (GROSSBAUTEN as readonly string[]).includes(key) : v.includes(key)) ? Math.min(rang, 3) : rang;
};
