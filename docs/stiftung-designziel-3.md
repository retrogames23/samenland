# Stiftungen und Designziel 3: Prüfung und Untersuchungsauftrag

Stand 24.12.2026 · Spielcode `main` `44ba49c` · reine Offline-Simulation, keine Produktionsdaten · **keine Produktentscheidung**

Bewertet nach der verbindlichen Klarstellung von Stephan zu [Designziel 3](WIRTSCHAFT_DESIGNGRUNDSAETZE.md) vom 24.12.2026. Offene Bewertungsfrage im [Masterplan](MASTERPLAN_WIRTSCHAFT.md), Abschnitt 3.1a.

## 1. Ergebnis

**Maßstab:** Eine Ausgabe braucht einen echten positiven Nutzen und darf das Wachstum durch ihre **eigene Wirkung** nicht verschlechtern. **Opportunitätskosten sind erlaubt.**

| Frage | Befund | Einordnung |
|---|---|---|
| **1. Eigenwirkung:** Was bewirkt die Stiftung selbst? | Solange gestiftet ist, sinken Krankheitsrisiko und Kontorpreise um je 15 %. Kein Regelweg, der Wachstum bremst. Die Steuer liegt in keinem Vergleich unter der annähernden Placebo-Kontrolle. | Kein Hinweis auf einen Verstoß gegen Designziel 3. Der strenge Nachweis mit festem Kaufplan steht aus. |
| **2. Opportunitätskosten:** Was kostet es, das Geld nicht anders zu verwenden? | Kornkammer, „Regelmäßig“: 64 Tage spätere Hansestadt und 8,1 % weniger Steuer in 600 Tagen. Andere Standorte und Profile: 0 bis 78 Tage (Abschnitt 5). Keine Verzögerung und höchstens 0,3 % weniger Steuer, wenn nur Überschuss gestiftet wird. | Zulässige strategische Abwägung, **kein Verstoß**. |
| **3. Stärke des Nutzens:** Ist er spürbar und für Spieler relevant? | In Mark nach bisherigem Stand sehr klein: Der annähernde Placebovergleich zeigt 373 Mark mehr Steuer und 273 Mark weniger Kontorkosten bei 908.145 Mark Einzahlung. Das sind noch keine streng isolierten Werte. Die Gesundheitswirkung ist darin nur über die Steuer erfasst. | **Offen.** Das ist die eigentliche Bewertungsfrage. |

- **Die annähernde Placebo-Kontrolle ist ein guter Hinweis auf die Ursache.** Nahezu dieselben Zahlungen (400 Mark Unterschied) führen ohne jede Stiftungswirkung zur selben Verzögerung. Das spricht dafür, dass sie durch gebundenes Geld und aufgeschobene Käufe entsteht, nicht durch eine wachstumsschädliche Eigenwirkung. Der strenge Nachweis folgt erst mit dem festen Kauf- und Zahlungsplan aus Abschnitt 8.1.
- **„Zehn Tage“ war ein Rasterwert.** Tagesgenau sind es nach den Regeln vom 09.12. sieben Tage, mit den heutigen Regeln 64 (jeweils Kornkammer, „Regelmäßig“).
- **Beschlossen, aber nicht gebaut** sind seit dem 10.12.2026 ein anderer Preis, ein früherer Zugang und eine Wachstumswirkung (P2-B11 bis B14, [Register](wirtschaft-beschlussregister.md)). Die ebenfalls beschlossene Zwischenpause (P2-B15) hat Stephan am 24.12.2026 aufgehoben. Die beschlossene Kombination ist nicht gerechnet. Der Untersuchungsauftrag steht in Abschnitt 8.

## 2. Geltende Regel und Beschlüsse

| Punkt | Auf `main` | Beschlossen am 10.12.2026 |
|---|---|---|
| Preis je Stufe | 4 Tagessteuern, dazu 30 Holz und 20 Stein | 7 Tagessteuern (B11) |
| Zugang | erste Gebäudestufe fertig gebaut | erste Gebäudestufe bezahlt (B12) |
| Wirkung | 14 Tage: Spital Krankheitsrisiko ×0,85, Waage Kontorpreise ×0,85 | zusätzlich 10 % Wachstum je gestiftetem Gebäude (B13) |
| Übergang | Stiftungen offen auf allen Karten seit 04.12.2026 | vorübergehende Pause (B15), am 24.12.2026 aufgehoben |

