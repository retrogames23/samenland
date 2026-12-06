# Migration 0193 – vier historische Hochzeitsabweichungen

**Stand: am 06.12.2026 um 12:59:30 UTC über die Begleitmigration 0194 in Produktion eingespielt und nachgeprüft**
(Produktions-ID 195; vorher viermal `davor`, nachher viermal `danach`, Kassen zum Snapshot 253 / 277 / 484 / 480, vier
Archivzeilen, vier Freigaben, Integrität neunmal 0). **Nicht erneut einspielen.** Über eine Veröffentlichung der
Anwendung sagt das nichts. Der Text unten beschreibt die Migration so, wie sie vorbereitet wurde; der Kommentar im Kopf
der SQL-Datei („NICHT eingespielt“) bleibt stehen, weil eine eingespielte Datei nie mehr geändert wird. Ablauf:
`docs/lovable-datenbankmigrationen.md`.

Dateien: `drizzle/migrations/0193_hochzeit_archiv_vier_doerfer.sql` (die Korrektur), `docs/sql/0193/01_zustand.sql` (nur
lesend, vor und nach dem Einspielen), `docs/sql/0193/02_ruecknahme_entwurf.sql` (Entwurf, kein Teil des Journals),
`src/lib/hochzeit-archiv-0193.pg.test.ts` mit `hochzeit-archiv-0193.fixture.json` (Test gegen echtes PostgreSQL).

## 1. Worum es geht

Vor Migration 0189 löschte die Aufgabe eines Dorfs auch die Straßenzeilen seiner Nachbarn. Vier Dörfer haben deshalb je
einen gebuchten Hochzeitsbeleg, dessen Mitgift sechs Mark über der heutigen Rechnung liegt. Der Server erkennt das
(`legacy_divergent`), sperrt das Dorf, bucht keine Steuern mehr, und der Spieler sieht 0 Mark.

0193 trägt je Dorf **eine** Zeile in `road_archive` ein und gibt danach die Quarantäne frei:

| Dorf | Dorf-ID | Archivzeile von (UTC) | bis (UTC) | Beleg | Kasse zum Snapshot |
|---|---|---|---|---|---|
| Thunis Hideout | `048e29db-1c34-4a72-b534-d7f777fa666a` | 2026-12-01 03:06:59.922 | 03:06:59.923 | Index 1: 68 statt 62 | 474 → 480 |
| Starigard | `ce7d6d61-3fa1-426d-b5da-6a5351e702c9` | 2026-11-23 22:19:53.546 | 22:19:53.547 | Index 0: 56 statt 50 | 413 → 484 |
| Antifanti | `d3a5c831-3ae7-4ae2-989a-52c444b23513` | 2026-11-22 14:31:04.483 | 14:31:04.484 | Index 0: 50 statt 44 | 194 → 253 |
| Hinterwald | `1a691725-6bed-4a41-925b-0a28a3c3c0df` | 2026-11-26 12:07:19.724 | 12:07:19.725 | Index 0: 44 statt 38 | 271 → 277 |

Die Intervalle sind die engsten, die die Belege stützen: Belegzeitpunkt bis eine Millisekunde danach. Sie sind
**keine** Rekonstruktion der tatsächlichen Lebensdauer der Straßen; die ist nicht belegbar.

## 2. Was bewiesen ist, was im Repository steht, was Schlussfolgerung ist

**Bewiesen (Phase 3, `samenland-beweisauswertung-phase3.zip`, Produktionssnapshot 2026-12-06 09:20:13.425081 UTC,
PostgreSQL 17.11, unveränderte Beweisskripte):**

- In jedem der vier Dörfer erklärt genau eine zusätzliche fertige Straße zum Belegzeitpunkt alle gebuchten Belege.
- Mit der Archivzeile stimmen alle fünf gebuchten Belege in Zeitpunkt und Mitgift, bei Thunis auch der gespeicherte
  Folgetermin (`next_at` 2026-12-06 16:06:59.922).
- Kassen zum Snapshot: 474 → 480, 413 → 484, 194 → 253, 271 → 277. Bei Starigard und Antifanti enthält die Differenz
  die Folgehochzeit, die mit der Straße schon vor dem Snapshot liegt (65 bzw. 53 Mark); ohne Straße käme sie Stunden
  später. Der **bleibende** Unterschied ist in allen vier Dörfern 6 Mark (am 08.12. 12:00 und am 20.12. genau 6).
