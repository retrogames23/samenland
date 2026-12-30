# FT3-3 – Entscheidungsvorlage: E9-relevante Versorgungslücken bei Neugründungen

Stand 24.12.2026, PR #226. **Reine Vorlage: Nichts ist ausgewählt oder umgesetzt.** E9, Parameter, Spielmechanik, FT4 und Datenbank sind unverändert.
Grundlage: `docs/ft3-3-e9-neugruendungen.md` (Kriterium und die 36 von 168 Fällen bei Gründung am 4. des Monats im Jahr 2027).
„Die 36 Fälle“ meint hier immer diesen Messlauf, kein allgemeines Ergebnis.

**Nachtrag 30.12.2026:** Die Vorlage ist erledigt. Stephan hat mit der Schonfrist entschieden ([Bericht](ft4-e1-schonfrist.md)) und E9 am 29.12.2026 formal abgenommen ([Umfang](ft3-3-e9-bestandspruefung.md)). Der Text unten bleibt auf dem Stand vom 24.12.

**Status 24.12.2026:** Alle Lücken gelten vorerst als Messbefunde ohne Folgen im Spiel. Das ist keine Abnahme. **E9 ist zu diesem Zeitpunkt nicht formal abgenommen** (Abschnitt 7).

**Fortsetzung:** Simulation 1 aus Abschnitt 6 (taggenaue und dorfgenaue Bemessung mit Wachstum) ist durchgeführt: `docs/ft3-3-e9-bemessung.md`. Ergebnis: mit heutigem Wachstum kein belastbarer Vorteil.

## 1. Ergebnis in Kürze

Es sind **drei verschiedene Probleme**, die verschiedene Lösungen brauchen:

| Problem | Wen trifft es | Kehrt es wieder? | Kern |
| --- | --- | --- | --- |
| **A. Monatssprung der E9-Tabelle** | alle 14 Konstellationen, Gründung spät im Oktober und November | nein | E9 gilt für den ganzen Monat gleich, der Bedarf steigt bis zum 1. Dezember aber täglich |
| **B. Knappe Selbstversorgung am Start** | R-Kornland, R-Fluss, in Randtagen G-Werkstatt | nein (R-Fluss im 2. Jahr noch bis zu 3 Tage) | Die eigene Ernte deckt den Jahresbedarf nur knapp oder die E9-Menge reicht nicht bis zum 1. Juni |
| **C. Dauerhaftes Produktionsdefizit** | S-Kornland | **ja, jedes Jahr** | 6 Felder ernähren 18 Esser, das Dorf hat 22 |

- **Ein größerer Startvorrat löst A und B, aber nicht C.** Er verschiebt C um ein Jahr.
- **Mehr Produktion löst C, aber nicht A.** Selbst mit vier zusätzlichen Äckern bleiben alle 266 späten Fälle.
- **C zeigt sich nur ohne Wachstum.** In der Simulation mit Wachstum trägt sich S-Kornland schon ab Tag 2 selbst (berichtigt, siehe unten). Gefährlich wird C, wenn ein Dorf klein bleibt, etwa durch die FT4-Kopplung (Abschnitt 2.5).
- **„Sparsam“ ist nicht die Ursache von C.** Die Zahl der Esser und Felder am ersten Tag folgt aus Standort und Dorfkennung, nicht aus der Spielweise (Abschnitt 2.4).

## 2. Ursachenanalyse

**Methode:** Gegenrechnung ohne Wachstum, Normaljahr, ohne Gäste. Neu: jeder der 365 Gründungstage für alle 14 Konstellationen (5.110 Rechnungen), je drei Jahre.
Der erste Dorftag stammt je Monat aus dem Simulationslauf; innerhalb des Monats ändert sich nur das Datum.
Kürzel: R regelmäßig, S sparsam, O Optimierer, G Gelegenheit. Mengen in Garben oder Mahlzeiten; eine Mahlzeit entspricht als Brei 2 Garben.

### 2.1 Produktion gegen Bedarf, alle 14 Konstellationen

