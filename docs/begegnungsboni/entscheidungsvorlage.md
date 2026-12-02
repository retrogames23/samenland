# Begegnungsboni – Entscheidungsvorlage

Stand 02.12.2026 · `main` `ae46fe3` · **nichts implementiert, keine Migration, kein PR**.
Rohdaten: `phase1-simulation.json`, `phase3-simulation.json` (46 Läufe). Werkzeug: `src/game/simulation/encounter-sim.ts`,
`begegnungsboni-phase3.test.ts` (nur Analyse; ohne `encounters` rechnet das Modell unverändert).

## Annahmen der Simulation

- Vollständiges Modell (`engine.ts` mit gebauten Regeln): zwei Handelsstraßen, Käufe, Monumente, Krankheit, Truhengrenzen
  und Verfall, Holz/Stein, Kontor, Ankauf, Gemeindebauten, Stiftungen. 730 Tage, Freibrief Handel.
- Identische Dörfer je Vergleich (gleicher Standort, gleiches Profil, gleiche Besucherfolge des Spiels).
- Profile: regelmäßig (täglich), Gelegenheit (alle 4 Tage), sparsam (alle 2 Tage, 400 Mark Reserve, kaum Investitionen).
- Annahmequote: Anteil der angebotenen Wirkungsantworten, die der Spieler nimmt (25, 50, 100 %).
- **Nicht erreicht in 730 Tagen:** Hansestadt an Werkstatt- und Küstenstandort (regelmäßig) und beim sparsamen Profil.
  Dort sind nur die Rangaufstiege verglichen, nichts ist hochgerechnet.

## 1. Die elf bestehenden Boni

Alle elf wirken auf demselben Weg: Die Entscheidung steht in `Seed.decisions`, `boonHours` zählt für die Laufzeit
zusätzliche Wachstumsstunden, `effAge` gibt sie an Haushalte, Steuer, Rang und Bauten weiter. Client und Server rechnen
gleich; der Server verbucht die Antwort.

| Bonus | Wirkung | Preis | Wachstumsstunden | Empfehlung |
|---|---|---|---|---|
| Geselle: beherbergen | +15 % für 3 Tage | 30 Mark | 10,8 | unverändert |
| Geselle: ansiedeln | +8 % für 7 Tage | 80 Mark | 13,4 | unverändert |
| Ruine: Kapelle | +10 % für 5 Tage | 60 Mark | 12,0 | unverändert |
| Witwe: aufnehmen | +6 % für 7 Tage | 40 Mark | 10,1 | unverändert |
| Mönch: abschreiben | +8 % für 5 Tage | 45 Mark | 9,6 | unverändert |
| Hochzeit: Fest | +10 % für 5 Tage | 60 Mark | 12,0 | unverändert |
| Landvermesser: Karte | +5 % für 7 Tage | 40 Mark | 8,4 | unverändert |
| Waise: aufnehmen | +5 % für 7 Tage | 20 Mark | 8,4 | unverändert |
| Lichtstube: Reigen (Allmende) | +5 % für 5 Tage | kostenlos | 6,0 | Wert unverändert; **keine echte Wahl** (andere Antwort ohne Wirkung) |
| Störer: dulden (Stadtleben) | +3 % für 4 Tage | bringt 10 Mark | 2,9 | Wert unverändert; **keine echte Wahl** (Geld und Bonus zugleich) |
| Gast: frei (Stadtleben) | +4 % für 4 Tage | kostenlos | 3,8 | Wert unverändert; **keine echte Wahl** |

**Begrenzung – wichtiger Befund:** Die Obergrenze von sechs gleichzeitig aktiven Boni ist heute **nicht in Kraft**. Die
Datenbank prüft sie erst ab dem Ratsbuch-Stichtag, und der steht auf 2100. Für tägliche Spieler ist das folgenlos (die
Grenze wurde in keinem Lauf erreicht); ein Vielspieler käme ohne Grenze auf rund 330 statt 186 Boni im Jahr (Phase 1).
Sonst begrenzen nur der Besucherrhythmus (2,5 bis 6 Stunden, eine offene Begegnung) und die Lotterie.

**Sichtbarkeit:** Das Spiel zeigt weder vor noch nach der Entscheidung, was ein Bonus bewirkt.

