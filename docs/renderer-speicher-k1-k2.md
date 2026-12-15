# Renderer-Speicher: K1 und K2

Stand: 14.12.2026. Zwei Änderungen an der Speicherverwaltung des Renderers aus dem Performance- und Ressourcen-Audit.
Sie ändern nicht, was gezeichnet wird.

- **K2:** Ein gebackenes Bild hält nur noch einen Pixelpuffer. Sobald die `ImageBitmap` existiert, gibt die Canvas
  ihren Puffer zurück.
- **K1:** Der Zwischenspeicher der Dorfumgebung (`outCache`, nur Touch-Geräte) ist nach Bytes begrenzt statt nach
  Anzahl: 96 MB, zuletzt gezeichnete Einträge bleiben am längsten.

## Lebenszyklus eines gebackenen Bildes

Zwei Zwischenspeicher in `src/game/render.ts` backen Bilder und zeichnen sie danach nur noch ab: die Bodenkacheln der
Dörfer (`flatCache`, alle Geräte) und die Dorfumgebung (`outCache`, nur Touch). Beide nutzen `src/game/baked-image.ts`.

1. **Backen.** Eine neue Canvas wird bemalt und als Eintrag abgelegt (`bakedOf`). Größe und Versatz stehen im Eintrag.
2. **Abzug.** `snapshotBaked` stößt `createImageBitmap` an. Bis die Bitmap da ist, wird die Canvas gezeichnet.
3. **Übernahme.** Trifft die Bitmap ein und ist der Eintrag noch derselbe, wird sie eingetragen und die Canvas auf
   0 × 0 gesetzt. Ab hier hält der Eintrag genau einen Puffer.
4. **Ende.** `releaseBaked` schließt die Bitmap und gibt die Canvas frei: beim Verdrängen, beim erneuten Backen, beim
   Leeren nach einem Kartenwechsel.

| Fall | Verhalten |
| --- | --- |
| Browser ohne `createImageBitmap` | Kein Abzug; die Canvas bleibt und wird gezeichnet wie bisher. |
| Abzug schlägt fehl | Die Canvas bleibt und wird gezeichnet wie bisher. |
| Bitmap trifft ein, nachdem der Eintrag verdrängt, geleert oder neu gebacken wurde | Die späte Bitmap wird geschlossen; sonst wird nichts angefasst. |
| Eintrag wird verworfen, der im laufenden Bild gezeichnet wurde | Bitmap wird geschlossen wie bisher; die Canvas wird nur losgelassen, nicht verkleinert. |

Bitmaps werden ausschließlich in `baked-image.ts` erzeugt und geschlossen. `baked-image.test.ts` prüft das am Quelltext
von `render.ts`.

Nebenbei behoben, weil es derselbe Lebenszyklus ist: Bei der Dorfumgebung blieb eine Bitmap, die erst nach dem
Verdrängen eintraf, bis zur Speicherbereinigung liegen; das Leeren beim Kartenwechsel schloss keine Bitmaps; eine
leer gewordene Bodenkachel behielt ihre alte Bitmap.

## Budgets

| Zwischenspeicher | Budget | Zählung | Verdrängung |
| --- | --- | --- | --- |
| Bodenkacheln (`FLAT_BUDGET`) | 48 MB Touch, 128 MB sonst; ohne Bitmaps 96 / 256 MB | ein Puffer je Kachel | unverändert |
| Dorfumgebung (`OUT_BUDGET`) | 96 MB, nur Touch | vorhandene Puffer je Eintrag | am längsten nicht gezeichnet zuerst |

Die Budgets sind in MB zu 1024 × 1024 Byte angegeben, die Messwerte unten in MB zu einer Million Byte: 96 MB Budget
sind 100,7 MB in der Zählung der Messung.

**Bodenkacheln.** Die bisherigen 96 / 256 MB zählten Canvas und Bitmap. Mit einem Puffer je Kachel ist das Budget
halbiert: Es passen genau so viele Kacheln wie vorher, alle Entscheidungen (Zulassung, Vorausbacken, Verdrängung)
fallen gleich, der Speicher ist halb so groß. Der Messparameter `?flatbudget=` behält seine Bedeutung (MB in der
alten Zählung).

**Dorfumgebung.** Vorher 160 Einträge, bei nahem Zoom je 1216 × 708 Pixel als Canvas und Bitmap, rechnerisch bis
1,1 GB. Jetzt:

- Jeder Zugriff stellt den Eintrag ans Ende der Reihenfolge; nach dem Zeichnen werden vom Anfang her Einträge
  entfernt, bis das Budget eingehalten ist.
