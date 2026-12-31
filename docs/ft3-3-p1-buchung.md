# FT3-3 P1: Buchungsgrundlage der Versorgung (Migration 0215)

Stand 22.12.2026. Auftrag und Beschlüsse: Stephan, 22.12.2026.

**Stand 30.12.2026:** P2 und P3 sind veröffentlicht. Stichtag nur für `lab` (05.01.2027, 00:00 UTC); öffentliche Karten haben keinen. Der Absatz darunter gilt für den 22.12.2026.

**P1 ist seit dem 22.12.2026 in der Produktion als Buchungsgrundlage vorhanden. Die Versorgung ist weiterhin nicht
aktiviert:** `versorgung_since` liefert für jede Karte NULL, es ist kein Tag gebucht, und kein Spielpfad ruft die Funktionen
auf. **P2 und alle folgenden Arbeitspakete brauchen je eine eigene Freigabe von Stephan**, ebenso ein Stichtag.
Schalterabfrage, Zeilenbau und Einbau in den Kassenabgleich gehören zu diesen Paketen (P2, P3). P2 ist am 24.12.2026 freigegeben:
`docs/ft3-3-p2-buchungszeilen.md`. P3 (Lesefunktion, Einbau): `docs/ft3-3-p3-kassenabgleich.md`.

| Einspielstand | |
| --- | --- |
| Migration | `0215_ft3_3_versorgung_tage.sql`, Journal-ID **217**, `when` 1797928965642 |
| SHA-256 | `5cbc59eae7bd7ade1d7abc032550d9287536baa40ea14190eafe00cd6c89c896` |
| Begleitmigration | `0216_apply_0215_ft3_3_versorgung_tage.sql` (`SELECT 1;`), Journal-ID 218 |
| Merge | PR #205, `fd3bdd9` (enthält die Rechtekorrektur aus PR #206) |
| Nachprüfung | bestanden, Abschnitt 10 |

Die Datei 0215 wird nicht mehr geändert und nicht erneut eingespielt.

## 1. Beschlüsse

| Beschluss | Inhalt |
| --- | --- |
| C12 | Eine neue Tabelle `versorgung_tage` darf entstehen. |
| Quarantäne | Während einer aktiven Hochzeitsquarantäne wird die Versorgung des Dorfs nicht gebucht; danach werden alle Tage lückenlos und chronologisch nachgeholt. |
| Leserecht | Spieler: nur der Besitzer des Dorfs. Plattform: `supabase_read_only_user` darf lesen. `sandbox_exec` darf nichts. Der Server nutzt nur die Funktionen. |
| Aktivierungsfenster | Eine **produktive** Aktivierung ist nur vom **1. Dezember bis Ende Februar** und vom **1. Juni bis einschließlich 21. September** zulässig, nie vom 22. September bis 30. November. P1 setzt keinen Stichtag. |

**Ausnahme von der Leitplanke „keine neue Tabelle außer dem Einwohnerbuch“ (15.12.2026).** Der Vorrat ist ein
fortgeschriebener Zustand: Er beginnt mit einer einmaligen Setzung und hängt vom Vortag ab, lässt sich also nicht
zuverlässig ableiten. `resource_ledger` führt Bewegungen von Holz und Stein. Ungedeckten Bedarf, Esser und Tage ohne
Bewegung kann es nicht darstellen; eine Erweiterung hätte ebenfalls neuen Zustand gebraucht. `resource_ledger`,
`resource_state` und `tax_receipts` bleiben unverändert.

## 2. Tabelle `versorgung_tage`

Höchstens eine Zeile je Dorf und Dorftag. Der Tag ist der Steuertag (`tax_receipts.day`). Dazu kommt genau eine Zeile
`start` mit dem Anfangsbestand E9 am Tag vor dem ersten Versorgungstag, bei neuen Dörfern also Tag 0.

