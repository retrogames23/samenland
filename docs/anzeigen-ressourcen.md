# Anzeigen von Mark, Holz, Stein und Nahrung

Bestandsaufnahme vom 02.01.2027, `main` `97b3f591`. Nur gelesen und nachgerechnet, nichts geändert. Auftrag Stephan: „alle Anzeigen stimmen und es gibt nur eine Quelle der Wahrheit für Ressourcen“. Maßstab ist Designziel 6 ([Grundsätze](WIRTSCHAFT_DESIGNGRUNDSAETZE.md)).

## Kurzfassung

- **Mark, Holz und Stein haben je genau einen verbindlichen Bestand** in der Datenbank. Preise, Lagergrenzen und Kontorpreise stehen zusätzlich im Spielcode; Datenbanktests halten beide Seiten gleich.
- **Drei Anzeigen sagen heute etwas Falsches:** die Mark-Summe der Dorfchronik, die Balken Nahrung und Gesundheit und die Punktversprechen in den Texten zu Zunftrang, Charta und Schutzbund.
- **Nahrung hat heute keinen Bestand.** Der Balken „Nahrung“ klingt aber danach. Mit der Nahrungskopplung stünden zwei Aussagen nebeneinander.

## Wo der verbindliche Bestand steht

| Ressource | Verbindlich | Anzeige liest |
| --- | --- | --- |
| Mark | gebuchte Zeilen, daraus `village_balance` in der Datenbank | Antwort des Servers; nach einer Zahlung bis zum nächsten Abgleich um den Betrag gesenkt |
| Holz, Stein | `resource_ledger`, nur anhängend | `resource_overview_v2` |
| Nahrung | keiner, solange die Kopplung ruht; danach `versorgung_tage` | Karte „Nahrung und Zuzug“, nur bei laufender Kopplung |

## Abweichungen nach Gewicht

| Nr. | Gewicht | Anzeige | Was nicht stimmt | Vorschlag |
| --- | --- | --- | --- | --- |
| 1 | **hoch** | Dorfchronik: „+N Lübische Mark in der Schatzkammer“ | Zählt Steuern und Mitgift abzüglich Raub, auch wenn nichts ankommt. Nachgerechnet bei voller Truhe: Chronik +1.979 Mark in 7 Tagen, angekommen sind 0. Marktverkauf, Belohnungen und Geschenke fehlen dagegen. | Summe aus dem Truhenbuch: angekommen und verfallen |
| 2 | **hoch** | Balken Nahrung und Gesundheit, alte und neue Oberfläche | Punkte aus Bauten, Rang und Wegen ohne jede Wirkung. Im Musterdorf heben Ränge und Ämter die Nahrung von 52 auf 68 und die Gesundheit von 60 auf 74; Einwohner, Steuer und Krankheitsrisiko bleiben gleich. | Variante D, siehe unten |
| 3 | **hoch** | Texte zu Zunftrang, Charta, Ehrenamt und Schutzbund | Versprechen Punkte auf diesen Balken, zum Teil für Geld. Der Schutzbund hat gar keine Wirkung. | Texte mit Variante D ändern ([Liste](vorbereitung/dorfwerte-variante-d.md)) |
| 4 | mittel | Kauf, solange Holz und Stein nicht geladen sind | Die Anzeige verschwindet ohne Hinweis, der Preis erscheint ohne Kontorzuschlag. Fehlt Material, lehnt die Datenbank den Kauf ab. Geld geht nicht verloren. | „…“ zeigen wie bei der Truhe und Materialkäufe so lange sperren |
| 5 | mittel | Steuer je Tag in Leiste und Dorffenster | Bis zur Serverantwort und nach einem gescheiterten Abgleich steht dort eine Rechnung des Browsers. In Musterdörfern ist sie gleich; nach einem Umsetzen kann sie abweichen, weil der Server die Steuer ohne Umzüge rechnet. | „…“ bis zur Antwort |
| 6 | mittel | Begegnungen | Ist der Kassenstand noch unbekannt, steht bei bezahlten Antworten, das Geld reiche nicht. | „…“ statt der Aussage |
| 7 | niedrig | Münze „+N“ neben Holz und Stein | Zeigt den vollen Ankauf des Kontors, auch wenn die Truhe voll war und ein Teil verfiel. | angekommenen Betrag zeigen |
| 8 | niedrig | Belohnung einer Aufgabe | Die Truhe steigt sofort um den vollen Betrag, auch über ihre Grenze, bis der nächste Abgleich das richtigstellt. | an der Truhengrenze kappen |
| 9 | niedrig | Hausfenster: „Haushalt: N Mark pro Tag“ | Zieht nur die gerade sichtbaren Kranken ab. Der Server rechnet mit dem Krankheitsrisiko des Dorfs, und der Zuschlag der Handels-Charta fehlt. Die Häuser ergeben zusammen nicht genau die Tagessteuer. | Text „etwa“ oder gleiche Rechnung |

