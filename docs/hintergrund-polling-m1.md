# Hintergrund-Polling (M1)

Stand 10.12.2026. Vierte Maßnahme des Kassenabgleich-Pakets (M2–M4: `docs/kassenabgleich-m2-m4.md`). Reiner
Client-Code: keine Migration, kein SQL, keine neue Serverfunktion, kein neuer Serverlauf, keine Spielregel und keine
Buchungsreihenfolge geändert.

## Die Regel

Automatische Abfragen des eigenen Dorfs laufen nur, solange der Tab sichtbar ist. Wird er wieder sichtbar, wird einmal
geprüft, was fällig ist. Abfragen, die eine Aktion des Spielers auslöst, laufen immer.

Vorher lief der Kassenabgleich in jedem offenen Tab des Besitzers jede Minute, auch im verborgenen. Jeder Abgleich liest
auf dem Server die ganze Karte (rund 25 Datenbankanfragen); die Rohstoffabfrage kam im selben Takt dazu, und jeder Kauf
irgendeines Dorfs löste im verborgenen Tab drei weitere Abfragen aus.

## Was im verborgenen Tab ruht

| Abfrage                                         | sichtbar                               | verborgen (seit M1) | bei der Rückkehr                                                         |
| ----------------------------------------------- | -------------------------------------- | ------------------- | ------------------------------------------------------------------------ |
| Kassenabgleich (`settleTreasury`)               | alle 60 s und bei geänderter Signatur  | nichts              | ein Abgleich, wenn die Signatur anders ist oder der letzte 60 s her ist  |
| Rohstoffübersicht (`resource_overview_v2`)      | alle 60 s und bei geänderter Kaufliste | nichts              | eine Abfrage, wenn die Liste anders ist oder die letzte 60 s her ist     |
| Gemeindebau (`civic_stages`, `civic_quota`)     | bei geänderter Liste oder Rohstofflage | nichts              | eine Abfrage, wenn sich etwas geändert hat                               |
| Stiftung (`stift_overview`)                     | wie Gemeindebau, dazu Karte und Frist  | nichts              | eine Abfrage, wenn sich etwas geändert hat (Karte und Frist wie seit M4) |
| Zeitabgleich (`getServerTime`, keine Datenbank) | alle 10 min                            | nichts              | der Abgleich des Aufwachens (`wireWake`, wie bisher)                     |
| Fest- und Hinweisbeleg (`feast_reads`)          | alle 60 s, solange etwas ansteht       | nichts              | eine Prüfung, wenn die letzte 60 s her ist                               |

Unverändert und unabhängig von der Sichtbarkeit: der Abgleich vor jeder Geldaktion (`prepareSpend` →
`refreshAccounting`) und jede Abfrage, die eine Aktion des Spielers anstößt (`refreshResources`, `refreshCivic`,
`refreshStiftung`). Unverändert ist auch die Kartenneuladung (M3, `MapRefresher`) und der Realtime-Kanal.

Ein kurzer Tabwechsel kostet nichts zusätzlich: Die Minute zählt ab dem letzten Lauf, nicht ab der Rückkehr. Mehrere
Änderungen während der Abwesenheit ergeben einen Lauf. Eine laufende Anfrage läuft beim Verbergen zu Ende, ihre
Antwort wird übernommen; abgebrochen wird nichts. Eine im Hintergrund geöffnete Seite fragt Kasse, Rohstoffe, Zeit und
Belege erst beim ersten Sichtbarwerden (die Kartenladung des Seitenaufrufs selbst ist kein Polling und läuft sofort).

## Bausteine

- `src/lib/page-visibility.ts` – der eine Sichtbarkeitsspeicher. Wahrheit ist `document.visibilityState`; gemeldet
  wird bei `visibilitychange`, und bei `pageshow` und `focus` wird nur nachgesehen, damit ein ausgebliebenes Ereignis
  den Takt nicht dauerhaft anhält. Der Speicher hält keine Kopie des Zustands.
