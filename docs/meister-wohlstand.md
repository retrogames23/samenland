# P2-B10: Was +1 Wohlstand für den Meister bringt

Stand 30.12.2026, `main` `5d3c4915`. **Messung. Entschieden hat Stephan am 30.12.2026: Der Punkt zählt über 100 hinaus, Preis 2.400 Mark. Regel und Umsetzung: [meister.md](meister.md).** „Heute“ meint hier den Stand davor. Die kurze Fassung zum Entscheiden war die [Entscheidungsvorlage P2-B10](entscheidungsvorlage_p2-b10_2026-12-30.md).

Frage: Lohnt sich der Meister (Zunftrang 3) in Handel, Handwerk und Bauernmark, wenn er dort wie bei den Gelehrten 1 Punkt Wohlstand bringt, und trägt das einen Preis von 2.400 Mark?

## Ergebnis

- **Heute bringt der Meister dort nichts Messbares.** In allen 48 Fällen: 0 Mark mehr Steuer, 0 Mark mehr Mitgift, kein Unterschied bei Einwohnern, Haushalten, Krankheit, Holz, Stein, Kontor und Nahrung.
- **Mit +1 Wohlstand bringt er rund 19 bis 35 Mark Steuer am Tag** um die Zeit des Kaufs, im Mittel 29. Später steigt der Wert auf 24 bis 55 (Tag 400) und 33 bis 86 (Tag 650).
- **2.400 Mark kommen als Mehrsteuer zurück:** in ganzen Dorfläufen nach 80 bis 132 Tagen, im Mittel nach 105 (regelmäßiges Spiel). Der Dom verschiebt sich dabei um höchstens zwei Tage. Wer durchgehend für Spital und Waage stiftet, zahlt mit der höheren Steuer aber auch höhere Stiftungspreise; siehe unten.
- **Der Nutzen endet bei 100 Wohlstand.** Das Kornland der Bauernmark erreicht das zwischen Tag 650 und 800; danach bringt der Punkt nichts mehr. Bis dahin ist der Preis mehrfach zurück. Wer den Meister erst bei 100 Wohlstand kauft, zahlt aber für nichts.

## Wie gemessen wurde

Ein Dorf wächst mit den echten Spielfunktionen bis zu einem Tag. Dann wird es zweimal 180 Tage weitergerechnet, einmal ohne und einmal mit Meister. Sonst kauft es in dieser Zeit nichts. Jeder Fall läuft mit der heutigen Regel und mit +1 Wohlstand.

- **58 Fälle:** drei Standorte (Kornland, Hügelland, Küste), alle vier Satzungen, Tag 300, 400, 650 und einzelne an Tag 800; dazu Vielspieler und Gelegenheitsspieler. 48 davon betreffen Handel, Handwerk und Bauernmark.
- **Voraussetzungen im Lauf:** Freibrief an Tag 1, zwei Handelswege (Tag 14 und 45), Geldpaket aktiv. An Tag 300 und 400 sind alle Dörfer Handelsstadt, an Tag 650 und 800 Hansestadt.
- **Gelegenheitsspieler** kaufen im Modell keine Monumente. Der vollendete Stadtturm fehlt ihnen, sie können den Meister also nicht erwerben. Ihre Werte stehen nur zum Vergleich in der Tabelle.
- Werte: [CSV](validierung/meister-wohlstand_2026-12-30.csv), Werkzeug: [Patch](validierung/meister-wohlstand_2026-12-30.patch), nur für eine Wegwerfkopie.

## Messwerte

Mehr Steuer je Tag in Mark, Mittel über 180 Tage, regelmäßige Spielweise, Regel mit +1 Wohlstand:

| Satzung | Tag 300 (Korn / Hügel / Küste) | Tag 400 | Tag 650 |
| --- | --- | --- | --- |
| Handel | 25 / 30 / 30 | 29 / 39 / 39 | 60 / 69 / 64 |
| Handwerk | 19 / 30 / 29 | 24 / 29 / 37 | 44 / 86 / 42 |
| Bauernmark | 19 / 24 / 35 | 27 / 39 / 48 | 50 / 64 / 76 |
| Gelehrte (gilt schon ab 09.01.) | 19 / 26 / 30 | 34 / 48 / 31 | 43 / 58 / 58 |

Das sind 0,4 bis 1,2 % der Tagessteuer.

