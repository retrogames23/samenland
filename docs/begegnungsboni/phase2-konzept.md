# Begegnungsboni – Phase 2: Konzept für neue Wirkungsarten

Stand 01.12.2026 · Vorschlag zur Entscheidung · **keine Implementierung, keine Datenbankänderung**.
Grundlage: `main` `ae46fe3`, Code in `src/game/encounters.ts`, `sickness.ts`, `resources.ts`; Phase-1-Simulation
(`phase1-simulation.json`). Alle Zahlen sind Vorschläge und werden in Phase 3 mit dem vollen Modell geprüft.

## Leitplanken (Stephan, 01.12.2026)

- Die elf bestehenden Wachstumsboni bleiben unverändert das Basisszenario; keine stärkeren Wachstumsboni.
- Kein neuer Weg zu Geldschwemme oder Wachstumsvorsprung. Echte Abwägungen statt umformulierter Varianten.
- Jede Option wirkt im Spielcode, hat Kosten, Laufzeit oder Begrenzung und Schutz vor Ausnutzung.

## Drei Wirkungsfelder und ihr Anker im Code

| Feld | Wirkung | Wo sie rechnet | Wem sie nützt |
|---|---|---|---|
| **Wachstum** | befristet schnelleres Wachstum | `boonHours` → `effAge` (vorhanden) | allen, kumulativ (Phase 1) |
| **Gesundheit** | befristet geringeres Krankheitsrisiko | `sickChance` in `sickness.ts`: ein weiterer Faktor wie Spital oder Stiftung; kranke Haushalte zahlen an dem Tag keine Steuer | großen Dörfern mehr als kleinen, im Winter mehr als im Sommer |
| **Rohstoffe** | einmalig Holz und Stein ins Lager | Buchung im Rohstoffbuch durch den Server beim Verbuchen der Antwort | Dörfern, die gerade bauen |

Grundrisiko Krankheit: 6 % der Haushalte je Tag, im Winter bis 9 %. Kontorpreise: Holz 4, Stein 6 Mark; Ankauf 2 und 3.
Die Gesundheit braucht keine Datenbankänderung (die Steuer rechnet der Server in TypeScript mit den Entscheidungen des
Dorfes). Die Rohstoffe brauchen eine Migration (neue Buchungsart im Rohstoffbuch).

## Vorschlag: sechs Besucher mit echter Wahl

Heute haben diese Besucher keine Wirkung. Jede Zeile stellt zwei verschiedene Felder gegenüber; „weiterziehen lassen“
bleibt überall kostenlos und ohne Wirkung.

| Besucher (Häufigkeit) | Antwort A | Antwort B |
|---|---|---|
| **Wanderheiler** (häufig) | Einladen, 25 Mark: Krankheitsrisiko −20 % für 5 Tage | Weiterziehen lassen |
| **Händler** (häufig) | Markt halten, 40 Mark: 12 Holz und 6 Stein (Kontorwert 84 Mark) | Im Gasthaus bewirten, 15 Mark: Wachstum +5 % für 3 Tage |
| **Ernte** (Sommer, Herbst) | Erntefest, kostenlos: Wachstum +5 % für 3 Tage | Einlagern, kostenlos: Krankheitsrisiko −10 % für 14 Tage |
| **Sturm** (Herbst, Winter) | Dächer ausbessern, 10 Holz aus dem Lager: Krankheitsrisiko −15 % für 7 Tage | Gemeinsam aufräumen, kostenlos: keine Wirkung |
| **Brunnen** (Sommer) | Graben, 10 Stein aus dem Lager: Krankheitsrisiko −15 % für 10 Tage | Rutengänger, kostenlos: keine Wirkung |
| **Jahrmarkt** (ab Kleinstadt) | Stand mieten, 80 Mark: 20 Holz und 10 Stein (Kontorwert 140 Mark) | Besuchen, 20 Mark: Wachstum +5 % für 3 Tage |

Warum diese Abwägungen echt sind:

- **Gesundheit lohnt sich je nach Dorf.** Beim Wanderheiler spart ein Dorf mit 1.000 Mark Tagessteuer rund 60 Mark in
  fünf Tagen, ein Dorf mit 300 Mark nur etwa 18 – für 25 Mark also ein Verlust. Im Winter ist die Ersparnis um die
  Hälfte höher. Der Spieler muss rechnen.
- **Rohstoffe lohnen sich nur mit Bauvorhaben.** Wer nicht baut oder ein volles Lager hat, kauft nichts Brauchbares.
- **Sturm und Brunnen kosten Material statt Mark** – eine Wahl zwischen Bauen und Gesundheit.
- **Ernte ist kostenlos**, verlangt aber die Entscheidung zwischen Wachstum jetzt und Gesundheit über zwei Wochen.

