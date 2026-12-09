# Migration 0195 – Wächter für alle Kasseneingänge (P2)

**Stand: am 06.12.2026 über die Begleitmigration 0196 in Produktion eingespielt und nachgeprüft** (Produktionsjournal:
0195 = ID 197, 0196 = ID 198; 47 Trigger auf 16 Tabellen, Integritätsprüfung 26 Zeilen × 0; keine Migration dieses
Laufs steht noch aus). Nicht erneut einspielen. Über eine Veröffentlichung der Anwendung sagt das nichts. Ablauf von
Migrationen: `docs/lovable-datenbankmigrationen.md`. Der Text unten beschreibt die Migration so, wie sie vorbereitet
wurde.

Dateien: `drizzle/migrations/0195_wirtschaft_eingangswaechter.sql`, `docs/sql/0195/01_zustand.sql` (nur lesend),
`src/lib/eingangswaechter-0195.pg.test.ts`. Angepasst: `docs/sql/0189/05_zustand.sql`, `docs/sql/0193/01_zustand.sql`.

## 1. Warum

Die Kasse eines Dorfs (`village_balance`) und die Hochzeiten darin werden bei jeder Abfrage aus dem heutigen Inhalt von
16 Tabellen neu berechnet (19 Funktionen). Wer eine dieser Zeilen nachträglich ändert oder löscht, ändert vergangene
Kassenstände. Für verlorene Straßen ist das seit 0189 behoben; die Bestandsaufnahme vom 06.12.2026 (240 Dörfer, 355 Belege,
0 Abweichungen) fand keinen weiteren Altfall. Alles andere war nur dadurch geschützt, dass Clients kein UPDATE/DELETE
dürfen und kein Serverpfad es tut. 0195 macht Buchungsdaten in der Datenbank selbst unveränderlich.

## 2. Geschützte Tabellen und Ausnahmen

| Tabelle                                                                                                                 | UPDATE                                                                                                                                               | DELETE                                                                                        | TRUNCATE   |
| ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ---------- |
| `purchases`, `charters`, `encounters`, `building_moves`, `quest_claims`, `market_sales`, `wonder_finds`, `tax_receipts` | verweigert (ganze Zeile, auch ohne Wertänderung)                                                                                                     | nur zusammen mit dem Dorf                                                                     | verweigert |
| `first_roads`                                                                                                           | verweigert                                                                                                                                           | nur, wenn am Ende der Transaktion eines der beiden Dörfer fort ist; Archiv aus 0189 unberührt | verweigert |
| `seeds`                                                                                                                 | `id`, `created_at`, `user_id`, `realm`, `x`, `y` fest; Name, Besitzername, Bürgermeister, Darstellung frei                                           | nur Eigentümer und die Funktionen des Spiels (Recht entzogen)                                 | verweigert |
| `twin_works`                                                                                                            | alles fest; `partner_id` darf nur leer werden, wenn dieses Dorf gelöscht ist                                                                         | nur zusammen mit dem Dorf                                                                     | verweigert |
| `gifts`                                                                                                                 | alles fest; `from_seed`/`to_seed` dürfen nur leer werden, wenn dieses Dorf gelöscht ist                                                              | nur, wenn beide Seiten leer sind                                                              | verweigert |
| `referrals`                                                                                                             | wie `gifts`, mit `referrer_seed`/`referee_seed`                                                                                                      | nur, wenn beide Seiten leer sind                                                              | verweigert |
| `village_visits`                                                                                                        | alles fest außer `last_at`; `visited_seed` darf nur leer werden, wenn dieses Dorf gelöscht ist                                                       | nur zusammen mit dem Dorf des Besuchers                                                       | verweigert |
| `princely_tasks`                                                                                                        | `id`, `seed_id`, `reward` immer fest; offene Aufgabe sonst änderbar; `done_at` nur von leer auf den Zeitpunkt der Transaktion; danach unveränderlich | nur zusammen mit dem Dorf                                                                     | verweigert |
| `tax_cutover`                                                                                                           | verweigert                                                                                                                                           | verweigert                                                                                    | verweigert |

Unverändert und schon geschützt: `wedding_receipts`, `road_archive`. Nicht berührt: `wedding_settlement` (wird weiter von
`wedding_settle` fortgeschrieben), `wedding_quarantine` (Freigabe weiter über `wedding_quarantine_release`).

**Bauart**

