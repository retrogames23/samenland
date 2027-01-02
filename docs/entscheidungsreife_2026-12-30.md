# Vier offene Themen: entscheidungsreif

> **Überholt durch die Beschlüsse vom 31.12.2026 und 01.01.2027:** Die öffentliche Nahrungskopplung ist verschoben, ohne neues Datum. #266 und P2-B10 warten nicht mehr auf sie. Es gilt #266, dann P2-B10, in einem Lauf bis 18.01.2027, 18:00 UTC ([meister.md](meister.md)). Nummern und Reihenfolge unten sind der Stand vom 30.12.2026.

Stand 30.12.2026, `main` `5d3c4915`. Folgt auf die [Entscheidungsvorlage](entscheidungsvorlage_2026-12-30.md). **Hier ist nichts beschlossen.** Empfehlungen sind Empfehlungen. Nachträglich entschieden: der Meister (P2-B10).

**Vorrang:** Nahrungskopplung und PR #290. Bis zu deren Lauf wird keine andere Migration eingereiht.

| Thema | Beschlossen | Offen | Migration | Frühestens |
| --- | --- | --- | --- | --- |
| Monumentraten (P2-B07) | Rang nur bei der ersten Rate | Freigabe von Merge und Lauf | ja | nach dem Nahrungslauf |
| Meister (P2-B10) | **inzwischen ganz entschieden und umgesetzt:** [meister.md](meister.md), Stichtag 19.01.2027 | Freigabe von Merge, Lauf und Veröffentlichung | ja, für den Preis | nach P2-B07 |
| Gesellen-Walz (FT2-5) | Regel je Rang | Datum 19.01. und Veröffentlichung | nein | 19.01.2027 |
| Dorfwerte | keine rein dekorativen Kennzahlen | Variante D, Schutzbund | nein | nach öffentlichem Start der Nahrung |

## 1. Monumentraten, PR #266

- **Geprüft:** Diff, Vorlage, Rücknahme und Tests gegen aktuellen `main`. Konflikte gibt es weder mit `main` noch mit PR #290; der Datenbanktest besteht auch mit 0237 und 0238. Volle CI auf `5240811e` grün.
- **Beschlossen:** die Regel (10.12.2026). PR bleibt offen und ungemergt (28.12.2026).
- **Vorbereitet:** Verweise auf den Nahrungslauf (0237, 0238) umgestellt, lesende Zustandsprüfung ergänzt, Schritte danach festgehalten.
- **Noch zu prüfen:** beide Funktionen in der Produktion lesend vergleichen, Liste „Projekte“ im Spiel ansehen.
- **Zu entscheiden:** nur die Freigaben.
- **Nächste Schritte:** Nahrungslauf, dann Zustand lesen, Migration mit nächster freier Nummer (erwartet 0240), CI, Merge, Lauf, Veröffentlichung. Zwischen Merge und Lauf nichts veröffentlichen.
- **Dateien auf dem Zweig `claude/p2-b07-rangpruefung`:** `docs/p2-b07-rangpruefung.md`, `docs/sql/p2-b07/`, `src/components/Game.tsx`, `src/lib/p2-b07.pg.test.ts`, je eine Verweiszeile in Masterplan und Beschlussregister.

## 2. Meister, P2-B10

- **Ergebnis, abschließend geprüft:** [Entscheidungsvorlage P2-B10](entscheidungsvorlage_p2-b10_2026-12-30.md). Sie ersetzt die früheren Zahlen zu diesem Punkt. Verfahren und Werte: [Messung](meister-wohlstand.md).
- **Keine Migration vorbereitet**, wie beauftragt.

## 3. Gesellen-Walz, FT2-5

- **Geprüft:** Stichtag, acht Sprachen, Chronik. Ergebnis, Ablauf und kurze Telefonprüfung nach dem Stichtag: [ft2-5.md](ft2-5.md).
- **Vorbereitet:** [Änderungssatz](vorbereitung/ft2-5-aktivierung.patch) mit dem 19.01.2027, 00:00 UTC. Ohne Merge und Veröffentlichung wirkungslos.
- **Unstimmigkeit:** Der Masterplan führt die Telefonmessung noch als offene Voraussetzung (G2 und FT2-5). Das ist mit dem Auftrag vom 30.12.2026 überholt und dort nachzutragen, sobald Stephan es freigibt.

## 4. Dorfwerte, Variante D

- **Geprüft:** alle Stellen mit Balken und Punktangaben. Liste, Zeitpunkt und offene Fragen: [Vorbereitung](vorbereitung/dorfwerte-variante-d.md).
- **Vorbereitet:** [Änderungssatz](vorbereitung/dorfwerte-variante-d.patch) für die Anzeige. Die übrigen Texte sind aufgeführt, aber nicht geändert.
- **Neu gefunden:** Der Schutzbund zweier Städte hat keine echte Wirkung, und der Kulturbund verspricht stärkere Feste, die es nicht gibt.

## Was Stephan jetzt entscheiden kann

1. Meister: +1 Wohlstand ja oder nein, Preis, auch für schon gekaufte?
2. Gesellen-Walz: 19.01.2027 als Stichtag?
3. Dorfwerte: Variante D? Und was wird aus dem Schutzbund?

Die Monumentraten brauchen bis zum Nahrungslauf keine Antwort.
