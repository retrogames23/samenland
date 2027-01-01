# FT4 E1 – Gekoppelte Dörfer täglich fortschreiben

Stand 25.12.2026. **Produktentscheidung Stephan, 25.12.2026:** Gekoppelte Dörfer werden täglich auf dem Server weitergerechnet, auch wenn ihr Besitzer nicht da ist. Kein Login-Zwang.
Ungekoppelte Dörfer rechnen unverändert.

**Stand 30.12.2026:** Einen Stichtag hat nur die Testkarte `lab`: 05.01.2027, 00:00 UTC. Die elf öffentlichen Karten stehen seit `f6a7f72c` (27.12.2026) in der Kartenliste, haben aber keinen Stichtag und rechnen wie bisher ([Ablauf](ft4-e1-oeffentlich.md)). Der Zeitplan läuft und bucht bis zum Stichtag keine Versorgung ([ft4-e1-lab.md](ft4-e1-lab.md), Abschnitt 6).

## 1. Vorhandener Mechanismus

Das Spiel hat schon Hintergrundläufe: Lovables Zeitplan ruft geschützte Adressen unter `/api/public/` mit dem Schlüssel `LOVABLE_CRON_SECRET` auf (`build-mail` alle 15 Minuten, `idle-sweep` und
`bug-digest` täglich). Der neue Lauf `/api/public/supply-sweep` nutzt genau das. Keine neue Infrastruktur. Berichtigt am 26.12.2026: Lovables Zeitpläne laufen technisch über `pg_cron`, und `build-mail` läuft stündlich (`7 * * * *`), nicht alle 15 Minuten.

## 2. Ein Dorftag, eine Transaktion

1. Zuzug entscheiden, Versorgung rechnen, Steuer rechnen: alles aus demselben Dorf in derselben Welt zum selben Tagesende. Eine am Tagesende zugelassene Familie zählt damit für beide (W2).
2. `dorftag_book` bucht Versorgung samt Zulassung und Steuer in einer Transaktion. Scheitert ein Teil, ist nichts gebucht.
3. Erst dann beginnt der nächste Tag.

Steuertage vor dem ersten Versorgungstag bucht der Kassenabgleich wie bisher.

## 3. Ein Weg für Besitzer und Hintergrundlauf

Beide gehen durch `calculateTreasury`: erst Hochzeiten, dann Rohstoffe, dann alte Steuertage, dann Dorftage (`fortschreibung.server.ts`).

- **Begrenzt:** Nach 6 Sekunden beginnt kein neuer Tag. Mindestens ein Tag und ein Dorf kommen aber in jedem Aufruf voran, sonst bliebe ein langsam ladendes Dorf für immer stehen.
- **Wiederaufnehmbar:** Der Lauf merkt sich nichts. Er liest aus der Datenbank, welche Tage offen sind; ausgefallene Läufe holt jeder spätere nach.
- **Nichts doppelt:** Jede Buchung nennt den Tag, auf dem sie aufsetzt. War ein anderer schneller, bucht sie nichts.
- **Reihenfolge:** Das Dorf mit dem ältesten offenen Tag zuerst. Jeder zweite Lauf beginnt an einer wandernden Stelle, damit ein dauerhaft scheiterndes Dorf niemanden aufhält.
- **Nachbarn:** Dass ein Dorf dem anderen um Tage voraus ist, änderte in der Messung nichts: 30 Dörfer mit und ohne die Zulassungen aller übrigen gerechnet, 240 Zeilen, kein Unterschied.
- **Hochzeitsquarantäne:** Nur dieses Dorf ruht und wird danach lückenlos nachgeholt.
- **Fehler:** Scheitert ein Dorftag, bleiben Versorgung und Steuer dieses Tages offen. Der Besitzer kommt trotzdem an seine Kasse; es fehlt nur die spätere Einnahme.

Auf ungekoppelten Karten gibt es keine zusätzliche Abfrage. Steuer und Versorgung bleiben dort getrennt, ein Fehler der Versorgung erreicht die Steuer nicht (P3).

## 4. Alle sehen denselben Stand

