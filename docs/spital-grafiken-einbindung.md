# Spital-Grafiken: technische Einbindung der drei freigegebenen Stufen

Stand 01.12.2026. Grundlage: `main` `91f1d33`. Bericht zum PR „Spital-Grafiken einbinden“.

**Kurzfassung:** Die drei von Stephan visuell freigegebenen Spitalstufen liegen als Tagesbild und Nachtmaske im
Repository, sind im Sprite-Register eingetragen und durch Tests festgeschrieben. Sie sind **noch nicht auf der Karte
sichtbar**: Ein Gemeindebau hat bisher kein Kartenobjekt, und sein Standort ist die offene Entscheidung G0. Dieser PR
ändert keine Spielregel, keine Migration und kein anderes Bild.

## 1. Sechs Ebenen

| Ebene | Stand |
|---|---|
| Designentscheidung | Gestaltung der drei Stufen von Stephan freigegeben (01.12.2026), siehe Abschnitt 5 |
| Offene Entscheidung | G0-Umsetzung (Standort auf der Karte), Baustellenzustand, Waage, Steingrube |
| Implementierung | dieser PR: Dateien, Register, Lock, Tests. **Nicht gemergt** |
| Migration | keine |
| Publish / Aktivierung | keine; Gemeindebauten bleiben öffentlich nicht aktiv (P6 offen) |
| Abnahme | Alle drei Tagesgrafiken und alle drei Nachtmasken von Stephan ausdrücklich freigegeben (01.12.2026). Sichtprüfung der Nachtmasken durch Lovable am 30.11.2026 ohne Befund abgeschlossen. Darstellung auf der Karte: offen, erst mit G0 prüfbar |

## 2. Asset-Inventar

Alle Dateien sind die freigegebenen Fassungen, bytegleich übernommen, nicht neu komprimiert.

| Datei | Inhalt | Maße | Größe | SHA-256 |
|---|---|---|---|---|
| `src/assets/sprites/cohesive/spital1.webp` | Krankensaal | 480 × 265 | 103.414 B | `7e1355962107647019c9baff31ded36069b95c33b33d6feca8b91c52c4b42fc4` |
| `src/assets/sprites/cohesive/night/spital1.webp` | Nachtmaske, 10 Lichtfelder | 480 × 265 | 1.310 B | `c4093d15012c28f98d8cc2f1c93add37da55ab4afc97ac61639e09a7f579e17c` |
| `src/assets/sprites/cohesive/spital2.webp` | Krankensaal mit Kapelle | 480 × 277 | 123.106 B | `8589a6be411d6f770988b3a00a31a06a479d5880e7266eb0d0aea82c5034d980` |
| `src/assets/sprites/cohesive/night/spital2.webp` | Nachtmaske, 10 Saalfelder und 6 Boxen der Kapelle | 480 × 277 | 1.992 B | `b317e066f4a23759cc863988f5c2c935a48d202b09d366ea936674da137fccc5` |
| `src/assets/sprites/cohesive/spital3.webp` | Krankensaal, Kapelle, Wirtschaftshof | 480 × 277 | 141.066 B | `e67e5bf93469c2692dcd0e9896b7b927baab001e24c8bd367fc55bcf05e1e4ee` |
| `src/assets/sprites/cohesive/night/spital3.webp` | Nachtmaske = Maske der Stufe 2 (Hof unbeleuchtet) | 480 × 277 | 1.992 B | `b317e066f4a23759cc863988f5c2c935a48d202b09d366ea936674da137fccc5` |

Herkunft: Stufe 1 aus `Samenland_Krankensaal_spital1_Paket_2026-11-30.zip`, Stufe 2 aus
`Samenland_Spital2_Korrekturstand_2026-11-30.zip`, Stufe 3 aus `Samenland_Spital3_Perspektivkorrektur_v2_2026-11-30.zip`.
Format: verlustfreies WebP mit Alpha. Die Maske der Stufe 3 ist bytegleich mit der der Stufe 2 und trotzdem eine eigene
Datei, weil der Maskentest eine Maske nie zwei Tagesbildern zuordnet.

## 3. Was eingebunden ist

