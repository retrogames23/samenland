# Migration 0195 – Wächter für die Eingangsgrößen der Wirtschaftsrechnung (P2)

**Stand: vorbereitet. Nicht eingespielt, nicht veröffentlicht.** Über jeden Schritt in der Produktion entscheidet
Stephan. Ablauf von Migrationen: `docs/lovable-datenbankmigrationen.md`.

Dateien: `drizzle/migrations/0195_wirtschaft_eingangswaechter.sql`, `docs/sql/0195/01_zustand.sql` (nur lesend),
`src/lib/eingangswaechter-0195.pg.test.ts`.

## 1. Warum

Hochzeiten (Zeitpunkt, Mitgift) und damit die Kasse werden bei jeder Abfrage aus dem heutigen Inhalt von `seeds`,
`purchases`, `charters` und `first_roads` neu berechnet. Wer eine dieser Zeilen nachträglich ändert oder löscht, ändert
die Vergangenheit. Für verlorene Straßen ist das seit 0189 behoben (`road_archive`); die Bestandsaufnahme vom 06.12.2026
(240 Dörfer, 355 Belege aus 139 Dörfern, 0 Abweichungen) fand keinen weiteren Altfall. Die übrigen Eingangsgrößen waren
bisher nur durch Zugriffsrechte geschützt. 0195 schützt sie in der Datenbank selbst – für jede Rolle.

## 2. Schreib- und Löschpfade (geprüft auf `main` `7cda772`)

| Tabelle | Wer schreibt | Wer ändert | Wer löscht |
|---|---|---|---|
| `seeds` | Client (INSERT unter RLS) | `rename_seed`, `update_mayor` – nur Name, Besitzername, Bürgermeister | `abandon_village`, `purge_user_data` |
| `purchases` | Client und Server (INSERT, `purchase_guard` setzt `created_at`) | niemand | die beiden Löschfunktionen; Kaskade vom Dorf |
| `charters` | Client (INSERT, `charter_guard` setzt `created_at`) | niemand | die beiden Löschfunktionen; Kaskade vom Dorf |
| `first_roads` | Client (INSERT, `first_road_guard` setzt `created_at`) | niemand | die beiden Löschfunktionen (immer als ganzes Paar, archiviert durch 0189) |

Geprüft wurden alle Funktionsrümpfe der Datenbank und der gesamte Quelltext unter `src/`: Kein anderer Pfad ändert oder
löscht in diesen Tabellen. Clients haben unter RLS weder UPDATE noch DELETE. Deshalb braucht 0195 **keine Ausnahme und
keinen Schalter**.

## 3. Was die Migration anlegt

| Tabelle | Wächter | Wirkung |
|---|---|---|
| `first_roads` | `economy_input_immutable` (nach UPDATE, je Zeile) | jedes UPDATE wird abgelehnt |
| | `economy_input_no_truncate` (vor TRUNCATE) | TRUNCATE wird abgelehnt |
| `charters` | `economy_input_immutable` | jedes UPDATE wird abgelehnt |
| | `economy_input_no_truncate` | TRUNCATE wird abgelehnt |
| | `economy_input_delete_guard` (aufgeschobener Constraint-Trigger) | DELETE nur zusammen mit dem Dorf |
| `purchases` | `economy_input_immutable` | Änderung von `seed_id`, `item`, `created_at` wird abgelehnt |
| | `economy_input_no_truncate` | TRUNCATE wird abgelehnt |
| | `economy_input_delete_guard` | DELETE nur zusammen mit dem Dorf |
| `seeds` | `economy_input_immutable` | Änderung von `x`, `y`, `created_at`, `realm` wird abgelehnt |

- **„Nur zusammen mit dem Dorf“:** Das Löschen ist erlaubt, wird aber am Ende der Transaktion geprüft. Besteht das Dorf
  dann noch, schlägt die ganze Transaktion fehl. `abandon_village` und `purge_user_data` löschen erst die Zeilen und
  dann das Dorf in derselben Transaktion – sie bleiben unverändert und funktionieren wie bisher. Die Prüfung lässt sich
  vorziehen (`SET CONSTRAINTS … IMMEDIATE`), aber nicht über das Transaktionsende hinaus aufschieben.
