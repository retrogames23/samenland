# Zwillingsbau: Sperre zuerst

Stand 01.01.2027, umgesetzt in PR #293. **Nicht aktiv:** Der Schalter ist aus, die Migration ist nur eine Vorlage außerhalb des Journals. Merge, Migrationslauf, Stichtag, Veröffentlichung und Aktivierung brauchen je eine eigene Freigabe von Stephan.

**Gemeinsamer Stichtag mit der Nahrungskopplung** (Entscheidung Stephan, 01.01.2027): Der Zwillingsbau hat keinen eigenen Termin mehr. Er liest denselben Zeitpunkt wie Zuzug, Ersatzwirkungen, Handelsabgabe und Stiftung (`src/game/versorgung/kopplungsstart.ts`). Eine Zwischenphase, in der der alte Wachstumsbonus neben der Kopplung weiterläuft, ist damit ausgeschlossen: Der Server koppelt eine öffentliche Karte nur genau zu diesem Zeitpunkt.

## 1. Entscheidung von Stephan (31.12.2026)

1. **Sperre zuerst.** Vor der ersten Zahlung stehen ein geeigneter Bauplatz und seine verbindliche Reservierung fest. Eine Zahlung ohne gesicherten Platz ist ausgeschlossen.
2. **Kein Platz, keine Zahlung.** Ein späterer Versuch ist möglich.
3. **Keine Frist, keine Rückzahlung, keine Änderung der zentralen Kassenfunktion.** Das ersetzt die Entscheidung vom selben Tag, eine Hälfte ohne Platz vorzumerken und nach einer Frist zu erstatten.
4. Die Sperre gilt im Server und in der Datenbank, auch gegen direkte Schreibzugriffe und alte Clients.
5. Die Migration prüft vor jeder Änderung, ob es bezahlte Hälften gibt, und bricht dann vollständig ab.
6. **Die Wirkung beginnt mit der Fertigstellung.** Ein neuer Bau bringt beiden Dörfern +1 Wohlstand statt 5 % Wachstum, auch über 100 hinaus ([Regel](zwilling-wohlstand-pruefung.md)). Schon fertige Bauten behalten ihr Wachstum und bekommen keinen Punkt.
7. Unverändert: Ein stehendes Haus weicht nie.

**Datenbefund** (rein lesend, nur Summen, 31.12.2026): Es wurde noch nie eine Hälfte bezahlt. Es gab 286 Dörfer mit Besitzer und 157 Paare mit gegenseitiger Straße.

## 2. So läuft eine Zahlung

1. Der Spieler wählt den Bau. Das Fenster zeigt vorab, ob ein Platz da ist; verbindlich entscheidet der Server.
2. Der Server (`src/lib/zwilling.server.ts`) liest die ganze Karte und sucht den Platz (`src/game/zwillingsplatz.ts`).
3. Er schickt Platz, Prüfzeitpunkt und die Unterschrift der geprüften Umgebung an `twin_work_pay`.
4. Die Datenbank sperrt beide Dörfer und die Karte, rechnet die Unterschrift nach und legt **Platz und Zahlung in einer Transaktion** an.
5. Hat sich die Umgebung geändert, liest und sucht der Server neu, höchstens viermal. Danach endet der Versuch ohne Buchung.

Die zweite Hälfte nutzt denselben Platz. Eine Wiederholung bekommt die vorhandene Zahlung zurück.

**Geeignet** ist Bauland zwei Felder neben einem trockenen Stück der gemeinsamen Straße, auf dem höchstens Acker, Weide oder Garten liegt. Ausgeschlossen sind zusätzlich zu den bisherigen Regeln:

- gepflanzte Bäume und vergebene Plätze anderer Paare,
- jeder Verlauf, den eine Straße zwischen zwei bestehenden Dörfern je nehmen kann, auch wenn sie noch niemand gewählt hat,
- in Dörfern mit Nahrungskopplung Felder, die nur wegen der heutigen Zuzugsgrenze frei sind,
- Plätze, die einem Dorf auch nur eine künftige Wohnung nehmen oder verzögern.

## 3. Schutz des Platzes

