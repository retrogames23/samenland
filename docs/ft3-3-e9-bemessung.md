# FT3-3 – Taggenaue und dorfgenaue Startausstattung mit Wachstum (reine Simulation)

Stand 24.12.2026, PR #226. Auftrag Stephan vom selben Tag, Fortsetzung von `docs/ft3-3-e9-entscheidungsvorlage.md`. **Nichts ist ausgewählt oder umgesetzt.** Der Beschluss vom 21.12. bleibt
geschlossen: E9 ist unverändert, Versorgungslücken sind bis FT4 Messbefunde ohne Folgen im Spiel. A und B sind durch diese Rechnung nicht für FT3-3 freigegeben.

## 1. Ergebnis in Kürze

1. **Mit dem heutigen Wachstum bringt eine genauere Startausstattung fast nichts.** Dorfgenau bemessen sinkt der ungedeckte Bedarf im ersten Jahr um 0,3 %, taggenau um höchstens 1,0 %. Die Zahl der
   Mangeltage bleibt bei rund 90.
2. **Auch vollkommene Voraussicht reicht nicht.** Selbst wenn das Wachstum bei der Gründung bekannt wäre, ließe sich der Mangel an 87 % der Gründungstage mit keinem am ersten Tag gebuchten Vorrat verhindern:
   Nötig wären im Median 35.000 Garben, das kleine Dorf darf aber nur 160 Tagesbedarfe lagern, der Rest verdirbt.
3. **Der Vorteil entsteht erst bei fast stehenden Dörfern:** ab etwa einem Fünfzigstel des heutigen Tempos, also rund 50 statt 2.000 Essern nach einem Jahr.
4. **A und B sind Fehler für Dörfer, die auf Gründungsgröße bleiben.** Für sie wäre eine dorfgenaue Bemessung vollständig wirksam. Solche Dörfer gibt es mit den heutigen Regeln in keiner der Simulationen, auch nicht
   ohne Käufe.
5. **C ist schon am zweiten Dorftag vorbei.** S-Kornland trägt sich an jedem geprüften Tag ab Tag 2, nicht erst ab Tag 30. Kritisch wird es nur, wenn es monatelang auf dem Stand des ersten Tages stehen bleibt oder
   die Felder dem Wachstum nicht folgen.

## 2. Methode und Annahmen

- **Umfang:** 14 Dorfkonstellationen × 365 Gründungstage × 9 Wachstumsannahmen = 45.990 Fälle, je zwei Jahre, Normaljahr, ohne Gäste und Hochwasser.
- **Verläufe:** Je Dorf zwei vollständige Simulationen über 730 Tage (Gründung 4. Januar und 4. Juli) und eine ohne Käufe. Ein Verlauf wird auf jeden Gründungstag seines Halbjahrs gelegt, nur die Jahreszeit wandert mit.
- **Kontrolle:** 28 eigene Simulationen für den 17. April und den 31. Oktober. Die Mangeltage weichen um höchstens einen Tag ab, der ungedeckte Bedarf um höchstens 6,2 %, meist unter 1 %.
- **Rechenweg:** Ein schneller Nachrechner bildet den Rechenkern nach; ein Test vergleicht beide über mehr als 5.000 Dorftage auf Hundertstel genau. Der Fall ohne Wachstum stimmt mit der früheren Gegenrechnung in allen 5.110 Fällen überein.

**Wachstumsannahmen.** Sie sind Messannahmen, **keine FT4-Regeln und kein Vorschlag**. Esser, Arbeitskräfte, Felder und Bauten verzögern sich immer gemeinsam.

| Annahme | Bedeutung |
| --- | --- |
| wie bisher | Simulation mit Käufen nach Spielweise |
| halbes Tempo, Viertel, Zehntel | Am Kalendertag n steht das Dorf auf dem Stand von Tag n/2, n/4, n/10 |
| Stillstand, dann Wachstum | 90 oder 180 Tage auf dem ersten Tag, danach wie bisher |
| 30 Tage Wachstum, 180 Tage Stillstand | danach wie bisher |
| ohne Käufe | heutige Spielregeln, aber der Spieler kauft nach dem ersten Tag nichts mehr |
| kein Wachstum | Gegenprobe |

