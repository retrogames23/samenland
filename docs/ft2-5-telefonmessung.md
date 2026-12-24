# FT2-5 – Chronik auf dem Telefon messen

Stand 23.12.2026. **Noch keine Telefonwerte.** In der Arbeitsumgebung gibt es kein Telefon. Alle Zahlen hier stammen von einem
Rechner und sind keine Telefonmessung.

## Warum eine Messseite

Im Spiel gilt ohne Stichtag nur die alte Regel, die neue ist dort nicht messbar. Die Messseite (außerhalb des Repositorys, privat bei
Stephan, Fassung 3 vom 23.12.2026) rechnet deshalb die unveränderten Funktionen aus `main` `773ca47` mit alter und neuer Regel, je
Messung in einem frischen Worker. Die Seite prüft vor dem Start die Prüfsumme des Rechenkerns, nennt den Commit und schreibt beides ins
Ergebnis. Daten: Karte `europe` vom 21.12.2026,
89 Dörfer, ohne Namen, mit neuen IDs, dazu die künstliche Karte aus `docs/ft2-5-chronik-120.md`. Sie ändert nichts am Spiel und
sendet nichts.

**Grenzen:** Karte, Grafik und Netz laufen nicht mit. Im Spiel steht die Seite während der Rechnung still, hier nicht. Der Schalter
der neuen Regel ist nur in der Messseite gesetzt.

## Ablauf

1. Möglichst ein schwächeres oder älteres Telefon, geladen, Stromsparmodus aus, andere Apps geschlossen.
2. Messseite öffnen, Gerät eintragen, „Messung starten“. Bildschirm anlassen, Seite nicht verlassen.
3. „Ergebnis kopieren“ und weitergeben. Meldet die Seite „verdeckt“, wiederholen.
4. Nach einigen Minuten Pause ein zweites Mal messen (Wärme, Hintergrundlast).

Dauer am Rechner knapp 2 Minuten, auf einem schwachen Telefon geschätzt bis 10. Nach einem Abbruch lassen sich die Werte bis dahin
kopieren.

## Messpunkte

| Nr. | Fall | Fenster | Dörfer × Regel × Wiederholung |
|---|---|---|---|
| M1 | erster Aufruf nach langer Abwesenheit, heutige Karte | 60 Tage, bei jüngeren Dörfern ab Gründung | 3 × 2 × 2 |
| M2 | Wiederholung direkt danach (im Spiel alle 5 s) | wie M1, M3 und M4 | bei jeder Messung |
| M3 | größtes Fenster (`CHRON_MAX`), künstliche Karte, Dörfer ab 120 Tagen | 120 Tage | 2 × 2 × 2 |
| M4 | dieselben Dörfer nach einer Woche Abwesenheit | 7 Tage | 2 × 2 × 2 |

Je Messung werden Ereignisse (hier steckt FT2-5) und Steuersumme getrennt ausgewiesen. Fassung 1 hatte für M3 heutige Dörfer
85 Tage weitergestellt, ohne neue Käufe. Dieser Wert war zu niedrig und gilt nicht mehr.

## Protokoll

| Feld | Wert |
|---|---|
| Datum, Gerät, Baujahr | |
| Rechenkern (nennt die Seite), muss `773ca47` sein | |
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

Zwei Kerne, Chromium 158 ohne Oberfläche, 23.12.2026, je ein Durchgang, Median in Sekunden.

Fassung 2, Rechenkern `a5de1ee` (vor der Beschleunigung, M3 und M4 mit einer Wiederholung):

| Fall | alt | neu | Mehrzeit im Ereignisteil | Wiederholung |
|---|---|---|---|---|
| M1, heutige Karte, bis 60 Tage | 3,65 | 4,31 | 0,51 | 0,18 |
| M4, 120 Tage alt, 7 Tage weg | 2,42 | 3,04 | 0,42 | 0,29 |
| M3, 120 Tage alt, 120 Tage weg | 24,79 | 26,02 | 2,63 | 0,70 |

Fassung 3, Rechenkern `773ca47`:

| Fall | alt | neu | Mehrzeit im Ereignisteil | Wiederholung |
|---|---|---|---|---|
| M1, heutige Karte, bis 60 Tage | 0,86 | 0,82 | 0,02 | 0,13 |
| M4, 120 Tage alt, 7 Tage weg | 1,14 | 1,08 | −0,02 | 0,23 |
| M3, 120 Tage alt, 120 Tage weg | 2,51 | 2,50 | 0,00 | 0,40 |

Die beiden Durchgänge liefen zu verschiedenen Zeiten. Der belastbare Vergleich steht in `docs/ft2-5-chronik-120.md`, Messung 2.

**Befund, unabhängig von FT2-5:** Mit `a5de1ee` brauchte die Steuersumme (`taxBetween` in `chronicle()`) in M1 rund 80 bis 85 % des
ersten Aufrufs. Das ist mit PR #222 behoben (`docs/chronik-steuersumme.md`).
