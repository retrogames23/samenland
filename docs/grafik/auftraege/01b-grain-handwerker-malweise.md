# Grafikauftrag 01b: Handwerkerhaus der Kornkammer, Malweise anpassen

**Stand 30.12.2026: ausgeführt, drei Fassungen geliefert, nur umgefärbt, keine integriert. Weiter mit [Auftrag 01c](01c-grain-handwerker-neubild.md).** Ersetzt [Auftrag 01](01-grain-handwerker.md) nur in der Malweise und der Türhöhe.

## Beigelegte Bilder

1. `1-Bau-Fassung-B.png`: Fassung B aus der ersten Runde. Bau, Perspektive und Umriss sind richtig und bleiben.
2. `2-Malweise-Gesamteindruck.png`: ein heutiges Haus aus dem Spiel. Nur Farbwärme, Helligkeit und Malweise übernehmen, nichts vom Bau.
3. `3-Malweise-Material.png`: Ausschnitte für Reet, Eiche, Lehm und Holzlager. Unschärfe und Farbsaum am Rand nicht übernehmen.

In einem neuen Chat alle drei Bilder in dieser Reihenfolge hochladen.

## Text für das Bildmodell

> Male das Haus aus Bild 1 neu, in der Malweise von Bild 2 und Bild 3.
>
> **Aus Bild 1 bleibt alles gleich:** Bau, Blickwinkel, Parallelprojektion, Umriss, Lage von Tür, Werkstattluke, kleiner Luke und Anbau. Keine Kante verschieben, nichts hinzufügen, nichts weglassen.
>
> **Einzige Änderung am Bau:** Die Tür im Giebel wird um ein Viertel höher. Sie wächst nach oben, ihr Fuß bleibt auf dem Boden.
>
> **Malweise:** warm, plastisch und fein gemalt wie in Bild 2 und 3. Reet aus vielen feinen, dichten Halmen, keine breiten Pinselflecken, keine stufigen Lagen. Formen entstehen durch Licht und Farbe. Keine Umrisslinien, keine Tuschelinien, kein Comic, keine gezeichneten Konturen um Balken, Steine oder Dach.
>
> **Farben:** Reet warm und hell graubraun, im Mittel `#986f45`, nicht grau und nicht oliv. Eiche warm braun, im Mittel `#8a5e38`. Lehmfelder hell und warm, im Mittel `#d9bd8a`. Feldsteine warm grau. Das ganze Bild deutlich heller und wärmer als Bild 1, aber nicht goldgelb und nicht orange.
>
> **Licht:** weiches, fast gleichmäßiges Tageslicht von oben. Die rechte Wand ist fast so hell wie die linke. Lehmfelder rechts im Mittel mindestens `#b9a176`. Nur sanfte Schatten unter Dach und Anbau, kein schräger Schattenwurf auf der Wand.
>
> **Nicht zeichnen:** Schornstein, Rauchloch, Glas, Schild, Schrift, Fässer, Bänke, Pflanzen, Menschen, Tiere, Boden, Schatten auf dem Boden, Hintergrund.
>
> **Ausgabe:** ein einzelnes Haus vollständig im Bild, mit etwas Rand, auf einfarbigem mittlerem Grau `#808080` ohne Verlauf.

Drei Fassungen, je ein neuer Chat.

## Vor der Rückgabe prüfen

- Steigung an Boden, Traufe und First 0,45 bis 0,55, Unterschied höchstens 0,07
- Keine dunklen Konturen, auch nicht an Dachrand, Balken und Steinen
- Lehmfelder links höchstens 1,2-mal so hell wie rechts
- Reet warm graubraun, neben Bild 2 weder dunkler noch grauer
- Tür höher als in Bild 1, sonst kein geänderter oder neuer Bauteil

Trifft eine Fassung das nicht, bitte einmal neu erzeugen und dann die bessere mit den Messwerten zurückgeben. Nicht nachbearbeiten.

## Rückgabe

`handwerkerhaus-kornkammer-2a.png`, `-2b.png`, `-2c.png` in voller Größe, dazu die Originaldateien und die Messwerte.

## Grund für die zweite Runde

| | Fassung A | Fassung B | Fassung C | Vorgabe |
|---|---|---|---|---|
| Steigung der Grundkanten | 0,49 / 0,51 | 0,52 / 0,50 | 0,49 / 0,51 | 0,45 bis 0,55 |
| Fluchtung | 0,09 | 0,03 | 0,01 | höchstens 0,07 |
| Bildhälften links zu rechts | 1,41 | 1,37 | 1,38 | höchstens 1,2 |
| Reet | `#6d5d45` | `#6c5e49` | `#6c5e49` | `#766149` bis `#986f45` |

Die Perspektive hat Claude Chat an einzelnen Kanten genauer gemessen; dort bestehen alle drei. In Spielgröße neben heutigen Häusern, auch gespiegelt, wirken alle drei zu dunkel, zu grau und gezeichnet. Die Tür in B misst etwa 4,4 statt 5,5 Einheiten.

Die historischen Vorbehalte aus Auftrag 01 gelten unverändert (Quellengrad keiner).