## 3. Prüfung der bisherigen Aussage

Die Werte 5,5 % und zehn Tage stammen aus dem [Validierungsbericht vom 09.12.2026](validierung/v1-v4-bericht_2026-12-09.md): ein Dorf, Kornkammer, Bauernsatzung, Profil „Regelmäßig“, 600 Tage. Die Läufe lassen sich exakt wiederholen: 2.167.147 Mark ohne, 2.047.403 Mark mit Stiftungen.

Drei Einschränkungen waren dort nicht oder nur am Rand genannt:

1. Der Rang wurde nur alle zehn Tage geprüft. Der Rang steuert auch, was gekauft werden darf.
2. Die Ursache war als „plausibel“ bezeichnet, nicht nachgewiesen.
3. Die Regeln haben sich seitdem geändert, unter anderem durch AP3 und FT1.

| Spielstand | Rangprüfung | ohne Stiftung | stiftet immer | Unterschied | Steuer |
|---|---|---:|---:|---:|---:|
| 09.12. (`8803fc64`) | alle 10 Tage | Tag 390 | Tag 400 | 10 Tage | −5,5 % |
| 09.12. (`8803fc64`) | täglich | Tag 384 | Tag 391 | **7 Tage** | −5,6 % |
| heute (`44ba49c`) | alle 10 Tage | Tag 440 | Tag 500 | 60 Tage | −7,7 % |
| heute (`44ba49c`) | täglich | Tag 432 | Tag 496 | **64 Tage** | −8,1 % |

Alle Unterschiede in dieser Tabelle sind Gesamtdifferenzen, also Eigenwirkung und Opportunitätskosten zusammen. Abschnitt 4 trennt sie annähernd. Welche der seit dem 09.12. geänderten Regeln die Opportunitätskosten vergrößert, ist **nicht untersucht**.

### Nachtrag 26.12.2026: Eigenwirkung streng isoliert

Kauf- und Zahlungsplan aus dem Lauf ohne Wachstumswirkung (7 Tagessteuern, Zugang ab Bezahlung), dann **dieselben Zeilen** 600 Tage lang täglich ausgewertet: ohne Stiftungszeilen, mit heutiger Wirkung, mit 10 % Wachstum je gestiftetem Gebäude. Gründung 26.12.2026, heutige Regeln.

| Dorf und Spielweise | Einzahlung | Heutige Wirkung: Steuer / Bürger | Mit Wachstum: Steuer | Mit Wachstum: Bürger Tag 200 / 400 / 600 | Tage mit weniger Bürgern, Haushalten oder Rang |
| --- | --- | --- | --- | --- | --- |
| Kornkammer, Regelmäßig | 1.237.337 | +238 / 0 | +91.544 (5,3 %) | +23 / +137 / +164 | 0 |
| Werkbank, Regelmäßig | 1.076.827 | +249 / 0 | +84.549 (5,7 %) | +26 / +125 / +162 | 0 |
| Tor zur Welt, Regelmäßig | 1.231.856 | +245 / 0 | +79.658 (4,8 %) | +33 / +103 / +145 | 0 |
| Kornkammer, Optimierer | 1.178.922 | +223 / 0 | +80.823 (5,0 %) | +27 / +125 / +155 | 0 |
| Kornkammer, Gelegenheit | 1.260.455 | +715 / 0 | +76.343 (5,1 %) | +30 / +104 / +165 | 0 |
| Kornkammer, Sparsam | 53.246 | +36 / 0 | +3.484 (0,4 %) | +3 / +7 / +10 | 0 |

