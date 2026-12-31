# Warum Bauten Haushalte kosten – Ursache und Lösungsvorschlag

Stand 31.12.2026, Zweigstand `70ef8659`. Auftrag Stephan, 30./31.12.2026 (Designziel 3). **Stand der Umsetzung: Stephan hat Lösung B am 31.12.2026 zur Umsetzung freigegeben, ohne Stichtag und ohne Merge (Abschnitt 6). Im Spiel ist nichts geändert.** Beschlossen ist die Grenze null und der Ausgleich durch zusätzliche Siedlungsfläche ([Beschlussregister](wirtschaft-beschlussregister.md)).

## 1. Ergebnis

- **Kein stehendes Haus geht verloren.** Der Spieler darf nur auf freie Felder bauen.
- **Verloren geht ein künftiger Hausplatz.** Der Dorfplan legt früh fest, wo später Häuser stehen. Das sieht der Spieler nicht. Baut er dort, fehlt das Haus, sobald es an der Reihe wäre.
- **Der Plan ersetzt den Platz schon heute, aber zu spät.** Junge Dörfer bebauen jeden Platz, den sie haben. Ersatz entsteht erst, wenn Bauland übrig ist.
- **Es liegt nicht am Bau, sondern am Ort.** Zwei Bauten ohne eigene Wirkung auf die Haushalte zeigen dasselbe Muster.

## 2. Messung

Dasselbe Dorf mit und ohne einen Bau, jeden Tag verglichen. Kornland, Hügelland und Küste, Kauf an Tag 5 bis 200, 20 zufällige erlaubte Felder je Fall, 90 Tage.

| Bau | Fälle | davon mit Verlust | größter Verlust | längste Dauer |
| --- | --- | --- | --- | --- |
| Steingrube (1 Feld) | 420 | 28 (7 %) | 2 Haushalte | 77 Tage |
| Universität (4 Felder) | 420 | 102 (24 %) | 5 Haushalte | 90 Tage, Ende der Messung |

- **Auf Feldern ohne Hausplatz: kein einziger Verlust.** Steingrube 339 Fälle, Universität 44 Fälle der zweiten Messung.
- **Am häufigsten betroffen sind junge Dörfer,** bei vier Feldern an Tag 5 und 15 rund die Hälfte der Plätze. An Tag 200 traf es nur noch die Küste, 5 von 20 Fällen für höchstens 4 Tage.
- **Ganzes Dorf mit 22 Bauten an zufälligen Plätzen:** an den 13 verglichenen Tagen bis zu 9 Wohnungen weniger als mit Platztausch (Küste, Tag 250: 506 statt 515). An Tag 160 und 295 kein Unterschied.
- Die Kaufwirkungsmatrix setzt Bauten automatisch und nicht wie ein Spieler. Ihre „1 bis 4 Haushalte“ sind deshalb nur ein Anhaltspunkt.

## 3. Lösungen

| | A: Hinweis beim Platzieren | B: Platztausch | C: Hausplätze sperren |
| --- | --- | --- | --- |
| Was geschieht | Die Vorschau zeigt „Hier entsteht später ein Haus“ | Der Hausplatz zieht auf das nächste Feld um, das sonst Acker oder Garten würde | Dort darf nicht gebaut werden |
| Grenze null | nein, der Spieler kann es trotzdem tun | in 167 von 168 Fällen | ja, soweit gemessen |
| Freiheit beim Bauen | bleibt | bleibt | sinkt: an Tag 5 blieben für vier Felder nur 6 bis 13 Plätze, für ein Feld 71 bis 89 |
| Beschluss „zusätzliche Siedlungsfläche“ | nein | **ja** | nein |

**Gewählt: B.** Die Zahl 167 von 168 stammt vom ersten Prototyp; das Ergebnis der Umsetzung steht in Abschnitt 6.

## 4. Bestehende Dörfer

