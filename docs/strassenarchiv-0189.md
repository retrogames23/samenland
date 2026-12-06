# Straßenarchiv, Buchungssicherheit und Hochzeitsintegrität (Migration 0189)

Stand: am 05.12.2026 zusammen mit 0188 über die Begleitmigration 0190 **in Produktion eingespielt und nachgeprüft**.
Nicht erneut einspielen. Über eine Veröffentlichung der Anwendung sagt das nichts; sie ist ein eigener Schritt mit
Stephans ausdrücklicher Freigabe. Ablauf: `docs/lovable-datenbankmigrationen.md`. Der Text unten beschreibt die
Migration so, wie sie vorbereitet wurde.

## Der ursprüngliche Fehler

`abandon_village` und `purge_user_data` (Kontolöschung, Inaktivitätsbereinigung `idle-sweep`) löschen mit einem Dorf
auch die Straßenzeilen seiner Nachbarn (`first_roads`). Danach fehlte dem überlebenden Dorf die Straße auch für
Zeitpunkte, an denen sie noch stand. Wohlstand (`village_civic_wealth` in SQL, `civicWealth` in TypeScript) lieferte für
alte Hochzeiten zehn Punkte weniger. Die neu gerechnete Mitgift lag sechs Mark unter dem gebuchten Beleg, und das Dorf
fiel in die Hochzeitsquarantäne (`legacy_divergent`). Damit standen auch seine Steuerbuchungen.

Drei Lücken kamen dazu:

- Die Bauzeit einer Straße wurde in SQL (`round()` auf die gerade Zahl) und in TypeScript (`Math.round(Math.hypot(…))`)
  für manche ganzen Entfernungen unterschiedlich gerechnet (17, 21, 25 … Kacheln; in TypeScript außerdem die Abstände
  20/99 und 45/108, bei denen `Math.hypot` die ganze Zahl verfehlt).
- Eine Buchung konnte mit einem Weltstand abgeschlossen werden, der durch eine gleichzeitige Löschung schon überholt war.
- Eine Abweichung wurde nur bemerkt, wenn der Besitzer das Spiel öffnete (oder beim Sweep von Hand). Ein Widerspruch
  zwischen Beleg und SQL-Kalender wurde gar nicht geprüft.

## Lösung und Datenmodell

### A Straßenarchiv

`road_archive(id, seed_id, done_at, ended_at)` — eine fertige Straße eines Dorfs zu einem inzwischen gelöschten Nachbarn.

- Sie zählt für Zeitpunkte `done_at <= t < ended_at` (Wohlstand, Infrastruktur), danach nicht mehr.
- `done_at` ist der verbindliche Fertigstellungszeitpunkt. SQL und TypeScript lesen ihn; keine Seite rechnet eine
  archivierte Straße neu.
- `ended_at` ist die Datenbankuhr in dem Moment, in dem die Lösch-Transaktion die Dorfsperre des überlebenden Dorfs
  hält (volle Millisekunde) — mindestens aber eine Millisekunde nach seinem spätesten gebuchten Hochzeitsbeleg, weil
  der Belegwächter Belege bis fünf Minuten voraus zulässt.
- Unfertige Straßen verfallen (kein Eintrag).
- Kein Partner, kein Name, keine Koordinaten, kein Konto. `seed_id` hat `ON DELETE CASCADE`: Einträge entfallen mit
  ihrem Dorf, es bleiben keine verwaisten Zeilen.
- Geschrieben nur vom Trigger `first_roads_archive` (ein Lauf je DELETE-Anweisung auf `first_roads`), in derselben
  Transaktion wie die Löschung. Die Löschfunktionen selbst sind unverändert; der Trigger gilt für alle drei Löschwege
  und für Handeingriffe.
- Deterministisch: je Dorfpaar die früheste Entscheidung jeder Richtung (dieselbe Regel wie `road_done`), unabhängig
  von Zeilenreihenfolge und Dubletten. Eine Straße verschwindet nur als ganzes Paar; eine Teil-Löschung wird abgelehnt.
- Lebende und archivierte Straßen teilen sich die Obergrenze von 30 Wohlstandspunkten.
- Karte, Kacheln und Straßendarstellung bleiben unverändert: ein gelöschtes Dorf erscheint nicht als Ruine.

Zugriff: Die Tabelle liest nur der Server (`service_role`, `SELECT`) und die Datenbank selbst. Kein Client liest sie.
Die Einträge des eigenen Dorfs kommen mit der Kassenantwort (`settleTreasury` → `roadArchive`), damit der eigene
Hochzeitskalender im Client wie auf dem Server rechnet. Schätzungen des Clients über fremde Dörfer berücksichtigen
deren archivierte Straßen nicht; das betrifft nur die Anzeige.

### A' Einheitliche Bauzeit

`road_hours` (SQL) und `roadHours` (TypeScript) rechnen in Ganzzahlen: halbe Entfernung, kaufmännisch gerundet,
mindestens 8 Stunden — `floor((floor(√d²) + 1) / 2)`. `road_finish` / `roadKinetics` liefern die Fertigstellung
millisekundengenau; die halbierte Restzeit endet auf der vollen Millisekunde (aufgerundet). `road_done` nutzt
`road_finish`.

Das ändert die Bauzeit einer bestehenden Straße nur, wenn die Entfernung der beiden Dörfer eine **ganze ungerade
Zahl ab 17 Kacheln** ist (die Hälfte endet auf ,5), und dann um genau eine Stunde (bisher eine Stunde kürzer). Bei
jeder anderen Entfernung rechnen alte und neue Regel gleich. Es sind **zwei getrennte Risiken**:

| | Risiko 1: Datenbank (Migration) | Risiko 2: Server-Code (Veröffentlichung) |
|---|---|---|
| Betroffene Straßen | ganze Entfernung 17, 21, 25, 29 … (Rest 1 beim Teilen durch 4): `round()` rundete auf die gerade Zahl | Abstände, bei denen `Math.hypot` die ganze Zahl knapp verfehlt. Unter V8 (Node 22, gemessen) 31 Abstände auf der Karte; bis zur Reichweite von 120 Kacheln nur 20/99 und 45/108. Die Laufzeit früherer Buchungen ist von hier aus nicht beweisbar, deshalb gilt jedes Paar mit ganzer ungerader Entfernung als möglich betroffen |
| Sicherung | automatisch: die Migration vergleicht Kasse und SQL-Hochzeitskalender jedes Dorfs mit einer Straße vorher und nachher und **bricht ab, ohne etwas zu ändern** | **keine automatische**: der neue Server prüft gebuchte Belege gegen die neue Regel; ein mit der kürzeren Bauzeit gebuchter Beleg führt nach der Veröffentlichung in die Quarantäne. Schutz sind die beiden Prüfskripte und die Stopp-Regeln unten |