## Die zweite Aussage zur Nahrung

Die vorbereitete Variante D nimmt den Balken „Nahrung“ erst weg, wenn die Nahrungskopplung öffentlich läuft. Diese ist ohne neuen Termin verschoben. Ohne neue Entscheidung bliebe der wirkungslose Balken also auf unbestimmte Zeit stehen.

**Empfehlung:** Variante D jetzt und unabhängig von der Kopplung umsetzen:

- **Gesundheit** wird zum echten Krankheitsrisiko in Prozent.
- **Nahrung** entfällt als Balken. Was Versorgungsbauten wirklich bringen, den Platz für Haushalte und den nächsten Stadtrang, steht schon im Ausblick und in den Kauftexten.
- **Wohlstand** bleibt, er ist echt.

Das berührt Anzeigen und Texte, keine Spielregel. Offen bleibt dabei der Schutzbund: echte Wirkung, entfernen oder ehrlicher Text.

## Geprüft und in Ordnung

- **Einwohner:** Leiste, Rang und Steuer zählen in allen 54 Musterfällen dieselbe Zahl.
- **Wohlstand:** derselbe Wert, mit dem die Steuer rechnet.
- **Truhe:** unbekannter Stand erscheint als „…“, nie als 0.
- **Truhenbuch:** rechnet im Browser nach und nennt eine Abweichung vom verbindlichen Stand offen.
- **Gemeindebauten und Stiftungen:** lesen die Datenbank, auch für Vorrang und reservierte Menge.
- **Begegnungen mit Holz und Stein:** nennen vorher, wie viel ins Lager passt.
- **Mail „Truhe fast voll“:** nutzt nur einen vollständig abgerechneten Stand.

## Regeln, die zweimal geschrieben sind

Das sind keine zweiten Bestände, aber zwei Fassungen derselben Regel. Jede ist durch Datenbanktests verglichen.

| Regel | Spielcode | Datenbank | Test |
| --- | --- | --- | --- |
| Tagesmenge und Lager | `resourceRates` | `resource_rate`, `resource_cap` | `resources`, `steingrube`, `civic-p3a`, `ft2-4` |
| Kontorpreis | `kontorQuote` | `resource_kontor_at` | `steingrube`, `civic`, `stiftung` |
| Materialbedarf | `materialOf` | `purchase_material` | `brunnen-material`, `ft2-1`, `monument-d15`, `p2-b10` |
| Truhengröße | `chestCap` | `village_balance_walk` | `truhe-groesser` |
| Ankauf | `ankaufMark` | `ankauf_book` | `ankauf` |

## Reihenfolge

1. **Kleiner PR ohne Produktentscheidung:** Nr. 1, 4, 5, 6, 7 und 8. Nur Anzeige, keine Migration.
2. **Nach Stephans Entscheidung:** Nr. 2 und 3 als Variante D samt Texten in acht Sprachen.
3. **Zuletzt:** Nr. 9.

Nicht geprüft: das Aussehen im Browser und jede einzelne Zahl der Anleitung.
