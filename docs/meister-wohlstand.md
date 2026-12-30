# P2-B10: Was +1 Wohlstand für den Meister bringt

Stand 30.12.2026, `main` `5d3c4915`. **Messung, kein Beschluss.** Preis, Nutzen und Datenbank sind unverändert; es gibt keine Migration dazu.

Frage: Lohnt sich der Meister (Zunftrang 3) in Handel, Handwerk und Bauernmark, wenn er dort wie bei den Gelehrten 1 Punkt Wohlstand bringt, und trägt das einen Preis von 2.400 Mark?

## Ergebnis

- **Heute bringt der Meister dort nichts Messbares.** In allen 48 Fällen: 0 Mark mehr Steuer, 0 Mark mehr Mitgift, kein Unterschied bei Einwohnern, Haushalten, Krankheit, Holz, Stein, Kontor und Nahrung.
- **Mit +1 Wohlstand bringt er rund 19 bis 35 Mark Steuer am Tag** um die Zeit des Kaufs, im Mittel 29. Später steigt der Wert auf 24 bis 55 (Tag 400) und 33 bis 86 (Tag 650).
- **2.400 Mark sind tragfähig:** Der Kauf allein ist nach 68 bis 128 Tagen zurück, im Mittel nach 83. Das liegt klar unter der Grenze von 365 Tagen. Im ganzen Dorflauf dauert es länger, wenn das Ansparen andere Bauten verschiebt, am deutlichsten im Kornland.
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

## Ganze Dorfläufe mit 2.400 Mark und +1 Wohlstand

Bestehendes Dorf, regelmäßige Spielweise, bis zur Hansestadt. Verglichen mit heute (800 Mark, ohne Nutzen).

| Standort | Meister gekauft: heute → neu | Mehr Steuer bis zur Hansestadt | Hansestadt |
| --- | --- | --- | --- |
| Kornland | Tag 240 → 265 | rund 1.100 Mark | unverändert Tag 450 |
| Hügelland | nicht protokolliert → 264 | rund 4.700 Mark | unverändert Tag 470 |
| Küste | Tag 260 → 273 | rund 7.000 Mark | unverändert Tag 520 |

- **Einwohner und Aufstieg leiden nicht.** Rang und Haushalte bleiben praktisch gleich, in den Läufen ohne Ansparen auch der Verfall und beim Vielspieler.
- **Das Kornland hat den Preis bis zur Hansestadt noch nicht zurück.** Wer spart, baut den Dom später und verliert dessen Nutzen in dieser Zeit. Danach bringt der Punkt weiter Steuer, bis 100 Wohlstand erreicht sind. Die Rückzahlung oben gilt also für den Kauf allein.
- **Der Modellspieler kauft den Meister nur, wenn er dafür anspart.** Ohne Ansparen steckt er täglich alles in Monumentraten und Stiftungen; an Kornland und Küste hatte er den Meister bis Tag 330 nicht, dem Ende dieser Prüfung. Für die Tabelle zahlt er deshalb keine Raten, bis der Meister gekauft ist. Ein Mensch kann einfach ein bis zwei Tage warten.

Werte: [CSV](validierung/meister-preis-2400_2026-12-30.csv), Werkzeug: [Patch](validierung/meister-preis-2400_2026-12-30.patch), nur für eine Wegwerfkopie. Die Summen für heute sind aus den Gesamteinnahmen zurückgerechnet.

## Grenzen

- Modelldörfer, keine echten Spieler. Kein öffentliches Dorf war bei der letzten Prüfung Handelsstadt.
- Während der 180 Tage kauft das Dorf nichts weiter. Käufe, die ebenfalls Wohlstand bringen, lassen es früher an die 100 stoßen.
- Brände, Bauzeiten und eine volle Truhe sind in der Einzelmessung nicht enthalten. Materialkosten stehen nicht in der Rückzahlung.
- Der Wert schwankt von Tag zu Tag stark, weil ganze Haushalte die Stufe wechseln. An einzelnen Tagen ist er null.

## Was Stephan entscheiden muss

1. **Bekommt der Meister in Handel, Handwerk und Bauernmark +1 Wohlstand?**
2. **Welcher Preis gilt?** Er gälte für alle vier Satzungen, auch für die Gelehrten.
3. **Gilt der Punkt auch für schon gekaufte Meister?** Beim Geldpaket war es so.
4. **Bleibt das Material beim alten Preis** (20 Holz, 13 Stein) oder steigt es mit (60 und 40)? Bei den Monumenten blieb es beim alten Preis. Die Dorfläufe rechnen mit altem Material.
5. **Reicht es, dass der Kauf bei 100 Wohlstand nichts mehr bringt**, wenn die Oberfläche das vor dem Kauf sagt?

**Empfehlung, kein Beschluss:** +1 Wohlstand auch für schon gekaufte Meister, Preis 2.400 Mark, Material wie bisher, Hinweis vor dem Kauf bei 100 Wohlstand.

## Technik nach einer Entscheidung

| Ort | Änderung |
| --- | --- |
| `src/game/geldpaket.ts` `kaufHebtWohlstand` | Meister für alle Satzungen, mit eigenem Stichtag, nie rückwirkend für gebuchte Steuertage |
| `src/game/economy.ts` `RANK_PRICE` und die Preisanzeige | neuer Preis ab dem Stichtag |
| `src/game/resources.ts` `INVESTMENT_PRICE` ↔ Datenbank `purchase_material` | nur falls das Material mitsteigt; sonst ausdrücklich beim alten Preis halten |
| Datenbank `purchase_guard` | neuer Preis: eine Migration mit eigener Freigabe. **Erst nach P2-B07** ([PR #266](https://github.com/retrogames23/samenland/pull/266)) oder im selben Lauf danach, sonst brechen dessen Prüfsummen |
| `i18n.ts` und `lang/*` `rank.perks`, Anleitung | „+1 Wohlstand“ statt „höhere Mitgift“ und „+10 Nahrung“, acht Sprachen |
| `src/lib/client-protocol.ts` | neues Tor am Stichtag, damit offene Tabs den Preis kennen |
