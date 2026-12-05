# UI 2 – Umbau der Oberfläche (Arbeitsstand)

Grundlage: freigegebenes Designkonzept vom 05.12.2026 (Modell C: Dorf, Bauen, Welt, Taverne; 47 Entwürfe, Begleitnotiz).
Branch `claude/ui2-grundstruktur`, PR #124 (Entwurf). Kein Merge und kein Publish ohne Stephans Freigabe.

## Leitplanken
- Die neue Oberfläche ist aus, solange der Browser sie nicht einschaltet: `?ui=2` (aus: `?ui=1`) oder Admin-Schalter in den Einstellungen. Der Schalter bleibt bis zur Abnahme.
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
| 5 | Taverne: Gesprächsübersicht, gelesen erst beim Öffnen eines Gesprächs | offen |
| 6 | Einstellungen in Gruppen, Anleitung mit Kapiteln, Dorf › Heute/Leute/Chronik, Übersetzungen | offen |
| 7 | Eine Abnahme im echten Spiel (Desktop, Tablet hoch/quer, Smartphone), Fehler gebündelt beheben | offen |

## Wie es verdrahtet ist
- `Game.tsx`: Zustand `ui2` und `area`. Alte Leiste und alter Kopfbalken rendern nur ohne Schalter. Mit Schalter: `TopBar`, `Nav`, `DorfPanel`; ein geöffneter Reiter (`tab`) zeigt den bestehenden Inhalt (`drawer`) im neuen Fenster (`.u-legacy`), bis er eine eigene Ansicht hat.
- Stufenfortschritt und Wachstumsbremse kommen aus `rankInput`, `RANK_NEED`, `careMissing` (wie der Ausblick).
- Ton, Musik und Vollbild stehen mit Schalter im Einstellungsmenü statt in der Kopfleiste.

## Offene Punkte
- Bauen: Jetzt baubar und Später sind neue Listen; Kauf, Platzwahl, Material und Sperrgründe nutzen dieselben Ausdrücke wie die alte Karte. Großprojekte und Aufstieg sind die bestehenden Blöcke, nur einsortiert; ihre Gestaltung nach Entwurf steht aus.
- Welt: Übersicht, Gipfelbuch und Fürstenhof sind neu. Gipfelbuch liest nur die eigenen Fundzeilen und von einem Fund nur die Art; die Gesamtzahl ist `wonders().length`. Fürstenhof zeigt den Wortlaut aus `edictText`. Orte und Handel & Wege (Straße beschließen, Handel, Wegweiser) sind die bestehenden Inhalte; ihre Gestaltung nach Entwurf (Zustände fertig / im Bau / möglich) steht aus.
- Bestandsliste: gekaufte Gebäude aus den Kaufzeilen, Position aus `specialSites`; von selbst Entstandenes aus `townTiles` (einmal beim Öffnen). Gemeindebauten, Prestigebauten und Ausbaustufen stehen noch nicht in der Liste. Filterchips fehlen.
- Bauen mit echtem Dorf ist lokal nicht prüfbar (keine Datenbank) und noch nicht im Browser gesehen.
- Texte nur Deutsch und Englisch; fr, es, ar, hi, zh, ja fallen auf Englisch zurück. Vor der Freigabe übersetzen.
- Dorf › Lage ist mit echtem Dorf noch nicht im Browser gesehen (lokal keine Datenbank). Lokal geprüft ist nur die Gastansicht in 1440×900, 1024×768, 768×1024, 390×844.
- Aktive Boni fehlen im Dorf-Feld: Die Einzelposten stecken in `attributes()` (`economy.ts`); erst nach Abstimmung mit Stephan.
- Das neue Fenster hat noch keine Wischgeste und schließt nicht beim Tipp auf die Karte.
- Tablet hoch: Die Minimap liegt teils hinter einem offenen Blatt.
- Die Begrüßungstafel für Gäste überlagert ein offenes Fenster (bestehendes Verhalten).
- Hochzeitsfreude-Ring der alten Kopfleiste ist in der neuen noch nicht untergebracht.
- Arabisch von rechts nach links ungeprüft.

## Prüfungen je Paket
`npx tsc --noEmit -p tsconfig.json`, `npx vite build`, `npx vitest run src/components`. Lokal ansehen: `npx vite dev --port 8097 --host 127.0.0.1`, dann `/?ui=2` (ohne Datenbank nur Gastansicht).
