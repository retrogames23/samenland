# Offene PRs: Abhängigkeiten, Reihenfolge, Migrationsnummern

Stand 01.01.2027, `main` = `187dab57`. Kein PR ist gemergt, keine Migration eingereiht. Nach jedem Merge neu prüfen.

## Lage

| PR | Inhalt | Stand | Migration | Hängt ab von |
| --- | --- | --- | --- | --- |
| [#266](https://github.com/retrogames23/samenland/pull/266) | P2-B07, Ratenzahlung | kein Draft, Arbeit einer anderen Sitzung, `5240811e`. Mit aktuellem `main` lokal zusammengeführt: kein Konflikt, Typprüfung und 3 Datenbanktests grün. Nichts gepusht | 1 (Vorlage) | nichts |
| [#291](https://github.com/retrogames23/samenland/pull/291) | P2-B10, Meister, 19.01.2027 | jetzt Draft, auf aktuellem `main`; Meister hat Tor 8, weil Tor 7 die Dorffragen haben | 1 (Vorlage) | **#266 zuerst** |
| [#293](https://github.com/retrogames23/samenland/pull/293) | Platztausch und Zwillingsbau | Draft, abgeschaltet, `e661a242` | 1 (Vorlage) | nichts; die Tagesgrenze mit Nahrung nur zusammen mit #318 |
| [#318](https://github.com/retrogames23/samenland/pull/318) | Teil B, Grunddorf | Draft, abgeschaltet | keine | nichts |
| [#319](https://github.com/retrogames23/samenland/pull/319) | Teil A, Ersatzwirkungen | Draft, abgeschaltet | 1 (Vorlage) | #318 |
| [#290](https://github.com/retrogames23/samenland/pull/290) | alte Nahrungskopplung zum 09.01. | Draft, **überholt, nicht mergen**: Nummern 0237/0238 vergeben, Zeitkennungen liegen vor dem letzten Eintrag und würden übersprungen | – | wird durch eine neue Einreihung ersetzt |

**Warum #266 vor #291:** Beide ändern dieselbe Datenbankfunktion (`purchase_guard`). Die Vorlage von #266 kennt nur den heutigen Stand und bricht nach #291 ab, ohne etwas zu ändern. Die Vorlage von #291 kennt beide Stände.

## Reihenfolge

| Schritt | Was | Erwartete Nummer | Frist |
| --- | --- | --- | --- |
| 1 | #266 | 0239 | vor Schritt 2 |
| 2 | #291, im selben Lauf wie Schritt 1 | 0240, Begleitmigration 0241 | Lauf bis **18.01.2027, 18:00 UTC**, Code veröffentlicht vor dem 19.01.2027, 00:00 UTC |
| 3 | #318 | keine | – |
| 4 | #319 mit Stichtag | 0242, Begleitmigration 0243 | vor Schritt 6 |
| 5 | #293, falls Stephan ihn dann will; sonst später | 0244, Begleitmigration 0245 | eigener Stichtag |
| 6 | Nahrungskopplung neu einreihen (Stichtag, Schonfrist) | 0246 und 0247, Begleitmigration 0248 | mindestens 48 Stunden vor dem Start; letzter Winterstart 28.02.2027, sonst ab 01.06. |

- **Die Nummern sind Erwartungen.** Vergeben werden sie erst beim Einreihen. Der letzte Eintrag auf `main` ist 0238, die nächste freie Nummer 0239. Fällt ein Schritt weg oder kommt ein anderer dazwischen, rücken alle folgenden nach.
- **Die Zeitkennung** jeder neuen Migration muss später sein als die des letzten Eintrags (`1798735597149`), sonst wird sie übersprungen.
- **Jeder Lauf nimmt alles mit, was auf `main` im Journal steht.** Deshalb enthält ein Merge nur Migrationen des nächsten freigegebenen Laufs.
- **#318, #319 und die Nahrungskopplung bekommen denselben Stichtag.** Einzeln eingeschaltet hält keiner die Tagesgrenze.
- **Vor Schritt 6 fehlt noch eine Produktentscheidung:** Auch mit #318 und #319 können Handelsbauten (Markthalle, Börse, Oper) und Stiftung einzelne Rückstandstage bringen, weil sie weiter Wachstum geben.

**Abweichung, die Stephan entscheiden muss:** Am 30.12.2026 war festgelegt: erst der Nahrungslauf, dann #266, dann #291. Der Nahrungslauf ist seitdem verschoben, der Meister hat aber einen festen Termin. Bleibt die alte Reihenfolge, verpasst der Meister den 19.01. und braucht vorher ein neues Datum.

## Konflikte zwischen den PRs

| Paar | Dateien mit Konflikt |
| --- | --- |
| #318 und #319 | im Spielcode keine; zusammen übersetzt und gemessen. Nur das Änderungsprotokoll im Masterplan (je eine Zeile am Ende) |
| #266 mit allen | keine |
| #291 und #293 | `AGENTS.md`, Designgrundsätze, `docs/ft2-5.md`, Beschlussregister, `Game.tsx`, `economy.ts`, `prosperity.ts`, `client-protocol.ts` und Test |
| #291 und #319 | `prosperity.ts`, Textdateien |
| #293 und #318 | Masterplan, `households.ts`, `world.ts`, `versorgung.test.ts` |
| #293 und #319 | Masterplan |

Wer später gemergt wird, übernimmt vorher `main` und löst die Konflikte im eigenen Zweig; danach läuft die CI auf diesem Stand. Fachlich widersprechen sich die Stellen nicht: Beide Seiten fügen je einen eigenen Schalter oder Eintrag hinzu. Ausnahme ist `households.ts` zwischen #293 und #318: Dort muss nach dem Zusammenführen die Tagesgrenze mit beiden Regeln neu gemessen werden.
