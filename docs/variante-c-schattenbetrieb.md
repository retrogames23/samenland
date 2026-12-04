# Variante C – Migration A (0188): Schattenbetrieb

Stand: 04.12.2026 · Basis: `main` a7aecfd · Status: **vorbereitet, NICHT eingespielt**. Einspielen, Merge und Publish
nur nach Stephans Freigabe; Einspielen auf Live ausschließlich durch Lovable.

## 1. Was der Schattenbetrieb ist

Migration 0188 legt das neue Geldmodell **neben** das bestehende. Die Fachtabellen (Käufe, Gaben, Steuerbelege …)
bleiben die Quelle. Trigger auf den zwölf Geldtabellen führen daraus ein Ereignisbuch (`village_money_events`) und
einen fortgeschriebenen Kontostand (`village_accounts`) mit. **Kein Lesepfad wird umgestellt:** `village_balance`,
`village_balance_walk`, `civic_cash_from` und alle Wächter rechnen unverändert mit dem Kassengang von 0118. Was das
Spiel anzeigt und was es erlaubt oder ablehnt, bleibt gleich. Der Schatten dient dazu, das neue Modell unter echter
Last gegen den Bestand zu vergleichen (`money_verify`), bevor irgendetwas davon abhängt.

Nicht Bestandteil: Migration B (Umschaltung der Lesefunktionen), Marktfunktionen, neues Geschenk-RPC.
Produktentscheidungen zum Dorfmarkt werden hier nicht berührt.

### Was sich trotzdem ändert (ehrlich benannt)

1. **Sperrmodus.** Die Dorfzeile wird in acht Funktionen mit `FOR NO KEY UPDATE` statt `FOR UPDATE` gesperrt. Das ist
   die einzige Änderung an bestehendem Verhalten. Grund: `FOR UPDATE` kollidiert mit der Fremdschlüssel-Sperre
   (`KEY SHARE`) und verklemmt sich bei gegenläufigen Vorgängen zweier Dörfer; `FOR NO KEY UPDATE` schließt
   gleichzeitige Geldvorgänge desselben Dorfs genauso aus, lässt aber Fremdschlüsselprüfungen durch (Test C3).
2. **Sperrumfang.** `a_tax_spend_lock` liegt jetzt auf allen zwölf Geldtabellen (bisher fünf Ausgabentabellen) und
   feuert auch bei UPDATE/DELETE. Einnahmen warten damit kurz auf gleichzeitige Vorgänge desselben Dorfs. Bei einer
   Gabe werden beide Dörfer gesperrt, in fester Reihenfolge (uuid). Ein UPDATE, das kein Geld bewegt, sperrt nichts
   (Abschnitt 3.4).
3. **Zusatzkosten je Buchung:** siehe Abschnitt 3.

### Die acht Funktionen – einzeln identifiziert

Die Migration arbeitet nicht mit einer Zählung, sondern mit einer festen Liste: Signatur, md5 des Funktionsrumpfs auf
`main`, exakte Sperranweisung. Sie bricht ab, wenn eine Funktion fehlt, ihr Rumpf abweicht, die Anweisung nicht genau
einmal vorkommt, das Ergebnis nicht dem erwarteten Text entspricht oder danach noch irgendeine Funktion die Dorfzeile
mit `FOR UPDATE` sperrt.

