# Grafiken und Nachtmasken der Gebäude bis zur Hansestadt – Inventar und Fehlstellen

**Nachtrag 09.12.2026 (Stand `main` `18b135dc`):** Spital, Waage und Steingrube sind unten neu eingeordnet – Abschnitt
„Gemeindebauten und Steingrube: Stand 09.12.2026“. Die übrigen Angaben dieses Inventars stehen weiter auf dem Stand
30.11./01.12.2026 und sind dabei nicht neu geprüft worden.

**Nachtrag 29.12.2026:** Rittersitz (`docs/rittersitz.md`): Tagesbild `mark/rittersitz.webp` 252×299, Lichtmaske
`mark/rittersitz-night.webp` gleicher Größe, beide aus `scripts/rittersitz-bild.py`. Sichtprüfung durch einen Menschen: offen.

Stand: 30.11.2026. Geprüft sind Registrierung und Dateien (`src/game/building-sprites.ts`, `src/game/render.ts`,
`src/game/night-masks.lock.json`, `src/assets/sprites/cohesive/`): Es gibt für jedes baubare Gebäude ein eingebundenes
Tagesbild; Zuschnitt = Bildgröße; Nachtmaske gleich groß wie das Tagesbild und gleich benannt; jede Maske hat einen
Lock-Eintrag mit Sichtvermerk. **Nicht geprüft** ist die Wirkung im laufenden Spiel (Perspektive, Maßstab, Stil,
Ausrichtung auf der Karte) – das ist eine Sichtprüfung und liegt bei Lovable bzw. Stephan. Der Lock führt für alle
116 Einträge den Vermerk „inspected“ (102 abgenommen, 14 bewusst unbeleuchtet); der Test `night-masks.test.ts` besteht.

## Baubare Gebäude und Monumente (35)

| Gebäude | Kartenobjekt | Tagesbild | Nachtmaske | Lock | Befund |
|---|---|---|---|---|---|
| Kräuterhütte | `herbhut` | `herbhut.webp` 480×463 | `night/herbhut.webp` | Maske abgenommen | – |
| Jägerhütte | `lodge` | `lodge.webp` 480×400 | `night/lodge.webp` | Maske abgenommen | – |
| Fischerhütte | `fishery` | `fishery.webp` 480×391 | `night/fishery.webp` | Maske abgenommen | – |
| Kornspeicher | `granary` | `granary.webp` 408×480 | `night/granary.webp` | Maske abgenommen | – |
| Käserei | `dairy` | `dairy.webp` 480×391 | `night/dairy.webp` | Maske abgenommen | – |
| Markthalle | `markethall` | `markethall.webp` 480×429 | `night/markethall.webp` | Maske abgenommen | – |
| Zunfthaus | `guildhall` | `guildhall.webp` 339×480 | `night/guildhall.webp` | Maske abgenommen | – |
| Bibliothek | `library` | `library.webp` 429×480 | `night/library.webp` | Maske abgenommen | – |
| Heiler(in) | `infirmary` | `infirmary.webp` 442×480 | `night/infirmary.webp` | Maske abgenommen | – |
| Holzfällerlager | `woodcamp` | `woodcamp.webp` 480×427 | `night/woodcamp.webp` | Maske abgenommen | – |
| Gemeindebackhaus | `backhaus` | `backhaus.webp` 480×389 | `night/backhaus.webp` | Maske abgenommen | – |
| Gesellenherberge | `herberge` | `herberge.webp` 470×480 | `night/herberge.webp` | Maske abgenommen | – |
| Badestube | `badestube` | `badestube.webp` 480×376 | `night/badestube.webp` | Maske abgenommen | – |
| Beginenhof | `beginenhof` | `beginenhof.webp` 480×374 | `night/beginenhof.webp` | Maske abgenommen | – |
| Feuerordnung | `firerack` | `fire-rack.webp` 390×480 | – | bewusst unbeleuchtet | – |
| Löschgerätehaus | `firehouse` | `firehouse.webp` 446×480 | `night/firehouse.webp` | bewusst unbeleuchtet | – |
| Schule | `school` | `school.webp` 474×480 | `night/school.webp` | Maske abgenommen | – |
| Bürgerwache | `guardhouse` | `guardhouse.webp` 429×480 | `night/guardhouse.webp` | Maske abgenommen | – |
| Großspeicher | `bigstore` | `bigstore.webp` 459×480 | `night/bigstore.webp` | Maske abgenommen | – |
| Steinmetzhütte | `stonemason` | `stonemason.webp` 480×456 | `night/stonemason.webp` | Maske abgenommen | – |
| Fischhalle & Räucherei | `smokehouse` | `smokehouse.webp` 480×418 | `night/smokehouse.webp` | Maske abgenommen | – |
| Windmühlenreihe | `millrow` | `millrow.webp` 480×377 | `night/millrow.webp` | Maske abgenommen | – |
| Hammerwerk | `hammerworks` | `hammerworks.webp` 414×480 | `night/hammerworks.webp` | Maske abgenommen | – |
| Salzkontor | `saltquay` | `saltquay.webp` 472×480 | `night/saltquay.webp` | Maske abgenommen | – |
| Steingrube | `quarry` | `quarry.webp` 480×397 | – | bewusst unbeleuchtet | endgültiges Tagesbild (Findlingsfeld), von Stephan am 01.12.2026 freigegeben; eine Sichtprüfung im Spiel ist im Repository nicht dokumentiert (`docs/steingrube-grafik-einbindung.md`) |
| Stadtturm | `belfry` | `belfry.webp` 195×480 | `night/belfry.webp` | Maske abgenommen | – |
| Tanzhaus | `theater` | `theater.webp` 466×480 | `night/theater.webp` | Maske abgenommen | – |
| Dom | `factory` | `cathedral.webp` 480×474 | `night/cathedral.webp` | Maske abgenommen | – |
| Universität | `university` | `university.webp` 480×454 | `night/university.webp` | Maske abgenommen | – |
| Schütting (Börse) | `exchange` | `exchange.webp` 472×480 | `night/exchange.webp` | Maske abgenommen | – |
| Klostergarten (Orangerie) | `orangery` | `orangery.webp` 480×468 | `night/orangery.webp` | Maske abgenommen | – |
| Artushof (Oper) | `opera` | `opera.webp` 463×480 | `night/opera.webp` | Maske abgenommen | – |
| Erntedankhalle | `harvesthall` | `harvesthall.webp` 480×419 | `night/harvesthall.webp` | Maske abgenommen | – |
| Zunftturm | `guildtower` | `guildtower.webp` 293×480 | `night/guildtower.webp` | Maske abgenommen | – |
| Leuchtturm | `lighthouse` | `lighthouse.webp` 352×480 | `night/lighthouse.webp` | Maske abgenommen | – |

