# Geldschwemme nach D15 – Simulation über 730 Tage

**Überholt für den heutigen Stand (26.12.2026):** Die öffentlichen Läufe rechnen ohne Gemeindebauten und Stiftungen. Aktuell: [geldkreislauf-heute.md](geldkreislauf-heute.md).

Stand 30.11.2026, endgültige Kombination dieses PR: **Marktbrunnen 3 = ¼ Versorgungsbau, keine D10b-Wirkung**
(Windmühlenreihe/Hammerwerk ohne Bürgerwerk), übrige D15-Wirkungen unverändert.

Lokale Simulation (Engine `src/game/simulation`, nicht Teil dieses PR), Start 01.12.2026, 730 Tage, Korn/Hof.
Je Spielertyp vier Läufe: **öffentlich** (Regeln der öffentlichen Karten, ohne Gemeindebauten/Stiftungen) und
**Labor** (mit Gemeindebauten und Stiftungen), jeweils **alt** (vor D15) und **neu** (Variante F mit Raten und
Wirkungen). „Verfall“ = Einnahmen, die wegen voller Truhe verloren gehen (Spillover).

Neu gerechnet für diese Kombination: alle „neu“-Läufe, in denen Wirkungen greifen (Regelmäßig, Optimierer,
Vielspieler öffentlich und Labor; Gelegenheit Labor) sowie die Kontrollläufe. Unverändert übernommen: alle
„alt“-Läufe, Gelegenheit öffentlich und Sparsam (dort greift keine der geänderten Wirkungen; „alt“ = „neu“).
Gegenüber dem ersten Stand ändert sich nur Gelegenheit/Labor spürbar (Hansestadt Tag 340 → 410); die übrigen
Läufe weichen um höchstens einen Prozentpunkt ab.

## A. Bis zur Hansestadt (maßgeblich)

| Typ | Welt | Variante | Hansestadt (Tag) | Bruttoeinnahmen | Investiert | davon Monumente | Verfall | Rest |
|---|---|---|---:|---:|---:|---:|---:|---:|
| Gelegenheit | öffentlich | alt = neu | 490 | 1.083.804 | 10.300 | 0 | 97 % | 25.000 |
| Gelegenheit | Labor | alt | 440 | 947.914 | 598.474 | 0 | 34 % | 25.000 |
| Gelegenheit | Labor | neu | 410 | 844.951 | 544.546 | 0 | 33 % | 25.000 |
| Regelmäßig | öffentlich | alt | 480 | 1.179.507 | 39.780 | 23.400 | 95 % | 21.300 |
| Regelmäßig | öffentlich | neu | 410 | 910.572 | 622.280 | 605.900 | 29 % | 21.300 |
| Regelmäßig | Labor | alt | 430 | 1.025.804 | 700.143 | 25.758 | 31 % | 8.850 |
| Regelmäßig | Labor | neu | 400 | 899.018 | 857.095 | 306.528 | 5 % | 100 |
| Optimierer | öffentlich | alt | 480 | 1.165.383 | 39.780 | 23.400 | 95 % | 21.300 |
| Optimierer | öffentlich | neu | 410 | 897.727 | 622.280 | 605.900 | 30 % | 9.596 |
| Optimierer | Labor | alt | 430 | 1.009.611 | 689.732 | 25.636 | 30 % | 13.216 |
| Optimierer | Labor | neu | 400 | 885.443 | 841.982 | 301.629 | 5 % | 0 |
| Vielspieler | öffentlich | alt | 480 | 1.281.981 | 39.780 | 23.400 | 95 % | 21.300 |
| Vielspieler | öffentlich | neu | 400 | 951.268 | 622.280 | 605.900 | 33 % | 15.262 |
| Vielspieler | Labor | alt | 430 | 1.116.014 | 707.659 | 25.638 | 35 % | 21.300 |
| Vielspieler | Labor | neu | 400 | 983.429 | 921.757 | 345.628 | 6 % | 0 |
| Sparsam | öffentlich | alt = neu | 690 | 1.463.255 | 1.180 | 0 | 100 % | 1.200 |
| Sparsam | Labor | alt = neu | 690 | 1.470.621 | 156.087 | 0 | 89 % | 1.200 |

Alle Läufe erreichen die Hansestadt (Rang 5). Gelegenheit und Sparsam kaufen laut Profil keine Monumente.