**Verglichene Bemessungen.** „Taggenau, höchster Bedarf“ ist eine gedachte Tabelle je Gründungstag nach dem ungünstigsten der 13 selbsttragenden Dörfer. „Dorfgenau“ rechnet den Bedarf jedes Dorfs aus seinem ersten
Tag, also mit dem Wissen bei der Gründung. „Wachstum bekannt“ setzt Kenntnis der Zukunft voraus und ist im Spiel unmöglich; es zeigt nur die Obergrenze.

## 3. Heutige und erforderliche Startausstattung

Mediane über die 14 Dörfer, in Garben. „Mit Wachstum“ ist die Menge, die ein verderbfreies Lager bräuchte, um das erste Jahr zu überbrücken.

| Gründung | E9 heute | nötig ohne Wachstum | nötig ohne Käufe | nötig mit Wachstum | mit einem Vorrat am ersten Tag überhaupt vermeidbar | erster Mangel mit E9 (Tag) | Mangeltage | ungedeckt (Mahlzeiten) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Jan | 2.376 | 1.816 | 13.686 | 24.053 | 0 von 434 | 26 | 113 | 21.623 |
| Feb | 1.647 | 1.137 | 7.903 | 12.462 | 0 von 392 | 26 | 82 | 10.930 |
| Mär | 945 | 679 | 4.965 | 6.339 | 61 von 434 | 26 | 52 | 5.374 |
| Apr | 621 | 395 | 2.942 | 2.560 | 344 von 420 | 22 | 26 | 1.855 |
| Mai | 297 | 108 | 348 | 3.035 | 226 von 434 | 320 | 15 | 7.834 |
| Jun | 0 | 0 | 0 | 32.978 | 8 von 420 | 301 | 48 | 31.469 |
| Jul | 0 | 0 | 0 | 50.655 | 0 von 434 | 233 | 82 | 47.567 |
| Aug | 0 | 0 | 0 | 62.426 | 0 von 434 | 181 | 107 | 59.593 |
| Sep | 0 | 0 | 4.017 | 67.074 | 0 von 420 | 137 | 123 | 64.810 |
| Okt | 459 | 674 | 11.117 | 65.826 | 0 von 434 | 93 | 139 | 63.110 |
| Nov | 1.782 | 2.122 | 22.522 | 55.707 | 0 von 420 | 40 | 158 | 54.463 |
| Dez | 3.024 | 2.566 | 19.980 | 40.442 | 0 von 434 | 28 | 142 | 37.472 |

Die letzten fünf Spalten gelten für das heutige Wachstum. **Übernahme durch die laufende Versorgung:** Bei Gründung von Oktober bis Mitte Mai trägt die eigene Ernte ab etwa dem 1. Juni. So lange müsste jeder Startvorrat reichen: rund 230 Tage bei
Gründung Mitte Oktober, 47 bei Gründung Mitte April. Sommergründungen ernten sofort und geraten erst im folgenden Frühjahr in Mangel; für diesen zweiten Abschnitt ist eine Startausstattung nicht gedacht.

Tageswerte aller 45.990 Fälle, mit erstem und letztem Mangeltag, Menge, nötiger Ausstattung und zweitem Jahr: `docs/ft3-3/e9-bemessung-tage.csv.gz`. Nötige Tage je Dorf und Datum: `e9-bemessung-tabellen.csv`.

## 4. A, B und C je Konstellation

**Einteilung:** B ist der Fehlbetrag, den E9 schon am Monatsersten hätte. A ist, was im Lauf des Monats dazukommt, weil E9 stehen bleibt. C fragt, ob die Produktion im eingeschwungenen Zustand reicht. A, B und C gelten für das Dorf ohne
Wachstum; die letzten beiden Spalten zeigen zum Vergleich, was dasselbe Dorf mit heutigem Wachstum bräuchte.

