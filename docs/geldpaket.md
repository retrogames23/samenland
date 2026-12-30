# Geldpaket: Stiftung, Spital und Waage, vier leere Käufe, größere Truhe

Stand 30.12.2026. **Entscheidungen von Stephan, 30.12.2026.** Umgesetzt mit einem gemeinsamen Zeitpunkt. Nicht gemergt, Migration nicht eingespielt, nicht veröffentlicht, nicht aktiv. Keine Abnahme.

## 1. Regeln

| Teil | Bisher | Ab dem Zeitpunkt |
| --- | --- | --- |
| Stiftung ([Bericht](stiftung-wachstum.md), P2-B11 bis B14) | 4 Tagessteuern; Bau muss stehen; −15 % Krankheit oder Kontorpreis | 7 Tagessteuern; Bau muss bezahlt sein; dazu 10 % schnelleres Wachstum je gestiftetem Bau |
| Spital und Waage ([Bericht](gemeindebau-wohlstand.md)) | fast keine Wirkung auf die Steuer | +2 Wohlstand je fertiger Baustufe |
| Geselle in Bauernmark und Gelehrtenstadt (250), Meister in der Gelehrtenstadt (800), Windmühlenreihe und Hammerwerk (je 700) | keine Rechenwirkung | je +1 Wohlstand |
| Gemeindetruhe | fasst je Ausbaustufe 1.200, 4.000, 10.000 und 25.000 Mark | das Dreifache: 3.600, 12.000, 30.000 und 75.000 Mark, auch bei schon gekauften Truhen; Ausbaupreise unverändert |

Beide Wohlstandsregeln gelten zusätzlich zu den Bürgerwerken und ihrer Obergrenze und auch für frühere Käufe. Der Wohlstand endet wie bisher bei 100. Kein Preis ändert sich außer dem der neu geöffneten Stiftungsstufen.

**Warum die größere Truhe:** Vorgabe von Stephan, 30.12.2026: Bei Gelegenheitsspielern soll nichts verfallen; bei sparsamen und abwesenden Spielern ist es egal. Wer alle vier Tage spielt, bekommt in der Kleinstadt zuletzt mehr als 10.000 Mark zwischen zwei Besuchen. Selbst wer jedes Mal alles investiert, verlor mit der alten Truhe rund 2 %. Der Faktor 3 ist ein Vorschlag: Mit 1,5, 2 und 2,5 verfiel nach dem Zeitpunkt noch in mindestens einem Lauf Geld.

**Bewusst hingenommen (Stephan):** Ein im Herbst gegründetes Dorf hat im ersten Winter fast nichts vom Wachstum der Stiftung, an einzelnen Tagen wohnen ein bis zwei Haushalte weniger dort als ohne. Das steht in acht Sprachen an der Stiftung und in der Anleitung.

## 2. Ein Zeitpunkt

`GELDPAKET_SINCE` in `src/game/geldpaket.ts`: **09.01.2027, 00:00 UTC, alle Karten.** Das ist mein Vorschlag, gleich mit der Nahrungskopplung; Stephan hat ihn noch nicht bestätigt. Davor ändert sich nichts, gebuchte Tage nie.

- **Datenbank:** Preis und Zugang der Stiftung (`0234_stiftung_wachstum.sql`) und die Größe der Truhe (`0235_truhe_groesser.sql`, eine Stelle in `village_balance_walk`). Beide nennen denselben Zeitpunkt; Tests vergleichen Datenbank und Code. Einnahmen vor dem Zeitpunkt behalten ihre alte Grenze, frühere Kassenstände ändern sich also nicht. Alles Übrige rechnet der Server in TypeScript.
- **Alte Tabs** lädt Tor 6 in `client-protocol.ts` neu. FT2-5 rückt dadurch auf Tor 7.
- **Spieler** mit einem Dorf von vor dem Zeitpunkt sehen einmal einen Hinweis; Anleitung und Kauftexte wechseln von selbst.
- **Anderer Termin:** Datum in `geldpaket.ts`, in der Migration, in beiden Migrationen, in `docs/sql/0234/`, `docs/sql/0235/` und in den Tests zugleich ändern, vor dem Lauf.

## 3. Reihenfolge, jeder Schritt mit eigener Freigabe

1. Merge, volle CI auf `main`. **Ab hier laufen 0234 und 0235 bei jedem Lovable-Lauf mit.**
2. Migrationslauf: genau 0234, 0235 und eine Begleitmigration `SELECT 1;`. Vorher `docs/sql/0234/zustand.sql` und `docs/sql/0235/zustand.sql` = `davor`, nachher `danach`, Spalte `katalog` gleich; `economy_integrity_check()` 26 × 0.
3. Veröffentlichung, **nach** der Migration und vor dem Zeitpunkt.
4. Der Zeitpunkt tritt von selbst ein.

**Späteste Zeit für Schritt 2:** 08.01.2027, 18:00 UTC, sonst bricht die Migration ohne Änderung ab. **Praktisch muss sie vor dem 06.01. laufen:** Die zurückgestellte Versorgung (0227, 0228) lässt sich nur einreihen, wenn auf `main` nichts aussteht. Danach bekommt sie die Nummern 0237 und 0238.

**Code ohne Migration:** Das Wachstum käme, der Preis bliebe bei 4 Tagessteuern, und das Spiel zeigte mehr Geld an, als die Datenbank anerkennt. Deshalb nie ohne Schritt 2 über den Zeitpunkt laufen lassen.

