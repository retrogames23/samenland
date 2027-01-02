# Grafikprojekt: zentrale Übersicht

Stand: 31.12.2026, `main` bei `0d494ae8`, veröffentlicht. Paket 1 ist gemergt und veröffentlicht (Abschnitt 5.1). Keine Änderung an Grafiken, Spielmechanik oder Datenbank.

- **Bestand je Datei:** [`asset-bestand.tsv`](asset-bestand.tsv) (735 Bilder unter `src/assets`, erzeugt mit `scripts/grafik/bestand.py`)
- **Verwendung je Gebäude:** [`../assets-inventar.md`](../assets-inventar.md)
- **Regeln für neue Bilder:** `src/assets/sprites/AGENTS.md`, `docs/terrain/QUALITAETSREGELN.md`

## 1. Stufen

Jede Arbeit durchläuft die Stufen einzeln, keine wird stillschweigend übersprungen. Ohne Beleg gilt eine Stufe als offen.

recherchiert → geplant → Grafikauftrag vorbereitet → Grafik erstellt → technisch geprüft → integriert → durch ChatGPT reviewed → durch Stephan freigegeben → gemergt → veröffentlicht

Freigegeben heißt immer: freigegeben wofür. Eine freigegebene Korrektur ist noch kein freigegebener PR.

## 2. Laufende Arbeiten