| Funktion | md5 Rumpf vorher | md5 nachher |
|---|---|---|
| `tax_spend_lock()` (neu geschrieben) | dc1b0f27578d7bdfaaf480accc20572a | 516c15d298e80ec7e5cafd2f9a72d739 |
| `resource_ledger_guard()` | fd66c311bbd9f70674b122c090008e33 | 9c9c3b76ad1bd87c58b20924e2f9ecd8 |
| `ratsbuch_refresh_at(uuid,date)` | 7d453119522e934371a8253f9ee45fa3 | 67b59cb8b48c5739ca8c270b4dd8620e |
| `civic_open(uuid,text,integer)` | 578a8c3f58d1f914ab98002db19b13e3 | 115f5d346e3987388d3821de5e98877a |
| `resource_refresh_try(uuid,date)` | e6b3324e0b6746f2fa4efddeec531c21 | d73a7834c58d13aac21d7a9c4b361051 |
| `civic_raise_budget_v2(uuid,text,integer,integer)` | 04191060f2bef7d7ba66a4661c2675a6 | ba40811f43002bd9e5b9e8c68978e9a0 |
| `stift_enter(uuid,text,integer)` | 912c519e1094c2d610cbfd2ab449e93c | 3ec3198e7b96df40adf30d1802486c10 |
| `civic_place(uuid,text)` | bdf47696f9ac35e9d6159d36668c0b4a | 5a585c649f5db349b219ebcb2687fd26 |

Die zweite Sperre in `civic_raise_budget_v2` (auf `civic_stages`) bleibt unverändert. Andere Funktionen mit
`FOR UPDATE` auf anderen Tabellen (`build_mail_claim`, `civic_deposit_price`, `civic_day`, `stift_row_price`,
`stift_deposit`, `stift_close`) werden nicht berührt. Test S1 vergleicht die Definitionen ALLER Funktionen des Schemas
mit und ohne 0188: geändert sind genau diese acht, die sieben umgeschriebenen ausschließlich in der einen Klausel.

## 2. Modell in Kürze

- `village_money_events`: je Dorf ein Ereignis pro Geldvorgang (Schlüssel eindeutig je Dorf), Eingaben unveränderlich,
  Storno = Markierung. Spalten `net`/`balance_after` sind die Projektion.
- Projektion (`money_project`) = dieselbe Regel wie der Kassengang: Reihenfolge (Zeit, Rang, Schlüssel); Einnahmen bis
  zum Truhendeckel; Ausgaben ungedeckelt; **Überfall: `greatest(0, Stand − Verlust)` – die Kasse kann auf null fallen,
  nie ins Negative** (unverändert wie im Bestand, Test G3).
- Abgeleitete Ereignisse (Eröffnungswert, Mitgiften, Überfälle) werden aus den Listen des Bestands abgeglichen.
- Übernahme eines Dorfs bei der ersten Berührung (`money_import`); die Migration selbst übernimmt nichts.
- Reservierungen sind **nicht** enthalten (Abschnitt 3.5); sie gehören zum späteren Markt-Arbeitspaket.
- Alle neuen Funktionen: SECURITY DEFINER, `search_path = public`, für Spieler und Gast nicht ausführbar.

## 3. Die drei Prüfpunkte

### 3.1 Kosten von `money_in_step()` und Prüffrequenz

Befund: Die Probe lief bei jeder Buchung; `checked_at` wurde geschrieben, aber nie gelesen. Ihre Kosten wachsen linear
mit der Historie des Dorfs. **Korrektur:** Die Probe läuft höchstens einmal je `money_check_interval()` (ein Tag) und
Dorf, außerdem bei der Übernahme und in `money_verify`. Zusätzlich werden die abgeleiteten Listen nur noch gelesen,
wenn ein Ereignis fällig ist (`derived_next`), sich die Straßenzahl geändert hat oder ein Gebäudekauf rückdatiert,
geändert oder gelöscht wurde.

Messung (lokales PostgreSQL 16, ein Dorf, Median, Millisekunden):

| Buchungen im Dorf | 3.000 | 10.000 | 30.000 |
|---|---|---|---|
| Probe alt (Anzahl + Summe) | 1,9 | 5,4 | 16,2 |
| Probe neu (Fingerabdruck, 3.3) | 4,8 | 13,1 | 37,1 |
| Abgleich je Buchung **mit** Probe (vorher: jede Buchung) | 27,0 | 83,0 | 253,7 |
| Abgleich je Buchung **ohne** Probe (jetzt der Normalfall) | 0,2 | 0,3 | 0,6 |
| ganze Buchung „jetzt“ ohne Probe | 1,1 | 1,7 | 3,7 |
| ganze Buchung „jetzt“ mit Probe (einmal täglich je Dorf) | 27,8 | 84,9 | 249,2 |
| Abgleich abgeleiteter Ereignisse allein | 0,6 | 0,7 | 0,7 |

