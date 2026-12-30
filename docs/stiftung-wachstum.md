# Stiftung mit Wachstum (P2-B11 bis B14)

Stand 26.12.2026. Auftrag Stephan, 26.12.2026: 10 % Wachstumsbonus als eigener PR, mit drei Nachweisen vor dem Merge. **Der Code ist gebaut, aber für keine Karte eingeschaltet. Migration 0234 ist vorbereitet, nicht eingespielt.** Keine Abnahme.

## 1. Regel

| Punkt | heute | neue Regel |
| --- | --- | --- |
| Preis je Stufe | 4 Tagessteuern | **7 Tagessteuern** (B11) |
| Zugang | erste Baustufe steht | **erste Baustufe voll bezahlt** (B12) |
| Wirkung | Spital: Krankheitsrisiko ×0,85; Waage: Kontorpreise ×0,85 | zusätzlich **10 % Wachstum je gestiftetem Bau, additiv** (B13) |
| Rest (B14) | Stiftungszeit 14 Tage, Vorrat 28 Tage, Pause 7 Tage, Vorrang der Baustelle, Material, Reservierung | unverändert |

**Wo der Bonus wirkt:** Jede Stunde, in der ein Bau gestiftet ist, zählt als 1,1 Dorfstunden, wie der Wachstumsbonus der Begegnungen. Beschlossen sind die 10 %; diese Stelle ist die Umsetzung (`stiftGrowthHours` in `stiftungszeit.ts`, gelesen von `effAge`).

**Schalter:** ein Zeitpunkt je Karte, gleich in Code (`STIFT_NEU_SINCE`) und Datenbank (`stift_neu_since`). Beide stehen auf „nie“. Stunden vor dem Zeitpunkt zählen nicht, deshalb ändert sich kein gebuchter Steuertag und keine frühere Einwohnerzahl. Ab dann zählt auch die Restzeit laufender Stiftungen; geöffnete Stufen behalten ihren Preis.

**Folge von B12, zur Kenntnis:** Wer schon nach der Bezahlung stiftet, bekommt auch die bisherigen 15 % (Krankheit, Kontor), bevor der Bau steht, bei der Waage frühestens 14, beim Spital 21 Tage vor der Fertigstellung. Das folgt daraus, dass die Stiftungszeit unverändert mit dem Abschluss beginnt.

## 2. Nachweise an der umgesetzten Regel

Werkzeug `scripts/stiftung`: Simulation mit der neuen Regel, danach **dieselben Käufe und Zahlungen** täglich mit ausgeschalteter und eingeschalteter Regel ausgewertet. Zehn Dörfer (vier Standort-Satzungs-Paare, vier Spielweisen, vier Gründungszeiten), 400 oder 250 Tage.

**Ergebnis: Nachweis 1 und 2 sind erbracht. Nachweis 3 ist mit einer Einschränkung erbracht: kein Mangel, aber im ersten Winter fast kein Nutzen.**

