# Grafikauftrag 10: drei Häuschen der Kornkammer

**Stand 1.1.2027: durch Stephan freigegeben, mit allen vier Vorschlägen. Sechs Bilder erzeugt und technisch geprüft; 1b, 2b und 3a durch Stephan ausgewählt und unverändert auf dem Arbeitszweig integriert, Größe und Nachtlicht am 1.1.2027 durch Stephan abgenommen. Gemergt mit PR 324 (`813eda4e`), laut Lovable veröffentlicht (Stand `bffc7814`, geprüft am 1.1.2027).** Betrifft `grain-cottage`, `grain-cottage-2` und `grain-cottage-3` (Kornkammer).

## Ziel

Das Häuschen ist nach der Zählung in der [Stilvorlage](../STILVORLAGE.md) (Abschnitt 5) der häufigste Haustyp, 41 % der berechneten Häuser. Die drei neuen Häuser gehören zu den fertigen Handwerkerhäusern ([Auftrag 01c](01c-grain-handwerker-neubild.md), [Auftrag 02](02-grain-handwerker-2-und-3.md)) und Bauernhäusern ([Auftrag 09](09-grain-farmhouse.md)) der Kornkammer: Lehmfachwerk auf Feldsteinen unter Reet, aber niedriger, schmaler und ohne Tor.

| | Haus 1, Giebelhaus | Haus 2, Haus mit Kammer | Haus 3, Walmhaus |
|---|---|---|---|
| Ersetzt | `grain-cottage` | `grain-cottage-2` | `grain-cottage-3` |
| Zur Straße (links) | Giebel mit Tür | lange Seite mit Tür, zwei Luken | Giebel mit Tür und Luke |
| Giebel | spitz, Bretter mit Bodenluke | spitz, Fachwerk mit Lehm | oben abgewalmt |
| Rechts | lange Wand, zwei Luken | Giebel mit niedriger Bretterkammer | lange Wand, eine Luke |

**Was gegenüber heute entfällt:** zwei Schornsteine, Glasfenster, Läden, weißer Putz und orange Wände, Backofen, Holzstapel und offener Schuppen, Türstufe, Stangen am First und violette Säume. Bei `grain-cottage` liegt der Eingang außerdem auf der rechten Seite, laut Code also von der Straße weg, und das Haus steht schräg zur Karte (0,28 statt 0,5).

## Entschieden durch Stephan am 1.1.2027

1. **Alle drei Häuser neu.** Die Stilvorlage sah das nur für `grain-cottage` vor, `-2` und `-3` sollten vorerst bleiben. Neben den neuen Bauernhäusern fallen beide durch Farbe, Kontrast, Schornstein und Glasfenster auf. Die Dachkorrekturen dieser zwei Häuser entfallen damit.
2. **Giebeldreieck aus Brettern an Haus 1**, damit es sich vom Bauernhaus mit Lehmgiebel unterscheidet.
3. **Niedrige, geschlossene Bretterkammer an Haus 2**, wie beim Häuschen der Hügel. Der Backofen am heutigen `grain-cottage-2` entfällt.
4. **Kein Schornstein, kein Garten, kein Beiwerk**, wie bei den anderen neuen Häusern.

## Reihenfolge

Jedes Haus in einem eigenen neuen Chat, zuerst Haus 1. Je Haus beide Bilder aus seinem Ordner in dieser Reihenfolge hochladen:

1. `1-Schablone.png`: glatte Farbflächen ohne Umrisslinien
2. `2-Material.jpg`: die Materialtafel; Haus 1 und 3 haben dieselbe, Haus 2 eine andere. Beide sind aus Auftrag 09 bekannt.

Für alle Bilder das Gemini-Modell Neon verwenden und in den Messwerten nennen.

Zuerst nur **ein** Bild erzeugen und mit der Liste unten prüfen. Bestanden: noch eine Fassung im neuen Chat. Nicht bestanden: ein zweiter Versuch im neuen Chat, danach mit diesem Haus aufhören und beide Bilder mit Messwerten zurückgeben. Die anderen Häuser trotzdem erzeugen. Nicht nachbearbeiten. Nur dünne dunkle Linien sind kein Grund abzubrechen, bitte in den Messwerten vermerken.

