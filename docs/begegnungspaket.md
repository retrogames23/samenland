# Begegnungspaket – Obergrenze, neue Wachstumsantworten, Rohstoffantworten

Vorbereitet am 02.12.2026 auf dem Branch `claude/begegnungspaket`, Migration 0184 mit Begleitmigration 0185.
Freigabe: Stephan, 02.12.2026 (A, B, C). Analyse und Rohdaten: Branch `claude/begegnungsboni`,
`docs/begegnungsboni/`.

## Aktueller Stand (06.12.2026)

Dieser Abschnitt ist der aktuelle Stand. Alles darunter ist der Text aus der Vorbereitung und beschreibt den damaligen
Plan; Abläufe dort sind Historie und werden **nicht erneut ausgeführt**.

| Frage | Stand | Beleg |
|---|---|---|
| Im Repository vorhanden | ja: 0184 und Begleitmigration 0185 | `drizzle/migrations/` |
| Lauf ausgelöst | ja, am 02.12.2026 um 18:34 UTC | Lovable-Commit `703ebc7` „Begleitmigration 0186: freigegebenen Migrationslauf 0180–0186 ausgelöst“ |
| In der Produktion ausgeführt | ja | `encounter_pack_since` und `encounter_resources` stehen im Leseexport der Produktion vom 06.12.2026; `AGENTS.md` hält fest, dass die Datei „live“ gelaufen ist |
| Im Produktionsjournal registriert | nicht einzeln belegt | ein Journalauszug mit Hash liegt im Repository nicht vor; vor dem Lauf von 0193 am 06.12.2026 stand laut Lovables Vorprüfung keine andere Migration aus |
| Datei nachträglich verändert | ja, am 04.12.2026 (Commit `f31f94c`, Besitzerprüfung der Stichtagssperre) – nach dem Lauf | `git log` der Datei |
| Nachkontrolle (`02_nachher.sql`), Prüfschritte im Spiel, Veröffentlichung des Codes | im Repository nicht dokumentiert | hier weder als erledigt noch als offen behauptet |

**Nicht erneut einspielen.** Die Datei wurde nach dem Lauf geändert; die Produktion hat die Fassung vom 02.12.2026 ausgeführt und führt die
heutige nicht aus. Das ist weder eine Reparatur noch eine erneute Ausführung, und das Journal wird deswegen nicht angefasst.
Beide Stichtage (Lab 03.12., öffentlich 04.12.2026) sind vorbei. Ablauf von Migrationen über Lovable: `docs/lovable-datenbankmigrationen.md`.

---

## Was das Paket tut

Alles hängt an einem Schalter je Karte (`encounter_pack_since` ↔ `encounterPackSince`). Stichtage, von Stephan am
02.12.2026 entschieden:

- **öffentliche Karten: 04.12.2026 00:00 UTC** (01:00 Uhr deutscher Zeit) – derselbe Zeitpunkt wie der öffentliche
  Start der neuen Wirtschaft (P6, Migration 0182, `economy-since.ts`);
- **lab: 03.12.2026 00:00 UTC** – die Lab-Ausnahme: einen Tag früher, damit das Paket vor dem öffentlichen Start im
  Lab geprüft werden kann.

Migration, Code, Prüfpaket, Tests und Dokumentation tragen dieselben Werte; Änderungen nur gemeinsam. Vor dem Stichtag
einer Karte verhält sich dort jede Begegnung wie bisher.

**Lab-Ausnahme beim Einspielen:** Wird 0184 erst nach dem Lab-Stichtag eingespielt, gilt das Paket im Lab ab dem
Einspielen. Rückwirkend entsteht dabei nichts, weil nur bezahlte Antworten zählen und vor dem Einspielen keine bezahlt
sein kann. Nach dem **öffentlichen** Stichtag bricht die Migration in einer Datenbank mit öffentlichen Dörfern ab.

Von Stephan am 02.12.2026 ausdrücklich bestätigt: Vom 03.12.2026 00:00 UTC bis unmittelbar vor dem 04.12.2026 00:00 UTC
darf 0184 auch dann eingespielt werden, wenn öffentliche Dörfer existieren (die Live-Datenbank enthält Lab- und
öffentliche Dörfer zugleich); öffentliche Dörfer bleiben bis zum 04.12.2026 00:00 UTC unverändert. Tests: G1
(Abbruch nach dem öffentlichen Stichtag; nur Lab-Dörfer) und G2 (Einspielen im Fenster mit Lab- und öffentlichen
Dörfern, mit verschobenen Stichtagen statt Systemzeit) in `src/lib/begegnungspaket.pg.test.ts`.

