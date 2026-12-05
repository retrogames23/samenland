# Variante C – Migration A (0191): Schattenbetrieb

Stand: 05.12.2026 · Basis: `main` 132eb6d (mit 0188 Steingrube, 0189 Straßenarchiv/Wirtschaftsintegrität, 0190) · Status: **vorbereitet, NICHT eingespielt**. Einspielen, Merge und Publish
nur nach Stephans Freigabe; Einspielen auf Live ausschließlich durch Lovable.

## 1. Was der Schattenbetrieb ist

Migration 0191 legt das neue Geldmodell **neben** das bestehende. Die Fachtabellen (Käufe, Gaben, Steuerbelege …)
bleiben die Quelle. Trigger auf den zwölf Geldtabellen führen daraus ein Ereignisbuch (`village_money_events`) und
einen fortgeschriebenen Kontostand (`village_accounts`) mit. **Kein Lesepfad wird umgestellt:** `village_balance`,
`village_balance_walk`, `civic_cash_from` und alle Wächter rechnen unverändert mit dem Kassengang von 0118. Was das
Spiel anzeigt und was es erlaubt oder ablehnt, bleibt gleich. Der Schatten dient dazu, das neue Modell unter echter
Last gegen den Bestand zu vergleichen (`money_verify`), bevor irgendetwas davon abhängt.

Nicht Bestandteil: Migration B (Umschaltung der Lesefunktionen), Marktfunktionen, neues Geschenk-RPC.
Produktentscheidungen zum Dorfmarkt werden hier nicht berührt.

Nummer: **0191** (bis 04.12. als 0188 geführt; 0188–0190 sind auf `main` inzwischen andere Migrationen und bleiben
unverändert). Form: **eine Anweisung** mit strengem Wiederholungsschutz, wie 0188 und 0189 seit PR #121 (Abschnitt 6).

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
| `tax_spend_lock()` (neu geschrieben) | dc1b0f27578d7bdfaaf480accc20572a | b78950df8206da8f3cc4af18367ed862 |
| `resource_ledger_guard()` | fd66c311bbd9f70674b122c090008e33 | 9c9c3b76ad1bd87c58b20924e2f9ecd8 |
| `ratsbuch_refresh_at(uuid,date)` | 7d453119522e934371a8253f9ee45fa3 | 67b59cb8b48c5739ca8c270b4dd8620e |
| `civic_open(uuid,text,integer)` | 578a8c3f58d1f914ab98002db19b13e3 | 115f5d346e3987388d3821de5e98877a |
| `resource_refresh_try(uuid,date)` | e6b3324e0b6746f2fa4efddeec531c21 | d73a7834c58d13aac21d7a9c4b361051 |
| `civic_raise_budget_v2(uuid,text,integer,integer)` | 04191060f2bef7d7ba66a4661c2675a6 | ba40811f43002bd9e5b9e8c68978e9a0 |
| `stift_enter(uuid,text,integer)` | 912c519e1094c2d610cbfd2ab449e93c | 3ec3198e7b96df40adf30d1802486c10 |
| `civic_place(uuid,text)` | bdf47696f9ac35e9d6159d36668c0b4a | 5a585c649f5db349b219ebcb2687fd26 |

Die Rumpf-Hashes wurden am 05.12.2026 gegen das Schema von `main` 132eb6d neu geprüft (PostgreSQL 16.15 und 17.11):
alle acht unverändert gegenüber a7aecfd – 0188 ändert nur `move_price`, 0189 keine dieser Funktionen.