- Das weiteste zulässige Intervall (bis zur Erkennung der Quarantäne) ergibt dieselben Kalender und Kassen.
- Nicht belegbar: Partnerdorf, tatsächliche Bau- und Löschzeit der Straße.

**Aus dem Repository und dem Export (Stand `main` 0e59cbb, Export vom 06.12.2026):**

- Zum Zeitpunkt des Exports stand die Produktion bei Migration 0190. Seither ist 0191 eingespielt und nachgeprüft
  (06.12.2026, Begleitmigration `0192_apply_0191_aufgabe_sperre.sql`); deshalb trägt diese Korrektur die Nummer 0193.
- 0191 (`0191_aufgabe_sperre.sql`) ändert nur `abandon_village` und `purge_user_data` (Dorfaufgaben nacheinander). Es
  berührt weder Quarantänen noch Archiv noch Abrechnung und schafft keine Voraussetzung für 0193 – es steht aber im
  Journal davor und wird deshalb vor 0193 ausgeführt.
- Die zehn Funktionen, auf die sich 0193 stützt (`village_balance`, `village_balance_walk`, `village_wedding_list`,
  `village_civic_wealth`, `village_raid_list`, `wedding_receipt_diff`, `wedding_quarantine_release`,
  `wedding_lock_key`, `road_archive_guard`, `economy_integrity_check`), sind in der Produktion laut Export Zeichen für
  Zeichen die des Repositorys (Prüfsummen in `01_zustand.sql`, Ergebnis 3).
- Produktionsabweichungen: `village_raids` und `village_tax_pop` haben in der Produktion andere Rümpfe;
  `seeds_x_check`/`seeds_y_check` erlauben dort `< 1024`. 0193 legt keine Funktion an, ändert keine, fasst `seeds`
  nicht an – **nichts davon wird überschrieben**. Die beiden Funktionen sind über `village_balance_walk` →
  `village_balance_legacy` erreichbar, aber nur für die Zeit vor dem 12.11.2026; alle vier Dörfer sind später gegründet
  (Wert dort: das Startkapital 160). Phase 3 und die Probe unten liefen mit den Produktionsrümpfen, der Repository-Test
  mit denen des Repositorys – dieselben Differenzen.
- `road_archive` zählt nur für das eigene Dorf (`seed_id`); Zeilen sind unveränderlich und nur mit dem Dorf löschbar
  (`road_archive_guard`). Quarantänezeilen sind nach der Freigabe unveränderlich (`wedding_quarantine_guard`).
- Eine Freigabe allein nützt nichts: Der nächste Abgleich sperrt wieder. Die Archivzeile allein nützt auch nichts: Der
  Abgleich bricht ab, solange eine Quarantäne aktiv ist. Es braucht beides, plus die Weltstand-Marke
  (`village_world_rev`, Integritätsprüfung `archiv_ohne_marke`).
- Die Produktion hat keinen Schreibweg außer Migrationen.

**Schlussfolgerungen (lokal geprüft, nicht in der Produktion):**

- Archivzeile + Weltstand-Marke + Freigabe genügen. Der echte Servercode (`planReceipts`, `settleWeddings`,
  `calculateTreasury`) findet danach keine Abweichung mehr, bucht die Folgehochzeiten zu den belegten Zeitpunkten und
  die offenen Steuertage (sieben je Abgleich, der Client gleicht weiter ab, bis alles gebucht ist).
- SQL-Kalender und TypeScript-Kalender stimmen nach der Korrektur für alle vier Dörfer überein – getrennt geprüft.
- **Steuern:** Die Bemessung liest die Archivzeile nicht, aber den Hochzeitskalender: Eine Hochzeit bringt Freude (an
  dem Tag keine Krankheit). Verschiebt sich eine Folgehochzeit, kann sich der Krankheitsabzug **einzelner späterer**
  Steuertage um wenige Mark ändern (im Test: Starigard vier Tage um ±2 bis ±3, Antifanti ein Tag um +1). Einwohner,
  Haushalte und Bemessung ändern sich nie; kein Tag vor der ersten verschobenen Hochzeit ändert sich; gebuchte
  Steuertage werden nie neu bemessen.

## 3. Was die Migration tut

Eine einzige `DO`-Anweisung (wie seit 0188), ohne `EXCEPTION`-Teil: Jeder Fehler nimmt alles zurück. Je Dorf, in fester
Reihenfolge, unter derselben Dorfsperre wie Buchung und Abgleich:

