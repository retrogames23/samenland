# Gründungsschutz L1 (AP3-14 bis AP3-17)

Stand 22.12.2026: Der Datenbankteil ist die reguläre Journal-Migration `drizzle/migrations/0205_l1_gruendungsschutz.sql`.
**Eingespielt am 19.12.2026** (Journal-ID 207, Begleitmigration 0206 = ID 208). Der nötige Servercode war seit dem 18.12.2026
veröffentlicht (`cf6c7fa`, Angabe Lovable). **Nachgeprüft am 22.12.2026**, nur lesend: `0205_zustand.sql`
(`eingespielt`, 25 von 25 Zeilen), Abfrage 3 der Leseprüfung und `economy_integrity_check()` (26 × 0) bestanden. Sieben echte
Gründungen und 219 Käufe seit dem Lauf sind Betriebsindizien, kein Funktionstest. **Offen:** Die Funktionsprobe (Schritt 6 unter
„Ausführung über Lovable“) wurde nicht durchgeführt; die Ablehnung unzulässiger Gründungen ist lesend nicht prüfbar. Bericht:
`docs/nachpruefungen/Nachpruefung_0205_FT2-1_FT2-4_2026-12-22.md`. Einzelheiten:
`docs/lovable-datenbankmigrationen.md`, Abschnitt 5. Der frühere Entwurf unter `docs/sql/l1-gruendung/` ist ersetzt.

**Freigabestand:** Entscheidung Stephan 18.12.2026: Das finale FT1+AP3-Release enthält den vollständigen L1-Gründungsschutz,
also Serverprüfung UND Migration 0205. Einspielen und Aktivieren nur mit Stephans gesonderter Freigabe (Abschnitt
„Ausführung über Lovable“).

## Regel (Stephan, 17.12.2026)

Eine Neugründung ist nur zulässig, wenn danach jedes betroffene Dorf und das neue Dorf bei 20.000 Wachstumsstunden beide Schwellen erreichen:
- mindestens 700 mögliche Wohnungen;
- mindestens 2.500 erwartete Bürger.

Unverändert bleiben:
- Mindestabstand 40 Felder;
- Mittellinie und O2;
- alle bestehenden Dörfer.

Es gibt keine künstlichen Häuser und keine Boni.

## Ablauf

1. Der Spieler bestätigt einen Gründungsplatz. Der Client ruft `certifyMyFounding` auf (`src/lib/founding.functions.ts`).
2. Der Server lädt die Karte (`loadEconomyInput`, mit Umsetzungen) und rechnet `checkFounding` (`src/game/founding-check.ts`):
   - erst `canPlant`: Gelände, Gerichtsplatz, Mindestabstand;
   - dann L1 für jedes Dorf im Planumkreis, das Land abgeben kann (`canCede`), und für das neue Dorf.
   Geprüft wird zum Zeitpunkt `at` = die Uhr des Servers, aber nie vor der jüngsten gelesenen Zeile.
3. Ist alles zulässig, legt der Server das Zertifikat in `founding_certs` ab. Es enthält Spieler, Karte, die vom Server vergebene Id, x/y, den Prüfzeitpunkt (`issued_at` = `at`) und die Unterschrift des L1-Weltzustands. Der Client erhält nur die Id.
4. Der Client legt das Dorf mit dieser Id an. Der Trigger `seeds_founding_cert` übernimmt dann:
   - er sperrt die Karte exklusiv (Advisory-Lock bis Transaktionsende) und wartet dabei auf jede laufende schreibende Transaktion auf einer L1-Eingabe dieser Karte;
   - er verbraucht das Zertifikat;
   - er prüft Spieler, Id, Lage und Alter (höchstens 120 s; ein Prüfzeitpunkt in der Zukunft ergibt `founding stale`);
   - er rechnet die Unterschrift neu. Hat sich seither im Fenster irgendetwas geändert, lehnt er mit `founding stale` ab. Der Client holt dann einmal ein neues Zertifikat;
   - er setzt die Gründungszeit des neuen Dorfs auf den Prüfzeitpunkt. Die gegründete Welt ist damit genau die geprüfte.

## Unterschrift des L1-Weltzustands (AP3-15)

Fenster: alle Dörfer der Karte höchstens 300 Felder je Achse vom Platz (`FOUNDING_SIG_BOX` = 2 × `PLAN_NEAR`).

