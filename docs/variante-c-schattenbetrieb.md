# Variante C – Migration A (0192): Schattenbetrieb

Stand: 05.12.2026 · Basis: `main` 61f942c (mit 0188 Steingrube, 0189 Straßenarchiv/Wirtschaftsintegrität, 0190) · Status: **vorbereitet, NICHT eingespielt**. Einspielen, Merge und Publish
nur nach Stephans Freigabe; Einspielen auf Live ausschließlich durch Lovable.

## 1. Was der Schattenbetrieb ist

Migration 0192 legt das neue Geldmodell **neben** das bestehende. Die Fachtabellen (Käufe, Gaben, Steuerbelege …)
bleiben die Quelle. Trigger auf den zwölf Geldtabellen führen daraus ein Ereignisbuch (`village_money_events`) und
einen fortgeschriebenen Kontostand (`village_accounts`) mit. **Kein Lesepfad wird umgestellt:** `village_balance`,
`village_balance_walk`, `civic_cash_from` und alle Wächter rechnen unverändert mit dem Kassengang von 0118. Was das
Spiel anzeigt und was es erlaubt oder ablehnt, bleibt gleich. Der Schatten dient dazu, das neue Modell unter echter
Last gegen den Bestand zu vergleichen (`money_verify`), bevor irgendetwas davon abhängt.

Nicht Bestandteil: Migration B (Umschaltung der Lesefunktionen), Marktfunktionen, neues Geschenk-RPC.
## 0. Stand 06.12.2026: Umnummerierung auf 0192 und Zusammenspiel mit 0191 (Aufgabe-Sperre)

PR #133 ist gemergt; `main` führt als 0191 die gemeinsame Transaktionssperre in `abandon_village` und
`purge_user_data` (`docs/aufgabe-sperre-0191.md`). Variante C ist deshalb 0192. Die Abschnitte unten sind auf die neue
Nummer umgeschrieben; Messwerte und Testzahlen dort stammen vom 05.12. (Stand ohne 0191), soweit hier nicht ersetzt.

**Was sich an der Migration geändert hat**

- Datei `0192_variante_c_schattenbetrieb.sql`, Journal-Eintrag `idx` 192 nach 0191, Snapshot `0192_snapshot.json`
  (leer wie üblich, `prevId` zeigt auf den Snapshot von 0191), Prüfpaket `docs/sql/0192`.
- Neue Voraussetzung im Rahmen der Migration, vor der Ausführung: `abandon_village(uuid)` und `purge_user_data(uuid)`
  haben den Rumpf von 0191 (MD5 `df878dbca9ff93e52005e56470666bc6` und `8789098f0e18d424a78c782b6d6707da`); gibt es
  das Migrationsregister `drizzle.__drizzle_migrations`, steht 0191 dort mit dem SHA-256 ihrer Datei
  (`ef72cc827dc53df13bb591113a77811fdf0ee2b2447d5e39e663ff32bef21224`). Sonst Abbruch, nichts ausgeführt (Test S9).
  Gibt es das Register nicht (lokale Testdatenbank), entscheidet allein der Rumpf.
- 0192 ändert die beiden Funktionen nicht; die Rücknahme `03_ruecknahme.sql` fasst sie nicht an (Tests S4, S9).
- Der eingebettete Text ist bis auf die Nummer in Meldungen und Kommentaren gleich. Dadurch ändert sich genau ein
  Fingerabdruck der Zustandsprüfung: `tax_spend_lock()` (Kommentar im Rumpf nennt die Nummer), jetzt
  `bfa90ad1872fdce453bb9af80adddebd`, auf 16.15 und 17.11 aus der eingespielten Datenbank gelesen. Die übrigen 33
  Stellen und die Rumpf-Hashes der acht umzustellenden Funktionen sind unverändert.
- `01_vorher.sql` prüft zusätzlich 0191 (Journal-Eintrag, Rumpf beider Funktionen), `02_nachher.sql` den Rumpf.

**Was sich am Verhalten geändert hat**

- Gleichzeitige Aufgabe benachbarter Dörfer: mit 0191 keine Verklemmung mehr, auch zusammen mit 0192 (C7). Der Absatz
  „Was bleibt“ in Abschnitt 4 beschreibt den Stand ohne 0191.
- C8 (erzwungener Ablauf: eine Transaktion hält schon eine Zeile, bevor sie `abandon_village` aufruft) lief mit 0192
  allein durch. Mit 0191 und 0192 verklemmt er wieder: die zuerst gestartete Aufgabe hält die gemeinsame Sperre und
  wartet auf die Zeile, die zweite wartet an der gemeinsamen Sperre. Das ist der in `docs/aufgabe-sperre-0191.md`
  als nicht gelöst dokumentierte Fall; kein Aufrufpfad des Spiels hält vor dem Aufruf Zeilen.
- Eine Dorfaufgabe, die unter 0192 an der Hochzeitssperre wartet, hält dabei die gemeinsame Sperre aus 0191: andere
  Dorfaufgaben und Kontolöschungen warten so lange mit.