1. **Vorprüfung** – exakt der belegte Zustand: die gebuchten Belege genau die belegten (Index, Zeitpunkt, Mitgift,
   Version, Folgetermin), keine Archivzeile, genau eine aktive Quarantäne `legacy_divergent` mit dem belegten Index,
   genau eine Abweichung gegen den Kalender der Datenbank (gleicher Zeitpunkt, die heutige Mitgift).
2. **Archivzeile** eintragen, **Weltstand-Marke** erhöhen.
3. **Nachprüfung** – kein gebuchter Beleg weicht mehr ab; der gespeicherte Folgetermin ist der des Kalenders; die Kasse
   zum Snapshot-Zeitpunkt steigt genau um 6 / 71 / 59 / 6 Mark; die heutige Kasse ändert sich höchstens um die Änderung
   des Kalenders und nie nach unten.
4. **Freigabe** der Quarantäne über `wedding_quarantine_release` mit Stephans Wortlaut:
   „Fachliche Freigabe durch Stephan; technische Ausführung mit Migration 0193. Beweisauswertung Phase 3 vom 06.12.2026: Zum Belegzeitpunkt zählte eine inzwischen verlorene fertige Straße.“
5. Am Ende die Integritätsprüfung der Wirtschaft: neun Zeilen, alle 0.

Zustände je Dorf:

| Zustand | Wirkung |
|---|---|
| Dorf fehlt (frische Datenbank, inzwischen aufgegeben) | übersprungen, Hinweis |
| exakt wie belegt | korrigiert |
| genau diese Archivzeile **und** die Freigabe dieser Migration vorhanden | nichts getan – auch wenn seither regulär weitergebucht wurde (zweiter Lauf durch das Werkzeug) |
| alles andere | Abbruch; **nichts** wird geändert, auch nicht an den anderen drei Dörfern |

Sie ändert keinen Hochzeitsbeleg, keine Steuerquittung, keine Funktion, keine Tabelle, kein anderes Dorf und bucht
selbst nichts.

## 4. Reihenfolge (Plan; ausgeführt am 06.12.2026)

> Historie. Die Schritte 1 bis 5 sind erledigt (siehe Stand im Kopf); nichts davon erneut ausführen.

1. Fachliche Freigabe durch Stephan – erteilt am 06.12.2026 (Abschnitt 8).
2. 0191 getrennt davor – erledigt am 06.12.2026 (Begleitmigration 0192, nachgeprüft). Vor dem Lauf von 0193 muss sie
   die **einzige** ausstehende Migration sein; jede weitere ausstehende bedeutet STOPP.
3. Unmittelbar vor 0193: `01_zustand.sql` lesend ausführen. Erwartet: viermal `davor`, alle Funktionen `gleich`,
   Integrität neunmal 0. Ergebnis sichern. Bei `abweichend` oder `ANDERS`: nicht einspielen.
4. 0193 einspielen: Lovable legt eine Begleitmigration `SELECT 1;` an (ihre Nummer ergibt sich dann, voraussichtlich
   0194). Die Hinweise des Laufs sichern (Archivzeilen-IDs).
5. `01_zustand.sql` erneut. Erwartet: viermal `danach` bzw. `danach (regulär weitergebucht)`.
6. Abnahme nach Abschnitt 5.

Kein eigener Admin-Aufruf: Eine dauerhafte Funktion, die Archivzeilen einträgt, wäre eine Funktion, die Geld erzeugen
kann. Eine einmalige, im Journal registrierte Migration mit festen vier Dorf-IDs ist kleiner und nachvollziehbar.

**Risiko des Abbruchs:** Weicht ein Dorf beim Einspielen vom belegten Zustand ab (etwa weil es inzwischen eine weitere
Straße verloren hat und dadurch eine reguläre Archivzeile trägt), bricht 0193 ganz ab. Nichts ist dann geändert, aber
die Migration bleibt offen und blockiert spätere Migrationen, bis entschieden ist. Deshalb Schritt 3 unmittelbar davor.

## 5. Abnahme – erwartete Ergebnisse

> Stand 06.12.2026: Die Punkte, die unmittelbar nach dem Lauf prüfbar sind, hat die Nachkontrolle bestätigt
> (Archivzeilen, Freigaben, unveränderte Belege, `kasse_snapshot`, Integrität). **Noch offen** ist die Kontrolle nach
> dem ersten regulären Abgleich jedes Dorfs (Folgehochzeiten und Steuertage gebucht, keine neue Quarantäne) sowie die
> Kalenderkontrolle am 08.12. und 20.12.