- Drei Triggerfunktionen, 47 Trigger auf 16 Tabellen. Die Regel jeder Tabelle steht als Argument im Trigger selbst
  (`'row'`, `'fixed', 'id,created_at,…'`, `'free', 'last_at', 'visited_seed'`, `'open', 'done_at', 'id,seed_id,reward'`;
  beim Löschen `'seed', 'seed_id'`, `'pair', …`, `'orphan', …`, `'never'`) und ist damit Teil der geprüften Definition.
- **Löschen „nur zusammen mit dem Dorf“** prüft ein aufgeschobener Constraint-Trigger am Ende der Transaktion.
  `abandon_village` und `purge_user_data` löschen erst die Zeilen und dann das Dorf in derselben Transaktion – sie bleiben
  unverändert. Eine Einzellöschung wird mit der ganzen Transaktion zurückgerollt. Die Prüfung lässt sich vorziehen, aber
  nicht über das Transaktionsende hinaus aufschieben.
- **Fremdschlüssel-Kaskaden** (`gifts`, `referrals`, `village_visits.visited_seed`, `twin_works.partner_id`): `ON DELETE
SET NULL` läuft als UPDATE durch den Wächter. Er lässt genau den Übergang „Dorf-ID → leer“ zu, und nur, wenn es dieses
  Dorf nicht mehr gibt. Ein direktes Leeren bei bestehendem Dorf scheitert.
- **Kein Schalter:** keine Sitzungsvariable, keine temporäre Tabelle, keine Sonderrolle. Die Trigger gelten für jede
  Rolle einschließlich `service_role` und des Tabelleneigentümers.
- **Korrekturen** gehen nur per Migration: Sie schaltet als Eigentümer den einen Wächter für ihre eine Anweisung ab und
  wieder an und muss danach `economy_integrity_check()` bestehen.

## 3. Was nicht technisch erzwingbar ist – offen benannt

1. **DELETE auf `seeds` „nur im Löschablauf“.** Ohne Schalter kann ein Trigger nicht unterscheiden, ob `abandon_village`
   oder jemand direkt ein Dorf löscht. Umgesetzt ist deshalb: Den drei Rollen des Spiels ist das Recht DELETE auf `seeds`
   entzogen; die beiden Funktionen laufen mit den Rechten des Eigentümers und löschen weiter. Der Eigentümer selbst
   (Migrationen) kann ein Dorf direkt löschen – seine Buchungszeilen gehen dann über die Kaskade mit, die Nachbarn
   behalten ihr Archiv.
2. **Der Eigentümer kann Wächter abschalten.** Das ist der vorgesehene Korrekturweg, lässt sich in PostgreSQL aber nicht
   auf „nur in Migrationen“ beschränken. Wer als Eigentümer verbunden ist, kann es auch außerhalb. Erkennbar ist es
   danach an der Integritätsprüfung, verhindert wird es nicht.
3. **Erfüllen einer Fürstenaufgabe.** Ein direktes `done_at = now()` durch den Server ist von der regulären Erfüllung
   nicht zu unterscheiden. Verhindert sind Rückdatierung, Betragsänderung und jede Änderung nach der Buchung.

## 4. Integritäts- und Zustandsprüfungen

- `economy_guard_check()` (neu): je Tabelle `waechter_<tabelle>` = Zahl der Wächter, die fehlen, abgeschaltet sind oder
  nicht genau so definiert sind – verglichen werden die vollständige Triggerdefinition samt Argumenten (also die
  Ausnahmen), der Schaltzustand, der Rumpf der Triggerfunktion, SECURITY DEFINER, `search_path` und dass keine Rolle des
  Spiels sie aufrufen darf; bei `seeds` zusätzlich das entzogene Recht. Dazu `waechter_umgehung`: Rollen des Spiels, die
  Trigger abschalten könnten (Superuser, Eigentümer einer der Tabellen, Recht auf `session_replication_role`).
- `economy_integrity_check()`: bisheriger Rumpf Zeichen für Zeichen, dahinter diese 17 Zeilen (9 → 26).
- `docs/sql/0195/01_zustand.sql`: `davor` / `danach` / `abweichend`, alle Trigger mit Definition, Umgehungsrollen,
  Zeilenzahlen und Eigentümer, Integrität, und ob heutige Zeilen den Regeln schon widersprechen.
- `docs/sql/0189/05_zustand.sql`: Die wortgleiche Prüfabfrage von 0189 ist unverändert. Die Auswertung dahinter erkennt
  jetzt genau einen Fall zusätzlich als erwartet: Nur `economy_integrity_check()` weicht ab, und zwar in der Fassung von 0195. Jede andere Abweichung meldet sie wie bisher als TEILZUSTAND.
