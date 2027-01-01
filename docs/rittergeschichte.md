# Rittergeschichte „Die strittige Mark“

Auftrag Stephan, 28.12.2026. Grundlagen: „Die strittige Mark“ Fassung 2, Architektur Fassung 3, Festlegungen der Prüfklassen vom 27.12.2026, die
elf verbindlichen Mark-Koordinaten (`docs/mark-schutz.md`). Der Kern stammt aus dem Prototyp RP5.

Stand 30.12.2026: **gemergt (#272) und eingespielt (0231) und veröffentlicht** (`35a4477e`, 30.12.2026, 13:53 UTC).
Im Spiel mit echtem Konto noch nicht geprüft. Merges, Lauf und Nachprüfung: `docs/lauf2-0230-0232.md`.

## Was der Spieler erlebt

24 Aufgaben in fünf Kapiteln, nach dem Ritterschlag, einmal je Dorf, höchstens eine neue Aufgabe je Kartentag; eine begonnene darf am selben Tag zu
Ende gehen. Der Knopf „Rittergeschichte“ öffnet das Tagebuch: nächstes Ziel, Ort, Tasche, Chronik, „In die Mark reiten“. Im Spaziergang stehen die
Erzählfiguren am eigenen Dorfplatz und in der Mark; am Fürstenhof übernimmt der Hof. Die Geschichte endet mit dem verbrieften Recht zum Bau
(`done_at`). Kein Geld, kein Rang, kein Wachstum, kein anderer Vorteil.

Umfang: 62 Szenen, 264 Gesprächsknoten, rund 14.300 Wörter deutsch, vollständig auch englisch. Die übrigen sechs Sprachen zeigen Knöpfe und Hinweise
übersetzt und die Geschichte auf Englisch, bis abgenommene Übersetzungen da sind.

| Nr. | Titel | Gespeicherte Aktionen, Prüfklasse, Ort |
|---|---|---|
| 1 | Der erste Brief | `annahme` stark – Dorfplatz<br>`audienz` (recht, frieden, dienst) stark – Fürstenhof |
| 2 | Säumiger Zehnt | `auftakt` schwach – Oldenhorst<br>`kerbholz` schwach – Eggerts Hof<br>`entscheid` (aufschub, eintreiben, buergschaft) stark – Eggerts Hof |
| 3 | Gruß an den Nachbarn | `auftakt` schwach – Furt und Steg<br>`gruss` (foermlich, herzlich, fordernd) stark – Furt und Steg<br>`kloster` schwach – Abtshaus |
| 4 | Umgefahrenes Wegzeichen | `auftakt` schwach – Weggabelung<br>`fund` schwach – Weggabelung<br>`entscheid` (gerichtet, liegt) stark – Weggabelung |
| 5 | Krämerbeschwerde | `auftakt` schwach – Dorfplatz<br>`vorlegen` stark – Dorfplatz<br>`urteilen` (busse, zeuge) stark – Dorfplatz |
| 6 | Ausgebliebener Bote | `auftakt` schwach – Dorfplatz<br>`abelke` schwach – Oldenhorst<br>`furt` schwach – Furt und Steg<br>`meldung` (oldenhorst, wendhagen, niemand) stark – Weggabelung |
| 7 | Verdächtige Waldspuren | `auftakt` schwach – Waldrand<br>`spuren` schwach – Rand des Bruchs<br>`entscheid` (sofort, besonnen) stark – Rand des Bruchs |
| 8 | Hilfe für einen Weiler | `auftakt` schwach – Furt und Steg<br>`hilfe` (vieh, heu, gemeinsam) stark – Furt und Steg<br>`getan` schwach – Furt und Steg |
| 9 | Zweierlei Maß | `auftakt` schwach – Bruchkamp<br>`ruten` schwach – Bruchkamp<br>`befund` schwach – Dorfplatz<br>`entscheid` (offen, verschwiegen) stark – Dorfplatz |
| 10 | Der gespaltene Stein | `auftakt` schwach – Mettes Haus<br>`zeuge` (hinrich, tideke, beide) stark – Mettes Haus<br>`stein` schwach – Gespaltener Stein |
| 11 | Der Turm im Moor | `auftakt` schwach – Gesches Kate<br>`weg` (wort, befohlen, allein) stark – Gesches Kate<br>`turm` schwach – Wartturm |
| 12 | Der Brief hinter dem Mauerstein | `auftakt` schwach – Wartturm<br>`brief` schwach – Wartturm<br>`buechse` stark – Gesches Kate<br>`siegel` (erbrochen, kloster, kanzlei) stark – Gesches Kate |
| 13 | Zwei Zeugen | `auftakt` schwach – Mettes Haus<br>`anselm` schwach – Kreuzgang<br>`lade` (schluessel, aufbrechen) stark – Mettes Haus |
| 14 | Die vergessene Grenzurkunde | `auftakt` schwach – Wartturm<br>`lade_offen` (schluessel, aufgebrochen) stark/schwach – Wartturm<br>`zuerst` (fuerst, beide, tideke) stark – Wartturm |
| 15 | Die Abgabe des Bauern | `auftakt` schwach – Eggerts Hof<br>`entscheid` (zurueck, verrechnet) stark – Eggerts Hof |
| 16 | Der Schulze von der anderen Seite | `auftakt` schwach – Furt und Steg<br>`weg` (recht, nutzen) stark – Furt und Steg<br>`kerbholz` stark – Wirtschaftshof<br>`haelften` schwach – Abtshaus |
| 17 | Die Furt am Grenzbach | `auftakt` schwach – Furt und Steg<br>`altbett` schwach – Alte Furtpfähle<br>`furt` (alt, neu) stark – Alte Furtpfähle |
| 18 | Das Maß der Gerechtigkeit | `auftakt` schwach – Wartturm<br>`rute` schwach – Wartturm<br>`messen` (ritter, mette, beide) stark – Bruchkamp |
| 19 | Der Spruch des Fürsten | `auftakt` schwach – Dorfplatz<br>`spruch` (busse, gnade) stark – Fürstenhof |
| 20 | Frieden überbringen | `auftakt` schwach – Klostertor<br>`siegel_abt` schwach – Kapitelsaal<br>`verlesen` (ritter, alte) stark – Furt und Steg |
| 21 | Wappen ohne Namen | `auftakt` schwach – Dorfplatz<br>`schild` schwach – Wartturm<br>`wappen` (stein, turm, furt, rute) stark – Dorfplatz |
| 22 | Ein Platz für den Rittersitz | `auftakt` schwach – Dorfplatz<br>`lage` (dorf, feld, strasse) stark – Dorfplatz<br>`gemeinde` schwach – Dorfplatz |
| 23 | Der Baubrief | `auftakt` schwach – Dorfplatz<br>`hinrich` schwach – Oldenhorst<br>`tideke` schwach – Wendhagen<br>`abt` schwach – Abtshaus |
| 24 | Das Recht zu bauen | `auftakt` schwach – Dorfplatz<br>`gesche` (kate, haus) stark – Dorfplatz<br>`brief` stark – Dorfplatz |

74 Aktionen, 23 Entscheidungen, 11 Gegenstände, 7 Chronikeinträge, wie in Fassung 2. „Mittel“ kommt nicht vor: Nichts hängt für seine Erfüllung an
der Kartenuhr. Keine Entscheidung versperrt einen Weg; sie ändert, was die Leute später sagen.

## Aufbau

| Teil | Ort | Lädt |
|---|---|---|
| Regeln (Schritte, Fakten, Prüfklassen) | `src/game/story/regeln/ritter.ts` | Browser und Server |
| Szenen, Regie, Orte | `src/game/story/szenen/ritter`, `regie.ts`, `orte.ts` | Browser, nur für Ritter nachgeladen |
| Texte | `src/game/story/texte/ritter` | Browser, nur für Ritter nachgeladen |
| Serverfunktion | `src/lib/story.functions.ts`, `story.server.ts` | Server |
| Tabelle und Buchung | Migration 0231: `story_state`, `story_apply` | Datenbank |
| Fenster | `src/components/ritter` | Browser, nur für Ritter nachgeladen |
| Mark | `src/game/mark-map.ts` (Grundriss), `mark-paint.ts` (Zeichnung) | Browser |

Eine Aktion: Der Browser schickt Dorf, Aktion, Ausgang, Kennung, Revision und Regelfassung, sonst nichts. Der Server schlägt den Übergang in den Regeln
nach. `story_apply` prüft und schreibt in einer Transaktion unter einer Sperre je Dorf und Geschichte: Besitzer, Ritterschlag, Kennung (`already`),
Fassung (`reload`), Revision und Schritt (`stale`), Fakten (`denied`), Kartentag über `realm_day_start` (`wait`). Lesen darf nur der Besitzer
eines Dorfs mit Ritterschlag (RLS), schreiben niemand direkt.

Anfragen: eine beim Laden, nur für das eigene Dorf mit Ritterschlag; danach genau ein Serveraufruf je gespeicherter Aktion. Gespräche, Tagebuch,
Regie und Mark fragen nichts. Kein Takt, kein Realtime.

Regeln ändern: Jede Änderung an Schritten, Übergängen oder Fakten erhöht `version` und braucht einen Eintrag in `upgrades`. Der Server führt eine alte
Zeile beim nächsten Schritt über, in derselben Transaktion wie die Aktion. Texte und Szenen dürfen sich ohne neue Fassung ändern. Veröffentlichte
Schlüssel werden nie umgedeutet.

## Einspielen und Veröffentlichen

**Erledigt am 30.12.2026:** Der Lauf ist erfolgt, die Schlussabnahme unten ist bestanden. Der Code ist seit demselben Tag veröffentlicht. Der Rest dieses
Abschnitts hält Plan und Begründung fest.

**Gemeinsamer Lauf mit 0230 und 0232 (Beschluss Stephan, 29.12.2026):** 0230 → 0231 → 0232 → Begleitmigration, **vor** 0227 und
0228 („Ritter vorziehen“, PR #281). Reihenfolge und Voraussetzungen stehen in `docs/lauf2-0230-0232.md`. Der Kopf von 0231 verlangt noch, dass 0227 und
0230 vorher „erledigt“ sind; es gilt: 0230 im selben Lauf davor, 0227 danach. Veröffentlicht wird erst nach der Schlussabnahme.

**Schlussabnahme, nur lesend.** Zuerst das Produktionsjournal: 0230, 0231 und 0232 mit Hash und `when` gebucht, in dieser Folge, nichts ausstehend.

- *0230:* `docs/sql/0230/zustand.sql` (fünf Zeilen, alle `passt`), `docs/sql/0230/abgleich.sql` (keine Zeile).
- *0231:* `docs/sql/0231/zustand.sql` (sieben Zeilen, alle `passt`): Tabelle, Rechte, Zeilenschutz, Löschen mit dem Dorf, Fassung von `story_apply`.
  Wiederholungsschutz und Tagesgrenze werden in der Produktion nicht ausprobiert, weil das Testdaten hinterließe. Belegt sind sie durch
  `story.pg.test.ts` und den Fingerabdruck, der dort dieselbe Funktion nachweist.

**Wenn der Lauf scheitert** (mit 0232 ebenso). 0230 und 0231 sind je eine unteilbare Anweisung und erkennen einen zweiten Lauf. Scheitert 0231, ist nach Auskunft des
Lovable-Supports auch 0230 zurückgerollt; träfe das nicht zu, bliebe 0230 vollständig und gebucht und der nächste Lauf führte nur 0231 aus.
Beide Fälle sind durchgespielt. Zuerst also Journal und beide `zustand.sql` lesen, dann entscheiden.

Geprüft am 28.12.2026 mit dem Migrator aus `drizzle-orm` 0.45.4 in
Wegwerf-Datenbanken, dem Lovable laut Support entspricht.

**Warum diese Folge.** Das SQL von 0227, 0230 und 0231 hängt nicht voneinander ab: Alle sechs Reihenfolgen laufen durch und ergeben dasselbe
Schema. Die Folge erzwingt das Journal. Der Migrator liest zu Beginn das größte schon gebuchte `when` und führt dann jeden Eintrag mit größerem `when`
aus. Daraus folgt:

| Fall | Ergebnis |
|---|---|
| 0227 steht noch im Journal auf `main` | Derselbe Lauf führt 0227 mit aus und aktiviert damit den öffentlichen Stichtag. Deshalb wird zuerst #281 gemergt. |
| Eine andere Migration läuft vorher, 0230 bis 0232 behalten ihr heutiges `when` | Alle drei werden **ohne Fehler übersprungen**. Dann neu planen. |
| 0231 läuft vor 0230, 0230 behält ein kleineres `when` | 0230 wird ohne Fehler übersprungen. |
| Die Versorgung steht wieder im Journal und wird bis 07.01.2027, 00:00 UTC nicht eingespielt | 0227 bricht danach ab und mit ihr jeder weitere Lauf, bis sie ein neues Datum hat. Solange sie zurückgestellt ist, betrifft das keinen anderen Lauf. |

Migration und Veröffentlichung des Codes sind unabhängig. Ohne Tabelle bleibt die Geschichte unsichtbar (PGRST205/42P01, PGRST202), die Mark ist zu
sehen. Rücknahme vor dem ersten Fortschritt: `DROP FUNCTION public.story_apply; DROP TABLE public.story_state;`. Danach gingen Stände verloren.

## Auslegungen, die Stephan kennen sollte

- **Bilder.** Kirche, Kreuzgang und Kapitelsaal sind ein eigenes Bild (Gemini nach Auftrag vom 29.12.2026, `sprites/mark/abbey.webp`), ohne Turm, wie
  bei Zisterziensern üblich. Zwei Fenstermasken liegen darüber: Das Haus leuchtet bis nach der Komplet, die Kirche zur Vesper, zum Nachtgebet und vor
  Sonnenaufgang (`abbeyLit` in `night.ts`). Abt und Kellner tragen Weiß mit schwarzem Skapulier, Pförtner und Anselm als Laienbrüder Braun; die drei
  Bilder sind aus dem Priester des Spiels abgeleitet. Baumgarten und Beete folgen den Jahreszeiten. Alles Übrige sind vorhandene Bilder.
- **Kreuzgang.** Man betritt ihn nicht; Bruder Anselm wartet vor der Pforte, und die Texte sagen das auch so.
- **Offene Vorschläge aus Fassung 2, Teil G**, sind wie vorgeschlagen umgesetzt: Knopf nur von daheim aus, Bruch nur auf dem Damm begehbar, der Abt tritt
  selbst auf, Eggert behält den Kamp. Namenlose Bauern und Mönche für alle gibt es nicht.
- **Aufgabe 6** fragt erst am Brunnen, dann am Steg; Fassung 2 legt die Reihenfolge nicht fest.
- **Karte `lab`** hat kein Mark-Feld und deshalb keine Rittergeschichte.
- **Andere Spieler** sehen den eigenen Schulzen auf seinem Spaziergang wie bisher live, also auch in der Mark. Vom Fortschritt sehen sie nichts.

## Der Weg in die Mark

Meldung eines Spielers vom 01.01.2027: Man werde „gebeamt“, und den Ort gebe es auf der Karte nicht. Es gab ihn, aber ohne Namen. Auftrag Stephan vom
selben Tag, drei Teile, nur Anzeige. Gemergt mit #336 und veröffentlicht am 01.01.2027 (`10ce5870`); im angemeldeten Spiel noch nicht geprüft:

- **Name.** „Brookmark“ steht über dem Feld (`lang/mark.ts`, `render.ts` drawMarkLabel), für alle Spieler. Die Übersichtskarte zeigt das Feld als roten Rahmen.
- **Auf der Karte zeigen.** Der Knopf im Tagebuch führt den Blick vom eigenen Dorf zur Mark.
- **Ritt statt Sprung** (`mark-ride.ts`). Der Ritter reitet los, der Blick zieht über das Land, er reitet vom Westrand zur Weggabelung. Rund 15 Sekunden,
  abkürzbar. Der ganze Weg dauerte 3 bis 13 Minuten, höchstens 30, und braucht auf Boddenholm meist Brücken; deshalb ist die Mitte gerafft. Wer im
  System weniger Bewegung verlangt, sieht nur die Ankunft.

## Orte und Koordinaten

Drei Listen, die verschiedene Fragen beantworten:

- **Sechs Erzählorte** stammen aus Fassung 1: Oldenhorst, Weggabelung, Furt am Grenzbach, Waldrand, gespaltener Stein, Wartturm im Bruch. Dorfplatz
  und Fürstenhof kamen dort hinzu. Der Bauauftrag vom 28.12.2026 übernimmt die Zahl, ohne die Orte aufzuzählen; die Zuordnung zu Fassung 1 ist
  daraus erschlossen. Fassung 2 ersetzt diese sechs ausdrücklich (Abschnitt „Bisher/Neu“).
- **Zwölf Orte** nennt Fassung 2. Sie gelten. Zehn liegen in der Mark und sind die Hauptorte der Landschaft, zwei liegen außerhalb.
- **Zweiundzwanzig Schlüssel** stehen in `story/orte.ts`: die beiden Orte außerhalb und zwanzig Punkte, an denen Figuren stehen oder etwas zu
  untersuchen ist. Das sind keine zusätzlichen Hauptorte.

Abstände in Kacheln von der Nordwestecke des Felds (Ost, Süd). **Verbindlich ist die gebaute Fassung.** Die letzte Spalte ist nur
Herkunftsnachweis: der historische Zahlenentwurf der Fassung 2. Wo beide abweichen, stehen die alten Werte allein im Beschluss vom 30.12.2026 weiter unten.

| Nr. | Ort nach Fassung 2 | In den sechs? | **Verbindlich gebaut** (`mark-map.ts`) | Gesprächs- und Untersuchungspunkte (`orte.ts`) | Historischer Entwurf, nicht maßgeblich |
|---|---|---|---|---|---|
| 1 | Eigenes Dorf | dazu | vorhandenes Dorf | `dorf` | außerhalb |
| 2 | Oldenhorst | ja | fünf Häuser zwischen 13–23, 19–25, darunter Mettes Haus 13,25; Brunnen 20,23 | `oldenhorst` 19,22 · `eggert` 22,26 · `mette` 14,26 | abweichend (Mettes Haus), siehe Beschluss |
| 3 | Wendhagen | nein | fünf Häuser zwischen 44–50, 20–25 | `wendhagen` 47,22 | 43–51, 19–25 |
| 4 | Kloster Sankt Marien | nein | Mauer 52–65, 4–16; Torhaus über der Öffnung 52,11; Klausur (Kirche, Kreuzgang, Kapitelsaal) 58–61, 7–10; Beete 58–59, 14–15 | `tor` 51,11 · `wirtschaftshof` 55,13 · `kreuzgang` 59,12 · `kapitelsaal` 62,8 · `abtshaus` 62,14 | abweichend, siehe Beschluss |
| 5 | Furt am Grenzbach | ja | Steg 28–31, 22–23; Pfähle 35,21 und 35,23 | `furt` 27,22 · `altbett` 36,22 · `kamp` 32,31 | 29,22; Pfähle 5 östlich |
| 6 | Bruch und Moor | nein | 6–66, 34–49; Damm von 11,32 bis 35,45 | `moorrand` 11,32 | abweichend, siehe Beschluss |
| 7 | Wartturm | ja | 35,44; Kuppe 33–37, 43–47 | `turm` 35,46 | 35,44 |
| 8 | Gesches Kate | beim Turm | 12,34 | `kate` 13,35 | 12,34 |
| 9 | Gespaltener Stein | ja | 35,8 | `stein` 34,8 | 35,8 |
| 10 | Weggabelung | ja | Wege kreuzen bei 5,22; Zeichen 6,21 | `gabelung` 5,22 | 5,22 |
| 11 | Waldrand | ja | Holzweg über 16,9; Feuerstelle 21,14 | `waldrand` 16,9 · `feuerstelle` 20,13 · `gleise` 12,29 | 16,9 |
| 12 | Fürstenhof | dazu | vorhandener Hof | `hof` | außerhalb |

`eggert`, `mette`, die fünf Punkte im Kloster und `altbett`, `kamp`, `feuerstelle`, `gleise` sind Unterorte: Man sieht dort etwas Eigenes, sie gehören
aber zu einem Hauptort. Die übrigen Punkte sind nur der Standplatz an ihrem Hauptort. `gleise` liegt am Holzweg näher beim Bruch als beim Waldrand und
ist nach seinem Inhalt zugeordnet. Reden mehrere Leute am selben Punkt, stehen sie auf Nachbarkacheln; das rechnet das Fenster aus.

### Was feststeht

| Stand | Was |
|---|---|
| **Verbindlich**, Beschluss Stephan 28.12.2026 | die elf Felder in `mark-field.ts` (`docs/mark-schutz.md`): Lage, Größe, keine Drehung, keine Spiegelung |
| **Verbindlich**, Fassung 2 | die zwölf Orte und ihre räumlichen Beziehungen (`mark-map.test.ts`) |
| **Verbindlich**, Beschluss Stephan 30.12.2026 | der Grundriss in `mark-map.ts`: Bach, altes Bett, Steg, Damm, Bruch, Wege, Häuser, Mauer, Turm, Stein |
| Teil derselben Kartenfassung | die zwanzig Standplätze in `orte.ts`; reine Platzierung, keine weiteren Hauptorte |

#### Beschluss Stephan, 30.12.2026: Kartenfassung angenommen

Vom Zahlenentwurf der Fassung 2 weicht der gebaute Grundriss an genau drei Stellen ab. **Alle drei sind angenommen.** Die Kartenfassung in
`mark-map.ts` ist verbindlich: keine Rückkehr zu den alten Koordinaten, keine weiteren konzeptionellen Änderungen.

| Stelle | Historischer Entwurf (Fassung 2), **ungültig** | **Verbindlich gebaut** | Angenommene Abweichung |
|---|---|---|---|
| Kloster Sankt Marien (Mauer) | 55–68, 5–15 (14 × 11) | **52–65, 4–16** (14 × 13) | drei Kacheln weiter westlich, im Norden und Süden je eine Kachel größer |
| Bruch und Moor | 6–66, 34–51 | **6–66, 34–49** | endet im Süden zwei Kacheln früher |
| Mettes Haus | innerhalb der Fläche von Oldenhorst, 15–23, 19–25 | **13, 25** (Gespräch 14, 26) | zwei Kacheln westlich der Fläche von Oldenhorst |

Zahlen in Kacheln von der Nordwestecke des Felds (Ost, Süd), auf allen elf Karten gleich; die Ecken stehen in `docs/mark-schutz.md` und bleiben
unverändert. Der frühere Entwurf ist nur noch Herkunftsnachweis. `mark-map.test.ts` hält die drei Lagen fest. Der Beschluss ändert keine
Koordinate, keine Spielregel und keine Migration und ist keine Freigabe von Merge, Migration oder Veröffentlichung.

Kein Spielstand speichert eine Koordinate; technisch brauchte eine Änderung keine Migration, sie braucht aber einen neuen Beschluss von Stephan.

## Der Rittersitz

- Aufgabe 24 erteilt das Baurecht und schließt die Geschichte ab (`done_at`). Der Bau selbst ist ein eigenes Arbeitspaket: `docs/rittersitz.md`.
- Die Antwort aus Aufgabe 22 (`sitz_lage`: am Dorf, am Feld, an der Straße) ist ein erzählerischer Wunsch und **keine Bauplatzfreigabe**. Dasselbe gilt
  für `wappen`: Es ist eine Angabe der Geschichte, kein Bauteil.

## Prüfungen

| Was | Wo |
|---|---|
| Regeln, alle Wege, 300 Spieler von Anfang bis Ende nur über sichtbare Figuren und Antworten | `src/game/story/ritter.test.ts` |
| Dienst, Szenenformat, Schichtgrenzen | `src/game/story/*.test.ts` |
| Echte Datenbank: ganze Geschichte, Rechte, Gleichzeitigkeit, Kartentag, Fassungen, Löschen | `src/lib/story.pg.test.ts` |
| Fenster: Anfragen, Doppelklick, Netzfehler, fehlende Tabelle, Anrede | `src/components/ritter/ritter.test.tsx` |
| Räumliche Beziehungen der Mark, Antippen | `src/game/mark-map.test.ts` |

Rundgang am 28.12.2026 und, nach dem Umbau des Klosters, am 29.12.2026 im echten Spiel (Chromium, 1280 × 900 mit Maus und Tasten, 390 × 844 mit Berührung), Karte Störwerder, gegen eine lokale
Testdatenbank, nicht gegen die Produktion und nicht auf einem echten Telefon: alle zwanzig Punkte wurden zu Fuß erreicht, jede geprüfte Figur und
Stelle ließ sich antippen und öffnete ihr Gespräch. Bach, Bruch, Häuser, Turm und Klostermauer sperren. Die übrigen zehn Karten sind mit der
Wegsuche des Spiels nachgerechnet, nicht im Browser begangen: Von Weggabelung, Turm und Abtshaus führt überall ein Weg zu jedem Punkt.