- **Heutige Regel:** Die Eigenwirkung ist nicht negativ, aber in Steuer und Einwohnern praktisch null. Weniger Krankheit und der günstigere Kontor sind hier nur über die Steuer bzw. gar nicht erfasst.
- **Beschlossene Regel:** K1 (Abschnitt 8.4) ist in allen sechs Läufen erfüllt, der Nutzen ist im Dorf sichtbar.
- **Weiter Annahme:** Der Bonus zählt als zusätzliche Dorfstunden, wie bei den Begegnungen. Diese Stelle ist nicht beschlossen. Nicht gerechnet sind Nahrungskopplung, andere Gründungszeiten und weitere Satzungen.
- Die Auswertung sieht Käufe am selben Zeitpunkt schon mit; gegenüber dem Lauf weicht das an 4 bis 12 von 600 Tagen ab, in allen drei Fassungen gleich. [Skript](validierung/stiftung-eigenwirkung_2026-12-26.patch), zusammen mit dem [R1-Patch](validierung/stiftung-r1-kurzlauf_2026-12-26.patch).

## 4. Zerlegung

Kornkammer, Bauernsatzung, „Regelmäßig“, 600 Tage, heutige Regeln, Rang täglich. Jede Zeile ist die Differenz zweier Läufe, bei denen gezielt nur die genannte Einstellung geändert wurde. **Zahlungen und Käufe sind dabei nicht exakt gleich**, weil sie auf die geänderte Regel reagieren. Die Zerlegung ist deshalb eine Annäherung, auch wenn sie sich rechnerisch ohne Rest addiert.

| Bestandteil | Art | Vergleich | Steuer | Hansestadt |
|---|---|---|---:|---:|
| Material (30 Holz, 20 Stein je Stufe) | Kosten in Material | nur Material gegen nie | +813 | 0 Tage |
| **Geld fehlt bei anderen Käufen** | **Opportunitätskosten**, annähernd | Zahlung ohne Wirkung gegen nur Material | **−146.255** | **+64 Tage** |
| Wirkung der Stiftung | **Placebo-Differenz**, nicht streng isoliert | mit Wirkung gegen ohne Wirkung | +373 | 0 Tage |
| **Summe** | Gesamtdifferenz | stiftet immer gegen nie | **−145.069** | **+64 Tage** |

**Die Kontrolle ohne Wirkung ist eine annähernde Placebo-Kontrolle:**

| Lauf | Einzahlung in 600 Tagen |
|---|---:|
| mit Stiftungswirkung | 908.145 Mark |
| Placebo ohne Wirkung | 907.745 Mark |
| Unterschied | 400 Mark |

- **Grund für den Unterschied:** Der Preis einer Stufe hängt von der Tagessteuer ab, und Käufe verschieben sich leicht.
- **Was der Vergleich leistet:** Er ist ein guter Hinweis darauf, dass die 64 Tage aus den gebundenen Mitteln entstehen und nicht aus einer wachstumsschädlichen Eigenwirkung.
- **Was er nicht leistet:** 373 Mark Steuer und 273 Mark Kontorersparnis sind bisherige Placebo-Differenzen, noch keine streng isolierten Messwerte der Eigenwirkung.
- **Strenger Nachweis:** erst mit dem festen Kauf- und Zahlungsplan aus Abschnitt 8.1.

**Direkte Kosten:** 908.145 Mark Einzahlung und 925 Mark Kontor in 68 Stufen. Dazu entfallen 4.822 Mark Ankauf, weil das Material nicht mehr übrig ist.

**Opportunitätskosten:** Die entgangene Steuer geht nach diesem Vergleich auf spätere Käufe zurück. Der Dom ist an Tag 412 statt 333 vollendet, die Universität an Tag 490 statt 373, der Klostergarten an Tag 589 statt 423.

**Bisherige Placebo-Differenz in Mark:** 373 Mark mehr Steuer und 273 Mark weniger Kontorkosten, zusammen 646 Mark oder 0,07 % der Einzahlung. Wirkt nur das Spital, tritt dieselbe Steuerdifferenz auf. Das ist weder ein streng isolierter Wert der Eigenwirkung noch der ganze Nutzen, siehe Abschnitt 6.

**Langfristig (Gesamtdifferenz, nach der annähernden Kontrolle fast ganz Opportunitätskosten):**

