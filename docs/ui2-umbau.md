# UI 2 – Umbau der Oberfläche (Arbeitsstand)

Grundlage: freigegebenes Designkonzept vom 05.12.2026 (Modell C: Dorf, Bauen, Welt, Taverne; 47 Entwürfe, Begleitnotiz).
Branch `claude/ui2-grundstruktur`, PR #124 (Entwurf). Kein Merge und kein Publish ohne Stephans Freigabe.

## Leitplanken
- Seit der Freigabe vom 05.12.2026 ist die neue Oberfläche für alle an. `?ui=1` schaltet in diesem Browser auf die alte zurück, `?ui=2` wieder auf die neue; der Admin-Schalter in den Einstellungen bleibt.
- Nur vorhandene Spieldaten und Mechaniken. Keine Änderung an Spielregeln, Wirtschaft, Datenbank. `economy.ts` nicht anfassen.
- Alles Neue liegt unter `src/components/ui2`, Texte in `src/game/lang/ui2.ts`. CSS nur unter `.ui2`.
- Responsive-Regeln (eingefroren): Leiste links ab 1200 px oder ab 600 px im Querformat (Höhe ab 500 px), sonst Leiste unten. Fenster höchstens 900 px, Tablet quer 440 px, Tablet hoch Blatt mit 55 % Höhe.

## Pakete
| Nr. | Inhalt | Stand |
|---|---|---|
| 1 | Schalter, Designwerte, Bausteine, Navigation, Dorf › Lage | fertig |
| 2 | Kopfleiste, Responsive-Regeln samt Tablet, bestehende Felder im neuen Fenster | fertig |
| 3 | Bauen mit fünf Bereichen; gemeinsame Bestandsliste für Dorf › Bauten und Bauen › Bestand | fertig (Großprojekte, Aufstieg, Ausbau und Steingrube zeigen noch die bestehenden Blöcke im neuen Fenster) |
| 4 | Welt: Übersicht, Orte, Handel & Wege, Gipfelbuch, Fürstenhof | fertig (Orte und Handel & Wege zeigen die bestehenden Inhalte im neuen Fenster) |
| 5 | Taverne: Gesprächsübersicht, gelesen erst beim Öffnen eines Gesprächs | fertig |
| 6 | Einstellungen in Gruppen, Anleitung mit Kapiteln, Dorf › Heute/Leute/Chronik, Übersetzungen, Bestandsliste vollständig, Wischen und Tipp daneben | fertig |
| 7 | Eine Abnahme im echten Spiel (Desktop, Tablet hoch/quer, Smartphone), Fehler gebündelt beheben | durchgeführt am 05.12.2026 in der Lovable-Vorschau (Branch dort eingestellt), Dorf Roggenfeld nur lesend; Fehler gebündelt behoben |

## Wie es verdrahtet ist
- `Game.tsx`: Zustand `ui2` und `area`. Alte Leiste und alter Kopfbalken rendern nur ohne Schalter. Mit Schalter: `TopBar`, `Nav`, `DorfPanel`; ein geöffneter Reiter (`tab`) zeigt den bestehenden Inhalt (`drawer`) im neuen Fenster (`.u-legacy`), bis er eine eigene Ansicht hat.
- Stufenfortschritt und Wachstumsbremse kommen aus `rankInput`, `RANK_NEED`, `careMissing` (wie der Ausblick).
- Ton, Musik und Vollbild stehen mit Schalter im Einstellungsmenü statt in der Kopfleiste.

- Taverne (`Tavern.tsx`): mit `overview` öffnet sie auf der Gesprächsliste (`picked = false`); die Lesemarke (`chat_reads`) wird erst gesetzt, wenn ein Gespräch gewählt ist. Ohne Schalter unverändert.
- Dorf hat eine Reiterzeile (`dorfTabs`/`dorfTab`): Lage und Bauten sind UI-2-Ansichten, Heute zeigt die bestehende Zuwendung im neuen Fenster, Leute und Chronik öffnen ihre bestehenden Fenster.
- Einstellungen: dieselben Einträge in beiden Oberflächen (einmal definiert), mit Schalter gruppiert: Spiel, Dorf, Konto, Hilfe und Unterstützen, Gefahrenzone (Dorf aufgeben, Konto löschen zuletzt).
- Bestehende Blöcke im neuen Fenster (`.u-legacy`) bekommen per CSS dieselben Karten, Schriftgrößen (mindestens 12 px) und Tippflächen (44 px, Desktop mit Maus 36 px).