| Dorf | Esser | Felder | Esser je Feld | Ernte im Jahr (Garben) | Bedarf im Jahr (Garben) | Deckung | trägt sich dauerhaft | Fälle von 36 | Gründungstage mit Mangel (von 365) | Zeiträume |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R-Kornland | 17 | 6 | 2,83 | 13.162 | 12.410 | 106,1 % | ja | 9 | 165 | 1.1.–8.1., 1.2.–8.2., 1.3.–16.3., 1.4.–11.4., 1.5.–6.5., 1.6., 22.8.–14.12. |
| R-Werkstatt | 6 | 9 | 0,67 | 6.581 | 4.380 | 150,2 % | ja | 0 | 19 | 27.10.–31.10., 17.11.–30.11. |
| R-Küste | 16 | 9 | 1,78 | 15.355 | 11.680 | 131,5 % | ja | 0 | 42 | 13.10.–31.10., 8.11.–30.11. |
| R-Fluss | 18 | 6 | 3,00 | 13.162 | 13.140 | 100,2 % | ja | 12 | 266 | 1.1.–12.1., 1.2.–11.2., 1.3.–21.3., 1.4.–14.4., 1.5.–8.5., 1.6.–17.12. |
| R-Werkstatt eng | 7 | 9 | 0,78 | 6.581 | 5.110 | 128,8 % | ja | 0 | 45 | 11.10.–31.10., 7.11.–30.11. |
| R-Kornland trocken | 18 | 9 | 2,00 | 17.549 | 13.140 | 133,6 % | ja | 0 | 38 | 15.10.–31.10., 10.11.–30.11. |
| S-Kornland | 22 | 6 | 3,67 | 13.162 | 16.060 | 82,0 % | **nein** | 12 | 358 | 1.1.–25.1., 1.2.–30.12. |
| S-Werkstatt | 6 | 13 | 0,46 | 6.581 | 4.380 | 150,2 % | ja | 0 | 19 | 27.10.–31.10., 17.11.–30.11. |
| S-Fluss | 14 | 8 | 1,75 | 13.162 | 10.220 | 128,8 % | ja | 0 | 45 | 11.10.–31.10., 7.11.–30.11. |
| O-Kornland | 12 | 8 | 1,50 | 10.968 | 8.760 | 125,2 % | ja | 0 | 53 | 28.9.–30.9., 8.10.–31.10., 5.11.–30.11. |
| O-Küste | 11 | 12 | 0,92 | 10.968 | 8.030 | 136,6 % | ja | 0 | 34 | 18.10.–31.10., 11.11.–30.11. |
| O-Fluss | 14 | 7 | 2,00 | 13.162 | 10.220 | 128,8 % | ja | 0 | 45 | 11.10.–31.10., 7.11.–30.11. |
| G-Werkstatt | 10 | 9 | 1,11 | 8.774 | 7.300 | 120,2 % | ja | 3 | 78 | 1.3.–3.3., 1.4., 1.5., 22.9.–30.9., 2.10.–4.12. |
| G-Kornland frei | 13 | 8 | 1,63 | 13.162 | 9.490 | 138,7 % | ja | 0 | 32 | 19.10.–31.10., 12.11.–30.11. |

- Betroffen sind **1.239 von 5.110** Gründungstagen: 881 mit einmaligem Startmangel, 358 mit dauerhaftem Defizit (S-Kornland; an sieben Tagen Ende Januar und am Jahresende bleibt dort nur das
  erste Jahr ohne Mangel).
- **Schwelle:** Ein Feld ernährt am ersten Dorftag, also ohne Bäcker, rund 3 Esser. Bis 3,00 trägt sich jeder gerechnete Startzustand (hier und in 2.4), ab 3,14 keiner.
- Die Deckung muss etwas über 100 % liegen, weil Ernte und Verbrauch zeitlich auseinanderfallen. R-Fluss liegt mit 100,2 % genau an der Kante.

### 2.2 Einmaliger Startmangel oder dauerhaftes Defizit: die vier Konstellationen der 36 Fälle

| Dorf | Fälle | je Fall im 1. Jahr (Gründung am 4.) | schlimmster Gründungstag, 1. Jahr | 2. Jahr | 3. Jahr |
| --- | --- | --- | --- | --- | --- |
| R-Kornland | 9 | 6–66 Tage, 21,5–503,9 Mahlzeiten | 119 Tage, 1.114 Mahlzeiten | keiner | keiner |
| R-Fluss | 12 | 3–85 Tage, 5,9–729,6 Mahlzeiten | 125 Tage, 1.313 Mahlzeiten | 0–3 Tage, bis 5 Mahlzeiten | keiner |
| S-Kornland | 12 | 114–200 Tage, 393,3–1.673,6 Mahlzeiten | 224 Tage, 2.149 Mahlzeiten | 184–190 Tage, bis 1.469 Mahlzeiten | 189 Tage, bis 1.449 Mahlzeiten |
| G-Werkstatt | 3 | 4–17 Tage, 4,4–55,0 Mahlzeiten | 106 Tage, 479 Mahlzeiten | keiner | keiner |

- **S-Kornland:** Dem Dorf fehlen jedes Jahr rund 2.900 Garben (18 % des Bedarfs). Nach dem Verbrauch des Startvorrats hungert es jährlich vom 18. Februar bis zum 25. August.
  Seine 12 Arbeitskräfte sind nicht der Engpass, die 6 Felder sind es. Tragfähig wären 18 Esser oder 8 Felder.
- **R-Kornland und R-Fluss:** Die Ernte reicht für ein Jahr, aber der Startvorrat endet bei vielen Gründungstagen kurz vor dem 1. Juni. Danach trägt sich das Dorf.
- **G-Werkstatt:** 120 % Deckung. Der Mangel ist ein reines Terminproblem im Herbst.

Alle 36 Fälle stehen einzeln mit Datum, Menge und Dauer in `docs/ft3-3-e9-neugruendungen.md`.

### 2.3 Späte Gründungstage, tägliche Auflösung

Mangeltage / ungedeckte Mahlzeiten im ersten Jahr. **An jedem dieser 19 Tage sind alle 14 Konstellationen betroffen.**

