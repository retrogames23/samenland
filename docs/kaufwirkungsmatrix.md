# Kaufwirkungsmatrix

Stand 27.12.2026, `main` `d44fb969`. Auftrag Stephan, 27.12.2026. Reine Messung im Modell, **keine Regel geändert.** Alle 74 Käufe, vier Entwicklungsstufen, drei Standorte, drei Spielweisen: [CSV mit allen Werten](validierung/kaufwirkungsmatrix_2026-12-27.csv).

## 1. Ergebnis

- **Früh lohnt sich fast alles.** Versorgungsbauten, Heiler, Kräuterhütte und Backhaus sind nach 1 bis 20 Tagen zurückverdient und werden mit der Stadt immer wertvoller.
- **Danach klafft eine Lücke.** Als Dorf bleiben nach den Grundbauten nur Spital 1 und Waage 1. Beide kosten zusammen 22.000 Mark und bringen praktisch keine Steuer.
- **Ganz ohne eigene Wirkung:** die Zunftränge der Gelehrten (250 und 800 Mark), Hammerwerk und Windmühlenreihe (je 700).
- **Teure Vorstufen:** Dom 1 und 2 (63.000), Börse 1 und Klostergarten 1 tun für sich nichts; erst eine spätere Stufe wirkt. Dom 3 und Universität 3 zählen für den Rang.
- **Lohnend im späten Spiel:** Erntedankhalle 2, Dom 4, Universität 1, 2 und 4, Marktbrunnen 3 und Klostergarten 3.
- **Einige frühe Bauten kosten zeitweise 1 bis 4 Haushalte.** Beschlossen ist: null.
- **Keine Folgekosten:** Kein Kauf hat laufenden Unterhalt. Zum Preis kommt nur einmalig Material (CSV).

## 2. Wie gemessen wurde

Dasselbe Dorf mit und ohne diesen einen Kauf, 180 Tage lang. Die Zahlen sind **zusätzliche Steuer in Mark je Tag**, Spanne über Kornland, Hügelland und Küste. Dorf = Tag 75, Kleinstadt = Tag 200, Handelsstadt = Tag 400, Hansestadt = Tag 650, regelmäßiges Spiel.

- „Zurück nach Tagen“: Preis geteilt durch den schwächsten Standort im frühesten Rang.
- **Gleiche kleine Werte bei vielen Bauten (etwa −6 bis 20) stammen vom Bauplatz,** nicht vom Bau. Die größte Einbuße war 0,6 % der Steuer.
- Der Wert gilt für einen einzelnen fehlenden Bau in einem sonst ausgebauten Ort.
- **Nahrung:** Der knappste Vorrat im Jahr änderte sich bei keinem Kauf nennenswert (Räucherei: 1 bis 3 Tage mehr). Kein Kauf erzeugte oder beseitigte Mangeltage. Mehr Versorgung bringt also mehr Haushalte, nicht volle Speicher.
- **Nicht in der Steuer enthalten** und deshalb nur benannt: Material, Kontorpreis, Brände, Bauzeit, Mitgift, Handelswachstum. Null heißt nicht automatisch wertlos.
- Der Zuzug war nicht an die Nahrung gekoppelt.

## 3. Alle Käufe

### Früh: Versorgung und Fürsorge

| Kauf | Preis | Dorf | Kleinstadt | Handelsstadt | Hansestadt | Zurück nach Tagen | Kostet zeitweise Haushalte | Weitere Wirkung |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Jägerhütte | 100 | 235 bis 292 | 498 bis 594 | 933 bis 996 | 1215 bis 1476 | 1 | bis 1 | Versorgungsbau, Wild |
| Fischerhütte | 140 | 235 bis 293 | 497 bis 595 | 936 bis 998 | 1216 bis 1484 | 1 | bis 1 | Versorgungsbau, Fisch |
| Kornspeicher | 300 | 238 bis 293 | 497 bis 585 | 945 bis 998 | 1233 bis 1491 | 1 | bis 1 | Versorgungsbau, Holz- und Steinlager +150 |
| Käserei (Bauernmark) | 350 | 293 | 543 | 997 | 1318 | 1 | bis 1 | Versorgungsbau, Käse |
| Zunfthaus (Handwerk) | 450 | 247 | 500 | 989 | 1215 | 2 | nein | Versorgungsbau |
| Markthalle (Handel) | 450 | 289 | 592 | 934 | 1474 | 2 | bis 1 | Versorgungsbau, höhere Handelsobergrenze |
| Kräuterhütte | 90 | 47 bis 61 | 92 bis 104 | 144 bis 191 | 203 bis 241 | 2 | bis 2 | weniger Krankheit |
| Heiler | 550 | 54 bis 69 | 98 bis 109 | 151 bis 197 | 210 bis 248 | 10 | bis 2 | weniger Krankheit, stärkster Bau |
| Badestube | 700 | 45 bis 62 | 90 bis 104 | 141 bis 189 | 201 bis 246 | 15 | bis 2 | halber Winterzuschlag bei Krankheit |
| Beginenhof | 900 | 48 bis 62 | 87 bis 115 | 173 bis 192 | 206 bis 276 | 19 | bis 4 | weniger Krankheit |
| Backhaus | 260 | 23 bis 29 | 101 bis 114 | 161 bis 203 | 225 bis 277 | 11 | bis 2 | Mehl zu Brot |
| Backhaus 2 | 400 | 12 bis 17 | 32 bis 38 | 41 bis 62 | 74 bis 83 | 35 | nein | mehr Haushalte |
| Backhaus 3 | 900 | – | 66 bis 76 | 97 bis 142 | 156 bis 189 | 14 | nein | mehr Haushalte |