Unterschrieben wird jede Zeile der Eingaben, die `economyWorldAt` für diese Dörfer liest: Dörfer, Käufe (mit und ohne Lage), Umsetzungen, Gemeindebau-Plätze (mit Stufe und Bauzeit), Straßen (auch von Dörfern außerhalb zu einem im Fenster), Straßenarchiv, Zwillingsbeschlüsse und -werke, Segen, Satzungen, Begegnungen, Nothilfe. TypeScript: `src/lib/founding-sig.ts` `foundingWorldLines`, SQL: `founding_world_sig`. Beide sind gleich (Test mit allen Eingabearten und Mikrosekunden).

Nicht unterschrieben: Anzeigefelder der Dörfer (Name, Bürgermeister, Farbe – Lage, Gründung, Besitzer sind seit 0195 unveränderlich), Geschenke außer Nothilfe, Steuerbelege und alles, was `economyWorldAt` nicht liest, sowie Dörfer außerhalb des Fensters und andere Karten.

Jede schreibende Transaktion auf diesen Tabellen hält bis zu ihrem Ende eine geteilte Sperre ihrer Karte (`founding_world_touch`, etwa 0,1 ms je Zeile). Schreiber warten nicht aufeinander. Eine Gründung wartet auf laufende Schreiber und sieht deren Zeile danach. Schreibt eine Transaktion erst nach einer Gründung in ihrem Fenster, die nach ihrem Beginn stattfand, scheitert sie (AP3-16).

Gründungszeit (Entscheidung Stephan, 17.12.2026): Bei jeder Gründung über die Spieloberfläche gilt ausschließlich der Prüfzeitpunkt des Servers, auch für Admins; eine mitgeschickte Zeit wird überschrieben. Historische Korrekturen sind Wartung (service_role, Migration).

## Betroffene Dörfer

Betroffen ist jedes Dorf, dessen Bauplatztafel das neue Dorf sehen kann – Mittelpunkte höchstens `PLAN_NEAR` = 150 Felder je Achse entfernt. So gilt es auch für `villagePlan`. Zusätzlich muss das Dorf Land abgeben können (`canCede`). `canCede` ist eine reine Abkürzung; ihre Gleichheit mit der vollen Rechnung ist getestet.

Ein Dorf, das schon unter einer Schwelle liegt und durch die Gründung nichts verliert, hindert die Gründung nicht.

## Rechenmethode

Wie AP3-13 (`r2b.mts`). Für alle 60 AP3-13-Szenarien ist die Rechnung nachweislich gleich (`l1vergleich.json`, „gleich: true“).

Einzige Abweichung: Die Bürger werden ungerundet verglichen. AP3-13 hatte vor dem Vergleich gerundet.

## Reihenfolge der Veröffentlichung

Erst der Code, dann die Migration:
- Code vor der Migration: Der Server prüft und gibt nur die Id zurück, solange die Tabelle fehlt.
- Migration vor dem Code: Alte Clients würden mit „founding certificate missing“ abgewiesen.

## Speicher und Laufzeit (AP3-17)

Die Prüfung rechnet für das neue Dorf die Bauplatztafel jedes Nachbarn zur Gründungsstunde (O2), in der dichtesten Lage von Europa I für 34 Nachbarn. Fast der ganze Speicher entsteht in dieser ersten Zeile. Drei Änderungen senken ihn, ohne ein Ergebnis zu ändern:
- `planOwnOld` behält von der eigenen Tafel eines Nachbarn nur die Häuser am Stichtag (`old`), die allein gelesen werden; die Lose-Tabelle fällt sofort weg.
- `cutoverGone` und die Wanderer-Zuordnung halten den Weltinhalt (`seedsKey`, rund 116.000 Zeichen) einmal als Schlüssel einer äußeren Tabelle statt als Kopie in jedem Schlüssel.
- Der Server gibt nach der Prüfung alle Plan- und Struktur-Caches frei (`releasePlanCaches`, in `founding.server.ts` im `finally`).

Gleichheit: Alle 60 AP3-13-Szenarien stimmen. AP3-16 und AP3-17 ergeben an 25 echten Gründungsplätzen (161 Zeilen, 3 Ablehnungen) dieselben Urteile und Werte.

**Messfehler in AP3-16:** Der dort gemeldete Bedarf von 64–80 MB V8-Heap für die dichteste Lage war ein **Messfehler**. Das damalige Messskript rechnete im selben Prozess zusätzlich jede Tafel einzeln, warme Wiederholungen und eine zweite Welt. Er gilt nicht. Richtig sind die Werte unten, gemessen nur am Serverpfad (`economyWorldAt` → `checkFounding`).