**27. bis 31. Oktober** (E9: 17 Tage)

| Dorf | 27.10. | 28.10. | 29.10. | 30.10. | 31.10. |
| --- | --- | --- | --- | --- | --- |
| R-Kornland | 113 / 1.024 | 115 / 1.046 | 116 / 1.069 | 118 / 1.091 | 119 / 1.114 |
| R-Werkstatt | 9 / 11 | 18 / 25 | 27 / 38 | 36 / 52 | 46 / 66 |
| R-Küste | 80 / 424 | 85 / 454 | 90 / 484 | 93 / 514 | 96 / 545 |
| R-Fluss | 120 / 1.226 | 121 / 1.248 | 123 / 1.270 | 124 / 1.291 | 125 / 1.313 |
| R-Werkstatt eng | 87 / 210 | 91 / 223 | 93 / 236 | 96 / 248 | 98 / 261 |
| R-Kornland trocken | 74 / 427 | 80 / 462 | 86 / 497 | 90 / 532 | 93 / 566 |
| S-Kornland | 220 / 2.078 | 221 / 2.096 | 222 / 2.114 | 223 / 2.131 | 224 / 2.149 |
| S-Werkstatt | 9 / 11 | 18 / 25 | 27 / 38 | 36 / 52 | 46 / 66 |
| S-Fluss | 87 / 420 | 91 / 446 | 93 / 472 | 96 / 497 | 98 / 523 |
| O-Kornland | 93 / 417 | 95 / 438 | 97 / 459 | 99 / 480 | 101 / 501 |
| O-Küste | 64 / 217 | 70 / 239 | 77 / 261 | 83 / 283 | 88 / 305 |
| O-Fluss | 87 / 420 | 91 / 446 | 93 / 472 | 96 / 497 | 98 / 523 |
| G-Werkstatt | 99 / 414 | 101 / 430 | 103 / 447 | 105 / 463 | 106 / 479 |
| G-Kornland frei | 57 / 221 | 64 / 247 | 71 / 274 | 77 / 300 | 84 / 327 |

**17. bis 30. November** (E9: 66 Tage)

| Dorf | 17.11. | 18.11. | 19.11. | 20.11. | 21.11. | 22.11. | 23.11. | 24.11. | 25.11. | 26.11. | 27.11. | 28.11. | 29.11. | 30.11. |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R-Kornland | 87 / 665 | 89 / 688 | 92 / 710 | 94 / 733 | 96 / 756 | 97 / 778 | 99 / 801 | 100 / 823 | 102 / 846 | 103 / 867 | 104 / 887 | 106 / 903 | 106 / 917 | 107 / 926 |
| R-Werkstatt | 6 / 7 | 15 / 20 | 24 / 34 | 34 / 48 | 43 / 62 | 52 / 76 | 61 / 89 | 70 / 103 | 80 / 117 | 87 / 130 | 91 / 142 | 94 / 153 | 96 / 162 | 97 / 170 |
| R-Küste | 53 / 274 | 58 / 304 | 64 / 334 | 69 / 365 | 75 / 395 | 80 / 425 | 86 / 455 | 90 / 485 | 93 / 515 | 95 / 544 | 97 / 571 | 99 / 594 | 101 / 613 | 102 / 629 |
| R-Fluss | 92 / 798 | 94 / 820 | 96 / 841 | 97 / 863 | 99 / 884 | 100 / 906 | 101 / 928 | 103 / 949 | 104 / 971 | 105 / 991 | 107 / 1.009 | 108 / 1.025 | 108 / 1.038 | 109 / 1.046 |
| R-Werkstatt eng | 57 / 136 | 62 / 149 | 67 / 162 | 72 / 174 | 78 / 187 | 83 / 200 | 88 / 213 | 91 / 226 | 94 / 238 | 96 / 250 | 98 / 262 | 100 / 271 | 101 / 280 | 102 / 286 |
| R-Kornland trocken | 49 / 276 | 55 / 311 | 60 / 346 | 66 / 380 | 72 / 415 | 78 / 450 | 84 / 485 | 89 / 520 | 92 / 554 | 95 / 587 | 97 / 618 | 99 / 645 | 100 / 667 | 101 / 685 |
| S-Kornland | 185 / 1.370 | 186 / 1.388 | 187 / 1.405 | 188 / 1.423 | 189 / 1.440 | 190 / 1.458 | 191 / 1.476 | 192 / 1.493 | 192 / 1.511 | 193 / 1.527 | 194 / 1.542 | 194 / 1.553 | 195 / 1.562 | 195 / 1.566 |
| S-Werkstatt | 6 / 7 | 15 / 20 | 24 / 34 | 34 / 48 | 43 / 62 | 52 / 76 | 61 / 89 | 70 / 103 | 80 / 117 | 87 / 130 | 91 / 142 | 94 / 153 | 96 / 162 | 97 / 170 |
| S-Fluss | 57 / 272 | 62 / 298 | 67 / 323 | 72 / 349 | 78 / 374 | 83 / 400 | 88 / 426 | 91 / 451 | 94 / 477 | 96 / 501 | 98 / 523 | 100 / 543 | 101 / 559 | 102 / 572 |
| O-Kornland | 62 / 270 | 67 / 291 | 72 / 312 | 76 / 333 | 81 / 354 | 86 / 375 | 90 / 396 | 93 / 417 | 95 / 438 | 97 / 458 | 99 / 476 | 100 / 492 | 102 / 506 | 102 / 516 |
| O-Küste | 42 / 140 | 48 / 162 | 55 / 184 | 61 / 206 | 67 / 228 | 73 / 250 | 80 / 272 | 86 / 294 | 90 / 316 | 93 / 337 | 95 / 356 | 97 / 373 | 99 / 388 | 100 / 399 |
| O-Fluss | 57 / 272 | 62 / 298 | 67 / 323 | 72 / 349 | 78 / 374 | 83 / 400 | 88 / 426 | 91 / 451 | 94 / 477 | 96 / 501 | 98 / 523 | 100 / 543 | 101 / 559 | 102 / 572 |
| G-Werkstatt | 70 / 268 | 74 / 285 | 78 / 301 | 83 / 317 | 87 / 334 | 90 / 350 | 93 / 367 | 95 / 383 | 97 / 399 | 99 / 415 | 101 / 429 | 102 / 442 | 103 / 452 | 104 / 460 |
| G-Kornland frei | 38 / 142 | 44 / 169 | 51 / 195 | 58 / 222 | 64 / 249 | 71 / 275 | 78 / 302 | 84 / 328 | 89 / 355 | 93 / 380 | 95 / 404 | 97 / 424 | 98 / 442 | 100 / 455 |

