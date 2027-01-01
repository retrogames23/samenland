# Entscheidungsvorlage P2-B10: Nutzen und Preis des Meisters

> **Entschieden am 30.12.2026:** Variante D, 2.400 Mark, Material unverändert, auch für schon gekaufte Meister. Umsetzung: [meister.md](meister.md). Der Text darunter ist der Stand vor der Entscheidung.

Stand 30.12.2026, `main` `5d3c4915`. **Nichts ist beschlossen oder umgesetzt.** Zahlen und Verfahren: [Messung](meister-wohlstand.md).

## Ergebnis der Prüfung

| Frage | Antwort |
| --- | --- |
| Trägt die Ausgangshypothese (+1 Wohlstand, 2.400 Mark, 20 Holz, 13 Stein)? | **Ja, bis auf die Grenze von 100 Wohlstand.** Dort zahlt der Spieler für nichts |
| Mehrsteuer | 19 bis 37 Mark am Tag, in allen vier Satzungen (gemessen) |
| 2.400 Mark als Mehrsteuer zurück | regelmäßig nach 80 bis 132 Tagen, gelegentlich nach 83 bis 116 (gemessen) |
| Ansparen und Dom | kein Ansparen nötig; Dom höchstens zwei Tage später, bei ungünstiger Reihenfolge bis 22 |
| Schon gekaufte Meister | zählen ab einem Stichtag von selbst mit, eine Doppelzählung ist ausgeschlossen |
| Eigene Wirkung auf das Wachstum | keine, also auch keine negative |

**Einschränkung:** Eine Stiftung kostet sieben Tagessteuern. Wer Spital und Waage ohne Pause stiftet, zahlt deshalb die Mehrsteuer über höhere Stiftungspreise wieder aus. In 11 von 16 Läufen blieb bis zum Ende kein Geld für anderes übrig. Das trifft jede Steuererhöhung im Spiel, nicht nur den Meister.

## Entscheidung 1: die Grenze von 100 Wohlstand

Ein Dorf erreicht sie frühestens mit rund 4.300 Einwohnern und allen Bauten. Beim ersten möglichen Kauf stehen die Dörfer bei 70 bis 78.

| | Was passiert | Ziel 3 erfüllt? | Nachteil |
| --- | --- | --- | --- |
| **A: nur Hinweis** vor dem Kauf („bringt jetzt +0,4 Wohlstand“) | Kauf bleibt möglich | **nein**, er kann weiter für nichts zahlen | kleinster Aufwand |
| **B: Kaufverbot** bei 100 | Server prüft und sperrt | ja, beim Kauf | sperrt auch das zweite und dritte Ehrenamt, die den Meister verlangen. Wer kurz vor 100 kauft, hat trotzdem wenig davon |
| **C: kostenlos** bei 100 | Meister ohne Preis und Material | ja, es gibt keine Ausgabe | gleiche Serverprüfung wie B; kurz vor 100 zahlt man noch voll |
| **D: Punkt zählt über 100 hinaus** | Der Meister wirkt immer mit vollem Punkt, Höchstwert 101 | **ja, in jedem Zustand** | neue Regel; die Anzeige muss 101 erklären; gilt dann auch für Gelehrte |

- **D an der Grenze:** im Mittel 45 bis 61 Mark am Tag, nie unter 23 (gemessen). 2.400 Mark wären nach etwa 40 bis 55 Tagen zurück (hochgerechnet).
- **B und C** brauchen eine frische Bescheinigung des Servers, weil die Datenbank den Wohlstand nicht kennt. D braucht das nicht.
- **An einzelnen Tagen** kann die Mehrsteuer auch vor der Grenze null sein, weil ganze Haushalte aufsteigen: 26 von 4.183 Tagen. In jedem 30-Tage-Fenster kam etwas an, mindestens 131 Mark.
- **Offen bleibt bei allen vier:** Andere Käufe für Wohlstand, etwa Spital und Waage, haben dieselbe Grenze. Das ist eine eigene Frage.

## Entscheidung 2: der Preis

| Preis | Mehrsteuer deckt ihn nach etwa |
| --- | --- |
| 800 | 27 bis 44 Tagen |
| 1.600 | 53 bis 88 Tagen |
| **2.400** | **80 bis 132 Tagen (gemessen)** |
| 3.200 | 107 bis 176 Tagen |

Die übrigen Zeilen sind hochgerechnet. 2.400 Mark sind beim Kauf knapp eine Tagessteuer (2.450 bis 2.850 Mark).

## Entscheidung 3: das Material

- **20 Holz, 13 Stein beibehalten:** passt zu den Monumenten, deren Material beim höheren Preis auch gleich blieb.
- **Auf 60 Holz, 40 Stein erhöhen:** leert Dörfern im Kornland und an der Küste das Lager und kostet bis 73 Mark Zukauf. Die Rückzahlung dauert höchstens zwei Tage länger.

## Entscheidung 4: schon gekaufte Meister

- **Ja, ab dem Stichtag:** ohne Nachzahlung und ohne Rückwirkung. Wer vorher für 800 Mark kauft, bekommt den Punkt dann ebenfalls.
- **Nein:** Alte Meister der drei Satzungen blieben ohne Nutzen, obwohl sie bezahlt sind.

## Empfehlung

1. **+1 Wohlstand** in allen vier Satzungen, auch für schon gekaufte Meister. Bei den Gelehrten bleibt es der eine Punkt aus dem Geldpaket.
2. **Grenze: D.** Nur so wirkt der Kauf unabhängig davon, wann er kommt und wie groß das Dorf wird. Soll es keine Ausnahme von der 100 geben, ist C die nächstbeste Lösung.
3. **2.400 Mark**, Material unverändert **20 Holz und 13 Stein**.
4. **Den Text „höhere Mitgift“ ersetzen.** Die Mitgift stieg in keinem der 58 Fälle.

Ohne den Nutzen empfehle ich keine Preiserhöhung.

Die Umsetzung bräuchte eine Migration nach P2-B07 ([PR #266](https://github.com/retrogames23/samenland/pull/266)), einen Stichtag und jeweils eine eigene Freigabe.
