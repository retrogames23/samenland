# Stiftungen und Designziel 3: Prüfung und Untersuchungsauftrag

Stand 24.12.2026 · Spielcode `main` `44ba49c` · reine Offline-Simulation, keine Produktionsdaten · **keine Produktentscheidung**

Offener G0-Punkt im [Masterplan](MASTERPLAN_WIRTSCHAFT.md), Abschnitt 3.1a.

## 1. Ergebnis

- **Die Verzögerung ist ursächlich eine Folge des ausgegebenen Geldes.** Ein Kontrolllauf mit denselben Zahlungen, aber ohne jede Stiftungswirkung, erreicht die Hansestadt am selben Tag.
- **„Zehn Tage“ war ein Rasterwert.** Tagesgenau sind es nach den Regeln vom 09.12. sieben Tage.
- **Mit den heutigen Regeln ist der Nachteil deutlich größer:** 64 Tage und 8,1 % weniger Steuer in 600 Tagen, im selben Aufbau.
- **Der Nachteil trifft nur, wer vor seinen Käufen stiftet.** Wer nur Überschuss stiftet, verliert keinen Tag und höchstens 0,3 % Steuer.
- **Die Wirkung der Stiftung ist positiv, aber winzig:** 373 Mark mehr Steuer für 908.145 Mark Einzahlung. Die aufgelaufene Steuer lag in keinem Lauf unter der Kontrolle ohne Wirkung.
- **Es gibt bereits einen Beschluss zur Abhilfe.** Am 10.12.2026 wurden Preis, Zugang, Wachstumswirkung und eine Zwischenpause beschlossen (P2-B11 bis B15, [Register](wirtschaft-beschlussregister.md)). Nichts davon ist gebaut. Die beschlossene Kombination ist nicht gerechnet.

## 2. Geltende Regel und Beschlüsse

| Punkt | Auf `main` | Beschlossen am 10.12.2026 |
|---|---|---|
| Preis je Stufe | 4 Tagessteuern, dazu 30 Holz und 20 Stein | 7 Tagessteuern (B11) |
| Zugang | erste Gebäudestufe fertig gebaut | erste Gebäudestufe bezahlt (B12) |
| Wirkung | 14 Tage: Spital Krankheitsrisiko ×0,85, Waage Kontorpreise ×0,85 | zusätzlich 10 % Wachstum je gestiftetem Gebäude (B13) |
| Übergang | Stiftungen offen auf allen Karten seit 04.12.2026 | vorübergehende Pause (B15) |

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

Welche der seit dem 09.12. geänderten Regeln den Nachteil vergrößert, ist **nicht untersucht**.

## 4. Zerlegung

Kornkammer, Bauernsatzung, „Regelmäßig“, 600 Tage, heutige Regeln, Rang täglich. Jede Zeile ist die Differenz zweier Läufe, die sich nur in diesem Punkt unterscheiden.

| Bestandteil | Vergleich | Steuer | Hansestadt |
|---|---|---:|---:|
| Material (30 Holz, 20 Stein je Stufe) | nur Material gegen nie | +813 | 0 Tage |
| **Geld fehlt bei anderen Käufen** | Zahlung ohne Wirkung gegen nur Material | **−146.255** | **+64 Tage** |
| Wirkung der Stiftung | mit Wirkung gegen ohne Wirkung | +373 | 0 Tage |
| **Summe** | stiftet immer gegen nie | **−145.069** | **+64 Tage** |

**Direkte Kosten:** 908.145 Mark Einzahlung und 925 Mark Kontor in 68 Stufen. Dazu entfallen 4.822 Mark Ankauf, weil das Material nicht mehr übrig ist.

**Entgangene Steuer:** entsteht vollständig durch spätere Käufe. Der Dom ist an Tag 412 statt 333 vollendet, die Universität an Tag 490 statt 373, der Klostergarten an Tag 589 statt 423.

**Positive Wirkungen:** 373 Mark weniger Steuerausfall durch Krankheit, 273 Mark weniger Kontorkosten. Zusammen 0,07 % der Einzahlung. Die Spitalwirkung bringt die gesamte Steuerdifferenz.

**Langfristig:**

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

