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

- Höchstens 30 Kacheln Luftlinie vom Dorfplatz. Neue Dörfer halten 40 Kacheln Abstand, ihr Kern erreicht eine Burg also nie.
- Außerhalb der geplanten Siedlungsfläche jedes Dorfs im Umkreis: weder Dorfkern noch Wahrzeichenplatz, noch ein Dorfweg oder eine Kachel
  daneben, die bis 20 000 Wachstumsstunden (`L1_AGE`) entsteht (`inSettlementPlan` in `world.ts`). Dort liegen alle Bauplätze. Zwischen
  künftigen Wegen bleiben einzelne Lücken frei; auch dort darf die Burg stehen.
- Bebaubarer Boden. Felder, Weiden und Gärten sind erlaubt, sie zählen unter der Burg weiter und werden nur nicht gezeichnet.
- Kein Haus, Sonderbau, Gemeindebau, Baum, Naturwunder, keine Handelsstraße und keine andere Burg. Häuser und Straßen dürfen auch nicht auf
  den fünf Kacheln dahinter liegen, die das Bild teils verdeckt.
- Umgekehrt sperrt die Burg ihre vier Kacheln für Kaufbauten, Umsetzen, Gemeindebauten und Pflanzungen.

Gemessen mit erzeugten Dörfern (je 45 auf `europe`, `europe-3`, `us-west`, `us-east`): mindestens 6 freie Plätze, im Median 239 bis 300.

## Technik

- **Eigene Bildebene** (`src/game/sitz-ebene.ts`) wie Fürstenhof und Mark. Der Sitz steht nicht in `Seed`, `specialSites` oder `structureAt`.
  Haushalte, Bauplan, Steuer, Versorgung und Rang können ihn deshalb nicht lesen. `rittersitz.test.ts` vergleicht diese Ergebnisse mit und
  ohne Burg und führt die abschließende Liste der Dateien, die den Sitz kennen dürfen.
- **Gespeichert** wird nur die vordere Kachel, eine Zeile je Dorf (`ritter_sitze`, Migration 0232).
- **Server** (`src/lib/sitz.server.ts`): Besitz, abgeschlossene Geschichte, Platz auf dem Weltbild des Servers, dann `sitz_bauen`. Diese Funktion
  prüft Besitz, Ritterschlag, Abschluss, Einmaligkeit und Überdeckung mit anderen Burgen und Gemeindebauten unter einer Sperre je Karte. Eine
  Wiederholung nach verlorener Antwort nennt den stehenden Sitz und baut nie doppelt.
- **Die Migration muss vor der Veröffentlichung laufen.** Der Kartenkanal abonniert `ritter_sitze`. Fehlt die Tabelle in der
  Realtime-Publikation, kann Supabase das ganze Abonnement des Kanals ablehnen, also auch Häuser, Briefe und Straßen der anderen.
- **Bild**: `scripts/rittersitz-bild.py` leitet Tagesbild und Lichtmaske aus der Fürstenburg ab, mit blau-silbernen Fahnen statt der fürstlichen.

## Reihenfolge der Freigaben

1. 0227/0228 müssen vorher erledigt oder ausdrücklich mit freigegeben sein: Lovable führt immer alle ausstehenden Migrationen aus.
2. Merge nach Mark-Schutz (0230) und Rittergeschichte (0231), `when` im Journal erneuern, volle CI.
3. Migration 0232 im selben Lauf wie 0230/0231 oder danach. Prüfung vorher und nachher: `docs/sql/0232/zustand.sql`.
4. Erst danach veröffentlichen (Grund oben: Realtime). Alte Tabs zeigen Burgen erst nach dem Neuladen.

Rücknahme, solange kein Sitz gebaut ist: `docs/sql/0232/ruecknahme_entwurf.sql` (Entwurf außerhalb des Journals).

## Bekannte Grenzen

- Die Burg lässt sich nicht versetzen und nicht abreißen. Das ist keine Produktentscheidung, sondern der kleinste Umfang; der Spieler wird vor dem
  Bau darauf hingewiesen. Versetzen wäre ein eigener Beschluss.
- Ein später gegründetes Nachbardorf kann seine Bauplätze bis an die Burg planen. Ein Haus dort zählt vollständig und wird nur nicht gezeichnet.
- Eine später beschlossene Handelsstraße kann unter der Burg hindurchführen.
- Kaufbauten prüft wie bisher nur der Browser auf ihren Platz. Ein alter Tab, der die Burg nicht kennt, könnte daher auf ihre Kacheln bauen.
- In sehr dicht besiedelter Umgebung könnte ein Dorf keinen freien Platz finden; mit echten Dörfern ist das nicht geprüft.
- Das Zusammenspiel mit einer echten Anmeldung, der echten Datenbank und Realtime ist erst nach der Veröffentlichung prüfbar.
- Die Sichtprüfung von Tag, Nacht und Winter durch einen Menschen ist offen. `wappen` und `sitz_lage` bleiben reine Angaben der Geschichte.
