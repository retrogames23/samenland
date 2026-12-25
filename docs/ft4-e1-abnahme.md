# FT4 E1 – Messung gegen die neun Abnahmekriterien

Stand 25.12.2026, gemessen mit dem Stand von PR #236 (Zuzugsregel, Dorfplan nach Zulassung, Nahrungsberufe zuerst). **Messbericht, keine Abnahme.** Die Abnahme entscheidet Stephan.
Simulationen auf künstlicher Karte, keine echten Dörfer.

## 1. Normaljahr: kein Mangeltag in allen zwölf Gründungsmonaten

Regelmäßiges Spiel, Bauernmark, Kornland, Gründung am 4. des Monats.

| Monat | Tage | Mangeltage | Haushalte Tag 90 / 180 / 365 / 730 |
| --- | --- | --- | --- |
| Januar | 365 | 0 | 15 / 142 / 660 / – |
| Februar | 365 | 0 | 18 / 328 / 669 / – |
| März | 365 | 0 | 47 / 382 / 673 / – |
| April | 365 | 0 | 137 / 414 / 663 / – |
| Mai | 365 | 0 | 143 / 414 / 636 / – |
| Juni | 730 | 0 | 143 / 369 / 601 / 1.098 |
| Juli | 730 | 0 | 143 / 247 / 508 / 1.098 |
| August | 730 | 0 | 143 / 156 / 512 / 1.098 |
| September | 365 | 0 | – / – / 564 / – |
| Oktober | 365 | 0 | 29 / 32 / 558 / – |
| November | 730 | 0 | 15 / 22 / 614 / 1.098 |
| Dezember | 365 | 0 | – / – / 650 / – |

September und Dezember stammen aus der Messung zu PR #233. Dort auch ohne Mangeltag: sparsames Spiel (Handwerk, Oktober), Optimierer (Handel, Oktober), Gelegenheitsspiel (Handwerk, Oktober) und ein
Bestandsdorf ab Tag 150.

## 2. Missjahr: monatelanger Mangel, danach Erholung

Alle Erträge im ersten Jahr mit dem Faktor 0,8 oder 0,5, danach normal. **Solche Jahre gibt es im Spiel heute nicht**; die Erträge sind fest. Es ist ein Belastungstest nach Kriterium 6.

| Gründung | Ertrag | Mangeltage | Anteil der Mahlzeiten, der an ihnen fehlt | Haushalte am Ende |
| --- | --- | --- | --- | --- |
| November | 0,8 | 29 | 31 % | 546 (Tag 365) |
| Dezember | 0,8 | 27 | 29 % | 552 (Tag 365) |
| September | 0,8 | 86 | 47 % | 1.098 (Tag 730) |
| Juni | 0,8 | 70 | 49 % | 1.098 (Tag 730) |
| Bestandsdorf (Juli, ab Tag 150) | 0,8 | 13 | 34 % | 821 (Tag 500) |
| November | 0,5 | 185 | 28 % | 466 (Tag 365) |
| Juni | 0,5 | 244 | 70 % | 1.098 (Tag 730) |
| Juni, sparsam | 0,5 | 243 | 68 % | 724 (Tag 730) |
| Oktober, sparsam, Handwerk | 0,5 | 236 | 28 % | 439 (Tag 365) |
| Bestandsdorf (Juli, ab Tag 150) | 0,5 | 63 | 46 % | 821 (Tag 500) |

- Kein Lauf verliert einen Haushalt, keiner bleibt dauerhaft stehen. Die über 730 Tage gerechneten Dörfer mit regelmäßigem Spiel erreichen dieselbe Größe wie im Normaljahr.
- Ursache: Die Zuzugsregel rechnet mit normalen Ernten und 20 % Reserve. Fällt die Ernte schlechter aus, hat das Dorf im Sommer schon Familien aufgenommen, die es im Winter nicht ernährt.
- An Mangeltagen eines Missjahrs zogen in den Läufen noch Familien zu, weil die Regel für die nächsten Tage normale Erträge erwartet. E1 und E6 schließen Zuzug bei Mangel aus. Im Spiel kann das heute
  nicht eintreten, weil Vorschau und Tag mit denselben Erträgen rechnen. **Kommen je schwankende Ernten ins Spiel, muss die Regel vorher ergänzt werden.**

## 3. Die neun Kriterien

| Nr. | Kriterium | Messstand |
| --- | --- | --- |
| 1 | Zuzug nach tatsächlicher Versorgung | im Normaljahr belegt; im Belastungstest Zuzug an Mangeltagen, siehe oben |
| 2 | kein dauerhafter Stillstand | belegt. Längste Zuzugspause im Normaljahr 133 Tage (Gründung Oktober), im Missjahr 248 Tage |
| 3 | keine Abwärtsspirale | belegt, auch bei 0,5 |
| 4 | keine Vertreibung | belegt: Die Haushaltszahl fiel in keinem Missjahr-Lauf |
| 5 | keine künstliche Nahrung | durch den Rechenkern gegeben; die Datenbank prüft die Mengenbilanz jeder Zeile |
| 6 | stabil bei 0,8 und 0,5 | Wachstum stabil, **aber nicht mangelfrei**. Ob das genügt, ist offen |
| 7 | alle zwölf Gründungsmonate | gemessen, Normaljahr ohne Mangel |
| 8 | Sommergründungen im folgenden Frühjahr | gemessen (Juni bis August über 730 Tage, September über 365), kein Mangel |
| 9 | Herbst- und Wintergründungen vor der ersten Ernte | gemessen (Oktober bis Mai), kein Mangel |

## 4. Grenzen

- Die zwölf Monate sind mit einer Spielweise und einem Standort gerechnet; andere nur stichprobenartig im Oktober.
- An einzelnen Tagen ziehen deutlich mehr als die sonst höchstens 7 Haushalte zu: in 10 der 20 Läufe einmal 16 bis 25 bei rund 530 bis 560 Haushalten, in je einem Missjahr-Lauf einmal 9 und einmal 38.
  Einen Sprung bei rund 540 zeigt auch das Dorf ohne Kopplung. Der Takt folgt den Wachstumsstunden des jeweiligen Tages; Nachholen ist das nicht. Die beiden anderen Sprünge sind nicht einzeln untersucht.
- E9 ist damit nicht abgenommen.
