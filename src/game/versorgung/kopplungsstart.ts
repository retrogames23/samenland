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
 * Passt der Stichtag einer Karte aus der Datenbank (versorgung_since) zu den neuen Regeln im Code? Öffentliche Karten: nur genau derselbe
 * Zeitpunkt. Die Testkarte `lab` beginnt schon am 05.01.2027 mit Regelfassung 2 und wechselt zum gemeinsamen Zeitpunkt.
 */
export const startPasst = (karte: string, stichtag: number | null): boolean =>
  stichtag === null || karte === "lab" || KOPPLUNGSSTART_TEST.alteRegel || stichtag === kopplungsstart();
