# Stil- und Perspektivvorlage für Gebäude (Paket 2)

**Stand 30.12.2026: durch Stephan freigegeben, mit den Vorschlägen S1 bis S6.** Die Freigabe gilt der Vorlage. Einzelne Bilder, die Korrektur vorhandener Bilder (Schritt 0) und jeder Merge brauchen weiterhin eine eigene Freigabe.

- Schablone für Bildaufträge: [`perspektivschablone.svg`](perspektivschablone.svg) (Strichzeichnung, erzeugt mit `scripts/grafik/schablone.py`)
- Prüfung gelieferter Bilder: `python3 scripts/grafik/bildpruefung.py bild.webp`
- Bestand und Befunde: [`GRAFIKPROJEKT.md`](GRAFIKPROJEKT.md)

Die Vorlage gilt für neue und ersetzte Gebäudebilder der Karte. Spital und Waage behalten ihre eigenen freigegebenen Festlegungen. Innenräume, Felder und Landschaft sind nicht Teil dieses Entwurfs.

## 1. Entscheidungen (alle Vorschläge am 30.12.2026 angenommen)

| Nr. | Frage | Entschieden | Warum |
|---|---|---|---|
| S1 | Wie stark darf das Licht von links kommen? Das Spiel spiegelt 59 % der Häuser zur Straße, ihr gemaltes Licht kommt dann von rechts. | Weiches Licht von oben, linke Bildhälfte höchstens 1,4-mal so hell wie die rechte, gemessen mit `bildpruefung.py` (Beschluss Stephan 30.12.2026, zuvor 1,2) | Die Spiegelung fällt dann kaum auf. Zwei Bilder je Haus würden die Ladelast der Häuser verdoppeln. |
| S2 | Wie groß sind Türen im Verhältnis zu Menschen? | Haustür 5,5, Tor 8 Welteinheiten; Figur 5 | Heute ist die Figur an manchen Bauernhäusern größer als Tür oder Tor. |
| S3 | Wie hoch dürfen Stadthäuser sein? | Zwei Vollgeschosse und Giebel, Giebelhaus höchstens drei | Heute bis zu vier Geschosse, dadurch wirken sie wie Türme neben den Dorfhäusern. Seit 1.1.2027 für die Seestädte belegt, siehe [Auftrag 14](auftraege/14-stadthaus.md). Ausnahme: das Fachwerkhaus mit zwei niedrigen Obergeschossen, [Auftrag 15](auftraege/15-fachwerkhaus.md). |
| S4 | Soll das Stadthaus je Ortscharakter eigene Bilder bekommen? | Ja | Es ist das häufigste einzelne Bild und sieht heute in allen drei Orten gleich aus. |
| S5 | Handwerkerhaus in Hafenorten: heute ein schmales Backsteinhaus mit Treppengiebel. Festgelegt ist ein ländliches, reetgedecktes Handwerkerhaus mit Holzlager. | Nach der Festlegung neu zeichnen, auch an der Küste | Sonst trägt ein ländlicher Haustyp ein städtisches Bild. In den Hügeln Bruchstein und Schiefer statt Reet (Beschluss Stephan 31.12.2026). |
| S6 | Womit beginnen? | Ein einzelnes Probebild: `grain-handwerker` | Stärkste Fluchtung unter den Dorfhäusern, Haustyp bereits festgelegt, zwei Geschwisterbilder zum Vergleich |

## 2. Regeln

„Prüfwert“ ist das, was `bildpruefung.py` misst. Die Messung ist ein Hinweis und ersetzt nicht den Blick auf das Bild.

### 2.1 Kamera und Perspektive

| Regel | Prüfwert |
|---|---|
| Parallelprojektion ohne Fluchtpunkt: Kanten einer Richtung laufen am Boden, an der Traufe und am First parallel | Fluchtung höchstens 0,07 |
| Beide Grundkanten steigen von der vorderen Ecke mit 1:2 | Steigung 0,45 bis 0,55 |
| Senkrechte bleiben senkrecht, Wände laufen nach oben nicht zusammen | mit dem Auge |
| Eingangs- oder Giebelseite ist die linke vordere Wand | mit dem Auge |
| Bildmitte ist Kachelmitte; der Grundriss bleibt auf seiner Kachel (32 × 16 Welteinheiten) | Vorderecke bei 25 bis 75 % der Breite |

Zur Eichung liefert der konstruierte Hauskörper der Schablone 0,50 und 0,00.

Zur Eingangsseite: Laut `faceFlip` (`world.ts`) zeigt ein ungespiegeltes Haus seine linke Wand zur Straße. `grain-cottage`, `workshop-cottage`, `workshop-cottage-2`, `gateway-cottage`, `gateway-cottage-2` und die sechs Giebelhäuser für Hügel und Küste haben den Eingang rechts. (Die zusätzliche Drehung von `gateway-cottage-3` ist mit dem neuen Bild aus Auftrag 13 entfallen.) Ihre Türen dürften also von der Straße weg zeigen. Das ist aus dem Code abgeleitet und noch nicht im Spiel gesichtet.

