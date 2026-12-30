# FT4 E1 – Öffentliche Karten: Kopplung und Stichtag

Stand 27.12.2026. Auftrag Stephan, 27.12.2026. **Vorbereitet, nichts davon ist freigegeben: kein Merge, keine Veröffentlichung, keine Migration, keine Aktivierung. E9 ist nicht abgenommen.**

**Vorrangiges Planungsziel: Samstag, 09.01.2027, 00:00 UTC (01:00 Uhr deutscher Zeit).** Ausweichoption 12.01.2027, nur bei einem konkreten Hindernis.

## 1. Inhalt

| Teil | Änderung |
| --- | --- |
| `versorgung/kopplung.ts` | alle elf öffentlichen Karten neben `lab`; auch Karten ohne Dörfer, weil sich eine laufende Karte nicht nachrüsten lässt |
| Migration `0227_ft4_e1_oeffentlicher_stichtag.sql` | `versorgung_since` liefert für diese elf Karten den Stichtag, `lab` behält den 05.01.2027. SHA-256 `e40fd7298fd2dfec8a0197a14ecab24f99d397105e3880fb809aa21852ec3f35`, `when` 1798364977470 |
| `client-protocol.ts` | neues Tor 5: Ab dem Stichtag lädt ein offener Tab mit altem Code neu. Er würde sonst Dörfer mit zu vielen Haushalten zeigen |
| `Game.tsx` | Scheitert die Abfrage der Zulassungen, öffnet die Karte trotzdem und holt den Stand binnen fünf Minuten nach. Vorher wäre sie leer geblieben |
| `docs/sql/0227/` | lesende Zustandsprüfung und Vorlage der Rücknahme |
| Tests | `ft4-e1-oeffentlich.pg.test.ts`; Tests des ungekoppelten Wegs laufen über `kopplung.testkit.ts` weiter |

Keine Spielregel und kein Wert ist geändert.

## 2. Wann die Migration nicht läuft

Sie bricht ohne jede Änderung ab, wenn

- weniger als 48 Stunden bis zum Stichtag bleiben, also **nach dem 07.01.2027, 00:00 UTC**,
- ein öffentliches Dorf schon einen Versorgungstag hat (gebuchte Tage in `lab` sind erlaubt),
- Migration 0225 (Schonfrist) oder 0221 fehlt oder abweicht (die vorbereitete Korrektur 0228 muss deshalb nach 0227 laufen),
- der Schalter nicht genau auf dem Stand von 0223 steht.

## 3. Schritte, jeder mit eigener Freigabe

