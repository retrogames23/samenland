# Migration 0197 – Kartenraster 1024

Stand: **am 07.12.2026 in der Produktion eingespielt** über die Begleitmigration 0198 (Journal-ID 199 und 200), vorher
und nachher geprüft; nie erneut einspielen. In der Produktion hat sie nichts geändert: vier Constraints im Zielzustand,
Objektkennungen 17737–17740 vorher und nachher gleich, keine Werte außerhalb 0 … 1023. Keine Veröffentlichung. Der
Lauf im Einzelnen: `docs/lovable-datenbankmigrationen.md`, Abschnitt 5. Der Rest dieses Dokuments beschreibt die
Migration, wie sie vorbereitet wurde; die Abschnitte „Für den Lauf“ und „Risiken“ sind damit erledigt.

## Anlass

Die Karte ist 1024 × 1024 Felder groß (`MAP` in `src/game/world.ts`, schon im ersten Git-Stand vom 20.11.2026;
Wunderorte mit Koordinaten bis 953 seit `0062_wonders` vom 01.11.2026). Die Migrationen 0000 und 0001 begrenzen
`seeds.x/y` und `plantings.x/y` aber auf 0 … 511. Die Produktion trägt seit der Vergrößerung die Grenzen 0 … 1023 – die
Änderung lief außerhalb des Journals. Ein Neuaufbau aus dem Repository lehnte bisher Dörfer und Pflanzungen in drei
Vierteln der Karte ab. Entscheidung Stephan 06.12.2026: Die Produktionsgrenzen sind richtig, das Repository folgt.

## Änderung

Zielzustand, wörtlich wie in der Produktion:

| Constraint | Definition |
|---|---|
| `seeds_x_check` | `CHECK (((x >= 0) AND (x < 1024)))` |
| `seeds_y_check` | `CHECK (((y >= 0) AND (y < 1024)))` |
| `plantings_x_check` | `CHECK (((x >= 0) AND (x < 1024)))` |
| `plantings_y_check` | `CHECK (((y >= 0) AND (y < 1024)))` |

Die Migration ist ein einziger `DO`-Block. Je Constraint:

| Vorgefunden | Aktion |
|---|---|
| Zielzustand (Produktion) | nichts |
| alter Zustand `CHECK (((x >= 0) AND (x <= 511)))` (Neuaufbau) | Constraint ersetzen; Entfernen und Anlegen in einer Anweisung |
| alles andere – andere Grenze, weitere Bedingung, NOT VALID, NO INHERIT, andere Spalte, fehlt, umbenannt | Abbruch |

Erst werden alle vier geprüft, dann wird geändert: Ist einer unbekannt, bleibt auch jeder andere unberührt. Am Ende
prüft der Block in derselben Transaktion, dass alle vier genau im Zielzustand sind. Ein zweiter Lauf ändert nichts.

Die Migration berührt keine Zeile, kein Recht, keinen Trigger, keine Funktion und kein anderes Constraint. Sie
erweitert nur: Jede bisher gültige Zeile bleibt gültig.

## Wirkung in der Produktion

Keine Änderung. Die vier Constraints bleiben dieselben Katalogzeilen (gleiche Objektkennung), die Tabellen werden nicht
umgeschrieben.

Sperren: Das Auslesen einer CHECK-Definition hält die schwächste Tabellensperre (ACCESS SHARE, wie jede Abfrage) bis
zum Ende der Transaktion. Sie behindert weder Lesen noch Schreiben. Nur wenn gleichzeitig jemand die Struktur von
`seeds` oder `plantings` ändert, wartet die Migration – höchstens 5 Sekunden, dann bricht sie ohne Änderung ab und
kann wiederholt werden. Im Neuaufbau nimmt das Ersetzen kurz die ausschließliche Sperre; dort gibt es keine
gleichzeitigen Zugriffe.