| Tag | Bürger ohne | Bürger mit | Steuerrückstand seit Beginn |
|---:|---:|---:|---:|
| 400 | 2.285 | 2.256 | −28.868 |
| 500 | 2.803 | 2.511 | −81.564 |
| 600 | 3.113 | 2.961 | −145.069 |
| 700 | 3.445 | 3.433 | −166.218 |
| 750 | 3.613 | 3.613 | −166.251 |
| 900 | 4.131 | 4.131 | −166.138 |

Der Rückstand an Bürgern ist nach rund 750 Tagen aufgeholt, die entgangene Steuer nicht. Im Lauf über 900 Tage zahlt der Spieler 2.047.860 Mark in Stiftungen. Ohne Stiftungen verfallen dort 80,6 % der Einnahmen, mit Stiftungen 24,8 %.

## 5. Spielweisen und Vergleichsprofile

„Immer“ stiftet vor den Käufen die Hälfte des verfügbaren Geldes, „Überschuss“ erst danach. 600 Tage, heutige Regeln, Rang täglich.

| Dorf und Profil | Hansestadt: nie / immer / Überschuss | Steuer: immer | Steuer: Überschuss | Steuer: bisherige Placebo-Differenz (nicht streng isoliert) | Bürger Tag 600: immer |
|---|---|---:|---:|---:|---:|
| Kornkammer, Regelmäßig | 432 / 496 / 432 | −145.069 (−8,1 %) | −3.689 | +373 | −152 |
| Werkbank, Regelmäßig | 483 / 561 / 483 | −99.737 (−6,5 %) | −1.600 | +350 | −307 |
| Tor zur Welt, Regelmäßig | 491 / 558 / 491 | −116.614 (−6,7 %) | −2.629 | +905 | −317 |
| Kornkammer, Optimierer | 445 / 507 / 445 | −117.313 (−6,9 %) | −2.299 | +203 | −151 |
| Kornkammer, Vielspieler | 406 / 438 / 406 | −99.962 (−5,3 %) | −4.611 | +380 | −1 |
| Kornkammer, Gelegenheit | 513 / 513 / 513 | +824 (+0,1 %) | +824 | +824 | 0 |
| Kornkammer, Sparsam | nicht erreicht | +58 | +58 | +58 | 0 |

- Die „bisherige Placebo-Differenz“ vergleicht „immer“ mit der annähernden Placebo-Kontrolle. Zahlungen und Kauftage sind nicht exakt gleich, deshalb ist sie kein streng isolierter Wert der Eigenwirkung. Der Rest der Steuerdifferenz sind annähernd die Opportunitätskosten samt Material.
- Wer nur 20 % des verfügbaren Geldes vor den Käufen stiftet, verliert 32 Tage und 52.437 Mark (Kornkammer, Regelmäßig).
- Die Bürgerzahl liegt mit Wirkung an einzelnen Tagen unter der Kontrolle, meist um eine Person, einmal um 101 an genau einem Tag (Optimierer, Tag 594). Grund sind um einige Tage verschobene Käufe. Ein Nachweis „nie negativ“ braucht deshalb einen festen Kaufplan.
- „Gelegenheit“ und „Sparsam“ kaufen im Modell keine Monumente. Deshalb haben sie hier keine messbaren Opportunitätskosten.
- Wie echte Spieler stiften, ist nicht gemessen.

## 6. Welchen Nutzen gibt es, und was erfasst das Modell?

### 6.1 Tatsächlich vorhandene Wirkungen

| Wirkung im heutigen Code | Folge im Spiel | In den Läufen gemessen | Offen |
|---|---|---|---|
| **Gesundheit:** Krankheitsrisiko je Haushalt zusätzlich ×0,85, solange das Spital gestiftet ist (`sickness.ts`) | weniger kranke Bewohner; Kranke zahlen an dem Tag keine Steuer und bleiben im dargestellten Dorfleben zu Hause (`resident-tax.ts`, `people.ts`) | nur der Steueranteil, 373 Mark als bisherige Placebo-Differenz; das Spital war 439 von 600 Tagen gestiftet | Zahl der vermiedenen Krankheitstage; Sichtbarkeit für Spieler |
| **Kontorpreise:** zusätzlich ×0,85, solange die Waage gestiftet ist (`stiftung.ts`) | Holz und Stein billiger, auch für Baustellen | 273 Mark als bisherige Placebo-Differenz; die Waage war 480 von 600 Tagen gestiftet | Nutzen für Dörfer, die viel am Kontor kaufen, etwa an der Küste |
| **Wachstum** | heute keine direkte Wirkung, weder positiv noch negativ | – | erst mit der beschlossenen Regel (P2-B13) |

