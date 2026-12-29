# Automatischer Testlauf (GitHub Actions)

Stand 29.12.2026. Workflow: `.github/workflows/tests.yml`. Er läuft bei jedem Pull Request, bei jedem Push auf `main`
und von Hand (`workflow_dispatch`).

## Was läuft

| Job                   | Inhalt                                                                 |
| --------------------- | ---------------------------------------------------------------------- |
| Typecheck und Build   | `npx tsc --noEmit -p .`, `npm run build`                               |
| Tests (PostgreSQL 16) | die vollständige Suite `npx vitest run`, Datenbanktests eingeschlossen |
| Tests (PostgreSQL 17) | dasselbe auf PostgreSQL 17                                             |

Nicht enthalten: die langen Simulationen (`npm run test:sim`, eigene Konfiguration) und `eslint` (das Repository ist
in älteren Dateien nicht formatierungssauber).

Abhängigkeiten: `bun install --frozen-lockfile` aus `bun.lock` (der einzigen Lockdatei), Node 22. Dazu Python 3.13 mit
Pillow, numpy und scipy: Zwei Grafikprüfungen der Suite (`src/game/walk.test.ts`, `src/game/field-rows.test.ts`) rufen
`scripts/check-walk-sheets.py` und `scripts/check-field-rows.py` auf. Ohne diese Pakete scheitern genau diese beiden
Dateien mit „Unexpected end of JSON input“ (so im ersten Lauf auf GitHub).

Das Ergebnis prüft `scripts/ci-vitest-result.cjs`: Es gibt die Zahlen aus und meldet jeden fehlgeschlagenen oder
übersprungenen Test als Anmerkung des Laufs.

## Datenbank

- Jeder Testjob startet einen eigenen PostgreSQL-Container (`postgres:16` bzw. `postgres:17`) auf dem Runner, gebunden
  an `127.0.0.1:5432`, mit denselben Einstellungen wie die lokalen Testserver (`max_connections=200`, `fsync=off`,
  Sortierung `C.UTF-8`). Er endet mit dem Job.
- Ob der Server bereit ist, prüft der Startschritt über TCP (`psql -h 127.0.0.1` im Container), nicht über den
  Unix-Socket (seit 29.12.2026). Das Image startet beim Einrichten kurz einen Hilfsserver, der nur auf dem Socket hört
  und wieder endet. Traf die Prüfung diesen, scheiterte der Job, bevor die Suite anlief (Job 162840565197). Antwortet
  der Server nach 60 Versuchen nicht, scheitert der Schritt.
- `BUILD_MAIL_TEST_PG` steht fest im Workflow: `postgres://postgres:ci@127.0.0.1:5432/postgres`. Das Kennwort gilt nur
  für diesen Container und ist kein Geheimnis.
- Das Schema baut das Testkit aus dem Migrationsjournal (`buildFullSchema`), jede Testdatei in eigenen
  Wegwerf-Datenbanken. Die Sitzungen laufen in UTC (`docs/zeitzone-datenbanktests.md`).
- Ein Schritt vor den Tests bricht ab, wenn die Adresse nicht auf `127.0.0.1:5432` zeigt, der Server nicht leer ist
  oder die Hauptversion nicht zur Matrix passt.

## Sicherheitsgrenzen

- Der Workflow verwendet **kein Secret** und keine Adresse einer gehosteten Datenbank. Das Token des Laufs darf das
  Repository nur lesen (`permissions: contents: read`).
- **Regel:** `BUILD_MAIL_TEST_PG` wird in der CI nie durch ein Repository-Secret oder die Adresse einer gemeinsamen
  oder produktiven Datenbank ersetzt. Die Tests legen Datenbanken und Rollen an und löschen sie wieder.
- Die Adresse des gehosteten Backends aus `.env` wird in den Testjobs auf einen geschlossenen lokalen Port umgebogen
  (`VITE_SUPABASE_URL`, `SUPABASE_URL` = `http://127.0.0.1:9`). Kein Test braucht das Backend; einer, der seinen
  Ersatz vergisst, scheitert dann, statt das laufende Projekt zu lesen.
- Der Workflow führt keine Migration irgendwo anders aus, veröffentlicht nichts und schreibt nicht ins Repository.
- Pull Requests aus Forks laufen mit denselben Grenzen; es gibt nichts, was sie erbeuten könnten.

## Übersprungene Tests sind ein Fehler

Die 38 Datenbank-Testdateien überspringen sich lokal ohne `BUILD_MAIL_TEST_PG`. In der CI geht das nicht:

1. GitHub setzt `CI=true`, der Workflow zusätzlich `REQUIRE_PG=1`. Fehlt dann die Adresse, wirft jede dieser Dateien
   einen Fehler, statt zu überspringen.
2. Nach dem Lauf liest `scripts/ci-vitest-result.cjs` das Ergebnis (`vitest-result.json`) und scheitert, wenn auch nur ein Test
   übersprungen oder als „todo“ markiert ist. Die Zahlen stehen in der Zusammenfassung des Laufs.

Folge: Ein `it.skip` oder `describe.skip` auf `main` lässt die CI scheitern. Das ist gewollt.

## Laufzeit

Lokal gemessen auf 2 Kernen und 7 GB: 12 bis 16 Minuten je vollständiger Suite, auch wenn beide Versionen
gleichzeitig laufen. Die Standard-Runner für öffentliche Repositorys haben 4 Kerne. Zeitlimit je Testjob: 45 Minuten.

## Grenzen

- Ein roter Lauf verhindert einen Merge nur, wenn der Branch-Schutz von `main` die Prüfungen verlangt. Das ist eine
  Einstellung des Repositorys (Stephan), nicht Teil dieser Datei.
- Lovable schreibt direkt auf `main` (Begleitmigrationen, eigene Änderungen). Der Lauf prüft diese Commits erst
  nachträglich.
- Die Aktionen sind über ihre Hauptversion eingebunden (`actions/checkout@v4`, `actions/setup-node@v4`,
  `oven-sh/setup-bun@v2`), nicht über eine Commit-Kennung.
- Geprüft wird das Repository. Abweichungen der Produktion (`docs/produktionsabweichungen.md`) sieht kein Testlauf.