Betroffen ist ein gebuchter Beleg, wenn die Hochzeit eines der beiden Dörfer im **Fenster** liegt: in der Stunde, in
der die Straße nach kürzerer Rechnung schon fertig war und nach neuer noch nicht (`fenster_von <= Hochzeit <
fenster_bis`). Dann zählte der Straßenbonus bei dieser Hochzeit (sechs Mark Mitgift, sofern das Dorf nicht schon drei
fertige Straßen hatte). Weil der Abstand zur nächsten Hochzeit vom Wohlstand zur Hochzeit abhängt, hängen auch die
Zeitpunkte aller folgenden Belege dieses Dorfs daran. Andere Stellen fragt der Hochzeitskalender den Wohlstand nicht ab.

`docs/sql/0189/01_vorher.sql` listet dazu (nur lesend):

- `bauzeit_sql` / `bauzeit_ts` / `bauzeit_ts_moeglich`: jedes Straßenpaar mit ganzer ungerader Entfernung, mit
  `sql_aendert_sich`, `ts_v8_bekannt`, dem Fenster, `belege_im_fenster` und `folgebelege`;
- `beleg_im_fenster`: jede gebuchte Hochzeit im Fenster einzeln (Dorf, Index, Zeitpunkt, Mitgift, Straße, Folgebelege);
- `belege_gegen_sql_vorher`: Dörfer, deren Belege schon heute nicht zum SQL-Kalender passen (Vergleichswert).

`docs/sql/0189/02_nachher.sql` listet nach der Migration `belege_gegen_sql`: Dörfer, deren gebuchte Belege nicht zum
SQL-Kalender mit der einheitlichen Bauzeit passen. Das ist dieselbe Regel, nach der der neue Server prüft (D1/D2:
SQL und TypeScript rechnen gleich), unabhängig von jeder Laufzeit-Annahme.

**Stopp-Regeln** (nichts reparieren, Befund an Stephan):

| | Befund | Folge |
|---|---|---|
| S1 | eine Zeile `pruefung` mit `ok = false` | Migration nicht einspielen |
| S2 | Bauzeit-Zeile mit `belege_im_fenster > 0` und `sql_aendert_sich` | die Migration bricht von selbst ab; nicht erzwingen |
| S3 | Bauzeit-Zeile mit `belege_im_fenster > 0` und `ts_v8_bekannt` | Server nicht veröffentlichen |
| S4 | jede andere Bauzeit-Zeile mit `belege_im_fenster > 0` | nicht veröffentlichen, bevor `belege_gegen_sql` (02) für die beiden Dörfer leer ist |
| S5 | `belege_gegen_sql` (02) nennt ein Dorf ohne aktive Quarantäne | dieses Dorf fiele mit der Veröffentlichung in die Quarantäne: vorher entscheiden |

Erwartet in S5 sind die bekannten historischen Fälle (Hinterwald ohne Quarantäne). Ohne Bauzeit-Zeile mit
`belege_im_fenster > 0` ändert die einheitliche Bauzeit keinen gebuchten Beleg. Historische Buchungen werden in keinem
Fall geändert, weder von der Migration noch von den Skripten (Test D3).

Hinweis zu S2: Rechnete der bisherige Server für eine solche Straße schon neun statt acht Stunden (exaktes
`Math.hypot`), dann passt der gebuchte Beleg zur neuen Regel und die Migration bricht trotzdem ab, weil sich der
SQL-Kalender bewegt. Das ist die sichere Seite; entschieden wird dann von Hand.

### B Buchungssicherheit

`village_world_rev(seed_id, rev)` ist die Weltstand-Marke je Dorf (fehlende Zeile = 0). Der Archiv-Trigger erhöht sie
für beide Dörfer jedes gelöschten Paars, auch bei unfertigen Straßen.

- Der Server liest die Marken **vor** allen Wirtschaftsdaten und noch einmal danach; hat sich etwas geändert, liest er
  neu. Das Archiv wird nach `first_roads` gelesen.
