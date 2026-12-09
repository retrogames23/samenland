# Entscheidungsvorlage Wirtschaftsumbau – offene Punkte (Neufassung 09.12.2026)

Ersetzt `entscheidungsvorlage_2026-11-30.md`. Grundlage: `main` `8803fc64`, `v1-v4-bericht_2026-12-09.md`, 111 Läufe
in `v1-v4-laeufe_2026-12-09.csv` und 8 Läufe zur Krankheit nach dem Login-Stopp (`v2-krankheit_2026-12-09.csv`). Nur Offline-Simulation; nichts davon ist im Spiel gesichtet.

## 1. V3 (iv): Küstendorf ohne Landnachbarn

- **Befund:** Erreicht die Hansestadt an Tag 810 (`V3-iv-kueste-0`). Der faire Vergleich im Binnenland mit zwei
  Straßen braucht 490–510 Tage. Ursache ist das Wachstumstempo: Ohne Nachbarn gibt es keinen Handel; Seewege zählen
  für den Rang, beschleunigen aber nicht.
- **Auswirkung im Spiel:** Wer an der Küste ohne Nachbarn in Straßenreichweite gründet, braucht rund 2,2 statt
  1,3–1,4 Jahre bis zur Hansestadt und 500 statt 280–290 Tage bis zur Handelsstadt. Mit dem ersten Nachbarn entfällt
  der Nachteil (`V3-v-kueste-1`: Tag 460).
- **Verändert seit 30.11.:** Alle Zahlen sind kleiner, der relative Abstand ist etwas größer (59–65 % statt 53–61 %).
- **Empfehlung:** So belassen. Verzögerung, keine Blockade; passt zu D13 und endet mit dem ersten Nachbarn.
- **Entscheidung:** „V3 (iv) akzeptiert“ oder „Seewege sollen Handel beitragen“ (eigenes Paket mit eigener Simulation).

## 2. V4: Grenzwert

- **Befund:** Alle 24 Kernkombinationen erreichen die Hansestadt an Tag 390–470 und halten sie. Verhältnis 1,21, mit
  Rasterfehler 1,26. Satzung bis zu 60 Tage, Standort höchstens 30.
- **Auswirkung im Spiel:** Kein Standort und keine Satzung ist abgehängt; die Satzung kostet höchstens rund zwei Monate.
- **Empfehlung:** Grenzwert **1,35** und „alle Kernkombinationen erreichen und halten die Hansestadt“. Stressfälle
  bleiben ohne Wertung.
- **Entscheidung:** Grenzwert bestätigen oder anderen Wert nennen. Damit ist V4 bestanden.

## 3. Abgeschnittene Standorte (`grain-trap`)

- **Befund:** `grain-trap` erreicht die Hansestadt mit drei von vier Satzungen (zwei Handelswege); nur die
  Bauernsatzung bleibt bei einem Weg. `grain-trap2` bleibt mit allen Satzungen bei einem Weg.
- **Verändert seit 30.11.:** Günstiger als berichtet (vorher 0 von 8).
- **Empfehlung:** Unverändert nach D13 als regelgerecht führen. Die Frage betrifft jetzt weniger Fälle.
- **Entscheidung:** keine nötig, außer D13 soll neu bewertet werden.

## 4. Küstenform

- **Befund:** Neue Küstenform seit 30.11.2026 für Neugründungen. `gateway` hat rund 83 % des Baulands eines
  Binnenkreises und ist trotzdem der schnellste Standort (Tag 390–450); Grenze ist die Versorgung.
- **Empfehlung:** Unverändert in Kraft lassen.
- **Entscheidung:** „Küstenform bleibt“ oder „Dehnung für Gründungen ab neuem Stichtag nachstimmen“ (eigenes Paket).

## 5. Gegenwert der Stiftungen

- **Befund:** Wer immer stiftet, zahlt in 600 Tagen 1.129.104 Mark in Stiftungen und nimmt 119.744 Mark weniger
  Steuer ein als ohne Stiftungen (−5,5 %); die Hansestadt kommt 10 Tage später. Zugleich sind Stiftungen die einzige
  große Senke: mit ihnen verfallen 9,9 % der Einnahmen, ohne sie 65,6 %.
- **Verändert seit 30.11.:** Ungünstiger. Die alte Vorlage nannte rund 650 Mark Mehreinnahme; sie stammte aus einer
  Messung ohne D15-Monumente. Der Anteil an den Ausgaben ist 53–55 %, nicht 82–90 %.
- **Reichweite:** Das Modell „stiftet immer“ ist eine Obergrenze. Belegt ist, dass dieser Modellspieler schlechter
  abschneidet als einer, der nie stiftet – nicht, dass Stiftungen im tatsächlichen Spielverhalten grundsätzlich
  unrentabel sind. Wie Spieler stiften, ist nicht gemessen.
