# FT4 E1 – Zuzug an die Versorgung koppeln

Stand 25.12.2026. Erster Umsetzungsschritt zu den [verbindlichen Vorgaben](ft4-e1-vorgaben.md) und Beschluss E1. **Nicht verdrahtet:** kein Schalter, keine Migration,
keine Spielwirkung. E9, Parameter und Rechenkern sind unverändert.

## Regel (`src/game/versorgung/zuzug.ts`)

Je Dorftag wird entschieden, wie viele Haushalte das Dorf am Tagesende haben darf. Eine Familie zieht zu, wenn alles zugleich gilt:

1. **Kurve B:** nicht mehr Haushalte, als die beschlossene Wachstumskurve vorsieht.
2. **Versorgungskapazität und kein Engpass:** Mit der neuen Familie, dem heutigen Bestand und den heutigen Feldern, Gebäuden und Berufen bleibt das Dorf im Normaljahr zwei Jahre
   ohne ungedeckten Bedarf. Die beschlossene Reserve von 20 % ist eingerechnet. Das erste Jahr zeigt einen Engpass vor der Ernte, das zweite ein dauerhaftes Defizit.
3. **Freie Wohnung** in der festen Reihenfolge des Haushaltsverzeichnisses.

Niemand wird verdrängt: Fehlt Nahrung, zieht nur niemand zu. Wer am ersten Versorgungstag da ist, bleibt. Nahrung entsteht nirgends zusätzlich.

**Anschluss:** `Seed.zuzug` hält die Zulassungen (Zeitpunkt, Haushalte). `households.ts` begrenzt damit das Verzeichnis, also auch Einwohner, Steuer und Rang. Ohne Eintrag bleibt alles wie
bisher. Neue Zulassungen gelten ab dem Tagesende, Vergangenes ändert sich nicht (W2).

## Messung

Simulation, Normaljahr, Kornland, Bauernmark, Gründung am 4. des Monats 2027, 365 Tage, Takt „kurve“. „Vorher“ ist der Messlauf ohne Kopplung vom 21.12.
(`ft3-3/e9-ursache-365.csv`). Mangel als Tage / ungedeckte Mahlzeiten, Haushalte an Tag 90 / 180 / 365, Stillstand als längste Folge von Tagen ohne Zuzug.

| Gründung | Regelmäßig: Mangel vorher | mit Kopplung | Haushalte | Stillstand | Sparsam: Mangel vorher | mit Kopplung | Haushalte | Stillstand |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Jan | 119 / 27.709 | 0 / 0 | 17 / 148 / 668 | 35 | 123 / 26.564 | 0 / 0 | 18 / 149 / 496 | 54 |
| Feb | 93 / 14.110 | 0 / 0 | 17 / 330 / 669 | 35 | 95 / 14.660 | 0 / 0 | 20 / 311 / 496 | 24 |
| Mär | 59 / 6.488 | 0 / 0 | 48 / 383 / 669 | 47 | 64 / 7.963 | 0 / 0 | 54 / 311 / 496 | 18 |
| Apr | 34 / 2.753 | 0 / 0 | 139 / 414 / 659 | 10 | 36 / 3.183 | 0 / 0 | 140 / 311 / 496 | 12 |
| Mai | 12 / 401 | 0 / 0 | 143 / 414 / 637 | 12 | 13 / 478 | 0 / 0 | 166 / 311 / 496 | 7 |
| Jun | 46 / 36.592 | 0 / 0 | 143 / 369 / 601 | 64 | 14 / 5.277 | 1 / 3 | 166 / 311 / 496 | 4 |
| Jul | 83 / 58.364 | 0 / 0 | 143 / 247 / 508 | 104 | 41 / 18.589 | 1 / 1 | 166 / 255 / 496 | 49 |
| Aug | 109 / 74.445 | 0 / 0 | 143 / 156 / 512 | 72 | 78 / 32.465 | 1 / 1 | 166 / 179 / 496 | 66 |
| Sep | 129 / 82.970 | 0 / 0 | 90 / 94 / 570 | 134 | 106 / 44.329 | 0 / 0 | 113 / 118 / 496 | 106 |
| Okt | 135 / 75.648 | 0 / 0 | 29 / 32 / 540 | 133 | 126 / 51.981 | 0 / 0 | 28 / 34 / 496 | 96 |
| Nov | 149 / 64.031 | 98 / 1.701 | 14 / 14 / 600 | 192 | 142 / 50.861 | 17 / 288 | 16 / 20 / 496 | 61 |
| Dez | 147 / 46.082 | 97 / 1.331 | 11 / 15 / 637 | 153 | 152 / 42.662 | 0 / 0 | 15 / 49 / 496 | 38 |

