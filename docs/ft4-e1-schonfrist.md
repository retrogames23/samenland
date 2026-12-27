# FT4 E1 – Schonfrist für Neugründungen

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

**Das Kriterium für Neugründungen ist damit für 2027 rechnerisch erfüllt. E9 insgesamt ist es nicht:** Bestehende Dörfer und die übrigen Kriterien sind offen, siehe [Bestandsprüfung](ft3-3-e9-bestandspruefung.md).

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