Der gemeinsame Bau ist 1 × 1 Feld groß. „Der gesamte Bauplatz“ heißt deshalb: Kein anderes Gebäude darf dieses Feld berühren, auch kein 2 × 2-Bau mit einer seiner hinteren Kacheln.

| Gefahr | Schutz |
| --- | --- |
| Käufe, Umsetzungen, Bäume, Gemeindebauten | Datenbank-Trigger `twin_site_guard`, jede Rolle, alle vier Kacheln bei 2 × 2; dieselbe Regel in der Vorschau |
| Burg | derselbe Trigger, alle vier Kacheln |
| künftige Häuser | der Hausplatz zieht um (Platztausch), ohne dass eine Wohnung fehlt |
| Teich und alte Steingrube, die ihren Platz selbst suchen | sie lassen das Feld aus |
| Straßen | mögliche Verläufe werden bei der Wahl gemieden; eine Gründung, deren Straße über den Platz führen könnte, wird abgelehnt |
| Gründung über das Spiel, auch durch Admins | abgelehnt, wenn der Platz auf Kern oder Wahrzeichen läge oder irgendein Dorf eine Wohnung weniger oder später bekäme |
| Gründung ohne Zertifikat (Dienstrolle, SQL-Editor, Migration) | Trigger `twin_site_founding`: im Umkreis von 300 Feldern je Achse um einen vergebenen Platz abgelehnt |
| Änderung oder Löschen der Zeile | unveränderlich; sie geht nur mit einem der beiden Dörfer |

### Alle Gründungswege

| Weg | Im Spiel erreichbar? | Schutz |
| --- | --- | --- |
| Spieler im Spiel | ja | Server prüft (`checkFounding`), die Datenbank verlangt sein Zertifikat (0205) |
| **Admin im Spiel** | ja, nur für Admins | **derselbe Weg und dasselbe Zertifikat.** Admins dürfen nur auf jeder Karte gründen. |
| Client schreibt direkt in `seeds` | ja | ohne passendes Zertifikat abgelehnt |
| Dienstrolle, SQL-Editor, Migration | nein, kein Code benutzt ihn | neu: `twin_site_founding`. Ob eine Wohnung verloren ginge, kann nur der Server rechnen; deshalb ist ohne seine Prüfung das ganze Fenster gesperrt. |
| Datenbankfunktion, die Dörfer anlegt | gibt es nicht | ein Test durchsucht Quelltext und Datenbankfunktionen und schlägt bei einem neuen Weg an |
| Dorf nachträglich verschieben | nein | Lage und Karte sind für jede Rolle unveränderlich (0195) |

**Einzige Ausnahme:** Wer als Datenbank-Superuser die Trigger einer Sitzung abschaltet (`session_replication_role = replica`), umgeht jede Sperre, auch alle bestehenden. Kein Teil des Spiels und keine Spielrolle kann das; die Tests benutzen es, um Musterdörfer anzulegen.

**Berichtigt:** Die frühere Fassung sagte, eine Gründung durch einen Admin prüfe diese Regel nicht. Das war falsch. Offen war nur der Weg über Dienstrolle und SQL-Editor.

Die Prüfung des Servers sieht jetzt alle Plätze im Umkreis von 300 statt 150 Feldern an, weil der Platz bis zu 150 Felder von einem Dorf liegen kann, das selbst noch 150 Felder vom neuen entfernt ist.

**Eine Quelle für alle:** Browser, Steuer, Rang und Versorgung lesen die gespeicherte Zeile über dieselbe Funktion (`mitZwillingen`). Der frühere Fehler, dass Browser und Steuer nach einer Umsetzung verschiedene Plätze errechneten, kann damit nicht mehr auftreten. Kann der Server die Plätze nicht lesen, rechnet er nichts.

## 4. Übergang

| Phase | Verhalten |
| --- | --- |
| vor der Migration | alles wie heute |
| Migration | sperrt die Zahlungstabelle, wartet auf laufende Zahlungen, bricht bei einer einzigen bezahlten Hälfte ohne jede Änderung ab |
| **Migration bis Stichtag** | **niemand kann eine Hälfte bezahlen.** So entsteht keine Zahlung ohne Platz. |
| ab dem Stichtag | nur noch mit reserviertem Platz |