Ergebnis: **keine fehlende Grafik, keine falsche Zuordnung, keine verwaiste Nachtmaske.** Der Dom nutzt das
Kartenobjekt `factory` mit der Datei `cathedral.webp` – ein historischer Schlüsselname, kein Fehler. Löschgerätehaus,
Feuerordnung und Steingrube sind im Lock bewusst unbeleuchtet (offene Schuppen bzw. Grube ohne Fenster).

## Weitere Bauten

| Bau | Grafik | Befund |
|---|---|---|
| Marktbrunnen Stufe 1–3 | `marktbrunnen-1/2/3.webp` (396×480), in `render.ts` eingebunden | vorhanden; keine Nachtmaske im Lock (Brunnen ohne Fenster) |
| Ausbaustufen (Backhaus, Herberge, Kornspeicher 2/3) | keine eigene Grafik | Fehlstelle nur, falls Ausbaustufen sichtbar sein sollen – bisher nicht verlangt |
| Monument-Bauabschnitte | Gerüst und Teilansicht aus dem Tagesbild | vorhanden |

## Gemeindebauten und Steingrube: Stand 09.12.2026

Die früheren Fehlstellen F1–F6 dieses Inventars sind als Dateien, Registereinträge und Kartenobjekte geschlossen.
Geprüft am Repository (`main` `18b135dc`): Dateien und Maße, `building-sprites.ts`, `night-masks.lock.json`,
`civic-site.ts`, `world.ts`, `render.ts`. **Nicht geprüft:** das laufende Spiel und die Produktion.

