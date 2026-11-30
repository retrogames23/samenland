# Gebäude und Monumente bis zur Hansestadt – Wirkungen (Inventar)

Stand: 30.11.2026, `main` nach PR #85. Quelle ist der Code, nicht die Anzeige. „Server“ heißt: Der vertrauenswürdige
Server rechnet Steuer, Haushalte, Rang und Krankheit mit denselben TypeScript-Regeln wie der Client; Preise, Reihenfolge
und Rang beim Kauf prüft die Datenbank (`purchase_guard`). Die Kopfwerte Nahrung, Gesundheit und Wohlstand im HUD sind
Anzeige; was rechnet, steht in den Spalten „Wirkung“ und „Berechnung“. Preise in Mark.

**Begriffe:** *Versorgungsstufe* = Rangsperre (`careStage`, `world.ts`): je Rang braucht ein Ort mehr Versorgungs- und
Gemeinwesen-Bauten. *Haushaltskapazität* (`households.ts`): Landertrag × (1 + 15 % je Nahrungsbau + 10 % je
Gemeinwesen-Einheit). *Bürgerwerk* (`prosperity.ts`): 20 Werke = voller Bürgeranteil des Wohlstands (30 von 100 Punkten);
Wohlstand hebt den Anteil der Fachleute und Wohlhabenden und damit die Steuer. *Krankheit* (`sickness.ts`): senkt die
Tagessteuer um Risiko × 0,4.

## Alltags- und Versorgungsgebäude

| Gebäude | Preis · ab Rang | Wirkung (wirkt ab Kauf) | Berechnung | Anzeige | Bewertung |
|---|---|---|---|---|---|
| Kräuterhütte `herbs` | 90 · Siedlung | Gemeinwesen (Versorgungsstufe, +10 % Kapazität), Krankheit −0,015, 1 Bürgerwerk | `gemeinwesen.ts`, `sickness.ts`, `prosperity.ts` | HUD Gesundheit +10; Text stimmt | sinnvoll |
| Jägerhütte `hunter` | 100 · Siedlung | Versorgungsbau (Stufe, +15 % Kapazität), 1 Werk | `world.ts` `CARE_FOOD`, `households.ts` | HUD Nahrung +15; Text stimmt | sinnvoll |
| Fischerhütte `fisher` | 140 · Siedlung | Versorgungsbau, +15 % Kapazität, 1 Werk; am Wasser ein Seeweg | wie oben; `seaWays` | HUD Nahrung +8/+20; Text stimmt | sinnvoll |
| Kornspeicher `granary` | 300 · Weiler | Versorgungsbau, +15 % Kapazität, 1 Werk; Vorratskammer +80 | wie oben; `pantry` | Text stimmt | sinnvoll |
| Käserei `dairy` (Charta Bauern) | 350 · Siedlung | Versorgungsbau, +15 % Kapazität, 1 Werk | wie oben | Text stimmt | sinnvoll |
| Markthalle `markethall` (Handel) | 450 · Siedlung | Versorgungsbau, +15 % Kapazität, 2 Werke, Handelsobergrenze +5 % | `world.ts` `tradeCapOf` | Text stimmt | sinnvoll |
| Zunfthaus `guildhall` (Handwerk) | 450 · Siedlung | Versorgungsbau, +15 % Kapazität, 2 Werke | wie oben | Text stimmt | sinnvoll |
| Bibliothek `library` (Gelehrte) | 380 · Siedlung | Gemeinwesen (Stufe, +10 % Kapazität), 2 Werke | `gemeinwesen.ts` | Text stimmt | sinnvoll |
| Heiler(in) `healer` | 550 · Weiler | Gemeinwesen, +10 % Kapazität, Krankheit −0,035, 1 Werk | `sickness.ts` | HUD Gesundheit +20; Text stimmt | sinnvoll, stärkster Gesundheitsbau |
| Holzfällerlager `woodcamp` | 240 · Weiler | gekaufte Bauten 25 % schneller, 1 Werk; im Lab mehr Holz je Tag | `world.ts` Bauzeit, `resources.ts` | Text stimmt | sinnvoll |
| Gemeindebackhaus `backhaus` | 260 · Weiler | 1 Werk; Vorratskammer 10 % weniger Getreide | `prosperity.ts`, `pantry` | Text stimmt | schwach, aber billig |
| Gesellenherberge `herberge` | 420 · Weiler | gekaufte Bauten 15 % schneller, 1 Werk | `world.ts` Bauzeit | Text stimmt | sinnvoll |
| Badestube `badestube` | 700 · Dorf | 1 Werk; im Lab Gemeinwesen ¼ Einheit, Winterzuschlag der Krankheit halbiert | `gemeinwesen.ts`, `sickness.ts` | Text stimmt | sinnvoll (Lab); öffentlich bis zur Gemeinwesen-Umstellung nur das Werk |
| Beginenhof `beginen` | 900 · Dorf | 1 Werk, Krankheit −0,015; im Lab Gemeinwesen ¼ Einheit | wie oben | Text stimmt | wie Badestube |
| Feuerordnung `fireorder` | 400 · Dorf | Brände seltener, kürzer, weniger Dächer | `disasters.ts` | Text stimmt | sinnvoll |
| Löschgerätehaus `firehouse` | 600 · Kleinstadt | viel seltener Brände, kein Haus zerstört, 1 Werk | `disasters.ts` | Text stimmt | sinnvoll |
| Schule `school` | 1.200 · Kleinstadt | 3 Werke (= 4,5 Wohlstandspunkte) | `prosperity.ts` | Text „hebt den Wohlstand spürbar“ | sinnvoll |
| Bürgerwache `guard` | 750 · Handelsstadt | Räuber gefasst, keine Steuerausfälle, 1 Werk | `disasters.ts` `raidLoss` | Text stimmt | sinnvoll |

