# Realm-Isolation auf dem Server

Stand 07.12.2026 · Ausgangspunkt `main` `3f393d7c` (nach PR #154) · Auslöser: Kranichfeld-Forensik vom 07.12.2026

Dieses Dokument hält fest, was gefunden wurde, wie es behoben ist und welche Regel daraus für jeden künftigen Serverpfad folgt. Es ändert keine Spielregel, keine Formel, keine Migration und keinen gebuchten Beleg.

**Nicht behauptet:** dass dieser Fehler die beiden Kranichfelder Belege vom 02.12. und 06.12.2026 verursacht hat. Der Fehler ist im Code nachgewiesen und im Test reproduziert; die historischen Belege bleiben bis zu einem gesonderten Nachweis ungeklärt.

## 1. Der Fehler

Die aktive Karte ist Modulzustand:

| Modul | Zustand | Wirkung |
|---|---|---|
| `src/game/time.ts` | `tz`, `fmt`, `hours`, `cache`, `lab` | Realm-Uhr (Stunde, Wochentag, Tagesbeginn, Spieljahr), Labor-Schalter |
| `src/game/biome.ts` | `biome` | wählt die Inselform |
| `src/game/world.ts` | `geo`, `tcache`, `riverField`, `oceanMask` und rund 45 weitere Zwischenspeicher | Gelände, Flüsse, Küste, Straßen, Ortsform, Häuser |
| `disasters.ts`, `character.ts`, `commons.ts`, `weddings.ts`, `goods.ts`, `economy.ts`, `moving-family.ts`, `weather.ts`, `people.ts` | je eigene Zwischenspeicher | abgeleitet aus Gelände, Uhr oder beidem |

Ein Browser-Tab zeigt eine Karte und setzt sie einmal. Ein Server-Isolate bedient alle Karten, und seine Anfragen wechseln sich an jedem `await` ab. Daraus folgten zwei Fehler:

**A. Wettlauf.** Serverfunktionen riefen `setRealm(realm)` auf, warteten danach auf die Datenbank oder einen Modulimport und rechneten erst dann. Setzt eine andere Anfrage in der Wartezeit eine andere Karte, rechnet die erste mit fremdem Gelände und fremder Uhr.

**B. Reihenfolge.** Beim Kartenwechsel wurden nicht alle Zwischenspeicher geleert. Dieselbe Rechnung lieferte je nach vorher gerechneter Karte verschiedene Ergebnisse – auch ganz ohne Gleichzeitigkeit.

### Reproduktion auf `main` (`3f393d7c`), vor der Korrektur

| Test | Ergebnis auf `main` |
|---|---|
| Sequenztest (`realm-sequence.test.ts`, mit `setRealm` statt `inRealm`): Europe nach Europe II, Europe III, US-East, Asia; umgekehrt; warm; gleiches Dorf erst unter fremder Karte; gleiches `Seed[]` über Karten | **11 von 12 Fällen schlagen fehl** |
| Nebenläufigkeitstest auf dem echten Serverpfad (`realm-isolation.pg.test.ts`): eine US-East-Anfrage läuft an jedem `await` des Europe-Kassenabgleichs | **4 von 6 Fällen schlagen fehl.** Gebuchte Tageseinnahmen des Europe-Dorfs: 195, 197, 206, 214, 219, 214 statt 230, 267, 271, 274, 281, 278 |

Beide Tests laufen nach der Korrektur vollständig durch.

## 2. Bestandsaufnahme: alle Zugriffe auf den Realm-Zustand im Server (Stand `main`)

„Wartepunkt" = `await` zwischen `setRealm` und einer realmabhängigen Rechnung.

| Datei · Funktion | Wartepunkte nach `setRealm` | Danach gerechnet | Mögliche Auswirkung |
|---|---|---|---|
| `treasury.server.ts` · `calculateTreasuryOnce` | `settleWeddings`, `refreshResources`, `bookedDays`; außerdem `bookTaxDays` vor `economyWorldAt(input, now)`, das **vor** dem zweiten `setRealm` stand | `economyWorldAt`, `residentTax` für jeden offenen Steuertag und für heute | falsche, unveränderliche Steuerbelege; falsche Anzeige der Tageseinnahme |
| `treasury.server.ts` · `settleWeddings` (setzt selbst nichts, verlässt sich auf den Aufrufer) | `weddingSwitchState`, `activeQuarantine`, `bookedReceipts`, `bookRows` – vor jedem der drei `planReceipts` | Hochzeitskalender (Realm-Uhr, Feste, Bewohner) | falsche Hochzeitsbelege und Mitgiften; unbegründete Quarantäne eines Dorfs |
| `treasury.server.ts` · `certifyRank` | `await import("@/game/world")` | `townRank`, `rankInput`, `seaWays` | falsches Rangzertifikat; der Kaufwächter liest es |
| `treasury.server.ts` · `bookNothilfe` | `settleBeforeSpend`, `await import("@/game/world")` | `activeRuins`, `townRank`, `rankInput`, `seaWays` | Nothilfe abgelehnt oder zu Unrecht gebucht; falsches Rangzertifikat |
| `treasury.server.ts` · `settleBeforeSpendById` | keiner bis `economyWorldAt`; danach `settleWeddings` | wie `settleWeddings` | wie `settleWeddings` |
| `encounter.server.ts` · `bookEncounter` | `await import` (encounter-verify, rank, world) | `verifyEncounterChoice`, `townRank`, `rankInput`, `seaWays`; danach `settleBeforeSpend` | Begegnungsantwort zu Unrecht abgelehnt oder angenommen; falsches Rangzertifikat |
| `market.server.ts` · `bookMarket` | `await import("@/game/goods")` | `larderOf`, `boonsOf` | großer Marktverkauf zu Unrecht abgelehnt oder gebucht |
| `wedding-audit.server.ts` · `auditWeddings` / `auditVillage` | je Dorf mehrere Datenbankaufrufe | `planReceipts` | unbegründeter Befund, bei `apply` eine Quarantäne |
| `wedding-sweep.server.ts` · `sweepWeddings` | je Dorf `settleWeddings` | `planReceipts` | falsche Hochzeitsbelege, unbegründete Quarantäne |
| `resources.server.ts` · `certifySite` | keiner (bereits synchron gebaut) | `townCharacter` | nur Folgefehler B; der Positions-Zwischenspeicher wurde von Hand geleert |
| `civic-place.server.ts` · `certifyCivicPlace` | keiner (bereits synchron gebaut) | `economyWorldAt`, `canPlaceCivic` | nur Folgefehler B |
| `routes/api/public/build-mail.ts` | keiner je Dorf | `specialSites`, `buildMailDue`, `buildMailDoneAt` | nur Folgefehler B; ließ die Karte des letzten Dorfs gesetzt |
| `components/Game.tsx` | – (Browser, eine Karte) | – | nicht betroffen |
| `game/simulation/engine.ts`, `validate.ts` | – (Simulation, kein Server) | – | nicht betroffen |

Serverdateien mit Spielcode, aber ohne Realm-Zustand (nur Konstanten oder Funktionen, die den Realm als Argument bekommen): `chest-mail.ts` (`chestCap`), `ratsbuch.server.ts` (`requestChoices`), `client-protocol.ts` (`weddingSwitchSince`), `support.functions.ts`, `payments/webhook.ts`, `civic-place.functions.ts` (`MAP`). Der strenge Wächter (Abschnitt 5) läuft über Kassenabgleich, Rangzertifikat, Ortslage, Markt, Begegnung, Nothilfe, Gemeindebau-Platzierung, Hochzeitsabrechnung, Hochzeitslauf und Hochzeitsprüfung: Keiner dieser Pfade liest Kartenzustand außerhalb von `inRealm`. Der Baumail-Lauf (`build-mail.ts`) und die hier genannten Dateien ohne Realm-Zustand sind nur statisch geprüft, nicht mit dem Wächter.

Betroffen waren also nicht nur Steuerbelege, sondern jede serverseitige Ableitung eines Dorfs: Steuer, Hochzeiten, Rang, Begegnungen, Markt, Nothilfe, Hochzeitsprüfung.

## 3. Architekturentscheidung

Geprüft wurden drei Wege.

**a) Anfrage-lokaler Kontext.** Entweder den Realm als Argument durch den Spielcode führen oder ihn über `AsyncLocalStorage` bereitstellen. Verworfen für diese Korrektur:

- `world.ts` und seine Nachbarn halten Gelände und rund 60 Zwischenspeicher als Modulzustand, den Client und Server teilen. Ein expliziter Kontext heißt, die Signaturen fast aller Spielfunktionen zu ändern – in Code, der im Browser im Zeichenpfad läuft. Das ist ein Umbau, keine Fehlerkorrektur, und er berührt jede Regel.
- `AsyncLocalStorage` hängt an der Laufzeitumgebung. Die Hosting-Konfiguration liegt nicht im Repository; ob sie es bereitstellt, konnte ich nicht prüfen. Außerdem löst es nur die Frage „welche Karte gilt", nicht die Zwischenspeicher, und kostet einen Aufruf je Geländeabfrage.

**b) Zentrale Sperre über die ganze Anfrage.** Verworfen: Sie hielte die Karte über Datenbankwartezeiten, reihte unabhängige Anfragen aller Karten hintereinander und wäre nur richtig, wenn ausnahmslos jeder Pfad sie nimmt.

**c) Gewählt: synchrone Rechenabschnitte.**

```ts
inRealm(realm, () => { /* synchrone Rechnung */ })
```

- JavaScript führt eine synchrone Funktion ohne Unterbrechung aus. Innerhalb von `inRealm` kann keine andere Anfrage die Karte ändern. Das ist keine Sperre und keine Warteschlange: Datenbankaufrufe bleiben außerhalb, unabhängige Anfragen warten nie aufeinander.
- Der Realm steht an jeder Rechnung ausdrücklich dabei. Es gibt kein „gesetzt und später benutzt" mehr.
- Nach dem Abschnitt ist die Karte freigegeben. Was außerhalb rechnet, sieht den Startzustand des Prozesses, nie die Karte einer früheren Anfrage.
- Eine asynchrone Funktion wird abgelehnt (Typ und Laufzeit), ebenso eine andere Karte innerhalb eines Abschnitts.