**A – Obergrenze.** Laufen sechs Wachstumsboni eines Dorfes, ist jede weitere Antwort mit Wachstumsbonus gesperrt:
bezahlte, kostenlose und solche, die Geld bringen – ausdrücklich auch Lichtstube: Reigen, Störer: dulden und Gast: frei.
Ablehnungen und erzählerische Antworten bleiben möglich. Laufende Boni werden nie gekürzt; wer am Stichtag mehr als
sechs hat, behält alle bis zum Ablauf.

**B – drei neue Wachstumsantworten**, je Wachstum +5 % für 3 Tage: Händler „bewirten“ 15 Mark, Jahrmarkt „besuchen“
20 Mark, Ernte „Erntefest“ 20 Mark.

**C – zwei Rohstoffantworten:** Händler „Markt halten“ 60 Mark für 12 Holz und 6 Stein, Jahrmarkt „Stand mieten“
50 Mark für 10 Holz und 5 Stein. Nur bis zur Lagergrenze (der Rest verfällt, die Anzeige sagt es vorher), nur wo Holz
und Stein laufen, nie Ankauf. **Eine gemeinsame Pause von 14 Tagen** je Dorf für Händler und Jahrmarkt; sie beginnt
nur mit einem erfolgreichen, bezahlten Rohstoffgeschäft – nicht mit Ablehnungen, Wachstumsantworten oder anderen
Begegnungen.

**Unverändert:** Preise und Wirkungen der elf bestehenden Boni, Krankheitsmodell, Ratsbuch (Stichtag weiter 2100),
P6-Schalter und -Migration.

## Die beiden bestätigten Details

1. **Sechsergrenze lückenlos.** Datenbank: Der Wächter sperrt jede Antwort, die in der Wirkungstabelle `boon_effects`
   steht; dort stehen alle elf bestehenden und die drei neuen. Gezählt wird mit `active_boons` über dieselbe Tabelle.
   Server: `verifyEncounterChoice` lehnt mit demselben Kriterium ab, bevor gebucht wird. Oberfläche: Die Antwort ist
   gesperrt und nennt den Grund; die Liste der laufenden Boni zeigt „x von 6“. Test: `A1`, `A2`
   (`begegnungspaket.pg.test.ts`), „Obergrenze von sechs“ (`begegnungspaket.test.ts`).
2. **Gemeinsame Pause.** Simulation: ein Zeitstempel je Dorf, gesetzt nur beim erfolgreichen Rohstoffgeschäft, geprüft
   bei Händler und Jahrmarkt (`encounter-sim.ts`, `lastRes`). Umsetzung: Die Datenbank sucht das letzte **bezahlte**
   Rohstoffgeschäft des Dorfes bei beiden Besuchern; ein abgelehntes oder gescheitertes Geschäft hinterlässt keine
   Zeile und startet keine Pause. Test: `C1`, `C2`, `C3`.

## Nichts wirkt rückwirkend

Als Bonus oder Rohstoffgeschäft zählt eine der fünf Paketantworten nur, wenn sie **ab dem Paketzeitpunkt ihrer Karte**
entstanden ist (`created_at >= encounter_pack_since(realm)`) **und** bezahlt wurde (`cost` mindestens der Paketpreis).
Datenbank: `active_boons`, `encounter_resources`; Code: `packCounts`, `boonOf`, `resourcePauseUntil` in
`src/game/encounters.ts`. Keine gespeicherte Zeile wird geändert.

### Altbestand mit Preis (Befund vom 02.12.2026)

Lovables Lesecheck fand live gespeicherte Zeilen der fünf Paketantworten mit `cost <> 0` – Preise aus früheren
Preislisten. **Live-Befund vom 02.12.2026, 13:58 UTC: 115 Zeilen, Summe 4.090 Mark, Prüfsumme
`512885f12e4aae5dd0864a84bfa65513`; alle vor dem Lab-Stichtag (03.12.) und dem öffentlichen Stichtag (04.12.); die
sieben Vorprüfungen grün.** 115 ist ein Befund, keine Sollzahl: Regel und Tests hängen nicht an der Anzahl.

**Berichtigung:** Eine frühere Fassung dieses Dokuments, von `AGENTS.md`, des Tests H1 und der Kopfkommentar von
Migration 0184 nannten 74 Zeilen. Diese Zahl war falsch. Im Kopfkommentar von 0184 steht sie weiter; sie hat dort keine Wirkung
(die Datei wurde am 04.12.2026 nur für die Besitzerprüfung ihrer Stichtagssperre präzisiert, siehe unten). Die erste Fassung von 0184 nahm an, solche Zeilen gebe es nicht: Ihre Vorprüfung brach deshalb ab, und
die Zählung hing allein am Preis, sodass eine alte Zeile mit ausreichend hohem Preis als Paketbonus oder als
Rohstoffgeschäft (Pause) gezählt hätte. Korrigiert am 02.12.2026 um 14:40 Uhr, vor dem Lauf vom selben Abend (0184 war zu diesem Zeitpunkt live noch nicht
eingespielt, die Datei wurde deshalb direkt geändert):

