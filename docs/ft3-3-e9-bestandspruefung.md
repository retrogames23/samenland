# FT3-3 – Prüfplan Bestandsdörfer vor der Aktivierung (E9 an der realen Bestandsverteilung)

> **Stand 30.12.2026: E9 ist seit 29.12.2026 formal abgenommen,** für den 09.01.2027, 00:00 UTC, mit Einschränkungen (Abschnitt „Formale E9-Abnahme“). Offen bleibt die Schranke: Rechnung mit einem frischen Export vor dem Lauf von 0227. Alles darunter hält den Weg dorthin mit dem jeweiligen Datum fest.

Stand 24.12.2026 (FT3-3 P4, mit Stephans Klarstellung vom selben Tag). **Werkzeug und Abfragen sind fertig. E9 ist formal nicht abgenommen:** Der
maßgebliche Lauf mit einem frischen Export steht aus, und die Datenqualität ist nicht geklärt. Stufe 1 und Stufe 2 brauchen je eine eigene
Freigabe von Stephan. **Neuer Diagnoselauf vom 26.12.2026 unten.** **Für bestehende Dörfer gibt es derzeit keinen gültigen Nachweis:** Die frühere Aussage „rechnerisch erfüllt“ ist zurückgenommen
(Nachprüfung vom 24.12.2026, unten).

