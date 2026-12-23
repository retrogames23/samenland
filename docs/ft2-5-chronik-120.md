# FT2-5 – Chronik über 120 Tage, gemessen

Stand 23.12.2026, `main` `a5de1ee`. Auftrag Stephan, 23.12.2026: das größte Chronikfenster (`CHRON_MAX`) belastbar messen, eine
Hochrechnung gilt nicht als Nachweis. **Nichts aktiviert, `FT2_5_SINCE = null`.**

## Ergebnis

Bei einem 120 Tage alten Dorf und 120 Tagen Abwesenheit kostet FT2-5 am Rechner **im Median 4,0 Sekunden zusätzlich, höchstens 4,7**.
Schon ohne FT2-5 braucht derselbe Aufruf im Median 16,6 Sekunden, fast alles davon für die Steuersumme (`taxBetween`). In dieser Zeit
steht die Seite im Spiel still.

## Warum eine künstliche Karte

Echte Daten reichen nicht: Am 21.12.2026 war das älteste Dorf der Karte `europe` 75 Tage alt, die meisten rund 41. Das älteste wird
Anfang Februar 2027 120 Tage alt, die große Masse um den 10. März.

`scripts/chronik-120/welt.ts` würfelt deshalb eine Karte mit festem Startwert, also immer dieselbe. Darin sind keine Spielerdaten. Aus der
echten Karte stammen nur Summenwerte: Altersverteilung, Häufigkeit von Käufen, Segen und Begegnungen je Lebensalter, Streuung zwischen
tätigen und stillen Dörfern. Lage und Straßen folgen den Regeln des Spiels (`canPlant`, `roadCandidates`). Gerechnet wird mit den
unveränderten Spielfunktionen über volle 120 Tage.

### Vergleich mit der echten Karte, Stand 21.12.2026

| Größe | echt | künstlich |
|---|---|---|
| Dörfer / Käufe / Segen | 89 / 1.110 / 1.267 | 89 / 1.093 / 1.143 |
| Begegnungen / Straßenbeschlüsse / Straßen | 1.540 / 210 / 161 | 1.538 / 208 / 173 |
| Einwohner je Dorf, Median / höchster | 215 / 386 | 243 / 363 |
| erster Aufruf, alte Regel | 2,78 / 4,21 s | 2,23 / 4,00 s |
| Mehrzeit durch FT2-5 | 0,43 / 0,71 s | 0,25 / 0,41 s |

Die Größen passen. In den Zeiten liegt die künstliche Karte **unter** der echten, bei der Mehrzeit um gut 40 %. Der 120-Tage-Wert ist
deshalb eher zu niedrig als zu hoch.

## Gemessene Zeiten

Zwei Kerne, Node 22, die fünf Dörfer mit den meisten Käufen, je Messung ein frischer Prozess, wechselnde Reihenfolge. Neue Regel für das
ganze Fenster, also der ungünstigste Fall. Median / höchster Wert in Sekunden.

| Fall (Dörfer 120 bis 133 Tage alt) | Runden | alt | neu | Mehrzeit durch FT2-5 | Wiederholung, neu |
|---|---|---|---|---|---|
| 7 Tage weg | 1 | 2,62 / 3,13 | 3,32 / 3,71 | 0,48 / 0,94 | 0,27 |
| 30 Tage weg | 1 | 6,30 / 6,77 | 8,14 / 9,78 | 2,29 / 2,90 | 0,69 |
| **120 Tage weg** | 3 | 16,56 / 24,08 | 20,75 / 28,37 | **4,04 / 4,72** | 1,31 |
| 120 Tage weg, doppelt so viele Ereignisse | 1 | 20,60 / 23,72 | 27,00 / 32,68 | 4,38 / 7,32 | 1,45 |

Die Mehrzeit vergleicht nur den Ereignisteil, je Dorf der Median der Runden. Fälle mit einer Runde zeigen nur die Größenordnung. Die frühere Hochrechnung (1,8 s, heutige Dörfer
weitergestellt, ohne neue Käufe) war zu niedrig.

**Ohne sichtbaren Gewinn bei diesen Dörfern:** Alle fünf haben eine Gesellenherberge. Alte und neue Regel liefern in allen vier Fällen dieselbe
Zahl Gesellen; die Zeit geht allein in die Rangabfragen.

## Grenzen

- Kein Telefon, siehe `docs/ft2-5-telefonmessung.md`.
- Das Verhalten nach dem 40. Lebenstag ist angenommen: Es läuft mit der dort gemessenen Häufigkeit weiter.
- Nicht enthalten: Bauplätze der Gemeindebauten (nur ihre Zahlungen), Geschenke, Städtebünde.
- Nachmessung mit echten Daten ab Februar 2027: derselbe Befehl mit `--welt` und einem neuen Export; `heute` steht dabei fest auf
  dem 21.12.2026 und muss auf den Exporttag gesetzt werden.

## Wiederholen

```
node scripts/chronik-120/messen.mjs --fall 120            # rund 12 Minuten
node scripts/chronik-120/messen.mjs --fall heute|woche|monat|dicht
npx vitest run -c vitest.sim.config.ts src/game/simulation/chronik-120.test.ts
```

Der Test prüft, dass die Karte immer dieselbe ist, zu den echten Summen passt, das Fenster 120 Tage lang ist und die neue Regel keinen
Gesellen wegnimmt und sonst nichts ändert. Er gehört zur Testebene 3 und läuft nicht in der CI.
