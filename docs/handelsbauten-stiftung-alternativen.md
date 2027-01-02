# Handelsbauten und Stiftung: andere Wirkungen für die Nahrungskopplung

Stand 01.01.2027. Auftrag Stephan: untersuchen und vorlegen. **Nichts umgesetzt, keine Regel geändert, keine Migration.** Alle neuen Werte sind Vorschläge.

> **Entschieden am 01.01.2027 (Stephan)** und abgeschaltet gebaut: Handelsabgabe wie empfohlen; Stiftung mit 0,02 Mark, vier Tagessteuern und höchstens fünf **je Dorf** statt je Bau; kein zusätzliches Wohnhaus; keine Kaufpause. Maßgeblich sind die Dokumente der jeweiligen PRs ([Reihenfolge](reihenfolge-offene-prs.md)). **Geändert am 02.01.2027 (Beschluss A):** keine Obergrenze und keine Wartezeit mehr.
>
> **Berichtigt am 01.01.2027:** Dieses Papier sagt an mehreren Stellen, ohne Wachstumswirkung habe es keinen Rückstand gegeben. Das stimmt nur für die gemessenen 45 bis 60 Tage. Über 150 Tage lagen damals auch Dörfer mit Heiler oder Bibliothek zurück, im schlimmsten Fall 33 Tage und 6 Haushalte: Diese Bauten geben Platz, Familien kommen früher, essen früher mit, und im Spätwinter pausiert der Zuzug. #318 behebt das mit einer anderen Rechnung ([Grunddorf](ft4-e1-grunddorf.md)).

## Kurz

1. **Markthalle, Börse, Oper und Stiftung brauchen vor der Kopplung eine andere Wirkung.** In großen Dörfern kosten sie heute bis zu 28 Tage und 8 Haushalte. Das sind mehr Rückstände, als bisher berichtet.
2. **Zwei Ursachen, nicht eine.** Ein Teil kommt aus einem Fehler in der Zuzugsrechnung. Der größere Teil kommt aus dem Wachstum selbst und bleibt auch ohne den Fehler.
3. **Empfehlung Handelsbauten:** statt Wachstum mehr **Handelsabgabe je Bewohner**. Die gibt es schon: Dörfer mit Handelssatzung nehmen heute 0,15 Mark je Bewohner und Tag ein.
4. **Empfehlung Stiftung:** dauerhaft 0,02 Mark je Bewohner und Tag, höchstens fünf je Bau, zum Preis von 4 Tagessteuern. +1 Wohlstand geht auch, verliert aber kurz vor 100 seinen Wert.
5. **Aus #318 sind 30 % Reserve und die Unterbringung bei Nachbarn nötig.** Das zusätzliche Wohnhaus je Bau ist es nach der Messung nicht.
6. **Aus #319 ist die Pause von sieben Tagen nicht nötig.** Ich empfehle, sie zu streichen.

## 1. Warum Käufe Haushalte kosten

Gemessen mit der Regel aus #318: dasselbe Dorf mit und ohne genau einen Kauf, 60 Tage lang Tag für Tag ([Werte](validierung/handelsbauten-tagesgrenze.csv)). Drei Lagen, acht Gründungszeiten von Januar 2026 bis Dezember 2027, 160 bis 1.090 Haushalte. Die fehlerhafte Suche (Ursache A) ist hier schon behoben.

| Kauf | Vergleiche | mit Rückstand | längster Rückstand | größter Rückstand | **ohne Wachstumswirkung** |
| --- | --- | --- | --- | --- | --- |
| Markthalle | 30 | 4 | 27 Tage | 6 Haushalte | 20 Vergleiche, **0** |
| Börse, alle Stufen | 30 | 3 | 27 Tage | 6 Haushalte | 20 Vergleiche, **0** |
| Oper, alle Stufen | 30 | 3 | 28 Tage | 8 Haushalte | 20 Vergleiche, **0** |
| eine Stiftung | 30 | 2 | 4 Tage | 2 Haushalte | 20 Vergleiche, **0** |
| zwei Stiftungen | 30 | 2 | 20 Tage | 3 Haushalte | 20 Vergleiche, **0** |