### Messung mit Node 22 (lokal)

Europa I (Export 10.12.2026, 91 Dörfer), Stand T0 + 30 Tage, Plan als Testwert aktiv, ein Prozess je Lauf, kalt. Vorher = AP3-16, nachher = AP3-17.

| Lage | Messgröße | vorher | nachher |
|---|---|---|---|
| dichteste (328,584), zulässig | kleinster ausreichender alter V8-Heap | 37 MB | 30 MB |
| | lebender Heap direkt nach der Prüfung | 36,0 MB | 27,7 MB |
| | nach der Anfrage verbleibender Heap | 24,5 MB | 7,8 MB |
| abgelehnt bei Hirschberg (184,589) | kleinster alter V8-Heap | 37 MB | 30 MB |
| 15-Dörfer-Lage (316,272) | kleinster alter V8-Heap | 28 MB | 26 MB |

- Laufzeit der dichtesten Lage, abwechselnd gemessen: 12,4 s vorher, 11,6 s nachher. Das ist eine langsamere Messreihe als in AP3-15/16 (dort 7,9–9 s). Die Laufzeit steigt nicht.
- Ein Stresstest mit 64 MB altem V8-Heap besteht für beide Stände. Er begrenzt nur einen Teil des Speichers eines Node-Prozesses und ist **kein** Modell des Cloudflare-Isolats.

### Messung im workerd (lokal)

workerd 1.20261216.1 (V8 16.0). Gebündelt sind nur die Spielmodule `founding-check`, `world`, `economy-world`, `households` und `time`, dazu die Welt. Der Heap des Isolats ist über die Inspector-Schnittstelle gelesen (`Runtime.getHeapUsage`, direkt nach der Prüfung). Die Ergebnisse stimmen Zeile für Zeile mit Node überein.

| Lage | Laufzeit vorher / nachher | belegt vorher → nachher | zugeteilt vorher → nachher |
|---|---|---|---|
| dichteste (328,584) | 9,7 / 10,0 s | 36,7 → 22,4 MB | 91,6 → 53,3 MB |
| abgelehnt (184,589) | 7,9 / 7,3 s | 35,3 → 28,3 MB | 58,7 → 52,7 MB |
| 15 Dörfer (316,272) | 5,8 / 5,7 s | 18,3 → 17,5 MB | 52,4 → 51,1 MB |

Grenzen dieser Messung:
- Lokal erzwingt workerd **keine Speichergrenze**: `--max-old-space-size=16` wurde ignoriert, die Prüfung lief trotzdem durch. Ein Abbruch an einer Grenze ist also nicht getestet.
- Gemessen sind **nur Spielmodule und Welt**, nicht die vollständige Anwendung (React-Serverrendering, Supabase-Client, übrige Server-Funktionen). Die Welt liegt im Bündel, statt aus der Datenbank zu kommen.
- Es ist **keine Cloudflare-Hardware** und kein Cloudflare-Isolat, und es gibt **keine gleichzeitigen Anfragen** im selben Isolat.
- Eine Speicherbereinigung lässt sich über den Inspector nicht auslösen. „Belegt“ enthält noch Abfall, „zugeteilt“ ist ein Näherungswert für die Spitze, kein gemessener Höchstwert.

**Nicht bekannt:** Der reale Speicherbedarf der vollständigen Anwendung im Server-Isolat ist nicht gemessen. Ebenso nicht verifiziert sind die Speichergrenze des Isolats (Cloudflare nennt 128 MB) und der danach verbleibende Spielraum. Das CPU-Limit des Lovable-Projekts ist nicht bekannt; Cloudflare nennt ab Werk 30 s je Anfrage.

## Grenzen

