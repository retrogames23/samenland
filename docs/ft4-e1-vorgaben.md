# FT4 (E1) – verbindliche Vorgaben: Zuzug und Versorgung koppeln

Stand 21.12.2026. Festgelegt von Stephan beim Abschluss von FT3-3 AP2 (PR #203). **Produktvorgaben, keine
nachgewiesenen Eigenschaften.** Umsetzung und Messstand seit 25.12.2026: [ft4-e1-zuzug.md](ft4-e1-zuzug.md).

## Anlass

In FT3-3 wächst ein Dorf unabhängig von seiner Versorgung. Die Messung zum E9-Anfangsvorrat
(`docs/ft3-3-e9-neugruendungen.md`) zeigt: Ein neues Dorf wächst in 30 Tagen von 14 auf rund 227 Esser, und fast jede
Neugründung sammelt im ersten Jahr Mangeltage – Herbst- und Wintergründungen vor der ersten Ernte, Sommergründungen im
folgenden Frühjahr. E9 bleibt unverändert (Entscheidung 21.12.2026); die Lösung dieses Mangels gehört nach FT4 (E1).
Bis dahin sind Mangeltage reine Mess- und Buchungswerte ohne Spieleffekt.

## Abnahmekriterien (verbindlich)

FT4 (E1) gilt erst als abnahmefähig, wenn jede Vorgabe mit Messungen belegt ist.

1. **Zuzug hängt von der tatsächlichen Versorgungskapazität ab.** Neue Bewohner kommen nur, wenn das Dorf sie versorgen
   kann.
2. **Vorübergehender Mangel verursacht keinen dauerhaften Wachstumsstillstand.** Nach einer Mangelphase wächst das Dorf
   wieder, sobald die Versorgung es trägt.
3. **Keine Abwärtsspirale.** Ein Mangel darf die Wiederherstellung der Versorgung nicht unmöglich machen (etwa indem er
   die Erzeugung so weit senkt, dass das Dorf nicht mehr herauskommt).
4. **Keine Vertreibung** und keine stillschweigende Entfernung bereits ansässiger Familien.
5. **Keine künstliche Nahrungserzeugung.** Keine Nahrung aus dem Nichts, kein Ausgleich ohne spielmechanische Quelle.
6. **Stabil auch bei deutlich unterdurchschnittlichen Ernten** (mindestens die in FT3-2 und FT3-3 untersuchten
   Missjahre 0,8 und 0,5).
7. **Alle zwölf Gründungsmonate** werden getestet.
8. **Sommergründungen** (Juni bis September) werden insbesondere auf den Mangel im folgenden Frühjahr untersucht.
9. **Herbst- und Wintergründungen** (Oktober bis Mai) werden auf den Mangel vor der ersten Ernte untersucht.

## Vergleichsgrundlage

Die Messungen aus FT3-3 sind der Ausgangswert, gegen den FT4 verglichen wird (Werkzeug
`src/game/versorgung/kalibrierung/e9-neugruendung.test.ts`, Daten `docs/ft3-3/e9-*.csv`): Mangeltage vor und nach der
ersten Ernte je Gründungsmonat, Missjahre, 730 Tage, Bestandsdörfer.

## Ergänzung vom 25.12.2026 (Produktentscheidung Stephan)

Nach einer Versorgungspause wächst das Dorf ausschließlich im Tempo von Kurve B von seiner aktuellen Haushaltszahl aus weiter. Kein sofortiges Nachholen.

Kriterium 6 verlangt Stabilität bei 80 % und 50 % Ertrag, nicht Mangelfreiheit: keine dauerhafte Verringerung der Haushalte, keine Vertreibung, keine Abwärtsspirale, kein dauerhafter Stillstand,
weiteres Wachstum nach der Rückkehr normaler Ernten. Zuzug an einem tatsächlichen Mangeltag ist unzulässig.
