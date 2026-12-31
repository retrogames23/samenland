# Zwillingsbau: Sperre zuerst

Stand 31.12.2026, umgesetzt in PR #293. **Nicht aktiv:** Der Schalter ist aus (`PLATZTAUSCH_SINCE = null`), die Migration ist nur eine Vorlage außerhalb des Journals. Merge, Migrationslauf, Stichtag, Veröffentlichung und Aktivierung brauchen je eine eigene Freigabe von Stephan.

## 1. Entscheidung von Stephan (31.12.2026)

1. **Sperre zuerst.** Vor der ersten Zahlung stehen ein geeigneter Bauplatz und seine verbindliche Reservierung fest. Eine Zahlung ohne gesicherten Platz ist ausgeschlossen.
2. **Kein Platz, keine Zahlung.** Ein späterer Versuch ist möglich.
3. **Keine Frist, keine Rückzahlung, keine Änderung der zentralen Kassenfunktion.** Das ersetzt die Entscheidung vom selben Tag, eine Hälfte ohne Platz vorzumerken und nach einer Frist zu erstatten.
4. Die Sperre gilt im Server und in der Datenbank, auch gegen direkte Schreibzugriffe und alte Clients.
5. Die Migration prüft vor jeder Änderung, ob es bezahlte Hälften gibt, und bricht dann vollständig ab.
6. **Der Wachstumsbonus beginnt mit der Fertigstellung.** Boni fertiger Bauten bleiben.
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
- **Reihenfolge später:** Migration mit eingesetztem Stichtag, Prüfung mit `zustand.sql`, dann Veröffentlichung mit demselben `PLATZTAUSCH_SINCE` und einem Tor in `client-protocol.ts`, beides vor dem Stichtag.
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
| Bonus | beginnt mit der Fertigstellung; eine Hälfte allein oder ohne Platz bringt nichts; am Stichtag fertige Bauten behalten ihn |

**Messung** (Node, `npx tsx scripts/platztausch/messung.ts`), verglichen mit derselben Welt samt Wachstumsbonus, in der der Platz weit draußen liegt:

| | Fälle | Abweichungen bei Wohnungen oder bewohnten Haushalten |
| --- | --- | --- |
| [Zwillingsbauten](validierung/platztausch-zwilling.csv), 14 Zeitpunkte über 100 Tage, beide Dörfer | 180, davon 72 mit verlegtem Platz | **0** |
| [Gründungen](validierung/platztausch-gruendung.csv) bis 12 Felder je Achse um den Platz, 8 Zeitpunkte über 90 Tage, alle drei Dörfer | 201, davon 20 abgelehnt und 181 gerechnet | **0** |

Die Gründungen sind eine Stichprobe: jeder neunte zulässige Ort. Die Käufe, Dorfvergleiche und Versorgungsläufe des Platztauschs sind neu gerechnet und unverändert.

### Versorgungstage mit Zwillingsbau

**Datenbanktest** (`src/lib/zwilling-versorgung.pg.test.ts`): Zwei gekoppelte Dörfer, 400 und 90 Tage alt. Beide Hälften werden wirklich bezahlt, danach bucht der echte Hintergrundlauf Versorgungs- und Steuertage in PostgreSQL. Verglichen wird mit derselben Welt ohne Bau und mit derselben Welt, in der der Bau weit draußen steht (gleicher Wachstumsbonus, kein Feld weg).

| Abschnitt | Ergebnis |
| --- | --- |
| Platz vergeben, eine Hälfte bezahlt | gebuchte Tage gleich denen ohne Bau |
| Bau fertig | Haushalte, Esser und Steuer gleich denen mit Bau weit draußen, kein Mangel |

**Messung** ([Werte](validierung/platztausch-zwilling-versorgung.csv)): 18 Dorfpaare in drei Lagen, mit Gründung im Januar und im September, je 60 gerechnete Tage nach der Zahlung, also 36 Dorfläufe.

- **Der Bauplatz kostet keinen Haushalt:** an keinem Tag weniger als mit dem Bau weit draußen, nirgends Mangel.
- In 16 Dorfläufen nimmt der Bau ein Feld weg.

**Zufällige Dörfer:** Aus der Kennung eines Dorfs würfelt das Spiel Straßen und Felder. Eine einmalige Stichprobe (Skript nicht abgelegt) verglich deshalb 2.032 Paare mit zufälligen Kennungen, 90 Tage alt, in einer Lage, an 36.576 Dorftagen, ohne Versorgungsrechnung: **nie ein Unterschied bei den Wohnungen.** Bei den Feldern kann neben dem Bau eines dazukommen oder zu einem Zaun werden; der Unterschied lag zwischen einem Feld mehr und zwei weniger. Aufgefallen ist das, weil der erste CI-Lauf mit zufälligen Kennungen an der zu engen Feldgrenze des Tests scheiterte. Der Test benutzt jetzt feste Kennungen.