## Text für Haus 1, Giebelhaus

> Male ein neues Bild: ein kleines Wohnhaus aus Fachwerk mit der Tür im Giebel in einem Dorf in der norddeutschen Tiefebene um 1500, als fein gemaltes Gebäude für ein Aufbauspiel. Ein schlichtes, niedriges, gepflegtes Haus einfacher Leute, deutlich kleiner als ein Bauernhaus.
>
> **Bild 1 ist nur ein Bauplan aus Farbflächen.** Übernimm daraus Blickwinkel, Parallelprojektion, Maße, Dachform und die Lage aller Teile. Die glatten Flächen selbst dürfen im fertigen Bild nicht mehr zu sehen sein: Jede Fläche wird vollständig mit gemaltem Material gefüllt.
>
> **Bild 2 ist nur eine Materialtafel**, kein Gebäude: oben Reet, unten Feldsteine für den linken Sockel, Feldsteine für den rechten Sockel, Lehm und Holz. Male die Flächen aus Bild 1 mit diesen Materialien und in dieser Feinheit. Die einzelnen Stücke und ihre Anordnung kommen im Bild nicht vor.
>
> **Die Teile in Bild 1:** steiles Reetdach mit weichem, leicht überhängendem Rand. Unter allen Wänden ein niedriger Sockel aus Feldsteinen. Darüber Eichenfachwerk aus senkrechten und waagerechten Balken, die Felder mit Lehm verstrichen. Links die Giebelwand, in ihrer Mitte eine schlichte, schmale Brettertür zwischen zwei Eichenpfosten, die durch den Sockel hindurch bis zum Boden reicht. **Die Tür reicht vom Boden bis an den waagerechten Eichenbalken über der Wand**, mit geradem oberem Abschluss; zwischen Tür und Balken ist kein Lehm. Auf diesem Balken ein spitzes Giebeldreieck aus senkrechten, verwitterten Brettern mit einer kleinen geschlossenen Bodenluke. Rechts die lange, niedrige Wand mit zwei kleinen geschlossenen Holzluken in den Lehmfeldern. Kein Anbau.
>
> **Material wie in Bild 2:** Das Reet ist gealtert und besteht aus vielen feinen, dichten Halmen, die vom First zur Traufe laufen, über das ganze Dach gleichmäßig im Ton, ohne Flecken und ohne sich wiederholende Stellen, ohne abstehende Büschel und ohne stufige Lagen. Den First deckt ein schlichter Reetwulst. Der Lehm ist matt und erdig, sandfarben, leicht uneben, mit höchstens wenigen feinen Rissen, kein weißer Putz. Der Sockel besteht aus rundlichen, unterschiedlich großen, graubraunen Feldsteinen mit weichen braunen Fugen. Die Bretter im Giebel sind etwas grauer als Tür und Balken. Die Bretter haben weiche, schmale Fugen in einem etwas dunkleren Braun, nicht schwarz.
>
> **Malweise:** warm, plastisch, fein. Kanten entstehen nur dort, wo helle und dunkle Farbe aufeinandertreffen. Keine Umrisslinien um Balken, Steine, Bretter, Tür oder Luken, keine Tuschelinien, kein Comic.
>
> **Licht und Farbe wie Bild 1:** Beide Wände sind fast gleich hell, die rechte nur wenig dunkler. Weiches Tageslicht von oben, sanfte Schatten unter den Dachrändern, kein schräger Schattenwurf auf den Wänden. Reet im Mittel `#986f45`, Lehm links `#d9bd8a`, rechts `#c6ab7c`, Feldstein links `#9a8c78`, rechts `#8a7d6b`, Eiche `#8a5e38`.
>
> **Nicht zeichnen:** Walm, Lehm im Giebeldreieck, großes Tor, zweite Tür, Schrägstreben, Zierfachwerk, Türbogen, gebogene Hölzer, Eisenbänder, Beschläge an Tür und Luken, Backofen, Schornstein, Rauchloch, Dachgaube, Dachziegel, Schiefer, Backstein, weißer Putz, Glasfenster, offene oder bunte Fensterläden, Farbanstrich, Stangen oder gekreuzte Hölzer am First, Türstufe, Blumen, Beete, Kräuter, Ranken, Zaun, Fässer, Holzstapel, Säcke, Kisten, Bank, Laterne, Schild, Schrift, Feuer, Dachrinne, loses Beiwerk, Moos, Menschen, Tiere, Boden, Schatten auf dem Boden, Hintergrund.
>
> **Ausgabe:** ein einzelnes Haus vollständig im Bild, mit etwas Rand, auf einfarbigem mittlerem Grau `#808080` ohne Verlauf.

