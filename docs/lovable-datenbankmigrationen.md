# Datenbankmigrationen über Lovable – verbindlicher Ablauf

Für jede ChatGPT- und Claude-Instanz, die an Migrationen dieses Projekts arbeitet: **vor jeder Datenbankarbeit lesen.**
Über jeden Schritt in der Produktion entscheidet Stephan; ausgeführt wird er von Lovable. Agenten ohne Lovable-Zugang
bereiten vor und prüfen, sie spielen nichts ein.

Quellen dieser Seite: die Auskünfte von Lovable zum eigenen Workflow, die Auskunft des Lovable-Supports vom 07.12.2026
(Abschnitt 7) und die abgenommenen Produktionsläufe vom 05.12. bis 07.12.2026 (Abschnitt 5). Was darüber hinausgeht,
ist hier nicht behauptet.

Jede Aussage dieser Seite gehört zu einer von vier Arten; wo es darauf ankommt, steht die Art dabei:

| Art | Bedeutung |
|---|---|
| Lovable-Support bestätigt | Auskunft von Lovable, von uns nicht nachgemessen |
| lokal verifiziert | im Repository oder auf einer lokalen Datenbank nachgeprüft (Tests, Dateien, Hashes) |
| produktiv durch Nachprüfung bestätigt | nur lesende Abfrage in der Produktion, ausgeführt von Lovable |
| nicht einsehbar / nicht geprüft | weder Auskunft noch eigene Prüfung |

## 1. Wie Lovables Migrationsworkflow funktioniert

- Lovable hat **keinen** unterstützten Befehl, um eine bereits vorhandene Migrationsdatei für sich allein auszuführen.
- Der offizielle Weg nimmt einen **Namen** und ein **SQL-Statement** entgegen. Lovable erzeugt daraus eine **neue**,
  fortlaufend nummerierte Migrationsdatei samt Journal-Eintrag (als eigener Commit auf `main`).
- Danach startet der reguläre Migrationsworker. Er führt **alle ausstehenden** Migrationen in der Reihenfolge des
  Drizzle-Journals aus – nicht nur die neue.
- Eine selektive Ausführung einer einzelnen vorhandenen Datei gibt es nicht.
- Ein manueller `drizzle-kit migrate` in der Sandbox ist kein unterstützter Weg; die Datenbankzugangsdaten stehen dort
  nicht zur Verfügung.
- Das Migrationsjournal wird **nie** von Hand verändert und nie durch fingierte Einträge „korrigiert“ – weder die Datei
  im Repository noch die Tabelle in der Produktion.

Folgen daraus:

- **Was auf `main` im Journal steht und noch nicht eingespielt ist, läuft beim nächsten Workerlauf mit** – egal, wofür
  der Lauf gedacht war. Eine fachliche Migration kommt deshalb erst nach `main`, wenn sie zum nächsten freigegebenen
  Lauf gehören soll.
- **Datenbankmigration und Veröffentlichung der Anwendung sind zwei getrennte Vorgänge.** Ein Workerlauf ändert die
  Produktionsdatenbank sofort, veröffentlicht aber nichts; der veröffentlichte Server und Client bleiben, wie sie
  sind. Eine Veröffentlichung braucht eine eigene Freigabe. Welche Reihenfolge nötig ist (Migration zuerst oder Code
  zuerst), steht in der Beschreibung der jeweiligen Migration.
- Die Nummer einer neuen Datei vergibt Lovable. Trägt ein offener Branch dieselbe Nummer, muss **er** umnummeriert
  werden (nächste freie Nummer, späteres `when`); eingespielte Dateien behalten Nummer und Inhalt.

## 2. Die technische Begleitmigration

Der mehrfach erfolgreich verwendete Ablauf, um eine vorbereitete fachliche Migration einzuspielen:

1. Die fachliche Migration liegt als nummerierte SQL-Datei mit Journal-Eintrag auf `main`.
2. Dateiinhalt und SHA-256 werden gegen die freigegebene Version geprüft.
3. Das Produktionsjournal wird nur lesend untersucht.
4. Es wird exakt festgestellt, welche Migrationen ausstehen.
5. Sind alle Vorbedingungen erfüllt, legt Lovable über den offiziellen Weg eine neue **Begleitmigration** an.
6. Sie enthält ausschließlich `SELECT 1;` (allenfalls Kommentarzeilen zur Freigabe, keine weitere Anweisung).
7. Das Anlegen startet den regulären Worker.
8. Der Worker führt zuerst die ausstehende fachliche Migration aus, dann die Begleitmigration.
9. Danach werden Journal und fachlicher Datenbankzustand nur lesend geprüft.

Die Nummer der Begleitmigration ergibt sich aus der tatsächlichen fortlaufenden Nummerierung zum Zeitpunkt des Anlegens.
Sie wird nie vorausgesetzt – auch nicht in Dokumenten, Tests oder Dateinamen anderer Branches.

## 3. Checkliste (verbindlich)

**Vorher**

- [ ] Tatsächlichen Stand von `main` und `drizzle/migrations/meta/_journal.json` prüfen.
- [ ] SQL-Datei Zeichen für Zeichen mit der freigegebenen Version vergleichen; SHA-256 dokumentieren.
- [ ] Alle ausstehenden Migrationen vollständig auflisten (Produktionsjournal gegen Dateijournal).
- [ ] Jede ausstehende Migration gehört ausdrücklich zum freigegebenen Ausführungspaket.
      **Eine unerwartete weitere ausstehende Migration bedeutet STOPP.**
- [ ] Fachliche Vorher-Zustände mit nur lesendem SQL erfassen (Prüfpakete unter `docs/sql/<nummer>/`).
- [ ] Erwartete Funktionen, Signaturen, Rechte, Trigger, Tabellen und weitere betroffene Objekte prüfen.

**Währenddessen**

- [ ] Nur den ausdrücklich freigegebenen Lauf starten.
- [ ] **Keine Begleitmigration anlegen, solange irgendeine andere Migration ungeprüft aussteht.**
- [ ] Begleitmigration ausschließlich mit `SELECT 1;`.
- [ ] Keine weiteren fachlichen Änderungen.
- [ ] Keine manuelle Journalbearbeitung.
- [ ] Keine Reparatur historischer Journalabweichungen.
- [ ] Keine Veröffentlichung.

**Nachher**

- [ ] Tatsächliche Migrationsdateien und ihre Hashes prüfen (auch die von Lovable erzeugte).
- [ ] Journal-Einträge mit Hash und `when` kontrollieren.
- [ ] Reihenfolge von fachlicher Migration und Begleitmigration nachweisen.
- [ ] Prüfen, dass keine unerwartete Migration ausgeführt wurde.
- [ ] Fachliche Nachher-Zustände nur lesend mit den Sollwerten vergleichen.
- [ ] Rechte, `SECURITY DEFINER`, `search_path`, Trigger und sonstige relevante Eigenschaften prüfen.
- [ ] Vollständigen Vorher-/Nachher-Bericht erstellen.

**Harte Abbruchbedingungen:** abweichender Hash · unerwartete ausstehende Migration · Vorher-Zustand nicht wie erwartet ·
fehlende ausdrückliche Freigabe für genau diesen Lauf. Dann nichts starten, nichts reparieren, melden.

## 4. Besonderheiten des Drizzle-Journals

- `drizzle/migrations/meta/_journal.json` enthält die Einträge des Repositorys (`idx`, `tag`, `when`).
- Das Produktionsjournal steht in `drizzle.__drizzle_migrations` (ID, Hash, Zeitkennung).
- Der Hash ist der SHA-256 der Migrationsdatei. Eine Datei, die irgendwo dauerhaft eingespielt ist, wird deshalb nie
  mehr geändert.
- **Die Produktions-ID ist nicht die Dateinummer.** In den beobachteten Fällen lag sie um zwei höher (Datei 0191 →
  ID 193, Datei 0193 → ID 195, Datei 0197 → ID 199); darauf verlassen darf man sich nicht. Zugeordnet wird über Hash **und** Zeitkennung:
  Alle Begleitmigrationen mit exakt `SELECT 1;` haben denselben Hash (`17db4fd3…`, etwa 0192 und 0194).
- `when` ist die Zeitkennung aus dem Dateijournal, **kein** unabhängig protokollierter Ausführungszeitpunkt.
- `when` muss strikt größer sein als beim jüngsten bereits ausgeführten Eintrag: Drizzle überspringt eine Migration,
  deren `when` nicht später liegt (`migration-journal.test.ts` hält das für das Dateijournal fest; vom Lovable-Support
  am 07.12.2026 für den Produktionslauf bestätigt, Abschnitt 7 Punkt 6).
- Historische `edited`-Einträge und andere Journalauffälligkeiten sind ein eigener Vorgang. Sie werden nicht nebenbei
  repariert, nur weil der Worker sie anzeigt. Sie entstehen, wenn eine Datei nach dem Einspielen geändert wurde (so
  bei 0182 und 0184, deren Aufrufprüfung am 04.12.2026 präzisiert wurde): Der Hash in der Produktion ist dann der der
  eingespielten Fassung. Eine solche Datei gilt weder als repariert noch als erneut ausgeführt – die Produktion führt
  sie nicht noch einmal aus, und das Journal bleibt, wie es ist.