### 2.2 Licht und Schatten

- Tageslicht von oben, leicht von links. Rechte Wand etwas dunkler, nie schwarz. Prüfwert links zu rechts: 1,0 bis 1,4.
- Kein Schlagschatten auf dem Boden, den setzt das Spiel. Schatten unter Traufe und Vordach gehören ins Bild.
- Am Tag kein leuchtendes Fenster, keine Fackel, kein offenes Feuer. Nachtlicht liegt in der eigenen Maske. Heute verletzen das unter anderem `workshop-hut`, `townhouse`, `townhouse2`, `workshop-handwerker-2`.

### 2.3 Farben

Am Bestand gemessene Mittelwerte. Sie sind Zielfarben für das Material im Licht, keine Flächenfüllung.

| Material | Zielfarbe | Vorbild | Heute daneben |
|---|---|---|---|
| Reet, gealtert | `#766149` bis `#986f45` | `gateway-farmhouse-2`, `grain-farmhouse-2` | `grain-hut` `#ac7a3a`, `gateway-hut`: goldgelb |
| Backstein | `#996448` bis `#a45d31` | `gateway-cottage-3`, `grain-patrician` | `spital1` `#c63e19` |
| Bruchstein | `#8e7154` | `workshop-farmhouse-3` | `workshop-cottage-2` `#9f907b`: fast grau |
| Schiefer | `#5b5652` | `workshop-farmhouse-3`, `church` | – |
| Dachziegel | `#813e23` | `grain-patrician` | `grain-fachwerk` `#b25120` |
| Eiche | `#7b644f` bis `#8a5e38` | `gateway-farmhouse-2`, `grain-farmhouse` | – |

- Sättigung des ganzen Bildes 0,25 bis 0,60. Kein reines Weiß, kein reines Schwarz, kein Neonton.
- Unterscheidung der Orte über Material, nicht über Buntheit: **Kornkammer** Fachwerk und Reet, **Werkbank der Hügel** Bruchstein und Schiefer, **Tor zur Welt** Backstein. Bauernhaus, Häuschen und Hütte bleiben auch an der Küste ländlich.

### 2.4 Maßstab

Die Figur ist 5 Welteinheiten groß. Ein Haus ist gegenüber der Wirklichkeit verkürzt, seine Türen sind es nicht.

| Bauteil | Vorgabe | Heute, am Bild abgelesen (etwa ±10 %) |
|---|---|---|
| Haustür | 5,5 | `workshop-farmhouse-3` 2,6; `grain-farmhouse-2` 3,7; `grain-hut` 3,9; `workshop-cottage-2` 5,7 |
| Einfahrtstor | 8 | `grain-farmhouse` 4,7; `grain-farmhouse-2` und `gateway-farmhouse-2` 5,3 (alte Bilder, inzwischen ersetzt) |
| Vollgeschoss | 7 bis 8 | – |

Die Feinheit schwankt ebenfalls: 10 Bildpunkte je Einheit beim Giebelhaus, 25 bei der Hütte. Mit S3 rückt das zusammen, ohne größere Dateien.

### 2.5 Kanten, Boden und Detail

- Durchsichtiger Grund, saubere Kante ohne Farbsaum. Prüfwert: höchstens 1 % violette Randpixel. Bilder am besten auf neutralem Grau statt auf Magenta anlegen lassen.
- Das Haus endet an Sockel oder Schwelle. Kein Rasen, Pflaster, Hof, Zaun oder Garten; das legt das Spiel an.
- Keine Umrisslinie. Weicher Reetrand ist erwünscht.
- Einzelteile nur, wenn sie zum Haustyp gehören (Holzlager am Handwerkerhaus), höchstens drei.
- Muster wie Ziegel und Bruchstein so grob, dass sie bei mittlerem Zoom nicht flimmern.

### 2.6 Geschichte

Norddeutschland um 1500. Vor jedem Grafikauftrag steht je Bauteil der Quellengrad (A, B, C oder keiner). Ohne Beleg nicht zeichnen: Schornstein auf Reetdach, Blumenkasten, Dachgaube, Fensterläden mit bunter Farbe, große verglaste Fenster, Regenrinne, Volutengiebel. Städtische Belege gelten nicht für ländliche Häuser.

## 3. Lieferung

1. **An Claude Chat:** Schablone, Vorbilder, Haustyp mit Quellengraden, Maße, Ausschlussliste. Je Auftrag ein Haus.
2. **Zurück:** verlustfreies PNG mit durchsichtigem Grund, längste Kante mindestens 960 Bildpunkte, unbeschnitten.
3. **Technik (Claude Code):** Prüfung nach 2, Zuschnitt, WebP mit 480 Bildpunkten längster Kante, Eintrag im Register, neue Nachtmaske, Türmaß in `door-green.ts` (Festschmuck), Rauchpunkt in `VENTS`, Vergleich im Spiel neben den Nachbarhäusern, auch gespiegelt, im Winter und bei Nacht.
4. **Abnahme:** Review durch ChatGPT, Freigabe durch Stephan. Den Sichtvermerk der Nachtmaske setzt ein Mensch.