- **Alte Clients** schreiben direkt in die Tabelle. Die erste Hälfte wird abgelehnt, es wird nichts abgebucht. Die zweite Hälfte auf einem schon reservierten Platz geht durch, weil sie rechtmäßig ist.
- **Reihenfolge später:** Migration mit eingesetztem Stichtag, Prüfung mit `zustand.sql`, dann Veröffentlichung mit demselben `KOPPLUNGSSTART` und einem Tor in `client-protocol.ts`, beides vor dem Stichtag.
- **Kommt vorher eine Zahlung herein,** bricht die Migration ab. Dann ist es wieder eine Produktfrage.
- **Rücknahme:** nur, solange kein Platz vergeben ist.

Dateien: [`migration_vorlage.sql`](sql/zwillingsbau/migration_vorlage.sql), [`zustand.sql`](sql/zwillingsbau/zustand.sql), [`ruecknahme_vorlage.sql`](sql/zwillingsbau/ruecknahme_vorlage.sql). Die Vorlage enthält einen Platzhalter statt des Stichtags und bricht ab, wenn man sie so ausführt.

## 5. Was geprüft wurde

| Auftrag | Geprüft in |
| --- | --- |
| 1. Reservierung und Abbuchung zusammen | `zwilling.pg.test.ts`: Erfolg, zu wenig Geld, kein Platz; jeweils Zeilen und Kasse |
| 2. Konkurrenz | dasselbe Paar gleichzeitig mit gleichem und verschiedenem Bau; zwei Paare auf derselben Kachel; laufender Schreiber; Umgebung, die sich dauernd ändert |
| 3. gesamter Bauplatz | 25 Felder um den Platz für Einzelbauten, alle vier 2 × 2-Bauten, Umsetzungen, Bäume, Gemeindebauten und Burg |
| 4. spätere Änderungen | dieselben Wege als Spieler und als Server, UPDATE, veraltete Momentaufnahme; Gründung vor und nach der Vergabe |
| 5. dieselbe Welt | Steuer-, Rang- und Browserwelt aus denselben Zeilen: Platz, Wachstum, Wohnungen, Haushalte, Bewohner gleich. |
| 6. keine Haushaltsverluste | `zwillingsbau.test.ts` und die Messung unten |
| 7. keine Zahlung ohne Platz, keine doppelte | elf Wiederholungen, davon zehn gleichzeitig; alle Rollen direkt |
| 8. Stichtag und alte Clients | Zahlung vor dem Stichtag, direkter Zugriff, erste und zweite Hälfte |
| Migration | Platzhalter, bezahlte Hälfte mit und ohne Partner, laufende Zahlung, zweiter Lauf, fremder Stand, Rücknahme, Rechte |
| Gründungswege | Admin mit und ohne Zertifikat, Dienstrolle und Eigentümer der Tabelle im ganzen Fenster, Gründung und Zahlung gleichzeitig |
| Versorgung | `zwilling-versorgung.pg.test.ts`, siehe unten |
| Lesen in Seiten | 2.053 Plätze, davon 1.024 in einer Spalte; genau eine volle Seite; ein Dorf verschwindet zwischen zwei Seiten |
| Wirkung | +1 Wohlstand für beide Dörfer ab der Fertigstellung, kein Wachstum; eine Hälfte allein oder ohne Platz bringt nichts; am Stichtag fertige Bauten behalten ihr Wachstum und bekommen keinen Punkt |

**Messung** (Node, `npx tsx scripts/platztausch/messung.ts`), verglichen mit derselben Welt und derselben Wirkung, in der der Platz weit draußen liegt:

| | Fälle | Abweichungen bei Wohnungen oder bewohnten Haushalten |
| --- | --- | --- |
| [Zwillingsbauten](validierung/platztausch-zwilling.csv), 14 Zeitpunkte über 100 Tage, beide Dörfer | 180, davon 72 mit verlegtem Platz | **0** |
| [Gründungen](validierung/platztausch-gruendung.csv) bis 12 Felder je Achse um den Platz, 8 Zeitpunkte über 90 Tage, alle drei Dörfer | 201, davon 20 abgelehnt und 181 gerechnet | **0** |

