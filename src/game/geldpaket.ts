/**
 * Geldpaket (Entscheidungen Stephan 30.12.2026, docs/geldpaket.md): EIN Zeitpunkt für vier Regeln, gleich auf allen Karten.
 *  1. Stiftung mit Wachstum (stiftungszeit.ts): 7 Tagessteuern, stiftbar ab voller Bezahlung, je gestiftetem Bau 10 % schneller.
 *  2. Spital und Waage: +2 Wohlstand je fertiger Baustufe (gemeindebau-wohlstand.ts).
 *  3. Käufe ohne bisherige Rechenwirkung: je +1 Wohlstand (unten).
 *  4. Die Gemeindetruhe fasst das Dreifache (economy.ts chestCap), damit bei Gelegenheitsspielern nichts verfällt.
 * Die Datenbank kennt Preis und Zugang der Stiftung (stift_neu_since, Migration 0234) und die Truhe (village_balance_walk, Migration 0235) mit demselben Zeitpunkt. Alle immer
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
/** Wohlstandspunkte aus diesen Käufen; `own` = die bis `at` gekauften Einträge des Dorfs. `ohneMeister`: der Meister zählt schon nach P2-B10 (meister.ts), hier nicht noch einmal. */
export const kaufWohlstand = (realm: string | null | undefined, at: number, own: ReadonlySet<string>, path: string | null | undefined, ohneMeister = false): number =>
  geldpaketActive(realm, at) ? KAUF_WOHLSTAND * KAEUFE.filter((k) => own.has(k) && kaufHebtWohlstand(k, path) && !(ohneMeister && k === "rank3")).length : 0;

/** Fassungsvermögen der Truhe: Faktor für eine Einnahme zum Zeitpunkt `at`. Gleich auf allen Karten; Tests und Simulation: GELDPAKET_TEST["truhe"].
 *  Spiegel: village_balance_walk (Migration 0235). Einnahmen vor dem Zeitpunkt behalten die alte Grenze. */
export const TRUHE_FAKTOR = 3;
export const truheFaktor = (at: number): number => { const t = GELDPAKET_TEST["truhe"] ?? GELDPAKET_SINCE; return t !== null && at >= t ? TRUHE_FAKTOR : 1; };

/** Einmaliger Hinweis für Dörfer, die es vor dem Zeitpunkt schon gab. Schlüssel in feast_reads (höchstens 40 Zeichen) und localStorage. */
export const GELDPAKET_NOTICE_KEY = "notice:geldpaket-2027-01";
export const geldpaketNoticeDue = (realm: string | null | undefined, createdAt: string, now: number): boolean =>
  geldpaketActive(realm, now) && Date.parse(createdAt) < geldpaketSince(realm)!;