| Dorf | A: Tage im Jahr | A: größter Fehlbetrag (Garben) | B: Tage im Jahr | B: größter Fehlbetrag | größter nötiger Vorrat ohne Wachstum | C: dauerhaftes Defizit | nötig mit Wachstum: Median | größter Wert |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R-Kornland | 99 | 1.356 (40 Tagesbedarfe, 31.10.) | 155 | 873 (26 Tagesbedarfe) | 4.112 | nein | 43.657 | 83.450 |
| R-Werkstatt | 19 | 340 (28 Tagesbedarfe, 30.11.) | 0 | 0 | 1.152 | nein | 37.694 | 73.045 |
| R-Küste | 42 | 1.258 (39 Tagesbedarfe, 30.11.) | 0 | 0 | 3.405 | nein | 35.317 | 69.382 |
| R-Fluss | 178 | 1.296 (36 Tagesbedarfe, 31.10.) | 266 | 1.330 (37 Tagesbedarfe) | 4.480 | nein | 37.490 | 67.379 |
| R-Werkstatt eng | 45 | 573 (41 Tagesbedarfe, 30.11.) | 0 | 0 | 1.511 | nein | 41.933 | 59.366 |
| R-Kornland trocken | 38 | 1.370 (38 Tagesbedarfe, 30.11.) | 0 | 0 | 3.788 | nein | 40.831 | 67.134 |
| S-Kornland | 158 | 1.056 (24 Tagesbedarfe, 31.10.) | 358 | 3.242 (74 Tagesbedarfe) | 6.039 | **ja**, jährlich rund 2.900 Garben | 25.393 | 55.178 |
| S-Werkstatt | 19 | 340 (28 Tagesbedarfe, 30.11.) | 0 | 0 | 1.152 | nein | 26.679 | 52.636 |
| S-Fluss | 45 | 1.145 (41 Tagesbedarfe, 30.11.) | 0 | 0 | 3.021 | nein | 24.913 | 53.104 |
| O-Kornland | 53 | 1.032 (43 Tagesbedarfe, 30.11.) | 0 | 0 | 2.638 | nein | 42.828 | 79.954 |
| O-Küste | 34 | 798 (36 Tagesbedarfe, 30.11.) | 0 | 0 | 2.278 | nein | 36.428 | 70.412 |
| O-Fluss | 45 | 1.145 (41 Tagesbedarfe, 30.11.) | 0 | 0 | 3.021 | nein | 37.338 | 67.157 |
| G-Werkstatt | 70 | 959 (48 Tagesbedarfe, 31.10.) | 39 | 27 (1 Tagesbedarfe) | 2.255 | nein | 39.187 | 69.764 |
| G-Kornland frei | 32 | 911 (35 Tagesbedarfe, 30.11.) | 0 | 0 | 2.662 | nein | 36.711 | 72.261 |

- **A** trifft alle 14 und ist am 31. Oktober und 30. November am größten: 24 bis 48 zusätzliche Tagesbedarfe.
- **B** betrifft R-Kornland, R-Fluss und in Spuren G-Werkstatt. Für 10 Dörfer ist E9 an jedem Monatsersten ausreichend.
- **C** betrifft nur S-Kornland. Seine Werte unter A und B decken **nur das erste Jahr**. Im zweiten Jahr fehlt dieselbe Menge wieder, an allen 365 Gründungstagen. **Ein größerer Startvorrat verschiebt diesen Mangel, er behebt ihn nicht.**

## 5. Wirkung unterschiedlicher Wachstumsgeschwindigkeiten

Mangeltage / ungedeckte Mahlzeiten je Dorf im ersten Jahr, Mittel über alle Gründungstage und Dörfer.

