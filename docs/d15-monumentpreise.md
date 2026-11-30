# D15 – Monumentpreise bis zur Hansestadt (Migration 0172)

Stand: 29.11.2026. Entscheidung von Stephan (D15): höhere Monumentpreise nach Variante F; Dom, Universität und
Klostergarten (Orangerie) erhalten einen tatsächlichen Nutzen; Ziel ist die Entwicklung bis zur Hansestadt.
**Status (30.11.2026): PR #85 gemergt (`f903e1d`); 0172–0174 eingespielt und veröffentlicht. Öffentliche Aktivierung:
PR #86 gemergt (`554a64e`); 0176, 0177 und die Begleitmigration 0178 eingespielt (Live-IDs 178, 179, 180; Hash und
Zeitstempel von 0176/0177 wie in `main`), Vorher-Prüfung 6/6 (11:18 UTC), Nachher-Prüfung 6/6 (11:20 UTC), Bestand
unverändert (1.509 Kaufzeilen, Summe 417.660), veröffentlicht 11:20:59 UTC (Bericht Lovable). Nicht erneut einspielen.
Die Prüfskripte liefen in Einzelteilen, weil der Lesezugang `monument_price_since` nicht ausführen darf.**

## Was gilt ab wann

Ein Schalter für alles: `monumentSince(realm)` (TypeScript) = `monument_price_since(realm)` (Datenbank).

| Karte | Stichtag |
|---|---|
| `lab` | 01.12.2026, 00:00 UTC (0172) |
| `europe`, `us-west`, `us-east`, `asia` und alle Überlaufkarten | **derselbe Stichtag, 01.12.2026, 00:00 UTC** (Migration 0176, eingespielt) |
| ohne Karte (Test-Fixtures, Offline-Simulation) | nie (Platzhalter) |

Vor dem Stichtag rechnet jeder Kauf und jede Wirkung exakt wie bisher.

### Öffentliche Aktivierung (Migration 0176)

- Setzt nur `monument_price_since` für jede Karte auf den Lab-Stichtag; TypeScript: `monumentSince` (`MONUMENT_PUBLIC_SINCE`
  = `MONUMENT_LAB_SINCE`). Keine Preisliste, keine Regel, keine Zeile, kein Kontostand, kein Steuerbeleg wird angefasst.
- **Warum 01.12.2026, 00:00 UTC der früheste sichere Zeitpunkt ist:** (1) Datenbank und Client müssen den Stichtag
  beide kennen, bevor er eintritt – sonst zeigt der Client Preise, die die Datenbank nicht bucht, oder Spieler kaufen
  nach dem Stichtag noch zum alten Preis. (2) Er fällt auf einen UTC-Tageswechsel: Jeder Steuertag rechnet ganz nach
  der alten oder ganz nach der neuen Regel. (3) Lab und öffentliche Welten haben damit denselben Stichtag, ohne dass
  der bereits eingespielte Lab-Schalter verschoben wird. Der nächste Tageswechsel nach dem 30.11. ist genau dieser.
- **Vorprüfung in der Migration** (Abbruch ohne Änderung): 0172 eingespielt; lab auf dem Stichtag; jede vorhandene
  öffentliche Karte noch auf dem Platzhalter; seit dem Stichtag auf keiner öffentlichen Karte eine Monumentstufe zum
  alten Preis gekauft; keine öffentliche Ratenzeile.
- **Reihenfolge für Lovable (vor dem 01.12., 00:00 UTC):** `docs/sql/0176/01_vorher.sql` (6 Prüfungen) → `0176` und
  `0177` einspielen → `docs/sql/0176/02_nachher.sql` (6 Prüfungen) → Publish. Erwarteter Hash 0176: `1f654866797d73118b50de65edde3e71977856a531389ae0160b47a1fa69e809`.
  Wird erst nach dem Stichtag eingespielt und meldet die Vorprüfung einen Kauf seit dem Stichtag: nicht einspielen, melden.
- **Bestandsschutz:** unverändert die Regel aus 0172 – ein Monument, dessen Stufe 1 vor dem Stichtag gekauft wurde,
  wird zu alten Preisen fertig. `01_vorher.sql` listet je Welt die begonnenen Monumente.

## Preise (für Monumente, deren erste Stufe ab dem Stichtag gekauft wird)

