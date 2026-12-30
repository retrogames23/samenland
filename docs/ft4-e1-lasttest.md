# FT4 E1 – Lasttest des Hintergrundlaufs mit 277 Dörfern

Stand 27.12.2026. Auftrag Stephan, 27.12.2026. Nur lokal, nur künstliche Dörfer. Kein Merge, keine Migration, keine Veröffentlichung, keine Aktivierung, kein Zugriff auf die Produktion. Diese Angaben gelten für den Lasttest selbst; der zugehörige PR #256 ist seit 27.12.2026 veröffentlicht, E9 seit 29.12.2026 abgenommen.

## 1. Ergebnis

**Der 09.01.2027, 00:00 UTC, ist technisch realistisch.** Ein Befund, der den 12.01. erzwingt, liegt nicht vor. Drei Dinge gehören dazu:

1. **Codeänderung dieses PR:** Der Lauf holt offene Steuertage schon vor dem Stichtag nach. Ohne sie bleibt rund drei Tage lang ein Teil der Dörfer im Rückstand.
2. **Takt 5 statt 15 Minuten,** ab der Stichtagsmigration. Bei langsamer Datenbankverbindung reichen 15 Minuten nicht.
3. **Wartezeit des Aufrufers 15 statt 5 Sekunden.** Ein Lauf dauert unter Last bis zu 7 Sekunden (Abschnitt 5). **Erledigt am 27.12.2026.**

Nicht gemessen ist die Geschwindigkeit in der Produktion. `lab` hat nur ein Dorf mit Besitzer und zeigt deshalb die Dauer eines Dorfs, aber keine Last.

## 2. Aufbau

Der echte Servercode gegen ein vollständiges lokales PostgreSQL 16, zwei Rechenkerne. 277 Dörfer auf sieben Karten (89, 60, 60, 28, 18, 16, 6), 4.414 offene Steuertage, verteilt wie im Bestand. Alle Dörfer
sind aus der Schonfrist; das ist der ungünstigste Fall. Die Uhr ist gestellt, jeder Lauf rechnet in echter Zeit. Werkzeug: `scripts/hintergrundlauf/`.

## 3. Laufzeit

Lokale Datenbank ohne Netzweg, Takt 15 Minuten:

| | Bisheriger Code | Mit diesem PR |
| --- | --- | --- |
| Beginn des Nachholens | am Stichtag | mit der Stichtagsmigration, höchstens 48 Stunden vorher |
| Rückstand abgebaut | rund 78 Stunden **nach** dem Stichtag | nach rund 25 Stunden, also **vor** dem Stichtag |
| Dörfer mit fälligem Tag, 24 bis 48 Stunden nach dem Stichtag | in der Spitze über 200 | höchstens 7 |
| Dorftage am Tag | erst ab dem vierten Tag im Takt | 276 bis 277 von Anfang an |
| Belegte Laufzeit am Tag danach | – | rund 4,5 von 9,6 möglichen Minuten |

Beide Wege buchten bis zum Vergleichszeitpunkt dieselben 13.211 Steuerquittungen und 1.369 Versorgungszeilen, ohne einen Unterschied.

**Netzweg zur Datenbank.** Ein Dorf braucht rund 20 Datenbankwege nacheinander. Das Auflisten der sieben Karten brauchte weitere 20; es läuft jetzt nebeneinander. Gemessen in kurzen Läufen (9 und 17), auf den Tag hochgerechnet:

| Zeit je Datenbankaufruf | Rückstand, Takt 15 Min. | Rückstand, Takt 5 Min. | Dorftage je Tag möglich, 15 Min. | 5 Min. |
| --- | --- | --- | --- | --- |
| 0 ms (gemessen: ganzer Lauf) | 25 Std. | 8 Std. | rund 570 | rund 1.700 |
| 30 ms | rund 47 Std. | 16 Std. | mindestens 320 | mindestens 960 |
| 100 ms | rund 116 Std. | 39 Std. | **186, zu wenig** | rund 560 |

