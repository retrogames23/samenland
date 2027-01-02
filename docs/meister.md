# P2-B10: Meister (Zunftrang 3)

**Beschluss Stephan, 30.12.2026.** **Stichtag 19.01.2027, 00:00 UTC. Gemergt (PR #291, `aa3bec59`) und als Migration 0242 eingespielt am 01.01.2027, 21:13 UTC. Veröffentlicht am selben Tag (`134b68f6`). Aktiv ab dem Stichtag, nicht abgenommen.** Die Datei nie ändern, nie erneut einspielen. Messung: [meister-wohlstand.md](meister-wohlstand.md).

## Regel

1. Jeder Meister bringt +1 Wohlstand, in allen vier Satzungen.
2. Das gilt ab einem gemeinsamen Stichtag auch für schon gekaufte Meister.
3. Der Meister kann den Wohlstand von 100 auf 101 heben. Alle anderen Wirkungen enden zusammen weiter bei 100. **Ergänzt am 31.12.2026:** Nur neue, fertige Zwillingsbauten kommen ebenfalls darüber hinaus dazu, je ein Punkt ([Regel](zwilling-wohlstand-pruefung.md)).
4. Er kostet 2.400 statt 800 Mark.
5. Das Material bleibt bei 20 Holz und 13 Stein.
6. Die Texte versprechen beim Meister keine höhere Mitgift mehr.

## Umsetzung

| Ort | Was |
| --- | --- |
| `src/game/meister.ts` | Stichtag `MEISTER_SINCE`, Punkt, Obergrenzen, Preis |
| `src/game/prosperity.ts` `prosperityAt` | erst alles Übrige, begrenzt auf 100; danach der Punkt des Meisters. Die Anteile der Fachleute und Wohlhabenden rechnen auch über 100 weiter |
| `src/game/geldpaket.ts` `kaufWohlstand` | Bei den Gelehrten hat der Meister ab 09.01. schon einen Punkt aus dem Geldpaket. Ab dem Stichtag ersetzt ihn der neue. Nie zwei |
| `src/game/economy.ts` `rankPrice` | 800 davor, 2.400 ab dem Stichtag. `RANK_PRICE` bleibt bei 800 und ist die Grundlage des Materials |
| `drizzle/migrations/0242_p2_b10_meister.sql` | Preis und Material in der Datenbank |
| `docs/sql/p2-b10/` | Rücknahme und lesende Zustandsprüfung |
| `src/lib/client-protocol.ts` | Am Stichtag laden alte Tabs neu, sonst zeigten sie 800 und zahlten 2.400 Mark (Tor 8) |
| Texte, acht Sprachen | siehe unten |

**Kein Datensatz ändert sich.** Der Wohlstand wird jedes Mal aus der Liste der Käufe gerechnet. Ein alter Meister zählt deshalb ab dem Stichtag von selbst mit. Die Datenbank erlaubt ihn je Dorf einmal, die Rechnung zählt ihn einmal.

**Vergangene Steuertage bleiben.** Jeder Steuertag rechnet mit seinem eigenen Zeitpunkt. Gebuchte Tage sind unveränderlich, und auch später nachgeholte Tage vor dem Stichtag rechnen nach der alten Regel.

**Nicht berührt:** Haushalte, Zuzug, Nahrung, Krankheit, Rang, Mitgift, Hochzeiten und die übrigen Wohlstandspunkte.

## Texte

- Der Meister der Händler, Handwerker und Bauern nennt keine Mitgift mehr. Das gilt schon mit der Veröffentlichung, unabhängig vom Stichtag. Beim Handwerk war sie die einzige Angabe; dort steht jetzt, dass das Meisterstück zu den höheren Ehrenämtern führt. Das zweite und dritte Ehrenamt verlangen den Meister.
- Die Anleitung nennt bei der Mitgift den Gesellen statt allgemein den Zunftrang.
- Erst ab dem Stichtag erscheinen „+1 Wohlstand“ in der Zunftlade, eine Wirkungszeile über dem Kaufknopf und ein eigener Absatz in der Anleitung.
- „+10 Nahrung“ und „+20 Gesundheit“ sind Balkenpunkte und bleiben. Sie gehören zur offenen Frage der Dorfwerte.
- Ein Review durch Muttersprachler gab es nicht; er war keine Voraussetzung.

**Mitgift, genau:** Im Code hebt der Meister weiter den Wert hinter der Mitgift. In allen 58 gemessenen Fällen stand dieser Wert schon vor dem Kauf auf seinem Höchststand. Die Formel ist unverändert, weil sie auch die gebuchten Hochzeiten trägt.

## Migration

**Ja, eine.** Preis und Material prüft die Datenbank. Ohne Migration kostet der Meister dort weiter 800 Mark.

- [0242](../drizzle/migrations/0242_p2_b10_meister.sql) ändert zwei Funktionen (`purchase_guard`, `purchase_material`) und legt `meister_since` an. Sie schreibt keine Zeile und ändert kein bestehendes Recht. `meister_since` darf nur der Server aufrufen.
- Ein zweiter Lauf mit demselben Datum tut nichts, mit einem anderen bricht er ab.
- Mit Besitzer-Dörfern muss der Lauf mindestens sechs Stunden vor dem Stichtag liegen. Die Rücknahme geht nur davor.

**Reihenfolge, Beschluss Stephan vom 01.01.2027:** P2-B07 ([PR #266](https://github.com/retrogames23/samenland/pull/266)) → P2-B10 → öffentliche Nahrungskopplung. Das ersetzt die Reihenfolge vom 30.12.2026, nach der der Nahrungslauf zuerst kam. Freigegeben sind Einplanung und Einreihen, nicht Merge oder Migrationslauf.

- 0241 aus #266 kennt `purchase_guard` nur im heutigen Stand und bräche nach P2-B10 ab. 0242 läuft mit und ohne 0241; beides ist getestet.
- Im Journal: 0241 für #266, **0242 für P2-B10**. Die Begleitmigration 0243 hat Lovable beim Lauf selbst angelegt.

## Stichtag

**Dienstag, 19.01.2027, 00:00 UTC (01:00 Uhr in Berlin), für alle Karten. Bestätigt von Stephan am 30.12.2026.** Damit ist nur das Datum entschieden, nicht Merge, Migration, Veröffentlichung oder Aktivierung.

- Er liegt zehn Tage nach dem Geldpaket. So lassen sich die Wirkungen getrennt messen.
- Das Datum steht an zwei Stellen: `MEISTER_SINCE` und Migration 0242. Ein Test vergleicht sie.
- Alte Tabs: Tor 8 (Tor 7 haben seit 31.12.2026 die Dorffragen). FT2-5 bekommt deshalb Tor 9, sobald es ein Datum hat.

Ablauf, jeder Schritt mit eigener Freigabe:

1. Merge von PR #266. **Erledigt 01.01.2027.**
2. Direkt danach Merge von PR #291. Dazwischen keinen Lovable-Lauf starten. **Erledigt 01.01.2027.**
3. Beide `zustand.sql` lesen, 0241 und 0242 in einem Lauf einspielen, beide erneut lesen. **Erledigt 01.01.2027, 21:13 UTC**, danach beide `danach` ([Protokoll](lovable-datenbankmigrationen.md), Abschnitt 5).
4. Code vor dem Stichtag veröffentlichen. **Erledigt 01.01.2027, 21:22 UTC**, `134b68f6`.

**Beides muss vor dem Stichtag stehen.** Läuft nur die Migration, kostet der Meister ab dem Stichtag 2.400 Mark, ohne den Punkt zu bringen. Ist nur der Code veröffentlicht, zeigt das Spiel 2.400 Mark und den Punkt, bucht aber 800. Mit dem Datum im Code wirkt jede Veröffentlichung dieses Stands am 19.01. von selbst. Verschiebt sich die Migration, muss das Datum vorher an beiden Stellen geändert und der Code neu veröffentlicht werden.

### Der gemeinsame Lauf mit #266

Geprüft am 01.01.2027 mit `main`, #266 und diesem PR zusammen, in einer Transaktion und mit Wiederholung (PostgreSQL 16).

| | Was gilt |
| --- | --- |
| **Vorher** | `docs/sql/p2-b07/zustand.sql` (#266, ab Stand `2e54136f`) zeigt zweimal `davor`, `docs/sql/p2-b10/zustand.sql` zeigt `davor`, `p2_b07 = false` |
| **Nachher** | `docs/sql/p2-b07/zustand.sql` zeigt zweimal `danach`, bei `purchase_guard` mit `p2_b10 = true`. `docs/sql/p2-b10/zustand.sql` zeigt `danach`, `p2_b07 = true` und den Stichtag 19.01.2027. Zeigt eine der beiden etwas anderes: stoppen |
| **Wert `katalog`** | Er ändert sich im gemeinsamen Lauf zu Recht, weil er auch `monument_deposit_price` umfasst und #266 diese Funktion ändert. Gleich bleiben muss er nur, wenn P2-B10 allein läuft |
| **Rücknahme** | nur rückwärts: erst P2-B10, dann #266. Die von P2-B10 geht nur vor dem 19.01.2027; danach gibt es auch für #266 keine fertige |
| **Zu spät** | Liegt der Lauf weniger als sechs Stunden vor dem Stichtag, bricht P2-B10 ab und nimmt #266 mit zurück. Beide Einträge ständen dann weiter im Journal und blockierten jeden Lovable-Lauf, bis das Datum neu gesetzt ist |

**Automatisiert seit 01.01.2027:** `p2-b07-p2-b10.pg.test.ts` führt 0241, 0242 und eine nachgestellte Begleitmigration gemeinsam über drizzle `migrate()` aus, in der CI auf PostgreSQL 16 und 17: richtige und falsche Reihenfolge, Wiederholung, Rücknahme, zu später Lauf, Fehlerzustände. Die Zustandsabfragen meldeten in der Produktion am 01.01.2027, 20:37 UTC, beide `davor` ([Beleg](p2-b07-rangpruefung.md)).

**Beim Einreihen** hat sich nur der Kopfkommentar geändert. Das SQL ab `DO` ist gleich geblieben (SHA-256 `dd82d039df2efc82aca2cd587d531380342449aacb731ca49e53fe962ecebcce`).

**Bekannt, nicht geändert:** Den Preis setzt die Datenbank. Wer in den Sekunden vor Mitternacht UTC bei angezeigten 800 Mark klickt, kann schon 2.400 zahlen.

## Messgrundlage

| Art | Aussage |
| --- | --- |
| Gemessen im Modell | 19 bis 37 Mark mehr Steuer am Tag; 2.400 Mark zurück nach 80 bis 132 Tagen bei regelmäßigem, 83 bis 116 bei gelegentlichem Spiel (nur Kornland); Dom höchstens zwei Tage später; nie weniger Steuer an 4.183 Tagen |
| Gemessen im Modell | von 100 auf 101: im Mittel 45 bis 61 Mark am Tag je Standort, nie unter 23 |
| Gemessen mit dem fertigen Code | Mehrsteuer im Kornland und unveränderte Läufe ohne die Regel, siehe unten |
| Berechnet aus den Regeln | Kein Haushalt zahlt durch den Punkt weniger. 100 Wohlstand gibt es erst ab rund 4.300 Einwohnern |
| Angenommen | Spielweise, Kaufreihenfolge, zwei Handelswege; der Gelegenheitsspieler baut den Stadtturm |
| Nicht vorhanden | Daten echter Dörfer. Kein öffentliches Dorf war bei der letzten Prüfung Handelsstadt |

**Einschränkung:** Eine Stiftung kostet sieben Tagessteuern. Wer Spital und Waage ohne Pause stiftet, zahlt die Mehrsteuer über höhere Stiftungspreise wieder aus. In 11 von 16 Läufen blieb bis zum Ende kein Geld für anderes übrig.

### Nachmessung mit dem fertigen Code

Vier Dörfer im Kornland, regelmäßiges Spiel, 420 Tage.

- **Vor dem Stichtag ändert sich nichts.** Alle vier Läufe stimmen Tag für Tag mit `main` überein.
- **Mit Stichtag an Tag 300 und einem Meister, der an Tag 250 gekauft wurde,** steigt die Steuer von Tag 300 bis 417 im Mittel so:

| Satzung | Mehrsteuer je Tag | kleinster / größter Tag |
| --- | --- | --- |
| Bauernmark | 19 Mark | 0 / 50 |
| Handel | 22 Mark | 6 / 44 |
| Handwerk | 21 Mark | 5 / 45 |
| Gelehrte | 0 Mark | hatten den Punkt schon aus dem Geldpaket |

- Vor dem Stichtag war der Unterschied an jedem gemessenen Tag null. Einwohner und Haushalte waren immer gleich.
- Die Werte liegen im Rahmen der ersten Messung (19 bis 22 Mark im Kornland für diese drei Satzungen).
- **Grenze des Modells:** Der Standardspieler spart nicht auf den Meister, sondern steckt jede freie Mark sofort in Stiftungen und Monumente. Bei 2.400 Mark kaufte er ihn deshalb erst an Tag 411 oder bis Tag 420 gar nicht. Wer ihn will, muss an einem Tag auf anderes verzichten; eine Tageseinnahme reicht.

## Tests

- `src/game/meister.test.ts`: Kauf bei 98,5, 99, 99,5, 100 und rechnerisch darüber, vier Satzungen, Kaufreihenfolge, keine Doppelzählung, übrige Punkte unverändert, Steuertage vor und nach dem Stichtag, Preis, Material, Texte in acht Sprachen.
- `src/lib/p2-b10.pg.test.ts`: Migration 0242 gegen das vollständige Schema, mit und ohne P2-B07, Preis und Material wie im Code, zweiter Kauf abgelehnt, zweiter Lauf, Schranke, Rücknahme.
- `src/lib/client-protocol.test.ts` R7: Tor der alten Tabs.

Der Datenbanktest liest den Stand vor der Migration. Wird sie eingereiht, muss er das Schema bis zur Nummer davor aufbauen.