Die Gründungen sind eine Stichprobe: jeder neunte zulässige Ort. Die Käufe, Dorfvergleiche und Versorgungsläufe des Platztauschs sind neu gerechnet und unverändert.

### Versorgungstage mit Zwillingsbau

**Datenbanktest** (`src/lib/zwilling-versorgung.pg.test.ts`): Zwei gekoppelte Dörfer, 400 und 90 Tage alt. Beide Hälften werden wirklich bezahlt, danach bucht der echte Hintergrundlauf Versorgungs- und Steuertage in PostgreSQL. Verglichen wird mit derselben Welt ohne Bau und mit derselben Welt, in der der Bau weit draußen steht (gleiche Wirkung, kein Feld weg).

| Abschnitt | Ergebnis |
| --- | --- |
| Platz vergeben, eine Hälfte bezahlt | gebuchte Tage gleich denen ohne Bau |
| Bau fertig | Haushalte, Esser und Steuer gleich denen mit Bau weit draußen, kein Mangel. Haushalte und Bewohner an jedem Tag gleich denen **ohne** Bau, Steuer nie niedriger und in der Summe höher |

**Messung** ([Werte](validierung/platztausch-zwilling-versorgung.csv)): 18 Dorfpaare in drei Lagen, mit Gründung im Januar und im September, je 60 gerechnete Tage nach der Zahlung, also 36 Dorfläufe.

- **Der Bauplatz kostet keinen Haushalt:** an keinem Tag weniger als mit dem Bau weit draußen, nirgends Mangel.
- In 16 Dorfläufen nimmt der Bau ein Feld weg.

**Zufällige Dörfer:** Aus der Kennung eines Dorfs würfelt das Spiel Straßen und Felder. Eine einmalige Stichprobe (Skript nicht abgelegt) verglich deshalb 2.032 Paare mit zufälligen Kennungen, 90 Tage alt, in einer Lage, an 36.576 Dorftagen, ohne Versorgungsrechnung: **nie ein Unterschied bei den Wohnungen.** Bei den Feldern kann neben dem Bau eines dazukommen oder zu einem Zaun werden; der Unterschied lag zwischen einem Feld mehr und zwei weniger. Aufgefallen ist das, weil der erste CI-Lauf mit zufälligen Kennungen an der zu engen Feldgrenze des Tests scheiterte. Der Test benutzt jetzt feste Kennungen.

**Gegen dasselbe Dorf ohne den Bau:** In denselben 36 Dorfläufen haben beide Dörfer an jedem der 60 Tage gleich viele Haushalte, bei 68 bis 526 Mark mehr Steuer, im Mittel 250 ([Werte](validierung/zwilling-wohlstand-null-grenze.csv)). Mit dem früheren Wachstumsbonus waren es 6 Rückstandstage in 5 Läufen (Abschnitt 6).

**Beim Prüfen gefunden und behoben:**

**Endlosschleife beim Lesen.** `zwillingsplaetzeDerKarte` blätterte nur nach der x-Koordinate. Lag eine volle Seite (1.000 Plätze) in einer Spalte, las der Server sie endlos neu. Der Browser blätterte nach Zeilennummern und hätte einen Platz übersehen können, wenn währenddessen ein Dorf verschwand. Beide benutzen jetzt denselben Cursor über (x, y), der je Karte eindeutig ist. Kommt eine Seite nicht voran, bricht das Lesen mit einem Fehler ab.

**Gründung neben einem Platz.** Ein neues Dorf direkt neben einem reservierten Platz bekam an seinem zweiten Tag eine Wohnung weniger (6 statt 7). Der umgezogene Hausplatz bekam seinen Weg erst später. Solche Gründungen werden jetzt abgelehnt, und dieselbe Prüfung gilt bei der Wahl des Platzes. Ein eigener Test hält den Fall fest.