Die zweite Sperre in `civic_raise_budget_v2` (auf `civic_stages`) bleibt unverändert. Andere Funktionen mit
`FOR UPDATE` auf anderen Tabellen (`build_mail_claim`, `civic_deposit_price`, `civic_day`, `stift_row_price`,
`stift_deposit`, `stift_close`) werden nicht berührt. Test S1 vergleicht die Definitionen ALLER Funktionen des Schemas
mit und ohne 0191: geändert sind genau diese acht, die sieben umgeschriebenen ausschließlich in der einen Klausel.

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
   Eröffnungswert gleich bleiben, sperrt nichts und bucht nichts (wie vor 0191, als UPDATE gar keinen Sperr-Trigger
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
  zurückgenommen). Der Wächter ist unverändert und eingeschaltet; 0191 ändert keine Funktion und keinen Trigger aus
  0189 (Test S1 vergleicht alle Funktions- und Triggerdefinitionen).
- Zulässiger Weg (Tests X2, X3): `tax_receipts_book` bucht mehrere Tage in einer Anweisung; der Schatten führt jeden
  Tag ab dem festen Beginn als Ereignis, frühere Tage im Eröffnungswert. Wiederholung, veralteter Weltstand
  („economy world stale“), künftiger Bemessungszeitpunkt und Quarantäne ändern am Schatten nichts.
- Verweigerte Wege (Test X2): nach der ersten geprüften Buchung scheitern direktes INSERT und UPDATE mit
  „server outdated“, der Schatten bleibt bitgleich. DELETE bleibt möglich (geschieht mit dem Dorf).
- Der frühere Test U3 mit direkten UPDATEs auf `tax_receipts` ist entfallen. X4 prüft Betrag/Tag/Dorf einer Quittung
  nur noch als Handeingriff unter der Marke des geprüften Wegs.
- Alle Tests buchen Steuern über `tax_receipts_book`; die Testdatenbanken laufen dadurch im strengen Modus.

**Sperrreihenfolge – ein neues, seltenes Restrisiko (Test C6).** `tax_receipts_book` nimmt erst die Hochzeitssperre
(Advisory-Lock aus 0189), dann – neu durch 0191 – die Dorfzeile. Das Aufgeben eines Dorfes nimmt – neu durch 0191 –
mit der ersten gelöschten Geldzeile die Dorfzeile und danach beim Löschen der Straßen die Hochzeitssperre. Treffen
beide für **dasselbe** Dorf im selben Augenblick zusammen, erkennt PostgreSQL die Verklemmung und bricht eine Seite ab
(40P01); die andere läuft durch, nichts bleibt halb gebucht. Vor 0191 gab es diese Verklemmung nicht. Praktisch heißt
das: der Spieler gibt sein Dorf auf, während genau dann der Kassenabgleich desselben Dorfes Steuern bucht – einer der
beiden Aufrufe scheitert und kann wiederholt werden. Geprüfte Alternativen (Hochzeitssperre im Sperr-Trigger zuerst
nehmen; Advisory-Lock statt Dorfzeile) verlagern das Problem auf häufigere Paare (Gemeindebau gegen Steuerbuchung
bzw. zwei benachbarte Löschungen) und wurden deshalb verworfen. Entscheidung, ob das so bleiben darf: Stephan.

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
| eine Anweisung fügt alle Zeilen rückdatiert ein | 791 / 1.111 | 5.646 / 7.253 |
| eine Buchung „jetzt“ | 1,5–2,3 / 1,7–2,7 | 2,9–4,7 / 3,9–6,0 |
| eine rückdatierte Buchung (projiziert alles Spätere) | 52 / 63 | 213 / 267 |
| eine Anweisung löscht alle Zeilen | 873 / 1.042 | 7.088 / 8.451 |
| Dorf löschen (Kaskade) | 218 / 254 | 920 / 756 |

Verbleibend: Innerhalb EINER Anweisung wächst der Aufwand über etwa 10.000 Zeilen eines Dorfes weiter
überproportional (jede Zeile erhöht den Zähler der Kontozeile). Für heutige Dorfgrößen unkritisch;
`01_vorher.sql` meldet die größte Zeilenzahl eines Dorfes.

## 4. Befunde am Bestand (nicht Teil dieser Änderung)

