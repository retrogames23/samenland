# Grafikauftrag 01c: Handwerkerhaus der Kornkammer, neues Bild nach Flächenschablone

**Stand 30.12.2026: ausgeführt, zwei Fassungen (3a, 3b) geliefert und geprüft, 3a durch Stephan ausgewählt und auf dem Arbeitszweig integriert. Review, Merge und Veröffentlichung offen.** Ersetzt die [Aufträge 01](01-grain-handwerker.md) und [01b](01b-grain-handwerker-malweise.md). Der Weg über Flächenschablone und Malvorbild hat funktioniert.

## Beigelegte Bilder

1. `1-Schablone.png`: glatte Farbflächen ohne Umrisslinien. Gibt Blickwinkel, Maße, Türhöhe und Helligkeit der Wände vor.
2. `2-Malweise-Gesamteindruck.jpg`: ein heutiges Haus aus dem Spiel. Gibt die Malweise vor, nicht den Bau.
3. `3-Malweise-Material.jpg`: Ausschnitte für Reet, Eiche, Lehm und Holzlager. Unschärfe und Farbsaum am Rand nicht übernehmen.

Fassung B und die Bilder aus Runde 2 nicht beilegen. In einem neuen Chat alle drei Bilder in dieser Reihenfolge hochladen.

## Text für das Bildmodell

> Male ein neues Bild: ein kleines ländliches Handwerkerhaus in Norddeutschland um 1500, als fein gemaltes Gebäude für ein Aufbauspiel. Es soll aussehen, als hätte es dieselbe Hand gemalt wie das Haus in Bild 2.
>
> **Bild 1 ist nur ein Bauplan aus Farbflächen.** Übernimm daraus Blickwinkel, Parallelprojektion, Maße und die Lage aller Teile. Die glatten Flächen selbst dürfen im fertigen Bild nicht mehr zu sehen sein: Jede Fläche wird vollständig mit gemaltem Material gefüllt.
>
> **Die Teile in Bild 1:** steiles Reetdach mit weichem, leicht überhängendem Rand. Links die Giebelwand aus Eichenfachwerk mit Lehmfeldern, darin eine Werkstattluke mit hochgeklapptem Holzladen und rechts daneben eine schlichte Brettertür, die bis zum Boden reicht. Rechts die lange Wand mit einer kleinen geschlossenen Holzluke. Daran ein niedriger Anbau mit Bretterdach, nach rechts vorn offen, gefüllt mit gestapelten Holzscheiten. Unten ein niedriger Sockel aus Feldsteinen.
>
> **Malweise wie Bild 2 und 3:** warm, plastisch, fein. Das Reet besteht aus vielen feinen, dichten Halmen, die vom First zur Traufe laufen, ohne stufige Lagen und ohne breite Pinselflecken. Kanten entstehen nur dort, wo helle und dunkle Farbe aufeinandertreffen. Keine Umrisslinien, keine Tuschelinien, kein Comic.
>
> **Licht und Farbe wie Bild 1:** Beide Wände sind fast gleich hell, die rechte nur wenig dunkler. Weiches Tageslicht von oben, sanfte Schatten unter Dach und Laden, kein schräger Schattenwurf auf den Wänden. Reet im Mittel `#986f45`, Eiche `#8a5e38`, Lehm links `#d9bd8a`, Lehm rechts `#c6ab7c`.
>
> **Aus Bild 2 nicht übernehmen:** Schornstein, Schild, Glasfenster, Fässer, Bank, Verkaufstresen, gekreuzte Hölzer am First.
>
> **Ebenfalls nicht zeichnen:** Rauchloch, Schrift, Pflanzen, Menschen, Tiere, Boden, Schatten auf dem Boden, Hintergrund.
>
> **Ausgabe:** ein einzelnes Haus vollständig im Bild, mit etwas Rand, auf einfarbigem mittlerem Grau `#808080` ohne Verlauf.

## Ablauf

1. Zuerst nur **ein** Bild erzeugen und mit der Liste unten prüfen.
2. Sind Konturen, Licht und Tür erfüllt: noch zwei Fassungen, je ein neuer Chat.
3. Sind sie nicht erfüllt: ein zweiter Versuch in einem neuen Chat. Danach aufhören und beide Bilder mit Messwerten zurückgeben.

