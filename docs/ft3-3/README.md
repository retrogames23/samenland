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

## E9-Anfangsvorrat für Neugründungen (`docs/ft3-3-e9-neugruendungen.md`)

Entscheidung Stephan 21.12.2026: E9 bleibt (A); die Daten zum geschützten Vorrat sind ein verworfenes Modell und dienen nur dem
Vergleich.

Erzeugt mit `src/game/versorgung/kalibrierung/e9-neugruendung.test.ts`; Garben und Mahlzeiten in ganzen Einheiten.

| Datei | Inhalt | Lauf |
| --- | --- | --- |
| `e9-365-tage.csv` | 168 Neugründungen × 72 Ketten: Bemessung (A, B, C, B*, C*, C365) × Ausgabe (direkt, geschuetzt) × Gäste (ohne, mit) × Ertrag (normal, miss0.8, miss0.5) | `E9_LAUF=365` |
| `e9-730-tage.csv` | 24 Neugründungen (2 Szenarien × 12 Monate), 730 Tage, dieselben Ketten | `E9_LAUF=730` |
| `e9-bestand.csv` | dieselben 24 Dörfer als Bestandsdorf: Aktivierung nach 365 Tagen, Bemessung A, B, C, C*, ausgewertet bis Tag 730 | `E9_LAUF=730` |
| `e9-ursache-365.csv` | 168 Neugründungen, Bemessung A: Mangel aus `e9-365-tage.csv` gegen dasselbe Dorf ohne Wachstum, mit Ursache, Einordnung, Erzeugung und zweitem Jahr (24.12.2026; Mengen ohne Wachstum ungerundet) | `E9_LAUF=ursache` |
| `e9-ohne-wachstum-mangelzeiten.csv` | jede zusammenhängende Mangelzeit der 36 E9-relevanten Fälle: Datum, Menge, gegessene Waren, Restvorrat | `E9_LAUF=ursache` |
| `e9-ohne-wachstum-gruendungstage.csv` | Gegenprobe: dieselben Dörfer ohne Wachstum, gegründet an jedem Tag des Jahres | `E9_LAUF=ursache` |
| `e9-entscheidung-gruendungstage.csv` | Entscheidungsvorlage: 14 Dörfer ohne Wachstum × 365 Gründungstage, drei Jahre, Art des Mangels, nötiger Startvorrat | `E9_LAUF=entscheidung` |
| `e9-entscheidung-doerfer.csv` | Produktion gegen Bedarf je Dorf, tragbare Esser, nötige Felder; `proben_*`: Zahl der Gründungstage mit Mangel unter sechs Proben | `E9_LAUF=entscheidung` |
| `e9-entscheidung-hebel.csv` | einzelne Eingriffe am stehenden Dorf über alle Gründungstage (Messung, keine Regel) | `E9_LAUF=varianten` |
| `e9-entscheidung-startzustand.csv` | erster Dorftag für 100 Dorfkennungen je Standort, ohne und mit Käufen am ersten Tag | `E9_LAUF=startzustand` |
| `e9-entscheidung-wachstum.csv` | 14 Dörfer mit Wachstum, Gründung 4. Januar und 31. Oktober, 730 Tage: Stand, Selbstversorgung, Mangel | `E9_LAUF=wachstum` |
| `e9-prognose-365.csv`, `e9-prognose-730.csv` | Esser tatsächlich und prognostiziert an ausgewählten Tagen | beide |
| `e9-verlaeufe.csv` | Tageswerte von drei Dörfern (Regelmäßig/Bauernmark/Kornland, Gründung Januar, Juli, Oktober) | `E9_LAUF=365` |

Teile laufen parallel mit `E9_TEIL=0/2` und `1/2`; die Teildateien wurden sortiert zusammengeführt (doppelte Zeilen der
Verläufe aus dem 730-Tage-Lauf entfernt).

