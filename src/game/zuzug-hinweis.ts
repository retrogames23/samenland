/**
 * FT4 E1 – wann die Texte zu Zuzug und Nahrung erscheinen (lang/zuzug-nahrung.ts). Nur Anzeige: keine Regel, kein Wert, keine Buchung.
 * Maßstab ist die Buchung selbst: Erst wenn auf der Karte Zulassungen stehen, entscheidet dort die Versorgung über den Zuzug. Wird der
 * Stichtag verschoben oder zurückgenommen, erscheint deshalb nichts. Der Hinweis kommt einmal je Konto, mit derselben Quittung wie die
 * Hinweise zum Wirtschaftsumbau (feast_reads, economy-notice.ts); spätere Gründer finden die Regel nur in der Anleitung.
 */
import { istGekoppelt, OEFFENTLICH_AB } from "./versorgung/kopplung";

/** Receipt key in feast_reads (at most 40 characters) and in localStorage. */
export const ZUZUG_NOTICE_KEY = "notice:zuzug-nahrung-2027-01";
/** The rule runs on this map: it is coupled and at least one village day with an admission is booked there. */
export const zuzugLaeuft = (realm: string | null | undefined, zulassungen: number): boolean => istGekoppelt(realm) && zulassungen > 0;
/** Due on a public map where the rule runs, for a village founded before the public date. */
export const zuzugNoticeDue = (realm: string | null | undefined, createdAt: string, zulassungen: number): boolean =>
  realm !== "lab" && zuzugLaeuft(realm, zulassungen) && Date.parse(createdAt) < OEFFENTLICH_AB;
