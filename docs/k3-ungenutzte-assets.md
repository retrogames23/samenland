# K3, Auftrag 1: ungenutzte Bilder aus Build und Vorladen

Stand: 15.12.2026, auf `main` `191caa4c`. Grundlage ist der K3-Audit vom selben Tag.

## Was sich ändert

`src/game/assets.ts` nimmt mit einem Muster jede `.webp`- und `.png`-Datei unter `sprites/` und `terrain/`. Was das
Muster trifft, wird in die Seite gebaut und (außer Nachtebenen und Wild) bei jedem ersten Besuch geladen. 40 dieser
Dateien verwendet keine Codestelle. Sie stehen jetzt als Ausschlüsse im Muster: Sie bleiben im Repository, werden aber
nicht mehr gebaut und nicht mehr vorgeladen.

Sonst ändert sich nichts: keine Grafik, keine Zeichenlogik, keine Reihenfolge des Vorladens, nichts an der Stube.

|                                     | vorher        | nachher       |
| ----------------------------------- | ------------- | ------------- |
| Dateien im Build (`.output/public`) | 649, 51,90 MB | 609, 44,05 MB |
| Bilder des Vorlade-Musters im Build | 478           | 438           |
| Kaltstart, Requests über das Netz   | 589           | 549           |
| Kaltstart, übertragen               | 40,49 MB      | 32,63 MB      |

Einsparung je Kaltstart: 7,86 MB (19,4 %) und 40 Requests. Der Audit hatte 7,85 MB erwartet; der Unterschied sind die
Kopfzeilen der 40 Antworten.

## Prüfung vor der Umsetzung

Für jede der 40 Dateien einzeln geprüft, über alle Textdateien des Repositorys (Quelltext mit Tests, Skripte,
Dokumentation, Migrationen, Konfiguration):

| Weg zu einem Bild                                           | Ergebnis                                                                                                                                                                                                                                    |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| direkter Import (`@/assets/…`, relativ)                     | keine der 40                                                                                                                                                                                                                                |
| `import.meta.glob`                                          | zwei Stellen im Projekt: `assets.ts` (dieses Muster) und `decisions.ts` (nur `encounters/`)                                                                                                                                                 |
| andere dynamische Importe, `new URL(…)` auf Bilder          | keine im Projekt                                                                                                                                                                                                                            |
| zusammengesetzte Pfade (`sprites/${…}`, `+ ".webp"`)        | keine im Projekt                                                                                                                                                                                                                            |
| Pfade als Zeichenkette außerhalb von Importen, CSS `url(…)` | keine                                                                                                                                                                                                                                       |
| `public/`                                                   | enthält nur Favicon, Touch-Icon, `robots.txt` und Tierlaute                                                                                                                                                                                 |
| Nennung in Tests, Skripten, Dokumentation                   | keine der 40                                                                                                                                                                                                                                |
| Ausweichbilder                                              | Rückgriffe gibt es nur zwischen importierten Bildern (eine Hausvariante fällt auf das Grundbild derselben Art zurück); ein Gebäude ohne geladenes Bild wird nicht gezeichnet, bis sein Bild da ist. Keines der 40 ist Ziel eines Rückgriffs |
| Jahreszeit, Tageszeit, Zoom                                 | werden gerechnet; die Nachtebenen sind eigene, importierte Dateien und nicht unter den 40                                                                                                                                                   |
| Stube und andere Sonderansichten                            | `Stube.tsx` importiert jede ihrer Dateien einzeln; `seat.png` ist nicht darunter                                                                                                                                                            |

Zusätzlich über den fertigen Build geprüft, weil das jeden Codepfad einschließt:

- Im Build tragen Bilddateien einen Inhalts-Hash im Namen. Ein zur Laufzeit zusammengesetzter Pfad könnte eine
  solche Datei gar nicht treffen; der einzige Weg zu einem gebauten Bild ist ein Import oder das Muster.
- Im neuen Client- und Server-Bundle zeigt jeder Verweis auf ein Bild auf eine vorhandene Datei, und keiner der 40
  früheren Dateinamen kommt mehr vor.
- Im alten Bundle kam jeder der 40 Namen genau einmal vor: in der Tabelle des Vorlade-Musters.

### Die vier PNG-Dateien