| Spalte | Bedeutung |
| --- | --- |
| `seed_id`, `tag` | Primärschlüssel; `seed_id` mit `ON DELETE CASCADE` |
| `art` | `start` oder `tag` |
| `bis` | Tagesende: Gründung (volle Millisekunde) + Tag × 24 Stunden |
| `getreide`, `mehl`, `kaese` | Endbestand in ganzen Hundertsteln |
| `esser`, `gaeste` | Personen; der Anfangsbestand nennt die Esser des ersten Tages |
| `bedarf`, `ungedeckt` | Mahlzeiten in Hundertsteln; `ungedeckt` ist nur ein Messwert |
| `beleg` | Pflicht bei `tag`: `bewohner`, `waisen`, `grenze`, `milch` (verarbeitet), `waren` mit sechs Waren und je `erzeugt`, `aus`, `ein`, `verbraucht`, `verdorben`. Pflicht bei `start`: `monat` (1–12), `tage`, `jeTag`. Weitere Angaben sind erlaubt, höchstens 4.000 Zeichen |
| `regel` | Fassung der Rechenregeln, ab 1 |
| `gebucht_am` | Datenbankuhr beim Buchen. Macht spätes Nachholen sichtbar |

Brot, Fisch und Wild haben am Tagesende nie einen Bestand (C6). Ihre Bewegungen stehen im Beleg.

Indizes: Primärschlüssel und ein eindeutiger Teilindex „höchstens eine Zeile `start` je Dorf“.

**Unveränderlich** durch dieselben drei Wächterfunktionen wie `tax_receipts` (0195): kein UPDATE, kein TRUNCATE, DELETE
nur mit dem ganzen Dorf. Das gilt auch für den Eigentümer der Tabelle; nur wer Trigger abschalten darf, käme daran vorbei.

## 3. Rechte

**Entscheidung Stephan, 22.12.2026**, auf Grundlage von Lovables rein lesendem Produktionsbericht vom selben Tag:

| Rolle | Tabelle | Funktionen |
| --- | --- | --- |
| `anon` | nichts | keine |
| `authenticated` | SELECT, durch Zeilenschutz nur das eigene Dorf | keine |
| `service_role` (Server) | **nichts** | `versorgung_book`, `versorgung_pruefung`, `versorgung_since` |
| `supabase_read_only_user` | **darf lesen**, alle Dörfer; schreibt nicht | keine |
| `sandbox_exec` | **nichts**, auch nicht geerbt oder nach `SET ROLE` | keine |
| jede andere Rolle | kein direktes Recht, kein Schreibrecht auf irgendeinem Weg | keine |

**Bestätigte Produktionsbefunde (PostgreSQL 17.11)**

- `supabase_read_only_user` ist die Rolle von Lovables lesendem Abfragewerkzeug (`supabase--read_query`). Sie ist Mitglied von
  `pg_read_all_data`, hat `BYPASSRLS` und eine auf „nur lesen“ voreingestellte Sitzung. Die Diagnose braucht sie.
- `sandbox_exec` ist eine interne Sandbox-Rolle mit Anmelderecht und `BYPASSRLS`, ohne Mitgliedschaften. Spiel, Migrationen und
  Abfragewerkzeug brauchen sie nicht. Sie hat SELECT und INSERT auf den geprüften bestehenden Spieltabellen.
- Dieses Recht entsteht durch die Standardrechte (Default Privileges) von `postgres` im Schema `public`. Laut Lovable fällt
  ohne es nichts aus, die Plattform vergibt es nicht erneut, und der Migrationsweg lehnt den Namen der Rolle nicht ab.
- Migrationen laufen als `postgres`; dieser Rolle gehören die Spieltabellen. Sie ist kein Superuser.
- `supabase_etl_admin` liest ebenfalls über `pg_read_all_data`. `supabase_storage_admin` und `supabase_realtime_admin` können
  `service_role` annehmen; die hat an dieser Tabelle kein Recht.

**Was die Migration tut**

