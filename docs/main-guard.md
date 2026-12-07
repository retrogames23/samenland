# Main Guard – direkte Pushes auf `main` nachträglich erkennen

Stand 07.12.2026. Workflow `.github/workflows/main-guard.yml`, Logik `scripts/main-guard.cjs`, Tests
`src/lib/main-guard.test.ts`.

**Der Guard ist eine Übergangslösung zum Erkennen, keine technische Verhinderung.** Er läuft, nachdem ein Push auf
`main` liegt, und macht nichts rückgängig. Er ersetzt keinen Branch-Schutz. Rulesets und ein Bypass für Lovable sind
eigene Schritte mit eigener Freigabe von Stephan und nicht Teil dieser Datei.

## Regel

Jeder Commit, der nicht als Merge-Commit eines gemergten Pull Requests auf `main` ankommt, ist ein **Direktpush**.
Ob ein Commit ein solcher Merge-Commit ist, fragt der Guard bei GitHub (gemergter PR mit Ziel `main`, dessen
Merge-Commit genau dieser Commit ist). Wer gepusht hat, spielt dafür keine Rolle.

Ein Direktpush darf ausschließlich das tun, was Lovables Migrationslauf tut:

| Vorgang     | Pfad                                         | Bedingung                                             |
| ----------- | -------------------------------------------- | ----------------------------------------------------- |
| neu anlegen | `drizzle/migrations/NNNN_name.sql`           | mit Journaleintrag im selben Commit                   |
| neu anlegen | `drizzle/migrations/meta/NNNN_snapshot.json` | mit Journaleintrag im selben Commit                   |
| ändern      | `drizzle/migrations/meta/_journal.json`      | nur angehängte Einträge, siehe unten                  |
| ändern      | `src/integrations/supabase/types.ts`         | eng begrenzte Ausnahme; wird als **WARNUNG** gemeldet |

Alles andere ist ein Verstoß. Im Einzelnen:

- **Journal:** bestehende Einträge unverändert und vollständig; neue Einträge fortlaufend (`idx`), mit späterem
  `when`, Nummer passend zum Tag; zu jedem neuen Eintrag eine neue Migrationsdatei und ein neuer Snapshot im selben
  Commit, und umgekehrt.
- **Bestehende Migrationen und Snapshots** dürfen nicht geändert, gelöscht oder umbenannt werden. Eine Umbenennung
  zählt als Löschen plus Anlegen.
- **Gemischter Push:** ein erlaubter Lauf mit einer unerlaubten Datei ist ein Verstoß.
- **Mehrere Commits in einem Push:** jeder Commit wird einzeln beurteilt; einer genügt für den Verstoß. Eine
  unzulässige Änderung, die ein späterer Commit desselben Pushes zurücknimmt, wird trotzdem gefunden.
- **Die Ausnahme `types.ts`** gilt nur für eine Änderung genau dieser Datei. Löschen, eine neue Datei daneben oder
  eine andere generierte Datei sind Verstöße. Inhaltlich wird die Datei nicht geprüft.
- **Guard-Dateien und Workflows:** eine direkte Änderung unter `.github/` oder an `scripts/main-guard.cjs` ist ein
  Verstoß und wird als solcher benannt.
- **Force-Push, gelöschter oder neu angelegter Branch, leerer Direktcommit:** Verstoß.
- **Kann der Guard nicht prüfen** (GitHub antwortet nicht, Commit unbekannt), gilt das als Verstoß, nie als bestanden.

### Identität

Autor **und** Committer eines Direktcommits müssen der Lovable-Bot sein: die Adresse im Commit
(`<Zahl>+gpt-engineer-app[bot]@users.noreply.github.com`) und die Zuordnung durch GitHub (`lovable-dev[bot]`).

**Das ist kein Identitätsnachweis.** Beobachtet am 07.12.2026:

- GitHub führt bei jedem Lovable-Push `retrogames23` als Akteur des Pushes, wie bei Stephans eigenen Merges. Der
  Akteur unterscheidet Lovable also nicht von Stephan oder von einer Sitzung, die in seinem Namen pusht.
- Lovables Commits sind unsigniert. Autor und Committer kann jeder mit Schreibrecht frei setzen; GitHubs Zuordnung
  folgt der Adresse.

Die Prüfung fängt Versehen ab (ein Mensch oder ein anderes Werkzeug pusht direkt), keinen Vorsatz.

## Zwei Wege, auf denen der Guard läuft

