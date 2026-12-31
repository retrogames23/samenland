# Erntefest und Stiftung: Rückstand gegen die Tagesgrenze null

Stand 31.12.2026. **Befund, keine Änderung.** Die Boni bleiben, wie sie sind, und die Tagesgrenze null gilt ohne Ausnahme.

## Befund

36 Dorfläufe über 60 Tage mit Nahrungskopplung, jeweils gegen dasselbe Dorf ohne den Kauf:

| Bonus | Läufe mit Rückstand | Tage | größter Rückstand | Summe aller Läufe |
| --- | --- | --- | --- | --- |
| Erntefest, 20 Mark, +5 % für 72 Stunden | 3 von 36 | 3 | 1 Haushalt | +142 Haushaltstage, +468 Mark |
| Stiftung, +10 % für 14 Tage | 3 von 36 | 4 | 1 Haushalt | +982 Haushaltstage, +3.908 Mark |

Über die Summe helfen beide Boni. An einzelnen Tagen verletzen sie die Grenze. Ein Lauf mit Erntefest endete insgesamt schlechter als ohne: ein Haushaltstag und 4 Mark weniger.

## Ursache

**Dieselbe wie beim Zwillingsbau: der Vorrat.** Der Bonus lässt Familien früher einziehen, sie essen früher mit, und der Getreidevorrat ist etwas kleiner. Am Rand der Zwei-Jahres-Vorschau wird deshalb die nächste Familie einen Tag später zugelassen.

**Nachgewiesen für alle sieben Tage** durch Tausch ([Werte](validierung/wachstumsboni-ursache.csv)): Am Morgen hatten beide Dörfer gleich viele Haushalte. Das Dorf mit Bonus lässt mit dem Vorrat des anderen eine Familie mehr zu; das Dorf ohne Bonus lässt mit dem kleineren Vorrat eine weniger zu. Es liegt nur am Vorrat, nicht am Dorfplan. Beim Erntefest fehlten 1 bis 3 Garben Getreide, bei der Stiftung 5 bis 23.

- Alle sieben Tage liegen in Dörfern mit Gründung am 20. September.
- Sechs der sieben liegen in Paaren mit 26 Feldern Abstand, einer bei 40. Neue Dörfer brauchen mindestens 40.

## Wen es sonst betrifft

- **Jeder gekaufte Wachstumsbonus kann es auslösen,** denn die Ursache hängt nicht am einzelnen Bonus. Dazu gehören die übrigen bezahlten Begegnungen und die 5 % schon fertiger Zwillingsbauten. Gemessen sind sie nicht.
- **Heute ist keine öffentliche Karte betroffen.** Ohne Nahrungskopplung gibt es diese Vorschau nicht. `lab` wird ab 05.01.2027 gekoppelt.

## Handlungsbedarf

**Vor der öffentlichen Kopplung braucht es eine Entscheidung.** Mit ihr würden diese Boni auf allen Karten zugleich die Tagesgrenze gefährden. Das betrifft auch den geplanten Termin 09.01.2027 (PR #290).

| Weg | Folge |
| --- | --- |
| Kopplung erst nach einer Lösung für die Boni | die Grenze gilt von Anfang an; der 09.01. ist kaum zu halten |
| Bezahlte Boni bekommen auf gekoppelten Karten eine andere Wirkung | dauerhafte Lösung wie beim Zwillingsbau; neue Produktregel je Bonus, eigene Messung |
| Bezahlte Boni auf gekoppelten Karten vorerst nicht anbieten | schnell und eindeutig; laufende und schon bezahlte Boni müssen auslaufen oder brauchen eine eigene Antwort |

Nichts zu tun hieße, die Grenze ab der Aktivierung zu verletzen. Das hat Stephan ausgeschlossen.

**Vor einer Entscheidung noch zu messen:** die übrigen bezahlten Boni und Dörfer, die bei der Umstellung schon bestehen. Bisher gibt es nur Neugründungen im Modell.
