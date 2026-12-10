# Kassenabgleich und Folgeabfragen (Paket M2–M4)

Stand 10.12.2026, Ausgangsstand `main` 7c4d1ab. Nur Client-Code. Keine Migration, kein SQL, kein Serverpfad, keine
Spielregel und keine Buchung ist berührt.

Anlass: Die Auswertung von `pg_stat_statements` (15.11.–10.12.2026) zeigte rund 402.000 vollständige Weltladungen des
Kassenabgleichs und rund 204.000 Aufrufe von `stift_overview` in gut sechs Tagen. Ursache sind nicht Spieleraktionen,
sondern Abfragen, die ohne fachlichen Anlass wiederholt werden.

**Nicht Teil des Pakets (M1, zurückgestellt):** Die beiden Minutentakte (`useTreasurySync`, `useResources`) laufen
weiter auch im verborgenen Tab. Das ist der größte verbleibende Einzelposten und Stephans gesonderte Entscheidung.

## M4 – Rohstoffe, Gemeindebau, Stiftung

Vorher: `useResources` las jede Minute `resource_overview_v2` und setzte jedes Mal ein neues Objekt. `useCivic` hing an
diesem Objekt (zwei Abfragen), `useStiftung` an beiden und lief deshalb zweimal. Je offenem Fenster und Minute:
1 Rohstoff-, 2 Gemeindebau- und 2 Stiftungsabfragen, auch ohne jede Änderung.

Jetzt:

- **Gleicher Inhalt, gleiches Objekt** (`src/lib/same-content.ts`). `useResources` und `useCivic` behalten bei
  inhaltsgleicher Antwort das bisherige Objekt bzw. Array. Die Rohstoffantwort enthält keine laufende Uhr; ihr `next`
  ändert sich einmal je UTC-Tag, die Bestände mit jeder Buchung. Gemeindebau-Zeilen werden in fester Reihenfolge
  verglichen (Stufe, dann Öffnung), weil die Abfrage kein `ORDER BY` hat.
- **Eine Abfrage zur Zeit** (`src/lib/refresh-gate.ts`), für Rohstoffe und Stiftung. Zwei Arten zu fragen:
  - `must` – die Daten können sich geändert haben (Kauf, Buchung, Aktion): Läuft schon eine Abfrage, folgt genau eine
    weitere.
  - `fresh` – nur Zeit ist vergangen: Eine laufende Abfrage wird mitbenutzt.
- `useCivic` übernimmt nur die Antwort der zuletzt gestarteten Anfrage.
- **Stiftungskarte:** Die Übersicht liest nur die Karte (Bau-Fenster, Abschnitt «Projekte»). Kontorpreis und Krankheit
  rechnen aus den Kaufzeilen, nicht aus der Übersicht. Sperren, «läuft noch» und Resttage kommen fertig von der
  Datenbank und veralten durch Zeitablauf. Früher wurden sie als Nebenwirkung jede Minute erneuert. Jetzt liest der
  Hook zusätzlich zu echten Datenänderungen:
  1. wenn die Karte geöffnet wird;
  2. wenn der Tab bei offener Karte wieder sichtbar wird und die letzte gute Antwort älter als 60 Sekunden ist;
  3. am frühesten künftigen Zeitpunkt aus `until` und `lock_from` beider Bauten (`stiftDueAt`): ein einziger Timer,
     nur bei sichtbarer Karte und sichtbarem Tab, gemessen an `now` der Antwort auf einer nur vorwärts laufenden Uhr.
     Eine falsch gestellte oder verstellte Browseruhr verschiebt ihn nicht. Eine Wartezeit ist höchstens 24 Stunden
     lang (ein Browser-Timer fasst keine 28 Tage); danach wird neu gelesen und neu gestellt.

Gemessen im Test mit den echten, wie in `Game.tsx` zusammengesteckten Hooks, zehn Minuten ohne Änderung:

| Abfrage                | vorher | jetzt |
| ---------------------- | -----: | ----: |
| `resource_overview_v2` |     10 |    10 |
| `civic_stages`         |     10 |     0 |
| `civic_quota`          |     10 |     0 |
| `stift_overview`       |     20 |     0 |

Tests: `src/components/hooks/m4-refresh.test.tsx` (T25–T31, T39–T46), `src/lib/refresh-gate.test.ts`,
`src/lib/same-content.test.ts`.