Nicht nachbearbeiten.

## Vor der Rückgabe prüfen

- Steigung an Boden, Traufe und First 0,45 bis 0,55, Unterschied höchstens 0,07
- Keine dunklen Konturen, auch nicht an Dachrand, Balken und Steinen
- Lehmfelder links höchstens 1,2-mal so hell wie rechts
- Reet feinhalmig, ohne stufige Lagen, im Mittel nahe `#986f45`
- Türhöhe wie in Bild 1: Oberkante auf Höhe der Oberkante der Werkstattluke
- Kein Schornstein, Schild, Glas oder loses Beiwerk

## Rückgabe

`handwerkerhaus-kornkammer-3a.png` und weitere Fassungen in voller Größe, dazu die Originaldateien und die Messwerte.

## Grund für die dritte Runde

Runde 2 hat Fassung B in sechs Versuchen nur umgefärbt. Mit `bildpruefung.py` nachgemessen: Grundkanten 0,49 bis 0,52 und Fluchtung höchstens 0,06 bestehen, Bildhälften links zu rechts 1,41 bis 1,42 (Vorgabe höchstens 1,2) nicht. Tür, Konturen und stufiges Reet sind geblieben. Ursache ist vermutlich der Text aus 01b, der zuerst verlangt, alles aus Bild 1 zu erhalten.

Die neue Schablone selbst misst Grundkanten 0,50 / 0,50, Fluchtung 0,01 und Licht 1,08. Sie entsteht mit `scripts/grafik/flaechenschablone.py`.

Die historischen Vorbehalte aus Auftrag 01 gelten unverändert (Quellengrad keiner).

## Ergebnis der dritten Runde

| `bildpruefung.py` | 3a | 3b | Vorgabe |
|---|---|---|---|
| Grundkanten | 0,50 / 0,48 | 0,49 / 0,49 | 0,45 bis 0,55 |
| Fluchtung | 0,06 | 0,01 | höchstens 0,07 |
| Farbsaum | 0,0 % | 0,0 % | höchstens 1 % |
| Sättigung | 0,54 | 0,53 | 0,25 bis 0,60 |
| Bildhälften links zu rechts | 1,34 | 1,34 | bei Lieferung höchstens 1,2, nicht erfüllt; seit 30.12.2026 höchstens 1,4, erfüllt |

Claude Chat misst an den Lehmfeldern 1,74 und 1,79; das heutige `grain-handwerker` liegt nach demselben Verfahren bei 1,63. In Spielgröße neben heutigen Häusern fügen sich beide Fassungen ein, auch gespiegelt (Montage, nicht im laufenden Spiel).

Nicht bestellt und ohne Quelle: gebundener Reetwulst am First, vorstehende Balkenköpfe am Giebel.

## Einbau von 3a

- Bild: Grund entfernt, auf 480 × 424 verkleinert, WebP 66 KB (vorher 75 KB). Am Gemälde selbst nichts geändert.
- Breite 25 statt 21, nur für dieses Bild (`PAINTING_WIDTH` in `building-sprites.ts`). Der Maßstab folgt der Giebelbreite der Schablone; die Tür misst damit rund 5,2 Einheiten, die Figur 5.
- Türposition für den Festschmuck neu gemessen (`door-green.ts`).
- Neue Nachtmaske: matter Schein in der offenen Werkstattluke, da es kein Glas gibt. Sichtabnahme durch Stephan am 31.12.2026 anhand der Spielaufnahme, Größe ebenfalls abgenommen.
- Das bisherige Bild mit Maske liegt unter `cohesive/legacy/grain-handwerker*-2026-12-30.webp`.
- Im laufenden Spiel mit Testdaten angesehen: Tag, gespiegelt, Schnee, Nacht mit erzwungenem Licht. Nach dem Review auch Festkranz, Pfingstbirken, Feuer und die Spiegelung bei Hochwasser, jeweils für dieses Haus erzwungen; eine echte Überflutung mit Wasserfläche und die normale Nachtsteuerung an diesem Haus wurden nicht angesehen. Nicht auf Telefon oder Tablet geprüft.