**Ergebnis bis zur Hansestadt, nach Profil:**

- **Regelmäßig, Optimierer, Vielspieler – öffentlich:** Verfall 95 % → 29–33 %. Die Monumente binden rund
  606.000 Mark statt 23.400. Hansestadt 70–80 Tage früher (480 → 400–410), weil Dom und Klostergarten mehr
  Haushalte tragen.
- **Regelmäßig, Optimierer, Vielspieler – Labor:** Verfall 30–35 % → 5–6 %.
- **Gelegenheit:** öffentlich unverändert 97 %; Labor 34 % → 33 % (Stiftungen und Gemeindebauten binden Geld,
  D15 ändert daran fast nichts). Hansestadt im Labor 440 → 410 durch den Brunnen.
- **Sparsam:** öffentlich unverändert 100 %; Labor unverändert 89 %. Die Truhe (1.200 Mark) begrenzt.
- **Kontrollläufe öffentlich, wenn das Profil doch Monumente kauft:** Gelegenheit → Hansestadt Tag 420,
  Verfall 29 %. Sparsam (nur über Raten) → 197.200 Mark gebunden, Verfall 87 %.
- **Vergleich früher** (Robustheitsbericht 28.11., Regelmäßig): Hansestadt Tag 480–490. Die „alt“-Läufe hier
  bestätigen das.

**Zerlegung der Kapazitätswirkungen (bis zur Hansestadt):**

| Lauf | Variante | Hansestadt (Tag) | Verfall |
|---|---|---:|---:|
| Regelmäßig, öffentlich, neu | Dom und Klostergarten voll (Stand) | 410 | 29 % |
| | halbiert | 440 | 38 % |
| | ohne | 480 | 46 % |
| Gelegenheit, Labor, neu | Brunnen ¼ (Stand) | 410 | 33 % |
| | Brunnen ohne Wirkung | 440 | 34 % |
| | Brunnen als voller Versorgungsbau (verworfen) | 340 | 28 % |

## B. Nach der Hansestadt (nur zur Einordnung, außerhalb des Wirtschaftsumbaus)

Verfall über die gesamten 730 Tage:

| Typ | öffentlich alt | öffentlich neu | Labor alt | Labor neu |
|---|---:|---:|---:|---:|
| Gelegenheit | 98 % | 98 % | 40 % | 40 % |
| Regelmäßig | 97 % | 77 % | 38 % | 20 % |
| Optimierer | 97 % | 76 % | 38 % | 19 % |
| Vielspieler | 97 % | 78 % | 41 % | 23 % |
| Sparsam | 100 % | 100 % | 90 % | 90 % |

- Öffentlich kehrt der Überschuss nach den Monumenten zurück: 76–78 % bei Regelmäßig, Optimierer und
  Vielspieler; Gelegenheit bleibt bei 98 %, Sparsam bei 100 %.
- Im Labor fangen die Stiftungen als wiederkehrende Senke einen Teil ab: 19–23 % bei den drei aktiven
  Profilen, 40 % bei Gelegenheit, 90 % bei Sparsam.
- Früher (Robustheitsbericht, Regelmäßig, 730 Tage): 93 % ohne und 38 % mit Stiftungen.

## Bewertung und Vorschlag

Bis zur Hansestadt ist die Schwemme in öffentlichen Welten für Spieler, die Monumente bauen, deutlich
reduziert (95 % → rund 30 %), aber nicht beseitigt; für Spieler ohne Monumentkäufe wirkt D15 nicht.

1. **Gemeindebauten und Stiftungen öffentlich freischalten (P6) – offen, nicht Teil dieses PR.** Die
   Laborläufe bilden diesen Fall ab: bis zur Hansestadt 5–6 % bei Regelmäßig, Optimierer und Vielspieler,
   33 % bei Gelegenheit, 89 % bei Sparsam. Voraussetzungen: die fehlenden Grafiken und die
   Platzierungsentscheidung (`docs/assets-inventar.md`), der Stiftungs-Gegenwert.
2. **Dom und Klostergarten unverändert lassen.** Die frühere Hansestadt ist der Gegenwert der Monumente;
   halbiert stiege der Verfall auf 38 %.
3. **Sparsam:** kein Eingriff vorgeschlagen. Dort begrenzt die Truhe, nicht das Angebot an Senken.