- Der Kassengang ordnet Steuertage mit `created_at + make_interval(days => d)` – abhängig von der Sitzungszeitzone über
  eine Zeitumstellung hinweg. 0191 rechnet mit festen 86.400 Sekunden. Unter UTC stimmen beide überein. **Offen:**
  Lovable bestätigt `SHOW timezone;` = UTC auf Live (Vorprüfung 01 prüft es).
- Ein Überfall setzt einen negativen Stand auf null zurück. Unverändert übernommen (Entscheidung Stephan).

## 5. Tests

`src/lib/variante-c.pg.test.ts` (56 Fälle, echtes PostgreSQL, vollständiges Schema aus allen Journal-Migrationen
einschließlich 0188, 0189 und 0190, danach 0191):

| Gruppe | Inhalt |
|---|---|
| S1–S7 | Schattenbeweis: Vergleich aller Funktions- und Triggerdefinitionen mit/ohne 0191; keine bestehende Funktion nutzt Neues; Triggerreihenfolge je Tabelle und je INSERT/UPDATE/DELETE; Rücknahme stellt das Schema exakt wieder her und lässt 0189 unberührt (dessen Zustandsprüfung 32/32 vorher und nachher, Archiv, Weltstand, Schalter, Quarantäne, Steuerwächter); Rücknahme ist eine Anweisung, wiederholbar, Wiedereinspielen möglich; Wiederholungsschutz (zweiter Lauf tut nichts, Teilzustand bricht ab); Prüfpakete und Zustandsprüfung passen zur Datei |
| D1–D3 | Differential gegen `village_balance` / `village_balance_walk` / `civic_cash_from` auf Zufallshistorien über alle zwölf Buchungswege – über die Trigger, über die Übernahme von Altbestand, und mit Straßen, Archiv und aufgegebenem Dorf; jeweils mit rückdatierten Buchungen danach |
| T/G | Fälle der Gegenprüfung: Deckel, Truhenstufen, gleiche Zeitpunkte, Rückdatierung, Storno, Suffix-Minimum, Überfall-Untergrenze, zwei Dörfer |
| U1–U5 | UPDATE und DELETE: `gifts`, `referrals`, neun weitere Tabellen, Gebäudekäufe mit Fernwirkung, Aufgeben eines Dorfes – Sperren, Storno, Projektion |
| W1–W2 | Hochzeiten und Straßenarchiv: Vergangenheit behält den Bonus, Zukunft verliert ihn |
| X1–X4 | Steuerquittungen: Triggerreihenfolge, `tax_receipts_book`, Ablehnung der alten Wege im strengen Modus, Weltstand, Handeingriff |
| B1 | große Anweisungen: einmal je Anweisung gerechnet, nichts bleibt vorgemerkt |
| I1–I2 | Idempotenz; Abbruch mitten in der Transaktion und Wiederanlauf |
| P1–P6 | False Negatives der alten Probe; Prüffrequenz; fällige Probe ohne Befund |
| K1–K2 | Schlüssel abgeleiteter Ereignisse; wann die Listen gelesen werden |
| C1–C6 | Konkurrenz mit echten parallelen Verbindungen: ein Dorf, Gaben A↔B, erzwungene Fremdschlüssel-Verklemmung (alt verklemmt, neu nicht), gemischter Betrieb, Übernahme unter Last, Aufgeben gegen Steuerbuchung (Restrisiko 3.6) |
| R1 | Rechte |

Ausführen: `BUILD_MAIL_TEST_PG=postgres://… npx vitest run src/lib/variante-c.pg.test.ts` (Sitzungszeitzone UTC setzt
der Test selbst). Die Fachwächter sind in den Testdatenbanken abgeschaltet, damit Zeitpunkte und Beträge frei wählbar
sind. Eingeschaltet bleiben: die Trigger von 0191, der Steuerwächter und der Archiv-Trigger aus 0189, in Gruppe U die
Aufräum-Trigger von 0159.