| Wachstum | E9 heute | taggenau, Median | taggenau, höchster Bedarf | dorfgenau | Wachstum bekannt | mit keinem Startvorrat vermeidbar | Mangeltage im 2. Jahr mit E9 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| wie bisher | 90,5 / 33.983 | 91,8 / 34.049 | 89,6 / 33.638 | 91,2 / 33.870 | 78,2 / 31.076 | 87 % | 2,3 |
| halbes Tempo | 83,6 / 16.535 | 85,6 / 16.587 | 82,0 / 16.203 | 84,6 / 16.419 | 66,2 / 13.769 | 85 % | 3,8 |
| Viertel | 65,1 / 5.986 | 67,5 / 6.016 | 62,8 / 5.707 | 66,4 / 5.921 | 45,8 / 4.440 | 57 % | 1,4 |
| Zehntel | 51,0 / 1.809 | 53,9 / 1.836 | 46,9 / 1.626 | 51,8 / 1.739 | 29,0 / 965 | 44 % | 0,4 |
| 90 Tage Stillstand, dann wie bisher | 82,3 / 27.403 | 84,2 / 27.459 | 79,2 / 27.152 | 80,5 / 27.302 | 73,0 / 25.917 | 78 % | 12,0 |
| 180 Tage Stillstand, dann wie bisher | 67,8 / 16.923 | 66,3 / 16.952 | 58,5 / 16.739 | 57,1 / 16.823 | 53,4 / 16.198 | 69 % | 32,5 |
| 30 Tage Wachstum, 180 Tage Stillstand | 65,6 / 9.036 | 67,0 / 9.104 | 63,9 / 8.786 | 66,0 / 8.975 | 50,0 / 6.973 | 70 % | 29,1 |
| ohne Käufe nach dem ersten Tag | 59,2 / 5.743 | 60,2 / 5.771 | 57,3 / 5.508 | 59,3 / 5.705 | 44,3 / 4.526 | 52 % | 0,0 |
| kein Wachstum | 19,4 / 127 | 17,3 / 119 | 9,5 / 56 | 0,0 / 0 | 0,0 / 0 | 0 % | 13,5 |

- **Verzögerung verschiebt den Mangel:** Nach 180 Tagen Stillstand fallen im zweiten Jahr im Mittel 32 Mangeltage an, weil das Wachstum dann erst beginnt. Der Startvorrat ist bis dahin verbraucht oder verdorben.
- **Eine Tabelle nach dem Median ist schlechter als E9**, weil in E9 bereits 20 % Reserve stecken.
- **Ohne Käufe** wächst das Dorf nach heutigen Regeln trotzdem und braucht im Herbst und Winter ein Vielfaches von E9.

**Späte Gründungen** (27. bis 31. Oktober, 17. bis 30. November), dieselben Kennzahlen:

| Wachstum | E9 heute | taggenau, höchster Bedarf | dorfgenau |
| --- | --- | --- | --- |
| wie bisher | 159,0 / 53.809 | 152,8 / 52.392 | 154,7 / 52.846 |
| halbes Tempo | 154,4 / 26.251 | 144,8 / 24.980 | 147,8 / 25.408 |
| Zehntel | 131,8 / 3.710 | 112,8 / 2.957 | 119,1 / 3.198 |
| ohne Käufe nach dem ersten Tag | 153,0 / 18.035 | 143,8 / 17.015 | 146,4 / 17.352 |
| 180 Tage Stillstand, dann wie bisher | 83,8 / 787 | 3,5 / 128 | 7,5 / 280 |
| kein Wachstum | 91,2 / 511 | 8,1 / 28 | 0,0 / 0 |

Auch dort, wo A am größten ist, verschwindet der Vorteil mit dem Wachstum. Nur bei langem Stillstand hilft die genauere Bemessung im ersten Jahr deutlich.

### Ab welchem Tempo lohnt sich Genauigkeit?

Um wie viel sinkt der ungedeckte Bedarf im ersten Jahr gegenüber E9?