| Datum | Was | Stand |
| --- | --- | --- |
| 21.12.2026 | Plan und beide SQL-Dateien (PR #203) | in `main` |
| 21.12.2026 | Stufe 1 und Stufe 2 über Lovable, je mit Freigabe, nur lesend | ausgeführt, Export der Fassung 1, nicht im Repository |
| 22.12.2026 | Stufe 3 mit einmaligen Skripten außerhalb des Repositorys | ausgeführt; Entscheidungen Stephans unten |
| 24.12.2026 | P4: Export der Fassung 2, Werkzeug `scripts/e9-bestand`, Tests | dieser PR; keine Produktionsabfrage |
| 26.12.2026 | Stufe 1 und 2 neu gelesen (Export Fassung 2), Stufe 3 als Diagnose | ausgeführt; Abschnitt „Lauf vom 26.12.2026“ |
| 24.12.2026 | Nachprüfung: Beginn des ersten Versorgungstags und Kalender berichtigt, mit Regressionstests | dieser PR; kein neuer Export |

## Zweck

Stephan hat am 21.12.2026 entschieden: E9 bleibt (Bemessung A), auch für Bestandsdörfer. Die Simulation hat Bestandsdörfer
nur als ein Jahr alte Dörfer mit rund 1.856 Essern gerechnet (`docs/ft3-3-e9-neugruendungen.md`: höchstens 4 Mangeltage).
Vor der Aktivierung ist zu prüfen, ob das für die **realen** Dörfer gilt: kleine, mittlere und große, junge und alte.

## Zwei Prüfmaßstäbe (Klarstellung Stephan, 24.12.2026) – verbindlich

| | Bestehende Dörfer | Neugründungen |
| --- | --- | --- |
| Frage | Reicht E9, wenn die Versorgung für ein vorhandenes Dorf eingeschaltet wird? | Reicht E9 für ein Dorf, das danach gegründet wird? |
| Maßgebliche Zeit | **nur** die zulässigen Aktivierungszeiträume: 1. Dezember bis 28. Februar (Schaltjahr: 29.) und 1. Juni bis einschließlich 21. September | **alle zwölf** Gründungsmonate, unabhängig von den Aktivierungszeiträumen |
| Daten | Export der wirklichen Dörfer | Simulation wachsender Dörfer |
| Kriterium | kein Mangel allein durch die Startausstattung an einem zulässigen Tag | im Normaljahr kein Mangel ohne Wachstum, in allen zwölf Gründungsmonaten |
| Stand 24.12.2026 | **offen**: kein gültiger Nachweis, das Ergebnis hängt vom Stichtag ab | **nicht erfüllt: 36 von 168 Fällen E9-relevant bei Gründung am 4. des Monats im Jahr 2027**; an anderen Gründungstagen und in anderen Kalenderjahren 34 bis 45 |
| Nachweis | dieses Dokument, `scripts/e9-bestand` | `docs/ft3-3-e9-neugruendungen.md`, Abschnitt „Eigenständiger Nachweis“ |

Die beiden Nachweise ersetzen einander nicht.

### Verbindliches Kriterium für bestehende Dörfer

**In den zulässigen Aktivierungszeiträumen darf im Normaljahr kein bestehendes Dorf allein aufgrund seiner E9-Startausstattung in Mangel
geraten.** Das Werkzeug rechnet dafür jeden einzelnen zulässigen Tag eines Prüfzeitraums, je Dorf 365 Tage, ohne Wachstum und ohne Gäste.

- **Kalender:** wirkliche Kalendertage, Schalttage inbegriffen. Ohne Angabe umfasst der Prüfzeitraum zwei Jahre ab dem Tag nach dem Export.
- **Beginn:** Der erste Versorgungstag ist wie im Spiel (`ersterTag` in `versorgungstag.ts`) der am Stichtag laufende Dorftag. Er hat je nach Gründungsuhrzeit bis zu
  24 Stunden vor dem Stichtag begonnen. Die Startmenge richtet sich trotzdem nach dem Monat des Stichtags.
- **Uhrzeit:** Solange kein Stichtag feststeht, gilt 00:00 Uhr UTC. Ist er festgelegt, wird mit seiner Uhrzeit neu gerechnet (`--uhrzeit`).

Das Werkzeug meldet nur, ob das Kriterium **rechnerisch** erfüllt ist. **Solange die Datenqualität nicht ausreichend geklärt ist, darf E9 nicht als
formal bestanden bezeichnet werden.** Die formale Abnahme erteilt Stephan.

### Zwölf Monate: vollständige Diagnose

Die Untersuchung aller zwölf Startmonate bleibt unverändert Teil jeder Auswertung: Ergebnis je Monat, Unterschiede, Mängel, Ursache und Dauer.
Ergebnisse außerhalb der zulässigen Zeiträume sind für bestehende Dörfer **kein eigenständiges Abnahmehindernis**, weil dort nicht aktiviert werden
darf. Sie werden trotzdem immer ausgewiesen.

### Ursachen eines Mangels

Verglichen wird mit demselben Dorf, das ab dem Stichtag stehen bleibt. Die drei Ursachen gelten für beide Maßstäbe:

| Ursache | Bedingung | Folge |
| --- | --- | --- |
| Startausstattung | Auch das stehende Dorf hat mindestens denselben Mangel | zählt gegen E9, bei bestehenden Dörfern nur an zulässigen Tagen |
| nur Wachstum | Das stehende Dorf hätte keinen Mangel | FT4 (`docs/ft4-e1-vorgaben.md`), zählt nicht gegen E9 |
| Startausstattung und Wachstum | Das stehende Dorf hat Mangel, das gewachsene mehr | E9-relevant mit dem Teil, der auch ohne Wachstum fehlt (bei bestehenden Dörfern nur an zulässigen Tagen); der Rest ist ein FT4-Anteil |

Die vollständige Wachstumssimulation zeigt weiterhin alle tatsächlichen Mangelfälle. Bis FT4 haben sie keine Folgen im Spiel. Eine Toleranzgrenze gibt es nicht.

## Bisheriger Befund (Export vom 21.12.2026)

Vorläufig: gerechnet mit der gelockerten Steuerregel vom 22.12., die nur für diesen Export beschlossen ist. 271 Dörfer; eines ohne vollendeten Dorftag
ist nicht gerechnet. Nur Summen; Einzelwerte bleiben außerhalb des Repositorys.

### Frühere Rechnung: kein gültiger Nachweis

Die Rechnung mit dem Ergebnis „an keinem der 204 zulässigen Tage Mangel“ hatte zwei Fehler:

1. Sie ließ jedes Dorf um 00:00 Uhr UTC am Stichtag beginnen, nicht mit dem laufenden Dorftag.
2. Sie rechnete mit dem Kalender ab 2025. Der längere Winter bis zum 29. Februar 2028 fehlte.

### Diagnoselauf mit dem berichtigten Werkzeug (24.12.2026)

Derselbe alte Export, Stichtag jeweils 00:00 Uhr UTC, 407 zulässige Kalendertage vom 22.12.2026 bis 21.12.2028. **Das ist keine Abnahme und kein Nachweis**, sondern zeigt, dass es
auf den Stichtag ankommt. Dafür fehlen ein neuer Export, geklärte Daten und ein festgelegter Stichtag.

| Stichtag | Dörfer mit Mangel (von 271) | höchste Mangeltage | höchster Fehlbetrag (Mahlzeiten) |
| --- | --- | --- | --- |
| 1. Januar 2027 | 3 | 4 | 10,4 |
| 1. Februar 2027 | 1 | 2 | 0,6 |
| 1. Juni 2027 | 4 | 1 | 1,8 |
| 1. bis 5. Dezember 2027 | je 4 bis 9 | 5 | 76,7 |
| 1. Januar 2028 | 11 | 6 | 70,6 |
| 2. Januar 2028 | 3 | 4 | 10,4 |
| 1. Februar 2028 | 7 | 6 | 49,5 |
| 2. Februar 2028 | 1 | 2 | 0,6 |
| 1. Juni 2028 | 4 | 1 | 1,8 |
| alle übrigen 394 zulässigen Tage | 0 | – | – |

Eine zweite, neu geschriebene Tagesrechnung ohne den Rechenkern des Spiels stimmt in allen 110.297 Paaren aus Dorf und Stichtag überein (Dorfzustand und Parameter aus dem Spiel).

**Zwölf Monate (Diagnose, stehendes Dorf, 365 Tage), je Monat der nächste ab dem 22.12.2026.** Dörfer mit Mangel / ungedeckter Anteil am Jahresbedarf:

| Start am Ersten | E9-Tage | zulässig | Normaljahr | längster Mangel (Tage) | frühester Mangel (Tag) | mit Gästen | Missjahr 0,8 | Missjahr 0,5 | Start am Monatsletzten |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Jan 2027 | 88 | ja | 3 / 0,00 % | 4 | 149 | 19 / 0,01 % | 48 / 0,23 % | 63 / 1,42 % | 0 |
| Feb 2027 | 61 | ja | 1 / 0,00 % | 2 | 120 | 13 / 0,00 % | 49 / 0,21 % | 267 / 5,91 % | 0 |
| Mär 2027 | 35 | nein | 20 / 0,01 % | 8 | 86 | 23 / 0,01 % | 51 / 0,26 % | 271 / 19,39 % | 0 |
| Apr 2027 | 23 | nein | 9 / 0,00 % | 5 | 58 | 18 / 0,00 % | 51 / 0,16 % | 271 / 25,64 % | 0 |
| Mai 2027 | 11 | nein | 18 / 0,00 % | 5 | 28 | 22 / 0,00 % | 51 / 0,09 % | 271 / 31,86 % | 0 |
| Jun 2027 | 0 | ja | 4 / 0,00 % | 1 | 1 | 4 / 0,00 % | 261 / 1,10 % | 271 / 37,62 % | 0 |
| Jul 2027 | 0 | ja | 0 | – | – | 0 | 217 / 2,17 % | 271 / 37,69 % | 0 |
| Aug 2027 | 0 | ja | 0 | – | – | 0 | 241 / 3,61 % | 271 / 37,69 % | 0 |
| Sep 2027 | 0 | bis 21. | 0 | – | – | 0 | 256 / 5,48 % | 271 / 37,76 % | 203 / 1,38 % |
| Okt 2027 | 17 | nein | 0 | – | – | 0 | 261 / 5,76 % | 271 / 31,61 % | 261 / 6,63 % |
| Nov 2027 | 66 | nein | 1 / 0,00 % | 4 | 210 | 6 / 0,00 % | 53 / 0,61 % | 271 / 9,20 % | 59 / 1,05 % |
| Dez 2027 | 112 | ja | 5 / 0,00 % | 4 | 180 | 19 / 0,02 % | 48 / 0,26 % | 63 / 1,53 % | 0 |

- **Ursache:** Im Normaljahr ohne Gäste ist es immer die Startausstattung, denn das Dorf steht in dieser Rechnung still. Ergebnisse außerhalb der zulässigen Zeiträume sind
  kein Abnahmehindernis.
- **30. September bis 30. November:** Ein Start am Monatsletzten ist deutlich schlechter als am Ersten. Das bestätigt die Sperre ab dem 22. September.
- **Gäste:** Bei Start am 1. Dezember, 1. Januar oder 1. Februar geraten mit Gästen bis zu 19 Dörfer in Mangel. E9 zählt Gäste
  nach Beschluss nicht mit, deshalb ist das kein Teil des Kriteriums.
- **Missjahr:** Diagnose; das Kriterium gilt für das Normaljahr.

**Rückschau 30 Tage, Mangel bis zum 1. Juni:** 148 von 182 Dörfern.

| Ursache | Dörfer |
| --- | --- |
| Startausstattung | 13 |
| nur Wachstum (FT4) | 42 |
| Startausstattung und Wachstum | 93 |

Der Stichtag dieser Rückschau lag am 21. November, also außerhalb der zulässigen Zeiträume. Der Anteil der Startausstattung zählt deshalb nicht gegen
das Kriterium. Vom ungedeckten Bedarf fehlen 14 % auch ohne Wachstum. Eine Rückschau mit zulässigem Stichtag ist mit diesem Export nicht möglich.

## Lauf vom 26.12.2026: neuer Export, Diagnose

Auftrag Stephan, 26.12.2026 („Starte die lesenden Prüfungen, soweit möglich“). Export um 12:08 UTC, Fassung 2, alle sieben öffentlichen Karten mit Dörfern, Zeilenzahlen vollständig. 277 Dörfer. Export und Einzelwerte sind nicht im Repository.
**Keine Abnahme und keine beschlossene Regel:** Der strenge Abgleich hält weiterhin an. Für die Diagnose zählten nur Quittungen ab dem 18.12.2026.

**Datenqualität**

| Quittungen | Zahl | abweichend |
| --- | --- | --- |
| alle seit Oktober | 5.509 | 545 |
| ab 10.12.2026 | 2.058 | 7, alle aus einem einzigen Dorf |
| **ab 18.12.2026** | **976 aus 145 Dörfern** | **0** |

132 Dörfer haben seit dem 18.12. keine Quittung, 92 davon nie eine (Steuertage bucht erst ein Besuch des Besitzers). Ihr Zustand folgt aus Gründung und gebuchten Käufen, ist aber nicht unabhängig bestätigt. 26 der 132 haben nie etwas gekauft.

**Kriterium für bestehende Dörfer**, 177 zulässige Stichtage vom 27.12.2026 bis 21.09.2027, je 00:00 UTC:

| Stichtag | Dörfer mit Mangel | höchste Mangeltage | höchster Fehlbetrag (Mahlzeiten) |
| --- | --- | --- | --- |
| 1. Januar 2027 | 2 | 2 | 7,7 |
| 1. Juni 2027 | 3 | 1 | 1,8 |
| alle übrigen 175 Tage | 0 | – | – |

Dazu kommt an **jedem** Stichtag ein Dorf, das beim Export einen Tag alt war. Die Rechnung hält es auf dem Stand des ersten Tages fest; nach der [Bemessung](ft3-3-e9-bemessung.md) trägt sich ein solches Dorf ab dem zweiten Dorftag. Am echten Stichtag wird es einzelne ebenso junge Dörfer geben.

## Zweiter Lauf vom 26.12.2026: mit der neuen Schonfrist

Auftrag Stephan, 26.12.2026, 22:38 Uhr. Rein lesender Export um 21:39 UTC, alle sieben öffentlichen Karten in einer Abfrage zum selben Zeitpunkt, ohne `lab`. Fassung 2, Zeilenzahlen vollständig, 277 Dörfer. Spielcode `f78d683d` (main nach PR #253). Rohdaten nach der Auswertung gelöscht; hier stehen nur Summen.
**Keine Abnahme und keine Freigabe.** Gerechnet vor den [Beschlüssen](#beschlüsse-vom-26122026) am Ende dieses Abschnitts; deren Regeln entsprechen der Spalte „Prognose“. Kein Dorf und keine Quittung ist ausgeschlossen. Keine öffentliche Karte hat einen Stichtag oder gebuchte Versorgungstage.

### Abweichende Quittungen

| Zeitraum der Quittung | Zahl | abweichend | aus Dörfern |
| --- | --- | --- | --- |
| bis 30.11.2026 | 2.231 | 455 | 85 |
| 01. bis 09.12. | 1.220 | 83 | 18 |
| 10. bis 17.12. | 1.082 | 7 | 1 |
| **18. bis 26.12.** | **1.070** | **0** | 0 |
| alle | 5.603 | **545** | 90 |

Die Abweichung beträgt im Mittel (Median) 3 Einwohner, höchstens 58. Von den 90 Dörfern haben 73 seit dem 18.12. neue, exakt stimmende Quittungen, 17 nicht. Der strenge Abgleich ist nicht bestanden; die Ursache der alten Abweichungen ist nicht vollständig geklärt.

### Fehlende Quittungen

| Dörfer | Zahl | offene Steuertage |
| --- | --- | --- |
| mit Quittung seit dem 18.12. (bestätigt) | 145 | 193 |
| letzte Quittung älter | 40, davon bei 9 die letzte abweichend | 1.101 |
| noch nie eine Quittung | 92, davon 56 mindestens 30 Tage alt | 3.127 |

**Lücken zwischen zwei Quittungen gibt es in keinem Dorf.** Es fehlen immer nur die Tage seit der letzten Buchung, weil Steuertage erst beim Besuch gebucht werden. 26 der 132 unbestätigten Dörfer haben nie etwas gekauft.

### Startausstattung

407 zulässige Stichtage vom 27.12.2026 bis 26.12.2028, je 00:00 UTC. Für die Diagnose zählen Quittungen ab dem 18.12. als Prüfmaßstab; gerechnet sind alle 277 Dörfer.

| Stichtag | beobachteter Stand: Dörfer mit gerechnetem Mangel | junge Dörfer als Prognose (beschlossen) |
| --- | --- | --- |
| 27.12.2026 bis 24.01.2027 | **0** | **0** |
| 25. bis 31.01.2027 | 1 | 0 |
| 01.02.2027 | 1 | 1 (2 Tage, 9 Mahlzeiten) |
| 02. bis 28.02.2027 | 1 | **0** |
| 01.06.2027 | 4 | 3 (1 Tag, höchstens 2 Mahlzeiten) |
| 02.06. bis 21.09.2027 | 1 | **0** |
| 01. bis 05.12.2027 | 6 bis 12 | 1 bis 6 |
| 06. bis 31.12.2027 | 1 | 0 |

Im Folgejahr bis 26.12.2028 bleibt das Bild gleich; mit der Prognose gibt es Mangel nur am 1. und 2. Januar, 1. und 2. Februar und 1. Juni 2028.

- **Ein einziges Dorf** verursacht den Mangel an fast allen Tagen. Es war beim Export einen Tag alt. Das Werkzeug hält Dörfer auf dem Stand des Exports fest, auch wenn sie am Stichtag über 30 Tage alt wären. Es rechnet also mit 27 Essern des ersten Tages, einem Zustand, den das Dorf dann nicht mehr hat.
- **Prognose:** Wer beim Export noch in der Schonfrist war, wird mit dem errechneten Stand an deren Ende gerechnet.
- **Getrennt nach Datenlage:** Bei den 145 aktuell bestätigten Dörfern gibt es an keinem der 407 Tage gerechneten Mangel. Alle Dörfer mit gerechnetem Mangel gehören zu den 132 nicht aktuell bestätigten: 16 mit dem beobachteten Stand, 10 mit der Prognose. Fehlende Quittungen belegen dabei weder Mangel noch Mangelfreiheit.
- 79 Dörfer waren beim Stand 27.12. noch in der Schonfrist, ab dem 26.01.2027 keines der heutigen mehr.

### Beschlüsse vom 26.12.2026

Entscheidung Stephan, 26.12.2026, 23:54 Uhr. Umgesetzt im Werkzeug mit PR #255.

1. **Quittungen:** exakter Abgleich ab dem 18.12.2026, ohne Ausnahme; das ist jetzt die Vorgabe des Werkzeugs. Die 545 älteren Abweichungen bleiben als historische Diagnose sichtbar und zählen nicht zum aktuellen Abgleich.
2. **Nicht aktuell bestätigte Dörfer:** Alle Dörfer bleiben in der Rechnung. Wer seit dem 18.12. keine Quittung hat, ist als „nicht aktuell bestätigt“ gekennzeichnet. **Eine fehlende Quittung gilt weder als Mangelfreiheit noch als Mangel.** Ergebnisse stehen für bestätigte, nicht bestätigte und alle Dörfer getrennt.
3. **Junge Dörfer:** gerechnet mit dem errechneten Stand am Ende der Schonfrist, gekennzeichnet als Prognose. Der beobachtete Stand wird nie überschrieben und steht daneben.

E9 blieb damit bis zur ausdrücklichen Abnahme durch Stephan (29.12.2026) offen.

**Grenze:** Die Rohdaten waren beim Umbau schon gelöscht. Die Spalte „Prognose“ oben ist mit derselben Formel gerechnet, die geänderte Fassung des Werkzeugs selbst ist aber nur an künstlichen Dörfern gelaufen. Ihr erster Lauf mit wirklichen Dörfern ist der nächste Export.

### Frühestmöglicher Stichtag

**Vorrangiges Planungsziel (Stephan, 27.12.2026): Samstag, 09.01.2027, 00:00 UTC.** Das ist rechnerisch der früheste Termin. Der 12.01. ist nur die Ausweichoption, falls ein konkreter Prüfschritt oder technischer Befund den 09.01. verhindert. Keine Freigabe.

| Bedingung | Folge |
| --- | --- |
| Zulässiges Fenster | bis 28.02.2027, danach erst ab 01.06. |
| Startausstattung | 27.12. bis 31.01. und 02. bis 28.02. kein gerechneter Mangel. Der 01.02. fällt aus: ein nicht bestätigtes Dorf |
| `lab` | Stichtag 05.01.; erste vollständige Nachprüfung ab 06.01. |
| Code und Migrationen (Stand 26.12.2026; heute: [Ablauf](ft4-e1-oeffentlich.md)) | öffentliche Karten in `kopplung.ts`, Merge, Veröffentlichung, 0225, Stichtagsmigration: alle offen, je eigene Freigabe |
| Vorlauf | mindestens 48 Stunden zwischen Stichtagsmigration und Stichtag, wie bei 0223 |

- **09.01.** verlangt, dass am 06.01. `lab` geprüft, der frische Export ausgewertet, E9 abgenommen und alles eingespielt wird. Es gibt keine Reserve.
- **12.01.** (Ausweichoption): Die letzte Stichtagsmigration wäre am 09.01. um 24:00 UTC.
- Jeder andere Tag bis zum 31.01. ist rechnerisch gleichwertig. Verschiebt sich etwas, muss kein neues Fenster gesucht werden.
- **Hintergrundlauf:** Der Lasttest vom 27.12.2026 (eigener PR, nur lokal) fand keinen Grund gegen den 09.01. Voraussetzungen: offene Steuertage werden schon vor dem Stichtag nachgeholt, und der Zeitplan läuft alle 5 statt 15 Minuten. Die Dauer in der Produktion ist nicht gemessen.
- Der Export vom 26.12. ist die Ausgangsbasis und ersetzt nicht den frischen Export kurz vor dem Stichtag.

### Lauf vom 27.12.2026: Stichtag 09.01.2027, 00:00 UTC

**Keine Abnahme.** Export der sieben Karten vom 27.12.2026, 14:19 UTC, nur gelesen, danach gelöscht. Codestand `ba6df271`.

| Datenlage | Dörfer | davon Prognose | gerechneter Mangel | niedrigster Bestand (Garben) |
| --- | --- | --- | --- | --- |
| aktuell bestätigt | 147 | 36 | 0 | 6.891 |
| nicht aktuell bestätigt | 130 | 44 | 0 | 1.291 |
| gemeinsam | 277 | 80 | 0 | 1.291 |

- 1.161 Quittungen ab 18.12.2026, 0 abweichend; 545 von 4.545 älteren weichen ab (Diagnose).
- Nicht aktuell bestätigt: 40 Dörfer haben nur ältere Quittungen, 90 keine. Ihr Ergebnis ist gerechnet, nicht unabhängig bestätigt. Stephan akzeptiert das und die Prognosen als gekennzeichnete Einschränkung (27.12.2026).
- Vom 28.12.2026 bis 28.02.2027 gibt es gerechneten Mangel nur am 01.02.2027, bei einem nicht aktuell bestätigten Dorf.
- Das 278. Dorf war am Exporttag gegründet und fiel aus der Rechnung heraus. **Seither rechnet das Werkzeug solche Dörfer mit:** allein als Prognose, eigens benannt (`grundlage`: „prognose ohne vollendeten Dorftag“), ohne beobachteten Stand. Fehlt trotzdem ein Dorf, bricht der Lauf ab.

**Vor der Abnahme (Stephan, 27.12.2026):** Rechnung mit einem frischen Export kurz vor dem Stichtag wiederholen, damit Käufe und Veränderungen bis dahin enthalten sind.

### Formale E9-Abnahme (Stephan, 29.12.2026)

**E9 ist formal abgenommen** für den Stichtag 09.01.2027, 00:00 UTC, auf dem Codestand `159059fb` und für den dokumentierten Prüfbereich.

- **Ausdrücklich dokumentierte Einschränkungen:** 130 Dörfer ohne aktuelle Bestätigung, 158 Prognosen, historische Steuerabweichungen (545 von 4.553).
- **Verpflichtende Schranke:** Unmittelbar vor 0227 wird mit einem frischen Export gerechnet. Ergibt er am Stichtag einen Mangel, wird 0227 nicht eingespielt.
- Merge, Veröffentlichung, Migration und Aktivierung sind damit nicht freigegeben.

### Stand aller Kriterien

**Neuer Lauf am 29.12.2026** mit der vorbereiteten Korrektur der Schonfrist (Export 11:42 UTC, 281 Dörfer, Code `159059fb`): kein gerechneter Mangel vom 05.01. bis 28.02.2027, 0 von 1.400 Quittungen seit dem 18.12. abweichend, 151 Dörfer bestätigt, 130 nicht, 158 Prognosen. Neugründungen: [Schonfrist, Abschnitt 0](ft4-e1-schonfrist.md). Die Tabelle unten hält den Stand vom 27.12. fest; A1 ist seit dem 29.12.2026 erteilt, B5 bleibt als Schranke offen.

Das Werkzeug stellt sie mit `kriterien <Ordner der Läufe>` zusammen und meldet nie „bestanden“.

| Nr. | Kriterium | Stand 27.12.2026 |
| --- | --- | --- |
| N1 | Neugründungen: kein Mangel an jedem Gründungstag | rechnerisch erfüllt (0 von 5.110, Jahr 2027) |
| B1 | vollständiger Export aller öffentlichen Karten mit Dörfern | für den Export vom 26.12., 21:39 UTC, erfüllt (7 Karten, 277 Dörfer); für den letzten Export neu zu prüfen |
| B2 | jede Steuerquittung seit dem 18.12.2026 stimmt exakt | für diesen Export rechnerisch erfüllt: 0 von 1.070. Historische Diagnose, zählt nicht: 545 von 4.533 älteren |
| B3 | jedes Dorf durch eine Quittung seit dem 18.12.2026 bestätigt | mit Einschränkung: 145 von 277 bestätigt, 132 nicht; alle gerechnet |
| B4 | kein Mangel durch die Startausstattung am vorgesehenen Stichtag, alle Dörfer | **offen,** Stichtag nicht freigegeben. Für den 09.01. und den 12.01.: kein gerechneter Mangel, mit Einschränkung |
| B4a | dasselbe, aktuell bestätigte Dörfer | kein gerechneter Mangel an allen 407 Tagen |
| B4b | dasselbe, nicht aktuell bestätigte Dörfer | am 09.01. und am 12.01. kein gerechneter Mangel; ohne Bestätigung kein Beleg |
| B5 | frischer Export kurz vor dem Stichtag | **offen** |
| C1 | beide Läufe mit demselben festgeschriebenen Codestand | **offen** |
| A1 | formale Abnahme durch Stephan | **offen** |

## Datenqualität: ungelöste Einschränkung

- **564 von 5.022 Steuerquittungen weichen von der Nachrechnung ab.** Der strenge Abgleich ist damit nicht bestanden. Ein Teil ist durch frühere
  Codestände und gelöschte Nachbardörfer erklärbar, der Rest ist ungeklärt und gilt nicht als erklärt.
- **Seit dem Beschluss vom 26.12.2026** gilt der exakte Abgleich ab dem 18.12.2026. Ohne Angabe hält das Werkzeug an der ersten Abweichung seit diesem Tag an; ältere weist es nur aus.
- **Die Sonderregel vom 22.12.** (Quittungen ab dem 10.12. und eine dokumentierte Ausnahme) gilt nur für den Export vom 21.12. Für jeden neuen Export
  braucht jede Abweichung von dieser Regel eine neue ausdrückliche Entscheidung von Stephan.
- 121 der 271 Dörfer haben keine neuere Quittung; ihr Zustand ist nicht unabhängig bestätigt.
- Der Export vom 21.12. ist Fassung 1, ohne Zeilenzahlen.

- **Fehlende Käufe:** Fehlen Käufe schon in der SQL-Abfrage, stimmt auch die mitgelieferte Zeilenzahl. Der Steuerabgleich vergleicht nur Einwohner und erkennt das nicht zuverlässig. In einer
  Probe fiel es nicht auf, als alle Fischer, alle Jäger oder alle Kornspeicher einer Karte fehlten. Die aktuelle Abfrage filtert die Käufe richtig: Der Test vergleicht den Export
  an Testdaten Zeile für Zeile mit dem, was der Server lädt. Dass ein bestimmter Export vollständig ist, belegt das nicht. Der Bericht des Werkzeugs nennt diese Grenze.
- Ob alle Karten mit Dörfern übergeben wurden, prüft das Werkzeug nicht.

## Voraussetzungen der formalen E9-Abnahme (Stand vor dem 29.12.2026)

Die Abnahme ist am 29.12.2026 erfolgt. Von dieser Liste gilt nur Nr. 3 in Verbindung mit Nr. 6 weiter: der frische Export als Schranke vor dem Lauf.

| Nr. | Voraussetzung | Wer |
| --- | --- | --- |
| 1 | Geplanter Stichtag mit Uhrzeit in einem zulässigen Zeitraum | Stephan |
| 2 | Freigabe Stufe 1 (Umfang) | Stephan |
| 3 | Getrennte Freigabe Stufe 2 (Export je Karte, Fassung 2, kurz vor dem Stichtag) | Stephan |
| 4 | Exakter Steuerabgleich ab dem 18.12.2026 bestanden (Beschluss 26.12.2026) | Lauf |
| 5 | ~~Entscheidung über Dörfer ohne bestätigende Quittung~~ Entschieden am 26.12.2026: alle rechnen, getrennt ausweisen | erledigt |
| 6 | Kriterium für bestehende Dörfer mit neuem Export, berichtigtem Werkzeug und festgelegtem Stichtag rechnerisch erfüllt | Lauf |
| 7 | ~~Neugründungen~~ Rechnerisch erledigt: 0 von 5.110 Fällen 2027 mit der umgesetzten Schonfrist ([Bericht](ft4-e1-schonfrist.md)) | erledigt |
| 8 | Ausdrückliche formale Abnahme | Stephan |

## Was je Dorf festgestellt wird

| Größe | Quelle | heute verfügbar? |
| --- | --- | --- |
| Gründungszeitpunkt | `seeds.created_at` | nur in der Produktion (Stufe 1/2) |
| Aktivierungsstichtag | Entscheidung Stephan | **offen**; bis dahin ein Platzhalter, je Stichtagsmonat gerechnet |
| Dorfalter am Stichtag | aus beiden | folgt aus Stufe 1 |
| Bevölkerung (Näherung) | `tax_receipts.population` der letzten Quittung | nur in der Produktion (Stufe 1) |
| Bevölkerung und Altersverteilung (genau) | `rosterOf` über die Welt der Karte (wie die Steuer) | lokal rechenbar, sobald die Eingaben exportiert sind (Stufe 2) |
| Esser des ersten Versorgungstags | `anfangsbestandFuer` (Bewohner mit Gesinde, Waisen, ohne Gäste) | Stufe 2 |
| E9-Anfangsbestand | `anfangsbestandFuer` | Stufe 2 |
| Tatsächlicher Getreidebestand vor der Aktivierung | – | **gibt es nicht**: Kein Getreidebestand ist gespeichert. Die alte Vorratskammer (`goods.ts`) rechnet einen Tagesfluss ohne Bestand; der FT3-Bestand beginnt mit E9. Verglichen wird daher E9 mit dem Bedarf, nicht mit einem Altbestand. |
| Erwartete Mangeltage und ungedeckter Bedarf | `versorgungskette` ab dem ersten Versorgungstag | Stufe 3 |

**Lokal schon vorhanden:** der gesamte Rechenweg (`rosterOf`, `labourOf`, `anfangsbestandFuer`, `versorgungskette`,
`economy-world.ts`), die Simulationsergebnisse, das vollständige Migrationsschema für Tests. **Nicht vorhanden:**
Produktionsdaten. Die Welt einer Karte lässt sich nur aus deren Zeilen bauen (Nachbarn, Straßen und Gemeindebauten
wirken auf jedes Dorf), deshalb wird je Karte exportiert, nicht je Dorf.

## Stufen

**Stufe 1 – Umfang (Lovable, lesend, nur Kennzahlen)**
`docs/sql/ft3-3-e9-bestand/01_umfang_lesend.sql`: je Karte Zahl der Dörfer nach Altersklasse (unter 30, 30–89, 90–179,
180–364, ab 365 Tage) und Größenklasse (klein unter 50, mittel 50–299, groß 300–999, sehr groß ab 1.000 Einwohnern laut
letzter Steuerquittung), dazu der Umfang des Exports aus Stufe 2 (unten). Keine Namen, keine Konten, keine Einzelzeilen.
`READ ONLY`, endet mit `ROLLBACK`. Bezugszeitpunkt der Verteilung: Platzhalter `now()`, vor der Ausführung durch den
geplanten Stichtag ersetzen.

Der Umfang erfasst je Karte **alle 13 Datensätze, die Stufe 2 exportiert**, mit denselben Filtern: `seeds`, `purchases`,
`blessings`, `charters`, `encounters`, `first_roads`, `twin_votes`, `twin_works`, `gifts` (nach `to_seed`), `civic_sites`
(nach `realm`), `road_archive`, `village_world_rev`, `tax_receipts`, dazu eine Summenzeile. Je Datensatz:

- **Zeilenzahl:** genau.
- **Größe:** Zeilenzahl × (mittlere Länge einer Exportzeile + 2 Byte Trennzeichen). Die Länge wird an höchstens 20 Zeilen
  je Dorf und Datensatz gemessen, mit genau den Feldern des Exports; ausgegeben wird nur die Zahl. Daneben steht
  dieselbe Rechnung mit der längsten Zeile der Stichprobe.
- **Grenzen:** Die Stichprobe ist nicht zufällig (die Datenbank nimmt die Zeilen, die sie zuerst findet). Auch der höhere
  Wert ist keine garantierte Obergrenze; der Rahmen des Dokuments (einige hundert Byte) fehlt. Gemessen ist die Größe
  als unkomprimierter Text. Wie viel Lovable in einer Antwort zurückgibt, ist nicht bekannt.
- **Probe an lokalen Testdaten** (zwei Karten, je 1.251 Zeilen): geschätzt 190,2 kB, echt 192,7 kB (1,3 % darüber). Die
  Steuerquittungen machten dort die Hälfte aus: rund 130 Byte je Dorf und gebuchtem Tag, also etwa 48 kB je Dorf und Jahr.

Ergebnis: Größe der Exporte und eine erste E9-Näherung je Klasse (Einwohner × 2 Garben × Verbrauchstage des Monats).

**Stufe 2 – Export der Eingaben (Lovable, lesend, je Karte)**
`docs/sql/ft3-3-e9-bestand/02_export_lesend.sql`: ein JSON-Dokument mit den Eingaben, aus denen der Server die Welt der
Steuer baut (`calculateTreasury` → `loadEconomyInput(realm)` → `loadEconomyRows`), und die Quittungsbevölkerung zum Abgleich.
`READ ONLY`, endet mit `ROLLBACK`. Ausführung nur nach **erneuter Freigabe** und nur, wenn Stufe 1 zeigt, dass der Umfang
vertretbar ist.

| Datensatz im Export | Tabelle | exportierte Felder | Filter | Reihenfolge |
| --- | --- | --- | --- | --- |
| `seeds` | `seeds` | id, x, y, realm, created_at, `hat_spieler` | Karte | created_at, id |
| `purchases` | `purchases` | id, seed_id, item, created_at, x, y | Dörfer der Karte | created_at, id |
| `blessings` | `blessings` | id, seed_id, created_at | Dörfer der Karte | id |
| `charters` | `charters` | id, seed_id, path, created_at | Dörfer der Karte | id |
| `encounters` | `encounters` | id, seed_id, event, choice, cost, created_at, request_id | Dörfer der Karte | created_at, id |
| `roads` | `first_roads` | id, seed_id, target_id, created_at | Dörfer der Karte | created_at, id |
| `votes` | `twin_votes` | id, seed_id, partner_id, pact, created_at | Dörfer der Karte | id |
| `works` | `twin_works` | id, seed_id, partner_id, work, cost, created_at | Dörfer der Karte | id |
| `gifts` | `gifts` | id, from_seed, to_seed, kind, created_at | `to_seed` auf der Karte | id |
| `civic` | `civic_sites` | seed_id, chain, x, y, created_at, stage, build_from, build_until | Karte | seed_id, chain |
| `roadArchive` | `road_archive` | seed_id, done_at, ended_at | Dörfer der Karte | id |
| `worldRev` | `village_world_rev` | seed_id, rev | Dörfer der Karte | seed_id |
| `steuer` | `tax_receipts` | seed_id, day, population, assessed_at | Dörfer der Karte | seed_id, day |

Abgleich mit dem Server:

- **Filter und Reihenfolge** sind die von `loadEconomyRows`. Der Server liest `village_world_rev` und `road_archive` über alle
  Karten; beim Archiv verwirft er fremde Dörfer danach selbst, bei der Weltmarke liest er je Dorf nur den eigenen Eintrag.
  Der Export filtert beide gleich auf die Dörfer der Karte.
- **Ein Stand:** Der Server liest mehrere Abfragen nacheinander und prüft die Weltmarke davor und danach. Der Export ist eine
  einzige Abfrage und sieht dadurch von selbst nur einen Stand.
- **Kein `owner`, kein `user_id`.** Ob ein Dorf einen Spieler hat, ist aber eine Regeleingabe (belegte Häuser, Hochzeiten,
  Brände, Straßen). Deshalb steht `hat_spieler` (ja/nein) im Export; Stufe 3 setzt dafür einen beliebigen festen Wert als
  `user_id` ein, sonst null. Auf den Wert selbst kommt es nirgends an.
- **Kein Dorfname, keine Angaben zum Schulzen, keine Farbe:** Der Server liest bei `seeds` alle Spalten, die Berechnung
  verwendet diese nicht.
- **`building_moves` fehlt zu Recht:** `loadEconomyRows` liest die Tabelle nur mit `{ moves: true }`. Das übergeben Rangprüfung,
  Nothilfe, Begegnung, Gründung, Bauplatz und Markt. `calculateTreasury` ruft `loadEconomyInput(realm)` an beiden Stellen ohne
  diese Angabe auf; im Probelauf las es `building_moves` nicht. Umgesetzte Gebäude verändern gebuchte Steuertage nicht.
- **`tax_receipts`** ist keine Eingabe der Welt, sondern nur für den Abgleich in Stufe 3 (Schritt 1) nötig.

Beide Dateien sind am 21.12.2026 lokal gegen das vollständige Migrationsschema gelaufen, mit Testdaten in allen 13
Datensätzen auf zwei Karten. Der Export stimmte Zeile für Zeile mit `loadEconomyInput` überein und enthielt keine Zeile der
anderen Karte und keine Kennung. An 60 Dorftagen ergaben beide dieselbe Steuer, denselben Versorgungstag und denselben
E9-Bestand; ohne `hat_spieler` wichen 47 der 60 Tage ab. Der Probelauf selbst liegt nicht im Repository.

**Fassung 2 (24.12.2026).** Das Dokument trägt zusätzlich `fassung` und `anzahl`: die Zeilenzahl jedes Datensatzes, in derselben Abfrage eigens
gezählt. Daran erkennt das Werkzeug eine gekürzte Datei. `src/lib/e9-bestand-sql.pg.test.ts` hält den Vergleich mit `loadEconomyInput`
jetzt dauerhaft fest.

**Stufe 3 – lokale Auswertung (ohne Produktionszugriff)**

```
node scripts/e9-bestand/start.mjs --ausgabe <leerer Ordner außerhalb des Repositorys> [--von <Tag>] [--bis <Tag>] [--uhrzeit <hh:mm>] <export.json>…
```

Das Werkzeug rechnet mit dem Spielcode des ausgecheckten Commits und schreibt `BERICHT.md` und CSV-Dateien. Dörfer heißen dort `karte #nn`
(Reihenfolge der Gründung), ohne Kennung, Name oder Kartenplatz. Ausgabe oder Export innerhalb des Repositorys lehnt es ab.
Rückgabewert: 0 fertig (auch wenn das Kriterium nicht erfüllt ist), 2 Export oder Aufruf fehlerhaft, 3 Steuerabgleich nicht bestanden.

1. **Einlesen** (`einlesen.ts`): genaue Felder, Zeilenzahlen, Karte, Bezüge auf Dörfer, Zeiten, Reihenfolge, doppelte Kennungen, Lücken in den
   Steuertagen. Jeder Verstoß hält an.
2. **Steuerabgleich** (`steuerabgleich.ts`): Bevölkerung an jedem gebuchten Steuertag gegen `tax_receipts.population`. **Vorgabe: Jede
   Abweichung seit dem 18.12.2026 hält an**, vor jeder E9-Rechnung; ältere sind historische Diagnose. Ein späteres `--quittungen-ab <Tag>` und `--ausnahme "karte #nn"` lockern das nur auf ausdrückliche
   Angabe und nur nach neuer Entscheidung Stephans; die jüngste Quittung eines Dorfs deckt keine Ausnahme. Der Bericht nennt die benutzte Regel.
3. **E9 zweimal** (`beschluss.ts`): Monat, Esserzahl und Anfangsbestand werden aus dem Beschluss ein zweites Mal gerechnet, ohne den
   Versorgungscode des Spiels (Bevölkerung aus `residentTax`, Waisen aus den Zeilen). Eine Abweichung hält an.
4. **Verbindliches Kriterium:** Start an jedem zulässigen Kalendertag des Prüfzeitraums, 365 Tage, Normaljahr, ohne Gäste (`aktivierungstage.csv`). Deckt der
   Zeitraum nicht alle zulässigen Tage eines Jahres ab, steht das als offener Punkt im Bericht.
5. **Zwölf Startmonate als Diagnose** mit gleichem Dorfzustand (letzter vollendeter Dorftag), je 365 Tage: Normaljahr am Monatsersten und
   Monatsletzten, Missjahre 0,8 und 0,5, mit und ohne Gäste; dazu ein zweites Jahr. Ausgewiesen: Mangeltage, erster Mangel, ungedeckter
   Bedarf, niedrigster Bestand, Bestand nach der ersten Ernte.
6. **Rückschau** 30 und 90 Tage vor dem Export mit den gebuchten Käufen, getrennt nach zulässigem und unzulässigem Stichtag und nach Ursache. Die
   Rückschau ab der Gründung steht getrennt unter Neugründungen und ergänzt dort nur den eigenständigen Nachweis.
7. **Junge Dörfer:** Beim Export noch in der Schonfrist heißt Prognose mit dem errechneten Stand an deren Ende (`grundlage` in `aktivierungstage.csv`); die Rechnung mit dem beobachteten Stand steht in eigenen Spalten. Ohne vollendeten Dorftag gibt es keinen beobachteten Stand; diese Spalten bleiben dann leer.
8. **Getrennt und gemeinsam:** Mangel für aktuell bestätigte, nicht aktuell bestätigte und alle Dörfer, dazu die zulässigen Stichtage ohne gerechneten Mangel (Bericht Abschnitt 1.2, `befund.json`).
9. **Auswertung** nach Größe, Alter, Siedlungscharakter, Gründungsmonat und Datenlage; die auffälligsten Dörfer einzeln.

Am 22.12.2026 hat Stephan außerdem entschieden: Dörfer ohne neuere Quittung werden getrennt ausgewiesen, die 90-Tage-Rückschau entfiel mangels Alter,
und die zwölf Monate gehen vom gleichen Zustand aus.

**Tests** (nur künstliche Daten): `src/game/versorgung/e9-bestand.test.ts` mit einer Karte mit allen drei Siedlungscharakteren, fehlerhaften
Exporten, Abbruch bei falscher Quittung, unabhängiger E9, Wiederholbarkeit, Beginn des ersten Versorgungstags und Schaltjahr 2028; `src/lib/e9-bestand-sql.pg.test.ts` mit beiden SQL-Dateien gegen das
vollständige Migrationsschema bis zum fertigen Bericht.

**Abnahme:** Kriterium, Diagnose und offene Voraussetzungen stehen oben. Was zu tun ist, wenn das Kriterium nicht erfüllt ist, entscheidet Stephan; E9
wird durch diese Prüfung nicht verändert.

## Reihenfolge und Freigaben

1. Stephan nennt den geplanten Stichtag. Zulässig ist nur 1. Dezember bis 28./29. Februar oder 1. Juni bis 21. September.
2. **Freigabe 1:** Stufe 1 über Lovable, eine lesende Datei mit zwei Abfragen. Ergebnis: Kennzahlen.
3. **Freigabe 2, getrennt:** Stufe 2 je Karte anhand der Größen aus Stufe 1. Export als Datei an Claude, nie ins Repository.
4. Stufe 3 lokal. Besteht der Steuerabgleich nicht streng, entscheidet Stephan über die Regel für genau diesen Export.
5. Bericht, Entscheidung Stephan über die formale Abnahme, Löschung des Exports.

## Risiken

- Eine gekürzte Datei fällt an den Zeilenzahlen auf. Fehlt etwas schon in der Abfrage, bleibt nur der Steuerabgleich, und der erkennt fehlende Käufe nicht zuverlässig. Dörfer ohne neuere Quittung sind nur
  über die Zeilenzahlen gesichert.
- Ältere Dörfer mit vielen Käufen: Rechenzeit der Kette je Dorf. Der Export vom 21.12. (272 Dörfer) brauchte
  rund 25 Minuten.
- Der Export enthält Dorf-Kennungen, Kartenplätze und Spielhistorie, aus denen sich ein Dorf wiedererkennen lässt. Er bleibt außerhalb des Repositorys und wird nach der Auswertung
  gelöscht.
