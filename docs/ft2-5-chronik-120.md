# FT2-5 – Chronik über 120 Tage, gemessen

Stand 23.12.2026. Auftrag Stephan, 23.12.2026: das größte Chronikfenster (`CHRON_MAX`) belastbar messen, eine Hochrechnung gilt nicht
als Nachweis. Am selben Tag wurde die Chronik beschleunigt (PR #221 und #222), beide Stände sind hier getrennt festgehalten. **Nichts
aktiviert, `FT2_5_SINCE = null`.**

## Ergebnis

120 Tage alte Dörfer, 120 Tage Abwesenheit, am Rechner, Median / höchster Wert in Sekunden aus der gemeinsamen Vergleichsmessung:

| | vorher, `a5de1ee` | nachher, `773ca47` |
|---|---|---|
| erster Aufruf ohne FT2-5 | 15,06 / 26,23 | 2,78 / 3,74 |
| erster Aufruf mit FT2-5 | 18,73 / 27,64 | 2,76 / 3,71 |
| **Mehrzeit durch FT2-5** | **3,44 / 4,14** | **0,06 / 0,12** |

Am Rechner spricht die Rechenzeit damit nicht mehr gegen FT2-5. **Telefonwerte fehlen weiter.**

## Warum eine künstliche Karte

Echte Daten reichen nicht: Am 21.12.2026 war das älteste Dorf der Karte `europe` 75 Tage alt, die meisten rund 41. Das älteste wird
Anfang Februar 2027 120 Tage alt, die große Masse um den 10. März.

`scripts/chronik-120/welt.ts` würfelt deshalb eine Karte mit festem Startwert, also immer dieselbe. Darin sind keine Spielerdaten. Aus der
echten Karte stammen nur Summenwerte: Altersverteilung, Häufigkeit von Käufen, Segen und Begegnungen je Lebensalter, Streuung zwischen
tätigen und stillen Dörfern. Lage und Straßen folgen den Regeln des Spiels (`canPlant`, `roadCandidates`). Gerechnet wird mit den
unveränderten Spielfunktionen über volle 120 Tage.

### Vergleich mit der echten Karte, Stand 21.12.2026

Zeiten aus Messung 1, also mit `a5de1ee`.

| Größe | echt | künstlich |
|---|---|---|
| Dörfer / Käufe / Segen | 89 / 1.110 / 1.267 | 89 / 1.093 / 1.143 |
| Begegnungen / Straßenbeschlüsse / Straßen | 1.540 / 210 / 161 | 1.538 / 208 / 173 |
| Einwohner je Dorf, Median / höchster | 215 / 386 | 243 / 363 |
| erster Aufruf, alte Regel | 2,78 / 4,21 s | 2,23 / 4,00 s |
| Mehrzeit durch FT2-5 | 0,43 / 0,71 s | 0,25 / 0,41 s |

Die Größen passen. In den Zeiten liegt die künstliche Karte **unter** der echten, bei der Mehrzeit um gut 40 %. Der 120-Tage-Wert ist
deshalb eher zu niedrig als zu hoch.

## Messung 1: vor der Beschleunigung (`a5de1ee`)

Erste Messung vom Nachmittag. Sie bleibt als Beleg des alten Stands stehen und beschreibt nicht mehr den heutigen Code.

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

## Messung 2: Vergleich vorher und nachher

### Messbedingungen

- Vorher: `a5de1ee`. Nachher: `main` `773ca47` (mit PR #221 `2bfdf29` und PR #222 `773ca47`). Je ein eigener, unveränderter Arbeitsbaum.
- 23.12.2026, 23:13 bis 23:59 Uhr, dieselbe Maschine mit zwei Kernen, Node 22, sonst keine Last. Runde für Runde abwechselnd vorher und
  nachher, damit Schwankungen der Maschine beide treffen.
- Gleiches Messwerkzeug, gleiche Karte, gleiche fünf Dörfer (die mit den meisten Käufen), gleiches Fenster. Je Messung ein frischer Prozess.
- Drei Runden, also 15 Messungen je Regel und Stand. `dicht` und die echte Karte zwei Runden, also 10.
- „Mit FT2-5“ heißt: neue Regel für das ganze Fenster, der ungünstigste Fall. Nur im Messwerkzeug gesetzt.

### Werte

Median / höchster Wert in Sekunden.

**Vorher, `a5de1ee`**

| Fall | erster Aufruf ohne FT2-5 | mit FT2-5 | Mehrzeit durch FT2-5 | Steuersumme | Wiederholung |
|---|---|---|---|---|---|
| echte Karte vom 21.12., bis 60 Tage | 2,66 / 4,35 | 3,10 / 4,58 | 0,45 / 0,76 | 1,93 / 3,48 | 0,47 |
| künstliche Karte vom 21.12., bis 60 Tage | 2,19 / 3,10 | 2,30 / 3,75 | 0,17 / 0,55 | 1,52 / 2,31 | 0,42 |
| 120 Tage alt, 7 Tage weg | 3,09 / 3,62 | 3,61 / 4,58 | 0,59 / 1,15 | 1,02 / 1,39 | 0,35 |
| 120 Tage alt, 30 Tage weg | 6,25 / 8,65 | 8,36 / 10,54 | 2,25 / 3,09 | 4,05 / 5,95 | 0,57 |
| **120 Tage alt, 120 Tage weg** | 15,06 / 26,23 | 18,73 / 27,64 | 3,44 / 4,14 | 13,24 / 22,94 | 1,01 |
| dasselbe, doppelt so viele Ereignisse | 19,98 / 25,62 | 23,87 / 29,41 | 3,85 / 5,92 | 17,87 / 22,81 | 1,30 |

**Nachher, `773ca47`**

| Fall | erster Aufruf ohne FT2-5 | mit FT2-5 | Mehrzeit durch FT2-5 | Steuersumme | Wiederholung |
|---|---|---|---|---|---|
| echte Karte vom 21.12., bis 60 Tage | 0,84 / 0,96 | 0,91 / 1,08 | 0,05 / 0,09 | 0,34 / 0,45 | 0,12 |
| künstliche Karte vom 21.12., bis 60 Tage | 0,88 / 1,16 | 0,91 / 1,15 | 0,01 / 0,08 | 0,37 / 0,54 | 0,12 |
| 120 Tage alt, 7 Tage weg | 1,46 / 1,96 | 1,52 / 1,69 | 0,06 / 0,13 | 0,20 / 0,29 | 0,30 |
| 120 Tage alt, 30 Tage weg | 2,35 / 2,98 | 2,31 / 3,22 | 0,04 / 0,15 | 0,89 / 1,29 | 0,41 |
| **120 Tage alt, 120 Tage weg** | 2,78 / 3,74 | 2,76 / 3,71 | 0,06 / 0,12 | 1,61 / 2,32 | 0,48 |
| dasselbe, doppelt so viele Ereignisse | 3,08 / 3,91 | 2,99 / 3,65 | 0,04 / 0,10 | 1,77 / 2,17 | 0,58 |

Mehrzeit: nur der Ereignisteil, je Dorf der Median der Runden, davon Median und höchster Wert über die fünf Dörfer. Steuersumme und
Wiederholung: Läufe ohne FT2-5, Wiederholung nur der Median.

### Aussagekraft

- **Belegt:** Der alte Code ist im selben Lauf deutlich langsamer, in jedem Fall und bei jeder Regel. Beide Stände liefern in allen
  Messungen dieselbe Zahl Gesellen; der vollständige Abgleich der Ergebnisse steht in `docs/ft2-5-rangabfragen.md` und
  `docs/chronik-steuersumme.md`.
- **Nicht zu genau lesen:** Zwischen Läufen schwanken die Werte um 10 bis 30 %. Die Mehrzeit nachher liegt in dieser Schwankung, sie ist
  also klein, aber nicht auf Hundertstel bestimmt. Abweichungen zwischen Messung 1, den Werten in den PRs #221 und #222 und dieser
  Messung haben denselben Grund. Vergleichen lassen sich nur Werte aus demselben Lauf.
- **Echt und künstlich:** Echte Daten gibt es nur bis 60 Tage. Dort bestätigt die echte Karte den Gewinn (2,66 auf 0,84 s). Für 120
  Tage gilt die künstliche Karte.
- **Auswahl:** Die fünf Dörfer haben alle eine Gesellenherberge, bei ihnen entfällt jede Zählung. Dörfer, die den gefragten Rang erreichen
  könnten, zählen weiter: Über alle 89 Dörfer sank die Zeit für die Gesellen von 164 auf 16 s, im Mittel also auf knapp 0,2 s je Dorf.
- **Kein Telefon.** Ein Umrechnungsfaktor ist nicht belegt.

**Was bleibt:** die Wiederholung bei offener Chronik (im Spiel alle 5 s) mit rund 0,5 s bei 120 Tagen, vor allem die
Wachstumsberechnung der Dörfer. Ob das auf einem Telefon stört, zeigt die Messung dort.

## Grenzen

- Kein Telefon, siehe `docs/ft2-5-telefonmessung.md`.
- Das Verhalten nach dem 40. Lebenstag ist angenommen: Es läuft mit der dort gemessenen Häufigkeit weiter.
- Nicht enthalten: Bauplätze der Gemeindebauten (nur ihre Zahlungen), Geschenke, Städtebünde.
- Nachmessung mit echten Daten ab Februar 2027: derselbe Befehl mit `--welt` und einem neuen Export; `heute` steht dabei fest auf
  dem 21.12.2026 und muss auf den Exporttag gesetzt werden.

## Wiederholen

```
node scripts/chronik-120/messen.mjs --fall 120            # rund 3 Minuten, mit a5de1ee rund 12
node scripts/chronik-120/messen.mjs --fall heute|woche|monat|dicht
npx vitest run -c vitest.sim.config.ts src/game/simulation/chronik-120.test.ts
```

Für den alten Stand das Werkzeug in einen zweiten Arbeitsbaum legen, wie in `docs/chronik-steuersumme.md` beschrieben.

Der Test prüft, dass die Karte immer dieselbe ist, zu den echten Summen passt, das Fenster 120 Tage lang ist und die neue Regel keinen
Gesellen wegnimmt und sonst nichts ändert. Er gehört zur Testebene 3 und läuft nicht in der CI.
