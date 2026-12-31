# FT4 E1 – Schonfrist für Neugründungen

> **Stand 29.12.2026: Korrektur mit ihren Nebenwirkungen beschlossen und E9 auf ihrer Grundlage formal abgenommen (Stephan, 29.12.2026).** PR #274 ist gemergt und veröffentlicht (29.12.2026, `e76ca6b3`). Migration 0228 ist zurückgestellt und nicht eingespielt ([Ablauf](versorgung-zurueckgestellt.md)); ihr Lauf braucht eine eigene Freigabe. Abschnitt 0 beschreibt die Korrektur.
> Die Abschnitte 1 bis 6 halten die Fassung vom 26.12.2026 fest (30 Tage, Migration 0225), die bis dahin gilt.

## 0. Korrektur: 45 Tage, Grenze 10. Oktober, 67 Vorratstage im November

**Anlass:** Der vereinbarte Test mit 14 kaufenden Testdörfern war bestanden. Die 26 wirklichen Dörfer ohne Käufe, an allen 365 Gründungstagen 2027 gerechnet, hatten mit der alten Regel in 472 von 9.490 Fällen Mangel.

| | bisher (0225) | Korrektur |
| --- | --- | --- |
| Schonfrist | 30 Tage | **45 Tage**, erster Versorgungstag frühestens Tag 46 |
| Ende nach dem 15. September | verlängert bis 1. Oktober | unverändert |
| Ende im Oktober | nach dem 15. verlängert bis 1. November | **nach dem 10.** verlängert bis 1. November |
| E9-Vorrat bei Beginn im November | 66 Tage | **67 Tage**, die übrigen elf Monate unverändert |

Verlängert werden Gründungen vom 2. bis 16. August und vom 27. August bis 16. September; höchstens 66 statt 46 Tage ohne Versorgung.

**67 statt 66:** Ein einziger Fall blieb mit 66 Tagen übrig (Asien, Gründung am 4. September, 4 Mangeltage, weil am ersten Versorgungstag für einen Tag die Bäcker fehlen). Ein Tag mehr behebt ihn; mehr Startvorrat verschlechtert kein Dorf.

### Umsetzung

| Teil | Änderung |
| --- | --- |
| `versorgungstag.ts` | `SCHONFRIST_TAGE`, `SCHONFRIST_GRENZTAG`, November in der E9-Tabelle |
| Migration `0228_ft4_e1_schonfrist_45.sql` | eine Stelle in `versorgung_book`: dieselbe Regel in SQL. Keine Tabelle, keine Zeile, kein Recht, kein Stichtag. Bricht ab, wenn `versorgung_book` nicht die Fassung aus 0225 ist oder ein Dorf vor dem neuen Ende begonnen hat |
| `docs/sql/0228/` | lesende Zustandsprüfung, Rücknahme |
| `docs/sql/ft4-lab-nachweis/01_dorftage.sql` | dieselbe Schonfrist in der Kontrollabfrage |
| `scripts/e9-bestand/beschluss.ts` | unabhängig aufgeschriebener Sollstand |

`REGEL` bleibt 2. Die Vorratstage stehen nur im Code. **`lab`:** Die vorhandenen Dörfer sind älter als 45 Tage; für sie ändert sich nichts.