## Wegbauten (je Ortscharakter eine Familie)

| Gebäude | Preis · ab Rang | Wirkung | Berechnung | Bewertung |
|---|---|---|---|---|
| Großspeicher `bigstore` (Kornkammer) | 380 · Weiler | 1 Werk | `prosperity.ts` | schwach, billig |
| Steinmetzhütte `stonemason` (Werkbank) | 380 · Weiler | 1 Werk | `prosperity.ts` | schwach, billig |
| Fischhalle & Räucherei `smokehouse` (Tor zur Welt) | 380 · Weiler | 1 Werk, Seeweg für den Rang | `seaWays` | sinnvoll |
| Windmühlenreihe `millrow` (Kornkammer) | 700 · Kleinstadt | bisher nur Müller und Aufgabenzähler → **neu ab Stichtag: 1 Werk** (D10b/K1) | `prosperity.ts` `WAY_WORKS` | **Lücke geschlossen** |
| Hammerwerk `hammerworks` (Werkbank) | 700 · Kleinstadt | bisher nur Schmiede und Aufgabenzähler → **neu ab Stichtag: 1 Werk** (D10b/K1) | `prosperity.ts` `WAY_WORKS` | **Lücke geschlossen** |
| Salzkontor `saltquay` (Tor zur Welt) | 700 · Kleinstadt | Seeweg für den Rang | `seaWays` | sinnvoll (Hansestadt braucht zwei Wege) |

## Ausbaustufen (Backhaus, Herberge, Kornspeicher, je zwei Stufen, 400–1.100)

Wirken nur auf Vorratskammer und Wandergesellen (`ausbau.ts`: „never growth, households or taxes“). Das ist eine frühere
ausdrückliche Festlegung (Masterplan 4.1: Ausbau-Wirkungen gestrichen) und wurde **nicht geändert**. Bewertung: geringer
Nutzen, ehrlich beschrieben.

## Monumente (Stufen wirken erst fertig gebaut, sofern nicht anders genannt)

