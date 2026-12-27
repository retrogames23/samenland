# Spital und Waage: +2 Wohlstand je Baustufe

Stand 27.12.2026. **Produktentscheidung Stephan, 27.12.2026.** Umgesetzt, **Schalter aus** (`GEMEINDEBAU_SINCE = null`): kein Stichtag, keine Migration, nicht veröffentlicht, nicht aktiv.

## Regel

- Jede fertig gebaute Stufe von Spital (1 bis 3) und Waage (1 und 2) hebt den Wohlstand um 2 Punkte, zusätzlich zu den Bürgerwerken und ihrer Obergrenze. Höchstens also 10 Punkte; der Wohlstand endet wie bisher bei 100.
- Es zählt die Fertigstellung, nie eine Rate, ein Kontorkauf oder eine Stiftung.
- Alle bisherigen Wirkungen bleiben. Kein anderes Gebäude und keine andere Wohlstandsregel ändert sich.
- Ab dem Stichtag zählen auch schon fertige Bauten. Gebuchte Steuertage davor bleiben unverändert.

**Warum keine Migration:** Die Bewohnersteuer rechnet allein der Server in TypeScript (`resident-tax.ts`). Die Datenbank kennt nur das alte Gemeinwohl (`village_civic_wealth`) für Mitgift und Hochzeitsabstand; es bleibt unberührt.

## Wirkung

Zusätzliche Steuer in Mark je Tag durch diese eine Stufe, Mittel über 180 Tage, je Kornland / Hügelland / Küste. Bisher sind es höchstens 1,3 Mark.

| Stufe | Preis | Dorf (Tag 75) | Kleinstadt (Tag 200) | Handelsstadt (Tag 400) | Hansestadt (Tag 600) |
| --- | --- | --- | --- | --- | --- |
| Spital 1 | 10.000 | 28 / 23 / 19 | 41 / 42 / 43 | 60 / 51 / 77 | 123 / 102 / 96 |
| Spital 2 | 18.000 | – | 49 / 43 / 47 | 51 / 59 / 92 | 95 / 113 / 76 |
| Spital 3 | 22.000 | – | – | 55 / 64 / 75 | 95 / 82 / 70 |
| Waage 1 | 12.000 | 27 / 22 / 16 | 44 / 36 / 40 | 50 / 59 / 92 | 94 / 112 / 76 |
| Waage 2 | 18.000 | – | 40 / 41 / 41 | 55 / 64 / 75 | 95 / 82 / 70 |

Haushalte und Bürger änderten sich in keiner der Messungen. „–“ heißt: in diesem Rang noch nicht baubar oder an der Stelle noch nicht im Angebot des Laufs. Messung: `kaufwirkung.ts` mit eingeschaltetem Schalter, ohne Nahrungskopplung.

## Geprüfte Nebenwirkungen

| Bereich | Ergebnis |
| --- | --- |
| Steuer | steigt. Kein Haus zahlt je weniger: Mehr Wohlstand kann ein Haus nur höher einstufen (Test über den ganzen Bereich) |
| Haushalte, Bürger, Zuzug | unverändert, sie lesen den Wohlstand nicht |
| Krankheit | unverändert; Spital 1 und 2 senken sie wie bisher |
| Nahrung | unverändert, Arbeit und Esser lesen den Wohlstand nicht |
| Kontorpreise, Lager, Holz und Stein | unverändert |
| Mitgift und Hochzeiten | unverändert, eigene Kennzahl |
| Aussehen | mehr Handwerker- und Patrizierhäuser, wie bei jedem anderen Zuwachs an Wohlstand |
| Stiftung | **wird etwas teurer:** Ihr Preis hängt an der Tagessteuer. Er steigt im selben Verhältnis wie die Einnahmen |

## Vor dem Stichtag

1. Freigabe von Merge, Stichtag (UTC-Tagesbeginn) und Veröffentlichung durch Stephan.
2. Im selben Commit `GEMEINDEBAU_SINCE` setzen und ein eigenes Tor in `client-protocol.ts` eintragen, damit alte Tabs neu laden. Ein Test verlangt das.
3. Der Kauftext in acht Sprachen erscheint ab dem Stichtag von selbst.

Code: `src/game/gemeindebau-wohlstand.ts`, `prosperity.ts`; Test: `gemeindebau-wohlstand.test.ts`.