| Bauwerk | Stufenpreise in Mark | bisher |
|---|---|---|
| Glockenturm | 400 / 500 / 600 / 700 | unverändert |
| Erntehalle | 4.500 / 6.000 / 7.500 | 450 / 600 / 750 |
| Zunftturm | 4.500 / 6.000 / 7.500 | 450 / 600 / 750 |
| Leuchtturm | 450 / 6.000 / 7.500 | 450 / 600 / 750 (Stufe 1 unverändert: Seeweg) |
| Theater | 5.000 / 7.000 / 9.000 | 500 / 700 / 900 |
| Dom | 28.000 / 35.000 / 42.000 / 49.000 / 56.000 | 800 / 1.000 / 1.200 / 1.400 / 1.600 |
| Universität | 24.500 / 31.500 / 38.500 / 45.500 | 700 / 900 / 1.100 / 1.300 |
| Börse | 24.500 / 31.500 / 38.500 / 45.500 | 700 / 900 / 1.100 / 1.300 |
| Orangerie (Klostergarten) | 17.500 / 24.500 / 31.500 | 500 / 700 / 900 |
| Oper (Hansestadt-Phase) | 1.200 / 1.500 / 1.800 / 2.100 | unverändert, nicht Teil von D15 |

## Regeln und wo sie stehen

| Regel | Datenbank (0172) | TypeScript |
|---|---|---|
| Stichtag je Karte | `monument_price_since` | `monumentSince` (`monument-price.ts`) |
| Alter Preis (auch Materialbasis) und neuer Preis | `monument_base_price`, `monument_new_price` | `MONUMENT_PRICES_OLD` (= `MONUMENTS`), `MONUMENT_PRICES_NEW` |
| **Bestandsschutz:** Ein Monument, dessen Zeile der Stufe 1 älter ist als der Stichtag, wird zu den alten Preisen fertig; gekaufte Stufen behalten ihre Zeile | `monument_step_price` | `monumentStepPrice`, `monumentOldPrice` |
| **Raten:** Zeilen `<stufe>:r<n>` mit dem Betrag als `cost`; 1 Mark bis zum Rest; nur ab dem Stichtag; für jede Stufe (auch alte Preise und Oper); Rang, Weg und Reihenfolge wie beim Kauf; endgültig | `monument_deposit_price` (aus `purchase_guard`) | `monumentDeposit`, `monumentPaid`, `monumentInstalments`; Karte in `Game.tsx` |
| **Fertigstellung:** erst mit der Stufenzeile; sie kostet Stufenpreis minus Raten (auch 0) | `purchase_guard`: `monument_step_price − monument_paid` | `monRest` in `Game.tsx` |
| **Material:** Holz Preis/40, Stein Preis/60 aus dem **alten** Preis – nie aus dem neuen Preis oder dem Rest | `purchase_material`: `monument_base_price` | `INVESTMENT_PRICE` (`resources.ts`, unverändert) |
| Ratenzeilen sind kein Gebäude, kein Erlass-Bau, kein Chronikeintrag | `quest_guard`, `princely_task_met` | `countsAsBuilding`, `chronicle.ts` |

Die Raten nutzen das Muster der Gemeindebauten (Zeilen in `purchases`, geprüft von `purchase_guard` unter der
Dorfsperre, Kassenprüfung `wedding_money_check`). Es gibt keine neue Tabelle und keinen neuen Client-Aufruf.

## Wirkungen von Dom, Universität und Klostergarten (ab dem Stichtag)

Der vertrauenswürdige Server rechnet Steuer, Haushalte und Rang in TypeScript; die Wirkungen stehen deshalb nur dort.
Sie gelten für alte und neue Bauten gleich, gezählt gegen den jeweiligen Zeitpunkt (kein gebuchter Steuertag ändert sich).

| Bau | Neu | Wo | Größe |
|---|---|---|---|
| **Dom** | Das **fertige Domspital (Abschnitt 4)** senkt das Krankheitsrisiko ganzjährig (`CATHEDRAL_SICK` = 0,02 des Sommerrisikos 0,06) | `sickness.ts` | Risiko × ⅔, zusätzlich zum Winterdrittel aus Abschnitt 5 |
| | Das fertige Domspital trägt Haushalte wie eine halbe Gemeinwesen-Einrichtung (`DOM_CAPACITY` = 0,5) | `households.ts` (Haushaltskapazität) | +5 % des Landertrags; in einer Handelsstadt rund +5 % Haushalte |
| **Klostergarten** | Ab Bezahlung von Abschnitt 2 heilt er **auch neben einer Kräuterhütte** (eigenes `HERBS_SICK`) | `sickness.ts` | Risiko × ¾; mit Abschnitt 3 wie bisher weitere −0,01 |
| | Vollendet ernährt er Haushalte wie ein Viertel Nahrungsgebäude (`ORANGERY_FOOD` = 0,25) | `households.ts` | +3,75 % des Landertrags; rund +4 % Haushalte |
| **Universität** | Wohlstandspunkte nach fertigen Abschnitten: 1 Dozenten +2, 2 Kanzlei und Boten +2, 4 Promotion +2 (`UNIVERSITY_PROSPER`), über der Werke-Obergrenze, höchstens 100 | `prosperity.ts` | +6 Punkte ≈ +4 bis 5 % Steuer (mehr Fachleute und Wohlhabende) |

