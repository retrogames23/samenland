# Bezahlte Wachstumsboni gegen die Tagesgrenze null

Stand 31.12.2026. **Befund, keine Änderung.** Die Boni bleiben, wie sie sind. Die Tagesgrenze null gilt ohne Ausnahme: Ein Kauf darf an keinem einzelnen Tag dazu führen, dass das Dorf weniger Haushalte hat als ohne ihn.

## Ergebnis

- **Jeder gemessene bezahlte Wachstumsbonus verletzt die Grenze,** sobald die Karte an die Nahrung gekoppelt ist. Betroffen sind bezahlte Begegnungen, Erntefest und Stiftung.
- **Es trifft neue und schon bestehende Dörfer.**
- **Alle Rückstandstage liegen zwischen dem 2. Oktober und dem 13. Februar.** Dass es in anderen Monaten keine gibt, ist damit nicht bewiesen.
- Der Rückstand beträgt 1 Haushalt, im höchsten Fall 2, und tritt je Dorf und Kauf an 1 bis 10 Tagen auf.
- **Heute ist keine öffentliche Karte betroffen.** Ohne Nahrungskopplung gibt es diese Zuzugsprüfung nicht. `lab` wird ab 05.01.2027 gekoppelt.

## Messung

36 Dorfpaare im erlaubten Mindestabstand von 40 Feldern, drei Lagen, 60 Tage nach dem Kauf. Verglichen wird die bezahlte Antwort mit der kostenlosen Antwort derselben Begegnung ([Werte](validierung/wachstumsboni-tagesgrenze.csv), Werkzeug [`boni-grenze.ts`](../scripts/platztausch/boni-grenze.ts)).

| Dörfer | Dorfläufe je Bonus | Rückstand? |
| --- | --- | --- |
| neu, gegründet 20. Januar, April, Juli, August, Oktober, November 2027 | 36 | nein |
| neu, gegründet 20. September 2027 | 6 | **ja**, 30.12.2027 bis 13.02.2028, alle drei Lagen |
| bestehend seit 2026, Kopplung 09.01.2027, Kauf bald danach | 24 | nein |
| bestehend seit 10.10.2026, dieselbe Kopplung, Kauf im September 2027 | 6 | **ja**, 02.10. bis 01.11.2027, alle drei Lagen |

| Bonus | Preis (Mark) | Wirkung | Dorfläufe mit Rückstand (von 72) | Tage zusammen |
| --- | --- | --- | --- | --- |
| Geselle bewirten | 30 | +15 %, 72 Std. | 6 | 7 |
| Geselle ansiedeln | 80 | +8 %, 168 Std. | 5 | 6 |
| Wirt | 15 | +5 %, 72 Std. | 3 | 3 |
| Schrein in der Ruine | 60 | +10 %, 120 Std. | 6 | 15 |
| Witwe aufnehmen | 40 | +6 %, 168 Std. | 5 | 13 |
| Mönch | 45 | +8 %, 120 Std. | 5 | 14 |
| Landmesser | 40 | +5 %, 168 Std. | 4 | 12 |
| Backtag | 20 | +5 %, 120 Std. | 2 | 2 |
| Zaunholz | 15 | +5 %, 96 Std. | 2 | 2 |
| Pfingstpreis | 25 | +8 %, 96 Std. | 5 | 13 |
| Lehm gegen Funken | 20 | +6 %, 120 Std. | 4 | 12 |
| Hansetag | 150 | +12 %, 120 Std. | 6 | 16, bis 2 Haushalte |
| sechs Boni zugleich | – | – | 3 | 18, bis 2 Haushalte |
| Stiftung | sieben Tagessteuern | +10 %, 14 Tage | 5 | 15, bis 2 Haushalte |

- Es gibt 27 bezahlte Antworten mit Wachstum. Gerechnet ist je Kombination aus Dauer und Stärke eine; die übrigen wirken in der Rechnung genauso. Das Erntefest (+5 %, 72 Std.) entspricht dem Wirt.
- **Über die Summe helfen die Boni meist.** In einzelnen Läufen endete der Kauf aber auch insgesamt schlechter als ohne ihn, um bis zu 6 Haushaltstage.

## Ursache

**Dieselbe wie früher beim Zwillingsbau: der Vorrat.** Der Bonus lässt Familien früher einziehen, sie essen früher mit, und der Getreidevorrat ist etwas kleiner. Am Rand der Zwei-Jahres-Vorschau wird deshalb die nächste Familie später zugelassen.