| Nr. | Objekt | Tagesbild | Nachtmaske | Register | Auf der Karte |
|---|---|---|---|---|---|
| F1 | Krankensaal (Spital 1) | `spital1.webp` 480×265 | `night/spital1.webp` | `civicPaintings.spital1`, Breite 26, Basis 4 | Kartenart `spital1` auf der gewählten Kachel der Spital-Kette |
| F2 | Kapelle (Spital 2) | `spital2.webp` 480×277 | `night/spital2.webp` | `civicPaintings.spital2`, 26 / 4 | dieselbe Kachel, Stufe 2 |
| F3 | Wirtschaftshof (Spital 3) | `spital3.webp` 480×277 | `night/spital3.webp` (Inhalt wie Stufe 2, der Hof ist unbeleuchtet) | `civicPaintings.spital3`, 26 / 4 | dieselbe Kachel, Stufe 3 |
| F4 | Waagehaus (Waage 1) | `waage1.webp` 480×361 | `night/waage1.webp` | `civicPaintings.waage1`, Breite 24, Basis 4 | Kartenart `waage1` auf der gewählten Kachel der Waage-Kette |
| F5 | Tretradkran (Waage 2) | `waage2.webp` 480×361 | `night/waage2.webp` (Inhalt wie Stufe 1, der Kran ist unbeleuchtet) | `civicPaintings.waage2`, 24 / 4 | dieselbe Kachel, Stufe 2 |
| F6 | Steingrube | `quarry.webp` 480×397 | keine, bewusst unbeleuchtet | `quarry`, Breite 24, Basis 4 | Kartenart `quarry`; der Spieler wählt den Platz in der Bauvorschau. Käufe aus der Zeit vor der Platzwahl ohne gespeicherte Position setzt `world.ts` selbst an den Dorfrand (`oldQuarrySpot`) |

Alle Dateien liegen unter `src/assets/sprites/cohesive/` bzw. `…/night/`. `night-masks.lock.json` führt mit diesen fünf
Masken jetzt 121 Einträge (107 abgenommen, 14 bewusst unbeleuchtet); die Zahlen 116 und 102 in der Einleitung sind
der Stand vom 30.11.2026.

**Platzierung und Baustelle (Code):** Jede Kette (Spital, Waage) steht auf einer gespeicherten 1×1-Kachel, die der
Spieler beim Öffnen der ersten Stufe wählt; eine Kette, die vor Einführung der Platzwahl geöffnet wurde, wählt sie
nachträglich (`src/game/civic-site.ts`, `docs/g0-platzierung.md`). `structureAt` zeigt
die Stufe, die steht oder entsteht (`world.ts` `civicView`). Eigene Baustellenbilder gibt es nicht: Das fertige Bild
wird von unten freigelegt, eine spätere Stufe über der stehenden (`render.ts`).

**Aktivierung (Code):** Gemeindebauten und Steingrube gelten laut `src/game/economy-since.ts` seit dem 04.12.2026,
00:00 UTC, auf allen öffentlichen Karten, auf `lab` schon früher. Die Angabe „nur Lab“ der früheren Fassung ist damit
überholt. Was davon in Produktion eingespielt und veröffentlicht ist, ist hier nicht geprüft; den dokumentierten Stand
nennen `AGENTS.md`, `docs/p6-aktivierung.md` und `docs/g0-platzierung.md`.

**Abnahme, soweit im Repository dokumentiert:**

| Gegenstand | Stand | Fundstelle |
|---|---|---|
| Tagesbilder und Nachtmasken Spital 1–3 | von Stephan am 01.12.2026 freigegeben; Sichtprüfung der Nachtmasken durch Lovable am 30.11.2026 ohne Befund (laut Mitteilung von Stephan) | `night-masks.lock.json`, `docs/spital-grafiken-einbindung.md` |
| Tagesbilder und Nachtmasken Waage 1–2 | von Stephan am 01.12.2026 freigegeben, einschließlich dreier Ausnahmen; Sichtprüfung der Nachtmaske durch Lovable laut Mitteilung von Stephan abgeschlossen, der Prüfbericht lag beim Eintrag nicht vor | `night-masks.lock.json`, `docs/waage-grafiken-einbindung.md`, Abschnitt 8 |
| Tagesbild Steingrube | von Stephan am 01.12.2026 freigegeben | `night-masks.lock.json`, `docs/steingrube-grafik-einbindung.md` |
| Darstellung im Spiel auf der Karte (Größe neben Nachbarbauten, Verankerung, Freilegen der Baustelle, Zoomstufen) | **im Repository nicht als erfolgt dokumentiert** – weder für Spital und Waage noch für die Steingrube | `docs/g0-platzierung.md` („nicht visuell geprüft“), Lock-Vermerk der Steingrube |

