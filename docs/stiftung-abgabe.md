# Stiftung mit dauerhafter Abgabe

Stand 02.01.2027. Entscheidungen Stephan: „Umsetzung der neun Entscheidungen“ vom 01.01.2027 (Nr. 2 und 3) und Beschluss A vom 02.01.2027 (keine Obergrenze, keine Wartezeit, [Beschlussregister](wirtschaft-beschlussregister.md)). **Gebaut und abgeschaltet.** Kein Stichtag, keine Migration ausgeführt, nicht veröffentlicht, nicht aktiv.

## Regel ab dem gemeinsamen Zeitpunkt der Nahrungskopplung

| | Regel |
| --- | --- |
| Wirkung je abgeschlossener Stiftung | **0,02 Mark je Bewohner und Spieltag, dauerhaft** |
| Preis | vier zuletzt gebuchte Tagessteuern, fest ab dem Öffnen, dazu 30 Holz und 20 Stein wie bisher |
| **Anzahl** | **ohne Obergrenze.** Je Bau (Spital, Waage) ist immer nur eine Stiftung zugleich offen |
| **Wartezeit** | **keine.** Die nächste lässt sich gleich nach dem Abschluss öffnen, auch wenn noch Stiftungszeit läuft |
| Stiftungszeit | 14 Tage je Stiftung, **ohne Grenze hintereinander** (bisher höchstens 28 Tage im Voraus); am Spital 15 % weniger Krankheit, an der Waage 15 % günstigerer Kontor |
| Wachstum | keines mehr |

**Jede bringt etwas:** Die Abgabe zählt jede ab dem Zeitpunkt abgeschlossene Stiftung. Auch die zehnte oder fünfzigste bringt 0,02 Mark je Bewohner und verlängert die 15 %. Die 15 % selbst werden nicht stärker.

**Was weiter sperrt:** eine offene Stiftung am selben Bau, ein noch nicht voll bezahlter Gemeindebau (Baustellen-Vorrang) und ein Dorf ohne gebuchte Tagessteuer.

**Hinweis an den Spieler:** Auf der Karte steht, sobald die Regel gilt: „Eine Stiftung ist eine langfristige Investition: Was sie kostet, kommt erst nach und nach zurück. Halte Geld zurück, wenn du auf ein größeres Bauvorhaben sparst.“ Derselbe Satz steht im Handbuch, in allen acht Sprachen.

**Formel der Abgabe** (`handelsabgabe.ts`, eine einzige Summe, einmal abgerundet):

`abgerundet((15 Handelssatzung + Handelsbauten + 2 × Stiftungen) × Bewohner ÷ 100)`

Satzung und Handelsbauten bringen zusammen höchstens 0,29 Mark je Bewohner. Dazu kommen 0,02 Mark für jede Stiftung.

**Wohlstand:** Die Stiftung gibt keinen. Keine Wohlstandsgrenze ändert sich.

## Übergang

| Stand der Stiftung am Zeitpunkt | Was geschieht |
| --- | --- |
| abgeschlossen, Stiftungszeit abgelaufen | Ihr Wachstum bleibt für immer. Keine Abgabe. |
| abgeschlossen, Stiftungszeit läuft oder ist noch im Vorrat | Das bisherige Wachstum bleibt, **der ganze Rest wird sofort gutgeschrieben**. Die 15 % laufen bis zu ihrem Ende weiter. Keine Abgabe. |
| geöffnet zu sieben Tagessteuern, noch nicht abgeschlossen | Neuer Preis = alter Preis × 4 ÷ 7, abgerundet. Eingezahltes zählt weiter. **Was darüber liegt, kommt als Mark zurück.** Nach dem Abschluss wirkt die Abgabe. |
| geöffnet zu vier Tagessteuern (vor dem 09.01.2027) | Preis bleibt. Nach dem Abschluss wirkt die Abgabe. |

Stiftungen von vor dem Zeitpunkt bringen keine Abgabe, außer sie waren noch offen.

**Die Rückzahlung** bucht die Datenbank beim ersten Buchen des Dorfs nach dem Zeitpunkt, auch wenn niemand die Karte öffnet, und spätestens beim nächsten Schritt an einer Stiftung. Sie geschieht je Stiftung genau einmal. Sie kommt **vollständig an, auch wenn die Truhe voll ist**. Im Kassenbuch steht sie als Zugang „Stiftung“.

**Beispiel:** Preis 3.500, eingezahlt 2.600. Neuer Preis 2.000, die Stufe ist damit voll bezahlt, 600 Mark kommen zurück.

## Datenbank

