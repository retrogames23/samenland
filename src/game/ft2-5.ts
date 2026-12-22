/**
 * Wirtschaftsumbau FT2-5 „Gesellen-Walz“ (Produktentscheidungen Stephan 22.12.2026; docs/ft2-5.md): Wie oft ein Wandergeselle auf
 * einer Straße loszieht, hängt ab dem Stichtag am Stadtrang statt an der Herbergsstufe. Reine Kulisse (Karte und Chronik): keine
 * Wirkung auf Geld, Wachstum, Einwohner oder Rang. Die Regel selbst steht in walz.ts.
 *
 * Schalter: ein UTC-Tagesbeginn für alle Karten, nur im Code (keine Datenbank, keine Migration). Der Wanderkalender rechnet in
 * UTC-Tagen; die neue Regel gilt für jeden Tag, der ab dem Stichtag beginnt, frühere Tage behalten die alte – so ändern sich
 * alte Chronikmeldungen nie. `null` schaltet nie. NOCH NICHT GESETZT: Datum und Veröffentlichung brauchen Stephans Freigabe.
 */
export const FT2_5_SINCE: number | null = null;
/** Nur für Tests: abweichender Zeitpunkt je Karte. Die Produktion trägt hier nichts ein. */
export const FT2_5_TEST: Record<string, number> = {};

/** Chance je Straße und Tag nach dem Stadtrang des ranghöheren Endes: Siedlung, Weiler, Dorf, Kleinstadt, Handelsstadt, Hansestadt. */
export const WALZ_BY_RANK = [0.3, 0.3, 0.5, 0.6, 0.7, 0.7] as const;

/** Gilt FT2-5 auf der Karte für den UTC-Tag, der bei `dayStart` beginnt? Ohne Karte oder ohne Stichtag nie. */
export const ft25Active = (realm: string | null | undefined, dayStart: number): boolean => {
  const t = realm ? (FT2_5_TEST[realm] ?? FT2_5_SINCE) : null;
  return t !== null && dayStart >= t;
};