- `docs/sql/0193/01_zustand.sql`: Für `economy_integrity_check()` gilt die Fassung von 0189 oder die von 0195
  („gleich (Stand 0195)“); alles andere bleibt „ANDERS“. Die Prüfung der vier Dörfer selbst ist unverändert.

## 5. Schreib- und Löschpfade

Lovables Produktionsbefund vom 06.12.2026 nennt acht Funktionen mit UPDATE, DELETE oder UPSERT auf Kassen- oder
Kontrolltabellen: `claim_visit`, `princely_audience`, `princely_swap`, `wedding_settle`, `wedding_quarantine_release`,
`finance_orphan_cleanup`, `abandon_village`, `purge_user_data`. Das Schema des Repositorys zeigt dieselben acht und
zusätzlich `rename_seed` und `update_mayor` (nur Anzeigefelder in `seeds`). `wedding_settle` schreibt `wedding_settlement`,
`wedding_quarantine_release` schreibt `wedding_quarantine`; beide Tabellen berührt 0195 nicht. Alle zehn sind unter den
Wächtern getestet (Tests P und K); die Tests halten die Listen der ändernden und löschenden Funktionen fest und schlagen
fehl, wenn eine dazukommt. Im Quelltext unter `src/` gibt es kein UPDATE oder DELETE auf diese Tabellen.

Produktion (laut Stephans Zusammenfassung der Prüfung durch Lovable vom 06.12.2026; der Bericht selbst lag beim Bauen
nicht vor): dieselben vier Kaskaden; `princely_errand` schreibt nur in `princely_errands`; `claim_referral` ist
deaktiviert, `claim_invite` der aktive Weg; keine Funktion ändert Geldbeträge nachträglich.

Einen regulären Besitzerwechsel gibt es im Code nicht: Keine Funktion und kein Pfad ändert `seeds.user_id`.

## 6. Auswirkungen

Spielabläufe: keine Änderung. Kaufen, Charta, Straßen, Begegnungen, Geschenke, Besuche, Aufgaben, Umbenennen,
Bürgermeister, Dorfaufgabe und Kontolöschung laufen wie bisher (Tests P, K; gesamte Suite).

Wartung, die künftig nur noch per Migration geht:

- Dorf versetzen, auf eine andere Karte legen, Gründungsdatum oder Besitzer ändern
- Kauf, Begegnung, Geschenk, Belohnung, Steuertag stornieren, rückdatieren oder im Betrag berichtigen
- Lab-Dörfer zurücksetzen, ohne sie zu löschen; Testdaten in einer gehosteten Datenbank direkt ändern
- ein Dorf direkt löschen als `service_role` (geht nur noch über `purge_user_data`)

Künftige Funktionen wie „Kauf rückgängig“, „Dorf umziehen“, „Dorf übergeben“ sind nur als neue Buchung baubar.

Tests im Repository: Vorbereitende Änderungen an diesen Tabellen in Testdatenbanken brauchen künftig
`session_replication_role = replica` (wie Einfügen an den Geschäftsregeln vorbei schon bisher).

## 7. Was P2 nicht löst

- **Regeländerungen:** Jede Änderung an einer der 19 Kassenfunktionen oder ihren Konstanten wirkt auf alle vergangenen
  Kassenstände, ohne eine Zeile anzufassen. Dagegen hilft kein Trigger. Vorschlag (eigenes Paket): Jede Migration, die
  eine Kassenfunktion ersetzt, vergleicht darin alle Kassen und Hochzeitskalender vorher und nachher und bricht bei
  Abweichung ab.
- **SQL gegen TypeScript:** Abgleich je Dorf beim Buchen; der Prüflauf ist vorhanden, aber aus.
- **Neu berechnen statt lesen:** bleibt das Rechenprinzip; „Belege als Geldquelle“ ist zurückgestellt.
- Einfügen falscher Buchungen (INSERT) ist nicht Thema dieser Wächter; dafür gibt es die bestehenden Einfügewächter.

## 8. Reihenfolge für die Produktion (nach Freigabe)

1. `docs/sql/0195/01_zustand.sql` lesend: erwartet `davor`; „loeschweg“ zwei Zeilen mit `ja`; „umgehung“ ohne Zeile; „widerspruch“: eine Zeile in
   `tax_cutover`; Integrität neunmal 0. Ergebnis sichern.
2. PR mergen – erst wenn der Lauf freigegeben ist; ab dem Merge steht 0195 aus.
3. Lovable legt die Begleitmigration `SELECT 1;` an; 0195 muss die einzige ausstehende Migration sein.
4. `01_zustand.sql` erneut: `danach`, 47 aktive Trigger, Integrität 26-mal 0, Zeilenzahlen unverändert (bis auf
   Spielbetrieb), `delete_recht_auf_seeds` leer.