- `src/lib/visible-poll.ts` – die Entscheidung „jetzt lesen oder warten“ als reine Logik (`VisiblePoll`): aktiv nur
  eingeschaltet und sichtbar; ein Lauf sofort, wenn der Schlüssel vom Schlüssel des letzten Laufs abweicht, sonst
  sobald `every` seit dem letzten Lauf vergangen ist; nie mehr als ein Timer; gemessen mit der Wanduhr, damit Schlaf
  des Rechners mitzählt. `every: null` heißt: nur Änderungen.
- `src/components/hooks/useVisiblePoll.ts` – der Hook darum, dazu `usePageVisible()`.
- `useTreasurySync`, `useResources`, `useCivic`, `useStiftung` nutzen den Hook statt eigener Effekte und Timer. Die
  Sperren darunter sind unverändert: `coalescedRefresh` (Kasse), `refreshGate` (`must` bei Änderung, `fresh` beim
  Zeittakt), der Zähler in `useCivic`.
- `Game.tsx`: Zeitabgleich und die beiden Belegprüfungen laufen über denselben Hook.

Nicht geändert: `map-refresh.ts`, `realtime-supervisor.ts`, `treasury-refresh.ts`, `refresh-gate.ts`, alles unter
`src/lib/treasury*.ts`, jede Migration.

## Was das für Buchungen heißt

Der Kassenabgleich liest nicht nur, er bucht: offene Steuertage (höchstens sieben je Lauf), fällige Hochzeiten und
offene Rohstoff- und Gemeindebautage. Die Rohstoffübersicht bucht offene Rohstoff- und Gemeindebautage ebenfalls. Einen
Serverlauf, der das ohne Client tut, gibt es nicht. Ein verborgener Tab wird damit behandelt wie ein geschlossener:
Die Buchungen warten, bis der Spieler zurück ist. Verloren geht nichts — jeder Tag wird für seinen eigenen Zeitpunkt
gebucht, und die Kassenrechnung ordnet nach diesem Zeitpunkt, nicht nach dem der Buchung.

### Gemeindebau (Entscheidung Stephan, 10.12.2026: akzeptiert)

Ein nachgeholter Gemeindebau-Tag kauft am Kontor nur mit Geld, das damals gebucht in der Truhe lag
(`civic_cash_from`, Migration 0148), und der Abgleich bucht in der Reihenfolge Hochzeiten, Rohstoff- und
Gemeindebautage, Steuertage. Den nachgeholten Tagen fehlen deshalb die Steuern derselben Abwesenheit.

- Ein Dorf mit durchgehend sichtbarem Tab bucht jeden Steuertag binnen einer Minute und kauft am nächsten Tagesbeginn.
- Ein Dorf, das dieselben Tage nachholt, kauft an diesen Tagen bei leerer Truhe nichts.
- Nichts geht verloren: Das Kontingent (4 Holz und 3 Stein je Tag, bis zu 30 Tage) bleibt stehen, das Geld bleibt in
  der Truhe, und der **nächste gebuchte Tag nach der Rückkehr** holt den Kauf nach. Material und Fertigstellung kommen
  um diese Zeit später.
- Ohne offene Stufe gibt es keinen Unterschied.

Das galt schon immer für jeden geschlossenen Tab. Seit M1 gilt es auch für einen Tab, der nur verborgen offen ist.
Festgehalten in `src/lib/hintergrund-polling-m1.pg.test.ts` (G1–G3): echtes Schema, echter Kassenabgleich, beide Wege
mit denselben fünf Tagen und denselben Steuern. Wer die Buchungsreihenfolge oder `civic_cash_from` ändert, ändert
dieses Ergebnis; das ist eine Regeländerung mit eigener Freigabe.

### Truhenmail (Prüfung und Befund)

Die Route `/api/public/chest-mail` ist unverändert. Sie liest den **gebuchten** Kassenstand
(`village_balance_checked`) und schreibt, wenn er mindestens 90 % der Truhe erreicht und der letzte Brief mehr als drei
Tage her ist.

