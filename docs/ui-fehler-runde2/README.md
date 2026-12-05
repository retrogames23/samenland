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
| F8 | Zwei Dinge: keine Höhengrenze (wie F6), und die Einstellungen schlossen beim Öffnen nur Personen- und Ortskarte, nicht das Seitenfeld. | Höhe endet über der Minimap. Regel: Einstellungen und Seitenfenster sind nie zugleich offen, das zuletzt geöffnete schließt das andere. | 768: Unterkante 922 → 804; 1440: 922 → 680 |
| F9 | Es gibt keinen freien Platz: Bei 1440 füllen die Teile die Zeile, die Lücken sind feste Abstände. Die Unterzeile ist das einzige Teil, das nachgibt, und verlor ihr Ende – Rang, Weg zum nächsten Rang, Gebäude. | Zuerst kürzen sich Landschaft und Stadtrecht (stehen auch hinter dem Wappen), der Rangteil bleibt. Die ganze Zeile steht im Tooltip. | 1440 und 768: „… · Weiler · noch 21 bis Dorf · 34 Gebäude" bleibt lesbar |

## Escape-Regel (F7)

1. Ein Druck schließt genau ein Fenster: das oberste.
2. Fenster melden sich an, solange sie offen sind (jedes Pergament, die Konto-Dialoge). Das zuletzt geöffnete liegt
   oben. Ein Dialog, der aus einem anderen geöffnet wurde, schließt zuerst; der darunter bleibt.
3. Ist kein angemeldetes Fenster offen, gilt die bisherige Reihenfolge in `Game.tsx` (Taverne, Rolle, Einstellungen,
   Seitenfeld, Platzwahl, Modus, Spaziergang).
4. Escape wirkt auch, wenn ein Textfeld, Auswahlfeld oder Textbereich den Fokus hat. Ausnahmen: Das Feld hat die Taste
   selbst verbraucht (Taverne: Bearbeiten abbrechen) oder eine Eingabemethode setzt gerade Zeichen zusammen.
5. Die Stube schließt sich weiter mit ihrem eigenen Hörer; `Game.tsx` schließt mit demselben Druck nichts darunter.
   `Stube.tsx` blieb unberührt, weil PR #102 die Datei ändert.

Escape bedeutet bei einem Pergament dasselbe wie das Kreuz oben rechts (`onLater`).

## Offene Entscheidungen

- **F2:** Die Kopfleiste ist am Handy zwei Zeilen hoch (38 Pixel mehr). Alternative: Teile ausblenden (zum Beispiel
  Wappen und Musikknopf). Zurück in vier Klassen.
- **F8:** Die Regel gilt auch am breiten Desktop, wo sich die Fenster nicht berühren. Wer bei offenem Baumenü die
  Einstellungen öffnet, schließt das Baumenü.
- **F9:** Soll die Unterzeile bei 1440 ganz sichtbar sein, müssen die großen Balken später erscheinen (heute ab
  86rem). Das wäre eine sichtbare Änderung der Leiste und ist nicht umgesetzt.

## Nicht geprüft

- Nichts im echten Spiel gesehen, auch nicht auf echten Geräten.
- F4 und die F8-Regel sind nur über den Quelltext geprüft, nicht durch Bedienung.
- Wischen am Blatt, Handy-Tastatur, Querformat, Arabisch (rechts nach links), andere Sprachen mit längeren Texten.
- Das Popover am Wappen und der Hochzeitsring behandeln Escape selbst; ihr Zusammenspiel mit der Regel ist ungeprüft.