| Monument | Rang · Preis ab Stichtag | Wirkung | Berechnung | Bewertung |
|---|---|---|---|---|
| Stadtturm `belfry` | Kleinstadt · 400/500/600/700 | Brände kürzer und kleiner (Stufen 1–3); vollendet 2 Werke; Stufe 4 Voraussetzung für Zunftrang 3 | `disasters.ts`, `prosperity.ts` | sinnvoll |
| Tanzhaus `theater` | Kleinstadt · 5.000/7.000/9.000 | Freudentage (Hochzeit, Kirchenfest, Sonntag): niemand erkrankt; vollendet 2 Werke | `weddings.ts` `festJoy`, `sickness.ts` | sinnvoll |
| Erntedankhalle `harvest` | Kleinstadt · 4.500/6.000/7.500 | 1: Versorgungsbau; 2: Winterhunger halbiert (Vorratskammer); 3: Winterzuschlag Krankheit halbiert, Hochwasser 60 % | `world.ts`, `sickness.ts`, `disasters.ts` | sinnvoll |
| Zunftturm `guildtower` | Kleinstadt · 4.500/6.000/7.500 | spätere Bauzeiten −5/−10/−15 %; vollendet 2 Werke | `world.ts` Bauzeit | sinnvoll |
| Leuchtturm `lighthouse` | Kleinstadt · 450/6.000/7.500 | 1: Seeweg, Versorgungsbau, Winterfang; 2: Straßen zählen halb so weit; 3: Durchgangshandel +20 %, Obergrenze +0,05 | `seaWays`, `tradeCapOf` | sinnvoll |
| Dom `cathedral` | Handelsstadt · 28.000 … 56.000 | 3: Gemeinwesen; **4 (neu, D15): Krankheit × ⅔ ganzjährig, Kapazität wie ½ Gemeinwesen-Einheit**; 5: Winterzuschlag × ⅔, 2 Werke | `sickness.ts`, `households.ts` | seit D15 sinnvoll |
| Universität `university` | Handelsstadt · 24.500 … 45.500 | 3: Gemeinwesen; **neu (D15): Wohlstand +2 / +2 / +2 für Abschnitt 1, 2, 4**; 4: 2 Werke | `prosperity.ts` | seit D15 sinnvoll |
| Schütting (Börse) `exchange` | Handelsstadt · 24.500 … 45.500 | 2: Durchgangshandel 80 %; 3: Obergrenze +0,05; 4: 85 %, 2 Werke | `world.ts` Handel | sinnvoll |
| Klostergarten (Orangerie) `orangery` | Handelsstadt · 17.500/24.500/31.500 | 2 (ab Zahlung): Kräuterwirkung, **neu (D15) auch neben einer Kräuterhütte**; 3: Krankheit −0,01; **vollendet (neu): Kapazität wie ¼ Nahrungsbau**, 2 Werke | `sickness.ts`, `households.ts` | seit D15 sinnvoll |
| Artushof (Oper) `opera` | Hansestadt | Handel | – | nicht Teil dieses Umbaus |

## Rats- und Gemeindebauten

| Bau | Preis · ab Rang | Wirkung | Berechnung | Bewertung |
|---|---|---|---|---|
| Marktbrunnen 1 Brunnenkump | 4.000 · Handelsstadt | brennende Dächer im Marktkern halbiert | `civic-fountain.ts`, `disasters.ts` | sinnvoll |
| Marktbrunnen 2 Wasserkunst | 8.000 | Brände im Marktkern 25 % kürzer | wie oben | sinnvoll |
| Marktbrunnen 3 Brunnensäule | 12.000 | bisher nur Nachtlicht → **neu ab Stichtag: zählt in der Haushaltskapazität als Versorgungsbau** (D5/K3a) | `households.ts` `FOUNTAIN_FOOD` | **Lücke geschlossen** |
| Spital 1–3, Waage 1–2 (nur Lab) | 10.000–22.000 · Dorf/Kleinstadt | Krankheit × 0,85 / × 0,90, Holz und Stein, Kontor −15 %, Lager +100 | `civic.ts`, `sickness.ts`, `resources.ts` | sinnvoll; öffentlich noch nicht aktiv |
| Steingrube (nur Lab) | 150 | mehr Stein je Tag | `resources.ts` | sinnvoll; öffentlich noch nicht aktiv |

