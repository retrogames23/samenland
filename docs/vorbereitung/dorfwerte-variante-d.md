# Dorfwerte: Vorbereitung der Variante D

Stand 30.12.2026, `main` `5d3c4915`. **Vorbereitet, nicht umgesetzt und nicht freigegeben.** Grundlage: Beschluss vom 09.12.2026 „keine rein dekorativen Kennzahlen“. Welche Variante gilt, entscheidet Stephan.

## Was sich ändert

| Wert | Heute | Variante D |
| --- | --- | --- |
| Nahrung | Punkte aus Bauten, Rang und Straßen, ohne Wirkung | Balken entfällt, sobald die Nahrungskopplung öffentlich läuft. Die Karte „Nahrung und Zuzug“ zeigt den echten Vorrat |
| Gesundheit | Punkte, ohne Wirkung | **Krankheitsrisiko in Prozent**, als Zahl ohne Balken: genau der Wert, mit dem die Steuer rechnet; höchstens 9 % im tiefen Winter, weniger ist besser |
| Wohlstand | echter Wert | bleibt |

Der geprüfte Änderungssatz liegt bereit: [dorfwerte-variante-d.patch](dorfwerte-variante-d.patch). Er ändert nur die Anzeige in alter und neuer Oberfläche samt Hinweistext in acht Sprachen. Keine Regel, keine Migration.

- **Wann der Nahrungsbalken verschwindet:** wenn auf der Karte Zulassungen gebucht sind **und** der öffentliche Zeitpunkt (`OEFFENTLICH_AB`, 09.01.2027) erreicht ist. Fällt der Nahrungslauf aus, bleibt der Balken von selbst stehen. Die Karte `lab` verliert ihn nicht früher.
- **Alte Oberfläche:** Sie zeigt den echten Vorrat nicht. Dort entfällt der Balken ersatzlos; eine Zeile dafür wäre eigene Arbeit.
- **Geprüft:** Typprüfung, 2 neue Tests, `ui-round2`, `ui2`, `zuzug-hinweis`, `game-refresh` (alte und neue Oberfläche). Nicht im Browser angesehen, keine volle CI. Das Bild im Spiel muss vor einem Merge geprüft werden.
- **Hochzeitstag:** Das Risiko zeigt dann 0 %, wie es die Regel sagt.

## Texte, die nicht stimmen

Mit den Balken verlieren diese Zusagen auch den letzten Bezug. Sie stehen jeweils in acht Sprachen (`i18n.ts`: de, en, zh, ja; `lang/fr.ts`, `es.ts`, `ar.ts`, `hi.ts`). **Im Änderungssatz sind sie noch nicht geändert.**

| Ort | Heute | Nötige Änderung |
| --- | --- | --- |
| `rank.perks.trade`, Meister | „höhere Mitgift, +10 Nahrung“ | „+10 Nahrung“ streichen |
| `rank.perks.culture`, Geselle | „+10 Gesundheit“ | „+1 Wohlstand“ (gilt ab 09.01.) |
| `rank.perks.culture`, Meister | „+20 Gesundheit“ | „+1 Wohlstand“ (gilt ab 09.01.) |
| `rank.perks.farm`, Geselle | „+10 Nahrung“ | „+1 Wohlstand“ (gilt ab 09.01.) |
| `rank.perks.farm`, Meister | „+10 Nahrung, höhere Mitgift, Zunftbier“ | „+10 Nahrung“ streichen |
| `charter.bonus.trade` | „Handelswege erhöhen den Nahrungswert“ | streichen |
| `charter.bonus.culture` | „+15 Gesundheit, deutlich weniger Kranke …“ | nur „+15 Gesundheit“ streichen, der Rest stimmt |
| `charter.bonus.farm` | „+15 Nahrung, 5 % schnelleres Wachstum“ | „+15 Nahrung“ streichen |
| `charter.paths` culture, farm | „Mehr Vitalität“, „Höherer Nahrungswert“ | „Weniger Kranke“; bei farm nur „schnellerer Zuzug“ |
| Ehrenämter, aus `TITLE_BONUS` erzeugt | „+5 Nahrung“, „+10 Gesundheit“ usw. | Punkte nicht mehr nennen; die Ämter sind kostenlos und bleiben reine Ehre |
| `twin.pacts.shield` | „+10 Gesundheit für beide Städte“ | **Entscheidung nötig, siehe unten** |
| `twin.pacts.culture` | „+5 % Wachstum, Feste wirken stärker“ | „Feste wirken stärker“ streichen: Der Segen am Festtag wirkt bei jedem Bund gleich |
| `fest.joyText` | „Die Gesundheitsanzeige steigt.“ | „Das Krankheitsrisiko sinkt auf null.“ |
| `lang/ui2.ts` `attrNote` | erklärt die alten Balken | nach dem Änderungssatz ungenutzt, entfernen |
| `lang/economy-guide.ts` `hud`, `care` | „drei Werte“, „Stimmungsbild“, „Was Nahrung und Gesundheit bewirken“ | auf Krankheitsrisiko und Wohlstand umschreiben |
| `lang/zuzug-nahrung.ts` `guide`, letzter Satz | „Der Balken ‚Nahrung‘ zeigt Bauten …“ | streichen, er erscheint erst, wenn der Balken weg ist |

Auch „höhere Mitgift“ bei den Zunfträngen bringt praktisch nichts: In allen gemessenen Dörfern stand der Wert dahinter schon vor dem Kauf auf dem Höchststand ([Messung](../meister-wohlstand.md)).

`effect-texts.test.ts` und `zuzug-hinweis.test.ts` schreiben einige dieser Sätze fest und müssen mitgeändert werden. `RANK_BONUS`, `TITLE_BONUS` und die Teile Nahrung und Gesundheit in `attributes()` lassen sich danach entfernen. Vorher prüfen: Der Teil `wealth` hebt weiterhin die Mitgift.

## Was Stephan entscheiden muss

1. **Variante D: ja oder nein.**
2. **Schutzbund.** Von den drei Bünden zusammengewachsener Städte hat er keine echte Wirkung; Handelsbund und Kulturbund bringen +10 % und +5 % Wachstum. Ohne Gesundheitsbalken wäre er leer. Möglich sind eine echte Wirkung (etwa ein geringeres Krankheitsrisiko, vorher messen), das Entfernen aus der Auswahl oder ein ehrlicher Text ohne Wirkung. Der Bund ist kostenlos. Bestehende Schutzbünde müssen bei jeder Lösung bedacht werden.

## Nächste Schritte nach einer Freigabe

1. Öffentlichen Start der Nahrungskopplung abwarten und nachprüfen.
2. Änderungssatz auf aktuellem `main` anwenden, Texte der Tabelle in acht Sprachen ergänzen, Ansicht auf Telefon und Rechner prüfen, volle CI.
3. Merge und Veröffentlichung, je mit eigener Freigabe. Keine Migration.
