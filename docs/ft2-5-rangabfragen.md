# FT2-5 – Rangabfragen der Gesellen-Regel beschleunigt

Stand 23.12.2026, Basis `main` `a5de1ee`. Auftrag Stephan, 23.12.2026. **Reine Rechenzeit: gleiche Gesellen, gleiche Chancen, gleiche
Ziehung. FT2-5 bleibt ohne Stichtag (`FT2_5_SINCE = null`).**

## Ursache

Die neue Regel fragt je Straße und Tag den Stadtrang ab, wenn die Ziehung es offen lässt. Jede Abfrage zählt alle Haushalte des Dorfs
und baut es dafür für den damaligen Tag auf (rund 50 ms). In 120 Tagen sind das je Chronik 60 bis 75 Zählungen.

## Lösung

Die Ziehung sagt schon, welcher Rang nötig wäre. Rang k braucht mindestens `RANK_NEED[k - 1]` bewohnte Wohnungen. Kann ein Dorf nach
seiner Tragfähigkeit gar nicht so viele Haushalte haben, steht die Antwort ohne Zählung fest. Diese Obergrenze (`householdsAtMost` in
`households.ts`) braucht keine einzige Kachel. Nur wenn sie den Rang zulässt, wird wie bisher gezählt.

Die Obergrenze liegt nie unter der gezählten Zahl: Jede Haushaltsliste endet an der Tragfähigkeit oder an den Haushalten vom
Stichtag der Bauplanung, und die Ackerfläche ist mit der größten Zahl an Kacheln angesetzt, die in den Umkreis passen.

## Messung

Künstliche 120-Tage-Karte (`scripts/chronik-120`), fünf Dörfer mit den meisten Käufen, drei Runden, frischer Prozess je Messung, zwei
Kerne, Node 22. Sekunden, Median / höchster Wert.

| Abwesenheit | Mehrzeit durch FT2-5 vorher | nachher | erster Aufruf mit FT2-5 vorher | nachher |
|---|---|---|---|---|
| 7 Tage | 0,42 / 1,07 | 0,02 / 0,03 | 2,92 / 4,04 | 2,40 / 3,08 |
| 30 Tage | 1,81 / 2,12 | 0,00 / 0,06 | 6,39 / 8,73 | 4,72 / 5,95 |
| 120 Tage | 2,78 / 3,32 | unter der Messgenauigkeit / 0,30 | 16,74 / 24,04 | 14,95 / 21,22 |

Die Mehrzeit vergleicht nur den Ereignisteil der Chronik. Der Rest des ersten Aufrufs ist die Steuersumme, sie ist hier unverändert.

Alle 89 Dörfer der Karte nacheinander, 120 Tage, nur die Gesellen: 164 s vorher, 16 s nachher. Für Dörfer, deren Tragfähigkeit den
gefragten Rang zulässt, wird weiter gezählt; dort bleibt ein Teil der Zeit.

## Nachweis der Gleichheit

- Einmaliger Abgleich alter gegen neuer Code: Gesellen aller 89 Dörfer über 120 Tage (Tag, Name, Handwerk, Herkunft), auf der
  künstlichen Karte und auf der echten Karte vom 21.12.2026, jeweils identisch.
- `src/game/walz-schranke.test.ts`: die alte Regel als Kopie gegen die neue über 120 Tage, mit und ohne Herberge, Beginn der Regel mitten im
  Fenster; die Obergrenze gegen die gezählten Haushalte aller Dörfer; die Zahl der Zählungen statt einer Zeit.
- `walz.test.ts`, A8: Der Teil „eine ältere Zeile zählt neu“ nutzt eine Zeile von vor 40 statt 10 Tagen. In den letzten zehn Tagen
  zählt der neue Code in diesem Testdorf gar nicht mehr, die Prüfung wäre dort leer.

## Wiederholen

```
git worktree add ../vorher a5de1ee && cp -r scripts/chronik-120 ../vorher/scripts/ && ln -s "$PWD/node_modules" ../vorher/node_modules
node scripts/chronik-120/messen.mjs --fall 120        # auch: woche, monat; dasselbe in ../vorher
```