Zwei Zwischenspeicher (Steuer je Umgebung, Gesellen-Walz) unterschieden Welten mit und ohne Platz nicht. Beide kennen ihn jetzt; für die Steuer hält ein Test es fest.

Der erste CI-Lauf zeigte zudem: Der Browser hätte die neue Tabelle auch ohne Stichtag abonniert, also bevor es sie gibt, und hätte bei jeder Vergabe die ganze Karte neu gelesen. Er abonniert sie jetzt erst mit einem Stichtag und liest nur die Zahlungen des Paars (`game-refresh.test.tsx`).

Welche CI-Läufe auf dem geprüften Kopf tatsächlich liefen und mit welchem Ergebnis, steht in der Beschreibung von PR #293; hier würde jede Eintragung den Kopf wieder ändern.

## 6. Die Tagesgrenze null und der Wachstumsbonus

### Entscheidung von Stephan (31.12.2026)

**Die Null-Grenze ist eine verbindliche Tagesgrenze.** Ein Kauf darf an keinem einzelnen Spieltag dazu führen, dass das Dorf weniger Haushalte hat als dasselbe Dorf ohne diesen Kauf. Das gilt auch für Rückstände durch den Wachstumsbonus des Zwillingsbaus.

- **Spätere Aufholung erfüllt sie nicht,** auch nicht am nächsten Tag und auch nicht, wenn die Summe der Haushaltstage positiv ist.
- Verglichen wird mit dem Dorf **ohne den Kauf**, nicht mit einem Dorf, das denselben Bonus hat.

### Stand mit dem früheren Wachstumsbonus

| Dorf | Grenze null gegen „ohne Bau“ |
| --- | --- |
| ohne Nahrungskopplung | in allen gemessenen Fällen eingehalten: 36 Dorfläufe über je 150 Tage (einmalige Messung, Skript nicht abgelegt); ein Test prüft 3 Dorfpaare an jedem von 121 Tagen |
| **mit Nahrungskopplung** | **nicht eingehalten**, 6 Tage in 5 von 36 Läufen |

**Gelöst durch die Entscheidung vom 31.12.2026:** Neue Bauten bringen kein Wachstum mehr, sondern Wohlstand. Ergebnis mit dem echten Code: Abschnitt 5 und [zwilling-wohlstand-pruefung.md](zwilling-wohlstand-pruefung.md). Ein Stichtag braucht weiterhin eine eigene Freigabe. Der Rest dieses Abschnitts hält den Weg dorthin fest.

### Ursache

Der Bau hat genau eine Wirkung: 5 % mehr Wachstumsstunden (`WORK_BONUS`). Über den Zuzug entscheidet danach E1: Eine Familie kommt nur, wenn der heutige Vorrat und die heutigen Felder zwei Jahre reichen, 20 % Reserve eingerechnet (`versorgt` in `zuzug.ts`). An jedem Rückstandstag wurden Vorrat und Dorfstand der beiden Welten einzeln ausgetauscht:

| Lauf (Gründung 20.09.2027) | Dorftag | mit / ohne Bau | Vorrat mit / ohne Bau | Was den Unterschied macht |
| --- | --- | --- | --- | --- |
| Getreidelage, Abstand 26, Partner | 107 | 134 / 135 | 37.400,95 / 37.403,95 | Vorrat |
| Getreidelage, Abstand 26, Gründer | 118 | 156 / 157 | 37.224,99 / 37.253,44 | Vorrat |
| Getreidelage, Abstand 40, Partner | 239 | 239 / 240 | 4.165,39 / 4.171,39 | Vorrat |
| Küste, Abstand 26, Partner | 99, 113 | 149 / 150, 151 / 152 | 43.204,24 / 43.224,29, 38.249,24 / 38.265,89 | Vorrat |
| Werkstattlage, Abstand 40, Partner | 234 | 208 / 211 | gleich | Suchverfahren |

