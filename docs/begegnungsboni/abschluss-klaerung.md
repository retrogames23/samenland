# Begegnungsboni – letzter Klärungsschritt vor der Umsetzung

Stand 02.12.2026 · `main` `ae46fe3` · **nichts implementiert, keine Migration, kein PR, P6 unberührt**.
Rohdaten: `phase3-simulation.json` (63 Läufe). Ergänzt `entscheidungsvorlage.md`.

## A. Obergrenze von sechs Boni

**Mechanismus heute (Migrationen 0140, 0141):**
- `boon_effects` listet die elf Wachstumsantworten mit Dauer; `active_boons(dorf, zeitpunkt)` zählt die laufenden.
- Der Wächter `encounter_guard` lehnt eine Wachstumsantwort mit `boons full` ab, wenn sechs laufen – aber nur
  `ab ratsbuch_since()`. Dieser Stichtag steht auf 04.01.2100. Die Grenze ist also gebaut und getestet
  (`ratsbuch.pg.test.ts`), aber nicht wirksam.
- Am selben Stichtag hängt mehr: Ab ihm kämen die sechs Wachstumsbesucher nur noch über das Ratsbuch
  (`ratsbuch only`). Den Ratsbuch-Stichtag vorzuziehen würde deshalb das Besuchersystem umstellen – das ist nicht gewollt.

**Festlegung für die Umsetzung:**
- Eigener Schalter nur für die Grenze: `boon_limit_since()` in der Datenbank, `BOON_LIMIT_SINCE` im Code. Der Wächter
  prüft die Grenze ab dem früheren der beiden Stichtage; alles andere am Ratsbuch bleibt auf 2100.
- Stichtag: der nächste UTC-Tageswechsel, der beim Einspielen noch in der Zukunft liegt (gleiche Regel wie P6); die
  Migration bricht sonst ab. Das konkrete Datum wird beim Bau festgelegt.

**Laufende Boni und gespeicherte Entscheidungen:**
- Kein Bonus wird gekürzt oder beendet. `active_boons` zählt nur, es ändert nichts.
- Wer am Stichtag mehr als sechs laufende Boni hat, behält alle bis zum Ablauf und kann erst wieder einen neuen
  nehmen, wenn weniger als sechs laufen. Nichts wirkt rückwirkend; gespeicherte Entscheidungen bleiben unangetastet.
- Für Spieler: Die Wachstumsantwort ist bei sechs laufenden Boni gesperrt und sagt warum („6 von 6“). Kostenlose
  Antworten bleiben möglich. Der Server kennt die Ablehnung bereits (`encounter.server.ts`).
- Simulation: Die Grenze wurde von täglichen und gelegentlichen Spielern in keinem Lauf erreicht.

## B. Antworten bei Händler, Jahrmarkt und Ernte

Je Besuch ist genau eine Antwort möglich; wer eine nimmt, gibt die anderen auf.

| Besucher | Antwort | Der Spieler erhält | Der Spieler gibt auf |
|---|---|---|---|
| **Händler** | Markt halten | 12 Holz und 6 Stein ins Lager | 60 Mark; den Wachstumsbonus dieses Besuchs |
| | Im Gasthaus bewirten | Wachstum +5 % für 3 Tage | 15 Mark; das Material dieses Besuchs; einen der sechs Bonusplätze |
| | Weiterziehen lassen (Ablehnung) | nichts | nichts |
| **Jahrmarkt** (ab Kleinstadt) | Stand mieten | 10 Holz und 5 Stein ins Lager | 50 Mark; den Wachstumsbonus |
| | Besuchen | Wachstum +5 % für 3 Tage | 20 Mark; das Material; einen Bonusplatz |
| | Daheim bleiben (Ablehnung) | nichts | nichts |
| **Ernte** | Erntefest feiern | Wachstum +5 % für 3 Tage | 20 Mark; einen Bonusplatz |
| | Einlagern (Ablehnung) | nichts | nichts |

- Keine Antwort ist eine kostenlose Zusatzbelohnung: Jede Wirkung kostet Mark. Das Erntefest ist gegenüber dem
  Phase-2-Vorschlag nicht mehr kostenlos.
- Händler und Jahrmarkt sind eine Wahl zwischen zwei Feldern (Material oder Wachstum). Die Ernte ist wie die
  bestehenden Wachstumsbesucher eine Wahl „zahlen oder nicht“.
- Die Rohstoffantwort wird nur angeboten, wenn Holz und Stein auf der Karte aktiv sind, die Pause abgelaufen ist und
  Platz im Lager ist; was nicht hineinpasst, wird vorher angezeigt und verfällt.
- Kein Eingriff ins Krankheitsmodell. Wanderheiler, Brunnen und Sturm bleiben erzählerisch und kostenlos.

## C. Rohstoffantworten mit 14 Tagen Pause

Identische Dörfer, täglicher Spieler, 730 Tage; Händler und Jahrmarkt mit den Werten aus B. Kontorausgaben:

| Standort | ohne Begegnungen | ohne Pause, 100 % | **Pause 14, 100 %** | ohne Pause, 50 % | **Pause 14, 50 %** |
|---|---|---|---|---|---|
| Kornland | 3.780 | 1.542 (−59 %) | **2.817 (−25 %)** | 2.504 (−34 %) | **3.230 (−15 %)** |
| Küste | 9.295 | 6.334 (−32 %) | **7.955 (−14 %)** | 7.561 (−19 %) | **8.355 (−10 %)** |
| Werkstatt | 720 | 216 (−70 %) | **515 (−28 %)** | 394 (−45 %) | **517 (−28 %)** |

