# P2-B07 – Rang bei Monumenten nur bei der ersten Rate

Stand 01.01.2027, geprüft zusammen mit `main` `781b0f34`. Beschlossen am 10.12.2026, bestätigt am 14. und 27.12.2026 (Stephan). **Vorbereitet, nicht eingespielt.** Bleibt laut Stephan (28.12.2026) offen und ungemergt.

- **Regel:** Wer die erste Rate einer ersten Monumentstufe bezahlt hat, kann sie fertig bezahlen, auch wenn der Ort danach an Rang verliert. Die erste Rate und der Kauf ohne Raten verlangen den Rang wie bisher. Spätere Stufen prüften ihn schon bisher nicht.
- **Datenbank:** [Vorlage](sql/p2-b07/migration_vorlage.sql) mit [Rücknahme](sql/p2-b07/ruecknahme_vorlage.sql). Eine Bedingung in `monument_deposit_price` und eine in `purchase_guard`, denn auch die abschließende Stufenzeile prüfte den Rang.
- **Kein Eintrag im Migrationsjournal.** Die Vorlage läuft deshalb bei keinem Lovable-Lauf mit. Die nächste freie Nummer bekommt sie erst beim Einreihen, mit eigener Freigabe. Auf die Nahrungskopplung wartet sie nicht.
- **Oberfläche:** Ein begonnenes Monument bleibt nach einem Rangverlust in der Liste. Bis zur Migration lehnt die Datenbank weitere Raten der ersten Stufe weiter ab, und das Spiel nennt den nötigen Rang.
- **Bedeutung:** In 30 Simulationsläufen verlor kein Dorf je einen Rang ([Abnahmematrix](wirtschaftsumbau-abnahmematrix.md)). Diese Läufe enthalten aber keinen Nachbarn, der sein Dorf aufgibt. Im Spiel fällt damit der gemeinsame Handelsweg weg (`rank.ts` zählt nur bestehende Wege), und Handelsstadt oder Hansestadt können verloren gehen. Wie oft das vorkommt, ist nicht gemessen.
- **Test:** `src/lib/p2-b07.pg.test.ts` gegen das vollständige Schema.

## Ablauf: ein gemeinsamer Lauf mit dem Meister (P2-B10)

