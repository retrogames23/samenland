# FT3-3 AP1 – Schlankes Roster: Alter und Beruf ohne `townOf`

Stand 21.12.2026. Auftrag Stephan „AP1 – Schlanke Ableitung von Arbeitskräften und besetzten Berufen“ auf Grundlage des
FT3-3-Architekturberichts. Basis `main` `5d9eadc`. **Nichts verdrahtet:** kein Server, keine Datenbank, kein Schalter
ruft das Roster für die Versorgung auf; der FT3-1-Rechenkern bleibt unverdrahtet. Keine Spielregel geändert.

**Verbindlich (Stephan, 21.12.2026):** Für die Versorgung zählen die tatsächlich besetzten Berufe der Einwohner, nicht
die angebotenen Plätze der Gebäude.

## Was sich ändert

`src/game/people.ts`:

| Funktion | Inhalt |
| --- | --- |
| `rosterOf(s, seeds, now, tiles?)` | Die eine Quelle für Alter und Beruf: Haushalte (`occupiedHomes`), Posten der Gebäude, Baustellen und Rohstoffplätze in ihrer Reihenfolge, je Person Kennung, Geschlecht, Rolle, Alter, Beruf, Posten (Kachel und Gebäudeart), Begine. Rein; ohne Namen, Wege, Hochzeiten, Krankheit, Gäste, Schulze. Ruft `townOf` nicht auf. |
| `labourOf(roster)` | Zählwerte der Versorgung: Arbeitskräfte (16 bis 65), besetzte Fischer, Jäger, Müller, Bäcker, Käser. Käser = Bauer mit Posten in der Molkerei (wie die FT3-2-Sonde). |
| `buildTown` (hinter `townOf`) | Liest Alter, Beruf und Posten aus `rosterOf` und baut darum die Szene wie bisher. Der ausgelagerte Code ist unverändert verschoben; der Arbeitsort der Berufe ohne Posten (Feldbauern, Arbeiter, Hausleute) entsteht weiter in `buildTown`. |

Eingaben des Rosters: `townTiles` (Gebäude nach Art, Baustellen, Radius), `occupiedHomes`, `effAge`, `resourceSpots`,
fertige Stufen von Universität, Schütting und Artushof, `structureAt` und `terrain` für den Platz vor einer Baustelle und
das Ufer des Fischers (beides bestimmt, welcher Posten in Reichweite eines Beginenhofs liegt), Hash-Werte je Wohnung und
Person, Gründungszeit.

## Nachweis der Gleichheit

1. **Referenz vor der Auslagerung:** Auf `main` `5d9eadc` wurde aus `townOf` je Dorfzustand ein Fingerabdruck aller
   Personen erzeugt (Kennung, Alter, Beruf, Geschlecht, Rolle, Haushalt, Wohnung, Arbeitsort, Begine, Arbeit im Haus):
   `src/game/simulation/roster-referenz.json` (84 Zustände: 14 Szenarien der FT3-2-Kalibrierung × 6 Zeitpunkte, 175 bis
   3.539 Bürger, darunter die 18 des Architekturberichts) und `src/game/people-roster.referenz.json` (20 gebaute Zustände).
2. **Nach der Auslagerung:** `townOf` liefert an allen 104 Zuständen denselben Fingerabdruck.
3. **Roster gegen `townOf`:** an denselben Zuständen und an 21 weiteren der Simulation (3 Szenarien × 7 frühe
   Zeitpunkte) stimmt jede Person in Kennung, Reihenfolge, Alter, Beruf, Geschlecht, Rolle, Haushalt, Begine und Posten
   überein; `labourOf` zählt wie die FT3-2-Sonde (`versorgung-probe.ts`).

Tests: `src/game/people-roster.test.ts` (normale Suite, 17 Tests) und `src/game/simulation/roster-referenz.test.ts`
(Testebene 3, `npm run test:sim`, 15 Tests, rund 20 Minuten).

## Kosten (lokal, Node 22, 2 Kerne; Millisekunden je Aufruf, Median und Spannweite)

84 Zustände; je Messung eine frische Kopie der Welt und geleerte Bauwerks-Zwischenspeicher. Keine Aussage über die
Produktion.

| Dorfalter | Bürger (Median, Spannweite) | `townOf` kalt | Roster kalt | Roster nach der Steuer des Tages | Steuer allein |
| --- | --- | --- | --- | --- | --- |
| 30 Tage | 226 (175–276) | 63 (52–99) | 10,0 (4,9–17,9) | 0,6 (0,6–1,4) | 5,8 |
| 90 Tage | 437 (397–478) | 157 (126–185) | 13,6 (9,9–16,6) | 1,3 (1,0–2,1) | 11,9 |
| 180 Tage | 1.071 (812–1.174) | 471 (361–581) | 28,4 (20,6–37,7) | 2,4 (1,6–3,3) | 26,5 |
| 365 Tage | 2.003 (1.381–2.318) | 1.061 (809–1.347) | 52,6 (31,0–68,9) | 5,6 (3,0–11,7) | 44,1 |
| 545 Tage | 2.596 (1.735–2.943) | 1.758 (1.476–2.348) | 76,7 (47,5–107,7) | 6,6 (3,2–11,6) | 61,7 |
| 730 Tage | 3.170 (2.026–3.539) | 3.551 (2.661–4.309) | 91,5 (54,9–128,7) | 7,0 (3,6–11,9) | 70,8 |

- **Kalt gegen kalt:** Das Roster ist im Median 18-mal schneller als `townOf` (5,4- bis 57-mal), bei den größten Dörfern
  39-mal.
- **Wiederholt:** `townOf` zum selben Zeitpunkt trifft seinen Zwischenspeicher (unter 0,1 ms); eine Minute später kostet
  es im Median 288 ms (5,7 bis 3.202 ms). Das Roster hat keinen eigenen Zwischenspeicher: zum selben Zeitpunkt 3,3 ms
  (0,6 bis 10,5), eine Minute später 32,5 ms (3,6 bis 102).
- **Im Kassenabgleich** (Steuer und Roster zum selben Zeitpunkt im selben Weltstand): 0,6 bis 11,9 ms zusätzlich, weil
  die Steuer die Kacheln des Dorfs schon abgeleitet hat. Der kalte Wert des Rosters besteht überwiegend aus `townTiles`.
- Die 18 Zustände des Architekturberichts: `townOf` kalt 825 ms (63 bis 4.309), Roster kalt 43 ms (9,6 bis 129),
  nach der Steuer 4,1 ms (0,6 bis 11,7).

## Grenzen

- Das Roster kennt nur die heutige Haushaltsableitung. Abwesenheit über die Wanderer-Regel hinaus kommt mit dem
  Einwohnerbuch.
- `rosterOf` hat keinen Zwischenspeicher. `townOf` behält seinen; die Darstellung ruft weiter `townOf`.
- Gemessen ist lokal. Die Messung im Server steht im Messplan des Architekturberichts (vor der Aktivierung).