1. **Standardrecht entziehen:** SELECT und INSERT für `sandbox_exec` an neuen Tabellen in `public`, nur für den Ersteller, der die
   Migration ausführt (`postgres`). Das gilt damit für **jede** künftige Tabelle, nicht nur für diese. Sie ändert nur genau diesen
   bekannten Stand; gibt es das Recht nicht, tut sie nichts, bei jedem anderen Stand bricht sie ab. Bestehende Tabellen,
   Sequenzen, andere Schemas und alle anderen Rollen bleiben unberührt.
2. **An den neuen Objekten entziehen:** `anon`, `authenticated`, `service_role` und `sandbox_exec` verlieren alles, was sie beim
   Anlegen bekommen; danach folgen nur die Rechte der Tabelle oben.
3. **Abbruch ohne Änderung** bei jedem anderen direkten Recht, bei fremdem Schreibrecht auf jedem Weg und bei jedem Zugriff von
   `sandbox_exec`. Eine unbekannte Rolle mit Standardrechten wird nicht still bereinigt, sondern gemeldet. Lesen über
   `pg_read_all_data` ist kein Abbruchgrund.
4. **Schreibschutz:** Der Trigger `versorgung_schreibschutz` lässt nur Einfügungen mit den Rechten des Eigentümers zu. So
   läuft `versorgung_book`. Jede andere Rolle scheitert, auch eine künftige mit INSERT-Recht.
5. **Vermerk:** Hat sie das Standardrecht entzogen, steht das im Kommentar der Tabelle. Nur dann gibt die Rücknahme es zurück.

**Grenzen.** Der Eigentümer kann jederzeit ausdrücklich Rechte vergeben oder Wächter abschalten; ein Superuser darf alles. Das
lässt sich in der Datenbank nicht verhindern, es fällt nur auf. Auf den **bestehenden** Spieltabellen behält `sandbox_exec`
SELECT und INSERT; das gehört nicht zu P1.

**Folge für P3:** Der Server kann den gebuchten Bestand nicht direkt lesen. Zum Weiterrechnen braucht er eine eng begrenzte
Funktion, die den letzten Stand eines Dorfs liefert. Sie gehört nicht zu P1 und braucht eine eigene Freigabe und Migration.

Die Tabelle steht in keiner Realtime-Veröffentlichung.

**Prüfweg.** `docs/sql/ft3-3-p1/zustand.sql` läuft mit eingeschränkten Rechten: Es liest nur Systemkataloge, führt keine
Funktion der Versorgung aus und liest keine Zeile. Den Schalter entnimmt es dem Funktionstext. Die Historie prüft nur der
Server mit `versorgung_pruefung`.

| Spalte | Bedeutung |
| --- | --- |
| `plattform_leser` | Zugriff von `supabase_read_only_user`, als erlaubt gekennzeichnet |
| `sandbox_exec` | muss `kein Zugriff` heißen |
| `sandbox_standardrecht` | vorher `INSERT, SELECT`, nachher leer |
| `unerwartet` | muss leer sein; sonst ist `zustand` = `abweichend` |
| `zugriffe` | alle Rollen mit wirksamem Zugriff, ihr Weg (direkt, geerbt, `SET ROLE`, `BYPASSRLS`, Eigentümer, Superuser) und ihre Einordnung. Eine Rolle mit „ungeklärt“ ist zu klären, für sich aber kein Fehler |

## 4. Buchung `versorgung_book(_seed, _rows, _world_rev, _nach_tag)`

`_nach_tag` ist der höchste gebuchte Tag, auf dem die Rechnung aufsetzt (NULL = noch keiner). Je Aufruf 1 bis 32 Zeilen.

Ablauf: Dorfsperre → Dorfzeile → Schalter → Weltstand → Quarantäne → Kette → jede Zeile prüfen → fällige Tage einfügen.

