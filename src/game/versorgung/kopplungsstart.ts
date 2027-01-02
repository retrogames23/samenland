/**
 * Der EINE Zeitpunkt für alles, was zusammen mit der Nahrungskopplung beginnt (Entscheidung Stephan 01.01.2027): Regelfassung 3
 * (grunddorf-ab.ts), Ersatzwirkungen, Handelsabgabe, Stiftung mit Abgabe und der Zwillingsbau mit Wohlstand. Jede dieser Regeln leitet ihren Zeitpunkt
 * von hier ab; keine hat einen eigenen. So gibt es keine Zwischenphase, in der alte Wachstumsboni bei laufender Kopplung weiterwirken.
 * null = aus. Ein Zeitpunkt braucht Stephans Freigabe und vorher die Migrationen (Vorlagen in docs/sql) mit demselben Zeitpunkt.
 * Eigenes Modul ohne Abhängigkeiten, weil auch der Dorfplan (world.ts) es liest.
 */
export const KOPPLUNGSSTART: number | null = null;
/**
 * Nur für Tests und Werkzeuge; die Produktion trägt hier nichts ein.
 * ab: ein Zeitpunkt statt KOPPLUNGSSTART. alteRegel: erlaubt die Kopplung einer öffentlichen Karte ohne die neuen Regeln (Tests der Regelfassung 2).
 */
export const KOPPLUNGSSTART_TEST: { ab: number | null; alteRegel: boolean } = { ab: null, alteRegel: false };
export const kopplungsstart = (): number | null => KOPPLUNGSSTART_TEST.ab ?? KOPPLUNGSSTART;
/**
 * Die weiteren Schalter der Datenbank, die zum gemeinsamen Zeitpunkt beginnen (je eine Funktion `name(_realm text)` aus den Vorlagen in docs/sql).
 * Sobald KOPPLUNGSSTART gesetzt ist, vergleicht der Server beim Kassenabgleich jeden mit dem Code: Sonst könnte ein Spieler für eine
 * Regel bezahlen, die nur auf einer Seite gilt. Jeder PR, der eine solche Funktion bringt, trägt sie hier ein.
 */
export const KOPPLUNGS_SCHALTER: readonly string[] = ["ersatz_since", "stift_abgabe_since", "grossbau_since", "twin_site_since"];
/**
 * Passt der Stichtag einer Karte aus der Datenbank (versorgung_since) zu den neuen Regeln im Code? Öffentliche Karten: nur genau derselbe
 * Zeitpunkt. Die Testkarte `lab` beginnt schon am 05.01.2027 mit Regelfassung 2 und wechselt zum gemeinsamen Zeitpunkt. Ohne Stichtag passt
 * eine Karte nur, solange der gemeinsame Zeitpunkt nicht erreicht ist: Die neuen Regeln laufen nie ohne die Kopplung.
 */
export const startPasst = (karte: string, stichtag: number | null, jetzt: number): boolean => {
  const ab = kopplungsstart(); if (KOPPLUNGSSTART_TEST.alteRegel) return true;
  if (stichtag === null) return ab === null || jetzt < ab;
  return karte === "lab" ? ab === null || stichtag <= ab : stichtag === ab;
};