## Was in diesem Abschluss geändert wurde – und worauf es sich stützt

Für beide Punkte gab es **keine Entscheidung**, sondern offene Fragen mit dokumentierten Kandidaten. Die Umsetzung folgt
den Kandidaten wörtlich und erfindet keine eigene Größe. Mit dem Merge dieses PR wird die jeweilige Frage entschieden.

| Frage | Fundstelle (Masterplan v7.1) | Wortlaut des Kandidaten | Umsetzung | Abweichung |
|---|---|---|---|---|
| **D10b** | 4.2 Entscheidungsregister, Zeile D10b; Abschnitt 8 „Offen: D10b mechanischer Gegenwert für Windmühlenreihe, Hammerwerk und Ausbaustufen (K1/K2)“ | Audit: „je Bau bzw. Stufe als Gemeinwerk zählen“ | Windmühlenreihe und Hammerwerk zählen je **ein** Bürgerwerk (`WAY_WORKS`, `prosperity.ts`) – dieselbe Zählung wie Großspeicher, Steinmetzhütte, Räucherei | Die **Ausbaustufen** (K2) sind nicht umgesetzt: Masterplan 4.1 führt „Ausbau-2-Wirkungen“ als gestrichen, `ausbau.ts` schließt Wachstum, Haushalte und Steuer aus. Die Zweitbewertung empfahl, D10b **nicht** einzuführen und nur die Texte zu berichtigen (mit T1 erledigt) – diese Gegenempfehlung ist mit der Umsetzung nicht befolgt. |
| **D5** | 4.2 Entscheidungsregister, Zeile D5; 4.1 Marktbrunnen („Stufe 3 hat derzeit nur das Nachtlicht“, „eigene Versorgungsfunktion in einem späteren Paket“, „Stufen 1 und 2 werden nicht umgedeutet“) | Audit K3a: „zählt als Versorgung für die Haushaltskapazität“; Alternative der Zweitbewertung: Marktkern 6 → 8 Felder | Die fertige Brunnensäule zählt in der Haushaltskapazität als **ein Versorgungsbau** (`FOUNTAIN_FOOD = 1`, `households.ts`): +15 % des Landertrags, rund +7 % Haushalte. Die Größe nennt K3a nicht; laut Simulation (`docs/geldschwemme-d15.md`) ist ein voller Versorgungsbau sehr stark (Hansestadt bis zu 100 Tage früher), ¼ wäre verhältnismäßig – Entscheidung offen. Nicht in der Versorgungsstufe; Stufen 1 und 2 unverändert | Die Alternative „Marktkern 8 Felder“ ist nicht umgesetzt. |

Beide Wirkungen gelten ab dem D15-Stichtag (`monument-price.ts`), nur für fertige bzw. gekaufte Bauten, und sind in
`src/game/monument-d15.test.ts` gezeigt (ein Werk = dieselbe Wirkung wie ein Großspeicher; Brunnen 3 = dieselbe
Kapazität wie ein weiterer Versorgungsbau).

Bewusst **nicht** geändert: abgeschlossene Wirkungen (alle übrigen Zeilen), Ausbaustufen, HUD-Kopfwerte, die Oper.

## Bekannte Grenzen (keine Fehler, aber wissenswert)

- Bürgerwerke sind bei 20 gedeckelt. Eine voll ausgebaute Stadt gewinnt durch weitere „+2 Werke“ nichts mehr; deshalb
  haben Dom, Universität und Klostergarten mit D15 Wirkungen außerhalb dieser Zählung erhalten.
- Vorratskammer-Wirkungen (Backhaus, Kornspeicher, Erntedankhalle 2) verändern weder Wachstum noch Steuer.
- Badestube, Beginenhof, Spital, Waage und Steingrube entfalten ihre volle Wirkung nur im Lab, solange Gemeinwesen,
  Rohstoffe und Gemeindebauten öffentlich nicht aktiviert sind.