**Reihenfolge:** Merge, Veröffentlichung, dann Migration. **0228 muss nach 0227 laufen,** denn 0227 verlangt die Fassung aus 0225; im selben Lauf ist das durch die Reihenfolge im Journal gegeben. Beide stehen seit dem 30.12.2026 nicht im Journal (PR #281) und laufen erst nach dem Wiedereinreihen mit. Beschluss Stephan, 29.12.2026: gemeinsamer Lauf, Ablauf in [ft4-e1-oeffentlich.md](ft4-e1-oeffentlich.md), Abschnitt 3.

### Ergebnis (Code `159059fb`, Normaljahr, je 365 Versorgungstage)

| Prüfung | bisher | Korrektur |
| --- | --- | --- |
| Neugründungen, 14 Testdörfer × 365 Gründungstage 2027 ([Tageswerte](ft3-3/e9-schonfrist-45-2027.csv)) | 0 von 5.110 | **0 von 5.110** |
| 26 wirkliche Dörfer ohne Käufe × 365, 00:00 Uhr | 472 von 9.490 | **0 von 9.490** |
| dieselben, 23:59 Uhr | – | **0 von 9.490** |
| dieselben im gekoppelten Spiel, 00:00 Uhr | 24 von 9.490 | **0 von 9.490** ¹ |
| Bestandsdörfer am 09.01.2027 (Export 29.12.2026, 11:42 UTC) | 0 | **0 von 281** |

¹ Mit 67 Vorratstagen neu gerechnet sind die 1.326 Fälle mit Beginn im November. Die übrigen 8.164 sind aus der Vorprüfung vom 29.12. mit derselben Schonfristregel übernommen (Export 28.12.2026); auf sie wirkt die Änderung im November nicht.

Am 09.01.2027 sind 90 dieser 281 Dörfer noch in der Schonfrist, das letzte bis zum 12.02.2027. Sie sind in den 281 mit ihrem errechneten Stand am Ende der Schonfrist enthalten.

### Nebenwirkungen

- Neue Dörfer bleiben 15 Tage länger ohne Versorgung.
- **Mehr Starthilfe:** Gründungen vom 27. August bis 15. September bekommen 67 statt 17 Vorratstage, für ein größeres Dorf.
- **Wachstum:** Haushalte an Tag 180 (Median der Testdörfer) bei Gründung am 15. September 179 statt 81, am 26. August 103 statt 121.
- **Knappere Speicher:** Bei den Dörfern ohne Käufe sinkt der Vorrat öfter zeitweise unter 50 Garben (1.440 statt 739 Fälle), ohne Mangel.

**E9 ist am 29.12.2026 von Stephan formal abgenommen,** für den Stichtag 09.01.2027, 00:00 UTC, mit den dokumentierten Einschränkungen ([Bestandsprüfung](ft3-3-e9-bestandspruefung.md)).

---

Stand 27.12.2026. **Entscheidungen Stephan, 26.12.2026:** 30 Tage Schonfrist; Verlängerung im Herbst bis zum nächsten Monatsersten. Umgesetzt im PR dieses Dokuments (#253), veröffentlicht am 27.12.2026 mit `017856ed`, **Migration 0225 am 27.12.2026 eingespielt** ([Nachweis](lovable-datenbankmigrationen.md)). **Keine öffentliche Karte ist gekoppelt.**

## 1. Regel

- Die Versorgung eines Dorfs beginnt frühestens nach **30 vollen Dorftagen**, also an Tag 31. Bis dahin wächst und zahlt es wie ohne Versorgung.
- **Endet diese Frist nach dem 15. September oder nach dem 15. Oktober, endet sie erst am nächsten Monatsersten** (00:00 UTC). Das betrifft Gründungen vom 17. bis 31. August und vom 16. September bis 1. Oktober, 1 bis 16 Tage länger. Grund ist der Monatssprung der E9-Tabelle: Im September gibt es keinen Vorrat, im Oktober 17 Tage, im November 66.
- Am Ende der Schonfrist bekommt das Dorf den Anfangsbestand E9: **eine einmalige Starthilfe**, nur Getreide, bemessen für die Einwohner des ersten Versorgungstags und den Monat des Beginns. Danach entsteht Nahrung nur noch durch Felder, Jagd und Fischerei. **Es gibt keine laufende künstliche Nahrung.** E9-Tabelle und Formel sind unverändert.
- Das ist mehr Getreide als bisher: ein Vorrat für rund 80 statt 14 Haushalte. Stephan akzeptiert das ausdrücklich als Starthilfe.
- **Dörfer, die am Stichtag noch in der Schonfrist sind,** beginnen ebenso erst an deren Ende. Alle anderen rechnen wie bisher ab dem Stichtag.

## 2. Umsetzung

| Teil | Änderung |
| --- | --- |
| `versorgungstag.ts` | `schonfristEnde`; `ersterTag` und `versorgungAb` lesen nur sie |
| Migration `0225_ft4_e1_schonfrist.sql` | eine Stelle in `versorgung_book`: dieselbe Regel in SQL. Keine Tabelle, keine Zeile, kein Recht, kein Stichtag |
| `docs/sql/0225/` | lesende Zustandsprüfung, Rücknahme |
| `scripts/e9-bestand` | rechnet Dörfer in der Schonfrist ab deren Ende, mit dem dann fortgeschriebenen Dorf |
| Hintergrundlauf | meldet ein Dorf, das erst noch ältere Steuertage nachholt, nicht mehr als Fehler |

`REGEL` bleibt 2: Kein Tag wird anders gerechnet, nur der Beginn ist später, und es ist noch kein Tag gebucht.

**`lab`:** Die vorhandenen Dörfer sind rund 59 Tage alt. Für sie ändert sich am 05.01.2027 nichts.

**Reihenfolge, jeder Schritt mit eigener Freigabe:** Merge, Veröffentlichung, unmittelbar danach Migration 0225. Dazwischen lehnt die Datenbank nur den ersten Versorgungstag gekoppelter Dörfer in der Schonfrist ab, ohne etwas zu schreiben; solche Dörfer gibt es heute nicht. **Ab dem Merge läuft 0225 bei jeder anderen Lovable-Migration mit.**

## 3. Regeltest: Code, Datenbank, Buchung

`src/lib/ft4-e1-schonfrist.pg.test.ts` prüft die umgesetzte Regel gegen das vollständige Schema:

- **13 Grenztage** mit von Hand eingetragenen Sollwerten (Gründung 15. August bis 1. November, auch 23:59:59,999 Uhr): erster Versorgungstag, Monat und Vorrat stimmen. Jedes Dorf wird danach lückenlos bis zum 20. Dezember gebucht, ohne Mangeltag, ohne zurückgenommene Zulassung.
- **Alle 365 Gründungstage eines Jahres zu drei Uhrzeiten:** Die Datenbank nimmt genau den Anfangstag an, den der Code nennt, und lehnt einen Tag früher und später ab.
- `versorgungstag.test.ts` vergleicht die Regel für jede dritte Stunde zweier Jahre (mit Schaltjahr) mit dem zweiten, unabhängig aufgeschriebenen Beschluss.

## 4. E9 für Neugründungen mit der umgesetzten Regel

Kriterium (Stephan, 24.12.2026): kein Mangel im Normaljahr ohne Wachstum, in allen Gründungsmonaten, keine Toleranz. 14 Dörfer × 365 Gründungstage 2027 = 5.110 Fälle, je 365 Tage ([Tageswerte](ft3-3/e9-schonfrist-2027.csv)).

| | ohne Schonfrist | nur 30 Tage | **umgesetzte Regel** |
| --- | --- | --- | --- |
| alle Gründungstage | 1.239 | 223 | **0 von 5.110** |

**Das Kriterium für Neugründungen ist damit für 2027 rechnerisch erfüllt. E9 insgesamt war es am 26.12.2026 nicht:** Bestehende Dörfer und die übrigen Kriterien waren offen; die Abnahme folgte am 29.12.2026, siehe [Bestandsprüfung](ft3-3-e9-bestandspruefung.md).

**Gegenprobe im laufenden, gekoppelten Spiel** (300 Tage mit Käufen, Gästen und Wachstum, 14 Dörfer je Gründungstag):

| Gründung | erster Versorgungstag | Mangeltage | Haushalte Tag 90 / 180 / 300 (Median) |
| --- | --- | --- | --- |
| 17. August | 46 | **0** | 135 / 135 / 336 |
| 31. August | 32 | **0** | 109 / 116 / 353 |
| 16. September | 47 | **0** | 145 / 179 / 428 |
| 28. September | 35 | **0** | 125 / 162 / 450 |
| 1. Oktober | 32 | **0** | 122 / 154 / 458 |

70 Läufe, kein Mangeltag. Vorher hatte das Kornland-Dorf mit Gründung am 28. September 58 Mangeltage. **Wer Ende August gründet, wächst über den Winter langsam**, weil er mit 17 statt 66 Tagen Vorrat beginnt: rund 116 Haushalte an Tag 180, danach holt das Dorf auf.
An 14 einzelnen Tagen dieser Läufe fallen ein oder zwei Haushalte weg, weil Wohnplätze verloren gehen; im nachgeprüften Fall am selben Tag und in gleicher Höhe auch ohne Nahrungskopplung.

Kein Reserveversprechen: Einzelne Dörfer kommen im Frühjahr ohne Mangel, aber mit leerem Speicher durch.

## 5. Wiederholen

```
node scripts/e9-bestand/start.mjs neugruendungen --jahr 2027 --ausgabe <Ordner>          # rund 100 Minuten auf einem Kern, --teil 1/2 teilt auf
node scripts/e9-bestand/start.mjs gekoppelt --ausgabe <Ordner> 2027-08-31 2027-09-28
node scripts/e9-bestand/start.mjs kriterien [--karten …] [--stichtag …] <Ordner> …       # Stand aller E9-Kriterien
```

`--regel 30` und `--regel ohne` rechnen die Vergleiche. Beginn, Monat und Vorrat kommen aus dem Spielcode und werden gegen den abgeschriebenen Beschluss geprüft; weicht einer ab, hält die Prüfung an. Produktionsdaten braucht nur der Lauf für bestehende Dörfer.

## 6. Grenzen

Normaljahr, 14 Dorftypen, Kalenderjahr 2027, Gründung um 00:00 UTC. Andere Uhrzeiten sind an den Grenztagen stichprobenhaft gerechnet (`e9-neugruendungen.test.ts`), das Schaltjahr 2028 nur für die Regel, nicht für den Vorrat. Käufe der Schonfrist nach den Spielprofilen.
Ältere Datenbanktests zu Dörfern im Alter weniger Tage laufen ohne Schonfrist (`schonfrist.testkit.ts`).