**Nicht geprüft:** ob das Lovable-Werkzeug 0191 auf Live mit genau dem SHA-256 der Repository-Datei registriert. Im
Test Draft stand der Hash einer unverändert übernommenen Datei so im Register. Weicht er auf Live ab, bricht 0192 ab,
ohne etwas zu ändern; `01_vorher.sql` zeigt das vorab.

**Ergebnisse vom 06.12.2026** (lokal, UTC; Basis `main` 0e59cbb mit 0191; Journalfolge 0190 → 0191 → 0192)

| Lauf | PostgreSQL 16.15 | PostgreSQL 17.11 |
|---|---|---|
| `variante-c.pg.test.ts` (60 Fälle, neu: S9) | 60 von 60 | 60 von 60 |
| `aufgabe-sperre-0191.pg.test.ts` (P und G auf dem ganzen Journal, also mit 0192) | 8 von 8 | 8 von 8 |
| `strassenarchiv-0189.pg.test.ts` (A14, A15 mit 0191 und 0192) | 53 von 53 | 53 von 53 |
| gesamte Suite, Branch | 2.865 von 2.868 | 2.864 von 2.868 |
| Prüfpakete 01 vorher / 02 nachher / 04 Zustand (mit Register) | 19 von 19 / 23 von 23 / 34 von 34 | 19 von 19 / 23 von 23 / 34 von 34 |
| Rücknahme: 0191 bleibt `danach`; 0192 danach erneut einspielbar | bestanden | bestanden |
| C7, frei laufend, 20 Runden je Paar: Verklemmungen in allen acht Paaren | 0 | 0 |
| zwei benachbarte Dörfer geben gleichzeitig auf, 40 Runden (80 Aufgaben), mit 0191 und 0192 | 80 ohne Fehler | 80 ohne Fehler |

Fehlschläge der Suite, alle auch auf `main`: `paket-c` C-R, `stiftung` S4 und K5, `g0-platzierung` M1 (nur 17.11),
dazu das Zeitlimit im Aufräumschritt von `finanzintegritaet-0159`. `tsc --noEmit`, `eslint` für die geänderten
Testdateien und `drizzle-kit check` ohne Befund. Nicht ausgeführt: Test Draft, Lab, Live.

Produktentscheidungen zum Dorfmarkt werden hier nicht berührt.

