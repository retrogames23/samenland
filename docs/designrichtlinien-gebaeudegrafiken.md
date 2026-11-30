# Designrichtlinien Gebäudegrafiken – Spital, Waage, Steingrube

Stand 30.11.2026, `main` `91f1d33`. Verbindliche Design- und Asset-Spezifikation für sechs Bilder:
Krankensaal (Spital 1), Kapelle (Spital 2), Wirtschaftshof (Spital 3), Waagehaus (Waage 1), Tretradkran (Waage 2),
Steingrube (Ersatz der Collage). Diese Datei ist maßgeblich; die ältere Kurzspezifikation in `docs/assets-inventar.md`
ist durch sie ersetzt.

Grundlage ist der Code (`src/game/building-sprites.ts`, `src/game/render.ts`, `src/game/night-audit.ts`,
`src/game/night-masks.test.ts`, `src/game/night-masks.lock.json`, `scripts/derive-night-mask.py`) und die Vermessung der
vorhandenen Bilddateien. **Nicht geprüft:** die Darstellung im laufenden Spiel. Mit diesem Dokument ist kein Bild
erzeugt, kein Asset eingebunden und keine Regel geändert.

Kennzeichnung: **[Code]** = aus dem Renderpfad abgelesen, **[Messung]** = an den Bilddateien gemessen,
**[Festlegung]** = Vorgabe dieses Dokuments, **[Annahme]** = gestalterische Annahme ohne Beleg.

---

## 1. Technische Referenzprüfung

### 1.1 Referenzgebäude

| Bild | Datei (px) | Registereintrag | freier Rand l/o/r/u | deckend | Helligkeit linke / rechte Bildhälfte | Datei |
|---|---|---|---|---|---|---|
| Heilerhaus `infirmary` | 442×480 | `width` 25, `base` 4 | 0/0/0/0 | 59 % | 107 / 86 | 76 kB |
| Kornspeicher `granary` | 408×480 | `width` 25, `base` 4 | 0/0/0/0 | 68 % | 130 / 81 | 74 kB |
| Großspeicher `bigstore` | 459×480 | `width` 24, `base` 4 | 0/0/0/0 | 70 % | 96 / 73 | 81 kB |
| Salzkontor `saltquay` | 472×480 | `width` 26, `base` 4 | 0/0/0/0 | 61 % | – | 78 kB |
| Kapelle `chapel` | 474×480 | `width` 21, `base` 4 | 0/0/0/0 | 52 % | – | 73 kB |
| Steingrube `quarry` (Collage) | 480×397 | `width` 24, `base` 4 | 8/0/12/0 | 69 % | – | 63 kB |

[Messung] Alle Bilder der `cohesive`-Serie sind randlos auf die Silhouette beschnitten, die längere Kante misst 480 px,
1,8–2,3 % der deckenden Pixel sind halbtransparent (reine Kantenglättung, kein Schein, kein weicher Schatten).

### 1.2 `width`, `base`, `crop` und Bildmaße

[Code] `building-sprites.ts`, `drawBuildingSprite`:

- **Welteinheiten.** Eine Kachel ist eine Raute von 32 × 16 Einheiten (`TW = 32`, `TH = 16`, `render.ts`). Die
  Kachelmitte liegt bei `cx = (x − y) · 16`, `cy = (x + y) · 8`.
- **`crop` = `[0, 0, Bildbreite, Bildhöhe]`.** Es wird immer das ganze Bild gezeichnet; der Test
  `night-masks.test.ts` verlangt, dass `crop` exakt den Dateimaßen entspricht.
- **`width`** = gezeichnete Breite in Welteinheiten. Die Höhe folgt aus dem Seitenverhältnis:
  `Höhe = width · Bildhöhe / Bildbreite`. Dazu kommt je Bauplatz ein fester Zufallsfaktor 0,97–1,03.
- **Maßstab** eines Bilds: `k = Bildbreite / width` Pixel je Welteinheit. Heilerhaus: 442 / 25 = 17,7 px.
  Eine Kachel entspricht in Bildpixeln also einer Raute von `32k × 16k` (Heilerhaus: 566 × 283 px).
- **`base`** = wie weit die Bildunterkante unter der Kachelmitte liegt, in Welteinheiten.

### 1.3 Bodenanker

[Code] Gezeichnet wird mit linker oberer Ecke `(cx − width/2, cy + base − Höhe)`:

- **Waagerecht:** Bildmitte = Kachelmitte.
- **Senkrecht:** Bildunterkante = Kachelmitte + `base`. Bei `base` 4 liegt sie auf halber Strecke zwischen Kachelmitte
  und vorderer Kachelspitze (die Spitze liegt bei +8).
