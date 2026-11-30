# Wirtschaftsumbau – Abschluss (Stand 30.11.2026)

Übersicht über die Abschlussarbeiten. Einzelheiten: `docs/d15-monumentpreise.md` (Preise, Raten, öffentliche
Aktivierung), `docs/gebaeude-wirkungen.md` (Inventar der Wirkungen), `docs/assets-inventar.md` (Grafiken, Nachtmasken).

## Was auf welcher Karte gilt

| Regelpaket | Lab | Öffentliche Karten |
|---|---|---|
| D15: Monumentpreise, Raten, Wirkungen von Dom, Universität, Klostergarten; Marktbrunnen 3 (¼ Versorgungsbau für die Haushalte) | ab 01.12.2026 00:00 UTC | ab 01.12.2026 00:00 UTC (Migration 0176, eingespielt und veröffentlicht am 30.11.2026) |
| Gemeinwesen „2 aus 5“, Badestube im Winter | aktiv | nicht aktiv (Schalter 2100) |
| Holz, Stein, Kontor, Ankauf, Gemeindebauten | aktiv | nicht aktiv (Schalter 2100) |
| Stiftungen | aktiv | nicht aktiv (Schalter 2100) |

Anleitung und Hinweis zeigen je Karte nur, was dort gilt (`src/game/economy-notice.ts`).

## Anleitung (`src/game/lang/book.ts`, `src/game/lang/economy-guide.ts`)

- Neues Kapitel „Wirtschaft: was zählt, was es kostet, was es bringt“ in acht Sprachen (de, en, fr, es, ar, hi, zh, ja):
  Aufgaben des Schulzen (Gründerauftrag), Kopfleiste, Wirkung von Nahrung und Gesundheit – immer; Prestigebauten:
  neue Preise, Ratenzahlung, Wirkungen – ab dem D15-Stichtag der Karte; Gemeinwesen, Holz/Stein/Kontor/Gemeindebauten,
  Stiftungen – nur wo aktiv.
- Berichtigt in allen acht Sprachen: Der Abschnitt zum Handel versprach „Wegezoll bringt Wohlstand“, „Wohlstand mehren“
  nannte fertige Handelsstraßen als Quelle. Beides rechnet seit der Vereinheitlichung des Wohlstands (`prosperityAt`)
  nicht mehr; der Text nennt jetzt Ortsgröße und Bürgerwerke. Der Hinweis „Wegezoll: +N Wohlstand“ in der Dorfliste ist
  entfernt, weil er keine Wirkung hatte.
- Tests: `src/game/economy-notice.test.ts` (Vollständigkeit je Sprache, Zahlen gegen die Regelkonstanten).

## Einmaliger Hinweis

| Anforderung | Umsetzung |
|---|---|
| genau einmal je Spieler | Beleg je Konto in `feast_reads` (Schlüssel `notice:wirtschaft-2026-12`, nur für den Besitzer les- und schreibbar), zusätzlich im Browser gemerkt; kein neues Datenbankobjekt |
| auch für bestehende Konten | fällig für jedes Dorf, das vor dem D15-Stichtag seiner Karte gegründet wurde, sobald der Stichtag erreicht ist; später Gegründete finden die Regeln in der Anleitung |
| erst nach Anzeige als gelesen markiert | der Beleg wird beim Schließen des angezeigten Pergaments geschrieben, nie vorher; ist der Belegstand nicht lesbar, wird später erneut geprüft |
| erneut aufrufbar | Knopf am Ende der Anleitung („Hinweis zu den Neuerungen erneut anzeigen“); das erneute Öffnen schreibt nichts |
| Desktop und Mobil | dasselbe Pergament wie Anleitung und Festtage |
| acht Sprachen | `ECONOMY[lang].notice` und die Abschnitte der Anleitung |
| keine Änderung an Kontoständen oder Spielständen | der Hinweis liest nur Karte und Gründungsdatum und schreibt nur den Lesebeleg |

## Prüfung im Spiel (Lovable, nach Publish; Desktop und Mobil)

| Nr. | Schritt | Erwartet |
|---|---|---|
| H1 | Nach dem Stichtag mit einem bestehenden Konto einloggen | Pergament „Neu in Samenland …“ erscheint einmal; öffentlich drei Abschnitte (Preise, Raten, Wirkungen), im Lab zusätzlich Gemeinwesen, Material, Stiftungen |
| H2 | Schließen, neu laden, auf zweitem Gerät einloggen | erscheint nicht erneut |
| H3 | Anleitung öffnen, ganz unten den Knopf drücken | Hinweis erscheint erneut |
| H4 | Anleitung, letztes Kapitel „Wirtschaft“ | Abschnitte wie oben; Kapitel „Wege & Handel“ ohne Wegezoll-Wohlstand |
| H5 | Sprache wechseln (alle acht) | Hinweis und Kapitel in der gewählten Sprache |
| H6 | Marktbrunnen-Karte | Zusatzzeile „Dazu: … wie ein Viertel eines Versorgungsbaus“; Windmühlenreihe und Hammerwerk ohne Zusatzzeile |

## Offen nach diesem PR

| Paket | Stand |
|---|---|
| D10b: Rechenwirkung für Windmühlenreihe, Hammerwerk, Ausbaustufen | offene Designentscheidung; in diesem PR keine Wirkung |
| Grafiken der Gemeindebauten (fünf Objekte) und einheitliches Steingruben-Bild | fehlen; Bildauftrag in `docs/assets-inventar.md` |
| Platzierung der Gemeindebauten (G0) | nicht freigegeben, nicht umgesetzt |
| P6: Gemeindebauten und Stiftungen öffentlich | offen; setzt Grafiken, Platzierung und Stiftungs-Gegenwert voraus |
| Geldschwemme | bis zur Hansestadt für Monumentkäufer deutlich reduziert, sonst nicht – siehe `docs/geldschwemme-d15.md` |
