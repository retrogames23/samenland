# Werkzeug-Zweig `sim/geldschwemme-d15` – nicht mergen

Dieser Zweig sichert das Offline-Simulationswerkzeug, mit dem `docs/geldschwemme-d15.md` (auf `main`) gerechnet wurde.
Er ist **kein Pull Request und wird nie nach `main` gemergt**: Er enthält Eingriffe in Spieldateien, die nur der
Simulation dienen. Stand: `main` `91f1d33` eingemergt (30.11.2026).

## Was er gegenüber `main` enthält

| Datei | Zweck |
|---|---|
| `src/game/simulation/preis3.ts` | Läufe für die fünf Spielertypen: `tsx src/game/simulation/preis3.ts <profil> <public\|lab> <alt\|neu> [extra]` |
| `src/game/simulation/engine.ts`, `types.ts` | `cfg.realm` (Karte des Laufs) und `monumentPlan` (D15-Preise, Ratenzahlung) |
| `src/game/simulation/validierung.ts`, `diagnose.ts`, `setups.test.ts`, `preis.ts`, `preis2.ts` | Stand der Validierung und der Preisrobustheitsläufe (die gepflegte Fassung der Validierung liegt in PR #83) |
| `src/game/monument-price.ts` | **nur Simulation:** `globalThis.__D15_OFF` schaltet D15 für „alt“-Läufe ab |
| `src/game/households.ts` | **nur Simulation:** `globalThis.__CAP` und `__FOUNT` skalieren die Kapazitätswirkungen von Dom/Klostergarten bzw. Marktbrunnen für Zerlegungsläufe |
| `docs/geldschwemme-d15-laeufe/` | Ergebnisdateien der Läufe (JSON) |

Ohne gesetzte Schalter rechnen die Spieldateien wie `main`.

## Aufruf

```
SIM_OUT=/tmp/laeufe node_modules/.bin/tsx src/game/simulation/preis3.ts regelmaessig public neu
```

- `profil`: `gelegenheit`, `regelmaessig`, `optimierer`, `vielspieler`, `sparsam`
- `public`: Karte `europe` ohne Rohstoffe, Gemeindebauten, Stiftungen; `lab`: gebaute Regeln mit Stiftungen
- `alt`: Regeln und Preise vor D15; `neu`: D15-Preise in Raten und Wirkungen
- `extra` (optional, durch Komma getrennt): `CAP=0.5` (Dom/Klostergarten-Kapazität skaliert), `FOUNT=0` (Marktbrunnen
  skaliert), `M` (Profil kauft Monumente ab Tag 90, für Gelegenheit und Sparsam)
- `FORCE=1` überschreibt eine vorhandene Ergebnisdatei; ohne `FORCE` wird ein vorhandener Lauf übersprungen
- Start 01.12.2026, 730 Tage, Korn/Hof, Nachbarn in 40 Feldern; rund 80–90 Sekunden je Lauf

Kontrolle am 30.11.2026 nach dem Einmergen von `main`: `regelmaessig public neu` ergibt Hansestadt Tag 410 und
910.572 Mark Einnahmen bis dahin – wie im Bericht.

## Grenzen

- Nur Offline-Simulation mit Profilannahmen; kein Nachweis über echte Spieler.
- Vor neuen Läufen `main` einmergen (kein Rebase) und die drei Simulationsschalter in `monument-price.ts` und
  `households.ts` erhalten.
- Die Ergebnisdatei `gelegenheit-lab-neu-FOUNT0.json` stammt noch aus dem Zwischenstand mit Bürgerwerk-Wirkung für
  Windmühlenreihe und Hammerwerk; für dieses Profil war sie ohne Einfluss (identische Werte im Kontrolllauf mit ¼).