### Früh: Betrieb und Lager

| Kauf | Preis | Dorf | Kleinstadt | Handelsstadt | Hansestadt | Zurück nach Tagen | Kostet zeitweise Haushalte | Weitere Wirkung |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Holzfällerlager | 240 | 11 bis 16 | 0 bis 2 | −1 bis 18 | −6 bis 1 | 22 | bis 2 | 3 bis 6 Holz am Tag, Holzlager +200, Bauten 25 % schneller |
| Steingrube | 150 | 0 | 0 | 0 | 0 | – | nein | 1 bis 4 Stein am Tag |
| Großspeicher (Kornland) | 380 | 20 | 6 | 18 | 1 | 19 | bis 2 | Bürgerwerk |
| Steinmetzhütte (Hügelland) | 380 | 11 | 2 | 0 | −6 | 34 | nein | Bürgerwerk |
| Räucherei (Küste) | 380 | 9 | −1 | −2 | −4 | 44 | bis 1 | Bürgerwerk, Seeweg für den Rang |
| Gesellenherberge | 420 | 9 bis 15 | −1 bis 3 | −2 bis 18 | −6 bis 1 | 48 | bis 2 | Bauten 15 % schneller |
| Feuerordnung | 400 | −4 bis 2 | −1 bis 6 | −2 bis 18 | −6 bis 1 | – | bis 2 | weniger und kürzere Brände |
| Speicher 2 | 450 | 0 | 0 | 0 | 0 | – | nein | Holz- und Steinlager je +150 |
| Speicher 3 | 1.000 | – | 0 | 0 | 0 | – | nein | Holz- und Steinlager je +150 |
| Zunftrang Geselle | 250 | −1 bis 0 | −1 bis 0 | −1 bis 2 | 0 bis 1 | – | nein | Handel, Handwerk: höhere Mitgift; Handwerk: 20 % schneller; Bauernmark: Getreidelager; **Gelehrte: nichts** |

### Gemeindebauten

| Kauf | Preis | Dorf | Kleinstadt | Handelsstadt | Hansestadt | Zurück nach Tagen | Kostet zeitweise Haushalte | Weitere Wirkung |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Spital 1 | 10.000 | 1 | 1 | 1 | 0 bis 1 | – | nein | Krankheit ×0,85 |
| Spital 2 | 18.000 | – | 0 bis 1 | 0 bis 1 | 0 bis 1 | – | nein | Krankheit ×0,90 |
| Spital 3 | 22.000 | – | – | 0 | 0 | – | nein | +1 Holz, +0,5 Stein am Tag |
| Waage 1 | 12.000 | 0 | 0 | 0 | 0 | – | nein | Kontor 15 % billiger |
| Waage 2 | 18.000 | – | 0 | 0 | 0 | – | nein | Holz- und Steinlager je +100 |

### Kleinstadt

