# Geldkreislauf mit den heute geltenden Regeln

**Fortgeschrieben am 27.12.2026** mit Nahrungskopplung und echten Daten: [Abnahmematrix](wirtschaftsumbau-abnahmematrix.md).

Stand 26.12.2026 · Offline-Simulation, keine Produktionsdaten · **keine Produktentscheidung, keine Regel geändert.** Ersetzt für den Zustand von heute die Zahlen aus [geldschwemme-d15.md](geldschwemme-d15.md).

**Gerechnet:** Gründung 26.12.2026, bis zur Hansestadt (höchstens 800 Tage), 5 Spielweisen × 3 Standorte und 6 Zusatzläufe, alle 21 in der [CSV](validierung/geldkreislauf-heute_2026-12-26.csv).
**Regeln:** Gemeindebauten, Stiftungen, Holz/Stein, Kontor, D15 mit Raten, FT1/AP3, kostenlose Ehrenämter (FT2-1), Marktverkauf Variante G, Ausbaustufen. „Verfall“ = Einnahmen, die an der vollen Truhe verloren gehen.

## 1. Ergebnis

| Spielweise | Verfall bis zur Hansestadt | davon als Dorf (Rang 2) | als Kleinstadt | als Handelsstadt | Anteil der Stiftungen an den Ausgaben |
| --- | --- | --- | --- | --- | --- |
| Regelmäßig | 5–6 % | 10–18 % | 15–20 % | 0 % | 52–55 % |
| Optimierer | 4–6 % | 12–20 % | 14–23 % | 0 % | 53–54 % |
| Vielspieler | 6–8 % | 27–31 % | 13–22 % | 0 % | 51–54 % |
| Gelegenheit (kauft im Modell keine Monumente) | 34–36 % | 29–33 % | 25–29 % | 38–39 % | 81–84 % |
| Sparsam (baut die Truhe nie aus) | 87–88 % | 64–66 % | 85–86 % | 89–90 % | 56–57 % |

Die Spalten je Rang nennen den Verfall in Prozent der Einnahmen dieses Rangs.

**Die Geldschwemme ist überwiegend gebunden, nicht gelöst.** Bei aktiven Spielweisen verfällt wenig, weil gut die Hälfte aller Ausgaben in Stiftungen fließt. Deren messbarer Gegenwert ist bisher sehr klein
(rund 0,07 % der Einzahlung, [Prüfung](stiftung-designziel-3.md)). Ohne Stiftungen steigt der Verfall in der Kornkammer von 5 auf 21 % (Regelmäßig) und von 34 auf 86 % (Gelegenheit).

## 2. Ursachen

1. **Steuer wächst schneller als die Truhe.** Tagessteuer am Ende des Rangs: Siedlung/Weiler rund 120–310, Dorf 740–1.080, Kleinstadt 2.000–2.950, Handelsstadt 3.000–5.000 Mark. Die Truhe fasst ab Rang 2 nur noch 4 bis 6 Tagessteuern.
2. **Als Dorf gibt es zu wenig zu kaufen.** Nach den Grundbauten bleiben die ersten Stufen von Waage und Spital. Es kann nur eine Baustelle zugleich laufen; solange Material fehlt oder gebaut wird, hat das Geld kein Ziel.
3. **In der Kleinstadt greifen die Monumente**, aber nur bei Spielern, die sie bauen. Der Zusatzlauf „Gelegenheit mit Monumenten“ zeigt es: Verfall 7 statt 34 %, Hansestadt an Tag 400 statt 470. Hier fehlt nicht die Möglichkeit, sondern der Anstoß.
4. **Marktverkauf und Titel sind bedeutungslos:** höchstens 8.300 von rund 1,3 Mio. Mark.

## 3. Mögliche Investitionen (Vorschläge, nichts entschieden)

| Nr. | Vorschlag | Wirkt auf | Stand |
| --- | --- | --- | --- |
| 1 | Stiftung mit 10 % Wachstum je Gebäude, 7 Tagessteuern (P2-B11 bis B14) | den größten Geldabfluss ab der ersten Baustufe | beschlossen, nicht gebaut; erster Kurzlauf unten |
| 2 | Weitere Investition mit echter Wirkung schon als Dorf | Lücke aus Ursache 2 | neue Regel, braucht Stephan |
| 3 | Sichtbarer Hinweis auf Monumente und offene Raten, wenn die Truhe voll läuft | Gelegenheitsspieler | keine Wirtschaftsregel, nur Oberfläche |
| 4 | Windmühlenreihe und Hammerwerk mit Wirkung (D10b) | Designziel 3, kaum Geldmenge (je 700 Mark) | offen |