- Die Vorprüfung der Migration und `docs/sql/0184/01_vorher.sql` brechen nur noch ab, wenn eine der fünf Antworten
  **ab dem Paketzeitpunkt ihrer Karte** einen Preis trägt (lab und öffentliche Karten getrennt). Altbestand davor wird
  als `altbestand` und `altbestand_gesamt` ausgewiesen (Zeilen, Summe, Prüfsumme), nicht als Fehler.
- `active_boons` und die Pause in `encounter_resources` verlangen zusätzlich den Paketzeitpunkt der Karte. Die elf
  bestehenden Boni (Schwelle 0) sind davon unberührt.
- Keine dieser Zeilen wird gelöscht, umgeschrieben oder neu bepreist – gleich wie viele es sind. Test: H1 in
  `src/lib/begegnungspaket.pg.test.ts`.

## Technik

| Ebene | Inhalt |
|---|---|
| Datenbank | `encounter_pack_since(realm)`; `boon_effects.min_cost` und drei neue Zeilen; `active_boons` zählt Paketantworten nur ab dem Paketzeitpunkt der Karte und bezahlt; `encounter_resources` (Pause, Lagergrenze, Buchungsart `encounter`); vier Einfügungen in `encounter_guard` (Preise, Bonus-Erkennung, Grenze ab dem Schalter, Rohstoffgeschäft) |
| Regeln | `src/game/encounters.ts`: `PACK_ANSWERS`, `answerAt`, `boonOf`, `activeBoons`, `boonsFull`, `resourcePauseUntil`; `boonHours` liest `boonOf` |
| Server | `encounter-verify.ts` (Ablehnung „full“, „pause“), `encounter.server.ts` (Codes „pause“, „store“) |
| Oberfläche | Begegnungsfenster: Preis und Wirkung je Antwort aus `answerAt`, Material mit Lagerhinweis, Sperrgrund, Liste laufender Boni mit Restzeit; Lager wird nach einem Rohstoffgeschäft neu geladen |
| Texte | `src/game/lang/encounter-pack.ts` (acht Sprachen), Abschnitt „Begegnungen“ in der Anleitung ab dem Stichtag |

Hinweis zur Sichtbarkeit: Preis, Stärke und Dauer der Wachstumsantworten zeigt das Begegnungsfenster bereits heute.
Neu sind die Liste der laufenden Boni, die Sperrgründe und die Materialanzeige. (Die frühere Aussage, vor der Antwort
werde nichts angezeigt, war falsch.)

## Migrationsreihenfolge – das Paket kann nicht isoliert live gehen (historisch, Stand 02.12.2026)

> Historie. Der Lauf 0180–0186 wurde am 02.12.2026 um 18:34 UTC ausgelöst (siehe „Aktueller Stand“). Die offene
> Entscheidung unten ist damit erledigt: 0184 lief im selben Durchgang wie 0180–0183.

Stand der Mitteilung vom 02.12.2026: Das Live-Journal steht bei **ID 181**. Die nächste Migration, die das
Lovable-Verfahren ausführt, ist damit 0180; es führt alle noch nicht eingespielten Journal-Einträge **der Reihe nach**
aus:

| Reihenfolge | Migration | Paket |
|---|---|---|
| 1 | 0180 `g0_platzierung` | G0 – Gemeindebauten auf der Karte |
| 2 | 0181 Begleitmigration | G0 |
| 3 | 0182 `wirtschaft_oeffentlich` | P6 – öffentliche Aktivierung (Stichtag 04.12.2026 00:00 UTC) |
| 4 | 0183 Begleitmigration | P6 |
| 5 | 0184 `begegnungspaket` | Begegnungspaket (dieser PR) |
| 6 | 0185 Begleitmigration | Begegnungspaket |

Folgen:

- **0184 lässt sich mit dem heutigen Verfahren nicht einzeln einspielen.** Liegt dieser PR in `main`, bevor 0180–0183
  live sind, läuft 0184 im selben Durchgang mit.
- Jede Migration prüft ihre eigenen Voraussetzungen und bricht sonst ohne Änderung ab: 0182 verlangt 0180 und einen
  Zeitpunkt vor dem 04.12.2026 00:00 UTC; 0184 verlangt ebenfalls einen Zeitpunkt vor dem 04.12.2026 00:00 UTC.
- **Dieser PR baut auf dem Stichtags-PR #96 auf (dessen Fassung von 0182) und darf erst nach ihm nach `main`; zu
  entscheiden bleibt, ob 0184 zusammen mit 0180–0183 oder in einem späteren Durchgang eingespielt wird.** Bleibt er bis nach dem Einspielen von
  0180–0183 außerhalb von `main`, läuft 0184 später allein.