- **Nach dem nächsten erfolgreichen Abgleich wird die Mail nachgeholt.** Der Abgleich bucht die offenen Tage, der
  nächste Lauf der Route sieht den gebuchten Stand und schreibt einmal. Die Route merkt sich keinen verpassten
  Zeitpunkt, den sie überspringen könnte; ein gescheiterter Versand vermerkt nichts und wird beim nächsten Lauf
  wiederholt. Belegt in T1–T4 derselben Testdatei, mit der echten Route und dem echten Abgleich.
- Die Mail richtet sich nach dem Stand beim Lauf: Wer nach der Rückkehr gleich ausgibt, bekommt keine mehr.
- Sind mehr als sieben Steuertage offen, bucht der erste Abgleich sieben und der nächste Minutentakt den Rest. Bleibt
  der Tab danach nicht sichtbar, wartet der Rest bis zum nächsten Blick.
- **Was nicht nachgeholt wird:** Für einen Spieler, der gar nicht zurückkommt, läuft kein Abgleich, also wächst der
  gebuchte Stand nicht, also kommt die Mail nicht — es sei denn, die Truhe lag schon beim letzten Abgleich über der
  Schwelle. Das ist kein Fehler von M1, sondern gilt seit jeher für jeden geschlossenen Tab; neu ist nur, dass ein
  verborgener Tab die Buchung nicht mehr nebenbei in Gang hält.

Kleinstmögliche Abhilfe, **nicht umgesetzt** (Entscheidung Stephan steht aus): Die bestehende Route ruft für die
Dörfer, die sie ohnehin prüft (Mail eingeschaltet, letzter Brief über drei Tage her), vor dem Lesen des Kassenstands
den bestehenden Kassenabgleich (`calculateTreasury`). Kein neuer Lauf, keine neue Funktion, keine Migration. Folgen,
die zu entscheiden wären: Für diese Dörfer würde dann unabhängig vom Browser gebucht (auch die Gemeindebautage, also
näher am Verhalten des sichtbaren Tabs); je Lauf und fälligem Dorf fiele ein Kassenabgleich an; ein Rückstand von mehr
als sieben Tagen bräuchte mehrere Läufe.

### Kassenabgleich und Rohstoffabfrage zugleich

Bei der Rückkehr starten beide fast gleichzeitig, und beide können dieselben offenen Rohstoff- und Gemeindebautage
buchen. Beide enden in derselben Datenbankfunktion `resource_refresh_try`. Sie sperrt die Dorfzeile
(`SELECT … FROM seeds … FOR UPDATE`) und liest den Buchungsstand danach ein zweites Mal; wer die Sperre als Zweiter
bekommt, findet die Tage gebucht und bucht nichts. Dieselbe Sperre nimmt zusätzlich jeder Eintrag ins Rohstoffbuch
(`resource_ledger_guard`), auch die beiden Startzeilen vor dem zweiten Blick. Darunter liegen eindeutige Zeilen je Tag
(`resource_ledger`, Kontorzeile je Stufe und Tag, Steuertag je Dorf und Tag) und die Tagesmarke des Kontingents.

Geprüft in P0–P5: beide warten an der Sperre, in beiden Reihenfolgen; ein Abgleich und sechs Abfragen ohne gestellte
Reihenfolge; zwei Abgleiche zugleich; zehn direkte Aufrufe, von denen höchstens einer bucht. Das Ergebnis ist immer der
Stand eines einzelnen Aufrufs. Gegenprobe am 10.12.2026 in einer Wegwerf-Datenbank: Ohne die Sperre in
`resource_refresh_try` bestehen die Verhaltenstests weiter (die zweite Sperre trägt), ohne beide Sperren scheitern
sie (zusätzliche Buchzeilen, zehn Aufrufe melden „gebucht“).

Die Reihenfolge zwischen den beiden ändert am Gemeindebau nichts: Wer auch zuerst bucht, bucht die Tage der
Abwesenheit, bevor der Abgleich deren Steuern bucht.

## Tests