1. **Bei jedem Push auf `main`:** beurteilt genau diesen Push.
2. **Nachlauf, alle sechs Stunden und von Hand (`workflow_dispatch`):** liest GitHubs Aktivitätsliste von `main` und
   beurteilt jede Aktivität der letzten 72 Stunden erneut: Push, Force-Push, PR-Merge, Anlegen und Löschen des
   Branches. Er hängt nicht am Push-Ereignis und sieht deshalb auch einen Push, dessen Lauf unterdrückt wurde.

### Was der Nachlauf als „vor dem Guard“ auslässt

Der Guard gilt ab einem festen Zeitpunkt: `GUARD_SINCE` in `scripts/main-guard.cjs`, **2026-12-07 14:00 UTC**. Ob eine
Aktivität davor oder danach liegt, entscheidet allein ihr Zeitstempel in GitHubs Aktivitätsliste, nie der Inhalt der
Commits davor oder danach. Ein Force-Push kann jeden alten Commit an diese Stellen setzen; das frühere Kriterium „der
Vorgänger enthält den Guard noch nicht“ ließ sich damit unterlaufen.

- Aktivitäten vor dem Zeitpunkt werden ausgelassen; der Lauf nennt ihre Zahl.
- Alles danach wird beurteilt, auch wenn Vorgänger oder Ziel den Guard nicht enthalten.
- Ein neu angelegter oder wiederhergestellter `main` ist ein Verstoß, ebenso ein gelöschter.
- **Nicht einordenbar ist kein PASS:** Fehlt einem Eintrag der Zeitstempel, ist er kein Datum oder liegt er nach dem
  Prüfzeitpunkt (ohne Toleranz, auch eine Sekunde zählt), fehlen Vorgänger oder Ziel, ist die Art unbekannt oder der Ref ein anderer, schlägt der Lauf fehl und
  meldet den Eintrag per Issue. Der Lauf schlägt auch fehl, wenn die Liste nicht lesbar ist oder unvollständig sein
  könnte. Mehrere Seiten liest er bis zum Ende des Prüfzeitraums.
- Der Zeitpunkt wird nie nach vorn verlegt. Eine Änderung daran ist eine Änderung an einer Guard-Datei und damit
  nur per Pull Request zulässig.

Grenze: GitHub führt geplante Läufe nur aus der Workflow-Datei auf `main` aus. Steht `main` nach einem Force-Push auf
einem Stand ohne diese Datei, gibt es keinen Nachlauf, bis der Guard wieder auf `main` liegt. Danach beurteilt der
Nachlauf alle Aktivitäten der letzten 72 Stunden, auch den Force-Push und alles, was auf dem alten Stand aufbaute.
Der Push-Lauf zum Force-Push selbst läuft noch aus dem Skript des Vorgängers und meldet ihn, sofern er nicht
unterdrückt wurde.

## Meldung bei einem Verstoß

- Der Lauf schlägt fehl; die Verstöße stehen als Fehler am Lauf und in seiner Zusammenfassung.
- Der Guard legt **ein Issue je Push** an, Stephan zugewiesen, mit dem Bericht. Besteht es schon, legt er kein zweites
  an. Der Nachlauf wird für einen schon gemeldeten Push nicht noch einmal rot.
- GitHub verschickt für fehlgeschlagene Läufe eine Mail an den Auslöser; das hängt an dessen
  Benachrichtigungseinstellungen.

Rechte des Workflows: `contents: read`, `pull-requests: read`, `issues: write`. Kein Secret.

Was nach einem Verstoß zu tun ist, entscheidet Stephan. Der Guard ändert nichts. Bei einer direkt gepushten
Migrationsdatei gilt zusätzlich: Sie läuft mit dem nächsten Migrationslauf in der Produktion
(`docs/lovable-datenbankmigrationen.md`).

## Grenzen und bekannte Umgehungen

