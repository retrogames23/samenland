# Datenbankmigrationen über Lovable – verbindlicher Ablauf

Für jede ChatGPT- und Claude-Instanz, die an Migrationen dieses Projekts arbeitet: **vor jeder Datenbankarbeit lesen.**
Über jeden Schritt in der Produktion entscheidet Stephan; ausgeführt wird er von Lovable. Agenten ohne Lovable-Zugang
bereiten vor und prüfen, sie spielen nichts ein.

Quellen dieser Seite: die Auskünfte von Lovable zum eigenen Workflow und die zwei abgenommenen Produktionsläufe vom
05.12. und 06.12.2026 (Abschnitt 5). Was darüber hinausgeht, ist hier nicht behauptet.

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
  ID 193); darauf verlassen darf man sich nicht. Zugeordnet wird über Hash und Zeitkennung.
- `when` ist die Zeitkennung aus dem Dateijournal, **kein** unabhängig protokollierter Ausführungszeitpunkt.
- `when` muss strikt größer sein als beim jüngsten bereits ausgeführten Eintrag: Drizzle überspringt eine Migration,
  deren `when` nicht später liegt (`migration-journal.test.ts` hält das für das Dateijournal fest).
- Historische `edited`-Einträge und andere Journalauffälligkeiten sind ein eigener Vorgang. Sie werden nicht nebenbei
  repariert, nur weil der Worker sie anzeigt.
- **Eine Erfolgsmeldung von Lovable belegt keine erfolgreiche Migration.** Entscheidend ist die anschließende Prüfung
  von Journal und fachlichem Datenbankzustand.
- Ob der Worker eine Migration und ihre Registrierung in einer gemeinsamen Transaktion ausführt, ist nicht belegt.
  Fachliche Migrationen sind deshalb seit 0188 je **eine** unteilbare Anweisung mit eigener Zustandsprüfung, die einen
  zweiten Lauf erkennt (`docs/strassenarchiv-0189.md`, Abschnitt „Atomare Form“).
- `drizzle/schema.ts` bleibt leer, Snapshots bleiben leer (Projektkonvention, siehe `AGENTS.md`).

## 5. Belegte Läufe

**05.12.2026 – 0188 und 0189 mit Begleitmigration 0190**

- Begleitmigration `0190_apply_0188_0189_produktionsfreigabe.sql`: Kommentarzeilen zur Freigabe und `SELECT 1;`.
- Der Worker führte die ausstehenden Migrationen 0188, 0189 und 0190 in einem Lauf aus – auch mehrere fachliche
  Migrationen laufen also gemeinsam, wenn sie ausstehen.
- Hashes: 0188 `6930af46deca6e1cf2e817e02b6ca88e2c6294cbe4a5a5c681fe212b3e066d30`, 0189
  `79619319095948d35690cb1680dc58e6b7924091170d07391e1b91c6abf97844`.
- Erster dokumentierter Beleg für das Verfahren.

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
  offene PR #134 trägt eine eigene Datei 0192 und muss deshalb vor seinem Merge umnummeriert werden.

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
