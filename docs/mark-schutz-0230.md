# Migration 0230: Datenbanksperre für die Mark

Vorbereitet am 28.12.2026, **nicht eingespielt**. Ergänzt den Spielcode aus `docs/mark-schutz.md`. Merge erst nach dem Lauf
von 0227 und nur auf Freigabe von Stephan; Ausführung über Lovable nach `docs/lovable-datenbankmigrationen.md`.

## Warum

Käufe, Umsetzungen und Pflanzungen schreibt der Client selbst in die Datenbank. Die vorhandenen Wächter prüfen dort nur den
Abstand zum Dorfkern (60 Kacheln), bei Pflanzungen gar keinen. Auf Störwerder liegen drei Dorfkerne nah genug, um mit einem
veränderten Client ins Feld zu bauen; pflanzen lässt sich so auf jeder Karte.

## Was sie anlegt

- `mark_blocked(realm, x, y)`: liegt die Kachel in einem der elf Felder? Dieselben Ecken wie `MARK_NW`.
- `mark_guard()`: weist eine Zeile mit Platz im Feld ab (`mark reserved`); bei `beginen`, `cathedral1`, `orangery1` und
  `university1` auch dann, wenn nur eine der drei Rückkacheln im Feld läge.
- Trigger `mark_guard` auf `purchases`, `building_moves` (je `INSERT`) und `plantings` (`INSERT` und `UPDATE`).

Beide Funktionen haben einen leeren `search_path` und kein Ausführungsrecht für `PUBLIC`, `anon`, `authenticated` und
`service_role`; der Trigger wirkt trotzdem. Keine Zeile und kein vorhandenes Objekt wird geändert.

## Welche Schreibwege es gibt

Geprüft am vollständigen Schema bis 0227 (Rechte, Regeln, Trigger, alle Funktionen in `public`).

| Weg                               | `purchases`                                 | `building_moves` | `plantings`                     |
| --------------------------------- | ------------------------------------------- | ---------------- | ------------------------------- |
| `INSERT` durch Spieler            | erlaubt, **neu geprüft**                    | wie links        | erlaubt, **neu geprüft**        |
| `INSERT` durch `service_role`     | erlaubt, **neu geprüft**                    | wie links        | erlaubt, **neu geprüft**        |
| `UPDATE` durch Spieler            | keine Regel, trifft keine Zeile             | wie links        | keine Regel, trifft keine Zeile |
| `UPDATE` durch `service_role`     | immer abgelehnt (`economy_input_immutable`) | wie links        | war offen, **neu geprüft**      |
| `UPSERT`                          | `INSERT`-Prüfung greift; `UPDATE` abgelehnt | wie links        | beide Teile geprüft             |
| Funktionen (RPC)                  | vier, alle ohne Platz (siehe unten)         | keine            | keine                           |
| Dorf verlegen oder Karte wechseln | unmöglich, `seeds` ist gesperrt (0195)      | wie links        | wie links                       |

Die vier Funktionen sind `ankauf_book`, `civic_day`, `stift_deposit` und `stift_close`; keine nennt `x` oder `y`.
`abandon_village` und `purge_user_data` löschen nur. Ein `UPDATE`-Trigger auf `purchases` und `building_moves` wäre daher
wirkungslos und fehlt mit Absicht; die Migration bricht ab, wenn der Wächter aus 0195 dort nicht steht.

`civic_sites` und `seeds` brauchen keinen Trigger: Spieler kommen dort nur mit einem Zertifikat des Servers hinein, und der
prüft die Regel mit dem Spielcode. Dafür muss der Spielcode zuerst veröffentlicht sein.

Nicht abgedeckt, wie bei jedem Trigger: wer als Eigentümer der Tabellen Trigger abschaltet.

## Ablauf und Abbruch

Eine unteilbare `DO`-Anweisung mit 5 Sekunden Sperrzeitgrenze. Sie hält Schreiber auf den drei Tabellen kurz an, prüft und
legt dann an. Abbruch ohne Änderung, wenn

- schon ein Dorfkern, Kauf, umgesetzter Bau, Gemeindebau oder eine Pflanzung im Feld liegt (die Meldung nennt Karte, Objekt
  und Koordinate),
- eines der neuen Objekte in anderer Form besteht,
- eine Tabelle oder der Wächter aus 0195 fehlt,
- eine Sperre nicht rechtzeitig zu bekommen ist.

Ein zweiter Lauf tut nichts. Die Migration läuft in der Reihenfolge des Journals: Läge sie vor dem Lauf von 0227 auf `main`,
liefe sie mit.

Die Nummer 0228 gehört der Korrektur der Schonfrist (PR #274), 0229 bleibt für die gemeinsame Begleitmigration frei, die Lovable beim Lauf anlegt. Danach, vor dem Merge: `main` in den
Zweig holen, den Journaleintrag ans Ende setzen und ihm ein `when` geben, das später liegt als das der Begleitmigration (sonst
überspringt Drizzle die Migration ohne Fehler). Ist 0230 dann belegt, gilt die nächste freie Nummer.

**Zwei Läufe (Beschlüsse Stephan, 28. und 29.12.2026):** 0227 und 0228 laufen zuerst gemeinsam mit einer Begleitmigration. Danach laufen 0230 und 0231 (PR #272) in
einem Lovable-Lauf. Vom Merge dieses PR bis zu diesem Lauf steht 0230 aus: **Solange darf keine andere Lovable-Migration starten.** Der
lesende Abgleich (`abgleich.sql`) bleibt vor dem Merge Pflicht und braucht eine eigene Freigabe. Die Abnahme von 0230 entfällt nicht: Nach dem Lauf
zeigt `zustand.sql` alle fünf Zeilen mit `passt`, `abgleich.sql` keine Zeile, und das Journal führt 0230 vor 0231.

## Prüfungen

| Datei                            | Zweck                                                            |
| -------------------------------- | ---------------------------------------------------------------- |
| `docs/sql/0230/abgleich.sql`     | vor dem Lauf, nur lesend: Einträge im Feld, Sollwert keine Zeile |
| `docs/sql/0230/zustand.sql`      | vorher und nachher, nur lesend: Funktionen, Rechte, Trigger      |
| `docs/sql/0230/ruecknahme.sql`   | Vorlage für eine Rücknahme, nur auf Freigabe                     |
| `src/lib/mark-schutz.pg.test.ts` | Tests gegen echtes PostgreSQL mit vollständigem Schema           |

Die Tests decken ab: Gleichheit mit `MARK_NW` und `FOOT2`, alle vier Ränder aller elf Felder, Rückkacheln, `UPDATE` und
`UPSERT` als Spieler und `service_role`, die gefälschten Anfragen auf Störwerder, Rechte, Abbruch in sechs Fällen, fremde
Objekte, Sperrzeitgrenze, Rollback, zweiten Lauf und Rücknahme.
