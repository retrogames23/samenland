# Kombinierter Benchmark für das iPhone (`?perf=1&bench=1`)

Stand: 15.12.2026, Zweig `perf/kombinierter-benchmark` auf `main` = `88d6bf32` (nach PR #181).
Ein Aufruf, ein Lauf, eine JSON-Datei: Ladeverhalten, erste Ansicht, vier Zoomszenen und das Mid-Profil.

**Kurzfassung**

- Aufruf: `https://samenland.app/?perf=1&bench=1` — der Lauf startet von selbst und endet mit Knöpfen zum Sichern
  der einen JSON-Datei (`kind: "samenland-bench"`, `version: 2`).
- Der Bericht beantwortet zwei Fragen getrennt: **Wann ist die erste Dorfansicht vollständig dargestellt?**
  (`load.firstView`) und **wann sind alle Bildanforderungen der Seite abgeschlossen?** (`load.assets`). Keine der
  beiden hält die andere auf (Nachbesserung vom 15.12., Abschnitt 2a).
- Im Browser geprüft (Chrome 158, ferngesteuert): Die Zahl der Bildanforderungen, die Herkunft aus dem
  Zwischenspeicher und die gezeichneten Bilder stimmen mit einer unabhängigen Zählung von außen überein
  (Abschnitt 6).
- **Nicht geprüft: jedes Verhalten auf einem echten iPhone.** Es gab keinen Gerätezugang. Was erst das Gerät
  zeigen kann, steht in Abschnitt 7. Eine Geräteabnahme wird nicht behauptet.
- Ohne `?perf=1` geschieht nichts: kein Eingriff, kein Zeitgeber, kein Element (Test in jsdom, Abschnitt 6).

Die Angaben sind gekennzeichnet: **Gemessen** (Browserlauf), **Im Code nachgewiesen** (Test oder Lesen des
Codes), **Offen** (nur am Gerät zu klären).

---

## 1. Ausgangszustand und untersuchte Dateien

| Datei | Befund |
|---|---|
| `src/game/perf-probe.ts` (288 Zeilen) | Einzige Messsonde. `?bench=1`: vier Szenen (4 s Einschwingen, 8 s Messung), Ergebnis als Liste von vier Zeilen, Download über `<a download>.click()` ohne Tippen. `?bench=mid`: eigenes Profil (20 Frames Aufwärmen, mindestens 120 gemessen, selbsttätiges Ende nach 360), eigener Download. Feine Messpunkte und der Zeichenaufruf-Zähler waren eine Konstante beim Laden der Seite. Speicherprobe alle 5 s, auch mitten in einer Messung. |
| `src/components/Game.tsx` | Setzt den Kamerahaken `__perfCam` (Zeile 1389), schaltet unter `perf` die Bildtaktung ab (1398), ruft `pBegin("draw")`/`pEnd`/`pFrame` je Frame (1424–1426). Kartendaten sind am Ende von `loadRealm` da (1275). |
| `src/game/render.ts` | Alle Spannen und Zähler (`pBegin`, `pFB`, `pCount`, `pCache`, `pEvict`); `perfFine()` wird je Frame gelesen (5102) — ein Umschalten zwischen zwei Frames ist also möglich. |
| `src/game/world.ts`, `nature-sprites.ts` | `pSA` (structureAt-Aufrufe), `pCount` für Bäume. |
| `src/components/LoadingScreen.tsx`, `src/game/assets.ts` | Start-Vorlader (`startCoreLoad`) und Ladebildschirm (nur beim ersten Besuch je Tab, Ende bei 100 % oder nach 6 s). |
| `src/game/building-sprites.ts`, `folk-sprites.ts`, `nature-sprites.ts`, `season-art.ts` | Gebäude-Vorlader (300 ms nach dem `load`-Ereignis, startet sich selbst) und die Nachlader bei Bedarf; fertig heißt überall `complete && naturalWidth`. |
| `scripts/perf/*.py`, `docs/perf/*.json` | Playwright-Skripte lesen `window.__perf.summary()` direkt; nur `devbench.py` wertet den Download von `?bench=1` aus. |
| Tests | Für die Sonde gab es **keine** Tests. |

**Wann ist die Sonde da?** (Im Code nachgewiesen, gemessen) Sie wird mit dem Skript der Seite ausgewertet — nach
HTML, CSS und dem Herunterladen des Skripts, aber **vor** dem ersten Rendern von React und damit vor jedem
Vorlader (die starten in Effekten bzw. 300 ms nach `load`). Vorbei sind zu diesem Zeitpunkt: Verbindungsaufbau,
HTML, CSS, das Skript selbst, Bilder im HTML. Diese liefert der Browser nachträglich aus seinem Puffer
(Resource Timing, Navigation Timing). Gemessen lokal: Sonde bei 0,21–0,24 s nach Navigationsbeginn, Start-Vorlader bei 0,44–0,47 s; bei 9 Mbit/s
bei 3,8 s und bei 1,6 Mbit/s erst bei 19,6 s, weil das Skript so lange lädt.

## 2. Umgesetzte Architektur

Drei Dateien, alle nur unter `?perf=1` tätig:

| Datei | Aufgabe |
|---|---|
| `src/game/perf-load.ts` (neu) | Lade-Erfassung. Drei getrennte Quellen: (1) **angefordert / geladen / aus dem Zwischenspeicher** aus den Einträgen des Browsers (`PerformanceObserver`, gepuffert, Puffer auf 4000 Einträge erhöht); (2) **zugewiesen / fertig / fehlgeschlagen** je Bildelement über die `src`-Zuweisung und die Ereignisse `load`/`error`; (3) **gezeichnet**: erstes Malen jedes Bildelements auf eine Zeichenfläche (`drawImage`, `createPattern`). Dazu reine Auswertungsfunktionen (`classifyResource`, `summarizeImages`, `requestTimeline`, `firstView`). |
| `src/game/perf-bench.ts` (neu) | Der Ablauf (`runCombined`) über eine Schnittstelle zum Gastgeber — dadurch im Test mit künstlicher Uhr vollständig abspielbar. Baut den Bericht, prüft ihn (`checkReport`), wählt den Weg der Übergabe (`exportPlan`). |
| `src/game/perf-probe.ts` (erweitert) | Stellt den echten Gastgeber, die Statuszeile und die Knöpfe. Feine Messpunkte und Zeichenaufruf-Zähler sind jetzt zur Laufzeit schaltbar. `?bench=mid` und `?bench=flat` unverändert. |

Außerhalb dieser Dateien wurden nur wirkungslose Marken gesetzt (ohne `?perf=1` kehren sie nach einer Prüfung
zurück):

- `LoadingScreen.tsx`: `pMark("splash.shown" | "splash.skipped" | "splash.fade" | "splash.gone")` und
  `pImgRole("preload")` um den Aufruf von `startCoreLoad()` herum.
- `Game.tsx`: `pMark("map.data", { realm, villages, ownVillage })` am Ende von `loadRealm`.

`assets.ts`, `building-sprites.ts`, die Nachlader, `render.ts` und alle Spielregeln sind **nicht** angefasst.

**Entscheidungen, die vom früheren Lauf abweichen, mit Begründung**

| Änderung | Grund |
|---|---|
| `?bench=1` liefert einen Bericht statt einer Liste von vier Zeilen | Auftrag: eine Datei je Lauf mit Lade- und Renderteil. `scripts/perf/devbench.py` ist angepasst. |
| Start sofort statt 8 s nach Erscheinen der Kamera | Die Ladephase ersetzt die feste Wartezeit: Die Szenen beginnen, wenn die erste Ansicht zur Ruhe gekommen ist. |
| Keine Speicherprobe alle 5 s im kombinierten Lauf | Die Probe geht alle erfassten Zeichenflächen durch. Sie fällt sonst zufällig in ein Messfenster. Stattdessen je eine Probe vor und nach jeder Szene; ihre Dauer steht im Bericht (`censusMs`). |
| Feine Messpunkte nur im Mid-Profil | Sie verändern die Zeichenzeit deutlich (Abschnitt 5). Die vier Szenen bleiben so mit früheren Läufen vergleichbar. |
| Kein Download ohne Tippen auf Geräten mit Berührungsbildschirm | Siehe Abschnitt 3, Übergabe der Datei. |

Unverändert: vier Szenen (`near` 2,6 · `mid` 0,8 · `overview` 0,12 · `maxout` 0,025), 4 s Einschwingen und 8 s
Messung je Szene, Mid-Profil mit 20 Frames Aufwärmen und selbsttätigem Ende nach 360 gemessenen Frames
(mindestens 120), Parameter `benchtile`, `weather`, `season`, `perfclock`.

## 2a. Erste Ansicht und Laden aller Bilder — zwei getrennte Urteile (Nachbesserung, Schema 2)

**Der Fehler der ersten Fassung.** Die erste Ansicht galt erst als abgeschlossen, wenn *keine einzige*
Bildanforderung der Seite mehr offen war — auch nicht die des Start-Vorladers und des Gebäude-Vorladers, die
Bilder für andere Dörfer, Zoomstufen und die Stube holen. Im langsamen Netz endete die Beobachtung deshalb am
Zeitlimit, gleichgültig wie es um die Ansicht stand.

**Was die Rohdaten des langsamen Laufs wirklich zeigen** (`langsam-erster-aufruf.json` der ersten Fassung): Am
Ende der Beobachtung waren 18 Bilder gemalt und 471 Adressen offen. Die 18 waren aber nicht der ganze Bedarf der
Ansicht, sondern nur, was bis dahin angekommen war: Von den 65 Bildern, die dieselbe Ansicht im schnellen Lauf
malt, fehlten 47, und 45 davon standen unter den offenen. Die Ansicht war zu diesem Zeitpunkt also **nicht**
vollständig — nur konnte die erste Fassung diese 45 nicht von den übrigen 426 unterscheiden. Genau das leistet
die Nachbesserung.

**Woran erkannt wird, ob eine offene Anforderung zur Ansicht gehört.** Das Spiel fragt jedes Bildelement, bevor es
es malt, ob es da ist (`complete`, dazu `naturalWidth`) — in allen Ladern und Zeichenstellen, ohne Ausnahme
(Im Code nachgewiesen: Durchsicht von `src/game` und `src/components`; ein Test schlägt fehl, sobald ein Lader
anders wartet, etwa über `onload` oder `decode()`). Die Lade-Erfassung beobachtet diese Frage während der
Ladephase. Daraus folgt je offener Adresse:

| Zustand | Bedeutung | Wirkung auf die erste Ansicht |
|---|---|---|
| `askedRecently` | Der Zeichencode hat in den letzten 4 s danach gefragt | **hält sie auf** — die Ansicht wartet auf dieses Bild |
| `askedEarlier` | Es wurde einmal gefragt, seither nicht mehr (was es brauchte, ist nicht mehr im Bild) | hält sie nicht auf, wird ausgewiesen |
| `neverAsked` | Niemand fragt: reines Vorladen | hält sie nicht auf |
| `inDocument` | Ein `<img>` der Seite: Der Browser malt es selbst, niemand fragt | Zugehörigkeit nicht feststellbar → Ansicht `uncertain` |

Vier Sekunden, weil ein direkt gezeichnetes Bild in jedem Frame gefragt wird und eine gebackene Kachel, der noch
ein Bild fehlt, spätestens alle zwei Sekunden neu gebacken wird. Dieses Backen hält die Ansicht zusätzlich über
die Zähler der Kacheln auf, auch wenn die Frage einmal länger ausbleibt.

**Erste Ansicht** (`load.firstView.status`):

- `complete` — zwei Sekunden lang wurde kein Bild zum ersten Mal gemalt und keine Kachel gebacken oder vermisst,
  die Kartendaten sind da, und keine offene Anforderung wird vom Zeichencode gefragt. `completeAt` ist der letzte
  Fortschritt davor (letztes erstes Malen oder letztes Backen), nicht der Moment des Urteils (`judgedAt`).
- `uncertain` — sie sieht vollständig aus, aber für offene Anforderungen ist die Zugehörigkeit nicht feststellbar:
  keine Lade-Erfassung, die Frage lässt sich in diesem Browser nicht beobachten (`relevanceKnown: false`) und es
  ist etwas offen, oder ein `<img>` der Seite ist offen. Solche Anforderungen werden **nicht** stillschweigend als
  belanglos gewertet.
- `incomplete` — das Zeitlimit kam zuerst. `reasons` nennt den Grund, `open.askedRecently` die Bilder, auf die die
  Ansicht wartete; `completeAt` ist `null`, `lowerBoundAt` der letzte gesehene Fortschritt (Untergrenze).

Nach dem Urteil ist die erste Ansicht eingefroren: Was später zum ersten Mal gemalt wird (eine Figur läuft ins
Bild), zählt nicht mehr dazu.

**Laden aller Bilder** (`load.assets.status`): `settled` — kein Bildelement wartet mehr und seit zwei Sekunden
endete keine Anforderung; `settledAt` ist das Ende der letzten Anforderung. `limit` — das Zeitlimit kam zuerst;
`openAtObservationEnd` zählt die offenen Adressen nach Rolle und Zustand. `unavailable` — keine Lade-Erfassung.
Das Urteil wird bei jedem Blick neu gefällt: Eine Pause zwischen zwei Ladern ist kein Ende. Es gilt für die
Beobachtung bis zu ihrem Ende; was die Szenen danach anfordern (andere Zoomstufen), steht in
`load.images` und `load.assets.openAtReport`.

**Ablauf.** Beide Fragen teilen sich eine Beobachtung und ein Zeitlimit (`benchloadmax`, Vorgabe 120 s). Die
Beobachtung endet, sobald beide beantwortet sind, sonst am Limit. Ist die Ansicht fertig, während noch geladen
wird, wechselt die Statuszeile auf „Erste Ansicht fertig – übrige Bilder laden noch …“. Die Szenen beginnen
weiterhin erst danach, damit sie nicht in das Laden fallen; fiel das Limit vorher, vermerkt der Bericht, dass sie
während des Ladens liefen.

**Neuer Eingriff, nur in der Ladephase:** Die beiden Abfragen `complete` und `naturalWidth` an Bildelementen
laufen durch eine dünne Hülle (ein Vergleich je Abfrage; bei einem offenen Bild ein Zeitstempel). Sie wird
zusammen mit dem Malbeobachter vor der ersten Szene entfernt (Im Code nachgewiesen und im Browser gemessen:
Zeichenfunktionen und Abfragen danach wieder die ursprünglichen).

**Gemessen mit der neuen Fassung** (Build `routes-DojXu6dv.js`, sonst wie Abschnitt 6):

| Lauf | Erste Ansicht: Status | vollständig (`completeAt`) | gemalte Bilder | offen beim Urteil / am Limit | Alle Bilder: Status | Ende des Ladens (`settledAt`) |
|---|---|---|---|---|---|---|
| Telefon, erster Aufruf | `complete` | 8,84 s | 60 | 0 | `settled` | 7,42 s |
| Telefon, zweiter Aufruf | `complete` | 11,70 s | 57 | 0 | `settled` | 6,73 s |
| Desktop | `complete` | 22,90 s | 62 | 0 | `settled` | 21,80 s |
| 9 Mbit/s, 170 ms | `complete` | 33,88 s | 52 | 0 | `settled` | 33,41 s |
| 1,6 Mbit/s, Limit 300 s | `complete` | 161,99 s | 52 | 1 (nie gefragt, Start-Vorlader) | `settled` | 166,61 s |
| 1,6 Mbit/s, Limit 15 s | `incomplete` | — (Untergrenze 37,40 s) | 18 | 468: **27 gefragt**, 131 früher gefragt, 310 nie gefragt | `limit` | — (468 offen; am Ende des Laufs 153) |

- **Limit 15 s:** Die Ansicht ist unvollständig wegen genau der 27 Bilder, nach denen der Zeichencode noch fragt —
  Gehöfte, Bäckerei, Kapelle, Mühle, Brunnen, Kuh, Henne und andere der im Bild stehenden Dörfer (Liste in
  `load.firstView.open.askedRecently`). Die 441 übrigen offenen Adressen halten sie nicht auf.
- **Limit 300 s:** Die Ansicht ist fertig, während noch eine Anforderung des Start-Vorladers offen ist; die
  Statuszeile zeigte „Erste Ansicht fertig – übrige Bilder laden noch …“, das Laden endete 4,6 s später.
- **Erste Ansicht und Laden liegen in diesen Läufen dicht beieinander**, im langsamen Netz, weil die Bilder der
  Ansicht hinter den vorgeladenen in der Warteschlange stehen (Grenze 4b in Abschnitt 5); im schnellen, weil das
  Vorladen nach 1,6 s durch ist und die Ansicht danach noch eigene Bilder nachlädt und bäckt. Dass die Ansicht
  *vor* dem Ende des Ladens fertig sein kann, zeigen hier nur der 300-s-Lauf und die Tests; wie weit beides auf
  einem Gerät im echten Netz auseinanderliegt, ist **offen**.
- Im schnellen Lauf endet das Laden (7,42 s) *vor* der vollständigen Ansicht (8,84 s): Das letzte Bild war da,
  die letzte Kachel wurde 1,4 s später gebacken. Beide Zeitpunkte sind unabhängig.
- Gegenprobe wie in Abschnitt 6: Bildanforderungen Mitschnitt / Bericht 515 / 515, 504 / 504, 505 / 505,
  504 / 504, 504 / 504; gemalte Bilder ohne Abweichung von der unabhängigen Zählung (je + 10 eingebettete); keine
  Fehler. `?bench=mid` unverändert (359 Frames, 18 Felder).

## 3. Ablauf und Aufruf

```
https://samenland.app/?perf=1&bench=1
```

Für vergleichbare Läufe (Live gegen Vorschau) dieselben Zusätze verwenden, zum Beispiel:

```
?perf=1&bench=1&benchtile=<x>,<y>&weather=clear&season=autumn&perfclock=2026-11-10T11:00:00Z
```

| Parameter | Wirkung |
|---|---|
| `benchtile=x,y` | Kachel, auf die die Kamera in den vier Szenen und im Mid-Profil springt. Ohne Angabe: 306,420 für die Szenen und 324,442 für das Mid-Profil (die bisherigen Vorgaben — beide liegen auf der Testkarte). **Für Live und Vorschau dieselbe Kachel angeben.** |
| `midtile=x,y` | Nur für das Mid-Profil eine andere Kachel. |
| `weather`, `season`, `perfclock` | Wie bisher (festes Wetter, feste Jahreszeit nur auf der Testkarte, feste Uhrzeit). |
| `benchloadmax=Sekunden` | Zeitlimit der Beobachtung (erste Ansicht und Laden aller Bilder gemeinsam), Vorgabe 120. |
| `perfdetail=1` | Feine Messpunkte im ganzen Lauf (verfälscht die vier Szenen; der Bericht vermerkt es). |

**Schritte** (die Statuszeile oben links wechselt nur zwischen den Schritten, nie in einem Messfenster):

1. **Sonde startet** beim Auswerten des Skripts: Erfassung der Anforderungen, der Bildelemente und des ersten
   Malens beginnt.
2. **Warten auf das Spiel** (Kamerahaken, höchstens 120 s), **auf das erste Bild** (30 s), **auf die Kartendaten**
   (60 s).
3. **Beobachten**: Die Kamera bleibt, wo das Spiel sie hinstellt. Zwei Urteile, getrennt (Abschnitt 2a): erste
   Ansicht vollständig; alle Bildanforderungen abgeschlossen. Ende, sobald beide gefallen sind, sonst am Zeitlimit
   (dann steht im Bericht, welches fehlt). Dieses Warten zählt in keine Ladezeit: Alle Zeitpunkte sind Zeitpunkte
   der Ereignisse selbst.
4. **Beobachter entfernen** (erstes Malen, Bereitschaftsabfrage). Ab hier laufen die Zeichenfunktionen wieder unverändert.
5. **Vier Szenen**, je: Kamerasprung → 4 s → Speicherprobe → Zurücksetzen → 8 s Messung → Auswertung →
   Speicherprobe.
6. **Mid-Profil**: feine Messpunkte ein → Kamera auf Zoom 0,8 → 20 Frames Aufwärmen → Messung bis 360 Frames
   (höchstens 90 s) → feine Messpunkte aus.
7. **Bericht** zusammenstellen, Knöpfe anzeigen.

Dauer: auf einem Gerät mit 60 Bildern je Sekunde rund eine Minute nach dem Ende des Ladens (48 s Szenen, etwa 6 s
Mid-Profil). Gemessen im ferngesteuerten Chrome (Software-Darstellung, 10–17 Bilder je Sekunde im Nahbereich):
101–180 s.

**Der Lauf bricht nicht unbemerkt ab** (Im Code nachgewiesen): Jede Phase hat eine Obergrenze; ein Fehler in
einer Szene wird in `errors` vermerkt, die Szene bleibt `null`, die übrigen laufen weiter. Kommt das Spiel gar
nicht hoch, erscheint nach 120 s „Benchmark unvollständig (1 Fehler)“ samt Knöpfen. Ein Wechsel in den
Hintergrund wird mit Zeitpunkt vermerkt.

**Übergabe der Datei**

Der frühere Lauf klickte nach Ablauf aller Wartezeiten selbst auf einen Download-Verweis. Auf dem iPhone ist das
kein verlässlicher Weg: Es fehlt die Nutzerhandlung, und WebKit hat mit `<a download>` eine wechselhafte
Geschichte (lange gar nicht unterstützt; gemeldet ist auch, dass Text- und XML-Dateien im selben Tab geöffnet
statt geladen werden, WebKit-Fehler 263608). Deshalb:

| Knopf | Erscheint, wenn | Weg |
|---|---|---|
| **Teilen / In Dateien sichern** | `navigator.canShare({ files })` die Datei annimmt (als `application/json`, sonst als `text/plain`) | Teilen-Menü des Systems: „In Dateien sichern“, Mail, AirDrop, Nachrichten. Wird unmittelbar im Tippen aufgerufen, wie es die Schnittstelle verlangt. |
| **Herunterladen** | der Browser `download` an Verweisen kennt | Download mit Dateinamen, ausgelöst durch das Tippen. |
| **Als Text kopieren** | Zugriff auf die Zwischenablage möglich | Der ganze Bericht als Text. |

Ohne Tippen wird nur dort geladen, wo kein Berührungsbildschirm gemeldet ist (ferngesteuerter Desktop-Lauf).
Der Bericht steht außerdem unter `window.__perf.result` und `window.__perf.resultJson`.
Dateiname: `samenland-bench-<Navigationsbeginn>.json`. Größe gemessen: 0,7–1,0 MB.

**Offen:** ob das Teilen-Menü auf dem iPhone eine JSON-Datei dieser Größe annimmt und welcher der drei Wege dort
tatsächlich erscheint. Sollte „Herunterladen“ die Datei im selben Tab öffnen, ist der Bericht dort sichtbar und
über das Teilen-Symbol von Safari sicherbar; ein Zurück lädt die Seite neu und startet den Lauf erneut.

## 4. Die Felder des Berichts

Zeitpunkte: wo nicht anders vermerkt **Millisekunden seit Navigationsbeginn**. Wichtige Zeitpunkte zusätzlich
als `{ ms, iso }` mit der wirklichen Uhrzeit (von `perfclock` unberührt). Was der Browser nicht liefert, ist
`null` — nie 0.

### Kopf

| Feld | Bedeutung |
|---|---|
| `kind`, `version` | `"samenland-bench"`, `2`. Die Versionsnummer steigt, wenn ein Feld seine Bedeutung ändert oder entfällt; neue Felder lassen sie stehen. **Von 1 auf 2:** `load.firstView.settled`, `load.firstView.observedUntil`, `load.phase.settled` und `load.phase.pendingImagesAtEnd` entfallen; `load.firstView.completeAt` ist nur noch bei vollständiger oder unsicherer Ansicht gesetzt (in Schema 1 stand dort bei erreichtem Limit eine Untergrenze); neu sind `load.firstView.status`, `reasons`, `lowerBoundAt`, `judgedAt`, `limitReached`, `relevanceKnown`, `open`, der Abschnitt `load.assets` und `imageElements[].asked`. |
| `runId` | Zufällige Kennung des Laufs. |
| `startedAt`, `finishedAt` | Start der Sonde und Ende des Laufs, je `{ ms, iso }`. |
| `complete` | `true` nur, wenn Kamera, alle vier Szenen und ein vollständiges Mid-Profil vorliegen und kein Fehler vermerkt ist. Sagt, dass der Lauf durchlief — ob die erste Ansicht fertig wurde und das Laden endete, steht in `load.firstView.status` und `load.assets.status`. |
| `flow` | Die Schritte in der gelaufenen Reihenfolge mit Zeitpunkt. |
| `errors` | Fehler mit Schritt und Meldung. |
| `limitations` | Grenzen dieses Laufs in Worten: immer geltende und die, die in diesem Lauf eingetreten sind. |

### `device`

`userAgent`, `viewport` [Breite, Höhe], `screen`, `devicePixelRatio`, `maxTouchPoints`, `hardwareConcurrency`,
`deviceMemoryGB` (Safari: `null`), `language`, `connection`, `saveData` (Safari: `null`), `homeScreenApp`.

### `environment`

| Feld | Bedeutung |
|---|---|
| `url`, `origin`, `referrer`, `params` | Aufruf und alle Parameter. |
| `buildFiles` | Namen der geladenen Skript- und Stildateien. Sie tragen den Inhalts-Hash des Builds: Zwei Läufe mit denselben Namen liefen auf demselben Stand. |
| `map` | `{ realm, villages, ownVillage }` aus den ohnehin geladenen Kartendaten — keine eigene Abfrage. `null`, wenn die Karte nicht lud. |
| `serviceWorker`, `frameCap` | Ob ein Service Worker die Seite steuert; Obergrenze der aufgezeichneten Frames (20 000). |
| `conditions` | `clockPinnedTo`, `weather`, `season`, `tile`, `midTile`, `fineSpansWholeRun`, `sceneSettleMs`, `sceneMeasureMs`, `loadMaxMs`, `quietMs`, `visibilityChanges` (Wechsel in den Hintergrund und zurück). |

### `load`

| Feld | Bedeutung |
|---|---|
| `navigation` | Aus dem Navigationseintrag des Browsers: `type` (`navigate`, `reload`, `back_forward`), `startIso`, `protocol`, `fetchStart`, `connectEnd`, `requestStart`, `responseStart`, `responseEnd`, `domInteractive`, `domContentLoaded`, `domComplete`, `loadEvent`, Größen des HTML, `paint` (erstes Malen der Seite; Safari liefert nur `first-contentful-paint`). |
| `probe` | `initAt` (Start der Sonde), `captureAvailable`, `observer`, `bufferFull`. |
| `marks` | `splash.shown` oder `splash.skipped` (Ladebildschirm gezeigt oder übersprungen), `splash.fade`, `splash.gone`, `map.data`. |
| `phase` | `cameraAt`, `observedFrom`, `endedAt` (Beginn und Ende der Beobachtung), `limitMs`, `gotCamera`, `gotFrame`, `gotMapData`. |
| `images.requests` | Aus den Einträgen des Browsers, nur Bilder: `total` und `finished` (abgeschlossene Anforderungen — eine laufende meldet der Browser erst nach ihrem Ende), `fromCache`, `revalidated`, `fromNetwork`, `cacheUnknown`, `httpErrors`, `transferBytes` (über das Netz, mit Kopfzeilen), `encodedBytes`, `decodedBytes`, `firstStart`, `lastEnd`. |
| `images.elements` | Aus den Bildelementen: `assignments` (Zuweisungen), `distinctUrls`, `loaded`, `failed`, `pending`, `used` (während der ersten Ansicht gemalt oder im Dokument stehend), `byRole`, `failedUrls`. |
| `timeline` | Bildanforderungen in Scheiben von 500 ms: `started`, `finished`, `transferBytes`. |
| `byKind` | Alle Anforderungen nach Art (`image`, `script`, `style`, `font`, `fetch`, `other`): Anzahl, Bytes, aus dem Zwischenspeicher. |
| `cache` | `navigationType`, `msFromNavigationToProbe` und ein Hinweis. **Keine Aussage „Kaltstart“** — nur was der Browser je Anforderung meldet. |
| `firstView` | **Frage 1: die erste Dorfansicht.** Siehe unten. |
| `assets` | **Frage 2: alle Bildanforderungen.** Siehe unten. |
| `errors` | `failedImages` (Adresse, Rolle, Zeitpunkt), `httpErrors`. |
| `requests` | Jede Anforderung: `url`, `kind`, `start`, `end`, `transfer`, `encoded`, `decoded`, `cache`, `status`. |
| `imageElements` | Jede Zuweisung: `url`, `role`, `set`, `done`, `ok`, `drawn`, `asked` (letzter Moment, in dem der Zeichencode das noch offene Element nach seiner Bereitschaft fragte; `null` = nie), `inDocument`. |

**Herkunft je Anforderung** (`cache`): `"cache"` — der Browser sagt es selbst, oder es ging nichts über das Netz,
obwohl ein Inhalt da ist; `"revalidated"` — nur Kopfzeilen gingen über das Netz (Antwort 304); `"network"` — der
Inhalt kam über das Netz; `null` — nicht erkennbar (keine Größenangaben oder fremde Adresse ohne Freigabe).

**Rolle** (`role`): `"preload"` — vom Start-Vorlader angefordert; `"document"` — Bild der Seite; `"other"` —
alles übrige: der Gebäude-Vorlader und die Nachlader bei Bedarf. Diese beiden lassen sich nicht trennen, ohne den
Gebäude-Vorlader selbst anzufassen; das war ausgeschlossen. Eine Adresse, die zwei Lader anfordern, zählt unter
beiden Rollen.

**`firstView` — Frage 1: Wann ist die erste Dorfansicht vollständig dargestellt?**

| Feld | Bedeutung |
|---|---|
| `status` | `complete`, `uncertain` oder `incomplete` (Abschnitt 2a). |
| `reasons` | Bei `uncertain` und `incomplete`: warum, in Worten. |
| `completeAt` / `complete` | **Die erste Ansicht ist vollständig dargestellt:** der spätere von letztem erstem Malen und letztem Backen. `null` bei `incomplete`, und wenn kein Bild gemalt wurde. |
| `lowerBoundAt` / `lowerBound` | Nur bei `incomplete`: der letzte gesehene Fortschritt. Die Ansicht war frühestens danach vollständig. |
| `judgedAt` | Wann der Lauf das Urteil fällte (`completeAt` plus die zwei Sekunden Ruhe, die er abwartete). `null` bei `incomplete`. |
| `limitReached` | Das Zeitlimit kam vor dem Urteil. |
| `relevanceKnown` | Ob dieser Browser die Bereitschaftsabfrage beobachten lässt. `false` → offene Anforderungen machen die Ansicht `uncertain`. |
| `open` | Die Bildanforderungen, die im Moment des Urteils (oder am Limit) offen waren: `total`, `byRole`, `askedRecently` (Liste: `url`, `roles`, `askedAt` — auf diese wartet die Ansicht), `askedEarlier`, `neverAsked`, `inDocument`. `null` ohne Lade-Erfassung. |
| `firstFrameAt` / `firstFrame` | Erster gezeichneter Frame (kann eine noch leere Karte sein). |
| `mapDataAt`, `firstFrameWithMapAt` | Kartendaten da; erster Frame danach. |
| `usedImages`, `images` | Die Bilder, die bis zum Urteil (oder Limit) wirklich gemalt wurden, je mit `loadedAt` und `drawnAt`. Das ist der Bedarf dieser Ansicht — nicht die Menge der geladenen Bilder. |
| `inlineImagesDrawn` | Gemalte Kleinbilder, die im Skript eingebettet sind (keine Anforderungen). |
| `imagesLoadedAt`, `imagesDisplayedAt` | Das letzte dieser Bilder war fertig geladen / wurde zum ersten Mal gemalt. |
| `lastBakeAt` | Letzter Frame, der noch eine Kachel der Ansicht buk oder vermisste (Zähler `flat.chunksStale`, `flat.bakeCount`, `cache.ground.miss`, `cache.ovTown.miss`). |

**`assets` — Frage 2: Wann sind alle beobachteten Bildanforderungen abgeschlossen?**

| Feld | Bedeutung |
|---|---|
| `status` | `settled`, `limit` oder `unavailable` (Abschnitt 2a). |
| `settledAt` / `settled` | Ende der letzten Bildanforderung innerhalb der Beobachtung. `null` außer bei `settled`. |
| `limitReached`, `limitMs` | Ob das Zeitlimit vor dem Ende des Ladens kam; das Limit. |
| `observedFrom`, `observedUntil` | Beginn und Ende der Beobachtung. |
| `openAtFirstView` | Offene Adressen im Moment des Urteils über die erste Ansicht: `total`, `byRole`. Zeigt, wie viel Laden die Ansicht *nicht* brauchte. |
| `openAtObservationEnd` | Offene Adressen am Ende der Beobachtung: `total`, `byRole`, dazu die Zahlen `askedRecently`, `askedEarlier`, `neverAsked`, `inDocument`. |
| `openAtReport` | Offene Adressen am Ende des ganzen Laufs: `total`, `byRole`. |

`byRole` zählt eine Adresse unter jeder Rolle, deren Lader sie offen hat; die Summe kann `total` übersteigen.

### `scenarios.near | mid | overview | maxout`

`zoom`, `tile`, `startedAt`, `endedAt`, `settleMs`, `measureMs`, `frames`, `seconds`, `fps`,
`frameInterval` und `drawTime` (je `n`, `mean`, `p50`, `p95`, `p99`, `max`, `over33`, `over50`, `over100`),
`spans` (je Spanne `inclTotal`, `exclTotal`, `calls`, `inclPerFrame`, `exclPerFrame`, `exclP95`),
`countsPerFrame`, `evictions`, `caches` (Einträge und Bytes je Zwischenspeicher), `cacheBytes`,
`graphics` (erzeugte und lebende Zeichenflächen und Bitmaps, geschlossene Bitmaps, geschätzte Bytes, häufigste
Maße). Eine Szene ohne Frames hat `fps`, `seconds` und alle Kennzahlen `null`; eine gescheiterte Szene ist
selbst `null`.

### `midProfile`

Dasselbe Format wie der getrennte Lauf `?bench=mid` (`kind: "samenland-mid-profile"`): `zoom`, `warmupFrames`,
`measuredFrames`, `seconds`, `drawTime`, `frameInterval`, `top3` (die drei größten exklusiven Anteile mit
`shareOfDraw`), `spans` (je Spanne `calls`, `callsPerFrame`, `inclTotal`, `exclTotal`, Verteilungen `excl` und
`incl`, `meanPerCall`), `counts`, `evictions`, `caches`, `graphics`, `frames` (Rohdaten je Frame: `t`,
`interval`, `draw`, `spans`, `counts`; Spannen auf 1/1000 ms gerundet). Zusätzlich: `tile`, `startedAt`,
`endedAt`, `warmedUp`, `reachedStop`, `complete` (mindestens 120 gemessene Frames), `fineSpansOnlyHere`.

### `memory`

`jsHeapAvailable` (nur Chromium), `estimateNote`, `samples`: je Probe `label` (`load.end`, `<Szene>.start`,
`<Szene>.end`, `midProfile.end`, `report`), `t`, `jsHeapUsed`, `jsHeapTotal`, `estGfxBytes`, `liveCanvases`,
`liveBitmaps`, `cacheBytes`, `censusMs`.

**`estGfxBytes` und `cacheBytes` sind Schätzwerte** (Breite × Höhe × 4 je Zeichenfläche und Bitmap, die seit dem
Start der Sonde erzeugt wurde). Sie sind **nicht** der Arbeitsspeicher des iPhones; den gibt kein Browser preis.
Geladene Bilder (`<img>`-Inhalte) zählen nicht mit.

## 5. Grenzen und mögliche Verfälschungen

**Was der Lauf selbst kostet**

| Eingriff | Wann aktiv | Wirkung |
|---|---|---|
| Malbeobachter (`drawImage`, `createPattern`) | Nur in der Ladephase; vor der ersten Szene entfernt (gemessen: Funktionen danach wieder die ursprünglichen) | Eine Typprüfung und ein Nachschlagen je Aufruf. Die Ladephase wird dadurch etwas langsamer gezeichnet; Renderzahlen werden in ihr nicht erhoben. |
| `src`-Zuweisung an Bildelemente | Ganzer Lauf | Je Zuweisung ein Eintrag und zwei Ereignislauscher. Kein Einfluss auf das Zeichnen. |
| Beobachter für Anforderungen | Ganzer Lauf | Der Browser liefert Einträge gebündelt; je Eintrag ein kleines Objekt. |
| Zeichenflächen-Zählung (`createElement`, `OffscreenCanvas`, `createImageBitmap`) | Ganzer Lauf, wie bisher unter `?perf=1` | Je erzeugter Fläche ein schwacher Verweis. |
| Speicherprobe | Nur zwischen den Szenen | Gemessen 0,1–1,3 ms bei 700–1200 lebenden Flächen (`censusMs` im Bericht; am Gerät ablesbar). |
| Feine Messpunkte, Zeichenaufruf-Zähler | Nur im Mid-Profil | Deutlich: gemessen verdoppelt sich im Telefonprofil die Zeichenzeit bei Zoom 0,8 nahezu (Median 51 ms in der Szene `mid`, 97 ms im Mid-Profil, gleiche Kachel). Das Mid-Profil taugt für **Anteile**, nicht für absolute Zeiten — wie der getrennte Lauf auch. |
| Statuszeile | Text wechselt nur zwischen den Schritten | Ein kleines Element über der Zeichenfläche, wie beim bisherigen `?bench=mid`. |
| Aufzeichnung je Frame (`pFrame`, Spannen) | Wie bisher unter `?perf=1` | Unverändert gegenüber dem früheren Lauf. |

Der Lauf löst **keine** eigene Anforderung aus (Im Code nachgewiesen: Die drei Dateien enthalten keinen Abruf
und erzeugen kein Bildelement; im Test bleibt `fetch` unberührt). Ein Browserlauf ohne Benchmark zum Gegenzählen
wurde nicht gefahren.

**Vergleich mit dem früheren Lauf** (Gemessen, gleiche Maschine, Stand `main` gegen diesen Zweig, Kachel 324,442):
siehe Abschnitt 6, Tabelle „Szenen alt gegen neu“.

**Grenzen der Aussage**

1. **Vor der Sonde misst nur der Browser.** Verbindungsaufbau, HTML, CSS und das Laden des Skripts stammen aus
   Navigation Timing und Resource Timing.
2. **„Angezeigt“ ist „gemalt“.** Erfasst wird das erste Malen auf eine Zeichenfläche — auch auf eine vorbereitete
   Kachel, die erst im selben oder nächsten Frame auf den Bildschirm kommt. Wann das Gerät den Frame tatsächlich
   zeigt, ist im Browser nicht messbar. Eine exaktere Erfassung („dieses Bild ist jetzt im sichtbaren Ausschnitt“)
   verlangte Eingriffe in die Zeichenlogik; das war ausgeschlossen.
3. **Die erste Ansicht ist, was gemalt wurde, solange die Kamera stand.** Figuren und Tiere, die in dieser Zeit ins
   Bild laufen, zählen mit; die Menge schwankt von Lauf zu Lauf um wenige Bilder (gemessen 58–65 im Telefonprofil).
4. **Die Szenen warten auf das Ende des Ladens**, nicht die erste Ansicht (Abschnitt 2a). Im langsamen Netz dauert
   das Laden länger als das Zeitlimit: Dann steht `load.assets.status: "limit"` im Bericht, und die Szenen laufen,
   während noch geladen wird. Für eine Messung im Mobilfunknetz `benchloadmax` höher setzen (etwa 300).
4a. **Die Zuordnung offener Anforderungen ruht auf einer Regel des Codes:** Das Spiel fragt ein Bild, bevor es es
   malt. Ein Lader, der anders wartet, bliebe unbemerkt; der Test `perf-load.test.ts` („how the game learns that a
   picture is there“) schlägt in dem Fall fehl. Bilder der Seite (`<img>`) fragt niemand — sind sie offen, ist die
   Ansicht `uncertain`.
4b. **Im langsamen Netz kommt die Reihenfolge des Browsers hinzu:** Die Bilder der Ansicht stehen hinter den
   vorgeladenen in derselben Warteschlange. Die erste Ansicht wird dann kaum früher fertig als das gesamte Laden
   (gemessen bei 1,6 Mbit/s: 162,0 s gegen 166,6 s). Das ist ein Befund über das Vorladen (K3, Rang 3), kein
   Messfehler.
5. **Laufende Anforderungen sind unsichtbar**, bis sie enden. `images.elements.pending` zeigt, wie viele Adressen
   noch offen sind.
6. **Größen und Herkunft hängen vom Browser ab.** Ältere Safari-Versionen liefern keine Übertragungsgrößen; dann
   sind Bytes und Herkunft `null`, die Zählung der Anforderungen bleibt.
7. **Rolle „other“** fasst Gebäude-Vorlader und Nachlader zusammen (siehe Abschnitt 4).
8. **Kaltstart wird nicht hergestellt und nicht behauptet.** Ob der Zwischenspeicher leer war, zeigt nur die
   Herkunft je Anforderung. Die Vorbereitung (Websitedaten löschen, privater Tab) geschieht von Hand.
9. **Der Ladebildschirm** erscheint nur beim ersten Besuch je Tab. `marks` zeigt, welcher Fall vorlag.
10. **Die erste Ansicht hängt vom Konto ab** (eigenes Dorf oder Gastansicht). Für Live gegen Vorschau denselben
    Anmeldezustand verwenden; `environment.map.ownVillage` zeigt ihn.
11. **Hintergrund, Sperrbildschirm, Stromsparmodus:** Im Hintergrund malt der Browser nicht (vermerkt). Den
    Stromsparmodus (30 Bilder je Sekunde) kann die Seite nicht erkennen — vor dem Lauf abschalten.
12. **Speicher:** nur Schätzwerte, siehe Abschnitt 4.

## 6. Durchgeführte Tests und Ergebnisse

### Selbsttätige Tests (neu, laufen in der CI)

| Datei | Tests | Inhalt |
|---|---|---|
| `src/game/perf-load.test.ts` | 28 | Offene Anforderungen nach Zustand (gefragt, früher gefragt, nie gefragt, im Dokument) und Rolle, auch rückblickend auf einen Zeitpunkt; Urteil über die erste Ansicht (vollständig, unsicher, unvollständig); Durchsicht des Quelltexts: kein Lader wartet anders als über `complete`. Dazu: Art einer Anforderung; Herkunft (Netz, Zwischenspeicher, nur Kopfzeilen, unbekannt); fehlende Zeiten und Größen werden `null`; Zählung angefordert / geladen / fehlgeschlagen / benutzt; Zeitleiste; erste Ansicht (auch ohne Kartendaten, ohne Bilder, mit spätem Backen). |
| `src/game/perf-bench.test.ts` | 35 | **Getrennte Urteile (Nachbesserung):** Ansicht fertig bei 420 offenen Vorlade-Bildern; ein benötigtes Bild offen; Ansicht fertig, Vorlader noch tätig; alles abgeschlossen; Limit vor vollständiger Ansicht; Limit vor Ende des Ladens; benötigtes Bild kommt spät unter 400 unbeteiligten; früher gefragtes Bild; Pause zwischen zwei Ladern; Abfrage nicht beobachtbar → unsicher; offenes `<img>` → unsicher; der langsame Lauf der Rohdaten in beiden Lesarten (45 benötigte Bilder offen → unvollständig; keines offen → vollständig trotz 471 offener Adressen). Dazu: Ganzer Ablauf mit künstlicher Uhr: Reihenfolge der Schritte, Malbeobachter vor der ersten Szene entfernt, feine Messpunkte nur im Mid-Profil, 4 s + 8 s je Szene, Mid-Profil 20 + ≥ 120 Frames, Kachel-Parameter; erste Ansicht im Bericht; Obergrenze erreicht; keine Kartendaten; keine Lade-Erfassung; keine Kamera; Szene wirft Fehler; Tab im Hintergrund (Kennzahlen `null`, nicht 0); Schema, Version, `checkReport`; keine Kaltstart-Behauptung; Speicher als Schätzwert; Wege der Übergabe. |
| `src/game/perf-probe.test.ts` (jsdom) | 18 | Bereitschaftsabfrage wird gesehen, der eigene Blick der Erfassung zählt nicht, nach dem Entfernen sind die Abfragen wieder die ursprünglichen. Dazu: Ohne `?perf=1` (vier Adressen): kein Eingriff, kein Zeitgeber, kein Element, kein `window.__perf`. `?perf=1` allein: keine Lade-Erfassung. `?perf=1&bench=1`: Erfassung steht beim Auswerten des Moduls; Bildanforderung mit Rolle, Ende und Fehler, ohne eigene Anforderung; gemalt gegen geladen; Zeichenfunktionen danach unverändert; Marken; ganzer Lauf bis zum Bericht; Telefon: kein Download ohne Tippen, Teilen übergibt die eine Datei; abgebrochenes Teilen wird gesagt; Desktop lädt selbst; Spiel kommt nie hoch → sichtbarer, unvollständiger Bericht. `?perf=1&bench=mid`: eigene Knöpfe, eigener Ablauf, gleiches Format, keine Lade-Erfassung. |

**Ergebnisse (Gemessen, lokal am Endstand):**

| Prüfung | Ergebnis |
|---|---|
| TypeScript (`npx tsc --noEmit -p .`) | ohne Befund |
| Production-Build (`npm run build`) | erfolgreich |
| Die drei neuen Testdateien | 81 von 81 bestanden (erste Fassung: 58) |
| Vollständige Suite (PostgreSQL 16.15, Umgebung wie in der CI) | 414 Dateien, 3705 Tests, alle bestanden, keiner übersprungen (vor dem PR 411 / 3624; erste Fassung 3682) |
| Vorhandene Benchmark-Selbsttests | Es gab keine selbsttätigen. `scripts/perf/devbench.py` (Playwright, braucht eine Lovable-Sitzung) ist auf das neue Format umgestellt, hier aber **nicht gelaufen**; an seiner Stelle lief der neue Selbsttest unten. |

Ein erster Lauf der Suite schlug in **einem** Test fehl (`m3-wiring.test.ts`): Er verlangt, dass in `loadRealm`
unmittelbar vor dem `finally` die Zeile `loaded = true;` steht; die neue Marke stand dazwischen. Die Marke steht
jetzt eine Zeile davor, der Test ist unverändert. Danach lief die Suite vollständig durch. Die Browserläufe unten
stammen vom Stand vor dieser Umstellung; ein Telefonlauf am Endstand (`routes-DmxW3wal.js`) bestätigte dieselben
Zahlen (515 / 515 Bildanforderungen, 15 / 15 aus dem Zwischenspeicher, 73 / 63 + 10 gemalte Bilder, keine Fehler).
Die CI auf GitHub (PostgreSQL 16 und 17) läuft mit dem Pull Request.

### Browserläufe der ersten Fassung, Schema 1 (nicht Teil der CI)

Die Läufe der Nachbesserung (Schema 2) stehen in Abschnitt 2a. Die Tabellen hier bleiben als Beleg für den
Vergleich mit dem Netz-Mitschnitt und mit dem früheren Lauf stehen; die Spalte „zur Ruhe“ und die Angabe
`settled` folgen der alten, inzwischen ersetzten Regel (alle Bildanforderungen mussten enden).

Aufbau: Production-Build dieses Zweigs mit Node-Server lokal, Datenersatz mit 59 künstlichen Dörfern
(kein Kontakt zur Produktion), Chrome 158 ferngesteuert, Telefonprofil 390 × 710 bei Faktor 2 mit
Berührungsbildschirm bzw. Desktop 1440 × 900 bei Faktor 2. Skript:
`scripts/perf/kombinierter-benchmark/selbsttest.mjs`. Es vergleicht den Bericht mit dem Netz-Mitschnitt des
Browsers und mit einer zweiten, unabhängigen Zählung der gemalten Bilder.

Build dieses Zweigs: `routes-P3KwHcCW.js`; Vergleichsstand `main` (`88d6bf32`): `routes-NIvlPTCD.js`. Vor jeder
Reihe wurde geprüft, welcher Build antwortet. Kachel 324,442, klares Wetter, Uhr auf 2026-11-10 11:00 UTC.

**Bericht gegen Netz-Mitschnitt und unabhängige Zählung (Gemessen)**

| Lauf | Bildanforderungen Mitschnitt / Bericht | aus Zwischenspeicher Mitschnitt / Bericht | Bytes Bilder Mitschnitt / Bericht | gemalte Bilder Kontrolle / Bericht (+ eingebettete) | Fehler |
|---|---|---|---|---|---|
| Telefon, erster Aufruf | 515 / 515 | 15 / 15 | 29 034 729 / 29 028 171 | 75 / 65 + 10 | 0 |
| Telefon, zweiter Aufruf (gleiches Profil) | 499 / 499 | 499 / 499 | 0 / 0 | 68 / 58 + 10 | 0 |
| Desktop | 505 / 505 | 5 / 5 | 29 034 729 / 29 028 171 | 80 / 70 + 10 | 0 |
| Telefon, 9 Mbit/s, 170 ms | 504 / 504 | 4 / 4 | 29 034 729 / 29 028 171 | 73 / 63 + 10 | 0 |
| Telefon, 1,6 Mbit/s, Obergrenze 15 s | 499 begonnen, 348 beendet / 344 | 0 / 0 | 21 088 546 / 20 425 593 | 18 / 18 + 0 | 0 |

- In allen Läufen gab es kein gemaltes Bild, das nur eine der beiden Zählungen kennt; die Differenz sind genau
  die eingebetteten Kleinbilder (`inlineImagesDrawn`).
- Die Bytes weichen um 0,02 % ab (der Mitschnitt zählt Rahmendaten der Verbindung mit).
- Die Zahl der Anforderungen über 499 hinaus sind Doppelanforderungen derselben Adresse, die der Browser aus dem
  Speicher bedient; beide Zählungen sehen sie gleich.
- 1,6 Mbit/s: Der Bericht enthält nur beendete Anforderungen (344; bis das Skript den Mitschnitt las, waren es
  348). Der Bericht vermerkt beides in `limitations`: 468 Adressen am Ende der Beobachtung offen, 155 am Ende des
  Laufs. `settled: false`.
- Alle Anforderungen insgesamt: Mitschnitt 568, Bericht 545 (Telefon, erster Aufruf). Die 23 fehlenden sind die
  im Messaufbau gesperrten Fremdadressen (Schriften, Stripe), die fehlgeschlagene Echtzeit-Verbindung und der
  Seitenaufruf selbst (der steht unter `load.navigation`).
- Zweiter Aufruf: `splash.skipped` statt `splash.shown`, alle 499 Bilder `fromCache`, 0 Bytes — die
  Unterscheidung kalt/warm ist am Bericht ablesbar, ohne dass er sie behauptet.

**Zeitpunkte der ersten Ansicht (Gemessen; lokal, nicht auf ein Gerät übertragbar)**

| Lauf | Sonde | erster Frame | Kartendaten | Ladebildschirm weg | letztes Bild geladen / gemalt | letztes Backen = vollständig | zur Ruhe |
|---|---|---|---|---|---|---|---|
| Telefon, erster Aufruf | 0,24 s | 1,21 s | 1,94 s | 3,68 s | 6,71 / 6,71 s | 8,63 s | ja |
| Telefon, zweiter Aufruf | — | 1,16 s | 1,60 s | übersprungen | 5,73 / 5,78 s | 10,19 s | ja |
| Desktop | 0,21 s | 1,26 s | 2,30 s | 4,14 s | 18,44 / 18,44 s | 20,33 s | ja |
| 9 Mbit/s | 3,84 s | 4,47 s | 5,31 s | 10,71 s | 33,31 / 33,31 s | 33,53 s | ja |
| 1,6 Mbit/s (15 s Obergrenze) | 19,56 s | 20,27 s | 21,76 s | 26,44 s | ≥ 37,32 s | ≥ 37,40 s | nein |

Das `load`-Ereignis der Seite lag im ersten Telefonlauf bei 0,17 s — über acht Sekunden vor der vollständigen
ersten Ansicht. Die beiden Größen sind nicht gleichzusetzen.

**Szenen alt gegen neu (Gemessen; früherer Lauf `?bench=1` auf `main` gegen den kombinierten Lauf, gleiche
Maschine; Median / 95 % der Zeichenzeit in ms, Bilder je Sekunde)**

| Szene | Telefon alt | Telefon neu | Desktop alt | Desktop neu |
|---|---|---|---|---|
| near | 44,9 / 47,3 · 16,7 | 44,0 / 47,2 · 17,2 | 203 / 318 · 4,5 | 195 / 218 · 4,9 |
| mid | 50,6 / 63,6 · 16,1 | 50,6 / 71,2 · 15,7 | 488 / 543 · 1,9 | 510 / 548 · 1,9 |
| overview | 0,6 / 0,7 · 53,1 | 0,6 / 0,7 · 53,3 | 13,9 / 41,1 · 10,6 | 15,6 / 278 · 9,6 |
| maxout | 0,8 / 1,0 · 56,9 | 0,7 / 1,0 · 56,7 | 0,8 / 0,9 · 37,5 | 0,8 / 0,9 · 38,1 |

Die Mediane liegen innerhalb der Streuung von Lauf zu Lauf (zum Vergleich: zwei neue Telefonläufe untereinander
44,0 / 44,4 und 50,6 / 51,3). Ein messbarer Aufschlag des kombinierten Laufs auf die vier Szenen ist nicht zu
erkennen. Die 95-%-Werte im Desktopprofil schwanken stark (bei 2–10 Bildern je Sekunde liegen nur 17–80 Frames
im Fenster); daraus ist nichts abzuleiten. In den Szenen des neuen Laufs gibt es keinen einzigen Zähler der
feinen Messung (`ops.*`, `sa.*`), im Mid-Profil 17–19.

**Weitere Prüfungen (Gemessen)**

| Prüfung | Ergebnis |
|---|---|
| Zeichenfunktionen nach dem Lauf wieder die ursprünglichen (`drawImage`, `fillRect`) | ja, in allen fünf Läufen |
| Telefonprofil (Berührungsbildschirm): Download ohne Tippen | keiner; Knöpfe „Herunterladen“ und „Als Text kopieren“ sichtbar und bedienbar |
| Desktopprofil: Download ohne Tippen | ja, `samenland-bench-2026-12-15T17-34-27-387Z.json` |
| Mid-Profil im kombinierten Lauf | 360–363 gemessene Frames im Telefonprofil; 169 im Desktopprofil (Zeitgrenze 90 s bei 1,9 Bildern je Sekunde, `reachedStop: false`, `complete: true`) |
| Getrennter Lauf `?perf=1&bench=mid` auf diesem Zweig gegen `main` | gleiche Knöpfe, gleiche 18 Felder, gleiche Felder je Frame, 359 / 359 gemessene Frames, gleiche drei größten Anteile (p2.s.building 21,9 % / 21,7 %); kein Bericht des kombinierten Laufs |
| Dauer der Speicherprobe | 0,1–1,3 ms bei 708–1206 lebenden Zeichenflächen |
| Fehler auf der Seite, Fehler im Bericht | keine |
| Größe des Berichts | 661–1034 kB |
| Dauer des Laufs | 101–104 s (Telefon), 127–130 s (gedrosselt), 179 s (Desktop) |

**Was diese Läufe nicht zeigen:** Chrome ist nicht Safari, die Darstellung lief ohne Grafikkarte (die Bildraten
sind deshalb nicht auf ein Gerät übertragbar), lokal heißt HTTP/1.1 ohne Latenz, Gastansicht ohne eigenes Dorf,
künstliche Karte. Das Teilen-Menü gibt es im ferngesteuerten Chrome nicht; der Knopf „Teilen“ ist nur im
jsdom-Test geprüft.

## 7. Offene Fragen für den ersten iPhone-Test

Nur am Gerät zu klären — bitte beim ersten Lauf beobachten und die Datei zurückgeben:

1. **Übergabe:** Welche Knöpfe erscheinen? Nimmt „Teilen / In Dateien sichern“ die Datei an und landet sie
   vollständig in „Dateien“? Was tut „Herunterladen“ (lädt es, oder öffnet es die Datei im Tab)?
2. **Größen und Herkunft:** Liefert Safari `transferBytes`, `fromCache`, `status`? (Im Bericht:
   `load.images.requests` — `null` heißt nein, `cacheUnknown` zählt die nicht erkennbaren.)
3. **Vollständigkeit der Einträge:** Entspricht `load.images.requests.total` der Zahl der geladenen Adressen in
   `load.images.elements.loaded`, und ist `load.probe.bufferFull` falsch?
4. **Welchen Status haben `load.firstView` und `load.assets`**, und wie weit liegen `firstView.completeAt` und
   `assets.settledAt` im WLAN und im Mobilfunknetz auseinander? Danach `benchloadmax` festlegen.
4a. **Lässt Safari die Bereitschaftsabfrage beobachten** (`load.firstView.relevanceKnown`)? Bei `false` ist jede
   Ansicht mit offenen Anforderungen `uncertain`; dann braucht es einen anderen Weg.
5. **Malen auf Offscreen-Flächen:** Stimmt `load.firstView.usedImages` in der Größenordnung mit den Läufen hier
   überein (rund 60 in der Gastansicht)? Ein Wert nahe 0 hieße, dass der Malbeobachter unter Safari nicht greift.
6. **Bildtakt:** Zeigen die Szenen 60 oder (ProMotion) bis 120 Bilder je Sekunde, und ist der Stromsparmodus aus?
7. **Dauer der Speicherprobe** (`memory.samples[].censusMs`) auf dem Gerät.
8. **Bleibt die Seite während des ganzen Laufs im Vordergrund** (`environment.conditions.visibilityChanges` leer)?
   Die Bildschirmsperre vorher verlängern.
9. **Speicherdruck:** Lädt Safari die Seite während des Laufs neu (dann beginnt der Lauf von vorn, und es
   entsteht keine Datei)? Das wäre selbst ein Befund.
10. **Kachel:** Welche Kachel soll für Live und Vorschau gelten? Die Vorgaben liegen auf der Testkarte; für die
    Europakarte bitte ein Dorf wählen und `benchtile` in beiden Aufrufen gleich setzen.

**Vorschlag für den Vergleich Live gegen Vorschau (K3 / PR #181):** je Stand zwei Läufe — einer nach „Websitedaten
löschen“ in einem neuen Tab, einer direkt danach im selben Tab —, gleiche Adresse bis auf den Host, gleiches Netz,
gleicher Anmeldezustand. Verglichen werden dann `load.images.requests` (Anzahl, Bytes), `load.firstView.complete`
und die vier Szenen; `environment.buildFiles` belegt, welcher Stand lief.
