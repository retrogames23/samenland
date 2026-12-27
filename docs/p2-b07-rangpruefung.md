# P2-B07 – Rang bei Monumenten nur bei der ersten Rate

Stand 27.12.2026. Beschlossen am 10.12.2026, bestätigt am 14. und 27.12.2026 (Stephan). **Vorbereitet, nicht eingespielt.**

- **Regel:** Wer die erste Rate einer ersten Monumentstufe bezahlt hat, kann sie fertig bezahlen, auch wenn der Ort danach an Rang verliert. Die erste Rate und der Kauf ohne Raten verlangen den Rang wie bisher. Spätere Stufen prüften ihn schon bisher nicht.
- **Datenbank:** [Vorlage](sql/p2-b07/migration_vorlage.sql) mit [Rücknahme](sql/p2-b07/ruecknahme_vorlage.sql). Eine Bedingung in `monument_deposit_price` und eine in `purchase_guard`, denn auch die abschließende Stufenzeile prüfte den Rang.
- **Kein Eintrag im Migrationsjournal.** Die Vorlage läuft deshalb bei keinem Lovable-Lauf mit. Erst nach 0227 und dessen Begleitmigration bekommt sie die nächste freie Nummer, mit eigener Freigabe.
- **Oberfläche:** Ein begonnenes Monument bleibt nach einem Rangverlust in der Liste. Bis zur Migration lehnt die Datenbank weitere Raten der ersten Stufe weiter ab, und das Spiel nennt den nötigen Rang.
- **Bedeutung:** In 30 Simulationsläufen verlor kein Dorf je einen Rang ([Abnahmematrix](wirtschaftsumbau-abnahmematrix.md)).
- **Test:** `src/lib/p2-b07.pg.test.ts` gegen das vollständige Schema.
