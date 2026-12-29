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
| Dauerhafter Schutz  | Nicht gegeben; gelöst durch die Lageschicht, siehe „Schutz auf Lebenszeit“.                                                    |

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
| `seeds` (Gründung), `first_roads` (Straße) | Unverändert. Die Karte verlegt Häuser und Straßen, siehe „Schutz auf Lebenszeit“  |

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

## Schutz auf Lebenszeit: Lageschicht (eigener PR nach #278)

**Beschluss Stephan, 29.12.2026** (Antwort „ja“ auf die folgenden Regeln):

1. Ab dem Bau einer Burg zeigt die Karte auf ihren vier Kacheln nie Haus, Bauplatz, Dorfweg, Zwillingsbau oder verdrängtes Wahrzeichen,
   egal aus welchem Dorf: auch nicht aus später gegründeten Dörfern oder spätem Wachstum.
2. Neue Handelsstraßen führen auf der Karte um sie herum. Bestehende Straßen und Häuser bleiben.
3. **Mit Burg wächst kein Dorf schlechter als ohne.** Ein betroffenes Haus steht an anderer Stelle. Ist kein Platz frei, zählen seine
   Wohnungen weiter, nur das Bild fehlt. Eine Burg führt nie zur Ablehnung einer Gründung und macht nie eine Straße unmöglich.
4. Die Burg bringt weiterhin keinen Vorteil. Wohnungen zählen nie doppelt.

**Bestätigt von Stephan, 29.12.2026 (verbindlich, nicht erneut zur Entscheidung stellen):** Für gewachsene Häuser und Straßen bleibt es bei
der Lageschicht.

- Gewachsene Häuser und Straßen **dürfen rechnerisch auf Burgkacheln liegen**.
- Die Lageschicht stellt sie außerhalb der Burgfläche dar.
- Einwohner, Haushalte, Wachstum, Steuern, Rang und Wege-Berechnungen bleiben unverändert.
- Die Burg darf keinen Wachstumsnachteil verursachen.
- Die vier Burgkacheln sind **darstellerisch dauerhaft reserviert, aber nicht rückwirkend in allen Simulationsdaten technisch frei**.
- Die harte Sperre für neue Kauf- und Platzierungsbauten bleibt: Sie belegen die Burgfläche weder rechnerisch noch sichtbar. Dazu gehören
  die Standortsuche von Steingrube und Karpfenteich (Abschnitt davor) und `sitz_guard`.

**Umsetzung** (`src/game/burg-ansicht.ts`): Die Berechnung des Wachstums bleibt unverändert und kennt keine Burg; nur
die Standortsuche von Steingrube und Karpfenteich lässt ihre Kacheln aus (voriger Abschnitt), sie braucht die Lageschicht also nicht. `structureAt` und `links` liefern mit
und ohne Burg dasselbe, also auch Haushalte, Bauplan, Gründungsprüfung, Steuer, Versorgung, Rang und Straßenbauzeit. Erst die Karte verlegt:

- Ein Haus unter der Burg steht auf der nächsten freien oder als Acker, Weide oder Garten genutzten Kachel, die kein Dorf verplant hat
  (2 bis 14 Kacheln neben der Burg). Es bleibt dort stehen; seine Bewohner wohnen, arbeiten und laufen dort, Antippen zeigt das Haus.
- Eine Straße läuft lückenlos um die Burg, mit denselben Enden. Reisezeiten und Bauzeit hängen am alten Verlauf.
- Felder, Gärten, Dorfwege und Feldschmuck unter der Burg werden nur nicht gezeichnet. Leute umgehen die Burg.
- Der Browser sperrt Ersatzplatz und Umleitung für andere Bauten und Setzlinge.

Das weicht von Lösung B der ersten Fassung ab (Bauplatz gilt als verloren, das Dorf baut den nächsten seiner Liste): Dort hätte die
Berechnung sich geändert, und Regel 3 wäre nur annähernd erfüllbar gewesen. So folgt sie aus dem Aufbau, und Wohnplatz- und Straßenlogik
bleiben unangetastet.