- In Bildpixeln: Die Kachelmitte liegt bei `x = Bildbreite / 2`, `y = Bildhöhe − 4k`. Die Kachelraute reicht von dort
  `16k` nach links und rechts, `8k` nach oben und unten.

[Messung] Der tiefste Bildpunkt (vordere Gebäudeecke) liegt bei den Referenzen bei 35–55 % der Bildbreite:
Heilerhaus 37 %, Kapelle 35 %, Salzkontor 44 %, Großspeicher 47 %, Kornspeicher 52 %.

2×2-Bauten (`FOOT2`, `width` ab 60) werden eine halbe Kachelhöhe nach oben versetzt; das betrifft die sechs Bilder nicht.

### 1.4 Perspektive, Blickrichtung, Größenordnung

[Messung, Sichtung der Dateien]

- 2:1-Schrägansicht von oben (dimetrisch), ohne Fluchtpunkte: Waagerechte Gebäudekanten steigen im Bild mit 1:2.
- Zwei Wände sind sichtbar. Die vordere Gebäudeecke zeigt nach unten zum Betrachter. Giebel- oder Eingangsseite weist
  bei Heilerhaus und Kapelle nach links unten, die Traufseite nach rechts unten; der First läuft von links unten nach
  rechts oben.
- Licht von links oben: Die nach links weisende Wand ist hell, die nach rechts weisende liegt im Schatten
  (linke Bildhälfte im Mittel 25–60 % heller, Tabelle 1.1).
- Größenordnung: 1×1-Zweckbauten haben `width` 21–26, also rund zwei Drittel bis vier Fünftel der Kachelbreite;
  Monumente 31–66.
- Spiegelung: Der Renderer spiegelt nur Bauten aus `MIRROR_KINDS` (`world.ts`, `faceFlip`) zur Straße hin.

### 1.5 Transparente Ränder, Schatten, Sockel

- [Messung] Kein freier Rand; Bildkante = Silhouette.
- [Code] **Kontaktschatten automatisch:** Jedes Bild, das nicht in der Liste `GROUNDED` steht, erhält einen weichen
  Schatten, den der Renderer aus dem untersten Drittel der eigenen Silhouette ableitet (`shadowOf`,
  `drawGroundShadow`). Ein gemalter Schlagschatten auf dem Boden würde ihn verdoppeln.
- [Code] In `GROUNDED` stehen Bilder mit gemaltem Boden (Hof, Pflaster, Garten, Stapel), darunter `infirmary`,
  `chapel`, `saltquay` und die heutige `quarry`-Collage. Sie bekommen keinen automatischen Schatten.
- [Messung] Sockel sind Teil des Gebäudes (Feldstein- oder Backsteinsockel, beim Salzkontor eine Kaimauer). Mehrere
  Referenzen tragen Bodenstücke und Beiwerk (Kräutergarten und Zaun am Heilerhaus, Grabkreuze an der Kapelle,
  Erdfleck an der Steingrube). **Für die sechs neuen Bilder gilt das strengere Verbot aus Abschnitt 3.**

### 1.6 Baustellenzustände

[Code] `render.ts`, `drawSite`; es gibt keine eigenen Baustellenbilder:

| Baufortschritt | Darstellung |
|---|---|
| ab 0 | aufgegrabene Erdraute (Breite `min(30, 0,75 · width)`), Erdklumpen, Stadtwimpel |
| unter 30 % | Pflöcke und Schnur an den vier Ecken |
| 15–35 % | Fundamentgraben, dann Fundamentsteine |
| ab 25 % | Holzgerüst-Requisit um den Bau (bis 97 %) |
| ab 35 % | **das Tagesbild, von unten nach oben freigelegt** (Schnittkante waagerecht, 12 % → 100 % der Höhe), Deckkraft 95 % |
| durchgehend | Holz- und Steinstapel, die mit dem Fortschritt schrumpfen |

Folge für die Bilder: Das Tagesbild muss in jedem waagerechten Anschnitt als Rohbau lesbar sein. Frei hängende Teile
(Last am Kranseil) erscheinen erst spät. Ob die Ausbaustufe einer Kette als Baustelle über dem stehenden Bau gezeigt
wird, ist Teil der noch nicht freigegebenen Platzierung (G0) und hier nicht festgelegt.

### 1.7 Nachtmasken