Abgrenzung: Der Dom wirkt über Pflege (Krankheit, Gemeinwesen-Kapazität), der Klostergarten über Heilkräuter und
Nahrung, die Universität über Bildung und Wohlstand, die Börse wie bisher über den Handel. Die Größen sind aus den
Formeln gerechnet, nicht neu simuliert. Wachstumsgeschwindigkeit (`effAge`), Handel und Versorgungsstufe sind nicht
berührt; mehr Haushalte bedeuten mehr Bürger und damit einen früheren Rang – das ist der beabsichtigte Gegenwert.
Die Zusatztexte stehen in acht Sprachen in `src/game/lang/monument-plus.ts` und erscheinen nur, wo die Wirkungen gelten.

## Tests

- `src/game/monument-d15.test.ts` (11): Schalter, Preisregel, Bestandsschutz, Materialbasis, Ratenzeilen, die drei
  Wirkungen (nur fertig gebaut, nicht vor dem Stichtag, nicht öffentlich), keine Rückwirkung ohne die drei Bauten, Texte.
- `src/lib/monument-d15.pg.test.ts` (6, echtes PostgreSQL, vollständiges Schema): Prüfpaket vorher/nachher und
  Wiederholbarkeit der Migration; Preislisten Datenbank = TypeScript = Tabelle; öffentliche Karte unverändert; neue
  Preise, Material aus dem alten Preis, Raten mit Grenzen und Reihenfolge, Stufenzeile zum Rest (auch 0); Kassenstand,
  Rang und Weg bei Raten; Bestandsschutz einschließlich der Grenze genau am Stichtag.

## Auftrag an Lovable (nach Merge und Freigabe durch Stephan)

Claude hat nichts eingespielt, nichts aktiviert und nichts im Spiel gesehen.

1. `docs/sql/0172/01_vorher.sql` unverändert als Ganzes ausführen (READ ONLY). Erwartet: Block `pruefung` 8 Zeilen,
   alle `ok = true`. Blöcke `identitaet`, `bestand` und `monumente` ins Protokoll (`monumente` zeigt je Welt die
   Dörfer mit begonnenem Monument – sie behalten die alten Preise).
2. Einspielen: `0172_monumentpreise_d15`, dann `0173_begleitmigration_0173`. Bricht 0172 mit `D15 0172: …` ab, ist
   nichts geändert: Meldung wörtlich melden, stoppen.
   Erwartet im Journal: 0172 = `075192ed7fd15fed655c744df39d29ea5def7726eadf32320a98939c8e23169e` / `1795911508723`; 0173 = `17db4fd369edb9244b9f91d9aeed145c3d04ad8ba6e95d06247f07a63527d11a` / `1795911509723`.
3. `docs/sql/0172/02_nachher.sql` ausführen. Erwartet: Block `pruefung` 15 Zeilen, alle `ok = true`; `bestand` gleich
   dem Vorher-Wert (Abweichung nur durch Käufe von Spielern dazwischen).
4. Publish des aktuellen `main`.

### Einmaliger Live-Test im Lab (ab 01.12.2026, 00:00 UTC; Desktop und Mobil)

Voraussetzung: ein Lab-Dorf im Rang Kleinstadt (für Theater/Wegmonument) oder Handelsstadt (für Dom, Universität,
Börse, Orangerie). Kein Rang wird gesetzt, kein Geld eingefügt. Fehlt ein solches Dorf, bleibt der jeweilige Punkt offen.

| Nr. | Schritt | Erwartet |
|---|---|---|
| T1 | Baumenü, ein **noch nicht begonnenes** Monument (z. B. Theater) | Preis der Stufe 1 laut Tabelle (Theater 5.000); Materialzeile unverändert klein (Theater 1: 13 Holz, 8 Stein) |
| T2 | Ein **vor dem Stichtag begonnenes** Monument | nächste Stufe zum alten Preis |
| T3 | Feld „Rate in Mark“: Betrag kleiner als der Preis eingeben, „… einzahlen“ | Kasse sinkt um den Betrag; Zeile „Eingezahlt: X von Y“; das Monument ist nicht weitergebaut |
| T4 | Betrag über dem Rest oder über dem Kassenstand | Knopf gesperrt |
| T5 | Rest einzahlen oder Stufe kaufen | Stufenknopf kostet nur noch den Rest (plus Kontor, falls Material fehlt); danach Baufortschritt wie bisher |
| T6 | Leuchtturm Stufe 1 (Tor zur Welt), Glockenturm | 450 Mark bzw. 400/500/600/700 |
| T7 | Dom, Universität, Klostergarten: Beschreibung | zusätzlicher Absatz „Dazu: …“ (nur im Lab) |
| T8 | Öffentliche Karte (Europe) | alte Preise, kein Ratenfeld, kein Zusatzabsatz |

Die Wirkungen selbst (weniger Kranke, mehr Haushalte, mehr Wohlstand) zeigen sich erst an einem fertigen Dom
(Abschnitt 4), einer fertigen Orangerie bzw. Universität; sie sind in den Tests gezeigt, nicht im Spiel gesichtet.