**Ursache ist die Stufe in der Tabelle.** Benötigter Startvorrat in Tagen, je Gründungstag gerechnet, nur die 13 Konstellationen, die sich dauerhaft tragen:

| Gründung | E9-Tage | nötig: kleinster Wert | Median | größter Wert | betroffene Dörfer (von 14) |
| --- | --- | --- | --- | --- | --- |
| 1.9. | 0 | 0,0 | 0,0 | 19,3 | 3 |
| 30.9. | 0 | 0,0 | 0,0 | 52,8 | 5 |
| 1.10. | 17 | 0,0 | 0,0 | 53,9 | 3 |
| 15.10. | 17 | 0,0 | 25,1 | 70,8 | 10 |
| 27.10. | 17 | 18,8 | 47,0 | 85,1 | 14 |
| 31.10. | 17 | 28,1 | 54,4 | 89,9 | 14 |
| 1.11. | 66 | 30,3 | 56,2 | 91,1 | 4 |
| 17.11. | 66 | 67,2 | 85,4 | 110,4 | 14 |
| 30.11. | 66 | 94,3 | 106,9 | 124,1 | 14 |
| 1.12. | 112 | 95,3 | 107,5 | 124,4 | 4 |
| 31.12. | 112 | 73,8 | 84,9 | 100,1 | 0 |
| 1.1. | 88 | 72,2 | 83,1 | 98,4 | 3 |
| 1.2. | 61 | 45,8 | 56,1 | 70,4 | 3 |
| 1.3. | 35 | 22,8 | 32,4 | 45,8 | 4 |
| 1.4. | 23 | 14,3 | 20,7 | 29,8 | 4 |
| 1.5. | 11 | 6,8 | 10,0 | 14,8 | 4 |
| 1.6. | 0 | 0,0 | 0,0 | 0,2 | 3 |

Zum Monatsersten passt die Tabelle für die meisten Dörfer. Im Oktober und November wächst der Bedarf dann täglich, weil weniger eigene Herbsternte eingeht; E9 springt aber erst am nächsten
Monatsersten nach: am 31. Oktober sind im Median 54 Tage nötig, E9 gibt 17. Von Januar bis Mai ist es umgekehrt, dort wird die Monatsmenge gegen Monatsende immer reichlicher.

### 2.4 Zusatzprobe: Wie entsteht der Startzustand?

Je Standort 100 zufällige Dorfkennungen, erster Dorftag, Dörfer mit Mangel im ersten Jahr nach Gründungstag. Reine Simulation, keine wirklichen Dörfer.

| Standort | Esser | Felder | trägt sich nicht dauerhaft | 4. Januar | 4. April | 4. Juli | 4. Oktober | 31. Oktober | 30. November |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Kornland | 10–25 | 4–10 | 32 | 48 | 50 | 40 | 59 | 100 | 100 |
| Werkstatt | 4–18 | 4–14 | 0 | 2 | 2 | 1 | 26 | 100 | 100 |
| Küste | 7–21 | 7–15 | 0 | 1 | 2 | 0 | 27 | 100 | 100 |
| Fluss | 6–18 | 5–10 | 1 | 13 | 14 | 6 | 24 | 100 | 100 |
| Werkstatt eng | 4–14 | 3–14 | 0 | 2 | 2 | 2 | 9 | 100 | 100 |
| Kornland trocken | 4–21 | 8–15 | 0 | 0 | 1 | 0 | 35 | 100 | 100 |
| Kornland frei | 6–17 | 4–10 | 3 | 9 | 10 | 3 | 31 | 100 | 100 |