- **Fail-closed:** Nach drei Versuchen, die jeweils eine Änderung sahen (`WORLD_READS`), gibt `loadEconomyInput()`
  nichts zurück, sondern wirft `world_stale`. Kein Aufrufer rechnet oder bucht mit einem möglicherweise gemischten
  Stand:

  | Aufrufer | Verhalten bei `world_stale` |
  |---|---|
  | Kassenabgleich (`calculateTreasury`) | einmal als Ganzes wiederholt, dann Fehler; der Client verwirft seinen Kassenstand (PR #111) |
  | Begegnung (`bookEncounter`), Nothilfe (`bookNothilfe`) | `pending`, nichts gebucht; der Client gleicht ab und versucht es erneut |
  | Großer Marktverkauf (`bookMarket`) | `fail`, nichts gebucht (der kleine Verkauf liest keinen Weltstand) |
  | Rang- und Bauplatz-Zertifikat (`certifyRank`, `certifyCivicPlace`) | Fehler, kein Zertifikat |
  | Ratsbuch (`settleBeforeSpendById`) | Abrechnung gilt als nicht erfolgt; der Datenbankwächter urteilt gegen die gebuchte Untergrenze |
  | Sweep, Prüflauf | `halted: world_stale`, Marke bleibt stehen, Protokollzeile |
- Jede Buchung nennt die Marke, mit der gerechnet wurde: `wedding_settle_v2`, `wedding_receipts_book_v2`,
  `wedding_quarantine_set_v2`, `tax_receipts_book`. Sie nehmen die Dorfsperre (`wedding_lock_key`, wie bisher) und
  vergleichen. Weicht die Marke ab: `economy world stale`, nichts wird geschrieben, der Server lädt neu und rechnet
  einmal neu (`calculateTreasury`).
- Der Archiv-Trigger nimmt dieselbe Dorfsperre für jedes betroffene Dorf, in aufsteigender Reihenfolge der IDs.
  Buchung und Löschung laufen damit nacheinander: Bucht die Hochzeit zuerst, liegt `ended_at` danach. Löscht das Dorf
  zuerst, wird die mit altem Stand gerechnete Buchung abgelehnt.
- Steuerquittungen bucht der Server nicht mehr direkt, sondern über `tax_receipts_book` (Sperre, Marke, Quarantäne;
  bestehende Tage bleiben unangetastet; ein Tag, dessen Bemessungszeitpunkt nach der Datenbankuhr liegt, wartet auf den
  nächsten Abgleich — der Abgleich meldet dann nicht „abgerechnet“).
- **Alle Buchungswege** (geprüft, Tests B13, B14, M5 und `booking-paths.test.ts`):

  | Buchung | Weg im Server | Datenbank |
  |---|---|---|
  | Hochzeitsbelege, auch Folgehochzeiten (Ankerkette) | `settleWeddings` → `bookRows` | `wedding_receipts_book_v2` / `wedding_settle_v2` |
  | Vollständigkeitsnachweis | derselbe Aufruf | `wedding_settle_v2` |
  | Quarantäne | `recordQuarantine` (Abgleich, Sweep, Prüflauf) | `wedding_quarantine_set_v2` |
  | Steuertage | `bookTaxDays` (nur im Kassenabgleich) | `tax_receipts_book` |
  | Abrechnung vor Ausgaben (Begegnung, Nothilfe, Ratsbuch) | `settleBeforeSpend` → `settleWeddings` | wie oben |

  Es gibt keinen weiteren Schreibweg: Der Quelltext ruft diese Funktionen nur in `treasury.server.ts` auf; die alten
  Funktionen und direktes Schreiben sind ab der ersten geprüften Buchung verweigert (`server outdated`), auch das
  Ändern einer Steuerzeile; Clients haben kein Schreibrecht. Eine Rechnung ohne Marke kann auf der migrierten
  Datenbank nichts buchen. Dieselben Dörfer, einmal über die alten und einmal über die neuen Wege abgeglichen,
  erhalten identische Belege, Steuertage, Nachweise und Kassenstände (M5).
- Käufe, Begegnungen, Marktverkäufe und Geschenke sind keine Hochzeits- oder Steuerbuchungen. Ihr Preis- und
  Kassenwächter rechnet in der Datenbank zum Zeitpunkt des Eintrags (mit Archiv). Sie tragen keine Marke; ein
  Rang-Zertifikat aus einem unmittelbar davor geladenen Stand bleibt wie bisher bis zu seinem Ablauf gültig.
- Gesperrt werden nur die betroffenen Dörfer, nie andere.

### C Hochzeitsintegrität

- `/api/public/wedding-audit` (`src/lib/wedding-audit.server.ts`): der regelmäßige Prüflauf über **alle** Dörfer mit
  Besitzer, unabhängig von dessen Aktivität. Je Dorf: Belege gegen den TypeScript-Kalender (`planReceipts`, Feld für
  Feld) und gegen den SQL-Kalender (`wedding_receipt_diff`).
- Ein Befund setzt die Quarantäne (Grund `legacy_divergent`, `unanchored`, `chain_break` oder neu `sql_divergent`) und
  schreibt eine Zeile in `integrity_events`.
- Eine Quarantäne sperrt wie bisher Belege und Vollständigkeit und jetzt auch in der Datenbank die Steuerbuchung.
- Schlägt der Quarantäne-Eintrag fehl, wird einmal wiederholt, dann in `integrity_events` protokolliert
  (`quarantine_write_failed`). Jeder Aufrufer stoppt trotzdem (`receipt_divergence`); es wird nichts gebucht.
- Der Prüflauf bucht nie einen Beleg, eine Mitgift oder einen Steuertag, ändert keinen gebuchten Wert und gibt keine
  Quarantäne frei. Ein zweiter Lauf ändert nichts (ein gehaltenes Dorf wird übersprungen; dieselbe Protokollzeile wird
  gezählt, nicht wiederholt).
- Je Aufruf eine Karte und ein begrenzter Abschnitt (Standard 50, höchstens 200 Dörfer). Die Fortsetzungsmarke steht
  in `wedding_audit_state`; ohne Angabe wird die Karte geprüft, deren Lauf am längsten zurückliegt.
- **Wiederholung:** Als geprüft zählt ein Dorf nur, wenn die Prüfung gelang (sauber, schon gehalten, oder Befund mit
  stehender Quarantäne). Ein Fehler, ein während der Prüfung veränderter Weltstand und ein nicht geschriebener
  Quarantäne-Eintrag werden in `wedding_audit_retry` vorgemerkt (Dorf, Karte, Versuche, Meldung, erster und letzter
  Fehlschlag). Jeder folgende Lauf der Karte prüft die vorgemerkten Dörfer **zuerst** (höchstens die Hälfte des
  Abschnitts, ältester Fehlschlag zuerst), bis die Prüfung gelingt; dann entfällt der Vermerk. Die Fortsetzungsmarke
  darf ein fehlgeschlagenes Dorf nur passieren, weil es vorgemerkt ist. Lässt sich nicht einmal der Vermerk schreiben,
  hält der Lauf vor diesem Dorf (`halted: retry_unrecorded`) und der nächste setzt genau dort fort. Erfolgreich
  geprüfte Dörfer werden innerhalb einer Runde nicht wiederholt. Der Vermerk entfällt mit dem Dorf (`CASCADE`).
- **Gleichzeitige Läufe:** Die Marke rückt nur, wenn sie noch dort steht, wo der Lauf begann (`wedding_audit_advance`,
  Vergleich und Setzen in einer Anweisung). Zwei Läufe prüfen dann denselben Abschnitt doppelt, aber keiner überspringt
  ein Dorf; der Fehlschlag des einen wird vom Erfolg des anderen nicht gelöscht. Ein Lauf, der gar nicht prüfen konnte,
  bewegt die Marke nicht und merkt nur den Versuch vor (`wedding_audit_touch`), damit die Karten weiter reihum drankommen.
- Die Antwort nennt `retried` (wiederholte Dörfer), `pending` (weiter offen) und `halted`; die Route antwortet mit 409,
  solange ein Fehler oder Halt vorliegt. `audit_error` bleibt im Protokoll (eine Zeile je Dorf und Meldung, gezählt).

`wedding_audit_retry` schreibt nur der Server über `wedding_audit_retry_set` / `_clear`; kein Client liest es.

`integrity_events` ist das dauerhafte Protokoll für die Administration (lesbar für `service_role` und Administratoren):
`wedding_divergence`, `wedding_sql_divergence`, `quarantine_write_failed`, `audit_error`, `world_stale`.

`economy_integrity_check()` ist die nur lesende Kontrolle (jede Zeile muss `fehler = 0` melden).

## Dateien

Migration: `drizzle/migrations/0189_strassenarchiv_wirtschaftsintegritaet.sql` (Journal-Eintrag 189).

Server und Spielregeln: `src/game/world.ts` (`roadHours`, `isqrt`, `roadKinetics`, `CivicRoad`), `src/game/prosperity.ts`
(`civicRoadCounts`), `src/game/weddings.ts` (Cache-Schlüssel), `src/game/economy-world.ts` (`roadArchive`, `worldRev`),
`src/game/civic-roads.ts`, `src/lib/treasury.server.ts`, `src/lib/wedding-audit.server.ts`,
`src/routes/api/public/wedding-audit.ts`, `src/lib/encounter.server.ts`, `src/components/Game.tsx`.

Tests: `src/lib/strassenarchiv-0189.pg.test.ts` (echtes PostgreSQL, 53 Tests), `src/game/strassenarchiv.test.ts`,
`src/lib/wedding-audit.test.ts`, `src/lib/booking-paths.test.ts`, `src/lib/treasury-pagination.test.ts`,
`src/lib/pg-supabase.testkit.ts`.

Die Nachbesserung vor der Abnahme ist mit diesen Datenbanktests belegt:

| Punkt | Tests |
|---|---|
| Weltstand fail-closed | B8 (jede Lesung sieht eine echte Löschung: genau drei Versuche, dann `world_stale`, nichts gebucht), B9 (alle Aufrufer), B10 (zwei Änderungen, dann Ruhe), B11 (Änderung direkt vor jeder Buchung, zweimal), B12 (aufgeschobener Steuertag) |
| Prüflauf-Wiederholung | C6 (vorübergehender Fehler, Wiederaufnahme), C7 (veränderter Weltstand, nicht schreibbare Quarantäne), C8 (Vermerk nicht schreibbar, Halt und Fortsetzung, Vermerk entfällt mit dem Dorf), C9 (zwei Läufe gleichzeitig) |
| Mehrfachlöschung | A11 (ein DELETE über zwei Dörfer und neun Straßen), A12 (Teil-Löschung im Sammel-DELETE abgelehnt), A13 (acht Runden gleichzeitiger Löschungen und Buchungen), A14 (Sperrreihenfolge direkt beobachtet) |
| Alle Buchungswege | B13 (Katalog aller Schreiber, Rechte, alte und neue Aufrufe), B14 (Rechnung ohne Marke), M5 (alte und neue Wege buchen identisch) |
| Bauzeit und Veröffentlichungsschutz | D3 (beide Prüfskripte gegen nachgebaute Fälle; der neue Server findet genau die genannten Dörfer; keine Buchung geändert) |
| Gleichzeitige Löschungen | A15 (neue Deadlock-Konstellation: eine Löschung sauber abgebrochen, Wiederholung gelingt), A16 (Straßenentscheidung während der Löschung), M6 (Vergleich ohne 0189) |
| Rollback | M7 (Server-Rollback mit `03_rollback_server.sql`), M8 (Migrations-Rollback mit `04_rollback_migration.sql`, Katalog identisch, Sperren) |

Prüfpaket: `docs/sql/0189/01_vorher.sql`, `docs/sql/0189/02_nachher.sql` (beide nur lesend). Rollback:
`docs/sql/0189/03_rollback_server.sql`, `docs/sql/0189/04_rollback_migration.sql` (schreibend, nur für den Rollback).
`docs/sql/0189/05_zustand.sql` (nur lesend: Zustand von 0188 und 0189 nach einem unklaren Migrationslauf).

Die generierten Supabase-Typen (`src/integrations/supabase/types.ts`) sind nicht von Hand geändert; die neuen Tabellen
und Funktionen ruft nur der Server auf (untypisiert, wie schon `wedding_quarantine`). Lovable erzeugt die Typen nach
dem Einspielen neu.

## Veröffentlichung: Voraussetzungen und Reihenfolge

> Stand 06.12.2026: Schritt 2 ist am 05.12.2026 geschehen (siehe Kopf) und wird nicht wiederholt. Der Schalter
> `strict_since` stand im Leseexport vom 06.12.2026 auf 05.12.2026 12:22:55 UTC; ihn setzt der erste geprüfte Aufruf
> des neuen Servers. Ein Protokoll der Schritte 1, 3 und 4 bis 6 – insbesondere eine Abnahme der Veröffentlichung –
> liegt im Repository nicht vor; laut Stephans Stand vom 05.12.2026 war der Prüflauf (Schritte 5 und 6) nicht gestartet.

1. `docs/sql/0189/01_vorher.sql` ausführen (nur lesend). Alle Zeilen `pruefung` müssen `ok = true` zeigen (S1).
   Bauzeit-Zeilen mit `belege_im_fenster > 0` nach den Stopp-Regeln S2 bis S4 behandeln (Abschnitt „Einheitliche
   Bauzeit“). Die Liste `belege_gegen_sql_vorher` aufheben.
2. **Migration 0189 einspielen.** Sie prüft die Live-Definitionen, vergleicht Kassen und Hochzeitskalender vor und nach
   der Umstellung und bricht bei jeder Abweichung ab.
3. `docs/sql/0189/02_nachher.sql` ausführen. Archiv und Marken sind leer, `strikt_seit` ist leer. **Liste
   `belege_gegen_sql` ansehen (S5):** Jedes dort genannte Dorf ohne aktive Quarantäne fiele mit der Veröffentlichung in
   die Quarantäne. Steht dort mehr als die bekannten historischen Fälle: nicht veröffentlichen, erst entscheiden.
4. **Server veröffentlichen.**
5. Prüflauf zuerst als Probelauf je Karte (`POST /api/public/wedding-audit {"realm":"europe"}`), Befunde ansehen.
6. Prüflauf einplanen: `POST /api/public/wedding-audit {"apply":true}`, stündlich oder täglich, mit dem Cron-Geheimnis
   wie `idle-sweep`.

Zwischen den Schritten läuft nie eine unverträgliche Kombination:

- **Neue Datenbank, alter Server** (zwischen 2 und 4): Die alten Buchungswege arbeiten unverändert weiter. Der alte
  Server kennt das Archiv noch nicht; eine Löschung in diesem Fenster wirkt für ihn wie bisher (im schlimmsten Fall eine
  Quarantäne, nie eine Geldänderung).
- **Erste Buchung des neuen Servers:** setzt `economy_sync_state.strict_since`. Ab dann verweigern die alten
  Buchungswege und direkte Steuerquittungen (`server outdated`). Alte und neue Serverfassung buchen nie nebeneinander.
- **Neuer Server, alte Datenbank** (falls der Code doch zuerst käme): Der Server erkennt die fehlende Tabelle
  `village_world_rev` und arbeitet wie bisher (alte Wege, kein Archiv). Der Prüflauf meldet dann einen Fehler statt
  eines Ergebnisses.
- **Rollback des Servers** nach Schritt 4: siehe Abschnitt „Rollback“. Ohne das Zurücksetzen von `strict_since` bucht
  die alte Fassung nichts mehr.

## Atomare Form der Migrationsdateien 0188 und 0189

Beide Dateien bestehen aus **genau einer Anweisung**: einem `DO`-Block, der den früheren Dateitext Byte für Byte
unverändert per `EXECUTE` ausführt. Grund: Eine Anweisung ist in PostgreSQL immer unteilbar – auch dann, wenn der
ausführende Kanal keine eigene Transaktion öffnet. Scheitert irgendeine Stelle, bleibt nichts zurück.

| Datei | frühere Fassung (SHA-256, jetzt der eingebettete Text) | atomare Fassung (SHA-256 der Datei, steht im Register) | Journal-Zeitpunkt |
| --- | --- | --- | --- |
| `0188_steingrube_umsetzen.sql` | `ba156e20d79a4c7bece0bc26b151dead413bd8cda94e430b770310d7e41b5614` | `6930af46deca6e1cf2e817e02b6ca88e2c6294cbe4a5a5c681fe212b3e066d30` | 1796380701635 |
| `0189_strassenarchiv_wirtschaftsintegritaet.sql` | `095fc4acfafa77725fe11413ddb4b63dc6520437cc6571e36355e65433820fb6` | `79619319095948d35690cb1680dc58e6b7924091170d07391e1b91c6abf97844` | 1796405371232 |

Journal (`meta/_journal.json`), Zeitpunkte und Reihenfolge sind unverändert. Weder die frühere Fassung noch die
Entwürfe der atomaren Fassung (nur im Branch von PR #121: 0188 `a15e5cc4…`, 0189 `c87de72f…`, `3169c435…` und `e3929e36…`) dürfen in einer dauerhaften
Datenbank eingespielt worden sein; `01_vorher.sql` (0188 und 0189) prüft alle Hashes und den Zeitpunkt.

Aufbau des Blocks (kein `EXCEPTION`-Teil, kein COMMIT/ROLLBACK/SAVEPOINT, keine Trennmarke des Migrationswerkzeugs):

1. Sperre `pg_advisory_xact_lock(hashtext('samenland-migration'))`, `lock_timeout` 5 s für diese Transaktion.
2. Wiederholungsschutz (siehe unten): „liegt vollständig in der erwarteten Fassung vor“ → Hinweis und Ende;
   „liegt gar nicht vor“ → weiter; alles andere → Abbruch mit Befund.
3. `EXECUTE` des früheren Dateitextes samt seinen eigenen Vor- und Nachprüfungen.
4. Nachprüfung mit denselben Kriterien. 0189 zusätzlich: `economy_integrity_check()` neun Zeilen ohne Befund,
   `strict_since` leer, Archiv leer.

### Wiederholungsschutz

**0188** gilt nur dann als eingespielt, wenn alle sechs Prüfpreise von `move_price` exakt stimmen: steingrube 50,
herbs 20, backhaus 50, school 100, belfry1 150, rank2 kein Preis. Ausgeführt wird nur aus dem Stand davor (steingrube
kein Preis, die übrigen fünf wie genannt). Jeder andere Stand bricht ab („0188: ABWEICHUNG“), nichts wird übersprungen.

**0189** prüft 32 Stellen gegen ihre erwartete **Fassung**, nicht nur auf Vorhandensein:

| Stellen | geprüft wird |
| --- | --- |
| 17 neue Funktionen | vollständige Signatur, Sprache, Flüchtigkeit, SECURITY DEFINER, Rückgabetyp, `search_path`, MD5 des Quelltextes, Ausführungsrechte von anon / authenticated / service_role, keine gleichnamige zweite Funktion |
| 3 Trigger | richtige Tabelle, richtige Triggerfunktion, Zeitpunkt und Ereignisse, eingeschaltet, die vollständige Definition (`pg_get_triggerdef`: Spaltenliste, Zeile/Anweisung, Übergangstabellen, WHEN-Bedingung, Argumente) und dazu die Katalogfelder für Argumente, Spaltenliste, WHEN-Bedingung, Constraint-Trigger, Aufschiebbarkeit, Übergangstabellen, Eltern-Trigger; kein gleichnamiger Trigger an anderer Tabelle |
| 6 Tabellen | Spalten (Name, Typ, NOT NULL, vollständiger Vorgabe-Ausdruck), vollständige Constraint-Definitionen (CHECK-Ausdrücke, Fremdschlüsselziele), vollständige Indexdefinitionen (Ausdrücke, Prädikate), Zeilensicherheit, Richtlinien (Befehl, Rollen, USING- und WITH-CHECK-Ausdruck), Tabellenrechte der drei Rollen |
| 5 umgestellte Funktionen | `road_done`, `village_civic_wealth`, `wedding_receipts_book`, `wedding_settle`, `wedding_quarantine_set`: Signatur, Eigenschaften und MD5 des Quelltextes der Fassung von 0189 |
| 1 Zulassung | die vollständige Definition der Prüfbedingung `wedding_quarantine_reason_check` (genau die fünf zugelassenen Gründe einschließlich `sql_divergent`), nicht nur das Vorkommen von `sql_divergent` |

- 32 passen → Hinweis, Ende, nichts getan.
- 32 fehlen (keine neue Stelle vorhanden, keine Funktion umgestellt, Zulassungsbedingung nicht in der neuen Fassung) → ausführen.
- alles andere → Abbruch „0189: TEILZUSTAND ODER ABWEICHUNG“ mit den betroffenen Stellen. Nichts wird ausgeführt,
  der Lauf scheitert, es entsteht kein Registereintrag. Ein unvollständiger oder abweichender Stand wird also nie
  als vollständig registrierbar behandelt.

Die erwarteten Werte stehen in der Migrationsdatei. Funktionen und Trigger werden über Katalogwerte verglichen, die
nicht von der Textausgabe einer PostgreSQL-Version abhängen (Quelltext wie geschrieben, Typnamen, Kennzeichen).
Vorgaben, Constraints, Indizes, Richtlinien und Triggerdefinitionen werden über die **vom Server ausgegebene
Definition** verglichen (`pg_get_expr`, `pg_get_constraintdef`, `pg_get_indexdef`, `pg_get_triggerdef`), mit leerem `search_path`, damit alle Namen
schemaqualifiziert und unabhängig von der Sitzung erscheinen; die Migration stellt den vorherigen `search_path`
danach wieder her. Diese Ausgabe ist auf PostgreSQL 16.15 ermittelt. **Ob PostgreSQL 17.11 dieselben Ausdrücke
zeichengleich ausgibt, ist nicht getestet.** Wiche die Ausgabe ab, scheitert die Nachprüfung nach der Ausführung, die
Migration nimmt alles zurück und bleibt blockiert, bis die erwarteten Werte für 17.11 bestätigt sind – es bleibt
kein Teilzustand. Nicht verglichen werden Eigentümer und Sequenzeinstellungen.

`docs/sql/0189/05_zustand.sql` (nur lesend) verwendet **dieselben Kriterien**: die Abfrage steht wortgleich in der
Migrationsdatei und im Skript (Test F3), dazu die sechs Prüfpreise und der Registereintrag. Urteile: „nicht
eingespielt“, „eingespielt und registriert“, „TEILZUSTAND“ (0188: „WIDERSPRUCH“), mit den abweichenden Stellen in
der Spalte `befund`. Das Skript ist für das Migrationsfenster gedacht: Ändert eine spätere Migration eine der 32
Stellen absichtlich, meldet es dort zu Recht eine Abweichung von der Fassung 0189.

Sonderfall: alle 32 Stellen passen, aber der Registereintrag fehlt (Abbruch zwischen Ausführung und Registrierung,
nur möglich, wenn der ausführende Kanal keine gemeinsame Transaktion benutzt). Das Skript meldet „TEILZUSTAND:
registriert=false, 32 von 32“. Ein erneuter Migrationslauf ändert dann nichts am Schema und trägt nur das Register
nach. Auch das entscheidet Stephan.

Der Registereintrag (`drizzle.__drizzle_migrations`) wird nicht von der Datei geschrieben, sondern vom
Migrationswerkzeug. Die installierte Fassung (drizzle-orm 0.45.4) führt alle ausstehenden Dateien und ihre
Registereinträge in einer gemeinsamen Transaktion aus.

Die Dateien nicht in mehrere Anweisungen teilen, keine Trennmarke einfügen, den eingebetteten Text nicht ändern.

### Nummernkonflikt mit PR #109 (Variante C)

Der offene, ungemergte PR #109 enthält auf seinem Branch eine andere Migration mit der Nummer 0188
(`0188_variante_c_schattenbetrieb.sql`, eigener Journal-Eintrag). Die Nummern 0188 (Steingrube) und 0189
(Straßenarchiv) sind vergeben und bleiben es. **Wird Variante C später wieder aufgenommen, muss ihre Migration auf die
dann nächste freie Nummer – nach heutigem Stand 0190 – umnummeriert werden:** Datei umbenennen, Journal-Eintrag mit
neuem `idx`/`tag` und einem `when` nach dem von 0189 (1796405371232), Verweise in Tests und Dokumentation anpassen.
PR #109 selbst ist nicht verändert; über Variante C ist damit nichts entschieden.

### Geprüft

`src/lib/migration-atomar-0188-0189.pg.test.ts` mit dem echten Drizzle-Migrator auf **PostgreSQL 16.15**: Form (F1),
unverändertes Journal (F2), gleiche Kriterien in Datei und Zustandsskript (F3), Einspielen mit den erwarteten
Registereinträgen (D1), absichtlicher Fehler am Ende von 0188 und von 0189, Ausführung ohne Transaktion,
Zeitüberschreitung, getrennte Verbindung, Fehler der eingebetteten Migration (E1–E5), Wiederholung und Reihenfolge
(W1, W2), fehlende und übrig gebliebene Stellen (W3, W6), alle Abweichungen der sechs Prüfpreise vor und nach 0188
(W4), 52 Arten abweichender Funktionen, Trigger, Trigger mit zusätzlicher oder veränderter WHEN-Bedingung, mit Argumenten, Spaltenliste oder anderer
Übergangstabelle, Tabellen (darunter veränderte CHECK-Bedingungen, Vorgaben, Indizes, Richtlinien), Umstellungen und Zulassungsbedingungen (W5), Zustandsskript und Vorprüfungen
(Z1, Z2). **Nicht geprüft:** PostgreSQL 17.11 (Produktion) und der Migrationsworker von Lovable selbst – ob er genau
diesen Drizzle-Code benutzt, ist nicht belegt.

## 730-Tage-Simulationen (Testebene 3)

Geprüft sind genau diese beiden Stände, jeweils in einem eigenen sauberen Arbeitsverzeichnis, ohne Ergebnisspeicher
(`SIM_CACHE=0`; es wurde kein Cache-Verzeichnis angelegt), auf derselben Maschine (Node v22.23.5, bun 1.4.4):

- PR: `995ad379ab7c16930bab670d954fed9717a97998`
- Basis (`main`, enthält PR #118 und #119): `2a715b0952398a045eb373fba1b62b9e61232640`

Kommandos, in beiden Verzeichnissen gleich:

```
SIM_CACHE=0 npx vitest run -c vitest.sim.config.ts                                             # = npm run test:sim
SIM_CACHE=0 SIM_JOBS=1 SIM_OUT=<aus>/money bun src/game/simulation/matrix.ts all all base 730
SIM_CACHE=0 SIM_JOBS=1 BUILT=1 SIM_OUT=<aus>/built bun src/game/simulation/matrix.ts regelmaessig all base 730
```

| Lauf | PR `995ad37` | Basis `2a715b0` | Vergleich |
|---|---|---|---|
| `npm run test:sim` (8 Dateien) | 65 von 65 | 65 von 65 | gleich |
| Geldmodell, 730 Tage, 5 Profile × 4 Satzungen × 3 Standorte | 60 von 60 gerechnet | 60 von 60 gerechnet | alle 60 Ergebnisdateien byteidentisch |
| Modell der gebauten Regeln, 730 Tage, Profil „Regelmäßig“ × 4 Satzungen × 3 Standorte | 12 von 12 gerechnet | 12 von 12 gerechnet | alle 12 Ergebnisdateien byteidentisch |

Jede Datei wurde Byte für Byte verglichen. Prüfsumme über alle Dateien eines Laufs (SHA-256 über die SHA-256 der
einzelnen Dateien in Namensreihenfolge), auf beiden Ständen gleich:

- Geldmodell: `36879c47437c16c5888dd39d3c297de9d64a7b0d7c6eb325f502505d6f0e2ab4` (19.556.191 Bytes)
- gebaute Regeln: `b56c11b2f5f83a5b42e737bea42405358a6c95b9cede665ecd611ff3cac18c91` (4.847.694 Bytes)

Jede Ergebnisdatei enthält die Tageszeilen und das vollständige Kassenbuch (jede Steuer-, Mitgift- und Kaufbuchung).
Geldmodell: 102.684.782 Mark Steuer, 17.124 Hochzeiten, 1.284.369 Mark Mitgift. Gebaute Regeln: 22.812.336 Mark
Steuer, 3.483 Hochzeiten, 272.019 Mark Mitgift. Es gibt **keine Abweichung** zwischen PR und Basis.

Grenze dieser Aussage: Das Simulationsmodell hat ein Dorf mit zwei Straßen zu Nachbarn in 15 Kacheln Entfernung und
löscht nie ein Dorf. Es zeigt, dass die Änderung die laufende Wirtschaft nicht bewegt. Archivierte Straßen und die
geänderte Bauzeit (ganze ungerade Entfernungen ab 17 Kacheln) kommen darin nicht vor; dafür stehen die Datenbanktests.
Das Modell der gebauten Regeln lief für eines der fünf Profile.

Ein früherer Vergleich gegen den älteren `main`-Stand `1123053` (vor #118 und #119) hatte dasselbe Ergebnis; maßgeblich
ist der hier beschriebene Lauf.

## Rollback

Zwei Stufen. Stufe 1 genügt in jedem realistischen Fall; Stufe 2 ist nur möglich, solange die Migration noch nicht
gewirkt hat. Beide Skripte liegen in `docs/sql/0189` und sind gegen echtes PostgreSQL getestet (M7, M8). Ausführen nur
durch Stephan.

### Stufe 1: Server zurücknehmen (`03_rollback_server.sql`)

Die Datenbank bleibt auf dem Stand von 0189. Die alte Server-Fassung arbeitet mit ihr wie bisher, sobald der Schalter
`economy_sync_state.strict_since` leer ist.

Reihenfolge (zwingend):

1. Prüflauf-Cron abschalten.
2. Vorherige Server-Fassung veröffentlichen. Abwarten, bis keine Instanz der neuen Fassung mehr antwortet. In dieser
   Zeit bucht niemand: die alte Fassung bekommt `server outdated`, der Kassenabgleich schlägt fehl, der Client zeigt
   keinen Kassenstand. Es geht kein Geld verloren.
3. Teil A des Skripts (nur lesend): Lage und Liste `rollback_quarantaene`.
4. Teil B: `UPDATE economy_sync_state SET strict_since = NULL`. Die eine schreibende Anweisung; sie ändert keinen
   Beleg, keinen Steuertag und keinen Kassenstand.
5. Teil C (nur lesend): `strikt_seit` muss leer sein und leer bleiben. Ist es nach einigen Minuten wieder gesetzt,
   antwortet noch eine neue Instanz: zurück zu Schritt 2.

Wird Teil B vor Schritt 2 ausgeführt, setzt die nächste geprüfte Buchung des neuen Servers den Schalter sofort wieder.
Alte und neue Fassung buchen deshalb nie nebeneinander.

Grenzen nach Buchungen über die neuen Funktionen:

- Diese Buchungen bleiben bestehen. Belege, Steuertage und Nachweise stehen in denselben Tabellen und im selben Format;
  die alte Fassung setzt die Kette fort (M5, M7). Nichts wird umgebucht.
- Die alte Fassung kennt das Straßenarchiv nicht. Jedes Dorf, das seit der Migration einen Straßennachbarn verloren hat
  und einen gebuchten Beleg im Zeitraum der archivierten Straße besitzt, rechnet sie zehn Wohlstandspunkte zu niedrig.
  Beim nächsten Kassenabgleich setzt sie es in die Quarantäne (`legacy_divergent`). Das ist der ursprüngliche Fehler,
  für genau die Dörfer der Liste `rollback_quarantaene`. Kein Geld ändert sich. Die Quarantäne bleibt auch nach einer
  erneuten Veröffentlichung, bis sie von Hand freigegeben wird.
- Die alte Fassung rechnet die Bauzeit wieder mit `Math.hypot`. Belege, die der neue Server im Fenster einer
  betroffenen Straße gebucht hat, führen bei ihr ebenfalls zur Quarantäne.
- Der Schutz vor Buchungen mit überholtem Weltstand entfällt wieder.
- Archiv, Marken, Protokoll und Prüfstand bleiben; der Trigger pflegt Archiv und Marken weiter. Quarantänen mit dem
  Grund `sql_divergent` bleiben bestehen und sperren auch bei der alten Fassung.

Erneut vorwärts: neuen Server wieder veröffentlichen. Seine erste geprüfte Buchung setzt den Schalter von selbst.

### Stufe 2: Migration zurücknehmen (`04_rollback_migration.sql`)

Stellt das Schema auf den Stand vor 0189 zurück: `road_done` (0029), der Straßenterm in `village_civic_wealth` (0046),
die drei alten Buchungsfunktionen ohne Sperre, der Quarantänegrund-Check ohne `sql_divergent`; alle Tabellen,
Funktionen und Trigger von 0189 entfallen. Im Test ist der Katalog danach identisch mit dem vor der Migration
(Funktionstexte, Rechte, Constraints, Trigger, Tabellen), und kein Datensatz ist berührt.

Voraussetzungen (V2 bis V5 prüft das Skript selbst und bricht sonst ab, ohne etwas zu ändern):

| | Voraussetzung |
|---|---|
| V1 | alte Server-Fassung veröffentlicht, Prüflauf-Cron abgeschaltet |
| V2 | `strict_since` ist leer (sonst zuerst Stufe 1) |
| V3 | `road_archive` ist leer |
| V4 | keine Quarantäne mit dem Grund `sql_divergent` |
| V5 | Kasse und SQL-Hochzeitskalender jedes Dorfs mit einer Straße sind danach dieselben wie davor |

**Grenze:** Sobald eine Straße archiviert ist, ist Stufe 2 gesperrt. Mit dem Archiv ginge die Straße endgültig
verloren, und das überlebende Dorf fiele in den ursprünglichen Fehler zurück. Dann bleibt nur der Weg nach vorn oder
die Wiederherstellung einer Datenbanksicherung, die auch alle Buchungen seit der Sicherung verwirft.

Verloren gehen bei Stufe 2 das Protokoll `integrity_events`, der Prüfstand und die Weltstand-Marken (bei Bedarf vorher
exportieren). Der Eintrag im Drizzle-Journal der Datenbank bleibt stehen; für ein erneutes Einspielen die
Migrationsdatei von Hand ausführen (sie ist wiederholbar, M8).

## Gleichzeitige Löschungen

Geprüft sind `abandon_village` und `purge_user_data` mit allen Tabellen, die sie löschen, den Fremdschlüsseln auf
`seeds` (`CASCADE`, `SET NULL`, ohne Aktion) und den Triggern auf diesen Tabellen.

- **Dorfsperren:** Der Archiv-Trigger nimmt sie in aufsteigender Reihenfolge der IDs, alle vor dem ersten Schreiben.
  Untereinander können sie nicht verklemmen (A14). Buchungen nehmen immer nur die Sperre eines Dorfs.
- **Inkonsistente Archivierung:** nicht möglich gefunden. Archiv und Marke entstehen in der Lösch-Transaktion; bricht
  sie ab, entfällt beides mit ihr. Je Paar gilt die früheste Entscheidung jeder Richtung, unabhängig von der
  Reihenfolge. Löschen zwei Nachbarn gleichzeitig, wartet der zweite an den gemeinsamen Straßenzeilen und sieht sie
  danach nicht mehr; sein Dorf nimmt die inzwischen angelegten Archivzeilen per `CASCADE` mit (A7, A11, A13).
- **Deadlock, schon heute möglich:** Zwei Dörfer, die einander besucht haben, werden gleichzeitig gelöscht. Jede
  Löschung löscht zuerst ihre Besuchszeilen und braucht am Ende die der anderen (`village_visits.visited_seed`,
  `ON DELETE SET NULL`). PostgreSQL bricht eine der beiden nach einer Sekunde ab (M6, ohne 0189).
- **Deadlock, neu mit 0189:** Zwei Dörfer ohne Straße zueinander, aber mit einem gemeinsamen Straßennachbarn, von
  denen nur eines das andere besucht hat. Die zweite Löschung wartet im Trigger auf die Dorfsperre des gemeinsamen
  Nachbarn, die die erste hält; die erste braucht am Ende die Besuchszeile der zweiten (A15). Vor 0189 lief diese
  Konstellation durch (M6).
- **Folge in beiden Fällen:** Eine Löschung wird als Ganzes zurückgerollt, die andere läuft durch und archiviert
  korrekt. Die abgebrochene lässt nichts zurück und gelingt bei der Wiederholung (A15). Der `idle-sweep` löscht
  nacheinander; gleichzeitig laufen Löschungen nur, wenn zwei Spieler im selben Moment aufgeben oder einer während
  des Sweeps.
- **Wer wiederholt die abgebrochene Löschung?** Nur einer der drei Wege tut es von selbst:

  | Weg | Bei Abbruch | Wiederholung |
  |---|---|---|
  | Inaktivitätsbereinigung (`idle-sweep` → `purge_user_data`) | Fehler wird protokolliert, der Lauf geht mit dem nächsten Konto weiter | **automatisch** beim nächsten täglichen Lauf. Das Login ist dann schon gelöscht (es wird vor den Daten entfernt); Dorf und Daten bestehen bis dahin unverändert weiter |
  | Kontolöschung (`deleteAccount` → `purge_user_data`) | Antwort `ok: false`; das Login bleibt, weil es erst nach den Daten gelöscht wird | **von Hand**: der Spieler löst die Kontolöschung erneut aus |
  | Dorf aufgeben (`abandon_village`, direkt vom Client) | Fehlermeldung im Dialog; der Dialog bleibt offen, das Dorf ist vollständig unverändert | **von Hand**: der Spieler bestätigt noch einmal. Es gibt keinen automatischen zweiten Versuch und keinen Hinweis, dass ein erneuter Versuch genügt |

  In diesem PR ist dazu nichts geändert und keine Härtung eingebaut (Entscheidung vom 05.12.2026).
- **Straßenentscheidung während einer Löschung:** Die Löschung scheitert am Fremdschlüssel und wird ganz
  zurückgerollt (A16), wie bisher.
- **Mögliche spätere Härtung (bewusst nicht Teil dieses PR):** eine gemeinsame Sperre als erste Anweisung beider
  Löschfunktionen. Sie würde Löschungen nacheinander ausführen und beide Deadlock-Fälle beseitigen, ändert aber die
  Löschfunktionen.

## Besitzerlose Dörfer im Prüflauf

- `seeds.user_id` darf leer sein (Dörfer aus der Zeit vor der Besitzbindung, Migration 0002). Kein Weg im Code setzt
  einen Besitzer nachträglich oder entfernt ihn: Ein Dorf entsteht mit Besitzer (Richtlinie) und verschwindet mit der
  Löschung als Zeile. Clients können `seeds` nicht ändern (keine UPDATE-Richtlinie), die Funktionen `rename_seed` und
  `update_mayor` ändern den Besitzer nicht. Ein Besitzerwechsel ist nur durch einen Handeingriff in der Datenbank möglich.
- Prüflauf und Sweep prüfen nur Dörfer mit Besitzer (wie schon der Sweep vor 0189).
- Ein Vermerk in `wedding_audit_retry` für ein Dorf ohne Besitzer wird **nicht gelöscht**. Er ruht, solange das Dorf
  keinen Besitzer hat, und wirkt wieder, sobald es einen bekommt (C8). `02_nachher.sql` zeigt solche Vermerke mit
  `ohne_besitzer = true`. `01_vorher.sql` zählt besitzerlose Dörfer und solche mit Hochzeitsbelegen.

## Die vier historischen Fälle

| Dorf | Seed-ID | Gebucht | Heutige Rekonstruktion |
|---|---|---|---|
| Thunis Hideout | `048e29db-1c34-4a72-b534-d7f777fa666a` | 68 M | 62 M |
| Starigard | `ce7d6d61-3fa1-426d-b5da-6a5351e702c9` | 56 M | 50 M |
| Antifanti | `d3a5c831-3ae7-4ae2-989a-52c444b23513` | 50 M | 44 M |
| Hinterwald | `1a691725-6bed-4a41-925b-0a28a3c3c0df` | 44 M | 38 M |

Alle vier weichen um sechs Mark ab, also um zehn Wohlstandspunkte. Sie sind bekannte historische Abweichungen aus der
Zeit vor 0189.

- Die Migration ändert an ihnen nichts: kein Beleg, keine Gutschrift, keine Freigabe, keine Nachbuchung. Das Archiv
  startet leer; die verlorenen Straßen sind gelöscht und lassen sich nicht automatisch rekonstruieren.
- Thunis, Starigard und Antifanti bleiben in Quarantäne.
- Hinterwald hat noch keinen Quarantänedatensatz, weil der Besitzer inaktiv war. Der erste Prüflauf mit `apply` findet
  den Fall und setzt die Quarantäne (`legacy_divergent`, Index 0). Der Probelauf vorher zeigt ihn als Befund.
- Über jede Maßnahme, die Geld oder Belege ändert, entscheidet Stephan gesondert. Eine belegte Straße könnte später als
  Archivzeile nachgetragen werden (nur als eigene Migration, nur mit Freigabe); dann stiege die Kasse des Dorfs um die
  sechs Mark.

Die Fälle sind als Regressionstest nachgebaut (`strassenarchiv-0189.pg.test.ts`, H1): gebuchter und rekonstruierter
Wert wie in der Produktion, Befund, Sperre, Protokoll — und danach unverändert.

## Verbleibende Risiken und offene Punkte

- **Vergangene Löschungen** heilt das Archiv nicht. Weitere latente Fälle wie Hinterwald findet der Prüflauf; sie
  fallen dann in Quarantäne.
- **Erster Prüflauf:** Er kann Dörfer in Quarantäne setzen, die bisher unbemerkt abwichen (auch `sql_divergent`).
  Deshalb zuerst der Probelauf.
- **Dauer der Migration:** Die Selbstprüfung rechnet für jedes Dorf mit einer Straße Kasse und Hochzeitskalender
  zweimal. Bei sehr vielen Dörfern kann das Minuten dauern.
- **Steuertage vor einer Löschung, die noch nicht gebucht waren,** werden weiter mit der heutigen Karte bemessen
  (Kacheln, Handel). Das Archiv erhält Wohlstand und Infrastruktur, nicht die Kartengeometrie. Gebuchte Tage bleiben.
- **Anzeige fremder Dörfer im Client** ohne deren archivierte Straßen (siehe Zugriff).
- **Teil-Löschungen von Hand** in `first_roads` (nur eine Richtung oder eine Dublette) sind jetzt abgelehnt.
- **Steuerzeilen von Hand ändern** (`UPDATE tax_receipts`) ist ab der ersten geprüften Buchung abgelehnt, wie zuvor
  schon das direkte Anlegen. Eine spätere Korrektur bräuchte eine eigene Migration.
- **Bauzeit im Server-Code:** Für Risiko 2 gibt es keine automatische Sperre der Veröffentlichung, nur die Prüfskripte
  und die Stopp-Regeln. Ob die produktive Laufzeit `Math.hypot` wie Node 22 rundet, ist nicht belegt; die Liste
  `belege_gegen_sql` hängt davon nicht ab.
- **Dauerhaft fehlschlagende Prüfung:** Ein Dorf, dessen Prüfung immer scheitert, bleibt in `wedding_audit_retry`
  (Versuche zählen hoch) und wird bei jedem Lauf wieder geprüft. Es gibt keine automatische Eskalation; der Lauf
  antwortet mit 409 und `02_nachher.sql` zeigt die offenen Vermerke.
- **Rang-Zertifikate** tragen keine Weltstand-Marke (siehe „Alle Buchungswege“).
- **Gleichzeitige Löschungen:** 0189 fügt eine Deadlock-Konstellation hinzu (gemeinsamer Straßennachbar, einseitiger
  Besuch). Folge ist eine sauber abgebrochene Löschung, keine Inkonsistenz. Siehe „Gleichzeitige Löschungen“.
- **Rollback:** Nach der ersten archivierten Straße lässt sich die Migration nicht mehr zurücknehmen; ein
  Server-Rollback setzt die betroffenen Dörfer in Quarantäne. Siehe „Rollback“.
- **Datenbanktests außerhalb dieser Änderung:** Auf `main` (`2a715b0`) schlagen drei Datenbanktests ohne diese Änderung
  genauso fehl (`paket-c.pg.test.ts` C-R, `stiftung.pg.test.ts` S4 und K5). Sie sind hier nicht behoben.