Das ist der Weg, den `certifySite` und `certifyCivicPlace` bereits von Hand gingen („setRealm → reset → compute is synchronous"). Er ist jetzt eine Funktion mit Prüfungen statt einer Konvention in Kommentaren.

Der Einwand aus dem Auftrag – ein erneutes `setRealm` vor einem einzelnen `await` beweise nichts – trifft diesen Weg nicht: Hier wird nicht an einer Stelle nachgesetzt, sondern es gibt serverseitig kein `setRealm` mehr. Das prüft ein Test über alle Serverdateien.

### Zwischenspeicher

- `time.ts` meldet jeden Wechsel des Kartenzustands (Biom, Zeitzone, Labor) über `onRealmSwitch`.
- `world.ts` leert dabei **alle** seine Zwischenspeicher in einer Funktion (`voidWorld`), auch die nach `Seed[]`-Identität geführten `WeakMap`s. Vorher fehlten dort unter anderem Speichenrichtungen, Wegbiegungen, Geburtszeiten, Mühlenausweichplätze, Teiche und sämtliche `WeakMap`s.
- Die übrigen Module mit gelände- oder uhrabhängigen Zwischenspeichern melden sich selbst an (`disasters`, `character`, `commons`, `weddings`, `goods`, `economy`, `moving-family`, `weather`, `people`).
- Geleert wird sofort beim Wechsel, nicht erst bei der nächsten Geländeabfrage. Die Freigabe nach einem Abschnitt ist dagegen träge: Zwei Abschnitte derselben Karte hintereinander behalten alles.

Zu viel zu leeren kostet Rechenzeit, zu wenig liefert falsche Ergebnisse. Die Liste ist deshalb absichtlich vollständig und nicht auf die Speicher beschränkt, die heute nachweislich falsch waren.

## 4. Was sich im Code geändert hat

| Datei | Änderung |
|---|---|
| `src/game/time.ts` | `inRealm`, `onRealmSwitch`, `realmGuard`, `realmDepth`, `DEFAULT_REALM`; alle Leser des Kartenzustands gehen durch eine Prüfung; `setRealm` bleibt für Browser, Tests und Simulation |
| `src/game/biome.ts` | Leser des Bioms gehen durch dieselbe Prüfung |
| `src/game/world.ts` | `voidWorld`: vollständige Leerung, angemeldet bei `onRealmSwitch` |
| `disasters.ts`, `character.ts`, `commons.ts`, `weddings.ts`, `goods.ts`, `economy.ts`, `moving-family.ts`, `weather.ts`, `people.ts` | je eine Anmeldung bei `onRealmSwitch` |
| `treasury.server.ts` | `calculateTreasuryOnce`, `settleWeddings`, `certifyRank`, `bookNothilfe`, `settleBeforeSpendById` rechnen in `inRealm`; `realmOf` |
| `encounter.server.ts`, `market.server.ts`, `wedding-audit.server.ts`, `wedding-sweep.server.ts`, `resources.server.ts`, `civic-place.server.ts`, `routes/api/public/build-mail.ts` | rechnen in `inRealm`; Module werden vor dem Abschnitt geladen |
| `pg-supabase.testkit.ts` | Testersatz kennt `insert(...).select().single()` und `upsert` mit Überschreiben (nur Tests) |

Keine Rechenregel ist angefasst. In den Serverdateien ist nur verschoben, **wann** und **unter welcher Karte** dieselben Funktionen aufgerufen werden.

## 5. Tests

| Datei | Was sie belegt |
|---|---|
| `src/game/realm-sequence.test.ts` | A: gleiche Rechnung, gleiches Ergebnis nach jeder anderen Karte, in beiden Richtungen, kalt und warm; gleiches Dorf erst unter fremder Karte; gleiches `Seed[]` über Karten. Vergleich jeweils mit einem frisch geladenen Modulgraphen. Dazu das Verhalten von `inRealm` selbst |
| `src/lib/realm-isolation.pg.test.ts` | B und C auf dem echten Serverpfad gegen PostgreSQL mit vollständigem Schema: Eine Anfrage einer anderen Karte läuft an **jedem** Datenbankaufruf der Europe-Sitzung vollständig durch (gesteuert über den Testersatz, ohne Wartezeiten); die gebuchten Steuerbelege, Hochzeitsbelege, Rangzertifikate und Ortslagen müssen denen der Sitzung allein gleichen. Umgekehrte Richtung, drei Karten echt parallel, Hochzeitslauf und Hochzeitsprüfung unter Störung. Der strenge Wächter ist dabei scharf |
| `src/lib/realm-server-paths.test.ts` | keine Serverdatei ruft `setRealm`; kein `inRealm`-Abschnitt im Server ist `async` oder enthält `await` |
| `src/test/realm-battery.ts` | gemeinsame Testwelt und Rechenbatterie: Steuer, Rang, Haushalte, Straßen, Standorte, Brände, Fluten, Vorrat, Ortscharakter, Hochzeiten, Gemeindebau-Platzierung, Realm-Uhr |

## 6. Regel für künftigen Servercode

1. Serverdateien (`src/lib/**`, `src/routes/**`) rufen nie `setRealm`.
2. Jede Ableitung aus Dorfzeilen steht in `inRealm(realm, () => …)`. Module werden davor geladen, Datenbankaufrufe stehen davor oder danach.
3. Ein neuer Zwischenspeicher, dessen Inhalt von Gelände, Realm-Uhr oder Labor-Schalter abhängt, gehört in `voidWorld` (in `world.ts`) oder meldet sich bei `onRealmSwitch` an.
4. Ein neuer vertrauenswürdiger Pfad kommt in die `session` von `realm-isolation.pg.test.ts`.

## 7. Offen und bewusst nicht Teil dieser Korrektur

- **Der strenge Wächter ist in der Produktion nicht scharf.** Er wirft, sobald Kartenzustand außerhalb von `inRealm` gelesen wird. Die Startseite rendert `Game` auch auf dem Server; ob dieses Rendern Kartenzustand liest, habe ich nicht geprüft. Ein scharfer Wächter könnte dann die Seite brechen. Ohne ihn gilt: Außerhalb eines Abschnitts sieht Code den Startzustand, nicht die Karte einer anderen Anfrage. Das Scharfschalten ist eine eigene Entscheidung nach einer Prüfung des Server-Renderings.
- **Rechenzeit beim Kartenwechsel.** Wechseln sich Anfragen verschiedener Karten ab, wird das Gelände jedes Mal neu abgeleitet. Das war für die meisten Speicher schon vorher so. Eigene Speichersätze je Karte wären eine spätere Optimierung; gemessen habe ich in der Produktion nichts.
- **Laufzeitmodell des Hostings.** Dass ein Isolate mehrere Anfragen verschachtelt bearbeitet, entnehme ich der Buildkonfiguration (Cloudflare als Standardziel), nicht einer Beobachtung der Produktion.
- **Historische Belege.** Gebuchte Steuer- und Hochzeitsbelege werden nicht angefasst. Ob und welche früheren Belege betroffen sind, ist nicht untersucht.
- **Bestehende Hochzeitsquarantänen.** Der Fehler konnte eine unbegründete Quarantäne auslösen. Ob eine bestehende darauf zurückgeht, ist nicht untersucht.