**Datenbank:** keine Änderung und keine weitere Migration. Häuser, Bauplätze und Straßenverläufe sind nirgends gespeichert, also kann sie auch
kein direkter Zugriff auf die Burg legen. Alles, was eine Kachel speichert, sperrt `sitz_guard` aus 0232. Weil keine Gründung von einer Burg
abhängt, muss auch der Gründungsschutz (0205) sie nicht kennen.

**Nachweis** (`src/game/burg-ansicht.test.ts`): drei erzeugte Dorfpaare auf `europe`, das zweite Dorf jeweils nach der Burg gegründet, mit
Versorgungsbauten (gut 2 000 Einwohner je Dorf). Eine Burg steht dort, wo später bewohnte Häuser hinkommen, eine auf der späteren Straße.
An fünf Tagen bis zum 1 100. Tag sind Haushalte, Bewohner, Posten, Steuer, Rang und Straßen mit und ohne Burg gleich, ebenso die
Gründungsprüfung. Jedes verdrängte Haus fand einen Platz und zog in drei Jahren nie um.

### Prüfung vom 29.12.2026: Zwillingsbauten, Wahrzeichen, Dorfwege

Keiner der drei Fälle ist gespeichert; die Lage errechnen Browser und Server aus Dörfern, Straßen und Käufen. Die Simulation liest die Burg
nirgends, alle Korrekturen liegen in der Darstellung.

| Fall                                                               | Berechnung                             | Befund auf der Karte                                                                                                                                                                                                                                              | Stand                                                                                                             |
| ------------------------------------------------------------------ | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Brunnen, Plätze und Marktstände an der Mitte einer Zwillingsstraße | `twinSites`                            | **Fehler:** Der Brunnen zog allein bis zu 6 Kacheln von der Straße weg, einzelne Plätze und Pflasterkacheln blieben am alten Verlauf liegen.                                                                                                                      | Behoben: Das Tor zieht als Ganzes an die Umleitung. Ein Haus dort bleibt stehen, dann entfällt ein Platz im Bild. |
| Gemeinsamer Zwillingsbau (Torhaus, Markthalle, Kirche)             | `twinSites`, 2 Kacheln neben der Mitte | Unter der Burg stand er richtig daneben. **Lücke:** Eine Umleitung kannte seinen Platz nicht und konnte durch ihn führen.                                                                                                                                         | Behoben: Umleitungen meiden feste Bauplätze, auch Kaufbauten und verdrängte Wahrzeichen.                          |
| Wahrzeichen                                                        | `landmarkSpots`, `landmarkRefuges`     | Weiter als 11 Kacheln vom Dorfplatz liegt fast nur das Sägewerk (388 von 400 erzeugten Dörfern, sonst Manufaktur, Bahnhof, Dampfwerk). Der Bau selbst stand richtig neben der Burg. **Fehler:** Die Einweihungsfeier und die Lastwege der Säger führten zur Burg. | Behoben, ebenso für die Löschkette vor einem verlegten Haus.                                                      |
| Dorfwege                                                           | `pathAt`                               | Kein Fehler: Auf der Burg ist kein Weg zu sehen, ringsum bleibt jeder, niemand läuft über sie. Ein Weg, der auf sie zuläuft, endet an ihr.                                                                                                                        | Unverändert                                                                                                       |

Nachweis: `src/game/burg-darstellung.test.ts`. Zusätzlich einmalig gemessen: 561 Lagen einer Burg über einer Zwillingsmitte zu je bis zu vier
Zeitpunkten, der Brunnen war in allen 2 244 Fällen genau an seinem Platz zu sehen.

## Reihenfolge der Freigaben

Stand 29.12.2026, geprüft an Commit-Verlauf und Journal. Die Zweige bauen aufeinander auf: `main` ← #271 (0230) ← #272 (0231) ← #278 (0232)
← #279 (keine Migration). Jeder Schritt braucht Stephans eigene Freigabe.