- **`first_roads` DELETE** bleibt, wie 0189 es geregelt hat (nur als Paar, fertige Straßen ins Archiv).
- **`charters` TRUNCATE** steht nicht im Auftrag, gehört aber dazu: Ohne ihn ließe sich die DELETE-Regel umgehen.
- **Jede Rolle:** Trigger gelten auch für `service_role` und den Tabelleneigentümer. Abschalten kann sie nur, wer
  Eigentümer der Tabelle ist oder `session_replication_role` setzen darf.
- **Integritätsprüfung:** `economy_guard_check()` meldet je Tabelle die Zahl der Wächter, die fehlen, abgeschaltet sind
  oder nicht genau so definiert sind (vollständige Triggerdefinition, Schaltzustand, Rumpf der Triggerfunktion,
  SECURITY DEFINER, `search_path`), dazu `waechter_umgehung`: Rollen des Spiels, die Trigger abschalten könnten.
  `economy_integrity_check()` behält ihren Rumpf Zeichen für Zeichen und hängt diese fünf Zeilen an (9 → 14 Zeilen).

Keine Zeile wird geändert, keine Tabelle, keine andere Funktion. Eine `DO`-Anweisung, kein `EXCEPTION`-Teil.

Zustände: `davor` → eingespielt · `danach` → nichts getan · alles andere → Abbruch ohne Änderung.

## 4. Was bewusst nicht enthalten ist

- `purchases.cost` und `purchases.user_id` sind nicht geschützt (nicht im Auftrag). Der Preis geht in die Kasse ein, aber
  nicht in den Hochzeitskalender; kein Pfad ändert ihn heute.
- DELETE auf `seeds` ist nicht eingeschränkt: Das ist die Dorfaufgabe selbst.
- Regeländerungen (Funktionen) und Abweichungen zwischen SQL und TypeScript sind eine andere Fehlerart; dagegen helfen
  Prüflauf und `wedding_receipt_diff`, nicht diese Wächter.
- Der Prüflauf wird nicht eingeschaltet.

## 5. Folgen für vorhandene Prüfskripte und Tests

- `docs/sql/0189/05_zustand.sql` und `docs/sql/0193/01_zustand.sql` vergleichen die Prüfsumme von
  `economy_integrity_check()` mit dem Stand von 0189. **Nach 0195 zeigen sie diese eine Funktion als abweichend bzw.
  „ANDERS“ – das ist dann erwartet.** Für die ausstehende Kontrolle der vier Dörfer zählen dort Ergebnis 1 und die
  Integritätszeilen (dann 14).
- Migration 0193 verlangt in ihrem Text genau neun Integritätszeilen. Sie ist eingespielt und läuft nie wieder; ihr Test
  baut das Schema deshalb bis 0194.
- Wartungseingriffe, die bewusst Zeilen dieser Tabellen ändern wollen, gehen künftig nur noch per Migration, die den
  betreffenden Wächter für genau diese Anweisung ausschaltet (wie der Rücknahme-Entwurf zu 0193 es für `road_archive`
  zeigt).

## 6. Reihenfolge für die Produktion (nach Freigabe)

1. `docs/sql/0195/01_zustand.sql` lesend: erwartet `davor`, Ergebnis „umgehung“ ohne Zeile, Integrität neunmal 0.
   Bestandszahlen sichern.
2. PR mergen – erst wenn der Lauf freigegeben ist; ab dem Merge steht 0195 aus.
3. Lovable legt die Begleitmigration `SELECT 1;` an; 0195 muss die einzige ausstehende Migration sein.
4. `01_zustand.sql` erneut: erwartet `danach`, neun aktive Trigger, Integrität vierzehnmal 0, Bestandszahlen unverändert
   (bis auf regulären Spielbetrieb).

**Zu „umgehung“:** Zeigt Schritt 1 eine Rolle, ist das kein Hindernis für die Migration, aber ein Befund: Für diese
Rolle wären die Wächter abschaltbar. Die Migration meldet es als Warnung, und `waechter_umgehung` steht danach auf 1.
Ob `service_role` in der Produktion `session_replication_role` setzen darf, ist von hier aus nicht prüfbar.

Rücknahme, falls je nötig: die neun Trigger und vier Funktionen entfernen und `economy_integrity_check()` auf den Rumpf
ohne die letzte Zeile zurücksetzen – als eigene Migration mit eigener Freigabe. Daten sind nicht betroffen.

## 7. Tests (`eingangswaechter-0195.pg.test.ts`, PostgreSQL 17.11 und 16.15)