- **Das dauerhafte Defizit ist kein Einzelfall:** 36 von 700 Startzuständen, davon 32 auf dem Kornland-Standort. Ein einziger geprüfter Ort erklärt also fast alle; ob andere Orte ähnlich sind, ist
  nicht untersucht.
- **Die späten Gründungstage treffen alle 700 Startzustände.** Problem A hängt nicht an der Auswahl der 14 Konstellationen.
- **Spielweise:** Käufe am ersten Tag (Jäger, Kräuterhütte) ändern den Startzustand kaum und das dauerhafte Defizit gar nicht. Die Spielweise wirkt erst später, über das Wachstum.

### 2.5 Was mit Wachstum daraus wird

Dieselben 14 Konstellationen mit wirklichem Simulationswachstum über zwei Jahre. „Trägt sich“ prüft, ob das Dorf auf seinem jeweiligen Stand (Tag 30, 90, 180, 365, 730) dauerhaft genug Nahrung erzeugt.

| Dorf | Esser / Felder: Tag 1 | Tag 30 | Tag 365 | Tag 730 | trägt sich an allen geprüften Tagen ab Tag 30 | Mangeltage 1. / 2. Jahr, Gründung 4. Januar | Gründung 31. Oktober |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-Kornland | 17 / 6 | 224 / 194 | 2.323 / 1.124 | 3.480 / 1.660 | ja | 119 / 0 | 151 / 0 |
| R-Werkstatt | 6 / 9 | 186 / 137 | 2.114 / 1.047 | 3.227 / 1.464 | ja | 132 / 0 | 157 / 0 |
| R-Küste | 16 / 9 | 243 / 175 | 2.110 / 796 | 3.207 / 1.242 | ja | 121 / 0 | 152 / 0 |
| R-Fluss | 18 / 6 | 227 / 169 | 2.048 / 1.118 | 3.167 / 1.694 | ja | 120 / 0 | 150 / 0 |
| R-Werkstatt eng | 7 / 9 | 203 / 159 | 1.959 / 656 | 3.174 / 752 | ja | 132 / 0 | 153 / 0 |
| R-Kornland trocken | 18 / 9 | 217 / 183 | 2.082 / 708 | 3.046 / 967 | ja | 120 / 0 | 149 / 0 |
| S-Kornland | 22 / 6 | 220 / 188 | 1.418 / 1.343 | 2.056 / 1.767 | ja | 123 / 0 | 143 / 0 |
| S-Werkstatt | 6 / 13 | 175 / 138 | 1.400 / 1.170 | 2.029 / 1.570 | ja | 134 / 0 | 145 / 0 |
| S-Fluss | 14 / 8 | 233 / 170 | 1.381 / 1.287 | 2.026 / 1.702 | ja | 126 / 0 | 144 / 0 |
| O-Kornland | 12 / 8 | 222 / 179 | 2.249 / 1.084 | 3.396 / 1.616 | ja | 124 / 0 | 153 / 0 |
| O-Küste | 11 / 12 | 237 / 171 | 1.929 / 863 | 3.539 / 1.148 | ja | 123 / 0 | 154 / 0 |
| O-Fluss | 14 / 7 | 276 / 157 | 2.093 / 1.095 | 3.201 / 1.669 | ja | 123 / 0 | 153 / 0 |
| G-Werkstatt | 10 / 9 | 206 / 140 | 1.916 / 1.055 | 2.896 / 1.495 | ja | 126 / 0 | 153 / 0 |
| G-Kornland frei | 13 / 8 | 233 / 166 | 1.934 / 1.148 | 2.907 / 1.633 | ja | 127 / 0 | 142 / 0 |

- **Das Defizit C verschwindet mit dem Wachstum.** S-Kornland hat am Tag 30 bereits 188 Felder für 220 Esser und trägt sich an jedem hier geprüften Tag. Die tägliche Prüfung in
  `docs/ft3-3-e9-bemessung.md` zeigt: Das gilt schon ab Tag 2. Im zweiten Jahr hat keines der 14 Dörfer
  Mangel, auch S-Kornland nicht.
- **C ist deshalb heute vor allem ein Befund der Gegenrechnung.** Wirklich würde es bei einem Dorf, das klein bleibt, zum Beispiel wenn FT4 den Zuzug bremst. Die Fälle bleiben E9-relevant; das Kriterium
  fragt ausdrücklich nach dem Dorf ohne Wachstum.
- **Der tatsächliche Mangel des ersten Jahres** (119 bis 157 Tage) entsteht bei allen 14 vor allem durch das Wachstum.
- Nicht geprüft: ein Dorf ganz ohne Käufe und Straßen über zwei Jahre.

Die Mangeltage können geringfügig vom Messlauf des 21.12. abweichen, weil der Spielcode seitdem weiterentwickelt wurde.

## 3. Lösungswege

