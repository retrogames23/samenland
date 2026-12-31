# FT3-3 – Anfangsvorrat (E9) für Neugründungen: Vergleich dreier Bemessungen

Stand 21.12.2026, Branch `ft3-3/ap2-tagesfunktion` (PR #203). Die E9-Formel, `versorgungstag.ts`, der Rechenkern und die
FT3-2-Parameter sind unverändert. Dieses Dokument bleibt die Entscheidungsgrundlage der folgenden Entscheidung.

**Beschlossen am 29.12.2026, im Code veröffentlicht (`e76ca6b3`), Migration 0228 zurückgestellt und nicht eingespielt:** Korrektur auf 45 Tage, weil wirkliche Dörfer ohne Käufe das Kriterium verfehlten, siehe [Abschnitt 0](ft4-e1-schonfrist.md).
**Seit 26.12.2026 gilt eine Schonfrist** von 30 Tagen, im Herbst bis zum nächsten Monatsersten (Stephan). Mit der umgesetzten Regel neu gerechnet: 0 von 5.110 Fällen für 2027, das Kriterium für Neugründungen ist rechnerisch erfüllt.
E9 ist seit 29.12.2026 formal abgenommen ([Umfang und Einschränkungen](ft3-3-e9-bestandspruefung.md)). Ergebnis: [ft4-e1-schonfrist.md](ft4-e1-schonfrist.md). Die Zahlen unten gelten ohne Schonfrist.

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

Bemessung A, 14 Szenarien je Monat, 365 Tage, Normaljahr, ohne Gäste. Mangel aus dem Messlauf vom 21.12.; neu ist die Gegenrechnung ohne Wachstum: Verglichen wird mit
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

**Diese Tabelle ist die vollständige Wachstumssimulation. Sie zeigt weiterhin alle tatsächlichen Mangelfälle:** In jedem Gründungsmonat gerät jedes der
14 simulierten Dörfer im ersten Jahr in Mangel. **Bis FT4 haben diese Mangelfälle keine Folgen im Spiel;** sie sind Mess- und Buchungswerte.

### Bestehenskriterium (Stephan, 24.12.2026)

**Die Startausstattung muss im Normaljahr für alle zwölf Gründungsmonate ohne Wachstum ausreichen.**

| Ergebnis der Gegenrechnung ohne Wachstum | Einordnung | E9-Abnahme |
| --- | --- | --- |
| kein Mangel | FT4-Befund, sofern mit Wachstum Mangel entsteht | kein Hindernis (Beschluss vom 21.12.2026) |
| Mangel, mit Wachstum mehr | E9-relevant, zusätzlich FT4-Anteil | Hindernis, bis behoben oder von Stephan ausdrücklich akzeptiert |
| Mangel, mit Wachstum nicht mehr | E9-relevant | ebenso |

Eine Toleranzgrenze gibt es nicht: Auch der kleinste Mangel ohne Wachstum zählt.

### Ergebnis: Kriterium nicht erfüllt, 36 von 168 Fällen bei Gründung am 4. des Monats im Jahr 2027

**Geltung:** Die 36 sind kein allgemeines Ergebnis. An den übrigen Gründungstagen des Jahres 2027 (1. bis 30.) sind es 36 bis 45 von 168, am 4. des Monats in den
Kalenderjahren 2025 und 2028 je 34. Bei der Nachprüfung am 24.12.2026 sind die Werte **ohne** Wachstum neu gerechnet und bestätigt worden, auch mit einer zweiten Rechnung ohne
Spielcode. Die Messwerte **mit** Wachstum aus dem Lauf vom 21.12. wurden dabei nicht neu gerechnet.

| Bisherige Gruppe | Fälle | Mangel auch ohne Wachstum | Einordnung |
| --- | --- | --- | --- |
| nur Wachstum | 132 | 0 | FT4-Befund, kein Hindernis |
| Startausstattung und Wachstum | 35 | **35** | E9-relevant, zusätzlich FT4-Anteil |
| nur Startausstattung | 1 | **1** | E9-relevant |

Keiner der 35 gemeinsamen Fälle wird durch die Gegenrechnung zum reinen FT4-Befund. Das folgt aus der Einteilung: „gemeinsam“ hieß schon vorher, dass auch dem
stehenden Dorf etwas fehlt.

| Gründung am 4. | FT4-Befund | E9-relevant | ungedeckt ohne Wachstum (Mahlzeiten) | Anteil am ungedeckten Bedarf mit Wachstum | Gegenprobe: betroffen bei Gründung am Ersten | am Monatsletzten | Spanne aller Tage |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Jan | 11 | **3** | 638,6 | 0,2 % | 3 | 0 | 0–3 |
| Feb | 11 | **3** | 578,0 | 0,3 % | 3 | 1 | 1–3 |
| Mär | 11 | **3** | 947,3 | 0,9 % | 4 | 1 | 1–4 |
| Apr | 11 | **3** | 1.102,0 | 2,7 % | 4 | 1 | 1–4 |
| Mai | 11 | **3** | 1.276,1 | 7,6 % | 4 | 1 | 1–4 |
| Jun | 12 | **2** | 1.471,7 | 0,4 % | 3 | 2 | 2–3 |
| Jul | 12 | **2** | 1.579,3 | 0,3 % | 2 | 2 | 2–2 |
| Aug | 12 | **2** | 1.690,9 | 0,2 % | 2 | 3 | 2–3 |
| Sep | 11 | **3** | 2.037,1 | 0,2 % | 3 | 5 | 3–5 |
| Okt | 10 | **4** | 2.943,8 | 0,3 % | 3 | 14 | 3–14 |
| Nov | 10 | **4** | 2.085,0 | 0,3 % | 4 | 14 | 4–14 |
| Dez | 10 | **4** | 895,0 | 0,1 % | 4 | 0 | 0–4 |

**Achtung, der Gründungstag entscheidet mit.** Der Messlauf gründet immer am 4. des Monats. Die Gegenprobe rechnet dasselbe erste Dorf für jeden Tag des Jahres: Bei
Gründung **ab dem 27. Oktober und ab dem 17. November bis Monatsende sind alle 14 Dörfer betroffen**, weil E9 im
ganzen Monat gleich ist, ein spät gegründetes Dorf aber weniger eigene Herbsternte einbringt. Von den 168 Paaren aus Dorf und Monat haben 63 mindestens einen Gründungstag mit
Mangel ohne Wachstum. Die 36 sind also der Befund des Messlaufs, keine Obergrenze.

### Aufschlüsselung der 0,3 Prozent

- **Rechnung:** 17.244,8 von 5.695.182 ungedeckten Mahlzeiten aller 168 Gründungen, also 0,30 %. **Der Vergleich täuscht:** Oben steht ein stehendes Dorf mit 10 bis 22
  Essern, unten ein Dorf, das auf rund 2.000 Esser wächst. Am eigenen Jahresbedarf der betroffenen Dörfer gemessen fehlen 0,1 bis 20,8 %.
- **Ressource:** Es fehlt Getreide. Alle vier Dörfer haben am ersten Tag weder Fischer, Jäger noch Bäcker und erzeugen keinen Käse; einzige Nahrung ist Brei. An jedem Mangeltag
  sind alle Vorräte am Abend leer. Eine Mahlzeit entspricht 2 Garben, zusammen fehlen also 34.490 Garben.
- **Zeit:** bei drei Dörfern zwischen dem 10. März und dem 2. Juni, vor der Ernte. Bei S-Korn von Februar bis zum 25. August.

| Dorf | Szenario (Profil, Satzung, Standort) | Esser | Feldkacheln | Fälle | Mangeltage | ungedeckt (Mahlzeiten) | Mangel im zweiten Jahr |
| --- | --- | --- | --- | --- | --- | --- | --- |
| S-Korn | sparsam, Bauernmark, Kornland | 22 | 6 | 12 von 12 | 114–200 | 12.944,6 | alle 12, je 189 oder 190 Tage |
| R-Fluss | regelmäßig, Handel, Flussstandort | 18 | 6 | 12 von 12 | 3–85 | 2.743,4 | 5 Fälle, je 3 Tage |
| R-Korn | regelmäßig, Bauernmark, Kornland | 17 | 6 | 9 von 12 | 6–66 | 1.460,8 | keiner |
| G-Werk | Gelegenheit, Handwerk, Werkstatt | 10 | 9 | 3 von 12 | 4–17 | 96,0 | keiner |

**S-Korn ist kein reines Startproblem.** Seine 6 Feldkacheln bringen im Jahr rund 13.100 Garben, sein Bedarf liegt bei 16.060. Es kann sich ohne neue Felder nie selbst
versorgen; der Mangel kehrt im zweiten Jahr wieder. Auf dieses Dorf entfallen 75 % der fehlenden Menge. Nach dem Kriterium bleiben seine 12 Fälle trotzdem
E9-relevant; ob das anders zu werten ist, entscheidet Stephan.

Alle 36 Fälle, Gründung am 4. des Monats (Mangelzeiten als Datum, erstes Jahr; bei zwei Zeiträumen liegt der zweite im Folgejahr):

| Dorf | Gründung | E9 (Garben) | Mangel | erster Mangel (Tag) | Mangeltage | ungedeckt (Mahlzeiten) | entspricht Garben | Anteil am eigenen Jahresbedarf | Mangeltage im 2. Jahr | ungedeckt mit Wachstum | FT4-Anteil |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R-Korn | Jan | 2.992 | 20.5.–1.6. | 137 | 13 | 75,7 | 151 | 1,2 % | 0 | 27.709 | ja |
| R-Korn | Feb | 2.074 | 22.5.–1.6. | 108 | 11 | 63,5 | 127 | 1,0 % | 0 | 14.110 | ja |
| R-Korn | Mär | 1.190 | 17.5.–1.6. | 75 | 16 | 103,5 | 207 | 1,7 % | 0 | 6.488 | ja |
| R-Korn | Apr | 782 | 22.5.–1.6. | 49 | 11 | 57,5 | 115 | 0,9 % | 0 | 2.753 | ja |
| R-Korn | Mai | 374 | 27.5.–1.6. | 24 | 6 | 21,5 | 43 | 0,3 % | 0 | 401 | ja |
| R-Korn | Sep | 0 | 15.5.–1.6. | 255 | 18 | 119,9 | 240 | 1,9 % | 0 | 82.970 | ja |
| R-Korn | Okt | 578 | 28.3.–1.6. | 177 | 66 | 503,9 | 1.008 | 8,1 % | 0 | 75.648 | ja |
| R-Korn | Nov | 2.244 | 13.4.–1.6. | 162 | 50 | 371,5 | 743 | 6,0 % | 0 | 64.031 | ja |
| R-Korn | Dez | 3.808 | 12.5.–1.6. | 161 | 21 | 143,7 | 287 | 2,3 % | 0 | 46.082 | ja |
| R-Fluss | Jan | 3.168 | 15.5.–2.6. | 132 | 19 | 137,4 | 275 | 2,1 % | 3 | 25.747 | ja |
| R-Fluss | Feb | 2.196 | 17.5.–2.6. | 103 | 17 | 121,2 | 242 | 1,8 % | 3 | 13.120 | ja |
| R-Fluss | Mär | 1.260 | 12.5.–2.6. | 70 | 22 | 159,2 | 318 | 2,4 % | 3 | 6.338 | ja |
| R-Fluss | Apr | 828 | 20.5.–2.6. | 47 | 14 | 94,2 | 188 | 1,4 % | 3 | 2.586 | ja |
| R-Fluss | Mai | 396 | 26.5.–2.6. | 23 | 8 | 40,2 | 80 | 0,6 % | 3 | 379 | ja |
| R-Fluss | Jun | 0 | 31.5.–2.6. | 363 | 3 | 5,9 | 12 | 0,1 % | 0 | 27.126 | ja |
| R-Fluss | Jul | 0 | 18.5.–2.6. | 320 | 16 | 110,4 | 221 | 1,7 % | 0 | 45.229 | ja |
| R-Fluss | Aug | 0 | 5.5.–2.6. | 276 | 29 | 222,0 | 444 | 3,4 % | 0 | 58.652 | ja |
| R-Fluss | Sep | 0 | 16.4.–2.6. | 226 | 48 | 392,6 | 785 | 6,0 % | 0 | 67.021 | ja |
| R-Fluss | Okt | 612 | 10.3.–2.6. | 159 | 85 | 729,6 | 1.459 | 11,1 % | 0 | 65.618 | ja |
| R-Fluss | Nov | 2.376 | 3.4.–2.6. | 152 | 61 | 517,2 | 1.034 | 7,9 % | 0 | 57.940 | ja |
| R-Fluss | Dez | 4.032 | 6.5.–2.6. | 155 | 28 | 213,4 | 427 | 3,2 % | 0 | 42.954 | ja |
| S-Korn | Jan | 3.872 | 1.5.–25.8. | 118 | 117 | 425,5 | 851 | 5,3 % | 190 | 26.564 | ja |
| S-Korn | Feb | 2.684 | 4.5.–25.8. | 90 | 114 | 393,3 | 787 | 4,9 % | 190 | 14.660 | ja |
| S-Korn | Mär | 1.540 | 2.5.–25.8., 18.2.–2.3. | 60 | 130 | 684,6 | 1.369 | 8,5 % | 189 | 7.963 | ja |
| S-Korn | Apr | 1.012 | 12.5.–25.8., 18.2.–2.4. | 39 | 151 | 950,3 | 1.901 | 11,8 % | 189 | 3.183 | ja |
| S-Korn | Mai | 484 | 22.5.–25.8., 18.2.–2.5. | 19 | 171 | 1.214,3 | 2.429 | 15,1 % | 189 | 478 | nein |
| S-Korn | Jun | 0 | 4.6.–25.8., 18.2.–2.6. | 1 | 189 | 1.465,8 | 2.932 | 18,3 % | 189 | 5.277 | ja |
| S-Korn | Jul | 0 | 4.7.–25.8., 18.2.–2.7. | 1 | 189 | 1.468,9 | 2.938 | 18,3 % | 189 | 18.589 | ja |
| S-Korn | Aug | 0 | 4.8.–25.8., 18.2.–2.8. | 1 | 189 | 1.468,9 | 2.938 | 18,3 % | 189 | 32.465 | ja |
| S-Korn | Sep | 0 | 15.2.–25.8. | 165 | 193 | 1.524,6 | 3.049 | 19,0 % | 189 | 44.329 | ja |
| S-Korn | Okt | 748 | 8.2.–25.8. | 128 | 200 | 1.673,6 | 3.347 | 20,8 % | 189 | 51.981 | ja |
| S-Korn | Nov | 2.904 | 7.3.–25.8. | 125 | 172 | 1.141,3 | 2.283 | 14,2 % | 189 | 50.861 | ja |
| S-Korn | Dez | 4.928 | 23.4.–25.8. | 142 | 125 | 533,5 | 1.067 | 6,6 % | 189 | 42.662 | ja |
| G-Werk | Okt | 340 | 20.5.–31.5. | 230 | 12 | 36,6 | 73 | 1,0 % | 0 | 68.498 | ja |
| G-Werk | Nov | 1.320 | 15.5.–31.5. | 194 | 17 | 55,0 | 110 | 1,5 % | 0 | 60.387 | ja |
| G-Werk | Dez | 2.240 | 28.5.–31.5. | 177 | 4 | 4,4 | 9 | 0,1 % | 0 | 44.749 | ja |

Tägliche Auflösung aller Gründungstage, Ursachen und Lösungswege: `docs/ft3-3-e9-entscheidungsvorlage.md` (reine Vorlage, nichts entschieden).

### Grenzen

- Ein Dorf, das am ersten Tag stehen bleibt, gibt es im Spiel nicht. Mit dem Wachstum steht auch der Feldbau still; das macht die Gegenrechnung streng.
- 14 Szenarien, keine wirklichen Dörfer. Ergänzend zeigt die Rückschau über den Export vom 21.12. (vorläufig, Datenqualität offen): Bei 100 von 271 wirklichen
  Gründungen (Oktober 18 von 24, November 77 von 189, Dezember 5 von 58) fehlte bis zum 1. Juni auch ohne Wachstum etwas.
- Daten: `docs/ft3-3/e9-ursache-365.csv`, `e9-ohne-wachstum-mangelzeiten.csv` (Lauf `E9_LAUF=ursache`); jeder Gründungstag in `e9-entscheidung-gruendungstage.csv` (Lauf `E9_LAUF=entscheidung`, `e9-neugruendung.test.ts`).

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
