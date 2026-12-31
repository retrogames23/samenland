# Nahrungskopplung verschoben: Ersatz für gekaufte Wachstumsboni und Weg zur Aktivierung

Stand 31.12.2026. **Untersuchung und Vorschlag. Keine Regel geändert, nichts eingespielt, veröffentlicht oder aktiviert.**

**Beschluss Stephan, 31.12.2026:** Die öffentliche Nahrungskopplung wird verschoben, der 09.01.2027 entfällt. Die Tagesgrenze null bleibt ohne Ausnahme. Bisher verfügbare Käufe werden nicht als Ersatzlösung gesperrt.

## 1. Kernergebnis

**Neue Boni allein genügen nicht.** Mit Kopplung verletzen auch gewöhnliche Käufe die Tagesgrenze, zum Beispiel Heiler, Badestube und Feuerwehr. Es gibt zwei Ursachen, und beide müssen weg:

| Ursache | Was geschieht | Abhilfe |
| --- | --- | --- |
| **Gekaufte Wachstumsstunden** | Familien ziehen früher ein und essen früher mit. Der Vorrat ist kleiner, die nächste Familie kommt später. | andere Wirkung (Abschnitte 3 und 4) |
| **Verdrängtes Wohnhaus** | Ein Kauf steht auf dem Platz eines Hauses. Die Familie wohnt nun in einem anderen Haus und hat dort eine Person mehr oder weniger. Schon ein Esser verschiebt den nächsten Zuzug. | Zuzug und Vorrat ohne diese Verschiebung rechnen (Abschnitt 6) |

### Messung gewöhnlicher Käufe

Dasselbe Dorf mit und ohne genau einen Kauf, 60 Tage ([Werte](validierung/kauf-tagesgrenze.csv), [Werkzeug](../scripts/platztausch/kauf-grenze.ts)).

| Lauf | Vergleiche | mit Rückstand |
| --- | --- | --- |
| Dorf seit 10.10.2026, Kopplung 09.01.2027, Kauf im September 2027 | 73 | 0; dieselben Dörfer **ohne** Kopplung: 2 (Bauplatz) |
| Dorf gegründet am 20.09.2027 | 73 | **29**, davon 26 nur mit Kopplung; bis zu 49 Tage und 5 Haushalte |
| dasselbe, das Gebäude verdrängt kein Haus | 39 | **1**: die Markthalle, sie bringt Wachstumsstunden |
| dasselbe mit dem Platztausch aus PR #293 | 24 | 23. **Der Platztausch behebt es nicht** |

Die dritte und die vierte Zeile enthalten nur ausgewählte Käufe. Andere Gründungstage sind nicht gemessen.

**Korrektur:** Mein früherer Bericht nannte nur die Boni und empfahl, allein ihre Wirkung zu ersetzen. Das reicht nach dieser Messung nicht.

## 2. Betroffene Käufe

„Std.“ sind die gekauften Wachstumsstunden (Dauer × Stärke). Der Wert heute gilt **ohne** Kopplung: Eine Wachstumsstunde brachte in elf Modelldörfern 28 bis 81 Mark Steuer im ersten Jahr ([Werkzeug](../scripts/platztausch/boni-wert.ts)). Mit Kopplung bleibt davon oft wenig, weil die Nahrung begrenzt.

