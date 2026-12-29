# Rittersitz

Stand: 29.12.2026. Gebaut nach Stephans Freigabe vom selben Tag („Rittersitz so bauen“). Nicht gemergt, Migration 0232 nicht eingespielt,
nicht veröffentlicht. Jeder dieser Schritte braucht eine eigene Freigabe.

## Was der Spieler bekommt

- Nach Aufgabe 24 (`story_state.done_at`) steht im Tagebuch der Rittergeschichte „Rittersitz bauen“.
- Er wählt selbst einen Platz von 2 × 2 Kacheln, bestätigt ihn und die Burg steht sofort. Einmal je Dorf, kostenlos.
- Alle Spieler der Karte sehen sie, in jeder Zoomstufe. Antippen oder Überfahren nennt das Dorf.
- Sie bringt keinen Vorteil: weder Wirtschaft noch Wachstum, Rang, Wohlstand oder eine andere Wirkung. Das steht auch so im Spiel.
- Grundsatz „Jede Ausgabe braucht einen Gegenwert“: Eine Burg ohne Spielwirkung darf nichts kosten, also kostet sie nichts.

## Platzregel (`canPlaceSitz` in `src/game/rittersitz.ts`)

Vorschau im Browser und Server benutzen dieselbe Funktion.

- Jede der vier Kacheln höchstens 29 Kacheln Luftlinie vom eigenen Dorfplatz und mindestens 11 von jedem Dorfplatz. Ein Kaufbau ohne
  gewählten Platz sucht sich selbst einen, höchstens 9 Kacheln weit: Er trifft so nie eine Burg, auch nicht bei einem später gegründeten Dorf
  (Mindestabstand 40). Steingrube und Karpfenteich reichen weiter, siehe „Selbst errechnete Standorte“. Bis zur QA galt 30 für die vordere Kachel; die Verkürzung schließt diese Lücke und ist eine technische Festlegung.
- Außerhalb der geplanten Siedlungsfläche jedes Dorfs im Umkreis: weder Dorfkern noch Wahrzeichenplatz, noch ein Dorfweg oder eine Kachel
  daneben, die bis 20 000 Wachstumsstunden (`L1_AGE`) entsteht (`inSettlementPlan` in `world.ts`). Dort liegen alle Bauplätze. Zwischen
  künftigen Wegen bleiben einzelne Lücken frei; auch dort darf die Burg stehen.
- Bebaubarer Boden. Felder, Weiden und Gärten sind erlaubt, sie zählen unter der Burg weiter und werden nur nicht gezeichnet.
- Kein Haus, Sonderbau, Gemeindebau, Karpfenteich, Baum, Naturwunder, keine Handelsstraße und keine andere Burg. Häuser und Straßen dürfen auch nicht auf
  den fünf Kacheln dahinter liegen, die das Bild teils verdeckt.
- Umgekehrt sperrt die Burg ihre vier Kacheln für Kaufbauten, Umsetzen, Gemeindebauten und Pflanzungen.

Gemessen mit erzeugten, sehr dicht stehenden Dörfern (je 45 auf `europe`, `europe-3`, `us-west`, `us-east`, 29.12.2026): im Median 66 bis 85
freie Plätze. Eines der 180 Dörfer (`us-west`) hat keinen einzigen, ein weiteres nur 4. In lockerer Umgebung sind es Hunderte.

## Technik

- **Eigene Bildebene** (`src/game/sitz-ebene.ts`) wie Fürstenhof und Mark. Der Sitz steht nicht in `Seed`, `specialSites` oder `structureAt`.
  Haushalte, Bauplan, Steuer, Versorgung und Rang lesen ihn deshalb nicht. Einzige Ausnahme: Was sich selbst einen Platz sucht, kennt die
  gesperrten Kacheln (`Seed.burgen`). `rittersitz.test.ts` vergleicht diese Ergebnisse mit und
  ohne Burg und führt die abschließende Liste der Dateien, die den Sitz kennen dürfen.
- **Gespeichert** wird nur die vordere Kachel, eine Zeile je Dorf (`ritter_sitze`, Migration 0232).
- **Server** (`src/lib/sitz.server.ts`): Besitz, abgeschlossene Geschichte, Platz auf dem Weltbild des Servers, dann `sitz_bauen`. Eine
  Wiederholung nach verlorener Antwort nennt den stehenden Sitz und baut nie doppelt.