- Ein Eintrag, der im laufenden Bild gezeichnet wurde, wird nie entfernt. Braucht eine Ansicht mehr als das Budget
  (großes Tablet), bleibt sie vollständig; es entsteht kein Kreislauf aus Backen und Verdrängen.
- Ein verdrängter Eintrag wird beim nächsten Bedarf neu gebacken, höchstens einer je Bild, bis dahin wird die Stelle
  live gezeichnet. Das ist derselbe Ablauf wie beim ersten Besuch.
- Schlüssel und Inhalt der Einträge sind unverändert. Der Desktop füllt diesen Zwischenspeicher nicht.

**Warum 96 MB.** Bei Zoom 1,65, der weitesten Ansicht mit voller Backauflösung, brauchte die Ansicht eines
Telefons (390 × 710) in der Messung 12 Einträge, 41 MB. 96 MB lassen dem mehr als das Doppelte. 128 MB brachten in
der Kamerafahrt keinen messbaren Vorteil (7 statt 8 Neuberechnungen unterwegs, gleich viele bei der Rückkehr) und
kosten 31 MB. `?outbudget=` (MB) dient Messungen.

## Messung

Simulation, siehe `scripts/perf/renderer-speicher/LIESMICH.md`: Chrome 158 ohne Grafikkarte, 390 × 710 CSS-Pixel,
DPR 2, Touch, 59 künstliche Dörfer ohne Käufe, Winter, Nacht, Entwicklungs-Build. Kamerafahrt über 16 Dörfer bei
Zoom 2,6, je 9 Sekunden. Gezählt werden lebende Canvas und Bitmaps mit Breite × Höhe × 4. **Das ist keine Messung
des Prozess- oder Grafikspeichers, und die Simulation bildet kein echtes Telefon ab.**

Gezählte Pixelpuffer insgesamt (MB). Drei Läufe der Baseline ergaben nach dem 16. Dorf 1.241,6, 1.263,4 und 1.245,6 MB;
die Tabelle zeigt den dritten, mit derselben festen Uhr wie die übrigen Spalten:

| Nach Dorf | Baseline | nur K2 | K2 + K1 (96 MB) | K2 + K1 (128 MB) |
| --- | --- | --- | --- | --- |
| 1 | 257,2 | 177,0 | 177,0 | 177,0 |
| 4 | 465,7 | 313,2 | 309,8 | 313,2 |
| 8 | 763,0 | 494,5 | 380,9 | 411,9 |
| 12 | 1.050,8 | 659,6 | 434,1 | 466,8 |
| 16 | 1.245,6 | 790,5 | 484,7 | 515,1 |

Nach dem 16. Dorf im Einzelnen:

| Kennzahl | Baseline | nur K2 | K2 + K1 (96 MB) |
| --- | --- | --- | --- |
| Canvas (MB) | 790,0 | 334,9 | 335,6 |
| Bitmaps: MB | 455,6 | 455,6 | 149,1 |
| Dorfumgebung: Einträge | 118 | 118 | 29 |
| Dorfumgebung: Canvas + Bitmap (MB) | 406,4 + 406,4 | 0 + 406,4 | 0 + 99,9 |
| Bodenkacheln: Einträge | 17 | 17 | 17 |
| Bodenkacheln: Canvas + Bitmap (MB) | 49,2 + 49,2 | 0 + 49,2 | 0 + 49,2 |
| Backvorgänge der Dorfumgebung | 118 | 118 | 126 |
| davon erneut nach Verdrängung | 0 | 0 | 8 |
| Verdrängte Einträge | 0 | 0 | 97 |

Rückkehr zum ersten Dorf nach der Fahrt (K2 + K1, 96 MB): 9 Einträge neu gebacken, zusammen 22 ms, im Mittel
2,4 ms. Alle Backvorgänge des Laufs: 135 in 441 ms. Bis nichts mehr gebacken wurde, vergingen 1,2 s; in der
Baseline, wo nichts neu zu backen war, 1,2 bis 2,4 s. Die Abfrage läuft im Sekundentakt, feiner löst sie nicht auf.

## Bildgleichheit

Bei festgehaltener Uhr (Spieluhr, `performance.now`, `Date.now`) und fester Kamera auf dem ersten Dorf:

| Vergleich | Ergebnis |
| --- | --- |
| Zweimal dasselbe Bild im selben Zustand | identisch in allen Läufen (der Abzug ist reproduzierbar) |
| Baseline, nur K2, K2 + K1 (96), K2 + K1 (128): eingeschwungenes Bild | identisch (derselbe SHA-256 des PNG) |
| K2 + K1: vor der Rundfahrt und nach der Rückkehr; dazwischen 117 Einträge verdrängt, 5 neu gebacken | identisch |
| Bild 120 ms nach der Rückkehr, noch vor dem Neubacken | in diesen Läufen ebenfalls identisch mit Baseline und K2 |