**Stand 29.12.2026:** Der Code (PR #257) ist gemergt, E9 ist abgenommen. Stephan hat den gemeinsamen Lauf von 0227 und 0228 grundsätzlich genehmigt, **nicht seine Ausführung.** 

> **Reihenfolge geändert (Stephan, 29.12.2026):** Die Ritteraufgaben laufen vorher. 0227 und 0228 sind dafür aus dem Journal genommen und kommen unverändert unter neuen Nummern zurück ([Ablauf](versorgung-zurueckgestellt.md)). Nummern, `when` und Zahl der Journaleinträge unten gelten dann nach dieser Seite; Termine, Hashes und STOPP-Regeln bleiben.

| Nr. | Schritt | Spätestens (UTC) |
| --- | --- | --- |
| 1 | Merge von PR #274, vollständige CI auf `main` | 05.01. |
| 2 | Veröffentlichung; nachweisen, dass sie den Merge enthält | 05.01., vor Schritt 4 |
| 3 | `lab`-Nachweis (letzter Dorftag endet am 05.01., 23:40; fällig ab 06.01., 01:40), dann frischer Export mit Rechnung für den 09.01. | 06.01., ab 03:00 |
| 4 | **Ein Lauf: 0227, 0228 und eine Begleitmigration `SELECT 1;`. Das ist die Aktivierung.** | 07.01., 00:00 |
| 5 | Takt auf 5 Minuten per `cron.alter_job`, danach die Wartezeit prüfen | direkt nach Schritt 4 |
| 6 | Rückstand prüfen: `rueckstand` im Bericht des Hintergrundlaufs 0 oder fast 0 | 08.01., abends |
| 7 | Stichtag tritt von selbst ein | 09.01., 00:00 |

Nach Schritt 4 holt der Lauf auf den öffentlichen Karten offene Steuertage nach, noch ohne Versorgung ([Lasttest](ft4-e1-lasttest.md)). Bei Karten ohne Stichtag ändert Schritt 3 nichts am Spiel.

Prüfung um Schritt 4: `docs/sql/0227-0228/zustand.sql` vorher `davor`, nachher `danach`, Spalte `katalog` gleich (die Einzelprüfungen zu 0227 und 0228 melden hier zu Unrecht einen geänderten Katalog); `economy_integrity_check()` 26 × 0. `docs/sql/0223/zustand.sql` meldet danach `abweichend`; das ist dann richtig.

**Rücknahme** nur bis zum 09.01., 00:00 UTC, mit `docs/sql/0227/ruecknahme.sql` als eigener Migration. Danach gibt es keinen Weg zurück.

**Anderer Termin:** Das Datum steht in der Migration, in `docs/sql/0227/`, in `OEFFENTLICH_AB` (`kopplung.ts`) und im Test. Alle müssen gleich sein; der Test prüft es.

### Gemeinsamer Lauf: Paket und Abbruch

| Datei | SHA-256 | `when` |
| --- | --- | --- |
| `0227_ft4_e1_oeffentlicher_stichtag.sql` | `e40fd7298fd2dfec8a0197a14ecab24f99d397105e3880fb809aa21852ec3f35` | 1798364977470 |
| `0228_ft4_e1_schonfrist_45.sql` | `31b6a034fb1c61aa11328471a8b9824f9ad563425f915a0ea0532afaec8f9155` | 1798543500000 |
| Begleitmigration, nächste Nummer, Inhalt exakt `SELECT 1;` | `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a` | vergibt Lovable |

- **Code zuerst, dann die Migration.** Ohne den Code buchte der Abgleich ab dem Stichtag ungekoppelte Tage, und das ließe sich nicht nachrüsten. Der neue Code allein ändert nichts: Öffentliche Karten haben noch keinen Stichtag, und das `lab`-Dorf ist am 05.01. 69 Tage alt.
- **Ausstehen dürfen genau 0227 und 0228,** sonst STOPP. Journal vorher: 227 Einträge, nachher 230.
- **STOPP ohne Lauf:** gerechneter Mangel am 09.01. im frischen Export · eine Zeile `ok = false` im `lab`-Nachweis · `zustand` nicht `davor` oder `frueh` nicht 0 · abweichender Hash · nach dem 07.01., 00:00 UTC.
- **Scheitert eine der beiden,** wird laut Lovable-Support der ganze Lauf zurückgerollt. Danach zuerst Journal und Zustand lesen.
- Lesend geprüft in der Produktion am 29.12.2026, 14:13 UTC: `davor`, `frueh` 0, Rechte `service_role`, Katalog `e80f5cb334859688a681ccc2278cb4a6`; 14:08 UTC: 0 Zeilen in `versorgung_tage`, 0 Starts vor Tag 45.
- **Frischer Export:** die sieben Karten mit `02_export_lesend.sql`, vorher zählen, ob weitere Karten Dörfer haben. Dann `node scripts/e9-bestand/start.mjs --von 2027-01-09 --bis 2027-01-09 …`. Der Neugründungslauf wird nicht wiederholt.
- **Danach:** #271 und #272 bekommen die nächsten freien Nummern (vorbereitet: 0230 und 0231) und vor ihrem Merge ein neues `when`. Mit dem alten würde Drizzle sie ohne Fehler überspringen.

Am 29.12.2026 mit dem Migrator aus `drizzle-orm` in einer Wegwerf-Datenbank durchgespielt: 0227, 0228, Begleitmigration, danach 0230, 0231, Begleitmigration; alle Zustandsprüfungen wie erwartet.

## 4. Nachweise

- **Migration:** setzt genau elf Karten, sonst ändert sich kein Objekt, Recht oder Datensatz; zweiter Lauf ohne Wirkung; jede Abbruchbedingung; Rücknahme auf den Stand davor.
- **Ablauf auf allen zwölf Karten:** vor dem Stichtag nur Steuer, danach lückenlos Versorgung und Steuer; ein Dorf in der Schonfrist bleibt draußen; der Besuch des Besitzers bucht nichts doppelt; beide Datenbankprüfungen ohne Befund.
- **Kalender:** Alle Datenbanktests liefen zusätzlich mit einem Stichtag in der Vergangenheit grün. Nach dem 09.01. scheitert also keiner am Datum.

## 5. Offen

- **Texte im Spiel:** vorbereitet in einem eigenen PR ([Texte](ft4-e1-texte.md)), nicht gemergt.
- `lab`-Nachweis, frischer Export, Freigabe von Veröffentlichung und Lauf.
