# Stiftung mit dauerhafter Abgabe

Stand 01.01.2027. Entscheidung Stephan („Umsetzung der neun Entscheidungen“, Nr. 2 und 3). **Gebaut und abgeschaltet.** Kein Stichtag, keine Migration ausgeführt, nicht veröffentlicht, nicht aktiv.

## Regel ab dem gemeinsamen Zeitpunkt der Nahrungskopplung

| | Regel |
| --- | --- |
| Wirkung je abgeschlossener Stiftung | **0,02 Mark je Bewohner und Spieltag, dauerhaft** |
| Preis | vier zuletzt gebuchte Tagessteuern, fest ab dem Öffnen, dazu 30 Holz und 20 Stein wie bisher |
| **Grenze** | **höchstens fünf wirksame Stiftungen je Dorf, Spital und Waage zusammen** (0,10 Mark) |
| Stiftungszeit | wie bisher: 14 Tage, am Spital 15 % weniger Krankheit, an der Waage 15 % günstigerer Kontor |
| Wachstum | keines mehr |

**Die Grenze:** Gezählt werden Stiftungen, die ab dem Zeitpunkt abgeschlossen wurden, und offene. Sind es zusammen fünf, lässt sich keine weitere öffnen. So bezahlt niemand eine Stiftung, die nichts mehr bringt. Meine Vorlage hatte fünf je Bau vorgeschlagen; es gilt fünf **je Dorf**.

**Formel der Abgabe** (`handelsabgabe.ts`, eine einzige Summe, einmal abgerundet):

`abgerundet((15 Handelssatzung + Handelsbauten + 2 × min(5, Stiftungen)) × Bewohner ÷ 100)`

Höchstens sind es 0,39 Mark je Bewohner: 0,15 Satzung, 0,14 Handelsbauten, 0,10 Stiftungen.

**Wohlstand:** Die Stiftung gibt keinen. Keine Wohlstandsgrenze ändert sich.

## Übergang

| Stand der Stiftung am Zeitpunkt | Was geschieht |
| --- | --- |
| abgeschlossen, Stiftungszeit abgelaufen | Ihr Wachstum bleibt für immer. Keine Abgabe. |
| abgeschlossen, Stiftungszeit läuft oder ist noch im Vorrat | Das bisherige Wachstum bleibt, **der ganze Rest wird sofort gutgeschrieben**. Die 15 % laufen bis zu ihrem Ende weiter. Keine Abgabe. |
| geöffnet zu sieben Tagessteuern, noch nicht abgeschlossen | Neuer Preis = alter Preis × 4 ÷ 7, abgerundet. Eingezahltes zählt weiter. **Was darüber liegt, kommt als Mark zurück.** Nach dem Abschluss wirkt die Abgabe. |
| geöffnet zu vier Tagessteuern (vor dem 09.01.2027) | Preis bleibt. Nach dem Abschluss wirkt die Abgabe. |

Stiftungen von vor dem Zeitpunkt zählen nicht zu den fünf, außer sie waren noch offen.

**Die Rückzahlung** bucht die Datenbank beim ersten Buchen des Dorfs nach dem Zeitpunkt, auch wenn niemand die Karte öffnet, und spätestens beim nächsten Schritt an einer Stiftung. Sie geschieht je Stiftung genau einmal. Sie kommt **vollständig an, auch wenn die Truhe voll ist**. Im Kassenbuch steht sie als Zugang „Stiftung“.

**Beispiel:** Preis 3.500, eingezahlt 2.600. Neuer Preis 2.000, die Stufe ist damit voll bezahlt, 600 Mark kommen zurück.

## Datenbank

[`vorlage.sql`](sql/stiftung-abgabe/vorlage.sql) steht außerhalb des Journals, dazu [lesende Prüfung](sql/stiftung-abgabe/zustand.sql) und [Rücknahme](sql/stiftung-abgabe/ruecknahme.sql). Auch eingespielt ändert sie nichts, denn `stift_abgabe_since` ist auf jeder Karte leer.

- Neue Spalte `stift_stages.price_alt`: der Preis vor der Umstellung, sonst leer.
- Vier neue Funktionen, keine davon für Spieler ausführbar.
- Sieben bestehende Funktionen werden an benannten Stellen ergänzt. Weicht eine vom geprüften Stand ab, bricht die Vorlage ohne Änderung ab.
- Die Rückzahlung ist eine negative Einzahlung (`stift:<bau>:<n>:r<m>`). Keine gebuchte Zeile wird geändert.
- `village_balance_walk` berechnet den Kassenstand. Die Ergänzung betrifft nur negative Stiftungszeilen, und die gibt es heute nicht.

**Reihenfolge bei einer Freigabe:** Vorlage einspielen, prüfen, Stichtag in Datenbank und Code setzen (UTC-Tagesbeginn, derselbe Augenblick), vorher veröffentlichen. Die Rücknahme geht nur vor dem Stichtag.

## Nachweise

- `src/game/stiftung-abgabe.test.ts`: abgeschaltet = heutige Regel; 0 bis 8 Stiftungen; eine Summe, eine Rundung; 14 Altersstände am Zeitpunkt; Wachstumsstunden fallen in keiner Stunde; kein Wohlstand, kein Haushalt durch die neue Wirkung.
- `src/lib/stiftung-abgabe.pg.test.ts` gegen das volle Schema: neun Zahlungsstände mit voller und leerer Truhe; Wiederholung bucht nichts; beide Bauten zugleich; ältere, neue und abgeschlossene bleiben; Spieler können keine Rückzahlung auslösen; sieben Stände der Grenze, Code und Datenbank gleich; Rücknahme stellt den Stand davor genau her.
- `StiftungCard.test.tsx`: Betrag, Preis, Stand und Sperre der Karte.

## Gemessen mit der Kopplung

Zwei Stiftungen, die am Zeitpunkt noch laufen und deren Rest gutgeschrieben wird, kosteten in sechs Dörfern über 150 bis 270 Tage an keinem Tag einen Haushalt ([Messung](ft4-e1-grunddorf.md)).

## Offen

- **Nach der fünften Stiftung enden die 15 %.** Ist die letzte Stiftungszeit abgelaufen, lassen sich weniger Krankheit und der günstigere Kontor nicht mehr verlängern, weil keine weitere Stiftung verkauft wird. Die Abgabe bleibt. Das folgt aus der Grenze je Dorf; soll die Verlängerung möglich bleiben, braucht es eine eigene Entscheidung.
- **Gegenwert:** Wie lange eine Stiftung braucht, bis sie sich bezahlt macht, steht in der [Vorlage](handelsbauten-stiftung-alternativen.md).
- **Der Stichtag** gehört zur Nahrungskopplung. Es gibt keinen.