Zusammen sinkt der ungedeckte Bedarf um 99,6 %, die Zahl der Mangeltage von 2.105 auf 215.

**Acht weitere Spielweisen und Standorte, Gründung im Oktober:** 0 bis 80 Mangeltage, höchstens 1.505 ungedeckte Mahlzeiten, nach einem Jahr 458 bis 536 Haushalte.

**Missjahre und Bestandsdorf (regelmäßig, sofern nicht anders genannt):**

| Lauf | Mangeltage | davon im 2. Jahr | Haushalte am Ende |
| --- | --- | --- | --- |
| Gründung Januar, erstes Jahr 0,8, 730 Tage | 103 | 49 | 1.098 |
| Gründung Juli, erstes Jahr 0,5, 730 Tage | 243 | 0 | 1.098 |
| Gründung Oktober, erstes Jahr 0,5, 730 Tage | 253 | 23 | 1.068 |
| Bestandsdorf (gegründet Juli), Versorgung ab Tag 150, 500 Tage | 0 | 0 | 880 |
| Bestandsdorf „sparsam“, dazu Ertrag 0,5 bis Tag 365, 500 Tage | 64 | 0 | 583 |

## Stand der neun Vorgaben

| Nr. | Vorgabe | Stand |
| --- | --- | --- |
| 1 | Zuzug nach Versorgungskapazität | umgesetzt |
| 2 | kein dauerhafter Stillstand | in allen Läufen wächst das Dorf nach der Pause weiter |
| 3 | keine Abwärtsspirale | in allen Läufen erholt sich das Dorf, auch nach Ertrag 0,5 |
| 4 | keine Vertreibung | Haushaltszahl sinkt in keinem Lauf |
| 5 | keine künstliche Nahrung | keine neue Quelle; Erhaltungsprüfung des Rechenkerns gilt |
| 6 | Missjahre 0,8 und 0,5 | stabil in vier Läufen, mit Mangeltagen; breiterer Nachweis offen |
| 7–9 | zwölf Gründungsmonate, Sommer, Herbst und Winter | gerechnet; Restmangel bei Gründung im November und Dezember |

**Das ist keine Abnahme von FT4.** Der Nachweis beruht auf einzelnen Simulationen, nicht auf echten Dörfern.

## Offen

1. **Entscheidung von Stephan: Takt nach einer Pause.** Beide Fassungen sind umgesetzt (`TAKT`):

   | Gründung | Fassung | höchster Zuzug an einem Tag | Haushalte nach 365 Tagen | Handelsstadt (Rang 4) an Tag |
   | --- | --- | --- | --- | --- |
   | Januar | „kurve“: weiter im Tempo der Kurve ab der heutigen Größe | 16 | 668 | 280 |
   | Januar | „nachholen“: sofort auffüllen | 188 | 736 | 260 |
   | Oktober | „kurve“ | 7 | 540 | nicht in 365 |
   | Oktober | „nachholen“ | 291 | 736 | 260 |

   Bis zur Entscheidung ist „kurve“ voreingestellt.
2. **Langer Winter:** Ein im Herbst gegründetes Dorf bleibt bis zum Frühsommer klein, im längsten Fall 218 Tage ohne Zuzug (Normaljahr). Das folgt aus E1 und E9.
3. **Leere Häuser:** Der Dorfplan baut weiter nach Kurve B, auch wenn niemand zuzieht. Die leeren Betriebe ziehen Arbeitskräfte ab: In einem Novemberlauf verlor das Dorf
   seinen einzigen Bäcker, daher der Restmangel. Nächster Schritt: Der Plan baut nach den zugelassenen Haushalten.
4. **Speichern und Lesen:** Die Zulassung muss je Dorf gebucht und für alle lesbar sein, weil jeder fremde Dörfer sieht. Braucht eine Migration und eine Regel für Dörfer, deren Besitzer lange nicht da war.

Messlauf: `src/game/versorgung/kalibrierung/zuzug-lauf.ts`.
