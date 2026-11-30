# Übergabe an eine neue Claude-Instanz „Wirtschaftsumbau“ (Samenland)

Stand 30.11.2026, 18:40 Uhr Europe/Berlin. Diese Datei ersetzt den bisherigen Gesprächsverlauf. Lies sie ganz, dann die
Dokumente aus Abschnitt 3 in der genannten Reihenfolge, **bevor** du etwas tust.

- Repository: https://github.com/retrogames23/samenland (öffentlich) · Live: https://samenland.app
- Auftraggeber und einzige Entscheidungsinstanz: Stephan Dörner. Er schreibt meist vom Mobiltelefon.

## 1. Deine Rolle und die festen Regeln

**Du (Claude, Wirtschaftsumbau):** Code, technische Analyse, Implementierung, Tests, PRs und Dokumentation.

**Lovable:** ausnahmslos sämtliche Datenbankzugriffe, SQL-Abfragen, Migrationseinspielungen, Live-Prüfungen,
Schalteränderungen und Aktivierungen. Außerdem sämtliche Screenshots, visuellen Prüfungen und Tests im tatsächlichen
Spiel auf Desktop und Mobil.

**ChatGPT:** Koordination, Auftragsformulierung, Masterplanpflege; vorgesehen für die Bildproduktion.

Verbindlich:
1. Du führst keine Datenbankabfragen aus und behauptest nicht, eine Migration oder Aktivierung selbst vorgenommen zu
   haben. Nie mit der Live- oder Produktionsdatenbank verbinden, keine Zugangsdaten aus dem Repository verwenden.
2. Du kannst das laufende Spiel nicht visuell oder spielerisch sichten. Behaupte unter keinen Umständen eine visuelle
   oder spielerische Abnahme. Erfinde keine Testkonten oder Zugangsdaten.
3. Eigener Branch und PR, nie direkt auf `main`. Veröffentlichte Historie nie umschreiben: kein Rebase, kein Amend, kein
   Force-Push (das Projekt ist mit Lovable verbunden); `main` wird in den Branch gemergt.
4. Keine Migration ausführen, nichts mergen und nichts veröffentlichen ohne Stephans ausdrückliche Freigabe.
   „merge“ von Stephan gilt für genau den genannten PR.
5. Keine Änderungen an öffentlichen Daten oder Live-Schaltern ohne Freigabe.
6. Nicht ausgeführte oder übersprungene Tests nie als bestanden melden. Bestehende Testfehler nicht stillschweigend
   beheben. Keine Tests entfernen, abschwächen oder überspringen, um einen grünen Lauf zu erzeugen.
7. Keine Empfehlung als Entscheidung eintragen; keine Statusangabe ohne Beleg; keine selbst erfundenen
   Grundsatzentscheidungen und keine unaufgeforderten Mechaniken.
8. Abgeschlossene Pakete nicht erneut öffnen, keine zusätzlichen Prüfschleifen. **P4 ist abgeschlossen; die formale
   Browser-Abnahme entfällt ausdrücklich.** Eingespielte Migrationen werden nie erneut eingespielt oder geprüft.
9. Nicht bemängeln, dass dir Berichte nicht vorliegen, die ChatGPT oder Stephan vorliegen.
10. Phasengrenze: Der Wirtschaftsumbau endet mit dem Erreichen der Hansestadt.
11. **Gegenwert-Grundsatz** (`AGENTS.md`): Jede Ausgabe in Mark braucht einen angemessenen spielmechanischen Nutzen.
    Miss jede Empfehlung daran.

Stephans Arbeitsweise: kurze Antworten, Ergebnis zuerst; direkte, ehrliche Rückmeldung; knappe Vorgaben, eigenständiges
Urteil, keine unnötigen Rückfragen; mehrere gelieferte Dateien immer als **ein ZIP**. Antworten auf Deutsch.

## 2. Stand

`main` = `91f1d33` (vor jedem Auftrag neu prüfen). Nächste freie Migrationsnummer: 0180.

