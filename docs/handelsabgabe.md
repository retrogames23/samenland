# Handelsabgabe statt Wachstum: Markthalle, Börse, Oper, Leuchtturm

Stand 01.01.2027. Entscheidung Stephan („Umsetzung der neun Entscheidungen“, Nr. 1). **Gebaut und abgeschaltet.** Kein Stichtag, keine Migration, nicht veröffentlicht, nicht aktiv.

## Warum

Diese Bauten beschleunigen heute das Wachstum über den Handel. Gekauftes Wachstum lässt Familien früher einziehen und kann später Haushalte kosten. Das verbietet die Tagesgrenze null, sobald Zuzug und Nahrung gekoppelt sind.

## Regel ab dem gemeinsamen Zeitpunkt der Kopplung

Mark je Bewohner und Spieltag:

| Bau | Abgabe | ab wann |
| --- | --- | --- |
| Markthalle | 0,02 | mit dem Kauf |
| Börse (Schütting) | 0,02 je Stufe, zusammen 0,08 | jede Stufe, sobald sie steht |
| Oper (Artushof) | 0,01 mit Stufe 3, weitere 0,02 mit Stufe 4, zusammen 0,03 | sobald die Stufe steht |
| Leuchtturm | 0,01 | sobald Stufe 3 steht |
| Handelssatzung (unverändert) | 0,15 | wie heute |

**Formel:** `abgerundet((15 + 2 + 2 × Börsenstufen + Oper + Leuchtturm) × Bewohner ÷ 100)`, jeder Posten nur, wenn es ihn im Dorf gibt. Es wird **einmal** zusammengezählt und **einmal** abgerundet. Ohne Handelssatzung fehlen die 15. Höchstens sind es 0,29 Mark je Bewohner. Abgeschlossene Stiftungen kommen in derselben Summe dazu, höchstens 0,10 Mark ([Stiftung](stiftung-abgabe.md)). Bei 1.000 Bewohnern bringen alle vier Bauten mit Satzung 290 Mark am Tag, ohne Satzung 140.

Die Abgabe ist Teil der Tagessteuer. Der vertraute Server bucht sie mit dem Steuerbeleg des Tages. Erkrankte mindern sie nicht, wie heute bei der Satzung.

### Warum nichts doppelt zählt

- Jeder Bau zählt nach seinem Stand, nicht nach der Zahl der Kaufzeilen. Ratenzeilen und doppelte Zeilen ändern nichts.
- Eine Stufe im Bau bringt noch nichts.
- Dieselbe Funktion (`handelsabgabe.ts`) rechnet für Steuer und Anzeige.

### Was bleibt

- **Markthalle:** Versorgungsbau für den nächsten Rang, 15 % mehr Haushalte, zwei Bürgerwerke.
- **Leuchtturm Stufe 1:** zählt weiter als Versorgungsbau.
- **Börse, Oper, Leuchtturm:** Händler und zwei Bürgerwerke nach der Vollendung.
- **Wegezoll:** rechnet die Straßen weiter so, wie die Bauten sie verbessern. Er sinkt für niemanden.

### Was entfällt

- Höhere Obergrenze des Handelsbonus, besserer Durchgangshandel, kürzer zählende Straßen und stärkerer Handel mit anderen Ausrichtungen. Alle vier wirken nur auf das Wachstum.
- Straßen und Handelssatzung selbst beschleunigen das Wachstum wie heute.

## Dörfer, die schon gebaut haben

1. **Jede Wachstumsstunde bis zum Zeitpunkt bleibt für immer.** Der Vorsprung wird in diesem Augenblick festgehalten und weder kleiner noch größer.
2. Sie bekommen ab dann dieselbe Abgabe wie neue Käufer.
3. Der Zeitpunkt selbst macht keinen Sprung. Die Wachstumsstunden fallen an keinem Tag.

## Ohne Datenbankänderung

Die Steuer rechnet nur der Server in TypeScript. Es gibt deshalb keine Migration. Solange der gemeinsame Zeitpunkt (`versorgung/kopplungsstart.ts`) leer ist, sind Wachstum, Steuer und Texte genau die heutigen.

## Nachweise

`src/game/handelsabgabe.test.ts`: abgeschaltet = heutige Werte; jeder Betrag je Bau und Stufe; Addition mit der Satzung über 572 Einwohnerzahlen; Steuer = Veranlagung − Krankheit + Abgabe; keine Wachstumsstunde nach dem Zeitpunkt; verdiente Stunden bleiben über 400 Tage gleich; Wegezoll sinkt nicht; Texte in acht Sprachen.

## Offen

- **Kauf kurz vor dem Zeitpunkt:** Wer Markthalle oder Börse in den letzten Tagen davor kauft, kann im ersten Winter noch Haushalte verlieren ([Messung](ft4-e1-grunddorf.md)). Entscheidung Stephan, spätestens mit dem Datum.
- **Gegenwert:** Der Ertrag hängt an der Einwohnerzahl. Die Messwerte stehen in der [Vorlage](handelsbauten-stiftung-alternativen.md). In kleinen Dörfern dauert es lange, bis ein Bau sich über die Abgabe allein bezahlt.
- **Leuchtturm Stufe 2** hat danach keine eigene Wirkung mehr, sie ist nur noch Bauabschnitt. Der Text sagt das so.