| Test | Inhalt |
|---|---|
| F | Form, Journal-Eintrag 195 nach 0194 |
| M | genau vier Funktionen und neun Trigger kommen hinzu, sonst ändert sich nur der Rumpf der Integritätsprüfung um eine Zeile; keine Datenzeile; zweiter Lauf; zwei abweichende Ausgangszustände |
| N1 | zwölf verbotene UPDATEs, je als Eigentümer und als `service_role`; erlaubte UPDATEs gehen weiter; Liste aller Funktionen, die diese Tabellen ändern |
| N2 | TRUNCATE einzeln, gemeinsam und über `TRUNCATE seeds CASCADE` |
| D | DELETE allein scheitert am Transaktionsende und sofort bei vorgezogener Prüfung; mit dem Dorf und über die Kaskade geht es |
| P | `abandon_village` und `purge_user_data` wie bisher; der Nachbar behält seine Geschichte |
| N3 | Wohlstand, Hochzeitskalender und Kasse vergangener Zeitpunkte bleiben nach späteren Käufen, Straßen, Chartas und zwei gelöschten Nachbarn gleich |
| N6 | abgeschaltet, nur für Replikation, entfernt, anderes Ereignis, nur einzelne Spalten, mit Bedingung, nicht aufgeschoben, andere Funktion, geleerter Rumpf, ohne SECURITY DEFINER, anderer `search_path` → Integritätsfehler genau dieser Tabelle; `service_role` kann nichts davon selbst; fremder Eigentümer und Recht auf `session_replication_role` werden gemeldet |
| Z | Zustandsskript: `davor`, `danach`, `abweichend` |

## 8. Separater Prüfauftrag: `/api/public/wedding-audit` (nur untersucht, nichts geändert)

- **Ohne Authentifizierung erreichbar?** Die Adresse ist öffentlich, der Aufruf nicht: Jede Anfrage braucht
  `Authorization: Bearer <LOVABLE_CRON_SECRET>` (`authenticateCronRequest`, Vergleich in konstanter Zeit, auch das
  vorherige Geheimnis gilt). Ohne oder mit falschem Wert: 401. Fehlt das Geheimnis in der Umgebung: 500.
- **HTTP-Methode:** nur POST.
- **Kann ein externer Aufrufer `apply: true` auslösen?** Nur mit dem Geheimnis. Wer es hat, kann scharf schalten: Es
  gibt keine weitere Berechtigungsprüfung, keine Rolle, keinen zweiten Schalter. Dasselbe Geheimnis gilt für alle
  Cron-Routen (`idle-sweep`, `bug-digest`, `wedding-sweep` …).
- **Trennung Probelauf / scharfer Lauf:** allein das Feld `apply` im Anfragetext. Ohne `apply` meldet der Lauf nur,
  schreibt nichts und bewegt keinen Cursor. Ein Tippfehler in der Cron-Einrichtung oder ein kopierter Aufruf genügt,
  um scharf zu schalten.
- **Wichtig für die Bewertung:** Der reguläre Kassenabgleich jedes Spielers sperrt bei einer Abweichung ohnehin sofort.
  Der Prüflauf erweitert das auf Dörfer, deren Besitzer nicht spielen.
- **Benachrichtigung:** Funde stehen in `integrity_events` (Art, Dorf, zuerst und zuletzt gesehen, Zähler). Technisch
  möglich ist eine Mail über denselben Weg wie der tägliche Kummerkasten-Digest (`sendTemplateEmail`), entweder sofort
  aus dem Prüflauf oder als täglicher Digest über neue Zeilen. Heute geschieht nichts davon.

Empfehlungen, bevor der Prüflauf eingeschaltet wird (nicht umgesetzt):

1. Ein eigener Scharfschalter außerhalb der Anfrage (Umgebungsvariable oder Zeile in der Datenbank): Ohne ihn wird
   `apply: true` abgelehnt. So kann ein Probelauf nie versehentlich sperren.
2. Probelauf je Karte zuerst; das Ergebnis geht an Stephan, bevor scharf geschaltet wird.
3. Benachrichtigung bei jedem neuen Fund und bei jedem angehaltenen Lauf (409).
4. Obergrenze je Lauf: Findet ein Lauf mehr als eine kleine Zahl von Abweichungen, anhalten statt alle sperren – viele
   Funde auf einmal deuten auf einen Regel- oder Codefehler, nicht auf Altfälle.