## M2 – Kassenabgleich nur bei eigenen Kassenzeilen

Vorher: `useTreasurySync` hing an den sechs Listen `purchases`, `gifts`, `claims`, `encounters`, `works`, `moves` und
am Objekt des eigenen Dorfs. Die Listen enthalten die ganze Karte. Jeder Kauf, jedes Geschenk und jede
Begegnungsantwort irgendeines Spielers löste deshalb bei jedem gerade angemeldeten Dorfbesitzer der Karte einen
Kassenabgleich aus, und jeder Abgleich liest auf dem Server die ganze Karte. Dasselbe galt für jede Neuladung nach dem
Aufwachen des Tabs, weil sie Listen und Dorf-Objekte durch inhaltsgleiche neue ersetzt.

Jetzt: Der Abgleich hängt an der Dorf-ID und an einer **Signatur der eigenen Kassenzeilen**
(`src/lib/treasury-signature.ts`), gebildet in einem `useMemo`. Je Quelle Anzahl und Betragssumme, lesbar, zum
Beispiel `p3:450|g2:-20|e1:15|w0:0|m1:50|c5:310`:

| Teil | Quelle (Tabellen)                                                                                         | eigene Zeile                         | Betrag                         |
| ---- | --------------------------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------ |
| `p`  | `purchases`                                                                                               | `seed_id` = eigenes Dorf             | `cost` (Ankauf negativ)        |
| `g`  | `gifts`                                                                                                   | `to_seed` oder `from_seed` = eigenes | eingehend `+amount`, sonst `−` |
| `e`  | `encounters`                                                                                              | `seed_id`                            | `cost`                         |
| `w`  | `twin_works`                                                                                              | `seed_id` (nicht `partner_id`)       | `cost`                         |
| `m`  | `building_moves`                                                                                          | `seed_id`                            | `cost`                         |
| `c`  | `quest_claims`, `market_sales`, `referrals`, `village_visits`, `wonder_finds`, erledigte `princely_tasks` | `seed_id` des `claims`-Eintrags      | `reward`                       |

Das sind genau die Zeilen, die `village_balance_walk` für ein Dorf summiert. Grundlage der Sicherheit:

- **Schreibregeln aus Migration 0195:** Solange das eigene Dorf besteht, kann keine eigene Kassenzeile verschwinden
  oder ihren Betrag ändern. Jede kassenwirksame Änderung ist ein Zugang, also steigt die Anzahl bei jeder einzelnen.
  Die Summe ist eine zweite Sicherung. Ein Fürstenerlass erscheint in `claims` erst mit der Erledigung.
- **Gemeinschaftswerke:** Jedes Dorf zahlt nur seine eigene Zeile (Einfügeregel «Owners pay their half», Kassenfunktion
  liest `twin_works` nur über `seed_id`).
- **Zahlen:** Alle Beträge sind `integer NOT NULL`; die Summen sind exakt und unabhängig von der Reihenfolge. Ein
  fehlender Betrag eines lokal angelegten Eintrags zählt 0, die Zeile zählt trotzdem.
- **Keine Reihenfolge, keine IDs:** Eine inhaltsgleiche Neuladung und der Austausch eines lokalen Eintrags
  (`local-…`) gegen die gespeicherte Zeile ändern nichts.

Unverändert: der Minutentakt (auch im verborgenen Tab, M1), `coalescedRefresh` (ein laufender, ein folgender Abgleich),
der Abgleich vor jeder Ausgabe (`prepareSpend`). Ein Auslöser, den die Signatur nicht sähe, könnte deshalb nur die
Anzeige um höchstens einen Takt verzögern, nie eine Buchung.

Was Spieler merken können: Die angezeigte Tageseinnahme folgt einem Kauf des Nachbarn erst mit dem nächsten
Minutentakt statt sofort.

Tests: `src/lib/treasury-signature.test.ts` (T15–T23, T34–T38, Zufallsabläufe gegen eine unabhängig gerechnete
Kasse), `src/components/hooks/m2-treasury-trigger.test.tsx` (echter Hook, Server rechnet den Kassenstand aus eigenen
Zeilen). T24 (kein UPDATE/DELETE auf Buchungszeilen) prüft `src/lib/eingangswaechter-0195.pg.test.ts`.
