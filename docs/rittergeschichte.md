# Rittergeschichte „Die strittige Mark“

Auftrag Stephan, 28.12.2026. Grundlagen: „Die strittige Mark“ Fassung 2, Architektur Fassung 3, Festlegungen der Prüfklassen vom 27.12.2026, die
elf verbindlichen Mark-Koordinaten (`docs/mark-schutz.md`). Der Kern stammt aus dem Prototyp RP5.

Stand: im PR, **nicht gemergt, nicht migriert, nicht veröffentlicht.**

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
| Tabelle und Buchung | Migration 0230: `story_state`, `story_apply` | Datenbank |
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

1. Migration 0230 kommt erst nach 0227 samt Begleitmigration und nach 0229 (PR #271) nach main. Was im Journal auf main steht, läuft beim nächsten Lauf mit.
   Beide PRs hängen einen Eintrag ans Ende des Journals; der zweite bekommt beim Zusammenführen das spätere `when`.
2. Reihenfolge von Migration und Code ist frei. Ohne Tabelle bleibt die Geschichte unsichtbar (PGRST205/42P01, PGRST202), die Mark ist zu sehen.
3. Rücknahme vor dem ersten Fortschritt: `DROP FUNCTION public.story_apply; DROP TABLE public.story_state;`. Danach gingen Stände verloren.

## Auslegungen, die Stephan kennen sollte

- **Orte.** Fassung 2 nennt zwölf Orte, der Auftrag „sechs feste Orte“. Umgesetzt sind die aus Fassung 2: Dorf und Hof außerhalb, alles andere im
  freigegebenen Feld. Die Ecken sind unverändert. Der Grundriss innerhalb des Felds folgt den verbindlichen Beziehungen aus Fassung 2
  (`mark-map.test.ts`); seine einzelnen Zahlen sind dort als Entwurf bezeichnet und lassen sich ändern, ohne einen Spielstand zu berühren.
- **Bilder.** Die Mark und ihre Leute benutzen vorhandene Bilder des Spiels. Eigene Bilder für Abt, Kellner, Turm, Kloster und Kate (Fassung 2, „Neue
  Grafiken“) sind ein eigener Auftrag.
- **Offene Vorschläge aus Fassung 2, Teil G**, sind wie vorgeschlagen umgesetzt: Knopf nur von daheim aus, Bruch nur auf dem Damm begehbar, der Abt tritt
  selbst auf, Eggert behält den Kamp. Namenlose Bauern und Mönche für alle gibt es nicht.
- **Aufgabe 6** fragt erst am Brunnen, dann am Steg; Fassung 2 legt die Reihenfolge nicht fest.
- **Karte `lab`** hat kein Mark-Feld und deshalb keine Rittergeschichte.
- **Andere Spieler** sehen den eigenen Schulzen auf seinem Spaziergang wie bisher live, also auch in der Mark. Vom Fortschritt sehen sie nichts.

## Offen: der Rittersitz

Größe, Standort und Bau des Rittersitzes sind laut Fassung 2 und Fassung 3 ein eigener Entwurf. Die Geschichte speichert dafür `done_at` (Anrecht),
`sitz_lage` (Wunsch) und `wappen`. Der für alle sichtbare Sitz selbst ist hier nicht enthalten.

## Prüfungen

| Was | Wo |
|---|---|
| Regeln, alle Wege, 300 Spieler von Anfang bis Ende nur über sichtbare Figuren und Antworten | `src/game/story/ritter.test.ts` |
| Dienst, Szenenformat, Schichtgrenzen | `src/game/story/*.test.ts` |
| Echte Datenbank: ganze Geschichte, Rechte, Gleichzeitigkeit, Kartentag, Fassungen, Löschen | `src/lib/story.pg.test.ts` |
| Fenster: Anfragen, Doppelklick, Netzfehler, fehlende Tabelle, Anrede | `src/components/ritter/ritter.test.tsx` |
| Räumliche Beziehungen der Mark | `src/game/mark-map.test.ts` |