Ergebnisse vom 05.12.2026 (lokal; Server- und Sitzungszeitzone UTC; Basis `main` 132eb6d). Migrationsweg: jede
Journal-Datei bis 0190 als eine Anweisung, danach 0191 (`full-schema.testkit.ts`); in `migration-atomar-…` Test D1
zusätzlich über den installierten drizzle-Migrator.

| Lauf | PostgreSQL 16.15 (Ubuntu-Paket) | PostgreSQL 17.11 (Binärpaket `@embedded-postgres`) |
|---|---|---|
| `variante-c.pg.test.ts` | 56 von 56 | 56 von 56 |
| gesamte Suite, Branch | 2.775 von 2.778 | 2.774 von 2.778 |
| gesamte Suite, `main` | 2.719 von 2.722 | 2.718 von 2.722 |
| Prüfpakete 01 vorher / 02 nachher / 04 Zustand | 17 von 17 / 22 von 22 / 34 von 34 | 17 von 17 / 22 von 22 / 34 von 34 |
| Migration: erster Lauf, zweiter Lauf (tut nichts), Teilzustand (bricht ab), Rücknahme, Wiedereinspielen | bestanden | bestanden |

Die Differenz zwischen Branch und `main` sind auf beiden Versionen genau die 56 Fälle dieser Datei. Alle Fehlschläge
bestehen **auf `main` ebenso** und sind hier nicht angefasst:

- `paket-c.pg.test.ts` C-R: Objekte späterer Migrationen ohne Eintrag im Änderungsverzeichnis (auf `main` 38; mit
  0191 kommen dessen Objekte hinzu, 61).
- `migration-atomar-0188-0189.pg.test.ts` F2 und D1: erwarten genau 190 Journal-Einträge bzw. drei registrierte
  Migrationen; seit Commit 3154ba3 (0190) sind es auf `main` 191 bzw. vier.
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
alles andere → Abbruch mit Befund. Voraussetzung: 0188 und 0189 liegen vollständig vor (wird geprüft).

1. `docs/sql/0191/01_vorher.sql` (nur lesend) – jede `pruefung` muss `ok = true` zeigen.
2. Migration `0191_variante_c_schattenbetrieb.sql` einspielen (über den regulären Migrationsweg, als eine Anweisung).
3. `docs/sql/0191/02_nachher.sql` (nur lesend); bei unklarem Ausgang jederzeit `docs/sql/0191/04_zustand.sql`
   (nur lesend, dieselbe Abfrage wie in der Migration).
4. Auf Lab zuerst; Live erst nach eigener Freigabe.
5. Beobachtung: `select * from public.money_verify(<seed>)` liefert für ein Dorf keine Zeile, wenn Schatten und
   Bestand übereinstimmen.

### Rücknahme

`docs/sql/0191/03_ruecknahme.sql` – ebenfalls **eine Anweisung**: entfernt die drei Trigger je Tabelle, stellt
`tax_spend_lock` und die sieben Funktionen im Wortlaut wieder her (`FOR UPDATE`), legt `a_tax_spend_lock` wieder auf
die fünf Ausgabentabellen und löscht die zwei neuen Tabellen samt Funktionen. Fachdaten werden nicht berührt; die
Schattendaten gehen verloren (sie sind vollständig aus den Quellen ableitbar).

**0189 bleibt unberührt.** Das Skript nennt kein Objekt aus 0188/0189 (Test S6 prüft den Text) und ändert keines
(Test S4): Straßenarchiv mit Inhalt, Weltstand-Marken, `economy_sync_state.strict_since`, Quarantänen, Steuerwächter,
`tax_receipts_book` und die Hochzeitsbuchungswege sind danach bitgleich; die Zustandsprüfung von 0189 meldet vorher
wie nachher 32 von 32; eine direkte Steuerquittung wird weiter mit „server outdated“ verweigert, der geprüfte Weg
bucht. Reihenfolge bei mehreren Rücknahmen: erst 0191, dann – falls überhaupt – 0189 nach dessen eigenen Skripten.

