# FT4 E1 – 30 Tage Schonfrist

Stand 26.12.2026. **Entscheidung Stephan, 26.12.2026.** Umgesetzt im PR dieses Dokuments, Migration 0225 vorbereitet. **Nicht eingespielt, nicht veröffentlicht. Keine öffentliche Karte ist gekoppelt.**

## 1. Regel

- Die Versorgung eines Dorfs beginnt frühestens nach **30 vollen Dorftagen**, also an Tag 31. Bis dahin wächst und zahlt es wie ohne Versorgung.
- Am Ende der Schonfrist bekommt es den Anfangsbestand E9: **eine einmalige Starthilfe**, nur Getreide, bemessen für die Einwohner des 31. Tages und den Monat, in dem die Frist endet. Danach entsteht Nahrung nur noch durch Felder, Jagd und Fischerei. **Es gibt keine laufende künstliche Nahrung.** Die E9-Tabelle und die Formel sind unverändert.
- Das ist mehr Getreide als bisher: ein Vorrat für rund 80 statt 14 Haushalte. Stephan akzeptiert das ausdrücklich als Starthilfe.
- **Dörfer, die am Stichtag jünger als 30 Tage sind,** beginnen ebenso erst an Tag 31. Sonst stünde ein Dorf vom Tag vor dem Stichtag schlechter da als eines vom Tag danach. Dörfer ab 30 Tagen rechnen wie bisher ab dem Stichtag.

## 2. Umsetzung

| Teil | Änderung |
| --- | --- |
| `versorgungstag.ts` | `SCHONFRIST_TAGE = 30`; `ersterTag` und `versorgungAb` sind die einzigen Stellen der Regel im Code |
| Migration `0225_ft4_e1_schonfrist.sql` | eine Zahl in `versorgung_book` (`greatest(0, …)` → `greatest(30, …)`). Keine Tabelle, keine Zeile, kein Recht, kein Stichtag |
| `docs/sql/0225/` | lesende Zustandsprüfung, Rücknahme |
| `scripts/e9-bestand` | rechnet Dörfer in der Schonfrist ab Tag 31, mit dem dann fortgeschriebenen Dorf |
| Hintergrundlauf | meldet ein Dorf, das erst noch ältere Steuertage nachholt, nicht mehr als Fehler |

`REGEL` bleibt 2: Kein Tag wird anders gerechnet, nur der Beginn ist später, und es ist noch kein Tag gebucht.

**`lab`:** Die vorhandenen Dörfer sind rund 59 Tage alt. Für sie ändert sich am 05.01.2027 nichts.

**Reihenfolge, jeder Schritt mit eigener Freigabe:** Merge, Veröffentlichung, unmittelbar danach Migration 0225. Dazwischen lehnt die Datenbank nur den ersten Versorgungstag gekoppelter Dörfer unter 30 Tagen ab, ohne etwas zu schreiben; solche Dörfer gibt es heute nicht. **Ab dem Merge läuft 0225 bei jeder anderen Lovable-Migration mit.**

## 3. E9 für Neugründungen, neu gerechnet

Kriterium (Stephan, 24.12.2026): kein Mangel im Normaljahr ohne Wachstum, in allen Gründungsmonaten, keine Toleranz. 14 Dörfer × 365 Gründungstage 2027 = 5.110 Fälle, je 365 Tage ([Tageswerte](ft3-3/e9-schonfrist-2027.csv), Werkzeug `kalibrierung/e9-schonfrist-lauf.ts`).

| | ohne Schonfrist | mit 30 Tagen |
| --- | --- | --- |
| Gründung am 4. des Monats | 36 von 168 | **0 von 168** |
| alle Gründungstage | 1.239 von 5.110 | **223 von 5.110** |

**Rechnerisch nicht erfüllt.** Die 223 Fälle liegen an 21 Gründungstagen:

| Gründung | Ende der Schonfrist | Vorrat | Dörfer mit Mangel | höchstens |
| --- | --- | --- | --- | --- |
| 27. bis 31. August | 26. bis 30. September | 0 Tage | bis 10 von 14 | 23 Tage |
| 16. September bis 1. Oktober | 16. bis 31. Oktober | 17 Tage | bis 14 von 14 | 71 Tage |

**Ursache** ist der Monatssprung der E9-Tabelle: Im September gibt es keinen Vorrat, im Oktober 17 Tage, im November 66. Wer kurz vor einem Sprung beginnt, geht mit zu wenig in den Winter. Aus demselben Grund darf die Versorgung bestehender Dörfer
zwischen dem 22. September und dem 30. November nicht beginnen.

**Das trifft auch das wirkliche, gekoppelte Spiel.** Kornland, regelmäßig, Gründung 28. September: 58 Mangeltage im Frühjahr und 80 Haushalte bis Tag 180. Der frühere Bericht zu den Winter-Varianten prüfte nur Gründungen am 4. des Monats und fand diese Fälle deshalb nicht.

### Vorschlag, nicht entschieden und nicht umgesetzt

**Endet die Schonfrist in der zweiten Hälfte des Septembers oder Oktobers, endet sie erst am nächsten Monatsersten** (1 bis 16 Tage länger).

- Alle 434 betroffenen Fälle gerechnet (Gründung 17. bis 31. August und 16. September bis 1. Oktober): **0 mit Mangel**. Zusammen mit den übrigen wäre das Kriterium für 2027 an allen 5.110 Fällen rechnerisch erfüllt.
- Gekoppelt, Gründung 28. September: 0 statt 58 Mangeltage, an Tag 180 154 statt 80 Haushalte.
- Keine Änderung an E9. Die Regel stünde an denselben zwei Stellen wie die Schonfrist.
- Geprüfte Alternative: bis zum 1. Dezember verlängern. Ebenfalls ohne Mangel (Stichprobe jeden dritten Tag), aber mit bis zu 97 Tagen ohne Versorgung.

## 4. Grenzen

Normaljahr, ohne Gäste und Hochwasser, nur Kalenderjahr 2027, 14 Dorftypen. Käufe der ersten 30 Tage nach den Spielprofilen. **E9 ist nicht abgenommen.** Für bestehende Dörfer ist ein frischer Export kurz vor dem Stichtag nötig; dann rechnet das Werkzeug mit der Schonfrist.

Tests: `src/lib/ft4-e1-schonfrist.pg.test.ts`, `versorgungstag.test.ts`, `zuzug.test.ts`, `e9-bestand.test.ts`. Ältere Datenbanktests zu Dörfern im Alter weniger Tage laufen ohne Schonfrist (`schonfrist.testkit.ts`).
