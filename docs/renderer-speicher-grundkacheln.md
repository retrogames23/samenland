# Renderer-Speicher: Bytebudget für die Grundkacheln (`chunkCache`)

Stand: 15.12.2026, auf `main` `6485edc7`. Vorarbeit: Audit vom 14./15.12.2026 (auf `7b6e998`; seither kam nur
PR #177 hinzu, der die Reiterfigur betrifft).

## Was sich ändert

`chunkCache` hält die fertig gemalten Bodenbilder der Wildnis (16 × 16 Felder je Kachel, nur Canvas, alle Geräte).
Bisher war er auf 200 Einträge begrenzt, unabhängig von der Größe der Einträge.

|                     | vorher                                                            | jetzt                                                                                                                                    |
| ------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Grenze              | 200 Einträge                                                      | Summe der Pixelpuffer: 128 MB auf Touch-Geräten, 256 MB sonst (`GROUND_BUDGET`, `?groundbudget=` für Messungen)                          |
| Verdrängung         | beim Einfügen, älteste zuerst, ohne Schutz der sichtbaren Kacheln | einmal je Bild nach dem Zeichnen der Ansicht (`evictToBudget`), am längsten nicht gezeichnete zuerst                                     |
| Schutz              | keiner                                                            | jede Kachel, die das laufende Bild gezeichnet hat, und jede neue Kachel, die für einen laufenden Jahreszeitenwechsel bereitgehalten wird |
| Freigabe            | Garbage Collector                                                 | verdrängte Canvas sofort 0 × 0; beim Leeren (geänderte Dorfliste, Kartenwechsel) `clearBaked`                                            |
| Jahreszeitenwechsel | alter Stand bleibt sichtbar, solange sichtbare × 2 ≤ 200          | dieselbe Regel, wörtlich (`SWAP_HOLD_CAP = 200`)                                                                                         |

Die Einträge sind Datensätze aus `baked-image.ts` (`bakedOf`, `releaseBaked`, `clearBaked`, `evictToBudget`).
`baked-image.ts`, `flatCache`, `outCache` und ihre Budgets sind unverändert.

Das Budget ist keine harte Obergrenze: Eine Ansicht, die mehr braucht, bleibt vollständig; während eines
Jahreszeitenwechsels liegen alter und neuer Stand der Ansicht gleichzeitig im Speicher.

Größe einer Kachel: 1088 × 624 (2,72 MB) bei Zoom × Gerätepixelverhältnis über 1,6; 544 × 312 (0,68 MB) über 0,6;
sonst 272 × 156 (0,17 MB). 128 MB fassen 49 Kacheln der größten Stufe, 256 MB fassen 98.

## Sichtbare Verhaltensänderungen

1. **Rückkehr in länger nicht gesehene Gebiete.** Vorher blieb eine Gegend lückenlos, solange weniger als 200 Kacheln
   dazwischenlagen. Jetzt gilt das auf Touch-Geräten für die letzten 49 Kacheln der größten Stufe. Dahinter
   entstehen die Kacheln neu, mit Platzhaltern am Bildrand wie beim ersten Besuch.
2. **Große Fenster.** Mit mehr als 200 sichtbaren Kacheln wurde die Ansicht vorher nie fertig. Jetzt wird sie fertig.

Ruhende Bilder sind unverändert (siehe Bildvergleich).

## Tests

`src/game/ground-chunks.test.ts` bildet den Ablauf eines Bildes mit den echten Funktionen nach (`pickChunk`,
`nextShown`, `bakedOf`, `evictToBudget`, `clearBaked`) und liest die Verdrahtung in `render.ts`:

- Jahreszeitenwechsel: alter Stand vollständig sichtbar bis zum Tausch in einem Bild; kein Platzhalter; alter und
  neuer Stand bleiben auch dann, wenn sie zusammen das Budget überschreiten; nichts wird doppelt gebacken; danach
  wieder im Budget. Eigener Fall für 18 Kacheln bei 128 MB. Schnelle Wechsel unter knappem Budget.
- Verdrängung: am längsten nicht gezeichnete zuerst, nie eine im laufenden Bild gezeichnete; jede verdrängte Canvas
  ist 0 × 0; nach der Rückkehr wird genau das Verdrängte neu gebacken.
- Ansicht größer als das Budget bleibt vollständig und backt nach dem Fertigwerden nicht weiter.
- 323 sichtbare Kacheln der kleinsten Stufe werden fertig; das frühere Modell mit 200 Einträgen backt im selben Fall
  in jedem Bild weiter und behält über 100 Lücken.
- Zoomwechsel: die andere Qualitätsstufe dient als Ersatz, bis die neue vollständig ist.
- Kartenwechsel: alle Canvases 0 × 0, Speicher leer, dieselben Schlüssel entstehen neu.
- Gleichheit: In 40 Zufallsabläufen mit Kamerabewegung, Jahreszeiten- und Zoomwechseln, die unter beiden Grenzen
  bleiben, zeigt jedes Bild dasselbe wie das frühere Modell; Einträge und Reihenfolge am Ende sind gleich.
- Verdrahtung: keine Stückzahlgrenze und kein einfaches `clear()` mehr, ein Aufruf von `evictToBudget` mit dem
  Schutz, 128 / 256 MB, `clearBaked` an beiden Stellen.

Gelaufen am 15.12.2026 auf dem Commit des Umbaus:

| Prüfung                                                                                  | Ergebnis                                                     |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `npx tsc --noEmit -p .`                                                                  | Rückgabewert 0                                               |
| `npm run build`                                                                          | Rückgabewert 0                                               |
| `npx vitest run` mit PostgreSQL 16.15, `CI=true`, `REQUIRE_PG=1`, Umgebung wie in der CI | 410 Dateien, 3608 Tests, alle bestanden, keiner übersprungen |

## Messungen

Aufbau wie bei K1/K2: Chrome 158 ohne Grafikkarte, 59 künstliche Dörfer ohne Käufe, Winter, Nacht,
Entwicklungs-Build. MB-Angaben sind gerechnet (Breite × Höhe × 4 je vorhandener Canvas oder Bitmap), kein gemessener
Geräte- oder Grafikspeicher. Die Umgebung schafft 7 bis 15 Bilder je Sekunde auf dem Telefonprofil; Zeiten sind
nicht auf Geräte übertragbar.

### Telefonprofil (390 × 710, DPR 2, Touch, Zoom 2,6), Budget 128 MB

Die Spalte „vorher“ stammt aus dem Audit (Stand `7b6e998` mit Zählern in einer Arbeitskopie), weil `main` diese
Zähler nicht hat. Der Renderer der Grundkacheln ist zwischen beiden Ständen gleich.

| Szenario                                            |        | Spitze Grundkacheln MB | alle Puffer am Ende MB | Backvorgänge | davon erneut | Platzhalter | Bilder mit Lücke |
| --------------------------------------------------- | ------ | ---------------------- | ---------------------- | ------------ | ------------ | ----------- | ---------------- |
| 16 Dörfer in Sprüngen, je 9 s                       | vorher | 220,0                  | 483,5                  | 76           | 0            | 164         | 61 von 2324      |
|                                                     | jetzt  | 133,1                  | 396,6                  | 81           | 5            | 174         | 65 von 2311      |
| Pendeln: eigenes Dorf ↔ acht Nachbarn, zwei Runden  | vorher | 171,1                  | 429,8                  | 58           | 0            | 43          | 26 von 1122      |
|                                                     | jetzt  | 133,1                  | 391,7                  | 105          | 47           | 81          | 47 von 877       |
| Schnelle gleitende Fahrt, 16 Dörfer in 22 s, zurück | vorher | 298,7                  | 562,6                  | 105          | 0            | 95          | 63 von 444       |
|                                                     | jetzt  | 133,1                  | 394,0                  | 153          | 52           | 195         | 101 von 455      |
| Lange gleitende Fahrt, 59 Dörfer in 2,5 min         | vorher | 543,1                  | 824,2                  | 731          | 254          | 813         | 411 von 1807     |
|                                                     | jetzt  | 133,1                  | 414,3                  | 969          | 513          | 1829        | 707 von 1592     |
| Zoomwechsel an einem Ort, drei Runden               | vorher | 69,9                   | –                      | 47           | 0            | –           | –                |
|                                                     | jetzt  | 69,9                   | 348,1                  | 47           | 0            | –           | –                |

Backvorgänge, Platzhalter und Bilder mit Lücke zählen ab dem Ende der Startphase.

- An jedem Haltepunkt war die Zahl der Canvases gleich der Zahl der Einträge; am Ende jeder Fahrt 49 Einträge.
- Rückkehr zum ersten Dorf nach 16 Dörfern: 5 Backvorgänge, 10 Platzhalter, 4 Bilder mit Lücke (vorher 0).
- Pendeln, zweite Runde: 43 Backvorgänge, 29 Platzhalter, 16 von 443 Bildern mit Lücke (vorher 1 Backvorgang, kein
  Platzhalter).
- Zoomwechsel an einem Ort: keine Verdrängung.
- Backzeit je Kachel 7,5 bis 10,4 ms im Mittel der Läufe. Bildabstände (Median 67 bis 150 ms, 95. Perzentil bis
  317 ms) liegen im selben Bereich wie im Audit. Beides gilt nur für diese Umgebung.
- Prozessspeicher (Pss des Seitenprozesses, 16 Dörfer, Start bis 30 s nach der Fahrt): +309 MB; im Audit vorher
  +376 MB. Streuung zwischen gleichartigen Läufen rund 40 MB.
- `flatCache` (49,2 MB) und `outCache` (99,9 MB) stehen am Ende wie vor der Änderung.

### Echter Jahreszeitenwechsel

Telefonprofil, Zoom 0,85 (17 sichtbare Kacheln der größten Stufe), Uhr eingefroren und von Dezember auf Juli und
weiter auf den folgenden Dezember gestellt.

| Schritt                         | Budget 128 MB                                                                                           | Budget 64 MB (`?groundbudget=64`)                                                           |
| ------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Winter, ausgebacken             | 17 Einträge, 46,2 MB                                                                                    | 17 Einträge, 46,2 MB                                                                        |
| Wechsel auf Sommer              | 17 Backvorgänge, 0 Platzhalter, 17 Bilder lang der vollständige alte Stand, danach 34 Einträge, 92,3 MB | 17 Backvorgänge, 0 Platzhalter, Spitze 92,3 MB über dem Budget, danach 24 Einträge, 65,2 MB |
| Wechsel auf den nächsten Winter | 0 Backvorgänge, 0 Platzhalter                                                                           | 10 Backvorgänge, 0 Platzhalter                                                              |

Die drei Abzüge (`e7284e7ce729cff1`, `1eaac325fdb5e4dd`, `e091b79eec843630`) sind bei `main`, bei 128 MB und bei
64 MB gleich.

### Bildvergleich der ruhenden Zustände

Eingefrorene Uhr, SHA-256 des PNG-Abzugs der Zeichenfläche, `main` `6485edc7` gegen diesen Stand.

| Haltepunkt                                       | Telefon                     | Desktop 1440 × 900, DPR 2   |
| ------------------------------------------------ | --------------------------- | --------------------------- |
| Dorf 1 vor der Fahrt, zweimal                    | gleich (`bcf90164194752a9`) | gleich (`ac148572ad678b70`) |
| Dorf 1 nach Rückkehr von 16 Dörfern, ausgebacken | gleich                      | gleich                      |
| Zoom 1,2                                         | gleich (`3b0d0b36c0749133`) | gleich (`e360591eedd52c08`) |
| Zoom 0,5                                         | gleich (`ad5b5ee3b08d83c5`) | keine Aussage, siehe unten  |
| zurück auf Zoom 2,6                              | gleich                      | gleich                      |
| Zoom 1,2 nach einer zweiten Fahrt                | gleich                      | gleich                      |
| Zoom 2,6 am Ende                                 | gleich                      | gleich                      |

Auf dem Telefon waren beim Vergleich 174 Kacheln verdrängt und 65 erneut gebacken, auf dem Desktop 148 und 55
(zweiter Desktop-Lauf mit längerer Wartezeit vor jedem Abzug: 88 und 23, dieselben Abzüge).

**Desktop, Zoom 0,5:** Dieser Abzug ist im Messaufbau nicht wiederholbar. Zwei Läufe von `main` ergaben zwei
verschiedene Abzüge (`6872552449c780ce`, `97401160978257eb`), zwei Läufe dieses Stands zwei weitere (`eeda2cc4c6893294`, `a42fffdc87fa774e`). Der Haltepunkt
trägt deshalb keine Aussage, weder für noch gegen Gleichheit. Die Ursache ist nicht untersucht.

Das Übergangsbild 120 ms nach der Rückkehr unterscheidet sich erwartungsgemäß, weil die Kacheln des ersten Dorfs
dort neu entstehen.

### Großes Desktop-Fenster (2560 × 1440, DPR 1) bei Zoom 0,46

323 sichtbare Kacheln der kleinsten Stufe. Ein Bild dauert in dieser Umgebung rund 2,5 bis 3 Sekunden.

|                                     | `main`                                                  | dieser Stand                                   |
| ----------------------------------- | ------------------------------------------------------- | ---------------------------------------------- |
| Beobachtungszeit                    | 18,5 min, 353 Bilder                                    | 22,5 min, 522 Bilder                           |
| letzter Backvorgang                 | läuft weiter: in den letzten 20 Bildern 20 Backvorgänge | Bild 321; in den folgenden 200 Bildern keiner  |
| gezeichnete Kacheln je Bild am Ende | 200 von 323                                             | 323 von 323                                    |
| Einträge, MB                        | 200, 33,9                                               | 343, 109,1 (323 kleine und 20 große vom Start) |
| verdrängt                           | 174, weiter steigend                                    | 0                                              |

### Kartenwechsel

Telefonprofil, nach sechs Dörfern `setRealm("europe-2")`: vorher 33 Einträge, 33 Canvases, 89,6 MB. Unmittelbar nach
dem Aufruf 0 Einträge und 0 MB. Die Summe aller lebenden Canvas-Puffer fiel innerhalb von 100 ms von 197,2 auf
124,0 MB. Auf der neuen Karte entstanden die Kacheln neu (7 Einträge, 19,0 MB nach sechs Sekunden).

## Echte Geräte: nicht getestet

**Es gibt keine Geräteabnahme.** Die verlangte Pendelfahrt auf einem echten Android-Telefon und einem iPhone konnte
nicht ausgeführt werden: Aus der Arbeitsumgebung besteht kein Zugriff auf Geräte, und der Stand ist nicht
veröffentlicht. Offen sind damit:

- sichtbare Lücken beim erneuten Backen auf einem Telefon,
- Backzeit je Kachel auf einem Telefon,
- Bild-Aussetzer während der Fahrt,
- das Verhalten von Safari und Firefox beim Freigeben der Puffer.

So lässt es sich nachholen, sobald der Stand auf einem Gerät erreichbar ist (Vorschau oder veröffentlicht):

1. Seite mit `?perf=1` öffnen, im eigenen Dorf auf etwa Zoom 2,6 gehen.
2. Zu acht Nachbardörfern und jeweils zurück wischen, zwei Runden.
3. In der Konsole (Fernzugriff über Chrome oder Safari am Rechner) `__groundState()` lesen: `bakes`, `rebakes`,
   `bakeMs`, `rebakeMs`, `placeholders`, `incomplete`, `frames`, `evicted`, `bytes`.
4. `__perf.summary().frameInterval` für die Bildabstände.
5. Zum Vergleich dieselbe Fahrt mit `?perf=1&groundbudget=600` (verhält sich bei dieser Strecke wie vorher).

## Bekannte Grenzen

- Kein echtes Gerät, kein Safari, kein Firefox, kein Produktionsdatensatz.
- Die Vorher-Zahlen des Telefonprofils stammen vom Audit-Stand, nicht vom selben Commit.
- Der Jahreszeitenwechsel wurde auf dem Telefonprofil ausgelöst, nicht auf dem Desktop.
- Grundkacheln und Bodenkacheln der Dörfer teilen sich einen Backvorgang je Bild. Mehr erneute
  Grundkachel-Backvorgänge verzögern das Dorfbild um je ein Bild; das Ausmaß ist nicht eigens gemessen.
- Fernansicht (Zoom unter 0,45): unverändert; dort entstehen praktisch keine neuen Grundkacheln.

## Messwerkzeug

`scripts/perf/renderer-speicher/grundkacheln.mjs`, Aufbau und Start wie in `LIESMICH.md` beschrieben.