1. **Vorrat.** Der Bonus bringt Familien früher. Sie essen früher mit, der Vorrat ist etwas kleiner. Stößt das Dorf später an die Nahrungsgrenze, geht die Vorschau für die nächste Familie einen Tag später auf. In den drei nachgerechneten Fällen fehlt der Vorschau nur ein kleiner Teil der Reserve; ohne sie ginge die Rechnung auf.
2. **Suchverfahren.** Reicht die Nahrung nicht für die höchste erlaubte Zahl, sucht `zuzugstag` die größte mögliche durch Halbieren. Das setzt voraus, dass weniger Haushalte immer leichter zu ernähren sind. Das stimmt nicht ganz, weil jede Familie auch Arbeitskräfte bringt. Mit Bau war die höchste Zahl 212 und ging nicht auf; das Halbieren endete bei 208, obwohl 211 aufgegangen wäre. Ohne Bau war 211 die höchste Zahl und wurde direkt geprüft.

### Warum es keine Lösung ohne Regeländerung gibt

- Kommt auch nur eine Familie durch den Bonus früher, isst sie früher. Danach ist der Vorrat kleiner als im Vergleichsdorf.
- E1 entscheidet nach diesem Vorrat und lässt das Dorf so weit wachsen, bis die Rechnung gerade noch aufgeht. An dieser Schwelle kann jeder noch so kleine Unterschied eine Familie kosten.
- Ausgleichen ließe er sich nur mit Nahrung aus dem Nichts. Das verbietet E1, Kriterium 5.
- Vorhersagen, wann er schadet, geht nicht: Spätere Käufe und Straßen verschieben die Schwelle.

Von den drei Forderungen „der Bonus bringt früher Familien“, „E1 gilt ohne Ausnahme“ und „nie ein Haushalt weniger“ sind also nur zwei zugleich zu erfüllen. Ein besseres Suchverfahren allein behebt nur einen der fünf Fälle und würde die Zuzugsregel aller Dörfer ändern.

### Alternativen zum Wachstumsbonus (nicht umgesetzt)

Als Prototyp gerechnet in denselben 36 Läufen über 60 Tage ([Werte](validierung/zwilling-null-grenze.csv)), Werkzeug [`null-grenze.ts`](../scripts/platztausch/null-grenze.ts):

| | heute | A: Bonus ohne früheren Zuzug | B: Vergleichsdorf als Untergrenze |
| --- | --- | --- | --- |
| Rückstandstage | 6 | **0** | **0** |
| zusätzliche Haushaltstage je Dorf | 0 bis 64 | 0 | 0 bis 64 |
| zusätzliche Steuer je Dorf in 60 Tagen (Mark) | −1 bis 235, im Mittel 91 | **0** | 0 bis 235, im Mittel 92 |
| Mangeltage | 0 | 0 | 0 |

- **A: Zuzug und Versorgung rechnen, als gäbe es den Bau nicht.** Die Grenze gilt für diese Rechnung von selbst, weil sie dieselbe ist. Der Bau kostet 300 Mark und bringt dann aber nichts Messbares mehr. Das widerspricht dem Grundsatz „Jede Ausgabe braucht einen Gegenwert“ und nimmt dem Bonus seinen Zweck.
- **B: Das Dorf ohne Bau wird mitgerechnet; liegt das echte Dorf darunter, ziehen die fehlenden Familien am selben Tag zu.** Der Bonus bleibt vollständig. Die Untergrenze griff an 6 Tagen. Preis dafür:
  - **Ausnahme von E1:** Diese Familien kommen, obwohl die eigene Vorschau des Dorfs nicht ganz aufgeht. Damit die Grenze immer hält, müsste sie auch an einem Mangeltag gelten; das hat Stephan am 25.12.2026 ausgeschlossen. In der Messung kam so ein Tag nicht vor.
  - **Technik:** Das Vergleichsdorf braucht einen eigenen gespeicherten Vorrat und Haushaltsstand (Datenbankänderung, als Vorlage) und etwa die doppelte Rechenzeit für Dörfer mit fertigem Bau. Bei mehreren Zwillingsbauten braucht es ein Vergleichsdorf je Bau.
- **C: Der Bau bekommt statt Wachstum eine andere Wirkung,** die weder Haushalte noch Nahrung berührt. Dann gibt es keinen Rückstand durch den Bonus und keine Ausnahme von E1. Welche Wirkung und wie stark, wäre eine neue Produktentscheidung; gemessen ist nichts.