**Aufbau** [Messung]: eigene WebP-Datei unter `src/assets/sprites/cohesive/night/<name>.webp`, exakt die Maße des
Tagesbilds, verlustfrei. Sie enthält nur Licht: warme Farbe (Skript: RGB 255/196/110) mit Deckkraft bis 235 auf sonst
voll transparentem Grund. Heilerhaus: 4.808 Lichtpixel (2,3 % der Fläche), Salzkontor 2.339 (1,0 %), Kornspeicher 116.

**Darstellung** [Code]: `drawBuildingNight` zeichnet die Maske mit Rahmen, Maßstab und Spiegelung des Tagesbilds,
additiv (`lighter`) bzw. in die Lichtebene, mit Kerzenflackern und Stärke je Gebäudeart (`night.ts`).

**Erzeugung** [Code]: `scripts/derive-night-mask.py TAG.webp NACHT.webp [--only x0,y0,x1,y1] [--skip …] [--preview …]`.
Als Scheibe gilt ein Pixel, das dunkel ist (Helligkeit unter 92, nicht grün) und auf mindestens drei Seiten binnen
4 px einen hellen, wenig gesättigten Rahmen hat (Helligkeit über 150, Sättigung unter 0,35). Behalten werden
zusammenhängende Flächen von 3–90 px, höchstens 12 px breit und 16 px hoch; Rahmen, Sprossen und Laibung bleiben dunkel.
Mit `--only` werden Fenster von Hand als Rechtecke benannt.

**Prüfung** [Code]: `night-masks.test.ts` verlangt je Bild einen Eintrag in `night-masks.lock.json` mit
Prüfsummen von Tagesbild und Maske sowie drei getrennten Angaben – `technical` (automatisch), `visual`
(`inspected` nur nach Sichtung durch einen Menschen), `decision` (`open`, `approved`, `rework`, `unlit`). Automatisch
geprüft: gleiche Maße, Alphakanal, nicht deckend, nicht leer, Licht außerhalb der Silhouette höchstens 1 % (mindestens
4 px Toleranz). Warnhinweise ohne Fehlschlag: Lichtfläche über 2,5 % der Silhouette, große rechteckige oder sehr
langgezogene Flächen. Eintrag über `scripts/night-masks-approve.ts <key> <decision> "<Vermerk>"`.

**Unbeleuchtet** [Code]: `night: null` im Register und `decision: "unlit"` im Lock; so stehen heute Steingrube und
Feuerordnung. Ändert sich das Tagesbild, schlägt der Test fehl, bis der Eintrag neu bestätigt ist.

---

## 2. Verbindliche technische Regeln

| Nr. | Regel | Wert |
|---|---|---|
| T1 | Dateiformat | WebP mit Alphakanal, 8 Bit, sRGB |
| T2 | Bildbreite | **480 px** bei allen sechs Bildern |
| T3 | Bildhöhe | Spital und Waage höchstens 480 px; Steingrube **397 px** (Maße der heutigen Datei bleiben) |
| T4 | Rand | randlos auf die Silhouette beschnitten; bei Kettenbildern gilt T7 vor T4 |
| T5 | Hintergrund | voll transparent; Halbtransparenz nur als Kantenglättung (Richtwert unter 3 % der deckenden Pixel) |
| T6 | Dateigröße | Richtwert 55–95 kB |
| T7 | Kette = eine Leinwand | Alle Stufen einer Kette haben dieselbe Bildbreite und denselben Bodenanker. Der Kernbau steht in jeder Stufe an derselben Pixelposition, gemessen von der Bildunterkante und der Bildmitte. Die Bildhöhe darf nach oben wachsen. |
| T8 | Registerwerte | Spital 1–3: `width` **26**, `base` **4**. Waage 1–2: `width` **24**, `base` **4**. Steingrube: `width` **24**, `base` **4** (unverändert) |
| T9 | Maßstab | Spital `k` = 18,5 px je Einheit, Waage und Steingrube `k` = 20 px |
| T10 | Bodenanker | vorderster Bodenpunkt an der Bildunterkante, zwischen 40 und 60 % der Bildbreite |
| T11 | Footprint 1×1 | Alles, was den Boden berührt, liegt in der Kachelraute: Mitte bei `x = 240`, `y = Höhe − 4k`; halbe Breite `16k`, halbe Höhe `8k`. Daraus: an der Bildunterkante höchstens **±148 px** (Spital) bzw. **±160 px** (Waage, Steingrube) um die Bildmitte; kein Bodenkontakt höher als **222 px** (Spital) bzw. **240 px** (Waage, Steingrube) über der Unterkante |
| T12 | Schatten | kein gemalter Schlagschatten auf dem Boden, kein Schein; die neuen Bilder kommen **nicht** in `GROUNDED` |
| T13 | Spiegelung | die neuen Bauten werden nicht gespiegelt (nicht in `MIRROR_KINDS`) |
| T14 | Dateinamen | `src/assets/sprites/cohesive/spital1.webp`, `spital2.webp`, `spital3.webp`, `waage1.webp`, `waage2.webp`, `quarry.webp`; Masken unter `cohesive/night/` mit gleichem Namen |
| T15 | Fenster für die Maske | Scheiben dunkel (Helligkeit unter 92), umlaufend heller Rahmen oder helle Laibung (über 150, wenig gesättigt), einzelne Scheibenfläche höchstens 12 × 16 px |
| T16 | Nachtmaske | gleiche Maße wie das Tagesbild, verlustfreies WebP, nur Licht, kein Licht außerhalb der Silhouette, Lichtfläche unter 2,5 % der Silhouette |
| T17 | Baustelle | keine eigenen Baustellenbilder; das Tagesbild muss von unten nach oben angeschnitten lesbar sein |