| Datei                                         | Inhalt                                                                                                                                          |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/visible-poll.test.ts`                | die Zeitlogik: Takt, Verbergen, kurze und lange Abwesenheit, Schlaf, gleichzeitige Meldungen, zwei Tabs, Zufallsabläufe (T1–T8, T10, T11)       |
| `src/lib/page-visibility.test.ts`             | der Sichtbarkeitsspeicher                                                                                                                       |
| `src/components/hooks/m1-background.test.tsx` | die vier echten Hooks gegen einen rechnenden Server: T1–T7, T9, T10, T12, T13; nach 3 und 10 Tagen dieselben Buchungen wie durchgehend sichtbar |
| `src/components/game-refresh.test.tsx`        | die echte `<Game>`-Komponente: 30 Minuten verborgen ohne jede Abfrage, Rückkehr, gleichzeitige Ereignisse mit Wiederbeitritt, Schlaf            |
| `src/lib/hintergrund-polling-m1.pg.test.ts`   | PostgreSQL mit vollständigem Schema und echtem Abgleich: Truhenmail (T), parallele Nachholung (P), Gemeindebau (G)                              |
| `scripts/m1-browser-check.mjs`                | die vier echten Hooks in einem echten Chrome mit echtem Tabwechsel (kein Teil der CI, siehe unten)                                              |

Bewusst umgestellt wurden die vier Tests, die das alte Hintergrund-Polling festhielten: je einer in
`m2-treasury-trigger.test.tsx` (Verhalten) und dort einer zur Verdrahtung, einer in `m4-refresh.test.tsx`, einer in
`game-refresh.test.tsx`. Alle übrigen Tests aus M2–M4 sind unverändert.

T8 (mehrere Tabs) ist auf der Ebene der Zeitlogik geprüft: Zwei Tabs teilen sich im Test kein `document`, deshalb
lassen sich zwei Sichtbarkeiten nicht in einer jsdom-Umgebung nebeneinander stellen. Eine Abstimmung zwischen Tabs
gibt es nicht; zwei gleichzeitig sichtbare Fenster lesen beide.

## Prüfung im echten Browser

`node scripts/m1-browser-check.mjs` bündelt die vier echten Hooks mit dem echten Speicher und der echten Zeitlogik,
öffnet sie in Chrome und verbirgt den Tab durch einen wirklichen Tabwechsel (DevTools-Protokoll, keine zusätzliche
Abhängigkeit). Ersetzt sind Server und Datenbank durch Zähler, die sich merken, ob der Tab beim Aufruf sichtbar war.
Ablauf: Start, 125 s sichtbar, gut fünf Minuten verborgen mit fremden Käufen und eigenen Zeilen, Rückkehr, ein
weiterer Takt, sechs schnelle Tabwechsel. Mit `M1_REF=origin/main` laufen die Hooks eines anderen Stands als
Gegenprobe.

Ergebnis vom 10.12.2026, Chrome 158.0.8127.107 unter Linux, je ein Lauf ohne Fenster (`--headless=new`) und mit
echtem Fenster auf einem virtuellen Bildschirm (Xvfb) — beide gleich — und die Gegenprobe mit den Hooks von `main`
(`b923a20`):

| Abschnitt                                        | mit M1 (beide Läufe)                                          | Hooks von `main`                                                |
| ------------------------------------------------ | ------------------------------------------------------------- | --------------------------------------------------------------- |
| 125 s sichtbar                                   | 2 Abgleiche, 2 Rohstoffabfragen                               | 2 Abgleiche, 2 Rohstoffabfragen                                 |
| 320 s verborgen, 7 fremde Käufe, 2 eigene Zeilen | keine Abfrage                                                 | 5 Abgleiche, je 7 Rohstoff-, Gemeindebau- und Stiftungsabfragen |
| Rückkehr                                         | 1 Abgleich, je 1 Rohstoff-, Gemeindebau- und Stiftungsabfrage | 1 Abgleich (der gewöhnliche Takt)                               |
| eine Minute danach                               | 1 Abgleich, 1 Rohstoffabfrage                                 | 1 Abgleich, 1 Rohstoffabfrage                                   |
| sechs Tabwechsel in 30 s                         | keine Abfrage                                                 | 1 Rohstoffabfrage (der gewöhnliche Takt)                        |
| Aufrufe aus verborgenem Tab im ganzen Lauf       | 0                                                             | 33                                                              |

Das Skript prüft **nicht** das Spiel selbst.

Von Hand zu prüfen bleibt (nach der Veröffentlichung, mit geöffneter Netzwerkansicht):

1. Spiel öffnen, anmelden, eigenes Dorf. In der Netzwerkansicht nach `_serverFn` und `resource_overview_v2`
   filtern. Der Kassenabgleich ist die POST-Anfrage an `/_serverFn/…`, die jede Minute kommt (der Name
   `settleTreasury` steht im veröffentlichten Stand nicht in der Adresse); der Zeitabgleich ist eine GET-Anfrage alle
   zehn Minuten. Erwartet: je ein Kassenabgleich und eine Rohstoffabfrage je Minute.
2. Zu einem anderen Tab wechseln, zehn Minuten warten. Erwartet: keine Anfrage an `/_serverFn/…` und keine an
   `resource_overview_v2`, `civic_stages`, `civic_quota`, `stift_overview`, `feast_reads` in dieser Zeit.
3. Zurückwechseln. Erwartet: genau ein Kassenabgleich, die Kartenneuladung von M3, die Truhe zeigt den Stand.
4. Fenster minimieren statt Tab wechseln: wie 2 und 3.
5. Rechner mit sichtbarem Spiel schlafen legen, nach einigen Minuten aufwecken. Erwartet: ein Kassenabgleich, eine
   Kartenneuladung, keine Serie.
6. Dasselbe einmal in Firefox und Safari und einmal auf einem Mobilgerät (App wechseln, zurückkehren).
7. Zwei Tabs desselben Kontos: nur der sichtbare ruft.

Nicht automatisch prüfbar war: das Verhalten von Firefox, Safari und mobilen Browsern, die Zustellung von Realtime im
Hintergrund durch den gehosteten Dienst und das Zusammenspiel mit der echten Anmeldung.

## Nicht Teil dieses Pakets

- **Kartenweite Kaufliste:** Rohstoffe, Gemeindebau und Stiftung hängen weiter an der Kaufliste der ganzen Karte
  (Befund aus PR #172). Im sichtbaren Tab liest deshalb der Kauf irgendeines Dorfs und jede Kartenneuladung diese drei
  je einmal neu; bei der Rückkehr nach mehr als 30 s folgt nach der Kartenneuladung eine zweite Runde. Abhilfe wäre eine
  Signatur der eigenen Zeilen wie bei M2 — eigenes Folgepaket.
- **Sichtbares, unbeaufsichtigtes Fenster:** pollt weiter. Eine Leerlaufpause wäre eine Produktentscheidung.
- **Alte Clients:** pollen weiter, bis sie neu geladen werden; ein verborgener alter Tab lädt nie von selbst neu. Ein
  erzwungenes Neuladen gibt es nicht.
- **Abstimmung zwischen Tabs** und ein **Serverlauf für die Buchungen** (der beide Folgen oben für alle Spieler
  auflösen würde): eigene Entscheidungen.

## Erfolgsmessung

Aufrufe je Stunde der Kern-Tabellen des Abgleichs (`seeds`, `purchases`, `blessings`, `charters`, `encounters`,
`first_roads`, `twin_votes`, `twin_works`, `gifts`, `civic_sites`) und von `resource_overview_v2` vor und nach der
Veröffentlichung, zur selben Tageszeit; am deutlichsten in den Nachtstunden. Die Wirkung kommt verzögert, weil alte
Clients weiterlaufen. Die feste Miete der Datenbank sinkt dadurch nicht; Ziel sind weniger unnötige Abfragen, weniger
Worker-Rechenzeit und geringere Last.