| Kauf | Preis | Dorf | Kleinstadt | Handelsstadt | Hansestadt | Zurück nach Tagen | Kostet zeitweise Haushalte | Weitere Wirkung |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Schule | 1.200 | – | −1 bis 37 | −2 bis 18 | −6 bis 1 | – | nein | Bürgerwerke, nur bis zur Obergrenze |
| Löschhaus | 600 | – | −9 bis 6 | 0 bis 19 | −6 bis 11 | – | nein | viel weniger Brände |
| Windmühlenreihe (Kornland) | 700 | – | 6 | 18 | 1 | 125 | nein | zwei Müller; **keine eigene Wirkung auf Steuer oder Haushalte** |
| Hammerwerk (Hügelland) | 700 | – | 2 | 0 | −6 | 304 | nein | **keine** |
| Salzkontor (Küste) | 700 | – | −1 | −2 | −4 | – | nein | Seeweg für den Rang |
| Stadtturm 1 | 400 | – | −1 bis 6 | −2 bis 18 | −6 bis 1 | – | nein | Brände kürzer |
| Stadtturm 2 | 500 | – | 0 | 0 | 0 | – | nein | Brände kürzer |
| Stadtturm 3 | 600 | – | 0 | 0 | 0 | – | nein | Brände kürzer |
| Stadtturm 4 | 700 | – | 0 bis 1 | 0 | 0 | – | nein | Voraussetzung für den Meister |
| Tanzhaus 1 | 5.000 | – | 1 bis 11 | 3 bis 23 | −3 bis 6 | – | nein | an Freudentagen keine Krankheit |
| Tanzhaus 2 | 7.000 | – | 1 bis 2 | 1 | 0 | – | nein | mehr Freudentage |
| Tanzhaus 3 | 9.000 | – | 0 bis 1 | 0 | 1 bis 2 | – | nein | mehr Freudentage |
| Erntedankhalle 1 (Kornland) | 4.500 | – | 3 | 4 | −14 | 1500 | nein | Versorgungsbau für den Rang |
| Erntedankhalle 2 (Kornland) | 6.000 | – | 148 | 248 | 329 | 40 | nein | mehr Haushalte |
| Erntedankhalle 3 (Kornland) | 7.500 | – | 0 | 0 | 0 | – | nein | halber Winterzuschlag bei Krankheit |
| Zunftturm 1 (Hügelland) | 4.500 | – | 2 | 0 | −6 | 1957 | nein | Bauzeit −5 % |
| Zunftturm 2 (Hügelland) | 6.000 | – | 0 | 0 | 0 | – | nein | Bauzeit −10 % |
| Zunftturm 3 (Hügelland) | 7.500 | – | 0 | 0 | 0 | – | nein | Bauzeit −15 % |
| Leuchtturm 1 (Küste) | 450 | – | −1 | −2 | −4 | – | nein | Seeweg, Versorgungsbau für den Rang, Winterfang |
| Leuchtturm 2 (Küste) | 6.000 | – | 0 | 0 | 0 | – | nein | weitere Handelswege |
| Leuchtturm 3 (Küste) | 7.500 | – | 0 | 0 | 0 | – | nein | höhere Handelsobergrenze |

### Handelsstadt und Hansestadt

| Kauf | Preis | Dorf | Kleinstadt | Handelsstadt | Hansestadt | Zurück nach Tagen | Kostet zeitweise Haushalte | Weitere Wirkung |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Zunftrang Meister | 800 | – | – | 0 | 0 | – | nein | nichts Messbares; ab dem Stichtag von [P2-B10](meister.md) +1 Wohlstand und 2.400 Mark |
| Bürgerwache | 750 | – | – | −2 bis 18 | −6 bis 1 | – | nein | keine Raubverluste |
| Marktbrunnen 1 | 4.000 | – | – | 0 | 0 | – | nein | Brände im Kern halbiert |
| Marktbrunnen 2 | 8.000 | – | – | 0 | 0 | – | nein | Brände im Kern kürzer |
| Marktbrunnen 3 | 12.000 | – | – | – | 278 bis 376 | 43 | nein | mehr Haushalte |
| Dom 1 | 28.000 | – | – | 8 bis 31 | 5 bis 15 | – | nein | nur Vorstufe |
| Dom 2 | 35.000 | – | – | 0 | 0 | – | nein | nur Vorstufe |
| Dom 3 | 42.000 | – | – | 0 | 0 | – | nein | Gemeinwesen für den Rang |
| Dom 4 | 49.000 | – | – | 268 bis 317 | 405 bis 498 | 183 | nein | mehr Haushalte, weniger Krankheit |
| Dom 5 | 56.000 | – | – | 0 | 0 | – | nein | weniger Winterkrankheit |
| Universität 1 | 24.500 | – | – | 50 bis 65 | 74 bis 143 | 491 | nein | Wohlstand +2 |
| Universität 2 | 31.500 | – | – | – | 60 bis 103 | 529 | nein | Wohlstand +2 |
| Universität 3 | 38.500 | – | – | – | 0 | – | nein | Gemeinwesen für den Rang |
| Universität 4 | 45.500 | – | – | – | 70 bis 107 | 647 | nein | Wohlstand +2 |
| Börse 1 | 24.500 | – | – | 0 | −14 bis −4 | – | nein | nur Vorstufe |
| Börse 2 | 31.500 | – | – | – | 0 | – | nein | mehr Durchgangshandel |
| Börse 3 | 38.500 | – | – | – | 0 bis 94 | – | nein | höhere Handelsobergrenze |
| Börse 4 | 45.500 | – | – | – | 0 | – | nein | mehr Durchgangshandel |
| Klostergarten 1 | 17.500 | – | – | −5 bis 9 | −2 bis 5 | – | nein | nur Vorstufe |
| Klostergarten 2 | 24.500 | – | – | – | 1 bis 2 | – | nein | weniger Krankheit |
| Klostergarten 3 | 31.500 | – | – | – | 303 bis 377 | 104 | nein | mehr Haushalte |
| Artushof 1 | 1.200 | – | – | – | −6 bis 2 | – | nein | Handel |
| Artushof 2 | 1.500 | – | – | – | 0 | – | nein | Handel |
| Artushof 3 | 1.800 | – | – | – | 62 bis 70 | 29 | nein | Handel |
| Artushof 4 | 2.100 | – | – | – | 56 bis 99 | 38 | nein | Handel |

