# Zeitzone der Datenbanktests und Zeitzonenabhängigkeit der Stiftungszeit

**Stand 06.12.2026. Bekannter technischer Punkt, nicht behoben.** Dieses Dokument beschreibt den Ist-Zustand und die
Regel für Tests. Es ändert nichts an der Datenbank: Migration 0165 bleibt unverändert, es gibt keine neue Migration.
Im Register `docs/produktionsabweichungen.md` ist der Punkt als T1 geführt (Abschnitt 7, „Bekannte technische Punkte
ohne Abweichung“): Er ist keine Abweichung zwischen Repository und Produktion, sondern eine Abhängigkeit von der
Sitzungszeitzone.

## 1. Der Punkt

Die Stiftungszeit wird an zwei Stellen gerechnet:

| Stelle                                                  | Rechnung                                                             | Art                                  |
| ------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------ |
| TypeScript, `src/game/stiftungszeit.ts`                 | `STIFT_MS = 14 × 86 400 000 ms`, `STIFT_MAX_MS = 28 × 86 400 000 ms` | feste Dauer: 336 und 672 Stunden     |
| SQL, 0165: CHECK `stift_stages_until` und `stift_close` | `done_at + interval '14 days'`, `done + interval '28 days'`          | Kalendertage in der Sitzungszeitzone |

`timestamptz + interval 'N days'` zählt in PostgreSQL Kalendertage der Zeitzone, in der die Sitzung läuft. In UTC hat
jeder Tag 24 Stunden, beide Rechnungen sind gleich. In einer Zeitzone mit Sommerzeit hat der Tag der Umstellung 25 oder
23 Stunden. Liegt eine Umstellung in der Spanne, weicht SQL um genau eine Stunde von TypeScript ab.

Gemessen in einer Sitzung mit `Europe/Berlin` (Stunden für 14 / 28 Tage; TypeScript und UTC-Sitzung immer 336 / 672):

| Abschluss (UTC)  | Lage                                  | SQL in Europe/Berlin |
| ---------------- | ------------------------------------- | -------------------- |
| 2026-10-10 12:00 | 14 Tage enden vor der Umstellung      | 336 / 673            |
| 2026-10-20 12:00 | Umstellung 25.10.2026 in den 14 Tagen | 337 / 673            |
| 2026-10-05 12:00 | Umstellung nur in den 28 Tagen        | 336 / 673            |
| 2026-10-25 02:00 | eine Stunde nach der Umstellung       | 336 / 672            |
| 2027-03-20 12:00 | Umstellung 28.03.2027 in den 14 Tagen | 335 / 671            |
| 2027-03-05 12:00 | Umstellung nur in den 28 Tagen        | 336 / 671            |
| 2027-03-28 02:00 | eine Stunde nach der Umstellung       | 336 / 672            |

Folge für die Bedingung `stift_stages_until` (`until_at` zwischen `done_at + 14 Tage` und `done_at + 28 Tage`): Ein Ende,
das TypeScript rechnet, wird in einer Berlin-Sitzung abgelehnt, wenn die Untergrenze dort 337 Stunden ist (Herbst) oder
die Obergrenze 671 Stunden (Frühjahr). Eine Zeile, die in einer UTC-Sitzung gültig gespeichert wurde, scheitert an
derselben Bedingung, sobald eine Berlin-Sitzung sie anfasst, auch wenn sich an ihr nichts ändert.

## 2. Was das für die Produktion heißt

- Die Produktionssitzung, in der die Zeitzone abgefragt wurde, lief in UTC. Dort stimmen SQL und TypeScript überein.
- Das ist eine Eigenschaft der Umgebung, keine der Migration. Die Datenbank erzwingt UTC nicht. Stellt jemand die
  Zeitzone der Datenbank, einer Rolle oder einer Verbindung um, weicht die Stiftungszeit um die Umstellungen herum um
  eine Stunde ab, und Abschlüsse können abgelehnt werden.
- Ob jede Verbindung, die in Produktion `stift_close` aufruft (Datenclient, Worker, Pooler), in UTC läuft, ist nicht
  geprüft. Geprüft ist eine Sitzung.

## 3. Regel für Tests

Datenbanktests laufen in UTC, unabhängig von der Zeitzone des Datenbankservers und des Rechners. Zentral an zwei Stellen:

1. `src/test/setup.ts` ergänzt die Adresse in `BUILD_MAIL_TEST_PG` um den Sitzungsparameter `TimeZone=UTC`, bevor eine
   Testdatei sie liest (`src/test/db-timezone.ts`). Jede Verbindung, die ein Test aus dieser Adresse ableitet, erbt ihn.
2. `buildFullSchema` (`src/lib/full-schema.testkit.ts`) speichert die Zeitzone in jeder Datenbank, die es anlegt
   (`alter database … set timezone to 'UTC'`), für Verbindungen ohne diese Adresse.

Wer die Suite absichtlich in einer anderen Zeitzone fahren will, nennt sie in der Adresse
(`…/postgres?TimeZone=Europe/Berlin`); eine genannte Zeitzone wird nicht überschrieben. Ein einzelner Test, der eine
andere Zeitzone braucht, öffnet seine Sitzung mit `withSessionTimeZone(url, "Europe/Berlin")`.

## 4. Der Regressionstest

`src/lib/stiftungszeit-zeitzone.pg.test.ts` hält beides fest und wird von der UTC-Vorgabe nicht verdeckt, weil er seine
Sitzungen ausdrücklich in UTC und in Europe/Berlin öffnet:

- U1, U2: Die Testumgebung ist UTC (Adresse, Datenbank des Testkits, selbst angelegte Datenbank, Kopie einer Vorlage,
  Datenbank des Testkits ohne Adressparameter).
- Z1: Die beiden Sitzungen laufen in der genannten Zeitzone; die Umstellungen liegen auf 25.10.2026 und 28.03.2027.
- Z2: UTC-Sitzung, SQL gleich TypeScript an allen Zeitpunkten.
- Z3: Berlin-Sitzung, die Tabelle aus Abschnitt 1 (bekannte Abweichung).
- Z4, Z5: Die Bedingung `stift_stages_until` selbst: in UTC nimmt sie jedes TypeScript-Ende an, in Berlin lehnt sie die
  drei betroffenen Fälle ab; eine in UTC gültige Zeile scheitert bei Berührung aus einer Berlin-Sitzung.
- Z6: Wortlaut der Bedingung und der beiden Stellen in `stift_close`.

Wird das SQL später auf feste Intervalle umgestellt, schlagen Z3, Z5 und Z6 fehl. Das ist gewollt: Die Erwartungen für
Berlin werden dann die von UTC, Z6 nennt den neuen Wortlaut.

## 5. Offen (eigene Entscheidung)

Die Angleichung des SQL auf feste Intervalle (`interval '336 hours'`, `interval '672 hours'`) ist eine Änderung an
Produktionslogik: neue Migration (0165 wird nicht editiert), eigener PR, eigene Produktionsfreigabe durch Stephan. Vorher
zu prüfen: ob bestehende Zeilen in `stift_stages` die neue Bedingung erfüllen.

Nicht untersucht: Außer `stift_close`, `stift_open` und `stift_overview` enthalten 15 weitere Funktionen des Schemas
`public` eine Rechnung der Form `interval 'N days'` (Stand `main` 06.12.2026). Ob sie dort mit einer festen
TypeScript-Dauer verglichen werden und damit dieselbe Abhängigkeit haben, ist nicht geprüft.
