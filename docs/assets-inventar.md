# Grafiken und Nachtmasken der Gebäude bis zur Hansestadt – Inventar und Fehlstellen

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
| Steingrube | `quarry` | `quarry.webp` 480×397 | – | bewusst unbeleuchtet | vorläufiges Tagesbild (Collage) |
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

## Fehlstellen

| Nr. | Objekt | Was fehlt | Betrifft |
|---|---|---|---|
| F1 | **Krankensaal (Spital 1)** | Tagesbild, Baustellenzustand, Nachtmaske, Kartenplatz | nur Lab (Gemeindebauten öffentlich nicht aktiv) |
| F2 | **Kapelle (Spital 2)** | wie F1, als Ausbau am Krankensaal | nur Lab |
| F3 | **Wirtschaftshof (Spital 3)** | wie F1, als Ausbau | nur Lab |
| F4 | **Waagehaus (Waage 1)** | wie F1 | nur Lab |
| F5 | **Tretradkran (Waage 2)** | wie F1, als Ausbau am Waagehaus | nur Lab |
| F6 | **Steingrube** | endgültiges Tagesbild (derzeit vorläufige Collage laut Lock-Vermerk vom 24.11.) | nur Lab |

F1–F5 lassen sich nicht aus vorhandenen Dateien beheben: Im Repository liegt kein Bild für Spital oder Waage, und
`building-sprites.ts` hat keinen Eintrag. Eine Zuordnung zu fremden Bildern (Heiler, Lagerhaus, Kapelle) wäre eine
falsche Zuordnung und wurde nicht vorgenommen. Zusätzlich fehlt die Platzierung (Entscheidung G0: Spieler wählt eine
1×1-Kachel) – das ist ein eigenes technisches Paket.

## Asset-Spezifikation für F1–F6 (nach den Konventionen der vorhandenen Bilder)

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
| `quarry.webp` (Ersatz) | Steingrube: gestufte Abbruchwand, Hebebaum, Karren, behauene Blöcke | ein einheitlich gemaltes Bild statt Collage; Maße 480×397 beibehalten | keines (bewusst unbeleuchtet) |

Je Objekt zusätzlich ein **Baustellenzustand** (Gerüst am Bau bzw. am Anbau); das vorhandene Gerüst-Requisit ist auf
Eignung zu prüfen. Jede Grafik braucht Stephans optische Freigabe im Spiel (Tag, Nacht, Baustelle, mehrere Zoomstufen).