Der letzte Punkt ist kein allgemeines Versprechen: Live gezeichnete Bäume bewegen sich im Wind, gebackene nicht. Das
gilt heute schon beim ersten Besuch eines Dorfs. Im Lauf war es Winter und Nacht.

## Abschließende Prüfung: Budget der Bodenkacheln und Kartenwechsel

### Das halbierte Budget ändert keine Entscheidung

`drawFlatChunks` vergleicht an drei Stellen Bytes mit `FLAT_BUDGET`: bei der Zulassung sichtbarer Kacheln, beim
Vorausbacken und bei der Verdrängung. Vor K2 standen dort zwei Puffer je Kachel gegen das ganze Budget, jetzt steht
ein Puffer gegen das halbe. Jede Größe dieser Vergleiche ist exakt halbiert, also fällt jeder Vergleich gleich aus.
Das gilt für 96 MB (Touch), 256 MB (Desktop) und jeden Wert von `?flatbudget=`. In Browsern ohne Bitmaps hielt eine
Kachel schon vorher einen Puffer; dort bleibt das Budget unverändert.

Zwei Nachweise:

1. **Test** (`baked-image.test.ts`, „flat budget“): Die drei Vergleiche sind einmal für beide Zählweisen
   ausgeschrieben und werden auf je 3.000 zufälligen Zuständen für fünf Budgets verglichen. Zugelassene Kacheln,
   Vorausbacken und verdrängte Kacheln stimmen in jedem Zustand überein. Ein weiterer Test hält am Quelltext von
   `render.ts` fest, dass es genau diese Vergleiche sind und keine weitere Stelle das Budget liest.
2. **Vergleich im Browser** (`messlauf.mjs … flat`, `vergleich.mjs`): derselbe Weg über feste Haltepunkte bei
   eingefrorener Uhr, einmal mit dem Stand vor K2, einmal mit diesem. An jedem Haltepunkt wird gewartet, bis nichts
   mehr gebacken wird.

| | Touch (390 × 710, DPR 2) | Desktop (1440 × 900, DPR 2, Maus) |
| --- | --- | --- |
| Haltepunkte | 9 | 6 |
| Budget vorher → nachher | 96 → 48 MB | 256 → 128 MB |
| Gehaltene Kacheln je Haltepunkt | 17 an jedem | 11, 11, 11, 11, 29, 12 |
| Zugelassen von sichtbar | 9/9, 9/9, 9/9, 6/6, 9/9, 16/16, 9/9, 9/9, 9/9 | 11/16, 11/16, 11/16, 11/16, 29/49, 11/16 |
| Verdrängte Kacheln über den Weg | 64 | 63 |
| Backauflösung | 2 | 4, am fünften Haltepunkt (Zoom 1,2) 2,5 |
| Gehaltene Kacheln samt Reihenfolge und Auflösung | an jedem Haltepunkt gleich | an jedem Haltepunkt gleich |
| Bild (SHA-256 des PNG) | an jedem Haltepunkt gleich | an jedem Haltepunkt gleich |
| Verhältnis der gezählten Bytes vorher/nachher | genau 2 | genau 2 |

Die Reihenfolge im Zwischenspeicher ist die Reihenfolge der Verdrängung; dass sie übereinstimmt, heißt, dass auch
die nächste Verdrängung dieselbe Kachel träfe. Auf dem Desktop reicht das Budget nicht für alle sichtbaren Kacheln
(11 von 16); gerade dort entscheidet es also in jedem Bild. Zwei Läufe mit dem Stand vor K2 stimmen untereinander
ebenfalls an jedem Haltepunkt überein, der Vergleich ist also wiederholbar.

Grenze: ein Weg, ein Datensatz, Chrome ohne Grafikkarte. Der allgemeine Fall ruht auf dem Argument oben und dem
Test, der Browserlauf zeigt, dass der echte Code sich daran hält.

### Kartenwechsel

Jeder Wechsel des Kartenzustands leert die Zwischenspeicher von `world.ts` (`voidWorld`) und ruft dabei jede bei
`onGeoChange` angemeldete Funktion genau einmal. `render.ts` meldet dort `clearOut()` und `clearFlat()` an.
`clearOut()` ist `clearBaked(outCache)`: Jede Bitmap wird geschlossen, jede Canvas freigegeben, der
Zwischenspeicher geleert. Ein Abzug, der danach eintrifft, findet seinen Eintrag nicht mehr vor und wird
geschlossen; ein Eintrag, den die neue Karte unter demselben Schlüssel gebacken hat, ist ein anderer Datensatz
und bleibt unberührt.