| Gruppe | Käufe | Std. |
| --- | --- | --- |
| Besucher (8) | Geselle bewirten 30 Mark, ansiedeln 80; Schrein 60; Witwe 40; Mönch 45; Hochzeitsfest 60; Landmesser 40; Waise 20 | 10,8 · 13,4 · 12 · 10,1 · 9,6 · 12 · 8,4 · 8,4 |
| Begegnungspaket (3) | Wirt 15, Jahrmarkt 20, Erntefest 20 | je 3,6 |
| Dorffragen (16), ab 03.01.2027 | Backtag 20, Steg 50, Zaun 15, Flur 15, Mühlendamm 40, Pfingsten 25, Besthaupt 30, Schwarm 10, Funken 20, Rotte 15, Wolfsspur 20, Kornmiete 20, Brot 30, Kaper 120, Hansetag 150, Seuche 100 | 3,6 bis 14,4 |
| Stiftung (Spital, Waage), ab 09.01.2027 | 7 Tagessteuern, 30 Holz, 20 Stein | 33,6 je Stiftung |
| Zwillingsbau nach alter Regel | neue Bauten: +1 Wohlstand, schon beschlossen (PR #293) | dauerhaft +5 % |
| Höhere Handelsobergrenze | Markthalle, Leuchtturm 3, Schütting 3, Oper 3 | nur mit genug Straßen; Markthalle gemessen: 48,5 in 60 Tagen |
| Mehr Handel | Schütting 2 und 4, Leuchtturm 2 und 3, Oper 3 und 4 | nicht einzeln gemessen |

**Nicht betroffen:**

- **Versorgungsbauten, Heiler und andere Gemeinwesen-Bauten** heben Wachstumsstufe oder Tragfähigkeit. Sie blieben ohne verdrängtes Haus bei null Rückstand, auch Jäger, Fischer und Speicher mit bis zu 440 zusätzlichen Stunden.
- **Kostenlos** sind Dorfsegen, Satzung, Straßen, Partnerschaft und Pakt. Sie sind keine Käufe und bleiben.

**Zwei Fallen bei der Umstellung:**

1. **Kostenlose Antworten mit Wachstum.** Bringt die bezahlte Antwort Holz und die kostenlose auf dieselbe Frage +3 % Wachstum, liegt der Käufer zurück. Das gilt schon heute beim Waldfrevel (15 Mark für 8 Holz, kostenlos +3 %). Deshalb braucht jede Frage mit bezahlter Antwort durchgehend Antworten ohne Wachstum.
2. **Gäste und Waisen essen mit.** Eine Antwort kann einen Besucher länger halten. Auch das ändert den Vorrat. Nicht gemessen; Abschnitt 6 schließt es aus.

## 3. Mögliche Wirkungen im Vergleich

Tagessteuer der Modelldörfer: Tag 20 86 bis 141 Mark, Tag 75 503 bis 644, Tag 200 2.056 bis 2.276, Tag 400 4.635.

| Wirkung | Nutzen klein (Tag 20) | mittel (Tag 75) | groß (ab Tag 200) | Nebenwirkung | Aufwand |
| --- | --- | --- | --- | --- | --- |
| **Baumaterial**, einmalig | voll: 1 Holz spart 4, 1 Stein 6 Mark am Kontor | gleich | gleich, fällt weniger ins Gewicht | nur bis zur Lagergrenze; passt nichts hinein, kostet es nichts | Migration; Buchung gibt es schon |
| **Niemand erkrankt**, einige Tage | etwa 3 Mark je Tag | 12 bis 23 | 50 bis 80 | sinkt mit Heiler und Spital | nur Code; Vorbild Hochzeitstag |
| **+5 Wohlstand**, einige Tage | 0 bis 7 Mark je Tag | 18 bis 27 | 59 bis 122 | endet bei 100; in kleinen Dörfern fast wertlos | nur Code |
| **+1 Wohlstand, dauerhaft** | meist 0 | 2 bis 6 | 10 bis 28 | endet bei 100; braucht eine Höchstzahl | nur Code |
| **+10 % Steuern**, einige Tage | 9 bis 14 Mark je Tag | 50 bis 64 | 206 bis 464 | stärkt nur die Steuer, spielerisch blass | nur Code |
| Nahrung in den Vorrat | – | – | – | **scheidet aus:** verschiebt wieder den Zuzug | – |
| Kontor −5 %, Räuberschutz | höchstens 2 Mark je Tag | gleich | gleich | früher als zu schwach verworfen | – |

Material, Krankheit, Wohlstand und Steuern gehen nicht in die Zuzugsprüfung ein. Für +1 Wohlstand ist das gemessen (36 Dorfläufe, 0 Rückstandstage), für die übrigen folgt es aus dem Code und gehört in die Abnahme. Die Werte zur Krankheit sind aus Steuer und Krankenquote überschlagen.

## 4. Vorschlag je Bonus

Grundsatz: Der Gegenwert liegt schon im kleinen Dorf über dem Preis. Richtgröße ist das bestehende Händlergeschäft (60 Mark für Material im Wert von 84). **Das leistet nur Material.** Wohlstand und Gesundheit kommen als Beigabe dazu, wo sie passen. Alle Zahlen sind Vorschläge.

| Bonus | Preis | Vorschlag | Materialwert | Beigabe |
| --- | --- | --- | --- | --- |
| Geselle bewirten | 30 | 6 Holz, 3 Stein | 42 | – |
| Geselle ansiedeln | 80 | 16 Holz, 8 Stein | 112 | – |
| Schrein in der Ruine | 60 | 6 Holz, 10 Stein | 84 | +5 Wohlstand, 5 Tage |
| Witwe aufnehmen | 40 | 14 Holz | 56 | niemand erkrankt, 7 Tage |
| Mönch | 45 | 9 Holz, 5 Stein | 66 | +5 Wohlstand, 5 Tage |
| Hochzeitsfest | 60 | 21 Holz | 84 | +5 Wohlstand, 5 Tage |
| Landmesser | 40 | 5 Holz, 6 Stein | 56 | – |
| Waise aufnehmen | 20 | 7 Holz | 28 | niemand erkrankt, 7 Tage |
| Wirt | 15 | 6 Holz | 24 | – |
| Jahrmarkt besuchen | 20 | 7 Holz | 28 | +5 Wohlstand, 3 Tage |
| **Erntefest** | 20 | 7 Holz | 28 | +5 Wohlstand, 3 Tage |
| Backtag, Wolfsspur, Kornmiete | 20 | 7 Holz | 28 | – |
| Funken | 20 | 2 Holz, 4 Stein | 32 | – |
| Zaun, Flur, Rotte | 15 | 6 Holz | 24 | – |
| Schwarm | 10 | 4 Holz | 16 | – |
| Pfingsten | 25 | 9 Holz | 36 | +5 Wohlstand, 4 Tage |
| Besthaupt | 30 | 11 Holz | 44 | – |
| Mühlendamm | 40 | 8 Holz, 4 Stein | 56 | – |
| Steg | 50 | 13 Holz, 3 Stein | 70 | – |
| Brot ans Spital | 30 | 11 Holz | 44 | niemand erkrankt, 5 Tage |
| Kaper | 120 | 24 Holz, 12 Stein | 168 | – |
| Hansetag | 150 | 30 Holz, 15 Stein | 210 | +5 Wohlstand, 5 Tage |
| Seuche | 100 | 20 Holz, 10 Stein | 140 | niemand erkrankt, 5 Tage |
| **Stiftung** | 7 Tagessteuern | **+1 Wohlstand dauerhaft je Stiftung**, höchstens 5 je Bau; −15 % Krankheit oder Kontorpreis bleibt | – | – |
| Markthalle, Leuchtturm 3, Schütting 2 bis 4, Oper 3 und 4 | wie heute | je +1 Wohlstand statt des Handelszuschlags auf das Wachstum | – | übrige Wirkungen bleiben |

- **Einfachere Fassung:** nur Material, keine Beigaben. Weniger Text, gleiche Sicherheit.
- **Material ist im großen Dorf ein kleiner Gewinn.** Das ist der Preis dafür, dass es kleine Dörfer nicht benachteiligt; die Preise sind dort ebenfalls klein.
- **Die Stiftung bleibt langsam:** Ein dauerhafter Punkt bringt bei Tag 75 etwa 2 bis 6 Mark am Tag, bei Tag 200 10 bis 28, gegen einen Preis von rund 3.500 bis 4.500 und 14.000 bis 16.000 Mark. Allein trägt er den Preis erst nach vielen Monaten. Vor einem Beschluss sind Preis (zurück auf 4 Tagessteuern?) und Punktzahl eigens zu messen.
- Kostenlose Wachstumsantworten auf Fragen mit bezahlter Antwort bekommen eine kleine Holzgabe, stets unter der bezahlten.
- Der Händler braucht 14 Tage Pause zwischen Rohstoffgeschäften. Besucher bräuchten eine eigene Grenze, sonst werden sie zur dauernden Holzquelle.

## 5. Bezahlte und laufende Effekte

| Fall | Umgang |
| --- | --- |
| Bonus vor der Kopplung bezahlt und abgelaufen | bleibt für immer im Dorfalter |
| Bonus oder Stiftung läuft bei Beginn der Kopplung noch | **Restgutschrift:** Die übrigen Wachstumsstunden werden vollständig unmittelbar vor dem Beginn gutgeschrieben. Kein Verlust, keine Wartezeit |
| Stiftung: Krankheit oder Kontorpreis | läuft unverändert bis zum gebuchten Ende |
| Stiftung begonnen, noch nicht fertig bezahlt | bekommt beim Abschluss die Wirkung, die beim ersten Beitrag angekündigt war. Fällt der Abschluss nach den Beginn der Kopplung, ist das Wachstum nicht mehr zulässig: **offene Entscheidung,** Vorschlag die neue Wirkung und zusätzlich der volle Materialeinsatz zurück |
| Zwillingsbau vor seinem Stichtag fertig | sein dauerhaftes Wachstum fiele unter denselben Befund. Bisher wurde keine Hälfte bezahlt. Entsteht einer, ist er vor der Kopplung einzeln zu entscheiden |
| Markthalle und andere Handelsbauten | gewonnene Stunden bleiben, ab der Kopplung wächst der Wohlstand statt des Zuschlags |
| Alte und neue Dörfer | gleiche Regel; kein Dorf wird rückwirkend neu gerechnet |

**Gemessen:** Boni und Stiftung, die vor der Kopplung bezahlt wurden, führten in 18 von 18 Läufen über 330 Tage zu **keinem** Rückstand, auch wenn sie bei Beginn noch liefen ([Werte](validierung/altboni-tagesgrenze.csv)). Unverändert auslaufen lassen wäre danach möglich. Die Restgutschrift ist sicherer, weil sie Wachstum in der gekoppelten Zeit ausschließt.

Wie viele Boni in der Produktion laufen, ist nicht abgefragt; dafür gibt es keine Lesefreigabe.

## 6. Zielarchitektur

**Drei Teile, gemeinsam ab einem Zeitpunkt:**

1. **Gekaufte Wirkung ohne Wachstum** auf gekoppelten Karten (Abschnitt 4).
2. **Grunddorf für Zuzug und Vorrat.** Zuzug und Vorrat rechnen am Dorf mit allen Wirkungen seiner Käufe, aber so, als hätte kein Kauf ein Haus verdrängt. Gäste und Waisen zählen dort nicht mit. Die Prüfung nach E1 bleibt Wort für Wort dieselbe: tatsächliche Felder, tatsächlicher Vorrat, zwei Jahre Vorschau, 20 % Reserve, kein Zuzug am Mangeltag.
3. **Das wirkliche Dorf baut für dieselbe Haushaltszahl.** Hier hilft der Platztausch aus PR #293.

**Entwurf gerechnet:** Zuzug nach dem Dorf ohne den Kauf, 146 Vergleiche. 144 ohne Rückstand, **in keinem ein Mangeltag** im wirklichen Dorf. Zwei Läufe hatten an 1 und 3 Tagen zu wenige Wohnungen (Beginenhof, Heiler), ohne Platztausch. Der Entwurf ließ auch die Tragfähigkeit des Kaufs weg; in der Umsetzung muss sie zählen. Sie ist getrennt geprüft: 39 Käufe ohne verdrängtes Haus, Rückstand nur bei der Markthalle. **Das ist ein starker Hinweis, noch kein Beweis.**

**Braucht Stephans Entscheidung:** Teil 2 ändert, wie E1 gerechnet wird, und dass Gäste und Waisen im Vorrat mitzählen (C3, C11).

**Verworfen, weil gerechnet untauglich:**

- **Zuzug nach einem Normdorf mit üblichem Vorrat:** kein Rückstand in den zwei Probekäufen, aber bis zu 81 Mangeltage im Frühjahr nach Sommer- und Herbstgründung.
- **Normdorf, das von Anfang an alle Esser zählt:** nach einem Jahr 117 statt 306 Haushalte, trotzdem bis zu 72 Mangeltage.
- **Nur die Boni ersetzen:** die Käufe aus Abschnitt 1 verletzen die Grenze weiter.

## 7. PR #290, Migrationen und Abhängigkeiten

**PR #290 darf so nicht gemergt werden.** Er ist offen und Draft (`284d8ae7`), aber überholt:

- Die Nummern 0237 und 0238 sind auf `main` durch die Dorffragen belegt.
- Seine Zeitkennungen liegen vor dem jüngsten eingespielten Eintrag. Der Migrator würde beide Dateien **überspringen**.
- Beide sind auf den 09.01.2027 geschrieben. 0227 bricht ab dem 07.01. ab.

**Ohne Handeln passiert nichts:** `versorgung_since` ist auf allen öffentlichen Karten leer. Nur `lab` koppelt am 05.01. von selbst.

| Sache | Lage nach der Verschiebung |
| --- | --- |
| Geldpaket 09.01.2027 | bleibt. Ab dann bringt die Stiftung Wachstum, ohne Kopplung zulässig |
| Dorffragen 03.01.2027 | bleiben |
| Meister (#291) 19.01.2027, davor #266 | hängen fachlich nicht an der Nahrung. Die beschlossene Reihenfolge „erst Nahrung“ passt nicht mehr: Der Meister muss bis 18.01., 18:00 UTC eingespielt sein. **Braucht eine Entscheidung.** #291 braucht außerdem eine neue Tornummer, Tor 7 ist belegt |
| E9 | nur für den 09.01.2027 abgenommen. Neues Datum: frischer Export, neue Rechnung, neue Abnahme |
| Zulässige Tage | bis 28.02.2027 oder 01.06. bis 21.09.2027 |
| `OEFFENTLICH_AB` (Tor 5) und die Spielhinweise in acht Sprachen | nennen noch den 09.01.; harmlos, vor der Aktivierung ändern. Tor 5 lädt alte Tabs am 09.01. ohnehin zugleich mit dem Geldpaket neu |
| Export am 06.01., 03:00 UTC | abgeschaltet; er gehört direkt vor den neuen Termin |
| `lab`-Prüfung am 05. und 06.01. | bleibt sinnvoll: Buchung und Hintergrundlauf ändern sich nicht |

**Widerspruch in den Beschlüssen:** Das Geldpaket nahm am 30.12.2026 ein bis zwei fehlende Haushalte durch die Stiftung im ersten Winter ausdrücklich hin, und der Stiftungstext sagt das den Spielern in acht Sprachen. Die Tagesgrenze vom 31.12.2026 schließt es aus. Mit der neuen Stiftungswirkung entfallen Ausnahme und Text.

### Nötige PRs

| PR | Inhalt | Migration |
| --- | --- | --- |
| A | Grunddorf für Zuzug und Vorrat, Regelfassung 3 | keine; die Datenbank nimmt jede Regelfassung ab 1 an |
| B | Ersatzwirkungen, Restgutschrift, Texte in acht Sprachen | **eine:** Materialgaben, Bonusgrenze, Stichtag |
| C | Platztausch aus #293, vom Zwillingsbau getrennt oder mit ihm | mit Zwillingsbau eine (Vorlage liegt vor), sonst keine |
| D | Einreihung mit neuem Datum, neuen Nummern (heute 0239 und 0240) und Zeitkennungen; ersetzt #290 | **zwei:** Stichtag und Schonfrist |

## 8. Kürzester sicherer Weg

1. **Entscheidungen** zu Abschnitt 4 bis 6.
2. **PR A und B bauen und gezielt prüfen:**
   - jeder käufliche Gegenstand und jeder Ersatzbonus gegen dasselbe Dorf ohne ihn, drei Lagen, zwölf Gründungsmonate, Schwerpunkt September bis Februar: 0 Rückstandstage;
   - E1-Kriterien mit dem Grunddorf: zwölf Gründungsmonate, Ertrag 0,8 und 0,5, kein Mangel durch die Regel;
   - Restgutschrift und kostenlose Antworten; Code gegen Datenbank.
3. Unabhängige Prüfung, Merge, Migration zu B, Veröffentlichung.
4. **Ein voller Dorftag auf `lab`** mit der neuen Regel (höchstens 26 Stunden).
5. **Am selben Tag:** frischer Export, E9-Rechnung, Abnahme, dann Lauf von D.
6. **48 Stunden** Mindestabstand (feste Schranke der Migration), dann Start um 00:00 UTC.

**Die vollständige N1-Simulation ist nicht nötig:** Erträge, Vorräte, E9-Tabelle und Einkommen aus Gebäuden bleiben, und Schritt 2 misst genau die geänderten Stellen. Nötig würde sie, wenn Preise oder dauerhafte Punkte der Stiftung stärker als vorgeschlagen steigen.

**Termin:** Von der Veröffentlichung bis zum Start vergehen mindestens **vier bis fünf Tage**. Steht sie am 08.01., ist der **13.01.2027** der früheste Tag. Realistisch ist die **zweite Januarhälfte**, weil drei Produktentscheidungen und eine unabhängige Prüfung davor liegen. Spätester Winterstart ist der 28.02.2027 mit Lauf bis 26.02.; danach geht es erst ab dem 01.06.2027.

## 9. Grenzen

- Modelldörfer, keine Produktionsdaten. Gewöhnliche Käufe mit zwei Gründungstagen und 60 Tagen.
- Handelsbauten außer der Markthalle, Gäste und Waisen sind nicht einzeln gemessen.
- Die Ersatzwerte sind gerechnet, nicht im Gesamtverlauf simuliert.
