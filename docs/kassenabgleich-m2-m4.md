# Kassenabgleich und Folgeabfragen (Paket M2–M4)

Stand 10.12.2026, Ausgangsstand `main` 7c4d1ab. Nur Client-Code. Keine Migration, kein SQL, kein Serverpfad, keine
Spielregel und keine Buchung ist berührt.

Anlass: Die Auswertung von `pg_stat_statements` (15.11.–10.12.2026) zeigte rund 402.000 vollständige Weltladungen des
Kassenabgleichs und rund 204.000 Aufrufe von `stift_overview` in gut sechs Tagen. Ursache sind nicht Spieleraktionen,
sondern Abfragen, die ohne fachlichen Anlass wiederholt werden.

**M1 (später, eigenes Paket):** Beim Stand dieses Dokuments liefen die beiden Minutentakte (`useTreasurySync`,
`useResources`) auch im verborgenen Tab weiter. Das ist seit M1 nicht mehr so: `docs/hintergrund-polling-m1.md`. Wo
unten „auch im verborgenen Tab“ steht, beschreibt das den Stand von M2–M4.

## M4 – Rohstoffe, Gemeindebau, Stiftung

Vorher: `useResources` las jede Minute `resource_overview_v2` und setzte jedes Mal ein neues Objekt. `useCivic` hing an
diesem Objekt (zwei Abfragen), `useStiftung` an beiden und lief deshalb zweimal. Je offenem Fenster und Minute:
1 Rohstoff-, 2 Gemeindebau- und 2 Stiftungsabfragen, auch ohne jede Änderung.

Jetzt:

- **Gleicher Inhalt, gleiches Objekt** (`src/lib/same-content.ts`). `useResources` und `useCivic` behalten bei
  inhaltsgleicher Antwort das bisherige Objekt bzw. Array. Die Rohstoffantwort enthält keine laufende Uhr; ihr `next`
  ändert sich einmal je UTC-Tag, die Bestände mit jeder Buchung. Gemeindebau-Zeilen werden in fester Reihenfolge
  verglichen (Stufe, dann Öffnung), weil die Abfrage kein `ORDER BY` hat.
- **Eine Abfrage zur Zeit** (`src/lib/refresh-gate.ts`), für Rohstoffe und Stiftung. Zwei Arten zu fragen:
  - `must` – die Daten können sich geändert haben (Kauf, Buchung, Aktion): Läuft schon eine Abfrage, folgt genau eine
    weitere.
  - `fresh` – nur Zeit ist vergangen: Eine laufende Abfrage wird mitbenutzt.
- `useCivic` übernimmt nur die Antwort der zuletzt gestarteten Anfrage.
- **Stiftungskarte:** Die Übersicht liest nur die Karte (Bau-Fenster, Abschnitt «Projekte»). Kontorpreis und Krankheit
  rechnen aus den Kaufzeilen, nicht aus der Übersicht. Sperren, «läuft noch» und Resttage kommen fertig von der
  Datenbank und veralten durch Zeitablauf. Früher wurden sie als Nebenwirkung jede Minute erneuert. Jetzt liest der
  Hook zusätzlich zu echten Datenänderungen:
  1. wenn die Karte geöffnet wird;
  2. wenn der Tab bei offener Karte wieder sichtbar wird und die letzte gute Antwort älter als 60 Sekunden ist;
  3. am frühesten künftigen Zeitpunkt aus `until` und `lock_from` beider Bauten (`stiftDueAt`): ein einziger Timer,
     nur bei sichtbarer Karte und sichtbarem Tab, gemessen an `now` der Antwort auf einer nur vorwärts laufenden Uhr.
     Eine falsch gestellte oder verstellte Browseruhr verschiebt ihn nicht. Eine Wartezeit ist höchstens 24 Stunden
     lang (ein Browser-Timer fasst keine 28 Tage); danach wird neu gelesen und neu gestellt.

Gemessen im Test mit den echten, wie in `Game.tsx` zusammengesteckten Hooks, zehn Minuten ohne Änderung:

| Abfrage                | vorher | jetzt |
| ---------------------- | -----: | ----: |
| `resource_overview_v2` |     10 |    10 |
| `civic_stages`         |     10 |     0 |
| `civic_quota`          |     10 |     0 |
| `stift_overview`       |     20 |     0 |

Tests: `src/components/hooks/m4-refresh.test.tsx` (T25–T31, T39–T46), `src/lib/refresh-gate.test.ts`,
`src/lib/same-content.test.ts`.

## M2 – Kassenabgleich nur bei eigenen Kassenzeilen