Offen ist damit nur noch, eine Sichtprüfung im Spiel festzuhalten, falls sie stattgefunden hat oder noch stattfindet.

## Frühere Fassung der Fehlstellen (30.11./01.12.2026) – überholt

| Nr. | Objekt | Was fehlt | Betrifft |
|---|---|---|---|
| F1 | **Krankensaal (Spital 1)** | Kartenplatz und Baustellenzustand. Tagesbild und Nachtmaske liegen seit 01.12.2026 vor (`spital1.webp`, registriert, nicht platziert) | nur Lab (Gemeindebauten öffentlich nicht aktiv) |
| F2 | **Kapelle (Spital 2)** | wie F1; Tagesbild und Nachtmaske liegen vor (`spital2.webp`) | nur Lab |
| F3 | **Wirtschaftshof (Spital 3)** | wie F1; Tagesbild und Nachtmaske liegen vor (`spital3.webp`) | nur Lab |
| F4 | **Waagehaus (Waage 1)** | wie F1; Tagesbild und Nachtmaske liegen seit 01.12.2026 vor und sind von Stephan freigegeben (`waage1.webp`, registriert, nicht platziert; `docs/waage-grafiken-einbindung.md`, Abschnitt 8) | nur Lab |
| F5 | **Tretradkran (Waage 2)** | wie F1; Tagesbild und Nachtmaske liegen vor und sind von Stephan freigegeben (`waage2.webp`) | nur Lab |
| F6 | **Steingrube** | Tagesbild erledigt: Findlingsfeld, von Stephan am 01.12.2026 freigegeben, in `main` seit PR #93. Offen: Sichtprüfung im Spiel und im Figuren-Labor (`docs/steingrube-grafik-einbindung.md`) | nur Lab |

**Stand 01.12.2026:** Die drei Spitalstufen sind als freigegebene Bilder mit Nachtmasken im Repository und in
`building-sprites.ts` (`civicPaintings`) registriert, aber noch kein Kartenobjekt – Bericht und Inventar:
`docs/spital-grafiken-einbindung.md`. Dasselbe gilt seit 01.12.2026 für die zwei Waagestufen
(`docs/waage-grafiken-einbindung.md`; die Beschreibung der Waage weiter unten ist durch die gewählten Bilder überholt).
Die Steingrube (F6) ist seit PR #93 mit dem endgültigen Bild eingebunden (`docs/steingrube-grafik-einbindung.md`); ihre
Beschreibung weiter unten ist überholt.

Stand bei Erstellung dieses Inventars (30.11.2026): F1–F5 lassen sich nicht aus vorhandenen Dateien beheben: Im
Repository liegt kein Bild für Spital oder Waage, und `building-sprites.ts` hat keinen Eintrag. Eine Zuordnung zu fremden Bildern (Heiler, Lagerhaus, Kapelle) wäre eine
falsche Zuordnung und wurde nicht vorgenommen. Zusätzlich fehlt die Platzierung (Entscheidung G0: Spieler wählt eine
1×1-Kachel) – das ist ein eigenes technisches Paket.

## Asset-Spezifikation für F1–F6 (nach den Konventionen der vorhandenen Bilder) – überholt

> **Überholt (09.12.2026).** Ab hier steht der Planungsstand vom 30.11.2026 – Spezifikation, Bildauftrag und
> Folgepaket. Alle sechs Bilder sind seither gemalt und eingebunden; die tatsächlichen Maße und Einträge stehen im
> Abschnitt „Gemeindebauten und Steingrube: Stand 09.12.2026“, die gewählten Motive in den drei Einbindungsberichten.
> Die Angaben unten sind keine Vorgabe mehr und nur zur Nachvollziehbarkeit stehen geblieben.

Gemeinsam für alle sechs:
- **Format:** WebP mit Transparenz, 2:1-isometrische Ansicht wie die übrigen `cohesive`-Bilder, Licht von links oben,
  Tür zur Straße; längere Kante 480 px (Vorbilder: `infirmary.webp` 442×480, `granary.webp` 408×480).
- **Stil:** Norddeutschland um 1500, Backstein und Fachwerk, gedeckte Farben wie Heiler, Kornspeicher und Schütting.
- **Ablage:** `src/assets/sprites/cohesive/<name>.webp`; Nachtmaske `src/assets/sprites/cohesive/night/<name>.webp`
  mit exakt denselben Maßen und demselben Bodenanker, reine Lichtebene (nur Fenster- und Laternenlicht auf Transparenz).