**Reihenfolge, Stephan am 01.01.2027:** P2-B07 (diese Vorlage), dann P2-B10 ([PR #291](https://github.com/retrogames23/samenland/pull/291)), beide vor der öffentlichen Nahrungskopplung. Diese ist verschoben und hat kein neues Datum. Freigegeben ist nur die Einplanung.

**Frist:** Lauf bis **18.01.2027, 18:00 UTC**, Veröffentlichung vor dem 19.01.2027, 00:00 UTC. Beides gibt der Stichtag des Meisters vor; P2-B07 hat keinen eigenen und gilt ab dem Lauf.

**Erwartete Nummern:** 0241 P2-B07, 0242 P2-B10, 0243 Begleitmigration. Letzter Eintrag ist 0240. Vergeben werden sie erst beim Einreihen, maßgeblich ist dann das Journal.

| Nr. | Schritt | Freigabe |
| --- | --- | --- |
| 1 | In der Produktion lesen: [zustand.sql](sql/p2-b07/zustand.sql) muss zweimal `davor` melden, die Abfrage aus #291 (`docs/sql/p2-b10/zustand.sql`) `davor` mit `p2_b07 = false`. Sonst stoppen | eigene (lesend) |
| 2 | Beide Vorlagen auf aktuellem `main` in dieser Reihenfolge als Migrationen einreihen, Tests umstellen (siehe unten), volle CI | eigene |
| 3 | Merge. Ab hier laufen beide bei jedem Lovable-Lauf mit; bis nach Schritt 5 nichts veröffentlichen | eigene |
| 4 | Ein Lauf mit Begleitmigration, in einer Transaktion | eigene |
| 5 | Wieder lesen: [zustand.sql](sql/p2-b07/zustand.sql) zweimal `danach` mit `p2_b10 = true`, die Abfrage aus #291 `danach` mit `p2_b07 = true` und Stichtag 19.01.2027 | eigene (lesend) |
| 6 | Veröffentlichen, Liste „Projekte“ im Spiel ansehen | eigene |

**Der Wert `katalog` in der Abfrage aus #291 ändert sich bei diesem Lauf, das ist richtig.** Er umfasst auch `monument_deposit_price`, und diese Funktion ändert P2-B07. Die Forderung „nachher gleich“ gilt nur, wenn P2-B10 allein läuft. Im Test waren genau vier Funktionen anders: `monument_deposit_price`, `purchase_guard`, `purchase_material`, `meister_since`.

### Wenn etwas anders läuft

| Fall | Was geschieht |
| --- | --- |
| **Wiederholung** | Ein zweiter Lauf beider Vorlagen ändert nichts |
| **Falsche Reihenfolge** (P2-B10 zuerst) | P2-B07 bricht ab, der ganze Lauf wird zurückgenommen, nichts ist geändert |
| **Zu spät** (weniger als sechs Stunden vor dem Stichtag) | P2-B10 bricht ab und nimmt P2-B07 mit zurück. Beide Einträge ständen weiter im Journal und blockierten jeden Lovable-Lauf, bis der Stichtag in Migration und Code neu gesetzt ist |
| **Rücknahme** | Nur rückwärts: erst P2-B10, dann P2-B07. Umgekehrt bricht die Rücknahme von P2-B07 ohne Änderung ab. Die von P2-B10 geht mit Besitzer-Dörfern nur vor dem 19.01.2027; danach gibt es auch für P2-B07 keine fertige. Bezahlte Raten bleiben |

### Tests beim Einreihen umstellen

Die Datenbanktests bauen das Schema dann schon mit den neuen Migrationen auf. `p2-b07.pg.test.ts` und `p2-b10.pg.test.ts` müssen es deshalb nur bis 0240 aufbauen, und in `p2-b10.pg.test.ts` entfällt die Prüfung „steht nicht im Journal“. Sonst ist die CI rot.

### Die Prüfabfrage

Sie vergleicht beide Funktionen vollständig mit den zulässigen Fassungen und prüft bei P2-B10 mit, ob Preis, Material und Schalter zusammenpassen. Die frühere Fassung kannte P2-B10 nicht und meldete nach dem gemeinsamen Lauf zu Unrecht `abweichend`.

Sie vergleicht den Programmtext, nicht Eigentümer und Rechte; die prüfen die Vorlagen beim Lauf selbst.

## Prüfung am 01.01.2027

PostgreSQL 16, mit den unveränderten Vorlagen aus #266 und #291 auf `main` `781b0f34`. Keine echte Umgebung.

| Geprüft | Ergebnis |
| --- | --- |
| Gemeinsamer Lauf über drizzle `migrate()`, drei Einträge, mit einem Besitzer-Dorf | beide Abfragen `danach` |
| Derselbe Lauf noch einmal, danach jede Vorlage einzeln wiederholt | keine Funktion ändert sich |
| Rücknahme P2-B10, dann P2-B07, danach beide erneut | genau der Stand davor, dann genau der Stand danach |
| Rücknahme P2-B07 zuerst; falsche Reihenfolge; zu später Lauf | bricht ab, nichts geändert |
| Fehlerhafte Zustände: Meisterpreis 2.500 statt 2.400, altes Material, alter Preis bei neuem Material, Schalter fehlt, nur P2-B10 | `purchase_guard` meldet jedes Mal `abweichend` |
| Ratenfunktion: auf altem Stand, fremd geändert, fehlend | `davor`, `abweichend`, `fehlt` |

Die Abfrage und ihre Fehlerfälle prüft `src/lib/p2-b07.pg.test.ts` dauerhaft; P2-B10 ist dort nachgestellt und an den Prüfsummen seiner Vorlage festgemacht. Der Lauf über `migrate()` mit beiden echten Vorlagen war eine einmalige Prüfung.

**Unverändert gelassen:** die Migrationsvorlage samt Rücknahme. Ihr Kopfkommentar sagt noch „erst nach dem Nahrungslauf“; das ist überholt, es gilt dieser Ablauf. Der Kommentar hat keine Wirkung und kann beim Einreihen mit Freigabe berichtigt werden.

**Nicht geprüft:** die Funktionen in der Produktion und die Liste im laufenden Spiel.

## Prüfung am 30.12.2026

- Mit dem aktuellen `main` ohne Konflikt zusammengeführt. Die Prüfsummen beider Funktionen stimmen auch nach 0234 bis 0236.
- Vorlage: eine Anweisung, zwei Bedingungen, bricht bei jeder Abweichung ohne Änderung ab, zweiter Lauf ohne Wirkung. Rücknahme stellt beide Funktionen genau wieder her; bezahlte Raten bleiben.