- **Schutz und Buchung in der Datenbank**: eigener Abschnitt unten.
- **Die Migration muss vor der Veröffentlichung laufen.** Der Kartenkanal abonniert `ritter_sitze`. Fehlt die Tabelle in der
  Realtime-Publikation, kann Supabase das ganze Abonnement des Kanals ablehnen, also auch Häuser, Briefe und Straßen der anderen.
- **Bild**: `scripts/rittersitz-bild.py` leitet Tagesbild und Lichtmaske aus der Fürstenburg ab, mit blau-silbernen Fahnen statt der fürstlichen.

## Schutz der Kacheln und Buchung (QA zu PR #278, 29.12.2026)

### Befund

| Punkt               | Stand vor der Nacharbeit                                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Datenbankschutz     | Fehlte. Kauf, Umsetzung und Pflanzung auf einer Burg verhinderte nur der Browser; ein alter oder veränderter Client kam durch. |
| Prüfung und Buchung | Nicht atomar. Zwischen `canPlaceSitz` und `sitz_bauen` konnten Kauf, Straße, Gründung oder Pflanzung den Platz belegen.        |
| Gemeindebau         | Ein Platzzertifikat gilt 15 Minuten; eine in dieser Zeit gebaute Burg hielt die Einlösung nicht auf.                           |
| Dauerhafter Schutz  | Nicht gegeben, siehe „Offene Produktentscheidung“.                                                                             |

### Lösung (in Migration 0232, Schutz 0230 bleibt unverändert)

- `sitz_belegt(realm, x, y)`: dieselben vier Kacheln wie `sitzTiles`. Ein Test vergleicht beide Kachel für Kachel.
- `sitz_guard`: Trigger auf `purchases`, `building_moves`, `plantings` und `civic_sites`, je `INSERT` und `UPDATE`, für jede Rolle. Bei den
  2×2-Bauten zählen auch die drei hinteren Kacheln. Fehlertext `seat reserved`.
- `sitz_bauen` hält die ausschließliche Kartensperre der Gründungen (0205). Käufe, Umsetzungen, Straßen, Gemeindebauten, Begegnungen und
  Gründungen halten dieselbe Sperre schon heute, Pflanzungen durch den neuen Trigger. Unter der Sperre rechnet die Funktion die Unterschrift
  der geprüften Welt nach (`founding_world_sig`). Weicht sie ab oder ist die Prüfung älter als 60 Sekunden, antwortet sie `stale` und bucht
  nichts; der Server liest und prüft neu, höchstens viermal. Pflanzungen, Gemeindebauten, andere Burgen, Mark und Abstände prüft sie selbst.
- Neue Häuser brauchen keine eigene Buchung, sie folgen aus Bauplan und Uhr. Den Bauplan aller Dörfer hält die Platzregel frei.
- Beide Wege verlangen `READ COMMITTED`, sonst könnte eine alte Momentaufnahme die eben gebaute Burg übersehen.
- Die Migration verschiebt oder löscht nichts. Beim Einspielen gibt es noch keine Burg, also auch keinen Konflikt mit dem Bestand.

### Schreibwege mit Koordinaten

| Weg                                        | Schutz                                                                            |
| ------------------------------------------ | --------------------------------------------------------------------------------- |
| `purchases`, `building_moves` (Client)     | `sitz_guard`; `UPDATE` lehnt außerdem 0195 ab                                     |
| `plantings` (Client)                       | `sitz_guard`, auch bei `UPDATE` und `UPSERT`                                      |
| `civic_open`, `civic_place` (Zertifikat)   | Der Server prüft beim Ausstellen, `sitz_guard` beim Einlösen                      |
| Kauf ohne Koordinaten                      | Trifft wegen der 11 Kacheln Abstand nie eine Burg; Steingrube: nächster Abschnitt |
| `ritter_sitze`                             | Keine Rolle darf direkt schreiben, auch `service_role` nicht; nur `sitz_bauen`    |
| `seeds` (Gründung), `first_roads` (Straße) | Unverändert. Folgen für die Burg: offene Produktentscheidung                      |

