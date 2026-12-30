# FT4 E1 – Migration 0221: Dorftag lesen und buchen

**Eingespielt am 26.12.2026** mit Begleitmigration 0222 ([Protokoll](lovable-datenbankmigrationen.md)). Nie erneut einspielen, die Datei nie ändern. Text auf dem Stand vom 25.12.2026, vor dem Lauf. Auftrag Stephan, 25.12.2026. Datei: `drizzle/migrations/0221_ft4_e1_dorftag.sql`, SHA-256 `509538daff41f3ae632e40ac5ebf8127e3e83e457fcb58bbfc7a6e21d7f0c8f1`.

## 1. Wirkung

Zwei neue Funktionen, beide nur für `service_role`. Keine Tabelle, keine Spalte, keine Zeile, kein Stichtag, keine Änderung an Bestehendem.

| Funktion | Aufgabe | MD5 des Quelltextes |
| --- | --- | --- |
| `zuzug_staende(text)` | je Dorf einer Karte: letzter gebuchter Versorgungstag und Zulassungen | `353f7b401a35c8d26f86636ac4000f35` |
| `dorftag_book(uuid, jsonb, jsonb, bigint, integer)` | bucht einen Dorftag, Versorgung und Steuer, ganz oder gar nicht | `2e28c8a9abd4b7118cba76df9bf8596e` |

Gemeinsamer Fingerabdruck (Signatur, Eigenschaften, Quelltext, Rechte): `fc6d57bcf4ef09a0d3ede062789f6f52`. Der Wortlaut ist der aus `docs/sql/ft4-e1/bedarf.sql` in PR #236.

Seit `2b1de2c` (26.12.2026) ruft veröffentlichter Code die Funktionen für gekoppelte Karten auf. Solange `versorgung_since` NULL liefert, bucht `dorftag_book` nichts.

## 2. Zustandsprüfungen

**Vorher.** Zehn Prüfpunkte; weicht einer ab, bricht die Migration mit Nennung der Stelle ab:

| Prüfpunkt | Soll | Herkunft |
| --- | --- | --- |
| Versorgung: Tabelle, Funktionen, Rechte | `cd44866e6d2bb937f376916262f49fc8` | 0215, in der Produktion nachgeprüft |
| `versorgungsstand` | `190c86ad799c5503b5fb9c8e6dd85716` | 0219, in der Produktion nachgeprüft |
| `tax_receipts_book` | `c4e2e82bbe7889e0c0c7b56d3c8e0e30`, nur `service_role` | Sollwert von 0189 |
| `tax_receipts_sync_guard` | `51a91a4a871641004c94d123642153d3`, niemand | Sollwert von 0189 |
| `economy_world_check` | `972e258febf330f5c8796489a0e4a1b2`, niemand | Sollwert von 0189 |
| `wedding_lock_key` | `426c7558a9333e83b48b77bc05abb489` | aus dem Schema errechnet |
| `tax_receipts`: Spalten, Regeln, Wächter | `793a27114703a42388c6fa0747a64ed7` | aus dem Schema errechnet |
| `seeds`: die drei gelesenen Spalten | Name, Typ, Pflicht | aus dem Schema errechnet |
| Stichtag je Karte | keiner | 0215 |
| ein Eigentümer für alle Tabellen und Buchungen | ja | nötig, weil die Funktionen mit Eigentümerrechten laufen |

Dazu: `versorgung_tage` ist leer, und die ausführende Rolle ist Eigentümerin der Tabelle.

Die drei „aus dem Schema errechneten“ Werte und der gemeinsame Eigentümer sind in der Produktion noch **nicht** bestätigt. Weicht dort etwas ab, zeigt es `01_vorher.sql` vor dem Lauf; die Migration
würde ohne Änderung abbrechen.

**Nachher.** Fingerabdruck und wirksame Rechte der neuen Funktionen; Prüfsumme aller übrigen Funktionen, Tabellen, Spalten, Regeln, Wächter, Richtlinien und Rechte in `public` vor und nach dem
Anlegen gleich; keine Zeile geschrieben; `economy_integrity_check()` gleich.

**Zweiter Lauf.** Stehen genau diese beiden Funktionen da, geschieht nichts.