Einordnung: Das sind Laborwerte einer leeren lokalen Maschine, keine Live-Messung. Der Abgleich „mit Probe“ ist teurer
als die Probe allein, weil er Quelle und Ereignisse liest und den Eröffnungswert gegen den Altbestand neu liest. Vor
der zweiten Optimierung (`derived_next`) lag der Abgleich ohne Probe bei 4,8 / 14,1 / 42,6 ms. Zum Vergleich: das
bestehende `civic_cash_from` braucht 212 / 1.238 / 10.244 ms bei 300 / 1.000 / 3.000 Buchungen, `civic_cash_from_v2`
unter 1 ms. Eine **rückdatierte** Buchung projiziert alle späteren Ereignisse neu; ihre Kosten wachsen mit deren Zahl.

### 3.2 Schlüssel für Hochzeiten und Überfälle

Befund: Die Schlüssel wurden aus Zeitstempeln (Millisekunden) gebildet. Für die berechneten Kalender ist eine Kollision
ausgeschlossen (Abstände ≥ 1 Stunde bzw. ≥ 6 Tage). Für Mitgift-Belege des Hochzeitspakets ist sie theoretisch möglich:
deren Eindeutigkeit gilt nur auf Mikrosekunden (`UNIQUE (seed_id, occurred_at)`). **Korrektur:** stabiler Identifikator
statt Zeit – die laufende Nummer des Ereignisses in der Liste des Bestands seit der Gründung (`w000001`, `r000001` …,
`WITH ORDINALITY`). Die Listen sind für die Vergangenheit stabil (Test K2); ändert sich Vergangenes doch (Straße
entfällt, Test K3), gleicht der Abgleich Schlüssel, Zeit und Betrag neu ab. Test K1 prüft Eindeutigkeit und die
Übereinstimmung mit `village_wedding_list` / `village_raid_list` über zwölf Dörfer.

### 3.3 Aussagekraft von `money_in_step()`

Befund: Anzahl und Summe übersehen jede Abweichung, die beide erhält. Nachgewiesene False Negatives (Tests P1–P4,
jeweils: alte Probe „stimmt“, neue Probe „weicht ab“):

- eine Zeile gelöscht, eine gleich große eingefügt;
- Datum verschoben (Betrag gleich, Kassenverlauf wegen Deckel/Überfall anders);
- zwei sich aufhebende Betragsänderungen;
- zwei vertauschte Beträge.

**Lösung:** `money_fingerprint` bildet je Seite (Quelle, Ereignisse) Anzahl, Summe und eine reihenfolgeunabhängige
Prüfsumme über jede Zeile (Schlüssel, Zeit in Mikrosekunden, Betrag; 64-Bit-Hash, summiert). Weicht eine Seite ab,
übernimmt der Abgleich das Dorf neu aus den Quellen.

Verbleibende Grenzen, bewusst benannt:

- Zeilen vor dem festen Beginn (12.11.2026) stecken im Eröffnungswert, nicht im Fingerabdruck. Er wird bei jeder
  fälligen Probe gegen `village_balance_legacy` neu gelesen.
- Die Probe vergleicht Quelle und Ereignisse, nicht die Projektion; die prüft `money_verify` (Projektion, Konto,
  Quellen, Vergleich mit `village_balance`).
- Zwischen zwei Proben (bis zu einem Tag) bleibt eine Umgehung der Trigger unbemerkt. Im Schattenbetrieb folgenlos;
  vor Migration B ist zu entscheiden, ob das Intervall reicht.
- Hash-Kollision: theoretisch möglich, praktisch vernachlässigbar (64 Bit je Zeile).

**Betriebsregel:** Nach Schreibzugriffen an den Triggern vorbei (`session_replication_role = replica`, Wartung,
Datenkorrektur) für die betroffenen Dörfer `select public.money_import(<seed>)` ausführen.