Vorher: `useTreasurySync` hing an den sechs Listen `purchases`, `gifts`, `claims`, `encounters`, `works`, `moves` und
am Objekt des eigenen Dorfs. Die Listen enthalten die ganze Karte. Jeder Kauf, jedes Geschenk und jede
Begegnungsantwort irgendeines Spielers löste deshalb bei jedem gerade angemeldeten Dorfbesitzer der Karte einen
Kassenabgleich aus, und jeder Abgleich liest auf dem Server die ganze Karte. Dasselbe galt für jede Neuladung nach dem
Aufwachen des Tabs, weil sie Listen und Dorf-Objekte durch inhaltsgleiche neue ersetzt.

Jetzt: Der Abgleich hängt an der Dorf-ID und an einer **Signatur der eigenen Kassenzeilen**
(`src/lib/treasury-signature.ts`), gebildet in einem `useMemo`. Je Quelle Anzahl und Betragssumme, lesbar, zum
Beispiel `p3:450|g2:-20|e1:15|w0:0|m1:50|c5:310`:

| Teil | Quelle (Tabellen)                                                                                         | eigene Zeile                         | Betrag                         |
| ---- | --------------------------------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------ |
| `p`  | `purchases`                                                                                               | `seed_id` = eigenes Dorf             | `cost` (Ankauf negativ)        |
| `g`  | `gifts`                                                                                                   | `to_seed` oder `from_seed` = eigenes | eingehend `+amount`, sonst `−` |
| `e`  | `encounters`                                                                                              | `seed_id`                            | `cost`                         |
| `w`  | `twin_works`                                                                                              | `seed_id` (nicht `partner_id`)       | `cost`                         |
| `m`  | `building_moves`                                                                                          | `seed_id`                            | `cost`                         |
| `c`  | `quest_claims`, `market_sales`, `referrals`, `village_visits`, `wonder_finds`, erledigte `princely_tasks` | `seed_id` des `claims`-Eintrags      | `reward`                       |

Das sind genau die Zeilen, die `village_balance_walk` für ein Dorf summiert. Grundlage der Sicherheit:

- **Schreibregeln aus Migration 0195:** Solange das eigene Dorf besteht, kann keine eigene Kassenzeile verschwinden
  oder ihren Betrag ändern. Jede kassenwirksame Änderung ist ein Zugang, also steigt die Anzahl bei jeder einzelnen.
  Die Summe ist eine zweite Sicherung. Ein Fürstenerlass erscheint in `claims` erst mit der Erledigung.
- **Gemeinschaftswerke:** Jedes Dorf zahlt nur seine eigene Zeile (Einfügeregel «Owners pay their half», Kassenfunktion
  liest `twin_works` nur über `seed_id`).
- **Zahlen:** Alle Beträge sind `integer NOT NULL`; die Summen sind exakt und unabhängig von der Reihenfolge. Ein
  fehlender Betrag eines lokal angelegten Eintrags zählt 0, die Zeile zählt trotzdem.
- **Keine Reihenfolge, keine IDs:** Eine inhaltsgleiche Neuladung und der Austausch eines lokalen Eintrags
  (`local-…`) gegen die gespeicherte Zeile ändern nichts.

**Ein Abgleich je Laden statt zwei (seit 01.01.2027 im Code):** Geschenke, Umzüge und Belohnungen kommen erst nach dem
Dorf im Browser an. Dadurch änderte sich die Signatur bei jedem Laden, und ein zweiter Abgleich begann, obwohl der erste
diese Zeilen auf dem Server schon mitgerechnet hatte. `SyncTrigger` lässt je Dorf und Quelle nur diese erste Ankunft aus.
Danach löst jede Änderung aus, auch wenn dieselbe Karte neu gelesen wird. Ein Zugang einer dieser drei Quellen genau
zwischen dem ersten Abgleich und der Ankunft der Liste erscheint erst mit dem nächsten Minutentakt.

Unverändert: der Minutentakt (bei M2–M4 auch im verborgenen Tab; seit M1 nur im sichtbaren), `coalescedRefresh` (ein laufender, ein folgender Abgleich),
der Abgleich vor jeder Ausgabe (`prepareSpend`). Ein Auslöser, den die Signatur nicht sähe, könnte deshalb nur die
Anzeige um höchstens einen Takt verzögern, nie eine Buchung.

Was Spieler merken können: Die angezeigte Tageseinnahme folgt einem Kauf des Nachbarn erst mit dem nächsten
Minutentakt statt sofort.

Tests: `src/lib/treasury-signature.test.ts` (T15–T23, T34–T38, Zufallsabläufe gegen eine unabhängig gerechnete
Kasse), `src/components/hooks/m2-treasury-trigger.test.tsx` (echter Hook, Server rechnet den Kassenstand aus eigenen
Zeilen). T24 (kein UPDATE/DELETE auf Buchungszeilen) prüft `src/lib/eingangswaechter-0195.pg.test.ts`.

## M3 – Kartenaktualisierung und Realtime-Wiederverbindung