- **Eine Erfolgsmeldung von Lovable belegt keine erfolgreiche Migration.** Entscheidend ist die anschließende Prüfung
  von Journal und fachlichem Datenbankzustand.
- Transaktion des Laufs: Laut Lovable-Support (07.12.2026, Abschnitt 7 Punkte 2 und 3) laufen alle ausstehenden
  Migrationen eines Laufs samt ihren Journaleinträgen in **einer** gemeinsamen Transaktion; scheitert eine, wird der
  ganze Lauf zurückgerollt. Selbst gemessen haben wir das nicht (bis zum 06.12.2026 stand hier „nicht belegt“). Die
  Projektregel bleibt deshalb bestehen: Fachliche Migrationen sind seit 0188 je **eine** unteilbare Anweisung mit
  eigener Zustandsprüfung, die einen zweiten Lauf erkennt (`docs/strassenarchiv-0189.md`, Abschnitt „Atomare Form“).
  Sie schützt auch dann, wenn die Auskunft einmal nicht mehr zutrifft.
- Eine Migrationsdatei enthält kein eigenes `BEGIN`, `COMMIT` oder `ROLLBACK` und keine Anweisung, die außerhalb einer
  Transaktion laufen muss (etwa `CREATE INDEX CONCURRENTLY`): Laut Lovable-Support scheitert daran der ganze Lauf
  (Abschnitt 7 Punkte 4 und 5). Lokal verifiziert am 07.12.2026: Keine der Migrationsdateien bis 0198 enthält eine
  solche Anweisung. Prüfpakete unter `docs/sql/` sind keine Migrationen und dürfen `BEGIN TRANSACTION READ ONLY`
  verwenden.
- `drizzle/schema.ts` bleibt leer, Snapshots bleiben leer (Projektkonvention, siehe `AGENTS.md`).

## 5. Belegte Läufe

**05.12.2026 – 0188 und 0189 mit Begleitmigration 0190**

- Begleitmigration `0190_apply_0188_0189_produktionsfreigabe.sql`: Kommentarzeilen zur Freigabe und `SELECT 1;`.
- Der Worker führte die ausstehenden Migrationen 0188, 0189 und 0190 in einem Lauf aus – auch mehrere fachliche
  Migrationen laufen also gemeinsam, wenn sie ausstehen.
- Hashes: 0188 `6930af46deca6e1cf2e817e02b6ca88e2c6294cbe4a5a5c681fe212b3e066d30`, 0189
  `79619319095948d35690cb1680dc58e6b7924091170d07391e1b91c6abf97844`.
- Erster mit Vor- und Nachkontrolle dokumentierter Lauf. Begleitmigrationen gab es schon früher (0177, 0178, 0181,
  0183, 0185, 0186 – jeweils `SELECT 1;`); für deren Läufe liegt hier kein Vorher-/Nachher-Bericht vor (zum Lauf
  0180–0186 vom 02.12.2026 siehe die Übersicht unten).

**06.12.2026 – 0191 mit Begleitmigration 0192**

- Fachlich: `0191_aufgabe_sperre.sql`, Hash `ef72cc827dc53df13bb591113a77811fdf0ee2b2447d5e39e663ff32bef21224`,
  Produktions-ID 193.
- Begleitend: `0192_apply_0191_aufgabe_sperre.sql`, Inhalt exakt `SELECT 1;`, Hash
  `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a`, Produktions-ID 194.
- Beide wurden registriert. `abandon_village(uuid)` und `purge_user_data(uuid)` hatten danach exakt die erwarteten
  Funktionskörper; Rechte, `SECURITY DEFINER` und `search_path=public` blieben erhalten.
- Keine Veröffentlichung, keine Reparatur historischer Journalabweichungen.
- Abnahmebericht: `0191_0192_Produktionsabnahme.txt` (bei Stephan, nicht im Repository). Fachliche Beschreibung und
  Prüfpaket: `docs/aufgabe-sperre-0191.md`, `docs/sql/0191-aufgabe-sperre/`.
- Nebenwirkung, die sich wiederholen wird: Die Begleitmigration belegte die Nummer 0192. Der zu diesem Zeitpunkt
  offene PR #134 trug eine eigene Datei 0192 und wurde vor seinem Merge auf 0193 umnummeriert.

**06.12.2026 – 0193 mit Begleitmigration 0194 (Hochzeitskorrektur, vier Dörfer)**

- Auslöser: Stephans ausdrückliche Freigabe für genau diesen Lauf, nachdem PR #134 gemergt war (Merge-Commit
  `6377357`). Ab dem Merge stand 0193 als einzige Migration aus.
- Vorprüfung direkt vor der Ausführung: nur 0193 ausstehend, Produktion bei ID 194 (0192); SHA-256 der Datei
  `df2cd9ad9990c383b1c28402b32669cd0b62611d3cecf8338c2ae3196c1ebfe8`; `docs/sql/0193/01_zustand.sql` zeigte alle vier
  Dörfer `davor`; Integrität neunmal 0.
- Ausführung: Lovable legte `0194_apply_0193_hochzeit_archiv_vier_doerfer.sql` an (exakt `SELECT 1;`); der Worker führte
  0193 und danach 0194 aus, am 06.12.2026 um 12:59:30 UTC.
- Journal danach: ID 195 = 0193 (`when` 1796560200000, Hash wie oben), ID 196 = 0194 (`when` 1796561969685, Hash
  `17db4fd3…`); keine ausstehende Migration.
- Nachkontrolle mit demselben Skript: viermal `danach`; Kassen zum Snapshot 194 → 253, 271 → 277, 413 → 484, 474 → 480;
  genau vier Archivzeilen, nur für die vier Dörfer; vier Quarantänen mit der festgelegten Begründung freigegeben, keine
  aktive mehr; Prüfsummen der Hochzeits- und Steuerbelege und der Quarantänen anderer Dörfer vorher und nachher gleich;
  Integrität neunmal 0.
- Keine Veröffentlichung; Folgehochzeiten und offene Steuertage bucht der reguläre Abgleich.
- Abnahmebericht: `0193_0194_Produktionsabnahme.txt` (bei Stephan, nicht im Repository). Beschreibung und Prüfpaket:
  `docs/hochzeit-archiv-0193.md`, `docs/sql/0193/`.

**07.12.2026 – 0197 mit Begleitmigration 0198 (Kartenraster 1024)**

- Auslöser: Stephans Freigabe für genau diesen Lauf. PR #139 gemergt (Merge-Commit `52c2266`); ab dem Merge stand 0197
  als einzige Migration aus.
- Vorprüfung, produktiv durch Nachprüfung bestätigt (Lovable, 07.12.2026 07:14:50 UTC, PostgreSQL 17.11,
  `docs/sql/0197/01_zustand.sql` unverändert im Nur-Lese-Rahmen): vier Constraints im Stand `ziel`, Aktion viermal
  `nichts`, Objektkennungen `seeds_x_check` 17737, `seeds_y_check` 17738, `plantings_x_check` 17739,
  `plantings_y_check` 17740; `ausserhalb_0_1023` = 0 in `seeds` (243 Zeilen) und `plantings` (80 Zeilen).
- Ausführung: Lovable legte `0198_apply_0197_kartenraster_1024.sql` an (Lovable-Commit `70cee2a`). Lokal verifiziert:
  Inhalt exakt `SELECT 1;`, Hash `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a`, `when`
  1796628116513 im Dateijournal; 0197 unverändert mit Hash
  `8f20cdcda56a0ed3dd9c6a4f63113cec79b2bf632e0f507abc3a8763f6021252`.
- Journal danach (Rückmeldung von Lovable, mitgeteilt von Stephan): ID 199 = 0197 (Hash wie oben, `when`
  1796588400000), ID 200 = 0198.
- Nachprüfung, produktiv bestätigt (mitgeteilt von Stephan): vier Constraints im Zielzustand, Objektkennungen
  17737–17740 unverändert, keine Werte außerhalb 0 … 1023. Die Migration hat in der Produktion also nichts ersetzt.
- Nicht zurückgegeben: Die Meldung der Migration („0 Constraint(s) ersetzt, 4 bereits im Zielzustand“, eine NOTICE)
  hat das Werkzeug nicht ausgegeben. Das Ergebnis ist durch die Nachprüfung belegt, nicht durch die Meldung. Für
  künftige Migrationen heißt das: Eine NOTICE ist kein verlässlicher Rückkanal; was nachgewiesen werden soll, muss
  eine lesende Nachprüfung zeigen.
- Keine Veröffentlichung.
- Beschreibung und Prüfpaket: `docs/kartenraster-0197.md`, `docs/sql/0197/`.

**07.12.2026 – 0199 und 0200 mit Begleitmigration 0201 (Härtung H1/H2)**

- Fachlich: `0199_haertung_village_estate_tax.sql` (Hash `55fba299…faaf`) und `0200_haertung_tax_receipt_start.sql`
  (Hash `fd2fdb24…6e71`), über PR #146 nach `main` (Merge-Commit `8432b44`). Jede entzieht PUBLIC, `anon` und
  `authenticated` das Ausführungsrecht an einer Funktion und gewährt nichts.
- Begleitend: `0201_apply_0199_0200_haertung.sql`, Inhalt exakt `SELECT 1;`, Hash `17db4fd3…` (Lovable-Commit `b14c852`).
- Journal danach (von Lovable bestätigt, mitgeteilt von Stephan): ID 201 = 0199, ID 202 = 0200, ID 203 = 0201; keine
  ausstehende Migration.
