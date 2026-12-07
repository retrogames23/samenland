# Register der bekannten Produktionsabweichungen

Stand: 07.12.2026. Dieses Register hält fest, wo die Produktionsdatenbank und das Repository (ein Neuaufbau aus dem
Migrationsjournal) bekanntermaßen voneinander abweichen – mit Ursache, Bewertung und Status. Es ist die eine Stelle
dafür; andere Dokumente verweisen hierher.

Grundlage sind vier rein lesende Prüfungen vom 06.12.2026, ausgeführt von Lovable, ausgewertet außerhalb des
Repositorys: Funktionsabgleich (170 Funktionen), Journalabgleich (197 Einträge), Schemaabgleich (1.594 Inventarzeilen
in 18 Kategorien) und die Bestandsaufnahme der Kassenfunktionen. Was hier steht, ist dort belegt oder im Repository
nachvollziehbar; Vermutungen sind als solche bezeichnet.

**Regeln**

- Eine Abweichung wird nie stillschweigend „repariert“. Jede Angleichung ist eine eigene Entscheidung von Stephan:
  entweder das Repository folgt der Produktion (Nachtragsmigration, in der Produktion wirkungslos) oder die Produktion
  wird geändert (eigene Freigabe, eigener Lauf).
- Eine eingespielte Migrationsdatei wird nicht nachträglich geändert, auch nicht, um eine Abweichung zu erklären.
- Wer eine neue Abweichung findet, trägt sie hier ein, bevor er etwas daran ändert.
- Ursache der meisten Einträge: Bis etwa 20.11.2026 wurden einzelne Änderungen direkt in der Produktion ausgeführt,
  ohne Journaleintrag. Keine der 197 registrierten Migrationen erzeugt die unten genannten Produktionsfassungen.

## 1. Offene Abweichungen

| Nr. | Objekt | Produktion | Repository (Neuaufbau) | Bewertung | Status |
|---|---|---|---|---|---|
| A1 | Funktion `village_raids(uuid, timestamptz, timestamptz)` | unregelmäßiger Überfallplan, gleich `village_raid_list` und TypeScript `raidPlan` (Rumpf-md5 `67697c13…`) | alte 17-Tage-Regel aus 0014 (`7ac2ca07…`) | Produktion ist die gewollte Fassung. Nur über `village_balance_legacy` erreichbar (Zeit vor dem 12.11.2026). | Nachtrag im Repository geplant, nicht freigegeben |
| A2 | Funktion `village_tax_pop(uuid, double precision, timestamptz)` | zählt sechs Versorgungsbauten (mit `markethall`, `guildhall`; `42f7418c…`) | vier (0057; `8eea9ebe…`) | Am 06.12.2026 rechnerisch ohne Wirkung: 0 Dörfer betroffen. | Nachtrag im Repository geplant, nicht freigegeben |
| A3 | Funktion `claim_referral(uuid, uuid)` | Rumpf aus `0108_referral_any_map.sql`, ohne Prüfung „gleiche Karte“ (`918137e8…`) | Rumpf aus 0027 (`0b3a140a…`) | Seit 0179 für Spieler gesperrt, kein Aufrufer. Ohne Wirkung. | offen; Aufräumfrage |
| A4 | Funktion `princely_errand(uuid, text)` | vorhanden: SECURITY DEFINER, `search_path=public`, ausführbar für `authenticated` und `service_role` (`6e2b405c…`) | fehlt | Vom Client benötigt (Hofdienst). Bucht kein Geld. Ohne sie ist die Fürstenaufgabe „court“ in einer neuen Umgebung nicht erfüllbar. | Nachtrag im Repository geplant, nicht freigegeben |
| A5 | Tabelle `build_mail` | vorhanden (vier Spalten: `user_id`, `enabled`, `lang`, `created_at`) | fehlt; Tests legen einen Platzhalter an | Vom Client beschrieben, von `purge_user_data` gelöscht. | offen |
| A6 | Rechte auf `princely_errands` | alle direkten Tabellenrechte für `anon`, `authenticated`, `service_role` | `anon` keine, `authenticated` nur SELECT | Kein wirksamer Schreibzugriff für Spieler: RLS ist an, es gibt nur eine Leserichtlinie. Ursache: 0159 lässt Rechte einer vorhandenen Tabelle unverändert und schränkt nur beim Neuanlegen ein. | Härtung der Produktion entschieden (SELECT bleibt, direkte Schreibrechte entfallen); Umsetzung braucht eine gesonderte Freigabe |
| A7 | Name der Leserichtlinie auf `princely_errands` | `owner reads errands` | `Owners see their errands` | **Bekannte Namensabweichung, semantisch harmlos:** gleiche Definition (SELECT für `authenticated`, nur Zeilen des eigenen Dorfes). | bleibt, dokumentiert |