**Offene Produktfrage: der Wachstumsbonus bei knapper Nahrung.** In 5 der 36 Läufe hat das Dorf an insgesamt 6 von 2.160 Tagen weniger Haushalte als **ganz ohne** den Bau: viermal einen, einmal (Werkstattlage) drei.

- Alle Fälle liegen in Dörfern mit Gründung im September, deren Zuzug an diesen Tagen von der Nahrung begrenzt ist.
- Die Ursache ist nicht der Platz: Steht der Bau weit draußen, ist der Rückstand derselbe. Der Bonus lässt das Dorf etwas schneller altern, dadurch fällt die Nahrungsprognose einzelner Tage anders aus.
- Kein eingezogener Haushalt geht verloren. Der Zuzug kommt einen Tag später und ist dann aufgeholt. Über die 60 Tage hat kein Dorf in der Summe weniger Haushaltstage als ohne Bau.
- **Wörtlich genommen verletzt das die Grenze null** („an irgendeinem Tag“, keine Toleranz für zeitweise Rückstände). Es ist hier nicht behoben und nicht umgedeutet. Der Bonus besteht schon heute und gehört nicht zu diesem Umbau. Ob andere Wachstumsboni dasselbe bewirken, ist nicht gemessen. Entscheiden muss Stephan.

**Beim Prüfen gefunden und behoben:**

**Endlosschleife beim Lesen.** `zwillingsplaetzeDerKarte` blätterte nur nach der x-Koordinate. Lag eine volle Seite (1.000 Plätze) in einer Spalte, las der Server sie endlos neu. Der Browser blätterte nach Zeilennummern und hätte einen Platz übersehen können, wenn währenddessen ein Dorf verschwand. Beide benutzen jetzt denselben Cursor über (x, y), der je Karte eindeutig ist. Kommt eine Seite nicht voran, bricht das Lesen mit einem Fehler ab.

**Gründung neben einem Platz.** Ein neues Dorf direkt neben einem reservierten Platz bekam an seinem zweiten Tag eine Wohnung weniger (6 statt 7). Der umgezogene Hausplatz bekam seinen Weg erst später. Solche Gründungen werden jetzt abgelehnt, und dieselbe Prüfung gilt bei der Wahl des Platzes. Ein eigener Test hält den Fall fest.

Zwei Zwischenspeicher (Steuer je Umgebung, Gesellen-Walz) unterschieden Welten mit und ohne Platz nicht. Beide kennen ihn jetzt; für die Steuer hält ein Test es fest.

Der erste CI-Lauf zeigte zudem: Der Browser hätte die neue Tabelle auch ohne Stichtag abonniert, also bevor es sie gibt, und hätte bei jeder Vergabe die ganze Karte neu gelesen. Er abonniert sie jetzt erst mit einem Stichtag und liest nur die Zahlungen des Paars (`game-refresh.test.tsx`).

Welche CI-Läufe auf dem geprüften Kopf tatsächlich liefen und mit welchem Ergebnis, steht in der Beschreibung von PR #293; hier würde jede Eintragung den Kopf wieder ändern.

## 6. Offen und Grenzen

1. **Nichts davon lief in der Produktion.** Alle Datenbankprüfungen laufen auf einem Wegwerf-PostgreSQL mit vollem Schema.
2. **Modelldörfer:** Echte Dörfer sind nicht geprüft, dafür braucht es eine eigene Lesefreigabe.
3. **Gründungen** nahe einem Platz werden manchmal abgelehnt. Das Spiel sagt es und bittet, ein paar Felder weiter zu gehen. Ohne Zertifikat (SQL-Editor, Dienstrolle) ist jede Gründung im Umkreis von 300 Feldern gesperrt, auch eine unschädliche.
4. **Zahlt der Partner nie,** bleibt der Platz vergeben und die eigene Hälfte ohne Wirkung. Eine Rückzahlung ist ausgeschlossen.
5. **Wird ein Partnerdorf gelöscht,** verschwindet der Platz; die Hälfte des anderen bleibt wie heute ohne Rückzahlung.
6. **Dorfstraßen** (nicht Handelsstraßen) können an dem Feld unterbrochen sein wie bei jedem Kaufbau.
7. **Bedienung und Bild** im Browser sind nicht geprüft: Fenster, Meldungen und Aussehen des verlegten Baus.
8. **Uhrenabweichung:** Geht die Uhr des Servers vor, können Käufe nahe einem eben vergebenen Platz für diese Spanne (höchstens 30 Sekunden) scheitern. Gebucht wird dann nichts.
9. **Wachstumsbonus bei knapper Nahrung:** An einzelnen Tagen weniger Haushalte als ohne Bau, siehe Abschnitt 5. Offene Produktfrage.
10. **Versorgung:** Gerechnet sind Modelldörfer, 60 Tage nach der Zahlung. Längere Zeiträume und andere Abstände sind nicht geprüft.
11. **Typen:** `src/integrations/supabase/types.ts` kennt die neue Tabelle erst nach dem Migrationslauf.