## 3. Prüfpaket `docs/sql/0221/`

| Datei | Zweck |
| --- | --- |
| `01_vorher.sql` | Zustand „davor“, zehn Prüfpunkte, Prüfsumme |
| `02_nachher.sql` | Zustand „danach“, Eigenschaften und Rechte, Prüfpunkte, Prüfsumme |
| `03_ruecknahme.sql` | Vorlage der Rücknahme |
| `04_ruecknahme_pruefung.sql` | Zustand vor und nach der Rücknahme |
| `05_zeilen.sql` | Zahl der Versorgungszeilen und Zulassungen |

Alle Abfragen laufen nur lesend. Bis auf `05_zeilen.sql` lesen sie allein Systemkataloge und führen keine Funktion des Spiels aus.

## 4. Rücknahme

Eigene Migration mit eigener Freigabe. Sie entfernt genau die beiden Funktionen, ohne `CASCADE`, und bricht ab, wenn

- Fingerabdruck oder Rechte abweichen oder nur eine der beiden Funktionen da ist,
- eine Zeile in `versorgung_tage` eine Zulassung trägt,
- irgendeine Karte einen Stichtag hat, auch einen künftigen,
- ein anderes Objekt von den Funktionen abhängt.

Sie wartet laufende Buchungen ab und sperrt neue, solange sie prüft. **Grenze:** Die Liste gekoppelter Karten steht im Code (`kopplung.ts`), die Datenbank sieht sie nicht. Gekoppelt gerechnet wird
aber erst ab dem Stichtag, deshalb sperrt jeder Stichtag. Vor einer Rücknahme ist trotzdem zu prüfen, dass die veröffentlichte Anwendung keine gekoppelte Karte führt: Ihr Kassenabgleich liest
`zuzug_staende` und würde für diese Karte scheitern.

## 5. Verhältnis zur Anwendungskette

- Der PR ist unabhängig von #230, #231, #233, #234 und #236 und lässt sich davor oder danach mergen.
- Reihenfolge in der Produktion: erst Migration, dann Veröffentlichung, dann Zeitplan, zuletzt Aktivierung. Der Code von #236 läuft auch ohne die Migration, solange keine Karte gekoppelt ist.
- Achtung: Ab dem Merge steht 0221 in main als ausstehend und liefe beim nächsten Migrationslauf mit, egal, wofür er gedacht war. Merge deshalb erst, wenn der Lauf freigegeben ist.

## 6. Zeitplan für `/api/public/supply-sweep` (nur Beschreibung)

**Eingerichtet am 26.12.2026**, tatsächliche Werte in [ft4-e1-lab.md](ft4-e1-lab.md), Abschnitt 6. Die Tabelle ist die ursprüngliche Planung; die Adresse vergibt Lovable selbst.

| Punkt | Wert |
| --- | --- |
| Mechanismus | Lovables Zeitplan, wie bei `/api/public/build-mail` |
| Aufruf | `POST https://samenland.app/api/public/supply-sweep`, ohne Inhalt |
| Takt | alle 15 Minuten (`*/15 * * * *`) |
| Anmeldung | `Authorization: Bearer` mit dem vorhandenen `LOVABLE_CRON_SECRET` |
| Antwort | 200 = Lauf in Ordnung, 409 = mindestens ein Dorf oder eine Karte gescheitert (Name im Serverprotokoll), 401 = Schlüssel falsch |
| Voraussetzung | 0221 eingespielt und nachgeprüft, Code veröffentlicht |
| Abschalten | Zeitplan entfernen; der nächste Lauf oder Besuch holt offene Tage nach |

Solange keine Karte gekoppelt ist, liest ein Aufruf nichts und bucht nichts.

## 7. Freigaben, jede für sich

1. Merge dieses PR **zusammen** mit dem Migrationslauf (0221 und eine Begleitmigration `SELECT 1;`), Ablauf nach `docs/lovable-datenbankmigrationen.md`.
2. Merge der Anwendungskette.
3. Veröffentlichung.
4. Zeitplan.
5. Aktivierung: Karte in `kopplung.ts` und Stichtag `versorgung_since`.

Tests: `src/lib/ft4-e1-migration.pg.test.ts`.
