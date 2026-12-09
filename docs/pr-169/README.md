# PR #169 – Browserprüfung Truhenbuch (nur Belege, nicht zum Mergen)

Dieser Zweig hängt an PR #169 und enthält ausschließlich die Screenshots und das Prüfwerkzeug. Er wird nicht gemergt.

**Wie die Bilder entstanden:** Echter Browser (Chrome, ferngesteuert), lokal gestartete Anwendung (`vite dev`), Stand `ad430eae`.
Gezeigt werden die echten Bausteine des Spiels – obere Leiste, Navigation, Dorf-Fenster, angedocktes Pergament, Truhenbuch – im Rahmen des Spielbildschirms, mit den echten Stilen. Die Zahlen rechnet die echte Funktion `chestBook()` über ein Beispieldorf.

**Was die Bilder nicht sind:** kein angemeldetes Spiel. Die Karte ist ein Platzhalter (grün gestreift), es gibt keine Datenbankverbindung. Die beiden UI-2-Schriften (Fraunces, Nunito Sans) wurden in der Prüfumgebung nicht geladen; zu sehen sind die Ersatzschriften.

`werkzeug/zz-truhenbuch.tsx.txt` ist die Prüfseite (als `src/routes/zz-truhenbuch.tsx` einzusetzen), `werkzeug/shoot.mjs.txt` das Aufnahmeskript.

| Datei | Zustand |
|---|---|
| m01–m02 | Mobil 390 × 710: Dorf › Lage, Karte Wirtschaft mit Knopf |
| m03–m05b | Buch offen, gescrollt, Tag zu / anderer Tag auf |
| m06–m07 | Filter Einnahmen / Ausgaben |
| m08–m09 | geschlossen (zurück im Dorf-Fenster), wieder geöffnet |
| m10–m13 | sehr lange Liste (60 Tage), Ende, alle Tage, Tag mit Verfall |
| m14 | Abweichung zwischen Nachrechnung und Truhe |
| d01–d04 | Desktop 1440 × 900 |
| k00–k02 | Systemeinstellung „dunkel“ (Spiel hat keinen Dunkelmodus: k00 und k01 sind pixelgleich) |
| r01–r06 | Arabisch (RTL), mobil und Desktop |
| s-* | übrige Sprachen, mobil |