**Entscheidung von Stephan (31.12.2026):** A und B scheiden aus. Keine Ausnahme von E1, kein Bau ohne messbaren Gegenwert. C wird untersucht; umgesetzt wird erst nach seiner Entscheidung.

### Alternative C: andere Wirkung statt Wachstum (Vorschläge vor der Entscheidung)

**Trägt C überhaupt?** Ja, in allen gemessenen Fällen. In einer Wegwerfkopie wurde nur der Wachstumsbonus auf null gesetzt ([Werte](validierung/zwilling-wirkungen.csv), [Patch](validierung/zwilling-wirkungen.patch)):

- **Mit Nahrungskopplung,** 36 Dorfläufe über 60 Tage: Haushalte und alle Vorräte an jedem Tag gleich denen ohne Bau.
- **Ohne Kopplung,** 36 Dorfläufe über 150 Tage: Wohnungen und Haushalte an jedem Tag gleich.
- Der Bau steht dabei wirklich und nimmt Felder weg. Es macht nichts aus, weil Bauern fehlen, nicht Felder: In vier nachgerechneten Paaren waren von 309 bis 1.090 Feldern je Dorf 237 bis 950 entbehrlich. Ein Beweis für jedes denkbare Dorf ist das nicht; bei einem Dorf, das jedes Feld bestellt, könnte ein Feld zählen.

**Nutzen je Tag in Mark.** Modell mit Gründung am 26.12.2026, drei Lagen, Spielweisen „Regelmäßig“ und „Gelegenheit“, Geldpaket aktiv, ohne Nahrungskopplung. Jedes Dorf zahlt 300 Mark, jedes bekommt die Wirkung.

| Zeitraum (Tage) | Tagessteuer | C1: +1 Wohlstand | C2: +1 Holz, +0,5 Stein am Tag | C3: +5 Mark je Marktverkauf |
| --- | --- | --- | --- | --- |
| 20–60, Weiler | 252–342 | 0,8–2,3 | nicht gerechnet | täglich 5, jeden vierten Tag 1,25 |
| 60–100, Dorf | 492–646 | 1,8–4,8 | 0–4,6 | ebenso |
| 100–200, Kleinstadt | 1.233–1.576 | 5,3–12,8 | 0–4,9 | ebenso |
| 200–400, Klein- bis Handelsstadt | 2.698–3.170 | 15–31 | 0,8–5,9 | ebenso |
| 400–650, Handels- bis Hansestadt | 4.703–5.472 | 21–38 | 1,8–6,3 | ebenso |
| **300 Mark zurück, Bau an Tag 60** | | **50–64 Tage** | 64–191 Tage | 60 Tage oder 240 Tage |

| | C1 Wohlstand | C2 Baustoffe | C3 Markt |
| --- | --- | --- | --- |
| Vorhandene Mechanik | Wohlstandspunkte wie bei Spital, Waage und Windmühlenreihe | Tagesmenge wie Spital 3 | Lohn des Marktverkaufs |
| Haushalte, Zuzug, Nahrung | unberührt: 36 Läufe mit und ohne Punkt haben gleiche Haushalte und Vorräte | rechnet nicht mit Haushalten oder Nahrung | ebenso |
| Dorfgröße | wächst mit dem Dorf | gleich groß, spät fast nur Ankauf | gleich groß, spät belanglos |
| Schwäche | jenseits von 100 Punkten wirkungslos; sehr günstig neben anderen Käufen mit +1 (250 bis 2.400 Mark) | im Hügelland bis Tag 200 kaum Nutzen, weil das Lager reicht | wer selten spielt, hat wenig davon |
| Datenbank | keine zusätzliche Änderung, die Steuer rechnet der Server in TypeScript | `resource_rate` und Spiegel | `market_guard` |
| Aufwand und Tests | klein: Wohlstandsrechnung, Texte, Tagestest | mittel: dazu Abgleich Code und Datenbank, gebuchte Tage | mittel: dazu Zeitgrenzen, Ortstag, alte Clients |