| Dorf und Profil | Hansestadt: nie / immer / Überschuss | Steuer: immer | Steuer: Überschuss | davon Wirkung | Bürger Tag 600: immer |
|---|---|---:|---:|---:|---:|
| Kornkammer, Regelmäßig | 432 / 496 / 432 | −145.069 (−8,1 %) | −3.689 | +373 | −152 |
| Werkbank, Regelmäßig | 483 / 561 / 483 | −99.737 (−6,5 %) | −1.600 | +350 | −307 |
| Tor zur Welt, Regelmäßig | 491 / 558 / 491 | −116.614 (−6,7 %) | −2.629 | +905 | −317 |
| Kornkammer, Optimierer | 445 / 507 / 445 | −117.313 (−6,9 %) | −2.299 | +203 | −151 |
| Kornkammer, Vielspieler | 406 / 438 / 406 | −99.962 (−5,3 %) | −4.611 | +380 | −1 |
| Kornkammer, Gelegenheit | 513 / 513 / 513 | +824 (+0,1 %) | +824 | +824 | 0 |
| Kornkammer, Sparsam | nicht erreicht | +58 | +58 | +58 | 0 |

- „davon Wirkung“ vergleicht „immer“ mit denselben Zahlungen ohne Wirkung.
- Wer nur 20 % des verfügbaren Geldes vor den Käufen stiftet, verliert 32 Tage und 52.437 Mark (Kornkammer, Regelmäßig).
- Die Bürgerzahl liegt mit Wirkung an einzelnen Tagen unter der Kontrolle, meist um eine Person, einmal um 101 an genau einem Tag (Optimierer, Tag 594). Grund sind um einige Tage verschobene Käufe. Ein Nachweis „nie negativ“ braucht deshalb einen festen Kaufplan.
- „Gelegenheit“ und „Sparsam“ kaufen im Modell keine Monumente. Deshalb fehlt ihnen das Geld nirgends.
- Wie echte Spieler stiften, ist nicht gemessen.

## 6. Berücksichtigt das Modell alle Wirkungen?

| Berücksichtigt | Nicht oder abweichend |
|---|---|
| Einzahlung, Material, Kontor, Ankauf | **Ehrenämter** kosten im Modell weiter Geld; seit FT2-1 sind sie kostenlos |
| Krankheitsrisiko in der Steuer | **Marktverkäufe** fehlen als Einnahme |
| Kontorpreis der Waage | Schalterdaten der echten Karten: Das Modell rechnet Gemeindebauten und Stiftungen ab Gründung |
| Baustellen-Vorrang, Vorrat, Öffnungspause | Speicher 3 (FT2-4) kauft das Modell nicht gezielt |
| Monumentraten nach D15, AP3 und FT1 | Nutzen, der sich nicht in Geld, Bürgern oder Rang zeigt, etwa weniger kranke Bewohner im Bild |

Die Richtung des Ergebnisses hängt daran nach heutigem Stand nicht, die Größe möglicherweise schon.

## 7. Worin der Konflikt besteht

Designziel 3 verlangt einen „konkreten, erlebbaren spielmechanischen Nutzen“, untersagt eine negative Wirkung auf das Wachstum und erlaubt zugleich unterschiedlich attraktive Investitionen.

| Lesart | Vergleich | Befund heute |
|---|---|---|
| A: Eigenwirkung | gleiche Ausgabe mit und ohne Wirkung | in der Summe nie negativ; Nutzen rund 0,07 % der Kosten |
| B: Gesamtwirkung | stiften gegen nicht stiften | negativ für alle, die vor den Käufen stiften |

- Am 09.12.2026 hat Stephan festgehalten, dass ein Nachteil gegenüber einer anderen Investition gewollte Strategie sein darf (Projektnotizen). Das spricht für Lesart A. Die Designgrundsätze vom 23.12. sind jünger und stehen höher.
- Auch unter Lesart A bleibt offen, ob ein so kleiner Nutzen „erlebbar“ ist oder ob die Stiftung eine Ausgabe ist, „die nur Geld aus dem System entfernt“.

**Beides entscheidet Stephan, nicht diese Untersuchung.**

---

## 8. Untersuchungsauftrag

**Ziel:** Feststellen, ob die am 10.12.2026 beschlossene Stiftung (B11 bis B13) Designziel 3 erfüllt, und wie groß der Verstoß der heutigen Regel ist. Reine Simulation; kein Spielcode, keine Aktivierung, keine Auswahl.

### 8.1 Vorarbeiten am Werkzeug

1. Ehrenämter ab Stichtag kostenlos rechnen (FT2-1).
2. Marktverkäufe als Einnahme mit benannter Annahme aufnehmen.
3. Rang täglich prüfen.
4. Schalter für Preis, Zugang und Wachstumswirkung, nur im Simulationswerkzeug.
5. Fester Kaufplan: Käufe und Kauftage aus einem Referenzlauf übernehmen, damit die Eigenwirkung ohne verschobene Käufe messbar ist. So am 10.12.2026 als Messregel beschlossen.
6. Kontrolllauf: Mit ausgeschalteten Zusätzen müssen die Zahlen aus Abschnitt 3 und 4 exakt wieder herauskommen.