Maße zu T8: Die fertige Stufe füllt die Leinwand; der Kernbau allein nimmt bei Stufe 1 rund 65–70 % der Bildbreite ein.
Das entspricht einer sichtbaren Breite von rund 17 Einheiten – so groß wie das Gemeindebackhaus (`width` 18).

---

## 3. Verbindliche visuelle Regeln

| Nr. | Regel |
|---|---|
| V1 | Norddeutschland um 1500: Backsteingotik, Fachwerk, Feldstein; siehe Abschnitt 4 |
| V2 | 2:1-Schrägansicht ohne Fluchtpunkte; waagerechte Kanten steigen mit 1:2 |
| V3 | Blickrichtung wie Heilerhaus: vordere Ecke unten, Giebel- und Eingangsseite nach links unten, Traufseite nach rechts unten |
| V4 | Licht von links oben: linke Wand hell, rechte Wand im Schatten; keine zweite Lichtquelle am Tag |
| V5 | Transparenter Hintergrund. **Keine** Wege, Straßen, Pflasterflächen, Erdflecken, Rasenstücke oder gemalten Geländeplatten |
| V6 | **Keine** Bäume, Büsche, Blumen, Beete, Tiere, Menschen, Hintergrundgebäude |
| V7 | **Keine** Schrift, Beschriftung, Namensschilder, Zahlen, lesbaren Wappen; Zeichen nur als schlichte Form (Kreuz, Waagebalken) |
| V8 | Gebäude und alle funktionalen Teile (Kran, Stapel, Karren, Mauer) innerhalb des Footprints nach T11 |
| V9 | Sockel gehört zum Bau: Feldstein- oder Backsteinsockel, höchstens drei Steinlagen sichtbar, unten waagerecht abgeschlossen entlang der Gebäudekanten |
| V10 | Malweise und Farbigkeit wie Heilerhaus, Kornspeicher, Großspeicher: gedeckte Erdtöne, Ziegelrot, Holzbraun; keine reinen Schwarz- oder Weißflächen, keine Konturlinien |
| V11 | Ketten bauen aufeinander auf: Stufe n+1 = Stufe n unverändert plus genau ein neuer Bauteil. Material, Dachfarbe, Fensterform und Position des Kernbaus bleiben gleich |
| V12 | Verwechslungsschutz: Krankensaal nicht wie das Heilerhaus oder die freistehende Kapelle; Tretradkran nicht wie der Kran am Salzkontor; Waagehaus nicht wie ein Speicher |
| V13 | Lose Gegenstände sparsam und nur mit Funktion (Gewichte, Fässer, Holzstapel, Steinblöcke); höchstens fünf je Bild |

**Herstellungsreihenfolge je Kette** (folgt aus T7 und V11): zuerst die vollständige Endstufe entwerfen und abnehmen,
daraus die früheren Stufen durch Wegnehmen ableiten. So bleibt der Kernbau pixelgleich.

---

## 4. Historische Leitlinien

### 4.1 Allgemein, um 1500