### 3.4 UPDATE und DELETE, insbesondere `gifts` und `referrals` (Prüfung vom 04.12.2026, zweite Runde)

**Triggerreihenfolge (Tatsache, Test S3 und Nachher-Prüfung 02):** Auf jeder der zwölf Tabellen ist für INSERT, UPDATE
und DELETE jeweils `a_tax_spend_lock` der erste BEFORE-ROW-Trigger und `zz_money_book` der letzte AFTER-ROW-Trigger.
Für UPDATE und DELETE gibt es im Bestand **keinen weiteren BEFORE-Trigger** – alle Wächter (`purchase_guard`,
`gifts_guard` …) sind reine INSERT-Trigger; nichts kann die Zeile nach dem Sperren noch verändern. Anweisungs-,
INSTEAD-OF- oder TRUNCATE-Trigger gibt es auf diesen Tabellen nicht. AFTER UPDATE laufen auf `gifts` und `referrals`
zuvor die Aufräum-Trigger von 0159 (`…_orphan_cleanup`); sie löschen eine Zeile, deren beide Seiten fort sind – diese
Löschung durchläuft dieselben beiden Trigger.

**Ablauf einer Änderung:** Der Sperr-Trigger sammelt die Dörfer aus OLD **und** NEW (bei `gifts` Absender und
Empfänger, bei `referrals` Werber und Geworbener), sperrt sie in uuid-Reihenfolge und gleicht jedes ab. Der
Buchungs-Trigger vergleicht die Geldereignisse der alten und der neuen Zeile je Dorf: was es nicht mehr gibt, wird
storniert; was sich in Betrag oder Zeit geändert hat, wird storniert und neu gebucht; jedes betroffene Dorf wird ab
dem frühesten betroffenen Zeitpunkt neu projiziert.

**Belege (Tests U1–U5):** Für `gifts` und `referrals` je Schritt – Betrag, Zeitpunkt, erste und zweite Dorfzuordnung,
alles in einer Anweisung, zurück auf den Ausgangsstand, eine Seite NULL, Löschen – wird geprüft: (1) welche Dorfzeilen
die offene Transaktion hält (zweite Verbindung, `NOWAIT`): genau die Dörfer aus OLD und NEW; (2) das alte Ereignis ist
storniert, das neue das einzige lebende; (3) Kontostand, Stand zu Stichzeiten und `civic_cash_from` aller beteiligten
Dörfer stimmen mit dem Bestand überein. U3 wiederholt Betrag/Zeit/Dorf/Löschen für die übrigen zehn Tabellen.

**Zwei Fehler der ersten PR-Fassung, gefunden in dieser Prüfung und behoben:**

1. *Aufgeben eines Dorfes nahm fremde Dorfsperren.* Die Fremdschlüssel-Folgen von 0159 (Absender, Werber, besuchtes
   Dorf, Partner werden NULL) sind UPDATEs. Der Sperr-Trigger sperrte dabei jedes Dorf, mit dem das aufgegebene je zu
   tun hatte – in beliebiger Reihenfolge, also mit Deadlock-Gefahr gegen eine gleichzeitige Gabe des Partners. Am Geld
   des anderen Dorfes ändert sich dabei nichts. **Jetzt:** Ein UPDATE, dessen Geldereignisse und Anteil am
   Eröffnungswert gleich bleiben, sperrt nichts und bucht nichts (wie vor 0188, als UPDATE gar keinen Sperr-Trigger
   hatte). Test U5: das Aufgeben läuft durch, während eine andere Transaktion die Sperre des Partners hält; mit der
   ersten Fassung lief derselbe Test in die Sperrwartezeit.
2. *Gebäudekauf mit Fernwirkung.* Wurde ein Gebäudekauf einem anderen Dorf zugeordnet, las nur das neue Dorf seine
   Mitgiften und Überfälle neu, das alte nicht; und eine Truhe mit Preis 0 (kein eigenes Geldereignis) löste bei
   Rückdatierung oder Umdatierung keine Neuprojektion aus, obwohl sie den Deckel ändert. **Jetzt:** beide Dörfer,
   Projektion ab dem frühesten betroffenen Zeitpunkt (Test U4). Im Spielbetrieb kommt beides nicht vor (Käufe werden
   nur eingefügt, Truhen kosten Geld); es betrifft Korrekturen von Hand.

