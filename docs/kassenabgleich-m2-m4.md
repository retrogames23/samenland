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
