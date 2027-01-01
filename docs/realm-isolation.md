# Realm-Isolation auf dem Server

Stand 08.12.2026 (mit drei Nachbesserungen vor der PR-Freigabe) · Ausgangspunkt `main` `3f393d7c49dd1c6f19cef90f5f95f3b4e57ea1b4` (nach PR #154) · Auslöser: Kranichfeld-Forensik vom 07.12.2026

Dieses Dokument hält fest, was gefunden wurde, wie es behoben ist und welche Regel daraus für jeden künftigen Serverpfad folgt. Es ändert keine Spielregel, keine Formel, keine Migration und keinen gebuchten Beleg.

**Nicht behauptet:** dass dieser Fehler die beiden Kranichfelder Belege vom 02.12. und 06.12.2026 verursacht hat. Der Fehler ist im Code nachgewiesen und im Test reproduziert; die historischen Belege bleiben bis zu einem gesonderten Nachweis ungeklärt.

## 1. Nachgewiesene Codefehler

Die aktive Karte ist Modulzustand:

| Modul | Zustand | Wirkung |
|---|---|---|
| `src/game/time.ts` | `tz`, `fmt`, `hours`, `cache`, `lab` | Realm-Uhr (Stunde, Wochentag, Tagesbeginn, Spieljahr), Labor-Schalter |
| `src/game/biome.ts` | `biome` | wählt die Inselform |
| `src/game/world.ts` | `geo`, `tcache`, `riverField`, `oceanMask` und rund 45 weitere Zwischenspeicher | Gelände, Flüsse, Küste, Straßen, Ortsform, Häuser |
| `disasters.ts`, `character.ts`, `commons.ts`, `weddings.ts`, `goods.ts`, `economy.ts`, `moving-family.ts`, `weather.ts`, `people.ts`, `huts.ts` | je eigene Zwischenspeicher | abgeleitet aus Gelände, Uhr oder beidem |

Ein Browser-Tab zeigt eine Karte und setzt sie einmal. Ein Server-Isolate bedient alle Karten, und seine Anfragen wechseln sich an jedem `await` ab. Daraus folgten zwei Fehler:

**A. Wettlauf.** Serverfunktionen riefen `setRealm(realm)` auf, warteten danach auf die Datenbank oder einen Modulimport und rechneten erst dann. Setzt eine andere Anfrage in der Wartezeit eine andere Karte, rechnet die erste mit fremdem Gelände und fremder Uhr.

**B. Reihenfolge.** Beim Kartenwechsel wurden nicht alle Zwischenspeicher geleert. Dieselbe Rechnung lieferte je nach vorher gerechneter Karte verschiedene Ergebnisse – auch ganz ohne Gleichzeitigkeit.

## 1a. Reproduzierte Fehler vor der Korrektur (auf `main` `3f393d7c`)

| Test | Ergebnis auf `main` |
|---|---|
| Sequenztest (`realm-sequence.test.ts`, mit `setRealm` statt `inRealm`): Europe nach Europe II, Europe III, US-East, Asia; umgekehrt; warm; gleiches Dorf erst unter fremder Karte; gleiches `Seed[]` über Karten | **11 von 12 Fällen schlagen fehl** |
| Nebenläufigkeitstest auf dem echten Serverpfad (`realm-isolation.pg.test.ts`): eine US-East-Anfrage läuft an jedem `await` der Europe-Sitzung | **5 von 8 Fällen schlagen fehl.** Gebuchte Tageseinnahmen des Europe-Dorfs: 195, 197, 206, 214, 219, 214 statt 230, 267, 271, 274, 281, 278. Die Nothilfe für eine tatsächlich vorhandene Brandruine wird abgelehnt, weil der Rang nach dem Wartepunkt unter der fremden Karte gerechnet wird |

Beide Tests laufen nach der Korrektur vollständig durch. Protokolle der Läufe auf `main` liegen dem Übergabepaket bei.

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

Serverdateien mit Spielcode, aber ohne Realm-Zustand (nur Konstanten oder Funktionen, die den Realm als Argument bekommen): `chest-mail.ts` (`chestCap`), `ratsbuch.server.ts` (`requestChoices`), `client-protocol.ts` (`weddingSwitchSince`), `support.functions.ts`, `payments/webhook.ts`, `civic-place.functions.ts` (`MAP`). Der strenge Wächter (Abschnitt 5) läuft über Kassenabgleich, Rangzertifikat, Ortslage, Markt, Begegnung, Nothilfe, Gemeindebau-Platzierung, Hochzeitsabrechnung, Hochzeitslauf und Hochzeitsprüfung: Keiner dieser Pfade liest Kartenzustand außerhalb von `inRealm`. Der Baumail-Lauf (`build-mail.ts`) hat einen eigenen Test mit scharfem Wächter (`build-mail-realm.test.ts`). Die hier genannten Dateien ohne Realm-Zustand sind statisch geprüft.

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
- Eine asynchrone Funktion wird abgelehnt, in drei Schichten (Abschnitt 3a), ebenso eine andere Karte innerhalb eines Abschnitts und eine unbekannte Karte.

Das ist der Weg, den `certifySite` und `certifyCivicPlace` bereits von Hand gingen („setRealm → reset → compute is synchronous"). Er ist jetzt eine Funktion mit Prüfungen statt einer Konvention in Kommentaren.

Der Einwand aus dem Auftrag – ein erneutes `setRealm` vor einem einzelnen `await` beweise nichts – trifft diesen Weg nicht: Hier wird nicht an einer Stelle nachgesetzt, sondern es gibt serverseitig kein `setRealm` mehr. Das prüft ein Test über alle Serverdateien.

### 3a. Was die Ablehnung asynchroner Rechnungen garantiert – und was nicht

| Schicht | Garantie | Grenze |
|---|---|---|
| 1. Typen | Der Callback-Parameter ist beschränkt (`SyncComputation<F>`): `inRealm("asia", async () => …)` ist ein Compilerfehler, ebenso eine Funktion mit Rückgabetyp `Promise<…>`, `PromiseLike<…>` oder einer Vereinigung, die ein Promise enthält. Belegt durch sechs `@ts-expect-error` in `realm-async.test.ts`; `tsc --noEmit` schlägt fehl, wenn eine davon kein Fehler mehr ist | Ein Callback vom Typ `() => unknown` oder `() => any` und ein erzwungener Cast gehen am Typ vorbei |
| 2. Vor dem Aufruf | Eine native `async`-Funktion, ein asynchroner Generator und ein Generator werden an ihrer Kennung erkannt und abgelehnt, **ohne gestartet zu werden**. Kein Code davon läuft, auch nicht der Teil vor dem ersten `await`; es wird keine Karte gesetzt | Eine `async`-Funktion, die ein Build zu einer gewöhnlichen Funktion heruntercompiliert hätte, ist nicht erkennbar. Dieses Projekt baut mit Ziel ES2022; dort bleibt `async` nativ |
| 3. Nach dem Aufruf | Gibt eine gewöhnliche Funktion ein Promise oder Thenable zurück, wird das Ergebnis abgelehnt und die Karte freigegeben. Eine spätere Ablehnung dieses Promise wird abgefangen, es entsteht kein unbehandelter Promise-Fehler | Der synchrone Teil der Funktion **ist dann schon gelaufen** (unter der richtigen Karte). Was sie asynchron angestoßen hat, lässt sich nicht abbrechen: Es läuft später weiter, außerhalb jedes Abschnitts, und sieht den Startzustand – nie die Karte des abgelehnten Aufrufs. Unter dem strengen Wächter wirft es |

Der statische Test über die Serverdateien (kein `async`, kein `await` in einem `inRealm`-Aufruf) ist die vierte Schicht für den Code im Repository.

### 3b. Fehler beim Kartenwechsel

`depth` und `held` werden auch dann zurückgesetzt, wenn der Wechsel selbst fehlschlägt (er steht jetzt im `try`). Wirft ein Cache-Rücksetzer, laufen alle übrigen trotzdem, die Rechnung startet nicht, und der Zustand gilt als nicht angewendet: Der nächste Abschnitt oder der nächste Lesezugriff wendet seine Karte erneut vollständig an. Eine unbekannte Karte wird abgelehnt, bevor sich irgendetwas ändert.

### 3c. Realm-Werte von außen

`seeds.realm` ist in der Datenbank `NOT NULL` mit einer Prüfbedingung (`seeds_realm_check`); eine Dorfzeile nennt also immer eine bekannte Karte. Der Server verlässt sich darauf nicht stillschweigend: Jeder Realm-Wert, der in eine Rechnung geht – aus einer Dorfzeile, einer Anfrage oder einem Cron-Aufruf –, läuft durch `asRealm()`. Ein fehlender oder unbekannter Wert wirft, **bevor** etwas abgeleitet oder gebucht wird. Es gibt keinen Rückfall auf Europa mehr: weder das frühere `as Realm` (ein unbekannter Wert hätte die Zeitzone der Laufzeitumgebung und das Biom `undefined` ergeben) noch `realm ?? "europe"` im Baumail-Lauf.

`DEFAULT_REALM` bezeichnet nur noch den Startzustand des Prozesses (den auch das Server-Rendering sieht). Für Testwelten ohne `realm` ändert sich nichts an den reinen Spielfunktionen (`weddingSwitchSince(null)` usw.); nur die Serverfunktionen verlangen den Wert.

### Zwischenspeicher

- `time.ts` meldet jeden Wechsel des Kartenzustands (Biom, Zeitzone, Labor) über `onRealmSwitch`.
- `world.ts` leert dabei **alle** seine Zwischenspeicher in einer Funktion (`voidWorld`), auch die nach `Seed[]`-Identität geführten `WeakMap`s. Vorher fehlten dort unter anderem Speichenrichtungen, Wegbiegungen, Geburtszeiten, Mühlenausweichplätze, Teiche und sämtliche `WeakMap`s.
- Die übrigen Module mit gelände- oder uhrabhängigen Zwischenspeichern melden sich selbst an (`disasters`, `character`, `commons`, `weddings`, `goods`, `economy`, `moving-family`, `weather`, `people`).
- Geleert wird sofort beim Wechsel, nicht erst bei der nächsten Geländeabfrage. Die Freigabe nach einem Abschnitt ist dagegen träge: Zwei Abschnitte derselben Karte hintereinander behalten alles.
- **Genau eine Leerung je Wechsel.** Der Rücksetzer von `world.ts` für einen Kartenwechsel (`worldSwitched`) merkt sich die Geografie, für die er geleert hat. Er bekommt die angewendete Karte von `time.ts` übergeben und liest das Biom aus der Konstantentabelle `BIOME_OF` – nicht aus dem Zustand. Ein ungeprüfter Lesezugriff auf das aktive Biom (`biomeNow`, im dritten Commit vorübergehend eingeführt) ist wieder entfernt; ein Test sichert, dass `biome.ts` keinen solchen Zugriff exportiert, damit der strenge Wächter nicht umgangen werden kann. Die nächste Geländeabfrage findet in `syncGeo` deshalb kein „neues Biom" mehr und leert nicht ein zweites Mal. Vorher lief `voidWorld` – und mit ihm jeder `onGeoChange`-Rücksetzer – je Wechsel zweimal: einmal über `onRealmSwitch`, einmal über `syncGeo`, weil `voidWorld` den Wert `geo` nicht setzte (die Messung zeigte 60 Leerungen bei 30 Wechseln). `syncGeo` bleibt als Absicherung bestehen: Wird das Biom direkt geändert (`setBiome` ohne `time.ts`), leert die nächste Geländeabfrage `world.ts` einmal.

Zu viel zu leeren kostet Rechenzeit, zu wenig liefert falsche Ergebnisse. Die Liste ist deshalb absichtlich vollständig und nicht auf die Speicher beschränkt, die heute nachweislich falsch waren.

## 4. Was sich im Code geändert hat

| Datei | Änderung |
|---|---|
| `src/game/time.ts` | `inRealm` (mit `SyncComputation`), `asRealm`, `isRealm`, `onRealmSwitch`, `realmGuard`, `realmDepth`, `DEFAULT_REALM`; alle Leser des Kartenzustands gehen durch eine Prüfung; `setRealm` bleibt für Browser, Tests und Simulation |
| `src/game/biome.ts` | Leser des Bioms gehen durch dieselbe Prüfung. Es gibt keinen ungeprüften Lesezugriff auf das aktive Biom |
| `src/game/world.ts` | `voidWorld`: vollständige Leerung; `worldSwitched(realm)` meldet sie bei `onRealmSwitch` an und merkt sich die Geografie aus der übergebenen Karte und der Tabelle `BIOME_OF`; `setRealmProbe` (Messsonde, standardmäßig aus) |
| `disasters.ts`, `character.ts`, `commons.ts`, `weddings.ts`, `goods.ts`, `economy.ts`, `moving-family.ts`, `weather.ts`, `people.ts`, `huts.ts` | je eine Anmeldung bei `onRealmSwitch` |
| `treasury.server.ts` | `calculateTreasuryOnce`, `settleWeddings`, `certifyRank`, `bookNothilfe`, `settleBeforeSpendById` rechnen in `inRealm`; `realmOf` |
| `encounter.server.ts`, `market.server.ts`, `wedding-audit.server.ts`, `wedding-sweep.server.ts`, `resources.server.ts`, `civic-place.server.ts`, `routes/api/public/build-mail.ts` | rechnen in `inRealm`; Module werden vor dem Abschnitt geladen |
| `pg-supabase.testkit.ts` | Testersatz kennt `insert(...).select().single()` und `upsert` mit Überschreiben und setzt den Rollen-Anspruch des Servers, den die Wächter über `auth.role()` lesen (nur Tests) |
| `scripts/realm-switch-messung.ts` | Messskript zu Abschnitt 7b; schaltet die Sonde nur mit `--sonde` ein und misst die Zeiten ohne sie |

Keine Rechenregel ist angefasst. In den Serverdateien ist nur verschoben, **wann** und **unter welcher Karte** dieselben Funktionen aufgerufen werden.

## 5. Nachgewiesene Korrektheit nach der Korrektur

| Datei | Was sie belegt |
|---|---|
| `src/game/realm-sequence.test.ts` | **Sequenz:** gleiche Rechnung, gleiches Ergebnis nach jeder anderen Karte, in beiden Richtungen, kalt und warm; gleiches Dorf erst unter fremder Karte; gleiches `Seed[]` über Karten. Vergleich jeweils mit einem frisch geladenen Modulgraphen |
| `src/lib/realm-isolation.pg.test.ts` | **Nebenläufigkeit und Wirtschaftsintegrität** auf dem echten Serverpfad gegen PostgreSQL mit vollständigem Schema. Eine Anfrage einer anderen Karte läuft an **jedem** Datenbankaufruf der Europe-Sitzung vollständig durch (gesteuert über den Testersatz, ohne Wartezeiten, ohne Zufall); Steuerbelege, Hochzeitsbelege, Rangzertifikate, Ortslagen und Antworten müssen denen der Sitzung allein gleichen. Gegenrichtung; drei Karten echt parallel; Hochzeitslauf und Hochzeitsprüfung unter Störung. Der strenge Wächter ist scharf |
| … darin B4 | **Nothilfe, vollständiger Erfolgszweig:** ein Dorf mit laufendem Wiederaufbau nach einem Brand; Ruine gefunden, Hochzeitsabrechnung abgewartet, Ruine erneut geprüft, Rang, Bürger und Wege abgeleitet, Rangzertifikat geschrieben, Nothilfe für 80 Mark gebucht. Die fremde Anfrage läuft genau am Wartepunkt zwischen „Ruine gefunden" und „Rang gerechnet". Das Dorf steht an einer Stelle, an der sich Europe und US-East um mindestens 8 Haushalte unterscheiden. Die Hauptdörfer der Sitzung haben keine Ruine; dort endet der Aufruf wie zuvor bei `noRuin` |
| … darin B5 | **Unbekannte Karte:** jeder vertrauenswürdige Pfad lehnt `"mars"`, `""` und `"Europe"` ab, ohne etwas zu buchen; die Datenbank lehnt eine Dorfzeile mit unbekannter Karte ab |
| `src/game/realm-async.test.ts` | **Negativfälle von `inRealm`:** Typschranke; `async`-Funktion läuft nicht an (Nebenwirkung vor und nach dem `await` bleibt aus); Generatoren; Promise aus gewöhnlicher Funktion ohne unbehandelten Fehler; die dokumentierte Grenze; Thenables; unbekannte Karte; fehlschlagender Rücksetzer; verschachtelter Fehler |
| `src/components/game-ssr-realm.test.tsx` | **Server-Rendering:** siehe Abschnitt 7a |
| `src/game/realm-reset-count.test.ts` | **Eine Rücksetzung je Wechsel:** je Kartenwechsel genau eine Leerung von `world.ts` und genau ein Lauf jedes `onRealmSwitch`- und `onGeoChange`-Rücksetzers, auch nach Geländeabfragen und für ganze Dorfrechnungen; keine bei gleicher Karte; die träge Freigabe; Europe ↔ Labor; `setRealm` im Browser; direkte Biomänderung leert weiterhin einmal. Ohne die Korrektur schlagen vier der sechs Fälle fehl |
| `src/lib/build-mail-realm.test.ts` | **Baumail-Lauf:** der echte Routen-Handler mit drei Dörfern gleicher Lage und gleicher Käufe auf Europe, US-East und Europe III, in drei Reihenfolgen. Jedes Dorf wird in einem `inRealm`-Abschnitt seiner Karte gerechnet (Tiefe 1, Zeitzone, Biom); die Bauplätze aus `specialSites` sind die des jeweiligen Geländes; die Due-Einträge gleichen Referenzwerten, die je Karte in einem eigenen Prozess allein berechnet wurden; danach ist kein Abschnitt offen und der Startzustand sichtbar; strenger Wächter scharf. Eine Dorfzeile mit unbekannter Karte bricht den Lauf ab, bevor etwas eingereiht wird. Datenbank, Cron-Geheimnis, Postausgang und Versand sind ersetzt; es wird keine E-Mail verschickt |
| `src/lib/realm-server-paths.test.ts` | keine Serverdatei ruft `setRealm`; kein `inRealm`-Abschnitt im Server ist `async` oder enthält `await`; **Speicherkatalog** (Umfang siehe unten) |
| `src/test/realm-battery.ts` | gemeinsame Testwelt und Rechenbatterie: Steuer, Rang, Haushalte, Straßen, Standorte, Brände, Fluten, Vorrat, Ortscharakter, Hochzeiten, Gemeindebau-Platzierung, Realm-Uhr |

Prüfstand: Nach dem zweiten Commit lief die gesamte Suite (372 Dateien, 3043 Tests, PostgreSQL 16, keiner fehlgeschlagen). Der dritte und der vierte Commit ändern im Spielcode nur den Rücksetzer in `world.ts`, die Übergabe der Karte an die Rücksetzer in `time.ts`, die Messsonde und einen Lesezugriff in `biome.ts`; nach beiden liefen Typprüfung, Build, alle Realm-Tests (Sequenz, Nebenläufigkeit mit Nothilfe, Negativfälle, Server-Rendering, Rücksetzzähler, Baumail, Katalog) und alle Tests unter `src/game`, die `setRealm` oder `setBiome` verwenden. Zahlen im Übergabepaket.

### Prüfung aller `setRealm`-Fundstellen am Endstand

| Fundstelle | Einordnung |
|---|---|
| `src/game/time.ts` | Definition |
| `src/components/Game.tsx:1130` | Browser, in `loadRealm` innerhalb eines `useEffect`; läuft beim Server-Rendering nicht (Abschnitt 7a) |
| `src/game/simulation/engine.ts`, `validate.ts` | Langzeitsimulation, kein Serverpfad |
| `src/lib/**`, `src/routes/**` | keine (durch Test gesichert) |

### Speicherkatalog

**Was der Katalogtest abdeckt:** alle produktiven `.ts`- und `.tsx`-Dateien unter `src/game`, rekursiv – die Spielmodule selbst sowie `lang/` (Texte), `simulation/` (Langzeitsimulation, vom Spiel nie importiert) und `__ref/` (alte Referenzfassungen, gegen die Vergleichstests rechnen). Ausgenommen sind nur Test- und Benchmarkdateien; kein Verzeichnis wird ausgelassen, auch nicht `__ref/` oder `simulation/` (beide enthalten derzeit keinen solchen Speicher). Erkannt wird eine Deklaration am Zeilenanfang der Form `const|let name = new Map|WeakMap|Front(…)()` mit leerer Argumentliste. Jeder Fund muss beim Kartenwechsel geleert werden (genannt in `voidWorld` oder in einem `onRealmSwitch`-/`onGeoChange`-Rücksetzer derselben Datei) oder mit Begründung in der Liste der kartenunabhängigen stehen. Der Test prüft an Beispielen, dass er einen neuen, nicht eingeordneten Speicher findet – auch in einem Unterverzeichnis.

**Was er nicht erkennt:** Einzelwert-Speicher (`let cache: X | null = null`), Speicher in Objektfeldern oder Arrays und Speicher, die in Funktionen angelegt werden. Diese sind von Hand durchgesehen:

| Speicher | Stand |
|---|---|
| `world.ts`: `tcache`, `riverField`, `oceanMask`, `snId`/`snVal`, `lastSeeds`/`lastTick`/`lastLab`/`lastCache`, `linkKey`/`linkCache`/`roadIdx`, `pathSheets`, `chainMemo` | in `voidWorld` geleert |
| `weather.ts`: `cache`, `coverCache` | über `onRealmSwitch` geleert |
| `people.ts`: `paintedSolid`/`paintedKey`, `wetMemo` | über `onRealmSwitch` geleert |
| `sitz-ebene.ts`: `rows`, `tiles` | gespeicherte Burgen der geladenen Karte, nur im Browser gefüllt (`Game.tsx`); auf dem Server immer leer, kein Geländewert |
| `time.ts`: `cache`, `hours` | mit der Zeitzone ersetzt |
| `time.ts`: `wdFmt`, `dsFmt`; `feasts.ts`: `fmt`; `sun.ts`: `cache` | führen die Zeitzone im Schlüssel |
| `wonders.ts`: `cache`; `court.ts`: `site`, `pieceM`; `character.ts`: `cache` | über `resetWonders`, `resetCourt`, `resetCharacters` in `voidWorld` |
| `river-flow.ts`: `seaDist`, `blocks`; `water-look.ts`: Masken | über `onGeoChange` |

**Vom Test erfasst (leer angelegte `Map`/`WeakMap`/`Front`):** `world.ts` 36, alle in `voidWorld`. `disasters` 4, `commons` 2, `river-flow` 2, `weddings`, `goods`, `economy`, `moving-family` je 1 und `people` 6 von 7: geleert über `onRealmSwitch` oder `onGeoChange`. Als kartenunabhängig begründet: `time.hours` (wird mit der Zeitzone ersetzt), `character.cache` (über `resetCharacters`), `people.remote` (Positionen anderer Spieler im Browser), `stiftungszeit.spanCache` (nur aus Kaufzeilen), `traits.chosen` (Spielerwahl) sowie die Zeichen-, Sprite-, Ton- und Messspeicher des Browsers (`render.ts`, `nature-sprites.ts`, `building-sprites.ts`, `folk-sprites.ts`, `walk-rig.ts`, `man-walk8.ts`, `figure.ts`, `fire.ts`, `season-art.ts`, `winter-way.ts`, `water-look.brushes`, `dog.ts`, `audio.ts`, `perf-probe.ts`), die in keinem Serverpfad laufen.

## 6. Regel für künftigen Servercode

1. Serverdateien (`src/lib/**`, `src/routes/**`) rufen nie `setRealm`.
2. Jede Ableitung aus Dorfzeilen steht in `inRealm(asRealm(realm), () => …)`. Module werden davor geladen, Datenbankaufrufe stehen davor oder danach. Kein `as Realm` und kein Rückfallwert für einen Realm von außen.
3. Ein neuer Zwischenspeicher, dessen Inhalt von Gelände, Realm-Uhr oder Labor-Schalter abhängt, gehört in `voidWorld` (in `world.ts`) oder meldet sich bei `onRealmSwitch` an. Der Katalogtest schlägt fehl, bis er dort steht oder als kartenunabhängig begründet ist.
4. Ein neuer vertrauenswürdiger Pfad kommt in die `session` von `realm-isolation.pg.test.ts`.

## 7. Server-Rendering, Messung, verbleibende Unsicherheiten

### 7a. Server-Rendering (geklärt)

Geprüft am Stand des Zweigs, belegt durch `game-ssr-realm.test.tsx`. **Das ist ein Komponententest des Server-Renderings, kein vollständiger End-to-End-SSR-Test** (Testgrenze am Ende dieses Abschnitts): Er ruft `renderToString(<Game serverTime=… />)` aus `react-dom/server` direkt auf.

- `routes/index.tsx` rendert `Game` nach dem Loader `getServerTime()`.
- Der einzige `setRealm`-Aufruf in `Game.tsx` steht in `loadRealm`, das aus einem `useEffect` gestartet wird. Effekte laufen beim Server-Rendering nicht: Der Test zählt null Aufrufe von `setRealm` und `inRealm`.
- Das Rendern liest trotzdem Kartenzustand: `clock()` in `Game.tsx` (Zeile 1990 am Stand des Zweigs) – mit dem Startzustand Europa.
- Nach Rechenabschnitten anderer Karten (Asia, Labor) ist das gerenderte HTML zeichengleich mit dem davor; Zeitzone, Labor-Schalter und Gelände stehen wieder im Startzustand. Zwischen Anfragen bleibt kein Kartenzustand zurück.

**Grenze:** Der strenge Wächter (`realmGuard.strict`) darf in der Produktion nicht global eingeschaltet werden. Der Test zeigt, dass das Server-Rendering dann mit „Realm state read outside inRealm()" abbricht. Der Wächter ist ein Testwerkzeug. In der Produktion gilt stattdessen: Außerhalb eines Abschnitts sieht Code den Startzustand (Europa), nie die Karte einer anderen Anfrage. Das serverseitig gerenderte HTML zeigt damit für jeden Spieler die Europa-Uhr, bis der Tab seine Karte lädt – so wie vor der Korrektur in einem frisch gestarteten Prozess.

**Testgrenze.** Der Test rendert die Komponente `Game` direkt, ohne den Router, ohne die Route `routes/index.tsx` mit ihrem Loader, ohne den Server-Einstieg (nitro/Cloudflare) und ohne HTTP-Anfrage. Dabei schreibt der Lauf mehrfach die Warnung „useRouter must be used inside a <RouterProvider> component!“ auf die Fehlerausgabe (im Protokoll sichtbar): Router-Hooks in `Game` laufen im Test außerhalb eines `RouterProvider`. Das Rendern bricht daran nicht ab, aber was erst über den Router entsteht, ist nicht mitgerendert. Belegt ist damit: Das Rendern von `Game` setzt keine Karte, liest die Uhr im Startzustand, und Rechenabschnitte anderer Karten hinterlassen im selben Prozess nichts. **Nicht** belegt ist: das Verhalten der ganzen Anfragekette im echten Server-Build, Hydration im Browser und das Verhalten mehrerer Isolates in der Produktion. Dass die Route `Game` nach dem Loader rendert, ist am Code gelesen, nicht durch einen Lauf geprüft.

### 7b. Performance-Messung

**Messinstrumentierung.** Im zweiten und dritten Commit zählte `world.ts` bei jedem Cache-Miss von `terrain()` und bei jeder Neuberechnung von Ozeanmaske und Flussfeld mit (`realmCacheStats`), ohne dass das abschaltbar war. Im vierten Commit ist das bereinigt: Die vier Zähler liegen hinter einer Messsonde (`setRealmProbe`), die standardmäßig aus ist und nur vom Messskript und von einem Test eingeschaltet wird. Ohne Sonde bleibt an den vier Stellen eine Nullprüfung – an einer Stelle, an der ohnehin neu gerechnet wird (Cache-Miss, Kartenfeld, Leerung), nie bei einem Cache-Treffer. Keine Spielregel liest die Zähler.

**Die Zahlen der früheren Fassungen dieses Abschnitts (Übergabepakete 2 und 3) sind als möglicherweise durch die Messinstrumentierung beeinflusst zu lesen.** Sie wurden mit ständig mitlaufenden Zählern genommen, und der Vergleich mit `main` lief über ein zweites, eigenes Skript. Die folgende Messung ersetzt sie.

**Verfahren.** Ein Skript (`scripts/realm-switch-messung.ts`) für alle Stände, jeweils im Checkout des gemessenen Standes aufgerufen; es bricht ab, wenn das Arbeitsverzeichnis nicht der gemessene Checkout ist (sonst löst der Alias der Batterie unbemerkt den Spielcode eines anderen Standes auf – beim ersten Versuch dieser Messung ist genau das passiert und aufgefallen). Rechenbatterie aus `realm-battery.ts` für ein Dorf (Steuer an drei Tagen, Rang, Haushalte, Straßen, Standorte, Brände, Vorrat, Ortscharakter, Hochzeiten, Platzierung, Uhr). Node 22, Container mit 2 Kernen, 30 Rechnungen je Folge nach Aufwärmen, drei Runden in wechselnder Reihenfolge der Stände. Keine Produktionsmessung.

Vier Stände: `main` `3f393d7c` (Kartenwechsel über `setRealm`); dritter Commit (Zähler laufen immer mit); vierter Commit ohne Sonde (so läuft der Code in der Produktion); vierter Commit mit Sonde.

**Kennzahl.** Die Tabelle nennt den *oberen Median*: den mittleren der sortierten Messwerte einer Folge, bei gerader Anzahl den größeren der beiden mittleren Werte (bei 30 Rechnungen den 16., bei 400 den 201., bei den 10 Einzelmessungen der Kartenfelder den 6.) – nicht deren Mittel wie beim üblichen mathematischen Median. Alle Folgen haben eine gerade Anzahl; die Werte sind deshalb gleich dem üblichen Median oder größer, nie kleiner. Die Einzelwerte sind nicht aufbewahrt, der übliche Median lässt sich aus den Protokollen nicht nachrechnen. In den Protokollen dieser Messung heißt die Spalte noch „Median“; das Skript benennt sie seit dem fünften Commit richtig, gerechnet wird unverändert. Die Zeile „Europe ×3, dann US-East“ nennt das arithmetische Mittel.

Oberer Median in ms je Dorfrechnung, drei Runden:

| Folge | `main` | Commit 3 (Zähler immer an) | Commit 4, Sonde aus | Commit 4, Sonde ein |
|---|---|---|---|---|
| nur Europe (400 Rechnungen) | 3,8 / 4,1 / 4,2 | 3,9 / 4,1 / 4,1 | 4,0 / 4,2 / 4,3 | 4,0 |
| nur US-East (400 Rechnungen) | 2,4 / 2,6 / 2,6 | 2,4 / 2,4 / 2,6 | 2,4 / 2,5 / 2,5 | 2,4 |
| Europe / US-East abwechselnd | 422 / 424 / 425 | 475 / 482 / 486 | 469 / 474 / 474 | 472 / 477 / 483 |
| Europe / US-East / Asia reihum | 447 / 448 / 459 | 471 / 480 / 485 | 466 / 471 / 476 | 478 / 484 / 486 |
| Europe ×3, dann US-East (Mittel) | 206 / 212 / 213 | 234 / 234 / 239 | 228 / 233 / 242 | 230 / 234 / 237 |
| Europe / Europe II abwechselnd | 374 / 380 / 385 | 421 / 427 / 429 | 415 / 415 / 427 | 421 / 427 / 430 |

Mit Sonde gezählt (vierter Commit): je Kartenwechsel eine Leerung von `world.ts`, ein Lauf jedes `onRealmSwitch`- und `onGeoChange`-Rücksetzers, eine Ozeanmaske, ein Flussfeld und rund 62 000–66 000 Geländekacheln für die Dorfrechnung.

Aufteilung der Kosten einer Dorfrechnung nach einem Kartenwechsel (Europe / US-East abwechselnd):

| Anteil | Größe | Beleg |
|---|---|---|
| **Geländeneuberechnung** – Ozeanmaske und Flussfeld der ganzen Karte | 378–390 ms auf `main`, 383–390 ms auf dem Zweig | Einzelmessung im Skript; das tat `syncGeo` schon auf `main` |
| … dazu die Ableitung des Dorfs auf neuem Gelände | rund 35–45 ms auf `main` | Rest bis 422–425 ms |
| **Zusätzliche Kosten der korrekten Cache-Rücksetzung** | **nur für Europe / US-East abwechselnd:** rund 45–50 ms (etwa 11–12 %). Andere Folgen haben andere gemessene Differenzen: drei Karten reihum rund 20–25 ms, Europe / Europe II rund 35–45 ms, Europe ×3 dann US-East rund 20–25 ms im Mittel je Rechnung (dort folgt nur jede zweite Rechnung auf einen Wechsel) | Commit 4 ohne Sonde gegen `main`. Ursache: Speicher, die auf `main` fälschlich stehen blieben (Speichen, Wegbiegungen, Straßenverläufe, `WeakMap`s), werden jetzt neu abgeleitet. Das reine Leeren kostet 0,07–0,25 ms je Wechsel (auf `main` 0,035 ms) |
| **Kosten der Messinstrumentierung** | nicht von der Streuung zu trennen: Commit 3 liegt 1–12 ms über Commit 4 ohne Sonde, Commit 4 mit Sonde 3–9 ms darüber; die Runden desselben Standes streuen um bis zu 11 ms | Vergleich der Spalten. Größenordnung höchstens 1–2 % |
| Innerhalb einer Karte | kein Unterschied zwischen den vier Ständen | 3,8–4,3 ms und 2,4–2,6 ms |

Einordnung:

- **Innerhalb einer Karte kostet die Korrektur nichts Messbares.**
- **Ein Kartenwechsel war schon auf `main` teuer** (rund 0,42 s für die nächste Dorfrechnung), fast ganz wegen der Kartenfelder.
- **Die Korrektur legt in der Folge Europe / US-East rund 45–50 ms je Rechnung nach einem Wechsel drauf**; in den anderen gemessenen Folgen sind es rund 20–45 ms. Eine allgemeine Zahl „je Kartenwechsel“ gibt die Messung nicht her. Die Größenordnung der früheren Fassungen hält damit auch ohne Messinstrumentierung.
- **Die Messinstrumentierung hat die früheren Zahlen nicht erkennbar verfälscht**; ihr Einfluss liegt innerhalb der Streuung. Im Produktionspfad läuft sie nicht mehr.

Bewertung: Die Architektur ist für einen Betrieb vertretbar, in dem ein Isolate überwiegend eine Karte bedient; dort ändert sich nichts. Wechseln sich in einem Isolate zwei Karten bei jeder Anfrage ab, kostet jede abgeleitete Anfrage knapp eine halbe Sekunde Rechenzeit – das war auf `main` mit 0,42 s schon so und ist kein Ergebnis der Korrektur, aber eine reale Last. Wie oft das in der Produktion vorkommt, ist nicht gemessen. Eine Optimierung (Kartenfelder je Karte behalten) ist bewusst nicht Teil dieser Korrektur.

### 7c. Verbleibende Unsicherheiten

- **Laufzeitmodell des Hostings.** Dass ein Isolate mehrere Anfragen verschachtelt bearbeitet, entnehme ich der Buildkonfiguration (Cloudflare als Standardziel), nicht einer Beobachtung der Produktion.
- **Häufigkeit von Kartenwechseln in der Produktion** und damit die tatsächliche Last aus 7b sind nicht gemessen.
- **Laufzeitprüfung asynchroner Rechnungen** hat die in 3a genannten Grenzen.
- **Der Baumail-Lauf** ist jetzt mit dem echten Handler getestet, aber gegen ersetzte Datenbankabfragen; die Abfragen selbst und der Postausgang sind dort nicht Gegenstand (dafür gibt es `build-mail-outbox.pg.test.ts`).
- **PostgreSQL 17 und die Langzeitsimulationen** sind lokal nicht gelaufen. Nach dem dritten und vierten Commit lief nicht noch einmal die gesamte Suite, sondern die im Abschnitt 5 genannte Auswahl.
- **Messung:** ein Container, zwei Kerne, Streuung zwischen den Runden bis rund 11 ms; Unterschiede in dieser Größe sind nicht belastbar.
- **Historische Belege.** Gebuchte Steuer- und Hochzeitsbelege werden nicht angefasst. Ob und welche früheren Belege betroffen sind, ist nicht untersucht. Die Kranichfelder Belege bleiben ungeklärt.
- **Bestehende Hochzeitsquarantänen.** Der Fehler konnte eine unbegründete Quarantäne auslösen. Ob eine bestehende darauf zurückgeht, ist nicht untersucht.