Verbleibend: `TRUNCATE` und Schreibzugriffe mit `session_replication_role = replica` umgehen Zeilentrigger; das fängt
die Abgleichsprobe (3.3) bzw. die Betriebsregel.

### 3.5 Reservierungen – aus diesem PR entfernt

Befund: `money_reserve` behandelte eine erneute Reservierung mit derselben Kennung **nach** einer Freigabe als
Wiederholung und gab `false` zurück, ohne zu reservieren (die Eindeutigkeit galt auch für freigegebene Zeilen). Für
einen Markt wäre das ein Fehler. Migration A braucht die Mechanik nicht. Entfernt wurden: Tabelle
`village_reservations`, Spalte `village_accounts.reserved`, `money_reserve`, `money_release`, `money_available` und der
Abzug in `civic_cash_from_v2`. Die Mechanik wird im Markt-Arbeitspaket neu entworfen (mit eindeutiger Regel für
Wiederverwendung einer Kennung).

## 4. Befunde am Bestand (nicht Teil dieser Änderung)

- Der Kassengang ordnet Steuertage mit `created_at + make_interval(days => d)` – abhängig von der Sitzungszeitzone über
  eine Zeitumstellung hinweg. 0188 rechnet mit festen 86.400 Sekunden. Unter UTC stimmen beide überein. **Offen:**
  Lovable bestätigt `SHOW timezone;` = UTC auf Live (Vorprüfung 01 prüft es).
- Ein Überfall setzt einen negativen Stand auf null zurück. Unverändert übernommen (Entscheidung Stephan).

## 5. Tests

`src/lib/variante-c.pg.test.ts` (49 Fälle, echtes PostgreSQL, vollständiges Schema aus allen Journal-Migrationen):

| Gruppe | Inhalt |
|---|---|
| S1–S7 | Schattenbeweis: Definitionsvergleich aller Funktionen mit/ohne 0188; keine bestehende Funktion nutzt Neues; Triggerreihenfolge je Tabelle und je INSERT/UPDATE/DELETE; Rücknahme stellt das Schema exakt wieder her, ist wiederholbar, als Folgemigration tauglich, Wiedereinspielen möglich; zweites Einspielen abgelehnt; Prüfpakete passen zur Datei |
| D1–D2 | Differential gegen `village_balance` / `village_balance_walk` / `civic_cash_from` auf Zufallshistorien über alle zwölf Buchungswege – über die Trigger und über die Übernahme von Altbestand, jeweils mit rückdatierten Buchungen danach |
| T/G | Fälle der Gegenprüfung: Deckel, Truhenstufen, gleiche Zeitpunkte, Rückdatierung, Storno, Suffix-Minimum, Überfall-Untergrenze, zwei Dörfer |
| U1–U5 | UPDATE und DELETE: `gifts`, `referrals` (Betrag, Zeitpunkt, Dorfzuordnungen, Löschen), die übrigen zehn Tabellen, Gebäudekäufe mit Fernwirkung, Aufgeben eines Dorfes – jeweils Sperren, Storno, Projektion |
| I1–I2 | Idempotenz; Abbruch mitten in der Transaktion und Wiederanlauf |
| P1–P6 | False Negatives der alten Probe; Prüffrequenz; fällige Probe ohne Befund |
| K1–K3 | Schlüssel abgeleiteter Ereignisse; wann die Listen gelesen werden; rückwirkend entfallende Straße |
| C1–C5 | Konkurrenz mit echten parallelen Verbindungen: ein Dorf, Gaben A↔B, erzwungene Fremdschlüssel-Verklemmung (alt verklemmt, neu nicht), gemischter Betrieb, Übernahme unter Last |
| R1 | Rechte |

