# Selbsttest des kombinierten Benchmarks

Prüft `?perf=1&bench=1` in einem echten Chrome: startet die Seite, wartet auf den fertigen Bericht und vergleicht
ihn mit dem Netz-Mitschnitt des Browsers und mit einer zweiten, unabhängigen Zählung der gemalten Bilder.
Bericht zum ersten Einsatz und Beschreibung aller Felder: `docs/perf/kombinierter-benchmark.md`. Nicht Teil der CI.

## Aufbau

Wie bei `scripts/perf/kaltstart` (Datenersatz, Production-Build mit Node-Server, Ausliefern auf Port 3000), dann:

```sh
node scripts/perf/kombinierter-benchmark/selbsttest.mjs telefon              # Telefonprofil, ein Aufruf
WARM=1 node scripts/perf/kombinierter-benchmark/selbsttest.mjs telefon       # danach zweiter Aufruf im selben Profil
DEVICE=desktop node scripts/perf/kombinierter-benchmark/selbsttest.mjs desktop
NET=4g node scripts/perf/kombinierter-benchmark/selbsttest.mjs mobilfunk     # 9 Mbit/s, 170 ms
NET=slow QUERY="benchtile=324,442&benchloadmax=15" node …/selbsttest.mjs langsam   # 1,6 Mbit/s, Obergrenze erreicht
MODE=mid DEVICE=desktop node …/selbsttest.mjs mid                            # der getrennte Lauf ?bench=mid
LEGACY=1 node …/selbsttest.mjs alt                                           # früherer ?bench=1 eines alten Stands
```

Ergebnis je Lauf in `$OUT` (Vorgabe `/tmp/kb/out`): der Bericht selbst (`<name>-<aufruf>.json`) und die
Auswertung (`<name>.auswertung.json`).

## Worauf zu achten ist

- **Vor jedem Lauf prüfen, welcher Build antwortet** (siehe `scripts/perf/kaltstart/LIESMICH.md`).
- Erwartet: gleiche Zahl von Bildanforderungen und Treffern im Zwischenspeicher in Mitschnitt und Bericht; kein
  gemaltes Bild, das nur eine Zählung kennt, außer den eingebetteten (`data:`); `restored: true`; im Telefonprofil
  kein Download ohne Tippen.
- Im gedrosselten Lauf enthält der Bericht nur beendete Anforderungen — der Mitschnitt zählt auch begonnene.
- Der ferngesteuerte Chrome zeichnet ohne Grafikkarte: Die Bildraten sagen nichts über ein Gerät. Vergleichbar
  sind nur Läufe derselben Maschine.
- Das Teilen-Menü gibt es hier nicht; der Knopf „Teilen“ ist nur im jsdom-Test geprüft
  (`src/game/perf-probe.test.ts`).
