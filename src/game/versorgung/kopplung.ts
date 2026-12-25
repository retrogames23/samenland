/**
 * FT4 E1: Karten, deren Zuzug an die Versorgung gekoppelt ist (docs/ft4-e1-hintergrundlauf.md). Server und Browser lesen
 * dieselbe Liste. Eine Karte, die hier nicht steht, fragt nichts zusätzlich ab und rechnet wie bisher.
 * LEER: Aufnahme einer Karte, Stichtag (versorgung_since) und Veröffentlichung brauchen Stephans Freigabe. Die Kopplung
 * beginnt immer zusammen mit der Versorgung der Karte; eine schon ungekoppelt laufende Karte lässt sich nicht nachrüsten.
 */
const KARTEN: readonly string[] = [];
/** Nur für Tests: zusätzliche Karten. Die Produktion trägt hier nichts ein. */
export const KOPPLUNG_TEST = new Set<string>();
export const istGekoppelt = (karte: string | null | undefined): boolean => !!karte && (KARTEN.includes(karte) || KOPPLUNG_TEST.has(karte));
export const gekoppelteKarten = (): string[] => [...new Set([...KARTEN, ...KOPPLUNG_TEST])];