Fast alle Fälle liegen in der **Werkbank** im Januar bis März, mit 270 bis 850 Haushalten. Börse und Oper sind dort zum Vergleich auch in Dörfern gerechnet, deren Rang sie noch nicht kaufen dürfte. Im Dorf mit 850 Haushalten wären sie erlaubt. Die Markthalle war in allen Dörfern eingesetzt, auch ohne Handelssatzung.

Die letzte Spalte zeigt: **Ohne Wachstumswirkung gab es in 100 Vergleichen keinen einzigen Rückstandstag**, auch nicht bei der Markthalle, deren Versorgungswirkung dabei blieb.

**Ursache A, ein Fehler in der Suche.** Jeden Tag prüft das Spiel, wie viele Familien das Dorf zwei Jahre lang ernährt. Es halbiert dabei den Bereich und nimmt an: Reicht die Nahrung für 150 Haushalte nicht, dann auch nicht für 151. Das stimmt nicht immer, denn die 151. Familie kann den fehlenden Bauern mitbringen. Im Dorf am Tor zur Welt wollte die Kurve am 26.01.2028 ohne Kauf 151 Haushalte und traf 151. Mit Kauf wollte sie 152, prüfte 150, fand „reicht nicht“ und blieb bei 149. Die Familien kamen einen Tag später. Im früheren Bericht stand als Grund, sie hätten zu früh mitgegessen. **Das war für diese Fälle falsch.** Der Fehler steckt auch in der Regel, die ab 05.01.2027 auf der Testkarte `lab` läuft; dort trifft er nur Testdörfer, für wenige Tage und Haushalte.

**Ursache B, das Wachstum selbst.** Diese Bauten heben die Obergrenze des Handels. Sie gilt für das ganze bisherige Dorfalter, deshalb springt das Wachstum am Kauftag: im großen Dorf kommen in 60 Tagen rund 200 Stunden dazu. Familien kommen früher und essen früher mit. In der Werkbank reicht der Vorrat dann im Januar nicht für die nächsten.

Ursache A lässt sich beheben, ohne eine Regel zu ändern: alle Möglichkeiten von oben nach unten prüfen statt halbieren. Ursache B verschwindet nur, wenn der Kauf kein Wachstum mehr gibt.

**Ein Restfall bei gewöhnlichen Bauten.** Heiler und Beginenhof hatten in einer Werkbank mit künstlich auf 80 % gesenkter Ernte je einen Tag mit einem Haushalt Rückstand (03.04.2028). Diese Bauten geben Platz für mehr Familien, und das Dorf hatte in den 60 Tagen zusammen 990 Haushaltstage **mehr**. Bei normaler Ernte: 28 Vergleiche solcher Bauten, kein Rückstand. Missernten gibt es im Spiel nicht. Ein Beweis, dass Versorgungsbauten nie einen Tag kosten, ist das aber nicht; das gilt auch für die Versorgungswirkung der Markthalle. Die Angabe „206 gewöhnliche Käufe ohne Rückstand“ in #318 bleibt als Messung richtig, ist aber nicht vollständig.

## 2. Handelsbauten

Modelldörfer ohne Kopplung, drei Lagen, vier Satzungen, zwei Straßen, regelmäßiges und gelegentliches Spiel ([Dorfwerte](validierung/handelsbauten-dorfwerte.csv), [Gegenwert](validierung/handelsbauten-gegenwert.csv), [Werkzeug](../scripts/ersatzwirkung/handelsbauten.ts)). Mit Kopplung wachsen Dörfer im ersten Jahr ähnlich schnell, aber in einem schlechten Winter bringt das Wachstum gar nichts.

### Was ein Punkt und was ein Zuschlag wert ist

| Dorftag | Haushalte | Bewohner (Mittel) | Tagessteuer | +1 Wohlstand, Mark/Tag | +0,01 Mark je Bewohner, Mark/Tag | +1 % Steuer, Mark/Tag |
| --- | --- | --- | --- | --- | --- | --- |
| 20 | 31–42 | 106 | 86–152 | 0 | 1 | 1 |
| 75 | 144–174 | 460 | 509–724 | 3 | 5 | 6 |
| 200 | 408–459 | 1.229 | 1.880–2.363 | 21 | 12 | 21 |
| 300 | 536–602 | 1.644 | 2.654–3.397 | 22 | 16 | 30 |
| 400 | 639–757 | 2.081 | 3.345–4.686 | 21 | 21 | 40 |
| 550 | 802–902 | 2.589 | 4.445–5.755 | 40 | 26 | 51 |
| 730 | 954–1.129 | 3.167 | 5.516–7.302 | 41 | 32 | 64 |

