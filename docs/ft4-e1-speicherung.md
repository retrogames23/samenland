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

## 4. Fortsetzung

Reihenfolge von Steuer und Versorgung, Rechenzeit, Dörfer abwesender Besitzer und Laden im Browser sind umgesetzt: [ft4-e1-hintergrundlauf.md](ft4-e1-hintergrundlauf.md).
Neu gegenüber dem Stand oben: Die Lesefunktion ist nur für den Server; Browser und Gäste lesen über ihn. Dazu kommt eine zweite Funktion, die einen Dorftag samt Steuer in einer Transaktion bucht.