## Stand der Prüfung
- Belegt (automatisch): Typecheck, Build, `npx vitest run src/components` (17 Dateien, 111 Tests).
- Belegt (lokal im Browser, nur Gastansicht, 390×844 und 1440×900): Navigation, Welt-Fenster, Tipp neben das Blatt schließt es, Einstellungen mit Gruppen, Anleitung mit Kapitelsprung, keine Seitenfehler.
- Nicht geprüft: alles mit eigenem Dorf (Dorf › Lage/Bauten, Bauen, Welt-Unterseiten, Taverne mit Gesprächen, Hochzeitsfreude), Tablet mit Dorf, Arabisch von rechts nach links, Wischgeste auf echtem Gerät. Das ist Paket 7.

## Offene Punkte
- Paket 7 braucht den Stand in einer Umgebung mit Datenbank. Lokal ist die Datenbank nicht erreichbar. Wege: (a) Vorschau des Branches in Lovable, falls verfügbar; (b) Merge nach `main` mit ausgeschaltetem Schalter und Veröffentlichung – Spielende sehen nichts, Admin schaltet `?ui=2` auf der Testkarte `lab` ein. Beides entscheidet Stephan.
- Aktive Boni fehlen im Dorf-Feld: Die Einzelposten stecken in `attributes()` (`economy.ts`); erst nach Abstimmung mit Stephan.
- Großprojekte, Aufstieg, Orte, Handel & Wege und Heute sind die bestehenden Blöcke (gleiche Logik), optisch angeglichen. Die Zustandsdarstellung der Straßen nach Entwurf (fertig / im Bau / möglich als eigene Karten) ist nicht nachgebaut.
- Leute und Chronik öffnen ihre bestehenden Fenster (Pergament), keine eigene UI-2-Ansicht.
- Übersetzungen fr, es, ar, hi, zh, ja sind Erstübersetzungen ohne muttersprachliche Durchsicht.
- Einmal lokal gesehen, viermal nicht wiederholbar: Hydration-Warnung beim Laden (Desktop). Ursache nicht geklärt; in der Abnahme beobachten.
- Bestandsliste: Ausbau, Brunnen, Gemeindebauten und Prestigebauten haben keinen „Zeigen“-Knopf (keine Position ermittelt).

## Prüfungen je Paket
`npx tsc --noEmit -p tsconfig.json`, `npx vite build`, `npx vitest run src/components`. Lokal ansehen: `npx vite dev --port 8097 --host 127.0.0.1`, dann `/?ui=2` (ohne Datenbank nur Gastansicht).

## Abnahme 05.12.2026 (Lovable-Vorschau, Stand 442dd54, 1440×900, 1024×768, 768×1024, 390×844)
Gesehen mit echtem Dorf: Dorf (Lage, Heute, Bauten), Bauen (alle fünf Bereiche), Welt (alle fünf), Taverne (Übersicht, keine Lesemarke gesetzt), Einstellungen, Anleitung. Kein Gespräch geöffnet, nichts gebaut.
Behoben: „Bote des Fürsten“ lag über offenen Fenstern; Art „fence“ ohne Namen in der Bestandsliste; Schreibschrift in bestehenden Blöcken; 11-px-Zeile im Baudetail; Reiter brachen mitten im Wort („Gipfelbuc-h“); Dorf-Fenster ohne Wischen/Tipp daneben; Tavernenhinweis schien auf dem Smartphone durch die Liste; doppeltes „Gemeindetruhe“ unter Wirtschaft.
Nicht behoben (bestehendes Verhalten, nicht Teil von UI 2): Die Meldungsleiste unten („… ist Eurem Ruf gefolgt“) liegt über Fenstern, bis man sie schließt.

