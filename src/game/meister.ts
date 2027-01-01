/**
 * P2-B10 Meister (Zunftrang 3, Kaufzeile `rank3`; Beschluss Stephan 30.12.2026, docs/meister.md):
 *  1. Jeder Meister bringt +1 Wohlstand, in allen vier Satzungen und auch für früher gekaufte Meister.
 *  2. Dieser Punkt zählt über die Obergrenze 100 hinaus: höchstens 101 (prosperity.ts prosperityAt). Nur die Punkte neuer Zwillingsbauten
 *     kommen ebenso darüber hinaus dazu (wohlstandAt, Ergänzung Stephan 31.12.2026); eine gemeinsame Obergrenze gibt es nicht.
 *  3. Er kostet 2.400 Mark statt 800; das Material bleibt bei 20 Holz und 13 Stein (resources.ts INVESTMENT_PRICE).
 *
 * EIN Zeitpunkt für alle Karten, geprüft gegen den Zeitpunkt der Rechnung: Steuertage davor bleiben nach der alten Regel, auch wenn sie erst
 * später gebucht werden. Bis dahin gilt für den Meister der Gelehrten der Punkt des Geldpakets (geldpaket.ts), danach dieser hier – nie beide.
 * Preis und Material prüft die Datenbank (meister_since, purchase_guard, purchase_material) mit demselben Zeitpunkt:
 * Vorlage docs/sql/p2-b10/migration_vorlage.sql, nicht im Journal. Beide immer zusammen setzen, nie nach dem Zeitpunkt ändern.
 * Stichtag 19.01.2027, 00:00 UTC, bestätigt von Stephan am 30.12.2026. Merge, Migration und Veröffentlichung brauchen je seine eigene Freigabe;
 * stehen Migration und Code nicht beide vor dem Stichtag, muss er vorher neu gesetzt werden. Ohne Karte gilt nichts.
 * Keine Abhängigkeit von anderem Spielcode (kein Importkreis).
 */
export const MEISTER_SINCE: number | null = Date.UTC(2027, 0, 19);
/** Nur für Tests und Simulation: abweichender Zeitpunkt je Karte (Infinity = nie). Die Produktion trägt hier nichts ein. */
export const MEISTER_TEST: Record<string, number> = {};
export const meisterSince = (realm: string | null | undefined): number | null => (realm ? (MEISTER_TEST[realm] ?? MEISTER_SINCE) : null);
export const meisterActive = (realm: string | null | undefined, at: number): boolean => { const t = meisterSince(realm); return t !== null && at >= t; };

export const MEISTER = "rank3";
export const MEISTER_WOHLSTAND = 1;
/** Obergrenze aller übrigen Wohlstandswirkungen zusammen, und der höchste Wert mit Meister, ohne Zwillingsbauten. */
export const WOHLSTAND_GRENZE = 100, WOHLSTAND_MAX = WOHLSTAND_GRENZE + MEISTER_WOHLSTAND;
/** Der Punkt des Meisters; `own` = die bis `at` gekauften Einträge des Dorfs, jeder höchstens einmal. Ohne Satzung gibt es keinen Zunftrang. */
export const meisterPunkt = (realm: string | null | undefined, at: number, own: ReadonlySet<string>, path: string | null | undefined): number =>
  path && own.has(MEISTER) && meisterActive(realm, at) ? MEISTER_WOHLSTAND : 0;

/** Preis des Meisterrechts vor dem Zeitpunkt und ab ihm (DB purchase_guard). */
export const MEISTER_PREIS_ALT = 800, MEISTER_PREIS = 2400;
export const meisterPreis = (realm: string | null | undefined, at: number): number => (meisterActive(realm, at) ? MEISTER_PREIS : MEISTER_PREIS_ALT);
