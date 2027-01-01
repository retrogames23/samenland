# Wirtschaftsumbau – Abnahmematrix und Geldkreislauf

Stand 27.12.2026, Codestand `f6a7f72c`. Auftrag Stephan, 27.12.2026 (Abschlusssprint). Fortgeführt in [Zehn Designziele](zehn-designziele.md) und [Kaufwirkungsmatrix](kaufwirkungsmatrix.md). **Keine Abnahme, keine Regel geändert, nichts aktiviert.** Was nicht nachgewiesen ist, steht als offen.

**Nachtrag 30.12.2026:** E9 ist seit 29.12.2026 abgenommen, `e76ca6b3` mit #263 und #264 veröffentlicht. 0227 und 0228 sind zurückgestellt und nicht eingespielt ([Ablauf](versorgung-zurueckgestellt.md)). Neue Migrationen bekommen Nummern nach dem Journal auf `main`, zuletzt vergeben ist 0233. Stellen unten, die davon abweichen, beschreiben den Stand vom 27.12.

## 1. Ergebnis

- **Nahrung und Wachstum tragen im Modell.** Mit allen Regeln samt Nahrungskopplung erreichen gelegentliche, regelmäßige und viel spielende Schulzen an allen drei Standorten die Hansestadt. In keinem der 30 Läufe gab es einen Mangeltag, einen Rangverlust oder einen Kollaps.
- **Die Geldschwemme ist nicht gelöst.** Bei aktiven Spielern ist das Geld gebunden: 77 % ihrer Käufe gehen in Spital 1 und Waage 1, und beide bringen fast nichts. Bei Gelegenheitsspielern verfällt im Modell rund ein Drittel der Einnahmen.
- **Der Rest hängt an Stephans Entscheidungen (Abschnitt 6) und an Produktionstagen (Abschnitt 7),** nicht an fehlendem Code für beschlossene Regeln. Ausnahmen: die Stiftung (#254, fertig, wartet) und P2-B07 (braucht eine Migration, erst nach 0227).

## 2. Abnahmematrix

| Nr. | Kriterium der Designgrundsätze | Beleg heute | Stand |
| --- | --- | --- | --- |
| 1 | Nahrung, Gesundheit, Wohlstand real und verbunden | Nahrung begrenzt den Zuzug (nur `lab`, ab 05.01.). Wohlstand bestimmt die Steuer. Gesundheit senkt nur die Steuer; Nahrung wirkt noch nicht auf Gesundheit (E6 Stufe 2, zurückgestellt) | **teilweise** |
| 2 | Geschlossener Kreislauf Produktion, Bestand, Verbrauch, Lager, Handel | Rechenkern, Buchung und Erhaltungsprüfung fertig und getestet. Handel zwischen Dörfern fehlt (#109) | **teilweise**, öffentlich nicht aktiv |
| 3 | Jede Ausgabe mit positivem Effekt, ohne eigenen Schaden | Versorgung, Heiler, Backhaus, Erntedankhalle 2, Dom 4, Universität klar positiv. Waage 1, Geselle der Bauernmark, Hammerwerk ohne messbare Wirkung, Spital 1 fast ohne. Einige Bauten kosten einen Hausplatz (Abschnitt 4) | **nicht erfüllt** |
| 4 | Sinnvolle Investitionen früh und spät | Früh gut bis zu den Grundbauten, danach Lücke als Dorf. Spät tragen Dom 4 und Universität | **teilweise** |
| 5 | Geldschwemme strukturell gelöst | Abschnitt 3 | **nicht erfüllt** |
| 6 | Alle drei Standorttypen erreichen die Hansestadt | 21 Läufe mit gelegentlichem, regelmäßigem oder viel Spiel: Tag 440 bis 580, Kornland zuerst. Wer die Truhe nie ausbaut, ist an Tag 800 Handelsstadt | **im Modell erfüllt**, live offen |
| 7 | Keine Bestrafung, kein Kollaps | Nie eingeloggt: 32 Haushalte bleiben 730 Tage stabil. Ab Tag 150 abwesend: Hansestadt trotzdem, 60 bis 90 Tage später | **im Modell erfüllt**, live offen |
| 8 | Belege aus Simulation und echten Daten | Simulation vollständig, echte Daten für Geld und Marktverkauf (Abschnitt 3), für die Kopplung erst ab 05.01. | **teilweise** |

## 3. Geldkreislauf

### Echte Daten, 14 Tage bis 27.12.2026

Nur gelesen, nur Summen. Öffentliche Dörfer älter als 15 Tage. „Aktiv“ sind 111 Dörfer, alle in der Größe „Dorf“.

| | Mark | Anteil |
| --- | --- | --- |
| Steuer | 411.412 | 82 % der Einnahmen |
| Mitgift | 21.725 | 4 % |
| übrige Einnahmen (Aufgaben, Markt, Besuche, Wunder) | 69.639 | 14 % |
| Käufe | 437.533 | 87 % der Einnahmen |
| davon Raten für Spital und Waage | 336.912 | **77 % der Käufe** |
| sonstige Ausgaben | 17.525 | 3 % |
| verfallen oder geraubt | 29.646 | 6 % der Einnahmen |

- 84 Dörfer zahlen an Spital oder Waage, 70 haben Spital 1 begonnen, 22 Waage 1. Fünf Bauten sind bezahlt. Stiftungen gibt es noch keine.
- 27 nicht aktive Dörfer verlieren 22 % ihrer Einnahmen; 11 von ihnen haben in dieser Zeit nichts gekauft.
- **Der geringe Verfall belegt keine Lösung.** Fiele Spital und Waage als Ziel weg, hätte das Dorf derzeit kaum etwas anderes zu kaufen.

### Modell mit allen Regeln

Bestandsdorf mit Kopplung ab dem 09.01.2027 und Neugründungen, bis zur Hansestadt. Verfall in Prozent der Einnahmen.

| Spielweise | Hansestadt (Tag) | Verfall gesamt | als Dorf | als Kleinstadt | als Handelsstadt | Anteil Stiftungen an den Ausgaben |
| --- | --- | --- | --- | --- | --- | --- |
| Regelmäßig | 480–560 | 3–10 % | 15–34 % | 11–25 % | 0–1 % | 52–55 % |
| Vielspieler | 440–540 | 5–6 % | 28–31 % | 14–21 % | 0 % | 50–54 % |
| Gelegenheit (kauft im Modell keine Monumente) | 510–580 | 32–37 % | 30–39 % | 23–29 % | 37–40 % | 79–87 % |
| Abwesend ab Tag 150 | 550–620 | 93–94 % | 15–22 % | 76–81 % | 100 % | 14–30 % |
| Sparsam (baut die Truhe nie aus) | nicht in 800 Tagen | 87–88 % | 62–67 % | 85–86 % | 89–90 % | 56–57 % |
| Nie eingeloggt | nie, bleibt Weiler | 96–97 % | – | – | – | – |

**Zwei Folgerungen:**

1. **Geld verliert früh an Bedeutung.** Wer ab Tag 150 nie wiederkommt, gibt rund 1,0 bis 1,3 Mio. Mark weniger aus und wird nur 60 bis 90 Tage später Hansestadt. Die meisten späten Ausgaben beschleunigen also wenig. Das berührt auch Designziel 4 (Hansestadt als Entwicklungsziel, nicht als Zeitablauf).
2. **Die Steuer bestimmt fast alles:** 82 % der echten Einnahmen aktiver Dörfer, im Modell rund 98 %. Designziel 7 wollte damals das Gegenteil; seit der Fassung vom 30.12.2026 ist der Steueranteil kein Mangel mehr.

## 4. Was ein Kauf bringt

Dasselbe Dorf mit und ohne diesen einen Kauf, über 180 Tage. Zusätzliche Steuer in Mark je Tag, Spanne der drei Standorte. Alle Werte: [CSV](validierung/kaufwirkung_2026-12-27.csv).

| Kauf | Preis | Tag 75 (Dorf) | Tag 200 (Kleinstadt) | Tag 400 (Handelsstadt) |
| --- | --- | --- | --- | --- |
| Versorgungsbau (Jäger, Fischer, Kornspeicher u. a.) | 100–450 | 235 bis 293 | 497 bis 595 | 933 bis 998 |
| Kräuterhütte | 90 | 47 bis 61 | 92 bis 104 | 144 bis 191 |
| Heiler | 550 | 54 bis 69 | 98 bis 109 | 151 bis 197 |
| Badestube, Beginenhof | 700, 900 | 45 bis 62 | 87 bis 115 | 141 bis 192 |
| Backhaus | 260 | 23 bis 29 | 101 bis 114 | 161 bis 203 |
| Backhaus 3 | 900 | – | 66 bis 76 | 97 bis 142 |
| Erntedankhalle 2 (Kornland) | 6.000 | – | 148 | 248 |
| Dom 4, ohne die Stufen davor | 49.000 | – | – | 268 bis 317 |
| Universität 1 | 24.500 | – | – | 50 bis 65 |
| Tanzhaus 1 | 5.000 | – | 1 bis 11 | 3 bis 23 |
| Spital 1 | 10.000 | 1 | 1 | 1 |
| Waage 1 | 12.000 | 0 | 0 | 0 |
| Dom 2, 3 und 5; Börse 1 | 24.500–56.000 | – | – | 0 |
| Geselle der Bauernmark | 250 | −1 bis 0 | −1 bis 0 | −1 bis 2 |

- **Werte unter etwa 20 Mark, die bei vielen Bauten gleich sind, stammen vom Bauplatz,** nicht vom Bau: Er verschiebt ein einzelnes Haus. Das kann auch leicht negativ sein, gemessen höchstens 0,6 % der Steuer. Nach dem Wortlaut von Ziel 3 ist das ein Verstoß.
- **Ab der Kleinstadt sind die Bürgerwerke ausgeschöpft** (höchstens 20). Schule, Stadtturm und ähnliche Bauten erhöhen die Steuer dann nicht mehr.
- **Nicht in der Tabelle, weil nicht in der Steuer:** Kontorpreis (Waage 1: −15 %), Holz- und Steinlager (Speicher 2 und 3 je +150), seltenere Brände, kürzere Bauzeiten, Rangvoraussetzungen. „Null“ heißt hier: keine Wirkung auf Steuer, Haushalte und Krankheit.
- Gerechnet ohne Nahrungskopplung.

### Gemessene Varianten für Spital und Waage

Wegwerfkopien, nichts übernommen. Zusätzliche Steuer in Mark je Tag, Kornland. [CSV](validierung/kaufwirkung-varianten_2026-12-27.csv), Patches: [A](validierung/kaufwirkung-wohlstand2_2026-12-27.patch), [B](validierung/kaufwirkung-buergerwerke_2026-12-27.patch).

| Bau | Preis | heute: Dorf / Kleinstadt / Handelsstadt | A: +2 Wohlstand je Stufe, zusätzlich zur Obergrenze | B: zwei Bürgerwerke je Stufe |
| --- | --- | --- | --- | --- |
| Spital 1 | 10.000 | 1 / 1 / 1 | **28 / 41 / 60** | 39 / 1 / – |
| Waage 1 | 12.000 | 0 / 0 / 0 | **27 / 44 / 50** | 37 / 0 / – |
| Spital 2 | 18.000 | – / 1 / 1 | **– / 49 / 51** | – / 0 / – |
| Waage 2 | 18.000 | – / 0 / 0 | **– / 40 / 55** | – / 0 / – |
| Spital 3 | 22.000 | – / – / 0 | **– / – / 55** | nicht gerechnet |

A folgt dem Muster der Universität (D15) und trägt in jedem Rang; die Kosten kommen in 170 bis 450 Tagen wieder herein. B verpufft ab der Kleinstadt. Das gilt genauso für Windmühlenreihe und Hammerwerk: Zwei Bürgerwerke ändern dort nichts.

## 5. Restumfang je Paket

| Paket | Was fehlt | Art |
| --- | --- | --- |
| FT1/AP3 | nichts am Code. 0 von 1.172 Steuerquittungen seit dem 18.12. weichen ab, also rechnet die Produktion Haushalte und Steuer genau nach diesen Regeln | Abnahme |
| FT2-1 | erster kostenloser Titel | Produktionsnachweis, erst ab Kleinstadt |
| FT2-2 | nichts mehr. Seit dem 20.12.: 123 große und 22 kleine Verkäufe mit den vorgesehenen Beträgen, samstags doppelt, keiner doppelt gebucht. Die Größe ist nicht für jedes Dorf einzeln nachgerechnet | Abnahme |
| FT2-3 | Nachprüfung ab 04.01., 08:00 UTC; Samstagslohn ab 09.01. | Produktionsnachweis |
| FT2-4 | erster Kauf von Speicher 3 | Produktionsnachweis, erst ab Kleinstadt |
| FT2-5 | Stichtag, Telefonprotokoll | Entscheidung |
| FT3 | `lab`-Nachweis (Schalterkante #264 veröffentlicht, E9 abgenommen) | Produktionsnachweis, Abnahme |
| FT4 | öffentliche Kopplung verschoben (31.12.2026), kein Termin | Freigaben, Produktionsnachweis |
| FT5 | Geselle der Bauernmark (echte Nahrung sichtbar: #263, veröffentlicht) | Entscheidung |
| Geldkreislauf | Abschnitt 6; Stiftung #254 (Migration vor dem Merge neu nummerieren, zuletzt vergeben ist 0233) | Entscheidungen |
| P2-B07 | Rangprüfung nur bei der ersten Rate. In allen Läufen ging nie ein Rang verloren, die Regel hätte dort nichts geändert. Änderung: eine Bedingung in `monument_deposit_price` (Rang nur prüfen, wenn die Rate die erste ist). Nummer erst nach 0227 und dessen Begleitmigration vergeben | Migration nach 0227 |

Das größte öffentliche Dorf hatte am 27.12. 408 Bürger und 152 Haushalte. Die Kleinstadt beginnt bei 500 und 220.

## 6. Offene Produktentscheidungen

Stand der Tabelle: 27.12.2026. **Entschieden von Stephan am 30.12.2026:** Nr. 1 und 2 zusammen als [Geldpaket](geldpaket.md); Nr. 4 und 5 je +1 Wohlstand; Nr. 3, 8 und 9 sind spätere, eigene Pakete. Umgesetzt im PR #286, nicht aktiv. Offen bleiben Nr. 7, 10 (nur der Preis) und 11.

| Nr. | Frage | Auswirkung | Vorschlag |
| --- | --- | --- | --- |
| 1 | **Nutzen von Spital und Waage?** | Hier steckt fast das ganze Geld aktiver Spieler. Varianten in Abschnitt 4 | A, mit eigenem Stichtag |
| 2 | **Stiftung mit 10 % Wachstum (#254)?** | Verfall aktiver Spieler fast null, Hansestadt 10 bis 40 Tage früher, aber zwei Drittel aller Ausgaben in einer einzigen Investition | ja, nach 1 und nach 0227 |
| 3 | **Bauten, die einen Hausplatz kosten?** | höchstens 0,6 % weniger Steuer, zeitweise 1 bis 4 Haushalte | **keine offene Frage:** Die Grenze ist seit dem 10.12.2026 null. Offene Arbeit am Dorfplan |
| 4 | **Geselle der Bauernmark (250 Mark)?** | heute keine messbare Wirkung. Mit einem Bürgerwerk als Dorf +14 bis +20 Mark am Tag, später null | ein Bürgerwerk |
| 5 | **Windmühlenreihe und Hammerwerk (je 700)?** | keine eigene Steuerwirkung; Bürgerwerke helfen nicht | Richtung vorgeben, dann messen |
| 6 | **Winterpause im Sommer gegründeter Dörfer?** | Kein Zuzug von Ende Oktober bis Anfang Februar, 92 bis 103 Tage; ein Kornland-Dorf blieb vier Haushalte vor der Kleinstadt stehen. Hansestadt an Tag 510 bis 560 | belassen: die beschlossene Regel, kein Mangel |
| 7 | **Steueranteil von 82 %?** | widerspricht Designziel 7, größere Einnahmen aus Handel oder Produktion wären eine neue Regel | nach dem 09.01. als eigenes Paket |
| 8 | **Gehört Handel zwischen Dörfern (#109) zum Abschluss?** | wenn ja, bleibt Kriterium 2 bis dahin offen | Stephan |
| 9 | **Nahrung → Krankheit (E6 Stufe 2)?** | ohne sie bleibt Kriterium 1 teilweise offen; Schwellen fehlen | nach der FT4-Abnahme |
| 10 | Zunftrang 3 (P2-B10): Preis, heute 800 | kein messbarer Nutzen | zusammen mit 4 |
| 11 | FT2-5: Stichtag | nur Anzeige | nach der FT2-3-Prüfung |

Die Frage zum Küstendorf ohne Nachbarn (Masterplan 3.7) ist durch Designziel 4 beantwortet: Ein einzelnes Dorf ohne geeignete Verbindung darf Kleinstadt bleiben.

## 7. Nur in der Produktion nachweisbar

| Ab | Nachweis |
| --- | --- |
| 04.01.2027, 08:00 UTC | FT2-3 Ortstag, Samstagslohn ab 09.01. (eigene Freigabe) |
| 05.01.2027 | erster gekoppelter Dorftag in `lab` (freigegeben, nur lesend) |
| 06.01.2027 | `lab`-Nachweis, frischer Export und Rechnung als Schranke vor dem Lauf (E9 ist seit 29.12.2026 abgenommen) |
| nach bestandener Schranke, bis 07.01., 00:00 UTC | Migrationen 0227 und 0228 (zurückgestellt, vorher wieder einreihen), danach Takt auf 5 Minuten, je eigene Freigabe |
| offen, der 09.01.2027 entfällt | erste öffentliche Versorgungstage |
| mit der ersten Kleinstadt | FT2-1-Titel, FT2-4, Monumente, spätes Spiel |
| nach dem ersten fertigen Gemeindebau | Stiftungen |

## 8. Grundlagen und Grenzen

- **Gesamtsimulation:** 30 Läufe, Gruppe `GESAMT` in `validierung.ts`, [CSV](validierung/gesamtsimulation_2026-12-27.csv). Bestand: gegründet 20.11.2026, Kopplung am 51. Dorftag. Neu: gegründet 10.01. und 10.07.2027 mit Schonfrist. Ohne Login: 730 Tage. Abwesend: regelmäßig bis Tag 150, danach nie wieder.
- Alle Regeln gelten im Modell ab der Gründung, auch bei den Bestandsdörfern vom 20.11.2026.
- Spielverhalten ist angenommen, zwei Nachbarn in 40 Feldern, Normaljahr, ohne Hochwasser. Missjahre stehen im [Messbericht zu FT4](ft4-e1-abnahme.md). Rang alle zehn Tage gezählt.
- Der Kornspeicher ist in manchen Läufen kurz vor der Ernte leer; dann trägt das Mehl. Der Bedarf war an jedem Tag gedeckt.
- **Kaufwirkung:** `tsx src/game/simulation/kaufwirkung.ts <standort> <tag> [dauer]`. Ein Kauf einzeln; Wirkungen, die erst zusammen mit anderen entstehen, zeigt sie nicht.
- Die Summen aus der Produktion sind einmalig gelesen, keine Namen, Dörfer oder Rohdaten gespeichert.