Empfohlene Reihenfolge: 1, dann 3, danach prüfen, wie groß die Lücke für 2 noch ist.

### Kurzlauf der beschlossenen Stiftung (R1)

8 Läufe je Variante in einer Wegwerfkopie. R1 = 7 statt 4 Tagessteuern, Zugang ab Bezahlung der ersten Baustufe, +10 % Wachstum je gestiftetem Gebäude.
**Annahme:** Der Wachstumsbonus zählt wie die Boni der Begegnungen als zusätzliche Dorfstunden. Wo er eingreift, ist nicht beschlossen.

| Dorf und Spielweise | Verfall heute → R1 | Hansestadt heute / nur teurer, ohne Wachstum / R1 (Tag) |
| --- | --- | --- |
| Kornkammer, Regelmäßig | 4,8 → 0,1 % | 430 / 440 / **420** |
| Werkbank, Regelmäßig | 6,3 → 0 % | 490 / 490 / **450** |
| Tor zur Welt, Regelmäßig | 6,0 → 0 % | 510 / 510 / **470** |
| Kornkammer, Optimierer | 4,2 → 0,1 % | 450 / 460 / **420** |
| Kornkammer, Gelegenheit | 34 → 6 % | 470 / 480 / **450** |
| Werkbank, Gelegenheit | 34 → 7 % | 470 / 470 / **430** |
| Tor zur Welt, Gelegenheit | 36 → 11 % | 490 / 490 / **450** |
| Kornkammer, Gelegenheit mit Monumenten | 7 → 4 % | 400 / 430 / **410** |

- **Die Stiftung bekommt damit einen spürbaren Nutzen.** Das Dorf wird 10 bis 40 Tage früher Hansestadt; Ausnahme ist die Spielweise mit gezielten Monumenten (10 Tage später, Opportunitätskosten).
- **Rest als Dorf:** Gelegenheitsspieler verlieren in Rang 2 weiter 13 bis 19 %.
- **Gefahr:** Zwei Drittel aller Ausgaben gehen dann in eine einzige, sich wiederholende Investition. Abwechslung schafft R1 nicht.
- Kein Ersatz für den vollen [Untersuchungsauftrag](stiftung-designziel-3.md): kein fester Kaufplan, ohne Nahrungskopplung, Rang alle zehn Tage. [CSV](validierung/stiftung-r1-kurzlauf_2026-12-26.csv), [Patch](validierung/stiftung-r1-kurzlauf_2026-12-26.patch) auf `149ea2c0` (Schalter `R1_TAGE=7 R1_FRUEH=1 R1_WACHSTUM=0.1`).

## 4. Zusammenspiel mit der Nahrungskopplung (FT4 E1)

| Kornkammer, Regelmäßig | Haushalte Tag 30 / 90 / 180 / 365 | Dorf ab Tag | Hansestadt | Verfall vor Rang 2 |
| --- | --- | --- | --- | --- |
| Neugründung 26.12., ohne Kopplung | 79 / 143 / 426 / 722 | 30 | 430 | 0 % |
| Neugründung 26.12., gekoppelt | 14 / 18 / 122 / 653 | **160** | 480 | **75 %** |
| Gründung 11.11., Kopplung ab 08.02. | 79 / 141 / 414 / 666 | 30 | – (400 Tage gerechnet) | 2 % |
| dasselbe Dorf ohne Kopplung | 79 / 141 / 414 / 666 | 30 | – | 2 % |

- **Bestehendes Dorf:** In diesem Lauf bremst eine Kopplung im Februar das Wachstum nicht.
- **Neues Dorf im Winter:** Es steht mit 14 bis 18 Haushalten rund fünf Monate fast still und verliert in dieser Zeit drei Viertel seiner Einnahmen. Nach der [Messung zu FT4 E1](ft4-e1-abnahme.md) trifft das Gründungen
  von Oktober bis März. Kein Mangel, kein Kollaps, aber ein sehr langsamer Anfang. **Das ist vor der öffentlichen Kopplung zu entscheiden.**

## 5. Grenzen

Spielverhalten ist angenommen. Bauten und Stiftungen gelten im Modell ab Gründung. Der Rang wird alle zehn Tage gezählt. Geschenke, Begegnungen und Speicher 3 als gezielter Kauf fehlen. Ein Abgleich mit echten Truhenständen steht aus und braucht eine Leseabfrage.

Wiederholen: `tsx src/game/simulation/validierung.ts HEUTE`; Bestandsdorf: `J:`-Lauf mit `start` 11.11.2026, `days` 400, `zuzug.ab` 89.
