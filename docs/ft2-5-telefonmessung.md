# FT2-5 – Chronik auf dem Telefon messen

Stand 23.12.2026. **Noch keine Telefonwerte.** In der Arbeitsumgebung gibt es kein Telefon. Alle Zahlen hier stammen von einem
Rechner und sind keine Telefonmessung.

## Warum eine Messseite

Im Spiel gilt ohne Stichtag nur die alte Regel, die neue ist dort nicht messbar. Die Messseite (außerhalb des Repositorys, privat bei
Stephan) rechnet deshalb die unveränderten Funktionen aus `main` `fd19ab8` mit alter und neuer Regel, je Messung in einem frischen
Worker. Daten: Karte `europe` vom 21.12.2026, 89 Dörfer, ohne Namen, mit neuen IDs. Sie ändert nichts am Spiel und sendet nichts.

**Grenzen:** Karte, Grafik und Netz laufen nicht mit. Im Spiel steht die Seite während der Rechnung still, hier nicht. Der Schalter
der neuen Regel ist nur in der Messseite gesetzt.

## Ablauf

1. Möglichst ein schwächeres oder älteres Telefon, geladen, Stromsparmodus aus, andere Apps geschlossen.
2. Messseite öffnen, Gerät eintragen, „Messung starten“. Bildschirm anlassen, Seite nicht verlassen.
3. „Ergebnis kopieren“ und weitergeben. Meldet die Seite „verdeckt“, wiederholen.
4. Nach einigen Minuten Pause ein zweites Mal messen (Wärme, Hintergrundlast).

## Messpunkte

| Nr. | Fall | Fenster | Dörfer × Regel × Wiederholung |
|---|---|---|---|
| M1 | erster Aufruf nach langer Abwesenheit | 60 Tage, bei jüngeren Dörfern ab Gründung | 3 × 2 × 3 |
| M2 | Wiederholung direkt danach (im Spiel alle 5 s) | wie M1 und M3 | bei jeder Messung |
| M3 | größtes Fenster (`CHRON_MAX`) | 120 Tage, **hochgerechnet** | 2 × 2 × 1 |

M3 stellt dieselben Dörfer 85 Tage weiter, ohne neue Käufe. Echte Dörfer in diesem Alter gibt es noch nicht; der Wert bleibt eine
Schätzung. Je Messung werden Ereignisse (hier steckt FT2-5) und Steuersumme getrennt ausgewiesen.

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
| Seite verdeckt? | |

Eine Grenze, ab der die Mehrzeit zu hoch ist, ist nicht festgelegt. Das entscheidet Stephan an den Werten.

## Probelauf am Rechner (kein Telefon)

Zwei Kerne, Chromium 158 ohne Oberfläche, 23.12.2026, ein Durchgang, Median in Sekunden:

| Fall | alt | neu | Mehrzeit im Ereignisteil | Wiederholung |
|---|---|---|---|---|
| M1, 41 bis 60 Tage | 3,33 | 3,70 | 0,37 | 0,16 |
| M3, 120 Tage hochgerechnet | 15,41 | 16,61 | 1,80 | 0,42 |

**Befund, unabhängig von FT2-5:** Den größten Teil des ersten Aufrufs braucht die Steuersumme (`taxBetween` in `chronicle()`), in M1
rund 80 bis 85 %. Das gilt heute schon mit der alten Regel. Auf einem Telefon ist mit deutlich längeren Zeiten zu rechnen. Das ist
eine eigene Aufgabe und nicht Teil von FT2-5.