Nummer: **0192** (bis 04.12. als 0188, bis 06.12. als 0191 geführt; 0188–0191 sind auf `main` andere Migrationen und
bleiben unverändert – 0191 ist seit PR #133 die Aufgabe-Sperre, siehe Abschnitt 0). Form: **eine Anweisung** mit strengem Wiederholungsschutz, wie 0188 und 0189 seit PR #121 (Abschnitt 6).

### Was sich trotzdem ändert (ehrlich benannt)

1. **Sperrmodus.** Die Dorfzeile wird in acht Funktionen mit `FOR NO KEY UPDATE` statt `FOR UPDATE` gesperrt. Das ist
   die einzige Änderung an bestehendem Verhalten. Grund: `FOR UPDATE` kollidiert mit der Fremdschlüssel-Sperre
   (`KEY SHARE`) und verklemmt sich bei gegenläufigen Vorgängen zweier Dörfer; `FOR NO KEY UPDATE` schließt
   gleichzeitige Geldvorgänge desselben Dorfs genauso aus, lässt aber Fremdschlüsselprüfungen durch (Test C3).
2. **Sperrumfang.** `a_tax_spend_lock` liegt jetzt auf allen zwölf Geldtabellen (bisher fünf Ausgabentabellen) und
   feuert auch bei UPDATE/DELETE. Einnahmen warten damit kurz auf gleichzeitige Vorgänge desselben Dorfs. Bei einer
   Gabe werden beide Dörfer gesperrt, in fester Reihenfolge (uuid). Ein UPDATE, das kein Geld bewegt, sperrt nichts
   (Abschnitt 3.4).
3. **Trigger.** Je Geldtabelle kommen zwei Trigger hinzu: `zz_money_book` (je Zeile, bucht die Ereignisse) und
   `zz_money_flush` (je Anweisung, rechnet jedes berührte Dorf einmal neu).
4. **Zusatzkosten je Buchung:** siehe Abschnitt 3.

### Die acht Funktionen – einzeln identifiziert

Die Migration arbeitet nicht mit einer Zählung, sondern mit einer festen Liste: Signatur, md5 des Funktionsrumpfs auf
`main`, exakte Sperranweisung. Sie bricht ab, wenn eine Funktion fehlt, ihr Rumpf abweicht, die Anweisung nicht genau
einmal vorkommt, das Ergebnis nicht dem erwarteten Text entspricht oder danach noch irgendeine Funktion die Dorfzeile
mit `FOR UPDATE` sperrt.

| Funktion | md5 Rumpf vorher | md5 nachher |
|---|---|---|
| `tax_spend_lock()` (neu geschrieben) | dc1b0f27578d7bdfaaf480accc20572a | bfa90ad1872fdce453bb9af80adddebd |
| `resource_ledger_guard()` | fd66c311bbd9f70674b122c090008e33 | 9c9c3b76ad1bd87c58b20924e2f9ecd8 |
| `ratsbuch_refresh_at(uuid,date)` | 7d453119522e934371a8253f9ee45fa3 | 67b59cb8b48c5739ca8c270b4dd8620e |
| `civic_open(uuid,text,integer)` | 578a8c3f58d1f914ab98002db19b13e3 | 115f5d346e3987388d3821de5e98877a |
| `resource_refresh_try(uuid,date)` | e6b3324e0b6746f2fa4efddeec531c21 | d73a7834c58d13aac21d7a9c4b361051 |
| `civic_raise_budget_v2(uuid,text,integer,integer)` | 04191060f2bef7d7ba66a4661c2675a6 | ba40811f43002bd9e5b9e8c68978e9a0 |
| `stift_enter(uuid,text,integer)` | 912c519e1094c2d610cbfd2ab449e93c | 3ec3198e7b96df40adf30d1802486c10 |
| `civic_place(uuid,text)` | bdf47696f9ac35e9d6159d36668c0b4a | 5a585c649f5db349b219ebcb2687fd26 |

Die Rumpf-Hashes wurden am 05.12.2026 gegen das aktuelle Schema von `main` neu geprüft (PostgreSQL 16.15 und 17.11):
alle acht unverändert gegenüber a7aecfd – 0188 ändert nur `move_price`, 0189 keine dieser Funktionen.

Die zweite Sperre in `civic_raise_budget_v2` (auf `civic_stages`) bleibt unverändert. Andere Funktionen mit
`FOR UPDATE` auf anderen Tabellen (`build_mail_claim`, `civic_deposit_price`, `civic_day`, `stift_row_price`,
`stift_deposit`, `stift_close`) werden nicht berührt. Test S1 vergleicht die Definitionen ALLER Funktionen des Schemas
mit und ohne 0192: geändert sind genau diese acht, die sieben umgeschriebenen ausschließlich in der einen Klausel.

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
   Eröffnungswert gleich bleiben, sperrt nichts und bucht nichts (wie vor 0192, als UPDATE gar keinen Sperr-Trigger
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

### 3.6 Integration von 0189 (Straßenarchiv, Wirtschaftsintegrität) – Prüfung vom 05.12.2026

**Hochzeiten.** Der Schatten rechnet Mitgiften nicht selbst, er liest `village_wedding_list` und damit
`village_civic_wealth`. Seit 0189 zählt dort eine archivierte Straße auf `[done_at, ended_at)` weiter. Folge:

- Gibt der Nachbar sein Dorf auf, ändert sich an den bereits entstandenen Hochzeitsereignissen des überlebenden
  Dorfes **nichts** – Zeitpunkt, Schlüssel (laufende Nummer) und Mitgift samt Straßenbonus bleiben, nichts wird
  storniert, der Kontostand bleibt (Test W1).
- Ab `ended_at` zählt die Straße nicht mehr: die nächste Hochzeit kommt zum geplanten Zeitpunkt, mit sechs Mark
  weniger Mitgift (0,6 × 10 Wohlstandspunkte); spätere Abstände folgen dem niedrigeren Wohlstand (Tests W1, W2).
- Der frühere Test K3 („die Straße entfällt rückwirkend, die Mitgift sinkt“) beschrieb das Verhalten vor 0189 und ist
  ersetzt.
- `money_sync_derived()`: Die Annahme „Vergangenes ändert sich nicht, solange kein Gebäudekauf rückdatiert wird“ gilt
  seit 0189 auch für Straßenlöschungen. Der Abgleich läuft trotzdem nach jeder Straßenänderung einmal vollständig.
  `roads_seen` vergleicht jetzt `money_roads_mark()` = Zahl der Straßenentscheidungen **und** Weltstand-Marke
  (`village_world_rev`, steigt bei jeder Löschung) – die reine Zeilenzahl hätte „eine Straße weg, eine neue dazu“
  übersehen.
- Schlüssel und Storno: unverändert richtig – die Liste ist für die Vergangenheit stabil, also bleiben die laufenden
  Nummern stabil; storniert wird nur, was die Liste nicht mehr kennt (rückdatierter Gebäudekauf).
- Differential: D3 lässt Zufallshistorien über fünf Dörfer mit fertigen und unfertigen Straßen laufen, gibt
  mittendrin ein Dorf auf, bucht weiter (auch rückdatiert) – Schatten = Bestand zu jedem geprüften Zeitpunkt.

**Steuerquittungen.** 0189 lässt Quittungen nur noch über `tax_receipts_book()` zu, sobald der neue Server einmal
gebucht hat (`economy_sync_strict()`); `tax_receipts_sync_guard` verweigert dann direkte INSERT und UPDATE.

- Reihenfolge auf `tax_receipts` (Test X1, Nachher-Prüfung 02): `a_tax_spend_lock` → `tax_receipts_sync_guard` →
  Zeile → `zz_money_book` → `zz_money_flush`. Verweigert der Wächter, ist nichts gebucht (die Anweisung wird ganz
  zurückgenommen). Der Wächter ist unverändert und eingeschaltet; 0192 ändert keine Funktion und keinen Trigger aus
  0189 (Test S1 vergleicht alle Funktions- und Triggerdefinitionen).
- Zulässiger Weg (Tests X2, X3): `tax_receipts_book` bucht mehrere Tage in einer Anweisung; der Schatten führt jeden
  Tag ab dem festen Beginn als Ereignis, frühere Tage im Eröffnungswert. Wiederholung, veralteter Weltstand
  („economy world stale“), künftiger Bemessungszeitpunkt und Quarantäne ändern am Schatten nichts.
- Verweigerte Wege (Test X2): nach der ersten geprüften Buchung scheitern direktes INSERT und UPDATE mit
  „server outdated“, der Schatten bleibt bitgleich. DELETE bleibt möglich (geschieht mit dem Dorf).
- Der frühere Test U3 mit direkten UPDATEs auf `tax_receipts` ist entfallen. X4 prüft Betrag/Tag/Dorf einer Quittung
  nur noch als Handeingriff unter der Marke des geprüften Wegs.
- Alle Tests buchen Steuern über `tax_receipts_book`; die Testdatenbanken laufen dadurch im strengen Modus.

**Sperrreihenfolge Dorfaufgabe ↔ Steuerbuchung – gelöst (Abschlussrunde 05.12.2026, Tests C6–C8).**

*Sperrpfade.* Im Bestand gilt überall: erst die Hochzeitssperre (Advisory-Lock `wedding_lock_key`, 0189), dann eine
Dorfzeile.

| Vorgang | Bestand (ohne 0192) | 0192, erste Fassung | 0192, jetzt |
|---|---|---|---|
| `tax_receipts_book(A)` | Hochzeitssperre A → Quittung (Fremdschlüssel liest Dorfzeile A) | Hochzeitssperre A → **Dorfzeile A** → Schatten | unverändert |
| `abandon_village(A)` | löscht Geldzeilen A → Straßen: Hochzeitssperren A + Partner (aufsteigend) → Dorf | **Dorfzeile A** (erste gelöschte Geldzeile) → Schatten → Hochzeitssperren → Dorf | **Hochzeitssperren A + Partner (aufsteigend)** → Dorfzeile A → Schatten → Straßen (Sperren schon gehalten) → Dorf |
| Kauf, Gabe, Einnahme, Gemeindebau | Dorfzeile(n), nie Hochzeitssperre | unverändert | unverändert |
| Hochzeitsbuchung | Hochzeitssperre, keine Dorfzeile | unverändert | unverändert |

Die erste Fassung von 0192 drehte die Reihenfolge allein in der Dorfaufgabe um (Dorfzeile vor Hochzeitssperre) und
erzeugte damit die Verklemmung gegen die Steuerbuchung desselben Dorfes. **Lösung:** Der Sperr-Trigger nimmt bei einem
DELETE zuerst genau die Hochzeitssperren, die der Archiv-Trigger aus 0189 später ohnehin nimmt – das Dorf und seine
Straßenpartner, in derselben aufsteigenden Reihenfolge –, erst dann die Dorfzeile. Einmal je Transaktion und Dorf.
Geldzeilen löschen im ganzen Schema nur `abandon_village`, `purge_user_data` und die Aufräum-Trigger von 0159 (dort
ohne Dorf, also ohne Sperre); die Änderung berührt deshalb keinen anderen Buchungsweg. An 0189 wird nichts geändert:
der Archiv-Trigger findet seine Sperren bereits vor, Löschgrenze und Archivzeilen entstehen wie bisher (Tests W1, D3,
C6 prüfen die Archivzeile des Nachbarn).

*Nachweis.*

- C6, Schritt für Schritt erzwungen, mit den echten Funktionen: (1) hält die Steuerbuchung ihre Sperren, wartet die
  Dorfaufgabe an der Hochzeitssperre und läuft danach durch; (2) hat die Dorfaufgabe begonnen, wartet die Steuerbuchung
  an der Hochzeitssperre und scheitert danach am fehlenden Dorf (Fremdschlüssel, wie im Bestand) – nichts halb gebucht.
  Gegenprobe im selben Test: mit dem Sperr-Trigger der ersten Fassung verklemmen dieselben Schritte (40P01).
- C7, frei laufend mit parallelen Verbindungen, je 20 Runden: Dorfaufgabe gegen Steuerbuchung desselben Dorfs,
  Steuerbuchung des Nachbarn, Gaben in beide Richtungen, Kauf und Einnahme, neue Straßenentscheidung,
  Hochzeitsabgleich des Nachbarn, zwei Aufgaben um ein Dorf mit dessen Steuerbuchung – **keine Verklemmung** in diesen
  sieben Paaren; die verbleibenden Dörfer stimmen mit dem Bestand überein.

*Was bleibt – und nicht von dieser Lösung kommt.* Die gleichzeitige Aufgabe zweier **benachbarter** Dörfer verklemmt
sich schon im Bestand: jede Aufgabe hält Zeilen (z. B. den Besuch beim Nachbarn), die die Fremdschlüssel-Folgen der
anderen brauchen. Das ist aus PR #117 bekannt und dort bewusst nicht gehärtet. C8 erzwingt den Ablauf: ohne 0192
verklemmt er; dieselbe Schrittfolge lief mit 0192 allein durch (seit 0191 nicht mehr, Abschnitt 0). Frei laufend (C7, 20 Runden mit Dörfern, die sich gegenseitig
besucht und beschenkt haben, beide Aufgaben im selben Augenblick gestartet) trat die Verklemmung auf bei: ohne 0192
3–6, mit 0192 und der ersten Fassung des Sperr-Triggers 11–15, mit 0192 jetzt 7–13 von 20 Runden (neun Läufe,
16.15 und 17.11). 0192 macht diesen
schon bestehenden Fall also **wahrscheinlicher**, weil eine Dorfaufgabe mit Schattenbuchung länger dauert und die
zweite an der Hochzeitssperre wartet, während sie ihre erste Zeile schon hält; die neue Reihenfolge ist dabei etwas
besser als die erste Fassung, nicht schlechter. Im Betrieb setzt der Fall zwei Spieler benachbarter Dörfer voraus, die
im selben Augenblick aufgeben; die Inaktivitätsbereinigung löscht nacheinander. PostgreSQL bricht eine der beiden
Aufgaben ab, sie ist wiederholbar. Beheben ließe er sich nur in `abandon_village`/`purge_user_data` selbst (die
Sperren als erste Anweisung nehmen) – eine Änderung am Bestand, die nicht in diesen PR gehört.

*Verworfen:* (a) die Hochzeitssperre bei JEDER Buchung zuerst nehmen – Gemeindebau-Funktionen halten dann die Dorfzeile
vor der Hochzeitssperre, Verklemmung gegen die Steuerbuchung auf einem häufigen Weg; (b) Hochzeitssperre statt
Dorfzeile als Sperre des Schattens – dieselbe Umkehr in den Gemeindebau-Funktionen; (c) beim Löschen nur die eigene
Hochzeitssperre vorab – zwei benachbarte Aufgaben hielten dann je eine und brauchten die des anderen; (d) das Buchen
gelöschter Zeilen auf das Transaktionsende verschieben – der Kontostand wäre nach einer Löschanweisung nicht mehr
aktuell, mehr Mechanik ohne zusätzlichen Gewinn.

### 3.7 Große Anweisungen: einmal je Anweisung rechnen (Fehler der bisherigen Fassung, behoben)

Befund bei der Integration: Der Buchungs-Trigger projizierte das Dorf bei **jeder Zeile** neu. Eine Anweisung über
viele Zeilen eines Dorfes – genau das tun `abandon_village`, `purge_user_data` und `tax_receipts_book` – kostete
dadurch quadratisch: 1.000 rückdatierte Käufe in einer Anweisung brauchten lokal 310 Sekunden. **Jetzt:** Der
Zeilen-Trigger bucht nur die Ereignisse und merkt je Dorf vor, ab wann neu zu rechnen ist (`dirty_from`,
`derive_dirty`); der Anweisungs-Trigger `zz_money_flush` rechnet jedes berührte Dorf einmal. Am Ende jeder Anweisung
ist der Kontostand aktuell – wie zuvor.

Messung (lokal, ein Dorf, Millisekunden; 16.15 / 17.11):

| Zeilen im Dorf | 3.000 | 10.000 |
|---|---|---|
| eine Anweisung fügt alle Zeilen rückdatiert ein | 814 / 1.023 | 5.556 / 7.012 |
| eine Buchung „jetzt“ | 1,6–2,0 / 1,7–2,3 | 2,5–4,1 / 3,6–5,4 |
| eine rückdatierte Buchung (projiziert alles Spätere) | 51 / 63 | 210 / 261 |
| eine Anweisung löscht alle Zeilen | 854 / 1.069 | 6.154 / 8.810 |
| Dorf löschen (Kaskade) | 224 / 267 | 917 / 1.124 |

(Gemessen mit der Schlussfassung einschließlich der Hochzeitssperren beim Löschen.)

Verbleibend: Innerhalb EINER Anweisung wächst der Aufwand über etwa 10.000 Zeilen eines Dorfes weiter
überproportional (jede Zeile erhöht den Zähler der Kontozeile). Für heutige Dorfgrößen unkritisch;
`01_vorher.sql` meldet die größte Zeilenzahl eines Dorfes.

## 4. Befunde am Bestand (nicht Teil dieser Änderung)

- Der Kassengang ordnet Steuertage mit `created_at + make_interval(days => d)` – abhängig von der Sitzungszeitzone über
  eine Zeitumstellung hinweg. 0192 rechnet mit festen 86.400 Sekunden. Unter UTC stimmen beide überein. **Offen:**
  Lovable bestätigt `SHOW timezone;` = UTC auf Lab und auf Live (Vorprüfung 01 verlangt es und schlägt sonst fehl).
- Ein Überfall setzt einen negativen Stand auf null zurück. Unverändert übernommen (Entscheidung Stephan).

## 5. Tests

`src/lib/variante-c.pg.test.ts` (59 Fälle, echtes PostgreSQL, vollständiges Schema aus allen Journal-Migrationen
einschließlich 0188, 0189 und 0190, danach 0192):

| Gruppe | Inhalt |
|---|---|
| S1–S8 | Schattenbeweis: Vergleich aller Funktions- und Triggerdefinitionen mit/ohne 0192; keine bestehende Funktion nutzt Neues; Triggerreihenfolge je Tabelle und je INSERT/UPDATE/DELETE; Rücknahme stellt das Schema exakt wieder her und lässt 0189 unberührt (dessen Zustandsprüfung 32/32 vorher und nachher, Archiv, Weltstand, Schalter, Quarantäne, Steuerwächter); Rücknahme ist eine Anweisung, wiederholbar, Wiedereinspielen möglich; Wiederholungsschutz (zweiter Lauf tut nichts, Teilzustand bricht ab); Prüfpakete und Zustandsprüfung passen zur Datei; der installierte drizzle-Migrator spielt 0192 aus dem Stand von 0190 ein und registriert sie (S8) |
| D1–D3 | Differential gegen `village_balance` / `village_balance_walk` / `civic_cash_from` auf Zufallshistorien über alle zwölf Buchungswege – über die Trigger, über die Übernahme von Altbestand, und mit Straßen, Archiv und aufgegebenem Dorf; jeweils mit rückdatierten Buchungen danach |
| T/G | Fälle der Gegenprüfung: Deckel, Truhenstufen, gleiche Zeitpunkte, Rückdatierung, Storno, Suffix-Minimum, Überfall-Untergrenze, zwei Dörfer |
| U1–U5 | UPDATE und DELETE: `gifts`, `referrals`, neun weitere Tabellen, Gebäudekäufe mit Fernwirkung, Aufgeben eines Dorfes – Sperren, Storno, Projektion |
| W1–W2 | Hochzeiten und Straßenarchiv: Vergangenheit behält den Bonus, Zukunft verliert ihn |
| X1–X4 | Steuerquittungen: Triggerreihenfolge, `tax_receipts_book`, Ablehnung der alten Wege im strengen Modus, Weltstand, Handeingriff |
| B1 | große Anweisungen: einmal je Anweisung gerechnet, nichts bleibt vorgemerkt |
| I1–I2 | Idempotenz; Abbruch mitten in der Transaktion und Wiederanlauf |
| P1–P6 | False Negatives der alten Probe; Prüffrequenz; fällige Probe ohne Befund |
| K1–K2 | Schlüssel abgeleiteter Ereignisse; wann die Listen gelesen werden |
| C1–C8 | Konkurrenz mit echten parallelen Verbindungen: ein Dorf, Gaben A↔B, erzwungene Fremdschlüssel-Verklemmung (alt verklemmt, neu nicht), gemischter Betrieb, Übernahme unter Last; Dorfaufgabe gegen Steuerbuchung in beiden Reihenfolgen mit Gegenprobe (C6), Dorfaufgabe gegen jeden anderen Buchungsweg (C7), benachbarte Aufgaben ohne und mit 0192 (C8) |
| R1 | Rechte |

Ausführen: `BUILD_MAIL_TEST_PG=postgres://… npx vitest run src/lib/variante-c.pg.test.ts` (Sitzungszeitzone UTC setzt
der Test selbst). Die Fachwächter sind in den Testdatenbanken abgeschaltet, damit Zeitpunkte und Beträge frei wählbar
sind. Eingeschaltet bleiben: die Trigger von 0192, der Steuerwächter und der Archiv-Trigger aus 0189, in Gruppe U die
Aufräum-Trigger von 0159.

Ergebnisse vom 05.12.2026, Abschlussrunde (lokal; Server- und Sitzungszeitzone UTC; Basis `main` 61f942c).
Migrationsweg: jede Journal-Datei bis 0190 als eine Anweisung, danach 0192 (`full-schema.testkit.ts`); in Test S8 und
in `migration-atomar-0188-0189.pg.test.ts` über den installierten drizzle-Migrator.

| Lauf | PostgreSQL 16.15 (Ubuntu-Paket) | PostgreSQL 17.11 (Binärpaket `@embedded-postgres`) |
|---|---|---|
| `variante-c.pg.test.ts` | 59 von 59 | 59 von 59 |
| gesamte Suite, Branch | 2.820 von 2.821 | 2.819 von 2.821 |
| gesamte Suite, `main` | 2.759 von 2.762 | 2.758 von 2.762 |
| Prüfpakete 01 vorher / 02 nachher / 04 Zustand | 17 von 17 / 22 von 22 / 34 von 34 | 17 von 17 / 22 von 22 / 34 von 34 |
| Migration: erster Lauf, zweiter Lauf (tut nichts), Teilzustand (bricht ab), Rücknahme, Wiedereinspielen | bestanden | bestanden |

Der Branch hat 59 Fälle mehr als `main`; dort scheitern zusätzlich F2 und D1. Die beiden auf `main` roten Tests F2 und D1 in
`migration-atomar-0188-0189.pg.test.ts` sind in diesem PR auf den Stand mit 0190 gebracht (191 Journal-Einträge bis
0190, vier registrierte Migrationen); die Migrator-Läufe dieser Datei lesen das Journal bis 0190, damit spätere
Migrationen den Nachweis für 0188/0189 nicht verändern. Die Datei besteht mit dieser Änderung auch auf `main` (17 von
17). Ihr Aufräum-Hook hat ein eigenes Zeitlimit bekommen: das Löschen der Testdatenbanken lief unter Last einmal in
das Standardlimit von zehn Sekunden (alle Fälle bestanden, die Datei galt trotzdem als fehlgeschlagen; auf `main`
mit 17.11 ebenfalls beobachtet). Verbleibende Fehlschläge, beide **auf `main` ebenso** und hier nicht angefasst:

- `paket-c.pg.test.ts` C-R: Objekte späterer Migrationen ohne Eintrag im Änderungsverzeichnis (auf `main` 38; mit
  0192 kommen dessen Objekte hinzu, 61). Gehört in eine eigene Bereinigung.
- nur auf 17.11: `g0-platzierung.pg.test.ts` M1 – eine Liste kommt in anderer Reihenfolge zurück (Sortierung der
  Testdatenbank); Ursache nicht weiter untersucht.

`tsc --noEmit` ohne Befund; `eslint` für die Testdatei ohne Befund.

Nicht getestet / nicht ausführbar gewesen: keine Ausführung gegen Lab oder Live (kein Datenbankzugriff); keine
Lastmessung unter realer Parallelität; Messwerte nur lokal; der Lovable-Migrationsworker selbst wurde nicht benutzt
(Migrationsweg der Tests: jede Journal-Datei als eine Anweisung über eine Verbindung, wie `full-schema.testkit.ts`).

## 6. Einspielen und Rücknahme (Lovable, erst nach Freigabe)

Die Migrationsdatei ist **eine Anweisung** (ein `DO`-Block, der den eigentlichen Text ausführt) – unteilbar, auch wenn
das ausführende Werkzeug keine Transaktion öffnet (Grund und Verfahren: PR #121). Wiederholungsschutz nach demselben
Verfahren wie 0189: eine Zustandsabfrage vergleicht 34 Stellen mit ihrer erwarteten Fassung (2 Tabellen, 20 neue
Funktionen, 4 Trigger, 8 umgestellte Funktionen). 34 passen → nichts tun; keine neue Stelle vorhanden → ausführen;
alles andere → Abbruch mit Befund. Voraussetzung: 0188, 0189 und 0191 liegen vollständig vor (wird geprüft; zu 0191
siehe Abschnitt 0).

1. `docs/sql/0192/01_vorher.sql` (nur lesend) – jede `pruefung` muss `ok = true` zeigen.
2. Migration `0192_variante_c_schattenbetrieb.sql` einspielen (über den regulären Migrationsweg, als eine Anweisung).
3. `docs/sql/0192/02_nachher.sql` (nur lesend); bei unklarem Ausgang jederzeit `docs/sql/0192/04_zustand.sql`
   (nur lesend, dieselbe Abfrage wie in der Migration).
4. Auf Lab zuerst; Live erst nach eigener Freigabe.
5. Beobachtung: `select * from public.money_verify(<seed>)` liefert für ein Dorf keine Zeile, wenn Schatten und
   Bestand übereinstimmen.

### Rücknahme

`docs/sql/0192/03_ruecknahme.sql` – ebenfalls **eine Anweisung**: entfernt die drei Trigger je Tabelle, stellt
`tax_spend_lock` und die sieben Funktionen im Wortlaut wieder her (`FOR UPDATE`), legt `a_tax_spend_lock` wieder auf
die fünf Ausgabentabellen und löscht die zwei neuen Tabellen samt Funktionen. Fachdaten werden nicht berührt; die
Schattendaten gehen verloren (sie sind vollständig aus den Quellen ableitbar).

**0189 bleibt unberührt.** Das Skript nennt kein Objekt aus 0188/0189 (Test S6 prüft den Text) und ändert keines
(Test S4): Straßenarchiv mit Inhalt, Weltstand-Marken, `economy_sync_state.strict_since`, Quarantänen, Steuerwächter,
`tax_receipts_book` und die Hochzeitsbuchungswege sind danach bitgleich; die Zustandsprüfung von 0189 meldet vorher
wie nachher 32 von 32; eine direkte Steuerquittung wird weiter mit „server outdated“ verweigert, der geprüfte Weg
bucht. Reihenfolge bei mehreren Rücknahmen: erst 0192, dann – falls überhaupt – 0189 nach dessen eigenen Skripten.

Wiederholbar: ein zweiter Lauf und ein Lauf in einer Datenbank ohne 0192 ändern nichts; 0192 lässt sich danach erneut
einspielen (Test S6).

Grenze: Das Skript gilt für den Schemastand von 0192. Ändert eine spätere Migration die Sperranweisung einer der
sieben Funktionen, bricht es mit Meldung ab und muss angepasst werden.

### Rücknahme und Drizzle-Journal

**Wie drizzle entscheidet (Tatsache, `drizzle-orm/pg-core/dialect.js`, `migrate`):** Es liest aus
`drizzle.__drizzle_migrations` nur den **jüngsten** Eintrag (`order by created_at desc limit 1`) und spielt jede Datei
ein, deren `when` im Journal größer ist. Hashes werden geschrieben, aber nicht verglichen. Es gibt keine
Rückwärtsmigration.

Daraus folgt für einen bereits eingetragenen Lauf von 0192 auf Lab oder Live:

1. **Den Journal-Eintrag nie löschen oder ändern.** Ist 0192 der jüngste Eintrag und wird er gelöscht, spielt der
   nächste Migrationslauf 0192 stillschweigend wieder ein. Ist er nicht der jüngste, bewirkt das Löschen nichts, außer
   dass das Journal nicht mehr zeigt, was gelaufen ist.
2. **Sofortmaßnahme (Störung):** Lovable führt `03_ruecknahme.sql` von Hand aus. Die Datenbank ist danach auf dem Stand
   ohne 0192; der Journal-Eintrag bleibt stehen. Folgemigrationen laufen normal weiter (ihr `when` ist größer).
   In diesem Zwischenstand weicht die Datenbank vom Repository ab – eine neu aus dem Repository gebaute Datenbank
   hätte 0192. Deshalb folgt Schritt 3.
3. **Dauerhaft und nachvollziehbar – Rücknahme als Folgemigration:** `03_ruecknahme.sql` wird unverändert (eine
   Anweisung) als neue Migration mit der nächsten Nummer und größerem `when` ins Repository gelegt (eigener
   PR, eigene Freigabe). Auf einer Datenbank, in der Schritt 2 schon lief, ändert sie nichts; auf jeder anderen nimmt
   sie 0192 zurück; eine neu gebaute Datenbank durchläuft 0192 und die Rücknahme und endet auf demselben Stand. Das
   Journal bleibt lückenlos und nur anfügend. Ohne Störung kann Schritt 2 entfallen.
4. **Wieder einspielen:** als weitere neue Migration mit neuer Nummer (Inhalt von 0192). Die Sperre gegen doppeltes
   Einspielen prüft das Vorhandensein der Tabellen, nicht das Journal, und lässt das nach einer Rücknahme zu (Test S6).
   Nicht: die Datei 0192 von Hand erneut ausführen – dann stünde im Journal ein Lauf, in der Datenbank zwei.
5. **Nachweis:** `02_nachher.sql` zeigt nach einer Rücknahme erwartungsgemäß Fehlschläge; `01_vorher.sql` zeigt bis auf
   die Journal-Zeile („0192 noch nicht im Journal“ = false, weil der Eintrag bewusst stehen bleibt) wieder alles ok.

**Nicht verifiziert:** Ob Lovables Einspielweg genau der drizzle-Migrator ist. Das Live-Journal trägt nach den
früheren Prüfpaketen Hash und Zeitstempel im drizzle-Format; ob Lovable zusätzlich Hashes vergleicht, ist aus dem
Repository nicht ersichtlich. Vor dem ersten Einspielen von Lovable bestätigen lassen. Schritt 3 ist in beiden Fällen
richtig, weil er nur anfügt.

## 7. Offene Risiken

- **Gleichzeitige Aufgabe zweier benachbarter Dörfer (3.6):** Verklemmung des Bestands (PR #117), durch 0192
  wahrscheinlicher, von PostgreSQL erkannt, wiederholbar. Die Verklemmung Dorfaufgabe ↔ Steuerbuchung ist gelöst.
- **Zeitzone:** Voraussetzung bleibt UTC als Sitzungszeitzone der Datenbank (Abschnitt 4); `01_vorher.sql` verlangt
  sie und schlägt sonst fehl. Auf Lab und Live noch nicht bestätigt.
- **Nicht fehlerisoliert:** Ein Fehler in den neuen Triggern bricht die auslösende Buchung ab – auch eine
  Steuerbuchung über `tax_receipts_book` oder das Aufgeben eines Dorfes. Gewollt (kein stilles Auseinanderlaufen),
  aber der Hauptgrund, zuerst auf Lab zu beobachten.
- **Erste Berührung** eines großen Dorfs übernimmt dessen ganze Historie in der Transaktion der Buchung (einmalig).
- **Einnahmen und Steuerquittungen nehmen jetzt die Dorfsperre:** kurze Wartezeiten bei gleichzeitigen Vorgängen
  desselben Dorfs sind möglich.
- **Sehr große Anweisungen** (über etwa 10.000 Zeilen eines Dorfes) werden überproportional langsamer (3.7).
- **Nicht gegen Lab/Live und nicht über den Lovable-Migrationsworker getestet;** 17.11 lokal mit einem Binärpaket,
  nicht mit der Produktionsinstallation (Erweiterungen, Rollen und Einstellungen dort können abweichen).
- Die Messwerte in 3.1 stammen vom 04.12. (vor der Umstellung auf das Rechnen je Anweisung); die Größenordnung der
  Probe gilt weiter, die Buchungszeiten stehen aktuell in 3.7.
