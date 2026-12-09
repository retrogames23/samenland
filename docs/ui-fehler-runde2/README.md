# UI-Fehler F1–F9 aus der zweiten UI-Analyse (05.12.2026)

Basis: `main` = `132eb6d4`. Quelle der Beobachtungen: `Samenland_UI-Analyse_Runde2_2026-12-05.zip`, Abschnitt 3.1.

## Wie geprüft wurde

Das Spiel lädt in der Entwicklungsumgebung nicht (keine Datenbank). Die Bilder in diesem Ordner sind deshalb
**keine Aufnahmen aus dem Spiel**, sondern ein statischer Nachbau der Kopfleiste, der Leiste, des Seitenfelds, der
Einstellungen, der Minimap und der Suchzeile der Dorf-Rolle:

- dieselben Klassen wie in `Game.tsx` und `VillageRoll.tsx`, einmal vom Stand `132eb6d4`, einmal vom Branch;
- das echte gebaute Stylesheet des Branches (`npm run build`);
- Chrome ohne Fenster in 1440 × 900, 768 × 1024 und 390 × 844; Maße per `getBoundingClientRect`, Treffer per
  `elementFromPoint`;
- Inhalte von Rosenstedt aus den Bildern der Analyse; die Unterzeile „noch 21 bis Dorf" ist ein Beispieltext;
- Symbole sind Platzhalter gleicher Größe; die Schriften Nunito und Caveat fehlen, Ersatzschriften laufen etwas breiter.

Der Nachbau gibt die Befunde der Analyse wieder (Name 13 Pixel breit, Suchfeld 48 Pixel, Einstellungen bis unter die
Leiste, Unterzeile abgeschnitten). Eine Sichtprüfung im echten Spiel steht aus.

## Ursachen und Änderungen

| # | Ursache | Änderung | Messung vorher → nachher |
|---|---|---|---|
| F1 | Ab 86rem Leistenbreite wird der kleine Knopf zur Vorratskammer ausgeblendet; die großen Balken, die ihn ersetzen, waren nur Anzeige. | Die drei großen Balken sind ein Knopf, der die Vorratskammer öffnet. | 1440: kein Einstieg → Knopf 320 × 22 Pixel |
| F2 | Am Handy füllen die festen Teile (Kasse, Holz, Stein, Balken, vier Knöpfe) die Zeile allein. Der Name ist das einzige Teil, das nachgeben darf. Seit Holz und Stein in der Leiste stehen, bleibt ihm nichts. | Unter 30rem Leistenbreite bricht die Leiste um: Name und Insel in der ersten Zeile, der Rest darunter. | 390: Name 13 → 310 Pixel breit, nicht mehr gekürzt; Leiste 58 → 96 Pixel hoch |
| F3 | Kein Dialog: Das offene Blatt legt eine unsichtbare Fläche über den ganzen Bildschirm, die Tipps daneben fängt. Sie liegt auch über der unteren Leiste und der Kopfleiste (gleiche Ebene, später im Dokument). Der erste Tipp trifft diese Fläche. | Die Fläche deckt nur noch die Karte zwischen Kopfleiste und unterer Leiste. | 390: Tipp auf „Rolle" trifft die Fangfläche → trifft „Rolle"; ebenso das Zahnrad |
| F4 | Alle Reiter teilen sich ein Scrollfeld; beim Wechsel wird nur der Inhalt getauscht. | Das Scrollfeld hängt am Reiter (`key`). Jeder Reiter beginnt oben. | nur Quelltext-Test |
| F5 | Das Suchfeld hat Grundbreite null und bekommt nur, was die beiden Auswahlfelder übrig lassen. | Unter 640 Pixel steht das Suchfeld in einer eigenen Zeile. | 390: 48 → 310 Pixel |
| F6 | Die Einstellungen haben keine Höhengrenze. | Höhe begrenzt auf den Platz zwischen Kopfleiste und unterer Leiste, Liste scrollt innen, Titel und X bleiben stehen. | 390: Unterkante 907 → 768; Leiste beginnt bei 772 |
| F7 | Der Tastenhörer überspringt jede Taste in Eingabefeldern, auch Escape. Dazu fehlten rund fünfzehn Pergamente in der Escape-Reihenfolge. | Eine Regel, siehe unten. | Tests |
| F8 | Zwei Dinge: keine Höhengrenze (wie F6), und die Einstellungen schlossen beim Öffnen nur Personen- und Ortskarte, nicht das Seitenfeld. | Höhe endet über der Minimap. Fensterregel mit Grenze bei 1024 Pixel, siehe unten. | 768: Unterkante 922 → 804; 1440: 922 → 680 |
| F9 | Es gibt keinen freien Platz: Bei 1440 füllen die Teile die Zeile, die Lücken sind feste Abstände. Die Unterzeile ist das einzige Teil, das nachgibt, und verlor ihr Ende – Rang, Weg zum nächsten Rang, Gebäude. | Zuerst kürzen sich Landschaft und Stadtrecht (stehen auch hinter dem Wappen), der Rangteil bleibt. Die ganze Zeile steht im Tooltip. | 1440 und 768: „… · Weiler · noch 21 bis Dorf · 34 Gebäude" bleibt lesbar |