## Text für Haus 2, Haus mit Kammer

> Male ein neues Bild: ein kleines Wohnhaus aus Fachwerk mit der Tür in der langen Seite und einer niedrigen Kammer aus Brettern in einem Dorf in der norddeutschen Tiefebene um 1500, als fein gemaltes Gebäude für ein Aufbauspiel. Ein schlichtes, niedriges, gepflegtes Haus einfacher Leute, deutlich kleiner als ein Bauernhaus.
>
> **Bild 1 ist nur ein Bauplan aus Farbflächen.** Übernimm daraus Blickwinkel, Parallelprojektion, Maße, Dachform und die Lage aller Teile. Die glatten Flächen selbst dürfen im fertigen Bild nicht mehr zu sehen sein: Jede Fläche wird vollständig mit gemaltem Material gefüllt.
>
> **Bild 2 ist nur eine Materialtafel**, kein Gebäude: oben Reet, unten Feldsteine für den linken Sockel, Feldsteine für den rechten Sockel, Lehm und Holz. Male die Flächen aus Bild 1 mit diesen Materialien und in dieser Feinheit. Die einzelnen Stücke und ihre Anordnung kommen im Bild nicht vor.
>
> **Die Teile in Bild 1:** steiles Reetdach mit weichem, leicht überhängendem Rand. Der First läuft von links hinten nach rechts vorn, die große Dachfläche liegt links. Unter allen Wänden ein niedriger Sockel aus Feldsteinen. Darüber Eichenfachwerk aus senkrechten und waagerechten Balken, die Felder mit Lehm verstrichen. Links unter dem Dachrand die lange Wand, darin von links nach rechts: eine kleine geschlossene Holzluke, eine schlichte Brettertür zwischen zwei Eichenpfosten und eine zweite kleine geschlossene Holzluke. **Die Tür reicht vom Boden bis unter den Dachrand**, ohne Balken und ohne Lehmfeld darüber. Rechts die spitze Giebelwand aus Fachwerk und Lehm. Vor ihr steht eine niedrige, rundum geschlossene Kammer aus senkrechten Brettern mit einem eigenen flach geneigten Dach aus verwitterten Brettern und einer kleinen geschlossenen Luke. Sie hat keine Tür.
>
> **Material wie in Bild 2:** Das Reet ist gealtert und besteht aus vielen feinen, dichten Halmen, die vom First zur Traufe laufen, über das ganze Dach gleichmäßig im Ton, ohne Flecken und ohne sich wiederholende Stellen, ohne abstehende Büschel und ohne stufige Lagen. Den First deckt ein schlichter Reetwulst. Der Lehm ist matt und erdig, sandfarben, leicht uneben, mit höchstens wenigen feinen Rissen, kein weißer Putz. Der Sockel besteht aus rundlichen, unterschiedlich großen, graubraunen Feldsteinen mit weichen braunen Fugen. Das Bretterdach der Kammer ist graubraun und matt. Die Bretter haben weiche, schmale Fugen in einem etwas dunkleren Braun, nicht schwarz.
>
> **Malweise:** warm, plastisch, fein. Kanten entstehen nur dort, wo helle und dunkle Farbe aufeinandertreffen. Keine Umrisslinien um Balken, Steine, Bretter, Tür oder Luken, keine Tuschelinien, kein Comic.
>
> **Licht und Farbe wie Bild 1:** Beide Wände sind fast gleich hell. Die rechte Giebelwand und die Kammer sind nur ganz wenig dunkler als die linke Wand, nicht im Schatten. Weiches Tageslicht von oben, sanfte Schatten unter den Dachrändern, kein schräger Schattenwurf auf den Wänden. Reet im Mittel `#986f45`, Lehm links `#d9bd8a`, rechts `#cfb381`, Feldstein links `#9a8c78`, rechts `#918471`, Eiche `#8a5e38`.
>
> **Nicht zeichnen:** Walm, Bretter im Giebel, offener Schuppen, Reet auf der Kammer, großes Tor, zweite Tür, Schrägstreben, Zierfachwerk, Türbogen, gebogene Hölzer, Eisenbänder, Beschläge an Tür und Luken, Backofen, Schornstein, Rauchloch, Dachgaube, Dachziegel, Schiefer, Backstein, weißer Putz, Glasfenster, offene oder bunte Fensterläden, Farbanstrich, Stangen oder gekreuzte Hölzer am First, Türstufe, Blumen, Beete, Kräuter, Ranken, Zaun, Fässer, Holzstapel, Säcke, Kisten, Bank, Laterne, Schild, Schrift, Feuer, Dachrinne, loses Beiwerk, Moos, Menschen, Tiere, Boden, Schatten auf dem Boden, Hintergrund.
>
> **Ausgabe:** ein einzelnes Haus vollständig im Bild, mit etwas Rand, auf einfarbigem mittlerem Grau `#808080` ohne Verlauf.