- **Eintrag:** `building-sprites.ts` `{ url, night, crop: [0, 0, Breite, Höhe], width: Kartenbreite, base: 4 }`;
  danach `night-masks.lock.json` über `scripts/night-masks-approve.ts` mit Sichtvermerk.
- **Footprint:** 1×1-Kachel (G0); Kartenbreite 22–26 wie Heiler und Kornspeicher.

| Datei (Vorschlag nach Konvention) | Motiv | Abgrenzung | Nachtlicht |
|---|---|---|---|
| `spital1.webp` | Krankensaal: langer Backsteinsaal mit hohen Spitzbogenfenstern, Dachreiter | nicht mit Heiler (`infirmary`) oder Kräuterhütte verwechselbar | wenige warme Saalfenster |
| `spital2.webp` | derselbe Saal mit angebauter Spitalkapelle (kleiner Chor, Glockentürmchen) | klar Teil des Spitals, nicht die freistehende Kapelle (`chapel`) | Saalfenster und ein Chorfenster |
| `spital3.webp` | Saal, Kapelle und Wirtschaftshof mit Holzstapel und Steinlager | Holz- und Steinbezug sichtbar | wie Stufe 2, Hof dunkel |
| `waage1.webp` | Waagehaus: Giebelhaus mit offener Halle und großer Balkenwaage | öffentliche Stadtwaage, kein Lagerhaus | zwei Fenster, Laterne am Tor |
| `waage2.webp` | Waagehaus mit hölzernem Tretradkran an der Seite | ohne Wasser und Kai (steht auch im Binnenland); anders als der Kran am Salzkontor | wie Stufe 1 |
| `quarry.webp` (Ersatz) | Steingrube: ~~gestufte Abbruchwand, Hebebaum, Karren, behauene Blöcke~~ – **erledigt 01.12.2026** als Findlingsfeld ohne Wand und Kran (`docs/steingrube-grafik-einbindung.md`) | ein einheitlich gemaltes Bild statt Collage; Maße 480×397 beibehalten | keines (bewusst unbeleuchtet) |

Je Objekt zusätzlich ein **Baustellenzustand** (Gerüst am Bau bzw. am Anbau); das vorhandene Gerüst-Requisit ist auf
Eignung zu prüfen. Jede Grafik braucht Stephans optische Freigabe im Spiel (Tag, Nacht, Baustelle, mehrere Zoomstufen).

## Stand der Umsetzung (30.11.2026) und Auftrag zur Bilderzeugung – überholt

> **Überholt (09.12.2026).** Die sechs Bilder sind seither erzeugt und eingebunden; siehe „Gemeindebauten und
> Steingrube: Stand 09.12.2026“. Der Text unten ist der Planungsstand vom 30.11.2026.

**Die sechs Bilder sind nicht erzeugt.** Grund, exakt: Die Gebäudebilder des Spiels sind gemalte Rastergrafiken aus
einem Bildgenerator mit Nachbearbeitung. In Claudes Arbeitsumgebung gibt es kein Werkzeug zur Bilderzeugung; mit Code
gezeichnete Flächen wären Platzhalter in fremdem Stil und nach den Projektregeln nicht zulässig („no flat vector
figures next to painted art“). Vorhandene Bilder anderer Gebäude wurden nicht umgewidmet.

Was ohne neue Malerei bereits vorhanden ist bzw. automatisch entsteht:
- **Baustellenzustände:** Der Renderer zeichnet jede Baustelle aus dem Tagesbild selbst (abgestecktes Grundstück →
  aufsteigende Mauern im Holzgerüst → fertig; `render.ts`, Baustellenfunktion mit Gerüst-Requisit). Eigene Baustellenbilder
  sind nicht nötig, sobald das Tagesbild registriert ist.
- **Nachtmasken:** `scripts/derive-night-mask.py TAG.webp NACHT.webp` leitet die Lichtebene aus den Fensterscheiben des
  Tagesbilds ab (gleiche Maße); danach Sichtvermerk mit `scripts/night-masks-approve.ts`.

### Auftrag an Lovable: sechs Tagesbilder erzeugen (Bildgenerator)

