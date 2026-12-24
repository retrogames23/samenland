# FT3-3 – Anfangsvorrat (E9) für Neugründungen: Vergleich dreier Bemessungen

Stand 21.12.2026, Branch `ft3-3/ap2-tagesfunktion` (PR #203). Die E9-Formel, `versorgungstag.ts`, der Rechenkern und die
FT3-2-Parameter sind unverändert. Dieses Dokument bleibt die Entscheidungsgrundlage der folgenden Entscheidung.

## Entscheidung (Stephan, 21.12.2026) – verbindlich

**E9 bleibt unverändert (Bemessung A), für Neugründungen und für Bestandsdörfer.**

- Kein zusätzlicher geschützter Startvorrat außerhalb der beschlossenen Getreidegrenze; keine Änderung an der E9-Formel.
- Die in FT3-3 auftretenden Mangeltage werden zunächst als Mess- und Buchungswerte toleriert. Bis zur Umsetzung der
  Versorgungskopplung in FT4 haben sie **keine Spieleffekte** und dürfen nicht als bereits wirksame Hungermechanik
  dargestellt werden (weder in Texten noch in der Oberfläche noch in Dokumenten).
- Die Lösung für den Mangel durch übermäßiges, versorgungsunabhängiges Wachstum gehört verbindlich in FT4 (E1).
  Abnahmekriterien: `docs/ft4-e1-vorgaben.md`.
- Vor der Aktivierung werden die Bestandsdörfer zusätzlich anhand der realen Bestandsverteilung geprüft
  (Voraussetzung; Prüfplan `docs/ft3-3-e9-bestandspruefung.md`).
- **Verworfen:** Bemessung B mit geschütztem Vorrat (und ebenso C mit geschütztem Vorrat). Die Messwerte dazu bleiben
  unten als Vergleich stehen; sie beschreiben ein Modell, das nicht umgesetzt wird.

Kennzeichnung im Folgenden: **Messwert** = Ergebnis der Simulation; **Annahme** = Festlegung dieser Messung; **Schluss** =
Folgerung aus den Messwerten; **Vorschlag** = Empfehlung vor der Entscheidung.

## Eigenständiger Nachweis: alle zwölf Gründungsmonate (24.12.2026)

Neugründungen haben einen eigenen Maßstab (Klarstellung Stephan, 24.12.2026): E9 wird für **jeden** Gründungsmonat bewertet, nicht nur für die
Aktivierungszeiträume der bestehenden Dörfer. Deren Prüfung steht in `docs/ft3-3-e9-bestandspruefung.md`; keine der beiden ersetzt die andere.

Bemessung A, 14 Szenarien je Monat, 365 Tage, Normaljahr, ohne Gäste. Mangel aus dem Messlauf vom 21.12.; neu ist die Ursache: Verglichen wird mit
demselben Dorf, das ab dem ersten Tag stehen bleibt (kein Zuzug, keine Käufe).

| Gründung | E9-Tage | Dörfer mit Mangel | Mangeltage (Mittel, Spanne) | erster Mangel (Tag, Median) | ungedeckt | Startausstattung | nur Wachstum (FT4) | beides gemeinsam | Anteil des ungedeckten Bedarfs auch ohne Wachstum |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Jan | 88 | 14 von 14 | 125,1 (119–134) | 25 | 7,3 % | 0 | 11 | 3 | 0,2 % |
| Feb | 61 | 14 von 14 | 97,9 (92–106) | 20,5 | 3,9 % | 0 | 11 | 3 | 0,3 % |
| Mär | 35 | 14 von 14 | 63,9 (58–74) | 26 | 2,0 % | 0 | 11 | 3 | 0,9 % |
| Apr | 23 | 14 von 14 | 37,4 (32–46) | 22,5 | 0,8 % | 0 | 11 | 3 | 2,7 % |
| Mai | 11 | 14 von 14 | 15,4 (12–31) | 14,5 | 0,3 % | 1 | 11 | 2 | 7,6 % |
| Jun | 0 | 14 von 14 | 35,9 (14–57) | 326 | 6,7 % | 0 | 12 | 2 | 0,4 % |
| Jul | 0 | 14 von 14 | 69,4 (41–94) | 262 | 11,5 % | 0 | 12 | 2 | 0,3 % |
| Aug | 0 | 14 von 14 | 98,1 (77–109) | 201 | 15,0 % | 0 | 12 | 2 | 0,2 % |
| Sep | 0 | 14 von 14 | 117,6 (103–129) | 153 | 17,4 % | 0 | 11 | 3 | 0,2 % |
| Okt | 17 | 14 von 14 | 131,9 (124–138) | 111 | 17,5 % | 0 | 10 | 4 | 0,3 % |
| Nov | 66 | 14 von 14 | 150,1 (142–158) | 61 | 15,9 % | 0 | 10 | 4 | 0,3 % |
| Dez | 112 | 14 von 14 | 153,7 (147–163) | 28 | 12,1 % | 0 | 10 | 4 | 0,1 % |

- **In jedem Gründungsmonat gerät jedes simulierte Dorf im ersten Jahr in Mangel.** Von 168 Gründungen trägt in 132 allein das Wachstum die Ursache, in 35
  beides gemeinsam, in einer allein die Startausstattung.
- **Nach Menge ist es fast nur Wachstum:** 0,3 % des ungedeckten Bedarfs aller Monate fehlten auch ohne Wachstum.
- **Die 36 Fälle mit Anteil der Startausstattung** kommen aus vier Szenarien. Drei davon beginnen mit 17 bis 22 Essern auf nur 6 Feldkacheln, eines mit 10
  Essern auf 9. Ohne neue Felder reicht dort die eigene Ernte nicht über das ganze Jahr.
- **Bewertung offen:** Ein Bestehenskriterium für Neugründungen ist nicht beschlossen. Beschlossen ist nur, dass E9 bleibt und der Mangel bis FT4 als
  Messwert ohne Spieleffekt hingenommen wird (oben). Dieser Nachweis ist deshalb kein „bestanden“.
- **Grenze des Vergleichs:** Ein Dorf, das am ersten Tag stehen bleibt, gibt es im Spiel nicht. Der Vergleich trennt nur die Ursachen.
- Daten: `docs/ft3-3/e9-ursache-365.csv`; Lauf `E9_LAUF=ursache` (`e9-neugruendung.test.ts`).

## Ergebnis in Kürze

1. **Kein Mehr an Startvorrat wirkt, solange er direkt eingebucht wird.** Die beschlossene Getreidegrenze (Z2: 160 Tage
   Breibedarf der Esser des Tages) beträgt am ersten Tag eines neuen Dorfs rund 4.300 Garben; alles darüber verdirbt am
   Ende dieses Tages. A liegt immer darunter; B und C liegen im Winter weit darüber und verlieren den Überhang sofort
   (Mangeltage bis zur Ernte: A 64,6, B direkt 53,5, selbst mit vollständiger Kenntnis des Wachstums 53,4).
2. **Der Mangel neuer Dörfer hat zwei getrennte Ursachen** (Messwert): Gründungen Oktober bis Mai geraten vor der ersten
   Ernte in Mangel (10.843 von 10.857 Mangeltagen dieser Gründungen); Gründungen Juni bis September erst im folgenden
   Frühjahr, nach ihrer ersten eigenen Ernte (alle 4.491 Mangeltage). Beides entsteht, weil das Dorf in 30 Tagen von 14
   auf 227 Esser wächst und dieses Wachstum in FT3-3 nicht von der Versorgung abhängt.
3. **Eine Prognose des Wachstums bei der Gründung trifft nicht.** Ohne Kenntnis späterer Käufe liegt sie nach 30 Tagen
   bei 65 % der tatsächlichen Esser, nach 180 Tagen bei 25 %, nach einem Jahr bei 18 % (Median).
4. **Nach der ersten Ernte ist der Startvorrat bedeutungslos:** Vorrat am 1. Dezember und Mangel im zweiten Jahr sind bei
   allen Bemessungen gleich (Median der Differenz 0). Kein Dorf bleibt durch eine Startlücke dauerhaft im Mangel.
5. **Bestandsdörfer** (Aktivierung nach einem Jahr, 1.856 Esser) kommen mit A aus: höchstens 4 Mangeltage, die
   Prognose trifft auf 1 bis 2 %.
6. Gäste ändern nichts Messbares (+0,1 bis 0,3 Mangeltage); ein Missjahr wirkt viel stärker als jede Bemessung.

**Vorschlag:** E9 unverändert lassen und den Mangel des ersten Winters nicht über den Startvorrat lösen, sondern über die
Kopplung von Zuzug und Versorgung in FT4 (E1). Abschnitt „Empfehlung“ begründet das. Stephan hat am 21.12.2026 so
entschieden (oben).

## Aufbau der Messung (Annahmen)

| Bemessung | Anfangsvorrat (nur Getreide) |
| --- | --- |
| **A** | E9 wie beschlossen: Verbrauchstage des Gründungsmonats × Breibedarf der Esser des ersten Versorgungstags (2 Garben je Esser und Tag). |
| **B** | Wie A, aber mit der **prognostizierten** Esserzahl nach 30 Tagen. |
| **C** | 1,2 × kleinster Vorrat, mit dem die **Prognose** bis zur nächsten Ernte ohne Mangel bleibt. Bedarf und eigene Erzeugung werden dafür Tag für Tag mit dem Rechenkern gerechnet (Jahreszeit, Felder, Gebäude, Berufe, Getreidegrenze); keine Doppelzählung von Ernte und Vorrat, die 20 % Reserve einmal wie in der E9-Tabelle. |
| B* | Bezug: wie B mit den **tatsächlichen** Essern nach 30 Tagen. |
| C* | Bezug: wie C am **tatsächlichen** Verlauf (vollständige Kenntnis des Wachstums – im Spiel unmöglich). |
| C365 | Bezug: wie C, aber über das ganze erste Jahr. |

- **Prognose:** die Welt zum Ende des ersten Versorgungstags ohne spätere Käufe; Wachstum, Felder, Gebäude und Berufe
  folgen daraus mit der Zeit wie im Spiel. Mehr kann der Server bei der ersten Buchung nicht wissen.
- **Nächste Ernte:** Den Hauptertrag bringen Sommer und Herbst (Faktor 1,2 und 2,2); Winter (0,1) und Frühjahr (0,5)
  erzeugen wenig, dann zehrt das Dorf vom Lager. Gründung Oktober bis Mai: nächste Ernte = 1. Juni. Gründung Juni bis September: das Dorf erntet sofort; Ende der
  laufenden Ernte = 1. Dezember. Dieselbe Grenze zieht die E9-Tabelle (Juni bis September 0 Tage).
- **Ausgabe des Vorrats**, je Bemessung zweimal:
  - *direkt* – am ersten Tag in den Bestand gebucht, wie es E9 heute vorsieht; was über der Getreidegrenze liegt, verdirbt.
  - *geschützt* – **Modell, keine Regel:** der Vorrat liegt getrennt, verdirbt nicht und wird täglich nur so weit
    ausgegeben, dass der Bestand einen Tag Breibedarf deckt. Er wirkt also erst, wenn das eigene Getreide nicht reicht.
    Im Spiel gäbe es das nur mit einer neuen Regel an Buchung oder Kern.
- **Gäste:** getrennt mit und ohne (Antwort bei jedem Login freundlich, wie in der Gästemessung).
- **Ertrag:** normal, Missjahr 0,8 und 0,5 im ersten Jahr (Faktor auf alle Saisonerträge, wie FT3-2).
- **Umfang:** 14 Szenarien der FT3-2-Kalibrierung × 12 Gründungsmonate × 365 Tage (168 Dörfer, je 72 Ketten);
  2 Szenarien (Regelmäßig/Bauernmark/Kornland, Sparsam/Handwerk/Werkstatt) × 12 Monate × 730 Tage, darin zugleich das
  **Bestandsdorf**: Aktivierung nach 365 Tagen, ausgewertet bis Tag 730.
- Die Versorgung wirkt in der Simulation nicht auf das Wachstum zurück (wie in FT3-3).
- Wiederholbar: `E9_LAUF=365` bzw. `E9_LAUF=730`, `src/game/versorgung/kalibrierung/e9-neugruendung.test.ts`; Daten in
  `docs/ft3-3/e9-*.csv` (Beschreibung in `docs/ft3-3/README.md`).

## Messwerte

### Übersicht (168 Neugründungen, 365 Tage, ohne Gäste, Ertrag normal)

| Bemessung | Ausgabe | Anfangsvorrat (Garben, Median) | Mangeltage vor der Ernte (Mittel) | ungedeckter Bedarf vor der Ernte | am 1. Tag verdorben (Garben, Median) | Dörfer mit Mangel vor der Ernte | Mangeltage nach der Ernte (Mittel) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A | direkt | 480 | 64,6 | 28,9 % | 0 | 115 von 168 | 26,8 |
| B | direkt | 5.338 | 53,5 | 26,6 % | 1.421 | 93 | 26,8 |
| B | geschützt | 5.338 | 26,3 | 16,4 % | 0 | 66 | 26,8 |
| C | direkt | 4.872 | 53,7 | 26,7 % | 902 | 90 | 26,8 |
| C | geschützt | 4.872 | 30,1 | 17,2 % | 0 | 82 | 26,8 |
| B* | direkt | 8.409 | 53,4 | 26,6 % | 4.623 | 92 | 26,8 |
| B* | geschützt | 8.409 | 17,4 | 11,8 % | 0 | 34 | 26,8 |
| C* | direkt | 7.403 | 53,4 | 26,6 % | 3.040 | 89 | 26,8 |
| C* | geschützt | 7.403 | 0,0 | 0,0 % | 0 | 0 | 26,8 |
| C365 | geschützt | 5.114 | 30,1 | 17,2 % | 0 | 82 | 26,5 |

Der Median des Anfangsvorrats enthält die Monate Juni bis September (0). Mangel nach der Ernte betrifft nur Gründungen
Juni bis September und ist bei allen Bemessungen gleich.

### Zwölf Monatsprofile (je 14 Dörfer; ohne Gäste, Ertrag normal; Mediane, Mangeltage als Mittel)

| Gründung | Tage bis zur Ernte | Esser Tag 1 | Esser Tag 30 (Prognose / tatsächlich) | Bedarf bis zur Ernte (Mahlzeiten) | eigene Getreideerzeugung bis zur Ernte (Garben) | A | B | C | C* | Mangeltage vor der Ernte: A direkt / B geschützt / C geschützt / C* | ungedeckt vor der Ernte: A / B geschützt | erster Mangel (Tag, A) | Mangeltage nach der Ernte (alle) | Getreide am 1. Dezember (A) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Jan | 148 | 14 | 146 / 226 | 66.699 | 34.246 | 2.376 | 25.784 | 20.364 | 36.044 | 125,1 / 21,1 / 41,8 / 0 | 41,6 % / 8,1 % | 25 | 0 | 275.609 |
| Feb | 117 | 14 | 146 / 228 | 41.033 | 24.035 | 1.647 | 17.873 | 12.392 | 19.448 | 97,9 / 6,8 / 22,6 / 0 | 35,3 % / 3,0 % | 20,5 | 0 | 239.799 |
| Mär | 89 | 14 | 146 / 228 | 22.922 | 14.870 | 945 | 10.255 | 7.531 | 9.746 | 63,9 / 3,6 / 9,7 / 0 | 31,3 % / 2,0 % | 26 | 0 | 208.234 |
| Apr | 58 | 14 | 146 / 226 | 10.500 | 7.202 | 621 | 6.739 | 4.675 | 4.288 | 37,4 / 0,2 / 1,9 / 0 | 27,8 % / 0,0 % | 22,5 | 0 | 179.064 |
| Mai | 28 | 14 | 146 / 226 | 2.592 | 2.456 | 297 | 3.223 | 1.428 | 966 | 14,4 / 0 / 0 / 0 | 16,6 % / 0,0 % | 14,5 | 1,0 | 151.096 |
| Jun | 180 | 14 | 146 / 226 | 98.714 | 222.144 | 0 | 0 | 0 | 0 | 0,1 / 0,1 / 0 / 0 | 0 / 0 | 326 | 35,9 | 120.920 |
| Jul | 150 | 14 | 146 / 226 | 68.548 | 157.985 | 0 | 0 | 0 | 0 | 0,1 / 0,1 / 0 / 0 | 0 / 0 | 262 | 69,3 | 91.459 |
| Aug | 119 | 14 | 146 / 228 | 42.505 | 105.686 | 0 | 0 | 0 | 0 | 0,1 / 0,1 / 0 / 0 | 0 / 0 | 201 | 98,1 | 64.044 |
| Sep | 88 | 14 | 146 / 228 | 22.470 | 60.697 | 0 | 0 | 0 | 0 | 0 / 0 / 0 / 0 | 0 / 0 | 153 | 117,6 | 38.100 |
| Okt | 241 | 14 | 146 / 228 | 173.008 | 96.666 | 459 | 4.981 | 10.959 | 81.649 | 131,9 / 125,0 / 117,4 / 0 | 38,8 % / 36,2 % | 111 | 0 | 18.784 |
| Nov | 210 | 14 | 146 / 226 | 133.274 | 66.017 | 1.782 | 19.338 | 24.325 | 75.400 | 150,1 / 107,3 / 100,4 / 0 | 45,4 % / 32,3 % | 61 | 0 | 7.046 |
| Dez | 180 | 14 | 146 / 226 | 98.725 | 46.934 | 3.024 | 32.816 | 28.007 | 57.900 | 153,7 / 51,4 / 67,9 / 0 | 46,5 % / 16,8 % | 28 | 0 | 314.510 |

Garben und Mahlzeiten: eine Garbe ergibt als Brei eine halbe Mahlzeit, über Mühle und Backhaus eine ganze.
„Getreide am 1. Dezember“ ist der erste 1. Dezember nach der Gründung (für Oktober und November nach wenigen Wochen).

### Mangel nach Ursache (Summe der Mangeltage, 168 Dörfer, ohne Gäste, Ertrag normal)

| Gründung | Bemessung A: vor der Ernte | nach der ersten eigenen Ernte | mit C* (geschützt): vor der Ernte | nach der Ernte |
| --- | --- | --- | --- | --- |
| Oktober bis Mai (112 Dörfer) | 10.843 | 14 | 0 | 14 |
| Juni bis September (56 Dörfer) | 3 | 4.491 | 0 | 4.491 |

**Schluss** (Einteilung nach Ursachen seit 24.12.2026: Abschnitt „Eigenständiger Nachweis“): Bei Gründungen von Oktober bis Mai ist der Mangel ein Mangel der
Startausstattung im Verhältnis zum tatsächlichen Wachstum, also überwiegend wachstumsbedingt: ein ausreichend großer, geschützter Vorrat beseitigt ihn ganz. Bei Gründungen im Sommer ist er
saisonal: das Dorf wächst während seiner ersten Ernte von 14 auf rund 1.000 Esser und überwintert mit 1.000 bis 2.000
(erster Mangel zwischen Februar und Ende April, im Median 26.000 bis 67.000 ungedeckte Mahlzeiten bis Ende Mai). E9 ist für diesen Fall nicht gedacht.

### Prognose der Esser (Neugründung; Median des Verhältnisses Prognose zu tatsächlich, 192 Dörfer)

| Tag | 1 | 30 | 60 | 90 | 180 | 270 | 365 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Prognose / tatsächlich (Median, Spanne) | 1,00 | 0,65 (0,44–0,79) | 0,51 (0,25–0,67) | 0,48 (0,22–0,68) | 0,25 (0,11–0,38) | 0,21 (0,08–0,34) | 0,18 (0,07–0,30) |
| tatsächliche Esser (Median) | 14 | 227 | 349 | 432 | 1.072 | 1.458 | 2.004 |

Die Prognose zu rechnen kostet lokal 6,4 Sekunden je Dorf (bis 9,0), einmal bei der ersten Buchung.

### Gäste und Ertrag (168 Dörfer; Mangeltage vor / nach der Ernte, Mittel; ungedeckter Jahresbedarf)

| Bemessung | normal | Missjahr 0,8 | Missjahr 0,5 | Gäste: Mangeltage im Jahr ohne → mit |
| --- | --- | --- | --- | --- |
| A direkt | 64,6 / 26,8 (9,2 %) | 67,6 / 51,3 (17,4 %) | 86,1 / 160,5 (41,5 %) | 91,4 → 91,5 |
| B geschützt | 26,3 / 26,8 (7,1 %) | 31,2 / 50,7 (15,1 %) | 52,7 / 159,3 (39,2 %) | 53,1 → 53,2 |
| C geschützt | 30,1 / 26,8 (7,2 %) | 36,1 / 51,2 (15,4 %) | 57,5 / 160,5 (39,5 %) | 57,0 → 57,2 |
| C* geschützt | 0 / 26,8 (4,2 %) | 4,9 / 51,2 (11,4 %) | 31,3 / 160,5 (35,5 %) | 26,8 → 26,8 |

### Startgröße

Jede Neugründung beginnt beim Wachstum null; die Dörfer haben am ersten Tag 6 bis 22 Esser. Kleine (6–12) und größere
(18–22) Startdörfer unterscheiden sich kaum: 66,6 und 62,2 Mangeltage vor der Ernte mit A; der Vorrat C* liegt bei
6.903 und 7.396 Garben. Große Dörfer gibt es zu Beginn nur als Bestandsdörfer am Stichtag (unten).

### 730 Tage (24 Neugründungen)

| Bemessung | Mangeltage im 1. Jahr | im 2. Jahr | Dörfer mit Mangel im 2. Jahr | 2. Jahr nach Missjahr 0,5 im 1. Jahr |
| --- | --- | --- | --- | --- |
| A direkt | 92,5 | 2,2 | 3 von 24 | 63,9 |
| B geschützt | 56,1 | 1,8 | 3 | 63,9 |
| C geschützt | 62,2 | 2,1 | 3 | 63,9 |
| C* geschützt | 27,1 | 2,1 | 3 | 63,9 |

Vorrat am 1. Dezember: im Median kein Unterschied zwischen den Bemessungen (168 Dörfer). **Schluss:** Nach der ersten Ernte ist jede Bemessung gleich; kein Dorf bleibt durch die Startlücke im Mangel.
In FT3-3 hängt die Erzeugung nicht von der Versorgung ab; eine Abwärtsspirale ist hier nicht möglich und muss in FT4
geprüft werden.

### Drei Dorfverläufe (Regelmäßig, Bauernmark, Kornland; ohne Gäste, Ertrag normal)

Esser; Getreide im Lager (Garben, beim geschützten Vorrat einschließlich des Rests); ungedeckte Mahlzeiten seit der Gründung.

**Gründung 4. Januar** – A 2.962, B 26.546, C 20.208 Garben

| Tag | Esser | A direkt: Lager / ungedeckt | B geschützt | C geschützt |
| --- | --- | --- | --- | --- |
| 1 | 17 | 2.962 / 0 | 26.546 / 0 | 20.208 / 0 |
| 30 | 228 | 0 / 175 | 23.406 / 0 | 17.068 / 0 |
| 60 | 327 | 0 / 6.437 | 16.760 / 0 | 10.422 / 0 |
| 90 | 397 | 0 / 10.580 | 10.856 / 0 | 4.518 / 0 |
| 120 | 815 | 0 / 18.872 | 464 / 0 | 0 / 1.626 |
| 150 (1. Juni) | 1.029 | 34 / 27.710 | 34 / 4.126 | 34 / 10.464 |
| 240 | 1.446 | 34.620 / 27.710 | gleich | gleich |
| 365 | 2.318 | 217.124 / 27.710 | gleich | gleich |

**Gründung 4. Juli** – alle Bemessungen 0 Garben, alle Verläufe gleich

| Tag | 1 | 60 | 120 | 150 | 180 | 210 | 240 | 270 | 300 | 330 | 365 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Esser | 17 | 327 | 815 | 1.029 | 1.174 | 1.316 | 1.444 | 1.756 | 1.930 | 2.133 | 2.310 |
| Lager (Garben) | 9 | 3.884 | 45.124 | 81.228 | 54.774 | 21.207 | 0 | 0 | 0 | 0 | 22.973 |
| ungedeckt seit Gründung | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 11.979 | 33.948 | 57.677 | 58.364 |

**Gründung 4. Oktober** – A 623, B 5.179, C 11.692 Garben

| Tag | Esser | A direkt: Lager / ungedeckt | B geschützt | C geschützt |
| --- | --- | --- | --- | --- |
| 1 | 17 | 623 / 0 | 5.179 / 0 | 11.692 / 0 |
| 60 | 327 | 14.661 / 0 | 19.217 / 0 | 25.730 / 0 |
| 90 | 397 | 5.143 / 0 | 9.699 / 0 | 16.212 / 0 |
| 120 | 815 | 0 / 8.914 | 0 / 4.358 | 0 / 0 |
| 180 | 1.174 | 0 / 45.497 | 0 / 40.941 | 0 / 34.427 |
| 240 | 1.446 | 0 / 75.621 | 0 / 71.065 | 0 / 64.551 |
| 270 (Juli) | 1.756 | 12.786 / 75.650 | gleich, ungedeckt 71.094 | gleich, ungedeckt 64.580 |
| 365 | 2.310 | 165.865 / 75.650 | gleich | gleich |

### Bestandsdörfer am Stichtag (24 Dörfer, Aktivierung nach 365 Tagen, 365 Tage ausgewertet)

| Stichtag | Esser am 1. Tag (Median) | A (Garben) | Mangeltage: A direkt / B geschützt / C geschützt / C* | ungedeckt (A) | A mit Gästen | A, Missjahr 0,5 |
| --- | --- | --- | --- | --- | --- | --- |
| Jan | 1.860 | 327.448 | 0 / 0 / 0 / 0 | 0 % | 0 | 0 |
| Feb | 1.856 | 226.493 | 0 / 0 / 0 / 0 | 0 % | 0 | 53 |
| Mär | 1.856 | 129.955 | 0 / 0 / 0 / 0 | 0 % | 0 | 148 |
| Apr | 1.856 | 85.399 | 0 / 0 / 0 / 0 | 0 % | 0 | 177,5 |
| Mai | 1.856 | 40.843 | 0 / 0 / 0 / 0 | 0 % | 0 | 213 |
| Jun–Sep | 1.856 | 0 | 0 / 0 / 0 / 0 | 0 % | 0 | 246–246,5 |
| Okt | 1.856 | 63.121 | 4 / 2 / 0 / 0 | 0,34 % | 4 | 224 |
| Nov | 1.856 | 245.058 | 0 / 0 / 0 / 0 | 0 % | 0 | 129 |
| Dez | 1.856 | 415.856 | 0 / 0 / 0 / 0 | 0 % | 0 | 0 |

Die Prognose trifft bei Bestandsdörfern auf 1 bis 2 % (Esser nach 30 Tagen: 1,00; nach 365 Tagen: 0,99).

## Schlussfolgerungen

1. Die Getreidegrenze macht jede Erhöhung des direkt eingebuchten Startvorrats wirkungslos. Wer B oder C will, braucht
   eine zusätzliche Regel: einen Startvorrat außerhalb der Grenze (wie im Modell „geschützt“) oder eine Grenze, die sich
   am erwarteten statt am heutigen Bedarf ausrichtet. Das ist eine Änderung an Buchung oder Rechenkern, nicht nur an der
   E9-Formel.
2. Selbst geschützt und mit vollständiger Kenntnis des Wachstums (C*) bräuchte ein im Herbst gegründetes Dorf 58.000 bis
   82.000 Garben, das 19- bis 178-Fache von A. Diese Menge ernährt fast ausschließlich Zuwanderer, die das Dorf nicht
   selbst versorgen kann. Die tatsächliche Prognose erreicht davon nur einen Teil (C: 11.000 bis 28.000 Garben) und lässt
   Oktober- und Novembergründungen weiter 100 bis 117 Tage im Mangel.
3. Die kurze Prognose (B, 30 Tage) ist besser als die lange (C), weil die Prognose mit der Zeit immer weiter zurückfällt.
   B geschützt beseitigt den Mangel von Gründungen im April und Mai und senkt ihn im Januar bis März auf 4 bis 21 Tage.
4. Gründungen im Sommer haben vor der Ernte keinen Mangel; ihr Mangel im folgenden Frühjahr ist kein Problem der
   Startausstattung und wird von keiner der drei Bemessungen berührt.
5. Der Mangel des ersten Jahres ist in allen Fällen die Folge eines Wachstums, das in FT3-3 nicht von der Versorgung
   abhängt. Mit der Kopplung aus E1 (Zuzug nur bei Versorgungskapazität und ohne Engpass) soll dasselbe Dorf langsamer
   wachsen, statt Mangeltage anzusammeln (Vorgabe für FT4, nicht nachgewiesen).

## Empfehlung (Vorschlag vor der Entscheidung; angenommen am 21.12.2026)

**Für Neugründungen:** E9 (Bemessung A) unverändert lassen und den Mangel des ersten Winters nicht über den Startvorrat
lösen.

- Ein größerer Vorrat wirkt nur mit einer neuen Regel gegen die Getreidegrenze, beruht auf einer Prognose, die das
  Wachstum um ein Drittel bis vier Fünftel unterschätzt, und deckt selbst dann die Herbstgründungen nicht.
- Was ihn decken würde (C*), ist zum großen Teil Nahrung für Wachstum, das nicht aus dem Dorf selbst kommt.
- In FT3-3 hat der Mangel keine Wirkung. Er steht aber in jedem neuen Versorgungsbuch; das ist vor der Aktivierung bekannt
  zu machen.
- Die eigentliche Lösung ist die Kopplung in FT4 (E1). Dort ist mit A zu prüfen, dass ein im Winter gegründetes Dorf bis
  zur Ernte langsamer wächst, aber nicht stillsteht und nicht in eine Abwärtsspirale gerät.

**Verworfen am 21.12.2026 – Alternative, falls der Mangel schon vor FT4 vermieden werden sollte:** Bemessung B mit geschützter Ausgabe ist die wirksamste der
umsetzbaren Varianten (Mangeltage vor der Ernte im Mittel 64,6 → 26,3). Sie braucht eine neue Regel (Startvorrat
außerhalb der Getreidegrenze, Ausgabe nach Bedarf), die Prognose bei der ersten Buchung (lokal 6 bis 9 Sekunden) und
lässt Gründungen im Oktober und November weitgehend im Mangel.

**Für Bestandsdörfer am Stichtag** (nur Simulation, ein Jahr alte Dörfer; die Abnahme regelt `docs/ft3-3-e9-bestandspruefung.md`): E9 (A) genügt. Die Esserzahl ändert sich nach einem Jahr kaum noch, der Bestand liegt
unter der Grenze, und es gibt höchstens 4 Mangeltage (Stichtag im Oktober). Eine Prognose bringt nichts.

## Vorgelegte Fragen und Antworten (Stephan, 21.12.2026)

1. Bleibt E9 für Neugründungen bei Bemessung A? – **Ja.**
2. Wird der Mangel neuer Dörfer im ersten Winter bis FT4 hingenommen? – **Ja**, als Mess- und Buchungswert ohne Spieleffekt.
3. Startvorrat außerhalb der Getreidegrenze (Modell „geschützt“)? – **Nein, verworfen.**
4. Gilt für Bestandsdörfer A? – **Ja**, mit Prüfung an der realen Bestandsverteilung vor der Aktivierung.

## Grenzen und Unsicherheiten

- Die Simulation rechnet ein Dorf mit zwei Nachbarn und Käufen nach Profil, nicht die realen Dörfer. Spieler, die anders
  kaufen, wachsen anders; die Prognose verfehlt dann um einen anderen Faktor.
- Wachstum hängt in der Simulation wie in FT3-3 nicht von der Versorgung ab. Mit der Kopplung in FT4 sähe jeder Verlauf
  nach dem ersten Mangeltag anders aus.
- Das Modell „geschützt“ ist eine Annahme dieser Messung. Seine tägliche Ausgabe (ein Tag Breibedarf) ist eine von
  mehreren denkbaren Formen.
- „Nächste Ernte“ ist auf den 1. Juni bzw. 1. Dezember festgelegt; die Jahreszeiten gehen im Spiel über 14 Tage ineinander
  über.
- Bestandsdörfer sind hier ein Jahr alt (1.856 Esser). Ältere und kleinere reale Dörfer wurden nicht gerechnet; das leistet
  `docs/ft3-3-e9-bestandspruefung.md`.
- Die Rechenzeit der Prognose ist lokal gemessen, nicht auf dem Server.