## Nachprüfung der Korrekturen 05.12.2026 (Stand bc99e72, Lovable-Live-Vorschau `…lovableproject.com`, Dorf Roggenfeld, nur lesend)
Alle acht Korrekturen bestätigt: Bote-Knopf weicht offenen Fenstern (Dorf, Bauen); Bestandsliste ohne „fence“; Überschriften bestehender Blöcke in Fraunces (Heute, Handel & Wege); nichts unter 12 px (Baudetail 12 px); Reiter trennen bei 374 px Fensterbreite als „Gipfel-buch“ / „Fürsten-hof“; Dorf- und Welt-Fenster schließen per Tipp daneben und per Wischen am Kopf (Wischen mit nachgestellten Berührungsereignissen, nicht auf einem echten Gerät); Tavernenhinweis auf schmalem Bildschirm ausgeblendet, keine Lesemarke beim Öffnen; unter Wirtschaft steht „Platz“ statt zweitem „Gemeindetruhe“.
Hinweis zur Vorschau: `preview--samenland.lovable.app` blieb auf 442dd54; den aktuellen Commit liefert die Live-Vorschau unter `<Projekt-ID>.lovableproject.com`.
Weiter ungeprüft: Gespräch öffnen, Kauf und Platzwahl, „Zeigen“, Leute und Chronik, Arabisch, echte Geräte. PR #124: mergebar (clean), noch Entwurf.

## Nach der Veröffentlichung
- Merge-Commit des Umbaus: `b4073ec` (PR #124), veröffentlicht am 05.12.2026.
- Taverne (Entscheidung Stephan, 05.12.2026): Beim Öffnen ist der öffentliche Raum „# Taverne“ ausgewählt und gilt damit als gelesen. Briefe bleiben ungelesen, bis man sie öffnet; es wird nicht mehr in einen wartenden Brief gesprungen. Das ersetzt die frühere Regel „Übersicht ohne Auswahl“.

## Stil A und einheitliche Fenster (Entscheidungen Stephan, 06.12.2026)
- **Stil A · Pergament und Tinte:** Kopfleiste und Fenster aus fleckigem Pergament mit dunklem Rand, eckige Kanten, Registerreiter, Tintenlinien statt Kästen, Holzleiste, Balken mit Kerben, Fokusrahmen in Messing. Nur Oberfläche; Aufbau, Größen und Navigation unverändert. Block am Ende von `ui2.css`.
- **Ein Reiter öffnet kein zweites Fenster:** Leute und Chronik stehen als angedocktes Fenster unter dem Dorf-Kopf mit dessen Reitern. Je Bereich eine feste Breite (900 px), auch Heute.
- **Zwei Fensterarten:** angedockt für alles zum Nachschlagen (Dorf, Bauen, Welt, Vorratskammer, Ortsprofil, Impressum, Unterstützen, Fehler melden, Freunde einladen, Ortsname ändern); Blatt in der Mitte, wenn das Spiel eine Antwort will oder man länger liest (Entscheidungen, Feste, Bittsteller, Bote, Anleitung, Dorf aufgeben, Konto löschen, erzwungene Umbenennung, Chronik nach Abwesenheit). Die Taverne bleibt ein Blatt in der Mitte.
- Technik: `<Dock value={dock(...)}>` um ein `Parchment` macht es mit neuer Oberfläche zum angedockten Fenster; mit alter Oberfläche (`?ui=1`) bleibt alles wie zuvor.
- Schließen: angedockte Fenster nur mit ×; ein Textknopf unten erscheint dort nur neben einer echten Aktion. Blätter in der Mitte behalten ihren Textknopf, jetzt in Fraunces/Nunito statt Schreibschrift.
- „Bestand“ unter Bauen heißt jetzt wie im Dorf „Bauten“.
- Nicht erledigt: Emoji in bestehenden Blöcken durch Linien-Symbole ersetzen; Einstellungsmenü selbst (bleibt Aufklappmenü, nur seine Unterseiten sind angedockt); Minikarte, Auftragskasten, Meldungsleiste (alter Holzrahmen); einheitliches Verhalten von „Zeigen“ und Escape; eigene Charakter-Einzelheiten unter Dorf › Lage.