Reihenfolge von Migration und Veröffentlichung: beliebig. Der Client und der Server ändern sich nicht.

## Tests

`src/lib/kartenraster-0197.pg.test.ts` (PostgreSQL 17.11, vollständiges Schema):

| Gruppe | Inhalt |
|---|---|
| F | Form und Journal: letzter Eintrag, späteres `when`, ein `DO`-Block, keine andere ändernde Anweisung |
| N | Neuaufbau: vorher 0 … 511; danach `MAP − 1` innen, `MAP` und −1 außen, für beide Tabellen und beide Spalten; das ganze Journal endet im Zielzustand |
| P | Produktionszustand: dieselben Katalogzeilen (oid, xmin), Tabellen nicht umgeschrieben, Zeilen und Rechte unverändert; läuft durch, während eine andere Sitzung beide Tabellen `IN EXCLUSIVE MODE` hält; gibt bei fremder Strukturänderung nach 5 Sekunden ohne Änderung auf |
| Z | zweiter und dritter Lauf ändern nichts |
| G | gemischter Zustand: nur die alten Constraints werden ersetzt |
| U | zehn unbekannte Definitionen und ein Produktionszustand mit einer unbekannten: Abbruch, nichts geändert |
| R | kein Recht ändert sich: Privilegien aller Relationen, Spalten und Funktionen, des Schemas und alle Richtlinien vorher gleich nachher |
| S | das Prüfskript |

Dazu: `src/game/strassenarchiv.test.ts` und `src/lib/strassenarchiv-0189.pg.test.ts` (D1) vergleichen die Straßenzeit
jetzt für alle 524.800 Abstandspaare bis `MAP − 1` statt bis 511. Ergebnis: keine Abweichung zwischen Spielformel,
Datenbankfunktion und exaktem Wert. Die Liste der 31 Abstände in `docs/sql/0189/01_vorher.sql` bleibt bei 0 … 511:
Sie gehört zum eingespielten Prüfpaket von 0189, und eine Straße ist höchstens 120 Felder lang (`first_road_guard`).

## Prüfpaket

`docs/sql/0197/01_zustand.sql` – nur lesend, vor und nach dem Lauf.

Erwartung in der Produktion, **vorher und nachher gleich**:

- Ergebnis 1: viermal `stand = ziel`, `aktion_0197 = nichts`; die Spalte `oid` ist nachher dieselbe wie vorher.
- Ergebnis 2: `ausserhalb_0_1023 = 0` für beide Tabellen. `jenseits_511` zeigt, wie viele Dörfer und Pflanzungen
  jenseits der alten Grenze liegen (nur Zahlen).

Steht irgendwo `unbekannt`: nichts einspielen, nichts von Hand ändern, melden.

## Für den Lauf

| | |
|---|---|
| Datei | `drizzle/migrations/0197_kartenraster_1024.sql` |
| SHA-256 | `8f20cdcda56a0ed3dd9c6a4f63113cec79b2bf632e0f507abc3a8763f6021252` |
| Journal | Index 197, `when` 1796588400000 (größer als 0196: 1796573867629) |
| Ausstehend vor dem Lauf | genau diese eine Migration |
| Erwartete Meldung | `0197: 0 Constraint(s) ersetzt, 4 bereits im Zielzustand` |
| Rücknahme | nicht vorgesehen und nicht nötig: in der Produktion ändert die Migration nichts |

## Risiken

- **Die Produktionsdefinition weicht im Wortlaut ab.** Dann bricht die Migration ab, ohne etwas zu ändern, und mit ihr
  der ganze Lauf. Das Prüfskript zeigt das vorher (`unbekannt`).
- **Ein späteres `when` einer fremden Migration.** Legt Lovable vor dem Merge eine Migration mit späterem `when` an,
  würde 0197 stillschweigend übersprungen. `src/lib/migration-journal.test.ts` verhindert das im Repository; der Zweig
  muss dann umnummeriert werden.