- Gründungen ohne Anfragerolle (Migrationen, SQL-Editor, Testdaten) und mit `service_role` werden nicht geprüft. Ein Admin über die Spieloberfläche wird geprüft wie ein Spieler; seine selbst gesetzte Gründungszeit weicht dem Prüfzeitpunkt.
- Die Laufzeit liegt lokal je nach Lage und Maschine bei 0,3–12 s je Gründung, fast ganz in `villagePlan` (Abschnitt „Speicher und Laufzeit“).
- **`40001` (seit AP3-16):** Beginnt eine Transaktion vor einer Gründung im Fenster ihres Dorfs und schreibt sie erst danach eine L1-Eingabe, bricht die Datenbank sie mit `founding since transaction start` (SQLSTATE 40001) ab. Ihre Zeile trüge sonst eine Zeit vor der Gründung, die deren Prüfung nicht gesehen hat. Abgebrochen wird die ganze Transaktion, es wird nichts gebucht.
  - **Derzeit gibt es keine automatische Wiederholung:** Kein Aufrufer wiederholt bei 40001 von selbst.
  - Für den Spieler kann die betroffene Aktion (etwa ein Kauf) deshalb mit einer Fehlermeldung enden; eine erneute Aktion gelingt dann.
  - Der Fall ist selten: Eine Gründung im Umkreis von 300 Feldern muss genau in eine laufende Transaktion fallen.
- **Wanderer:** Die AP3-Regel (ein Wanderer leert genau eine Wohnung, dieselbe Familie für die ganze Reise) gilt erst ab der AP3-Aktivierung. Der live laufende Legacy-Zweig leert bis dahin weiterhin ein ganzes Haus.

## Migration 0205

Eine einzige `DO`-Anweisung (unteilbar, kein `EXCEPTION`-Teil, kein BEGIN/COMMIT), wie seit 0188. Sie legt an: Tabelle
`founding_certs`, die Funktionen `founding_lock_key`, `founding_world_sig`, `founding_world_touch`, `seed_founding_cert`,
zwölf Trigger `founding_world_touch` (elf Eingabetabellen, dazu `seeds` BEFORE DELETE) und `seeds_founding_cert`
(BEFORE INSERT auf `seeds`) – zusammen 18 Objekte. Sie ändert keine Zeile und kein bestehendes Objekt.

Unterschiede zum Entwurf (AP3-14 bis AP3-16):

| Punkt | Entwurf | 0205 |
| --- | --- | --- |
| Form | Folge von Anweisungen mit `IF NOT EXISTS` / `CREATE OR REPLACE` / `DROP … IF EXISTS` (übernimmt Vorgefundenes stillschweigend) | eine Anweisung mit Zustandsprüfung: davor → einspielen; GENAU so vorhanden → nichts tun; alles andere → Abbruch ohne Änderung |
| Client-Erkennung | nur JWT-Rolle (`auth.role()`) | JWT-Rolle ODER Datenbankrolle der Anfrage (`current_setting('role')`) ist `authenticated`/`anon` |
| Zertifikat | `sig text` | zusätzlich `CHECK (sig ~ '^[0-9a-f]{64}$')` |
| Rechte | `GRANT ALL` an service_role | `SELECT, INSERT, UPDATE, DELETE` an service_role; Nachprüfung: kein Recht für anon/authenticated/PUBLIC an Tabelle und Funktionen |
| Nachprüfung | keine | Spalten, Schlüssel, RLS, Rümpfe, SECURITY DEFINER, search_path, Rechte, 13 Trigger, kein BEFORE-INSERT-Trigger nach `seeds_founding_cert`, der `NEW` verändern kann, RLS auf `seeds` an, `economy_integrity_check()` unverändert |
| Sperren | – | `samenland-migration`-Sperre, `lock_timeout` 5 s |

Die Prüflogik (Unterschrift, Sperren, 40001, Ablehnungen, Gründungszeit) ist unverändert übernommen.

### Voraussetzungen

- Migrationen bis 0204 eingespielt (Journal der Produktion endet mit 0204, nichts ausstehend).
- Rollen `anon`, `authenticated`, `service_role`; `auth.uid()`, `auth.role()`; die gelesenen Spalten der zwölf Tabellen;
  `economy_integrity_check()` (die Migration prüft das selbst und bricht sonst ab).