- **Register** (`src/game/building-sprites.ts`): neue Tabelle `civicPaintings` mit `spital1`, `spital2`, `spital3`
  (`crop` = Bildmaße, `width` 26, `base` 4 nach T8). `nightPairs()` führt die drei Paare auf, damit Maskentest,
  Freigabeskript und Figuren-Labor sie kennen.
- **Bewusst getrennt von der Karten-Tabelle `sprites`:** Eine Spitalstufe ist kein `Kind`. Sie wird nicht platziert,
  nicht gezeichnet und nicht vorgeladen. So lädt kein Spieler 370 kB für Bauten, die er nicht sehen kann, und die
  G0-Umsetzung bleibt frei, wie eine Stufe auf die Kachel kommt.
- **Lock** (`src/game/night-masks.lock.json`): drei Einträge mit `technical: pass`, `visual: inspected`,
  `decision: approved`, gesetzt mit `scripts/night-masks-approve.ts`. Grundlage: die Sichtprüfung der Nachtmasken durch
  Lovable (30.11.2026, ohne Befund) und Stephans ausdrückliche Freigabe aller drei Tagesgrafiken und Nachtmasken
  (01.12.2026). Die Sichtprüfung hat Stephan mitgeteilt; ein eigener Prüfbericht von Lovable liegt diesem PR nicht bei.
- **Regeln:** eine Zeile in `src/assets/sprites/AGENTS.md`; `docs/assets-inventar.md` fortgeschrieben.

## 4. Sichtprüfung und Freigabe

- **Nachtmasken:** menschliche Sichtprüfung durch Lovable am 30.11.2026 für alle drei Stufen vollständig und ohne
  Befund abgeschlossen (Mitteilung von Stephan, 01.12.2026).
- **Freigabe:** Stephan hat am 01.12.2026 alle drei Tagesgrafiken und alle drei Nachtmasken ausdrücklich freigegeben.
- **Weiter offen:** Auf der Karte ist nichts zu sehen. Die Prüfung im echten Kartenrenderer (Größe neben Nachbarbauten,
  Kontaktschatten, Baustelle, Zoomstufen, Mobil) ist erst mit der G0-Umsetzung möglich.

Die Paare lassen sich jederzeit im Figuren-Labor ansehen: Spiel mit `?figs` öffnen, Taste **P**, Karte **Nachtmasken**,
Suche `spital`. Dort stehen je Stufe Tagesbild, Maske und Überlagerung mit Zoom bis 8-fach.

## 5. Verbindliche Entscheidungen von Stephan zu dieser Kette

