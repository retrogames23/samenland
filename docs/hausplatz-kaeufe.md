# Warum Bauten Haushalte kosten – Ursache und Lösungsvorschlag

Stand 31.12.2026. Abschnitte 1 bis 3 gemessen auf `70ef8659`, Abschnitt 6 auf `main` `5ad06f71` mit dieser Änderung. Auftrag Stephan, 30./31.12.2026 (Designziel 3). **Stand der Umsetzung: Stephan hat Lösung B am 31.12.2026 zur Umsetzung freigegeben, ohne Stichtag und ohne Merge (Abschnitt 6). Im Spiel ist nichts geändert.** Beschlossen ist die Grenze null und der Ausgleich durch zusätzliche Siedlungsfläche ([Beschlussregister](wirtschaft-beschlussregister.md)).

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

**Gewählt: B.** Die Zahl 167 von 168 stammt vom ersten Prototyp ([Werte](validierung/hausplatz_2026-12-31.csv), dort „heute“ und „platztausch“); das Ergebnis der Umsetzung steht in Abschnitt 6.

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

**Abgeschaltet** (`PLATZTAUSCH_SINCE = null`): `src/game/platztausch.ts`, `src/game/platztausch.test.ts`, Funktion `planTausch` in `src/game/world.ts`. Ohne Stichtag rechnet jedes Dorf wie bisher.

### Junge Dörfer, Kauf der Universität (4 Felder) an Tag 1, 3, 5 und 10

Je 464 Käufe in drei Lagen, 60 Tage verglichen mit demselben Dorf ohne diesen Kauf ([Werte](validierung/platztausch_2026-12-31.csv)).

| | Heute | Mit Platztausch |
| --- | --- | --- |
| Käufe, nach denen eine Wohnung fehlt | 225 | **3** |
| größter Verlust | 4 Wohnungen | 1 Wohnung |
| längste Dauer | 53 Tage | 2 Tage |

**Die drei Restfälle.** Die beschlossene Grenze ist null. Sie wird hier nicht erreicht:

| Lage | Kauf | Abstand zum Brunnen | es fehlt | an Tag nach dem Kauf |
| --- | --- | --- | --- | --- |
| Hügelland | Tag 1 | 2,0 Felder | 1 Haushalt von rund 5 | 6 |
| Kornland | Tag 3 | 5,1 Felder | 1 Haushalt von rund 10 | 5 und 6 |
| Kornland | Tag 5 | 5,1 Felder | 1 Haushalt von rund 14 | 3 und 4 |

Dort gibt es noch kein freies Feld am Weg. In einem so kleinen Dorf ist ein Haushalt viel. Vermeiden ließe sich der Rest nach heutigem Wissen nur mit gesperrten Plätzen in den ersten Tagen. Ob er annehmbar ist, **entscheidet Stephan erst nach der unabhängigen Prüfung**.

In 9 weiteren Fällen fehlt an einzelnen Tagen ein **bewohnter** Haushalt, obwohl keine Wohnung fehlt (heute: 4 Fälle). Vermutlich brennt oder wandert ein Haus auf einem anderen Feld zu einer anderen Zeit. Das ist nicht belegt.

### Ganzes Dorf, alle Bauten an zufälligen Plätzen

4 Läufe, je 10 Zeitpunkte bis Tag 295 ([Werte](validierung/platztausch-dorf_2026-12-31.csv)). „Unberührt“ ist dasselbe Dorf, dessen Bauten weit außerhalb stehen.

- **Haushalte:** mit Tausch nie weniger als unberührt, heute bis zu 5 weniger. An einem Zeitpunkt (Küste, Tag 200) waren es 2 **mehr** als unberührt. Die Ursache ist nicht untersucht.
- **Steuer schwankt in beide Richtungen, die Ursache ist nicht belegt:**

| Steuer mit Tausch | niedriger | gleich | höher | Spanne |
| --- | --- | --- | --- | --- |
| gegen heute | 14 von 40 | 6 | 20 | −2,1 % bis +10 % |
| gegen unberührt | 25 von 40 | 6 | 9 | −1,7 % bis +1,7 % |

Ein Dorf kann also an einzelnen Tagen **weniger Steuern** einnehmen als heute, obwohl kein Haushalt fehlt. Vermutung: Häuser stehen anders verteilt, dadurch ändern sich Stand und Beruf einzelner Bewohner. Die +10 % sind ein Haushalt mehr in einem Dorf mit 14.

- **Rechenzeit:** kein messbarer Unterschied (rund 0,5 Sekunden für 10 Zeitpunkte).

### Tests

14 eigene: Schalter, Käufe in drei Lagen, unveränderte Vergangenheit, Unabhängigkeit von der Reihenfolge der Abfragen, kein stehendes Haus verschwindet, Umsetzen, Spital, naher Nachbar (älter und jünger), verdrängte Wahrzeichen. Sie lassen in den ersten 6 Tagen nach dem Kauf ausdrücklich ein fehlendes Haus zu, also genau die Restfälle.

## 7. Offene Prüfpunkte

**Vor einem Stichtag zu klären:**

1. **Zwillingsbauten:** Der Tausch gilt nach der Regel auch für sie. Es gibt dafür weder Test noch Messung.
2. **Echte Dörfer:** Alle Werte stammen aus Modelldörfern. Wie viele echte Dörfer betroffen wären und wie sich ihre Steuer ändert, ist unbekannt. Eine Prüfung mit Produktionsdaten braucht eine eigene Lesefreigabe.
3. **Versorgungstage und Schonfrist:** Geprüft ist nur ein vorgegebener Deckel für den Zuzug (gleiche Haushaltszahl in 4 Läufen). Das Zusammenspiel mit wirklich gerechneten Versorgungstagen und der Schonfrist ist nicht geprüft. Umgezogene Häuser stehen auf Feldern und Gärten; ob das die Ernte und damit den Zuzug ändert, ist offen.

**Außerdem:**

- Bei der Messung standen die Bauten an zufälligen erlaubten Plätzen. Spieler bauen anders.
- Die Messskripte liegen nicht im Repository, nur ihre Ergebnisse.
- Mit einem Stichtag braucht es ein Tor in `client-protocol.ts`, damit alte Tabs nicht andere Häuser zeigen als der Server.
- Stichtag, Merge und Veröffentlichung brauchen je Stephans Freigabe.
