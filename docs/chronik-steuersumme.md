# Dorfchronik – Steuersumme beschleunigt

Stand 23.12.2026, Basis `main` `a5de1ee`. Auftrag Stephan, 23.12.2026. **Reine Rechenzeit: Steuern, Truhe und Verfall bleiben Mark für
Mark gleich.** Keine Datenbank, keine Regel, unabhängig von FT2-5.

## Ursache

`taxBetween` rechnet jeden Tag des Fensters einzeln. Der größte Teil der Zeit war Verwaltung, nicht Steuer:

1. Je Tag entstand eine neue Dorfliste. Alles, was sich die Welt je Liste merkt (Straßen, Wachstum, Baupläne), begann täglich von vorn.
2. `links()` verglich bei jeder Kachel zwei inhaltsgleiche Schlüssel von vielen Kilobyte Zeichen für Zeichen.
3. `estateSharesLive` und `tileHits` bauten für jedes Haus einen langen Schlüssel neu.

## Lösung

| Datei | Änderung |
|---|---|
| `economy.ts` | Tage mit denselben Dörfern teilen sich innerhalb eines Aufrufs von `taxBetween` eine Liste und ihren Fingerabdruck |
| `world.ts` | `links()` behält bei gleichem Inhalt den zuletzt gefragten Schlüssel, der nächste Vergleich ist sofort fertig |
| `people.ts` | Standesanteile: Karteninhalt und Dorf/Minute getrennt gemerkt, statt in einem langen Schlüssel |
| `disasters.ts` | `tileHits` merkt sich die letzte Antwort je Dorf, Minute und Zeilenstand |

Gerechnet wird weiter jeder Tag mit derselben Funktion (`residentTax`).

## Messung

Künstliche 120-Tage-Karte (`scripts/chronik-120`), fünf Dörfer mit den meisten Käufen, drei Runden, frischer Prozess je Messung, zwei
Kerne, Node 22, FT2-5 aus. Sekunden, Median / höchster Wert.

| Abwesenheit | Steuersumme vorher | nachher | erster Aufruf vorher | nachher |
|---|---|---|---|---|
| 7 Tage | 0,86 / 1,23 | 0,17 / 0,23 | 2,49 / 3,12 | 1,14 / 1,38 |
| 30 Tage | 3,00 / 4,68 | 0,58 / 0,69 | 4,75 / 6,54 | 1,61 / 1,80 |
| 120 Tage | 12,38 / 19,45 | 1,83 / 2,35 | 14,15 / 21,88 | 3,13 / 3,84 |

Die Wiederholung bei offener Chronik sinkt bei 120 Tagen von 0,96 auf 0,48 s.

## Nachweis der Gleichheit

- Einmaliger Abgleich alter gegen neuer Code über alle 89 Dörfer, auf der künstlichen Karte und auf der echten Karte vom 21.12.2026:
  vollständige Chronik, Steuersumme, einzelne Steuertage und Rang bei allen Dörfern; Truhe und Truhenbuch, Einwohner mit Stand und
  Gesundheit sowie das Kachelbild bei einer Auswahl. Alles identisch.
- `src/game/steuersumme.test.ts`: Sollwerte aus `a5de1ee` für 7, 30 und 120 Tage, Truhenstand und verfallene Mark; dazu Gründungen im
  Fenster, Wechsel der Steuerregel am 12.11., Handelsbrief, Straße, Segen, Dorf ohne Spieler, Dorf fehlt in der Liste, geänderte Zeilen,
  Kartenwechsel, Feuer und Flut. Leistung über die Zahl der Dorflisten statt über eine Zeit.

## Wiederholen

```
git worktree add ../vorher a5de1ee && cp -r scripts/chronik-120 ../vorher/scripts/ && ln -s "$PWD/node_modules" ../vorher/node_modules
node scripts/chronik-120/messen.mjs --fall 120        # auch: woche, monat; dasselbe in ../vorher
```
