# Grafikauftrag 15: drei Fachwerkhäuser, eines je Ortscharakter

**Stand 2.1.2027: durch Stephan mit allen fünf Vorschlägen freigegeben (1.1.2027). Sechs Bilder erstellt. 1a, 2b und 3a technisch geprüft, alle Messwerte im Rahmen, durch Stephan ausgewählt, unverändert integriert und im Spiel abgenommen; ohne ChatGPT-Review auf Wunsch von Stephan; [PR 344](https://github.com/retrogames23/samenland/pull/344) am 2.1.2027 als `af6c21ed` gemergt; nicht veröffentlicht. 1b, 2a und 3b fallen wegen gemalter Scharniere durch, 1b auch wegen verglaster Luken, 2a wegen quer laufender Schieferreihen.** Betrifft `fachwerk`, `workshop-fachwerk` und `gateway-fachwerk`.

## Ziel

Nur das heutige Bild der Kornkammer zeigt ein Fachwerkhaus. In den Hügeln steht an seiner Stelle ein Haus ganz aus Stein mit Balkon und Blumenkästen, an der Küste eines ganz aus Backstein mit weißen Schiebefenstern und Treppengiebel. Künftig ist es an allen drei Orten ein echtes Fachwerkhaus, größer und reicher als die Stadthäuser aus [Auftrag 14](14-stadthaus.md). An geraden Straßen malt das Spiel statt seiner ein Stadthaus (`street-layout.ts`); zu sehen ist es abseits davon.

| | Haus 1 | Haus 2 | Haus 3 |
|---|---|---|---|
| Ort | Kornkammer | Hügel | Küste |
| Ersetzt | `fachwerk` | `workshop-fachwerk` | `gateway-fachwerk` |
| Zur Straße (links) | lange Seite, großes Tor | lange Seite | Giebel |
| Felder | Lehm | Lehm | Backstein |
| Sockel | Feldstein, niedrig | Bruchstein, kniehoch | Backstein, niedrig |
| Dach | Ziegel | Schiefer | Ziegel |
| Schmuck | Treppenfries | keiner | keiner |
| Höhe der Schablone (Stadthäuser 31 bis 32) | 34 | 33 | 33 |

## Vorschläge, durch Stephan angenommen

1. **Alle drei Häuser sind echtes Fachwerk.** Die Orte unterscheiden sich durch Füllung, Sockel, Dach und Stellung zur Straße.
2. **Zwei niedrige, vorkragende Obergeschosse über dem Erdgeschoss.** Das ist ein Geschoss mehr, als S3 für Stadthäuser erlaubt, also eine Ausnahme nur für dieses Haus. Dafür sprechen der Spieltext „dreistöckiges Fachwerkhaus mit vorkragenden Etagen“ und die Braunschweiger Häuser. Durch die niedrigen Geschosse wird es nur ein bis zwei Einheiten höher als die Stadthäuser.
3. **Treppenfries nur in der Kornkammer.** Er ist für Braunschweig typisch und der einzige Schmuck. Keine Figuren, keine Farbe.
4. **Giebel zur Straße nur an der Küste**, sonst die lange Seite.
5. **Alle drei Häuser in einer Runde.** Die Materialtafeln sind durch frühere Aufträge erprobt.

## Reihenfolge

Jedes Haus in einem eigenen neuen Chat, Seitenverhältnis 3:4. **Zuerst Haus 1**, danach Haus 2 und 3. Je Haus beide Bilder aus seinem Ordner in dieser Reihenfolge hochladen:

1. `1-Schablone.png`: glatte Farbflächen ohne Umrisslinien
2. `2-Material.jpg`: die Materialtafel, je Haus eine andere

Die heutigen Fachwerkhäuser **nicht** als Vorbild hochladen. Für alle Bilder das Gemini-Modell Neon verwenden und in den Messwerten nennen.

Zuerst nur **ein** Bild erzeugen und mit der Liste unten prüfen. Bestanden: noch eine Fassung im neuen Chat. Nicht bestanden: ein zweiter Versuch im neuen Chat, danach mit diesem Haus aufhören und beide Bilder mit Messwerten zurückgeben. Die anderen Häuser trotzdem erzeugen. Nicht nachbearbeiten. Nur dünne dunkle Linien sind kein Grund abzubrechen, bitte in den Messwerten vermerken.

## Text für Haus 1, Bürgerhaus der Kornkammer

> Male ein neues Bild: das Haus eines wohlhabenden Bürgers aus Fachwerk, mit der langen Seite zur Straße, in einer kleinen Landstadt in der norddeutschen Tiefebene um 1500, als fein gemaltes Gebäude für ein Aufbauspiel. Ein stattliches, gepflegtes Haus mit einem hohen Erdgeschoss und **zwei niedrigen Obergeschossen**.
>
> **Bild 1 ist nur ein Bauplan aus Farbflächen.** Übernimm daraus Blickwinkel, Parallelprojektion, Maße, Dachform und die Lage aller Teile. Die glatten Flächen selbst dürfen im fertigen Bild nicht mehr zu sehen sein: Jede Fläche wird vollständig mit gemaltem Material gefüllt.
>
> **Bild 2 ist nur eine Materialtafel**, kein Gebäude: oben Dachziegel, unten Feldsteine für die linke und die rechte Wand, Lehm und Holz. Male die Flächen aus Bild 1 mit diesen Materialien und in dieser Feinheit. Die Rechtecke und ihre Anordnung kommen im Bild nicht vor.
>
> **Die Teile in Bild 1:** steiles Ziegeldach mit leichtem Überstand. Der First läuft von links hinten nach rechts vorn, die große Dachfläche liegt links. Unter allen Wänden ein niedriger Sockel aus Feldsteinen. Darüber Eichenfachwerk nur aus senkrechten und waagerechten Balken, die Felder mit Lehm verstrichen. Jedes der beiden Obergeschosse ragt links und rechts ein wenig über das Geschoss darunter vor und ruht auf kurzen, schlichten, schrägen Eichenknaggen, unter jedem Ständer eine. Der einzige Schmuck: In die waagerechte Schwelle unter jedem Obergeschoss ist zwischen den Ständern ein **flacher Treppenfries** eingeschnitzt, kleine Stufen, die erst hinab und dann wieder hinauf führen, im selben Eichenholz und nur wenig dunkler. Links die lange Wand. Unten von links nach rechts: ein großes, geschlossenes Dielentor aus senkrechten Brettern mit **spitzem Bogen**, zwei gleich breite Flügel mit schmaler Fuge, bis zum Boden; ein Feld ohne Öffnung; dann zwei kleine bleiverglaste Fenster, über jedem eine kleine geschlossene Holzluke. Im ersten Obergeschoss zwei kleine geschlossene Holzluken, das zweite liegt halb unter dem Dachrand und hat links keine Öffnung. Rechts die Giebelwand: unten eine kleine geschlossene Holzluke, darüber die beiden vorragenden Obergeschosse ohne Öffnung, darüber das spitze Giebeldreieck mit einem waagerechten und drei senkrechten Balken. Kein Anbau.
>
> **Material wie in Bild 2:** Das Dach ist wie auf der Materialtafel mit alten Hohlziegeln gedeckt: schmale, gewölbte Ziegel in ruhigen Bahnen vom First zur Traufe, in Größe, Form und Farbe wie auf der Tafel, matt rotbraun mit wenigen graubraunen Ziegeln, über das ganze Dach gleichmäßig. Kein Orangerot, keine hellen Glanzstreifen, keine schwarzen Fugen, keine sich wiederholenden Stellen. Den First deckt eine schlichte Reihe gleicher Hohlziegel. Der Sockel besteht aus rundlichen, graubraunen Feldsteinen mit weichen braunen Fugen. Der Lehm ist matt und erdig, sandfarben, leicht uneben, mit höchstens wenigen feinen Rissen, kein weißer Putz. Die Fenster sind klein und unbeleuchtet: viele kleine, matte, graugrüne Scheiben in dünnen Bleistegen, ohne helle Spiegelung, ohne Sprossenkreuz, ohne Fensterläden. Die Bretter haben weiche, schmale Fugen in einem etwas dunkleren Braun, nicht schwarz.
>
> **Malweise:** warm, plastisch, fein. Kanten entstehen nur dort, wo helle und dunkle Farbe aufeinandertreffen. Keine Umrisslinien um Balken, Steine, Dachplatten, Bretter, Tür, Fenster oder Luken, keine Tuschelinien, kein Comic.
>
> **Licht und Farbe wie Bild 1:** Beide Wände sind fast gleich hell, die rechte nur ganz wenig dunkler und nicht im Schatten. Weiches Tageslicht von oben, sanfte Schatten unter Dachrand und Obergeschoss, kein schräger Schattenwurf auf den Wänden. Ziegeldach im Mittel `#96543a`, Lehm links `#d9bd8a`, rechts `#cfb381`, Eiche `#8a5e38`.
>
> **Nicht zeichnen:** zweites Tor, kleine Tür im Tor, Backstein, Treppengiebel, Reet, Schiefer, Walm, Figuren, Köpfe, Rosetten, viertes Geschoss, Balkenköpfe unter dem Geschossbalken, Erker, Balkon, Dachgaube, Schornstein, Rauchloch, Schrägstreben, Andreaskreuze, Zierfachwerk, weitere Schnitzereien, Inschriften, Wappen, Eisenbänder, Scharniere, Beschläge, Ring oder Klinke an Tür, Tor und Luken, große Fenster, weiße Fensterrahmen, bunte Fensterläden, Blumenkästen, weißer Putz, Farbanstrich, Türstufe, Treppe, Verkaufsladen, Waren, Kran, Seil, Ranken, Zaun, Fässer, Säcke, Kisten, Bank, Werkzeug, Fackel, Laterne, Schild, Schrift, Feuer, Lichtschein, Dachrinne, loses Beiwerk, Moos, Menschen, Tiere, Boden, Schatten auf dem Boden, Hintergrund.
>
> **Ausgabe:** ein einzelnes Haus vollständig im Bild, mit etwas Rand, auf einfarbigem mittlerem Grau `#808080` ohne Verlauf.

## Text für Haus 2, Bürgerhaus der Hügel

> Male ein neues Bild: das Haus eines wohlhabenden Bürgers aus Fachwerk, mit der langen Seite zur Straße, in einer kleinen Bergstadt am Rand des Harzes um 1500, als fein gemaltes Gebäude für ein Aufbauspiel. Ein stattliches, gepflegtes Haus mit einem hohen Erdgeschoss und **zwei niedrigen Obergeschossen**.
>
> **Bild 1 ist nur ein Bauplan aus Farbflächen.** Übernimm daraus Blickwinkel, Parallelprojektion, Maße, Dachform und die Lage aller Teile. Die glatten Flächen selbst dürfen im fertigen Bild nicht mehr zu sehen sein: Jede Fläche wird vollständig mit gemaltem Material gefüllt.
>
> **Bild 2 ist nur eine Materialtafel**, kein Gebäude: oben Schiefer, unten Bruchstein, Lehm und Holz. Male die Flächen aus Bild 1 mit diesen Materialien und in dieser Feinheit. Die Rechtecke und ihre Anordnung kommen im Bild nicht vor.
>
> **Die Teile in Bild 1:** steiles Schieferdach mit leichtem Überstand. Der First läuft von links hinten nach rechts vorn, die große Dachfläche liegt links. Unter allen Wänden ein kniehoher Sockel aus Bruchstein. Darüber in allen drei Geschossen Eichenfachwerk nur aus senkrechten und waagerechten Balken, die Felder mit Lehm verstrichen. Jedes der beiden Obergeschosse ragt links und rechts ein wenig über das Geschoss darunter vor und ruht auf kurzen, schlichten, schrägen Eichenknaggen, unter jedem Ständer eine. Links die lange Wand. Unten von links nach rechts: ein Feld ohne Öffnung; eine schlichte Brettertür in einem geraden Eichenrahmen, bis zum Boden; zwei kleine bleiverglaste Fenster in Eichenrahmen; ein Feld ohne Öffnung. Im ersten Obergeschoss drei kleine geschlossene Holzluken, das zweite liegt halb unter dem Dachrand und hat links keine Öffnung. Rechts die Giebelwand: unten eine kleine geschlossene Holzluke, darüber die beiden vorragenden Obergeschosse ohne Öffnung, darüber das spitze Giebeldreieck mit einem waagerechten und drei senkrechten Balken. Kein Anbau.
>
> **Material wie in Bild 2:** Das Dach ist mit Schiefer gedeckt: kleine, unregelmäßige, matt graubraune Platten in ruhigen Reihen, über das ganze Dach gleichmäßig, Unterschiede nur im Ton, ohne sich wiederholende Stellen, ohne schwarze Fugen, ohne Glanz, ohne Blau. Auch der First ist flach mit Schiefer gedeckt, ohne Firstziegel. Der Bruchstein besteht aus flachen, unterschiedlich großen, warm graubraunen Steinen in unregelmäßigen Lagen mit hellem Lehmmörtel, an den Hausecken etwas größere Steine. Keine behauenen Quader, keine runden Kiesel. Der Lehm ist matt und erdig, sandfarben, leicht uneben, mit höchstens wenigen feinen Rissen, kein weißer Putz. Die Fenster sind klein und unbeleuchtet: viele kleine, matte, graugrüne Scheiben in dünnen Bleistegen, ohne helle Spiegelung, ohne Sprossenkreuz, ohne Fensterläden. Die Bretter haben weiche, schmale Fugen in einem etwas dunkleren Braun, nicht schwarz.
>
> **Malweise:** warm, plastisch, fein. Kanten entstehen nur dort, wo helle und dunkle Farbe aufeinandertreffen. Keine Umrisslinien um Balken, Steine, Dachplatten, Bretter, Tür, Fenster oder Luken, keine Tuschelinien, kein Comic.
>
> **Licht und Farbe wie Bild 1:** Beide Wände sind fast gleich hell, die rechte nur ganz wenig dunkler und nicht im Schatten. Weiches Tageslicht von oben, sanfte Schatten unter Dachrand und Obergeschoss, kein schräger Schattenwurf auf den Wänden. Schiefer im Mittel `#5f5a55`, Bruchstein links `#9a7d5d`, rechts `#8a6f53`, Lehm links `#d9bd8a`, rechts `#cfb381`, Eiche `#8a5e38`.
>
> **Nicht zeichnen:** Tor, zweite Tür, Türbogen, steinernes Erdgeschoss, Backstein, Treppengiebel, Reet, Dachziegel, Walm, Bretter im Giebel, Schiefer an den Wänden, Treppenfries, viertes Geschoss, Balkenköpfe unter dem Geschossbalken, Erker, Balkon, Dachgaube, Schornstein, Rauchloch, Schrägstreben, Andreaskreuze, Zierfachwerk, Schnitzereien, Inschriften, Wappen, Eisenbänder, Scharniere, Beschläge, Ring oder Klinke an Tür, Tor und Luken, große Fenster, weiße Fensterrahmen, bunte Fensterläden, Blumenkästen, weißer Putz, Farbanstrich, Türstufe, Treppe, Verkaufsladen, Waren, Kran, Seil, Ranken, Zaun, Fässer, Säcke, Kisten, Bank, Werkzeug, Fackel, Laterne, Schild, Schrift, Feuer, Lichtschein, Dachrinne, loses Beiwerk, Moos, Menschen, Tiere, Boden, Schatten auf dem Boden, Hintergrund.
>
> **Ausgabe:** ein einzelnes Haus vollständig im Bild, mit etwas Rand, auf einfarbigem mittlerem Grau `#808080` ohne Verlauf.

## Text für Haus 3, Giebelhaus der Küste

> Male ein neues Bild: das Haus eines wohlhabenden Bürgers aus Fachwerk und Backstein, mit dem Giebel zur Straße, in einer kleinen Hafenstadt an der norddeutschen Küste um 1500, als fein gemaltes Gebäude für ein Aufbauspiel. Ein stattliches, gepflegtes Haus mit einem hohen Erdgeschoss und **zwei niedrigen Obergeschossen**.
>
> **Bild 1 ist nur ein Bauplan aus Farbflächen.** Übernimm daraus Blickwinkel, Parallelprojektion, Maße, Dachform und die Lage aller Teile. Die glatten Flächen selbst dürfen im fertigen Bild nicht mehr zu sehen sein: Jede Fläche wird vollständig mit gemaltem Material gefüllt.
>
> **Bild 2 ist nur eine Materialtafel**, kein Gebäude: oben Dachziegel, unten Backstein für die linke Wand, Backstein für die rechte Wand und Holz. Male die Flächen aus Bild 1 mit diesen Materialien und in dieser Feinheit. Die Rechtecke und ihre Anordnung kommen im Bild nicht vor.
>
> **Die Teile in Bild 1:** steiles Ziegeldach mit leichtem Überstand. Der First läuft von links vorn nach rechts hinten, die große Dachfläche liegt rechts. Unter allen Wänden ein niedriger Sockel aus Backstein. Darüber in allen drei Geschossen Eichenfachwerk nur aus senkrechten und waagerechten Balken, **alle Felder sind mit Backstein gefüllt**, in einfachen waagerechten Lagen. Jedes der beiden Obergeschosse ragt links und rechts ein wenig über das Geschoss darunter vor und ruht auf kurzen, schlichten, schrägen Eichenknaggen, unter jedem Ständer eine. Links die Giebelwand. Unten links zwei kleine bleiverglaste Fenster in einem gemeinsamen Eichenrahmen, rechts davon eine schlichte Brettertür in einem geraden Eichenrahmen, bis zum Boden. Im ersten Obergeschoss zwei kleine geschlossene Holzluken weit außen, im zweiten zwei dicht nebeneinander, im Giebeldreieck rechts neben dem mittleren Balken noch eine. Das Giebeldreieck hat einen waagerechten und drei senkrechte Balken. Rechts die lange Wand: unten eine kleine geschlossene Holzluke, in den Obergeschossen keine Öffnung. Kein Anbau.
>
> **Material wie in Bild 2:** Das Dach ist wie auf der Materialtafel mit alten Hohlziegeln gedeckt: schmale, gewölbte Ziegel in ruhigen Bahnen vom First zur Traufe, in Größe, Form und Farbe wie auf der Tafel, matt rotbraun mit wenigen graubraunen Ziegeln, über das ganze Dach gleichmäßig. Kein Orangerot, keine hellen Glanzstreifen, keine schwarzen Fugen, keine sich wiederholenden Stellen. Den First deckt eine schlichte Reihe gleicher Hohlziegel. Der Backstein ist matt und warm rotbraun, in regelmäßigen Lagen mit hellen, schmalen Fugen, kleine Steine wie auf der Tafel, ohne Glanz, ohne schwarze Fugen, ohne Muster aus dunklen Steinen. Die Fenster sind klein und unbeleuchtet: viele kleine, matte, graugrüne Scheiben in dünnen Bleistegen, ohne helle Spiegelung, ohne Sprossenkreuz, ohne Fensterläden. Die Bretter haben weiche, schmale Fugen in einem etwas dunkleren Braun, nicht schwarz.
>
> **Malweise:** warm, plastisch, fein. Kanten entstehen nur dort, wo helle und dunkle Farbe aufeinandertreffen. Keine Umrisslinien um Balken, Steine, Dachplatten, Bretter, Tür, Fenster oder Luken, keine Tuschelinien, kein Comic.
>
> **Licht und Farbe wie Bild 1:** Beide Wände sind fast gleich hell, die rechte nur ganz wenig dunkler und nicht im Schatten. Weiches Tageslicht von oben, sanfte Schatten unter Dachrand und Obergeschoss, kein schräger Schattenwurf auf den Wänden. Ziegeldach im Mittel `#96543a`, Backstein links `#a5643f`, rechts `#945a39`, Eiche `#8a5e38`.
>
> **Nicht zeichnen:** Tor, zweite Tür, Türbogen, Lehmfelder, Erdgeschoss ohne Balken, Sockel aus Feldstein, Treppengiebel, Reet, Schiefer, Walm, Bretter im Giebel, schräg oder im Muster gesetzte Backsteine, Treppenfries, viertes Geschoss, Balkenköpfe unter dem Geschossbalken, Erker, Balkon, Dachgaube, Schornstein, Rauchloch, Schrägstreben, Andreaskreuze, Zierfachwerk, Schnitzereien, Inschriften, Wappen, Eisenbänder, Scharniere, Beschläge, Ring oder Klinke an Tür, Tor und Luken, große Fenster, weiße Fensterrahmen, bunte Fensterläden, Blumenkästen, weißer Putz, Farbanstrich, Türstufe, Treppe, Verkaufsladen, Waren, Kran, Seil, Ranken, Zaun, Fässer, Säcke, Kisten, Bank, Werkzeug, Fackel, Laterne, Schild, Schrift, Feuer, Lichtschein, Dachrinne, loses Beiwerk, Moos, Menschen, Tiere, Boden, Schatten auf dem Boden, Hintergrund.
>
> **Ausgabe:** ein einzelnes Haus vollständig im Bild, mit etwas Rand, auf einfarbigem mittlerem Grau `#808080` ohne Verlauf.

## Vor der Rückgabe prüfen

- Steigung an Boden, Geschossbalken, Traufe und First 0,45 bis 0,55, Unterschied höchstens 0,07
- Linke Bildhälfte höchstens 1,4-mal so hell wie die rechte
- Genau **ein Erdgeschoss, zwei niedrige Obergeschosse und ein Giebeldreieck**, Breite und Höhe im gleichen Verhältnis wie in der Schablone (höchstens 5 % Abweichung)
- **Beide** Obergeschosse ragen vor, an beiden sichtbaren Wänden
- Tür und Tor mindestens 91 % so hoch wie in der Schablone, bis zum Boden
- Balken nur senkrecht und waagerecht, dazu die kurzen Knaggen; keine zweite Balkenlage
- Haus 1: Tor mit spitzem Bogen; zwei Fenster und vier Luken links, eine Luke rechts; Treppenfries flach, holzfarben, sonst kein Schnitzwerk
- Haus 2: Fachwerk schon im Erdgeschoss, Stein nur im Sockel; eine Tür, zwei Fenster und drei Luken links, eine Luke rechts
- Haus 3: Backstein in **allen** Feldern, einfache Lagen; zwei Fenster, eine Tür und fünf Luken links, eine Luke rechts
- Nicht gespiegelt: bei Haus 1 und 2 liegt die große Dachfläche links, bei Haus 3 rechts
- Dach wie auf der Tafel, die Reihen laufen am Dachrand entlang
- Fenster klein, matt und dunkel, ohne Licht, ohne Läden
- Keine dunklen Konturen; dünne Linien vermerken
- Nichts von der Materialtafel als einzelnes Stück sichtbar
- Keine Bänder oder Scharniere, keine Türstufe, kein Schornstein, keine Gaube, kein Blumenkasten, kein Schild, keine Fackel, kein loses Beiwerk

## Rückgabe

`fachwerkhaus-1a.png` und `-1b.png`, `-2a.png` und `-2b.png`, `-3a.png` und `-3b.png` in voller Größe, dazu die Originaldateien und die Messwerte.

## Historische Grundlage

Plausible Rekonstruktion. Gelesen am 1.1.2027: Stadt Braunschweig, [Mittelalterliches Fachwerk](https://www.braunschweig.de/leben/stadtportraet/geschichte/kemenatenausstellung/eg08.php) und [Fachwerk im Spätmittelalter](https://www.braunschweig.de/leben/stadtportraet/geschichte/kemenatenausstellung/eg10.php) (Ausstellungstexte, Abbildungen von Elmar Arnhold); Andreas Berger über Arnholds Buch, [Die fünf schönsten Fachwerkhäuser Braunschweigs](https://www.der-loewe.info/die-fuenf-schoensten-fachwerkhaeuser-braunschweigs) (Abschnitt zum ersten Haus); [ein älterer Aufsatz zum Holzbau in Braunschweig und Halberstadt](https://digital.ub.uni-paderborn.de/download/pdf/6471018.pdf) (Auszug, 10 Seiten); [Schreiberstraße in Goslar, 1518](https://www.denkmalschutz.de/denkmal/patrizierhaus.html); [Liste der Baudenkmale in Lüneburg](https://de.wikipedia.org/wiki/Liste_der_Baudenkmale_in_L%C3%BCneburg) (Wikipedia, Kurzbeschreibungen). Die Häuser selbst und die Abbildungen sind nicht geprüft.

| Bauteil | Grad | Grundlage |
|---|---|---|
| Vorkragende Stockwerke auf Knaggen, Ständer nur stockwerkhoch | A | Stadt Braunschweig: prägend im 15. und 16. Jahrhundert |
| Steinsockel unter der Schwelle | A | Stadt Braunschweig, seit dem 13. Jahrhundert |
| Zwei Obergeschosse übereinander | B für die Kornkammer, C für Hügel und Küste | Stadt Braunschweig nennt Obergeschosse in der Mehrzahl, das Haus von 1489 hat vorkragende Stockwerke. Genau diese Geschosszahl ist für keine Kleinstadt belegt |
| Obergeschosse als Speicher, daher Luken | A für Braunschweig, sonst B | Stadt Braunschweig, um 1500 |
| Haus 1: lange Seite zur Straße, Durchgangsdiele mit Tor, Stube an der Straße, Kammer darüber | A, Form des Tors B | Stadt Braunschweig; Spitzbogen wie in Auftrag 14 |
| Treppenfries | A | Stadt Braunschweig: typisch für die Spätgotik, Beispiele von 1489 und 1490; der ältere Aufsatz: an fast allen Häusern bis Ende des 15. Jahrhunderts |
| Lehm in den Feldern | keiner | Ortscharakter; die gelesenen Texte sagen nichts zur Füllung |
| Haus 2: ganz aus Fachwerk, lange Seite zur Straße | C | Goslar ist belegt als Stein mit Fachwerk darüber (1518); reines Fachwerk und die Stellung sind von Braunschweig übertragen |
| Schieferdach | C | wie in Auftrag 14, kein neuer Beleg |
| Haus 3: Fachwerk mit Backstein, hohes Erdgeschoss, vorkragendes Obergeschoss | B | Lüneburg, Baumstraße 3, von 1538: zwei Geschosse mit Zwischengeschoss, **lange Seite zur Straße** |
| Haus 3: Giebel zur Straße | C | Lüneburger Backsteinhäuser (Auftrag 14); für Fachwerk nur der Hinweis auf Celle bei Berger, ohne Jahr |
| Backstein in einfachen Lagen | C | Ziermuster sind in Lüneburg erst für die zweite Hälfte des 16. Jahrhunderts genannt (Auf dem Klosterhof 1b) |
| Keine Figurenknaggen | Gestaltung | belegt (1489), hier weggelassen: im Spiel nicht lesbar und nur an besonders reichen Häusern |
| Bleiglasfenster, Ziegeldach, kein Schornstein | wie Auftrag 14 | dort eingestuft |

## Lehren für die nächsten Aufträge

- Das Schiefermuster auf `07-materialtafel-haus-3.jpg` passt nur zu Dächern mit der großen Fläche rechts. Für die große Fläche links spiegeln.
- Scharniere sind trotz Verbot im Text der häufigste Fehler. Auf die nächste Materialtafel gehört das Muster einer glatten Luke ohne Bänder.

## Technik

Die Schablonen `15-flaechenschablone-haus-1.png` bis `-3.png` entstehen mit `scripts/grafik/flaechenschablone_15.py` (`korn`, `huegel`, `kueste`). Materialtafeln: Haus 1 `15-materialtafel-haus-1.jpg` (Dach aus `14-materialtafel-haus-6.jpg`, Rest aus `14-materialtafel-haus-1.jpg`), Haus 2 `07-materialtafel-haus-3.jpg`, Haus 3 `14-materialtafel-haus-5.jpg`. Breite im Register 23,3, früher 23.

Eingebaut am 2.1.2027 als `grain-fachwerk`, `workshop-fachwerk` und `gateway-fachwerk`. Die Stubenfenster leuchten nachts hell, die Luken nur durch die Ritzen; die Giebelluke von Haus 3 bleibt dunkel.

Beim Einbau durch Claude Code: nur Bilder, Breite, Türposition für den Festschmuck, Dachfläche für den Schnee und Nachtmasken; alte Bilder nach `cohesive/legacy/`. Einwohner, Steuern, Bauregeln und Spieltext bleiben. Danach Ansicht im Spiel bei Tag, Schnee und Nacht.