- **Auswirkung im Spiel:** Im Modell lohnt sich dauerndes Stiften rechnerisch nicht und bremst leicht. Stiften
  Spieler nicht, bleibt die Geldschwemme. Der Grundsatz „jede Ausgabe braucht einen spielmechanischen Gegenwert“ (AGENTS.md) ist
  damit berührt: Die Stiftungszeit wirkt (Krankheit, Kontorpreis je ×0,85), aber weit unter ihrem Preis.
- **Empfehlung:** Nicht mehr (C) „unverändert“. Zwischen (A) und (B) entscheiden; (B) braucht eine eigene Simulation,
  weil jede echte Rendite die Senke wieder schwächt.
- **Maßstab für (A):** Die Anerkennung muss selbst ein spielerischer Gegenwert sein – etwas, das der Spieler erhält,
  im Spiel sieht und das ohne Stiftung nicht zu haben ist. Ein anderer Text zur selben Wirkung wäre nur die
  nachträgliche Rechtfertigung einer Ausgabe ohne ausreichende Wirkung und genügt dem Grundsatz nicht. Welche
  Anerkennung diesen Maßstab erfüllt, ist eine Designentscheidung und vor der Umsetzung zu benennen.
- **Entscheidung:** (A) Ehrensache mit einer Anerkennung, die diesen Maßstab erfüllt, ohne Renditeversprechen, oder
  (B) spürbare Wirkung als neue Regel.

## 6. Verlassene Dörfer steigen weiter auf

- **Befund (neu):** Nach dem letzten Login wächst ein Dorf mit stehenden Handelswegen weiter und steigt im Rang:
  Dorf → Kleinstadt, Kleinstadt → Handelsstadt innerhalb von 180 Tagen. Kein Rangverlust, kein Geldabfluss außer
  Überfällen.
- **Auswirkung im Spiel:** Rang ist kein Beleg für Aktivität. Das ist die Folge der Regel „Wachstum ist eine reine
  Funktion von Lage und Alter“ und so gewollt; die Inaktivitätsregel (Warnung nach 90 Tagen) greift unabhängig davon.
- **Empfehlung:** Zur Kenntnis nehmen, keine Änderung.
- **Krankheit nach dem letzten Login (gemessen):** Dorf und Kleinstadt: Risiko sinkt (2,81 → 1,87 % und 1,41 → 1,20 %).
  Handelsstadt: 0,91 → 1,21 %. Davon kommt ein Teil vom Winter, der jedes Dorf trifft, und ein Teil (0,91 → 1,08 %)
  daher, dass 24 Tage nach dem Stopp die bezahlte Stiftungszeit des Spitals endet. Folge: rund 5 Mark weniger Steuer
  am Tag bei rund 3.780 Mark; keine Wirkung auf Haushalte, Wachstum oder Rang. Keine Regel straft Abwesenheit.
- **Entscheidung zu V2:** Der Masterplan verlangt „kein Anstieg der Krankheit“. Empfehlung: als erfüllt werten –
  das Auslaufen einer befristeten, gekauften Wirkung ist kein Anstieg durch Inaktivität. Wer es strenger liest,
  müsste die Stiftungszeit über die Abwesenheit hinaus verlängern; das wäre eine Regeländerung und ist nicht
  vorgeschlagen.

## 7. Abhängigkeiten für P6 – Sachstand überholt, hier keine Produktionsprüfung

**Diese Vorlage und der PR, der sie trägt, bestätigen keinen Live-Zustand.** Sie beruhen auf Offline-Simulation und
auf dem, was im Repository steht.

Die Tabelle vom 30.11. gilt nicht mehr. Laut Repository (AGENTS.md) wurden die Migrationen 0180 (Platzierung der
Gemeindebauten) und 0182 (öffentlicher Start der neuen Wirtschaft, Stichtag 04.12.2026) am 02.12.2026 in Produktion
ausgeführt; Nachprüfung und Veröffentlichung sind dort nicht dokumentiert. **Nicht geprüft:** der tatsächliche
Produktionsstand, die Tagesbilder, die Sichtprüfung der Stiftungskarte. Ein neuer Sachstand gehört in ein eigenes
Dokument, nicht in diese Simulationsvorlage.

## 8. D10b: Windmühlenreihe, Hammerwerk, Ausbaustufen

- **Befund:** Weiterhin offen; im Code keine Rechenwirkung. Die frühere Aussage „ein Bürgerwerk verschiebt kein
  Ergebnis um mehr als einen Prozentpunkt“ ist mit dem Validierungswerkzeug nicht nachgerechnet.
- **Empfehlung:** Unverändert: D10b schließen mit „keine Rechenwirkung“ – als Designentscheidung, nicht als
  Simulationsergebnis.
- **Entscheidung:** „D10b geschlossen: keine Wirkung“ oder „je ein Bürgerwerk“ (dann vorher simulieren).