| Arbeit | Belegter Stand | Nächster Schritt | Bei wem |
|---|---|---|---|
| [PR #288](https://github.com/retrogames23/samenland/pull/288) Paket 1: Bildaufbau und Ladelast | gemergt am 30.12.2026 (`6d7cc1aa`), CI grün, Merge durch Stephan freigegeben; Review durch ChatGPT nicht erfolgt; veröffentlicht am 31.12.2026 (Stand `62d9f005`, Angabe Lovable); nicht am Gerät geprüft | Prüfung am Telefon, Entscheidung zur Veröffentlichung | Stephan |
| Paket 2: [Stil- und Perspektivvorlage](STILVORLAGE.md) | durch Stephan am 30.12.2026 freigegeben (S1 bis S6); gemergt 31.12.2026 mit [PR 292](https://github.com/retrogames23/samenland/pull/292) | – | – |
| Probebild `grain-handwerker`: [Auftrag 01](auftraege/01-grain-handwerker.md) | Grafikauftrag durch Stephan freigegeben, als plausible Rekonstruktion (Quellengrad keiner, Recherche offen); erste Runde erstellt und technisch geprüft: Perspektive erfüllt, Licht, Farbe, Konturen und Türhöhe nicht; zweite Runde (01b) erstellt und technisch geprüft: Farbe besser, Licht, Konturen und Türhöhe weiter nicht erfüllt; dritte Runde ([01c](auftraege/01c-grain-handwerker-neubild.md)) erstellt und technisch geprüft: 3a durch Stephan ausgewählt, Lichtgrenze auf 1,4 gesetzt; 3a auf dem Arbeitszweig integriert, Größe und Nachtlicht durch Stephan abgenommen; durch ChatGPT reviewed ([PR 292](https://github.com/retrogames23/samenland/pull/292)), Befunde eingearbeitet; gemergt 31.12.2026 (`5ad06f71`), veröffentlicht am 31.12.2026 (Stand `62d9f005`, Angabe Lovable) | Entscheidung über Veröffentlichung, Ansicht auf Telefon und Tablet | Stephan / Claude Chat |
| `grain-handwerker-2` und `-3`: [Auftrag 02](auftraege/02-grain-handwerker-2-und-3.md) | Grafikauftrag vorbereitet und am 31.12.2026 durch Stephan freigegeben, als plausible Rekonstruktion (Quellengrad keiner, Recherche offen); je zwei Fassungen erstellt und technisch geprüft: Perspektive, Licht und Farbe erfüllt, Tor und Tür niedriger als die Schablone; 2a und traufe-a durch Stephan ausgewählt und integriert, Größe und Nachtlicht durch Stephan abgenommen; Review durch ChatGPT nicht erfolgt (Verzicht durch Stephan); gemergt 31.12.2026 mit [PR 294](https://github.com/retrogames23/samenland/pull/294) (`ec7bcff7`), veröffentlicht am 31.12.2026 (Stand `62d9f005`, Angabe Lovable) | Entscheidung über Veröffentlichung, Ansicht auf Telefon und Tablet | Stephan |
| Handwerkerhäuser der Hügel, `workshop-handwerker` bis `-3`: [Auftrag 03](auftraege/03-workshop-handwerker.md) | Grafikauftrag vorbereitet und am 31.12.2026 durch Stephan freigegeben, mit Schieferdach und Schmiede ohne Schornstein; je zwei Fassungen erstellt und technisch geprüft; 1a, 2b und 3b durch Stephan ausgewählt und integriert, Größe und Nachtlicht durch Stephan freigegeben, mit PR 297 am 31.12.2026 gemergt (Review durch ChatGPT auf Entscheidung von Stephan entfallen), veröffentlicht am 31.12.2026 (Stand `62d9f005`, Angabe Lovable); Recherche begonnen: Schiefer Quellengrad C (städtisch, nur Suchauszug), übriges ohne Quelle | Blick auf einem echten Telefon und Tablet | Stephan |
| Handwerkerhäuser der Küste, `gateway-handwerker` bis `-3`: [Auftrag 04](auftraege/04-gateway-handwerker.md) | Grafikauftrag vorbereitet und am 31.12.2026 durch Stephan freigegeben, mit Backsteinwänden unter Reet, Haus 2 ganz aus Backstein; je zwei Fassungen erstellt und technisch geprüft; 1a, 2b und 3a durch Stephan ausgewählt, integriert, abgenommen und am 31.12.2026 gemergt (PR 300, `91b46b65`, ohne ChatGPT-Review nach Entscheidung Stephan), veröffentlicht am 31.12.2026 (Stand `62d9f005`, Angabe Lovable); Recherche begonnen: Backstein im Fachwerk Quellengrad C (städtisch, nur Suchauszug), übriges ohne Quelle | Blick auf einem echten Telefon und Tablet | Stephan |
| Häuschen der Küste, `gateway-cottage` und `-2`: [Auftrag 05](auftraege/05-gateway-cottage.md) | Grafikauftrag vorbereitet und am 31.12.2026 durch Stephan freigegeben, mit zwei Flächenschablonen und erstmals einer Materialtafel; Recherche ohne Beleg für 1500; je zwei Fassungen erstellt und technisch geprüft; 1a und 2b integriert, Größe und Nachtlicht am 31.12.2026 durch Stephan abgenommen, gemergt (PR 303, ohne ChatGPT-Review auf Entscheidung von Stephan), am 31.12.2026 veröffentlicht (`fcb7998e`, laut Lovable) | – | – |
| Bauernhaus der Küste mit Walm, `gateway-farmhouse`: [Auftrag 06](auftraege/06-gateway-farmhouse.md) | Grafik erstellt (1a, 1b); am 31.12.2026 nachgemessen, alle Werte im Rahmen; 1a von Stephan gewählt und auf dem Arbeitszweig integriert (Breite 23); Größe und Nachtlicht am 31.12.2026 durch Stephan freigegeben; Review durch ChatGPT von Stephan erlassen; gemergt am 31.12.2026 (PR 307, `0d494ae8`); veröffentlicht am 31.12.2026 (Stand `0d494ae8`, Angabe Lovable) | Ansicht am echten Telefon und Tablet | Stephan |
| Bauernhaus der Küste längs, `gateway-farmhouse-3`: [Auftrag 06b](auftraege/06b-gateway-farmhouse-3.md) | Grafik erstellt: 2a bis 2c nicht bestanden (Tor zu niedrig), 2d mit Tor 8,2 Einheiten (Messwert von Claude Chat); 2d von Stephan gewählt; rechte Wand um 16 % aufgehellt, Licht links zu rechts jetzt 1,37 statt 1,53 (höchstens 1,4); auf dem Arbeitszweig integriert (Breite 22,8); Größe und Nachtlicht am 31.12.2026 durch Stephan freigegeben; Review durch ChatGPT von Stephan erlassen; gemergt am 31.12.2026 (PR 307, `0d494ae8`); veröffentlicht am 31.12.2026 (Stand `0d494ae8`, Angabe Lovable) | Ansicht am echten Telefon und Tablet | Stephan |
| Häuschen der Hügel, `workshop-cottage` bis `-3`: [Auftrag 07](auftraege/07-workshop-cottage.md) | Grafikauftrag vorbereitet am 31.12.2026, mit drei Flächenschablonen und je Haus eigener Materialtafel; Recherche ohne Beleg für 1500; am 31.12.2026 durch Stephan mit allen vier Vorschlägen freigegeben; je zwei Fassungen erstellt und technisch geprüft: 1a, 1b, 3a, 3b bestanden, Haus 2 nicht (Tür zu niedrig); 1b und 3a durch Stephan ausgewählt und auf dem Arbeitszweig integriert (Breiten 18,9 und 19,7), im Spiel bei Tag, Schnee und Nacht angesehen, Größe und Nachtlicht am 31.12.2026 durch Stephan abgenommen; [Auftrag 07b](auftraege/07b-workshop-cottage-2.md) für Haus 2: 2d am 31.12.2026 durch Stephan ausgewählt, mit Breite 19 integriert, Größe und Nachtlicht abgenommen; alle drei am 31.12.2026 gemergt (PR 314, `44903429`, ohne ChatGPT-Review auf Entscheidung von Stephan); veröffentlicht, laut Lovable enthalten im Stand `91a23f68` (festgestellt am 1.1.2027) | Ansicht auf echtem Telefon und Tablet | Stephan |
| Bauernhäuser der Hügel, `workshop-farmhouse` bis `-3`: [Auftrag 08](auftraege/08-workshop-farmhouse.md) | Grafikauftrag vorbereitet am 31.12.2026, mit drei Flächenschablonen und den Materialtafeln aus Auftrag 07; Recherche ohne Beleg für 1500; am 31.12.2026 durch Stephan mit allen vier Vorschlägen freigegeben; je zwei Fassungen erstellt und technisch geprüft: 1a und 1b bestanden, 3a und 3b bis auf Platten an First und Graten, Haus 2 nicht (Haustür zu niedrig); [Auftrag 08b](auftraege/08b-workshop-farmhouse-2.md) für Haus 2 am 31.12.2026 durch Stephan freigegeben; 1a, `2c-tuer` (Haustür mit Freigabe von Stephan nachbearbeitet) und 3a durch Stephan ausgewählt und auf dem Arbeitszweig integriert (Breiten 22,8, 22,2, 22,8), im Spiel bei Tag, Schnee und Nacht angesehen; Größe und Nachtlicht am 1.1.2027 durch Stephan abgenommen; gemergt am 1.1.2027 ([PR 317](https://github.com/retrogames23/samenland/pull/317), `08948827`, ohne ChatGPT-Review auf Entscheidung von Stephan); veröffentlicht, am 1.1.2027 geprüft (Stand `08948827`, Angabe Lovable) | Ansicht auf echtem Telefon und Tablet | Stephan |
| Bauernhäuser der Kornkammer, `grain-farmhouse` bis `-3`: [Auftrag 09](auftraege/09-grain-farmhouse.md) | Grafikauftrag vorbereitet am 1.1.2027, mit drei Flächenschablonen und zwei Materialtafeln; Recherche ohne datiertes Bauernhaus um 1500; am 1.1.2027 durch Stephan mit allen vier Vorschlägen freigegeben; je zwei Fassungen erstellt und technisch geprüft: 1a und 3a bestanden, 2b nach Aufhellung der Torwand, 1b, 2a und 3b nicht (Tor zu niedrig); 1a, 2b und 3a durch Stephan ausgewählt und auf dem Arbeitszweig integriert (Breiten 23,6, 22,8 und 23), Größe und Nachtlicht im Spiel durch Stephan abgenommen; mit [PR #321](https://github.com/retrogames23/samenland/pull/321) am 1.1.2027 als `e91f483f` gemergt, ohne Review durch ChatGPT; veröffentlicht am 1.1.2027 (Stand `fdf4fb97`, Angabe Lovable) | Blick auf einem echten Telefon und Tablet | Stephan |
| Häuschen der Kornkammer, `grain-cottage` bis `-3`: [Auftrag 10](auftraege/10-grain-cottage.md) | Grafikauftrag vorbereitet am 1.1.2027, mit drei Flächenschablonen und den Materialtafeln aus Auftrag 09; Recherche ohne Beleg für 1500; am 1.1.2027 durch Stephan mit allen vier Vorschlägen freigegeben; je zwei Fassungen erstellt und technisch geprüft: 2b bestanden, 1b bis auf Bänder an den Luken, 3a bis auf den helleren Walm, 1a, 2a und 3b nicht (Tür zu niedrig); 1b, 2b und 3a durch Stephan ausgewählt und unverändert auf dem Arbeitszweig integriert (Breiten 18,4, 19,3 und 19,3), im Spiel bei Tag, Schnee und Nacht angesehen; Größe und Nachtlicht durch Stephan abgenommen; mit [PR #324](https://github.com/retrogames23/samenland/pull/324) am 1.1.2027 als `813eda4e` gemergt, ohne Review durch ChatGPT; laut Lovable veröffentlicht (Stand `bffc7814`, geprüft am 1.1.2027) | – | – |
| Handwerkerhäuser der Kornkammer, Neufassung, `grain-handwerker` bis `-3`: [Auftrag 11](auftraege/11-grain-handwerker.md) | Grafikauftrag vorbereitet am 1.1.2027, mit drei Flächenschablonen und den Materialtafeln aus Auftrag 09; Recherche ohne Beleg für 1500; am 1.1.2027 durch Stephan mit allen vier Vorschlägen freigegeben; je zwei Fassungen erstellt und technisch geprüft: 2b, 3a und 3b bestanden, 1a und 1b (Tür zu niedrig) und 2a (Eisenbänder) nicht; 2b (Tor dunkel gefüllt) und 3b durch Stephan ausgewählt, 1b mit korrigierter Tür; alle drei auf dem Arbeitszweig integriert (Breiten 21, 20,5 und 20); am 1.1.2027 durch Stephan abgenommen; mit [PR #328](https://github.com/retrogames23/samenland/pull/328) am 1.1.2027 als `6e97dbb1` gemergt, ohne Review durch ChatGPT; veröffentlicht, enthalten im Stand `363670ca` laut Lovable, abgefragt am 1.1.2027 | – | – |
| Handwerkerhäuser der Küste, Neufassung: [Auftrag 12](auftraege/12-gateway-handwerker.md) | Grafikauftrag vorbereitet, drei Flächenschablonen und zwei Materialtafeln; Recherche: Schuten in Küstendörfern für 1508 belegt (Bierhals 1941), Bootsbauer im Dorf erst für das späte 17. Jahrhundert (Bierhals 1941, Auer 2021), beide am Text geprüft; Werkstattgebäude und Backstein ohne Beleg; am 1.1.2027 durch Stephan freigegeben, mit allen vier Vorschlägen; je zwei Fassungen erstellt und technisch geprüft; 1a und 3b nach Korrektur durch Claude Chat sowie 2b integriert, Größe und Nachtlicht durch Stephan abgenommen; [PR #337](https://github.com/retrogames23/samenland/pull/337) am 1.1.2027 als `10ce5870` gemergt, ohne ChatGPT-Review auf Entscheidung von Stephan; veröffentlicht am 1.1.2027 (`10ce5870`, laut Lovable, Beleg in docs/MASTERPLAN_WIRTSCHAFT.md 2.1) | fertig | – |
| Drittes Häuschen und zweites Bauernhaus der Küste: [Auftrag 13](auftraege/13-gateway-cottage-3-farmhouse-2.md) | Grafikauftrag vorbereitet, zwei Flächenschablonen; ein Merkblatt gelesen, es spricht gegen Backstein und geraden Giebel um 1500; durch Stephan freigegeben; je zwei Fassungen erzeugt und technisch geprüft; 1b und 2b gestaucht integriert und durch Stephan abgenommen, ohne ChatGPT-Review; [PR 339](https://github.com/retrogames23/samenland/pull/339) am 1.1.2027 als `781b0f34` gemergt; veröffentlicht mit `134b68f6` (laut Lovable, am 1.1.2027 geprüft) | – | – |
| Stadthäuser, zwei je Ortscharakter: [Auftrag 14](auftraege/14-stadthaus.md) | recherchiert (zwei Fachtexte vollständig gelesen, zwei Geschosse für die Küste belegt); Grafikauftrag vorbereitet, sechs Flächenschablonen, Texte für Runde 1; durch Stephan freigegeben; Runde 1: sechs Bilder der Häuser 1, 3 und 4 erstellt und technisch geprüft; 1b, 3b, 4b, 2a, 5a und 6a integriert (alle außer 4b und 2a leicht nachbearbeitet); beide Runden im Spiel durch Stephan freigegeben, ohne ChatGPT-Review; [PR 341](https://github.com/retrogames23/samenland/pull/341) am 2.1.2027 als `463a5b89` gemergt; nicht veröffentlicht | Veröffentlichung | Stephan |
| Fachwerkhäuser, eines je Ortscharakter: [Auftrag 15](auftraege/15-fachwerkhaus.md) | recherchiert (Braunschweig und Lüneburg aus Übersichtstexten belegt, Hügel nur übertragen); Grafikauftrag vorbereitet, drei Flächenschablonen; durch Stephan mit allen fünf Vorschlägen freigegeben, darunter eine Ausnahme von S3; sechs Bilder erstellt; 1a, 2b und 3a technisch geprüft, unverändert integriert und im Spiel durch Stephan freigegeben, ohne ChatGPT-Review; [PR 344](https://github.com/retrogames23/samenland/pull/344) am 2.1.2027 als `af6c21ed` gemergt; nicht veröffentlicht | Veröffentlichung | Stephan |
| Schnee nur auf Dachflächen (`src/game/roof-areas.ts`) | durch Stephan am 31.12.2026 beauftragt; Dachflächen für 120 Bilder von Hand festgelegt und einzeln eingeschneit angesehen; im Spiel am Testdorf geprüft; keine Grafik geändert; Review durch ChatGPT nicht erfolgt; Merge durch Stephan freigegeben, gemergt 31.12.2026 mit [PR 295](https://github.com/retrogames23/samenland/pull/295) (`e4de54c6`), veröffentlicht am 31.12.2026 (Stand `62d9f005`, Angabe Lovable) | Entscheidung über Veröffentlichung, Ansicht auf Telefon und Tablet | Stephan |
| Schornstein entfernen: `grain-cottage-2`, `grain-cottage-3`, `grain-farmhouse-2` | am 1.1.2027 durch Stephan gestrichen, alle drei Häuser werden ersetzt (Aufträge 09 und 10); die PNG-Dateien werden nicht mehr gebraucht | – | – |
| [PR #102](https://github.com/retrogames23/samenland/pull/102) Prüfhilfe Vollbelegung der Schaukästen | Entwurf, 5 Dateien, 679 Commits hinter `main`, konfliktfrei; kein CI-Lauf auf heutigem Stand | `main` einmergen, prüfen, dass nichts davon im Produktions-Build landet | Claude Code |
| [PR #273](https://github.com/retrogames23/samenland/pull/273) Beginenhof ohne violette Säume | offen, CI grün, Sichtvermerk offen | Review durch ChatGPT | ChatGPT, dann Stephan |
| [PR #182](https://github.com/retrogames23/samenland/pull/182) iPhone-Benchmark | offen | Entscheidung und Messung am Gerät | Stephan |
| 15 Schaukästen | 13 Räume vorhanden (siehe 3.5) | Planfassung bis F8 bereitstellen | Stephan |
| Wasser-Konzepte, Branch `optik/p4b-wasser-konzepte` | Vorarbeit, nicht in `main` | bei Paket 4 sichten | Claude Code |

Der geschlossene [PR #88](https://github.com/retrogames23/samenland/pull/88) (Designrichtlinien Gebäudegrafiken) wurde nicht gemergt.

## 3. Stilistische Befunde

Beurteilt am lokalen Entwicklungsserver mit künstlichen Dörfern ohne gekaufte Gebäude, in vier Jahreszeiten, bei Feuer und Hochwasser. Die Live-Seite und echte Geräte wurden nicht geprüft.

### 3.1 Perspektive

Die Karte ist parallel projiziert, viele Häuser sind mit Fluchtpunkt gemalt. Geschätzt aus Kantensteigungen (`scripts/grafik/fluchtung.py`; `d` = Unterschied der Steigung zwischen unten und oben, 0 = parallel):

- 114 Bilder messbar. 48 haben d ≥ 0,15; ohne Brunnen, Steinbruch, Hafen und Ähnliches, wo die Schätzung nicht trägt, bleiben etwa 40 Gebäude.
- Am stärksten: `workshop-patrician-2` 0,48; `grain-handwerker` 0,44; `workshop-fachwerk` und `seat3` 0,38; `grain-patrician-3` und `gateway-fachwerk` 0,35; `workshop-steinhaus` und `gateway-handwerker-3` 0,32; `badestube` 0,31. Gasthaus (`inn`) 0,23.
- Brauchbare Vorbilder, fast parallel: `church`, `cathedral`, `beginenhof`, `townhall`, `grain-farmhouse-2`, `gateway-farmhouse`, `workshop-hut`, `backhaus`.
- Auch der Kamerawinkel weicht ab: `gateway-steinhaus` und `guildhall` haben Grundkanten mit Steigung über 0,7, `exchange` etwa 0,3, die Karte 0,5. Solche Bilder lassen sich nicht örtlich korrigieren. `grain-cottage` ist parallel, aber zur Karte gedreht (0,28).
- Das Spiel spiegelt 59 % der Häuser zur Straße, ihr gemaltes Licht kommt dann von rechts (Vorlage, S1).

### 3.2 Farbe, Licht, Kanten

- Spital 1–3 und Waage: flaches, grelles Orangerot (Sättigung über 0,7 bei einem Median von 0,56). `workshop-cottage-2` und `workshop-farmhouse-2` fast grau.
- Violette Säume als Rest des Freistellens: 65 von 121 Bildern in `sprites/cohesive` haben über 3 % violette Randpixel, 34 über 10 %. An sechs Bildern mit dem Auge verglichen, die Säume sind sichtbar. Auch die drei freigegebenen Dachkorrekturen sind betroffen (6 bis 10 %).
- Einige Bilder bringen gemalten Boden oder Hof mit, andere enden hart an der Wand.

### 3.3 Felder und Boden

- Harte Rautenkanten zwischen allen Bodenarten, Felder springen im Zickzack auf Strand und Wasser.
- Gleiche Streifen in einer Richtung, alle Gärten mit demselben Kohlraster, Zäune und Hürden im festen Abstand, rechtwinklig gestufte Wege. Feldränder und Vorgewende fehlen.
- `fertile` ist bewusst als geprüfter Bestand behalten, fällt aber als dunkle Fläche auf. Fels wurde nie überarbeitet.

### 3.4 Wasser, Schnee, Feuer, Flut

- **Fluss:** nur kurze helle Sicheln, keine erkennbare Fließrichtung; breite orange Sandstreifen auch im Binnenland; eckige Ufer.
- **Flut:** eine halbdurchsichtige Raute je Kachel mit sichtbaren Kanten, der Fluss selbst bleibt unverändert; Faschinen liegen als Einzelbündel ohne Verbindung.
- **Schnee:** Dächer mit waagerechter Schneekante, weißen Wänden und Sprenkeln – korrigiert mit PR 295 (Abschnitt 2). Offen: verrauschte Nadelbäume; einzeln stehende Holzschuppen ohne Schnee; Boden graugrün, Gärten schneefrei. Die Wundereiche bleibt im Winter sommergrün, weil `WONDER_ART` ohne Jahreszeit gezeichnet wird.
- **Feuer:** Flammen stehen auf oder hinter dem First, das Haus bleibt sonst unversehrt.

### 3.5 Innenräume

- Vorhanden: Bauernhaus, Hütte, Handwerker und Patrizier je drei Ortscharaktere, Stadthaus einmal. Zu 15 fehlen vermutlich zwei Stadthausfassungen (Schluss aus dem Bestand, durch die Planfassung zu bestätigen).
- `craft-room-gateway` ist ein schräger Schnitt auf schwarzem, undurchsichtigem Grund und passt nicht zur Reihe. `patrician-room` ist deutlich greller als seine beiden Geschwister.

## 4. Historische Verdachtsfälle

**Nur Sichtbefund. Quellengrad: keiner. Vor jedem Grafikauftrag zu recherchieren.**

- gemauerte Schornsteine auf ländlichen Reetdachhäusern, auch in den Hügel- und Küstenfassungen
- Blumenkästen und Ziergarten-Eindruck, große verglaste Fenster und Dachgauben auf dem Land
- Backstein in den Wänden der Dorfhäuser an der Küste (Festlegung durch Stephan, 31.12.2026) und hohe gerade Giebel an Bauernhäusern: laut Merkblatt des Museumsdorfs Volksdorf erst ab dem 18. beziehungsweise ab dem 16. und 17. Jahrhundert, siehe [Auftrag 13](auftraege/13-gateway-cottage-3-farmhouse-2.md)
- Giebel von `workshop-patrician` und Varianten wirken jünger als 1500
- `gateway-hut`: weiß getüncht mit blauer Tür
- rot-weiß gestreifte Schranke am Wachhaus, gepflasterter Platz im kleinen Dorf, Messstab des Besuchers

Quellengrade: **A** Fachliteratur der Bezugsregion, vollständig gelesen. **B** Nachbarregion, kein Bestand vor 1550 oder nur teilweise gelesen. **C** späterer Bestand oder von anderem Haustyp übertragen. **Keiner** ohne Beleg.

## 5. Technik und Leistung

| Ladeklasse | Dateien | Übertragung | dekodiert |
|---|---|---|---|
| Kern, vor dem Start geladen | 336 (vor Paket 1: 452) | 16,93 MB (25,65 MB) | 184 MB (327 MB) |
| Schaukästen (`stube/`), seit Paket 1 erst beim Öffnen | 116 | 8,72 MB | 143 MB |
| übrige nachgeladene (Nacht, Wild) | 154 | 1,39 MB | 114 MB |
| Einzelimport (Bodentexturen, Logos) | 19 | 4,17 MB | 42 MB |
| Begegnungsbilder, bei Bedarf | 70 | 10,67 MB | 106 MB |
| nicht ausgeliefert | 40 | 7,85 MB | – |

„Dekodiert“ ist Breite × Höhe × 4 Byte, also eine Obergrenze und kein gemessener Speicherverbrauch.

- `townhouse-room` (1,79 MB) und `craft-room-gateway` (1,28 MB) sind drei- bis achtmal so schwer wie die übrigen Räume.

### 5.1 Paket 1: Bildaufbau und Ladelast

**Bodenaufbau** (`render.ts` `drawGroundChunks`, `ground-underlay.ts`, `ground-chunks.ts`)

- Vorher: einfarbige grüne Raute, eine halbe Kachel zu tief, dadurch blaue Nähte; Aufbau von oben nach unten.
- Jetzt liegt unter jeder Lücke eine weiche Unterlage, ein Bildpunkt je Feld im Mittelton der echten Bodentextur zur Jahreszeit. Wasser, Wald und Wiese liegen sofort richtig.
- Das eine Bodenstück je Bild entsteht zuerst dort, wo gar nichts zu zeigen ist, und von der Bildmitte nach außen. Dieselbe Reihenfolge gilt für die Dorfflächen.
- Unverändert: höchstens ein Backvorgang je Bild, Speicherbudgets, Jahreszeitenwechsel, fertiges Bild.

**Schaukästen** (`assets.ts`, `Stube.tsx`): nicht mehr vorab geladen. Beim Öffnen kommen der Raum und die sichtbaren Personen, danach die übrigen Haltungen dieser Bewohner. Der Raum öffnet sich in einem Stück, nach 6 Sekunden auch unvollständig.

**Messung** (Entwicklungsserver, Chromium ohne Grafikkarte, je ein Lauf, „mittel“ nachher drei Läufe; nicht auf Geräte übertragbar):

| | vorher | nachher |
|---|---|---|
| Bildzeit nach Kamerasprung, Median: nah / mittel / weit | 130 / 127 / 186 ms | 132 / 116 bis 169 / 196 ms |
| Bilder bis zum fertigen Boden: nah / mittel / weit | 7 / 24 / 48 | 7 / 24 / 48 |
| Schaukastenbilder beim Kaltstart | 116 | 0 |
| ein geöffnetes Bauernhaus | – | 27 Bilder, 0,8 MB |

Der Boden wird also nicht schneller fertig, der Weg dahin fällt nur kaum noch auf. Offen: Messung auf Telefon und Tablet; die schweren Räume `townhouse-room` und `craft-room-gateway` neu zu komprimieren ändert freigegebene Bilder und braucht Stephans Freigabe.

## 6. Abhängigkeiten

- **Nachtmasken:** gleiche Maße und Anker wie das Tagbild, gesichert in `night-masks.lock.json`; den Sichtvermerk setzt nur ein Mensch.
- **Anker:** `crop`, `width`, `base` in `building-sprites.ts`, dazu Möbel- und Figurenanker der Schaukästen.
- **Rauch:** `VENTS` in `render.ts` muss geprüft werden, wenn ein Schornstein entfällt.
- **Fingerabdrücke:** Tests zu Spital, Waage und Ladeliste schlagen bei jedem Bildtausch an.
- **Regeln:** Felder und Häuser tragen Haushalte und Steuern. Das Grafikprojekt ändert nur ihre Darstellung.

## 7. Arbeitspakete (Vorschlag; freigegeben sind bisher Paket 1 und die Vorlage zu Paket 2)

| Nr. | Paket | Neue Bilder | Voraussetzung |
|---|---|---|---|
| 1 | Bildaufbau und Ladelast: Nähte, Platzhalter in Geländefarbe, Aufbau von der Mitte; Schaukästen erst bei Bedarf laden | nein | keine |
| 2 | Verbindliche Stil- und Perspektivvorlage, danach Neuzeichnung der auffälligsten Häuser; violette Säume entfernen | ja | Stilentscheidung, Recherche je Haustyp |
| 3 | Felder und Bodenübergänge: wenige Grundtexturen, Varianten, weiche Ränder | ja, wenige | Paket 1 |
| 4 | Fluss, Ufer und Flut als zusammenhängende Fläche | vielleicht | Paket 1 |
| 5 | Schnee und Feuer | ja, wenige | Paket 2 für Dachflächen |

Die Schaukästen folgen, sobald die Planfassung vorliegt.

## 8. Offene Entscheidungen und fehlende Unterlagen

1. Reihenfolge der Pakete 3 bis 5 freigeben.
2. Entfallen am 1.1.2027: violette Säume der beiden Dachkorrekturen, die Häuser werden ersetzt.
3. Fehlend, weder im Repository noch in Google Drive gefunden: Planfassungen bis F8, historische Recherche.

## 9. Änderungsprotokoll

- 2.1.2027: Giebelhaus der Kornkammer (Auftrag 14): 2b ersetzt 2a, im Spiel durch Stephan abgenommen, ohne ChatGPT-Review auf Wunsch von Stephan; nicht gemergt.
- 2.1.2027: Sechs Bilder zu Auftrag 15 geprüft; 1a, 2b und 3a durch Stephan ausgewählt, integriert und im Spiel abgenommen.
- 1.1.2027: Auftrag 15 für drei Fachwerkhäuser vorbereitet und durch Stephan freigegeben. Die heutigen Bilder der Hügel und der Küste zeigen kein Fachwerk.
- 1.1.2027: Auftrag 14, Runde 2 integriert (2a, 5a, 6a, Auswahl und Abnahme durch Stephan); damit sind alle sechs Stadthäuser neu. PR 341 am 2.1.2027 (deutsche Zeit) als `463a5b89` gemergt, nicht veröffentlicht.
- 1.1.2027: Auftrag 14, Runde 1 integriert (1b, 3b, 4b, Auswahl durch Stephan); durch Stephan im Spiel abgenommen; Runde 2 mit Ziegelmuster aus Haus 1 übergeben.
- 1.1.2027: Auftrag 14 für sechs Stadthäuser vorbereitet und durch Stephan freigegeben, Ziegeldächer auch in der Kornkammer; Runde 1 mit drei Häusern.
- 1.1.2027: Auftrag 13 für `gateway-cottage-3` und `gateway-farmhouse-2` vorbereitet und durch Stephan freigegeben, gerader Giebel am Bauernhaus; Bilder 1b und 2b (gestaucht) integriert und durch Stephan abgenommen, PR 339 ohne ChatGPT-Review gemergt (`781b0f34`), veröffentlicht mit `134b68f6` (laut Lovable, am 1.1.2027 geprüft).
- 1.1.2027: Auftrag 12 für die Neufassung der drei Handwerkerhäuser der Küste vorbereitet und durch Stephan freigegeben.
- 1.1.2027: Häuschen der Kornkammer (PR 324) laut Lovable veröffentlicht (Stand `bffc7814`, geprüft am 1.1.2027); die Handwerkerhäuser (PR 328) sind darin noch nicht enthalten.
- 2027-01-01: Auftrag 11, drei neue Handwerkerhäuser der Kornkammer (1b mit korrigierter Tür, 2b, 3b) auf dem Arbeitszweig integriert und technisch geprüft; Größe und Nachtlicht durch Stephan abgenommen; gemergt mit [retrogames23/samenland#328](https://github.com/retrogames23/samenland/pull/328) (`6e97dbb1`).
- 1.1.2027: Auftrag 11 (Neufassung der Handwerkerhäuser der Kornkammer) vorbereitet und durch Stephan freigegeben.
- 1.1.2027: Häuschen der Kornkammer gemergt (PR 324, `813eda4e`); Bauernhäuser der Kornkammer (PR 321) laut Lovable veröffentlicht, Stand `fdf4fb97`.
- 1.1.2027: Häuschen der Kornkammer 1b, 2b und 3a ausgewählt und integriert.
- 1.1.2027: [Auftrag 10](auftraege/10-grain-cottage.md) für die drei Häuschen der Kornkammer vorbereitet und durch Stephan freigegeben; die Dachkorrekturen von `grain-cottage-2` und `-3` gestrichen.
- 1.1.2027: Bauernhäuser der Hügel (PR 317) sind veröffentlicht, Stand `08948827` laut Lovable.
- 1.1.2027: Bauernhäuser der Kornkammer 1a, 2b und 3a ausgewählt und integriert, Torwand von 2b mit Freigabe von Stephan aufgehellt, abgenommen und gemergt ([PR #321](https://github.com/retrogames23/samenland/pull/321), `e91f483f`).
- 1.1.2027: Auftrag 09 (Bauernhäuser der Kornkammer) vorbereitet und durch Stephan freigegeben; Dachkorrektur von `grain-farmhouse-2` gestrichen.
- 1.1.2027: PR 317 mit den drei Bauernhäusern der Hügel gemergt (`08948827`), nicht veröffentlicht.
- 1.1.2027: Langhaus `2c-tuer` ausgewählt und integriert, Haustür mit Freigabe von Stephan nachbearbeitet. Alle drei Bauernhäuser durch Stephan abgenommen.
- 1.1.2027: Häuschen der Hügel (PR 314) sind laut Lovable online, enthalten im veröffentlichten Stand `91a23f68`.
- 31.12.2026: Bauernhäuser der Hügel 1a und 3a ausgewählt und integriert, Auftrag 08b freigegeben.
- 31.12.2026: Auftrag 08: sechs Bilder nachgemessen, Auftrag 08b für das Langhaus vorbereitet.
- 31.12.2026: Auftrag 08 (Bauernhäuser der Hügel) vorbereitet und durch Stephan freigegeben.
- 31.12.2026: PR 314 mit den drei Häuschen der Hügel gemergt (`44903429`), nicht veröffentlicht.
- 31.12.2026: Haus mit Kammer (2d) durch Stephan abgenommen, Pull Request für alle drei Häuschen.
- 31.12.2026: Auftrag 07b: 2c und 2d nachgemessen, 2d als Vorschlag eingesetzt.
- 31.12.2026: Häuschen der Hügel 1b und 3a: Größe und Nachtlicht durch Stephan abgenommen.
- 31.12.2026: Häuschen der Hügel 1b und 3a integriert, Auftrag 07b durch Stephan freigegeben.
- 31.12.2026: Auftrag 07: sechs Bilder geliefert und nachgemessen, Auftrag 07b für Haus 2 vorbereitet.
- 31.12.2026: Auftrag 07 durch Stephan freigegeben (Schiefer auch auf dem Häuschen, Haus 3 mit Lehmfachwerk, kein Schornstein, Garten oder Beiwerk).
- 31.12.2026: Auftrag 07 für die drei Häuschen der Hügel vorbereitet, noch nicht freigegeben.
- 31.12.2026: `main` (`0d494ae8`) nach Freigabe durch Stephan und zwölf bestandenen Prüfungen über Lovable veröffentlicht; damit sind die beiden Bauernhäuser der Küste online.
- 31.12.2026: PR 307 mit zwei Bauernhäusern der Küste gemergt (`0d494ae8`).
- 31.12.2026: Bauernhaus der Küste längs: Größe und Nachtlicht durch Stephan freigegeben, ebenso der Merge von PR 307 ohne Review durch ChatGPT.
- 31.12.2026: Bauernhaus der Küste längs (2d, rechte Wand aufgehellt) integriert.
- 31.12.2026: Bilder zu Auftrag 06b geprüft, 2d empfohlen, Auswahl offen.
- 31.12.2026: Bauernhaus der Küste mit Walm: Größe und Nachtlicht durch Stephan freigegeben.
- 31.12.2026: Bauernhaus der Küste mit Walm (1a) integriert; Auftrag 06b durch Stephan freigegeben.
- 31.12.2026: Bilder zu Auftrag 06 geprüft: 1a empfohlen, Haus 2 nicht bestanden; Auftrag 06b vorbereitet.
- 31.12.2026: Auftrag 06 für zwei Bauernhäuser der Küste vorbereitet und durch Stephan freigegeben.
- 31.12.2026: Häuschen der Küste veröffentlicht, mit der Veröffentlichung von `fcb7998e` aus anderer Arbeit (laut Lovable).
- 31.12.2026: PR 303 (Häuschen der Küste) gemergt.
- 31.12.2026: Häuschen der Küste 1a und 2b auf dem Arbeitszweig integriert und durch Stephan abgenommen.
- 31.12.2026: Auftrag 05 für zwei Häuschen der Küste vorbereitet und durch Stephan freigegeben.
- 31.12.2026: `main` (`62d9f005`) nach Freigabe durch Stephan über Lovable veröffentlicht. Damit sind die PRs 292, 294, 295, 297 und 300 online. Vorher war laut Lovable schon `89b1f1d3` online, also ohne PR 300; die früheren Vermerke „nicht veröffentlicht“ gelten für den Zeitpunkt des Merges.
- 31.12.2026: Alle neun neuen Handwerkerhäuser in nachgestellter Telefon- (iPhone 13) und Tabletgröße (iPad Mini) im Browser angesehen, Tag und Nacht; dazu Pfingstbirken und Feuer in Rechnergröße. Kein Fehler gefunden. Hochwasser nur mit erzwungener Kennung an den Häusern (Wellenlinien), nicht mit echter Wasserfläche gesehen. Nicht geprüft: echte Geräte und Bildrate.
- 31.12.2026: Auftrag 04: Größe und Nachtlicht durch Stephan abgenommen, PR 300 gemergt (`91b46b65`), nicht veröffentlicht.
- 31.12.2026: Auftrag 04: 1a, 2b und 3a durch Stephan ausgewählt und auf dem Arbeitszweig integriert.
- 31.12.2026: Auftrag 04 für die drei Handwerkerhäuser der Küste vorbereitet und durch Stephan freigegeben, drei Flächenschablonen.
- 31.12.2026: PR 297 (Handwerkerhäuser der Hügel) gemergt, `dec02fa0`, nicht veröffentlicht.
- 31.12.2026: Auftrag 03: 1a, 2b und 3b durch Stephan ausgewählt und auf dem Arbeitszweig integriert; Skript zur Maskenabnahme repariert (seit PR 295 unter `bun` nicht lauffähig).
- 31.12.2026: Auftrag 03 für die drei Handwerkerhäuser der Hügel vorbereitet und durch Stephan freigegeben, drei Flächenschablonen.
- 31.12.2026: PR 295 (Schnee nur auf Dachflächen) nach Freigabe durch Stephan ohne Review gemergt (`e4de54c6`), nicht veröffentlicht.
- 31.12.2026: PR 294 nach Freigabe durch Stephan ohne Review gemergt (`ec7bcff7`), nicht veröffentlicht.
- 31.12.2026: Vier Bilder zu Auftrag 02 geprüft, 2a und traufe-a durch Stephan ausgewählt, auf dem Arbeitszweig integriert, Größe und Nachtlicht abgenommen.
- 31.12.2026: Auftrag 02 für die zwei übrigen Handwerkerhäuser der Kornkammer vorbereitet und durch Stephan freigegeben, zwei Flächenschablonen.
- 31.12.2026: PR 292 nach Freigabe durch Stephan gemergt (`5ad06f71`), nicht veröffentlicht.
- 31.12.2026: Review durch ChatGPT: Lichtgrenze in der Perspektivschablone auf 1,4 nachgezogen, Test für die Einzelbreite, Festschmuck, Feuer und Spiegelung im Spiel angesehen.
- 31.12.2026: Größe und Nachtlicht von 3a durch Stephan abgenommen, Pull Request freigegeben.
- 30.12.2026: Beschluss Stephan: Fassung 3a, Lichtgrenze 1,4. 3a auf dem Arbeitszweig integriert.
- 30.12.2026: Runde 3 des Probebilds geprüft; Malweise, Perspektive und Tür erfüllt, Licht nicht. Auswahl offen.
- 30.12.2026: Runde 2 des Probebilds geprüft, nicht übernommen; Auftrag 01c mit Flächenschablone ohne Umrisslinien vorbereitet.
- 30.12.2026: Drei Fassungen des Probebilds geprüft, nicht übernommen; Auftrag 01b für die Malweise vorbereitet.
- 30.12.2026: Stilvorlage durch Stephan freigegeben; Grafikauftrag 01 (Probebild) vorbereitet und durch Stephan freigegeben.
- 30.12.2026: Paket 2 begonnen: Entwurf der Stil- und Perspektivvorlage mit Schablone und Prüfskript.
- 30.12.2026: Paket 1 auf dem Branch umgesetzt, PR #288 geöffnet und nach grüner CI gemergt (`6d7cc1aa`), ohne Review durch ChatGPT.
- 30.12.2026: Bestandsaufnahme angelegt.