### Markthalle (450 Mark, nur Handelssatzung, ab Siedlung)

- **Heute:** Versorgungsbau (+15 % Platz für Haushalte), zwei Bürgerwerke, Handelsgrenze +5 %. Nur die Handelsgrenze verursacht Ursache B.
- **Bleibt:** Versorgungsbau und Bürgerwerke. Sie machen mehr als 90 % des Werts aus (110.000 bis 660.000 Mark im Jahr).

| Mark im 1. Jahr | Tag 20 | Tag 75 | Tag 200 | Tag 400 | Tag 730 |
| --- | --- | --- | --- | --- | --- |
| **heute**, nur Wachstum | 500–3.100 | 800–3.600 | 1.700–8.000 | 2.500–12.700 | 7.700–49.400 |
| **M1, empfohlen:** +0,02 Mark je Bewohner und Tag | 800 | 3.400 | 9.000 | 15.200 | 23.100 |
| M2: +1 Wohlstand | 0 | 1.100 | 7.800 | 7.800 | 15.000 |
| M3: jeder Marktverkauf bringt 5 Mark mehr | 1.700 | 1.800 | 1.800 | 1.800 | 1.800 |
| M4: Kontor 10 % billiger | 0 | 0–150 | 0–800 | 0–160 | 0–280 |

M3 gilt für tägliche Spieler; wer selten kommt, hat etwa 450 Mark im Jahr. M4 ist zu schwach. M1 folgt dem heutigen Wert in jeder Phase am besten und trägt den Preis an Tag 75 in rund sieben Wochen.

### Börse (Schütting, 140.000 Mark in vier Stufen, ab Handelsstadt)

- **Heute:** Stufe 1 hat keine eigene Wirkung. Stufe 2 und 4 verkürzen Wege, Stufe 3 hebt die Handelsgrenze. Dazu Händler als Arbeitsplätze und zwei Bürgerwerke.
- **Heute schon zu teuer:** Das Wachstum bringt 0 bis 47.000 Mark im Jahr. Am Tor zur Welt mit Leuchtturm bringt es fast nichts, weil die Grenze dort schon erreicht ist.

| Mark im 1. Jahr, alle Stufen | Tag 300 | Tag 550 | Tag 730 | Preis verdient nach (Tag 730) |
| --- | --- | --- | --- | --- |
| **heute**, nur Wachstum | 0–21.000 | 0–37.000 | 0–47.000 | 3 Jahren bis nie |
| **B1, empfohlen:** +0,02 Mark je Bewohner für **jede** der vier Stufen | 48.000 | 75.600 | 92.500 | 1,5 Jahren |
| B2: +1, +2, +2 Wohlstand für Stufe 2 bis 4 | 38.000 | 64.000 | 87.000 | 1,6 Jahren, bei 100 Wohlstand nie |
| B3: Kontor und Ankauf 10 % besser | unter 1.000 | unter 1.000 | unter 1.000 | nie |

B2 müsste über 100 hinaus zählen, sonst ist es für weit gewachsene Dörfer wertlos. B1 gibt auch der ersten Stufe (24.500 Mark) einen Gegenwert, den sie heute nicht hat.

### Oper (Artushof, 6.600 Mark in vier Stufen, ab Hansestadt, im Modell etwa ab Tag 500)

- **Heute:** Stufe 3 und 4 heben Handel und Handelsgrenze. Dazu zwei Händler und zwei Bürgerwerke.
- **Sehr billig für ihre Wirkung:** 37.000 bis 84.000 Mark im Jahr für 6.600 Mark. Zwei Drittel davon kommen am Kauftag auf einmal.