### 3.1 Was die Hebel am stehenden Dorf bewirken

Rechenprobe über alle 5.110 Gründungstage. **Keine Vorschläge und keine Regeln**, sondern gezielte Eingriffe in die Messung, um die Wirkung zu trennen.

| Hebel | Gründungstage mit Mangel, 1. Jahr | davon späte Tage (von 266) | betroffene Dörfer | Gründungstage mit Mangel im 3. Jahr | Startvorrat im Mittel (Garben) |
| --- | --- | --- | --- | --- | --- |
| E9 heute (Vergleich) | 1.239 | 266 | 14 | 365 | 902 |
| Vorrat genau nach Bedarf des Dorfs und Tages | 0 | 0 | 0 | 365 | 1.157 |
| E9-Tage zwischen den Monatsersten täglich angeglichen | 1.096 | 73 | 5 | 365 | 913 |
| E9-Tage: höherer Wert aus diesem und dem nächsten Monat | 718 | 49 | 4 | 365 | 1.148 |
| 1 Acker mehr | 910 | 266 | 14 | 365 | 902 |
| 2 Äcker mehr | 686 | 266 | 14 | 0 | 902 |
| 4 Äcker mehr | 608 | 266 | 14 | 0 | 902 |
| 1 Fischer ab dem ersten Tag | 194 | 54 | 4 | 0 | 902 |
| 1 Jäger ab dem ersten Tag | 541 | 155 | 11 | 365 | 902 |
| Mühle und Bäcker ab dem ersten Tag | 81 | 37 | 8 | 0 | 902 |
| Kornspeicher (höhere Getreidegrenze) | 1.239 | 266 | 14 | 365 | 902 |

- **Kornspeicher ändert nichts.** Im stehenden Dorf erreicht der nötige Vorrat die Getreidegrenze nie. Deshalb bringt auch eine spätere oder geteilte Ausgabe gegenüber derselben Menge am ersten Tag nichts.
- **Tägliches Angleichen** hilft an den späten Tagen, verschlechtert aber R-Kornland und R-Fluss von Januar bis Mai, weil es dort die heutige Reserve am Monatsende abbaut.
- **Mühle und Bäcker** wirken stark, weil eine Garbe als Brot doppelt so viel sättigt wie als Brei.

### 3.2 Gegenüberstellung

„Struktur“ meint das dauerhafte Defizit C, „Start“ die einmaligen Mängel A und B. Wo die Wirkung mit Wachstum nicht gemessen ist, steht es dabei.

#### Gruppe 1: anfängliche Ausstattung

| | 1a. E9 taggenau statt monatlich | 1b. E9 nach Bedarf des einzelnen Dorfs |
| --- | --- | --- |
| Was wäre anders | Verbrauchstage je Gründungstag statt je Monat | Startmenge aus Ernte, Essern und Datum des Dorfs gerechnet |
| Start | behebt A je nach Tabelle großteils; B bleibt oder wird schlechter, wenn nur angeglichen wird | behebt A und B im stehenden Dorf ganz |
| Struktur | nein | nein, nur um ein Jahr verschoben |
| Größe und Standort | gleiche Tage für alle; knappe Kornland- und Flussdörfer bleiben unterversorgt | gleicht Standorte aus; benachteiligte Dörfer bekommen mehr |
| Spielweise | gelegentliche Spieler profitieren wie regelmäßige | ebenso; schnelles Wachstum zehrt den Vorrat bei beiden früher auf |
| Nebenwirkungen | Gründungsdatum bleibt spürbar | schwerer zu erklären; belohnt ungünstige Startlagen; mehr Rechenaufwand und schwerer nachprüfbar |
| Nachweise | Tabelle für alle Tage und viele Startzustände, Wirkung mit Wachstum, unabhängige Nachrechnung in P4 | dazu Rechenzeit und Wiederholbarkeit |

Beide ändern die Bemessung und **öffnen den Beschluss vom 21.12. (E9 bleibt) wieder**. Mit Wachstum ist der Nutzen begrenzt: Schon am 21.12. senkte selbst ein weit größerer Startvorrat die
Mangeltage vor der Ernte nur von 64,6 auf rund 53, weil der Überschuss an der Getreidegrenze verdirbt.

#### Gruppe 2: laufende Produktion und Versorgung

| | 2a. Mindestfelder je Esser bei der Gründung | 2b. Weniger Bewohner am ersten Tag | 2c. Zusätzliche Nahrungsquelle ab Gründung (Fischer, Jäger) | 2d. Frühe Mühle und Backhaus |
| --- | --- | --- | --- | --- |
| Start | A nein; B teilweise | A nein; B teilweise (nicht gemessen) | Fischer stark, Jäger mäßig | stark, aber nicht vollständig |
| Struktur | **ja**, mit 2 Äckern für S-Kornland | **ja**, bei höchstens 18 Essern auf 6 Feldern | Fischer ja, Jäger nein | **ja** |
| Größe und Standort | wirkt nur bei Dörfern über 3 Essern je Feld | trifft große Startdörfer | Fischer passt nicht zu jedem Standort | gleicht Standorte an |
| Spielweise | unabhängig davon | unabhängig davon | als Kauf: hilft vor allem regelmäßigen Spielern | als Kauf: ebenso |
| Nebenwirkungen | ändert die Dorfplanung und das Kartenbild; bestehende Dörfer brauchen einen Stichtag | weniger Steuern und langsamerer Start | verwischt die Siedlungscharaktere | entwertet einen späteren Ausbauschritt |
| Nachweise | Felder und Häuser über viele Startzustände, Rückwirkung auf Wachstum und Steuern | dazu Steuern und Rang | Ertrag nach Jahreszeit, Verfügbarkeit je Standort; Fisch- und Wildertrag sind bisher nur vorläufig | Arbeitskräfte in kleinen Dörfern, Baukosten |

