/**
 * Schalter der Regelfassung 3 (docs/ft4-e1-grunddorf.md). Eigenes Modul ohne Abhängigkeiten, weil auch der Dorfplan (world.ts) ihn liest.
 * null = aus. Ein Zeitpunkt braucht Stephans Freigabe und vorher die Lesefunktion `grunddorfstand` in der Datenbank.
 */
export const GRUNDDORF_SINCE: number | null = null;
/** Nur für Tests und Werkzeuge: ein Zeitpunkt statt GRUNDDORF_SINCE. Die Produktion trägt hier nichts ein. */
export const GRUNDDORF_TEST: { ab: number | null } = { ab: null };
/** Gilt die Regelfassung 3 für den Dorftag, der zu diesem Zeitpunkt endet? */
export const grunddorfGilt = (tagesende: number): boolean => { const ab = GRUNDDORF_TEST.ab ?? GRUNDDORF_SINCE; return ab !== null && tagesende >= ab; };