Der Tausch gilt nur für Bauten **ab einem Stichtag**, den Stephan noch nicht festgelegt hat. So bleibt jede vergangene Steuer und jedes stehende Haus unverändert. Frühere Verluste gleichen sich wie heute von selbst aus.

Eine Migration ist nicht nötig, weil Haushalte und Steuer nur auf dem Server in TypeScript gerechnet werden.

## 5. Regel

Belegt ein gekaufter oder umgesetzter Bau, ein Gemeindebau, ein Zwillingsbau oder ein Bau des Nachbardorfs einen künftigen Hausplatz, zieht dieser um:

1. auf das nächste offene Feld am Weg (Garten oder freies Land), das rechtzeitig erschlossen ist;
2. sonst auf den Platz eines Hauses, das später an der Reihe ist, und dieses zieht seinerseits weiter;
3. sonst auf das Feld, das als Nächstes einen Weg bekommt. Dann kommt das Haus entsprechend später.

Der Hausplatz behält Reihenfolge und Hausart. Stehende Häuser bewegen sich nicht. Ausgeschlossen sind Felder von Burg, Mark und Handelsstraßen, Felder jenseits der Grenze zum Nachbardorf und Ausweichplätze verdrängter Wahrzeichen (Mühle, Molkerei).

## 6. Umsetzung und Messung

Fertig als [Änderungssatz](vorbereitung/hausplatz-tausch.patch), **abgeschaltet** (`PLATZTAUSCH_SINCE = null`), nicht im Code dieses Zweigs. Neu sind `src/game/platztausch.ts`, `src/game/platztausch.test.ts` und die Funktion `planTausch` in `src/game/world.ts`.

- **Junge Dörfer, Tag 1 bis 10:** 464 Käufe der Universität (4 Felder), 372 davon auf einem Hausplatz. In 3 Fällen fehlte **ein Haushalt für höchstens 2 Tage**, sonst nie eine Wohnung. In diesen Fällen gibt es im Dorf noch keinen freien Boden am Weg.
- **Offen gegenüber der Grenze null:** Diese 3 Fälle sind keine exakte Null. Exakt null wäre nur mit gesperrten Plätzen in den ersten Tagen erreichbar. Das entscheidet Stephan.
- **Ganzes Dorf, alle Bauten an zufälligen Plätzen,** 4 Läufe, je 10 Zeitpunkte bis Tag 295: mit Tausch nie weniger Haushalte als im Dorf ohne belegte Hausplätze, heute bis zu 5 weniger. An einem Zeitpunkt (Küste, Tag 200) waren es 2 mehr; die Ursache ist nicht untersucht.
- **Steuer:** gegenüber heute zwischen −2,1 % und +10 % (Tag 10, ein Haushalt mehr). Die leichten Rückgänge treten auf, obwohl kein Haushalt fehlt: Häuser stehen anders verteilt, vermutlich ändern sich dadurch Stand und Beruf einzelner Bewohner. Nicht belegt.
- **Rechenzeit:** kein messbarer Unterschied (rund 0,6 bis 0,9 Sekunden für 10 Zeitpunkte, mit und ohne).
- **Eigene Tests:** 14, darunter Umsetzen, Spital, naher Nachbar, verdrängte Wahrzeichen, unveränderte Vergangenheit und Unabhängigkeit von der Reihenfolge der Abfragen.
- **Nahrungskopplung:** mit gedeckeltem Zuzug gleiche Haushaltszahl wie im unberührten Dorf (4 Läufe). Das Zusammenspiel mit echten Versorgungstagen und der Schonfrist ist nicht geprüft.

## 7. Vor einem Stichtag offen

- Zwillingsbauten sind umgesetzt, aber nicht eigens getestet.
- Echte Dörfer: Wie viele heute betroffen sind, ist unbekannt.
- Mit dem Stichtag braucht es ein Tor in `client-protocol.ts`, damit alte Tabs nicht andere Häuser zeigen als der Server.
- Stichtag, Merge und Veröffentlichung brauchen je Stephans Freigabe.
