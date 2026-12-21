# FT3-3 – Messdaten

Erzeugt mit `src/game/versorgung/kalibrierung/gaeste.test.ts` (Stand `ft3-3/ap2-tagesfunktion`, 21.12.2026), Auswertung
in `docs/ft3-3-ap2-versorgungstag.md`. Mengen in Mahlzeiten bzw. Garben (ganze Einheiten, gerundet).

| Datei | Inhalt | Lauf |
| --- | --- | --- |
| `gaeste-365-tage.csv` | 168 Läufe (14 Szenarien × 12 Startmonate), je 7 Ketten: ohne Gäste; nie / freundlich / abweisend, jeweils mit Anfangsbestand `std` (Bewohner und Waisen) und `mitG` (zusätzlich Gäste des ersten Tages) | `GAESTE_LAUF=365` |
| `gaeste-365-tage-nach-groesse.csv` | dieselben Läufe: Dorftage, Gasttage und Mahlzeiten je Größenklasse der Bewohnerzahl | `GAESTE_LAUF=365` |
| `gaeste-730-tage.csv`, `gaeste-730-tage-nach-groesse.csv` | 16 Läufe (4 Szenarien × Startmonat Januar, April, Juli, Oktober), 730 Tage | `GAESTE_LAUF=730` |
| `gaeste-stationaer-365-tage.csv` | 240 festgehaltene Zustände (4 Szenarien × 12 Monate × 5 Zielgrößen), je 4 Ketten über 365 Tage | `GAESTE_LAUF=fest` |

Aufruf: `GAESTE_LAUF=365 GAESTE_TEIL=0/2 npx vitest run src/game/versorgung/kalibrierung/gaeste.test.ts` (Teile parallel;
die Teildateien `*.teilN.csv` wurden sortiert zusammengeführt). Start jeweils am 4. des Monats 2027, Nachbarn im Abstand 40.
Die Simulation ist deterministisch; ein erneuter Lauf liefert dieselben Zeilen.
