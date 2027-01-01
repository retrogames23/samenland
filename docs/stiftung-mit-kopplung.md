# Stiftung mit Nahrungskopplung: Messung und Entscheidungsvorlage

> **Überholt seit 01.01.2027.** Stephan hat entschieden: Die Stiftung bringt eine dauerhafte Abgabe statt Wachstum ([Regel und Übergang](https://github.com/retrogames23/samenland/blob/claude/stiftung-abgabe/docs/stiftung-abgabe.md), PR #332). Dieses Papier bleibt als Herleitung.

Stand 01.01.2027. Auftrag Stephan, Teil C: nur messen und vorlegen. **Keine Regel geändert, nichts umgesetzt.** P2-B11 bis B14 und das Geldpaket (09.01.2027) gelten unverändert.

> **Fortgeführt am 01.01.2027** in der [Entscheidungsvorlage Handelsbauten und Stiftung](handelsbauten-stiftung-alternativen.md): mehr Dorfgrößen, eine weitere Variante, berichtigte Ursachen. Wo beide abweichen, gilt das neuere Papier, auch bei der Empfehlung.

## Kurz

1. **Die Stiftung trägt ihren Preis nicht.** Ihr Wachstum bringt im ersten Jahr rund 2.000 bis 2.800 Mark Steuer, egal wie groß das Dorf ist. Ihr Preis wächst aber mit: von rund 3.900 Mark (Dorftag 75) auf 15.000 (Tag 200) und 31.000 (Tag 400).
2. **Mit Kopplung bringt das Wachstum im ersten Winter oft gar nichts,** weil die Nahrung den Zuzug begrenzt. Nach der bisherigen Zuzugsregel kostete es im ungünstigsten gemessenen Fall sogar 10 Tage Rückstand.
3. **Empfehlung:** +1 Wohlstand dauerhaft je Stiftung, höchstens 5 je Bau, zum Preis von 4 Tagessteuern. Das ist eine neue Produktregel und ändert P2-B11 und B13.

## Ursachen

| Ursache | Beleg |
| --- | --- |
| Der Gewinn ist fest, der Preis wächst mit der Steuer | 14 Tage × 10 % sind immer 33,6 Dorfstunden. Der Preis ist immer sieben Tagessteuern. |
| Die zweite Wirkung ist klein | 15 % weniger Krankheit brachten in 14 Tagen 0 bis 13 Mark. Der günstigere Kontor hilft nur, wer dort kauft. |
| Mit Kopplung begrenzt die Nahrung | Dorf vom 20.09.2027, Stiftung an Tag 40: 18 Dorfstunden mehr, **kein** zusätzlicher Haushalt in 60 Tagen. |
| Früherer Zuzug verbraucht Vorrat früher | 1 von 26 früheren Vergleichen mit Rückstand: 10 Tage, bis zu 2 Haushalte ([Werte](https://github.com/retrogames23/samenland/blob/claude/platztausch/docs/validierung/wachstumsboni-tagesgrenze.csv)). Ein Bericht vom 26.12.2026 nennt für Herbstgründungen bis zu 70 Tage ([Abschnitt 2](stiftung-wachstum.md)). |

**Auch der neue Rechenweg (Teil B) hält die Tagesgrenze bei der Stiftung nicht.** In 7 Vergleichen gab es einen Tag mit 2 Haushalten Rückstand: Tor zur Welt, gegründet am 20.09.2027, Stiftung 75 Tage nach Beginn ([Werte](validierung/stiftung-tagesgrenze.csv)). **Nachtrag:** Dieser eine Fall kam aus einem Fehler in der Suche. Spätere Messungen in einem großen Dorf zeigen aber echte Rückstände von bis zu 20 Tagen. Vor einer Kopplung muss die Wachstumswirkung deshalb ersetzt werden. Dazu kommt ein Kauf, der viel kostet und gerade dann nichts bringt, wenn das Dorf ihn braucht. Das widerspricht dem Grundsatz „Jede Ausgabe muss einen Gegenwert haben“.

## Messung

Modelldorf eines regelmäßig spielenden Schulzen mit Spital und Waage ([Werte](validierung/stiftung-gegenwert.csv), [Werkzeug](../scripts/ersatzwirkung/stiftung.ts)). Alles in Mark, Spanne über die Lagen. Je drei Lagen.

| | Tag 75 | Tag 200 | Tag 400 |
| --- | --- | --- | --- |
| Tagessteuer | 520–657 | 1.977–2.196 | 3.783–4.366 |
| Wohlstand | 38–41 | 67–71 | 82–85 |
| Preis, 7 Tagessteuern | 3.640–4.599 | 13.839–15.372 | 26.481–30.562 |
| Preis, 4 Tagessteuern | 2.080–2.628 | 7.908–8.784 | 15.132–17.464 |
| dazu Material zum Grundpreis | 240 | 240 | 240 |
| **heute:** Wachstum, Mehrsteuer im 1. Jahr (ohne Kopplung) | 1.960–2.280 | 2.300–2.520 | 2.000–2.780 |

### Andere Wirkungen

| Wirkung | Tag 75 | Tag 200 | Tag 400 |
| --- | --- | --- | --- |
| +1 Wohlstand **dauerhaft**, Mark je Tag | 3–9 | 18–31 | 12–22 |
| dasselbe im ersten Jahr, ohne weiteres Wachstum des Dorfs | 1.100–3.300 | 6.600–11.300 | 4.400–8.000 |
| +5 Wohlstand, 14 Tage | 334–410 | 918–1.740 | 1.338–1.922 |
| +10 Wohlstand, 14 Tage | 655–800 | 2.024–2.645 | 3.557–4.224 |
| +10 % Steuern, 14 Tage | 767–967 | 2.878–3.186 | 5.350–6.175 |
| niemand krank, 14 Tage | 20–30 | 64–84 | 42–65 |

**Was daraus folgt:**

- **Keine Wirkung über nur 14 Tage trägt sieben Tagessteuern.** +10 % Steuern geben ein Fünftel zurück. Erst +50 % gäben alles zurück, und dann wäre die Stiftung keine Ausgabe mehr, sondern ein Kreislauf.
- **Der dauerhafte Punkt ist die einzige geprüfte Wirkung, die mit dem Dorf wächst und bleibt.** An Tag 200 bringt er im ersten Jahr etwa die Hälfte bis vier Fünftel des heutigen Preises zurück, bei vier Tagessteuern etwa 80 bis 140 %.
- Ab etwa Tag 400 wird der Abstand zu 100 Wohlstand klein. Ein Punkt, der nichts mehr hebt, darf nicht verkauft werden.

## Möglichkeiten

| | Wirkung | Preis | Für | Gegen |
| --- | --- | --- | --- | --- |
| **A, empfohlen** | +1 Wohlstand dauerhaft je Stiftung, höchstens 5 je Bau; die 15 % bleiben | 4 Tagessteuern | trägt sich in 9 bis 15 Monaten an Tag 200; verständlich; berührt weder Haushalte noch Nahrung | ändert B11 und B13; danach braucht die Stiftung ein Ende oder eine andere Wirkung |
| B | wie A | 7 Tagessteuern | B11 bleibt | trägt sich an Tag 200 erst nach 15 bis 27 Monaten |
| C | +10 % Steuern, 14 Tage | 4 Tagessteuern | einfach, wächst mit dem Dorf, kein Ende nötig | gibt nur ein Drittel zurück, wirkt wie eine Geldmaschine |
| D | Wachstum bleibt | 7 Tagessteuern | keine neue Regel | **mit Kopplung nicht zulässig:** verletzt die Tagesgrenze null |

Die Zeiten sind Preis geteilt durch den Tageswert am Messtag. Wächst das Dorf weiter, geht es schneller; steht es bei 100 Wohlstand, gar nicht mehr.

Bei A sind höchstens 10 Punkte möglich. Das hebt den Wohlstand stärker als jede andere einzelne Maßnahme und gehört vor einer Umsetzung in eine lange Simulation, auch wegen der Abstände zwischen den Satzungen.

## Was Stephan entscheiden muss

1. Wirkung: A, B, C oder D.
2. Preis: 4 oder 7 Tagessteuern (P2-B11).
3. Was nach der fünften Stiftung je Bau gilt. Mein Vorschlag: nicht mehr anbieten, die laufende Stiftungszeit läuft aus.
4. Stiftungen, die vor der Kopplung begonnen, aber erst danach fertig bezahlt sind. Mein Vorschlag: die neue Wirkung, und der Unterschied zum neuen Preis wird gutgeschrieben.

Laufende Stiftungen verlieren in keinem Fall etwas: Das Wachstum bis zum Wechsel bleibt, der Rest würde wie bei den Begegnungsboni sofort gutgeschrieben ([Ersatzwirkungen](ersatzwirkungen.md)).

## Grenzen der Messung

- Modelldörfer, kein echtes Dorf. Kultursatzung und Gelegenheitsspieler sind nicht gerechnet.
- „Im ersten Jahr“ beim dauerhaften Punkt ist der Tageswert mal 365, beim Wachstum ein Mittel aus 18 Zeitpunkten nach dem Ende der Stiftung.
- Der Nutzen des günstigeren Kontors ist nicht in Mark gerechnet, weil er vom Bauen abhängt.