| Antwort `status` | Bedeutung | Was der Server tun soll (P3) |
| --- | --- | --- |
| `gebucht` | mit `gebucht` (Tage), `aufgeschoben` (Zeilen), `letzter_tag` | weiter |
| `aus` | kein Stichtag für die Karte | nichts |
| `besetzt` | Dorf ist gerade gesperrt | nächster Abgleich |
| `ueberholt` | ein anderer Lauf war schneller | nächster Abgleich ab `letzter_tag` |
| `welt_veraltet` | Straße eines Nachbarn wurde inzwischen gelöscht | neu laden, nächster Abgleich |
| `quarantaene` | Hochzeitsquarantäne aktiv | warten |
| `nichts_faellig` | kein vollendeter Tag dabei | nichts |
| `kein_dorf` | Dorf gelöscht | nichts |

Diese Lagen sind keine Fehler und schreiben nichts. **Fehlerhafte Zeilen** lösen eine Ausnahme aus; der ganze Aufruf
bucht dann nichts. Einen Teil, der Ausnahmen verschluckt, gibt es nicht.

- **Eigener Fehlerbereich:** ein eigener Aufruf mit eigener Transaktion. Der Aufrufer in P3 muss ihn nach der
  Steuerbuchung machen und seine Fehler abfangen; `settled` und `pending` des Abgleichs dürfen nicht davon abhängen.
- **Nie warten:** Dorfsperre und Dorfzeile werden nur versucht. Damit kann die Versorgung keine Verklemmung mit einem
  Kauf auslösen. Umgekehrt wartet ein Kauf desselben Dorfs höchstens, bis eine laufende Buchung fertig ist.
- **Weltstand** wird selbst und nur lesend geprüft. `economy_world_check` (0189) stellt nebenbei die Sperre der alten
  Steuerbuchung scharf; das ist nicht Sache der Versorgung.
- **Kette:** Tage müssen lückenlos an `_nach_tag` anschließen. Anfangsbestand und erster Tag nur zusammen.
- **Geprüft je Zeile:** Vollständigkeit, ganze Zahlen, Erhaltung je Ware, Herkunft (Mehl nur aus Getreide, Brot nur aus
  Mehl, Käse nur mit Milch), Getreidegrenze, Bewohner + Waisen = Esser, Tagesende, Tag des Anfangsbestands.
- **Nicht geprüft:** ob die Spielregeln richtig angewandt sind (Erträge, Nährwerte, Verbrauchstage der E9-Tabelle, Monat
  der E9). Das hieße, die Regeln ein zweites Mal in SQL zu führen. Dafür ist die Nachrechnung in P4 da.

**Bewohnerstand.** Die Datenbank kennt ihn nicht selbst; er kommt aus der Rechnung des Servers. Abgesichert ist: keine
Buchung bei Quarantäne oder veraltetem Weltstand, und die Summe im Beleg stimmt. P3 muss die Versorgung erst nach der
erfolgreichen Hochzeitsabrechnung desselben Abgleichs rechnen. Der Einzug am selben Tag (W2) ist Teil der Rechnung und unberührt.

## 5. Prüfung `versorgung_pruefung(_seed)`

Lesend, NULL = alle Dörfer, nur für den Server.

| Art | Zeilen |
| --- | --- |
| `fehler`, muss 0 sein | `kette`, `zeile`, `tagesgrenze`, `start_ohne_tag`, `fremdes_tabellenrecht`, `sandbox_exec_zugriff`, `fremdes_schreibrecht` |
| `hinweis`, ist zu erklären | `karte_ohne_stichtag` (nach dem Abschalten einer Karte normal), `waehrend_quarantaene`, `einwohner_wie_steuer`, `leser_ungeklaert` (Rollen, die auf nicht eingeordnetem Weg lesen) |
| `angabe` | `zeilen` (Zahl der Zeilen) |

`einwohner_wie_steuer` zählt Tage, deren Einwohner von der Steuerquittung abweichen, etwa weil dazwischen Code geändert oder
ein Nachbardorf gelöscht wurde. Die Abweichung verhindert keine Buchung; sonst bliebe die Kette für immer stehen.