- Die sieben lesenden Abfragen (`LESEPRUEFUNG_gruendungswege.sql`) zeigen die erwarteten Werte (Kopf der Datei).
- Der Code mit `certifyMyFounding` (PR #189) ist veröffentlicht – sonst scheitert jede Gründung.
- `PLAN_DEMAND_SINCE` darf noch `PLAN_DEMAND_OFF` sein: Vor dem Stichtag prüft der Server nur `canPlant`; das Zertifikat
  und der Trigger wirken trotzdem (Id, Lage, Spieler, Zeit, Weltzustand, Parallelität).

### Reihenfolge

1. Lesende Prüfung (sieben Abfragen) und `0205_zustand.sql` (erwartet: `davor`).
2. Code veröffentlichen (Stand von PR #189/#190 auf `main`, `PLAN_DEMAND_SINCE` unverändert oder mit Stichtag).
3. Migration 0205 auf `main` und Lauf über Lovable (Begleitmigration `SELECT 1;`).
4. `0205_zustand.sql` (erwartet: `eingespielt`, alle Zeilen ok) und Abfrage 3 der Leseprüfung.
5. Eine Gründung über die Spieloberfläche (Testkarte) und ein Kauf prüfen.
6. Erst danach der Stichtag (Aktivierungs-Commit) – eigener Schritt, eigene Freigabe.

### Risiken

- **Code nicht veröffentlicht:** jede Gründung scheitert mit `founding certificate missing`. Abhilfe: Code veröffentlichen;
  keine Rücknahme der Migration nötig.
- **Sperren beim Einspielen:** Trigger anlegen braucht kurz SHARE ROW EXCLUSIVE auf zwölf Tabellen. Ist eine belegt, bricht
  der Lauf nach 5 s ab (der ganze Lauf wird zurückgerollt) und wird wiederholt.
- **Abweichende Produktion:** ein Trigger nach `seeds_founding_cert`, der `NEW` ändert, eine fehlende Spalte, ein
  vorhandenes Objekt gleichen Namens → Abbruch mit Befund; nichts reparieren, an Stephan.
- **Uhrenabweichung Server ↔ Datenbank:** geht der Server vor, ist `issued_at > now()` → `founding stale`; der Client
  wiederholt einmal. Bei dauerhafter Abweichung über ein paar Sekunden scheitern Gründungen (sichtbar, nicht unsicher).
- **40001 ohne Wiederholung:** siehe „Grenzen“.
- **Wartezeit:** Gründungen einer Karte laufen nacheinander; schreibende Transaktionen derselben Karte warten, solange eine
  Gründung die Sperre hält (Dauer des Inserts, nicht der Serverprüfung). Ein Kreis aus geteilter Sperre, wartender
  Gründung und einer Zeilensperre endet als Deadlock (40P01) einer Transaktion – selten, nichts wird halb gebucht.
- **Rechenlast der Zertifikatsanfrage:** `certifyMyFounding` ist nicht gedrosselt; jede Anfrage rechnet die Karte. Das ist
  eine Last-, keine Sicherheitsfrage (ohne gültiges Zertifikat keine Gründung). Messung im echten Isolat steht aus.
- **Rücknahme:** eigene Migration mit eigener Freigabe (Kopf der Datei 0205). Vorher Code, der ohne Tabelle arbeitet
  (`NO_TABLE`), ist schon heute im Server.

## Ausführung über Lovable (Plan vor dem Lauf; Schritt 5 am 22.12.2026 nachgeholt, Schritt 6 nicht durchgeführt)

1. Freigabe für die lesende Prüfung: Lovable führt `LESEPRUEFUNG_gruendungswege.sql` und `0205_zustand.sql` in je einer
   Transaktion `BEGIN READ ONLY; … ROLLBACK;` aus und meldet jede Tabelle unverändert zurück. Abweichung → Stopp.
2. Freigabe für die Veröffentlichung des Codes (PR #189 und #190 auf `main`, CI grün). Danach eine Gründung auf einer
   Testkarte: gelingt (ohne Tabelle gibt der Server nur die Id).
3. PR mit 0205 auf `main` mergen – nur, wenn kein anderer Eintrag des Journals aussteht. Lovable vergibt die Nummer; liegt
   schon eine 0205 auf `main`, wird diese Datei vorher umnummeriert (nächste freie Nummer, späteres `when`, Inhalt gleich).
4. Freigabe für den Migrationslauf: Lovable legt die Begleitmigration `SELECT 1;` an; der Worker spielt 0205 ein.
   Eine Erfolgsmeldung belegt nichts.
5. Nachprüfung: `0205_zustand.sql` → `eingespielt`, 25 Zeilen `ok = true`; Abfrage 3 zeigt `seeds_founding_cert` und
   `founding_world_touch`; Journal der Produktion endet mit dem Eintrag von 0205 und der Begleitmigration, nichts ausstehend;
   `economy_integrity_check()` über den Dienstweg: alle Zeilen 0.
6. Funktionsprobe: eine Gründung über die Spieloberfläche auf einer Testkarte gelingt; ein Kauf gelingt.
7. Bei Abbruch in 4: Lauf ist zurückgerollt, nichts geändert; Befund an Stephan, nichts improvisieren.