Die übrigen wirkungslosen Besucher (Spielmann, Wolf, Bienen, Pilger, Maler, Kuh, Kesselflicker, Maibaum, Grenzstreit,
Zehnt, Baumschule) bleiben erzählerisch und kostenlos. Das ist nach dem Gegenwert-Grundsatz zulässig.

## Grenzen

| Feld | Grenze |
|---|---|
| Wachstum | zählt zur bestehenden Obergrenze von sechs aktiven Boni; neue Wachstumsantworten liegen am unteren Rand der heutigen Werte (+5 % für 3 Tage) |
| Gesundheit | immer nur **eine** Begegnungswirkung gleichzeitig; eine neue ersetzt die alte, wenn sie stärker ist oder länger läuft – kein Stapeln. Multipliziert mit Bauten und Stiftung wie jeder andere Faktor |
| Rohstoffe | Gutschrift nur bis zur Lagergrenze; was nicht hineinpasst, verfällt und wird **vorher angezeigt**. Nie Ankauf aus einer Begegnung. Nur dort, wo Holz und Stein aktiv sind; sonst wird die Antwort nicht angeboten |
| Geld | keine neue Geldquelle; die vorhandenen kleinen Einmalbeträge (Kuh, Kesselflicker) bleiben unverändert |

## Schutz vor Ausnutzung

- **Verbuchung nur durch den Server**, wie heute: Er rechnet die offene Begegnung nach und bucht Preis, Wirkung und
  gegebenenfalls Rohstoffe in einer Transaktion. Der Client kann keine Begegnung und keine Wirkung selbst eintragen.
- **Rhythmus begrenzt die Menge:** höchstens eine offene Begegnung, 2,5 bis 6 Stunden Abstand, derselbe Besucher
  frühestens nach vier anderen. Der Händler kommt damit im Schnitt etwa alle zwei Wochen.
- **Material als Preis** wird nur aus dem Bestand über der Reserve genommen, die laufende Gemeindebaustellen brauchen;
  reicht es nicht, ist die Antwort gesperrt.
- **Kein Rücktausch:** Gutgeschriebenes Material kann nicht über den Ankauf zu Geld werden (Lagergrenze, siehe oben).
- **Ältere Entscheidungen** bleiben, wie sie sind; neue Wirkungen gelten nur für Antworten ab dem Stichtag des Pakets.

## Anzeige (gilt auch für die elf bestehenden Boni)

- **Vor der Antwort:** Preis, Wirkung als Rate und Dauer („Wachstum +15 % für 3 Tage“, „Krankheitsrisiko −20 % für
  5 Tage“, „12 Holz, 6 Stein – 4 Holz passen nicht ins Lager“). Bei Gesundheit zusätzlich ein aus dem eigenen Dorf
  gerechneter Wert („bei deiner heutigen Steuer etwa 12 Mark am Tag“), ausdrücklich als Schätzung.
- **Kein versprochener Vorsprung in Tagen.** Er hängt vom künftigen Verlauf des Dorfes ab und lässt sich für das
  einzelne Dorf nicht belastbar vorhersagen.
- **Danach:** Liste der laufenden Wirkungen mit Restzeit, getrennt nach Wachstum und Gesundheit, mit der Anzeige
  „x von 6“ für Wachstum.

## Offene Prüfungen für Phase 3

1. **Sind die heutigen Wachstumsboni zu großzügig?** Phase 1 zeigt beim täglichen Spieler 21.285 Mark Mehrsteuer für
   3.740 Mark Kosten – ohne Käufe, Truhengrenze und Verfall. Phase 3 rechnet das im vollen Modell nach
   (Nettovermögen, Zeit bis Hansestadt). Als Vergleichsrechnung, nicht als Vorschlag: Preise der Wachstumsboni, die
   mit der Dorfgröße steigen.
2. **Gesundheit:** Ersparnis je Standort, Jahreszeit und Dorfgröße; Zusammenspiel mit Spital, Badestube, Stiftung.
3. **Rohstoffe:** Wirkung auf Bautempo und Kontorausgaben; ob die Kontorwerte (84 und 140 Mark für 40 und 80 Mark)
   den Kontor entwerten.
4. **Realistisches Verhalten:** Annahmequoten unter 100 %, Geldmangel in den ersten Wochen, Spieler, die nur
   kostenlose Antworten wählen.

## Technischer Umfang (Schätzung, erst nach Entscheidung)

- Gesundheit und neue Wachstumsantworten: TypeScript, Spiegel in `boon_effects` (Migration für die neuen Zeilen),
  Tests TypeScript ↔ Datenbank.
- Rohstoffe: Migration (Buchungsart, Verbuchung in `bookEncounter`), Vorher- und Nachher-Prüfung.
- Anzeige: Begegnungsfenster, Liste laufender Wirkungen, acht Sprachen, Anleitung.
