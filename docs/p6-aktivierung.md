# P6 – öffentliche Aktivierung der neuen Wirtschaft

Stand 01.12.2026 · Branch `claude/p6-aktivierung` (baut auf G0, PR #92, auf) · Migration 0182 (+ Begleitmigration 0183)
**in Produktion eingespielt** (Funktionen laut Leseexport vom 06.12.2026 vorhanden; die Datei wurde nach dem
Einspielen noch einmal präzisiert, siehe unten – Produktion führt sie nicht erneut aus; kein Laufprotokoll mit Datum im
Repository). Nicht erneut einspielen; über eine Veröffentlichung sagt das nichts. Grundlage: Stephans Entscheidungen vom 01.12.2026 (D7, D8, D4, D10b, V3/V4).

## Was am Stichtag beginnt

**Stichtag: Freitag, 04.12.2026, 00:00 UTC** (01:00 Uhr Europe/Berlin) – für jede öffentliche Karte (europe,
us-west, us-east, asia und alle Überlaufkarten) derselbe Zeitpunkt. `lab` behält seine früheren Zeitpunkte.

| Baustein | Schalter | Wo |
|---|---|---|
| Holz und Stein: Lager, Startvorrat 60/30, Tagesförderung, Material für Bauten ab 500 Mark, Kontor, Steingrube, Gemeindebauten (Spital, Waage) | `resources_since` ↔ `RESOURCES_SINCE` | Datenbank und TypeScript |
| Ankauf des Überlaufs | `ankauf_since` | Datenbank |
| Stiftungen (D8: Teil des Releases) | `stift_since` ↔ `STIFT_SINCE` | Datenbank und TypeScript |
| Gemeinwesen (Badestube, Beginenhof zählen; Kapazitätsreihe; halber Winterzuschlag) | `GEMEINWESEN_SINCE` | nur TypeScript |

Alle drei TypeScript-Schalter lesen `ECONOMY_PUBLIC_SINCE` (`src/game/economy-since.ts`). Keine Regel, kein Preis und
keine Zeile wird geändert; Monumentpreise (D15) bleiben, wie sie seit 01.12.2026 gelten.

## Warum dieser Stichtag

Entscheidung Stephan, 02.12.2026: gemeinsamer öffentlicher Start am **04.12.2026 00:00 UTC** (01:00 Uhr deutscher
Zeit). Der frühere Stichtag 03.12.2026 00:00 UTC ist verschoben.

- Bewusst ein **UTC-Tageswechsel**: Die Rohstoffbuchung rechnet in UTC-Tagen (Startvorrat zum Stichtag, erste
  Tagesförderung am UTC-Tag danach). Ein Stichtag mitten im UTC-Tag (etwa Mitternacht deutscher Zeit, 23:00 UTC) ist
  nicht geprüft und wurde verworfen.
- Der Stichtag muss **beim Einspielen noch in der Zukunft** liegen. Bis dahin lehnen alle Funktionen ab oder buchen
  nichts; nichts entsteht rückwirkend, nichts doppelt. Die Migration bricht ab, wenn sie in einer Datenbank mit
  öffentlichen Dörfern erst nach dem Stichtag eingespielt würde.
- Migration, Prüfung und Veröffentlichung geschehen vorher; die Regeln greifen automatisch am Stichtag.

**Geprüfte UTC-Tagesgrenze** (`p6-aktivierung.pg.test.ts`, Test T1): Vor dem Stichtag bucht kein Aufrufer der
Rohstoffbuchung etwas – `resource_refresh_try`, `resource_refresh_at`, `resource_overview_v2`; am Stichtag entsteht der
Startvorrat genau einmal, die erste Tagesförderung gilt dem UTC-Tag danach, wiederholte Aufrufe verdoppeln nichts.

## Neuaufbau einer Datenbank

Die erste Fassung von 0182 ließ sich in einer von Grund auf neu aufgebauten Datenbank nicht einspielen: 0151 setzt
dort den Lab-Ankauf auf „morgen“, und 0182 lehnte jeden Lab-Wert am oder nach dem Stichtag ab. Behoben in dieser
Fassung, eng begrenzt auf die Vorprüfung:

- Enthält die Datenbank **ein Dorf mit Besitzer** (Live-Pfad), gilt die strenge Prüfung unverändert: Der Lab-Ankauf
  muss vor dem Stichtag liegen.
- Enthält sie **kein Dorf mit Besitzer** (Neuaufbau), darf der Lab-Wert am oder nach dem Stichtag liegen; er bleibt
  genau, wie 0151 ihn gesetzt hat.
- Die Nachprüfung in derselben Transaktion verlangt in beiden Fällen, dass der Lab-Wert unverändert ist.

### Besitzerprüfung (Entscheidung Stephan, 04.12.2026)

Die Annahme „eine neu aufgebaute Datenbank hat keine Dörfer“ war falsch: Migration 0000 legt die drei Beispieldörfer
Moosbach, Lindenau und Kleeheim an, 0012 stellt sie auf die Karte `europe`. Sie haben keinen Besitzer
(`user_id IS NULL`). Seit dem Stichtag endete ein Neuaufbau deshalb bei 0182. Die Datei wurde nach ihrem Einspielen in
Live präzisiert; Live führt sie nicht erneut aus, Migration 0000 und Live-Daten bleiben unberührt.

| Prüfung in 0182 | Bedingung | fragt nach Besitzer? |
|---|---|---|
| Stichtag erreicht | `now() >= Stichtag` **und** es gibt ein öffentliches Dorf mit `user_id IS NOT NULL` | **ja** |
| Lab-Ankauf am oder nach dem Stichtag | lehnt ab, wenn es irgendein Dorf mit `user_id IS NOT NULL` gibt | **ja** |
| Lab-Ankauf fehlt, liegt vor dem 23.11.2026 oder ist kein UTC-Tagesbeginn | lehnt immer ab | nein |
| Rohstoffbuchungen, Gemeindebaustufen, Stiftungsstufen, Kaufzeilen der neuen Wirtschaft auf öffentlichen Karten | lehnt immer ab | **nein** |

Warum der Unterschied: Die beiden Kalenderprüfungen sollen verhindern, dass die Wirtschaft für Spieler rückwirkend
beginnt – das kann nur ein Dorf mit Besitzer treffen, und in einer neuen Umgebung gibt es keines. Die Bestandsprüfungen
schützen dagegen vorhandene Wirtschaftsdaten vor einem zweiten Start; solche Daten wären in jedem Dorf ein Fehler, auch
in einem ohne Besitzer.

Getestet (`full-schema.pg.test.ts`, `p6-aktivierung.pg.test.ts`): der vollständige Neuaufbau nach dem Stichtag in
Journalreihenfolge, jede Datei unverändert, ohne dass das Test-Setup Dörfer beiseitelegt – die drei Beispieldörfer
bleiben in jeder Spalte gleich; ein öffentliches Dorf mit Besitzer löst die Stichtagssperre aus; ein besitzerloses Dorf
mit Wirtschaftsbuchungen stoppt die Migration; ein Lab-Ankauf am oder nach dem Stichtag wird mit einem Dorf mit
Besitzer abgelehnt. Die Prüfpakete `docs/sql/0182` nennen zwei Hashes: den der heutigen Datei (neue Umgebung) und den
der Fassung, die in Live eingespielt wurde.

## Bestandsschutz

- Vor dem Stichtag existiert auf keiner öffentlichen Karte eine Rohstoff-, Gemeindebau-, Stiftungs- oder Ankaufzeile;
  die Migration prüft das und bricht sonst ohne Änderung ab.
- Bestehende Gebäude, Kaufzeilen, Kassenstände und Steuerbelege werden nicht angefasst und nicht neu berechnet.
- Jedes Dorf erhält den Startvorrat genau einmal. Erste Tagesförderung und erster möglicher Ankauf: 05.12.2026.
- Gemeinwesen: Die neue Zählung senkt nie einen Wert; vergangene Tage bleiben, wie sie gebucht sind.

## Rücknahme

Nur **vor** dem Stichtag sauber: `docs/sql/0182/03_ruecknahme_vor_stichtag.sql` setzt die drei Schalter zurück (kein
Teil des Journals, nur auf Stephans Anweisung); der Code muss dann ebenfalls zurück und neu veröffentlicht werden.
Nach dem Stichtag gibt es keine Rücknahme mehr, nur Korrekturen nach vorn.

## Auftrag an Lovable (Reihenfolge verbindlich, alles vor dem 03.12.2026 23:00 UTC)

1. **G0 zuerst** (falls noch nicht geschehen): `docs/sql/0180/01_vorher.sql` → Migration 0180/0181 →
   `docs/sql/0180/02_nachher.sql`.
2. **Bestandsexport** (nur lesend) wie vor der Lab-Aktivierung des Gemeinwesens: je öffentlicher Karte Dörfer,
   Kassenstände, Zahl der Kräuterhütten, Heiler, Bibliotheken, Badestuben, Beginenhöfe; als Protokoll ablegen.
3. `docs/sql/0182/01_vorher.sql` – jede Prüfung `ok = true`.
4. Migration 0182 und 0183 einspielen.
5. `docs/sql/0182/02_nachher.sql` – jede Prüfung `ok = true`.
6. Code veröffentlichen (Stephan über Lovable).
7. **Vor dem Stichtag** im Live-Spiel: öffentliches Dorf zeigt noch kein Lager; Anleitung ohne die drei neuen
   Abschnitte; im Lab die neun G0-Prüfschritte (`docs/g0-platzierung.md`) und eine Stiftung mit echtem Dorf
   (öffnen, einzahlen, abschließen).
8. **Nach dem Stichtag** (04.12., ab 01:00 Uhr MEZ) mit einem echten öffentlichen Bestandskonto: einmaliger Hinweis
   erscheint; Lager zeigt 60 Holz und 30 Stein; Kassenstand unverändert; ein Kauf ab 500 Mark zieht Material; Kontor
   bietet fehlendes Material an; Spital 1 lässt sich ab Rang Dorf mit Platzwahl öffnen; Anleitung zeigt Gemeinwesen,
   Holz/Stein/Gemeindebauten und Stiftungen; Desktop und Mobil.
9. **`sandbox_exec`:** Rechte der Rolle an `stift_stages` und den übrigen Tabellen der neuen Wirtschaft auslesen
   (`information_schema.role_table_grants`, `pg_roles.rolbypassrls`) und melden. Bewertung siehe unten.

## Bewertung `sandbox_exec`

Bekannt ist nur der Vermerk: Die interne Rolle hat über Standardrechte SELECT und INSERT auf `stift_stages` und
BYPASSRLS. Bewertung aus dem Code: Spieler erreichen die Datenbank ausschließlich als `anon` oder `authenticated`;
für beide sind die Tabellen der neuen Wirtschaft gesperrt bzw. nur über die geprüften Funktionen beschreibbar (Tests
`paket-c.pg.test.ts`, `stiftung.pg.test.ts`, `g0-platzierung.pg.test.ts`). `sandbox_exec` ist keine Spielerrolle. Der
Befund ist deshalb **kein Blocker der Aktivierung**, solange Lovable bestätigt, dass kein Spielerpfad (Edge Function,
API-Schlüssel im Client) diese Rolle verwendet. Empfehlung danach: INSERT entziehen. Geändert wird hier nichts.

## Stand der übrigen Punkte des Auftrags

- **P4 im Lab:** seit Migration 0169 aktiv; laut Masterplan 3.0 von Stephan für abgeschlossen erklärt. Schritt 7 oben
  prüft zusätzlich eine vollständige Stiftung mit echtem Dorf.
- **D5 Marktbrunnen 3:** hat seit PR #87 (veröffentlicht, wirksam seit 01.12.2026) eine echte Wirkung: Die fertige
  Brunnensäule zählt in der Haushaltskapazität wie ein Viertel eines Versorgungsbaus (`FOUNTAIN_FOOD = 0.25`,
  `monument-d15.test.ts`). Stufen 1 und 2 sind unverändert. Eine neue Vorlage ist nur nötig, wenn diese Wirkung
  ersetzt werden soll.
- **D4, D10b, P3c:** keine Änderung in diesem Release.
- **V3/V4:** Küstendorf akzeptiert (D13 eingehalten); V4-Grenzwert 1,35 (gemessen 1,23). Läufe in PR #83.
- **Waage, V5:** Der gemalte Hallenboden im Tor ist von Stephan am 01.12.2026 als eng begrenzte Ausnahme akzeptiert.
- **Begegnungsboni:** eigenes Paket, nicht in diesem PR.

## Tests

`src/game/p6-aktivierung.test.ts`, `src/lib/p6-aktivierung.pg.test.ts`. Tests, die „öffentlich = abgeschaltet“ als
Vergleichsfall nutzen, laufen weiter gegen den abgeschalteten Zustand (Vermerk in der jeweiligen Datei).