Nötig sind 277 Dorftage am Tag und höchstens 48 Stunden für den Rückstand. Mit 5 Minuten hält beides auch bei 100 ms. Bei halber Rechenleistung halbiert sich das Nachholen; der Tagesbetrieb lief noch mit (54 Tage in 17 Läufen).

Wird der Rückstand vor dem Stichtag nicht fertig, geht nichts verloren. Die betroffenen Dörfer bekommen ihren ersten Versorgungstag nur später gebucht.

## 4. Parallel, wiederholt, abgebrochen

Je derselbe Ausgangsstand mit 159 fälligen Dorftagen:

| Fall | Ergebnis |
| --- | --- |
| Zwölfmal hart beendet, nach 1,6 bis 6,5 Sekunden | nach jedem Abbruch kein halber Tag und keine Lücke; der nächste Lauf macht weiter |
| Drei Läufe gleichzeitig bis zum Ende | keine Doppelbuchung, kein Fehler; zusammen genau 159 Tage |
| Vergleich mit einem ungestörten Lauf | alle Steuer- und Versorgungszeilen gleich |
| Lauf ohne fällige Tage | bucht nichts, rund 30 ms |

`versorgung_pruefung()` und `economy_integrity_check()` melden in allen Fällen nichts. Gleichzeitige Läufe sind sicher, aber nicht schneller. Beim Takt von 5 Minuten überschneiden sich Läufe von höchstens 7 Sekunden nicht.

## 5. Einfluss auf Spiel und andere Aufgaben

- **Datenbank:** Jede Anweisung dauert im Mittel 1 bis 9 ms, höchstens rund 40 ms. Gesperrt wird nur das eine Dorf, das gerade gebucht wird. Ein Kauf dort wartet so lange.
- **Rechenzeit:** Ein Lauf rechnet höchstens rund 6 Sekunden, einzelne Stücke bis 2,2 Sekunden ohne Unterbrechung. Landet eine Spieleranfrage in derselben Serverinstanz, wartet sie so lange. Ob das in der Produktion vorkommt, ist nicht gemessen.
- **Speicher:** Läuft auch mit nur 64 MB Arbeitsspeicher für das Programm durch.
- **Besitzer beim Abgleich:** gemessen 0,1 bis 0,8 Sekunden, der erste einer Karte 2,1; mit und ohne fälligen Dorftag etwa gleich. Mit altem Rückstand 0,4 bis 2,4 Sekunden je sieben Tage, wie heute. Hat der Lauf ihn schon abgebaut, entfällt das.
- **Andere Zeitpläne** (`build-mail`, `chest-mail`, `idle-sweep`, `bug-digest`): keine gemeinsame Sperre über das einzelne Dorf hinaus, am Code geprüft, nicht unter Last gemessen.
- **Nebenwirkung:** Die Truhen lange nicht besuchter Dörfer füllen sich durch die nachgeholte Steuer schon vor dem Stichtag. Wer die Truhen-Mail eingeschaltet hat, kann sie dadurch früher bekommen. Die Beträge sind dieselben wie beim nächsten Besuch.

**Wartezeit des Aufrufers: war zu kurz, ist geändert.** Am 27.12.2026 mit Freigabe lesend abgefragt (`docs/sql/ft4-lab-nachweis/03_takt.sql`, ergänzt um die Laufzeiten der letzten Antworten; keine Spieldaten, kein Schlüssel):

| Punkt | Wert |
| --- | --- |
| Takt | alle 15 Minuten, aktiv; 85 Läufe seit der Einrichtung, 0 Fehlläufe |
| Wartezeit vor der Änderung | im Zeitplan nichts eingetragen, also die Vorgabe von `pg_net` 0.20.4: **5 Sekunden** |
| Dauer heute | 83 bis 244 ms, im Mittel 154 ms (24 Antworten), fast ohne Arbeit: je Lauf eine Datenbankabfrage |