**Wirtschaftlicher Nutzen (Kornland, regelmäßig, 730 Tage):**

| Annahmequote | Hansestadt | Mehrsteuer | Kosten | Vermögen |
|---|---|---|---|---|
| ohne | Tag 650 | – | – | 1,389 Mio. |
| 25 % | Tag 630 | +36.000 | 2.390 | +1,5 % |
| 50 % | Tag 610 | +48.000 | 3.290 | +2,6 % |
| 100 % | Tag 590 | +115.000 | 7.430 | +4,6 % |

Gelegenheit: Tag 550 → 540. Werkstatt und Küste: Rangaufstiege 10 bis 20 Tage früher. Mit Allmende-Fragen in der
Simulation ändert sich das Bild nicht (Kornland 100 %: Tag 600 statt 590, weil die Fragen Besucherplätze belegen).

## 2. Feste oder dynamische Preise

Dynamisch gerechnet als Preis × Tagessteuer / 300 (nie unter dem festen Preis). Identische Dörfer, 100 % Annahme:

| Profil | Kosten fest → dynamisch | Mehrsteuer | Verfall fest → dynamisch | Vermögen fest → dynamisch | Hansestadt |
|---|---|---|---|---|---|
| regelmäßig | 7.430 → 71.099 | gleich | 845.000 → 784.000 | 1,453 → 1,450 Mio. | Tag 590 in beiden |
| Gelegenheit | 1.935 → 18.416 | gleich | 893.000 → 876.000 | 1,366 → 1,366 Mio. | Tag 540 in beiden |
| sparsam | 3.670 → 24.949 | gleich | 1,378 → 1,373 Mio. | 166.000 → 150.000 | nicht erreicht |

In keinem Lauf war ein Bonus unbezahlbar. Dynamische Preise ändern das Wachstum nicht, senken den Verfall um 1 bis 7 %
und treffen nur den sparsamen Spieler spürbar (Vermögen −10 %).

**Empfehlung: feste Preise beibehalten.** Dynamische Preise machen aus den Boni keine echtere Entscheidung (Geld ist
nicht knapp), lösen die Geldschwemme nicht und wären schwerer zu erklären. Die Geldschwemme gehört in ein eigenes Paket.

## 3. Gesundheit

Gemessen wurde der gesamte Steuerausfall durch Krankheit über 730 Tage – die Obergrenze jeder denkbaren
Gesundheitswirkung, selbst wenn eine Begegnung Krankheit vollständig abschaffte:

| Lauf | Ausfall durch Krankheit | Anteil an der veranlagten Steuer |
|---|---|---|
| Kornland, regelmäßig | 1.951 Mark | 0,10 % |
| Werkstatt, regelmäßig | 1.967 Mark | 0,11 % |
| Küste, regelmäßig | 1.903 Mark | 0,12 % |
| Kornland, Gelegenheit | 6.994 Mark | 0,34 % |
| Kornland, sparsam | 7.929 Mark | 0,57 % |

Eine befristete relative Senkung um 10 bis 20 % davon ergibt Beträge im einstelligen bis niedrigen zweistelligen
Markbereich. **Ohne Änderung am Krankheitsmodell ist keine spürbare Gesundheitswirkung möglich.**

**Empfehlung: Gesundheitsfeld zurückstellen.** Wanderheiler und Brunnen bleiben erzählerisch und kostenlos.

## 4. Rohstoffe

Überarbeitet: Händler 12 Holz und 6 Stein für 60 Mark (Kontorwert 84), Jahrmarkt 10 Holz und 5 Stein für 50 Mark
(Kontorwert 70), Sturm „Bruchholz bergen“ 6 Holz kostenlos. Kontorausgaben in 730 Tagen:

| Standort | ohne | 50 % Annahme | 100 % Annahme | davon in den ersten 180 Tagen (100 %) |
|---|---|---|---|---|
| Kornland | 3.780 | 2.354 (−38 %) | 1.177 (−69 %) | 29 Geschäfte, 280 Holz, 99 Stein |
| Werkstatt | 720 | 420 (−42 %) | 238 (−67 %) | 27 Geschäfte, 242 Holz, 68 Stein |
| Küste | 9.295 | 7.351 (−21 %) | 6.136 (−34 %) | 25 Geschäfte, 254 Holz, 109 Stein |