Tests (`baked-image.test.ts`, „map change“): Zustand mitten im Spiel (ein Eintrag auf seiner Bitmap, einer wartet
auf sie, einer ohne Bitmap-Unterstützung) wird geleert; spät eintreffende Bitmaps; derselbe Schlüssel auf der
neuen Karte; ein Fehler nach dem Wechsel; die Anmeldung in `render.ts` am Quelltext.

Im Browser (`messlauf.mjs … realm`): Ein Zähler um `createImageBitmap` zählt erzeugte und geschlossene Bitmaps
und kann fertige Bitmaps zurückhalten. Ausgelöst wird der Wechsel mit `setRealm("europe-2")`.

| Zeitpunkt | Dorfumgebung | Bodenkacheln mit Bild | Bitmaps erzeugt / geschlossen / zurückgehalten | lebende Bitmap-Puffer |
| --- | --- | --- | --- | --- |
| vor dem Wechsel | 15 Einträge: 9 auf Bitmap (31,0 MB), 6 auf Canvas (20,7 MB) | 17 | 38 / 6 / 11 | 65,7 MB |
| unmittelbar danach, im selben Aufruf | 0 Einträge, 0 MB | 0 | 38 / 27 / 11 | 0 MB |
| nach Zustellung der 11 verspäteten Bitmaps | 0 Einträge, 0 MB | 0 | 38 / 38 / 0 | 0 MB |
| nachdem die neue Karte gebacken hat | 9 Einträge auf Bitmap (31,0 MB) | 17 | 64 / 38 / 0 | 80,2 MB |

Vor dem Wechsel hingen 21 Bitmaps an Einträgen (38 − 6 − 11); der Wechsel schloss genau diese 21. Die 11
verspäteten wurden alle geschlossen, keine gelangte in einen Eintrag. Danach arbeitet die Übernahme auf der neuen
Karte wie zuvor. Zum Vergleich der Stand vor K2 im selben Lauf: Nach dem Wechsel blieben 31,0 MB Bitmaps der
Dorfumgebung ungeschlossen, und von den 11 verspäteten wurde keine geschlossen.

Grenze: Der Lauf wechselt den Kartenzustand des Moduls, nicht die Karte über die Oberfläche; die Seite zeichnet
danach die alten Dörfer auf dem neuen Gelände. Für die Frage, was der Renderer beim Wechsel freigibt, ist das
derselbe Weg, denn die Oberfläche ruft dasselbe `setRealm`. Die Grundkacheln (`chunkCache`) werden beim Wechsel
weiterhin nur geleert, nicht freigegeben; das ist unverändert. (Nachtrag 15.12.2026: seit dem Bytebudget der
Grundkacheln werden sie dabei freigegeben, siehe `docs/renderer-speicher-grundkacheln.md`.)

## Bekannte Einschränkungen und offene Punkte

- **Nachtrag 15.12.2026:** Der folgende Punkt ist mit dem Bytebudget der Grundkacheln erledigt
  (`docs/renderer-speicher-grundkacheln.md`); der Text bleibt als Stand vom 14.12.2026 stehen.
- **Weiterer Zwischenspeicher mit Mengengrenze:** Die Grundkacheln (`chunkCache`, `CHUNK_CAP = 200`) wuchsen in
  derselben Fahrt von 5 auf 81 Einträge, 13,6 auf 220 MB (je 1088 × 624). Rechnerische Obergrenze bei dieser Größe:
  544 MB. Er hält nur Canvas, keine Bitmaps; K2 trifft ihn nicht. Er war nicht Teil dieses Auftrags und ist
  unverändert. Er ist der größte Teil des Wachstums, das nach K1 und K2 bleibt, und betrifft auch den Desktop.
  Die Feldbilder (`agriSprites`, höchstens 500) wuchsen von 15 auf 29 MB.
- **Kein echtes Gerät, kein Produktionsdatensatz.** Echte Dörfer haben Käufe und sind dichter bebaut.
- **Backzeit:** Ohne Grafikkarte gemessen. Wie lange ein Abzug auf einem Telefon braucht, ist offen.
- **Transienter Zustand:** Zwischen Backen und Übernahme der Bitmap existieren kurz beide Puffer im Browser (die
  Bitmap entsteht, die Canvas ist noch da). Das betrifft höchstens die wenigen Einträge, die gerade gebacken wurden.
- Safari und Firefox sind nicht gemessen. Das Freigeben einer Canvas über ihre Größe ist dort üblich; geprüft habe
  ich es nur in Chrome.