Je Bild: ein einzelnes Gebäude, freigestellt auf transparentem Grund, 2:1-isometrische Schrägansicht von vorn links,
Licht von links oben, gemalter Stil wie die Vorlagen, Norddeutschland um 1500 (Backsteingotik, Fachwerk), keine
Figuren, kein Text, kein Bodenstück über den Sockel hinaus. Als Stilvorlagen mitgeben:
`src/assets/sprites/cohesive/infirmary.webp`, `granary.webp`, `exchange.webp`, `chapel.webp`. Ergebnis auf 480 px
längste Kante bringen, freistellen und als WebP ablegen.

| Datei | Bildbeschreibung |
|---|---|
| `src/assets/sprites/cohesive/spital1.webp` | Mittelalterlicher Krankensaal: langgestreckter Backsteinbau mit steilem Ziegeldach, Reihe hoher Spitzbogenfenster, kleiner Dachreiter, schlichtes Portal an der Giebelseite |
| `src/assets/sprites/cohesive/spital2.webp` | Derselbe Krankensaal, an der Stirnseite eine kleine Spitalkapelle mit polygonalem Chor, Maßwerkfenster und Glockentürmchen |
| `src/assets/sprites/cohesive/spital3.webp` | Krankensaal mit Kapelle wie zuvor, seitlich ein ummauerter Wirtschaftshof mit offenem Schuppen, gestapeltem Brennholz und behauenen Steinquadern |
| `src/assets/sprites/cohesive/waage1.webp` | Stadtwaage: Giebelhaus aus Backstein mit offener Erdgeschosshalle auf Bögen, darin eine große hölzerne Balkenwaage mit Schalen, Gewichte am Boden, Wappentafel am Giebel |
| `src/assets/sprites/cohesive/waage2.webp` | Dieselbe Stadtwaage, an der Seite ein hölzerner Tretradkran mit Ausleger und Seil auf festem Boden (kein Wasser, kein Kai), daneben Fässer und Ballen |
| `src/assets/sprites/cohesive/quarry.webp` (ersetzt die Collage, Maße 480×397 beibehalten) | **Erledigt 01.12.2026** (Findlingsfeld, von Stephan freigegeben; `docs/steingrube-grafik-einbindung.md`). Ursprüngliche Beschreibung, überholt: gestufte Abbruchwand aus hellem Bruchstein in einer flachen Mulde, hölzerner Hebebaum, zweirädriger Karren, Stapel behauener Blöcke, Leiter |

Danach je Bild (außer Steingrube, bewusst unbeleuchtet): Nachtmaske mit `derive-night-mask.py` nach
`src/assets/sprites/cohesive/night/<gleicher Name>.webp`; Sichtprüfung Tag, Maske, Überlagerung.

### Folgepaket „Gemeindebau-Grafiken und Platzierung“ (nicht Teil von PR #87)

Bewusst **nicht** in PR #87: die sechs Bilder, Platzhaltergrafiken jeder Art und eine vorweggenommene
G0-Implementierung. Offen und Voraussetzung für das Folgepaket:
- die sechs Tagesbilder (Auftrag oben),
- die **noch nicht freigegebene Platzierungsentscheidung** (G0),
- danach erst **P6** – die öffentliche Aktivierung von Gemeindebauten und Stiftungen. P6 ist **offen** und mit
  diesem PR weder begonnen noch abgeschlossen.

Schritte des Folgepakets, sobald Bilder und Entscheidung vorliegen:

1. **Registrierung:** Einträge in `building-sprites.ts` (`url`, `night`, `crop` = Bildmaße, `width` 22–26, `base` 4),
   Kartenobjekte für Spital und Waage in `world.ts`, Lock-Einträge.
2. **Platzierung nach G0:** Der Spieler wählt beim Öffnen der Baustelle eine 1×1-Kachel; ein Standort je Kette (Spital,
   Waage), die Ausbaustufen wechseln nur das Bild. Das braucht eine Migration (Kachel an `civic_open`, serverseitiges
   Platzierungszertifikat, Prüfpaket) – bisher im Masterplan ausdrücklich nicht freigegeben.
3. **Steingrube:** nur Dateitausch und neuer Lock-Vermerk.

Die Registrierung wurde nicht vorab eingebaut, weil ein Eintrag ohne Bilddatei den Build bricht und die Platzierung ohne
sichtbares Bild nicht geprüft werden kann.