## Text für Haus 3, Walmhaus

> Male ein neues Bild: ein kleines Wohnhaus aus Fachwerk mit abgewalmtem Giebel in einem Dorf in der norddeutschen Tiefebene um 1500, als fein gemaltes Gebäude für ein Aufbauspiel. Ein schlichtes, niedriges, gepflegtes Haus einfacher Leute, deutlich kleiner als ein Bauernhaus.
>
> **Bild 1 ist nur ein Bauplan aus Farbflächen.** Übernimm daraus Blickwinkel, Parallelprojektion, Maße, Dachform und die Lage aller Teile. Die glatten Flächen selbst dürfen im fertigen Bild nicht mehr zu sehen sein: Jede Fläche wird vollständig mit gemaltem Material gefüllt.
>
> **Bild 2 ist nur eine Materialtafel**, kein Gebäude: oben Reet, unten Feldsteine für den linken Sockel, Feldsteine für den rechten Sockel, Lehm und Holz. Male die Flächen aus Bild 1 mit diesen Materialien und in dieser Feinheit. Die einzelnen Stücke und ihre Anordnung kommen im Bild nicht vor.
>
> **Die Teile in Bild 1:** steiles Reetdach mit weichem, leicht überhängendem Rand. Der vordere Giebel ist oben abgewalmt: Dort liegt eine schräge Dachfläche, ebenfalls aus Reet, im selben Ton, die ohne Kante weich in die große Dachfläche übergeht. Unter allen Wänden ein niedriger Sockel aus Feldsteinen. Darüber Eichenfachwerk aus senkrechten und waagerechten Balken, die Felder mit Lehm verstrichen. Links die Giebelwand, darin links eine kleine geschlossene Holzluke und etwas rechts der Mitte eine schlichte, schmale Brettertür zwischen zwei Eichenpfosten, die durch den Sockel hindurch bis zum Boden reicht. **Die Tür reicht vom Boden bis an den waagerechten Eichenbalken über der Wand**, mit geradem oberem Abschluss; zwischen Tür und Balken ist kein Lehm. Über dem Balken bis zum Walm ein schmaler Streifen aus Fachwerk und Lehm. Rechts die lange, niedrige Wand mit einer kleinen geschlossenen Holzluke. Kein Anbau.
>
> **Material wie in Bild 2:** Das Reet ist gealtert und besteht aus vielen feinen, dichten Halmen, die vom First zur Traufe laufen, über das ganze Dach gleichmäßig im Ton, ohne Flecken und ohne sich wiederholende Stellen, ohne abstehende Büschel und ohne stufige Lagen. Den First deckt ein schlichter Reetwulst. Der Lehm ist matt und erdig, sandfarben, leicht uneben, mit höchstens wenigen feinen Rissen, kein weißer Putz. Der Sockel besteht aus rundlichen, unterschiedlich großen, graubraunen Feldsteinen mit weichen braunen Fugen. Die Bretter haben weiche, schmale Fugen in einem etwas dunkleren Braun, nicht schwarz.
>
> **Malweise:** warm, plastisch, fein. Kanten entstehen nur dort, wo helle und dunkle Farbe aufeinandertreffen. Keine Umrisslinien um Balken, Steine, Bretter, Tür oder Luken, keine Tuschelinien, kein Comic.
>
> **Licht und Farbe wie Bild 1:** Beide Wände sind fast gleich hell, die rechte nur wenig dunkler. Weiches Tageslicht von oben, sanfte Schatten unter den Dachrändern, kein schräger Schattenwurf auf den Wänden. Reet im Mittel `#986f45`, Lehm links `#d9bd8a`, rechts `#c6ab7c`, Feldstein links `#9a8c78`, rechts `#8a7d6b`, Eiche `#8a5e38`.
>
> **Nicht zeichnen:** Bretter im Giebel, großes Tor, zweite Tür, Schrägstreben, Zierfachwerk, Türbogen, gebogene Hölzer, Eisenbänder, Beschläge an Tür und Luken, Backofen, Schornstein, Rauchloch, Dachgaube, Dachziegel, Schiefer, Backstein, weißer Putz, Glasfenster, offene oder bunte Fensterläden, Farbanstrich, Stangen oder gekreuzte Hölzer am First, Türstufe, Blumen, Beete, Kräuter, Ranken, Zaun, Fässer, Holzstapel, Säcke, Kisten, Bank, Laterne, Schild, Schrift, Feuer, Dachrinne, loses Beiwerk, Moos, Menschen, Tiere, Boden, Schatten auf dem Boden, Hintergrund.
>
> **Ausgabe:** ein einzelnes Haus vollständig im Bild, mit etwas Rand, auf einfarbigem mittlerem Grau `#808080` ohne Verlauf.