| Wert | Wirkung des Punkts |
| --- | --- |
| Steuer | steigt, weil mehr Haushalte Fachleute und Wohlhabende werden |
| Mitgift | **0.** Der Wert dahinter stand in jedem Fall schon vor dem Kauf auf seinem Höchststand 100. „Höhere Mitgift“ stimmt für den Meister also praktisch nicht |
| Hochzeiten, Einwohner, Haushalte, Krankheit | kein Unterschied |
| Holz, Stein, Lager, Kontor, Nahrung | kein Unterschied |

## Tragfähigkeit der Preise

Tage bis zur Rückzahlung, aus den 180 Tagen ab Tag 300, regelmäßig und viel:

| Preis | bestes Dorf | Mitte | schwächstes Dorf |
| --- | --- | --- | --- |
| 800 | 23 | 28 | 43 |
| 1.600 | 45 | 55 | 85 |
| **2.400** | **68** | **83** | **128** |
| 3.200 | 90 | 110 | 171 |

- **Bezahlbar:** Ein Dorf nimmt zu dieser Zeit rund 3.400 bis 4.600 Mark Steuer am Tag ein. 2.400 Mark sind weniger als eine Tageseinnahme.
- **Ohne den Nutzen** wäre jede Erhöhung nur ein höherer Preis für nichts. Das widerspräche dem Grundsatz „Jede Ausgabe braucht einen Gegenwert“.

Das sind Hochrechnungen: Preis geteilt durch die gemessene Mehrsteuer. Die Tage aus ganzen Dorfläufen stehen im nächsten Abschnitt und gelten vor diesen.

## Ganze Dorfläufe mit 2.400 Mark und +1 Wohlstand

**Gemessen.** Zwei gleiche Dörfer, eines kauft den Meister nie, eines am ersten möglichen Tag. Alles andere läuft weiter: Einkäufe, Stiftungen, Monumentraten, Zuzug nach Nahrung. 40 Läufe: 16 ohne Meister, 16 mit, vier mit anderem Sparverhalten, vier mit mehr Material. Regelmäßiges Spiel bis Tag 450 an drei Standorten, gelegentliches bis Tag 560 im Kornland.

**Annahmen über den Spieler:** Er kauft den Meister, sobald er darf, und gibt an diesem Tag für nichts Größeres Geld aus. Der Gelegenheitsspieler kommt alle vier Tage und baut im Modell sonst keine Monumente. Hier baut er zusätzlich nur den Stadtturm, weil der Meister ihn voraussetzt.

| Satzung | Standort | Kauf am Tag | Mehrsteuer je Tag | 2.400 Mark zurück nach | Dom beginnt später um |
| --- | --- | --- | --- | --- | --- |
| Handel | Korn / Hügel / Küste | 240 / 260 / 260 | 22 / 24 / 33 | 121 / 104 / 91 Tagen | 2 / −1 / 1 Tage |
| Handwerk | Korn / Hügel / Küste | 250 / 260 / 270 | 19 / 24 / 30 | 132 / 105 / 80 Tagen | 1 / 0 / −1 Tage |
| Bauernmark | Korn / Hügel / Küste | 240 / 260 / 260 | 21 / 22 / 23 | 116 / 121 / 98 Tagen | 2 / 1 / 0 Tage |
| Gelehrte | Korn / Hügel / Küste | 270 / 280 / 280 | 23 / 28 / 37 | 109 / 98 / 83 Tagen | 1 / 2 / 2 Tage |
| **Gelegentlich,** Kornland | Handel / Handwerk / Bauern / Gelehrte | 261 / 261 / 253 / 281 | 30 / 32 / 27 / 26 | 116 / 94 / 83 / 98 Tagen | kein Dom |

Die Mehrsteuer ist jeden Tag im selben Dorf mit und ohne den Punkt berechnet. Die Differenz zwischen den zwei ganzen Dörfern bestätigt sie: 82 bis 140 Tage bis 2.400 Mark.