| Mark im 1. Jahr | Tag 550 | Tag 730 | Preis verdient nach (Tag 730) |
| --- | --- | --- | --- |
| **heute**, nur Wachstum | 37.000–50.000 | 52.000–84.000 | 1 bis 2 Monaten |
| **O1, empfohlen:** +0,03 Mark je Bewohner, 0,01 an Stufe 3 und 0,02 an Stufe 4 | 28.300 | 34.700 | 10 Wochen |
| O2: +1 Wohlstand je Stufe 3 und 4, über 100 hinaus | 29.000 | 30.000 | 11 Wochen |
| O3: +0,06 Mark je Bewohner, etwa wie heute | 56.700 | 69.400 | 5 Wochen |

O1 ist weniger als heute. Mit O3 brächte die Oper für 6.600 Mark drei Viertel dessen, was die Börse für 140.000 bringt.

### Leuchtturm

Nicht im Auftrag, hat aber dieselbe Art Wirkung (Handelsgrenze, kürzere Wege). Mit zwei Straßen bringt sein Wachstum im ersten Jahr nur −1.300 bis +2.600 Mark. Vorschlag: +0,01 Mark je Bewohner für die fertige dritte Stufe (4.500 Mark im Jahr an Tag 200, 11.600 an Tag 730). Ohne Entscheidung bleibt hier eine Lücke in der Tagesgrenze.

### Wechselwirkungen

- **Haushalte, Zuzug, Nahrung:** Die Abgabe liest nur die Zahl der Bewohner. Sie ändert keine.
- **Satzungen:** Die Markthalle gibt es nur mit Handelssatzung, die übrigen Bauten für alle. Handelsdörfer hätten mit allen vier Bauten 0,29 statt 0,15 Mark je Bewohner. Der Abstand zwischen den Satzungen gehört vor dem Bau in eine lange Simulation.
- **Andere Käufe:** Wer mehr Platz und Nahrung baut, verdient auch an der Abgabe mehr. Meister, Zwillingsbau und Dom bleiben unberührt, weil die Abgabe den Wohlstand nicht hebt.
- **Krankheit:** Die heutige Handelsabgabe fällt an Kranken nicht aus. Das bliebe so.

## 3. Stiftung

### Kosten und Ertrag heute

Regelmäßig spielender Schulze mit Spital und Waage, drei Lagen ([Werte](validierung/stiftung-gegenwert.csv)).

| Dorftag | Haushalte | Preis, 7 Tagessteuern | Preis, 4 Tagessteuern | **heute:** Wachstum im 1. Jahr | Anteil am Preis |
| --- | --- | --- | --- | --- | --- |
| 20 | 31–42 | 602–1.008 | 344–576 | 1.300–1.520 | 130–250 % |
| 75 | 144–173 | 3.640–4.599 | 2.080–2.628 | 1.960–2.280 | 43–63 % |
| 120 | 301–321 | 8.638–9.072 | 4.936–5.184 | 2.260–2.880 | 26–32 % |
| 200 | 431–459 | 13.839–15.372 | 7.908–8.784 | 2.300–2.520 | 16–17 % |
| 300 | 566–602 | 19.733–22.001 | 11.276–12.572 | 2.060–2.460 | 10–12 % |
| 400 | 713–757 | 26.481–30.562 | 15.132–17.464 | 2.000–2.780 | 7–9 % |
| 550 | 846–911 | 33.796–39.123 | 19.312–22.356 | 2.220–2.580 | 6–7 % |
| 730 | 1.102–1.170 | 45.773–51.758 | 26.156–29.576 | 2.480–3.560 | 5–8 % |

Dazu kommen 30 Holz und 20 Stein (240 Mark). **Ab etwa 300 Haushalten kommt im ersten Jahr höchstens ein Drittel zurück, im großen Dorf weniger als ein Zehntel.** Das gilt mit und ohne Kopplung.

### Ursache der Rückstände

Dieselben zwei wie oben. Der Fall aus dem letzten Bericht (Tor zur Welt, 75 Tage) kam nur aus der Suche. In der großen Werkbank bleiben auch mit fehlerfreier Suche Rückstände: bei einer Stiftung 1 bis 4 Tage, bei zweien 6 bis 20 Tage und bis zu 3 Haushalte.

### Alternativen ohne Einfluss auf Haushalte und Nahrung

Die 15 % weniger Krankheit und das günstigere Kontor bleiben in jeder Variante für 14 Tage.

