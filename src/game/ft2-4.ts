/**
 * Wirtschaftsumbau FT2-4 (Beschluss: Dossier 2.3, Entscheidungsgrundlage 2b E3b, Fassung 4.1; Fahrplan FT3–FT5, Fassung 3;
 * docs/ft2-4.md, Migration 0211):
 *   - Speicher 3 (`granary3`) erhöht die Lagergrenze für Holz und für Stein um je GRANARY3_STORE = 150 – wie Speicher 2
 *     (`granary2`, seit Migration 0142/0155, unverändert). Kornspeicher und Speicher 2 behalten ihre Werte; nichts zählt
 *     doppelt. Gilt nur für den Lagerplatz von Holz und Stein, nicht für Getreide (Getreidelagerbonus: Beschlüsse 2/3,
 *     Höhe offen K3, Teil von FT3).
 *   - Ab dem Schalter wird Speicher 3 angeboten und verkauft; sein Kauftext (lang/ausbau.ts, FT5b-0) nennt genau diese
 *     Wirkung. Vorher: im Client nicht angeboten (ausbau.ts „notYet“, lang/ft2-4.ts), im Kaufwächter abgelehnt ('item not
 *     yet', Migration 0212). Der frühere Vorratskammer-Text ist entfernt.
 *
 * Schalter: EIN Wert für alle Karten. Spiegel in der Datenbank: ft2_4_since(realm), gelesen von resource_cap. Migration 0211
 * liefert NULL; Migration 0213 (aus docs/sql/ft2-4-aktivierung/aktivierung_vorlage.sql) setzt T = 2026-12-22 00:00 UTC für
 * jede Karte – derselbe Wert wie FT2_4_SINCE (ft2-4.pg.test.ts F0/Z1, docs/sql/0213/zustand.sql `passt`). Freigabetor in
 * client-protocol.ts RELEASE_GATES [3, FT2_4_SINCE]. `null` schaltet nie; es gibt bewusst kein Platzhalterdatum. Ein Dorf ohne Karte (Testdaten, Simulation) schaltet nie.
 * Geprüft wird gegen den Zeitpunkt der Rechnung (Tagesbeginn des gebuchten Tages), nie gegen frühere Buchungen: gebuchte
 * Tage, Bestände und Ankauf-Zeilen bleiben, wie sie sind.
 */
export const FT2_4_SINCE: number | null = Date.UTC(2026, 11, 22); // T = 2026-12-22 00:00 UTC – Stephan 20.12.2026, DB: migration 0213
/** Nur für Tests: abweichender Zeitpunkt je Karte. Die Produktion trägt hier nichts ein. */
export const FT2_4_TEST: Record<string, number> = {};
/** Stichtag der Karte oder null (nicht gesetzt; ein Dorf ohne Karte schaltet nie). */
export const ft24Since = (realm: string | null | undefined): number | null =>
  realm ? (FT2_4_TEST[realm] ?? FT2_4_SINCE) : null;
/** Gilt FT2-4 auf der Karte zum Zeitpunkt `at`? Ein nicht gesetzter Stichtag gilt nie. */
export const ft24Active = (realm: string | null | undefined, at: number): boolean => {
  const t = ft24Since(realm);
  return t != null && at >= t;
};
/** Lagerplatz für Holz und für Stein, den Speicher 3 ab dem Schalter hinzufügt (DB resource_cap, 0211). */
export const GRANARY3_STORE = 150;