Der Takt von 5 Minuten passt zur Laufzeit, die Wartezeit nicht: Unter Last dauert ein Lauf bis zu 7 Sekunden. Nach 5 Sekunden bricht der Aufrufer ab. Ob der Server dann weiterrechnet, ist offen. Daten gehen nicht
verloren (Abschnitt 4), aber die Antwort fehlt in der Überwachung, und möglicherweise auch Durchsatz. Nötig ist eine Wartezeit von 15 Sekunden; das deckt auch einen halb so schnellen Server. Sie ist nur eine Obergrenze und verlangsamt nichts.

**Änderung vom 27.12.2026, 08:28 UTC** (Freigabe Stephan): Lovables Zeitplanverwaltung bietet keine Wartezeit an, deshalb direkt per `cron.alter_job`, nur mit neuem Befehlstext. Eingefügt wurde allein `timeout_milliseconds := 15000`.

| Nachprüfung, lesend | Ergebnis |
| --- | --- |
| Wartezeit | 15000 ms |
| Befehl ohne diese Angabe | Prüfsumme gleich wie vorher, also Ziel, Inhalt und Anmeldung unverändert |
| Takt, Aktivstatus, Benutzer, Datenbank | unverändert: `*/15 * * * *`, aktiv |
| Die vier anderen Zeitpläne | Prüfsummen und Takt unverändert |
| Nächster planmäßiger Lauf, 08:30 UTC | mit 15 Sekunden gestartet, HTTP 200, 167 ms, 0 Tage, 0 Fehler. Kein Lauf von Hand |

Die 83 bis 244 ms enthalten mehr als den Netzweg. Sie zeigen aber, dass der Fall „100 ms“ in Abschnitt 3 nicht abwegig ist. Der Takt von 5 Minuten bleibt deshalb nötig.

## 6. Was der Code ändert

`src/lib/fortschreibung.server.ts`:

- Hat eine gekoppelte Karte einen Stichtag, auch einen künftigen, holt der Lauf ältere Steuertage nach, immer nach den fälligen Dorftagen. Ohne Stichtag passiert nichts. Neuer Wert `rueckstand` im Bericht.
- Die Karten werden nebeneinander aufgelistet, und ein Lauf nimmt zuerst die Dörfer einer Karte.

**Folge für `lab`:** Ab der Veröffentlichung holt der Lauf dort offene Steuertage nach, auch vor dem 05.01. Es sind dieselben Buchungen wie bei einem Besuch des Besitzers.

## 7. Zeitplan zum 09.01.2027

**Stand der Planung vom 27.12.2026.** Erledigt sind seitdem 0225, #256, #257, die Veröffentlichung und die E9-Abnahme (29.12.2026). Was noch aussteht, steht in [ft4-e1-oeffentlich.md](ft4-e1-oeffentlich.md), Abschnitt 3.

Alle Zeiten UTC. Jeder Schritt braucht seine eigene Freigabe.

| Bis | Schritt |
| --- | --- |
| 04.01. | Wartezeit des Zeitplans auf 15 Sekunden erhöht (**erledigt 27.12.**). Dieser PR gemergt und veröffentlicht. 0225 eingespielt |
| 05.01. | PR mit den öffentlichen Karten und der Stichtagsmigration fertig und grün. Stichtag `lab` um 00:00 |
| 06.01., ab 02:00 | `lab` prüfen: Dorftag, Laufzeit, Antworten des Zeitplans |
| 06.01., tagsüber | frischer Export und Auswertung, danach Entscheidung über die E9-Abnahme |
| 06.01., 24:00 | Merge, Veröffentlichung, Stichtagsmigration, Takt 5 Minuten per `cron.alter_job` ([Regeln](lovable-datenbankmigrationen.md#8-zeitpläne-einstellungen-die-lovable-nicht-kennt)), danach Wartezeit lesend prüfen |
| 08.01., abends | `rueckstand` 0 oder fast 0, sonst Rücknahme möglich bis 24:00 |
| 09.01., 00:00 | Stichtag |

**Auf den 12.01. nur dann,** wenn am 06.01. einer dieser Punkte scheitert: `lab`-Prüfung, frischer Export, E9-Abnahme oder die Veröffentlichung bis 24:00.