- Nachprüfung der Rechte und Funktionen bestanden; Einzelheiten in `docs/haertung-0199-0200.md`.
- Integritätsprüfung nachgeholt und bestanden. Im Migrationslauf selbst wurde `economy_integrity_check()` nicht
  ausgeführt (Lovable konnte die Funktion mit seinen Leserechten nicht aufrufen; es wurden dafür keine Rechte
  geändert). Ausführung am 07.12.2026 um 13:29:34 UTC, einmalig über den bestehenden `supabaseAdmin`-RPC-Pfad mit
  `service_role`: 26 Prüfungen, alle mit 0 Fehlern. `economy_integrity_check()` und `economy_guard_check()` sind
  read-only und `STABLE SECURITY DEFINER`. Keine Rechte-, Datenbankobjekt- oder Datenänderungen durch die Prüfung;
  keine Migration und keine Veröffentlichung durch diesen Prüflauf.
- Keine Veröffentlichung.

**16.12.2026 – 0202 und 0203 mit Begleitmigration 0204 (Europa V)**

- Fachlich: `0202_europa_v_island.sql` (Hash `664640b9…93dc67`) und `0203_europa_v_realm_guard.sql`
  (Hash `8132398a…232730`), über PR #186 nach `main` (Merge-Commit `1a207f3`). Freigabe Stephan 16.12.2026,
  ausschließlich für diese beiden.
- Begleitend: `0204_apply_0202_0203_europa_v.sql`, zwei Kommentarzeilen zur Freigabe und `SELECT 1;`, Hash
  `6eafe15a…9ef064` (Lovable-Commit `7972027`). Durch die Kommentarzeilen weicht der Hash vom reinen `SELECT 1;` ab.
- Journal danach (Bericht Lovable, mitgeteilt von Stephan): ID 204 = 0202, ID 205 = 0203, ID 206 = 0204; vorher ID 203
  mit 202 Einträgen, danach 205 Einträge; keine ausstehende Migration. Hashes von 0202 und 0203 wie in den Dateien.
- 0202 und 0203 liefen in einem gemeinsamen Lauf; eine Prüfung zwischen beiden war nicht möglich. Geprüft wurde direkt
  davor (19:35:37 UTC) und danach (19:36:31 UTC).
- Nachprüfung bestanden (acht Kontrollpunkte): `seeds_realm_check` mit 12 statt 11 Karten, sonst gleiche Liste; alle 81
  Naturwunder von Wagrien vorhanden (32 gab es schon, 49 neu, 549 → 598 Zeilen, die vorhandenen 549 unverändert);
  `realm_full_guard()` nur in der Kartenliste geändert (`europe-4` ergänzt), Eigentümer, SECURITY DEFINER,
  `search_path` und Rechte unverändert; Trigger auf `seeds` unverändert; alle 263 Dörfer unverändert (Europa IV: 6,
  Europa V: 0); 2.950 Naturwunder-Funde unverändert; übrige 169 Funktionen unverändert.
- Nicht geprüft: Punkt 5 aus `docs/sql/0202/02_nachher.sql` (Wirtschaftsschalter für `europe-5`) – Lovable fehlt das
  Ausführungsrecht an `stift_since`; laut Funktionstext gilt für jede öffentliche Karte derselbe Stichtag.
  `economy_integrity_check()` nicht ausgeführt.
- Keine Veröffentlichung.

**19. und 20.12.2026 – 0205 bis 0214 (nachgetragen am 22.12.2026)**

Quellen: Lovables Laufberichte im Projektverlauf und das Produktionsjournal, am 22.12.2026 vollständig gelesen und mit den
Dateien verglichen: Alle zehn Einträge stimmen in `when` und Hash überein. Alle vier Begleitmigrationen enthalten exakt
`SELECT 1;` (Hash `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a`). `when` ist kein Ausführungszeitpunkt.
Ein Journaleintrag belegt die Einspielung, nicht die Nachprüfung und nicht die Veröffentlichung.

| Datei | Journal-ID | `when` | SHA-256 |
|---|---|---|---|
| 0205_l1_gruendungsschutz | 207 | 1797587422709 | `ec940b4275e2a34ba4d7447646acc86fe512798572fa09678c511a8f098c2b8e` |
| 0206 (Begleitung) | 208 | 1797693244589 | wie oben |
| 0207_ft2_1_ehrenaemter_herberge | 209 | 1797707765412 | `992073c77f1b9ec163b185e9ed43e5adeffadef58052d60e9f1498b71a522966` |
| 0208 (Begleitung) | 210 | 1797729986928 | wie oben |
| 0209_ft2_1_stichtag | 211 | 1797730046928 | `cb1a74791f8e6fa073d716bddd2e2c8495f0ad30bc2a69d6466b69f44391a7fb` |
| 0210 (Begleitung) | 212 | 1797761976342 | wie oben |
| 0211_ft2_4_speicher3 | 213 | 1797777306421 | `2237c40418021c971eddc0e5aea0cff32dab6867f69b4f38478dd7359a1988e2` |
| 0212_ft2_4_kaufsperre | 214 | 1797791497768 | `a6ba2e074ef5aeb91f1a4ca6851b6c67efff2a6377fd7899142d43cf9a7d077e` |
| 0213_ft2_4_stichtag | 215 | 1797798118892 | `ba793f72abc266ee4e8ff5f1e08b891e3cc577f096627d2bc41b26bfda4a6d25` |
| 0214 (Begleitung) | 216 | 1797802637201 | wie oben |