**Rücknahme** nur vor dem Zeitpunkt: `docs/sql/0235/ruecknahme.sql` und `docs/sql/0234/ruecknahme.sql` als eigene Migration und `GELDPAKET_SINCE = null`.

## 4. Messung

### Einzelne Käufe

Dasselbe Dorf mit und ohne diesen einen Kauf, Mittel aus 180 Tagen, regelmäßige Spielweise, sechs Verbindungen von Standort und Satzung ([Werte](validierung/kaufwirkung-geldpaket_2026-12-30.csv)). Mehr Steuer je Tag in Mark:

| Kauf | Preis | gekauft Tag 75 | Tag 200 | Tag 400 |
| --- | --- | --- | --- | --- |
| Geselle, Bauernmark und Gelehrte | 250 | 11 bis 15 | 24 | 27 bis 35 |
| Meister, Gelehrte | 800 | – | – | 32 bis 34 |
| Windmühlenreihe | 700 | – | 25 bis 29 | 40 bis 65 |
| Hammerwerk | 700 | – | 22 | 33 |
| Spital 1 / Waage 1 | 10.000 / 12.000 | 24 bis 28 / 23 bis 26 | 43 bis 51 / 41 bis 48 | 55 bis 80 / 50 bis 69 |
| Spital 2 / Waage 2 | je 18.000 | – | 45 bis 55 / 42 bis 51 | 50 bis 71 / 61 bis 65 |
| Spital 3 | 22.000 | – | – | 61 bis 65 |

Die vier kleinen Käufe sind nach rund 7 bis 32 Tagen bezahlt, Spital und Waage nach vier Monaten bis knapp anderthalb Jahren. Kein Kauf ändert die Haushalte. Ohne das Geldpaket bringen Spital und Waage höchstens 2 Mark am Tag. Der Geselle des Handwerks und die Meister der übrigen Satzungen bekommen nichts Neues.

### Ganze Entwicklung

30 Läufe mit allen Regeln samt Nahrungskopplung, dieselben wie am 27.12.2026, nur mit dem Geldpaket ab dem 09.01.2027 (Gruppe `GELDPAKET` in `validierung.ts`, [Werte](validierung/gesamtsimulation-geldpaket_2026-12-30.csv), Vergleich: [ohne](validierung/gesamtsimulation_2026-12-27.csv)). Je Zeile Kornland, Hügelland und Küste:

| Spielweise | Einnahmen, die an der vollen Truhe verfallen: ohne → mit | Hansestadt ohne → mit |
| --- | --- | --- |
| regelmäßig, bestehendes Dorf | 3 bis 4 % → höchstens 0,1 % | Tag 490 bis 560 → 450 bis 520 |
| Vielspieler, bestehendes Dorf | 5 bis 6 % → höchstens 0,5 % | 440 bis 540 → 420 bis 500 |
| Gelegenheit, bestehendes Dorf | 36 bis 37 % → 8 bis 11 % | 520 bis 580 → 480 bis 540 |
| regelmäßig, Neugründung Winter und Sommer | 3 bis 10 % → höchstens 0,3 % | 480 bis 560 → 440 bis 530 |
| Gelegenheit, Neugründung Winter und Sommer | 32 bis 37 % → 6 bis 13 % | 510 bis 550 → 480 bis 510 |
| sparsam (stiftet kaum) | 87 bis 88 % → 87 bis 88 % | in 800 Tagen nicht erreicht |
| ab Tag 150 abwesend | 93 bis 94 % → 93 bis 94 % | 550, 610, 620 → 600, 600, 650 |
| nie angemeldet | unverändert | nicht erreicht |

- **Kein Lauf hat einen Tag mit Nahrungsmangel.** Die Nahrung bleibt mit dem schnelleren Wachstum verträglich.
- **Wer abwesend ist,** verliert nichts. Zwei der drei Dörfer, deren Spieler nach Tag 150 nie wiederkommt, werden aber 30 und 50 Tage später Hansestadt. Wahrscheinliche Ursache: Ihr Geld floss vorher eher in die teurere Stiftung als in Bauten; einzeln geprüft ist das nicht.
- **Die Truhe läuft bei sparsamen und abwesenden Spielern weiter über.** Das Paket gibt dem Geld einen Zweck, es erzwingt keine Ausgabe.
- **Grenzen:** Simulierte Spieler geben fest einen Teil ihres Geldes für Stiftungen aus. Ob echte Spieler das tun, zeigt erst das Spiel.

## 5. Designziele

| Ziel | Beitrag | Grenze |
| --- | --- | --- |
| 3 Jede Ausgabe mit Nutzen | vier leere Käufe, Spital, Waage und Stiftung wirken messbar | Bauten können weiter zeitweise einen Hausplatz kosten; eigenes späteres Paket |
| 7 Geldschwemme | bei aktiven Spielweisen verfällt fast nichts mehr, bei Gelegenheitsspielern rund ein Zehntel statt eines Drittels | nur simuliert; sparsame und abwesende Spieler unverändert |
| 8 Sinnvolle Entscheidungen | mehr lohnende Käufe in jedem Rang | – |
| 1, 9 | kein Wert sinkt durch Abwesenheit; nach dem Ende der Stiftungszeit wächst das Dorf wieder normal | – |

## 6. Nicht enthalten

Stephan, 30.12.2026: „Kein Kauf kostet Haushalte“, „Nahrung wirkt auf Krankheit“ (E6 Stufe 2) und Handel zwischen Dörfern sind spätere, eigene Pakete. Der Preis des Meisters (P2-B10) bleibt offen und unverändert.