- **Ansparen:** null Tage. Das Dorf nimmt beim Kauf 2.500 bis 2.850 Mark Steuer am Tag ein. Der Gelegenheitsspieler kauft beim ersten Besuch nach dem Aufstieg.
- **Einwohner und Aufstieg:** Am Ende gleich viele Haushalte (ein Lauf: 11 mehr mit Meister), Hansestadt am selben Tag, höchstens eine Stiftung Unterschied. Zwischendurch fehlen höchstens 18 Haushalte, weil anderes ein paar Tage später fertig wird.
- **Wer weiter Stiftungen zahlt und nur die Monumentraten aussetzt,** kauft 5 bis 25 Tage später und beginnt den Dom 8 bis 22 Tage später. Zwischendurch fehlen bis zu 40 Haushalte, am Ende keiner. Das sind Kosten der eigenen Reihenfolge, nicht des Meisters.
- **Frühere Fassung dieses Abschnitts:** Dort stand eine Domverzögerung von rund 20 Tagen und im Kornland keine Rückzahlung bis zur Hansestadt. Das kam von genau diesem Sparverhalten und von zurückgerechneten Summen. Die Werte hier ersetzen das.

### Was die Stiftungen von der Mehrsteuer nehmen

Eine Stiftung kostet sieben Tagessteuern. Steigt die Steuer um 30 Mark, kostet jede neue Stiftung 210 Mark mehr und wirkt genauso lange.

- **Berechnet:** Wer Spital und Waage ohne Pause stiftet, gibt dafür die ganze Mehrsteuer wieder aus. Mietet er dazu so oft wie möglich die Bauhütte (eine Tagessteuer alle fünf Tage), kostet ihn das 120 % der Mehrsteuer, bei 30 Mark also 6 Mark mehr am Tag, als er einnimmt.
- **Gemessen:** Zählt man die höheren Stiftungsausgaben und den Kaufpreis gegen die Mehrsteuer, war bis zum Laufende in 5 von 16 Läufen Geld für anderes übrig. Die Zahl der Stiftungen blieb dabei gleich.
- **Einordnung:** Das gilt für jede Steuererhöhung im Spiel, auch für neue Einwohner, Spital und Waage. Es ist die beschlossene Stiftungsregel (P2-B11), keine Eigenheit des Meisters.

### Material

| | 20 Holz, 13 Stein | 60 Holz, 40 Stein |
| --- | --- | --- |
| Wert am Kontor, ohne Nachlass | 158 Mark | 480 Mark |
| Zukauf in den Läufen (Bauern / Handwerk / Handel / Gelehrte) | 0 / 0 / 0 / 0 Mark | 49 / 0 / 73 / 0 Mark |
| Rückzahlung | wie oben | höchstens zwei Tage länger |

Bei 60/40 ist das Lager im Kornland und an der Küste am Kauftag leer. Ein Dorf im Hügelland merkt es kaum.

## Grenze von 100 Wohlstand

- **Ein Kauf bei 100 ist heute möglich.** Weder Oberfläche noch Datenbank prüfen den Wohlstand.
- **Weit weg vom ersten Kauf (gemessen):** Beim frühesten Kauf standen die Dörfer bei 70 bis 78, am Laufende bei 82 bis 87.
- **Ab wann die Grenze erreicht ist (berechnet, alle Bauten vollendet):** Bauern und Gelehrte ab 4.334 Einwohnern, Handel und Handwerk ab 4.677; an der Küste, wo Windmühlenreihe und Hammerwerk fehlen, ab 4.677 und 5.063. Ohne Universität ab 7.250 (Bauern und Gelehrte im Binnenland). In den letzten 300 bis 400 Einwohnern davor wirkt der Punkt nur noch teilweise. Handelsstadt beginnt bei 1.500, Hansestadt bei 2.500.
- **Danach bringt auch ein früher gekaufter Meister nichts mehr.** Dasselbe gilt für alle anderen Käufe, die Wohlstand geben.
- **Zählte der Punkt des Meisters über 100 hinaus (gemessen an 198 Dorftagen, 4.000 bis 5.200 Einwohner):** im Mittel 49 / 61 / 45 Mark am Tag (Korn / Hügel / Küste), nie unter 23.

## Kann der Punkt schaden?

- **Steuer: nein, bewiesen.** Mehr Wohlstand hebt nur den Anteil der Fachleute und Wohlhabenden. Jeder Haushalt hat einen festen Wurf und kann dabei nur gleich bleiben oder aufsteigen.
- **Gemessen an 4.183 Tagen in 20 Läufen:** nie weniger Steuer, an 26 Tagen kein Unterschied, höchstens 13 davon am Stück. Das schwächste 30-Tage-Fenster brachte 131 Mark. An einzelnen Tagen liegt kein Haushalt genau zwischen den beiden Stufen.
- **Wachstum: keine eigene Wirkung.** Zuzug, Haushalte, Nahrung, Krankheit und Rang lesen den Wohlstand nicht. Er wirkt auf Steuer, Kleidung und Stand der Bewohner, Hausbild und Anzeige.

