# P2-B07 – Rang bei Monumenten nur bei der ersten Rate

Stand 01.01.2027. Beschlossen am 10.12.2026, bestätigt am 14. und 27.12.2026 (Stephan). **Gemergt (PR #266, `618da160`) und als Migration 0241 eingespielt am 01.01.2027, 21:13 UTC. Die Datenbankregel gilt seitdem. Oberfläche nicht veröffentlicht, nicht abgenommen.** Nie erneut einspielen, die Datei nie ändern.

- **Regel:** Wer die erste Rate einer ersten Monumentstufe bezahlt hat, kann sie fertig bezahlen, auch wenn der Ort danach an Rang verliert. Die erste Rate und der Kauf ohne Raten verlangen den Rang wie bisher. Spätere Stufen prüften ihn schon bisher nicht.
- **Datenbank:** [Migration 0241](../drizzle/migrations/0241_p2_b07_rangpruefung.sql) mit [Rücknahme](sql/p2-b07/ruecknahme_vorlage.sql). Eine Bedingung in `monument_deposit_price` und eine in `purchase_guard`, denn auch die abschließende Stufenzeile prüfte den Rang.
- **Im Journal** der Produktion mit ID 240.
- **Oberfläche:** Ein begonnenes Monument bleibt nach einem Rangverlust in der Liste. Bis zur Veröffentlichung fehlt es dort noch, obwohl die Datenbank die Raten schon annimmt.
- **Bedeutung:** In 30 Simulationsläufen verlor kein Dorf je einen Rang ([Abnahmematrix](wirtschaftsumbau-abnahmematrix.md)). Diese Läufe enthalten aber keinen Nachbarn, der sein Dorf aufgibt. Im Spiel fällt damit der gemeinsame Handelsweg weg (`rank.ts` zählt nur bestehende Wege), und Handelsstadt oder Hansestadt können verloren gehen. Wie oft das vorkommt, ist nicht gemessen.
- **Tests:** `src/lib/p2-b07.pg.test.ts` (die Regel) und `src/lib/p2-b07-p2-b10.pg.test.ts` (der gemeinsame Lauf), beide gegen das vollständige Schema.

## Ablauf: ein gemeinsamer Lauf mit dem Meister (P2-B10)

**Reihenfolge, Stephan am 01.01.2027:** P2-B07 (0241), dann P2-B10 (0242) ([PR #291](https://github.com/retrogames23/samenland/pull/291)), beide vor der öffentlichen Nahrungskopplung. Diese ist verschoben und hat kein neues Datum. Freigegeben sind Einplanung und Einreihen.

**Frist:** Lauf bis **18.01.2027, 18:00 UTC**, Veröffentlichung vor dem 19.01.2027, 00:00 UTC. Beides gibt der Stichtag des Meisters vor; P2-B07 hat keinen eigenen und gilt ab dem Lauf.

**Nummern:** 0241 P2-B07 (dieser PR), 0242 P2-B10 (PR #291). Die Begleitmigration 0243 hat Lovable beim Lauf selbst angelegt ([Anleitung](lovable-datenbankmigrationen.md), Abschnitt 2).

| Nr. | Schritt | Freigabe |
| --- | --- | --- |
| 1 | In der Produktion lesen: [zustand.sql](sql/p2-b07/zustand.sql) muss zweimal `davor` melden, die Abfrage aus #291 (`docs/sql/p2-b10/zustand.sql`) `davor` mit `p2_b07 = false`. Sonst stoppen | **erledigt am 01.01.2027, 20:37 UTC**, siehe unten; direkt vor dem Lauf um 21:12 UTC wiederholt, gleiches Ergebnis |
| 2 | Beide als Migrationen einreihen, Tests umstellen, volle CI | **erledigt am 01.01.2027** (Freigabe Stephan) |
| 3 | Merge: erst #266, direkt danach #291. Ab hier laufen sie bei jedem Lovable-Lauf mit; dazwischen keinen Lauf starten und bis nach Schritt 5 nichts veröffentlichen | **erledigt am 01.01.2027**: `618da160`, `aa3bec59` |
| 4 | Ein Lauf mit beiden Migrationen und der Begleitmigration, in einer Transaktion | **erledigt am 01.01.2027, 21:13 UTC** ([Protokoll](lovable-datenbankmigrationen.md), Abschnitt 5) |
| 5 | Wieder lesen: [zustand.sql](sql/p2-b07/zustand.sql) zweimal `danach` mit `p2_b10 = true`, die Abfrage aus #291 `danach` mit `p2_b07 = true` und Stichtag 19.01.2027 | **erledigt am 01.01.2027, 21:15 UTC**: genau so |
| 6 | Veröffentlichen, Liste „Projekte“ im Spiel ansehen | eigene, **offen** |

**Der Wert `katalog` in der Abfrage aus #291 ändert sich bei diesem Lauf, das ist richtig.** Er umfasst auch `monument_deposit_price`, und diese Funktion ändert P2-B07. Die Forderung „nachher gleich“ gilt nur, wenn P2-B10 allein läuft. Im Test waren genau vier Funktionen anders: `monument_deposit_price`, `purchase_guard`, `purchase_material`, `meister_since`.

### Wenn etwas anders läuft

| Fall | Was geschieht |
| --- | --- |
| **Wiederholung** | Ein zweiter Lauf beider Migrationen ändert nichts |
| **Falsche Reihenfolge** (P2-B10 zuerst) | P2-B07 bricht ab, der ganze Lauf wird zurückgenommen, nichts ist geändert |
| **Zu spät** (weniger als sechs Stunden vor dem Stichtag) | P2-B10 bricht ab und nimmt P2-B07 mit zurück. Beide Einträge ständen weiter im Journal und blockierten jeden Lovable-Lauf, bis der Stichtag in Migration und Code neu gesetzt ist |
| **Rücknahme** | Nur rückwärts: erst P2-B10, dann P2-B07. Umgekehrt bricht die Rücknahme von P2-B07 ohne Änderung ab. Die von P2-B10 geht mit Besitzer-Dörfern nur vor dem 19.01.2027; danach gibt es auch für P2-B07 keine fertige. Bezahlte Raten bleiben |

### Tests

- `p2-b07.pg.test.ts` baut das Schema bis 0240 auf und führt dann die Migration 0241 selbst aus.
- `p2-b07-p2-b10.pg.test.ts` führt 0241, 0242 und eine nachgestellte Begleitmigration gemeinsam über drizzle `migrate()` aus.
- `src/lib/p2-b10.fixture/` enthält die drei SQL-Dateien aus #291 (`166a2404`), weil 0242 nicht in diesem PR liegt. PR #291 entfernt die Kopie und nimmt die Originale. Wird nur #266 gemergt, bleibt sie so lange.

### Die Prüfabfrage

Sie vergleicht beide Funktionen vollständig mit den zulässigen Fassungen und prüft bei P2-B10 mit, ob Preis, Material und Schalter zusammenpassen. Die frühere Fassung kannte P2-B10 nicht und meldete nach dem gemeinsamen Lauf zu Unrecht `abweichend`.

Sie vergleicht den Programmtext, nicht Eigentümer und Rechte; die prüfen die Migrationen beim Lauf selbst.

## Produktion gelesen am 01.01.2027

20:37 UTC, beide Abfragen je einmal, rein lesend, Freigabe Stephan. Ergebnis: **beide `davor`**, alle Prüfsummen wie erwartet.

| Abfrage | Ergebnis |
| --- | --- |
| `docs/sql/p2-b07/zustand.sql` | `monument_deposit_price` `davor` (`9f0fa98467caa1353b2577ae0d8efb96`), `purchase_guard` `davor` (`b881509d785080a8fe7fac9a8e130171`), `p2_b10 = false` |
| `docs/sql/p2-b10/zustand.sql` (#291) | `davor`, `p2_b07 = false`, `purchase_material` `6a4af51f841db4212a46473300a5fd9d`, `meister_since` nicht vorhanden, `katalog` `a71ad7ebe7903ffd19dd7564703764a2` |

## Prüfung am 01.01.2027

**Geprüfter Stand:** dieser Zweig mit `main` `781b0f34`; der Lauf setzt auf 0240 auf. Vorher lag er 207 Commits zurück, der gemeinsame Vorfahr war `5d3c4915`. Die frühere Angabe „geprüft zusammen mit `main` `781b0f34`“ war missverständlich: Sie galt für eine Wegwerfkopie mit übernommenem `main`, nicht für den Zweig.

**Prüfsummen** (md5 von `prosrc`). Seit `5d3c4915` sind 0237 bis 0240 dazugekommen; sie ändern keine dieser Funktionen. Summe, Eigentümer und Rechte sind nach 0236 und nach 0240 gleich. Keine Prüfsumme musste angepasst werden.

| Funktion | vor dem Lauf | nach P2-B07 | nach P2-B07 und P2-B10 |
| --- | --- | --- | --- |
| `monument_deposit_price` | `9f0fa98467caa1353b2577ae0d8efb96` | `464d1321bd442043b366a6401de89521` | unverändert |
| `purchase_guard` | `b881509d785080a8fe7fac9a8e130171` | `68f9a107b112ed33a20f5afa1571eb1e` | `45b93753cc3710c3df04e59fe8dcab7b` |
| `purchase_material` | `6a4af51f841db4212a46473300a5fd9d` | unverändert | `89d9b7213a9446ba978ea00f33655704` |

**Gemeinsamer Lauf, dauerhaft automatisiert** in `src/lib/p2-b07-p2-b10.pg.test.ts`: die Originaldateien beider PRs, in der CI auf PostgreSQL 16 und 17.

| Geprüft | Erwartung |
| --- | --- |
| Richtige Reihenfolge über drizzle `migrate()`, drei Einträge, mit einem Besitzer-Dorf | vorher beide Abfragen `davor`, nachher beide `danach`; genau vier Funktionen anders |
| Spielregel nach dem Lauf | begonnenes Monument trotz Rangverlust weiter bezahlbar, erste Rate verlangt den Rang |
| Derselbe Lauf noch einmal, danach jede Migration einzeln wiederholt | nichts ändert sich |
| Rücknahme P2-B10, dann P2-B07, danach beide erneut | genau der Stand davor, dann genau der Stand danach |
| Rücknahme P2-B07 zuerst; falsche Reihenfolge; zu später Lauf; fremd geänderte Funktion | bricht ab, nichts geändert |
| Fehlerzustände nach dem Lauf: falscher Preis, altes Material, alter Preis, Schalter fehlt, Rang wieder bei jeder Rate oder beim Abschluss, Ratenfunktion fehlt | mindestens die Abfrage aus #266 meldet es |

Ab dem 18.01.2027, 17:00 UTC, setzt der Test in den Fällen mit Besitzer-Dorf einen späteren Stichtag ein, weil P2-B10 dann zu Recht abbricht.

**Beim Einreihen** hat sich nur der Kopfkommentar geändert. Das SQL ab `DO` ist gleich geblieben (SHA-256 `8bdeefff2dc1714af7fe293828d98640077687f8f28c845b0f425b1d8ca6ef8e`).

**Nicht geprüft:** die Liste „Projekte“ im laufenden Spiel.

## Prüfung am 30.12.2026

- Mit dem aktuellen `main` ohne Konflikt zusammengeführt. Die Prüfsummen beider Funktionen stimmen auch nach 0234 bis 0236.
- Vorlage: eine Anweisung, zwei Bedingungen, bricht bei jeder Abweichung ohne Änderung ab, zweiter Lauf ohne Wirkung. Rücknahme stellt beide Funktionen genau wieder her; bezahlte Raten bleiben.