| Bauteil | zulässig | nicht zulässig (Anachronismus oder falsche Region) |
|---|---|---|
| Mauerwerk | Backstein im Klosterformat, Feldsteinsockel, Fachwerk mit Lehm- oder Backsteinausfachung | Putzfassaden mit Stuck, Werkstein-Quaderbauten, Sichtbeton, Zementfugen |
| Giebel | Staffelgiebel, Blendnischen, schlichter Dreiecksgiebel | Schweif- und Volutengiebel (Renaissance, Barock), Zwerchhäuser späterer Form |
| Dach | steiles Satteldach, rote Tonziegel (Mönch und Nonne), Holzschindeln, Reet bei Nebenbauten | Schiefer in Rautendeckung, Mansarddach, Blech, Dachrinnen und Fallrohre |
| Fenster | kleine Spitzbogen- oder Rechtecköffnungen, Bleiverglasung in kleinen Scheiben, Holzläden | große Glasflächen, Schiebefenster, Sprossenfenster des 18./19. Jh. |
| Holzbau | Eiche, gezapft und mit Holznägeln, sichtbare Streben | Schrauben, Stahlbänder, gesägte Bretter gleichmäßiger Industriebreite |
| Technik | Seile aus Hanf, Holzrollen, Eisenbeschläge handgeschmiedet | Stahlseile, Ketten als Lastseil, Zahnradgetriebe aus Gusseisen |
| Sonstiges | schlichtes Kreuz, Glocke im Dachreiter | Zifferblätter mit Minutenzeiger, Laternenmasten, Schornsteinaufsätze aus Blech |

### 4.2 Die sechs Bautypen

**Krankensaal (Spital).** Belegt: Städtische Hospitäler der Hansestädte waren Backsteinbauten, bei denen
Kirchenraum und langer Krankensaal eine Einheit bildeten; das Heiligen-Geist-Hospital in Lübeck wurde 1276–1286 so
errichtet (Hallenkirche vorn, dahinter das „Lange Haus“), ein Langes Haus ist auch am Hospital in Wismar für 1411
verzeichnet. [Annahme] Für das Dorf- und Kleinstadtspiel wird der Typ stark verkleinert; die Reihe kleiner Fenster an
der Traufseite steht für die Bettenreihe.

**Kapelle (Spital).** Belegt: Der Kirchenraum gehört zum Hospital und steht an dessen Stirnseite (Lübeck).
[Annahme] Polygonaler Chor und Dachreiter mit Glocke als Kennzeichen; dass die Kapelle im Spiel als zweite Stufe
hinzukommt, ist Spielmechanik, keine Baugeschichte.

**Wirtschaftshof (Spital).** Belegt: Hospitäler lebten von eigenem Besitz und Einkünften (für Lübeck beschrieben) und
besaßen Wirtschaftsgebäude. [Annahme] Ummauerter Hof mit offenem Schuppen, Brennholz und Steinvorrat; der Bezug zu
Holz und Stein folgt der Spielregel des Spitals.

**Waagehaus.** Belegt: Städtische Waagen waren eigene Gebäude, zugleich Lager; in Braunschweig ist ein „Waaghus“ 1401
genannt, die Alte Waage dort wurde 1534 als freistehender Fachwerkbau mit Speichergeschossen und Ladeluken im Dach
errichtet. [Annahme] Offenes Erdgeschoss, in dem die Balkenwaage von außen sichtbar ist – historisch stand sie im
Inneren; die Öffnung dient der Lesbarkeit.

**Tretradkran.** Belegt: Tretradkrane standen an fast achtzig See- und Flusshäfen; in Lüneburg ist ein Kran 1346
erstmals genannt und gehörte dort zum Kaufhaus. Der erhaltene Lüneburger Kran stammt in seiner heutigen Form von 1797,
der Stader Salzkran von 1661. [Annahme] Ein Kran neben einer Waage im Binnenland ohne Wasser ist nicht belegt; er steht
für das Verladen schwerer Ware. Form: hölzernes, verbrettertes Kranhaus mit Kegeldach und Ausleger, Tretrad im
Inneren – ohne Kupferdeckung (die ist am Lüneburger Kran neuzeitlich).

**Steingrube.** Belegt: Norddeutschland hat kein abbaubares kristallines Grundgebirge; gebaut wurde mit Backstein und
mit Findlingen und Feldsteinen aus eiszeitlichem Geschiebe, die gesammelt und gespalten wurden. Eine gestufte
Abbruchwand wie im Mittelgebirge ist für die Region untypisch. [Festlegung] Das Motiv zeigt deshalb Findlinge, die
aus dem Boden gegraben und gespalten werden, keine Felswand. [Annahme] Der Name „Steingrube“ bleibt; er passt auf
das Ausgraben von Geschiebe.