Unabhängig vom Tag der Ausführung:

- Je Dorf genau eine Archivzeile mit dem Intervall aus Abschnitt 1; in `road_archive` sonst nichts Neues.
- Quarantänen der vier Dörfer freigegeben, Begründung im festgelegten Wortlaut (Abschnitt 3); keine aktive
  Quarantäne. Quarantänen anderer Dörfer unverändert (Ergebnis 2 von `01_zustand.sql`: Prüfsummen „andere“ gleich).
- Die fünf ursprünglichen Belege unverändert: Thunis 0 (16.11. 14:06:59.922, 38) und 1 (01.12. 03:06:59.922, 68,
  Folgetermin 06.12. 16:06:59.922), Starigard 0 (23.11. 22:19:53.546, 56), Antifanti 0 (22.11. 14:31:04.483, 50),
  Hinterwald 0 (26.11. 12:07:19.724, 44). `belege_fremd = 0` bis zum ersten Abgleich, `abweichende_belege = 0` immer.
- `kasse_snapshot` unmittelbar nach dem Einspielen: 480 / 484 / 253 / 277. (Später gebuchte Steuertage, die vor dem
  Snapshot liegen, erhöhen diesen Wert – deshalb sofort messen.)
- Kalender (UTC) mit Archivzeile, getrennt in SQL (`kalender_bis_in_14_tagen`) und – über die gebuchten Belege – im
  Server:
  - Thunis: 06.12. 16:06:59.922 (62), 12.12. 05:06:59.922 (62), 17.12. 09:06:59.922 (62)
  - Starigard: 06.12. 02:19:53.546 (65), 11.12. 20:19:53.546 (65), 17.12. 02:19:53.546 (65)
  - Antifanti: 06.12. 05:31:04.483 (53), 13.12. 01:31:04.483 (53), 19.12. 04:31:04.483 (53)
  - Hinterwald: 11.12. 16:07:19.724 (47), 19.12. 02:07:19.724 (47) – unverändert gegenüber heute
- Bleibender Unterschied 6 Mark je Dorf am 08.12. und 20.12.: Das ist ein Vergleich mit dem Kalender **ohne**
  Archivzeile. In der Produktion gibt es nach der Korrektur keine zweite Welt zum Vergleichen; der Nachweis ist lokal
  geführt (Phase 3, Test K) und in der Produktion über die Kalenderzeitpunkte und Mitgiften oben abzunehmen.
- Nach dem ersten Abgleich jedes Dorfs (Spieler online oder der serverseitige Lauf): fällige Folgehochzeiten als Belege
  zu genau diesen Zeitpunkten und Mitgiften; Steuertage bis zum heutigen Tag gebucht (höchstens sieben je Abgleich);
  der Spieler sieht wieder seine Kasse; keine neue Quarantänezeile.
- Integritätsprüfung: neun Zeilen, alle 0.

Zusätzliche Absicherung für den TypeScript-Kalender: Der Server schreibt Belege aus seinem eigenen Kalender, die
Datenbank prüft sie beim Buchen gegen ihren. Weichen die beiden nach der Korrektur doch ab, entsteht kein falscher
Beleg, sondern eine neue Quarantäne (`sql_divergent` oder `legacy_divergent`) – sichtbar in `01_zustand.sql` als
„danach, aber wieder auffällig“. Lokal stimmen beide überein (echter Servercode gegen die Kopie des Snapshots).

## 6. Rücknahme

> Stand 06.12.2026: Der Lauf war erfolgreich. Es gelten nur noch die beiden letzten Fälle (vor bzw. nach dem ersten
> Abgleich eines Dorfs).

- **Während des Einspielens:** Jeder Fehler nimmt alles zurück (eine Anweisung).
- **Danach, solange ein Dorf noch nicht wieder abgeglichen hat:** `02_ruecknahme_entwurf.sql` stellt den Zustand vor
  0193 her – Archivzeile gelöscht (der Schutz-Trigger wird innerhalb der Anweisung aus- und wieder eingeschaltet),
  Weltstand-Marke erhöht, neue aktive Quarantäne über die reguläre Funktion. Die von 0193 freigegebene Quarantänezeile
  bleibt als Geschichte stehen. Die Archivzeile ist eindeutig bestimmt durch Dorf-ID und Intervall; ihre ID steht im
  Hinweis des Laufs. In der Produktion wäre das eine eigene Migration mit eigener Freigabe. Realistisch ist dieses
  Fenster kurz: Ein Dorf mit aktivem Spieler gleicht binnen Minuten ab.
