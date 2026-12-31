# Die zehn Designziele – Stand, Bestehenskriterien, Restarbeit

Stand 27.12.2026, gemessen auf `main` `d44fb969` (seit dem 28.12.2026 `1618568d`, Spielcode unverändert), im Spiel `f6a7f72c`. Auftrag Stephan, 27.12.2026. **Kein Ziel ist abgenommen.** Wortlaut der Ziele: [Designgrundsätze](WIRTSCHAFT_DESIGNGRUNDSAETZE.md). Messwerte: [Abnahmematrix](wirtschaftsumbau-abnahmematrix.md), Käufe im Einzelnen: [Kaufwirkungsmatrix](kaufwirkungsmatrix.md).

„Aktiv“ heißt: auf öffentlichen Karten wirksam. „Kopplung“ ist die Verbindung von Nahrung und Zuzug (FT4 E1): gemergt, eingespielt bis 0226, veröffentlicht, noch nirgends aktiv; `lab` wird es am 05.01.2027. Für öffentliche Karten fehlen die zurückgestellte Migration 0227 und damit der Stichtag; E9 ist seit 29.12.2026 abgenommen. Veröffentlicht ist seit 30.12.2026 `35a4477e`; die Messwerte unten gelten für den genannten Codestand.

## 1. Übersicht

