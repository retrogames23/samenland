# FT4 E1 – Zulassung speichern und lesen: technische Vorbereitung

Stand 25.12.2026. Auftrag Stephan, 25.12.2026. **Keine Migration, nichts verdrahtet.** Die Migration wird erst nach gesonderter Freigabe vorgelegt.

## 1. Warum gespeichert werden muss

Die Zulassung hängt vom Vortag und vom Vorrat ab. Sie lässt sich nicht wie Einwohner oder Steuer aus Käufen und Gründungszeit ableiten. Jeder Betrachter muss dieselbe Zahl
sehen, denn auch Nachbardörfer hängen über Bauland und Rang daran.

## 2. Empfohlener Speicherort: der Beleg der Tageszeile

| | Beleg in `versorgung_tage` (empfohlen) | eigene Tabelle |
| --- | --- | --- |
| Neue Tabelle | nein | ja, braucht eine weitere Ausnahme von der Leitplanke |
| Schreibweg | `versorgung_book` unverändert; Vorrat und Zulassung zusammen oder gar nicht | zweiter Schreibweg, eigene Wächter |
| Migration | nur eine Lesefunktion | Tabelle, Rechte, Wächter, Buchung, Lesefunktion |

- Angabe `beleg.zuzug = { haushalte, bau }`, nur an Tagen, an denen sich etwas ändert; der erste Versorgungstag trägt sie immer.
- Migration 0215 erlaubt weitere Angaben im Beleg. Ein Test gegen das vollständige Schema bestätigt es (`ft3-3-p2.pg.test.ts`, Z3).

**Spätere Migration (Beschreibung, kein Entwurf):** eine Lesefunktion, die je Karte Dorf, Tag, Haushalte und Bauziel liefert, sonst nichts, insbesondere keinen Vorrat. Wie die übrigen
Karteneingaben müssen sie auch der Browser und Gäste lesen können. Dazu bei Bedarf ein Teilindex auf Zeilen mit `zuzug`.

## 3. Umgesetzt, ohne Aufrufer

| Teil | Datei |
| --- | --- |
| Tage fortschreiben: Zuzug entscheiden, Tag rechnen, geprüfte Zeilen liefern | `versorgung/zulassungen.ts` `gekoppelteZeilen` |
| Zulassungen aus Zeilen lesen, prüfen, in die Welt eines Zeitpunkts einsetzen | `zulassungenIn`, `economy-world.ts` `zulassungenAus`, `economyWorldAt` |
| Zwischenspeicher von Steuer und Rang (Chronik) unterscheiden die Zulassung | `economy.ts`, `walz.ts` |

Belegt durch Tests: In Stücken gerechnet entsteht dasselbe wie in einem Zug. Eine Zulassung ändert vor ihrem Tagesende nichts. Beschädigte Zeilen und ein Stand ohne Zulassung sind Fehler,
nie „ungekoppelt“. Ohne die Korrektur in `economy.ts` hätte die Steuer eines gekoppelten Dorfs den Betrag des ungekoppelten geliefert.

## 4. Vor der Verdrahtung zu lösen

1. **Reihenfolge Steuer und Versorgung.** Heute bucht der Kassenabgleich erst alle Steuertage, dann die Versorgung (P3). Nach W2 zählt eine neue Familie am selben Tag für beide. Also muss die
   Zulassung eines Tages feststehen, bevor dessen Steuer gebucht wird. Folge: Scheitert die Versorgung, bleibt der Steuertag offen und wird später nachgeholt; das Prinzip „kein Fehler der
   Versorgung erreicht die Steuer“ aus P3 gilt dann nicht mehr. `versorgung_pruefung` vergleicht beide Zahlen und würde die heutige Reihenfolge als Fehler melden.
2. **Rechenzeit.** Künstliche Karte, 40 Dörfer, 7 Tage je Dorf, kalter Beginn, lokal: Median 4,3 s, höchstens 19 s (ohne Zuzug 1,3 s und 5,7 s). Das kann die Zeitgrenze von 10 s je Abgleich
   sprengen. Nötig: weniger Tage je Aufruf oder eine schnellere Vorschau.
3. **Dörfer abwesender Besitzer.** Gebucht wird nur beim Besuch des Besitzers. Ohne Regel stünde das Dorf für alle anderen still und wüchse bei der Rückkehr nachträglich, auch in der
   Vergangenheit, auf deren Grundlage Nachbarn schon gebucht haben. Heute wächst jedes Dorf auch in Abwesenheit. Entscheidung Stephan offen; Empfehlung: ein täglicher Serverlauf.
4. **Browser.** `Game.tsx` baut die Welt selbst und muss die Zulassungen mitladen.
5. **Regelfassung.** Gekoppelte Tage rechnen anders; `REGEL` steigt mit der Verdrahtung auf 2.
