# Waage-Grafiken: Einbindung der zwei Stufen

Stand 01.12.2026, Prüfbasis `main` = `4eab8f9`. Dieser Bericht folgt dem Muster von `docs/spital-grafiken-einbindung.md`.

## 1. Sechs Ebenen

| Ebene | Stand |
|---|---|
| Designentscheidung | E3, E4, E6 (Breite 24), E8 von Stephan am 30.11.2026 entschieden. Bildwahl am 01.12.2026: das von ChatGPT erzeugte Waagehaus („ChatGPT-Haus nehmen“), Auftrag zur Einbindung („Gerne einbauen“). |
| Empfehlung / offen | Platzierung auf der Karte (G0-Umsetzung), Baustellendarstellung (E7), Sichtprüfung der Breite 24 im Spiel (E6) |
| Implementierung / Merge | dieser PR: Dateien, Registereintrag, Lock-Einträge, Tests. Nicht gemergt. |
| Migration / Einspielung | keine |
| Publish / Aktivierung | keine; Gemeindebauten sind öffentlich nicht aktiv (P6 offen) |
| Abnahme | Tagesbilder von Stephan gewählt. Sichtprüfung der Nachtmasken durch einen Menschen und Prüfung im Spiel: **offen** (Lovable) |

## 2. Was dieser PR tut

- **Dateien** (verlustfreies WebP, 480 × 361 px, oben und unten bündig):
  - `src/assets/sprites/cohesive/waage1.webp` – Waagehaus, 150.558 Byte, sha256 `45f63dde…30ad1a`
  - `src/assets/sprites/cohesive/waage2.webp` – Waagehaus mit Tretradkran, 159.358 Byte, sha256 `ec6c1d3f…834448`
  - `src/assets/sprites/cohesive/night/waage1.webp` und `night/waage2.webp` – bytegleich, sha256 `59fa82e3…5d3cb3`
- **Register** (`building-sprites.ts`, `civicPaintings`): `waage1`, `waage2` mit `crop` 480 × 361, `width` 24, `base` 4.
  Wie die Spitalstufen sind sie **kein Kartenobjekt**: kein `Kind`, kein Zeichenaufruf, kein Vorladen.
- **Lock** (`night-masks.lock.json`): zwei Einträge mit `technical: pass`, `visual: uninspected`, `decision: open`.
  Auf `approved` setzt sie erst ein Mensch, der Tagesbild, Maske und Überlagerung gesehen hat.
- **Tests** (`waage-grafiken.test.ts`): Fingerabdrücke, Register, kein Kartenobjekt, verlustfrei und bündig, Pixelidentität
  des Waagehauses zwischen den Stufen, gemeinsame Maske ohne Licht am Kran. `spital-grafiken.test.ts` prüft seine
  Registerzeile jetzt nur noch für die Spital-Schlüssel; sonst unverändert.

## 3. Herkunft der Bilder

- **Waagehaus:** zweiter Bildentwurf von ChatGPT (01.12.2026). Von Claude freigestellt (aufgemaltes Schachbrett entfernt,
  echter Alphakanal), 520 leuchtende Pixel im Laternenglas abgedunkelt, auf 33 % verkleinert (336 × 361 px), linker Rand x = 16.
- **Tretradkran:** von Claude gezeichnetes Modul (achteckiger verbretterter Schaft, Kegeldach aus Holzschindeln, Luke mit
  angedeutetem Tretrad, Ausleger, Ballen, zwei Fässer); Holzfarben aus dem Schuppen von `spital3.webp`. Einmalige Ausnahme von E8.
- **Nachtmaske:** unverändertes `scripts/derive-night-mask.py` mit fünf benannten Feldern:
  `82,200,89,216` `90,200,98,217` `139,205,147,222` `148,206,157,223` (Fenster) und `63,268,75,281` (Laterne).

## 4. Messwerte

| Prüfung | Ergebnis |
|---|---|
| Pixelidentität | 0 von 80.800 Pixeln des Waagehauses weichen in `waage2` ab |
| Abweichende Pixel links von x = 340 | 0; der Kran beginnt bei x = 348 |
| Kranmodul | 15.361 Pixel, x = 348–463; kleinster Abstand zum Haus 7 px |
| Unterste Zeile | belegt bei x = 172–182 (Gewichtssteine) |
| Halbtransparente Pixel | 1,34 % (`waage1`), 1,84 % (`waage2`) |
| Maske | 625 Lichtpixel, keines am Kran, keines außerhalb der Silhouette |

## 5. Abweichungen von der Richtlinie (PR #88) – mit der Bildwahl hingenommen

- **Konstruktion:** Die am 01.12.2026 beschlossenen Konstruktionskoordinaten des Hauses gelten für dieses Bild nicht; es steht
  gedreht wie der Krankensaal, nicht exakt 2:1.
- **T10:** vorderster Bodenpunkt bei x = 172–182 statt 192–288.
- **V5:** im Tor ist ein kleines Stück gemalter Fußboden zu sehen.
- **T6:** Dateien über 95 kB (verlustfrei; von Stephan am 01.12.2026 zugelassen).
- **T15:** Scheiben nicht dunkel; die Maske entsteht über benannte Felder.

## 6. Nicht in diesem PR

Platzierung auf der Karte, Baustellenzustände, Migration, Aktivierung, Steingrube, Änderungen an Spielregeln.