**Nachgewiesen durch Tausch** von Vorrat und Dorfstand ([Werte](validierung/wachstumsboni-tagesgrenze-ursache.csv)): Bei 65 der 66 Rückstände, die mit gleicher Haushaltszahl am Morgen begannen, entscheidet allein der Vorrat. Es fehlen oft nur wenige Garben. Der eine übrige Fall liegt bei sechs Boni zugleich.

Eine Feinabstimmung der Boni hilft nicht: Schon der kleinste Bonus (+5 % für 72 Stunden) löst es aus.

## Zu entscheiden

Vor der öffentlichen Kopplung, geplant für den 09.01.2027 (PR #290):

| Weg | Folge |
| --- | --- |
| **A** Bezahlte Boni bekommen auf gekoppelten Karten eine andere Wirkung als Wachstum | dauerhafte Lösung wie beim Zwillingsbau; neue Produktregel je Bonus und für die Stiftung, eigene Messung. Bis zum 09.01. kaum zu schaffen |
| **B** Bezahlte Wachstumsboni auf gekoppelten Karten vorerst nicht anbieten | schnell und eindeutig, überbrückt bis A. Spieler verlieren vorübergehend Kaufmöglichkeiten; laufende Boni und Stiftungen brauchen eine eigene Antwort |
| **C** Kopplung verschieben, bis A fertig ist | die Grenze gilt von Anfang an, der 09.01. entfällt |

**Empfehlung: A als Ziel, bis dahin C.** So wird die Grenze nie verletzt und den Spielern nichts weggenommen. B lohnt sich nur, wenn der 09.01. unbedingt gehalten werden soll.

Koppeln und nichts tun hieße, die Grenze nach dieser Messung spätestens ab Oktober 2027 zu verletzen. Das hat Stephan ausgeschlossen.

## Grenzen der Messung

- Nur Modelldörfer, keine Produktionsdaten. Höchstens 60 Tage nach dem Kauf.
- Je Gründungsmonat ein Tag und ein Kaufzeitpunkt. Andere Tage können Rückstände haben, die hier nicht auftauchen.
- Schon fertige Zwillingsbauten nach alter Regel behalten ihr Wachstum und fallen unter denselben Befund. Bisher wurde noch keine Hälfte bezahlt.

## Erste Messung zu Erntefest und Stiftung

Früherer Lauf mit anderen Dorfpaaren, zum Teil enger als im Spiel erlaubt.

36 Dorfläufe über 60 Tage mit Nahrungskopplung, jeweils gegen dasselbe Dorf ohne den Kauf:

| Bonus | Läufe mit Rückstand | Tage | größter Rückstand | Summe aller Läufe |
| --- | --- | --- | --- | --- |
| Erntefest, 20 Mark, +5 % für 72 Stunden | 3 von 36 | 3 | 1 Haushalt | +142 Haushaltstage, +468 Mark |
| Stiftung, +10 % für 14 Tage | 3 von 36 | 4 | 1 Haushalt | +982 Haushaltstage, +3.908 Mark |

Über die Summe helfen beide Boni. An einzelnen Tagen verletzen sie die Grenze. Ein Lauf mit Erntefest endete insgesamt schlechter als ohne: ein Haushaltstag und 4 Mark weniger.

### Ursache

**Dieselbe wie beim Zwillingsbau: der Vorrat.** Der Bonus lässt Familien früher einziehen, sie essen früher mit, und der Getreidevorrat ist etwas kleiner. Am Rand der Zwei-Jahres-Vorschau wird deshalb die nächste Familie einen Tag später zugelassen.

**Nachgewiesen für alle sieben Tage** durch Tausch ([Werte](validierung/wachstumsboni-ursache.csv)): Am Morgen hatten beide Dörfer gleich viele Haushalte. Das Dorf mit Bonus lässt mit dem Vorrat des anderen eine Familie mehr zu; das Dorf ohne Bonus lässt mit dem kleineren Vorrat eine weniger zu. Es liegt nur am Vorrat, nicht am Dorfplan. Beim Erntefest fehlten 1 bis 3 Garben Getreide, bei der Stiftung 5 bis 23.

- Alle sieben Tage liegen in Dörfern mit Gründung am 20. September.
- Sechs der sieben liegen in Paaren mit 26 Feldern Abstand, einer bei 40. Neue Dörfer brauchen mindestens 40.