## Fensterregel (F8)

Die Einstellungen hängen rechts unter der Kopfleiste und beginnen 268 Pixel vor dem Rand (256 breit, 12 Abstand). Das
Seitenfeld steht links neben der Leiste und endet bei 380 Pixel (12 + 80 + 288). Dazwischen bleibt Karte frei:

| Fensterbreite | freie Karte zwischen Seitenfeld und Einstellungen |
|---|---|
| 768 | 120 Pixel |
| 1024 | 376 Pixel |
| 1440 | 792 Pixel |

- **Ab 1024 Pixel Fensterbreite** bleiben Seitenfeld (zum Beispiel Baumenü) und Einstellungen unabhängig voneinander
  offen. Ab dort ist der freie Streifen breiter als das Seitenfeld selbst.
- **Darunter** (Tablet hochkant, Handy) schließt das zuletzt geöffnete das andere. Wird das Fenster bei zwei offenen
  Flächen unter 1024 Pixel verkleinert, schließen die Einstellungen.
- **Personen- und Ortskarte** stehen bei jeder Breite in derselben Spalte wie die Einstellungen (rechts über der
  Minimap). Diese beiden sind deshalb nie zugleich offen, auch nicht am breiten Desktop. Das Öffnen der Einstellungen
  schloss diese Karten schon vorher; neu ist nur die Gegenrichtung.

Die Grenze steht in `src/components/window-rule.ts` (`SIDE_BY_SIDE_MIN`).

## Escape-Regel (F7)

1. Ein Druck schließt genau ein Fenster: das oberste.
2. Fenster melden sich an, solange sie offen sind: jedes Pergament, die Konto-Dialoge, Taverne und Stube. „Oben" ist,
   was der Spieler oben sieht: zuerst die höhere Ebene (Stube und Konto-Dialoge liegen über Pergament und Taverne),
   innerhalb einer Ebene das zuletzt geöffnete. Ein Dialog, der aus einem anderen geöffnet wurde, schließt zuerst; der
   darunter bleibt.
3. Ist kein angemeldetes Fenster offen, gilt die bisherige Reihenfolge in `Game.tsx` (Rolle, Einstellungen,
   Seitenfeld, Platzwahl, Modus, Spaziergang).
4. Escape wirkt auch, wenn ein Textfeld, Auswahlfeld oder Textbereich den Fokus hat.
5. Ein Druck, den schon etwas anderes verbraucht hat, schließt kein Fenster: ein Feld mit eigener Behandlung (Taverne:
   Bearbeiten abbrechen), ein offenes Popover (Wappen, Hochzeitsring) oder eine Eingabemethode, die gerade Zeichen
   zusammensetzt.