5. Stichprobe im Spiel: ein Kauf, eine Umbenennung, ein Besuch. Erst danach als abgenommen werten.

Zu „umgehung“: Zeigt Schritt 1 eine Rolle, ist das kein Hindernis für die Migration, aber ein Befund vor der Freigabe.
Zu „widerspruch“: Geschenke oder Prämien ohne beide Dörfer stören die Migration nicht (sie dürfen gelöscht werden).

Rücknahme, falls nötig: 47 Trigger und vier Funktionen entfernen, DELETE auf `seeds` zurückgeben,
`economy_integrity_check()` auf den Rumpf ohne die letzte Zeile zurücksetzen – als eigene Migration mit eigener Freigabe.
Daten sind nicht betroffen.

## 9. Tests (`eingangswaechter-0195.pg.test.ts`, maßgeblich PostgreSQL 17.11)

| Test | Inhalt                                                                                                                                                                                                                                                                                                         |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F    | Form, Journal, je Tabelle ein Triggersatz, keine Sitzungsvariable im Text                                                                                                                                                                                                                                      |
| M    | genau vier Funktionen, 47 Trigger, ein entzogenes Recht, eine Zeile mehr in der Integritätsprüfung; keine Datenzeile; zweiter Lauf; zwei abweichende Ausgangszustände                                                                                                                                          |
| U    | verbotene UPDATEs auf jeder Tabelle, je als Eigentümer und als `service_role`; die erlaubten Lebenszyklusänderungen; Liste aller ändernden Funktionen                                                                                                                                                          |
| T    | TRUNCATE auf jeder Tabelle, gemeinsam, mit CASCADE                                                                                                                                                                                                                                                             |
| D    | Einzellöschung je Tabelle: scheitert am Ende und bei vorgezogener Prüfung; mit dem Dorf geht sie; `tax_cutover` nie; Dorf nur per Funktion                                                                                                                                                                     |
| K    | vier Kaskaden: erstes Dorf, zweites Dorf, beide in einer Transaktion, je über `abandon_village` und `purge_user_data`; `finance_orphan_cleanup`; direktes Leeren scheitert                                                                                                                                     |
| P    | die zehn Funktionen laufen (acht laut Produktionsbefund, dazu `rename_seed`, `update_mayor`); Liste aller löschenden Funktionen                                                                                                                                                                                |
| N3   | Wohlstand, Kalender und Kasse vergangener Zeitpunkte bleiben nach Buchungen jeder Art und zwei gelöschten Nachbarn gleich                                                                                                                                                                                      |
| N6   | 13 Arten beschädigter Wächter einschließlich aufgeweichter Ausnahmen; Triggerfunktion geleert, ohne SECURITY DEFINER, anderer `search_path`, aufrufbar; `service_role` kann nichts abschalten; sechs Sitzungsvariablen wirkungslos; Umgehungsrollen gemeldet; der kontrollierte Weg der Migration funktioniert |
| H    | die vier Hochzeitsfälle aus 0193 unter den Wächtern                                                                                                                                                                                                                                                            |
| Z    | Zustandsskripte 0195, 0193, 0189 vor und nach 0195 und bei echter Abweichung                                                                                                                                                                                                                                   |

## 10. Prüfauftrag `/api/public/wedding-audit` (nur untersucht, nichts geändert, nichts eingeschaltet)

- Die Adresse ist öffentlich, der Aufruf nicht: `Authorization: Bearer <LOVABLE_CRON_SECRET>`, Vergleich in konstanter
  Zeit; ohne oder mit falschem Wert 401, ohne gesetztes Geheimnis 500. Nur POST.
- Wer das Geheimnis hat, kann `apply: true` auslösen; es gibt keine weitere Berechtigungsprüfung. Dasselbe Geheimnis
  gilt für alle Cron-Routen.
- Probelauf und scharfer Lauf unterscheiden sich nur durch das Feld `apply` der Anfrage.
- Der reguläre Kassenabgleich sperrt bei einer Abweichung ohnehin; der Prüflauf erweitert das auf Dörfer ohne aktive
  Spieler.
- Funde stehen in `integrity_events`. Eine Mail über den Weg des täglichen Kummerkasten-Digests ist technisch möglich.

Empfehlungen vor dem Einschalten (nicht umgesetzt): eigener Scharfschalter außerhalb der Anfrage; Probelauf je Karte
zuerst; Benachrichtigung bei Fund und bei angehaltenem Lauf; Obergrenze für Sperrungen je Lauf.
