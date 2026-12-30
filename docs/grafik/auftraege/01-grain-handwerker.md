# Grafikauftrag 01: Handwerkerhaus der Kornkammer (Probebild)

**Stand 30.12.2026: durch Stephan freigegeben, als plausible Rekonstruktion ohne Beleg. Drei Fassungen geliefert, Perspektive erfüllt, Malweise nicht; keine integriert. Weiter mit [Auftrag 01b](01b-grain-handwerker-malweise.md).** Ersetzt später `src/assets/sprites/cohesive/grain-handwerker.webp`. Grundlage: [Stilvorlage](../STILVORLAGE.md).

## Mitgeben

1. [`01-schablone.png`](01-schablone.png): Maße und Perspektive, verbindlich
2. `src/assets/sprites/cohesive/grain-farmhouse-2.webp`: Vorbild für Malweise und Reet, nicht für Schornstein, Fenster und Tor
3. `src/assets/sprites/cohesive/grain-handwerker.webp`: heutiges Bild, nur zur Wiedererkennung. Perspektive, Schornstein, Ladenfront und Beiwerk nicht übernehmen

## Text für das Bildmodell

> Ein einzelnes kleines Handwerkerhaus in einem norddeutschen Dorf um 1500, gemalt als Spielgrafik, freigestellt.
>
> **Perspektive:** strenge Parallelprojektion ohne Fluchtpunkt, genau wie in der Schablone. Alle waagerechten Kanten steigen oder fallen mit 1:2, am First genauso wie am Boden. Senkrechte Kanten bleiben senkrecht. Die vordere Hausecke zeigt zum Betrachter, der Giebel liegt links, die lange Wand rechts.
>
> **Bau:** ein Geschoss, steiles Satteldach mit gealtertem, graubraunem Reet (`#766149` bis `#986f45`) und weichem Dachrand, geschlossener First. Fachwerk aus dunkler Eiche (`#7b644f` bis `#8a5e38`), Felder mit hellem Lehm. Niedriger Sockel aus Feldsteinen.
>
> **Giebelwand links:** eine schlichte Brettertür, daneben eine breite Werkstattluke mit nach oben geklapptem Holzladen, innen dunkel, dahinter nur angedeutet eine Werkbank. Kein Glas.
>
> **Lange Wand rechts:** eine kleine Luke mit geschlossenem Holzladen. Am hinteren Teil ein niedriger Anbau mit Bretterdach, vorn offen, gefüllt mit gestapeltem Brennholz.
>
> **Maßstab:** ein Mensch reicht knapp bis unter den Türsturz. Proportionen aus der Schablone.
>
> **Licht:** weiches Tageslicht von oben, leicht von links. Die linke Wand nur wenig heller als die rechte.
>
> **Farben:** gedeckte Erdtöne, kein Goldgelb, kein Orange, kein reines Schwarz oder Weiß. Keine Umrisslinien.
>
> **Nicht zeichnen:** Schornstein, Rauchloch oder Dachöffnung, Dachgaube, verglaste Fenster, Ladenschild, Schrift, Blumen, Garten, Zaun, Fässer, Bänke, Karren, Menschen, Tiere, Lampen, Feuer, Rasen, Erde, Pflaster, Schatten auf dem Boden, Hintergrund.
>
> **Ausgabe:** PNG, durchsichtiger Grund, längste Kante mindestens 960 Bildpunkte, das ganze Haus mit etwas Rand im Bild. Falls kein durchsichtiger Grund möglich ist: einfarbiges mittleres Grau, kein Magenta oder Grün.

Drei Fassungen derselben Beschreibung liefern lassen, unbearbeitet.

## Quellengrade

Eine Websuche am 30.12.2026 fand keinen Beleg für ein ländliches Handwerkerhaus im Raum Lüneburg um 1500. Fundstellen wurden nur in der Trefferliste gesehen, nicht gelesen. Daher ist das Bild eine **plausible Rekonstruktion, kein belegter Haustyp**.

| Bauteil | Grad | Hinweis |
|---|---|---|
| Haustyp ländlich, Reet, Holzlager | keiner | Festlegung durch Stephan |
| Fachwerk mit Lehm, Feldsteinsockel | keiner | zu recherchieren |
| Kein Schornstein | keiner | Eine [Unterrichtsquelle der Universität Bielefeld](https://www.uni-bielefeld.de/fakultaeten/geschichtswissenschaft/forschung/geschichtskultur-region/unterrichtsreihen/1600-1800/osnabrucker-hof/Q13_Das_Hallenhaus.pdf) beschreibt ein Bauernhaus aus dem Raum Osnabrück als Rauchhaus ohne Schornstein: andere Gegend, späterer Bestand, anderer Haustyp |
| Rauchabzug | keiner | bewusst nicht gezeigt |
| Werkstattluke mit Klappladen | keiner | Annahme, damit das Handwerk erkennbar bleibt |
| Bretterdach am Anbau | keiner | Annahme |

Später gefundene Belege können ein neues Bild nötig machen. Deshalb zuerst nur dieses eine.

## Bekannte Folge

Der Schaukasten des Handwerkerhauses (`stube/craft-room.webp`) zeigt innen einen gemauerten Rauchfang mit Ziegelschacht und verglaste Fenster. Außen und innen passen danach nicht mehr zusammen, bis auch der Raum überarbeitet ist.

## Nach der Lieferung (Claude Code)

`scripts/grafik/bildpruefung.py`, Vergleich mit der Schablone, Zuschnitt auf 480 Bildpunkte, `crop` und `width` im Register, neue Nachtmaske, neues Türmaß in `door-green.ts` für den Festschmuck, Ansicht im Spiel: gespiegelt, nachts, im Winter, bei Feuer und Flut. Danach Entwurfs-PR, Review durch ChatGPT, Freigabe durch Stephan.