Quellen: K. B. Kruse, Die Baugeschichte des Heiligen-Geist-Hospitals in Lübeck (Mitt. AG Archäologie des Mittelalters
5, 1994/95); Deutsche Digitale Bibliothek (Heiligen-Geist-Hospital Lübeck; Hospital Wismar, Langes Haus 1411);
himetop.unicampus.it (Lübeck); braunschweig.de und hanse.org (Alte Waage); F. Krüger, Kaufhaus und Kran (Lüneburg,
1906); lueneburg.info; M. Matheus, Hafenkrane; U. Radis, Neue Baustoffe für Lübeck (Mitt. DGAMN); Liste historischer
Hafenkrane (Wikipedia). Die Einzelheiten wurden nicht an Bauaufnahmen nachgeprüft.

---

## 5. Einzelbeschreibung der sechs Motive

Gemeinsam: Blickrichtung V3, Licht V4, keine Umgebung (V5, V6), keine Schrift (V7).

### 5.1 Krankensaal – `spital1.webp` (Spital 1)

- **Bau:** langgestreckter, eingeschossiger Backsteinsaal auf Feldsteinsockel, steiles Satteldach mit roten Tonziegeln.
  Schlichter Dreiecksgiebel mit zwei Blendnischen nach links unten, darin ein Spitzbogenportal mit Holztür.
  Traufseite nach rechts unten mit fünf bis sechs kleinen, gleichmäßig gereihten Spitzbogenfenstern unter der Traufe.
- **Nicht:** Staffelgiebel, Dachreiter, Garten oder Zaun (das unterscheidet ihn vom Heilerhaus), Kreuz.
- **Leinwand:** Der Saal steht in der linken und mittleren Bildzone; rechts hinten bleibt der Platz für die Kapelle
  frei, rechts vorn der für den Hof.
- **Lose Teile:** keine, höchstens eine Holzbank an der Giebelwand.

### 5.2 Kapelle – `spital2.webp` (Spital 2)

- **Bau:** Krankensaal unverändert. Am hinteren Ende (rechts oben), in Verlängerung des Firsts, ein etwas höherer
  Kapellenteil mit polygonalem Chorschluss, zwei schmalen hohen Spitzbogenfenstern und einem kleinen Dachreiter mit
  Glocke und schlichtem Kreuz.
- **Nicht:** freistehend, Feldsteinmauerwerk, Friedhofskreuze (Abgrenzung zur Kapelle `chapel`).
- **Höhe:** Der Dachreiter darf die Bildhöhe gegenüber Stufe 1 vergrößern (T7).

### 5.3 Wirtschaftshof – `spital3.webp` (Spital 3)

- **Bau:** Saal und Kapelle unverändert. Vor der Traufseite (rechts vorn) ein kleiner, von einer niedrigen
  Backsteinmauer gefasster Hof mit offenem Holzschuppen (Pultdach, Holzschindeln), darin gestapeltes Brennholz; daneben
  ein kleiner Stapel behauener Steinblöcke. Ein einfaches Holztor in der Mauer.
- **Boden:** Der Hof hat **keinen** gemalten Boden; zwischen Mauer und Saal bleibt das Bild transparent.
- **Nicht:** Tiere, Karren mit Zugtier, Beete, Brunnen.

### 5.4 Waagehaus – `waage1.webp` (Waage 1)

- **Bau:** zweigeschossiges Giebelhaus. Erdgeschoss aus Backstein, zur Giebelseite (links unten) mit einem breiten
  Spitzbogentor geöffnet; darin sichtbar eine große hölzerne Balkenwaage mit zwei Schalen an Hanfseilen. Obergeschoss
  in Fachwerk mit Backsteinausfachung, leicht vorkragend, zwei kleine Fenster mit Läden. Satteldach mit roten
  Tonziegeln, im Giebel eine geschlossene Ladeluke.
- **Lose Teile:** zwei bis drei Gewichtssteine neben dem Tor; eine Laterne am Torbogen.
- **Nicht:** Kranbalken oder Seilwinde am Giebel (sonst liest es sich als Speicher; der Kran kommt mit Stufe 2),
  Wappentafel mit Zeichen, Schrift.
- **Leinwand:** Das Haus steht links und mittig; rechts bleibt der Platz für den Kran frei.

### 5.5 Tretradkran – `waage2.webp` (Waage 2)

- **Bau:** Waagehaus unverändert. Rechts daneben, an die Traufseite gerückt, ein freistehender hölzerner Kran:
  runder oder vieleckiger, senkrecht verbretterter Kranschaft mit Kegeldach aus Holzschindeln, daraus ein schräger
  Ausleger mit Hanfseil und Eisenhaken; das Tretrad liegt im Inneren, erkennbar an einer offenen Luke im Schaft.