6. Ein Druck ist ein Tastenereignis. Wer es zuerst behandelt, markiert es; jeder weitere Aufruf für dasselbe Ereignis
   schließt nichts mehr. Das gilt unabhängig von der Reihenfolge der Hörer.

Escape bedeutet bei einem Pergament dasselbe wie das Kreuz oben rechts (`onLater`).

### Zweite Prüfung der Escape-Verwaltung

| Punkt | Befund | Test |
|---|---|---|
| React Strict Mode, doppelte Registrierung | Der Effekt meldet an, sein Aufräumen entfernt genau diese Anmeldung, der zweite Lauf meldet einmal neu an. Eine Anmeldung je Fenster. Im Quelltext des Spiels ist Strict Mode nicht eingeschaltet. | `escape-popover.test.tsx`: Pergament in Strict Mode, eine Anmeldung, ein Schließen |
| Entfernen beim Unmount | Zuverlässig, auch nach 25-mal Öffnen und Schließen und wenn das untere von zwei Fenstern zuerst verschwindet. | `escape-popover.test.tsx`, `escape-layers.test.ts` |
| Wappen-Popover und Hochzeitsring | **Fehler im ersten Stand gefunden und behoben:** War ein Popover offen und darunter ein Fenster, schloss ein Druck beides. Das Popover verbraucht die Taste (`preventDefault`); das wird jetzt beachtet. | echtes Popover im Test: erster Druck schließt nur das Popover, zweiter das Fenster |
| Taverne mit eigenem Handler | Beim Bearbeiten verbraucht das Feld die Taste und hält das Ereignis an; die Taverne bleibt offen. Sonst schließt Escape aus dem Feld die Taverne, einmal. Die Taverne ist jetzt selbst angemeldet. | Handler der Taverne wortgleich im Test; Quelltext-Test auf den Handler |
| Genau ein Fenster je Druck | **Zweiter Fehler behoben:** Lag ein Fenster über oder unter der Stube, schloss ein Druck beide, weil die Stube einen eigenen Hörer hat. Jetzt ist die Stube angemeldet, und ihr Hörer läuft über dieselbe Regel (Punkt 6). `Stube.tsx` bleibt unberührt, weil PR #102 genau diese Stelle ändert. | beide Hörer-Reihenfolgen im Test, dazu Konto-Dialog über der Stube |

Gegenprobe: Ohne die Beachtung der verbrauchten Taste schlagen die beiden Popover-Tests fehl, ohne die Markierung des
Ereignisses zwei Tests zu „ein Fenster je Druck".

## Offene Entscheidungen

- **F2:** entschieden am 05.12.2026: Die zweizeilige Kopfleiste am Handy bleibt.
- **F8:** entschieden am 05.12.2026: gegenseitiges Schließen nur unter 1024 Pixel, siehe Fensterregel.
- **F9:** Soll die Unterzeile bei 1440 ganz sichtbar sein, müssen die großen Balken später erscheinen (heute ab
  86rem). Das wäre eine sichtbare Änderung der Leiste und ist nicht umgesetzt.

## Nicht geprüft

- Nichts im echten Spiel gesehen, auch nicht auf echten Geräten.
- F4 und der Einbau der Fensterregel sind nur über den Quelltext geprüft, nicht durch Bedienung. Die Regel selbst ist
  als Funktion getestet.
- Wischen am Blatt, Handy-Tastatur, Querformat, Arabisch (rechts nach links), andere Sprachen mit längeren Texten.
- Die Stube mit ihrem eigenen Hörer ist nicht gerendert getestet, nur die Regel, über die ihr Hörer läuft.
- Das Figuren-Labor (nur Entwicklung) fängt Escape selbst ab und ist nicht Teil der Regel.
