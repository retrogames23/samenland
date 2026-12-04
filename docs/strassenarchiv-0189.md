# Straßenarchiv, Buchungssicherheit und Hochzeitsintegrität (Migration 0189)

Stand: vorbereitet, **nicht eingespielt und nicht veröffentlicht**. Einspielen und Veröffentlichen nur nach Stephans
ausdrücklicher Freigabe.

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

Das ändert die Bauzeit bestehender Straßen nur bei den oben genannten Entfernungen, und dort um eine Stunde:

- in der Datenbank bei ganzen Entfernungen 17, 21, 25, 29 … Kacheln (bisher eine Stunde weniger),
- im Server-Code nur bei den Abständen 20/99 und 45/108 Kacheln (bisher eine Stunde weniger).

Schutz: Die Migration vergleicht Kasse und SQL-Hochzeitskalender jedes Dorfs mit einer Straße vor und nach der
Umstellung und **bricht ab, ohne etwas zu ändern**, wenn sich ein Wert bewegen würde. Für den Server-Code zeigt die
Vorabprüfung (`docs/sql/0189/01_vorher.sql`, Zeilen `bauzeit_ts`), ob eine gebuchte Hochzeit im geänderten Fenster liegt.

### B Buchungssicherheit

`village_world_rev(seed_id, rev)` ist die Weltstand-Marke je Dorf (fehlende Zeile = 0). Der Archiv-Trigger erhöht sie
für beide Dörfer jedes gelöschten Paars, auch bei unfertigen Straßen.

- Der Server liest die Marken **vor** allen Wirtschaftsdaten und noch einmal danach; hat sich etwas geändert, liest er
  neu. Das Archiv wird nach `first_roads` gelesen.
- Jede Buchung nennt die Marke, mit der gerechnet wurde: `wedding_settle_v2`, `wedding_receipts_book_v2`,
  `wedding_quarantine_set_v2`, `tax_receipts_book`. Sie nehmen die Dorfsperre (`wedding_lock_key`, wie bisher) und
  vergleichen. Weicht die Marke ab: `economy world stale`, nichts wird geschrieben, der Server lädt neu und rechnet
  einmal neu (`calculateTreasury`).
- Der Archiv-Trigger nimmt dieselbe Dorfsperre für jedes betroffene Dorf, in aufsteigender Reihenfolge der IDs.
  Buchung und Löschung laufen damit nacheinander: Bucht die Hochzeit zuerst, liegt `ended_at` danach. Löscht das Dorf
  zuerst, wird die mit altem Stand gerechnete Buchung abgelehnt.
- Steuerquittungen bucht der Server nicht mehr direkt, sondern über `tax_receipts_book` (Sperre, Marke, Quarantäne;
  bestehende Tage bleiben unangetastet; ein Tag, dessen Bemessungszeitpunkt nach der Datenbankuhr liegt, wartet auf den
  nächsten Abgleich).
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

`integrity_events` ist das dauerhafte Protokoll für die Administration (lesbar für `service_role` und Administratoren):
`wedding_divergence`, `wedding_sql_divergence`, `quarantine_write_failed`, `audit_error`, `world_stale`.

`economy_integrity_check()` ist die nur lesende Kontrolle (jede Zeile muss `fehler = 0` melden).

## Dateien

Migration: `drizzle/migrations/0189_strassenarchiv_wirtschaftsintegritaet.sql` (Journal-Eintrag 189).

Server und Spielregeln: `src/game/world.ts` (`roadHours`, `isqrt`, `roadKinetics`, `CivicRoad`), `src/game/prosperity.ts`
(`civicRoadCounts`), `src/game/weddings.ts` (Cache-Schlüssel), `src/game/economy-world.ts` (`roadArchive`, `worldRev`),
`src/game/civic-roads.ts`, `src/lib/treasury.server.ts`, `src/lib/wedding-audit.server.ts`,
`src/routes/api/public/wedding-audit.ts`, `src/lib/encounter.server.ts`, `src/components/Game.tsx`.

Tests: `src/lib/strassenarchiv-0189.pg.test.ts` (echtes PostgreSQL), `src/game/strassenarchiv.test.ts`,
`src/lib/wedding-audit.test.ts`, `src/lib/treasury-pagination.test.ts`, `src/lib/pg-supabase.testkit.ts`.

Prüfpaket: `docs/sql/0189/01_vorher.sql`, `docs/sql/0189/02_nachher.sql` (beide nur lesend).

Die generierten Supabase-Typen (`src/integrations/supabase/types.ts`) sind nicht von Hand geändert; die neuen Tabellen
und Funktionen ruft nur der Server auf (untypisiert, wie schon `wedding_quarantine`). Lovable erzeugt die Typen nach
dem Einspielen neu.

## Veröffentlichung: Voraussetzungen und Reihenfolge

1. `docs/sql/0189/01_vorher.sql` ausführen (nur lesend). Alle Zeilen `pruefung` müssen `ok = true` zeigen.
   - Zeilen `bauzeit_sql` mit `belege_im_fenster > 0`: Die Migration würde von selbst abbrechen. Befund melden.
   - Zeilen `bauzeit_ts` mit `belege_im_fenster > 0`: **nicht veröffentlichen**, erst entscheiden — das Dorf fiele
     sonst nach der Veröffentlichung in die Quarantäne.
2. **Migration 0189 einspielen.** Sie prüft die Live-Definitionen, vergleicht Kassen und Hochzeitskalender vor und nach
   der Umstellung und bricht bei jeder Abweichung ab.
3. `docs/sql/0189/02_nachher.sql` ausführen. Archiv und Marken sind leer, `strikt_seit` ist leer.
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
- **Rollback des Servers** nach Schritt 4: vorher von Hand `UPDATE economy_sync_state SET strict_since = NULL` (nur mit
  Freigabe), sonst bucht die alte Fassung nichts mehr.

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
- **Datenbanktests außerhalb dieser Änderung:** Auf `main` schlagen drei Datenbanktests schon vor dieser Änderung fehl
  (`paket-c.pg.test.ts` C-R, `stiftung.pg.test.ts` S4 und K5). Sie sind hier nicht behoben.