Ausführen: `BUILD_MAIL_TEST_PG=postgres://… npx vitest run src/lib/variante-c.pg.test.ts` (Sitzungszeitzone UTC setzt
der Test selbst). Die Fachwächter sind in den Testdatenbanken abgeschaltet, damit Zeitpunkte und Beträge frei wählbar
sind; Sperr- und Buchungs-Trigger von 0188 bleiben an (in Gruppe U zusätzlich die Aufräum-Trigger von 0159).

Ergebnisse vom 04.12.2026, zweite Runde (lokales PostgreSQL 16, Server- und Sitzungszeitzone UTC; `main` a7aecfd):

- `variante-c.pg.test.ts`: 49 von 49 bestanden.
- Gesamte Suite (`npx vitest run` mit `BUILD_MAIL_TEST_PG`) auf dem Branch: 2.612 von 2.613 Tests bestanden; auf
  unverändertem `main`: 2.563 von 2.564. Die Differenz sind genau die 49 neuen Fälle.
- Der eine Fehlschlag besteht auf `main` ebenso: `paket-c.pg.test.ts` C-R („jede Rechteänderung … begründet“) vergleicht
  die Rechte ohne 0161/0163 mit dem vollen Schema und meldet schon auf `main` 13 Objekte späterer Migrationen ohne
  Eintrag im Änderungsverzeichnis. Mit 0188 kommen dessen neue Objekte hinzu (34). Nicht in diesem PR behoben, weil
  der Test Paket C gilt und sein Verzeichnis eine eigene Entscheidung ist.
- Gegenprobe: Die neuen Tests U1, U4 und U5 schlagen gegen die erste PR-Fassung der Migration fehl (die beiden in 3.4
  beschriebenen Fehler) und bestehen gegen die jetzige.
- `tsc --noEmit` ohne Befund; `eslint` für die neue Testdatei ohne Befund.
- Prüfpakete lokal: 01 auf dem Stand ohne 0188 15/15 ok, 02 nach dem Einspielen 20/20 ok.

Nicht getestet / nicht ausführbar gewesen: keine Ausführung gegen Lab oder Live (kein Datenbankzugriff); keine
Lastmessung unter realer Parallelität; Messwerte nur lokal. Wie Lovable Migrationen einspielt, ist nicht aus dem
Repository belegbar (Abschnitt 6).

## 6. Einspielen und Rücknahme (Lovable, erst nach Freigabe)

1. `docs/sql/0188/01_vorher.sql` (nur lesend) – jede `pruefung` muss `ok = true` zeigen.
2. Migration `0188_variante_c_schattenbetrieb.sql` einspielen. Sie bricht ohne Wirkung ab, wenn eine Voraussetzung
   nicht stimmt, und lässt sich nicht zweimal einspielen.
3. `docs/sql/0188/02_nachher.sql` (nur lesend).
4. Auf Lab zuerst; Live erst nach eigener Freigabe.
5. Beobachtung: `select * from public.money_verify(<seed>)` liefert für ein Dorf keine Zeile, wenn Schatten und
   Bestand übereinstimmen.

### Rücknahme

`docs/sql/0188/03_ruecknahme.sql`: entfernt die Trigger, stellt `tax_spend_lock` und die sieben Funktionen im Wortlaut
wieder her (`FOR UPDATE`), legt `a_tax_spend_lock` wieder auf die fünf Ausgabentabellen und löscht die zwei neuen
Tabellen samt Funktionen. Fachdaten werden nicht berührt; die Schattendaten gehen verloren (sie sind vollständig aus
den Quellen ableitbar). Jede Anweisung ist wiederholbar. Tests S4/S6: Funktionen (Definition, Rechte, Eigentümer),
Trigger und Tabellen sind danach identisch mit dem Schema ohne 0188; ein zweiter Lauf und ein Lauf in einer Datenbank
ohne 0188 ändern nichts; 0188 lässt sich danach erneut einspielen.

Grenze: Das Skript gilt für den Schemastand von 0188. Ändert eine spätere Migration die Sperranweisung einer der
sieben Funktionen, bricht es mit Meldung ab und muss angepasst werden.