Zu A6 gehört ein Fehler des Repository-Stands, den die Produktion verdeckt: Der Client fragt `princely_errands` beim
Laden jeder Karte auch für Gäste ab. Ohne Leserecht für `anon` scheitert diese Abfrage. Eine eigene Änderung am Client
(`loadErrands` nur für Angemeldete) behebt das unabhängig von den Rechten. Diese Änderung liegt seit dem 07.12.2026 auf
`main` (PR #140, Merge-Commit `322f0f8`); veröffentlicht ist sie nicht.

## 2. Mit Migration 0197 behoben (eingespielt am 07.12.2026)

0197 lief am 07.12.2026 in der Produktion (Journal-ID 199, Begleitmigration 0198 = ID 200). Die Produktion war schon im
Zielzustand und blieb unverändert (Nachprüfung: vier Constraints im Zielzustand, Objektkennungen 17737–17740 gleich
geblieben). Seitdem ergibt auch ein Neuaufbau aus dem Repository diese vier Definitionen; die Abweichung besteht nicht
mehr.

| Objekt | Produktion | Repository vor 0197 | Bemerkung |
|---|---|---|---|
| `seeds_x_check`, `seeds_y_check`, `plantings_x_check`, `plantings_y_check` | `CHECK (((x >= 0) AND (x < 1024)))` bzw. `y` | `0 … 511` aus 0000/0001 | Die Karte ist seit spätestens 01.11.2026 1024 Felder groß (`MAP` in `src/game/world.ts`). 0197 hebt jede Datenbank auf den Produktionsstand und ändert in der Produktion nichts. `docs/kartenraster-0197.md` |

## 3. Gewollte Unterschiede (keine Abweichung im engeren Sinn)

| Objekt | Unterschied | Grund |
|---|---|---|
| Funktion `ankauf_since(text)` | Das Lab-Datum im Funktionstext ist je Datenbank verschieden (Produktion: 2026-11-26) | 0151 schreibt beim ersten Lauf „morgen, UTC“ in den Text, 0182 übernimmt es. Ein Vergleich über den Rumpf-Hash ist hier untauglich; verglichen werden die drei Rückgabewerte. |
| Weitere Berechtigte, Erweiterungen, Vorgaberechte, Rollen | nur in der Produktion | Plattform (Supabase), nicht Teil des Journals |

## 4. Migrationsjournal

Das Produktionsjournal (`drizzle.__drizzle_migrations`) enthält genau die 197 Einträge des Dateijournals bis 0196,
keinen mehr und keinen weniger (vollständiger Abgleich vom 06.12.2026). Seitdem kamen 0197 (ID 199) und 0198 (ID 200)
hinzu, gemeldet aus der Journalrücklesung des Laufs vom 07.12.2026; der vollständige Abgleich wurde dafür nicht
wiederholt. Bekannte Besonderheiten:

| Besonderheit | Erklärung |
|---|---|
| Hash von `0135_europa_iv_island` in der Produktion `9e733bdd…` | Datei nach dem Einspielen geändert (eine Kommentarzeile, 22.11.2026) |
| Hash von `0182_wirtschaft_oeffentlich` in der Produktion `95ebb6af…` | Datei am 04.12.2026 geändert (Besitzerprüfung der Vorabprüfungen); die erzeugten Funktionen sind textgleich |
| Hash von `0184_begegnungspaket` in der Produktion `a0b8d4e6…` | wie 0182 |
| Produktions-ID 143 fehlt | Lücke zwischen 0141 und 0142 (23.11.2026); Ursache nicht mehr feststellbar, ohne Bedeutung. Deshalb: ID = Journalindex + 1 bis 0141, + 2 ab 0142 |
| 16 Einträge mit dem Hash `17db4fd3…` | die Begleitmigrationen (`SELECT 1;`) |

Ein Neuaufbau aus den drei damals eingespielten Dateifassungen ergibt in allen 1.594 Inventarzeilen dasselbe Schema
wie die heutigen Dateien: Die drei Hash-Abweichungen haben keine Schemawirkung.

Drei SQL-Dateien liegen im Verzeichnis, stehen aber nicht im Journal und werden von keinem Aufbau ausgeführt
(`src/lib/migration-journal.test.ts` führt sie als bekannt):

| Datei | Befund |
|---|---|
| `0134_encounters_free_without_effect.sql` | Entwurf; derselbe SQL-Text ist als `0134_…_apply` registriert und eingespielt |
| `0108_referral_any_map.sql` | Inhalt steht in der Produktion (A3), kam aber nicht über das Journal dorthin |
| `0070_chat_dedupe.sql` | löscht eine einzelne Chatzeile; ob sie in der Produktion lief, ist nicht belegt |

## 5. Tabellenrechte: gewachsener Bestand und Zielbild

41 Tabellen in `public` geben `anon` oder `authenticated` direkte Schreibrechte (INSERT, UPDATE, DELETE oder
TRUNCATE); 37 davon alle vier. Das ist kein Einzelfehler, sondern das Muster der Supabase-Vorgaberechte: Jede Tabelle,
die ohne ausdrückliches `REVOKE` angelegt wird, erhält sie. Geschützt sind diese Tabellen durch RLS und
Wächter-Trigger, nicht durch das Privileg. Auf allen 41 ist RLS eingeschaltet.

Zielbild (Entscheidung Stephan 06.12.2026):

- **Neue und überarbeitete Tabellen erhalten Least-Privilege-Rechte:** `REVOKE ALL … FROM PUBLIC, anon,
  authenticated`, danach nur die ausdrücklich nötigen Rechte. Geschrieben wird über SECURITY-DEFINER-Funktionen oder
  den Server.
- **Kein pauschaler Entzug** an den 41 Bestandstabellen. Sie werden später einzeln geprüft; jede Härtung ist eine
  eigene Migration mit eigener Freigabe.
- **Keine Angleichung des Repositorys an das breite Muster.**
- Eine Migration, die eine vorhandene Tabelle übernimmt, lässt Rechte und Richtlinien nicht stillschweigend stehen:
  Sie prüft sie und bricht bei Abweichung ab, oder sie setzt sie ausdrücklich.

Abgesichert durch `src/lib/table-write-grants.pg.test.ts`: Der Bestand steht Buchstabe für Buchstabe in
`src/lib/table-write-grants.ts` (`LEGACY_WRITE_GRANTS`) und darf nur schrumpfen. Eine neue Tabelle mit Schreibrechten
für `anon` oder `authenticated` lässt den Test scheitern, bis sie mit Begründung und Freigabe in
`APPROVED_WRITE_GRANTS` steht. Gezählt wird das wirksame Recht der Rolle: ihr eigenes, das über PUBLIC, das über eine
Rollenmitgliedschaft und das auf einzelnen Spalten; Sichten zählen wie Tabellen.

Die 41 Tabellen einzeln, mit dem, was RLS einem Client tatsächlich zu schreiben erlaubt, den Wächter-Triggern und der
Zugehörigkeit zu den Kassentabellen: `docs/tabellenrechte-bestand.md`. Kurz: `anon` kann in keiner wirksam schreiben,
`authenticated` in 20; in 21 ist das Schreibprivileg wirkungslos.

Hinweis: Die Liste beschreibt den Neuaufbau. In der Produktion kommt `princely_errands` hinzu (A6).

## 6. Was nicht geprüft ist

Tabelleninhalte (auch Konfigurationszeilen), Sequenzstände, Cron-Aufträge, Storage-Buckets, Auth- und
Realtime-Einstellungen, Edge Functions. Fremde Schemata wurden nur gezählt, nicht inhaltlich verglichen. Das Soll der
Tabellenrechte stützt sich auf die Nachbildung der Supabase-Vorgaberechte im Testaufbau
(`src/lib/full-schema.testkit.ts`).

## 7. Bekannte technische Punkte ohne Abweichung

Hier steht, was **keine** Abweichung zwischen Repository und Produktion ist – beide haben denselben SQL-Text –, aber
vom Zustand der Umgebung abhängt und deshalb bei Produktionsbefunden mitgedacht werden muss.

| Nr. | Punkt | Beschreibung | Status |
|---|---|---|---|
| T1 | Stiftungszeit hängt an der Sitzungszeitzone | Migration 0165 rechnet die Stiftungszeit in 14 und 28 Kalendertagen (`interval '14 days'` / `'28 days'`), TypeScript in festen 336 und 672 Stunden. In einer UTC-Sitzung stimmen beide Rechnungen überein. In einer Sitzungszeitzone mit Sommerzeit weichen sie rund um die Zeitumstellung um eine Stunde ab; die Bedingung `stift_stages_until` kann dann ein von TypeScript gerechnetes Ende ablehnen. | bekannt, **nicht behoben**. Tests laufen zentral in UTC; ein Regressionstest hält die Abweichung fest. Die Angleichung auf feste Intervalle ist eine eigene Entscheidung mit eigener Migration und Produktionsfreigabe. `docs/zeitzone-datenbanktests.md` |

Zu T1 nicht geprüft: ob jede Verbindung, die in der Produktion `stift_close` aufruft, in UTC läuft. Abgefragt wurde
eine Sitzung; die Einstellungen der Worker-Verbindung gibt Lovable nicht heraus
(`docs/lovable-datenbankmigrationen.md`, Abschnitt 7 Punkt 9).

