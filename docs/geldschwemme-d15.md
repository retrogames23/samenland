# Geldschwemme nach D15 – Simulation über 730 Tage

Stand 30.11.2026. Lokale Simulation (Engine `src/game/simulation`, nicht Teil dieses PR), Start 01.12.2026,
730 Tage, Korn/Hof. Je Spielertyp vier Läufe: **öffentlich** (Regeln der öffentlichen Karten, ohne
Gemeindebauten/Stiftungen) und **Labor** (mit Gemeindebauten und Stiftungen), jeweils **alt** (Preise und
Wirkungen vor D15) und **neu** (Variante F mit Raten, Wirkungen von Dom, Klostergarten, Universität,
Windmühlenreihe, Hammerwerk, Marktbrunnen 3). Maßgeblich ist die Spanne **bis zur Hansestadt**.
„Verfall“ = Einnahmen, die wegen voller Truhe verloren gehen (Spillover).

## Bis zur Hansestadt

| Typ | Welt | Variante | Hansestadt (Tag) | Bruttoeinnahmen | Investiert | davon Monumente | Verfall | Rest |
|---|---|---|---:|---:|---:|---:|---:|---:|
| Gelegenheit | öffentlich | alt = neu | 490 | 1.083.804 | 10.300 | 0 | 97 % | 25.000 |
| Gelegenheit | Labor | alt | 440 | 947.914 | 598.474 | 0 | 34 % | 25.000 |
| Gelegenheit | Labor | neu | 340 | 581.240 | 393.603 | 0 | 28 % | 22.179 |
| Regelmäßig | öffentlich | alt | 480 | 1.179.507 | 39.780 | 23.400 | 95 % | 21.300 |
| Regelmäßig | öffentlich | neu | 410 | 910.721 | 622.280 | 605.900 | 29 % | 21.300 |
| Regelmäßig | Labor | alt | 430 | 1.025.804 | 700.143 | 25.758 | 31 % | 8.850 |
| Regelmäßig | Labor | neu | 400 | 898.605 | 858.936 | 306.123 | 4 % | 100 |
| Optimierer | öffentlich | alt | 480 | 1.165.383 | 39.780 | 23.400 | 95 % | 21.300 |
| Optimierer | öffentlich | neu | 410 | 897.940 | 622.280 | 605.900 | 30 % | 9.596 |
| Optimierer | Labor | alt | 430 | 1.009.611 | 689.732 | 25.636 | 30 % | 13.216 |
| Optimierer | Labor | neu | 400 | 885.835 | 842.022 | 301.629 | 5 % | 0 |
| Vielspieler | öffentlich | alt | 480 | 1.281.981 | 39.780 | 23.400 | 95 % | 21.300 |
| Vielspieler | öffentlich | neu | 400 | 951.462 | 622.280 | 605.900 | 33 % | 15.262 |
| Vielspieler | Labor | alt | 430 | 1.116.014 | 707.659 | 25.638 | 35 % | 21.300 |
| Vielspieler | Labor | neu | 400 | 984.974 | 922.275 | 345.205 | 6 % | 0 |
| Sparsam | öffentlich | alt = neu | 690 | 1.463.255 | 1.180 | 0 | 100 % | 1.200 |
| Sparsam | Labor | alt = neu | 690 | 1.470.621 | 156.087 | 0 | 89 % | 1.200 |

Alle Läufe erreichen die Hansestadt (Rang 5). Gelegenheit und Sparsam kaufen laut Profil keine Monumente;
deshalb sind dort „alt“ und „neu“ in öffentlichen Welten identisch.

## Tag 730 (nach der Hansestadt, nur zur Einordnung)

| Typ | öffentlich alt | öffentlich neu | Labor alt | Labor neu |
|---|---:|---:|---:|---:|
| Gelegenheit | 98 % | 98 % | 40 % | 41 % |
| Regelmäßig | 97 % | 77 % | 38 % | 21 % |
| Optimierer | 97 % | 76 % | 38 % | 20 % |
| Vielspieler | 97 % | 78 % | 41 % | 24 % |
| Sparsam | 100 % | 100 % | 90 % | 90 % |

## Ergebnis

1. **Bis zur Hansestadt wirkt D15.** Wer Monumente baut, verliert in öffentlichen Welten statt 95 % noch
   29–33 % der Einnahmen; die Monumente binden rund 606.000 Mark statt 23.400. Mit Gemeindebauten und
   Stiftungen zusätzlich (Labor) bleiben 4–6 %.
2. **Früher (vor D15, Robustheitsbericht 28.11.):** Hansestadt Tag 480–490, Verfall über 730 Tage 93 % ohne
   und 38 % mit Stiftungen. Die „alt“-Läufe hier bestätigen das (95–97 % bzw. 38–41 %).
3. **Nach den Monumenten kehrt der Überschuss zurück** (öffentlich 76–78 % an Tag 730), weil öffentliche
   Welten danach keine wiederkehrende Senke haben. Das liegt jenseits der Hansestadt und damit außerhalb
   des Wirtschaftsumbaus.
4. **Wer keine Monumente kauft, behält die Schwemme** (Gelegenheit 97 %, Sparsam 100 %). Kontrollläufe:
   Gelegenheit mit Monumentkäufen → Hansestadt Tag 420, Verfall 29 %. Sparsam mit Monumentkäufen (Truhe
   1.200, nur über Raten) → 197.200 Mark gebunden, Verfall 87 %: dort begrenzt die Truhe, nicht das Angebot.
5. **Nebenwirkung: Die Kapazitätswirkungen beschleunigen den Aufstieg.** Öffentlich 480 → 400–410 Tage.
   Zerlegung (Regelmäßig, öffentlich, neu): Wirkungen von Dom und Klostergarten voll 410, halb 440,
   ohne 480 (Verfall dann 46 %). Marktbrunnen 3 allein (Gelegenheit, Labor): als voller Versorgungsbau 340,
   mit ¼ 410, ohne 440.

## Lösungsvorschlag

Die Schwemme ist bis zur Hansestadt in öffentlichen Welten deutlich, aber nicht ausreichend reduziert
(Ziel wäre unter 10 %). Der Rest lässt sich mit bereits gebauten Regeln schließen – keine neue Mechanik:

1. **Gemeindebauten und Stiftungen öffentlich freischalten (P6).** Die Laborläufe sind genau dieser Fall:
   Verfall bis zur Hansestadt 4–6 %, über 730 Tage 20–24 %. Stiftungen sind die einzige wiederkehrende
   Senke und fangen auch den Überschuss nach den Monumenten. Voraussetzung: die fünf fehlenden
   Gemeindebau-Grafiken (`docs/assets-inventar.md`) und die offene Entscheidung zum Stiftungs-Gegenwert.
2. **Marktbrunnen 3 auf ¼ Versorgungsbau setzen** (`FOUNTAIN_FOOD = 0.25`, eine Konstante, gleiche Größe
   wie der Klostergarten). Als voller Versorgungsbau bringt ein Bau für 24.000 Mark die Hansestadt 100 Tage
   früher – mehr als der Dom für 210.000 Mark. D5/K3a nennt keine Größe; der PR setzt wörtlich „einen
   Versorgungsbau“ um, bis das entschieden ist.
3. **Dom und Klostergarten unverändert lassen.** Die 70 Tage frühere Hansestadt sind der Gegenwert für
   rund 280.000 Mark und der Grund, die Monumente zu kaufen; halbiert stiege der Verfall auf 38 %.
4. **Sparsam/Gelegenheit:** kein Eingriff. Die Truhengröße ist dort die gewollte Grenze; Raten machen die
   Monumente bereits erreichbar.