| Lauf | Nachprüfung | Aktivierung und Veröffentlichung (Angaben von Lovable) |
|---|---|---|
| **0205 + 0206**, 19.12.2026, gemeldet 15:14 UTC, Commit `bbf556f` | Direkt nach dem Lauf keine eigene Nachprüfung (Lovable nennt sie im Laufbericht selbst als offen), nur `economy_integrity_check()` 26 × 0 bei der Vorprüfung zu 0207 am 20.12. **Nachgeholt am 22.12.2026: Zustand und Abfrage 3 bestanden**, siehe unten. Die Funktionsprobe mit Gründung und Kauf wurde nicht durchgeführt | Kein eigener Stichtag, der Trigger wirkt seit dem Lauf. Der nötige Servercode war schon veröffentlicht: `cf6c7fa` (PR #189), 18.12.2026 14:28:39 UTC |
| **0207 + 0208**, 20.12.2026, gemeldet 01:27 UTC, Commit `7079425` | Bestanden: `docs/sql/0207/zustand.sql` = `danach`, Integrität 26 × 0 vorher und nachher. Nicht verglichen: Ausführungsrechte der drei Wächterfunktionen vorher und nachher. Kein Probekauf | Nur Mechanik: `ft2_1_since` lieferte danach NULL. Nichts veröffentlicht |
| **0209 + 0210**, 20.12.2026 zwischen 10:19:25 und 10:19:49 UTC, Commit `b15bcdc` | Bestanden **vor T**: Stichtag je Karte und Rechte (10:19:49 UTC), fünf Prüfpunkte und Integrität 26 × 0 (10:37 UTC). `docs/sql/0209/zustand.sql` lief in Einzelabfragen. **Nach T nachgeprüft am 22.12.2026: bestanden**, siehe unten | T = 21.12.2026 00:00 UTC auf allen Karten. Code zuvor veröffentlicht: `c70970c` (PR #195), 20.12.2026 10:18:41 UTC |
| **0211, 0212, 0213 + 0214**, 20.12.2026 gegen 21:37 UTC, Commit `6b6cf73` | Bestanden **vor T**: `docs/sql/0213/zustand.sql` in Einzelabfragen, `passt = true` abgeleitet. `economy_integrity_check()` im Lauf nicht eigens aufgerufen. Kein Probekauf. **Nach T nachgeprüft am 22.12.2026: bestanden**, siehe unten | T = 22.12.2026 00:00 UTC auf allen Karten. Im Lauf nichts veröffentlicht; Code danach: `6b6cf73` (Code von PR #197 und 0214), 20.12.2026 21:51:16 UTC |

- Am 22.12.2026 um 14:24 UTC, vor dem Lauf von 0215, ergab `economy_integrity_check()` 26 × 0.
- Welcher Stand heute veröffentlicht ist, geht aus diesem Nachtrag nicht hervor.

**22.12.2026 – Nachprüfung von 0205, FT2-1 und FT2-4 (nur lesend, kein Migrationslauf)**

Freigabe Stephan. Ausgeführt von Claude über Lovables Datenbankzugang (Rolle `postgres`), 18:26 bis 18:28 UTC, Repository-Stand
`7848db5`. Jede Abfrage lief in einer eigenen Transaktion `BEGIN TRANSACTION READ ONLY; … ROLLBACK;`; eine Kontrollabfrage meldete
`transaction_read_only = on`. Vollständiger Bericht, unverändert: `docs/nachpruefungen/Nachpruefung_0205_FT2-1_FT2-4_2026-12-22.md`.
Wortlaut der zusätzlichen Abfragen: `docs/nachpruefungen/Nachpruefung_0205_FT2-1_FT2-4_2026-12-22_Abfragen.md`.

*Bestanden und in der Produktion nachgewiesen*

| Bereich | Prüfweg | Ergebnis |
|---|---|---|
| 0205 | `docs/sql/l1-gruendung/0205_zustand.sql` | `eingespielt`, 18 von 18 Objekten, 25 von 25 Zeilen `ok = true` (4 Funktionen, 13 Trigger, Rechte) |
| 0205 | `LESEPRUEFUNG_gruendungswege.sql`, Abfrage 3 | sechs Trigger auf `seeds`, alle eingeschaltet, Rümpfe wie im Repository, keine Regel |
| FT2-1 | `docs/sql/0209/zustand.sql` (Abfragen 1 und 3), `docs/sql/0207/zustand.sql` (Abfrage 1), Abfrage je Karte | Stichtag 21.12.2026 00:00 UTC auf allen zwölf Karten, ohne Karte NULL; Rechte wie vorgesehen; Wächter `danach`; seit T kein Verkauf von Herberge Stufe 2 oder 3 |
| FT2-4 | `docs/sql/0213/zustand.sql`, `docs/sql/0212/zustand.sql` (Abfrage 1), Abfragen je Karte und je Ausbaustand | Stichtag 22.12.2026 00:00 UTC auf allen zwölf Karten, `passt = true`; Rechte wie vorgesehen; `resource_cap` wie im Repository; Kaufsperre `danach` |
| Übergreifend | `economy_integrity_check()` (18:28:19 UTC), Journal | 26 Prüfungen, 0 Fehler; 217 Einträge, letzte ID 218 |

*Betriebsindizien, kein vollständiger Funktionstest:* Seit dem Lauf von 0205 gab es sieben echte Gründungen auf drei Karten und 219
Käufe. Die Gründungszeiten in ganzen Millisekunden passen zur Serverzeit, die der Trigger setzt. Das spricht dafür, dass der neue
Weg im Betrieb funktioniert. Es ersetzt weder die Funktionsprobe noch einen Test der Ablehnungen. Der Bericht führt diese Zeile in
seiner Zählung unter „bestanden“; hier gilt sie nur als Indiz.

*Offen – nicht prüfbar, nicht bestanden*

| Nr. | Punkt | Grund |
|---|---|---|
| 1 | 0205: Ablehnung unzulässiger Gründungen | kein auswertbares Ereignis: Abgelehnte Versuche hinterlassen keine Zeile; ein Nachweis bräuchte einen Schreibversuch |
| 2 | FT2-1: kostenloser Titelkauf und Ablehnung von Herberge Stufe 2/3 im Betrieb | keine Spielereignisse: bisher kein Titelkauf; abgelehnte Käufe hinterlassen keine Zeile |
| 3 | FT2-4: +150 durch Speicher 3 an einem echten Dorf | keine Spielereignisse: bisher kein Kauf von Speicher 3 |
| 4 | Heute veröffentlichter Codestand | kein Zugriff: aus der Datenbank nicht ablesbar. Zuletzt belegt ist `6b6cf73`, 20.12.2026 21:51:16 UTC (Angabe Lovable); er enthält beide Stichtage. Der heutige Stand ist **nicht bestätigt** |

**22.12.2026 – 0215 mit Begleitmigration 0216 (FT3-3 P1, Buchungsgrundlage der Versorgung)**

- Fachlich: `0215_ft3_3_versorgung_tage.sql`, Hash `5cbc59eae7bd7ade1d7abc032550d9287536baa40ea14190eafe00cd6c89c896`, über PR #205 nach
  `main` (Merge-Commit `fd3bdd9`). Freigabe Stephan 22.12.2026 für Merge und Lauf zusammen.
- Begleitend: `0216_apply_0215_ft3_3_versorgung_tage.sql`, Inhalt exakt `SELECT 1;`, Hash
  `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a` (Lovable-Commit `130f802`).
- Vorprüfung: Produktion bei ID 216 (0214) mit 215 Einträgen, ausstehend nur 0215, `economy_integrity_check()` 26 × 0.
- Erster Anlauf ohne Wirkung gestoppt: Der Merge war in Lovables Arbeitsbereich nach drei Minuten Warten noch nicht
  angekommen. Eine Begleitmigration hätte dort selbst die Nummer 0215 belegt. Nach dem Ende dieses Auftrags stand Lovable auf
  dem Merge-Commit; der zweite Anlauf lief durch. **Für künftige Läufe:** Der Auftrag nennt den erwarteten Commit von `main`,
  und Lovable prüft ihn, bevor es etwas anlegt.
- Journal danach: ID 217 = 0215 (`when` 1797928965642), ID 218 = 0216 (`when` 1797949862071); 217 Einträge, keine
  ausstehende Migration.
- Nachprüfung bestanden, darunter `zustand.sql` = `danach` und `economy_integrity_check()` 26 × 0; Einzelheiten in
  `docs/ft3-3-p1-buchung.md`, Abschnitt 10.
- P1 ist damit als Buchungsgrundlage vorhanden, die Versorgung ist **nicht aktiviert** (`versorgung_since` NULL für alle
  Karten). P2 und alle folgenden Pakete brauchen eine eigene Freigabe.
- Keine Veröffentlichung.

**23.12.2026 – 0217 mit Begleitmigration 0218 (FT2-3 Ortstag)**

- Fachlich: `0217_ft2_3_ortstag.sql`, Hash `fccf01aa60bda7992aaed9353129cf40770b38a97c75e0175d5e5dedf01c38a8`, über PR #210 nach
  `main` (Merge-Commit `b6fd7ca`). Freigabe Stephan 23.12.2026 einschließlich des Stichtags 04.01.2027.
- Begleitend: `0218_apply_0217_ft2_3_ortstag.sql`, Inhalt exakt `SELECT 1;`, Hash
  `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a` (Lovable-Commit `d46b40d`).
- Vorprüfung: Produktion bei ID 218 (0216) mit 217 Einträgen, ausstehend nur 0217, Zustand `davor`,
  `economy_integrity_check()` 26 × 0.
- Erster Anlauf vor der Ausführung gestoppt: Lovable hatte beim Start des Auftrags selbst einen Commit angelegt (`5829fc9`). Er
  entfernte die Zeile `ft2_3_since` aus `src/integrations/supabase/types.ts`, vermutlich weil die Funktion in der Datenbank noch
  fehlte. Nach dem Lauf stand die Zeile wieder da. **Für künftige Läufe:** Steht der Typ einer neuen Funktion schon vor der
  Migration in `types.ts`, ist mit diesem Commit zu rechnen; der Auftrag nennt genau diese Zeile als zulässige Abweichung.
- Journal danach: ID 219 = 0217 (`when` 1797973043611), ID 220 = 0218 (`when` 1797989577325, 01:32:57 UTC); 219 Einträge, keine
  ausstehende Migration.
- Nachprüfung bestanden: Stichtag 2027-01-04 auf allen zwölf Karten, `ft2_3_since` nur für `service_role`, Rechte und
  Eigenschaften von `market_guard`, Trigger und `UNIQUE (seed_id, day)` unverändert, 605 vorhandene Verkäufe unverändert,
  `economy_integrity_check()` 26 × 0, Versorgung nicht aktiviert. `zustand.sql` brach danach mit Lovables Lesezugang ab (kein
  Recht an `ft2_3_since`); die Werte wurden einzeln gelesen.
- Der Lauf selbst enthielt keine Veröffentlichung. Der Code wurde getrennt veröffentlicht, mit eigener Freigabe: 23.12.2026
  01:59:33 UTC, Commit `d46b40d` (Angabe Lovable, `published_commit_sha`; vorher `184b091`, 22.12.2026 20:15:59 UTC).
- Die Regel wird ab dem 04.01.2027 von selbst wirksam. Offen bis dahin: echte Verkäufe, doppelte Verkäufe und Tagesgrenzen, Löhne,
  Verkaufsknopf (`docs/ft2-3.md`, „Stand in der Produktion“).

**24.12.2026 – 0219 mit Begleitmigration 0220 (FT3-3 P3 Lesefunktion)**

- Fachlich: `0219_ft3_3_versorgungsstand.sql`, Hash `90dc2df613a7efb449c6e1dee57de2ca5c19d81ab3f544f80c04542ad51c5e81`, über PR #225 nach
  `main` (Merge-Commit `119afbc`). Freigabe Stephan 24.12.2026 für Merge und Lauf zusammen.
- Begleitend: `0220_apply_0219_ft3_3_versorgungsstand.sql`, Inhalt exakt `SELECT 1;`, Hash
  `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a` (Lovable-Commit `44ba49c`).
- Vorprüfung: Produktion bei ID 220 (0218) mit 219 Einträgen, ausstehend nur 0219, `zustand.sql` = `davor`, `economy_integrity_check()` 26 × 0,
  CI des Merge-Commits vollständig grün. Der erste Anlauf lief durch.
- Journal danach: ID 221 = 0219 (`when` 1798073982663), ID 222 = 0220 (`when` 1798104952997, 09:35:52 UTC); 221 Einträge, keine ausstehende
  Migration.
- Nachprüfung bestanden, zusätzlich zu Lovables Bericht eigens nachgelesen: `docs/sql/ft3-3-p3/zustand.sql` = `danach`, Fingerabdruck
  `190c86ad799c5503b5fb9c8e6dd85716`, niemand außer `service_role` darf ausführen; `docs/sql/ft3-3-p1/zustand.sql` unverändert `danach`; 26 × 0; keine
  Karte mit Stichtag, 0 gebuchte Versorgungstage.
- Keine Veröffentlichung, keine Aktivierung.

**26.12.2026 – 0221 mit Begleitmigration 0222 (FT4 E1 Dorftag)**

- Fachlich: `0221_ft4_e1_dorftag.sql`, Hash `509538daff41f3ae632e40ac5ebf8127e3e83e457fcb58bbfc7a6e21d7f0c8f1`, über PR #237 nach `main`
  (Merge-Commit `74feed5`). Legt nur die Funktionen `zuzug_staende` und `dorftag_book` an.
- Begleitend: `0222_apply_0221_ft4_e1_dorftag.sql`, Inhalt exakt `SELECT 1;`, Hash
  `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a` (Lovable-Commit `db3e87d`).
- Vor dem Lauf gestoppt: Auf dem Merge-Commit schlug ein Test fehl, weil die feste Dateiliste in `zuzug.test.ts` die neue Testdatei nicht
  kannte. Der grüne Testlauf des PR stammte von einem älteren Stand von `main`. Berichtigt mit PR #245 (Merge-Commit `e9d1d15`), danach CI
  vollständig grün und eigene Freigabe des Laufs durch Stephan am 26.12.2026. **Für künftige Läufe:** Vor dem Merge einer Migration muss die
  vollständige CI auf dem aktuellen Stand von `main` gelaufen sein, denn nach dem Merge steht die Migration aus.
- Vorprüfung: Produktion bei ID 222 (0220) mit 221 Einträgen, ausstehend nur 0221, `docs/sql/0221/01_vorher.sql` = `davor`, zehn Prüfpunkte ok,
  Katalog-Prüfsumme `dca40db30fac95d18584716ec21a1c42`, `economy_integrity_check()` 26 × 0.
- Lauf zwischen 07:18:31 und 07:18:43 UTC (08:18 Uhr deutscher Zeit), im ersten Anlauf. Eine genauere Start- und Endzeit meldet das Werkzeug nicht.
- Journal danach: ID 223 = 0221 (`when` 1798209176587), ID 224 = 0222 (`when` 1798269515528, 07:18:35 UTC); 223 Einträge, die 221 alten
  unverändert, keine ausstehende Migration.
- Nachprüfung bestanden, zusätzlich zu Lovables Bericht eigens nachgelesen: `docs/sql/0221/02_nachher.sql` = `danach`, Fingerabdruck
  `fc6d57bcf4ef09a0d3ede062789f6f52`, zehn Prüfpunkte ok, Katalog-Prüfsumme unverändert; Quelltext beider Funktionen zeichengleich mit der
  Migrationsdatei, Eigentümer `postgres`, SECURITY DEFINER, ausführen darf außer dem Eigentümer nur `service_role`; `economy_integrity_check()` 26 × 0;
  0 gebuchte Versorgungstage, 0 Zulassungen.
- Nur von Lovable ausgeführt: `docs/sql/ft3-3-p1/zustand.sql` und `docs/sql/ft3-3-p3/zustand.sql` unverändert `danach`; `versorgung_since` auf allen
  zwölf Karten NULL. Die Fingerabdrücke zu 0215 und 0219 und der leere Stichtag im Funktionstext sind über `02_nachher.sql` selbst bestätigt.
- `main` nach dem Lovable-Commit: `db3e87db7a590125e74672d09688a1ea443deb50`, CI vollständig grün (je 4.294 Tests unter PostgreSQL 16 und 17).
- Keine Veröffentlichung, keine Aktivierung, kein Stichtag, kein Zeitplan, keine Testbuchung.

**26.12.2026 – 0223 mit Begleitmigration 0224 (FT4 E1 Stichtag `lab`)**

- Fachlich: `0223_ft4_e1_lab_stichtag.sql`, Hash `585557db4c4d650a8992e93042bab88097910059df7d056ad0af3bade5d24604`, über PR #247 nach `main` (Merge-Commit
  `2b1de2c`). Setzt nur `versorgung_since('lab')` auf 05.01.2027, 00:00 UTC. Freigabe Stephan 26.12.2026 einschließlich des Stichtags.
- Begleitend: `0224_apply_0223_ft4_e1_lab_stichtag.sql`, Inhalt exakt `SELECT 1;`, Hash
  `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a` (Lovable-Commit `9715bc4`).
- Vorher veröffentlicht, mit eigener Freigabe: `2b1de2c6c1a6d6b4d32a1609fb1e203b6bde71c6`, 26.12.2026 10:30:43 UTC (Angabe Lovable, `published_commit_sha`).
- Vorprüfung: Produktion bei ID 224 (0222) mit 223 Einträgen, ausstehend nur 0223, `docs/sql/0223/zustand.sql` = `davor`, Katalog-Prüfsumme
  `3ee5b468245eca907db023d7beb708a6`, `economy_integrity_check()` 26 × 0, CI des Merge-Commits vollständig grün.
- Lauf zwischen 10:39:12 und 10:39:18 UTC, im ersten Anlauf.
- Journal danach: ID 225 = 0223 (`when` 1798272337292), ID 226 = 0224 (`when` 1798281556267, 10:39:16 UTC); 225 Einträge, die 223 alten unverändert, keine
  ausstehende Migration.
- Nachprüfung bestanden, zusätzlich zu Lovables Bericht eigens nachgelesen: `zustand.sql` = `danach`, Katalog-Prüfsumme unverändert, Eigentümer und Rechte von
  `versorgung_since` unverändert; `lab` 05.01.2027 00:00 UTC, die elf öffentlichen Karten NULL; `economy_integrity_check()` 26 × 0; 0 gebuchte Versorgungstage,
  0 Zulassungen. Nur von Lovable ausgeführt: `docs/sql/ft3-3-p1/zustand.sql` und `docs/sql/ft3-3-p3/zustand.sql`, beide `danach`.
- Der Lauf enthielt keine Veröffentlichung, keinen Zeitplan und keine Testbuchung. Der Zeitplan kam danach mit eigener Freigabe (`docs/ft4-e1-lab.md`, Abschnitt 6).

**27.12.2026 – 0225 mit Begleitmigration 0226 (FT4 E1 Schonfrist)**

- Fachlich: `0225_ft4_e1_schonfrist.sql`, Hash `bb668936729954b7a78ae95f1aca3a6db2c94ce15dc73ad21e60310161256f91`, über PR #253 nach `main` (Merge-Commit `f78d683`).
  Ändert nur eine Stelle in `versorgung_book`. Freigabe Stephan 27.12.2026 für 0225 und 0226.
- Begleitend: `0226_apply_0225_ft4_e1_schonfrist.sql`, Inhalt exakt `SELECT 1;`, Hash
  `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a` (Lovable-Commit `2945f48`).
- Vorher veröffentlicht, mit eigener Freigabe: `017856ed4018d99db6fcbf29f1b57950b73e1c40`, 27.12.2026 09:18:59 UTC (Angabe Lovable, `published_commit_sha`).
- Lauf zwischen 09:46:47 und 09:46:55 UTC, im ersten Anlauf. Ausstehend war ausschließlich 0225.

| Prüfpunkt, selbst nachgelesen | vorher (09:44:44 UTC) | nachher (09:48:23 UTC) |
| --- | --- | --- |
| `docs/sql/0225/zustand.sql` | `davor` | `danach` |
| Prüfsumme des Quelltexts von `versorgung_book` | `597e7e6d475ae55f0d6cdade9c25fcce` | `f0ae46c1680b5e9cea1370472e35c2a9` (Sollwert) |
| Eigentümer, SECURITY DEFINER, `search_path`, Rechte | `postgres`, ja, `public`, nur `service_role` | gleich |
| Katalog-Prüfsumme aller übrigen Objekte und Rechte | `3a54f9fd81c0db9eefddba863f2638a6` | gleich |
| Journal | 225 Einträge, letzte ID 226 | 227 Einträge, letzte ID 228 |
| Prüfsumme der Journalzeilen bis ID 226 | `b7ef0ba709097e2c43e5a3666d23e747` | gleich |
| `economy_integrity_check()` | 26 × 0 | 26 × 0 |
| `versorgung_pruefung()` | nicht abgefragt | 12 Zeilen, 0 Fehler |
| Stichtage | nur `lab`, 05.01.2027 00:00 UTC | gleich |
| Gebuchte Versorgungstage | 0 | 0 |

- Neue Journalzeilen: ID 227 = 0225 (`when` 1798297947497), ID 228 = 0226 (`when` 1798364812418, 09:46:52 UTC). Keine ausstehende Migration.
- Zeitplan `supply-sweep` nach dem Lauf unverändert (15 Minuten, Wartezeit 15 Sekunden).
- Lovable konnte `zustand.sql` nicht unverändert ausführen (kein Leserecht seiner Rolle auf `versorgung_tage`) und nahm eine Arbeitskopie ohne die Spalte `frueh`; diese las es getrennt: 0. Die Werte oben stammen aus der eigenen Abfrage.
- Keine Veröffentlichung, keine Aktivierung, kein Stichtag, keine Testbuchung im Lauf.

**30.12.2026 – 0230, 0231 und 0232 mit Begleitmigration 0233 (Ritterlauf)**

- Fachlich, alle drei unverändert gegenüber der geprüften Fassung: `0230_mark_schutz.sql`, `0231_story_state.sql`, `0232_ritter_sitze.sql`, über PR #271,
  #272 und #278 nach `main` (Stand des Laufs `de04a49`, volle CI grün). Freigabe Stephan 30.12.2026.
- 0227 und 0228 standen nicht mehr im Journal (PR #281) und liefen nicht mit. Die Nummern 0227 bis 0229 sind im Journal nicht belegt.
- Begleitend: `0233_apply_0230_0231_0232_ritterlauf.sql`, Inhalt exakt `SELECT 1;` (Lovable-Commit `75ce0a3`).
- Lauf zwischen 11:24:04 und 11:24:18 UTC, im ersten Anlauf.

| ID | Datei | Hash | `when` |
|---|---|---|---|
| 229 | 0230 | `3e05682a05e13ea2267b0dcd1dd07e890ab9f960b12643d9144d71977204867d` | 1798543560000 |
| 230 | 0231 | `9206af21573ccfd92fddf5bfaaba627d34c8e0647b0338be88d457a8eb0ddd3f` | 1798543620000 |
| 231 | 0232 | `de9ecc290329b4a620c36c5439734671bd66e8e8e2e6d84e3458c23da3cb92ae` | 1798543680000 |
| 232 | 0233 | `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a` | 1798629849378 |

- Vorher: 227 Einträge, letzte ID 228; ausstehend genau die drei; `voraussetzungen.sql` 7 von 7 `ok`; `abgleich.sql` keine Zeile. Nachher: 231 Einträge,
  nichts ausstehend, Zeilen bis ID 228 unverändert.
- Nachprüfung (Bericht Lovable): `zustand.sql` zu 0230 5 von 5, zu 0231 7 von 7, zu 0232 13 von 13 `passt`; `abgleich.sql` weiter keine Zeile.
- Zusätzlich eigene Leseabfrage um 11:25:34 UTC: Journal, Rümpfe, Ausführungsrechte, Tabellenrechte, Zeilenschutz, sieben Trigger und Realtime
  bestätigt; `story_state` und `ritter_sitze` leer; `versorgung_since` und `versorgung_book` unverändert. `economy_integrity_check()` lief nicht.
- Lovable ergänzte `src/integrations/supabase/types.ts` um beide Tabellen und vier Funktionen. **Merken:** Nach einem Lauf mit neuen Tabellen kann ein Test,
  der den Quelltext durchsucht, an dieser erzeugten Datei scheitern. Deshalb die CI auf dem Commit des Laufs abwarten.
- Für den nächsten Lauf: `when` muss später liegen als 1798629849378. Das gilt auch für die zurückgestellte Versorgung (0227, 0228).
- Keine Veröffentlichung durch den Lauf. Code danach mit eigener Freigabe veröffentlicht: `35a4477e`, 30.12.2026, 13:53 UTC (Angabe Lovable). Ablauf: `docs/lauf2-0230-0232.md`.

**30.12.2026 – 0234 und 0235 mit Begleitmigration 0236 (Geldpaket)**

- Fachlich, beide unverändert gegenüber der geprüften Fassung: `0234_stiftung_wachstum.sql`, `0235_truhe_groesser.sql`, über PR #286 nach `main`
  (Stand des Laufs `d8f99598`, volle CI grün). Freigabe Stephan 30.12.2026.
- Begleitend: `0236_apply_0234_0235_geldpaket.sql`, Inhalt exakt `SELECT 1;` (Lovable-Commit `36608538`).
- Lauf zwischen 18:17:23 und 18:17:30 UTC, im ersten Anlauf.

| ID | Datei | Hash | `when` |
|---|---|---|---|
| 233 | 0234 | `fb51d3ab724d977f33476a0e9fbf5650312820824ea646deca40aed94fcffc8c` | 1798639364271 |
| 234 | 0235 | `2653ee1ae12ed1750e6c77e8a16eebdb9e6c8b2a9edf721fbec2807b9b90d119` | 1798646137347 |
| 235 | 0236 | `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a` | 1798654647999 |

- Vorher 231 Einträge, letzte ID 232; ausstehend genau die zwei. Nachher 234 Einträge, nichts ausstehend, Zeilen bis ID 232 unverändert.
- `docs/sql/0234/zustand.sql` und `docs/sql/0235/zustand.sql`: vorher `davor`, nachher `danach`, Spalte `katalog` gleich (`168f1d6c…`).
- Zusätzlich eigene Leseabfragen vor (18:16:09 UTC) und nach dem Lauf (18:19:01 UTC): Journal, Rümpfe, Rechte und Katalog bestätigt;
  `versorgung_since` weiter nur `lab`; `economy_integrity_check()` 26 × 0.
- Zeitpunkt 09.01.2027, 00:00 UTC, wirkt in der Datenbank von selbst. Rücknahme nur davor. Keine Veröffentlichung durch den Lauf; Code danach mit
  eigener Freigabe veröffentlicht (`36608538`, 30.12.2026, Angabe Lovable).
- Für den nächsten Lauf: `when` muss später liegen als 1798654647999.

**31.12.2026 – 0237 mit Begleitmigration 0238 (Dorffragen)**

- Fachlich, unverändert gegenüber der geprüften Fassung: `0237_dorffragen.sql`, über PR #302 nach `main` (Stand des Laufs `df27cf09`; volle CI
  grün auf `a8ed4d15`, gleicher Inhalt). Freigabe Stephan 31.12.2026.
- Begleitend: `0238_apply_0237_dorffragen.sql`, Inhalt exakt `SELECT 1;` (Lovable-Commit `fcb7998e`, CI und Main Guard grün).
- Lauf zwischen 16:45:59 und 16:46:47 UTC, im ersten Anlauf.

| ID | Datei | Hash | `when` |
|---|---|---|---|
| 236 | 0237 | `e9f55c5511cb5a98b2299db97ff639aed4d6af236f86a24e4abe2160b4e7e053` | 1798734095110 |
| 237 | 0238 | `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a` | 1798735597149 |

- Vorher 234 Einträge, letzte ID 235; ausstehend genau 0237. Nachher 236 Einträge, nichts ausstehend, Zeilen bis ID 235 unverändert.
- `docs/sql/0237/zustand.sql`: vorher `davor`, nachher `danach`, `fremde_rechte` 0. 5.374 gespeicherte Antworten, Prüfsumme vorher und nachher gleich
  (`18c52655a39d65996532a317741e27b3`).
- Grundlage sind Lovables Rohausgaben; **keine eigene Leseabfrage**. `economy_integrity_check()` lief nicht. `dorffragen_since` durfte Lovable nicht
  ausführen und las den Quelltext: 03.01.2027, 00:00 UTC für jede Karte, ohne Karte NULL.
- Lovable ergänzte `src/integrations/supabase/types.ts` um die Spalte `frage` und drei Funktionen.
- Keine Veröffentlichung durch den Lauf; Stephan hat danach veröffentlicht: `fcb7998e` (`published_commit_sha`, gelesen 31.12.2026, 17:04 UTC).
- Für den nächsten Lauf: `when` muss später liegen als 1798735597149, die nächste freie Nummer auf `main` ist 0239.

**01.01.2027 – 0239 mit Begleitmigration 0240 (Gedächtnis des Ausgangs)**

- Fachlich, unverändert gegenüber der geprüften Fassung: `0239_ausgang_gedaechtnis.sql`, über PR #329 nach `main` (Stand des Laufs `c9a1981f`; volle CI
  grün auf `1e45b773`, gleicher Inhalt). Freigabe Stephan 01.01.2027.
- Begleitend: `0240_apply_0239_ausgang_gedaechtnis.sql`, Inhalt exakt `SELECT 1;` (Lovable-Commit `c4246432`, CI und Main Guard grün).
- Lauf zwischen 09:15:33 und 09:15:40 UTC, im ersten Anlauf.

| ID | Datei | Hash | `when` |
|---|---|---|---|
| 238 | 0239 | `9e1ad97263494277f6c575ae6081f6c1d059d198317e045b6e79668c39bcee48` | 1798794281481 |
| 239 | 0240 | `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a` | 1798794937827 |

- Vorher 236 Einträge, letzte ID 237; ausstehend genau 0239. Nachher 238 Einträge, nichts ausstehend, Zeilen bis ID 237 unverändert.
- `docs/sql/0239/zustand.sql`: vorher alle fünf Zeilen `vorhanden = false`, nachher alle fünf `vorhanden` und `passt`. Über `psql` fehlte Lovable ein
  Leserecht auf `auth`; dieselbe Abfrage lief vollständig über das Lesewerkzeug. Keine Rechte geändert, kein Inhalt von `stroll_memory` gelesen.
- Grundlage sind Lovables Rohausgaben; **keine eigene Leseabfrage**. `economy_integrity_check()` lief nicht.
- Lovable ergänzte `src/integrations/supabase/types.ts` um die Tabelle `stroll_memory` und die Funktion `stroll_memory_keep`.
- Keine Veröffentlichung durch den Lauf; Stephan hat danach veröffentlicht: `c4246432` (`published_commit_sha`, gelesen 01.01.2027, 09:44 UTC).
- Für den nächsten Lauf: `when` muss später liegen als 1798794937827, die nächste freie Nummer auf `main` ist 0241.

**01.01.2027 – 0241 und 0242 mit Begleitmigration 0243 (P2-B07 und P2-B10)**

- Fachlich, unverändert gegenüber der geprüften Fassung: `0241_p2_b07_rangpruefung.sql` über PR #266, `0242_p2_b10_meister.sql` über PR #291 nach
  `main` (Stand des Laufs `aa3bec59`; volle CI und Main Guard grün). Freigabe Stephan 01.01.2027.
- Begleitend: `0243_apply_0241_0242.sql`, Inhalt exakt `SELECT 1;` (Lovable-Commit `134b68f6`).
- Lauf zwischen 21:13:51 und 21:13:59 UTC, im ersten Anlauf.

| ID | Datei | Hash | `when` |
|---|---|---|---|
| 240 | 0241 | `0b1503089645c424739bff15feec88faa8e66c8fb14588276fc4efe9cd7b3aec` | 1798836219151 |
| 241 | 0242 | `91d60ed6650b455dddca9758396b6a2381f1e890b26380c116d2e96a3fea172a` | 1798836273092 |
| 242 | 0243 | `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a` | 1798838035510 |

Eigene Leseabfrage direkt vorher (21:12 UTC) und nachher (21:15 UTC), zusätzlich zu Lovables Rohausgaben:

| | Vorher | Nachher |
|---|---|---|
| Einträge, letzte ID | 238, 239 | 241, 242 |
| Ausstehend | genau 0241 und 0242 | nichts |
| `docs/sql/p2-b07/zustand.sql` | zweimal `davor` | zweimal `danach`, `p2_b10 = true` |
| `docs/sql/p2-b10/zustand.sql` | `davor`, `p2_b07 = false` | `danach`, `p2_b07 = true`, Stichtag 19.01.2027, 00:00 UTC |
| `monument_deposit_price` | `9f0fa98467caa1353b2577ae0d8efb96` | `464d1321bd442043b366a6401de89521` |
| `purchase_guard` | `b881509d785080a8fe7fac9a8e130171` | `45b93753cc3710c3df04e59fe8dcab7b` |
| `purchase_material` | `6a4af51f841db4212a46473300a5fd9d` | `89d9b7213a9446ba978ea00f33655704` |
| `meister_since` | nicht vorhanden | `7283e6a6052d660ca8dfeb04c965066b`, nur `service_role` |
| Alles Übrige in `public` (Funktionen, Tabellen, Spalten, Regeln, Trigger, Rechte) | `d4faf546d63a0e961ce711baa0457bf6` | gleich |

- Eigentümer, `SECURITY DEFINER`, `search_path` und Rechte der drei vorhandenen Funktionen sind gleich geblieben.
- `economy_integrity_check()` nachher: 26 Prüfungen, 0 Fehler. Stichtag der Versorgung unverändert (nur `lab`, 05.01.2027).
- Lovable ergänzte `src/integrations/supabase/types.ts` um die Funktion `meister_since`.
- Keine Veröffentlichung durch den Lauf (`published_commit_sha` vorher und nachher `781b0f34`). Danach mit eigener Freigabe veröffentlicht: `134b68f6`, 21:22 UTC.
- Für den nächsten Lauf: `when` muss später liegen als 1798838035510, die nächste freie Nummer auf `main` ist 0244.

### Was belegt ist und was nur vorhanden ist

| Migrationen | Stand | Beleg |
|---|---|---|
| 0241, 0242 (+ 0243) | ausgeführt und nachkontrolliert, 01.01.2027; P2-B07 gilt in der Datenbank seit dem Lauf, P2-B10 ab 19.01.2027, Wirkung danach noch zu prüfen; Code veröffentlicht am selben Tag | Lauf oben; Lovable-Commit `134b68f6`; IDs 240–242; `docs/p2-b07-rangpruefung.md`, `docs/meister.md` |
| 0239 (+ 0240) | ausgeführt, Vorher und Nachher durch Lovable geprüft, 01.01.2027; Code veröffentlicht am selben Tag; Abgleich zwischen zwei Geräten im Spiel offen | Lauf oben; Lovable-Commit `c4246432`; IDs 238, 239; `docs/ausgang-gedaechtnis.md` |
| 0237 (+ 0238) | ausgeführt, Vorher und Nachher durch Lovable geprüft, 31.12.2026; Start 03.01.2027 gesetzt, Wirkung danach noch zu prüfen; Code veröffentlicht am selben Tag | Lauf oben; Lovable-Commit `fcb7998e`; IDs 236, 237; `docs/dorffragen.md` |
| 0234, 0235 (+ 0236) | ausgeführt und nachkontrolliert, 30.12.2026; Zeitpunkt 09.01.2027 gesetzt, Wirkung danach noch zu prüfen; Code veröffentlicht am selben Tag | Lauf oben; Lovable-Commit `36608538`; IDs 233–235; `docs/geldpaket.md` |
| 0223 (+ 0224) | ausgeführt und nachkontrolliert, 26.12.2026; Stichtag nur für `lab`, 05.01.2027, Wirkung danach noch zu prüfen | Lauf oben; Lovable-Commit `9715bc4`; 0223 = ID 225, 0224 = ID 226; `docs/ft4-e1-lab.md` |
| 0221 (+ 0222) | ausgeführt und nachkontrolliert, 26.12.2026; keine Karte gekoppelt, Versorgung nicht aktiviert | Lauf oben; Lovable-Commit `db3e87d`; 0221 = ID 223, 0222 = ID 224; `docs/ft4-e1-migration.md` |
| 0219 (+ 0220) | ausgeführt und nachkontrolliert, 24.12.2026; Code nicht veröffentlicht, Versorgung nicht aktiviert | Lauf oben; Lovable-Commit `44ba49c`; 0219 = ID 221, 0220 = ID 222 |
| 0217 (+ 0218) | ausgeführt und nachkontrolliert, 23.12.2026; Code veröffentlicht am selben Tag; Stichtag 04.01.2027 gesetzt, Wirkung danach noch zu prüfen | Lauf oben; Lovable-Commit `d46b40d`; 0217 = ID 219, 0218 = ID 220; `docs/ft2-3.md` |
| 0215 (+ 0216) | ausgeführt und nachkontrolliert, 22.12.2026; Versorgung nicht aktiviert | Lauf oben; Lovable-Commit `130f802`; 0215 = ID 217, 0216 = ID 218 |
| 0211, 0212, 0213 (+ 0214) | ausgeführt, 20.12.2026; vor T und am 22.12.2026 nach T nachkontrolliert; Wirkung von Speicher 3 an einem Dorf offen | Nachtrag und Nachprüfung oben; Lovable-Commit `6b6cf73`; IDs 213–216 |
| 0209 (+ 0210) | ausgeführt, 20.12.2026; vor T und am 22.12.2026 nach T nachkontrolliert; Titelkauf und Ablehnungen im Betrieb offen | Nachtrag und Nachprüfung oben; Lovable-Commit `b15bcdc`; IDs 211, 212 |
| 0207 (+ 0208) | ausgeführt und nachkontrolliert, 20.12.2026 | Nachtrag oben; Lovable-Commit `7079425`; IDs 209, 210 |
| 0205 (+ 0206) | ausgeführt, 19.12.2026; am 22.12.2026 nachkontrolliert; Funktionsprobe nicht durchgeführt, Ablehnung unzulässiger Gründungen offen | Nachtrag und Nachprüfung oben; Lovable-Commit `bbf556f`; IDs 207, 208 |
| 0188, 0189 (+ 0190) | ausgeführt und nachkontrolliert, 05.12.2026 | Lauf oben |
| 0191 (+ 0192) | ausgeführt und nachkontrolliert, 06.12.2026 | Lauf oben, Abnahmebericht |
| 0193 (+ 0194) | ausgeführt und nachkontrolliert, 06.12.2026 12:59:30 UTC | Lauf oben, Abnahmebericht |
| 0202, 0203 (+ 0204) | ausgeführt und nachkontrolliert, 16.12.2026 (19:35:37 / 19:36:31 UTC); Wirtschaftsschalter und Integritätsprüfung nicht ausgeführt | Lauf oben; Lovable-Commit `7972027`; 0202 = ID 204, 0203 = ID 205, 0204 = ID 206 |
| 0199, 0200 (+ 0201) | ausgeführt und nachkontrolliert, 07.12.2026; Integritätsprüfung nachgeholt am 07.12.2026 13:29:34 UTC, 26 × 0 | Lauf oben; Lovable-Commit `b14c852`; 0199 = ID 201, 0200 = ID 202, 0201 = ID 203 |
| 0197 (+ 0198) | ausgeführt und nachkontrolliert, 07.12.2026 | Lauf oben; Lovable-Commit `70cee2a`; 0197 = ID 199, 0198 = ID 200 |
| 0195 (+ 0196) | ausgeführt und nachkontrolliert, 06.12.2026 | Lovable-Commit `4b9cbcb`; Journalauszug vom 06.12.2026 (0195 = ID 197, 0196 = ID 198, Hash und `when` wie im Dateijournal); 47 Trigger auf 16 Tabellen, Integrität 26 × 0. `docs/eingangswaechter-0195.md` |
| 0180, 0182, 0184 (+ 0181, 0183, 0185, 0186) | Lauf am 02.12.2026 18:34 UTC ausgelöst; in der Produktion ausgeführt; Nachkontrolle, einzelner Journaleintrag und Veröffentlichung hier nicht dokumentiert | Lovable-Commit `703ebc7` („Migrationslauf 0180–0186 ausgelöst“); ihre Funktionen stehen im Leseexport vom 06.12.2026. 0182 und 0184 wurden am 04.12.2026 (Commit `f31f94c`) nach dem Lauf präzisiert: historisch veränderte Dateien, weder repariert noch erneut ausgeführt. Einzelheiten im Abschnitt „Aktueller Stand“ von `docs/g0-platzierung.md`, `docs/p6-aktivierung.md`, `docs/begegnungspaket.md` |
| alle früheren | historisch vorhanden; vor dem Lauf von 0193 stand nichts aus | einzelne Stände in `AGENTS.md` und den jeweiligen Dokumenten |

Stand nach dem letzten Lauf (01.01.2027): Produktion bei ID 242 (0243), 241 Einträge, keine ausstehende Migration. Diese Zeile veraltet mit dem
nächsten Lauf – maßgeblich ist immer die lesende Prüfung des Produktionsjournals.

## 6. Vorlage für einen Lovable-Auftrag

```text
Auftrag: Migration <NNNN_name> in der Produktion einspielen. Freigabe: Stephan, <Datum>.

Freigegebenes Ausführungspaket (vollständig):
- <NNNN_name>.sql, SHA-256 <hash>
- eine neue technische Begleitmigration, Inhalt ausschließlich: SELECT 1;

1. Vorprüfung, nur lesend:
   - Stand von main und _journal.json; SHA-256 der Datei(en) gegen die Werte oben.
   - drizzle.__drizzle_migrations: welche Migrationen stehen aus? Vollständige Liste nennen.
   - Vorher-Zustand mit <docs/sql/…/01_….sql> erfassen und sichern.
2. STOPP und Meldung, ohne etwas zu starten, wenn
   - ein Hash abweicht,
   - irgendeine Migration aussteht, die oben nicht genannt ist,
   - der Vorher-Zustand nicht dem erwarteten entspricht.
3. Ausführung: über den regulären Lovable-Workflow eine Begleitmigration mit genau `SELECT 1;` anlegen.
   Nichts sonst ändern. Kein manueller Journal-Eingriff. Keine Reparatur alter Journalabweichungen.
4. Nachprüfung, nur lesend:
   - Dateien und Hashes (auch die Begleitmigration, mit ihrer tatsächlichen Nummer);
   - Journal: Produktions-IDs, Hash, when, Reihenfolge; keine unerwartete Migration;
   - Nachher-Zustand mit <docs/sql/…> gegen die Sollwerte; Rechte, SECURITY DEFINER, search_path, Trigger.
5. Bericht: Vorher und Nachher vollständig, mit den Rohausgaben.
6. Keine Veröffentlichung. Sie braucht eine gesonderte Freigabe.
```

## 7. Auskunft des Lovable-Supports vom 07.12.2026

Supportkontakt: Ulrik (Lovable), 07.12.2026, mitgeteilt von Stephan. **Alles in diesem Abschnitt ist eine Aussage des
Lovable-Supports, keine eigene Messung.** Wo wir etwas davon unabhängig wissen, steht es in der rechten Spalte.

| Nr. | Aussage des Lovable-Supports | Eigener Stand dazu |
|---|---|---|
| 1 | Das Migrationstool verwendet den Standard-Drizzle-Migrator `migrate()` aus `drizzle-orm`. | nicht einsehbar; passt zu Tabelle, Hash und `when`-Regel, die wir beobachten |
| 2 | Alle ausstehenden Migrationen eines Laufs werden über eine dedizierte Verbindung in einer gemeinsamen Transaktion ausgeführt. | nicht gemessen |
| 3 | Scheitert eine Migration, wird der gesamte Lauf zurückgerollt. Auch die Journaleinträge werden in dieser Transaktion geschrieben. | nicht gemessen; bisher ist kein Lauf gescheitert |
| 4 | Migrationen dürfen keine eigenen `BEGIN`, `COMMIT` oder `ROLLBACK` enthalten. | lokal verifiziert: keine Migrationsdatei bis 0198 enthält eine |
| 5 | Nicht-transaktionale Anweisungen wie `CREATE INDEX CONCURRENTLY` werden nicht außerhalb der Transaktion ausgeführt, sondern lassen den gesamten Lauf scheitern. | lokal verifiziert: keine Migrationsdatei bis 0198 enthält `CONCURRENTLY` |
| 6 | Drizzle berücksichtigt nur Journaleinträge, deren `when` neuer ist als der zuletzt angewendete Eintrag. Ältere werden übersprungen. | lokal verifiziert für das Dateijournal (`migration-journal.test.ts`); deckt sich mit Abschnitt 4 |
| 7 | Lovable liest nach dem Lauf das Journal zurück und meldet registrierte und übersprungene Einträge. | Rückmeldungen dieser Art liegen für die Läufe in Abschnitt 5 vor; sie ersetzen die fachliche Nachprüfung nicht |
| 8 | Ein Test Draft mit eigenem Backend verwendet eine separate Datenbank. Änderungen dort betreffen zunächst nicht die Produktion. Vor Tests ist das Banner mit den Beispieldaten zu kontrollieren. | von uns nicht genutzt und nicht geprüft |
| 9 | Lovable gibt keine internen Details zur Worker-Verbindung oder zu internen Umgebungsvariablen heraus. | folglich nicht einsehbar: Rolle, Sitzungseinstellungen (auch die Zeitzone) und Zeitlimits der Worker-Verbindung |

Was daraus für die Arbeit folgt – als Regel dieses Projekts, nicht als Aussage von Lovable:

- Ein Lauf ist nach dieser Auskunft ganz oder gar nicht. Steht neben der freigegebenen Migration eine weitere aus und
  scheitert eine von beiden, ist keine eingespielt. Die Regel „eine unerwartete ausstehende Migration bedeutet STOPP“
  (Abschnitt 3) gilt unverändert.
- Eine Migration, die absichtlich mit einem Fehler abbricht (so 0197 bei unbekanntem Zustand), lässt den ganzen Lauf
  scheitern, auch die Begleitmigration. Das ist gewollt; die lesende Vorprüfung zeigt den Fall vorher.
- Kein `BEGIN`/`COMMIT`/`ROLLBACK` und kein `CONCURRENTLY` in Migrationsdateien (Abschnitt 4). Ein Index auf einer
  großen Tabelle braucht deshalb eine eigene Planung, weil er die Tabelle für die Dauer des Laufs sperrt.
- Die unteilbare Form fachlicher Migrationen seit 0188 bleibt, obwohl die Auskunft sie teilweise überflüssig macht:
  Sie hängt nicht davon ab, dass die Auskunft dauerhaft zutrifft.
- Weiterhin gilt: Eine Erfolgsmeldung belegt keine erfolgreiche Migration. Entscheidend ist die lesende Nachprüfung.
- Wegen Punkt 9 darf keine Migration von Sitzungseinstellungen der Worker-Verbindung abhängen. Das betrifft
  insbesondere die Zeitzone (`docs/zeitzone-datenbanktests.md`).
- Ein Test Draft (Punkt 8) ist kein freigegebener Weg dieses Projekts. Wer ihn nutzen will, klärt das vorher mit
  Stephan.

## 8. Zeitpläne: Einstellungen, die Lovable nicht kennt

Keine Migration, aber dieselbe Falle: Eine Änderung in der Produktion, die weder im Repo noch in Lovables Verwaltung steht. Zeitpläne sind Einträge in `cron.job`. Lovables Zeitplanverwaltung kennt nur Name,
Takt, Zielpfad und Inhalt, **keine Wartezeit** (Auskunft des Lovable-Agenten, 27.12.2026).

**Betroffen: `supply-sweep`, Job 5.** Die Wartezeit steht seit 27.12.2026 auf 15 statt 5 Sekunden, direkt per `cron.alter_job` eingetragen. Grund und Messwerte: [Lasttest](ft4-e1-lasttest.md), Abschnitt 5.

**Risiko:** Ändert jemand den Zeitplan über Lovable oder legt ihn dort neu an, kann die Angabe verloren gehen; dann gelten wieder 5 Sekunden, ohne Fehlermeldung. Dasselbe ist möglich, wenn Lovable den Schlüssel erneuert. Beides ist nicht erprobt.

**Regeln:**

1. `supply-sweep` nicht über Lovable ändern, sondern per `cron.alter_job`, mit eigener Freigabe. Das gilt auch für die **Umstellung auf 5 Minuten, geplant am 06.01.2027 (nicht freigegeben):** nur den Takt übergeben, der Befehl bleibt dann stehen:
   `SELECT cron.alter_job(job_id := 5, schedule := '*/5 * * * *');`
2. Nach jeder Änderung an Zeitplänen und nach jeder Schlüsselerneuerung `docs/sql/ft4-lab-nachweis/03_takt.sql` lesend ausführen. Erwartet: `im_auftrag_ms` = 15000.
3. Den Befehl nie ausgeben, er enthält den Schlüssel. Zum Vergleich Prüfsummen nehmen (`md5(command)`).
4. Vorher prüfen, dass der Ausgangsstand stimmt, und bei Abweichung ohne Änderung abbrechen.