## Vor der Rückgabe prüfen

- Steigung an Boden, Traufe und First 0,45 bis 0,55, Unterschied höchstens 0,07
- Linke Bildhälfte höchstens 1,4-mal so hell wie die rechte; bei Haus 2 besonders darauf achten, der rechte Giebel des Langhauses aus Auftrag 09 war zu dunkel
- Tür mindestens 91 % so hoch wie in der Schablone, bis zum Boden, oben am Balken oder am Dachrand
- Keine dunklen Konturen; dünne Linien vermerken
- Reet gleichmäßig, ohne Büschel und ohne Flecken, die sich wiederholen; Walm im selben Ton wie das Hauptdach
- Lehm sandfarben, nicht weiß und nicht orange; Sockel aus Feldsteinen an allen Wänden des Hauses
- Nichts von der Materialtafel als einzelnes Stück sichtbar
- Haus 1: Tür in der Mitte des linken Giebels, Bretter nur im Giebeldreieck, zwei Luken rechts
- Haus 2: lange Wand links mit einer Tür und zwei Luken, geschlossene Kammer am rechten Giebel, nicht gespiegelt
- Haus 3: Walm vorn, eine Luke links neben der Tür, eine Luke rechts
- Kein Schornstein, kein Glas, kein Garten, keine Eisenbeschläge, kein loses Beiwerk

## Rückgabe

`haeuschen-kornkammer-1a.png` und `-1b.png`, `-2a.png` und `-2b.png`, `-3a.png` und `-3b.png` in voller Größe, dazu die Originaldateien und die Messwerte.

## Ergebnis

Je zwei Fassungen, alle mit Gemini Neon. Nachgemessen mit `bildpruefung.py`, freigestellt auf 480 Pixel; Türhöhe nach Claude Chat:

| | 1a | 1b | 2a | 2b | 3a | 3b | Vorgabe |
|---|---|---|---|---|---|---|---|
| Tür gegen Schablone | **65 %** | 93 % | **79 %** | 92 % | 92 % | **71 %** | mindestens 91 % |
| Fluchtung | 0,02 | 0,02 | 0,06 | 0,01 | 0,03 | 0,02 | höchstens 0,07 |
| Licht links zu rechts (Wände) | 1,27 | 1,30 | 1,24 | 1,27 | 1,30 | 1,28 | höchstens 1,4 |

