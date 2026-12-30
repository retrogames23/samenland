# FT4 E1 – Messung gegen die neun Abnahmekriterien

Stand 25.12.2026, gemessen mit der fertigen Zuzugsregel (Dorfplan nach Zulassung, Nahrungsberufe zuerst, Zuzugsstopp am Mangeltag). **Messbericht, keine Gesamtabnahme.**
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

## 2. Vergleich mit dem Stand ohne Kopplung

Zwei Spielweisen (regelmäßig, sparsam), zwölf Gründungsmonate, Bauernmark, Kornland, 365 Tage. Ausgangswerte: `ft3-3/e9-ursache-365.csv`.

| | ohne Kopplung | mit der fertigen Regel |
| --- | --- | --- |
| Mangeltage | 2.105 | 3 |
| ungedeckte Mahlzeiten | 788.605 | 5 |

Die drei Mangeltage sind jeweils der erste Dorftag bei sparsamer Gründung im Juni, Juli und August. Der Anfangsvorrat E9 ist dort null, es fehlen eine bis drei Mahlzeiten.

**Sparsames Kornland-Dorf:** Die Vorlage zu E9 warnte, es könne durch die Kopplung stehen bleiben. Das geschah in keinem der zwölf Monate; nach einem Jahr hat es immer 496 Haushalte.

**Andere Standorte und Spielweisen, Gründung im Oktober**, mit der fertigen Regel nachgerechnet, 365 Tage, jeweils 0 Mangeltage: Optimierer im Kornland (556 Haushalte), Optimierer und regelmäßiges Spiel mit
Handelssatzung am Tor (556 und 560), Gelegenheitsspiel am Fluss-Tor (520), sparsames und Gelegenheitsspiel mit Handwerkssatzung (478 und 508).

## 3. Missjahr: zeitweise Mangel, danach Erholung

Alle Erträge im ersten Jahr mit dem Faktor 0,8 oder 0,5, danach normal. Solche Jahre gibt es im Spiel heute nicht; es ist ein Belastungstest nach Kriterium 6.

**Entscheidung Stephan, 25.12.2026:** Kriterium 6 verlangt Stabilität, nicht Mangelfreiheit. Entscheidend sind keine dauerhafte Verringerung der Haushalte, keine Vertreibung, keine Abwärtsspirale, kein
dauerhafter Stillstand und weiteres Wachstum nach der Rückkehr normaler Ernten. Zuzug an einem tatsächlichen Mangeltag bleibt unzulässig.

**Regelergänzung:** Ergibt die tatsächliche Tagesrechnung mit den vorgesehenen Neuankömmlingen einen ungedeckten Bedarf, kommt an diesem Tag niemand, und es wird nichts gebaut. Am nächsten Tag wird
neu entschieden, vom heutigen Stand aus im Takt von Kurve B. Die Zweijahresvorschau mit 20 % Reserve bleibt, wie sie ist (`zuzug.ts` `tagMitZuzug`).

Mit der Regelergänzung nachgerechnet:

| Gründung | Ertrag | Mangeltage | ungedeckte Mahlzeiten vorher → jetzt | Zuzug an Mangeltagen vorher → jetzt | Haushalte am Ende |
| --- | --- | --- | --- | --- | --- |
| November | 0,5 | 182 | 15.609 → 2.341 | 95 → 0 | 116 (Tag 365) |
| Juni | 0,5 | 241 | 91.189 → 40.647 | 64 → 0 | 1.096 (Tag 730) |

Die November-Gründung wächst im Halbernte-Jahr erst ab Tag 300 wieder und ist an Tag 365 entsprechend kleiner als ohne die Ergänzung (466).

Vor der Regelergänzung gerechnet, nicht wiederholt:

| Gründung | Ertrag | Mangeltage | Haushalte am Ende |
| --- | --- | --- | --- |
| November | 0,8 | 29 | 546 (Tag 365) |
| Dezember | 0,8 | 27 | 552 (Tag 365) |
| September | 0,8 | 86 | 1.098 (Tag 730) |
| Juni | 0,8 | 70 | 1.098 (Tag 730) |
| Bestandsdorf (Juli, ab Tag 150) | 0,8 | 13 | 821 (Tag 500) |
| Juni, sparsam | 0,5 | 243 | 724 (Tag 730) |
| Oktober, sparsam, Handwerk | 0,5 | 236 | 439 (Tag 365) |
| Bestandsdorf (Juli, ab Tag 150) | 0,5 | 63 | 821 (Tag 500) |

Kein Lauf verliert einen Haushalt, keiner bleibt dauerhaft stehen.

