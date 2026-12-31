# Warum Bauten Haushalte kosten – Ursache und Lösungsvorschlag

Stand 31.12.2026, Zweigstand `70ef8659`. Auftrag Stephan, 30./31.12.2026 (Designziel 3). **Nur Untersuchung: keine Regel geändert, nichts freigegeben.** Beschlossen ist die Grenze null und der Ausgleich durch zusätzliche Siedlungsfläche ([Beschlussregister](wirtschaft-beschlussregister.md)).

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

**Empfehlung: B.** Mit Prototyp gemessen ([Änderungssatz](vorbereitung/hausplatz-tausch.patch), [Werte](validierung/hausplatz_2026-12-31.csv)):

- 168 Fälle, Tag 5 bis 50, davon 124 auf einem Hausplatz. In einem fehlte noch ein Haushalt für 5 Tage, im Hügelland mit Kauf an Tag 5. Dort gab es noch kein freies Ersatzfeld. **Dieser Fall muss vor einer Abnahme gelöst sein.**
- Das Dorf wächst nicht über den Plan hinaus. Es bekommt nur zurück, was der Bau ihm genommen hätte.
- Einzelne Unterschiede von 1 bis 2 Haushalten bleiben, obwohl keine Wohnung fehlt. Vermutete Ursache: Ein Haus auf einem anderen Feld brennt oder wandert zu einer anderen Zeit. Das ist noch zu belegen.

## 4. Bestehende Dörfer

Vorschlag: ein Stichtag, und der Tausch gilt nur für Bauten **danach**. So bleibt jede vergangene Steuer und jedes stehende Haus unverändert. Frühere Verluste gleichen sich wie heute von selbst aus.

Voraussichtlich ist keine Migration nötig, weil Haushalte und Steuer nur auf dem Server in TypeScript gerechnet werden.

## 5. Noch nicht geprüft

- Umsetzen, Spital und Waage, Bauten eines Nachbardorfs, Zwillingsstädte
- Zusammenspiel mit der Nahrungskopplung und der Schonfrist
- Rechenzeit in großen Dörfern, Lage der Wege
- Echte Dörfer: Wie viele heute betroffen sind, ist unbekannt
- Der Prototyp hat keinen Stichtag und keine eigenen Tests; er ist nicht zum Merge gedacht