## Schon gekaufte Meister

- **Nichts wird gespeichert.** Der Server rechnet den Wohlstand jedes Mal aus der Liste der Käufe. Ein alter Meister zählt ab dem Stichtag von selbst mit.
- **Keine Doppelzählung.** Die Datenbank erlaubt den Meister je Dorf einmal, die Rechnung zählt ihn zusätzlich nur einmal. Geprüft auch mit einem künstlich doppelten Eintrag: +1.
- **Gelehrte bekommen den Punkt schon ab 09.01.** Es bleibt derselbe Punkt, kein zweiter.
- **Gebuchte Steuertage ändern sich nicht.** Dafür braucht die Regel einen eigenen Stichtag. Auch später nachgeholte Tage davor rechnen nach der alten Regel.

Werte: [Dorfläufe](validierung/meister-dorflaeufe_2026-12-30.csv), Werkzeuge: [Patch](validierung/meister-dorflaeufe_2026-12-30.patch), nur für eine Wegwerfkopie (`lauf.ts` Dorfläufe, `grenze.ts` und `ueber100.ts` Obergrenze, `bestand.ts` alte Meister). Ältere Läufe: [CSV](validierung/meister-preis-2400_2026-12-30.csv), [Patch](validierung/meister-preis-2400_2026-12-30.patch).

## Was gemessen, hochgerechnet und angenommen ist

| Art | Was |
| --- | --- |
| Gemessen im Modell | 58 Einzelfälle; 40 Dorfläufe; Mehrsteuer je Tag; Dom, Haushalte, Stiftungen; Wirkung über 100 |
| Berechnet aus den Regeln | Einwohnerzahl an der Grenze; kein Schaden an der Steuer; Anteil der Stiftungen an der Mehrsteuer |
| Hochgerechnet | Rückzahlung je Preis aus den Einzelfällen; Summen für „heute“ in den älteren neun Läufen |
| Angenommen | Spielweise, Reihenfolge der Käufe, zwei Handelswege, Gründungstag; Gelegenheitsspieler baut den Stadtturm |
| Nicht vorhanden | Daten echter Dörfer |

## Grenzen

- Modelldörfer, keine echten Spieler. Kein öffentliches Dorf war bei der letzten Prüfung Handelsstadt.
- In den 58 Einzelfällen kauft das Dorf 180 Tage lang nichts weiter. Käufe, die ebenfalls Wohlstand bringen, lassen es früher an die 100 stoßen.
- Brände, Bauzeiten und eine volle Truhe sind in der Einzelmessung nicht enthalten. Materialkosten stehen nicht in der Rückzahlung.
- Der Wert schwankt von Tag zu Tag stark, weil ganze Haushalte die Stufe wechseln. An einzelnen Tagen ist er null.

## Was Stephan entscheiden muss

Steht mit Optionen und Empfehlung in der [Entscheidungsvorlage](entscheidungsvorlage_p2-b10_2026-12-30.md).

## Technik nach einer Entscheidung

| Ort | Änderung |
| --- | --- |
| `src/game/geldpaket.ts` `kaufHebtWohlstand` | Meister für alle Satzungen, mit eigenem Stichtag, nie rückwirkend für gebuchte Steuertage |
| `src/game/economy.ts` `RANK_PRICE` und die Preisanzeige | neuer Preis ab dem Stichtag |
| `src/game/resources.ts` `INVESTMENT_PRICE` ↔ Datenbank `purchase_material` | nur falls das Material mitsteigt; sonst ausdrücklich beim alten Preis halten |
| Datenbank `purchase_guard` | neuer Preis: eine Migration mit eigener Freigabe. **Erst nach P2-B07** ([PR #266](https://github.com/retrogames23/samenland/pull/266)) oder im selben Lauf danach, sonst brechen dessen Prüfsummen |
| `i18n.ts` und `lang/*` `rank.perks`, Anleitung | „+1 Wohlstand“ statt „höhere Mitgift“ und „+10 Nahrung“, acht Sprachen |
| `src/lib/client-protocol.ts` | neues Tor am Stichtag, damit offene Tabs den Preis kennen |