| PNG                   | Maße        | WebP gleichen Namens   | Maße      | registriert in                                                              |
| --------------------- | ----------- | ---------------------- | --------- | --------------------------------------------------------------------------- |
| `cohesive/opera.png`  | 1024 × 1024 | `cohesive/opera.webp`  | 463 × 480 | `building-sprites.ts`, Zuschnitt `[0, 0, 463, 480]`, mit eigener Nachtebene |
| `cohesive/church.png` | 1024 × 1024 | `cohesive/church.webp` | 428 × 480 | `building-sprites.ts`, Zuschnitt `[0, 0, 428, 480]`, mit eigener Nachtebene |
| `cohesive/well.png`   | 1024 × 1024 | `cohesive/well.webp`   | 349 × 480 | `building-sprites.ts`, Zuschnitt `[0, 0, 349, 480]`                         |
| `stube/seat.png`      | 816 × 816   | `stube/seat.webp`      | 240 × 236 | `Stube.tsx` (`seatUrl`)                                                     |

Die PNG-Dateien sind die Quellbilder, aus denen die WebP-Zuschnitte entstanden. Die im Code hinterlegten Zuschnitte
passen nur zu den WebP-Maßen; mit einer PNG-Datei könnte die Zeichenlogik nichts anfangen. In der gesamten Historie
gibt es keine Codestelle, die eine der vier PNG-Dateien je genannt hat. Jede Verwendung von Oper, Kirche, Brunnen und
Sitz läuft über die Gebäudetabelle beziehungsweise `seatUrl` und damit über die WebP-Fassung: Karte, Bauvorschau,
Menübilder (`spriteUrl`), Baustellenansicht und Stube.

## Dateiliste