## 4. Vorbilder im Bestand

Kein Bild erfüllt alle Regeln. Von 54 geprüften Wohnhäusern und Speichern liegen beim Licht 4 (nach der früheren Grenze 1,2), bei der Fluchtung 16 und bei der Grundkante 3 von 53 messbaren im Rahmen, beim Farbsaum 15.

| Vorbild für | Bild | Einschränkung |
|---|---|---|
| Perspektive und Licht | `beginenhof` | violetter Saum, gemalter Hof |
| Perspektive | `church`, `cathedral` | Licht stärker seitlich |
| Ländliches Haus | `grain-farmhouse-2` | Schornstein entfällt, Tor zu klein |
| Reet und Backstein auf dem Land | `gateway-farmhouse-2`, `gateway-cottage-3`, seit Auftrag 13 in neuer Fassung | – |
| Bruchstein und Schiefer | `workshop-farmhouse-3` | Türen viel zu klein |

`grain-cottage` nannte die Bestandsaufnahme als Vorbild. Es ist parallel, aber schräg zur Karte gedreht (0,28 statt 0,5) und fällt deshalb weg.

## 5. Reihenfolge

Häufigkeit aus neun berechneten Dörfern (je drei pro Ortscharakter, 330 Tage alt, ohne Käufe): 1.803 Häuser. Echte Dörfer mit höherem Rang zeigen mehr Giebel- und Fachwerkhäuser; das ist nicht gemessen.

| Haustyp | Anteil | Bilder heute |
|---|---|---|
| Häuschen (`cottage`) | 41 % | 9 |
| Bauernhaus (`farmhouse`) | 31 % | 9 |
| Stadthaus (`townhouse`, `townhouse2`) | 18 % | 2 für alle Orte |
| Handwerkerhaus (`handwerker`) | 8 % | 9 |
| Speicher (`barn`) | 2 % | 3 |

| Schritt | Bilder | Grund | Was fehlt |
|---|---|---|---|
| 0 | keine neuen: violette Säume an den Häusern entfernen, die bleiben; Eingangsseite im Spiel prüfen | Fehler ohne Neuzeichnung | Freigabe, da freigegebene Bilder betroffen |
| 1 | Probebild `grain-handwerker` | Fluchtung 0,44 | Fassung 3a aus [Auftrag 01c](auftraege/01c-grain-handwerker-neubild.md) auf dem Arbeitszweig integriert und gemergt, nicht veröffentlicht |
| 2 | Handwerkerhaus, übrige 8; Kornkammer alle 3 in Neufassung (Entscheidung Stephan 1.1.2027, [Auftrag 11](auftraege/11-grain-handwerker.md)) | Fluchtung bis 0,32; an der Küste falscher Haustyp | S5 |
| 3 | Stadthaus, 2 je Ort | überall dasselbe Bild, Schornsteinaufsätze, Gauben, Blumenkästen | S3, S4, Recherche; kleine Änderung am Register |
| 4 | Häuschen: `workshop-cottage`, `-2`, `-3`, `gateway-cottage`, `-2`, `grain-cottage`, `-2`, `-3` (die beiden letzten nach Entscheidung von Stephan am 1.1.2027) | häufigster Typ; Ziergärten, Eingangsseite, Schieflage | Recherche |
| 5 | Bauernhaus: `workshop-farmhouse`, `-2`, `-3`, `grain-farmhouse`, `-2`, `-3` (die beiden letzten nach Entscheidung von Stephan am 1.1.2027), `gateway-farmhouse`, `-3` | Türmaße, gemalte Höfe | Recherche |
| 6 | Fachwerkhaus, Steinhaus, Giebelhaus, Patrizierhof (18) | Fluchtung bis 0,48, falscher Kamerawinkel, zu hoch | S3, Recherche |
| 7 | Sonderbauten: `seat3`, `inn`, `badestube`, `guildhall`, `exchange`, `orangery`, `bigstore`, `herbhut`, `harvesthall` | Fluchtung oder Kamerawinkel | Einzelprüfung |

Vorerst bleiben (`gateway-farmhouse-2` und `gateway-cottage-3` sind mit [Auftrag 13](auftraege/13-gateway-cottage-3-farmhouse-2.md) neu gemalt): `grain-hut`, `gateway-hut`, `workshop-hut`, Kirchen, Rathaus, Beginenhof, Spital, Waage.

## 6. Grenzen

- Die Messwerte sind Schätzungen aus Bildkanten und Helligkeiten. Anbauten, Zäune und runde Formen verfälschen sie.
- Die historischen Aussagen sind Verdachtsfälle ohne Quellengrad. Recherche und Planfassungen liegen nicht vor.
- Nicht am Telefon und nicht auf der Live-Seite geprüft.
