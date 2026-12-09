# Steingrube – Einbindung des endgültigen Tagesbilds

Stand 01.12.2026 · Branch `claude/steingrube-grafik` (von `main` `4eab8f9`) · keine Migration, keine Regeländerung.

Die Steingrube (`quarry`) zeigt statt der vorläufigen Collage das von Stephan am 01.12.2026 visuell freigegebene
Gemälde: ein Findlingsfeld aus großen Geschiebeblöcken und gespaltenen Steinen. Getauscht wurde nur die Datei;
Registereintrag, Maße, Anker, Schattenregel und Platzierung sind unverändert.

## Datei

| | |
|---|---|
| Datei | `src/assets/sprites/cohesive/quarry.webp` |
| Quelle | `Samenland_Steingrube_Grafikpaket_Kandidat_2026-12-01.zip`, darin `quarry.webp` (unverändert übernommen) |
| SHA-256 | `664c46b3eb1a340a93061cdbe1e1bac052a3ac6589a03c524b04021b9d74ce52` |
| Maße | 480 × 397 px |
| Format | WebP, verlustfrei (VP8L), RGBA, echter Alphakanal |
| Dateigröße | 150.938 Byte (vorher 65.262 Byte) |
| Pixel | 94.193 transparent · 89.357 deckend · 7.010 halbtransparent (Kantenglättung) |
| Register | `quarry: { night: null, crop: [0, 0, 480, 397], width: 24, base: 4 }` – unverändert |
| Nacht | keine Maske, bewusst unbeleuchtet (keine Fenster) |

`quarry.png` und `quarry_preview.png` aus dem Paket sind Quell- bzw. Prüfdateien und liegen **nicht** im Repository.
PNG und WebP sind nach dem Dekodieren pixelgleich (geprüft).

## Technische Prüfung gegen die Grafikrichtlinie

Geprüft gegen die Arbeitsspezifikation „Designrichtlinien Gebäudegrafiken“ aus PR #88 (`7a2c5a5c`). Sie wurde nicht in
`main` übernommen und ist keine verbindliche Vorgabe (siehe `docs/archiv/README.md`); die Tabelle zeigt, wogegen am
01.12.2026 geprüft wurde.

| Vorgabe | Ergebnis |
|---|---|
| T1 WebP mit Alpha | erfüllt |
| T2/T3 480 × 397 px | erfüllt |
| T4 randlos beschnitten | links, rechts, unten randlos; **oben 82 px leer**. Folge der festen Höhe aus T3 bei flachem Motiv; für den Renderer ohne Wirkung (Anker ist die Unterkante) |
| T5 Halbtransparenz unter 3 % der deckenden Pixel | **7,8 %** (7.010 von 89.357) – Abweichung vom Richtwert; die Collage lag bei 62 % |
| T6 Dateigröße 55–95 kB | **151 kB – Abweichung.** Verlustfrei übernommen; keine Neukodierung, keine Qualitätsänderung ohne Rücksprache |
| T8 `width` 24, `base` 4 | erfüllt (unverändert) |
| T10 Bodenanker an der Unterkante, 40–60 % der Breite | erfüllt, knapp: x = 282–287 (58,8–59,8 %) |
| T11 Footprint 1×1 | untere Kontur vollständig innerhalb der vorderen Rautenkanten (größte Annäherung 22 px Abstand); an der Unterkante +42 bis +47 px von der Mitte (erlaubt ±160). Ob die hinteren Steine am Boden über die hintere Rautenhälfte hinausstehen, lässt sich aus den Pixeln nicht entscheiden – Sichtprüfung im Spiel |
| T12 kein gemalter Boden, nicht in `GROUNDED` | **offen, nicht geändert:** Das Bild hat gemalte Erdränder um die Steine, und `quarry` steht wie bisher in `GROUNDED` (kein automatischer Schatten). Die Richtlinie verlangt für die neuen Bilder das Gegenteil. Umstellen würde die Darstellung ändern und ist eine Entscheidung nach Sichtprüfung im Spiel |
| T13 nicht gespiegelt | erfüllt |
| T14 Dateiname | erfüllt |
| T16 Nachtmaske | entfällt (`night: null`, Lock `unlit`) |
| 5.6 Motiv | Findlinge mit Erdrand, ein gespaltener Block: erfüllt. **Nicht im Bild:** Eisenkeile, Blockstapel, Schlitten oder Karren, Hebelstangen, Schlägel. Keine Wand, kein Kran, kein Gebäude – wie verlangt. Von Stephan so freigegeben |

## Wirkung auf andere Darstellung

- Geändert ist genau eine Bilddatei; kein anderes Asset, kein anderer Registereintrag.
- Die Steingrube wird gleich groß und am selben Anker gezeichnet wie bisher. Das neue Motiv ist niedriger (deckende
  Höhe 315 statt 397 px) und füllt die Bildbreite voll aus.
- Baustelle: Der Renderer leitet sie wie bisher aus dem Tagesbild ab; nicht im Spiel gesehen.
- Die Steingrube gibt es nur, wo Ressourcen aktiv sind (derzeit `lab`).

## Grafik-Lock

`src/game/night-masks.lock.json`, Eintrag `quarry`: `technical: pass`, `visual: inspected`, `decision: unlit`,
Fingerabdruck des neuen Tagesbilds. Der Vermerk hält fest: von Stephan am 01.12.2026 visuell freigegeben; **keine
Prüfung im Figuren-Labor oder im Spiel**. `visual: inspected` bezieht sich auf Stephans Sichtung des Bildes; das
Lock-Werkzeug kennt für `unlit` keinen anderen Wert.

## Tests

`src/game/steingrube-grafik.test.ts`: Fingerabdruck, Format und Maße, Alphawerte, Bodenanker und untere Kontur,
unveränderter Registereintrag, kein zweites Steingruben-Asset im Repository, Lock-Eintrag.

## Offen

1. **Sichtprüfung im Spiel (Lovable, Lab):** Größe und Stand auf der Kachel neben Nachbargebäuden, mehrere Zoomstufen,
   Tag und Nacht (dunkel, kein Lichtfleck), Baustellenphase, Jahreszeiten.
2. **Figuren-Labor:** Footprint-Karte der Steingrube.
3. **T12:** Entscheidung, ob `quarry` in `GROUNDED` bleibt (heutiger Stand, kein automatischer Schatten).
4. **T6:** Entscheidung, ob 151 kB bleiben. Eine kleinere Datei wäre nur verlustbehaftet oder mit verändertem Bild zu
   haben.
