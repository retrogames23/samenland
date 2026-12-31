# FT3-3 P3: Versorgung im Kassenabgleich

Stand 24.12.2026. Freigabe Stephan, 24.12.2026: Umsetzung und eigener PR, kein Merge, keine Einspielung. Grundlage: P1
(`docs/ft3-3-p1-buchung.md`), P2 (`docs/ft3-3-p2-buchungszeilen.md`).

**Stand 30.12.2026:** gemergt (#225) und veröffentlicht seit 26.12.2026 (`2b1de2c`). `lab` hat seit Migration 0223 den Stichtag 05.01.2027, 00:00 UTC; die elf öffentlichen Karten haben keinen.

**Stand 24.12.2026, die Versorgung bleibt aus:** `versorgung_since` ist auf jeder Karte NULL. Migration 0219 ist seit dem 24.12.2026 eingespielt, der Code nicht
veröffentlicht. P3 hat keine Wirkung auf Wachstum, Gesundheit oder andere Spielwerte.

## 1. Migration 0219: `versorgungsstand(_seed uuid)`

| Eigenschaft | Festlegung |
| --- | --- |
| Antwort | `tag`, `getreide`, `mehl`, `kaese` des höchsten gebuchten Versorgungstags, sonst nichts |
| NULL | nur, wenn für das Dorf kein Tag gebucht ist |
| Fehler | fehlendes Argument; Anfangsbestand ohne Tag (beschädigte Historie) |
| Rechte | nur `service_role`; nicht `anon`, `authenticated`, `sandbox_exec`, auch nicht geerbt oder nach `SET ROLE` |
| Definition | `SECURITY DEFINER`, `STABLE`, fester `search_path`, wartet höchstens 2 Sekunden auf eine Sperre |

- **P1 bleibt unverändert.** Der Server hat weiter kein Recht an `versorgung_tage`. Der Name beginnt absichtlich nicht mit `versorgung_`: 0215 und
  `docs/sql/ft3-3-p1/zustand.sql` erkennen ihren Stand an genau diesen Funktionen und gelten so weiter.
- **Eine Anweisung.** Fehlt die Funktion, wird sie angelegt; ist genau sie da, geschieht nichts; alles andere bricht ohne Änderung ab. Ebenso
  jedes unerwartete Ausführungsrecht und jede Veränderung von `economy_integrity_check()`.
- **Prüfen und zurücknehmen:** `docs/sql/ft3-3-p3/zustand.sql` (nur lesend), `docs/sql/ft3-3-p3/ruecknahme.sql` (eigene Freigabe, nur ohne Stichtag).

**Eingespielt am 24.12.2026** nach dem Merge von PR #225, mit Begleitmigration 0220; Nachprüfung bestanden (`docs/lovable-datenbankmigrationen.md`, Abschnitt 5).

**Reihenfolge:** Code und Migration sind ohne Stichtag unabhängig voneinander. Vor einem Stichtag müssen beide da sein. Fehlt die Funktion trotz
Stichtag, bucht die Versorgung nichts und protokolliert einen Fehler.

## 2. Ablauf im Kassenabgleich (`calculateTreasury`)

1. Hochzeiten, Rohstoffe und Steuer wie bisher. Kontostand, Quittungen, `settled` und `pending` stehen danach fest.
2. Nur wenn der Abgleich vollständig ist (`settled` und nicht `pending`): `versorgungAbgleich` mit denselben geladenen Eingaben und demselben
   Zeitpunkt. Stehen noch Steuertage oder Hochzeiten aus, ist die Versorgung erst beim nächsten Abgleich dran.
3. Schalter lesen. **NULL: Ende.** Das ist die einzige zusätzliche Abfrage.
4. Weltstand und Quarantäne prüfen, letzten Stand lesen, höchstens 7 Tage rechnen und prüfen (P2), `versorgung_book` aufrufen.

Das Ergebnis der Versorgung geht nicht in die Antwort an den Browser ein.

## 3. Antworten

| Antwort | Behandlung |
| --- | --- |
| `gebucht` | fertig; weitere fällige Tage folgen beim nächsten Abgleich |
| `aus`, `nichts_faellig`, `kein_dorf` | nichts zu tun |
| `besetzt` | kein Warten; nächster Abgleich |
| `ueberholt` | letzten Stand neu lesen und **einmal** von dort rechnen; danach nächster Abgleich |
| `welt_veraltet` | nichts gebucht; der nächste Abgleich lädt die Welt ohnehin neu |
| `quarantaene` | nichts gebucht; danach lückenlos ab dem letzten gebuchten Tag, je Abgleich 7 Tage |

Keine Lücke entsteht, weil jeder Versuch am zuletzt gebuchten Tag ansetzt und `versorgung_book` nur anschließende Tage annimmt.

## 4. Fehlerbereich

`versorgungAbgleich` wirft nie; der Abgleich fängt zusätzlich ab, falls schon das Modul nicht lädt. Kein Fehler erreicht Kontostand, `settled`,
`pending`, Steuer oder Käufe. Es gibt keine Schleife und keine wartende Sperre. Nach 10 Sekunden endet der Schritt; eine schon gesendete
Buchung gilt trotzdem ganz oder gar nicht.

Protokoll des Servers: `Versorgung nicht gebucht`, Art, Dorf, Meldung.

| Art | Bedeutung |
| --- | --- |
| `datenbank` | Schalter, Weltstand, Quarantäne oder Stand nicht lesbar; Buchung gescheitert; unbekannte Antwort |
| `zeilen` | Rechnung oder Prüfung weist Zeilen ab, hier oder in `versorgung_book` |
| `zeit` | Zeitgrenze erreicht |

**Grenze:** Das ist das Laufzeitprotokoll des Servers, kein dauerhaftes. `integrity_events` nimmt nur fünf feste Arten an; eine sechste wäre
eine Änderung an einer bestehenden Tabelle und ist nicht Teil von P3. Dauerhaft prüft `versorgung_pruefung`.

## 5. Was vor einer Aktivierung bleibt

- **P4**, die unabhängige Nachrechnung von E9, ist zwingend vor dem ersten produktiven Stichtag.
- Veröffentlichung des Codes und der Stichtag, jeweils mit eigener Freigabe und nur im Aktivierungsfenster.
- Erledigt am 27.12.2026: Wird der Schalter nach gebuchten Tagen abgeschaltet oder verschoben, bucht das Dorf weder Steuer noch Versorgung und meldet es im Protokoll. Steht er wieder wie zuvor, holt der Lauf alles lückenlos nach. Ein Dorf ohne gebuchten Versorgungstag bucht bei ausgeschaltetem Schalter normale Steuertage. Einen neuen, späteren Stichtag für ein schon gekoppeltes Dorf gibt es nicht.
- Nicht gemessen: Rechenzeit auf dem Produktionsserver (P5). Lokale Werte stehen in P1, Abschnitt 9.

## 6. Tests

`src/lib/ft3-3-p3.pg.test.ts`, 17 Tests, vollständiges Schema, über den echten Kassenabgleich. Der aktive Schalter existiert nur in der
Wegwerfdatenbank. Nach jedem Test muss `versorgung_pruefung` fehlerfrei sein.

| Verlangter Fall | Test |
| --- | --- |
| 1 Schalter NULL | A1 |
| 2 Erstaktivierung mit E9 | A2 |
| 3 Fortsetzung | A3 |
| 4 Nachholen über sieben Tage | A4 (20 Tage) |
| 5 gleichzeitige Abgleiche | A5 (zwei und acht) |
| 6 veraltete und geänderte Welt | S4 |
| 7 Quarantäne und Nachholen | S5 |
| 8 alle acht Antworten | S1 bis S5 |
| 9 Fehler bei erfolgreicher Steuer | F1 (13 Fälle, danach ein Kauf) |
| 10 Schalter oder Stand unlesbar | F1, L3 |
| 11 Rechte der Lesefunktion | L1, L2 |
| 12 keine direkte Tabellenabfrage | L2, letzter Test in `versorgungszeilen.test.ts` |
| dazu | A6 offene Steuertage, F2 Zeitgrenze, F3 keine Spielwirkung |

**Angepasste Tests**, weil sie den Stand vor P3 festhielten: die beiden Wächtertests zur Verdrahtung (jetzt genau eine Buchungsstelle und genau ein
Aufrufer), P2-Test S1 (der Abgleich liest den Schalter) und P1-Test K1 (bucht von Hand, deshalb laufen seine Abgleiche ohne Stichtag).