- **E1–E8** der Gestaltungsrichtlinie (PR #88, noch nicht gemergt) bestätigt (30.11.2026): gemeinsame Leinwand je
  Kette, Saal pixelgleich; Ähnlichkeit zum Heilerhaus zulässig; Spital-Breite 26; Baufortschritt durch Einblenden von
  unten; ChatGPT erzeugt, Stephan gibt frei. (E2–E4 betreffen Steingrube und Waage.)
- **Kapelle:** der niedrigere, schmalere Choranbau ist angenommen (Abweichung von 5.2 „etwas höher“).
- **T10 gilt für die gesamte Spitalkette nicht** (01.12.2026). Der vorderste Bodenpunkt liegt bei x = 134 (28 % der
  Breite). T11 (1×1-Kachel) ist in allen drei Stufen eingehalten.
- **Nachtmasken** über benannte Fensterfelder (`--only`), Skript `scripts/derive-night-mask.py` unverändert.
- **Der freigegebene Saal wird nicht verändert.**

## 6. Kette und Maske in Zahlen

| Prüfpunkt | Ergebnis |
|---|---|
| Leinwand | 480 px breit in allen Stufen; Bodenanker = Bildunterkante. Stufe 1 ist 265 px hoch, Stufen 2 und 3 sind 277 px hoch (Dachreiter), der Saal liegt dort 12 px tiefer |
| Saal in Stufe 2 | 51.147 von 51.147 voll deckenden Pixeln unverändert; 147 der 903 Kantenpixel mit der dahinterliegenden Kapelle verrechnet |
| Stufe 3 gegen Stufe 2 | sichtbare Änderungen nur im Rechteck des Hofs (x 270–407, y 163–276) |
| Saal-Lichtfelder | 1.569 Maskenpixel der Stufe 1 in den Stufen 2 und 3 deckungsgleich (um 12 px versetzt) |
| Licht außerhalb | 0 px außerhalb voll deckender Wand, 0 px unter dem Hof |
| Kachelgrenze T11 | in allen Stufen eingehalten |
| Lichtflächen | Stufe 1: 10 Flächen, 609 Kernpixel. Stufen 2 und 3: 21 Flächen, 929 Kernpixel. Alle 3–90 px und höchstens 12 × 16 px |

Masken reproduzierbar mit dem unveränderten Skript und diesen Boxen (x0,y0,x1,y1, Grenzen einschließlich):

- Stufe 1 (auf `spital1.webp`): `158,192,166,207` `158,209,166,222` `198,177,207,191` `198,193,207,206`
  `240,161,248,175` `240,176,248,190` `279,144,287,158` `280,160,287,173` `321,126,329,141` `321,142,329,156`
- Kapelle (auf `spital2.webp`): `357,122,366,133` `357,135,366,146` `357,148,366,160` `386,111,394,122`
  `386,124,394,135` `386,137,394,149`. Die Maske der Stufe 2 ist die Maske der Stufe 1, um 12 px nach unten gesetzt,
  plus diese Kapellenfelder.

## 7. Tests und Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `tsc --noEmit -p .` | fehlerfrei |
| `vite build` | erfolgreich; die drei Tagesbilder liegen bytegleich im Build, die Masken sind wie alle kleinen Masken eingebettet |
| `vitest run` (TZ=UTC) | 287 Dateien, 2.065 Tests bestanden; 24 Dateien / 340 Datenbanktests ohne Datenbank übersprungen. Vorher 286 / 2.054 |
| `src/game/night-masks.test.ts` | 120 bestanden, darunter die drei neuen Paare; keine Warnhinweise zu den Spital-Masken |
| `src/game/spital-grafiken.test.ts` (neu, 8 Tests) | Fingerabdrücke der freigegebenen Dateien, Register, kein Kartenobjekt, Format und Leinwand, Kettenidentität, Maskenkette, T11 |
| ESLint der geänderten Dateien | nur Prettier-Befunde (Projekt ist nicht prettier-formatiert) und der eine schon auf `main` vorhandene Befund in `building-sprites.ts` |

Nicht ausgeführt: Datenbanktests (dieser PR berührt keine Datenbank) und Simulationstests (keine Regeländerung).

## 8. Bekannte Abweichungen von der Richtlinie

| Punkt | Stand |
|---|---|
| Dateigröße (T6, Richtwert 55–95 kB) | 101 / 120 / 138 kB, weil verlustfrei gespeichert. Eine verlustbehaftete Fassung würde die Pixelgleichheit des Saals aufgeben |
| Ränder (T4) | links 48 px und rechts 60 px leer: Folge der gemeinsamen Leinwand (T7 vor T4) |
| Kantenglättung | Saal mit gleichmäßigen Stufen; Kapelle und Hof härter. 140 Pixel der Kapelle haben Alpha 253/254 statt 255 |
| Kreuz am Dachreiter | lesbar, aber gedrungen; von Stephan so freigegeben |
| Hof | Höhen durch die Perspektivkorrektur auf 83 % gestaucht; unterste Spitze um weniger als 1 px beschnitten |

## 9. Nicht Teil dieses PR

- **Kartenobjekt und Standort (G0):** Kachel am Öffnen der Baustelle, Platzierungszertifikat, Migration, Prüfpaket.
  Erst dann entscheidet sich auch, ob die Bilder Kontaktschatten bekommen (`GROUNDED`) und wie die Baustelle gezeigt wird.
- **Waagehaus, Tretradkran, Steingrube:** keine Bilder, keine Einträge, `quarry` unverändert.
- **P6** (öffentliche Aktivierung von Gemeindebauten und Stiftungen): offen.
- **Gestaltungsrichtlinie (PR #88):** noch nicht gemergt; die Entscheidungen aus Abschnitt 5 sind dort nachzutragen.
- Kein Merge, kein Publish, keine Migration, keine Aktivierung.