Vorher: `Game.tsx` las die Karte bei jedem `visibilitychange`, `pageshow` und `focus` neu (`refreshPop`: `seeds` und
sieben Tabellen), also auch bei jedem Klick zurück in ein Fenster, das nie verborgen war. Den Zustand des
Realtime-Kanals beobachtete niemand: Nach einem Verbindungsabriss bei sichtbarem Tab wurde nichts nachgeladen, und ein
vom Server geschlossener Kanal blieb bis zum nächsten Seitenaufruf stumm.

Jetzt entscheidet eine Stelle (`src/lib/map-refresh.ts`, `MapRefresher`), aus fünf Anlässen:

| Anlass                                                             | Regel                                                                   |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Tab war verborgen und ist wieder sichtbar                          | neu laden, wenn mehr als 30 Sekunden verborgen                          |
| `pageshow`                                                         | nur bei `persisted === true` (Back-Forward-Cache); der erste Aufruf nie |
| reiner Fensterfokus                                                | nur, wenn die letzte gelungene Ladung mehr als 10 Minuten alt ist       |
| Wächtertakt (alle 15 s) kommt bei sichtbarem Tab über 30 s zu spät | neu laden (der Rechner hat geschlafen)                                  |
| Realtime ist erneut beigetreten                                    | immer neu laden, unabhängig von den Schwellen                           |

Eine Ladung zur Zeit. Jeder Anlass vermerkt den Zeitpunkt, ab dem die Karte gelesen sein muss:

- Eine laufende Ladung, die zu diesem Zeitpunkt oder danach begonnen hat, deckt ihn. Mehrere Ereignisse desselben
  Augenblicks ergeben eine Ladung.
- Eine Ladung, die vorher begonnen hat, deckt ihn nicht: Nach ihrem Ende folgt genau eine weitere. Eine während einer
  Ladung gemeldete Wiederverbindung geht so nicht verloren.
- Für einen verborgenen Tab wird nichts geladen; der Bedarf bleibt vermerkt und wird bei der Rückkehr bedient.
- Scheitert eine Ladung, bleibt sie geschuldet und wird frühestens nach 30 Sekunden erneut versucht. Die Drosselung
  kann den Stand deshalb nicht dauerhaft veralten lassen.
- Die Kartenladung beim Start und beim Kartenwechsel (`loadRealm`) meldet sich mit `begin()`/`end()` an und ab.

Token-Erneuerung, Zeitsynchronisation (mit ihrer eigenen Sperre) und Sitzungsprüfung laufen wie bisher bei jedem der
drei Ereignisse (`wireWake`).

**Realtime** (`src/lib/realtime-supervisor.ts`), geprüft gegen die festgeschriebene Version
`@supabase/realtime-js` 2.118.0 mit `@supabase/phoenix` 0.4.5:

| Meldung                      | Verhalten der Bibliothek                               | Regel                                              |
| ---------------------------- | ------------------------------------------------------ | -------------------------------------------------- |
| erstes `SUBSCRIBED`          | Start des Seitenaufrufs                                | nichts                                             |
| jedes weitere `SUBSCRIBED`   | Wiederbeitritt; verpasste Ereignisse kommen nicht nach | Karte neu laden                                    |
| `CHANNEL_ERROR`, `TIMED_OUT` | versucht es selbst erneut, auch mehrfach               | nichts                                             |
| unerwartetes `CLOSED`        | Kanal ist endgültig beendet und aus der Liste genommen | Kanal neu aufbauen: nach 5 s, verdoppelnd bis 60 s |
| `CLOSED` beim eigenen Abbau  | Folge von `removeChannel`                              | ignorieren                                         |

Der Kanal entsteht in einer Funktion mit allen Behandlern. Jeder Aufbau trägt eine Generation; Rückrufe eines alten
Kanals bewirken nichts. Es gibt nie zwei Aufbau-Timer und nie zwei Kanäle zugleich. Nach einem gelungenen Beitritt
beginnt die Wartezeit wieder bei 5 Sekunden. Der Beitritt eines neu aufgebauten Kanals zählt als Wiederverbindung.

`src/lib/realtime-2118.test.ts` lässt den echten Client der installierten Version gegen eine nachgestellte Verbindung
laufen (Option `transport`, kein Netz, keine neue Abhängigkeit) und schlägt an, wenn ein Versionswechsel die Meldungen
ändert. Grenze: Geprüft ist das Verhalten des Clients unter Node, nicht das des gehosteten Dienstes und nicht das
eines Browsers im Hintergrund.

### Bekannte Lücke, nicht Teil dieses Pakets