| Wirkung und Preis | Ertrag im Jahr, Tag 200 | Tag 400 | Tag 730 | Preis verdient nach |
| --- | --- | --- | --- | --- |
| **S1, empfohlen:** dauerhaft +0,02 Mark je Bewohner, 4 Tagessteuern | 9.000 | 15.200 | 23.100 | 11 bis 15 Monaten, in jeder Größe |
| S2: dauerhaft +1 Wohlstand, 4 Tagessteuern (bisheriger Vorschlag) | 6.100–8.300 | 7.800 | 15.000–19.000 | 12 bis 26 Monaten, bei 100 Wohlstand nie |
| S3: wie S2 für 7 Tagessteuern | 6.100–8.300 | 7.800 | 15.000–19.000 | 2 bis 4 Jahren |
| S4: +10 % Steuern für 14 Tage, 4 Tagessteuern | 2.900–3.200 | 5.400–6.200 | 9.200–10.400 | nie, 35 % kommen zurück |

**Eine Wirkung über 14 Tage löst das Problem nicht.** Kostet sie weniger, als sie bringt, kauft man sie ohne Ende. Kostet sie mehr, ist sie Verschwendung. Nur eine bleibende Wirkung mit fester Obergrenze trägt sich.

**Zum Vorschlag +1 Wohlstand, höchstens 5 je Bau, 4 Tagessteuern:** zulässig und besser als heute. Er hat aber ein Ende: An Tag 730 steht das Dorf bei 95 bis 97 Wohlstand, und zehn Punkte bringen dort **genau so viel wie fünf**. Man müsste den Verkauf kurz vor 100 sperren oder den Wert über 100 hinaus zählen, wie beim Meister. Er nimmt außerdem allen anderen Wohlstandskäufen den Platz unter 100 weg. Die Abgabe (S1) hat beide Probleme nicht.

### Preis und Obergrenze

- Vier Tagessteuern wären eine Änderung von P2-B11, die neue Wirkung eine von P2-B13.
- Höchstens fünf je Bau: zusammen 0,20 Mark je Bewohner, an Tag 730 rund 630 Mark am Tag oder etwa 10 % der Steuer.
- Nach der fünften endet der Geldabfluss durch Stiftungen. Seit die Truhe das Dreifache fasst, ist er nicht mehr nötig, damit Einnahmen nicht verfallen; das gehört in der langen Simulation noch einmal geprüft.

### Bereits bezahlte und laufende Stiftungen

| Fall am Stichtag | Vorschlag |
| --- | --- |
| abgelaufen | Alle Wachstumsstunden bleiben. Keine neue Wirkung. |
| läuft noch | Der Rest des Wachstums wird sofort gutgeschrieben. Krankheit und Kontor laufen bis zum Ende weiter. |
| begonnen, noch nicht fertig bezahlt | Neue Wirkung zum neuen Preis. Ist schon mehr eingezahlt, wird der Unterschied gutgeschrieben. |

Die neue Obergrenze zählt nur Stiftungen ab dem Stichtag. Bei den Handelsbauten gilt dasselbe für das Wachstum; wer sie schon hat, bekommt die neue Wirkung dazu. Auf den öffentlichen Karten beginnen Stiftungen mit Wachstum erst am 09.01.2027.

## 4. Offene Regeln aus #318

### 30 % Reserve im Grunddorf