| Datei unter `src/assets/sprites/`                       | kB   | Befund                                                                    | Im Spiel verwendet wird                                  |
| ------------------------------------------------------- | ---- | ------------------------------------------------------------------------- | -------------------------------------------------------- |
| `cohesive/opera.png`                                    | 1773 | Quellbild; nie von Code referenziert, auch nicht in der Historie          | `cohesive/opera.webp` in `game/building-sprites.ts`      |
| `cohesive/church.png`                                   | 1533 | Quellbild; nie von Code referenziert, auch nicht in der Historie          | `cohesive/church.webp` in `game/building-sprites.ts`     |
| `cohesive/well.png`                                     | 1515 | Quellbild; nie von Code referenziert, auch nicht in der Historie          | `cohesive/well.webp` in `game/building-sprites.ts`       |
| `stube/seat.png`                                        | 848  | Quellbild; nie von Code referenziert, auch nicht in der Historie          | `stube/seat.webp` in `components/Stube.tsx`              |
| `cohesive/legacy/steamworks.webp`                       | 97   | abgelöstes Bild, zum Rücktausch aufbewahrt (`src/game/AGENTS.md`)         | das aktuelle Bild gleichen Namens                        |
| `cohesive/legacy/manufactory.webp`                      | 90   | abgelöstes Bild, zum Rücktausch aufbewahrt (`src/game/AGENTS.md`)         | das aktuelle Bild gleichen Namens                        |
| `cohesive/legacy/watermill-2026-11-08.webp`             | 88   | abgelöstes Bild, zum Rücktausch aufbewahrt (`src/game/AGENTS.md`)         | das aktuelle Bild gleichen Namens                        |
| `cohesive/legacy/station.webp`                          | 82   | abgelöstes Bild, zum Rücktausch aufbewahrt (`src/game/AGENTS.md`)         | das aktuelle Bild gleichen Namens                        |
| `cohesive/legacy/workshop-handwerker-2-2026-11-08.webp` | 75   | abgelöstes Bild, zum Rücktausch aufbewahrt (`src/game/AGENTS.md`)         | das aktuelle Bild gleichen Namens                        |
| `cohesive/legacy/workshop-handwerker-3-2026-11-08.webp` | 75   | abgelöstes Bild, zum Rücktausch aufbewahrt (`src/game/AGENTS.md`)         | das aktuelle Bild gleichen Namens                        |
| `cohesive/legacy/workshop-handwerker-2026-11-08.webp`   | 72   | abgelöstes Bild, zum Rücktausch aufbewahrt (`src/game/AGENTS.md`)         | das aktuelle Bild gleichen Namens                        |
| `cohesive/legacy/gateway-handwerker-2026-11-08.webp`    | 56   | abgelöstes Bild, zum Rücktausch aufbewahrt (`src/game/AGENTS.md`)         | das aktuelle Bild gleichen Namens                        |
| `cohesive/legacy/gateway-handwerker-2-2026-11-08.webp`  | 50   | abgelöstes Bild, zum Rücktausch aufbewahrt (`src/game/AGENTS.md`)         | das aktuelle Bild gleichen Namens                        |
| `cohesive/legacy/gateway-handwerker-3-2026-11-08.webp`  | 49   | abgelöstes Bild, zum Rücktausch aufbewahrt (`src/game/AGENTS.md`)         | das aktuelle Bild gleichen Namens                        |
| `legacy/pond.webp`                                      | 47   | abgelöstes Bild, zum Rücktausch aufbewahrt (`src/game/AGENTS.md`)         | das aktuelle Bild gleichen Namens                        |
| `cohesive/legacy/fence-2026-11-08.webp`                 | 40   | abgelöstes Bild, zum Rücktausch aufbewahrt (`src/game/AGENTS.md`)         | das aktuelle Bild gleichen Namens                        |
| `herbhut.webp`                                          | 83   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/herbhut.webp` in `game/building-sprites.ts`    |
| `woodcamp.webp`                                         | 82   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/woodcamp.webp` in `game/building-sprites.ts`   |
| `tenement.webp`                                         | 80   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/tenement.webp` in `game/building-sprites.ts`   |
| `exchange.webp`                                         | 75   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/exchange.webp` in `game/building-sprites.ts`   |
| `watermill.webp`                                        | 73   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/watermill.webp` in `game/building-sprites.ts`  |
| `lodge.webp`                                            | 71   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/lodge.webp` in `game/building-sprites.ts`      |
| `oak.webp`                                              | 70   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/oak.webp` in `game/nature-sprites.ts`          |
| `harbor.webp`                                           | 69   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/harbor.webp` in `game/building-sprites.ts`     |
| `university.webp`                                       | 68   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/university.webp` in `game/building-sprites.ts` |
| `opera.webp`                                            | 67   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/opera.webp` in `game/building-sprites.ts`      |
| `steamworks.webp`                                       | 62   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/steamworks.webp` in `game/building-sprites.ts` |
| `warehouse.webp`                                        | 57   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/warehouse.webp` in `game/building-sprites.ts`  |
| `bush.webp`                                             | 55   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/bush.webp` in `game/nature-sprites.ts`         |
| `birch.webp`                                            | 54   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/birch.webp` in `game/nature-sprites.ts`        |
| `mill.webp`                                             | 40   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/mill.webp` in `game/building-sprites.ts`       |
| `townhouse2.webp`                                       | 40   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/townhouse2.webp` in `game/building-sprites.ts` |
| `sawmill.webp`                                          | 35   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/sawmill.webp` in `game/building-sprites.ts`    |
| `well.webp`                                             | 34   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/well.webp` in `game/building-sprites.ts`       |
| `church.webp`                                           | 29   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/church.webp` in `game/building-sprites.ts`     |
| `fir.webp`                                              | 29   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/fir.webp` in `game/nature-sprites.ts`          |
| `boulder.webp`                                          | 25   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/boulder.webp` in `game/nature-sprites.ts`      |
| `townhouse.webp`                                        | 24   | erste Bildgeneration, abgelöst durch das gleichnamige Bild in `cohesive/` | `cohesive/townhouse.webp` in `game/building-sprites.ts`  |
| `mill-body.webp`                                        | 98   | früher verdrahtet, Codestelle entfernt                                    | nichts (kein Nachfolger nötig)                           |
| `court/parterre.webp`                                   | 39   | früher verdrahtet, Codestelle entfernt                                    | nichts (kein Nachfolger nötig)                           |

Zwei Hinweise:

- `mill-body.webp` und `court/parterre.webp` haben keinen Nachfolger. Beide waren früher verdrahtet; die Codestellen
  wurden am 05.11.2026 beziehungsweise 08.11.2026 entfernt.
- Unter `cohesive/legacy/` und `cohesive/night/` liegen 28 weitere Dateien ohne Import (0,43 MB, alles Nachtebenen).
  Sie stehen im Build, werden aber nie angefordert und kosten keinen Kaltstart. Sie gehören nicht zu den 40 des
  Auftrags und sind unverändert.

## Schutz gegen Wiederanwachsen

`src/game/assets.test.ts`:

- jede vorgeladene Datei wird von einem Modul importiert;
- jede importierte Datei unter `sprites/` und `terrain/` wird weiter gebaut; kein Ausschluss trifft eine importierte
  Datei;
- die Ausschlüsse sind genau 40 Dateien, darunter die vier PNG-Dateien, deren WebP-Fassung importiert ist; alle 40
  liegen weiter im Repository;
- im Vorladen steht keine PNG-Datei mehr;
- es gibt keine dritte Musterstelle und keinen zusammengesetzten Bildpfad im Quelltext.

Kommt ein neues Bild hinzu, das niemand importiert, schlägt der Test fehl. Wird ein aufbewahrtes Bild wieder
verdrahtet, schlägt er ebenfalls fehl, bis der Ausschluss entfernt ist.

## Messung

Zwei Production-Builds (Ausgangsbasis `191caa4c` und dieser Stand), lokal ausgeliefert, Chrome 158 ohne Grafikkarte,
leerer Zwischenspeicher je Lauf, Gast auf einer Karte mit 59 künstlichen Dörfern ohne Käufe. Fremdadressen gesperrt.
Übertragen heißt: Bytes laut Netzwerkmitschnitt; JavaScript und CSS lokal unkomprimiert.

### Kaltstart und acht Jahres- und Tageszeiten

Jeder Lauf mit Jahreszeit umfasst 15 Sekunden Ruhe, 16 Dörfer, sieben Zoomstufen von 4 bis zur Übersicht, Wildnis und
Küste. Angaben als vorher → nachher beziehungsweise vorher / nachher.

| Lauf                   | Netz-Requests beim Laden | übertragen beim Laden (MB) | Bild-Requests | gezeichnete Bilder | davon aus den 40 | 4xx/5xx oder fehlgeschlagen | defekte Bildelemente |
| ---------------------- | ------------------------ | -------------------------- | ------------- | ------------------ | ---------------- | --------------------------- | -------------------- |
| Kaltstart Telefon, 1   | 603 → 549                | 40,61 → 32,63              | 549 → 495     | 76 / 69            | 0 / 0            | 0 / 0                       | 0 / 0                |
| Kaltstart Telefon, 2   | 601 → 549                | 40,61 → 32,63              | 547 → 495     | 69 / 67            | 0 / 0            | 0 / 0                       | 0 / 0                |
| Kaltstart Desktop      | 589 → 550                | 40,49 → 32,63              | 535 → 496     | 74 / 74            | 0 / 0            | 0 / 0                       | 0 / 0                |
| Wintertag              | 589 → 553                | 40,49 → 32,63              | 535 → 499     | 127 / 127          | 0 / 0            | 0 / 0                       | 0 / 0                |
| Winternacht            | 600 → 549                | 40,49 → 32,63              | 546 → 495     | 90 / 90            | 0 / 0            | 0 / 0                       | 0 / 0                |
| Frühlingstag           | 603 → 549                | 40,61 → 32,63              | 549 → 495     | 128 / 128          | 0 / 0            | 0 / 0                       | 0 / 0                |
| Frühlingsnacht         | 600 → 554                | 40,49 → 32,63              | 546 → 500     | 86 / 86            | 0 / 0            | 0 / 0                       | 0 / 0                |
| Sommertag              | 593 → 552                | 40,61 → 32,75              | 539 → 498     | 128 / 128          | 0 / 0            | 0 / 0                       | 0 / 0                |
| Sommernacht            | 589 → 549                | 40,49 → 32,63              | 535 → 495     | 85 / 85            | 0 / 0            | 0 / 0                       | 0 / 0                |
| Herbsttag              | 603 → 563                | 40,61 → 32,75              | 549 → 509     | 131 / 131          | 0 / 0            | 0 / 0                       | 0 / 0                |
| Herbstnacht            | 600 → 560                | 40,49 → 32,63              | 546 → 506     | 86 / 86            | 0 / 0            | 0 / 0                       | 0 / 0                |
| Sommertag, Desktop     | 592 → 552                | 40,61 → 32,75              | 538 → 498     | 139 / 139          | 0 / 0            | 0 / 0                       | 0 / 0                |
| Kaltstart bei 9 Mbit/s | 592 → 552                | 40,61 → 32,75              | 538 → 498     | 76 / 76            | 0 / 0            | 0 / 0                       | 0 / 0                |

- In jedem Lauf fehlen nachher genau die 40 Dateien unter den Bild-Requests; keine davon wird nachher angefordert.
- Die Request-Zahl schwankt zwischen Läufen um bis zu 14, vorher wie nachher: Nachtebenen und Wild werden je nach
  Augenblick früher oder später geholt, und einzelne Bilder werden doppelt angefragt. Die 0,12 MB Unterschied zwischen
  40,49 und 40,61 MB sind drei Wild-Bilder.
- Über alle Läufe zusammen wurden vorher 166 verschiedene Bilder gezeichnet und nachher dieselben 166.
- Die Zahl gezeichneter Bilder im einzelnen Kaltstart schwankt (76 und 69 vorher, 69 und 67 nachher), weil der Lauf
  nach wenigen Sekunden endet und Tiere und Felder dann zufällig im Bild sind oder nicht. In den längeren Läufen ist
  sie vorher und nachher gleich.
- Konsolenmeldungen: vorher und nachher dieselben vier Arten, alle aus dem Messaufbau (zwei gesperrte Schrift-
  Stylesheets, das gesperrte Stripe-Skript, die Echtzeit-Verbindung zum Datenersatz). Keine Meldung zu einem Bild.
- Bei 9 Mbit/s und 170 ms waren alle Bilder nach 33,3 statt 40,1 Sekunden übertragen; das letzte Bild der ersten
  Ansicht war nach 31,8 statt 39,1 Sekunden gezeichnet. Ein Lauf je Stand, nur für diese Umgebung gültig.

### Bildvergleich

Entwicklungsserver mit eingefrorener Uhr, SHA-256 des PNG-Abzugs der Zeichenfläche, `main` `191caa4c` gegen diesen
Stand. Dieselben Testfälle wie bei PR #176 und #180.

| Testfall                                | Telefon             | Desktop 1440 × 900, DPR 2 |
| --------------------------------------- | ------------------- | ------------------------- |
| Dorf 1 vor der Fahrt, zweimal           | gleich (`bcf90164`) | gleich (`ac148572`)       |
| 120 ms nach der Rückkehr von 16 Dörfern | gleich (`34613175`) | gleich (`75f06faf`)       |
| Dorf 1 nach der Rückkehr, ausgebacken   | gleich              | gleich                    |
| Zoom 1,2                                | gleich (`3b0d0b36`) | gleich (`e360591e`)       |
| Zoom 0,5                                | gleich (`ad5b5ee3`) | **nicht auswertbar**      |
| zurück auf Zoom 2,6                     | gleich              | gleich                    |
| Zoom 1,2 nach einer zweiten Fahrt       | gleich              | gleich                    |
| Zoom 2,6 am Ende                        | gleich              | gleich                    |
| Winter, ausgebacken                     | gleich (`e7284e7c`) | –                         |
| nach Wechsel auf Sommer                 | gleich (`1eaac325`) | –                         |
| nach Wechsel auf den nächsten Winter    | gleich (`e091b79e`) | –                         |

Desktop bei Zoom 0,5 ist nicht bestanden, sondern nicht auswertbar: Dieser Abzug ist im Messaufbau nicht
wiederholbar, auch nicht zwischen zwei Läufen desselben Stands (bekannt aus PR #180). Für diesen einen Punkt gibt es
keinen Nachweis.

Der Bildvergleich läuft bei Nacht (Winter, Sommer, folgender Winter). Frühling, Herbst und der Tag sind über die
Production-Läufe oben geprüft (gleiche Zahl gezeichneter Bilder, keine fehlenden), nicht über Abzüge.

## Tests

| Prüfung                                                       | Ergebnis                                                     |
| ------------------------------------------------------------- | ------------------------------------------------------------ |
| `npx tsc --noEmit -p .`                                       | Rückgabewert 0                                               |
| `npm run build` (Cloudflare-Ziel wie in der CI)               | Rückgabewert 0                                               |
| `npx vitest run` mit PostgreSQL 16.15, Umgebung wie in der CI | 411 Dateien, 3624 Tests, alle bestanden, keiner übersprungen |

## Nicht geprüft

- **Stube, Menüs, Ritterschlag, eigenes Dorf.** Der Messbesucher ist Gast ohne Dorf; diese Ansichten wurden nicht
  im Browser geöffnet. Für sie gilt der Nachweis über Importe und Bundle (jede dort verwendete Datei ist importiert
  und im Build vorhanden), nicht ein Bildvergleich.
- **Echte Karte.** Die Messkarte hat keine Käufe; Gebäudearten, die nur durch Käufe entstehen, wurden nicht
  gezeichnet. Ihre Bilder sind importiert und unverändert im Build.
- **Echte Auslieferung und echte Geräte.** Lokaler Server statt Cloudflare, kein Telefon.
- **Veröffentlichter Stand.** Gemessen sind eigene Builds; ob die veröffentlichte Seite `191caa4c` entspricht, ist
  nicht geprüft.

## Messwerkzeug

`scripts/perf/kaltstart/` (Anleitung in `LIESMICH.md`).