Alte Clients: Der Server lehnt ab, nichts wird abgebucht. Beim Kauf und Umsetzen zeigen sie ihre allgemeine Fehlermeldung, beim Baumpflanzen
nichts. Neue Clients sagen, dass hier schon etwas steht. Nicht abgedeckt ist, wie bei jedem Trigger, wer als Eigentümer Trigger abschaltet.

## Selbst errechnete Standorte (QA zu PR #278, zweite Runde)

**Fehlerpfad:** Die Datenbank nimmt den Kauf einer Steingrube ohne Kacheln an (0144, wegen der alten Zeilen aus 0143). Der reguläre Client
schickt immer Kacheln, ein veränderter muss es nicht. `sitz_guard` hat dann nichts zu prüfen, denn gespeichert ist kein Standort: Browser und
Server errechnen ihn bei jedem Lesen neu (`oldQuarrySpot` in `world.ts`), in einem Ring außerhalb des Dorfs. Dieser Ring kannte keine Burg.

**Korrektur:** Die Suche lässt die Kacheln aller Burgen im Umkreis aus, eigener wie fremder. `mitBurgen` (`sitz-ebene.ts`) gibt sie betroffenen
Dörfern als `Seed.burgen` mit; Browser und Server (`economy-world.ts`) rufen dieselbe Funktion. Weil der Standort nirgends gespeichert ist,
kann ihn kein alter oder veränderter Client anders festlegen. Der Server liest die Burgen nur, wenn auf der Karte eine Steingrube ohne Platz
steht. Eine neue Migration braucht es nicht.

**Stehende Gruben bewegen sich nicht:** Eine Burg wird nie auf einen errechneten Standort gebaut (`canPlaceSitz` liest dieselbe Liste). Ihre
Kacheln auszulassen, ändert an einem schon gefundenen Platz also nichts, gleich in welcher Reihenfolge gebucht wurde.

| Automatischer Standort                                            | Reicht bis zur Burg? | Schutz                                                         |
| ----------------------------------------------------------------- | -------------------- | -------------------------------------------------------------- |
| Steingrube ohne Platz                                             | ja                   | Suche lässt Burgkacheln aus                                    |
| Karpfenteich einer Fischerhütte ohne Wasser (Nachbarkachel)       | ja                   | Suche lässt Burgkacheln aus; keine Burg auf einem Teich        |
| Alle anderen Kaufbauten ohne Platz oder auf schon belegter Kachel | nein, höchstens 9    | Abstand 11 zu jedem Dorfplatz                                  |
| Häuser, Wege, Straßen, Zwillingsbauten, verdrängte Wahrzeichen    | ja, später           | Kein Kauf, sondern Wachstum: Abschnitt „Schutz auf Lebenszeit“ |

Nachweis: `src/game/burg-standort.test.ts` und der Test „Steingrube ohne Platz“ in `src/lib/sitz.pg.test.ts`.

## Offene Produktentscheidung: Schutz auf Lebenszeit

Die Platzregel kennt nur die Dörfer und Straßen von heute, und sie sieht 20 000 Wachstumsstunden voraus (gut zwei Jahre). Gemessen mit
erzeugten Dörfern (`europe`, `europe-3`, `us-west`, `asia`; je vier Dörfer mit je sechs nahen erlaubten Neugründungen):

- 95 von 96 Neugründungen verplanen mindestens einen Teil der zuvor zulässigen Burgplätze, im Mittel 32 %.
- 43 von 48 Straßen zu einem neuen Nachbarn laufen über mindestens einen zulässigen Burgplatz. Auch Zwillingsbauten an solchen Straßen und
  verdrängte Wahrzeichen (Mühle) suchen sich ihren Platz ohne Kenntnis der Burg.
- 37 % der zulässigen Plätze liegen in Siedlungsfläche, die ein heutiges Dorf erst nach mehr als 20 000 Stunden erreicht
  (gerechnet bis 1 Million Stunden).

Ein Haus unter der Burg zählt vollständig, wird aber nicht gezeichnet. Der Burg selbst passiert nichts.

