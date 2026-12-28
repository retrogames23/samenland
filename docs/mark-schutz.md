# Schutz der Mark: elf Felder, die dauerhaft frei bleiben

Beschluss Stephan, 28.12.2026. Auf jeder der elf öffentlichen Karten bleibt ein Feld von 72 × 52 Kacheln für die
Rittergeschichte „Die strittige Mark“ frei. Lage und Größe sind verbindlich: nicht verschieben, drehen oder spiegeln.
`lab` hat kein Feld.

| Karte       | Kennung     | x       | y       |
| ----------- | ----------- | ------- | ------- |
| Altenland   | `europe`    | 637–708 | 461–512 |
| Elbwerder   | `europe-2`  | 513–584 | 768–819 |
| Störwerder  | `europe-3`  | 543–614 | 591–642 |
| Weserau     | `europe-4`  | 360–431 | 541–592 |
| Wagrien     | `europe-5`  | 528–599 | 545–596 |
| Westeroog   | `us-west`   | 540–611 | 538–589 |
| Hallighörn  | `us-west-2` | 528–599 | 545–596 |
| Möwenwerder | `us-east`   | 552–623 | 454–505 |
| Boddenholm  | `us-east-2` | 551–622 | 604–655 |
| Sandwerder  | `asia`      | 690–761 | 317–368 |
| Moorgeest   | `asia-2`    | 552–623 | 454–505 |

## Die Regel im Spielcode

Eine Definition für Browser und Server: `src/game/mark-field.ts` (`MARK_NW`, `inMark`, `nearMark`). Keine Abfrage, kein
Stichtag, kein gespeicherter Zustand.

| Vorgang                            | Stelle            | Wirkung                                                                  |
| ---------------------------------- | ----------------- | ------------------------------------------------------------------------ |
| Gründung                           | `canPlant`        | unter 45 Kacheln Dorfmaß zum Feld Code `mark`; der Server prüft dasselbe |
| Wachstum, Straßen, Zwillingsbauten | `structureAt`     | eine Feldkachel trägt nie ein Bauwerk                                    |
| Kauf, Umsetzung, Gemeindebau       | `canPlaceSpecial` | `ground`, bei 2×2-Bauten auch für die drei Rückkacheln                   |
| Straße                             | `buildLink`       | eine Trasse durchs Feld entsteht nicht und wird nicht angeboten          |
| Karpfenteich der Fischerhütte      | `pondSpot`        | kein Teich im Feld                                                       |
| Kirsch- und Quittenbaum            | `saplingSpots`    | kein Platz im Feld                                                       |

Die Gründung ist damit auch gegen einen veränderten Client gesichert (Gründungszertifikat, Migration 0205), Gemeindebauten
über ihr Platzzertifikat (0180). Käufe, Umsetzungen und Pflanzungen schreibt der Client selbst in die Datenbank. Dafür
braucht es zusätzlich die Datenbanksperre aus Migration 0229 (`docs/mark-schutz-0229.md`), vorbereitet und nicht eingespielt.

## Bestand

Kein bestehendes Dorf, Gebäude, keine Straße und keine Pflanzung liegt im Feld oder näher, als die Regel erlaubt
(Export vom 27.12.2026, 23:14 UTC, 278 Dörfer). Belegte Kacheln heute sowie in einem und drei Jahren, 426 Straßen, 1.007
Dorfpaare und 220.953 zulässige Bauplätze sind mit und ohne Regel gleich. Vor der Veröffentlichung wird das mit einem
frischen lesenden Abgleich wiederholt; bei einer Abweichung wird angehalten und Stephan gefragt.

Neue Dörfer verlieren je Karte 3 bis 7 Prozent der bisher freien Gründungsplätze.

## Abgleich vor der Veröffentlichung

Nur lesend und nur auf Freigabe. Bei einer Abweichung anhalten und Stephan fragen; nichts verschieben oder löschen.

1. `docs/sql/mark-schutz/export.sql` mit einem schreibgeschützten Zugang ausführen, Ergebnis außerhalb des Repositorys ablegen.
2. `npx tsx scripts/mark-schutz/vergleich.ts <Arbeitskopie> <export.json> <ergebnis.json>` einmal mit einer Arbeitskopie des
   veröffentlichten Stands, einmal mit dem neuen Stand.
3. Soll: beide Ergebnisdateien bytegleich, beim neuen Stand „Befunde im oder am Feld: 0“.

## Tests

`src/game/mark-field.test.ts`: alle elf Karten mit allen Feldrändern, `lab`, Kartenwechsel, Gründung, fünf Jahre Wachstum,
Käufe samt 2×2, Umsetzung, Gemeindebau, Teich, Setzling, gefälschte Zeilen, Straßen, Meldung in acht Sprachen.

Ältere Testwelten lagen im oder am Feld von Altenland. `founding-check.test.ts` gründet das ferne Dorf jetzt außerhalb des
Schutzabstands. `steuersumme`, `e9-bestand` und `versorgungseingabe` rechnen die Karte von `scripts/chronik-120` ohne Feld,
weil ihre Sollwerte und Beispieldörfer zu genau dieser Karte gehören; Generator, Beträge und Erwartungen sind unverändert.