| Tempo (1 = heute) | Esser nach einem Jahr (Median) | ungedeckt mit E9 (Mahlzeiten) | taggenau, höchster Bedarf | dorfgenau | Wachstum bekannt |
| --- | --- | --- | --- | --- | --- |
| 1,00 | 2.048 | 33.983 | 1 % | 0 % | 9 % |
| 0,50 | 1.104 | 16.535 | 2 % | 1 % | 17 % |
| 0,25 | 439 | 5.986 | 5 % | 1 % | 26 % |
| 0,10 | 244 | 1.809 | 10 % | 4 % | 47 % |
| 0,050 | 108 | 600 | 28 % | 9 % | 60 % |
| 0,030 | 59 | 276 | 43 % | 19 % | 62 % |
| 0,020 | 51 | 126 | 58 % | 32 % | 72 % |
| 0,010 | 26 | 82 | 63 % | 73 % | 82 % |
| 0,005 | 17 | 101 | 63 % | 100 % | 100 % |
| 0,00 | 14 | 127 | 56 % | 100 % | 100 % |

Bis zu einem Zehntel des heutigen Tempos bringt keine im Spiel mögliche Bemessung mehr als rund 10 %. Mehr als die Hälfte erreicht die taggenaue erst bei etwa 0,02, die dorfgenaue bei 0,01.

## 6. Sparsames Kornland-Dorf (S-Kornland)

**Berichtigung:** Bisher hieß es, das Dorf trage sich „spätestens ab Tag 30“. Tag 30 war nur der erste geprüfte Tag. Jetzt sind die ersten 60 Tage einzeln und danach jeder 30. geprüft: **Nur der erste Tag trägt sich nicht** (22 Esser, 6 Felder). Am zweiten Tag sind es
24 Esser und 14 Felder, und das reicht. Das gilt auch ohne Käufe. Die übrigen 13 Dörfer tragen sich an jedem geprüften Tag.

**Tempo** (Gründungstage von 365, Mittel über alle Gründungstage, E9 heute)

| Annahme | mit Mangel im 1. Jahr | Mangeltage | ungedeckt | mit Mangel im 2. Jahr | Mangeltage im 2. Jahr |
| --- | --- | --- | --- | --- | --- |
| Tempo 1 | 351 | 81,8 | 24.993 | 9 | 0,1 |
| Tempo 0,75 | 349 | 79,3 | 19.618 | 7 | 0,1 |
| Tempo 0,5 | 352 | 72,2 | 13.063 | 19 | 0,3 |
| Tempo 0,25 | 333 | 58,2 | 5.901 | 0 | 0,0 |
| Tempo 0,1 | 337 | 66,8 | 3.264 | 34 | 1,4 |
| Tempo 0,05 | 286 | 41,1 | 754 | 46 | 0,7 |
| Tempo 0,03 | 270 | 40,4 | 535 | 0 | 0,0 |
| Tempo 0,02 | 279 | 43,0 | 420 | 0 | 0,0 |
| Tempo 0,01 | 302 | 63,2 | 517 | 0 | 0,0 |
| Tempo 0,005 | 352 | 107,3 | 816 | 64 | 4,1 |
| Tempo 0 | 358 | 151,9 | 1.081 | 365 | 189,1 |
| Stillstand ab Tag 1 (Tage) 30 | 355 | 88,2 | 24.690 | 40 | 1,1 |
| Stillstand ab Tag 1 (Tage) 60 | 359 | 93,7 | 23.806 | 70 | 3,3 |
| Stillstand ab Tag 1 (Tage) 90 | 356 | 99,1 | 22.440 | 100 | 6,7 |
| Stillstand ab Tag 1 (Tage) 120 | 349 | 106,6 | 20.630 | 130 | 11,4 |
| Stillstand ab Tag 1 (Tage) 180 | 355 | 122,1 | 15.966 | 186 | 24,7 |
| Stillstand ab Tag 1 (Tage) 270 | 364 | 139,4 | 6.667 | 276 | 52,6 |
| Stillstand ab Tag 1 (Tage) 365 | 358 | 151,9 | 1.081 | 365 | 89,0 |

