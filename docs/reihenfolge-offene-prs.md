# Offene PRs: Abhängigkeiten, Reihenfolge, Migrationsnummern

Stand 01.01.2027, `main` = `10ce5870`. Kein PR ist gemergt, keine Migration eingereiht. Nach jedem Merge neu prüfen.

## Lage

| PR | Inhalt | Stand | Datenbank | Baut auf |
| --- | --- | --- | --- | --- |
| [#266](https://github.com/retrogames23/samenland/pull/266) | P2-B07, Ratenzahlung | kein Draft, Arbeit einer anderen Sitzung, `5240811e`, unverändert; ohne Konflikt mit `main` | Vorlage | `main` |
| [#291](https://github.com/retrogames23/samenland/pull/291) | P2-B10, Meister, 19.01.2027 | Draft, auf aktuellem `main` | Vorlage | `main`; **#266 läuft zuerst** |
| [#318](https://github.com/retrogames23/samenland/pull/318) | Zuzug nach Regelfassung 3, Grunddorf | Draft, abgeschaltet | Vorlage (eine Lesefunktion) | `main` |
| [#319](https://github.com/retrogames23/samenland/pull/319) | Ersatzwirkungen der Begegnungen | Draft, abgeschaltet | Vorlage | #318 |
| [#331](https://github.com/retrogames23/samenland/pull/331) | Handelsabgabe | Draft, abgeschaltet | keine | #319 |
| [#332](https://github.com/retrogames23/samenland/pull/332) | Stiftung mit Abgabe | Draft, abgeschaltet | Vorlage | #331 |
| [#293](https://github.com/retrogames23/samenland/pull/293) | Platztausch und Zwillingsbau mit +1 Wohlstand | Draft, abgeschaltet | Vorlage | #332 **und #291** (wegen des Meisters über 100) |
| [#290](https://github.com/retrogames23/samenland/pull/290) | alte Nahrungskopplung zum 09.01. | Draft, **überholt, nicht mergen** | – | wird durch eine neue Einreihung ersetzt |

**Ein Zeitpunkt für alles:** #318, #319, #331, #332 und #293 lesen denselben Schalter (`src/game/versorgung/kopplungsstart.ts`, leer = aus). Keine dieser Regeln hat einen eigenen Termin. Eine öffentliche Karte lässt sich nur genau zu diesem Zeitpunkt koppeln, sonst bucht der Server nichts. So läuft kein alter Wachstumsbonus neben der Kopplung weiter.

**Warum #266 vor #291:** Beide ändern dieselbe Datenbankfunktion (`purchase_guard`). Die Vorlage von #266 kennt nur den heutigen Stand und bricht nach #291 ab, ohne etwas zu ändern. Die Vorlage von #291 kennt beide Stände.

## Reihenfolge

| Schritt | Was | Erwartete Nummer | Frist |
| --- | --- | --- | --- |
| 1 | #266 | 0241 | vor Schritt 2 |
| 2 | #291, im selben Lauf | 0242, Begleitmigration 0243 | Lauf bis **18.01.2027, 18:00 UTC**, Code veröffentlicht vor dem 19.01.2027, 00:00 UTC |
| 3 | Merge #318, #319, #331, #332, #293 in dieser Folge, noch abgeschaltet | keine | nach Schritt 2 |
| 4 | Vorlagen aus #318, #319, #332 und #293 | ab 0244 | vor Schritt 5. Der Zwillingsbau ist ab seinem Lauf bis zum Zeitpunkt nicht kaufbar |
| 5 | gemeinsamer Zeitpunkt in Code und Datenbank, Stichtag der öffentlichen Karten **und die Schonfrist von 45 Tagen** (bisher 0228, zurückgestellt). Ohne sie bucht der Server für junge Dörfer nichts | folgende | Code vorher veröffentlicht, mindestens 48 Stunden Vorlauf, der Hintergrundlauf vorher auf **alle 5 Minuten** gestellt ([Lasttest](ft4-e1-grunddorf.md#kosten)); letzter Winterstart 28.02.2027, sonst 01.06. bis 21.09. |

- **Die Nummern sind Erwartungen.** Der letzte Eintrag auf `main` ist 0240, die nächste freie Nummer 0241. Kommt ein Lauf dazwischen, rücken alle nach.
- **Die Zeitkennung** jeder neuen Migration muss später sein als die des letzten Eintrags (`1798794937827`), sonst wird sie übersprungen.
- **Jeder Lauf nimmt alles mit, was auf `main` im Journal steht.** Die Vorlagen stehen deshalb außerhalb.
- **Die Vorlagen stören sich nicht:** In beiden Reihenfolgen nacheinander eingespielt, ein zweiter Lauf ändert nichts (`src/lib/kopplung-vorlagen.pg.test.ts` in #293).

**Beschluss Stephan, 01.01.2027:** erst #266, dann #291, beide vor der öffentlichen Nahrungskopplung. Freigegeben ist die Vorbereitung, nicht Merge oder Migrationslauf.

**Release-Tore** (`client-protocol.ts`): 1 bis 7 sind vergeben, 8 gehört dem Meister, 9 bekommt FT2-5, sobald es einen Termin hat. Tor 5 zeigt noch auf den hinfälligen Kopplungstermin 09.01.2027. Der gemeinsame Zeitpunkt braucht ein neues, höheres Tor.

## Konflikte

Alle sechs Zweige enthalten den Stand `10ce5870` und lassen sich ohne Konflikt übernehmen. Zwischen #291 und den übrigen gab es Konflikte (`prosperity.ts`, `economy.ts`, `Game.tsx`, Grundsätze, Beschlussregister); sie sind in #293 gelöst. Der PR #293 zeigt deshalb auch die Änderungen von #291, bis dieser gemergt ist.
