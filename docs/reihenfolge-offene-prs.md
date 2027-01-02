# Offene PRs: Abhängigkeiten, Reihenfolge, Migrationsnummern

Stand 02.01.2027, `main` = `fcea179d`. Erledigt: #266 und #291 sind gemergt, ihre Migrationen 0241 und 0242 (Begleitmigration 0243) gelaufen, der Code ist veröffentlicht. Die fünf PRs der Nahrungskopplung sind nicht gemergt und abgeschaltet; keine ihrer Vorlagen ist eingereiht. Nach jedem Merge neu prüfen.

## Lage

| PR | Inhalt | Stand | Datenbank | Baut auf |
| --- | --- | --- | --- | --- |
| [#318](https://github.com/retrogames23/samenland/pull/318) | Zuzug nach Regelfassung 3, Grunddorf | Draft, abgeschaltet | Vorlage (eine Lesefunktion) | `main` |
| [#319](https://github.com/retrogames23/samenland/pull/319) | Ersatzwirkungen der Begegnungen | Draft, abgeschaltet | Vorlage | #318 |
| [#331](https://github.com/retrogames23/samenland/pull/331) | Handelsabgabe | Draft, abgeschaltet | keine | #319 |
| [#332](https://github.com/retrogames23/samenland/pull/332) | Stiftung mit Abgabe | Draft, abgeschaltet | Vorlage | #331 |
| [#293](https://github.com/retrogames23/samenland/pull/293) | Platztausch und Zwillingsbau mit +1 Wohlstand | Draft, abgeschaltet | Vorlage | #332 |
| [#290](https://github.com/retrogames23/samenland/pull/290) | alte Nahrungskopplung zum 09.01. | Draft, **überholt, nicht mergen** | – | wird durch eine neue Einreihung ersetzt |

**Ein Zeitpunkt für alles:** #318, #319, #331, #332 und #293 lesen denselben Schalter (`src/game/versorgung/kopplungsstart.ts`, leer = aus). Keine dieser Regeln hat einen eigenen Termin. Eine öffentliche Karte lässt sich nur genau zu diesem Zeitpunkt koppeln, sonst bucht der Server nichts. So läuft kein alter Wachstumsbonus neben der Kopplung weiter.

**Der Server prüft das selbst:** Er vergleicht den Zeitpunkt im Code mit allen Schaltern der Datenbank (`versorgung_since`, `ersatz_since`, `stift_abgabe_since`, `grossbau_since`, `twin_site_since`; Liste `KOPPLUNGS_SCHALTER`). Fehlt einer oder nennt er ein anderes Datum, meldet er es vorher im Protokoll und bucht ab dem Zeitpunkt nichts. `lab` darf früher gekoppelt sein, nie später.

## Reihenfolge

| Schritt | Was | Erwartete Nummer | Frist |
| --- | --- | --- | --- |
| 1 | Merge #318, #319, #331, #332, #293 in dieser Folge, noch abgeschaltet | keine | Freigabe Stephan |
| 2 | Vorlagen aus #318, #319 und #332. Alle Schalter bleiben leer | ab 0244 | vor Schritt 3 |
| 3 | Vorlage des Zwillingsbaus aus #293, **als eigener Lauf und so spät wie möglich**. Sie trägt den gemeinsamen Zeitpunkt schon selbst | folgende | Ab diesem Lauf bis zum Zeitpunkt ist kein Zwillingsbau kaufbar. Direkt davor `docs/sql/zwillingsbau/zustand.sql`: Steht bei den bezahlten Hälften nicht 0, bricht der Lauf ab |
| 4 | gemeinsamer Zeitpunkt in Code und Datenbank: **eine** Migration setzt alle übrigen Schalter auf denselben Augenblick, dazu der Stichtag der öffentlichen Karten **und die Schonfrist von 45 Tagen** (bisher 0228, zurückgestellt). Ohne sie bucht der Server für junge Dörfer nichts | folgende | Migration zuerst, dann der Code, beides mit mindestens 48 Stunden Vorlauf: Ohne den passenden Stand der Datenbank bucht der neue Code ab dem Zeitpunkt nichts, und der alte Code kennt den Zeitpunkt nicht, der Hintergrundlauf vorher auf **alle 5 Minuten** gestellt ([Lasttest](ft4-e1-grunddorf.md#kosten)); letzter Winterstart 28.02.2027, sonst 01.06. bis 21.09. |

- **Die Nummern sind Erwartungen.** Der letzte Eintrag auf `main` ist 0243, die nächste freie Nummer 0244. Kommt ein Lauf dazwischen, rücken alle nach.
- **Die Zeitkennung** jeder neuen Migration muss später sein als die des letzten Eintrags, sonst wird sie übersprungen.
- **Jeder Lauf nimmt alles mit, was auf `main` im Journal steht.** Die Vorlagen stehen deshalb außerhalb.
- **Die Vorlagen stören sich nicht:** In beiden Reihenfolgen nacheinander eingespielt, ein zweiter Lauf ändert nichts (`src/lib/kopplung-vorlagen.pg.test.ts` in #293).
- **Rücknahme:** Jede Vorlage lässt sich nur zurücknehmen, solange ihr Schalter nie gesetzt war. Danach verweigern die Skripte das, auch wenn der Schalter wieder leer ist.

**Release-Tore** (`client-protocol.ts`): 1 bis 7 sind vergeben, 8 gehört dem Meister, Tor 9 bekommt, was zuerst einen Termin hat: der gemeinsame Zeitpunkt (das Tor entsteht von selbst, sobald er gesetzt ist) oder FT2-5; das andere wird 10. Ein Test schlägt an, wenn beide dieselbe Nummer trügen. Tor 5 zeigt noch auf den hinfälligen Kopplungstermin 09.01.2027.

## Konflikte

Alle fünf Zweige enthalten den Stand `fcea179d` und lassen sich in der genannten Folge ohne Konflikt übernehmen.