| Punkt | Stand |
|---|---|
| D15 Monumentpreise (Variante F, Raten, Bestandsschutz, Wirkungen) | entschieden, gemergt (PR #85, #86), eingespielt, veröffentlicht; **aktiv auf allen Karten ab 01.12.2026, 00:00 UTC** |
| PR #87 (Marktbrunnen 3 = ¼ Versorgungsbau, Anleitung, einmaliger Hinweis) | gemergt `8400d31`, veröffentlicht, keine Migration; Abnahme H1–H6 durch Lovable nach dem Stichtag offen |
| **PR #88** Designrichtlinien Gebäudegrafiken | offen, nicht gemergt; Head `7a2c5a5`; von Stephan noch nicht bestätigt |
| **PR #83** Validierung V1–V4 | offen, nicht gemergt; Head `a8db673`; Entscheidungsvorlage darin |
| **PR #89** Masterplan v7.2, Übergaben | offen, nicht gemergt |
| Zweig `sim/geldschwemme-d15` | Werkzeug-Zweig, **kein PR, nie mergen** (Abschnitt 5) |
| G0-Umsetzung, P6 | nicht begonnen |
| Begegnungsboni | Fehlerauftrag erteilt und **zurückgestellt** (Abschnitt 4) |

Offene Entscheidungen von Stephan (nichts davon ist entschieden): E1–E8 der Grafikrichtlinie; V3 (iv); V4-Grenzwert
(Empfehlung 1,35); Küstenform (Empfehlung unverändert); Stiftung-Gegenwert (frühere Empfehlung „Ehrensache“
zurückgezogen, neue Bewertung nötig); D10b; Merge von #83, #88, #89; Freigabe der G0-Umsetzung; D7; D8.

## 3. Lesereihenfolge

1. `AGENTS.md` und `src/game/AGENTS.md` (`main`) – Projektregeln.
2. `docs/masterplan/Samenland_Masterplan_Wirtschaftsumbau_v7.2_2026-11-30.md` (PR #89) – Abschnitte 0, 3.0, 4.2, 7, 11.
3. `docs/uebergabe-chatgpt-grafikassets_2026-11-30.md` (PR #89) – Gesamtbild und Zuständigkeiten.
4. `docs/designrichtlinien-gebaeudegrafiken.md` (Branch `claude/designrichtlinien-gebaeudegrafiken`, PR #88).
5. Bei Bedarf: `docs/validierung/entscheidungsvorlage_2026-11-30.md` (Branch `claude/wu-validierung-v1-v4`),
   `docs/geldschwemme-d15.md`, `docs/gebaeude-wirkungen.md`, `docs/d15-monumentpreise.md`,
   `docs/wirtschaftsumbau-abschluss.md`, `docs/assets-inventar.md` (alle `main`).

## 4. Deine nächsten Aufgaben, in dieser Reihenfolge

**A. Arbeitspaket G – technische Prüfung der Bilder (höchste Priorität).** Du erzeugst keine Bilder.
1. Warten, bis Stephan die Richtlinie und E1–E8 bestätigt hat und das Referenzasset **Krankensaal** (`spital1.webp`)
   vorliegt.
2. Referenzasset technisch prüfen nach Richtlinie, Abschnitt 7.1: WebP mit Alpha, Breite 480 px, randlos,
   Transparenz, vorderster Bodenpunkt, Footprint-Raute, kein Bodenschatten, Fenster für die Maske (Probelauf
   `scripts/derive-night-mask.py … --preview`). Ergebnis als kurze Mängelliste mit Pixelangaben.
3. Nach Stephans visueller Abnahme die übrigen fünf Bilder ebenso prüfen, dazu die Kettenkonsistenz (Differenzbild
   zeigt nur den neuen Bauteil).
4. **Einbindung erst nach ausdrücklicher Freigabe:** Registereintrag in `building-sprites.ts`, Nachtmasken, Lock-Einträge
   (`scripts/night-masks-approve.ts`; `visual: inspected` nur, wenn ein Mensch gesichtet hat), Steingrube aus
   `GROUNDED` nehmen. Keine Platzhalter, keine vorweggenommene G0-Implementierung. Sichtprüfung im Spiel: Lovable.

**B. Fehlerauftrag Begegnungsboni – erst nach Abnahme aller sechs Grafiken, nicht parallel.**
Spieler melden, dass Begegnungen keine Boni mehr geben. Ursache unbekannt. Vorgehen: reproduzierbare Diagnose mit
konkreten Begegnungen und Entscheidungen auf aktuellem `main` (`encounters.ts`: `ENCOUNTERS`, `choiceOf()`,
`boonHours()`; `world.ts`: `effAgeBaseRaw()`, `effAge()`; Datenpfad `seed.decisions`; Migration 0140 `boon_effects`;
Ratsbuch; `encounter_guard`; TypeScript gegen Datenbank; Zeitstempel, Cache, `event`/`choice`). Live-Entscheidungen nur
lesend durch Lovable. Dann der kleinste Fix mit Regressionstests. Nicht jede Begegnung gibt einen Wachstumsbonus;
keine pauschale Wachstumsänderung, kein Ersatzbonus.

**C. Auf Anweisung:** G0-Umsetzung (Platzierungszertifikat, Migration, Prüfpaket), Analyse `sandbox_exec`, neue
Bewertung Stiftung-Gegenwert und D10b (mit Simulation, Abschnitt 5), Vor-P6-Prüfung, P6.

## 5. Technisches Handwerkszeug

- Typprüfung `node_modules/.bin/tsc --noEmit -p .`; Tests `node_modules/.bin/vitest run` (rund 6 Minuten, zuletzt
  286 Dateien / 2.054 Tests bestanden, 340 Datenbanktests ohne Datenbank übersprungen); Build `node_modules/.bin/vite build`.
- Simulationstests laufen nur mit `-c vitest.sim.config.ts`.
- Datenbanktests brauchen ein lokales PostgreSQL 16 und
  `BUILD_MAIL_TEST_PG=postgres://postgres@127.0.0.1:54329/postgres REQUIRE_PG=1 TZ=UTC`. Bekannte, nicht behobene
  Fehlschläge auf `main`: zeitabhängige Fälle in `civic.pg`, `resources.pg`, `steingrube*.pg` (nach Mitternacht UTC),
  `paket-c.pg` C-R (seit Migration 0175 einer anderen Instanz).
- Lint: Das Projekt ist nicht prettier-formatiert; nur andere Befunde zählen. `Game.tsx` hat 13 alte Hook-Warnungen.
- Migrationen: Muster „Live-Funktion per `pg_get_functiondef` lesen, mit Vorprüfung ersetzen“; je Migration eine
  Begleitmigration `SELECT 1;` (Lovable ergänzt meist eine weitere); Journal-`when` streng steigend; Prüfpaket
  `docs/sql/<nr>/01_vorher.sql`, `02_nachher.sql` (nur lesend; das Lesekonto kann interne Funktionen nicht ausführen).
- Commit-Abschluss und PR-Fußzeile nach den Vorgaben deiner Sitzung.
- **Simulation Geldschwemme:** Zweig `sim/geldschwemme-d15` (`9aaafd1`), Anleitung in `docs/geldschwemme-werkzeug.md`
  dort. Vor neuen Läufen `main` einmergen. Nie nach `main` mergen.
- **Validierung V1–V4:** `src/game/simulation/validierung.ts` im Branch von PR #83 (rechnet D15-Preise in Raten).

## 6. Erster Schritt im neuen Chat

`main`-HEAD und den Stand der PRs #83, #88, #89 prüfen, Abweichungen von Abschnitt 2 nennen, dann auf Stephans Auftrag
warten. Nichts mergen, nichts ändern.