- **C1 bei jungen gekoppelten Dörfern** (36 Läufe): in 60 Tagen 76 bis 539 Mark mehr je Dorf, im Mittel 256. Der heutige Wachstumsbonus bringt dort im Mittel 91.
- **Verworfen:** Krankheit ×0,9 bringt 0,2 bis 1,8 Mark am Tag, 5 % Kontorrabatt höchstens 1,4, Schutz vor Räubern höchstens 1,9 und nur bis zur Bürgerwache. Mehr Lager bringt nur etwas, wenn es voll ist. Schnelleres Bauen und weniger Brände ändern Häuser oder Versorgungsbauten und damit Haushalte.

**Empfehlung: C1, +1 Wohlstand je fertigem Zwillingsbau für beide Dörfer.** Echter Gegenwert in jedem Entwicklungsstand, auch für seltene Spieler, kleinste Änderung.

**Mitzuentscheiden:**

1. Gilt das für alle drei Bauten (Torhaus 200, Glockenturm 250, Markthaus 300 Mark)? Heute haben alle dieselbe Wirkung.
2. Ein Dorf mit mehreren Zwillingsorten: je Bau ein Punkt, höchstens bis 100? Bei 100 Punkten hätte ein weiterer Bau keinen Nutzen und dürfte nicht verkauft werden.
3. Bauten, die am Stichtag schon stehen, behalten nach Beschluss ihren Wachstumsbonus. Sie bekämen den Punkt nicht zusätzlich.

**Entschieden (Stephan, 31.12.2026):** C1 für alle drei Bauten, je Bau ein Punkt, auch über 100 hinaus, nur für neue Bauten. Regel und Umsetzung: [zwilling-wohlstand-pruefung.md](zwilling-wohlstand-pruefung.md).

### Derselbe Rückstand bei anderen gekauften Wachstumsboni

**Ja, er tritt bei allen gemessenen bezahlten Boni auf,** auch bei Erntefest und Stiftung, aus derselben Ursache: [wachstumsboni-tagesgrenze.md](wachstumsboni-tagesgrenze.md).

## 7. Offen und Grenzen

1. **Nichts davon lief in der Produktion.** Alle Datenbankprüfungen laufen auf einem Wegwerf-PostgreSQL mit vollem Schema.
2. **Modelldörfer:** Echte Dörfer sind nicht geprüft, dafür braucht es eine eigene Lesefreigabe.
3. **Gründungen** nahe einem Platz werden manchmal abgelehnt. Das Spiel sagt es und bittet, ein paar Felder weiter zu gehen. Ohne Zertifikat (SQL-Editor, Dienstrolle) ist jede Gründung im Umkreis von 300 Feldern gesperrt, auch eine unschädliche.
4. **Zahlt der Partner nie,** bleibt der Platz vergeben und die eigene Hälfte ohne Wirkung. Eine Rückzahlung ist ausgeschlossen.
5. **Wird ein Partnerdorf gelöscht,** verschwindet der Platz; die Hälfte des anderen bleibt wie heute ohne Rückzahlung.
6. **Dorfstraßen** (nicht Handelsstraßen) können an dem Feld unterbrochen sein wie bei jedem Kaufbau.
7. **Bedienung und Bild** im Browser sind nicht geprüft: Fenster, Meldungen und Aussehen des verlegten Baus.
8. **Uhrenabweichung:** Geht die Uhr des Servers vor, können Käufe nahe einem eben vergebenen Platz für diese Spanne (höchstens 30 Sekunden) scheitern. Gebucht wird dann nichts.
9. **Tagesgrenze null im gekoppelten Dorf:** für neue Zwillingsbauten in den 36 Läufen eingehalten. Offen bleibt sie für andere bezahlte Wachstumsboni ([Befund](wachstumsboni-tagesgrenze.md)).
10. **Versorgung:** Gerechnet sind Modelldörfer, 60 Tage nach der Zahlung. Längere Zeiträume und andere Abstände sind nicht geprüft.
11. **Typen:** `src/integrations/supabase/types.ts` kennt die neue Tabelle erst nach dem Migrationslauf.
