# FT2-5 – Chronik auf dem Telefon messen

Stand 23.12.2026. **Noch keine Telefonwerte.** In der Arbeitsumgebung gibt es kein Telefon. Alle Zahlen hier stammen von einem
Rechner und sind keine Telefonmessung.

## Warum eine Messseite

Im Spiel gilt ohne Stichtag nur die alte Regel, die neue ist dort nicht messbar. Die Messseite (außerhalb des Repositorys, privat bei
Stephan, Fassung 2 vom 23.12.2026) rechnet deshalb die unveränderten Funktionen aus `main` `a5de1ee` mit alter und neuer Regel, je
Messung in einem frischen Worker. Der Rechenweg der Chronik ist seit `fd19ab8` unverändert. Daten: Karte `europe` vom 21.12.2026,
89 Dörfer, ohne Namen, mit neuen IDs, dazu die künstliche Karte aus `docs/ft2-5-chronik-120.md`. Sie ändert nichts am Spiel und
sendet nichts.

**Grenzen:** Karte, Grafik und Netz laufen nicht mit. Im Spiel steht die Seite während der Rechnung still, hier nicht. Der Schalter
der neuen Regel ist nur in der Messseite gesetzt.

## Ablauf

1. Möglichst ein schwächeres oder älteres Telefon, geladen, Stromsparmodus aus, andere Apps geschlossen.
2. Messseite öffnen, Gerät eintragen, „Messung starten“. Bildschirm anlassen, Seite nicht verlassen.
3. „Ergebnis kopieren“ und weitergeben. Meldet die Seite „verdeckt“, wiederholen.
4. Nach einigen Minuten Pause ein zweites Mal messen (Wärme, Hintergrundlast).

Dauer am Rechner 3,5 Minuten, auf einem schwachen Telefon geschätzt 10 bis 25. Nach einem Abbruch lassen sich die Werte bis dahin
kopieren.

## Messpunkte

| Nr. | Fall | Fenster | Dörfer × Regel × Wiederholung |
|---|---|---|---|
| M1 | erster Aufruf nach langer Abwesenheit, heutige Karte | 60 Tage, bei jüngeren Dörfern ab Gründung | 3 × 2 × 2 |
| M2 | Wiederholung direkt danach (im Spiel alle 5 s) | wie M1, M3 und M4 | bei jeder Messung |
| M3 | größtes Fenster (`CHRON_MAX`), künstliche Karte, Dörfer ab 120 Tagen | 120 Tage | 2 × 2 × 1 |
| M4 | dieselben Dörfer nach einer Woche Abwesenheit | 7 Tage | 2 × 2 × 1 |

Je Messung werden Ereignisse (hier steckt FT2-5) und Steuersumme getrennt ausgewiesen. Fassung 1 hatte für M3 heutige Dörfer
85 Tage weitergestellt, ohne neue Käufe. Dieser Wert war zu niedrig und gilt nicht mehr.

## Protokoll

| Feld | Wert |
|---|---|
| Datum, Gerät, Baujahr | |
| Betriebssystem, Browser (nennt die Seite) | |
| Dorfalter und Fenster je Zeile (nennt die Seite) | |
| M1 alt / neu, Median | |
| Mehrzeit FT2-5, Median und höchster Wert | |
| M2, Median | |
| M3 alt / neu | |
| M4 alt / neu | |
| Seite verdeckt? | |

Eine Grenze, ab der die Mehrzeit zu hoch ist, ist nicht festgelegt. Das entscheidet Stephan an den Werten.

## Probelauf am Rechner (kein Telefon)

Zwei Kerne, Chromium 158 ohne Oberfläche, 23.12.2026, Fassung 2, ein Durchgang, Median in Sekunden:

| Fall | alt | neu | Mehrzeit im Ereignisteil | Wiederholung |
|---|---|---|---|---|
| M1, heutige Karte, bis 60 Tage | 3,65 | 4,31 | 0,51 | 0,18 |
| M4, 120 Tage alt, 7 Tage weg | 2,42 | 3,04 | 0,42 | 0,29 |
| M3, 120 Tage alt, 120 Tage weg | 24,79 | 26,02 | 2,63 | 0,70 |

**Befund, unabhängig von FT2-5:** Den größten Teil des ersten Aufrufs braucht die Steuersumme (`taxBetween` in `chronicle()`), in M1
rund 80 bis 85 %. Das gilt heute schon mit der alten Regel. Auf einem Telefon ist mit deutlich längeren Zeiten zu rechnen. Das ist
eine eigene Aufgabe und nicht Teil von FT2-5.