| Ziel | Beschlossen | Im Code auf `main` | Eingespielt und veröffentlicht | Aktiv | Simulation | Echte Daten | Fehlt bis zur Abnahme |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 Das Dorf stirbt nie | ja; keine Vertreibung, 45 Tage Schonfrist; freiwillige Aufgabe bleibt möglich | ja | ja | ja; mit Kopplung erst `lab` | 30 Läufe: kein Mangeltag, kein Rangverlust; ohne Login 730 Tage stabil | keine zur Kopplung | Kopplung 30 Tage live ohne Mangeltag |
| 2 Nahrung, Gesundheit, Wohlstand echt | Zuzug an Nahrung; Krankheit bei Mangel (E6 Stufe 2) ohne Schwellen | Zuzug ja, E6 Stufe 2 nein | Zuzug ja | Wohlstand und Gesundheit wirken auf die Steuer; Nahrung nein | Nahrung bremst den Zuzug wie beschlossen | Steuer: 0 von 1.172 Quittungen abweichend | Kopplung live; Regel Nahrung → Gesundheit; Balken mit echten Werten |
| 3 Jede Ausgabe mit Nutzen | ja; Grenze für Haushaltsverlust ist null (10.12.2026) | teilweise | teilweise | teilweise | Zunftränge der Gelehrten, Hammerwerk und Windmühlenreihe ohne Wirkung; einige Bauten kosten zeitweise 1 bis 4 Haushalte | 77 % der Käufe in Spital und Waage | Abschnitt 3 und Entscheidungen |
| 4 Wachstum erreichbar | zwei Handelswege für die Hansestadt | ja | ja | ja | Hansestadt an Tag 440 bis 580 | größtes Dorf 408 Bürger, Kleinstadt noch keine | erste Kleinstadt und Handelsstadt live |
| 5 Standortgerechtigkeit | gleichwertig als Typ | ja | ja | ja | höchstens 100 Tage Abstand bei gleicher Spielweise | keine | Schwelle bestätigen, Vergleich mit echten Dörfern |
| 6 Geschlossene Ressourcenwirtschaft | ein Bestand je Ressource | Holz, Stein, Geld, Nahrung ja; Handel zwischen Dörfern nein | ja | Holz, Stein, Geld ja; Nahrung nein | Erhaltung täglich geprüft | Integritätsprüfung 26 × 0 | Kopplung live; Handelsregeln |
| 7 Geldschwemme beseitigt | an der Ursache, nicht durch Verfall; Steuern verdrängen andere Einnahmequellen nicht | Geldpaket (#286) offen | nein | nein | Verfall 3 bis 10 % aktiv, 32 bis 37 % Gelegenheit; mit #286 höchstens 0,5 % | aktiv 6 %, nicht aktiv 22 % | Regeln mit Nutzen aktiv, danach Neumessung |
| 8 Regelmäßig sinnvolle Entscheidungen | ja | teilweise | teilweise | teilweise | als Dorf nach den Grundbauten nur Spital und Waage | wie Modell | lohnender Kauf in jedem Rang |
| 9 Cozy statt Zwang | ja; Aktivität darf belohnt, Abwesenheit nicht bestraft werden | ja | ja | ja | ab Tag 150 abwesend: Hansestadt 60 bis 90 Tage später | keine | Kopplung live ohne Rückschritt |
| 10 Alle Spielweisen | Gelegenheit, regelmäßig, viel; nicht zwingend gleich schnell | ja | ja | ja | alle drei erreichen die Hansestadt | nur Summen, keine Spielweise zuordenbar | Verfall bei Gelegenheit senken |

**Klarstellungen von Stephan, 29.12.2026** (maßgeblich ist der Wortlaut in den [Designgrundsätzen](WIRTSCHAFT_DESIGNGRUNDSAETZE.md)):

- **Ziel 1:** Der Spieler darf sein Dorf jederzeit freiwillig aufgeben. Der Grundsatz schützt vor automatischem Verfall und Kollaps durch die Spielmechanik, nicht vor dieser bewussten Entscheidung.
- **Ziele 1, 9 und 10:** Aktivität darf belohnt werden, Abwesenheit darf nicht bestraft werden. Gelegenheitsspieler dürfen langsamer wachsen und Entwicklungsmöglichkeiten später erreichen. Längere Abwesenheit führt nicht zu automatischem Verfall, Rückschritt, Kollaps oder Verlust des Dorfes, und das Spiel verlangt keine tägliche Aktivität.
- **Ziel 7:** Steuern dürfen die wirtschaftliche Bedeutung aller anderen Einnahmequellen nicht verdrängen. Sie dürfen wichtig und verlässlich bleiben, daneben muss es mehrere tatsächlich relevante Einnahme- und Entwicklungsmöglichkeiten geben. Eine feste Prozentgrenze für den Steueranteil ist nicht beschlossen.

Stand, Messwerte und die Vorschläge in Abschnitt 2 sind dadurch unverändert.

## 2. Vorschlag für Bestehenskriterien

Messbar, von Stephan zu bestätigen. Zahlen mit * sind Vorschläge und nirgends beschlossen. Eine grüne CI oder ein einzelner Lauf genügt für kein Ziel.

| Ziel | Bestanden, wenn … | Heute |
| --- | --- | --- |
| 1 | in 30 Läufen und 30* Tagen Produktion kein Dorf Haushalte durch Mangel oder Abwesenheit verliert und kein gebuchter Tag fehlt | Simulation ja, Produktion offen |
| 2 | jeder angezeigte Wert aus der Rechnung stammt, die das Spiel benutzt, und jeder der drei Werte mindestens einen anderen verändert | nein: Balken Nahrung und Gesundheit zählen Punkte, Nahrung verändert die Gesundheit nicht |
| 3 | jeder käufliche Posten in der Kaufwirkungsmatrix eine echte Wirkung hat und kein Kauf an irgendeinem Tag die Zahl der Haushalte senkt (Grenze null, beschlossen) | nein |
| 4 | die Hansestadt für regelmäßiges Spiel an allen Standorten zwischen Tag 365* und 730* liegt und jeder spätere Rang länger dauert als der vorige | ja im Modell |
| 5 | der langsamste Standort bei gleicher Spielweise höchstens 20 %* länger braucht als der schnellste | Kornland–Küste 490 zu 560 Tage (14 %), beim Vielspieler Kornland–Hügelland 440 zu 540 (23 %): dort nicht erfüllt. Die Vorlage vom 09.12.2026 empfahl 35 %, damit wäre es erfüllt |
| 6 | je Ressource ein Bestand existiert, jede Bewegung gebucht ist und die Integritätsprüfung täglich 0 meldet | Nahrung noch nicht öffentlich |
| 7 | bei Gelegenheit, regelmäßig und viel höchstens 10 %* der Einnahmen verfallen und jeder Posten mit mehr als 10 %* der Ausgaben sich in höchstens 365* Tagen zurückzahlt oder einen anderen benannten Nutzen hat | nein |
| 8 | in jedem Rang immer mindestens zwei* bezahlbare Käufe mit echter Wirkung offen sind | nein, als Dorf und bei Gelegenheit nicht |
| 9 | nach 180* Tagen Abwesenheit kein Wert schlechter ist als am letzten Besuch, außer verfallenen Einnahmen | ja im Modell |
| 10 | die Kriterien 1, 3, 7 und 9 für alle drei Spielweisen gelten | nein, wegen 7 |

## 3. Offene Arbeit an beschlossenen Regeln

| Arbeit | Stand |
| --- | --- |
| P2-B07 Rang nur bei der ersten Rate | PR #266, bleibt ungemergt, bis die Datenbankregel freigegeben ist; Schritte im [Masterplan](MASTERPLAN_WIRTSCHAFT.md), Abschnitt G5 |
| Spital und Waage +2 Wohlstand je Stufe | PR #286, nicht aktiv. Gibt den Bauten Nutzen (Ziel 3); den Verfall (Ziel 7) senken im selben Paket Stiftung und dreifache Truhe (Migration 0235) |
| **Kein Kauf kostet einen Haushalt** (Grenze null) | späteres, eigenes Paket (Stephan, 30.12.2026). Gemessen: Bauten verdrängen zeitweise 1 bis 4 Haushalte, weil sie einen künftigen Hausplatz belegen. Vorschlag: [Platztausch](hausplatz-kaeufe.md), abgeschaltet, in unabhängiger Prüfung (PR #293), nicht freigegeben |
| **Balken Nahrung und Gesundheit** zeigen echte Werte oder entfallen (Beschluss 09.12.2026: keine rein dekorativen Kennzahlen) | offen, hängt an der Entscheidung zu den Zunfträngen in Abschnitt 4 |
| P2-B10 Zunftrang 3: Preis erhöhen | Höhe fehlt |
| P2-B11 bis B14 Stiftung | PR #286, Migration 0234, nicht aktiv; Winterfolge angenommen (Stephan, 30.12.2026) |
| E6 Stufe 2 | späteres, eigenes Paket (Stephan, 30.12.2026) |
| Handel zwischen Dörfern | späteres, eigenes Paket (Stephan, 30.12.2026) |

**Nicht begonnen und nach FT4 eingeordnet** (Beschluss 25.12.2026): P2-B02 Familiengrößen, P2-B04 Zuordnung nach Hausart, E2, E7.

## 4. FT5: Prüfung auf Pseudowerte

| Ressource | Verbindlicher Bestand | Anzeige und Wirkung |
| --- | --- | --- |
| Geld | gebuchte Zeilen, Truhe daraus gerechnet | gleich auf Server und Client |
| Holz, Stein | `resource_ledger`, nur anhängend | gleich |
| Nahrung | `versorgung_tage`, nur anhängend | Karte „Nahrung und Zuzug“ liest den gebuchten Stand |
| Alte Vorratskammer | entfernt (#239 bis #244) | kein Aufruf und keine Wirkungsaussage mehr im Spielcode |

**Neu gefunden:** Diese bezahlten Vorteile gibt es nur als Punkte auf den Balken. Sie verändern weder Nahrung noch Krankheit, Steuer oder Wachstum.

| Kauf | Versprochen | Echte Wirkung |
| --- | --- | --- |
| Gelehrte, Geselle (250) | +10 Gesundheit | **keine** |
| Gelehrte, Meister (800) | +20 Gesundheit | **keine** |
| Bauernmark, Geselle (250) | +10 Nahrung | mehr Platz im Getreidelager, erst mit der Kopplung und nur in Missjahren nützlich |
| Bauernmark, Meister (800) | +10 Nahrung, Mitgift | nur die Mitgift |
| Handel, Meister (800) | +10 Nahrung, Mitgift | nur die Mitgift |

Die Ehrenämter tragen dieselbe Art von Punkten, kosten aber seit dem 21.12.2026 nichts. Beim Handwerk ist die Wirkung echt: Der Geselle macht gekaufte Bauten 20 % schneller.

**Folge:** Die Balken lassen sich nicht einfach auf echte Werte umstellen, ohne diese bezahlten Vorteile sichtbar zu entwerten. Zuerst muss entschieden sein, was die Zunftränge stattdessen bewirken. **Entschieden am 30.12.2026:** Geselle in Bauernmark und Gelehrtenstadt und Meister in der Gelehrtenstadt bringen je +1 Wohlstand ([Geldpaket](geldpaket.md), nicht aktiv).

## 5. Vorbereitung ohne Regelentscheidung

### Nahrung → Gesundheit (E6 Stufe 2)

- **Technisch bereit:** Der Mangel jedes Dorftags ist gebucht (`ungedeckt`). `sickChance` ist die einzige Stelle, die Krankheit rechnet, für Karte und Steuer zugleich.
- **Befund:** Die Zuzugsregel verhindert Mangel, bevor er entsteht. In 30 Läufen gab es keinen einzigen Mangeltag. Eine reine Mangelregel wäre im Normaljahr nie sichtbar.
- **Offen:** Schwelle, Stärke, Dauer. Und ob stattdessen oder zusätzlich gute Versorgung die Gesundheit hebt; das wäre eine neue Regel.

### Handel zwischen Dörfern (#109)

- **#109 enthält keinen Handel.** Der Entwurf führt ein Kontobuch und einen fortgeschriebenen Kontostand im Hintergrund mit, als Grundlage für sichere Buchungen zwischen zwei Dörfern.
- Der Zweig ist 480 Commits hinter `main`. Seine Migration 0192 ist durch spätere ersetzt; sie muss auf den heutigen Stand neu aufgebaut und geprüft werden.
- **Offen bei Stephan:** Waren, Straßenpflicht, Preisbildung, Gebühren, Mengen, Dauer der Angebote. Ohne diese Regeln ist nur die Grundlage baubar.

### FT2-Nachweise

| Nachweis | Ab | Abfrage |
| --- | --- | --- |
| FT2-3 Ortstag | 04.01.2027, 08:00 UTC | `docs/sql/0217/nachpruefung.sql`, nur lesend, fertig |
| Samstagslohn | 09.01.2027 | dieselbe Abfrage |
| FT2-1 kostenloser Titel, FT2-4 Speicher 3 | erste Kleinstadt | [Abfragen vom 22.12.](nachpruefungen/Nachpruefung_0205_FT2-1_FT2-4_2026-12-22_Abfragen.md) |