Die Steingrube lohnt sich über das Material: 1 bis 4 Stein am Tag kosten im Kontor 5 bis 24 Mark.

## 4. Nach Spielweise

Kornland, Dorf / Kleinstadt / Handelsstadt. „–“: noch nicht erreichbar oder im Lauf nicht begonnen.

| Kauf | Gelegenheit | Regelmäßig | Vielspieler |
| --- | --- | --- | --- |
| Kornspeicher | 261 / 549 / 881 | 293 / 542 / 998 | 294 / 614 / 979 |
| Heiler | 62 / 130 / 206 | 68 / 109 / 168 | 78 / 122 / 145 |
| Backhaus 3 | – / 70 / 89 | – / 76 / 131 | – / 84 / 95 |
| Erntedankhalle 2 | – / – / – | – / 148 / 248 | – / 168 / 207 |
| Spital 1 | 1 / 2 / 3 | 1 / 1 / 1 | 1 / 1 / 2 |
| Waage 1 | 0 / 0 / 0 | 0 / 0 / 0 | 0 / 0 / 0 |
| Dom 4 | – / – / – | – / – / 317 | – / – / 308 |
| Universität 1 | – / – / 86 | – / – / 58 | – / – / 66 |

Der Nutzen eines Kaufs hängt am Dorf, kaum an der Spielweise.

## 5. Gemessene Varianten

Wegwerfkopien. **Entschieden am 30.12.2026:** je +1 Wohlstand, umgesetzt mit Spital und Waage im [Geldpaket](geldpaket.md), dort auch die Nachmessung; nicht aktiv. Zusätzliche Steuer in Mark je Tag.

| Kauf | Variante | Dorf | Kleinstadt | Handelsstadt |
| --- | --- | --- | --- | --- |
| Geselle der Bauernmark oder der Gelehrten (250) | +1 Wohlstand über der Obergrenze | 7 bis 14 | 17 bis 25 | 24 bis 40 |
| derselbe | ein Bürgerwerk | 14 bis 20 | 0 | – |
| Windmühlenreihe (700) | +1 Wohlstand über der Obergrenze | – | 30 | 45 |
| Hammerwerk (700) | dasselbe | – | 19 | 24 |
| beide | zwei Bürgerwerke | – | 0 | – |
| Meister der Gelehrten (800) | +1 Wohlstand über der Obergrenze | – | – | 32 bis 34 |
| Spital und Waage | +2 Wohlstand je Stufe, beschlossen, [Geldpaket](geldpaket.md) | 16 bis 28 | 36 bis 49 | 50 bis 92 |

## 6. Hausplatz: Ursache

Ein gekaufter Bau kann den Platz eines Wohnhauses belegen. Solange die Zahl der Häuser das Wachstum begrenzt und nicht die Versorgung, fehlt dann ein Haushalt oder zwei. Nachgemessen an der Feuerordnung im Kornland: 1 bis 2 Haushalte weniger, rund 50 Tage lang, danach ausgeglichen. Der Ausgleich muss im Dorfplan ansetzen und ändert die Haushaltsrechnung, auf der auch die E9-Prüfung und die Kopplung beruhen.

**Nachtrag 31.12.2026:** Ursache genauer untersucht, mit Lösungsvorschlag: [Warum Bauten Haushalte kosten](hausplatz-kaeufe.md).