#### Gruppe 3: zeitliche Verfügbarkeit

| | 3a. Startvorrat in zwei Teilen oder geschützt | 3b. Größeres Lager | 3c. Gründungszeit steuern (Hinweis oder Sperre) |
| --- | --- | --- | --- |
| Start | im stehenden Dorf kein Vorteil gegenüber derselben Menge am ersten Tag; mit Wachstum weniger Verderb | allein ohne Wirkung | vermeidet A, wenn späte Gründungen entfallen |
| Struktur | nein | nein | nein |
| Größe und Standort | hilft schnell wachsenden Dörfern am meisten | hilft erst Dörfern mit Überschuss | alle gleich |
| Spielweise | hilft schnellen Spielern mehr | belohnt Ausbau | trifft neue Spieler, die gerade dann anfangen |
| Nebenwirkungen | geschützter Vorrat wurde am 21.12. verworfen; eine zweite Ausgabe wäre Nahrung ohne Quelle, wenn sie nicht von Anfang an angerechnet ist | Baukosten für neue Dörfer | schlechter erster Eindruck, Hindernis beim Einstieg |
| Nachweise | Verderb und Ausgabe mit Wachstum | Lagerstände mit Wachstum | Zahl der Gründungen in diesen Wochen |

#### Gruppe 4: erst mit FT4 sinnvoll oder möglich

| | 4a. Wachstum an Versorgung koppeln (E1, beschlossen) | 4b. Feldbau reagiert auf Mangel | 4c. Getreide aus Handel oder Nachbarhilfe |
| --- | --- | --- | --- |
| Start | macht jeden Startvorrat wirksamer, weil weniger Zuzug mitisst; A und B allein nicht | hilft erst nach Wochen | kann A und B überbrücken |
| Struktur | **allein nein:** Ein Dorf ohne Zuzug behält 22 Esser auf 6 Feldern. Gefahr des Stillstands | **ja**, wenn neue Felder ohne neuen Zuzug entstehen | mildert, solange geliefert wird |
| Größe und Standort | trifft Winter- und Herbstgründungen am stärksten | hilft Standorten mit freiem Land; enge Lagen kaum | bevorzugt gut angebundene Dörfer |
| Spielweise | bremst schnelle Spieler stärker | gleicht aus | verlangt Aktivität; gelegentliche Spieler profitieren weniger |
| Nebenwirkungen | Abwärtsspirale muss ausgeschlossen sein | greift in die Dorfplanung ein | braucht eine echte Quelle und neue Buchungen |
| Nachweise | alle Vorgaben aus `docs/ft4-e1-vorgaben.md` | Zusammenspiel mit 4a, Landverbrauch | Mengen, Missbrauch, Bilanz beider Dörfer |

**Wichtig für FT4:** Heute wächst S-Kornland aus seinem Defizit heraus. Koppelt FT4 den Zuzug an die Versorgung, ohne C zu lösen, kann ein solches Dorf stehen bleiben. Das widerspräche der Vorgabe „kein dauerhafter
Wachstumsstillstand“. Die Vorgabe „keine Vertreibung“ schließt zugleich aus, die überzähligen Esser einfach zu entfernen.

#### Vergleichsfall: bis FT4 hinnehmen

Behebt nichts. Alle Mängel bleiben sichtbar und folgenlos. Für eine formale Abnahme bräuchte es Stephans ausdrückliche Annahme der 36 Fälle und der späten Gründungstage. Risiko: Mit FT4 werden dieselben Mängel wirksam.

## 4. Was löst was?

| Weg | A späte Tage | B knapper Start | C dauerhaft |
| --- | --- | --- | --- |
| 1a taggenaue Tabelle | weitgehend | nein oder schlechter | nein |
| 1b Bedarf des Dorfs | ja | ja | nur verschoben |
| 2a Mindestfelder, 2b weniger Bewohner | nein | teilweise | **ja** |
| 2c Fischer | teilweise | weitgehend | ja |
| 2d Mühle und Backhaus | teilweise | weitgehend | ja |
| 3a, 3b Ausgabe und Lager | nein | nein | nein |
| 3c Gründungszeit | nur durch Vermeidung | nein | nein |
| 4a Kopplung | nein | gemildert | nein |
| 4b Feldbau, 4c Handel | überbrückt höchstens | überbrückt | 4b ja, 4c gemildert |