- **Kritisch ist das Defizit nur beim Stillstand auf Tag 1.** Schon bei einem Hundertstel des Tempos (zweiter Dorfstand nach 100 Tagen) gibt es im zweiten Jahr keinen Mangel mehr. Bei 0,005 (200 Tage) kehrt er an 64 Gründungstagen
  wieder, bei völligem Stillstand an allen.
- Die Fälle im zweiten Jahr bei 0,05 bis 1 stammen aus dem Wachstum, nicht aus C: Das Dorf trägt sich auf jedem dieser Stände.
- Der Mangel im zweiten Jahr nach langem Stillstand kommt nicht aus C, sondern aus dem dann einsetzenden Wachstum.

**Bevölkerung gegen Felder.** Was geschieht, wenn die Felder stehen bleiben und die Esser weiter wachsen wie simuliert? Ohne Bäcker, Fischer und Jäger gerechnet:

| Felder bleiben auf dem Stand von Tag | Felder | Esser an diesem Tag | höchstens tragbare Esser | überschritten |
| --- | --- | --- | --- | --- |
| 1 | 6 | 22 | 18 | schon am ersten Tag |
| 2 | 14 | 24 | 42 | Tag 7 |
| 3 | 20 | 29 | 60 | Tag 10 |
| 5 | 30 | 38 | 90 | Tag 18 |
| 10 | 62 | 62 | 186 | Tag 24 |
| 20 | 137 | 122 | 411 | Tag 62 |
| 30 | 188 | 220 | 564 | Tag 94 |
| 60 | 398 | 407 | 1.195 | Tag 288 |
| 90 | 607 | 469 | 1.823 | Tag 590 |
| 180 | 1.075 | 849 | 3.230 | nicht in 730 Tagen |
| 365 | 1.343 | 1.418 | 4.035 | nicht in 730 Tagen |

**Die kritische Größe ist das Verhältnis, nicht das Tempo:** rund 3 Esser je Feld ohne Bäcker. Wächst die Bevölkerung darüber hinaus, reicht die Produktion dauerhaft nicht, unabhängig vom Startvorrat. Hinken die Felder nur um einige Tage bis 45 Tage nach,
bleibt das Dorf auf Dauer tragfähig, der Mangel des ersten Jahres wächst aber von 82 auf bis zu 126 Tage.

## 7. Dorfgenau: Welche Unterschiede zählen?

| Dorf | Esser | Arbeitskräfte | Felder | Bauern je Esser | nötige Tage, Jahresmittel | mit Wachstum: Mangeltage / ungedeckt | ohne Käufe: Mangeltage / ungedeckt |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-Kornland | 17 | 11 | 6 | 0,35 | 41,5 | 92 / 41.158 | 60 / 6.081 |
| R-Werkstatt | 6 | 6 | 9 | 0,50 | 23,4 | 95 / 36.913 | 67 / 6.311 |
| R-Küste | 16 | 11 | 9 | 0,44 | 29,6 | 87 / 34.153 | 60 / 6.022 |
| R-Fluss | 18 | 14 | 6 | 0,33 | 47,1 | 88 / 34.514 | 58 / 6.053 |
| R-Werkstatt eng | 7 | 6 | 9 | 0,43 | 30,7 | 98 / 35.105 | 65 / 6.704 |
| R-Kornland trocken | 18 | 12 | 9 | 0,44 | 28,9 | 91 / 35.645 | 59 / 6.165 |
| S-Kornland | 22 | 12 | 6 | 0,27 | 83,4 | 82 / 24.993 | 45 / 2.114 |
| S-Werkstatt | 6 | 6 | 13 | 0,50 | 23,4 | 91 / 26.194 | 55 / 2.561 |
| S-Fluss | 14 | 11 | 8 | 0,43 | 30,6 | 84 / 24.332 | 50 / 2.564 |
| O-Kornland | 12 | 9 | 8 | 0,42 | 32,1 | 94 / 40.364 | 66 / 8.744 |
| O-Küste | 11 | 8 | 12 | 0,45 | 27,8 | 90 / 35.354 | 66 / 9.477 |
| O-Fluss | 14 | 11 | 7 | 0,43 | 30,6 | 88 / 34.846 | 63 / 8.939 |
| G-Werkstatt | 10 | 8 | 9 | 0,40 | 34,2 | 95 / 36.589 | 58 / 4.177 |
| G-Kornland frei | 13 | 12 | 8 | 0,46 | 27,1 | 90 / 35.599 | 57 / 4.495 |

