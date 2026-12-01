# P6 – öffentliche Aktivierung der neuen Wirtschaft

Stand 01.12.2026 · Branch `claude/p6-aktivierung` (baut auf G0, PR #92, auf) · Migration 0182 (+ Begleitmigration 0183)
**vorbereitet, nicht eingespielt**. Grundlage: Stephans Entscheidungen vom 01.12.2026 (D7, D8, D4, D10b, V3/V4).

## Was am Stichtag beginnt

**Stichtag: Donnerstag, 03.12.2026, 00:00 UTC** (01:00 Uhr Europe/Berlin) – für jede öffentliche Karte (europe,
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

Verlangt war der frühestmögliche technisch sichere gemeinsame Stichtag, spätestens 02.12.2026 online.

- Sicher ist ein Stichtag nur, wenn er **beim Einspielen noch in der Zukunft** liegt und auf einen **UTC-Tageswechsel**
  fällt: Bis dahin lehnen alle Funktionen ab oder buchen nichts; jeder Steuer- und Rohstofftag läuft ganz nach alter
  oder ganz nach neuer Regel; nichts entsteht rückwirkend, nichts doppelt.
- Der Tageswechsel 02.12.2026 00:00 UTC war beim Fertigstellen dieses Pakets nicht mehr erreichbar. Der nächste ist
  der 03.12.2026 00:00 UTC.
- Ablauf: Migration, Prüfung und Veröffentlichung am **02.12.2026**; die Regeln greifen automatisch um 01:00 Uhr
  deutscher Zeit in der Nacht zum 03.12. In den amerikanischen Welten ist das noch der 2. Dezember.
- Die Migration bricht ab, wenn sie erst nach dem Stichtag eingespielt würde. Dann muss ein neuer Stichtag gesetzt
  werden (eine Zeile im Code, drei in der Migration, Hash im Prüfpaket).

**Nicht gewählt: rückwirkend 02.12.2026 00:00 UTC.** Technisch würde nichts doppelt gebucht, aber Käufe zwischen
00:00 UTC und dem Einspielen blieben ohne Material, und der Steuertag 02.12. würde teils nach alter Anzeige, teils nach
neuer Regel laufen. Das ist nicht geprüft und widerspricht der Vorgabe „keine unbeabsichtigten rückwirkenden Buchungen“.

## Bestandsschutz

- Vor dem Stichtag existiert auf keiner öffentlichen Karte eine Rohstoff-, Gemeindebau-, Stiftungs- oder Ankaufzeile;
  die Migration prüft das und bricht sonst ohne Änderung ab.
- Bestehende Gebäude, Kaufzeilen, Kassenstände und Steuerbelege werden nicht angefasst und nicht neu berechnet.
- Jedes Dorf erhält den Startvorrat genau einmal. Erste Tagesförderung und erster möglicher Ankauf: 04.12.2026.
- Gemeinwesen: Die neue Zählung senkt nie einen Wert; vergangene Tage bleiben, wie sie gebucht sind.

## Rücknahme

Nur **vor** dem Stichtag sauber: `docs/sql/0182/03_ruecknahme_vor_stichtag.sql` setzt die drei Schalter zurück (kein
Teil des Journals, nur auf Stephans Anweisung); der Code muss dann ebenfalls zurück und neu veröffentlicht werden.
Nach dem Stichtag gibt es keine Rücknahme mehr, nur Korrekturen nach vorn.

## Auftrag an Lovable (Reihenfolge verbindlich, alles am 02.12.2026 vor 23:00 UTC)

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
8. **Nach dem Stichtag** (03.12., ab 01:00 Uhr MEZ) mit einem echten öffentlichen Bestandskonto: einmaliger Hinweis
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