- **Keine Umgehung:** keine manuellen Einträge im Journal, kein Umnummerieren, kein Entfernen oder Zurückhalten von
  Migrationsdateien, kein Einspielen von SQL von Hand an der Reihenfolge vorbei.
- Die Vorher-Prüfungen der drei Pakete (`docs/sql/0180`, `0182`, `0184`) gehören jeweils unmittelbar vor ihre Migration.

## Auftrag an Lovable (historisch, Plan vom 02.12.2026)

> Historie. Schritt 2 ist am 02.12.2026 geschehen. Ob und mit welchem Ergebnis Vor- und Nachprüfung, Veröffentlichung
> und die Prüfungen im Spiel ausgeführt wurden, ist im Repository nicht dokumentiert. Nichts davon erneut ausführen.

1. **Vor allem anderen, nur lesend:** `docs/sql/0184/01_vorher.sql`. Es prüft, dass Wächter, Wirkungstabelle und
   Ratsbuch-Stichtag live dem Repository-Stand entsprechen, dass keine gespeicherte Paketantwort einen Preis trägt,
   und meldet die Zahl der Dörfer mit mehr als sechs laufenden Boni. Jede Prüfung muss `ok = true` zeigen; sonst nicht
   einspielen und den Befund melden.
2. Migration 0184 und 0185 einspielen – **vor dem 04.12.2026 00:00 UTC** (öffentlicher Stichtag); später bricht die
   Migration ab. Für einen vollen Tag Lab-Test: vor dem 03.12.2026 00:00 UTC.
3. `docs/sql/0184/02_nachher.sql` – jede Prüfung `ok = true`.
4. Code veröffentlichen.
5. **Lab, ab 03.12. (bzw. ab dem Einspielen):** (a) Händler: „Markt halten“ kostet 60 Mark, Lager +12 Holz und +6 Stein; danach beim Jahrmarkt
   „Stand mieten“ gesperrt mit Restzeit der Pause; „bewirten“ und „besuchen“ bleiben offen. (b) Volles Lager: Hinweis
   vor der Antwort, Teilmenge oder Sperre. (c) Sechs laufende Boni: jede Wachstumsantwort gesperrt, auch Reigen,
   dulden und frei; Ablehnungen offen; Liste „6 von 6“ mit Restzeiten. (d) Erntefest 20 Mark, Wachstum +5 % für
   3 Tage. (e) Anleitung zeigt den Abschnitt „Begegnungen“. Desktop und Mobil.
6. **Öffentlich, ab 04.12. 01:00 Uhr MEZ:** dieselben Punkte mit einem echten Bestandskonto; vor dem Stichtag sind die fünf Antworten
   dort weiter kostenlos und ohne Wirkung.

## Tests

- `src/game/begegnungspaket.test.ts` – Schalter, elf Boni unverändert, neue Antworten, keine Rückwirkung, Obergrenze,
  Pause, Texte in acht Sprachen, Anleitung.
- `src/game/begegnungspaket-verify.test.ts` – die Ablehnung des Servers vor der Buchung: volle Grenze für alle
  vierzehn Antworten mit Wachstumsbonus, gemeinsame Pause, offene Ablehnungen.
- `src/lib/begegnungspaket.pg.test.ts` – echte PostgreSQL mit vollständigem Schema: Migration (nur Wächter und
  `active_boons` ändern sich), Prüfpaket, vor und nach dem Stichtag, Obergrenze, laufende Boni, Rohstoffgeschäft,
  Pause, Lagergrenze, Rechte.

## Offene Punkte und Grenzen

- **Nicht geprüft:** Darstellung im Spiel, Live-Datenbank, Übersetzungen durch Muttersprachler.
- **Neuaufbau und Migration 0182:** `docs/offen-p6-neuaufbau.md` hält den Verlauf fest.
- **Besitzerprüfung der Stichtagssperre (Entscheidung Stephan, 04.12.2026):** Nach dem öffentlichen Stichtag lehnt
  0184 nur noch ab, wenn es ein öffentliches Dorf **mit Besitzer** (`user_id IS NOT NULL`) gibt. Grund: Jede aus dem
  Journal gebaute Datenbank enthält die drei besitzerlosen Beispieldörfer aus Migration 0000; rückwirkend betroffen
  sein kann nur ein Spieler. Die Prüfung auf Antworten mit Preis ab dem Paketzeitpunkt fragt weiterhin **nicht** nach
  dem Besitzer – sie stoppt die Migration bei jedem Dorf. Die Datei wurde nach dem Einspielen in Live präzisiert; Live
  führt sie nicht erneut aus. Das Prüfpaket `docs/sql/0184` nennt deshalb zwei Hashes (heutige Datei, Fassung vom
  Live-Einspielen). Tests: `full-schema.pg.test.ts` (3), `begegnungspaket.pg.test.ts` (G1, G3).
