# FT3-3 P1: Buchungsgrundlage der Versorgung (Migration 0215)

Stand 22.12.2026. Auftrag und Beschlüsse: Stephan, 22.12.2026. **Vorbereitet, nicht eingespielt, nicht gemergt, nicht
aktiviert.** Kein Spielpfad ruft die Funktionen auf; Schalterabfrage, Zeilenbau und Einbau in den Kassenabgleich sind
eigene Pakete (P2, P3).

## 1. Beschlüsse

| Beschluss | Inhalt |
| --- | --- |
| C12 | Eine neue Tabelle `versorgung_tage` darf entstehen. |
| Quarantäne | Während einer aktiven Hochzeitsquarantäne wird die Versorgung des Dorfs nicht gebucht; danach werden alle Tage lückenlos und chronologisch nachgeholt. |
| Leserecht | Nur der Besitzer des Dorfs, dazu der Server. |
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

| Rolle | Tabelle | Funktionen |
| --- | --- | --- |
| `anon` | nichts | keine |
| `authenticated` | SELECT, durch Zeilenschutz nur das eigene Dorf | keine |
| `service_role` (Server) | SELECT | `versorgung_book`, `versorgung_pruefung`, `versorgung_since` |

Geschrieben wird nur über `versorgung_book` (SECURITY DEFINER, fester `search_path`). Die Tabelle steht in keiner
Realtime-Veröffentlichung.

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

Lesend, NULL = alle Dörfer. `fehler` muss 0 sein: `kette`, `zeile`, `tagesgrenze`, `start_ohne_tag`. `hinweis` ist zu
erklären: `karte_ohne_stichtag` (nach dem Abschalten einer Karte normal), `waehrend_quarantaene`, `einwohner_wie_steuer`
(Einwohner weichen von der Steuerquittung desselben Tages ab, etwa weil dazwischen Code geändert oder ein Nachbardorf
gelöscht wurde). Die Abweichung verhindert keine Buchung; sonst bliebe die Kette eines Dorfs für immer stehen.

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
| Gelöschte Dörfer | U2, U3 |
| Fehlende oder unvollständige Angaben | V1, V2, B6 |
| Migration, Zweitlauf, Rücknahme | M1, M2, M3 |
| Prüffunktion findet Verfälschungen | P1 |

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

## 10. Einspielen und Rücknahme (später, je eigene Freigabe)

- Eine gemergte Migration läuft beim **nächsten** Lovable-Lauf mit. Deshalb erst mergen, wenn sie eingespielt werden darf.
  Die Nummer 0215 ist nur vorläufig (`docs/lovable-datenbankmigrationen.md`).
- Vorher und nachher `docs/sql/ft3-3-p1/zustand.sql`: `davor`, dann `danach` mit `karten_mit_stichtag = 0` und `zeilen = 0`.
- `src/integrations/supabase/types.ts` erzeugt Lovable beim Lauf neu; dieser Stand ändert sie nicht.
- Rücknahme: `docs/sql/ft3-3-p1/ruecknahme.sql`, nur solange keine Zeile gebucht und kein Stichtag gesetzt ist.