- Rangaufstiege und Hansestadt-Tag sind identisch zum Lauf nur mit den elf Boni: **kein schnellerer Baufortschritt**.
- Auch mit kontornahen Preisen verdrängen die Begegnungen den Kontor relativ stark, weil sie zu oft kommen (über 100
  Geschäfte in zwei Jahren bei voller Annahme). Absolut ist der Kontor klein (unter 0,5 % der Steuer).

**Empfehlung:** Rohstoffe behalten, mit den überarbeiteten Werten **und einer Pause von 14 Tagen** zwischen zwei
Rohstoffgeschäften eines Dorfes. Das begrenzt sie auf höchstens 52 in zwei Jahren (rund halbe Verdrängung). Die Pause
ist **nicht simuliert**, nur aus den Läufen abgeleitet. Ihr Wert liegt in den ersten Monaten; für etablierte Dörfer ist
Material kein Engpass.

## 5. Antworten

| Besucher | Antworten | Bewertung |
|---|---|---|
| Händler | Markt halten (Material) · bewirten (Wachstum +5 % für 3 Tage, 15 Mark) · weiterziehen | echte Wahl zwischen zwei Feldern |
| Jahrmarkt | Stand mieten (Material) · besuchen (Wachstum, 20 Mark) · daheim bleiben | echte Wahl |
| Ernte | Erntefest (Wachstum +5 % für 3 Tage, kostenlos) · einlagern | ohne Gesundheit bleibt „einlagern“ wirkungslos → als Ablehnung kennzeichnen oder mit 6 Holz belegen; nicht gerechnet |
| Sturm | Dächer ausbessern · Bruchholz bergen (6 Holz) | ohne Gesundheit entfällt „ausbessern“; „Bruchholz bergen“ allein ist ein Geschenk, keine Wahl → Sturm erzählerisch lassen |
| Brunnen, Wanderheiler | – | ohne Gesundheit erzählerisch und kostenlos; Ablehnung als solche benennen |

## 6. Entscheidungsvorlage

**Unverändert bleiben:** Werte und feste Preise der elf Boni; die elf erzählerischen Besucher; das Krankheitsmodell.

**Ändern:**
1. Wirkung sichtbar machen: vor der Antwort Preis, Rate und Dauer; danach Liste der laufenden Boni mit Restzeit.
   Kein versprochener Vorsprung in Tagen.
2. Obergrenze von sechs Boni tatsächlich in Kraft setzen (heute nur vorbereitet).
3. Neue Wachstumsantworten bei Händler, Jahrmarkt und Ernte (+5 % für 3 Tage).
4. Rohstoffantworten bei Händler und Jahrmarkt mit den überarbeiteten Werten und 14 Tagen Pause.

**Zurückstellen:** Gesundheit (Wanderheiler, Brunnen, Sturm, Ernte-Einlagern); dynamische Preise; die drei
Allmende-Boni ohne echte Wahl (eigene Überarbeitung).

**Gesamtpaket – Kosten, Wirkung, Grenzen:** Bei voller Nutzung rund 60 Tage früher zur Hansestadt (9 %), bei halber 40,
bei einem Viertel 20; Vermögen +1,5 bis +4,6 %; Bonuskosten 2.400 bis 11.600 Mark in zwei Jahren; kein schnellerer
Baufortschritt durch Rohstoffe; Kontor relativ entlastet, absolut gering.

**Bereit für die Umsetzung?**
- Wirtschaftlich: ja für die Punkte 1 bis 3. Punkt 4 mit der Einschränkung, dass die Pause nicht simuliert ist.
- Technisch: Punkte 1 und 3 brauchen eine kleine Migration (Wirkungstabelle, Preise der neuen Antworten im Wächter).
  Punkt 2 ändert den Wächter der Begegnungen. Punkt 4 braucht eine Buchungsart im Rohstoffbuch und die Pause in der
  Datenbank. Aufwand insgesamt etwa eine Woche einschließlich Tests und Prüfpaket.
- Offen vor der Umsetzung: Live-Daten gespeicherter Entscheidungen nur lesend durch Lovable prüfen.