| Nr. | Schritt                                                                                                                           | Danach ausstehend |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| 1   | Lauf 1: 0227 und 0228 mit Begleitmigration (voraussichtlich 0229), Nachprüfung                                                    | nichts            |
| 2   | Produktionsabgleich 2 für 0230, nur lesend                                                                                        | nichts            |
| 3   | `main` in #271 holen, von dort weiter nach #272, #278 und #279; Zeitkennungen (`when`) von 0230, 0231 und 0232 erneuern; volle CI | nichts            |
| 4   | #271 mergen, dann #272. Ab jetzt keine andere Lovable-Migration                                                                   | 0230, 0231        |
| 5   | #278 mergen: vor oder nach Lauf 2, siehe unten                                                                                    | dazu 0232         |
| 6   | Lauf 2 mit Begleitmigration, Nachprüfung je Migration                                                                             | nichts            |
| 7   | #279 mergen, dann #278 und #279 gemeinsam veröffentlichen                                                                         | nichts            |

**Schritt 3 ist Pflicht.** Lovable gibt der Begleitmigration als `when` den Zeitpunkt ihrer Anlage. Die heutigen Werte von 0230, 0231 und 0232
stammen vom 29.12.2026 und liegen davor: Ohne neue Werte überspränge Drizzle alle drei ohne Fehler. Neue Werte sind der Zeitpunkt dieses
Schritts, streng steigend, nie in der Zukunft. Bis dahin sind die heutigen Werte nur Platzhalter in richtiger Reihenfolge.

**Schritt 5 ist offen (Entscheidung Stephan).** Beschlossen ist bisher der gemeinsame Lauf von 0230 und 0231.

- _0232 im selben Lauf:_ Alle Nummern bleiben, die Begleitmigration heißt voraussichtlich 0233.
- _0232 in einem eigenen Lauf danach:_ Die Begleitmigration von Lauf 2 bekommt voraussichtlich die Nummer 0232. Dann muss `0232_ritter_sitze`
  vor dem Merge von #278 auf die nächste freie Nummer umziehen, mit neuem `when`.

Die Merges sind Merge-Commits, kein Squash und kein Rebase: Sonst verlieren die folgenden Zweige den gemeinsamen Verlauf. Prüfung von 0232 vorher
und nachher: `docs/sql/0232/zustand.sql`. Veröffentlicht wird erst danach (Grund oben: Realtime). Alte Tabs zeigen Burgen erst nach dem Neuladen.

Rücknahme, solange kein Sitz gebaut ist: `docs/sql/0232/ruecknahme_entwurf.sql` (Entwurf außerhalb des Journals).

## Bekannte Grenzen

**Produktentscheidungen (Stephan)**

- Die Burg lässt sich nicht versetzen und nicht abreißen. Bisher nur der kleinste Umfang, kein Beschluss; der Spieler wird vor dem Bau gewarnt.
- In sehr dichter Umgebung kann ein Dorf keinen freien Platz finden (1 von 180 erzeugten Dörfern). Was dann gilt, ist nicht entschieden.

**Technische Restmängel**

- Die Datenbank kennt den Ersatzplatz eines Hauses nicht. Kauft ein alter Client genau dort, weicht das Haus auf den nächsten Platz aus.
- Ein Dorfweg, der auf die Burg zuläuft, endet an ihr; nur Handelsstraßen bekommen eine gezeichnete Umleitung.
- Alte Clients zeigen bis zum Neuladen Häuser und Straßen am alten Platz.
- Kaufbauten und Umsetzungen prüft die Datenbank weiterhin nicht auf Häuser, Wege oder Wasser, nur auf Mark, Burg und Entfernung. Das bestand
  schon vorher und betrifft die Burg nicht.
- Verschwindet eine Burg mit ihrem Dorf, sind ihre Kacheln wieder frei. Eine ohne Platz gekaufte Steingrube, die ihr ausgewichen war,
  rückt dann auf den Platz, den sie ohne die Burg gehabt hätte. Ihr Standort hat keine Spielwirkung.
- Ein alter Browser-Tab errechnet den Standort bis zum Neuladen noch ohne die Burg. Gespeichert oder gebucht wird dabei nichts.
- Wie viele freie Plätze echte Dörfer haben, ist nicht geprüft.

**Offene Prüfungen**

- Zusammenspiel mit echter Anmeldung, echter Datenbank und Realtime: erst nach der Veröffentlichung möglich.
- Sichtprüfung von Tag, Nacht und Winter durch einen Menschen. `wappen` und `sitz_lage` bleiben reine Angaben der Geschichte.