- Grundkanten (0,49 bis 0,52), Sättigung und Farbsaum sind bei allen sechs im Rahmen.
- **Nicht bestanden:** 1a, 2a und 3b, über der Tür sitzen ein zweiter Balken und ein Lehmfeld.
- **1b:** dunkle Bänder an beiden Luken rechts, obwohl der Text sie ausschließt.
- **3a:** Walm heller als das Hauptdach, wie beim Bauernhaus `grain-farmhouse-3`.
- Alle sechs haben dünne dunkle Linien; der Lehm rechts ist dunkler als im Text.
- **Eingebaut, auf Entscheidung von Stephan unverändert:** 1b als `grain-cottage` (480 × 466, Breite 18,4), 2b als `grain-cottage-2` (478 × 480, Breite 19,3), 3a als `grain-cottage-3` (480 × 458, Breite 19,3). Die Bänder an 1b bleiben, die Handwerkerhäuser und `grain-farmhouse-3` haben dieselben.
- Nachts fällt schwaches Licht durch die Fugen der Luken und unter der Tür; Bodenluke und Kammer bleiben dunkel. Die alten Bilder und Nachtmasken liegen mit `-2027-01-01` in `cohesive/legacy/`.
- Im Spiel angesehen: Tag, gespiegelt, Schnee mit Festschmuck, Nacht. Nicht angesehen: Feuer, Hochwasser, Pfingstschmuck, Telefon und Tablet.

## Historische Grundlage

Plausible Rekonstruktion, Recherche offen. Zwei weitere Suchen am 1.1.2027 (Katen und Kötterhäuser in Niedersachsen um 1500, ältestes datiertes Köthnerhaus) ergaben **keinen Beleg für ein kleines Dorfhaus dieser Gegend um 1500**. Gesehen wurden nur Suchauszüge, nicht die Seiten selbst. Nächster Fund ist eine Kate in Fachwerk, die der Suchauszug der [Deutschen Digitalen Bibliothek](https://www.deutsche-digitale-bibliothek.de/item/ACG4T5ADB3ZVGEUCRT6FAHPKKLMK4QXA) auf 1595 datiert, in Schröttinghausen bei Bielefeld: fast hundert Jahre später und außerhalb der Gegend.

| Bauteil | Grad | Grundlage |
|---|---|---|
| Kleines Wohnhaus in Fachwerk | keiner für 1500 | Kate von 1595 wie oben, nur Suchauszug |
| Lehm in den Feldern, Reetdach, Haus ohne Schornstein | keiner für 1500 | wie [Auftrag 09](09-grain-farmhouse.md) |
| Feldsteinsockel, Bretter im Giebel, Walm, Bretterkammer, Luken, Reetwulst am First | keiner | Annahme |

## Technik

Die Schablonen `10-flaechenschablone-haus-1.png` bis `-3.png` entstehen mit `scripts/grafik/flaechenschablone_10.py` (`giebelkate`, `traufkate`, `walmkate`). Die Türen sind rund 10 % höher gezeichnet als die Regel von 5,5 Einheiten; an Haus 2 verdeckt der Dachrand den oberen Teil, sichtbar sind 5,5. Die rechte Wand von Haus 2 ist in der Schablone heller angelegt als bei den anderen. Materialtafeln sind `09-materialtafel-haus-1-und-3.jpg` (Haus 1 und 3) und `09-materialtafel-haus-2.jpg` (Haus 2), weil sie in Auftrag 09 gut funktioniert haben. Breite im Spiel nach der Schablone, als Wert im Register: 18,4, 19,3 und 19,3. Das Spiel zeichnet Wohnhäuser 1,15-mal so breit (`HOME_GROW`).

Beim Einbau durch Claude Code: Breite je Bild, Türposition für den Festschmuck, Dachfläche für den Schnee neu ziehen (`roof-areas.ts`), neue Nachtmasken, alte Bilder nach `cohesive/legacy/`, Ansicht im Spiel bei Tag, gespiegelt, Schnee und Nacht.