**Wichtig:**

- **Das Datum.** Ohne Wachstum erklärt es bei den 13 selbsttragenden Dörfern 94 % der Unterschiede im nötigen Vorrat, das einzelne Dorf 3 %. Mit S-Kornland sind es 80 % und 16 %.
- **Bauern je Esser am ersten Tag.** Je weniger, desto mehr Vorrat. Unter etwa 0,4 reicht E9 oft nicht, unter 0,33 trägt sich das Dorf nicht. Begrenzend sind die Felder.
- **Das Wachstum.** Es überdeckt alles andere: Der Bedarf mit Wachstum liegt im Median beim 74-Fachen von E9.

**Unwichtig oder nur scheinbar wichtig:**

- **Standort an sich.** Fluss und Kornland unterscheiden sich untereinander stärker als voneinander. Entscheidend ist die Feldzahl am ersten Tag.
- **Dorfgröße am ersten Tag.** E9 wächst schon mit den Essern; in Tagen gerechnet spielt sie keine Rolle.
- **Fischer, Jäger, Bäcker.** Am ersten Tag hat kein Dorf welche.
- **Spielweise.** Sparsame Dörfer wachsen langsamer und haben etwa ein Viertel bis ein Drittel weniger ungedeckten Bedarf, aber ähnlich viele Mangeltage (82 bis 91 gegen 87 bis 98). Keine Spielweise entkommt dem Mangel.

**Einheitlich, monatlich oder dorfgenau?** Für ein stehendes Dorf ist dorfgenau klar am besten: kein Mangel im ersten Jahr, bei 13 % mehr Vorrat als heute. Für ein wachsendes Dorf ist der Unterschied zwischen allen Bemessungen kleiner als die Unsicherheit über das Wachstum.

## 8. Bewertung

| Frage | Taggenau | Dorfgenau |
| --- | --- | --- |
| Vorteil mit heutigem Wachstum | nein (höchstens 1,0 %) | nein (0,3 %) |
| Vorteil ohne Käufe | gering (4,1 %) | sehr gering (0,7 %) |
| Vorteil bei fast stehenden Dörfern | ja, für A; B bei passender Höhe | ja, A und B vollständig bei Stillstand |
| Löst C | nein | nein, verschiebt um ein Jahr |
| Belastbar | nur unter einer Annahme, die heute nicht eintritt | ebenso |

**Klare Aussage:** Als Mittel gegen den tatsächlichen Mangel neuer Dörfer hat weder die taggenaue noch die dorfgenaue Bemessung einen belastbaren Vorteil. Sie beheben den Formfehler der Monatstabelle, der nur im stehenden Dorf sichtbar wird.

### Wann eine andere Startausstattung keine sinnvolle Lösung ist

1. **Bei heutigem Wachstum:** Der Bedarf übersteigt das Lager um ein Vielfaches.
2. **Bei dauerhaftem Produktionsdefizit (C):** Der Mangel kehrt nach dem Verbrauch zurück.
3. **Bei Gründungen von Juni bis September mit Wachstum:** Der Mangel entsteht erst im nächsten Frühjahr, ein Startvorrat ist dann längst verbraucht oder verdorben.
4. **Bei verzögertem Wachstum:** Der Mangel folgt dem Wachstum, nicht der Gründung.
5. **Wenn Felder dem Wachstum nicht folgen:** Dann fehlt Produktion.