- **Warum:** Mit 20 % entscheidet an einzelnen Tagen der wirkliche Vorrat statt des Grunddorfs. Dann lagen 19 von 48 gewöhnlichen Käufen zurück, bis zu 11 Tage und 2 Haushalte.
- **25 % reichten in 40 Vergleichen auch**, ohne Rückstand. Das ist weniger breit geprüft als 30 % (206 Vergleiche in #318).
- **Wen es betrifft:** jedes gekoppelte Dorf, am stärksten wachsende Dörfer im Winter.
- **Nebenwirkung:** etwas langsamerer Zuzug. Nach einem Jahr stehen je nach Lauf 4 % weniger bis 13 % mehr Haushalte als nach der bisherigen Regel. Mangeltage gibt es in keinem normalen Jahr.
- **Empfehlung:** 30 %. Der Sicherheitsabstand ist wichtiger als etwas schnelleres Wachstum.

### Unterbringung bei Nachbarn (Einlieger)

Gemeint sind Nachbarn **im eigenen Dorf**, nicht Nachbardörfer. Eine zugelassene Familie ohne fertiges Haus wohnt so lange bei anderen, isst, arbeitet und zahlt Steuer.

- **Warum:** Ohne sie muss die Familie auf ihr Haus warten, und jeder Bauplatz eines Kaufs verschiebt den Zuzug. Dann lagen 18 von 48 Käufen zurück, bis zu **55 Tage und 9 Haushalte**.
- **Wen es betrifft:** alle wachsenden Dörfer. In jungen Dörfern 16 bis 47 Tage in den ersten Monaten. In Dörfern vom Oktober 2026, die ab Januar 2027 gekoppelt wachsen, 63 bis 221 von 361 Tagen. Im Mittel sind es 15 bis 17 Familien, höchstens 23, nie mehr als 7 % der Haushalte.
- **Frühere Angabe berichtigt:** Ich hatte „im größeren Dorf keine“ geschrieben. Das galt nur für kurze Vergleiche.
- **Nebenwirkung:** Das Dorf hat zeitweise mehr Familien als Wohnungen. Auf der Karte ist das nicht zu sehen; ein Satz in der Dorfanzeige wäre ehrlich.
- **Empfehlung:** ja. Ohne sie ist die Tagesgrenze null nicht zu halten.

### Ein zusätzliches Wohnhaus je Bau

- **Warum es gebaut wurde:** Ein Kauf belegt einen Hausplatz. Der Plan sollte dafür ein Haus mehr vorsehen.
- **Messung:** Ohne diese Regel gab es in 69 Vergleichen **keinen** Rückstand, und die Zahl der Tage mit untergebrachten Familien blieb gleich. Die Unterbringung erledigt das schon.
- **Nebenwirkung:** Dörfer mit vielen Käufen bekommen mehr Häuser, als ihr Plan vorsieht, und verbrauchen mehr Bauland.
- **Empfehlung: streichen.** Eine Regel weniger, ohne gemessenen Nachteil. Nach dem Streichen muss der ganze Satz Vergleiche aus #318 noch einmal laufen.

## 5. Offene Regeln aus #319

### Werte der Ersatzgaben

Angemessen. Jede der 27 bezahlten Antworten bringt an jedem Messtag mehr, als sie kostet: reine Materialgaben 8 bis 48 Mark Überschuss, mit Festfreude an Tag 200 195 bis 680 Mark ([Werte](validierung/ersatzwirkungen-gegenwert.csv)). Drei Punkte fallen auf:

- **Festfreude (+5 Wohlstand für 3 bis 5 Tage) ist in großen Dörfern viel stärker als Material.** Das Erntefest für 20 Mark bringt an Tag 200 195 bis 374 Mark Überschuss, der Geselle für 80 Mark 32. Das liegt in der Größe des heutigen Wachstumsbonus und ist kein Fehler.
- **Backtag und Händlerherberge bringen nur 8 und 9 Mark.** Erlaubt, aber kaum reizvoll. Auf Wunsch je zwei Holz mehr.
- Ein volles Lager sperrt die Antwort. Sie kostet dann nichts.

### Sieben Tage Pause zwischen bezahlten Gaben von Besuchern

Modell mit 24 Dörfern über 60 Tage, Werte je 30 Tage:

| Regel | bezahlte Gaben | Überschuss in Mark |
| --- | --- | --- |
| ohne Pause, 1 Besuch am Tag | 11 | 165–188 |
| ohne Pause, 2 bis 4 Besuche am Tag | 22–27 | 360–449 |
| 3 Tage Pause | 6,5–8,4 | nicht gerechnet |
| **7 Tage Pause (gebaut)** | **3,5–4** | 50–69 |
| heutige Regel (höchstens sechs laufende Boni) | 21–25 | – |

- **Für die Tagesgrenze ist die Pause nicht nötig.** Die Gaben berühren weder Haushalte noch Nahrung.
- **Sie nimmt den Spielern zwei Drittel bis sechs Siebtel der heute möglichen Käufe.**
- Der Grund war die Sorge vor einem zweiten Holzfällerlager. Ohne Pause verdient ein sehr aktiver Spieler bis zu 15 Mark am Tag, das Lager bringt etwa 16. Dafür muss er aber mehrmals täglich kommen und antworten.

**Empfehlung: Pause streichen.** Festfreude addiert sich nicht, sie kann bei sehr aktiven Spielern nur länger laufen (an Tag 200 rund 100 Mark am Tag). Wer das begrenzen will, begrenzt besser nur die Festfreude.

## 6. Technische Anforderungen

| Teil | Aufwand | Datenbank |
| --- | --- | --- |
| Suche in der Zuzugsrechnung berichtigen | klein; nur Regelfassung 3, Rechenzeit je Dorftag etwa 25 bis 60 % höher | nein |
| Abgabe je Bewohner für Handelsbauten | klein; die Steuer rechnet der Server schon in TypeScript | nein |
| Wachstum der Handelsbauten ab dem Stichtag einfrieren | mittel; der Unterschied am Stichtag wird zum festen Guthaben, sonst würde das Dorfalter sinken | nein |
| Stiftung: Wirkung und laufende Reste | mittel | nein |
| Stiftung: Preis 4 Tagessteuern, Obergrenze fünf, Gutschrift | mittel | **ja, eine Migration** |
| Pause streichen | klein | Vorlage in #319 ändert sich, noch nicht eingespielt |

Alles braucht **denselben Stichtag wie die Kopplung**.

## 7. Was Stephan entscheiden muss

| | Frage | Empfehlung |
| --- | --- | --- |
| 1 | Wirkung der Handelsbauten | Abgabe je Bewohner: Markthalle 0,02, Börse 0,02 je Stufe, Oper 0,01 und 0,02, Leuchtturm 0,01 |
| 2 | Wirkung, Preis und Obergrenze der Stiftung | S1: 0,02 je Bewohner, 4 Tagessteuern, höchstens fünf je Bau |
| 3 | Übergang für laufende und angefangene Stiftungen | wie in der Tabelle |
| 4 | 30 % Reserve im Grunddorf | ja |
| 5 | Unterbringung bei Nachbarn im eigenen Dorf | ja |
| 6 | ein zusätzliches Wohnhaus je Bau | streichen |
| 7 | Werte der Ersatzgaben | wie gebaut |
| 8 | Pause von sieben Tagen | streichen |
| 9 | Zwillingsbau | Er gibt nach heutiger Regel noch 5 % Wachstum. Der schon beschlossene +1 Wohlstand (#293) muss spätestens mit der Kopplung gelten. |

## 8. Kürzester sicherer Weg zur Kopplung

1. Stephan entscheidet Abschnitt 7.
2. Unabhängig davon: #266 und #291 in einem Lauf bis 18.01.2027, 18:00 UTC.
3. Suche berichtigen, Handelsbauten und Stiftung bauen, alles abgeschaltet.
4. Den Zwillingsbau aus #293 dazunehmen.
5. **Alles zusammen messen:** Tagesgrenze an den harten Fällen aus Abschnitt 1 und breiter für Versorgungsbauten, lange Simulation für Satzungen und Truhe, Lasttest des Nachholens.
6. Nach dem 05.01.: Nachweis auf `lab`. Dort läuft noch die alte Regelfassung, er belegt also nur Buchung und Betrieb.
7. Neuer Stichtag, frischer Export für E9, Einreihen, Lauf mindestens 48 Stunden vorher. Winterstart spätestens 28.02.2027, sonst ab 01.06.2027.

**Der Winterstart ist knapp.** Ein Lauf bis 26.02. setzt voraus, dass die Entscheidungen in den nächsten Tagen fallen und die gemeinsame Messung beim ersten Mal null Rückstände zeigt.

## Grenzen

- Modelldörfer, keine echten. Zwei Straßen; mit vier Straßen sind Sprung und Wert der Handelsbauten größer.
- Die Werte der Alternativen sind Bewohner oder Wohlstandspunkte am Messtag mal 365, ohne weiteres Wachstum. In wachsenden Dörfern ist es mehr.
- Die Tagesgrenze ist je Kauf über 60 Tage gemessen, nicht bewiesen. Ohne Wachstumswirkung rechnen beide Dörfer im Grunddorf dasselbe; darauf stützt sich die Empfehlung.
- Die Läufe mit fehlerfreier Suche und mit abgeschaltetem Wachstum kamen aus einer Wegwerfkopie. Ihr Code ist nicht gepusht.
