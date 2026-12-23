/**
 * Wirtschaftsumbau FT2-1 (Freigabe Stephan 19.12.2026, docs/ft2-1.md, Migration 0207):
 *   - Ehrenämter (title1–title3) kosten ab dem Stichtag T keine Mark mehr – und damit auch kein Material (A1-Material ist
 *     Preis/40 bzw. Preis/60). Charta, Zunftrang, Stadtrang, Reihenfolge und „einmal je Stufe“ bleiben.
 *   - Gesellenherberge Stufe 2 und 3 (herberge2, herberge3) werden ab T nicht mehr verkauft. Vor T gekaufte Stufen behalten
 *     ihre Zeilen und ihre Wirkung (ausbau.ts herbergeWalz, gelesen in walz.ts; ab FT2-5 als Mindestwert). Die Grundherberge bleibt kaufbar.
 *   - Kostenlose Titelzeilen zählen nicht als Kauf für Aufgaben und Erlasse (civic.ts countsAsBuilding ↔ DB quest_guard,
 *     princely_task_met). Bezahlte Titel zählen weiter – sie kosteten immer ≥ 500 Mark, eine Titelzeile mit Kosten 0 gibt
 *     es erst ab T. Kein Zählerstand sinkt, nichts wird erstattet oder umgebucht.
 *
 * Schalter: EIN Wert für alle Karten, unabhängig von PLAN_DEMAND_SINCE und allen anderen Stichtagen.
 * T = 21.12.2026 00:00 UTC (Produktentscheidung Stephan 20.12.2026). Spiegel in der Datenbank: ft2_1_since(realm) – 0207
 * lieferte NULL, 0209 setzt denselben Zeitpunkt für jede benannte Karte (ohne Karte weiter NULL). Beide gleich
 * (ft2-1.test.ts / ft2-1.pg.test.ts). `null` hieße: kein Stichtag, FT2-1 gilt nirgends – nur zusammen mit der
 * Rücknahme in der Datenbank und nur vor T (docs/ft2-1.md „Rücknahme“). Es gibt bewusst kein Platzhalterdatum.
 * Alte offene Tabs lädt ab T das Freigabetor CLIENT_RELEASE 2 neu (client-protocol.ts RELEASE_GATES).
 * Eine Laufzeitkonfiguration ohne Codeänderung kennt die Architektur nicht: Client und Server rechnen mit demselben
 * TypeScript-Code, die Datenbank mit ihrer Funktion.
 * Geprüft wird gegen den Zeitpunkt der Rechnung bzw. des Kaufs, nie gegen frühere Kaufzeilen.
 */
export const FT2_1_SINCE: number | null = Date.UTC(2026, 11, 21); // T – Stephan 20.12.2026, DB: migration 0209
/** Nur für Tests: abweichender Zeitpunkt je Karte. Die Produktion trägt hier nichts ein. */
export const FT2_1_TEST: Record<string, number> = {};
/** Stichtag der Karte oder null (nicht gesetzt; ein Dorf ohne Karte schaltet nie). */
export const ft21Since = (realm: string | null | undefined): number | null =>
  realm ? (FT2_1_TEST[realm] ?? FT2_1_SINCE) : null;
/** Gilt FT2-1 auf der Karte zum Zeitpunkt `at`? Ein nicht gesetzter Stichtag gilt nie. */
export const ft21Active = (realm: string | null | undefined, at: number): boolean => {
  const t = ft21Since(realm);
  return t != null && at >= t;
};
/** Ab T nicht mehr verkaufte Ausbaustufen (DB purchase_guard: 'item retired'). */
export const FT2_1_RETIRED: readonly string[] = ["herberge2", "herberge3"];
export const isRetiredStep = (item: string) => FT2_1_RETIRED.includes(item);
/** Ist `item` zum Zeitpunkt `at` auf der Karte eingestellt (nicht mehr kaufbar)? */
export const retiredAt = (item: string, realm: string | null | undefined, at: number) => isRetiredStep(item) && ft21Active(realm, at);
export const isTitleItem = (item: string) => /^title[1-3]$/.test(item);