| Umgehung                                                         | Stand                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Push mit `[skip ci]` in der Commit-Nachricht                     | Der Lauf zum Push entfällt, auch wenn die Zeichenfolge nur im Beschreibungstext der Nachricht steht. Der Nachlauf findet den Push innerhalb von etwa sechs Stunden. So geschehen beim ersten Commit dieses Guards (`e20d3e1`): Seine Nachricht nannte die Zeichenfolge, und GitHub startete für den Pull Request keine Prüfung. |
| Direktpush ändert `scripts/main-guard.cjs`                       | Den Push beurteilt das Skript aus dem Stand **vor** dem Push; die Änderung wird als Verstoß gemeldet.                                                                                                                                                                                                                           |
| Direktpush ändert oder löscht `.github/workflows/main-guard.yml` | **Offen.** Die Workflow-Datei läuft immer in der gepushten Fassung. Wer sie im selben Push entkernt oder löscht, schaltet Lauf und Nachlauf aus. Solange sie noch läuft, meldet sie die eigene Änderung.                                                                                                                        |
| Autor und Committer auf den Bot gesetzt, nur erlaubte Pfade      | **Offen.** Nicht von einem echten Lovable-Lauf zu unterscheiden.                                                                                                                                                                                                                                                                |
| Beliebiger Inhalt in einer neuen Migrationsdatei                 | **Offen.** Der Guard prüft Pfade und Journal, nicht das SQL. Die Datei liefe mit dem nächsten Migrationslauf.                                                                                                                                                                                                                   |
| Beliebiger Inhalt in `types.ts`                                  | **Offen**, als WARNUNG sichtbar. Die Datei ist Programmcode.                                                                                                                                                                                                                                                                    |
| Änderung über einen Pull Request                                 | Kein Fall für den Guard: Pull Requests dürfen alles ändern, auch den Guard. Dafür sind Prüfung und Abnahme des PR da.                                                                                                                                                                                                           |
| Nachlauf läuft nicht                                             | GitHub kann geplante Läufe verzögern oder auslassen und schaltet sie in Repositorys ohne Aktivität nach 60 Tagen ab. Fällt er länger als 72 Stunden aus, wird ein unterdrückter Push nicht mehr gefunden.                                                                                                                       |
| Eigentümerrechte                                                 | Stephan kann Workflows, Issues und Einstellungen jederzeit ändern. Der Guard schützt nicht vor dem Eigentümerkonto und damit auch nicht vor einem Werkzeug, das mit dessen Rechten arbeitet.                                                                                                                                    |

Weitere Grenzen:

- **Rebase-Merge:** Der Guard erkennt PR-Merges am Merge-Commit. Bei „Merge commit“ und „Squash“ stimmt das; ein
  Rebase-Merge erschiene als Folge von Direktpushes. Das Repository mergt mit Merge-Commits.
- **Zuordnung braucht einen Moment:** Direkt nach einem Merge kennt GitHub den PR zum Commit manchmal noch nicht. Der
  Guard fragt bis zu dreimal im Abstand von fünf Sekunden. Reicht das nicht, meldet er einen Verstoß, der keiner ist
  (ein Fehlalarm, kein übersehener Push).
- **Unabhängig vom Repository** ist nur, was GitHub selbst verschickt. Wer eine vom Repository unabhängige Meldung
  will, braucht den Branch-Schutz oder eine Benachrichtigung außerhalb des Repositorys.

## Tests

`src/lib/main-guard.test.ts` (25 Tests, laufen in der normalen Suite und damit in der CI): echte Git-Repositorys in
einem Wegwerf-Ordner, GitHubs Auskünfte durch einen Ersatz. Abgedeckt: PR-Merge; Lovable-Lauf, auch mehrere in einem
Push; die Ausnahme `types.ts` und ihre Grenzen; direkte Codeänderung; gemischter Push; mehrere Commits; Löschen und
Umbenennen; 15 Fälle fehlerhafter Journale; Guard- und Workflow-Dateien; Identität; Force-Push; Abbruch der Prüfung;
Push-Lauf des Einstiegspunkts mit Issue; die Workflow-Datei selbst. Nachlauf (N1–N8): erlaubter Push; Force-Push auf
einen alten Stand ohne Guard und der Push darauf; derselbe Fall mit unterdrücktem Push-Lauf; Löschen der Guard-Dateien
und Abschalten des Workflows; historischer Push; fehlende und ungültige Zeitstempel, unvollständige Einträge und
Listen, mehrere Seiten; neu angelegter und wiederhergestellter Branch; Zeitstempel nach dem Prüfzeitpunkt ohne jede Toleranz (eine Sekunde,
59 Minuten).

Zusätzlich vor der Einführung von Hand geprüft: die Logik gegen die letzten 45 echten Pushes auf `main` (38 PR-Merges
und 6 Lovable-Läufe ohne Verstoß, davon 2 mit Warnung; 1 Verstoß: Lovable-Commit `7548330`, `README.md` und
`CONTRIBUTING.md`).

Nicht vor dem Merge prüfbar: der Lauf auf GitHub selbst (der Workflow startet nur bei Pushes auf `main` und nach
Zeitplan), das Anlegen des Issues mit dem Token des Laufs und der Zugriff des Tokens auf die Aktivitätsliste.