„Teilweise“ und „weitgehend“ fassen die Tabelle in 3.1 zusammen; für 2b, 4a, 4b und 4c sind es begründete Erwartungen, keine Messungen. **Kein einzelner Weg aus Gruppe 1 oder 3 löst C. Von den gemessenen Eingriffen löst keiner alle
drei Probleme vollständig.**

## 5. Was geht in FT3-3, was braucht FT4?

| Einordnung | Wege |
| --- | --- |
| **In FT3-3 lösbar**, wenn Stephan den Beschluss vom 21.12. öffnet | 1a, 1b: nur die Bemessung des Startvorrats. Voraussichtlich ohne neue Tabelle; ob eine Migration nötig ist, wäre zu prüfen. Löst A und B |
| **Technisch vor FT4 möglich, aber eigenes Paket außerhalb von FT3-3** | 2a, 2b, 2c, 2d, 3c: greifen in Gründung, Dorfplanung, Bauten oder Einstieg ein. Lösen C (2a bis 2d) |
| **Setzt FT4 voraus** | 4a, 4b, 4c und der volle Nutzen von 3a: Erst dort wirkt Versorgung auf Wachstum und Spiel |

FT3-3 allein kann das dauerhafte Defizit C mit seinen heutigen Mitteln nicht beseitigen.

## 6. Nötige Simulationen vor einer Entscheidung

| Nr. | Simulation | Für |
| --- | --- | --- |
| 1 | Taggenaue Bemessung **mit Wachstum**, alle 14 Konstellationen, alle späten Tage – **erledigt 24.12.2026** (`docs/ft3-3-e9-bemessung.md`) | 1a, 1b |
| 2 | Mehrere Standorte je Siedlungscharakter statt eines, je viele Dorfkennungen: Wie oft liegt ein Dorf über 3 Essern je Feld? | 2a, 2b |
| 3 | Wirkung von mehr Feldern oder weniger Startbewohnern auf Wachstum, Steuern und Rang über zwei Jahre | 2a, 2b |
| 4 | Fischer, Jäger, Mühle und Backhaus mit wirklicher Bauzeit, Kosten und Arbeitskräften | 2c, 2d |
| 5 | Kopplung nach E1 mit S-Kornland-artigen Dörfern: Bleibt das Dorf stehen? | 4a, 4b |
| 6 | Missjahre 0,8 und 0,5 und Gäste für jeden Weg, der weiterverfolgt wird | alle |
| 7 | Gründungstage mit eigenem ersten Dorftag je Datum statt je Monat | 1a, 1b |
| 8 | Wirkliche Gründungen nach Tag, sobald ein freigegebener Export vorliegt | alle |

## 7. Warum E9 am 24.12.2026 noch nicht formal abgenommen werden konnte

1. **Das Kriterium für Neugründungen ist nicht erfüllt.** Im Messlauf (Gründung am 4. des Monats im Jahr 2027) haben 36 von 168 Gründungen auch ohne Wachstum Mangel, in der täglichen Auflösung 1.239 von 5.110. Die Behandlung als Messbefund ist keine Annahme.
2. **Für bestehende Dörfer gibt es keinen gültigen Nachweis.** Die bisherige Rechnung begann den ersten Versorgungstag falsch und ließ das Schaltjahr 2028 aus (berichtigt am 24.12.2026). Der maßgebliche Lauf mit frischem Export und festem Stichtag steht aus.
3. **Die Datenqualität ist ungeklärt:** 564 abweichende Steuerquittungen, 121 von 271 Dörfern ohne bestätigende Quittung.
4. **Stichtag, Freigaben für Stufe 1 und Stufe 2 und Stephans ausdrückliche Abnahme fehlen.**

Die vollständige Liste steht in `docs/ft3-3-e9-bestandspruefung.md`.

## 8. Entscheidungen, die bei Stephan liegen

1. Sollen A, B und C getrennt entschieden werden?
2. Bleibt der Beschluss vom 21.12. (E9 unverändert) geschlossen? Dann sind A und B in FT3-3 nicht behebbar.
3. Soll C vor FT4 als eigenes Paket gelöst werden oder verbindlicher Teil von FT4 sein?
4. Welche Wege sollen simuliert werden?

## 9. Grenzen und Daten

- Das stehende Dorf gibt es im Spiel nicht. Es trennt Ursachen und ist keine Vorhersage.
- Die 14 Konstellationen und die sieben Standorte sind ausgewählt, nicht repräsentativ. Aussagen gelten nur für sie.
- Hebel wurden einzeln gerechnet, nicht in Kombination, und ohne Baukosten oder Bauzeit.
- Daten in `docs/ft3-3/`: `e9-entscheidung-gruendungstage.csv`, `-doerfer.csv`, `-hebel.csv`, `-startzustand.csv`, `-wachstum.csv`; Läufe `E9_LAUF=entscheidung`, `varianten`, `startzustand`, `wachstum` in
  `src/game/versorgung/kalibrierung/e9-neugruendung.test.ts`.