Eine weitere spielmechanische Wirkung wurde im Code nicht gefunden. Bürgerwerk, Aufträge und Chronik zählen Stiftungen ausdrücklich nicht mit.

**Für vermiedene Krankheit gibt es keinen Geldwert über die Steuer hinaus.** Dieses Dokument setzt keinen an. Die 0,07 % aus Abschnitt 4 beschreiben deshalb nur den in Mark messbaren Teil im annähernden Placebovergleich, nicht den gesamten Nutzen.

### 6.2 Modellgrenzen

| Berücksichtigt | Nicht oder abweichend |
|---|---|
| Einzahlung, Material, Kontor, Ankauf | **Ehrenämter** kosten im Modell weiter Geld; seit FT2-1 sind sie kostenlos |
| Krankheitsrisiko in der Steuer | **Marktverkäufe** fehlen als Einnahme |
| Kontorpreis der Waage | Schalterdaten der echten Karten: Das Modell rechnet Gemeindebauten und Stiftungen ab Gründung |
| Baustellen-Vorrang, Vorrat, Öffnungspause | Speicher 3 (FT2-4) kauft das Modell nicht gezielt |
| Monumentraten nach D15, AP3 und FT1 | Nutzen, der sich nicht in Geld, Bürgern oder Rang zeigt, etwa weniger kranke Bewohner im Bild |

Diese Lücken können die Größe der Zahlen verändern. Der Hinweis der Placebo-Kontrolle auf das gebundene Geld als Ursache stammt aus demselben Modell und teilt diese Grenzen.

## 7. Bewertung nach Designziel 3

**Maßstab ist allein die Klarstellung vom 24.12.2026.** Die frühere Fassung dieses Abschnitts stellte zwei Lesarten zur Wahl. Das ist entschieden: Es zählt die Eigenwirkung.

| Teil von Designziel 3 | Stand für die heutige Regel |
|---|---|
| a) echte positive spielmechanische Wirkung | Dem Grunde nach **vorhanden**: weniger Krankheit, günstigerer Kontor. Ob sie stark genug ist, um spürbar zu sein, ist offen. |
| b) eigene Wirkung bremst das Wachstum nicht | **Kein Hinweis auf eine negative Eigenwirkung.** Streng belegt ist das erst mit dem festen Kauf- und Zahlungsplan aus Abschnitt 8.1. |

**Davon getrennt:**

- **Opportunitätskosten:** zulässig und nach der annähernden Placebo-Kontrolle die Ursache der Verzögerung. Sie sind kein Verstoß, kein Mangel der Regel und kein Grund, sie zu sperren.
- **Strategische Attraktivität:** Ob sich Stiften gegenüber Monumenten lohnt, ist eine Bewertungsfrage. Eine wenig attraktive Ausgabe verletzt Designziel 3 nicht allein deshalb.
- **Offen bleibt die Größenordnung des Nutzens.** Designziel 3 verlangt ihn „erlebbar“. Diese Frage beantwortet die Folgevalidierung, nicht die Verzögerung um 64 Tage.

---

## 8. Untersuchungsauftrag

**Ziel:** Die am 10.12.2026 beschlossene Stiftung (P2-B11 bis B13) validieren. Eigenwirkung, Opportunitätskosten und Stärke des Nutzens werden getrennt gemessen und getrennt berichtet.

**Keine Freigabe:** Der Auftrag erlaubt weder Implementierung noch Änderung von Spielregeln, Parametern oder Schaltern. Alles läuft in einer Wegwerfkopie.

### 8.1 Methode: So wird die Eigenwirkung isoliert

**Machbar ist das**, aber nur mit festem Plan. In den bisherigen Läufen reagieren Preis und Kauftage auf die Wirkung.