[`vorlage.sql`](sql/stiftung-abgabe/vorlage.sql) steht außerhalb des Journals, dazu [lesende Prüfung](sql/stiftung-abgabe/zustand.sql) und [Rücknahme](sql/stiftung-abgabe/ruecknahme.sql). Auch eingespielt ändert sie nichts, denn `stift_abgabe_since` ist auf jeder Karte leer.

- Neue Spalte `stift_stages.price_alt`: der Preis vor der Umstellung, sonst leer.
- Vier neue Funktionen, keine davon für Spieler ausführbar.
- Acht bestehende Funktionen werden an benannten Stellen ergänzt. Weicht eine vom geprüften Stand ab, bricht die Vorlage ohne Änderung ab.
- Vorlage und Zustandsprüfung vergleichen den **Inhalt** der neuen Funktionen, nicht nur ihre Zahl. Falsche Inhalte, Rechte, eine zusätzliche Fassung oder eine falsche Spalte melden sie als `abweichend`.
- Die Umstellung läuft vor der Frage, ob der Tag schon gebucht ist. Eine um Mitternacht vorgehende Serveruhr verschiebt die Gutschrift deshalb nicht mehr. Scheitert eine Umstellung an einem fehlerhaften Bestand, läuft die Buchung von Holz und Stein trotzdem weiter; die Datenbank meldet es im Protokoll, und `zustand.sql` zählt solche Stufen (`offene_ohne_umstellung`).
- Die Tabellenregel `stift_stages_until` verliert ihre obere Grenze von 28 Tagen. Bis zum Stichtag hält `stift_close` sie weiter ein. Die Rücknahme setzt sie wieder ein.
- Pause, Vorratsgrenze und 28 Tage gelten in der Datenbank nur noch, solange der Stichtag nicht erreicht ist.
- Die Rückzahlung ist eine negative Einzahlung (`stift:<bau>:<n>:r<m>`). Keine gebuchte Zeile wird geändert.
- `village_balance_walk` berechnet den Kassenstand. Die Ergänzung betrifft nur negative Stiftungszeilen, und die gibt es heute nicht.

**Reihenfolge bei einer Freigabe:** Vorlage einspielen, prüfen, Stichtag in Datenbank und Code setzen (UTC-Tagesbeginn, derselbe Augenblick), vorher veröffentlichen. Die Rücknahme geht nur, solange der Schalter nie gesetzt war. Danach verweigert sie sich, auch wenn er wieder leer ist: Ob er erreicht war, lässt sich dann nicht mehr sehen.

## Nachweise

- `src/game/stiftung-abgabe.test.ts`: abgeschaltet = heutige Regel samt Pause, Vorratsgrenze und 28 Tagen; 0 bis 40 Stiftungen; 60 Abschlüsse im Stundenabstand ohne Sperre; eine Summe, eine Rundung; 14 Altersstände am Zeitpunkt; Wachstumsstunden fallen in keiner Stunde; kein Wohlstand, kein Haushalt durch die neue Wirkung.
- `src/lib/stiftung-abgabe.pg.test.ts` gegen das volle Schema: neun Zahlungsstände mit voller und leerer Truhe; Wiederholung bucht nichts; beide Bauten zugleich; ältere, neue und abgeschlossene bleiben; Spieler können keine Rückzahlung auslösen; neun Stiftungen direkt hintereinander, vom Spieler geöffnet, bezahlt und abgeschlossen, jedes Mal mit vollem Material und Preis, Sperren und Enddaten in Code und Datenbank gleich; vor dem Stichtag gelten die alten Sperren; Rücknahme stellt den Stand davor genau her.
- `StiftungCard.test.tsx`: Betrag, Preis, Stand und Hinweis der Karte.

## Gemessen mit der Kopplung

Zwei Stiftungen, die am Zeitpunkt noch laufen und deren Rest gutgeschrieben wird, kosteten in sechs Dörfern über 150 bis 270 Tage an keinem Tag einen Haushalt ([Messung](ft4-e1-grunddorf.md)).

## Offen

- **Stiftungen sind im späten Spiel fast die einzige Ausgabe.** Wer alles Geld sofort stiftet, kommt später zur Hansestadt als jemand, der für große Bauten spart; deshalb der Hinweis. Zahlen in der [Messung](versuch-geldverfall.md).
- **Gegenwert:** Wie lange eine Stiftung braucht, bis sie sich bezahlt macht, steht in der [Vorlage](handelsbauten-stiftung-alternativen.md).
- **Der Stichtag** gehört zur Nahrungskopplung. Es gibt keinen.