| Erkannt | Nicht erkannt |
| --- | --- |
| fehlender Tag in der Mitte, fehlender Anfangsbestand | **fehlender letzter Tag, ganz fehlende Historie** |
| Anfangsbestand ohne Tage | Bedarf, Mangel, Gäste, Regelfassung oder Buchungszeit geändert |
| Bestand, der nicht zu den Bewegungen passt | Esser und Bewohner gemeinsam geändert |
| falsches Tagesende | in sich stimmig verschobene Bestände |
| Esser, die nicht zu Bewohnern und Waisen passen | Esser ohne Verbrauch und ohne Mangel |
| fremdes direktes Tabellenrecht, fremdes Schreibrecht auf jedem Weg, Zugriff von `sandbox_exec` | falscher Monat, falsche Verbrauchstage oder falscher Breibedarf beim Anfangsbestand |

Die Funktion findet also Brüche, keine in sich stimmige Fälschung. Null Fehler heißt nicht, dass richtig gerechnet wurde.

**E9 ist damit nicht bestätigt.** Eine formal gültige, inhaltlich falsche E9-Buchung nähme die Datenbank an, und sie bliebe
wegen der Unveränderlichkeit stehen. Die E9-Rechnung gilt erst als bestätigt, wenn die unabhängige Nachrechnung in **P4**
sie gegen den dokumentierten Beschluss geprüft hat, und zwar **vor dem ersten produktiven Stichtag**.

`economy_integrity_check()` ist bewusst nicht erweitert: Ihr Rumpf ist in mehreren Prüfskripten festgehalten.

## 6. Schalter `versorgung_since(realm)`

Liefert NULL für jede Karte. Ein Stichtag kommt später mit einer eigenen, einzeln freigegebenen Migration, die nur diese
Funktion ersetzt (Muster FT2-4). Der erste Versorgungstag ist der erste Dorftag, der nach dem Stichtag endet.

## 7. Prüfpunkt `LAB_SPEED`

`LAB_SPEED` (`src/game/time.ts`) ist heute 1 und durch einen Test festgehalten.

| Frage | Befund (Codeprüfung) |
| --- | --- |
| Tagesgrenze | unberührt: Gründung + Tag × 24 echte Stunden, auch auf der Laborkarte |
| Fälligkeit | Datenbankuhr; `LAB_SPEED` und der Zeitsprung (`labJump`) wirken nur auf `clock()` im Browser |
| Buchungsintervall | ein Abgleich je Minute im sichtbaren Tab, in echter Zeit |
| Nachholen | nach echten Tagen; ein Zeitsprung erzeugt keine fälligen Tage |
| Folge für die Laborkarte | Bei `LAB_SPEED` > 1 oder nach einem Sprung zeigt der Browser eine spätere Zeit als die Buchung. Anzeige und Bestand liefen dann auseinander |

**Für P5 und P6:** Das Nachholen lässt sich nicht mit `LAB_SPEED` oder einem Sprung prüfen, nur mit einem
zurückliegenden Stichtag auf der Laborkarte. Die Anzeige braucht den gebuchten Tag, nicht `clock()`. Eine
wirtschaftliche Abnahme ist mit P1 nicht verbunden; die Laborkarte ist dafür zu klein.

## 8. Tests

`src/lib/ft3-3-p1.pg.test.ts`, PostgreSQL 16 und 17, vollständiges Schema. Die Zeilen rechnet der echte Versorgungstag
aus der echten Serverwelt.