- **Lose Teile:** am Haken ein Ballen oder Fass, am Boden zwei Fässer.
- **Nicht:** Kaimauer, Wasser, Steinplattform, offenes Wasserrad-ähnliches Tretrad neben einem Backsteinhaus (so
  sieht der Kran am Salzkontor aus), Kupferdach.
- **Footprint:** Ausleger und Last bleiben über der Kachel; die Last hängt über dem Boden innerhalb von T11.

### 5.6 Steingrube – `quarry.webp` (Ersatz der Collage)

- **Motiv:** drei bis vier große, rundliche Findlinge aus grauem und rötlichem Granit, teils aus aufgeworfener Erde
  ragend; einer ist gespalten, mit einer Reihe eiserner Keile in der Spaltfuge. Daneben ein niedriger Stapel grob
  behauener Blöcke, ein Holzschlitten oder zweirädriger Handkarren, Hebelstangen, ein Schlägel.
- **Boden:** Die aufgeworfene Erde ist Teil des Motivs (Erdwall um die Steine), aber kein flächiger Erdfleck und keine
  Mulde, die über die Gegenstände hinausreicht.
- **Nicht:** Felswand, Stufenabbau, Kran oder Hebebaum mit Ausleger (Verwechslung mit Waage 2), Gebäude, Fenster,
  Feuer, Moos- und Grasbewuchs als Bodenfläche.
- **Maße:** 480 × 397 px, `width` 24, `base` 4 – wie die heutige Datei.
- **Ein einheitlich gemaltes Bild**, keine Montage aus Einzelteilen.

---

## 6. Nachtmasken-Konzept

| Bild | Entscheidung | Lichtquellen | Vorgabe |
|---|---|---|---|
| `spital1` | beleuchtet | die Saalfenster der Traufseite, gedämpft | Maske per Skript; Portal bleibt dunkel |
| `spital2` | beleuchtet | Saalfenster wie Stufe 1, dazu die zwei Chorfenster | Lichtpixel der Saalfenster deckungsgleich mit `spital1` |
| `spital3` | beleuchtet | wie Stufe 2 | Hof, Schuppen und Stapel **unbeleuchtet** |
| `waage1` | beleuchtet | zwei Obergeschossfenster, Laterne am Tor | Laterne von Hand mit `--only` benennen; Torinneres dunkel |
| `waage2` | beleuchtet | wie Stufe 1 | Kran **unbeleuchtet**; Lichtpixel deckungsgleich mit `waage1` |
| `quarry` | **unbeleuchtet** | keine | `night: null`, Lock `decision: "unlit"`; nach dem Dateitausch neu bestätigen |

Regeln für alle Masken: T15 und T16. Jede Maske braucht die Sichtung durch einen Menschen (Tag, Maske, Überlagerung)
und den Lock-Eintrag; ein bestandener Test ist keine Abnahme.

---

## 7. Abnahmecheckliste

### 7.1 Technisch (je Bild, vor der Einbindung)

- [ ] WebP mit Alphakanal, Breite 480 px, Höhe nach T3
- [ ] randlos beschnitten; Kettenbilder: gleiche Breite, gleicher Bodenanker (T7)
- [ ] Hintergrund voll transparent; halbtransparente Pixel nur an Kanten
- [ ] vorderster Bodenpunkt an der Unterkante, zwischen 192 und 288 px von links (T10)
- [ ] Bodenkontakt innerhalb der Raute (T11): Unterkante ±148 px bzw. ±160 px um die Mitte; nichts am Boden höher als 222 px bzw. 240 px
- [ ] kein gemalter Bodenschatten, keine Bodenfläche (T12, V5)
- [ ] Kettenbilder: Kernbau pixelgleich zur vorigen Stufe (Differenzbild zeigt nur den neuen Bauteil)
- [ ] Dateigröße im Richtwert, Dateiname nach T14
- [ ] Fenster erfüllen T15 (Probelauf `derive-night-mask.py … --preview`)
- [ ] Maske: gleiche Maße, verlustfrei, kein Licht außerhalb der Silhouette, Lichtfläche unter 2,5 %
- [ ] nach der Einbindung: `crop` = Dateimaße, `night-masks.test.ts` besteht, Lock-Eintrag gesetzt

### 7.2 Visuell (je Bild, durch Stephan bzw. Lovable; im Spiel erst nach der Einbindung)