| Lauf | Zahlungen und Käufe | Stiftungswirkung |
|---|---|---|
| **N** – nie | frei, keine Stiftung | – |
| **K** – Kontrolle | frei, mit Stiftung | aus |
| **E** – Eigenwirkung | Beträge, Material und Tage aller Zahlungen und Käufe **aus K übernommen** | an |
| **W** – wirklich | frei, mit Stiftung | an |

| Größe | Berechnung |
|---|---|
| **Eigenwirkung** | E minus K |
| **Opportunitätskosten** (samt Material) | K minus N |
| **Folgewirkung**, weil der Nutzen andere Käufe ermöglicht | W minus E |
| **Gesamtdifferenz** | W minus N, zugleich die Summe der drei Zeilen |

- Der Plan stammt aus K, weil er dort ohne Wirkung bezahlbar war.
- Wäre ein Kauf in E trotzdem nicht möglich, wird der Lauf als ungültig gemeldet, nicht angepasst.
- Bei R1 wird die Wachstumswirkung wie beschlossen additiv je gestiftetem Gebäude gerechnet. Wo genau sie in die Wachstumsrechnung eingreift, ist nicht beschlossen und als Annahme auszuweisen.

**Vorarbeiten am Werkzeug:**

1. Ehrenämter ab Stichtag kostenlos rechnen (FT2-1).
2. Marktverkäufe als Einnahme mit benannter Annahme aufnehmen.
3. Rang täglich prüfen.
4. Schalter für Preis, Zugang und Wachstumswirkung, nur im Simulationswerkzeug.
5. Festen Plan einlesen können (Lauf E). Der feste Kaufplan ist seit dem 10.12.2026 als Messregel beschlossen.
6. Krankheit ausgeben: erwartete kranke Haushalte je Tag aus `sickChance`.
7. Kontrolllauf: Mit ausgeschalteten Zusätzen müssen die Zahlen aus Abschnitt 3 und 4 exakt wieder herauskommen.

### 8.2 Vergleichsläufe

| Kürzel | Regel |
|---|---|
| R0 | heutige Regel |
| R1 | **beschlossene Variante:** 7 Tagessteuern, Zugang ab Bezahlung, +10 % Wachstum je gestiftetem Gebäude. Annahme: ×0,85 auf Krankheit und Kontor bleibt; der genaue Umfang von P2-B14 ist nicht belegt |
| R1a | Vergleich: wie R1, aber 4 Tagessteuern (trennt Preis und Wirkung) |
| R1b | Vergleich: wie R1, aber Zugang wie heute (trennt den früheren Zugang) |

**Spielweisen je Regelstand:** nie · immer (50 % vor den Käufen) · 20 % vor den Käufen · nur Überschuss · nur Spital · nur Waage. Zu jeder stiftenden Spielweise gehören die Läufe K, E und W.
**Einzelwirkungen:** in R1 je ein Lauf E nur mit Wachstum, nur mit Gesundheit, nur mit Kontorpreis.

| Block | Umfang |
|---|---|
| A Kern | 3 Basisstandorte × 4 Satzungen, Profil „Regelmäßig“, alle Regelstände und Spielweisen |
| B Profile | Gelegenheit, Optimierer, Vielspieler, Sparsam an 3 Standorten mit je einer Satzung |
| C Gründungszeit | vier Gründungstermine (Winter, Frühjahr, Sommer, Herbst), Kern ohne Satzungsvergleich |
| D Dauer | 900 Tage für alle Läufe, die an Tag 600 noch hinter N liegen |
| E Ursache | R0 mit AP3 und FT1 einzeln abgeschaltet, um den Sprung der Opportunitätskosten von 7 auf 64 Tage zu erklären |

### 8.3 Auszugebende Größen

Je Lauf an Tag 100, 200, 300, 400, 500, 600 und 900, die Größen für K1 und K2 zusätzlich täglich. Dazu die Tage jedes Rangs, die Fertigstellung aller Monumente und die Zerlegung nach 8.1.

