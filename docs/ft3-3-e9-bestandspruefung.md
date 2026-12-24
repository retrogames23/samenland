# FT3-3 – Prüfplan Bestandsdörfer vor der Aktivierung (E9 an der realen Bestandsverteilung)

Stand 24.12.2026 (FT3-3 P4). **Werkzeug und Abfragen sind fertig; der maßgebliche Lauf steht aus.** Maßgeblich ist ein frischer Export kurz
vor dem ersten produktiven Stichtag. Stufe 1 und Stufe 2 brauchen dafür je eine eigene Freigabe von Stephan.

| Datum | Was | Stand |
| --- | --- | --- |
| 21.12.2026 | Plan und beide SQL-Dateien (PR #203) | in `main` |
| 21.12.2026 | Stufe 1 und Stufe 2 über Lovable, je mit Freigabe, nur lesend | ausgeführt, Export der Fassung 1, nicht im Repository |
| 22.12.2026 | Stufe 3 mit einmaligen Skripten außerhalb des Repositorys | ausgeführt; Entscheidungen Stephans unten |
| 24.12.2026 | P4: Export der Fassung 2, Werkzeug `scripts/e9-bestand`, Tests | dieser PR; keine Produktionsabfrage |

## Zweck

Stephan hat am 21.12.2026 entschieden: E9 bleibt (Bemessung A), auch für Bestandsdörfer. Die Simulation hat Bestandsdörfer
nur als ein Jahr alte Dörfer mit rund 1.856 Essern gerechnet (`docs/ft3-3-e9-neugruendungen.md`: höchstens 4 Mangeltage).
Vor der Aktivierung ist zu prüfen, ob das für die **realen** Dörfer gilt: kleine, mittlere und große, junge und alte.

## Was je Dorf festgestellt wird

| Größe | Quelle | heute verfügbar? |
| --- | --- | --- |
| Gründungszeitpunkt | `seeds.created_at` | nur in der Produktion (Stufe 1/2) |
| Aktivierungsstichtag | Entscheidung Stephan | **offen**; bis dahin ein Platzhalter, je Stichtagsmonat gerechnet |
| Dorfalter am Stichtag | aus beiden | folgt aus Stufe 1 |
| Bevölkerung (Näherung) | `tax_receipts.population` der letzten Quittung | nur in der Produktion (Stufe 1) |
| Bevölkerung und Altersverteilung (genau) | `rosterOf` über die Welt der Karte (wie die Steuer) | lokal rechenbar, sobald die Eingaben exportiert sind (Stufe 2) |
| Esser des ersten Versorgungstags | `anfangsbestandFuer` (Bewohner mit Gesinde, Waisen, ohne Gäste) | Stufe 2 |
| E9-Anfangsbestand | `anfangsbestandFuer` | Stufe 2 |
| Tatsächlicher Getreidebestand vor der Aktivierung | – | **gibt es nicht**: Kein Getreidebestand ist gespeichert. Die alte Vorratskammer (`goods.ts`) rechnet einen Tagesfluss ohne Bestand; der FT3-Bestand beginnt mit E9. Verglichen wird daher E9 mit dem Bedarf, nicht mit einem Altbestand. |
| Erwartete Mangeltage und ungedeckter Bedarf | `versorgungskette` ab dem ersten Versorgungstag | Stufe 3 |

**Lokal schon vorhanden:** der gesamte Rechenweg (`rosterOf`, `labourOf`, `anfangsbestandFuer`, `versorgungskette`,
`economy-world.ts`), die Simulationsergebnisse, das vollständige Migrationsschema für Tests. **Nicht vorhanden:**
Produktionsdaten. Die Welt einer Karte lässt sich nur aus deren Zeilen bauen (Nachbarn, Straßen und Gemeindebauten
wirken auf jedes Dorf), deshalb wird je Karte exportiert, nicht je Dorf.

## Stufen

**Stufe 1 – Umfang (Lovable, lesend, nur Kennzahlen)**
`docs/sql/ft3-3-e9-bestand/01_umfang_lesend.sql`: je Karte Zahl der Dörfer nach Altersklasse (unter 30, 30–89, 90–179,
180–364, ab 365 Tage) und Größenklasse (klein unter 50, mittel 50–299, groß 300–999, sehr groß ab 1.000 Einwohnern laut
letzter Steuerquittung), dazu der Umfang des Exports aus Stufe 2 (unten). Keine Namen, keine Konten, keine Einzelzeilen.
`READ ONLY`, endet mit `ROLLBACK`. Bezugszeitpunkt der Verteilung: Platzhalter `now()`, vor der Ausführung durch den
geplanten Stichtag ersetzen.

Der Umfang erfasst je Karte **alle 13 Datensätze, die Stufe 2 exportiert**, mit denselben Filtern: `seeds`, `purchases`,
`blessings`, `charters`, `encounters`, `first_roads`, `twin_votes`, `twin_works`, `gifts` (nach `to_seed`), `civic_sites`
(nach `realm`), `road_archive`, `village_world_rev`, `tax_receipts`, dazu eine Summenzeile. Je Datensatz:

- **Zeilenzahl:** genau.
- **Größe:** Zeilenzahl × (mittlere Länge einer Exportzeile + 2 Byte Trennzeichen). Die Länge wird an höchstens 20 Zeilen
  je Dorf und Datensatz gemessen, mit genau den Feldern des Exports; ausgegeben wird nur die Zahl. Daneben steht
  dieselbe Rechnung mit der längsten Zeile der Stichprobe.
- **Grenzen:** Die Stichprobe ist nicht zufällig (die Datenbank nimmt die Zeilen, die sie zuerst findet). Auch der höhere
  Wert ist keine garantierte Obergrenze; der Rahmen des Dokuments (einige hundert Byte) fehlt. Gemessen ist die Größe
  als unkomprimierter Text. Wie viel Lovable in einer Antwort zurückgibt, ist nicht bekannt.
- **Probe an lokalen Testdaten** (zwei Karten, je 1.251 Zeilen): geschätzt 190,2 kB, echt 192,7 kB (1,3 % darüber). Die
  Steuerquittungen machten dort die Hälfte aus: rund 130 Byte je Dorf und gebuchtem Tag, also etwa 48 kB je Dorf und Jahr.

Ergebnis: Größe der Exporte und eine erste E9-Näherung je Klasse (Einwohner × 2 Garben × Verbrauchstage des Monats).

**Stufe 2 – Export der Eingaben (Lovable, lesend, je Karte)**
`docs/sql/ft3-3-e9-bestand/02_export_lesend.sql`: ein JSON-Dokument mit den Eingaben, aus denen der Server die Welt der
Steuer baut (`calculateTreasury` → `loadEconomyInput(realm)` → `loadEconomyRows`), und die Quittungsbevölkerung zum Abgleich.
`READ ONLY`, endet mit `ROLLBACK`. Ausführung nur nach **erneuter Freigabe** und nur, wenn Stufe 1 zeigt, dass der Umfang
vertretbar ist.

| Datensatz im Export | Tabelle | exportierte Felder | Filter | Reihenfolge |
| --- | --- | --- | --- | --- |
| `seeds` | `seeds` | id, x, y, realm, created_at, `hat_spieler` | Karte | created_at, id |
| `purchases` | `purchases` | id, seed_id, item, created_at, x, y | Dörfer der Karte | created_at, id |
| `blessings` | `blessings` | id, seed_id, created_at | Dörfer der Karte | id |
| `charters` | `charters` | id, seed_id, path, created_at | Dörfer der Karte | id |
| `encounters` | `encounters` | id, seed_id, event, choice, cost, created_at, request_id | Dörfer der Karte | created_at, id |
| `roads` | `first_roads` | id, seed_id, target_id, created_at | Dörfer der Karte | created_at, id |
| `votes` | `twin_votes` | id, seed_id, partner_id, pact, created_at | Dörfer der Karte | id |
| `works` | `twin_works` | id, seed_id, partner_id, work, cost, created_at | Dörfer der Karte | id |
| `gifts` | `gifts` | id, from_seed, to_seed, kind, created_at | `to_seed` auf der Karte | id |
| `civic` | `civic_sites` | seed_id, chain, x, y, created_at, stage, build_from, build_until | Karte | seed_id, chain |
| `roadArchive` | `road_archive` | seed_id, done_at, ended_at | Dörfer der Karte | id |
| `worldRev` | `village_world_rev` | seed_id, rev | Dörfer der Karte | seed_id |
| `steuer` | `tax_receipts` | seed_id, day, population, assessed_at | Dörfer der Karte | seed_id, day |

Abgleich mit dem Server:

- **Filter und Reihenfolge** sind die von `loadEconomyRows`. Der Server liest `village_world_rev` und `road_archive` über alle
  Karten; beim Archiv verwirft er fremde Dörfer danach selbst, bei der Weltmarke liest er je Dorf nur den eigenen Eintrag.
  Der Export filtert beide gleich auf die Dörfer der Karte.
- **Ein Stand:** Der Server liest mehrere Abfragen nacheinander und prüft die Weltmarke davor und danach. Der Export ist eine
  einzige Abfrage und sieht dadurch von selbst nur einen Stand.
- **Kein `owner`, kein `user_id`.** Ob ein Dorf einen Spieler hat, ist aber eine Regeleingabe (belegte Häuser, Hochzeiten,
  Brände, Straßen). Deshalb steht `hat_spieler` (ja/nein) im Export; Stufe 3 setzt dafür einen beliebigen festen Wert als
  `user_id` ein, sonst null. Auf den Wert selbst kommt es nirgends an.
- **Kein Dorfname, keine Angaben zum Schulzen, keine Farbe:** Der Server liest bei `seeds` alle Spalten, die Berechnung
  verwendet diese nicht.
- **`building_moves` fehlt zu Recht:** `loadEconomyRows` liest die Tabelle nur mit `{ moves: true }`. Das übergeben Rangprüfung,
  Nothilfe, Begegnung, Gründung, Bauplatz und Markt. `calculateTreasury` ruft `loadEconomyInput(realm)` an beiden Stellen ohne
  diese Angabe auf; im Probelauf las es `building_moves` nicht. Umgesetzte Gebäude verändern gebuchte Steuertage nicht.
- **`tax_receipts`** ist keine Eingabe der Welt, sondern nur für den Abgleich in Stufe 3 (Schritt 1) nötig.

Beide Dateien sind am 21.12.2026 lokal gegen das vollständige Migrationsschema gelaufen, mit Testdaten in allen 13
Datensätzen auf zwei Karten. Der Export stimmte Zeile für Zeile mit `loadEconomyInput` überein und enthielt keine Zeile der
anderen Karte und keine Kennung. An 60 Dorftagen ergaben beide dieselbe Steuer, denselben Versorgungstag und denselben
E9-Bestand; ohne `hat_spieler` wichen 47 der 60 Tage ab. Der Probelauf selbst liegt nicht im Repository.

**Fassung 2 (24.12.2026).** Das Dokument trägt zusätzlich `fassung` und `anzahl`: die Zeilenzahl jedes Datensatzes, in derselben Abfrage eigens
gezählt. Daran erkennt das Werkzeug eine gekürzte Datei. `src/lib/e9-bestand-sql.pg.test.ts` hält den Vergleich mit `loadEconomyInput`
jetzt dauerhaft fest.

**Stufe 3 – lokale Auswertung (ohne Produktionszugriff)**

```
node scripts/e9-bestand/start.mjs --ausgabe <leerer Ordner außerhalb des Repositorys> <export.json>…
```

Das Werkzeug rechnet mit dem Spielcode des ausgecheckten Commits und schreibt `BERICHT.md` und CSV-Dateien. Dörfer heißen dort `karte #nn`
(Reihenfolge der Gründung), ohne Kennung, Name oder Kartenplatz. Ausgabe oder Export innerhalb des Repositorys lehnt es ab.
Rückgabewert: 0 fertig (auch wenn E9 nicht bestätigt ist), 2 Export oder Aufruf fehlerhaft, 3 Steuerabgleich nicht bestanden.

1. **Einlesen** (`einlesen.ts`): genaue Felder, Zeilenzahlen, Karte, Bezüge auf Dörfer, Zeiten, Reihenfolge, doppelte Kennungen, Lücken in den
   Steuertagen. Jeder Verstoß hält an.
2. **Steuerabgleich** (`steuerabgleich.ts`): Bevölkerung an jedem gebuchten Steuertag gegen `tax_receipts.population`. **Vorgabe: Jede
   Abweichung hält an**, vor jeder E9-Rechnung. `--quittungen-ab <Tag>` und `--ausnahme "karte #nn"` lockern das nur auf ausdrückliche
   Angabe und nur nach Entscheidung Stephans; die jüngste Quittung eines Dorfs deckt keine Ausnahme. Der Bericht nennt die benutzte Regel.
3. **E9 zweimal** (`beschluss.ts`): Monat, Esserzahl und Anfangsbestand werden aus dem Beschluss ein zweites Mal gerechnet, ohne den
   Versorgungscode des Spiels (Bevölkerung aus `residentTax`, Waisen aus den Zeilen). Eine Abweichung hält an.
4. **Zwölf Stichtagsmonate** mit gleichem Dorfzustand (letzter vollendeter Dorftag), je 365 Tage: Normaljahr am Monatsersten und
   Monatsletzten, Missjahre 0,8 und 0,5, mit und ohne Gäste; dazu ein zweites Jahr. Ausgewiesen: Mangeltage, erster Mangel, ungedeckter
   Bedarf, niedrigster Bestand, Bestand nach der ersten Ernte.
5. **Rückschau** 30 und 90 Tage vor dem Export und ab der Gründung, mit den gebuchten Käufen. Ursache eines Mangels: „Wachstum“, wenn E9 für
   das stehende Dorf gereicht hätte; „beides“, wenn auch dem stehenden Dorf etwas fehlt, dem gewachsenen aber mehr; sonst „Startausstattung“.
6. **Auswertung** nach Größe, Alter, Siedlungscharakter, Gründungsmonat und Datenlage; die auffälligsten Dörfer einzeln.

**Entscheidungen Stephans vom 22.12.2026 zum Export vom 21.12.:** Ältere Quittungen lassen sich mit heutigem Code nicht vollständig
nachrechnen (frühere Codestände, gelöschte Nachbardörfer); ein Teil ist ungeklärt und gilt nicht als erklärt. Maßgeblich waren deshalb die
Quittungen ab dem 10.12.2026 mit einem Dorf als dokumentierter Ausnahme, Dörfer ohne neuere Quittung werden getrennt ausgewiesen, die
90-Tage-Rückschau entfiel mangels Alter, und die zwölf Monate gehen vom gleichen Zustand aus. **Ob die Regel auch für einen neuen Export gilt,
entscheidet Stephan;** die Ausnahmen sind nicht im Werkzeug hinterlegt.

**Tests** (nur künstliche Daten): `src/game/versorgung/e9-bestand.test.ts` mit einer Karte mit allen drei Siedlungscharakteren, fehlerhaften
Exporten, Abbruch bei falscher Quittung, unabhängiger E9, Wiederholbarkeit; `src/lib/e9-bestand-sql.pg.test.ts` mit beiden SQL-Dateien gegen das
vollständige Migrationsschema bis zum fertigen Bericht.

**Abnahme der Prüfung:** E9 gilt für Bestandsdörfer als bestätigt, wenn kein Dorf im Normaljahr durch die
Startausstattung in Mangel gerät (Mangel vor der ersten Ernte nur, wo das Dorf schneller wächst, als E9 vorsieht – das
wird gesondert ausgewiesen). Was zu tun ist, wenn das nicht zutrifft, entscheidet Stephan; E9 wird durch diese Prüfung
nicht verändert.

## Reihenfolge und Freigaben

1. Stephan nennt den geplanten Stichtag. Zulässig ist nur 1. Dezember bis Ende Februar oder 1. Juni bis 21. September.
2. **Freigabe 1:** Stufe 1 über Lovable, eine lesende Datei mit zwei Abfragen. Ergebnis: Kennzahlen.
3. **Freigabe 2, getrennt:** Stufe 2 je Karte anhand der Größen aus Stufe 1. Export als Datei an Claude, nie ins Repository.
4. Stufe 3 lokal. Besteht der Steuerabgleich nicht streng, entscheidet Stephan über die Regel.
5. Bericht, Entscheidung Stephan, Löschung des Exports.

## Risiken

- Fehlt eine Eingabe im Export, fällt das an den Zeilenzahlen auf, sonst am Steuerabgleich. Dörfer ohne neuere Quittung sind nur
  über die Zeilenzahlen gesichert.
- Ältere Dörfer mit vielen Käufen: Rechenzeit der Kette je Dorf. Der Export vom 21.12. (272 Dörfer) brauchte
  rund zehn Minuten.
- Der Export enthält Dorf-Kennungen, Kartenplätze und Spielhistorie, aus denen sich ein Dorf wiedererkennen lässt. Er bleibt außerhalb des Repositorys und wird nach der Auswertung
  gelöscht.