### 8.2 Vergleichsläufe

**Regelstände:**

| Kürzel | Regel |
|---|---|
| R0 | heutige Regel |
| R1 | beschlossen: 7 Tagessteuern, Zugang ab Bezahlung, +10 % je Gebäude, ×0,85 bleibt |
| R1a | wie R1, aber 4 Tagessteuern (trennt Preis und Wirkung) |
| R1b | wie R1, aber Zugang wie heute (trennt den früheren Zugang) |

**Spielweisen je Regelstand:** nie · immer (50 % vor den Käufen) · 20 % vor den Käufen · nur Überschuss · nur Spital · nur Waage.
**Kontrollen:** gleiche Zahlung ohne Wirkung zu jeder stiftenden Spielweise; zusätzlich nur Material ohne Zahlung.

| Block | Umfang |
|---|---|
| A Kern | 3 Basisstandorte × 4 Satzungen, Profil „Regelmäßig“, alle Regelstände, Spielweisen und Kontrollen |
| B Profile | Gelegenheit, Optimierer, Vielspieler, Sparsam an 3 Standorten mit je einer Satzung |
| C Gründungszeit | vier Gründungstermine (Winter, Frühjahr, Sommer, Herbst), Kern ohne Satzungsvergleich |
| D Dauer | 900 Tage für alle Läufe mit negativem Ergebnis an Tag 600 |
| E Ursache | R0 mit AP3 und FT1 einzeln abgeschaltet, um den Sprung von 7 auf 64 Tage zu erklären |

### 8.3 Auszugebende Größen

Je Lauf an Tag 100, 200, 300, 400, 500, 600 und 900: Bürger, Haushalte, Rang, Steuer je Tag und seit Beginn, Einzahlung, Material, Kontor, Ankauf, Anteil verfallen. Dazu die Tage jedes Rangs, die Fertigstellung aller Monumente und die Zerlegung nach Abschnitt 4.

### 8.4 Abnahmekriterien

**Die Untersuchung ist vollständig, wenn:**

1. die Referenzwerte exakt reproduziert sind,
2. jede Zerlegung sich ohne Rest zur Gesamtdifferenz addiert,
3. zu jedem stiftenden Lauf die Kontrolle ohne Wirkung vorliegt,
4. ein zweiter Durchlauf dieselben Zahlen liefert,
5. Modelllücken und Annahmen je Tabelle genannt sind,
6. Ergebnisse je Dorf und Spielweise ausgewiesen sind, nicht nur im Mittel.

**Die Regel wird gemessen an:**

| Nr. | Kriterium | Herkunft |
|---|---|---|
| K1 | Eigenwirkung auf Bürger, Haushalte, Rang und Steuer bei festem Kaufplan an keinem Tag negativ | Designziel 3; Grenze null, tägliche Messung: Beschluss 10.12.2026 |
| K2 | Eigenwirkung in jedem Lauf mit abgeschlossener Stiftung größer als null | Designziel 3 |
| K3 | Gesamtwirkung auf das Wachstum je Spielweise ausgewiesen | Designziel 3; **ob sie negativ sein darf, entscheidet Stephan** |
| K4 | Größe des Nutzens im Verhältnis zum Preis ausgewiesen | Designziel 3; **ab wann er „erlebbar“ ist, entscheidet Stephan** |
| K5 | kein Nachteil für Dörfer, die nie stiften | Designziel 1 |

Es gibt keine selbst gesetzte Toleranz. Fehlt die Entscheidung zu K3 oder K4, lautet das Ergebnis „gemessen, nicht bewertet“.

### 8.5 Wiederholen der Läufe aus diesem Dokument

- Ergebnisse aller 48 Läufe: [CSV](validierung/stiftung-designziel-3_2026-12-24.csv)
- Kontrollschalter und Startskript: [Patch](validierung/stiftung-designziel-3_2026-12-24.patch). Er gehört **nicht** in den Spielcode und wird nur in einer Wegwerfkopie angewendet.

```
git worktree add ../stiftung-lauf 44ba49c && cd ../stiftung-lauf
git apply <Pfad>/stiftung-designziel-3_2026-12-24.patch
SIM_OUT=/tmp npx tsx src/game/simulation/stiftung-lauf.ts neu_grain_farm_regelmaessig_immer_1
```

Der Name nennt Spielstand, Standort, Satzung, Profil, Spielweise und Rangraster. Spielweisen: `nie`, `immer`, `placebo` (Zahlung ohne Wirkung), `material`, `ueber`, `ueberplacebo`, `zwanzig`, `zwanzigplacebo`, `wspital`, `wwaage`. Das erste Feld ist nur eine Beschriftung. Längere Läufe: `TAGE=900`.