`refreshPop` liest nach wie vor nur `seeds`, `encounters`, `charters`, `first_roads`, `twin_votes`, `twin_works`,
`purchases` und `blessings` neu. **Nicht** neu gelesen werden `gifts`, `building_moves`, `civic_sites`, `letters`
(samt Brieftexten), `plantings` und `signposts`; sie kommen nur mit der Kartenladung eines Seitenaufrufs. Nach einem
Realtime-Abriss können diese Listen bis zum nächsten Seitenaufruf unvollständig sein (ein Geschenk oder Brief erscheint
nicht, ein Umzug oder Gemeindebau-Platz wird nicht gezeichnet).

Warum nicht hier geschlossen: Der Befund ist älter als dieses Paket und unabhängig von ihm, die Freigabe galt M2–M4,
und die Erweiterung würde zusätzliche Abfragen je Neuladung bedeuten, die eigens abzuwägen sind. Der Kassenstand ist
nicht betroffen: Er kommt vom Server, und ein verpasstes eingehendes Geschenk zeigt sich spätestens mit dem nächsten
Minutentakt in der Truhe.

## Neuer Befund aus den Tests, nicht Teil dieses Pakets

`useResources`, `useCivic` und `useStiftung` hängen in `Game.tsx` weiterhin an der kartenweiten Liste `purchases`, so
wie `useTreasurySync` vor M2. Der Kauf **irgendeines** Dorfs und jede Neuladung der Karte lesen deshalb beim eigenen
Dorf je einmal `resource_overview_v2`, `civic_stages`, `civic_quota` und `stift_overview` neu. Dank M4 bleibt es bei
dieser einen Runde (die Antworten sind gleich, nichts läuft weiter), und dank M2 folgt kein Kassenabgleich. Der Test
«BEKANNT, NICHT TEIL DIESES PAKETS» in `src/components/game-refresh.test.tsx` hält das heutige Verhalten fest.
Naheliegende Abhilfe wäre dieselbe wie bei M2 (eine Signatur der eigenen Kaufzeilen als Abhängigkeit); sie braucht
eine eigene Freigabe.

## Tests

| Bereich                        | Datei                                                  |
| ------------------------------ | ------------------------------------------------------ |
| M4 Hooks und ihr Zusammenspiel | `src/components/hooks/m4-refresh.test.tsx`             |
| M4 Bausteine                   | `src/lib/refresh-gate.test.ts`, `same-content.test.ts` |
| M2 Signatur                    | `src/lib/treasury-signature.test.ts`                   |
| M2 Hook mit rechnendem Server  | `src/components/hooks/m2-treasury-trigger.test.tsx`    |
| M3 Ladeentscheider             | `src/lib/map-refresh.test.ts`                          |
| M3 Kanalwächter                | `src/lib/realtime-supervisor.test.ts`                  |
| M3 Bibliothek 2.118.0 (T52)    | `src/lib/realtime-2118.test.ts`                        |
| M3 Verdrahtung                 | `src/components/m3-wiring.test.ts`                     |
| M2–M4 in der echten `<Game>`   | `src/components/game-refresh.test.tsx`                 |

Die M1-Fälle T1–T4 und T33 waren mit diesem Paket nicht umgesetzt (M1 hat einen eigenen Testplan:
`docs/hintergrund-polling-m1.md`). T24 und T32 betreffen Datenbank und Server und sind von diesem Paket
nicht berührt (T24: `eingangswaechter-0195.pg.test.ts`; T32 gehört zu M1).

## Erfolgsmessung

Zählerstände aus `pg_stat_statements` am Tag der Veröffentlichung und sieben Tage später notieren, Differenz je Tag
bilden. Kein Zurücksetzen der Statistik. Dazu die Zahl der angemeldeten Besitzer je Tag, damit beide Zeiträume
vergleichbar sind.

| Zähler                                                                                                                                 | Stand 15.11.–10.12. je Tag | Maßnahme |
| -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------: | -------- |
| neun Weltabfragen unter `service_role` (seeds, purchases, blessings, charters, encounters, first_roads, twin_votes, twin_works, gifts) |             je rund 16.700 | M2, M3   |
| `village_balance_checked`                                                                                                              |                rund 16.700 | M2, M3   |
| `stift_overview`                                                                                                                       |                rund 32.000 | M4       |
| Lesen von `civic_stages`, `civic_quota`                                                                                                |              nicht erhoben | M4       |
| `resource_overview_v2`                                                                                                                 |              nicht erhoben | (nur M1) |
| Kartenabfragen unter `authenticated`/`anon` (encounters, purchases, blessings, first_roads, charters, twin_votes, twin_works, seeds)   |              nicht erhoben | M3       |

Erwartung: `stift_overview` und die Gemeindebau-Abfragen fallen am deutlichsten. Die Weltabfragen sinken um den Anteil,
den fremde Realtime-Zeilen und Neuladungen bisher ausgelöst haben; der Minutentakt blieb als Sockel bis M1
(`docs/hintergrund-polling-m1.md`). Die Miete der Datenbankinstanz ändert sich nicht.