| Mit Pause 14 Tage, 100 % Annahme | Kornland | Küste | Werkstatt |
|---|---|---|---|
| Rohstoffgeschäfte in 2 Jahren (ohne Pause) | 34 (78) | 36 (82) | 28 (51) |
| Material in 2 Jahren | 386 Holz, 193 Stein | 406 Holz, 203 Stein | 297 Holz, 157 Stein |
| davon in den ersten 180 Tagen | 9 Geschäfte, 106 Holz, 53 Stein | 9 Geschäfte, 106 Holz, 53 Stein | 8 Geschäfte, 89 Holz, 45 Stein |
| Rangaufstiege und Hansestadt-Tag | wie nur mit den elf Boni | wie nur mit den elf Boni | wie nur mit den elf Boni |

- Die Pause halbiert die Zahl der Geschäfte und senkt die Verdrängung des Kontors auf 10 bis 28 %.
- Materialversorgung: kein schnellerer Baufortschritt, kein früherer Rang. Frühe Dörfer erhalten in den ersten sechs
  Monaten rund 100 Holz und 50 Stein zusätzlich – etwa der anderthalbfache Startvorrat.
- Gelegenheitsspieler (Kornland): Die Pause greift fast nie (13 statt 15 Geschäfte); Kontor 120 statt 168 Mark.

**Bewertung: Das Ergebnis ist überzeugend; die Rohstoffantworten mit 14 Tagen Pause werden zur Freigabe vorgelegt.**

## Gesamtpaket (B + C + elf Boni + Allmende-Fragen), Kornland, täglicher Spieler

| | ohne Begegnungen | nur elf Boni, 100 % | Paket, 100 % | Paket, 50 % |
|---|---|---|---|---|
| Hansestadt | Tag 650 | Tag 590 | Tag 590 | Tag 620 |
| Steuer in 2 Jahren | 2,156 Mio. | 2,271 Mio. | 2,268 Mio. | 2,207 Mio. |
| Vermögen am Ende | 1,389 Mio. | 1,453 Mio. | 1,458 Mio. | 1,426 Mio. |
| Kosten der Begegnungen | – | 7.430 | 9.250 | 4.470 |
| Kontorausgaben | 3.780 | 3.800 | 3.029 | 3.394 |

Das Paket verschiebt gegenüber den elf Boni allein nichts Wesentliches; die Obergrenze wurde nie erreicht.
Gelegenheitsspieler: Hansestadt Tag 540 mit und ohne Paket-Erweiterung.

## Implementierungsliste

**Datenbank – eine Migration mit Begleitmigration (nächste freie Nummern 0184/0185), Vorher- und Nachher-Prüfung:**
1. `boon_limit_since()` und Anpassung von `encounter_guard`: Grenze ab dem eigenen Stichtag.
2. `boon_effects`: drei neue Zeilen (Händler bewirten, Jahrmarkt besuchen, Erntefest; je 72 Stunden).
3. Preise der neuen Antworten im Wächter (15, 20, 20 Mark; 60 und 50 Mark für die Rohstoffantworten), gültig ab Stichtag.
4. Rohstoffgutschrift: neue Buchungsart im Rohstoffbuch, gebucht in derselben Transaktion wie die Antwort, nur bis zur
   Lagergrenze, nur bei aktiven Rohstoffen, nie Ankauf; Pause von 14 Tagen je Dorf im Wächter.

**Code:**
- `src/game/encounters.ts` – Wirkungen und Preise der neuen Antworten, `BOON_LIMIT_SINCE`, Tabelle der Rohstoffantworten.
- `src/game/resources.ts` – Gutschrift bis zur Lagergrenze (Spiegel der Datenbank).
- `src/lib/encounter.server.ts`, `src/lib/encounter-verify.ts` – Verbuchung, Pause, Ablehnungsgründe.
- `src/components/Game.tsx` – Begegnungsfenster mit Preis, Rate und Dauer je Antwort; Liste der laufenden Boni mit
  Restzeit und „x von 6“; gesperrte Antworten mit Grund.
- `src/game/lang/*` und `src/game/i18n.ts` – Texte in acht Sprachen; `lang/economy-guide.ts` – Abschnitt in der Anleitung.
- `src/lib/client-rpc-registry.ts` – falls ein neuer Client-Pfad entsteht (voraussichtlich keiner).

**Tests:**
- Einheit: Wirkungstabelle, Stichtag der Grenze, neue Antworten, Anzeige-Texte je Sprache.
- Datenbank: Tabelle Code ↔ `boon_effects`; Grenze vor und nach dem Stichtag, mit mehr als sechs laufenden Boni;
  Rohstoffgutschrift (Lagergrenze, Pause, inaktive Karte, kein Ankauf), Preise, Rechte, „nur diese Funktionen ändern sich“.
- Prüfpaket `docs/sql/0184` (nur lesend) und Lovable-Auftrag mit Live-Prüfschritten.

**Aufwand:** etwa fünf bis sieben Arbeitstage: Datenbank und Server zwei, Oberfläche und Texte zwei, Tests und Prüfpaket
ein bis zwei, Puffer für die Lab-Prüfung durch Lovable.

**Vor dem Bau durch Lovable zu prüfen (nur lesend):** ob `boon_effects`, `active_boons` und `encounter_guard` live dem
Stand von 0141/0162 entsprechen, und wie viele Dörfer heute mehr als sechs laufende Boni haben.
