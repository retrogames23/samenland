/**
 * Schalter der Regelfassung 3 (docs/ft4-e1-grunddorf.md): der gemeinsame Zeitpunkt aus kopplungsstart.ts. null = aus.
 * Vor einem Zeitpunkt muss die Lesefunktion `grunddorfstand` in der Datenbank stehen.
 */
import { KOPPLUNGSSTART, kopplungsstart } from "./kopplungsstart";
export const GRUNDDORF_SINCE: number | null = KOPPLUNGSSTART;
/** Nur für Tests und Werkzeuge: ein eigener Zeitpunkt der Regelfassung 3, um sie allein zu messen; `reserve`: eine andere Reserve der Vorschau am Grunddorf. Die Produktion trägt hier nichts ein. */
export const GRUNDDORF_TEST: { ab: number | null; reserve?: number } = { ab: null };
/** Gilt die Regelfassung 3 für den Dorftag, der zu diesem Zeitpunkt endet? */
export const grunddorfGilt = (tagesende: number): boolean => { const ab = GRUNDDORF_TEST.ab ?? kopplungsstart(); return ab !== null && tagesende >= ab; };
