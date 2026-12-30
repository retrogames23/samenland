/**
 * Geldpaket (Entscheidungen Stephan 30.12.2026, docs/geldpaket.md): EIN Zeitpunkt für drei Regeln, gleich auf allen Karten.
 *  1. Stiftung mit Wachstum (stiftungszeit.ts): 7 Tagessteuern, stiftbar ab voller Bezahlung, je gestiftetem Bau 10 % schneller.
 *  2. Spital und Waage: +2 Wohlstand je fertiger Baustufe (gemeindebau-wohlstand.ts).
 *  3. Käufe ohne bisherige Rechenwirkung: je +1 Wohlstand (unten).
 * Die Datenbank kennt nur den Preis und den Zugang der Stiftung: stift_neu_since (Migration 0234) nennt denselben Zeitpunkt. Beide immer
 * zusammen ändern und nie nach dem Zeitpunkt. Geprüft wird gegen den Zeitpunkt der Rechnung: gebuchte Tage davor bleiben, wie sie sind.
 * Ohne Karte gilt nichts. Alte Tabs lädt das Tor 6 in client-protocol.ts neu. Keine Abhängigkeit von anderem Spielcode (kein Importkreis).
 */
export const GELDPAKET_SINCE: number | null = Date.UTC(2027, 0, 9);
/** Nur für Tests und Simulation: abweichender Zeitpunkt je Karte (Infinity = nie). Die Produktion trägt hier nichts ein. */
export const GELDPAKET_TEST: Record<string, number> = {};
export const geldpaketSince = (realm: string | null | undefined): number | null => (realm ? (GELDPAKET_TEST[realm] ?? GELDPAKET_SINCE) : null);
export const geldpaketActive = (realm: string | null | undefined, at: number): boolean => { const t = geldpaketSince(realm); return t !== null && at >= t; };

/** Wohlstandspunkte je Kauf, zusätzlich zu den Bürgerwerken und ihrer Obergrenze (prosperity.ts). */
export const KAUF_WOHLSTAND = 1;
/** Bekommt der Kauf bei dieser Satzung den Punkt? Geselle der Bauernmark und der Gelehrten, Meister der Gelehrten, Windmühlenreihe, Hammerwerk. */
export const kaufHebtWohlstand = (item: string, path: string | null | undefined): boolean =>
  item === "millrow" || item === "hammerworks" || (item === "rank2" && (path === "farm" || path === "culture")) || (item === "rank3" && path === "culture");
const KAEUFE = ["millrow", "hammerworks", "rank2", "rank3"] as const;
/** Wohlstandspunkte aus diesen Käufen; `own` = die bis `at` gekauften Einträge des Dorfs. */
export const kaufWohlstand = (realm: string | null | undefined, at: number, own: ReadonlySet<string>, path: string | null | undefined): number =>
  geldpaketActive(realm, at) ? KAUF_WOHLSTAND * KAEUFE.filter((k) => own.has(k) && kaufHebtWohlstand(k, path)).length : 0;

/** Einmaliger Hinweis für Dörfer, die es vor dem Zeitpunkt schon gab. Schlüssel in feast_reads (höchstens 40 Zeichen) und localStorage. */
export const GELDPAKET_NOTICE_KEY = "notice:geldpaket-2027-01";
export const geldpaketNoticeDue = (realm: string | null | undefined, createdAt: string, now: number): boolean =>
  geldpaketActive(realm, now) && Date.parse(createdAt) < geldpaketSince(realm)!;
