# Waage-Grafiken: Einbindung der zwei Stufen

Stand 01.12.2026, Prüfbasis `main` = `63da7f7` (mit der Steingrube aus PR #93; Abschnitt 7). Dieser Bericht folgt dem Muster von `docs/spital-grafiken-einbindung.md`.

## 1. Sechs Ebenen

| Ebene | Stand |
|---|---|
| Designentscheidung | E3, E4, E6 (Breite 24), E8 von Stephan am 30.11.2026 entschieden. Bildwahl am 01.12.2026: das von ChatGPT erzeugte Waagehaus („ChatGPT-Haus nehmen“), Auftrag zur Einbindung („Gerne einbauen“). |
| Empfehlung / offen | Platzierung auf der Karte (G0-Umsetzung), Baustellendarstellung (E7), Sichtprüfung der Breite 24 im Spiel (E6) |
| Implementierung / Merge | dieser PR: Dateien, Registereintrag, Lock-Einträge, Tests. Nicht gemergt. |
| Migration / Einspielung | keine |
| Publish / Aktivierung | keine; Gemeindebauten sind öffentlich nicht aktiv (P6 offen) |
| Abnahme | Tagesbilder und Nachtmasken von Stephan am 01.12.2026 freigegeben, einschließlich dreier Ausnahmen (Abschnitt 8). Prüfung im Spiel auf der Karte: offen, erst mit der Platzierung (G0, PR #92) möglich |

## 2. Was dieser PR tut

- **Dateien** (verlustfreies WebP, 480 × 361 px, oben und unten bündig):
  - `src/assets/sprites/cohesive/waage1.webp` – Waagehaus, 150.558 Byte, sha256 `45f63dde…30ad1a`
  - `src/assets/sprites/cohesive/waage2.webp` – Waagehaus mit Tretradkran, 159.358 Byte, sha256 `ec6c1d3f…834448`
  - `src/assets/sprites/cohesive/night/waage1.webp` und `night/waage2.webp` – bytegleich, sha256 `59fa82e3…5d3cb3`
- **Register** (`building-sprites.ts`, `civicPaintings`): `waage1`, `waage2` mit `crop` 480 × 361, `width` 24, `base` 4.
  Wie die Spitalstufen sind sie **kein Kartenobjekt**: kein `Kind`, kein Zeichenaufruf, kein Vorladen.
- **Lock** (`night-masks.lock.json`): zwei Einträge mit `technical: pass`, `visual: inspected`, `decision: approved`
  (seit der Freigabe vom 01.12.2026, Abschnitt 8; zuvor `uninspected` / `open`).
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
| Maske | 885 Pixel mit Alpha > 0, davon 625 über der Lichtschwelle des Audits; keines am Kran, keines außerhalb der Silhouette; 1,10 % (`waage1`) bzw. 0,92 % (`waage2`) der Silhouette |

## 5. Abweichungen von der Richtlinie (PR #88) – Stand der Genehmigung in Abschnitt 8

- **Konstruktion:** Die am 01.12.2026 beschlossenen Konstruktionskoordinaten des Hauses gelten für dieses Bild nicht; es steht
  gedreht wie der Krankensaal, nicht exakt 2:1.
- **T10:** vorderster Bodenpunkt bei x = 172–182 statt 192–288.
- **V5:** im Tor ist ein kleines Stück gemalter Fußboden zu sehen (seit 01.12.2026 als Ausnahme akzeptiert, Abschnitt 8).
- **T6:** Dateien über 95 kB (verlustfrei; von Stephan am 01.12.2026 zugelassen).
- **T15:** Scheiben nicht dunkel; die Maske entsteht über benannte Felder.

## 6. Nicht in diesem PR

Platzierung auf der Karte, Baustellenzustände, Migration, Aktivierung, Steingrube, Änderungen an Spielregeln.

## 7. Nachprüfung auf `main` = `63da7f7` (01.12.2026)

`main` (mit PR #93, Steingrube) wurde konfliktfrei in den Branch geholt (Merge, kein Rebase). Keine Grafikdatei wurde
neu erzeugt, verändert oder komprimiert. Die Steingruben-Dateien (`quarry.webp`, Test, Notiz, Lock-Eintrag `quarry`,
`GROUNDED`-Eintrag) sind bytegleich zu `main`; alle Lock-Einträge aus `main` sind unverändert, neu sind nur `waage1`
und `waage2`.

| Vorgabe (Richtlinie PR #88) | `waage1` | `waage2` |
|---|---|---|
| T1 WebP mit Alpha, verlustfrei | VP8L, RGBA | VP8L, RGBA |
| T2/T3 480 px breit, höchstens 480 px hoch | 480 × 361 | 480 × 361 |
| T4 Rand (T7 geht vor) | links 16, rechts 128 (Platz für den Kran), oben und unten 0 | links 16, rechts 16, oben und unten 0 |
| T5 Halbtransparenz unter 3 % | 1,3 % | 1,8 % |
| T6 Dateigröße 55–95 kB | **150.558 Byte** | **159.358 Byte** |
| T7 eine Leinwand, Kernbau pixelgleich | – | 0 von 80.800 Hauspixeln verändert; Kran x = 348–463 |
| T8 `width` 24, `base` 4 | erfüllt | erfüllt |
| T10 Bodenanker 40–60 % der Breite | **35,8–37,9 %** (x = 172–182) | wie `waage1` |
| T11 Footprint | untere Kontur innerhalb der vorderen Kachelkanten (kleinster Abstand 13 px) | ebenso, auch mit Kran, Last und Fässern |
| T12/T13 nicht in `GROUNDED`, nicht gespiegelt | erfüllt | erfüllt |
| T14 Dateinamen | erfüllt | erfüllt |
| T16 Maske: gleiche Maße, verlustfrei, kein Licht außerhalb, unter 2,5 % | 1,10 % | 0,92 %; Kran unbeleuchtet |

Aus den Pixeln nicht entscheidbar und deshalb Sache der Sichtprüfung: ob Haus und Kran am Boden über die hintere
Kachelhälfte hinausstehen, und ob die Lichtfelder optisch auf Fenstern und Laterne sitzen.

**Status zum Zeitpunkt dieser Nachprüfung:** technisch geprüft, visuell offen (`uninspected` / `open`). Die Abnahme
ist danach erfolgt: Abschnitt 8.

## 8. Abnahme und genehmigte Ausnahmen (01.12.2026)

Stephan Dörner hat die Waage-Grafiken am 01.12.2026 abgenommen und angewiesen, die Lock-Einträge `waage1` und `waage2`
auf `approved` zu setzen. Dabei hat er drei Abweichungen von der Grafikrichtlinie (PR #88) **ausdrücklich genehmigt**.
Sie gelten für genau diese beiden Bilder und sind kein neuer Maßstab für künftige Grafiken.

| Ausnahme | Vorgabe der Richtlinie | Ist | Begründung der Genehmigung |
|---|---|---|---|
| **T10 Bodenanker** | vorderster Bodenpunkt an der Unterkante bei 40–60 % der Bildbreite | 36,9 % (x = 172–182, also 35,8–37,9 %) | genehmigt |
| **V2 Perspektive** | 2:1-Schrägansicht, waagerechte Kanten steigen mit 1:2 | abweichende Perspektivwinkel (das Haus steht gedreht, nicht exakt 2:1) | akzeptiert entsprechend dem bereits freigegebenen Spital 1 |
| **T15 Fenster für die Maske** | dunkle Scheiben (Helligkeit unter 92), heller Rahmen (über 150) | abweichende Scheiben- und Rahmenluminanz | die manuell definierten Lichtfelder (Abschnitt 3) erfüllen das visuelle Ziel |

Weitere dokumentierte Abweichungen, die **nicht** zu diesen drei Ausnahmen gehören:

- **T6 Dateigröße** (151 und 159 kB statt 55–95 kB): verlustfrei, von Stephan am 01.12.2026 bereits zugelassen.
- **V5 – gemalter Fußboden im Tor: bestehende Abweichung, zunächst nicht separat freigegeben, seit 01.12.2026 akzeptiert.**
  - *Befund am Bild* (`waage1.webp`, in `waage2.webp` pixelgleich): In der Toröffnung ist unter dem Sockel der
    Balkenwaage ein brauner, gemalter Hallenboden zu sehen, etwa bei x = 83–151, y = 327–348. Er liegt innerhalb der
    Toröffnung und endet an der Linie zwischen den Fußpunkten der beiden Torgewände; über den Umriss des Hauses reicht
    er nicht hinaus.
  - *Vorgabe:* Richtlinie (PR #88) V5: „Transparenter Hintergrund. Keine Wege, Straßen, Pflasterflächen, Erdflecken,
    Rasenstücke oder gemalten Geländeplatten“. Abschnitt 5.4 (Waagehaus) nennt die Balkenwaage im Tor, aber keinen
    Boden.
  - *Status:* Abweichung von V5. **Von Stephan am 01.12.2026 als eng begrenzte Ausnahme akzeptiert** (Entscheidungs-
    und Abschlussauftrag Wirtschaftsrelease): nur dieser kleine Hallenboden innerhalb des Tors, nur für diese beiden
    Bilder. Damit bestehen vier genehmigte Ausnahmen: T10, V2, T15 und V5 (Hallenboden). Keine weiteren Änderungen an
    den freigegebenen Grafiken.

**Lovable-Prüfung.** Die Sichtprüfung der Nachtmasken im Figuren-Labor lag bei Lovable. Die Kennungen T10, V2 und T15
stammen aus dieser Prüfung, wie Stephan sie am 01.12.2026 mitgeteilt hat. **Der Prüfbericht selbst lag Claude beim
Schreiben dieses Abschnitts nicht vor** (nicht im Repository, nicht im PR, nicht als Datei). Deshalb stehen hier nur
die von Stephan mitgeteilten Ergebnisse; Wortlaut, Datum und Fundstelle des Berichts sind nachzutragen, sobald er
vorliegt. Claude hat weder Maske noch Überlagerung im Figuren-Labor oder im Spiel gesehen.

**Lock:** `waage1` und `waage2` stehen auf `technical: pass`, `visual: inspected`, `decision: approved`; Fingerabdrücke
der Dateien unverändert. Die vier Bilddateien wurden nicht angefasst.

**Weiter offen (nicht Teil dieses PR):** Darstellung auf der Karte (Größe bei Breite 24, Stand auf der Kachel,
Baustelle, Nacht im Spiel) – möglich erst mit der Platzierung aus PR #92.