Wiederholbar: ein zweiter Lauf und ein Lauf in einer Datenbank ohne 0191 ändern nichts; 0191 lässt sich danach erneut
einspielen (Test S6).

Grenze: Das Skript gilt für den Schemastand von 0191. Ändert eine spätere Migration die Sperranweisung einer der
sieben Funktionen, bricht es mit Meldung ab und muss angepasst werden.

### Rücknahme und Drizzle-Journal

**Wie drizzle entscheidet (Tatsache, `drizzle-orm/pg-core/dialect.js`, `migrate`):** Es liest aus
`drizzle.__drizzle_migrations` nur den **jüngsten** Eintrag (`order by created_at desc limit 1`) und spielt jede Datei
ein, deren `when` im Journal größer ist. Hashes werden geschrieben, aber nicht verglichen. Es gibt keine
Rückwärtsmigration.

Daraus folgt für einen bereits eingetragenen Lauf von 0191 auf Lab oder Live:

1. **Den Journal-Eintrag nie löschen oder ändern.** Ist 0191 der jüngste Eintrag und wird er gelöscht, spielt der
   nächste Migrationslauf 0191 stillschweigend wieder ein. Ist er nicht der jüngste, bewirkt das Löschen nichts, außer
   dass das Journal nicht mehr zeigt, was gelaufen ist.
2. **Sofortmaßnahme (Störung):** Lovable führt `03_ruecknahme.sql` von Hand aus. Die Datenbank ist danach auf dem Stand
   ohne 0191; der Journal-Eintrag bleibt stehen. Folgemigrationen laufen normal weiter (ihr `when` ist größer).
   In diesem Zwischenstand weicht die Datenbank vom Repository ab – eine neu aus dem Repository gebaute Datenbank
   hätte 0191. Deshalb folgt Schritt 3.
3. **Dauerhaft und nachvollziehbar – Rücknahme als Folgemigration:** `03_ruecknahme.sql` wird unverändert (eine
   Anweisung) als neue Migration mit der nächsten Nummer und größerem `when` ins Repository gelegt (eigener
   PR, eigene Freigabe). Auf einer Datenbank, in der Schritt 2 schon lief, ändert sie nichts; auf jeder anderen nimmt
   sie 0191 zurück; eine neu gebaute Datenbank durchläuft 0191 und die Rücknahme und endet auf demselben Stand. Das
   Journal bleibt lückenlos und nur anfügend. Ohne Störung kann Schritt 2 entfallen.
4. **Wieder einspielen:** als weitere neue Migration mit neuer Nummer (Inhalt von 0191). Die Sperre gegen doppeltes
   Einspielen prüft das Vorhandensein der Tabellen, nicht das Journal, und lässt das nach einer Rücknahme zu (Test S6).
   Nicht: die Datei 0191 von Hand erneut ausführen – dann stünde im Journal ein Lauf, in der Datenbank zwei.
5. **Nachweis:** `02_nachher.sql` zeigt nach einer Rücknahme erwartungsgemäß Fehlschläge; `01_vorher.sql` zeigt bis auf
   die Journal-Zeile („0191 noch nicht im Journal“ = false, weil der Eintrag bewusst stehen bleibt) wieder alles ok.

**Nicht verifiziert:** Ob Lovables Einspielweg genau der drizzle-Migrator ist. Das Live-Journal trägt nach den
früheren Prüfpaketen Hash und Zeitstempel im drizzle-Format; ob Lovable zusätzlich Hashes vergleicht, ist aus dem
Repository nicht ersichtlich. Vor dem ersten Einspielen von Lovable bestätigen lassen. Schritt 3 ist in beiden Fällen
richtig, weil er nur anfügt.

## 7. Offene Risiken

- **Sperrreihenfolge (3.6):** Dorf aufgeben gegen gleichzeitige Steuerbuchung desselben Dorfes – neu durch 0191,
  selten, von PostgreSQL erkannt (eine Seite scheitert und ist wiederholbar). Entscheidung Stephan.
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