| Verlangter Fall | Test |
| --- | --- |
| Erstbuchung | B1, B2 |
| Wiederholung | B3 |
| Parallele Versuche | B4 |
| Lückenlose Nachholung | B5 |
| Nachholung nach Quarantäne | Q1, Q2 |
| Keine Buchung während Quarantäne | Q1, Q2 |
| Konsistenter Bewohnerstand | E1, E2, B7 |
| Einzug am selben Tag | E1 |
| Fehlbuchung ohne Schaden an der Kasse | K1, K2, K3 |
| Unveränderlichkeit | U1 |
| Zugriff durch Besitzer, Fremde | R1, R2 |
| `supabase_read_only_user` liest, ohne dass Migration oder Prüfung scheitern | R3 |
| `sandbox_exec` ohne Zugriff: direkt, geerbt, nach `SET ROLE` | R3, R5 |
| `sandbox_exec` ohne Rechte an neuen Tabellen von `postgres` | R7 |
| Unbekannte und künftige Rollen mit Schreibrecht: klarer Fehler | R4, R6 |
| Rücknahme nimmt nur die eigenen Änderungen zurück | R7, M2 |
| Zustandsskript mit eingeschränkten Rechten | R3 |
| Gelöschte Dörfer | U2, U3 |
| Fehlende oder unvollständige Angaben | V1, V2, B6 |
| Migration, Zweitlauf, Rücknahme | M1, M2, M3 |
| Was die Prüffunktion findet und was nicht | P1, P2 |

**Nur durch Codeprüfung abgesichert:** Abschnitt 7; dass nach dem Einspielen kein vorhandener Serverpfad langsamer wird
(kein Aufruf vorhanden); Verhalten des Lovable-Laufs selbst; die Vorgaben an P3 in Abschnitt 4.

## 9. Laufzeit

**Lokale Messung, keine Aussage über die Produktion.** Node 22, zwei Kerne, 263 Dörfer von sieben Karten aus dem Export
vom 21.12.2026, Code `da57933`. P1 selbst verursacht heute keine Kosten: Nichts ruft die Funktionen auf. Gemessen ist,
was ein späterer Einbau (P3) kosten würde.

**Korrektur:** Der Architekturbericht nannte 0,9 ms für `versorgungstag`. Dieser Wert enthielt `townTiles` und `rosterOf`
nur aus dem Zwischenspeicher. Der vollständige Tag kostet zusätzlich zur Steuer im Median 2,15 ms.

*Isolierte Funktionen, je Dorf ein Tag, nach der Steuer desselben Tages (ms):*

| Funktion | Median | 95 % | Höchstwert |
| --- | ---: | ---: | ---: |
| `townTiles` | 1,02 | 2,26 | 5,22 |
| `rosterOf` | 1,03 | 2,85 | 5,52 |
| `labourOf` | unter 0,01 | 0,01 | 0,17 |
| `waisenAm` | 0,01 | 0,02 | 0,13 |
| `gaesteAm` | 0,11 | 0,34 | 1,86 |
| `dorftag` (Kern) | 0,06 | 0,11 | 0,87 |
| zum Vergleich: `economyWorldAt` (heute schon im Ablauf) | 3,57 | 7,28 | 12,64 |
| zum Vergleich: `residentTax` (heute schon im Ablauf) | 109 | 314 | 1.743 |

*Vollständiger Versorgungstag (ms):*

| Ablauf | Median | 95 % | Höchstwert |
| --- | ---: | ---: | ---: |
| zusätzlich zur Steuer, gemeinsame Welt | 2,15 | 5,23 | 10,35 |
| dasselbe, 67 Dörfer ab 250 Einwohnern | 3,16 | 7,98 | 10,35 |
| allein, ohne Steuer davor, samt `economyWorldAt` | 18,2 | 30,2 | 55,1 |
| Anfangsbestand E9, einmal je Dorf | 1,93 | 4,94 | 9,79 |

*Nachholen, Median aus drei Läufen, je eigener Prozess, gleiche Tage (Sekunden):*