| Bereich | Größen |
|---|---|
| Wachstum | Bürger, Haushalte, Rang |
| Gesundheit | Krankheitsrisiko, erwartete kranke Haushalte je Tag, vermiedene Krankheitstage seit Beginn |
| Kontor | gekaufte Mengen, bezahlter Preis, Ersparnis |
| Geld | Steuer je Tag und seit Beginn, Einzahlung, Material, Ankauf, Anteil verfallen |

Gesundheit und Wachstum werden in ihren eigenen Einheiten berichtet und **nicht in Mark umgerechnet**.

### 8.4 Abnahmekriterien

**Die Untersuchung ist vollständig, wenn:**

1. die Referenzwerte exakt reproduziert sind,
2. jede Zerlegung sich ohne Rest zur Gesamtdifferenz addiert,
3. zu jedem stiftenden Lauf K und E vorliegen,
4. ein zweiter Durchlauf dieselben Zahlen liefert,
5. Modelllücken und Annahmen je Tabelle genannt sind,
6. Ergebnisse je Dorf und Spielweise ausgewiesen sind, nicht nur im Mittel,
7. die fünf Fragen in 8.5 einzeln beantwortet oder als nicht beantwortbar begründet sind.

**Prüfung gegen Designziel 3 – nur Eigenwirkung (E minus K):**

| Nr. | Kriterium |
|---|---|
| K1 | Bürger, Haushalte und Rang liegen an keinem Tag unter der Kontrolle. Grenze null, tägliche Messung (Beschluss vom 10.12.2026). |
| K2 | Mindestens eine tatsächliche Wirkung auf Wachstum, Gesundheit oder Kontorpreise ist in jedem Lauf mit abgeschlossener Stiftung nachweisbar positiv. |

**Gesonderte Messung – kein Bestehenskriterium für Designziel 3:**

| Nr. | Größe |
|---|---|
| K3 | Opportunitätskosten je Spielweise (K minus N). **Erlaubt; eine Verzögerung führt nicht zum Nichtbestehen.** |
| K4 | Stärke des Nutzens je Wirkung in Spielgrößen, verglichen mit anderen Ausgaben zur selben Zeit, etwa Spital 2 oder einer Monumentstufe |
| K5 | Strategische Attraktivität: für welche Spielweisen und Entwicklungsphasen sich Stiften lohnen kann |

Es gibt keine selbst gesetzte Schwelle für „spürbar“. Der Bericht legt die Größenordnung offen und zieht daraus einen begründeten Befund. Die abschließende Bewertung trifft Stephan.

### 8.5 Fragen, die der Bericht beantworten muss

1. Lässt sich die Eigenwirkung bei gleichen Zahlungen und gleichem Kaufplan sauber isolieren?
2. Wie wirken die beschlossenen Regeln auf Wachstum, Gesundheit und Kontorpreise, einzeln und zusammen?
3. Wie groß sind die Opportunitätskosten gegenüber einer Spielweise ohne Stiftung?
4. Wie unterscheiden sich die Ergebnisse zwischen den Spielweisen?
5. Sind die Vorteile für Spieler spürbar und spielmechanisch relevant?

### 8.6 Wiederholen der Läufe aus diesem Dokument

- Ergebnisse aller 48 Läufe: [CSV](validierung/stiftung-designziel-3_2026-12-24.csv)
- Kontrollschalter und Startskript: [Patch](validierung/stiftung-designziel-3_2026-12-24.patch). Er gehört **nicht** in den Spielcode und wird nur in einer Wegwerfkopie angewendet.

```
git worktree add ../stiftung-lauf 44ba49c && cd ../stiftung-lauf
git apply <Pfad>/stiftung-designziel-3_2026-12-24.patch
SIM_OUT=/tmp npx tsx src/game/simulation/stiftung-lauf.ts neu_grain_farm_regelmaessig_immer_1
```

Der Name nennt Spielstand, Standort, Satzung, Profil, Spielweise und Rangraster. Spielweisen: `nie`, `immer`, `placebo` (Zahlung ohne Wirkung), `material`, `ueber`, `ueberplacebo`, `zwanzig`, `zwanzigplacebo`, `wspital`, `wwaage`. Das erste Feld ist nur eine Beschriftung. Längere Läufe: `TAGE=900`.
