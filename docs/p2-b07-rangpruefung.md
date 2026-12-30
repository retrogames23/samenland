# P2-B07 – Rang bei Monumenten nur bei der ersten Rate

Stand 30.12.2026, abgeglichen mit `main` `5d3c4915`. Beschlossen am 10.12.2026, bestätigt am 14. und 27.12.2026 (Stephan). **Vorbereitet, nicht eingespielt.** Bleibt laut Stephan (28.12.2026) offen und ungemergt.

- **Regel:** Wer die erste Rate einer ersten Monumentstufe bezahlt hat, kann sie fertig bezahlen, auch wenn der Ort danach an Rang verliert. Die erste Rate und der Kauf ohne Raten verlangen den Rang wie bisher. Spätere Stufen prüften ihn schon bisher nicht.
- **Datenbank:** [Vorlage](sql/p2-b07/migration_vorlage.sql) mit [Rücknahme](sql/p2-b07/ruecknahme_vorlage.sql). Eine Bedingung in `monument_deposit_price` und eine in `purchase_guard`, denn auch die abschließende Stufenzeile prüfte den Rang.
- **Kein Eintrag im Migrationsjournal.** Die Vorlage läuft deshalb bei keinem Lovable-Lauf mit. Erst nach dem Nahrungslauf bekommt sie die nächste freie Nummer, mit eigener Freigabe.
- **Oberfläche:** Ein begonnenes Monument bleibt nach einem Rangverlust in der Liste. Bis zur Migration lehnt die Datenbank weitere Raten der ersten Stufe weiter ab, und das Spiel nennt den nötigen Rang.
- **Bedeutung:** In 30 Simulationsläufen verlor kein Dorf je einen Rang ([Abnahmematrix](wirtschaftsumbau-abnahmematrix.md)). Diese Läufe enthalten aber keinen Nachbarn, der sein Dorf aufgibt. Im Spiel fällt damit der gemeinsame Handelsweg weg (`rank.ts` zählt nur bestehende Wege), und Handelsstadt oder Hansestadt können verloren gehen. Wie oft das vorkommt, ist nicht gemessen.
- **Test:** `src/lib/p2-b07.pg.test.ts` gegen das vollständige Schema.

## Migrationsplan

Die Nahrungsmigrationen hießen früher 0227 und 0228. Sie sind in [PR #290](https://github.com/retrogames23/samenland/pull/290) als **0237 und 0238** eingereiht, nicht gemergt und nicht eingespielt. Sie ändern keine der beiden Funktionen dieser Vorlage.

| Nr. | Schritt | Freigabe |
| --- | --- | --- |
| 1 | Nahrungslauf (0237, 0238 und Begleitmigration, voraussichtlich 0239) eingespielt und nachgeprüft. Fällt er aus, entscheidet Stephan die neue Reihenfolge | eigene |
| 2 | [zustand.sql](sql/p2-b07/zustand.sql) in der Produktion lesen. Beide Zeilen müssen `davor` melden, sonst stoppen | eigene (lesend) |
| 3 | `main` übernehmen, aus der Vorlage eine Migration mit der nächsten freien Nummer machen (erwartet 0240, maßgeblich ist das Journal), volle CI | – |
| 4 | Merge. Ab hier läuft sie bei jedem Lovable-Lauf mit; bis Schritt 5 nichts veröffentlichen | eigene |
| 5 | Lauf mit Begleitmigration, danach zustand.sql: beide Zeilen `danach` | eigene |
| 6 | Veröffentlichen, Liste „Projekte“ im Spiel ansehen | eigene |

**Ein neuer Preis des Meisters (P2-B10) ändert ebenfalls `purchase_guard`.** Käme er vorher, bräche diese Vorlage ab und müsste neue Prüfsummen bekommen. Diese Vorlage deshalb zuerst oder beide im selben Lauf, diese voran.

## Prüfung am 30.12.2026

- Mit dem aktuellen `main` ohne Konflikt zusammengeführt. Die Prüfsummen beider Funktionen stimmen auch nach 0234 bis 0236.
- Vorlage: eine Anweisung, zwei Bedingungen, bricht bei jeder Abweichung ohne Änderung ab, zweiter Lauf ohne Wirkung. Rücknahme stellt beide Funktionen genau wieder her; bezahlte Raten bleiben.
- **Nicht geprüft:** die geänderte Liste im laufenden Spiel und die Funktionen in der Produktion.
