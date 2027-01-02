# Versorgung (0227, 0228) zurückgestellt: Ritteraufgaben zuerst

> **Verschoben (Stephan, 31.12.2026): Der 09.01.2027 entfällt, es gibt keinen neuen Termin.** Datum, Fristen und Nummern unten gelten nicht mehr. Der PR #290 darf nicht gemergt werden: Seine Nummern sind belegt, seine Zeitkennungen veraltet. Gründe und Weg zur Aktivierung: [Wachstumsboni: Alternativen](wachstumsboni-alternativen.md).
>
> **Überholt durch die Beschlüsse vom 31.12.2026 und 01.01.2027:** Der 09.01.2027 und die Frist 07.01. sind hinfällig, ein neues Datum gibt es nicht. Die Nummern 0241 und 0242 sind für #266 und P2-B10 vorgesehen ([meister.md](meister.md)), nicht für die Versorgung. Bis zu einem neuen Beschluss nichts nach diesem Ablauf einreihen.

**Beschluss Stephan, 29.12.2026 („Ritter vorziehen“):** Die Rittermigrationen 0230, 0231 und 0232 laufen **vor** 0227 und 0228. Das ändert nur die
Reihenfolge. Stichtag 09.01.2027, `lab`-Nachweis, frischer Export und alle STOPP-Regeln der Versorgung bleiben, wie sie sind
([ft4-e1-oeffentlich.md](ft4-e1-oeffentlich.md)).

**Stand 30.12.2026:** #281 ist gemergt, der Ritterlauf eingespielt und nachgeprüft (Schritte 1 und 2). 0227 und 0228 sind weiter zurückgestellt und
nicht eingespielt. **Schritte 3 bis 5 stehen aus;** Merge und Lauf der Versorgung brauchen je Stephans eigene Freigabe, die beiden lesenden Prüfungen in Schritt 4 sind freigegeben.

## Warum so

Lovable führt alles aus, was im Journal auf `main` aussteht. Hätten 0227 und 0228 dort gestanden, hätte der Ritterlauf die öffentliche Versorgung
mit aktiviert. Deshalb haben beide den Migrationsordner und das Journal verlassen und warten in `docs/sql/0227-0228/zurueckgestellt/`, Byte für Byte
unverändert. In der Produktion liefen beide nie (lesend geprüft am 29.12.2026, 22:45 UTC: jüngster Eintrag ID 228 = Datei 0226, 227 Einträge,
kein Eintrag mit dem Hash von 0227 oder 0228). Die Journal-ID der Produktion liegt um zwei über der Dateinummer.

Der Spielcode ändert sich nicht: Er fragt den Stichtag in der Datenbank ab, und der fehlt den öffentlichen Karten weiterhin.

## Ablauf

| Nr. | Schritt | Spätestens (UTC) |
| --- | --- | --- |
| 1 | #281 mergen, danach steht auf `main` nichts aus | **erledigt** 30.12.2026 |
| 2 | Ritterlauf 0230 → 0231 → 0232 → Begleitmigration, Nachprüfung (`docs/lauf2-0230-0232.md`) | **erledigt** 30.12.2026 |
| 2a | Lauf des [Geldpakets](geldpaket.md) (0234 und 0235 mit Begleitmigration 0236) | **erledigt** 30.12.2026 |
| 3 | Eigener PR: Versorgung wieder einreihen (unten), volle CI, Merge | 06.01. |
| 4 | `lab`-Nachweis und frischer Export wie geplant | 06.01., ab 01:40 und 03:00 |
| 5 | Lauf der Versorgung mit Begleitmigration, wie in [ft4-e1-oeffentlich.md](ft4-e1-oeffentlich.md), Abschnitt 3 | **07.01., 00:00** |

Der früher vorgesehene Rückfall (Ritterlauf zurückstellen) ist damit gegenstandslos.

## Wieder einreihen (Schritt 3)

Auf einem neuen Zweig vom aktuellen `main`, mit der Zeitkennung des jüngsten Eintrags aus dem **Produktionsjournal**:

```sh
node scripts/versorgung-einreihen.cjs <when des jüngsten Eintrags>
```

Nach dem Ritterlauf ist das 1798629849378 (0233), nach dem Lauf des Geldpakets 1798654647999 (0236), nach dem Lauf der Dorffragen 1798735597149 (0238), nach dem Lauf des Ausgangs 1798794937827 (0240), nach dem Lauf von P2-B07 und P2-B10 am 01.01.2027 **1798838035510** (0243); vor dem Einreihen neu lesen.

Beide Dateien bekommen die nächsten zwei freien Nummern (0234 und 0235; nach dem Lauf des Geldpakets 0237 und 0238; nach dem Lauf der Dorffragen am 31.12.2026 0239 und 0240; nach dem Lauf des Ausgangs am 01.01.2027 0241 und 0242; nach dem Lauf von P2-B07 und P2-B10 am selben Tag **0244 und 0245**) und neue Zeitkennungen; der Inhalt bleibt. Texte und
Meldungen in den Dateien nennen also weiter 0227 und 0228, ebenso `docs/sql/0227`, `0228` und `0227-0228`. Das Werkzeug bricht ab, wenn auf `main`
noch etwas aussteht, die Zeitkennung nicht die der Produktion ist, eine Datei nicht
den geprüften Hash hat oder eine der zwei Nummern schon belegt ist. Es ändert alles oder nichts: Scheitert ein Schritt, stellt es den alten Zustand
wieder her. Wird der Vorgang von außen hart beendet (Stromausfall), hilft das nicht: dann mit `git status` prüfen und die Änderungen verwerfen.
Die Nummern sind nur die Erwartung; maßgeblich ist das Journal auf `main` nach dem letzten Lauf.

Im Lauf ausstehen dürfen dann genau diese beiden. Das Produktionsjournal hat vorher 231 Einträge, nachher 234; nach dem Lauf des Geldpakets 234 und 237, nach dem Lauf von P2-B07 und P2-B10 241 und 244. Die Spalte `katalog` aus
`docs/sql/0227-0228/zustand.sql` hat nach dem Ritterlauf einen anderen Wert als am 29.12.; verglichen wird direkt vor und nach dem Lauf.

## Prüfungen

- `versorgung-einreihen.test.ts`: Ablage und Journal passen zusammen; Werkzeug mit jeder Abbruchbedingung; Rückfall auf 0226; Fehler bei
  beiden Umbenennungen und beim Schreiben des Journals, danach jeweils der alte Zustand.
- `ft4-e1-oeffentlich.pg.test.ts` und `ft4-e1-schonfrist.pg.test.ts` prüfen beide Dateien unverändert weiter, in der Ablage wie im Journal.