### Rücknahme und Drizzle-Journal

**Wie drizzle entscheidet (Tatsache, `drizzle-orm/pg-core/dialect.js`, `migrate`):** Es liest aus
`drizzle.__drizzle_migrations` nur den **jüngsten** Eintrag (`order by created_at desc limit 1`) und spielt jede Datei
ein, deren `when` im Journal größer ist. Hashes werden geschrieben, aber nicht verglichen. Es gibt keine
Rückwärtsmigration.

Daraus folgt für einen bereits eingetragenen Lauf von 0188 auf Lab oder Live:

1. **Den Journal-Eintrag nie löschen oder ändern.** Ist 0188 der jüngste Eintrag und wird er gelöscht, spielt der
   nächste Migrationslauf 0188 stillschweigend wieder ein. Ist er nicht der jüngste, bewirkt das Löschen nichts, außer
   dass das Journal nicht mehr zeigt, was gelaufen ist.
2. **Sofortmaßnahme (Störung):** Lovable führt `03_ruecknahme.sql` von Hand aus. Die Datenbank ist danach auf dem Stand
   ohne 0188; der Journal-Eintrag bleibt stehen. Folgemigrationen laufen normal weiter (ihr `when` ist größer).
   In diesem Zwischenstand weicht die Datenbank vom Repository ab – eine neu aus dem Repository gebaute Datenbank
   hätte 0188. Deshalb folgt Schritt 3.
3. **Dauerhaft und nachvollziehbar – Rücknahme als Folgemigration:** Der Inhalt von `03_ruecknahme.sql` ohne die Zeilen
   `BEGIN;`/`COMMIT;` wird als neue Migration mit der nächsten Nummer und größerem `when` ins Repository gelegt (eigener
   PR, eigene Freigabe). Auf einer Datenbank, in der Schritt 2 schon lief, ändert sie nichts; auf jeder anderen nimmt
   sie 0188 zurück; eine neu gebaute Datenbank durchläuft 0188 und die Rücknahme und endet auf demselben Stand. Das
   Journal bleibt lückenlos und nur anfügend. Ohne Störung kann Schritt 2 entfallen.
4. **Wieder einspielen:** als weitere neue Migration mit neuer Nummer (Inhalt von 0188). Die Sperre gegen doppeltes
   Einspielen prüft das Vorhandensein der Tabellen, nicht das Journal, und lässt das nach einer Rücknahme zu (Test S6).
   Nicht: die Datei 0188 von Hand erneut ausführen – dann stünde im Journal ein Lauf, in der Datenbank zwei.
5. **Nachweis:** `02_nachher.sql` zeigt nach einer Rücknahme erwartungsgemäß Fehlschläge; `01_vorher.sql` zeigt bis auf
   die Journal-Zeile („0188 noch nicht im Journal“ = false, weil der Eintrag bewusst stehen bleibt) wieder alles ok.

**Nicht verifiziert:** Ob Lovables Einspielweg genau der drizzle-Migrator ist. Das Live-Journal trägt nach den
früheren Prüfpaketen Hash und Zeitstempel im drizzle-Format; ob Lovable zusätzlich Hashes vergleicht, ist aus dem
Repository nicht ersichtlich. Vor dem ersten Einspielen von Lovable bestätigen lassen. Schritt 3 ist in beiden Fällen
richtig, weil er nur anfügt.

## 7. Offene Risiken

- Erste Berührung eines großen Dorfs übernimmt dessen ganze Historie in der Transaktion der Buchung (einmalig).
- Einnahmen nehmen jetzt die Dorfsperre: kurze Wartezeiten bei gleichzeitigen Vorgängen desselben Dorfs sind möglich.
- Ein Fehler in den neuen Triggern würde die auslösende Buchung abbrechen – der Schatten ist nicht fehlerisoliert.
  Das ist gewollt (kein stilles Auseinanderlaufen), aber der Hauptgrund, zuerst auf Lab zu beobachten.