| Dorf, Satzung, Spielweise, Gründung | Tage | eingezahlt (Mark) | Bürger am Ende: aus → an | Steuer | Tage mit weniger Bürgern, Haushalten oder Rang | gekoppelt: Haushalte aus → an | gekoppelt: Mangeltage | gekoppelt: Tage mit weniger Haushalten |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Kornkammer, Bauern, Regelmäßig, 26.12.2026 | 400 | 541.290 | 2.144 → 2.264 | +4,3 % | 0 | 719 → 752 | 0 | 0 |
| Tor zur Welt, Handel, Regelmäßig, 26.12.2026 | 400 | 557.063 | 2.172 → 2.260 | +4,0 % | 0 | 691 → 720 | 0 | 0 |
| Werkbank, Handwerk, Regelmäßig, 26.12.2026 | 400 | 474.369 | 2.122 → 2.234 | +5,2 % | 0 | 676 → 707 | 0 | 0 |
| Kornkammer, Kultur, Regelmäßig, 26.12.2026 | 400 | 498.242 | 2.041 → 2.192 | +5,1 % | 0 | 667 → 699 | 0 | 0 |
| Kornkammer, Bauern, Gelegenheit, 26.12.2026 | 250 | 151.071 | 1.444 → 1.494 | +2,6 % | 0 | 513 → 528 | 0 | 0 |
| Kornkammer, Bauern, Optimierer, 26.12.2026 | 250 | 168.410 | 1.513 → 1.579 | +3,0 % | 0 | 533 → 551 | 0 | 0 |
| Kornkammer, Bauern, Sparsam, 26.12.2026 | 250 | 9.348 | 1.049 → 1.051 | +0,2 % | 0 | 388 → 389 | 0 | 0 |
| Kornkammer, Bauern, Regelmäßig, 20.03.2027 | 250 | 174.085 | 1.521 → 1.570 | +2,5 % | 0 | 533 → 551 | 0 | 0 |
| Kornkammer, Bauern, Regelmäßig, 21.06.2027 | 250 | 174.135 | 1.523 → 1.573 | +2,5 % | 0 | 371 → 379 | 0 | 0 |
| Kornkammer, Bauern, Regelmäßig, 28.09.2027 | 250 | 174.050 | 1.523 → 1.573 | +2,5 % | 0 | 300 → 299 | 0 | 16 |

**1. Wachstumswirkung: positiv.** Ohne Nahrungskopplung, wie heute auf allen öffentlichen Karten, liegt das Dorf an keinem Tag unter dem Vergleich und hat am Ende 0,2 bis 7,4 % mehr Bürger. Ohne die neue Regel bringt dieselbe Einzahlung höchstens 149 Mark mehr Steuer.

**2. Nebenwirkungen: keine gefunden.** Krankheitsrisiko, Kontorfaktor und die Steuer beider Nachbardörfer sind an jedem Tag aller zehn Fälle gleich. Preise anderer Ausgaben, Vorrang, Material und Reservierung sind im Code und in der Datenbank nicht berührt. Zwei gewollte Folgen: Bei gleicher Bezahlung sind Stufen teurer (B11), und die alten 15 % können früher beginnen (B12, Abschnitt 1).

**3. Nahrungskopplung (FT4 E1): verträglich, aber wirkungslos, solange die Nahrung bremst.**

- Kein Mangeltag in allen zehn Fällen. In der Datenbank lässt sich ein gestiftetes Dorf 80 Tage lückenlos buchen, Einwohner und Steuer passen zusammen.
- Bei Gründung im Dezember, März und Juni bleibt ein Vorsprung von 1 bis 33 Haushalten.
- **Bei Gründung am 28. September** begrenzt im ersten Winter vor allem die Nahrung den Zuzug. Dieselben Käufe mit sechs verschiedenen Dorfkennungen: kein Mangel, am Ende zwischen 2 Haushalten weniger und 3 mehr, an 3 bis 70 von 216 Tagen ein bis zwei weniger. Vermutliche Ursache, nicht einzeln nachgewiesen: Das etwas früher gewachsene Dorf verbraucht seinen Vorrat früher.
- **Das strenge Kriterium K1 („an keinem Tag unter der Kontrolle“) ist damit gekoppelt im ersten Winter nicht erfüllt**, ungekoppelt schon. Der Spieler zahlt dort für einen Bonus, der kaum wirkt. Ob das hinnehmbar ist, entscheidet Stephan.

**Freie Läufe** (Geld fehlt an anderer Stelle), Bürger am Ende bei nie stiften / heutiger Regel / neuer Regel:

| Dorf | Tage | ungekoppelt | gekoppelt | verfallene Einnahmen (ungekoppelt) |
| --- | --- | --- | --- | --- |
| Kornkammer, Bauern, Regelmäßig, 26.12.2026 | 400 | 2.414 / 2.381 / 2.363 | 2.353 / 2.325 / 2.283 | 19 % / 5 % / 0 % |
| Tor zur Welt, Handel, Regelmäßig, 26.12.2026 | 400 | 2.202 / 2.198 / 2.162 | 2.180 / 2.146 / 2.119 | 29 % / 9 % / 0 % |
| Werkbank, Handwerk, Regelmäßig, 26.12.2026 | 400 | 2.199 / 2.201 / 2.173 | 2.175 / 2.124 / 2.111 | 27 % / 8 % / 0 % |
| Kornkammer, Kultur, Regelmäßig, 26.12.2026 | 400 | 2.104 / 2.098 / 2.084 | 2.082 / 2.023 / 2.034 | 28 % / 9 % / 0 % |
| Kornkammer, Bauern, Gelegenheit, 26.12.2026 | 250 | 1.495 / 1.495 / 1.544 | 1.495 / 1.495 / 1.541 | 64 % / 27 % / 12 % |
| Kornkammer, Bauern, Optimierer, 26.12.2026 | 250 | 1.510 / 1.510 / 1.565 | 1.510 / 1.510 / 1.562 | 52 % / 12 % / 0 % |
| Kornkammer, Bauern, Sparsam, 26.12.2026 | 250 | 1.078 / 1.078 / 1.080 | 1.078 / 1.078 / 1.078 | 79 % / 77 % / 74 % |
| Kornkammer, Bauern, Regelmäßig, 20.03.2027 | 250 | 1.526 / 1.528 / 1.577 | 1.528 / 1.526 / 1.579 | 51 % / 12 % / 0 % |
| Kornkammer, Bauern, Regelmäßig, 21.06.2027 | 250 | 1.530 / 1.530 / 1.580 | 890 / 890 / 929 | 51 % / 12 % / 0 % |
| Kornkammer, Bauern, Regelmäßig, 28.09.2027 | 250 | 1.530 / 1.530 / 1.580 | 869 / 869 / 869 | 51 % / 13 % / 0 % |

Nach 250 Tagen liegt das stiftende Dorf mit der neuen Regel meist vorn oder gleichauf. **Nach 400 Tagen hat es 1 bis 3 % weniger Bürger als eines, das nie stiftet:** Das Geld fehlt bei den Prestigebauten. Das sind Opportunitätskosten, nach Designziel 3 erlaubt. Der Geldüberschuss verschwindet bei aktiven Spielweisen fast ganz.

## 3. Datenbank

Migration `0234_stiftung_wachstum.sql`: zwei neue Funktionen (`stift_neu_since`, `stift_neu`), zwei geänderte Stellen in `stift_open`, drei in `stift_overview`. Keine Tabelle, keine Zeile, kein Stichtag; beim Einspielen ändert sich nichts. Zustandsprüfung und Rücknahme in `docs/sql/0234/`.
Setzt 0225 (PR #253) im Journal voraus. **Ab dem Merge läuft 0234 bei jeder anderen Lovable-Migration mit.**

**Reihenfolge, jeder Schritt mit eigener Freigabe:** Merge nach #253 → Migration → Veröffentlichung → Aktivierung (eigener PR: derselbe Zeitpunkt in der Zukunft in Code und Datenbank, dazu ein Hinweis an die Spieler und das Neuladen alter Tabs, `client-protocol.ts`).

## 4. Tests und Wiederholen

`src/game/stiftung-wachstum.test.ts` (Schalter, Stunden, Rückwirkung, Nebenwirkungen, Texte in acht Sprachen, gekoppelte Simulation), `src/lib/stiftung-wachstum.pg.test.ts` (Migration, Öffnen vor und nach dem Zeitpunkt, Einzahlen, Abschluss, 80 gebuchte Tage mit Nahrungskopplung), `StiftungCard.test.tsx`.

```
node scripts/stiftung/start.mjs --ausgabe <Ordner> [--tage 400] [--teil 1/2] [--fall 1]
```

## 5. Grenzen

Reine Simulation, keine Produktionsdaten. Gerechnet mit Spielcode `286b164e`; die ersten vier Fälle 400 Tage, die übrigen 250. Wie echte Spieler stiften, ist nicht gemessen. Marktverkäufe und Käufe folgen den Annahmen der Spielprofile.
