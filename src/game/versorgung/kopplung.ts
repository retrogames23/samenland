/**
 * FT4 E1: Karten, deren Zuzug an die Versorgung gekoppelt ist (docs/ft4-e1-hintergrundlauf.md). Server und Browser lesen
 * dieselbe Liste. Eine Karte, die hier nicht steht, fragt nichts zusätzlich ab und rechnet wie bisher.
 * Die Testkarte `lab` (docs/ft4-e1-lab.md) und alle öffentlichen Karten (docs/ft4-e1-oeffentlich.md). Maßgeblich ist der Stichtag in der
 * Datenbank (versorgung_since): Solange er NULL ist, rechnet eine Karte wie bisher. Jeder Stichtag und jede Veröffentlichung brauchen
 * Stephans Freigabe. Die Kopplung beginnt immer zusammen mit der Versorgung der Karte; eine schon ungekoppelt laufende Karte lässt sich
 * nicht nachrüsten. Eine neue Karte braucht hier einen Eintrag UND einen Stichtag vor ihrem ersten Dorf.
 */
const KARTEN: readonly string[] = ["lab", "us-west", "us-west-2", "us-east", "us-east-2", "europe", "europe-2", "europe-3", "europe-4", "europe-5", "asia", "asia-2"];
/** Stichtag der öffentlichen Karten, wortgleich mit Migration 0227. Nur für das Neuladen alter Tabs (client-protocol.ts); gerechnet wird mit der Datenbank. */
export const OEFFENTLICH_AB = Date.UTC(2027, 0, 9);
/** Nur für Tests: zusätzliche Karten. Die Produktion trägt hier nichts ein. */
export const KOPPLUNG_TEST = new Set<string>();
export const istGekoppelt = (karte: string | null | undefined): boolean => !!karte && (KARTEN.includes(karte) || KOPPLUNG_TEST.has(karte));
export const gekoppelteKarten = (): string[] => [...new Set([...KARTEN, ...KOPPLUNG_TEST])];