- [ ] 2:1-Ansicht ohne Fluchtpunkte, Blickrichtung wie Heilerhaus
- [ ] Licht von links oben, linke Wand heller als rechte
- [ ] Malweise und Farbigkeit passen neben Heilerhaus, Kornspeicher, Großspeicher
- [ ] keine Wege, Pflaster, Geländeplatten, Pflanzen, Tiere, Menschen, Hintergrundbauten
- [ ] keine Schrift, keine Zeichen außer schlichter Form
- [ ] nichts Anachronistisches (Tabelle 4.1)
- [ ] auf den ersten Blick als das gemeinte Gebäude erkennbar; nicht verwechselbar nach V12
- [ ] Kette: Stufe erkennbar als Ausbau der vorigen, Kernbau unverändert
- [ ] im Spiel: Größe neben Nachbarbauten stimmig, Bau schwebt nicht und versinkt nicht, Kontaktschatten liegt richtig
- [ ] im Spiel: Baustelle (Freilegen von unten) lesbar
- [ ] im Spiel: Nacht – Fenster an der richtigen Stelle, kein Lichtfleck neben dem Bau; Steingrube dunkel
- [ ] im Spiel: mehrere Zoomstufen, Desktop und Mobil

---

## 8. Verbindliche Werte (Kurzliste)

| Wert | Spital 1–3 | Waage 1–2 | Steingrube |
|---|---|---|---|
| Bildbreite | 480 px | 480 px | 480 px |
| Bildhöhe | höchstens 480 px, darf je Stufe wachsen | höchstens 480 px, darf je Stufe wachsen | 397 px |
| `width` | 26 | 24 | 24 |
| `base` | 4 | 4 | 4 |
| Maßstab `k` | 18,5 px | 20 px | 20 px |
| Footprint | 1×1 | 1×1 | 1×1 |
| Bodenkontakt an der Unterkante | ±148 px um die Mitte | ±160 px | ±160 px |
| höchster Bodenkontakt | 222 px über der Unterkante | 240 px | 240 px |
| vorderster Bodenpunkt | 40–60 % der Breite | 40–60 % | 40–60 % |
| Nacht | Maske | Maske | unbeleuchtet |
| Spiegelung | nein | nein | nein |
| `GROUNDED` | nein | nein | nein (heute ja – mit dem Dateitausch zu ändern) |

Für alle: WebP mit Alpha, randlos, transparenter Grund, Licht von links oben, Blickrichtung wie Heilerhaus,
Norddeutschland um 1500, keine Umgebung, keine Schrift.

## 9. Offene Entscheidungen

| Nr. | Punkt | Empfehlung |
|---|---|---|
| E1 | **Eine Leinwand je Kette (T7):** Stufe 1 steht dann nicht mittig auf der Kachel, sondern lässt Platz für die Ausbauten. Alternative: jede Stufe neu mittig komponiert – dann „springt“ der Bau beim Ausbau. | eine Leinwand |
| E2 | **Steingrube als Findlingsplatz** statt Abbruchwand (historisch für Norddeutschland stimmiger; die heutige Collage zeigt ebenfalls Findlinge, aber mit Kran). | Findlinge, ohne Kran |
| E3 | **Tretradkran-Form:** verbrettertes Kranhaus nach Lüneburger Art (Empfehlung) oder offenes Tretrad. Ein Kran an einer Binnenwaage ist nicht belegt, sondern Spielsetzung. | Kranhaus |
| E4 | **Waage von außen sichtbar** im offenen Erdgeschoss (nicht belegt, aber nötig für die Lesbarkeit). | so umsetzen |
| E5 | **Abstand zum Heilerhaus:** Das Heilerhaus sieht bereits aus wie eine kleine Spitalkirche (Staffelgiebel, Dachreiter). Der Krankensaal bekommt deshalb schlichten Giebel und keinen Dachreiter; mit der Kapelle (Stufe 2) nähert sich die Kette dem Heilerhaus wieder an. | hinnehmen; Unterschied über Länge des Saals und fehlenden Garten |
| E6 | **`width` 26 und 24** sind aus den Referenzen abgeleitet, nicht im Spiel gesichtet. Endgültig erst nach der Einbindung. | nach Sichtprüfung bestätigen |
| E7 | **Baustelle der Ausbaustufen** (Gerüst über dem stehenden Bau oder Bildwechsel bei Fertigstellung) – hängt an der Platzierung G0. | mit G0 entscheiden |
| E8 | **Wer erzeugt die Bilder** und mit welchem Werkzeug; Claude kann keine Bilder erzeugen. | Lovable oder Stephan |