**Berichtigung:** Die erste Fassung schrieb, Zuzug an Mangeltagen könne im heutigen Spiel nicht eintreten. Das war zu weit gefasst. Die Vorschau lässt auch Gäste, Waisen und Hochwasser weg; ein wirklicher
Tag kann deshalb schon heute schlechter ausfallen als vorausgesehen. In den Läufen zum Normaljahr kam das außer am ersten Dorftag nicht vor.

## 4. Die neun Kriterien

| Nr. | Kriterium | Messstand |
| --- | --- | --- |
| 1 | Zuzug nach tatsächlicher Versorgung | belegt, einschließlich Zuzugsstopp am Mangeltag |
| 2 | kein dauerhafter Stillstand | belegt. Längste Zuzugspause im Normaljahr 133 Tage (Gründung Oktober), im Halbernte-Jahr rund 300 Tage (Gründung November) |
| 3 | keine Abwärtsspirale | belegt, auch bei 0,5 |
| 4 | keine Vertreibung | belegt: In keinem Missjahr-Lauf fiel die Haushaltszahl |
| 5 | keine künstliche Nahrung | durch den Rechenkern gegeben; die Datenbank prüft die Mengenbilanz jeder Zeile |
| 6 | stabil bei 0,8 und 0,5 | **im getesteten Umfang bestanden** (Entscheidung Stephan, 25.12.2026) |
| 7 | alle zwölf Gründungsmonate | gemessen mit zwei Spielweisen |
| 8 | Sommergründungen im folgenden Frühjahr | gemessen (Juni bis August über 730 Tage, September über 365), kein Mangel |
| 9 | Herbst- und Wintergründungen vor der ersten Ernte | gemessen (Oktober bis Mai), kein Mangel |

**Das ist keine Gesamtabnahme von FT4.**

## 5. Grenzen

- Die zwölf Monate sind mit zwei Spielweisen an einem Standort gerechnet; andere Standorte und Spielweisen nur stichprobenartig im Oktober.
- Die Läufe der regelmäßigen Spielweise im Normaljahr entstanden vor dem Zuzugsstopp. Sie hatten keinen Mangeltag, der Stopp hätte dort nie gegriffen.
- An einzelnen Tagen ziehen deutlich mehr als die sonst höchstens 7 Haushalte zu: in 10 der ersten 20 Läufe einmal 16 bis 25 bei rund 530 bis 560 Haushalten, in je einem Missjahr-Lauf einmal 9 und einmal 38.
  Einen Sprung bei rund 540 zeigt auch das Dorf ohne Kopplung. Der Takt folgt den Wachstumsstunden des jeweiligen Tages; Nachholen ist das nicht. Die beiden anderen Sprünge sind nicht einzeln untersucht.
- Diese Messung ist keine E9-Abnahme; die erfolgte getrennt am 29.12.2026 ([Umfang](ft3-3-e9-bestandspruefung.md)).

## 6. Umfang von FT4

**Entscheidung Stephan, 25.12.2026.** FT4 umfasst die Kopplung von Zuzug und Versorgung (E1) mit E6 Stufe 1. Auf die Zeit nach FT4 verschoben und keine Voraussetzung für die Abnahme:

| Beschluss | Verhältnis zur Zuzugsregel |
| --- | --- |
| E6 Stufe 2 (Krankheitsrisiko), Stufe 3 (begrenzte Abwanderung) | nicht umgesetzt; Schwellen und Ziel fehlen |
| P2-B02 Familiengrößen | Die Regel zählt die wirklichen Esser. Andere Größen ändern die Messwerte; dann nachmessen |
| P2-B04 Zuordnung nach Hausart | Die Regel begrenzt die Zahl der Haushalte, nicht ihre Wohnung |
| E2 Häuser als physische Grenze | Zugelassen wird nur, wer eine Wohnung hat; zusätzliche Wohnungen hängen weiter an den Radien 18 und 30 (`dwellingSlots`). Bei Änderung nachmessen |
| E7 Einwohnerbuch | nur für E6 Stufe 3 nötig (20.12.2026) |

Die Beschlüsse selbst gelten weiter. Vorhandene oder unabhängig laufende Arbeiten dazu werden weder gelöscht noch zurückgesetzt oder blockiert.

**E6 Stufe 1 ist gewahrt:** An tatsächlichen Mangeltagen gibt es keinen Zuzug. Eine Geburtenmechanik, die die Einwohnerzahl erhöht, gibt es derzeit nicht. Wird später eine eingeführt, ist die Mangelregel dort erneut zu berücksichtigen.