- **Nachdem ein Dorf wieder gebucht hat:** keine automatische Rücknahme; der Entwurf verweigert und ändert nichts. Die
  seither gebuchten Folgehochzeiten stehen unter dem Kalender **mit** Archivzeile. Löscht man die Zeile, weichen sie
  selbst ab (anderer Zeitpunkt, anderer Folgetermin): Das Dorf wäre wieder gesperrt, mit mehr abweichenden Belegen als
  vorher, die Steuern stünden wieder. Belege und Steuerquittungen werden nie gelöscht; seither gebuchte Steuertage
  bleiben gültig. Eine solche Rücknahme ist keine Wiederherstellung, sondern eine bewusste erneute Sperre – nur auf
  Stephans gesonderte Entscheidung, als eigene Migration.
- **Zu dokumentieren:** Ergebnis von `01_zustand.sql` vor und nach 0193, die Hinweise des Laufs (Archivzeilen-IDs,
  Quarantäne-IDs, Kassen), Zeitpunkt der Freigabe, vor einer Rücknahme zusätzlich je Dorf alle Belege und Steuertage,
  die seit der Freigabe dazugekommen sind.

## 7. Lokale Prüfungen

- Kopie des Produktionssnapshots, PostgreSQL 17.11 (lokale Wegwerf-Datenbank, danach gelöscht): 0193 in einer
  verworfenen Transaktion – „4 korrigiert“, Kassen zum Snapshot 474 → 480, 271 → 277, 413 → 484, 194 → 253; zweiter
  Lauf „4 bereits korrigiert“; Rücknahme-Entwurf „4 zurückgenommen“; danach wieder der Ausgangszustand.
- Echter Servercode gegen diese Kopie: ohne Archivzeile genau die vier Produktionsquarantänen (Thunis Index 1, Felder
  Mitgift und Folgetermin; die anderen Index 0, Feld Mitgift); mit ihr keine, TypeScript-Kalender gleich SQL-Kalender.
- `src/lib/hochzeit-archiv-0193.pg.test.ts` (PostgreSQL 16.15 und 17.11): Form; leere Datenbank; Zustand davor;
  Korrektur mit allen Abnahmewerten in SQL und TypeScript; fünf Nachbardörfer und ein unbeteiligtes gesperrtes Dorf
  unverändert; Steuerbemessung; zweiter Lauf; regulärer Abgleich danach; fehlendes Dorf; elf abweichende
  Ausgangszustände (jeweils Abbruch ohne jede Änderung); Fehler nach drei korrigierten Dörfern (alles zurück);
  Rücknahme-Entwurf vor und nach dem ersten Abgleich.
- Die Testdaten sind auf das reduziert, was den Hochzeitskalender bestimmt; Nachbarn und Besitzer tragen künstliche
  Kennungen, Kaufpreise fehlen. Die Kassen im Test sind deshalb nicht die Produktionskassen, ihre Änderung ist es.

Grenze dieser lokalen Prüfungen: Sie liefen nicht in der Produktion. Der Produktionslauf und seine Nachkontrolle sind
im Kopf dieses Dokuments und in `docs/lovable-datenbankmigrationen.md` festgehalten. Der veröffentlichte Stand von
Server und Client war von hier aus nicht prüfbar.

## 8. Entscheidungen (Stephan, 06.12.2026)

1. Das Intervall von einer Millisekunde ist ausdrücklich die technische Repräsentation des bewiesenen Straßenbestands
   zum Hochzeitszeitpunkt, keine Behauptung über die tatsächliche Lebensdauer der Straße.
2. Die finanzielle Wirkung ist akzeptiert: bleibend +6 Mark je Dorf, frühere Folgehochzeiten in drei Dörfern, geringe
   Verschiebungen einzelner künftiger Steuerbemessungen.
3. 0191 wird getrennt vor der Korrektur ausgeführt (geschehen am 06.12.2026).
4. Bei jedem abweichenden Dorfzustand bricht die gesamte Migration ab.
5. Die Freigabebegründung hat den Wortlaut aus Abschnitt 3. Er nennt „Migration 0193“ – die fachliche
   Korrekturmigration, nicht die Begleitmigration 0192 (von Stephan am 06.12.2026 so bestätigt).

Eingespielt mit Stephans ausdrücklicher Freigabe am 06.12.2026 (siehe Kopf). Offen: die Kontrolle nach dem ersten
Abgleich der vier Dörfer (Abschnitt 5).
