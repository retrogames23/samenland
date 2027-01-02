# Dom, Universität, Börse und Klostergarten ab Kleinstadt

Stand 02.01.2027. Beschluss B von Stephan vom 02.01.2027 ([Beschlussregister](wirtschaft-beschlussregister.md)). **Gebaut und abgeschaltet.** Kein Stichtag, keine Migration ausgeführt, nicht veröffentlicht, nicht aktiv.

## Regel ab dem gemeinsamen Zeitpunkt der Nahrungskopplung

| | Bisher | Neu |
| --- | --- | --- |
| Dom, Universität, Börse, Klostergarten: Rang für die erste Stufe | Handelsstadt | **Kleinstadt** |
| Oper | Hansestadt | unverändert |
| alle anderen Monumente | Kleinstadt | unverändert |

Geändert wird nur dieser Rang. Preise, Baumaterial, Raten, Reihenfolge der Stufen und Wirkungen bleiben. Wie bisher (P2-B07) wird der Rang nur bei der ersten Zahlung geprüft; ein begonnener Bau geht auch nach einem Rangverlust weiter.

**Warum:** In der Kleinstadt fehlte zwischen Tag 50 und 120 ein Ziel für das Geld, deshalb verfiel es an der vollen Truhe ([Messung](versuch-geldverfall.md)).

## Wo die Regel steht

- `src/game/grossbau-ab.ts`: die vier Bauten, der Rang und der Zeitpunkt. Er ist derselbe Schalter wie bei Handelsabgabe und Stiftung.
- `monumentRank` und `needRankOf` in `economy.ts` fragen sie. Kaufprüfung, Bauliste, Sperrhinweis und Ausblick im Spiel nutzen diese Stelle, ebenso die Simulation.
- Datenbank: [`vorlage.sql`](sql/grossbauten-kleinstadt/vorlage.sql) außerhalb des Journals, dazu [lesende Prüfung](sql/grossbauten-kleinstadt/zustand.sql) und [Rücknahme](sql/grossbauten-kleinstadt/ruecknahme.sql). Sie legt zwei Funktionen an, keine davon für Spieler ausführbar, und ersetzt in `purchase_guard` und `monument_deposit_price` genau eine Zeile. Weicht eine der beiden vom geprüften Stand ab, bricht sie ohne Änderung ab. Vorlage und Prüfung vergleichen auch den Inhalt der beiden neuen Funktionen. Auch eingespielt ändert sie nichts, denn `grossbau_since` ist auf jeder Karte leer. Die Rücknahme geht nur, solange dieser Schalter nie gesetzt war.

**Reihenfolge bei einer Freigabe:** Vorlage einspielen, prüfen, Stichtag in Datenbank und Code setzen (UTC-Tagesbeginn, derselbe Augenblick), vorher veröffentlichen. Die Rücknahme geht nur vor dem Stichtag.

## Nachweise

- `src/game/grossbau.test.ts`: abgeschaltet gilt jeder Rang wie bisher; ab dem Zeitpunkt ändern sich genau die vier, auf die Millisekunde; der Ausblick nennt jedes Monument weiter genau einmal.
- `src/lib/grossbauten-kleinstadt.pg.test.ts` gegen das volle Schema: jedes Monument mit Rang 2 bis 5, als erste Rate und als ganzer Kauf, Code und Datenbank gleich; die Rücknahme stellt den Stand davor genau her.