Sinnvoll wäre sie nur für ein Dorf, das klein bleibt, sich selbst trägt und vor der ersten Ernte gegründet wird.

## 9. Fehlende Nachweise vor einer Produktentscheidung

| Nr. | Nachweis | Warum |
| --- | --- | --- |
| 1 | Verhalten der FT4-Kopplung, sobald ihre Regeln beschlossen sind | Nur dann ist bekannt, wie klein Dörfer bleiben. Davon hängt der ganze Nutzen einer genaueren Bemessung ab |
| 2 | Kopplung am ersten Tag: Kann ein Dorf wie S-Kornland auf dem Startstand hängen bleiben? | Einziger Weg, auf dem C wirklich entsteht |
| 3 | Getrenntes Wachstum von Essern und Feldern | Hier laufen beide gemeinsam; FT4 könnte sie trennen |
| 4 | Mehr Standorte und Dorfkennungen mit Wachstum | 14 ausgewählte Konstellationen sind nicht repräsentativ |
| 5 | Missjahre, Gäste und Hochwasser | hier nicht gerechnet |
| 6 | Wirkliche Gründungen, sobald ein freigegebener Export vorliegt | Wie viele Dörfer bleiben tatsächlich klein oder werden verlassen? |

## 10. Empfehlung: Welche Wege lohnen sich noch?

Das ist eine Einschätzung, keine Auswahl. Die Entscheidung liegt bei Stephan.

**Weiterverfolgen**

1. **Wachstum an Versorgung koppeln (FT4, E1).** Der einzige untersuchte Ansatzpunkt an der Hauptursache.
2. **Als Teil davon: Felder müssen vor oder mit den Essern wachsen.** Das verhindert C und den Stillstand auf dem ersten Tag. Eine Prüfung „höchstens rund 3 Esser je Feld“ wäre ein guter Messwert dafür; ob daraus eine Regel wird, ist offen.

**Zurückstellen, erst nach FT4 neu prüfen**

3. **Taggenaue oder dorfgenaue Startausstattung.** Sie lohnt nur, wenn die Kopplung Dörfer lange klein hält. Dann wäre eine taggenaue Tabelle mit ausreichender Höhe die einfachere und eine Bemessung nach Bauern je Esser die genauere Fassung.

**Nicht weiterverfolgen**

4. Pauschal größerer Startvorrat, Tabelle nach dem Median und größeres Startlager allein: kein messbarer Nutzen oder schlechter als heute.
5. Startvorrat als Mittel gegen C.

**Folge für jetzt:** Aus dieser Simulation ergibt sich kein Grund, den Beschluss vom 21.12. zu öffnen. Die 36 von 168 E9-relevanten Fällen (Gründung am 4. des Monats im Jahr 2027), die späten Gründungstage und die offene formale E9-Abnahme bleiben davon unberührt.

## 11. Daten und Wiederholung

`docs/ft3-3/`: `e9-bemessung-verlaeufe.csv.gz` (Dorfverläufe), `-tage.csv.gz` (alle Fälle), `-vergleich.csv`, `-tabellen.csv`, `-schwelle.csv`, `-kornland.csv`, `-kornland-felder.csv`, `-kontrolle.csv`. `-haltepunkte.csv` liegt nicht im Repository; der Lauf erzeugt sie neu.
Die Bemessungsuntersuchung ist Bestandteil von PR #226, aber ein eigenes Thema neben der E9-Bestandsprüfung: reine Entscheidungsvorlage, nichts ausgewählt. Eine Fortsetzung gehört in einen eigenen PR.
Verläufe: `E9_LAUF=verlauf` in `e9-neugruendung.test.ts`; alles Weitere: `src/game/versorgung/kalibrierung/e9-bemessung-lauf.ts`; Prüfung in `e9-bemessung.test.ts`.