| Lösung                                            | Wirkung                                                                                                                                                                                                                                          | Nachteil                                                                                                                                                             |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **B: Dörfer bauen um die Burg herum** (empfohlen) | Die vier Kacheln gelten ab dem Bau der Burg als verlorener Bauplatz, wie heute schon ein Kaufbau eines Nachbarn (`planLostOf`, E1). Das Dorf baut den nächsten Platz seiner Bauliste. Neue Straßen, Zwillingsbauten und Wahrzeichen weichen aus. | Ändert Wohnplatz- und Straßenlogik, die nicht freigegeben ist. Braucht einen eigenen PR und den Nachweis, dass heutige Haushalte, Häuser und Straßen gleich bleiben. |
| A: Gründung ablehnen                              | Ein neues Dorf, dessen Plan eine Burg berührt, darf dort nicht gegründet werden.                                                                                                                                                                 | Eine Burg sperrt Bauland für fremde Spieler. Straßen, Zwillingsbauten und Wachstum nach 20 000 Stunden bleiben ungelöst.                                             |
| C: weiter vorausschauen                           | Die Platzregel rechnet 100 000 statt 20 000 Stunden voraus.                                                                                                                                                                                      | Löst nur das eigene Wachstum. Bei 45 dicht stehenden Dörfern je Karte hat das ungünstigste Dorf noch 2 bis 12 statt 4 bis 39 Plätze.                                 |
| D: so lassen                                      | Keine Änderung, die Einschränkung wird bekannt gemacht.                                                                                                                                                                                          | Die Vorgabe „Schutz für die gesamte Lebensdauer“ ist nicht erfüllt.                                                                                                  |

Bis zur Entscheidung ist keine der Lösungen gebaut. Empfehlung: B vor der Veröffentlichung des Rittersitzes umsetzen.

## Reihenfolge der Freigaben

1. 0227/0228 müssen vorher erledigt oder ausdrücklich mit freigegeben sein: Lovable führt immer alle ausstehenden Migrationen aus.
2. Merge nach Mark-Schutz (0230) und Rittergeschichte (0231), `when` im Journal erneuern, volle CI.
3. Migration 0232 im selben Lauf wie 0230/0231 oder danach. Prüfung vorher und nachher: `docs/sql/0232/zustand.sql`.
4. Erst danach veröffentlichen (Grund oben: Realtime). Alte Tabs zeigen Burgen erst nach dem Neuladen.

Rücknahme, solange kein Sitz gebaut ist: `docs/sql/0232/ruecknahme_entwurf.sql` (Entwurf außerhalb des Journals).

## Bekannte Grenzen

**Produktentscheidungen (Stephan)**

- Schutz auf Lebenszeit gegen spätere Dörfer, Straßen und Wachstum nach 20 000 Stunden (Abschnitt oben).
- Die Burg lässt sich nicht versetzen und nicht abreißen. Bisher nur der kleinste Umfang, kein Beschluss; der Spieler wird vor dem Bau gewarnt.
- In sehr dichter Umgebung kann ein Dorf keinen freien Platz finden (1 von 180 erzeugten Dörfern). Was dann gilt, ist nicht entschieden.

**Technische Restmängel**

- Kaufbauten und Umsetzungen prüft die Datenbank weiterhin nicht auf Häuser, Wege oder Wasser, nur auf Mark, Burg und Entfernung. Das bestand
  schon vorher und betrifft die Burg nicht.
- Verschwindet eine Burg mit ihrem Dorf, sind ihre Kacheln wieder frei. Eine ohne Platz gekaufte Steingrube, die ihr ausgewichen war,
  rückt dann auf den Platz, den sie ohne die Burg gehabt hätte. Ihr Standort hat keine Spielwirkung.
- Ein alter Browser-Tab errechnet den Standort bis zum Neuladen noch ohne die Burg. Gespeichert oder gebucht wird dabei nichts.
- Wie viele freie Plätze echte Dörfer haben, ist nicht geprüft.

**Offene Prüfungen**

- Zusammenspiel mit echter Anmeldung, echter Datenbank und Realtime: erst nach der Veröffentlichung möglich.
- Sichtprüfung von Tag, Nacht und Winter durch einen Menschen. `wappen` und `sitz_lage` bleiben reine Angaben der Geschichte.