| Dorf | Tage | Steuer allein (heute) | Steuer und Versorgung | Mehrkosten |
| --- | ---: | ---: | ---: | ---: |
| klein, 85 Einwohner | 1 | 0,05 | 0,07 | 0,02 |
| | 14 | 0,41 | 0,47 | 0,06 |
| | 97 | 5,2 | 6,0 | 0,9 (17 %) |
| mittel, 228 | 1 | 0,04 | 0,07 | 0,03 |
| | 14 | 0,54 | 0,50 | nicht messbar |
| | 97 | 5,1 | 6,4 | 1,3 (25 %) |
| groß, 408 | 1 | 0,14 | 0,18 | 0,04 |
| | 14 | 0,78 | 0,86 | 0,08 |
| | 97 | 15,8 | 25,2 | 9,4 (59 %) |

Beim ersten Tag eines Prozesses ist der Code noch nicht vorgewärmt; bei 14 Tagen liegt der Unterschied in der Streuung
der Läufe. Die Einzelwerte für 97 Tage im großen Dorf streuten von 13,8 bis 17,9 s (Steuer) und 19,5 bis 33,4 s (beides).
Die meisten der 97 Tage liegen nach dem Export und dienen nur der Zeitmessung. Im heutigen Abgleich sind es höchstens
7 Tage am Stück; 97 Tage verteilen sich auf 14 Abgleiche.

*Datenbank, `versorgung_book` samt Verbindung auf demselben Rechner (ms, Median / 95 %):*

| Aufruf | PostgreSQL 16 | PostgreSQL 17 |
| --- | ---: | ---: |
| 1 Tag samt Anfangsbestand | 2,4 / 3,5 | 2,7 / 4,2 |
| 7 Tage | 3,0 / 4,4 | 3,5 / 4,9 |
| 31 Tage | 5,4 / 8,3 | 6,9 / 9,2 |
| 97 Tage in 14 Aufrufen, zusammen | 26 / 36 | 30 / 36 |

So lange kann ein Kauf desselben Dorfs höchstens auf eine Buchung warten. `versorgung_pruefung(NULL)` brauchte für 4.480
Zeilen rund 0,6 s; sie ist ein Prüfwerkzeug, kein Teil eines Abgleichs. Eine Zeile belegt rund 1 KB.

**Nicht gemessen:** Rechenzeit- und Speichergrenzen des Servers, Netzweg zur Datenbank, gleichzeitige Abgleiche vieler
Dörfer. Das gehört in P5.

## 10. Einspielung und Rücknahme

**Eingespielt am 22.12.2026** auf Stephans Freigabe, gemeinsam mit dem Merge von PR #205. Ablauf und Journal:
`docs/lovable-datenbankmigrationen.md`, Abschnitt 5.

| Nachprüfung (nur lesend, 14:33 UTC) | Ergebnis |
| --- | --- |
| `docs/sql/ft3-3-p1/zustand.sql` | `danach`, Fingerabdruck `cd44866e6d2bb937f376916262f49fc8` wie erwartet, `unerwartet` leer |
| Schalter | `versorgung_since` ist NULL für alle zwölf Karten |
| `versorgung_tage` | 0 Zeilen |
| `versorgung_pruefung()` | 0 Fehler, 0 Hinweise |
| `economy_integrity_check()` | 26 Prüfungen, 0 Fehler, vorher und nachher gleich |
| `sandbox_exec` | kein Zugriff; Standardrecht an neuen Tabellen von `postgres` in `public` entzogen |
| `supabase_read_only_user` | liest, als erlaubter Plattform-Leser ausgewiesen |

- Veröffentlicht wurde dabei nichts.
- `src/integrations/supabase/types.ts` hat Lovable beim Lauf neu erzeugt.
- Rücknahme: `docs/sql/ft3-3-p1/ruecknahme.sql` als eigene Migration mit eigener Freigabe, nur solange keine Zeile gebucht und kein Stichtag gesetzt ist. Sie
  entfernt die sechs Objekte und gibt `sandbox_exec` das Standardrecht nur zurück, wenn 0215 es entzogen hat und es seither
  niemand verändert hat.
