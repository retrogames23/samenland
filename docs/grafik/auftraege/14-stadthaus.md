# Grafikauftrag 14: sechs Stadthäuser, zwei je Ortscharakter

**Stand 1.1.2027: durch Stephan mit allen fünf Vorschlägen freigegeben. Runde 1 erstellt, geprüft und integriert: 1b mit matter getöntem Dach, 3b ohne die vier Bänder an den Luken, 4b unverändert; im Spiel durch Stephan abgenommen. Runde 2 (Haus 2, 5 und 6) erstellt, geprüft und integriert: 2a unverändert, 5a mit um 11 % hellerer rechter Wand, 6a ohne die vier kurzen Bänder und mit um 10 % hellerer rechter Wand; im Spiel durch Stephan abgenommen. Gemergt am 2.1.2027 mit [PR 341](https://github.com/retrogames23/samenland/pull/341) als `463a5b89`, nicht veröffentlicht. 2b, 5b und 6b werden nicht mehr gebraucht. Die früheren Bilder liegen in `cohesive/legacy/`.** Betrifft `townhouse` und `townhouse2`, heute je ein Bild für alle drei Orte.

## Ziel

Die beiden Stadthäuser sind die häufigsten städtischen Häuser und sehen heute in jedem Dorf gleich aus. Sie haben bis zu vier Geschosse, Gauben, Blumenkästen, grüne Läden, Schornsteine mit Aufsätzen und brennende Fackeln am Tag. Nach S3 und S4 der [Stilvorlage](../STILVORLAGE.md) bekommen sie zwei Geschosse mit Giebel und je Ortscharakter eigene Bilder. An geraden Straßen malt das Spiel alle städtischen Häuser abwechselnd als `townhouse` und `townhouse2` (`street-layout.ts`, auch Handwerker- und Fachwerkhäuser). Darum hat jeder Ort ein Haus mit dem Giebel und eines mit der langen Seite zur Straße.

| | Haus 1 | Haus 2 | Haus 3 | Haus 4 | Haus 5 | Haus 6 |
|---|---|---|---|---|---|---|
| Ort | Kornkammer | Kornkammer | Hügel | Hügel | Küste | Küste |
| Ersetzt | `townhouse` | `townhouse2` | neu, `townhouse` | neu, `townhouse2` | neu, `townhouse` | neu, `townhouse2` |
| Zur Straße (links) | lange Seite, großes Tor | Giebel | lange Seite | Giebel | Treppengiebel | lange Seite |
| Erdgeschoss | Fachwerk, Lehm | Fachwerk, Lehm | Bruchstein | Bruchstein | Backstein | Backstein |
| Obergeschoss | Fachwerk, Lehm, vorragend | ebenso | ebenso | Bruchstein | Backstein | Fachwerk mit Backstein, vorragend |
| Dach | Ziegel | Ziegel | Schiefer | Schiefer | Ziegel | Ziegel |
| Breite im Register | 22,8 | 22,8 | 22,8 | 20,8 | 19,2 | 22,8 |
| Höhe im Spiel, heute 37 und 32 | 32 | 31 | 31 | 31 | 31 | 31 |

## Vorschläge, am 1.1.2027 durch Stephan angenommen

1. **Ziegel statt Reet auf den Stadthäusern der Kornkammer.** Das weicht vom Ortscharakter „Fachwerk und Reet“ ab, der für die Dorfhäuser weiter gilt. Dafür spricht, dass Reet aus Städten verbannt wurde, in Flensburg laut [IG Baupflege](https://www.igbaupflege.de/de/lexikon/konstruktion-dach/dach.php) schon im 14. Jahrhundert, und dass Fachwerk- und Patrizierhaus der Kornkammer bereits Ziegeldächer haben.
2. **Kleine Bleiglasfenster im Erdgeschoss**, im Obergeschoss nur Luken. Hinter den Fenstern liegt die beheizte Stube, oben der Speicher. So unterscheiden sich Stadthäuser auf den ersten Blick von Dorfhäusern.
3. **Treppengiebel an der Küste** schlicht, mit fünf Stufen und zwei flachen Blendnischen. Hohe Pfeiler und Maßwerk bleiben dem Patrizierhaus vorbehalten.
4. **Kein Schornstein** und kein Verkaufsladen mehr. Der Laden von `townhouse2` entfällt.
5. **Zwei Runden:** zuerst Haus 1, 3 und 4. Für das Ziegeldach gibt es im Bestand kein brauchbares Muster. Das Dach des abgenommenen Hauses 1 wird zur Materialtafel für Haus 2, 5 und 6.

## Reihenfolge, Runde 1

Jedes Haus in einem eigenen neuen Chat. **Zuerst Haus 1**, danach Haus 3 und 4. Je Haus beide Bilder aus seinem Ordner in dieser Reihenfolge hochladen:

1. `1-Schablone.png`: glatte Farbflächen ohne Umrisslinien
2. `2-Material.jpg`: die Materialtafel, je Haus eine andere

Die heutigen Stadthäuser **nicht** als Vorbild hochladen. Für alle Bilder das Gemini-Modell Neon verwenden und in den Messwerten nennen.

Zuerst nur **ein** Bild erzeugen und mit der Liste unten prüfen. Bestanden: noch eine Fassung im neuen Chat. Nicht bestanden: ein zweiter Versuch im neuen Chat, danach mit diesem Haus aufhören und beide Bilder mit Messwerten zurückgeben. Die anderen Häuser trotzdem erzeugen. Nicht nachbearbeiten. Nur dünne dunkle Linien sind kein Grund abzubrechen, bitte in den Messwerten vermerken.

## Text für Haus 1, Ackerbürgerhaus der Kornkammer

> Male ein neues Bild: das Haus eines Ackerbürgers aus Fachwerk, mit der langen Seite zur Straße, in einer kleinen Landstadt in der norddeutschen Tiefebene um 1500, als fein gemaltes Gebäude für ein Aufbauspiel. Ein schlichtes, gepflegtes, zweigeschossiges Haus.
>
> **Bild 1 ist nur ein Bauplan aus Farbflächen.** Übernimm daraus Blickwinkel, Parallelprojektion, Maße, Dachform und die Lage aller Teile. Die glatten Flächen selbst dürfen im fertigen Bild nicht mehr zu sehen sein: Jede Fläche wird vollständig mit gemaltem Material gefüllt.
>
> **Bild 2 ist nur eine Materialtafel**, kein Gebäude: Feldsteine für die linke und die rechte Wand, Lehm und Holz. Das Ziegeldach ist nicht auf der Tafel, es ist unten beschrieben. Male die Flächen aus Bild 1 mit diesen Materialien und in dieser Feinheit. Die Rechtecke und ihre Anordnung kommen im Bild nicht vor.
>
> **Die Teile in Bild 1:** steiles Ziegeldach mit leichtem Überstand. Der First läuft von links hinten nach rechts vorn, die große Dachfläche liegt links. Unter allen Wänden ein niedriger Sockel aus Feldsteinen. Darüber Eichenfachwerk aus senkrechten und waagerechten Balken, die Felder mit Lehm verstrichen. Das Obergeschoss ragt links und rechts ein wenig über das Erdgeschoss vor und ruht auf kurzen, schlichten, schrägen Eichenknaggen. Links die lange Wand. Unten von links nach rechts: ein großes, geschlossenes Dielentor aus senkrechten Brettern mit **spitzem Bogen**, zwei gleich breite Flügel mit schmaler Fuge, bis zum Boden; ein Feld ohne Öffnung; dann zwei kleine bleiverglaste Fenster, über dem linken davon eine kleine geschlossene Holzluke. Im Obergeschoss zwei kleine geschlossene Holzluken. Rechts die Giebelwand: unten eine kleine geschlossene Holzluke, darüber das vorragende Obergeschoss, darüber das spitze Giebeldreieck mit einem waagerechten und drei senkrechten Balken. Kein Anbau.
>
> **Material wie in Bild 2:** Das Dach ist mit alten Hohlziegeln gedeckt (Mönch und Nonne): abwechselnd gewölbte und hohle, schmale Ziegel in ruhigen Bahnen vom First zur Traufe, klein im Maßstab, matt und gebrannt rotbraun mit leichten Unterschieden im Ton, über das ganze Dach gleichmäßig. Kein Orangerot, kein Glanz, keine Glasur, keine schwarzen Fugen, keine sich wiederholenden Stellen. Den First deckt eine schlichte Reihe gleicher Hohlziegel. Der Sockel besteht aus rundlichen, graubraunen Feldsteinen mit weichen braunen Fugen. Der Lehm ist matt und erdig, sandfarben, leicht uneben, mit höchstens wenigen feinen Rissen, kein weißer Putz. Die Fenster sind klein und unbeleuchtet: viele kleine, matte, graugrüne Scheiben in dünnen Bleistegen, ohne helle Spiegelung, ohne Sprossenkreuz, ohne Fensterläden. Die Bretter haben weiche, schmale Fugen in einem etwas dunkleren Braun, nicht schwarz.
>
> **Malweise:** warm, plastisch, fein. Kanten entstehen nur dort, wo helle und dunkle Farbe aufeinandertreffen. Keine Umrisslinien um Balken, Steine, Dachplatten, Bretter, Tür, Fenster oder Luken, keine Tuschelinien, kein Comic.
>
> **Licht und Farbe wie Bild 1:** Beide Wände sind fast gleich hell, die rechte nur ganz wenig dunkler und nicht im Schatten. Weiches Tageslicht von oben, sanfte Schatten unter Dachrand und Obergeschoss, kein schräger Schattenwurf auf den Wänden. Ziegeldach im Mittel `#96543a`, Lehm links `#d9bd8a`, rechts `#cfb381`, Eiche `#8a5e38`.
>
> **Nicht zeichnen:** zweites Tor, kleine Tür im Tor, Backstein, Treppengiebel, Reet, Schiefer, Walm, drittes Geschoss, Erker, Balkon, Dachgaube, Schornstein, Rauchloch, Schrägstreben, Andreaskreuze, Zierfachwerk, Schnitzereien, Inschriften, Wappen, Eisenbänder, Scharniere, Beschläge, Ring oder Klinke an Tür, Tor und Luken, große Fenster, weiße Fensterrahmen, bunte Fensterläden, Blumenkästen, weißer Putz, Farbanstrich, Türstufe, Treppe, Verkaufsladen, Waren, Kran, Seil, Ranken, Zaun, Fässer, Säcke, Kisten, Bank, Werkzeug, Fackel, Laterne, Schild, Schrift, Feuer, Lichtschein, Dachrinne, loses Beiwerk, Moos, Menschen, Tiere, Boden, Schatten auf dem Boden, Hintergrund.
>
> **Ausgabe:** ein einzelnes Haus vollständig im Bild, mit etwas Rand, auf einfarbigem mittlerem Grau `#808080` ohne Verlauf.

## Text für Haus 3, Traufhaus der Hügel

> Male ein neues Bild: das Haus eines Handwerkers mit Erdgeschoss aus Bruchstein und Obergeschoss aus Fachwerk, mit der langen Seite zur Straße, in einer kleinen Bergstadt am Rand des Harzes um 1500, als fein gemaltes Gebäude für ein Aufbauspiel. Ein schlichtes, gepflegtes, zweigeschossiges Haus.
>
> **Bild 1 ist nur ein Bauplan aus Farbflächen.** Übernimm daraus Blickwinkel, Parallelprojektion, Maße, Dachform und die Lage aller Teile. Die glatten Flächen selbst dürfen im fertigen Bild nicht mehr zu sehen sein: Jede Fläche wird vollständig mit gemaltem Material gefüllt.
>
> **Bild 2 ist nur eine Materialtafel**, kein Gebäude: oben Schiefer, unten Bruchstein für die linke Wand, Bruchstein für die rechte Wand, Lehm und Holz. Male die Flächen aus Bild 1 mit diesen Materialien und in dieser Feinheit. Die Rechtecke und ihre Anordnung kommen im Bild nicht vor.
>
> **Die Teile in Bild 1:** steiles Schieferdach mit leichtem Überstand. Der First läuft von links hinten nach rechts vorn, die große Dachfläche liegt links. Das Erdgeschoss ist ganz aus Bruchstein, ohne Balken in der Wand. Das Obergeschoss ragt links und rechts ein wenig über das Erdgeschoss vor und ruht auf kurzen, schlichten, schrägen Eichenknaggen. Es besteht aus Eichenfachwerk aus senkrechten und waagerechten Balken, die Felder mit Lehm verstrichen. Links die lange Wand. Unten von links nach rechts: eine schlichte Brettertür in einem geraden Eichenrahmen, bis zum Boden; zwei kleine bleiverglaste Fenster in Eichenrahmen. Im Obergeschoss zwei kleine geschlossene Holzluken. Rechts die Giebelwand: unten Bruchstein mit einer kleinen geschlossenen Holzluke, darüber das vorragende Obergeschoss, darüber das spitze Giebeldreieck aus Fachwerk und Lehm mit einem waagerechten und drei senkrechten Balken. Kein Anbau.
>
> **Material wie in Bild 2:** Das Dach ist mit Schiefer gedeckt: kleine, unregelmäßige, matt graubraune Platten in ruhigen Reihen, über das ganze Dach gleichmäßig, Unterschiede nur im Ton, ohne sich wiederholende Stellen, ohne schwarze Fugen, ohne Glanz, ohne Blau. Auch der First ist flach mit Schiefer gedeckt, ohne Firstziegel. Der Bruchstein besteht aus flachen, unterschiedlich großen, warm graubraunen Steinen in unregelmäßigen Lagen mit hellem Lehmmörtel, an den Hausecken etwas größere Steine. Keine behauenen Quader, keine runden Kiesel. Der Lehm ist matt und erdig, sandfarben, leicht uneben, mit höchstens wenigen feinen Rissen, kein weißer Putz. Die Fenster sind klein und unbeleuchtet: viele kleine, matte, graugrüne Scheiben in dünnen Bleistegen, ohne helle Spiegelung, ohne Sprossenkreuz, ohne Fensterläden. Die Bretter haben weiche, schmale Fugen in einem etwas dunkleren Braun, nicht schwarz.
>
> **Malweise:** warm, plastisch, fein. Kanten entstehen nur dort, wo helle und dunkle Farbe aufeinandertreffen. Keine Umrisslinien um Balken, Steine, Dachplatten, Bretter, Tür, Fenster oder Luken, keine Tuschelinien, kein Comic.
>
> **Licht und Farbe wie Bild 1:** Beide Wände sind fast gleich hell, die rechte nur ganz wenig dunkler und nicht im Schatten. Weiches Tageslicht von oben, sanfte Schatten unter Dachrand und Obergeschoss, kein schräger Schattenwurf auf den Wänden. Schiefer im Mittel `#5f5a55`, Bruchstein links `#9a7d5d`, rechts `#8a6f53`, Lehm links `#d9bd8a`, rechts `#cfb381`, Eiche `#8a5e38`.
>
> **Nicht zeichnen:** Tor, zweite Tür, Türbogen, Backstein, Treppengiebel, Reet, Dachziegel, Walm, Bretter im Giebel, Schiefer an den Wänden, drittes Geschoss, Erker, Balkon, Dachgaube, Schornstein, Rauchloch, Schrägstreben, Andreaskreuze, Zierfachwerk, Schnitzereien, Inschriften, Wappen, Eisenbänder, Scharniere, Beschläge, Ring oder Klinke an Tür, Tor und Luken, große Fenster, weiße Fensterrahmen, bunte Fensterläden, Blumenkästen, weißer Putz, Farbanstrich, Türstufe, Treppe, Verkaufsladen, Waren, Kran, Seil, Ranken, Zaun, Fässer, Säcke, Kisten, Bank, Werkzeug, Fackel, Laterne, Schild, Schrift, Feuer, Lichtschein, Dachrinne, loses Beiwerk, Moos, Menschen, Tiere, Boden, Schatten auf dem Boden, Hintergrund.
>
> **Ausgabe:** ein einzelnes Haus vollständig im Bild, mit etwas Rand, auf einfarbigem mittlerem Grau `#808080` ohne Verlauf.

## Text für Haus 4, Steinhaus der Hügel

> Male ein neues Bild: das steinerne Haus eines Bürgers, mit dem Giebel zur Straße, in einer kleinen Bergstadt am Rand des Harzes um 1500, als fein gemaltes Gebäude für ein Aufbauspiel. Ein schlichtes, gepflegtes, zweigeschossiges Haus.
>
> **Bild 1 ist nur ein Bauplan aus Farbflächen.** Übernimm daraus Blickwinkel, Parallelprojektion, Maße, Dachform und die Lage aller Teile. Die glatten Flächen selbst dürfen im fertigen Bild nicht mehr zu sehen sein: Jede Fläche wird vollständig mit gemaltem Material gefüllt.
>
> **Bild 2 ist nur eine Materialtafel**, kein Gebäude: oben Schiefer, unten Bruchstein für die linke Wand, Bruchstein für die rechte Wand und Holz. Male die Flächen aus Bild 1 mit diesen Materialien und in dieser Feinheit. Die Rechtecke und ihre Anordnung kommen im Bild nicht vor.
>
> **Die Teile in Bild 1:** steiles Schieferdach mit leichtem Überstand. Beide Geschosse sind ganz aus Bruchstein, in einer glatten Wand ohne Vorsprung und ohne Balken. Links die Giebelwand: unten links zwei kleine bleiverglaste Fenster in einem gemeinsamen Eichenrahmen, rechts davon eine schlichte Brettertür in einem geraden Eichenrahmen, bis zum Boden. Darüber im Obergeschoss zwei kleine geschlossene Holzluken. Auf der Höhe des Dachrands liegt ein waagerechter Eichenbalken, auf ihm ein Giebeldreieck aus senkrechten, verwitterten Brettern mit einer kleinen geschlossenen Holzluke. Rechts die lange Wand, ganz aus Bruchstein, mit einer kleinen geschlossenen Holzluke. Kein Anbau.
>
> **Material wie in Bild 2:** Das Dach ist mit Schiefer gedeckt: kleine, unregelmäßige, matt graubraune Platten in ruhigen Reihen, über das ganze Dach gleichmäßig, Unterschiede nur im Ton, ohne sich wiederholende Stellen, ohne schwarze Fugen, ohne Glanz, ohne Blau. Auch der First ist flach mit Schiefer gedeckt, ohne Firstziegel. Der Bruchstein besteht aus flachen, unterschiedlich großen, warm graubraunen Steinen in unregelmäßigen Lagen mit hellem Lehmmörtel, an den Hausecken etwas größere Steine. Keine behauenen Quader, keine runden Kiesel. Die Fenster sind klein und unbeleuchtet: viele kleine, matte, graugrüne Scheiben in dünnen Bleistegen, ohne helle Spiegelung, ohne Sprossenkreuz, ohne Fensterläden. Die Bretter haben weiche, schmale Fugen in einem etwas dunkleren Braun, nicht schwarz.
>
> **Malweise:** warm, plastisch, fein. Kanten entstehen nur dort, wo helle und dunkle Farbe aufeinandertreffen. Keine Umrisslinien um Balken, Steine, Dachplatten, Bretter, Tür, Fenster oder Luken, keine Tuschelinien, kein Comic.
>
> **Licht und Farbe wie Bild 1:** Beide Wände sind fast gleich hell, die rechte nur ganz wenig dunkler und nicht im Schatten. Weiches Tageslicht von oben, sanfte Schatten unter Dachrand und Obergeschoss, kein schräger Schattenwurf auf den Wänden. Schiefer im Mittel `#5f5a55`, Bruchstein links `#9a7d5d`, rechts `#8a6f53`, Bretter am Giebel `#8f7050`, Eiche `#8a5e38`.
>
> **Nicht zeichnen:** Tor, zweite Tür, Türbogen, Fachwerk, Lehmfelder, Balken zwischen den Geschossen, Knaggen, Backstein, Treppengiebel, Reet, Dachziegel, Walm, drittes Geschoss, Erker, Balkon, Dachgaube, Schornstein, Rauchloch, Schrägstreben, Andreaskreuze, Zierfachwerk, Schnitzereien, Inschriften, Wappen, Eisenbänder, Scharniere, Beschläge, Ring oder Klinke an Tür, Tor und Luken, große Fenster, weiße Fensterrahmen, bunte Fensterläden, Blumenkästen, weißer Putz, Farbanstrich, Türstufe, Treppe, Verkaufsladen, Waren, Kran, Seil, Ranken, Zaun, Fässer, Säcke, Kisten, Bank, Werkzeug, Fackel, Laterne, Schild, Schrift, Feuer, Lichtschein, Dachrinne, loses Beiwerk, Moos, Menschen, Tiere, Boden, Schatten auf dem Boden, Hintergrund.
>
> **Ausgabe:** ein einzelnes Haus vollständig im Bild, mit etwas Rand, auf einfarbigem mittlerem Grau `#808080` ohne Verlauf.

## Runde 2

Auf den drei Materialtafeln liegt jetzt das Dach des eingebauten Hauses 1, für Haus 2 und 5 gespiegelt.

Jedes Haus in einem eigenen neuen Chat. **Zuerst Haus 2**, danach Haus 5 und 6. Je Haus beide Bilder aus seinem Ordner in dieser Reihenfolge hochladen:

1. `1-Schablone.png`: glatte Farbflächen ohne Umrisslinien
2. `2-Material.jpg`: die Materialtafel, je Haus eine andere. Oben liegen diesmal die Dachziegel

Die heutigen Stadthäuser **nicht** als Vorbild hochladen. Seitenverhältnis 3:4 wie in Runde 1. Für alle Bilder das Gemini-Modell Neon verwenden und in den Messwerten nennen.

Zuerst nur **ein** Bild erzeugen und mit der Liste unten prüfen. Bestanden: noch eine Fassung im neuen Chat. Nicht bestanden: ein zweiter Versuch im neuen Chat, danach mit diesem Haus aufhören und beide Bilder mit Messwerten zurückgeben. Die anderen Häuser trotzdem erzeugen. Nicht nachbearbeiten. Nur dünne dunkle Linien sind kein Grund abzubrechen, bitte in den Messwerten vermerken.

### Text für Haus 2, Giebelhaus der Kornkammer

> Male ein neues Bild: das Haus eines Bürgers aus Fachwerk, mit dem Giebel zur Straße, in einer kleinen Landstadt in der norddeutschen Tiefebene um 1500, als fein gemaltes Gebäude für ein Aufbauspiel. Ein schlichtes, gepflegtes, zweigeschossiges Haus.
>
> **Bild 1 ist nur ein Bauplan aus Farbflächen.** Übernimm daraus Blickwinkel, Parallelprojektion, Maße, Dachform und die Lage aller Teile. Die glatten Flächen selbst dürfen im fertigen Bild nicht mehr zu sehen sein: Jede Fläche wird vollständig mit gemaltem Material gefüllt.
>
> **Bild 2 ist nur eine Materialtafel**, kein Gebäude: oben Dachziegel, unten Feldsteine für die linke und die rechte Wand, Lehm und Holz. Male die Flächen aus Bild 1 mit diesen Materialien und in dieser Feinheit. Die Rechtecke und ihre Anordnung kommen im Bild nicht vor.
>
> **Die Teile in Bild 1:** steiles Ziegeldach mit leichtem Überstand. Der First läuft von links vorn nach rechts hinten, die große Dachfläche liegt rechts. Unter allen Wänden ein niedriger Sockel aus Feldsteinen. Darüber Eichenfachwerk aus senkrechten und waagerechten Balken, die Felder mit Lehm verstrichen. Das Obergeschoss ragt links und rechts ein wenig über das Erdgeschoss vor und ruht auf kurzen, schlichten, schrägen Eichenknaggen. Links die Giebelwand. Unten links zwei kleine bleiverglaste Fenster in einem gemeinsamen Eichenrahmen, rechts davon eine schlichte Brettertür in einem geraden Eichenrahmen, bis zum Boden. Im Obergeschoss eine kleine geschlossene Holzluke, darüber im spitzen Giebeldreieck noch eine. Rechts die lange Wand: unten eine kleine geschlossene Holzluke, im Obergeschoss keine Öffnung. Kein Anbau.
>
> **Material wie in Bild 2:** Das Dach ist wie auf der Materialtafel mit alten Hohlziegeln gedeckt: schmale, gewölbte Ziegel in ruhigen Bahnen vom First zur Traufe, in Größe, Form und Farbe wie auf der Tafel, matt rotbraun mit wenigen graubraunen Ziegeln, über das ganze Dach gleichmäßig. Kein Orangerot, keine hellen Glanzstreifen, keine schwarzen Fugen, keine sich wiederholenden Stellen. Den First deckt eine schlichte Reihe gleicher Hohlziegel. Der Sockel besteht aus rundlichen, graubraunen Feldsteinen mit weichen braunen Fugen. Der Lehm ist matt und erdig, sandfarben, leicht uneben, mit höchstens wenigen feinen Rissen, kein weißer Putz. Die Fenster sind klein und unbeleuchtet: viele kleine, matte, graugrüne Scheiben in dünnen Bleistegen, ohne helle Spiegelung, ohne Sprossenkreuz, ohne Fensterläden. Die Bretter haben weiche, schmale Fugen in einem etwas dunkleren Braun, nicht schwarz.
>
> **Malweise:** warm, plastisch, fein. Kanten entstehen nur dort, wo helle und dunkle Farbe aufeinandertreffen. Keine Umrisslinien um Balken, Steine, Dachplatten, Bretter, Tür, Fenster oder Luken, keine Tuschelinien, kein Comic.
>
> **Licht und Farbe wie Bild 1:** Beide Wände sind fast gleich hell, die rechte nur ganz wenig dunkler und nicht im Schatten. Weiches Tageslicht von oben, sanfte Schatten unter Dachrand und Obergeschoss, kein schräger Schattenwurf auf den Wänden. Ziegeldach im Mittel `#96543a`, Lehm links `#d9bd8a`, rechts `#cfb381`, Eiche `#8a5e38`.
>
> **Nicht zeichnen:** Tor, zweite Tür, Türbogen, Backstein, Treppengiebel, Reet, Schiefer, Walm, Balkenköpfe unter dem Geschossbalken, drittes Geschoss, Erker, Balkon, Dachgaube, Schornstein, Rauchloch, Schrägstreben, Andreaskreuze, Zierfachwerk, Schnitzereien, Inschriften, Wappen, Eisenbänder, Scharniere, Beschläge, Ring oder Klinke an Tür, Tor und Luken, große Fenster, weiße Fensterrahmen, bunte Fensterläden, Blumenkästen, weißer Putz, Farbanstrich, Türstufe, Treppe, Verkaufsladen, Waren, Kran, Seil, Ranken, Zaun, Fässer, Säcke, Kisten, Bank, Werkzeug, Fackel, Laterne, Schild, Schrift, Feuer, Lichtschein, Dachrinne, loses Beiwerk, Moos, Menschen, Tiere, Boden, Schatten auf dem Boden, Hintergrund.
>
> **Ausgabe:** ein einzelnes Haus vollständig im Bild, mit etwas Rand, auf einfarbigem mittlerem Grau `#808080` ohne Verlauf.

### Text für Haus 5, Treppengiebelhaus der Küste

> Male ein neues Bild: das Haus eines Bürgers aus Backstein, mit einem schlichten Treppengiebel zur Straße, in einer kleinen Hafenstadt an der norddeutschen Küste um 1500, als fein gemaltes Gebäude für ein Aufbauspiel. Ein schlichtes, gepflegtes, zweigeschossiges Haus.
>
> **Bild 1 ist nur ein Bauplan aus Farbflächen.** Übernimm daraus Blickwinkel, Parallelprojektion, Maße, Dachform und die Lage aller Teile. Die glatten Flächen selbst dürfen im fertigen Bild nicht mehr zu sehen sein: Jede Fläche wird vollständig mit gemaltem Material gefüllt.
>
> **Bild 2 ist nur eine Materialtafel**, kein Gebäude: oben Dachziegel, unten Backstein für die linke Wand, Backstein für die rechte Wand und Holz. Male die Flächen aus Bild 1 mit diesen Materialien und in dieser Feinheit. Die Rechtecke und ihre Anordnung kommen im Bild nicht vor.
>
> **Die Teile in Bild 1:** steiles Ziegeldach hinter dem Giebel. Der First läuft von links vorn nach rechts hinten, die große Dachfläche liegt rechts. Beide Geschosse sind ganz aus Backstein, in einer glatten Wand ohne Vorsprung und ohne Balken. Links die Giebelwand. Sie steht als Mauer ein Stück über das Dach hinaus und steigt auf jeder Seite in gleichen, geraden Stufen zur obersten Stufe in der Mitte an, genau so viele Stufen wie in Bild 1. Die Stufen sind oben flach mit Backstein abgedeckt. Unten links zwei kleine bleiverglaste Fenster in einem gemeinsamen Eichenrahmen, rechts davon eine schlichte Brettertür unter einem einfachen **runden Bogen aus Backstein**, bis zum Boden. Im Obergeschoss drei kleine geschlossene Holzluken nebeneinander. Im Giebel in der Mitte eine kleine geschlossene Holzluke, links und rechts davon je eine flache, leere Nische im Backstein. Rechts die lange Wand, ganz aus Backstein, mit einer kleinen geschlossenen Holzluke. Kein Anbau.
>
> **Material wie in Bild 2:** Das Dach ist wie auf der Materialtafel mit alten Hohlziegeln gedeckt: schmale, gewölbte Ziegel in ruhigen Bahnen vom First zur Traufe, in Größe, Form und Farbe wie auf der Tafel, matt rotbraun mit wenigen graubraunen Ziegeln, über das ganze Dach gleichmäßig. Kein Orangerot, keine hellen Glanzstreifen, keine schwarzen Fugen, keine sich wiederholenden Stellen. Den First deckt eine schlichte Reihe gleicher Hohlziegel. Der Backstein ist matt und warm rotbraun, in regelmäßigen Lagen mit hellen, schmalen Fugen, kleine Steine wie auf der Tafel, ohne Glanz, ohne schwarze Fugen, ohne Muster aus dunklen Steinen. Die Fenster sind klein und unbeleuchtet: viele kleine, matte, graugrüne Scheiben in dünnen Bleistegen, ohne helle Spiegelung, ohne Sprossenkreuz, ohne Fensterläden. Die Bretter haben weiche, schmale Fugen in einem etwas dunkleren Braun, nicht schwarz.
>
> **Malweise:** warm, plastisch, fein. Kanten entstehen nur dort, wo helle und dunkle Farbe aufeinandertreffen. Keine Umrisslinien um Balken, Steine, Dachplatten, Bretter, Tür, Fenster oder Luken, keine Tuschelinien, kein Comic.
>
> **Licht und Farbe wie Bild 1:** Beide Wände sind fast gleich hell, die rechte nur ganz wenig dunkler und nicht im Schatten. Weiches Tageslicht von oben, sanfte Schatten unter Dachrand und Obergeschoss, kein schräger Schattenwurf auf den Wänden. Ziegeldach im Mittel `#96543a`, Backstein links `#a5643f`, rechts `#945a39`, Eiche `#8a5e38`.
>
> **Nicht zeichnen:** Tor, zweite Tür, Fachwerk, Lehmfelder, Balken zwischen den Geschossen, Knaggen, Sockel aus Stein, Türmchen, Pfeiler, Kugeln oder Figuren auf dem Giebel, geschwungener Giebel, Maßwerk, glasierte Steine, Reet, Schiefer, drittes Geschoss, Erker, Balkon, Dachgaube, Schornstein, Rauchloch, Schrägstreben, Andreaskreuze, Zierfachwerk, Schnitzereien, Inschriften, Wappen, Eisenbänder, Scharniere, Beschläge, Ring oder Klinke an Tür, Tor und Luken, große Fenster, weiße Fensterrahmen, bunte Fensterläden, Blumenkästen, weißer Putz, Farbanstrich, Türstufe, Treppe, Verkaufsladen, Waren, Kran, Seil, Ranken, Zaun, Fässer, Säcke, Kisten, Bank, Werkzeug, Fackel, Laterne, Schild, Schrift, Feuer, Lichtschein, Dachrinne, loses Beiwerk, Moos, Menschen, Tiere, Boden, Schatten auf dem Boden, Hintergrund.
>
> **Ausgabe:** ein einzelnes Haus vollständig im Bild, mit etwas Rand, auf einfarbigem mittlerem Grau `#808080` ohne Verlauf.

### Text für Haus 6, Traufhaus der Küste

> Male ein neues Bild: das Haus eines Handwerkers mit Erdgeschoss aus Backstein und Obergeschoss aus Fachwerk, mit der langen Seite zur Straße, in einer kleinen Hafenstadt an der norddeutschen Küste um 1500, als fein gemaltes Gebäude für ein Aufbauspiel. Ein schlichtes, gepflegtes, zweigeschossiges Haus.
>
> **Bild 1 ist nur ein Bauplan aus Farbflächen.** Übernimm daraus Blickwinkel, Parallelprojektion, Maße, Dachform und die Lage aller Teile. Die glatten Flächen selbst dürfen im fertigen Bild nicht mehr zu sehen sein: Jede Fläche wird vollständig mit gemaltem Material gefüllt.
>
> **Bild 2 ist nur eine Materialtafel**, kein Gebäude: oben Dachziegel, unten Backstein für die linke Wand, Backstein für die rechte Wand und Holz. Male die Flächen aus Bild 1 mit diesen Materialien und in dieser Feinheit. Die Rechtecke und ihre Anordnung kommen im Bild nicht vor.
>
> **Die Teile in Bild 1:** steiles Ziegeldach mit leichtem Überstand. Der First läuft von links hinten nach rechts vorn, die große Dachfläche liegt links. Das Erdgeschoss ist ganz aus Backstein, ohne Balken in der Wand. Das Obergeschoss ragt links und rechts ein wenig über das Erdgeschoss vor und ruht auf kurzen, schlichten, schrägen Eichenknaggen. Es besteht aus Eichenfachwerk aus senkrechten und waagerechten Balken, **alle Felder sind mit Backstein gefüllt**. Links die lange Wand. Unten von links nach rechts: eine schlichte Brettertür in einem geraden Eichenrahmen, bis zum Boden; zwei kleine bleiverglaste Fenster in Eichenrahmen. Im Obergeschoss zwei kleine geschlossene Holzluken. Rechts die Giebelwand: unten Backstein mit einer kleinen geschlossenen Holzluke, darüber das vorragende Obergeschoss, darüber das spitze Giebeldreieck aus Fachwerk und Backstein mit einem waagerechten und drei senkrechten Balken. Kein Anbau.
>
> **Material wie in Bild 2:** Das Dach ist wie auf der Materialtafel mit alten Hohlziegeln gedeckt: schmale, gewölbte Ziegel in ruhigen Bahnen vom First zur Traufe, in Größe, Form und Farbe wie auf der Tafel, matt rotbraun mit wenigen graubraunen Ziegeln, über das ganze Dach gleichmäßig. Kein Orangerot, keine hellen Glanzstreifen, keine schwarzen Fugen, keine sich wiederholenden Stellen. Den First deckt eine schlichte Reihe gleicher Hohlziegel. Der Backstein ist matt und warm rotbraun, in regelmäßigen Lagen mit hellen, schmalen Fugen, kleine Steine wie auf der Tafel, ohne Glanz, ohne schwarze Fugen, ohne Muster aus dunklen Steinen. Die Fenster sind klein und unbeleuchtet: viele kleine, matte, graugrüne Scheiben in dünnen Bleistegen, ohne helle Spiegelung, ohne Sprossenkreuz, ohne Fensterläden. Die Bretter haben weiche, schmale Fugen in einem etwas dunkleren Braun, nicht schwarz.
>
> **Malweise:** warm, plastisch, fein. Kanten entstehen nur dort, wo helle und dunkle Farbe aufeinandertreffen. Keine Umrisslinien um Balken, Steine, Dachplatten, Bretter, Tür, Fenster oder Luken, keine Tuschelinien, kein Comic.
>
> **Licht und Farbe wie Bild 1:** Beide Wände sind fast gleich hell, die rechte nur ganz wenig dunkler und nicht im Schatten. Weiches Tageslicht von oben, sanfte Schatten unter Dachrand und Obergeschoss, kein schräger Schattenwurf auf den Wänden. Ziegeldach im Mittel `#96543a`, Backstein links `#a5643f`, rechts `#945a39`, Eiche `#8a5e38`.
>
> **Nicht zeichnen:** Tor, zweite Tür, Türbogen, Lehmfelder, Sockel aus Stein, Treppengiebel, Reet, Schiefer, Walm, Bretter im Giebel, schräg oder im Muster gesetzte Backsteine, Balkenköpfe unter dem Geschossbalken, drittes Geschoss, Erker, Balkon, Dachgaube, Schornstein, Rauchloch, Schrägstreben, Andreaskreuze, Zierfachwerk, Schnitzereien, Inschriften, Wappen, Eisenbänder, Scharniere, Beschläge, Ring oder Klinke an Tür, Tor und Luken, große Fenster, weiße Fensterrahmen, bunte Fensterläden, Blumenkästen, weißer Putz, Farbanstrich, Türstufe, Treppe, Verkaufsladen, Waren, Kran, Seil, Ranken, Zaun, Fässer, Säcke, Kisten, Bank, Werkzeug, Fackel, Laterne, Schild, Schrift, Feuer, Lichtschein, Dachrinne, loses Beiwerk, Moos, Menschen, Tiere, Boden, Schatten auf dem Boden, Hintergrund.
>
> **Ausgabe:** ein einzelnes Haus vollständig im Bild, mit etwas Rand, auf einfarbigem mittlerem Grau `#808080` ohne Verlauf.

### Runde 2 vor der Rückgabe prüfen

- Steigung an Boden, Geschossbalken, Traufe und First 0,45 bis 0,55, Unterschied höchstens 0,07
- Linke Bildhälfte höchstens 1,4-mal so hell wie die rechte
- Genau **zwei Geschosse und ein Giebeldreieck**, Breite und Höhe im gleichen Verhältnis wie in der Schablone (höchstens 5 % Abweichung)
- Tür mindestens 91 % so hoch wie in der Schablone, bis zum Boden
- Dach wie auf der Tafel: schmale Ziegel in Bahnen, matt rotbraun, nicht orangerot; die Reihen laufen am Dachrand entlang, nicht waagerecht
- Haus 2: Obergeschoss ragt vor und ruht auf kurzen Knaggen; zwei Fenster, eine Tür und zwei Luken links, eine Luke rechts
- Haus 5: gleich viele Stufen wie in der Schablone, glatte Backsteinwand ohne Balken, runder Türbogen, zwei leere Nischen neben der Giebelluke
- Haus 6: unten Backstein ohne Fachwerk, oben Fachwerk mit Backstein in **allen** Feldern
- Nicht gespiegelt: bei Haus 2 und 5 liegt die große Dachfläche rechts, bei Haus 6 links
- Fenster klein, matt und dunkel, ohne Licht, ohne Läden
- Keine dunklen Konturen; dünne Linien vermerken
- Nichts von der Materialtafel als einzelnes Stück sichtbar
- Keine Bänder oder Scharniere an Luken und Türen, keine Balkenköpfe unter dem Geschossbalken, kein Schornstein, keine Gaube, kein Blumenkasten, kein Schild, keine Fackel, kein loses Beiwerk

### Rückgabe Runde 2

`stadthaus-2a.png` und `-2b.png`, `-5a.png` und `-5b.png`, `-6a.png` und `-6b.png` in voller Größe, dazu die Originaldateien und die Messwerte.

## Runde 1 vor der Rückgabe prüfen

- Steigung an Boden, Geschossbalken, Traufe und First 0,45 bis 0,55, Unterschied höchstens 0,07
- Linke Bildhälfte höchstens 1,4-mal so hell wie die rechte
- Genau **zwei Geschosse und ein Giebeldreieck**, Breite und Höhe im gleichen Verhältnis wie in der Schablone (höchstens 5 % Abweichung)
- Tür und Tor mindestens 91 % so hoch wie in der Schablone, bis zum Boden
- Haus 1: Tor mit spitzem Bogen, geschlossen, zwei Flügel; zwei Fenster und drei Luken links, eine Luke rechts
- Haus 1, Dach: schmale Hohlziegel in Bahnen, matt rotbraun, nicht orangerot. **Dieses Dach wird das Vorbild für drei weitere Häuser**
- Haus 3: Obergeschoss ragt vor und ruht auf kurzen Knaggen; kein Fachwerk im Erdgeschoss
- Haus 4: glatte Steinwand über beide Geschosse, kein Balken dazwischen
- Haus 1 und 3: lange Wand links, nicht gespiegelt
- Fenster klein, matt und dunkel, ohne Licht, ohne Läden
- Keine dunklen Konturen, auch nicht um einzelne Steine oder Ziegel; dünne Linien vermerken
- Nichts von der Materialtafel als einzelnes Stück sichtbar
- Kein Schornstein, keine Gaube, kein Blumenkasten, kein Schild, keine Fackel, keine Eisenbeschläge, kein loses Beiwerk

## Rückgabe Runde 1

`stadthaus-1a.png` und `-1b.png`, `-3a.png` und `-3b.png`, `-4a.png` und `-4b.png` in voller Größe, dazu die Originaldateien und die Messwerte.

## Historische Grundlage

Plausible Rekonstruktion. Gelesen am 1.1.2027: Jens-Christian Holst, [Typus und Norm](https://www.kulturwerte-mv.de/static/LAKD/LD/Dateien/tagungen/Typus-und-Norm-Ein-Versuch-ueber-die-Entstehung-des-hansischen-Buergerhauses-Holst-Jens-Christian-Manuskript.pdf) (Lübeck, Mecklenburg, Vorpommern; Manuskript, 16 Seiten, vollständig); Edgar Ring, [Bauen und Wohnen in Lüneburg vom 13. bis 16. Jahrhundert](https://www.stadtarchaeologie-lueneburg.de/pdf/r2001_hb.pdf) (2001, vollständig); [Apothekenstraße 10 in Duderstadt](https://www.fachwerk5eck.de/gotik-apothekenstrasse-duderstadt/); der Abschnitt zu den Dielenstadthäusern im [Gutachten zum Fachwerk-Fünfeck](https://www.fachwerk5eck.de/wp-content/uploads/2016/09/Gutachten-Fachwerk-F%C3%BCnfeck_Regionale-Identit%C3%A4t_inkl.Bildbeispiele_2016_webdownload.pdf) (2016, nur dieser Teil). Zu Goslar war der Denkmalatlas nicht abrufbar, gesehen wurden nur Suchauszüge.

| Bauteil | Grad | Grundlage |
|---|---|---|
| **Zwei Geschosse (S3)** | A für die Küste | Holst, S. 6 und 11: Bis gegen Ende des Mittelalters hielten sich die städtischen Häuser der Seestädte fast ausnahmslos an zwei Geschosse über der Erde. Ring: Lüneburger Töpferhaus um 1500 mit fast 4 m hohem Erdgeschoss und knapp 2,50 m hohem Obergeschoss. Große Kaufmannshäuser konnten höher sein |
| Obergeschoss und Dach als Speicher, Luken | A | Ring, Töpferhaus |
| Giebel zur Straße an der Küste | A | Ring: bis weit in das 16. Jahrhundert |
| Treppengiebel aus Backstein | A, für ein einfaches Haus C | Holst, S. 10: Staffelgiebel in Lübeck seit etwa 1230, an reichen Häusern. Form des kleinen Giebels angenommen |
| Haus 6: Backstein unten, vorragendes Fachwerk mit Backsteinfeldern oben | A | Ring: um 1500 an zweigeschossigen Budenreihen. Als Einzelhaus angenommen |
| Haus 1: hohes Erdgeschoss mit Zwischengeschoss, spitzbogiges Tor, vorragender Oberstock, lange Seite zur Straße | B | Gutachten, S. 9 bis 11: Ackerbürgerhäuser in Südniedersachsen, Mitte des 15. Jahrhunderts bis um 1600, um 1500 nur gering verziert |
| Haus 2: Giebel zur Straße, Oberstock über Eck auf Knaggen | B | Duderstadt, 1510; dort wegen der Ecklage, sonst selten |
| Lehm in den Fachwerkfeldern der Kornkammer | keiner | Ortscharakter; in Duderstadt und Lüneburg nicht geprüft oder Backstein |
| Haus 3: Stein unten, Fachwerk oben; Schiefer | C | nur Suchauszüge zu Goslar, etwa [Jakobistraße 38, um 1500](https://denkmalatlas.niedersachsen.de/viewer/metadata/44ac52d2-65d8-4d6a-90dc-c7e2d6e4b9bc/1/-/); der Schiefer ist dort das heutige Dach |
| Haus 4: ganz aus Stein | C | steinerne Kemenaten der Harzstädte bei Holst, S. 6, ältere Zeit; Form und Brettergiebel angenommen |
| Ziegeldach | A für Lüneburg, C für die Kornkammer | Ring: Mönch und Nonne im Ratsziegelhof schon 1295. Für kleine Landstädte kein Beleg gefunden |
| Stube an der Straße, rauchfrei beheizt | A | Ring; Holst, S. 15 |
| Kleine Bleiglasfenster | C | Ring: Glasfunde nur beim reichen Patrizierhaus; auf einfache Bürgerhäuser übertragen |
| Kein Schornstein | keiner | Rauchfänge sind belegt (Holst, S. 13), ihr Austritt über Dach nicht geklärt |

Gegen die heutigen Bilder sprechen vor allem die vier Geschosse. Der alte Stand „historisch noch zu belegen“ bei S3 ist damit für die Küste erledigt, für Kornkammer und Hügel gut gestützt.

## Technik

Die Schablonen `14-flaechenschablone-haus-1.png` bis `-6.png` entstehen mit `scripts/grafik/flaechenschablone_14.py` (`korn-traufe`, `korn-giebel`, `huegel-traufe`, `huegel-giebel`, `kueste-giebel`, `kueste-traufe`). Haustüren sind rund 5,6, das Tor 8 Einheiten hoch. Materialtafeln: `14-materialtafel-haus-1.jpg` ist der untere Teil der Tafel aus [Auftrag 09](09-grain-farmhouse.md); Haus 3 nutzt `07-materialtafel-haus-3.jpg`, Haus 4 `07-materialtafel-haus-1.jpg` aus [Auftrag 07](07-workshop-cottage.md). Die Tafeln `14-materialtafel-haus-2.jpg`, `-haus-5.jpg` und `-haus-6.jpg` tragen das Dach von Haus 1; der Backstein stammt aus Auftrag 12.

Eingebaut am 1.1.2027: `townhouse` (Breite 22,8), `workshop-townhouse` (22,8) und `workshop-townhouse2` (20,8). Runde 2 am selben Tag: `townhouse2` (22,8), `gateway-townhouse` (19,1) und `gateway-townhouse2` (22,8). Am 2.1.2027 kamen die zweiten Fassungen 2b, 5b und 6b; 2b ersetzt auf Wunsch von Stephan 2a, weil die Luken dort in der Wand sitzen. 5a und 6a bleiben. Die Stubenfenster leuchten nachts hell, die Luken nur durch die Ritzen; die Giebelluken von Haus 2, 4 und 5 bleiben dunkel.

Beim Einbau durch Claude Code: Das Register bekommt `townhouse` und `townhouse2` in `STYLE_OF` und `styled` für `workshop` und `gateway`; die Kornkammer nutzt die Grundbilder. Nur das Bild ändert sich, Einwohner, Steuern und Bauregeln nicht. Bis alle sechs Bilder da sind, behalten Orte ohne eigenes Bild das heutige. Dazu Breite je Bild, Türposition für den Festschmuck, Dachfläche für den Schnee, Nachtmasken, alte Bilder nach `cohesive/legacy/`, Ansicht im Spiel bei Tag, gespiegelt, Schnee und Nacht. Ein Dorf lädt nur die Bilder seines Ortscharakters.