Server und Browser, auch der von Gästen, lesen die Zulassungen über dieselbe Funktion (`ladeZuzug`). Der Browser lädt sie mit der Karte, beim Aufwachen des Tabs, nach eigenen Buchungen und alle 5 Minuten.
Ein offener Tab kann also bis zu 5 Minuten hinter einer fremden Buchung liegen; einen erfundenen Zwischenstand zeigt er nie.

## 5. Messung

Künstliche Karte der Größe von heute: 89 Dörfer, 2.187 Käufe, 208 Straßen; vollständiges Schema, lokales PostgreSQL, ein Kern.

| Lage | Fällige Tage | Läufe | Zeit je Lauf, Median / höchstens | Dauer bei einem Lauf je 15 Minuten |
| --- | --- | --- | --- | --- |
| Normaler Tag | 89 | 14 | 5,3 s / 6,1 s | 3,5 Stunden |
| Nach drei Tagen Ausfall | 267 | 32 | 4,9 s / 6,2 s | 8 Stunden |

Danach war jeder Tag genau einmal gebucht, die Prüfung der Datenbank fand keinen Fehler. Je Tag sind 96 Läufe möglich, der normale Bedarf braucht davon 14.

Möglich wurde das, weil sich die Proben einer Zuzugsentscheidung die Wachstumsrechnung teilen (`teileWachstum`). Sieben Tage eines Dorfs dauern jetzt im Median 2,2 s statt 4,2 s, höchstens 5,1 s
statt 13,7 s, mit bitgleichen Zeilen.

**Mit 277 Dörfern und 4.414 offenen Steuertagen:** [Lasttest vom 27.12.2026](ft4-e1-lasttest.md). Seitdem holt der Lauf ältere Steuertage schon vor dem Stichtag nach.

**Grenze:** Das sind lokale Werte. Netzweg zur Datenbank und Rechenleistung des Servers in der Produktion sind nicht gemessen.

## 6. Bedarf für die Produktion (nichts davon ausgeführt)

| Nr. | Was | Umfang |
| --- | --- | --- |
| 1 | Migration | zwei neue Funktionen, nur für den Server: `zuzug_staende` (lesen) und `dorftag_book` (buchen). Keine Tabelle, keine geänderte Funktion. Wortlaut: `docs/sql/ft4-e1/bedarf.sql` |
| 2 | Zeitplan | `/api/public/supply-sweep` alle 15 Minuten, wie `build-mail`. **Vor einer öffentlichen Kopplung alle 5 Minuten:** Mit 277 Dörfern und Regelfassung 3 reichen 15 Minuten nicht ([Lasttest 01.01.2027](ft4-e1-grunddorf.md#kosten)) |
| 3 | Aktivierung | Karte in `kopplung.ts` und Stichtag `versorgung_since`, gemeinsam und im zulässigen Zeitfenster. Der Stichtag muss beim Einspielen in der Zukunft liegen: Ein Tag, dessen Steuer schon allein gebucht ist, lässt sich nicht mehr gemeinsam buchen |

Jeder Schritt braucht eine eigene Freigabe.

## 7. Offen

1. **Gründungsprüfung: geklärt.** Sie rechnet mit den Bauplätzen bei 20.000 Wachstumsstunden und hängt nicht von Zulassungen ab. Eine Buchung zwischen Prüfung und Gründung ändert ihr Urteil nicht
   (`zulassungen.test.ts`). `founding-sig.ts` und die Datenbank bleiben, wie sie sind.
2. **Regelfassung:** `REGEL` steigt mit der ersten Aktivierung auf 2.
3. **Größe der Leseantwort:** wächst mit jedem Tag mit Zuzug; nach einem Jahr und 90 Dörfern grob einige hundert Kilobyte je Kartenaufruf. Vor einem längeren Betrieb zusammenfassen.

Tests: `src/lib/ft4-e1-fortschreibung.pg.test.ts` (Ausfall, Wiederanlauf, gleichzeitige Läufe, halbe Tage, Quarantäne, W2, ungekoppelt, Rechte).
