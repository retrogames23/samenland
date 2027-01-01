# Geldpaket: Stiftung, Spital und Waage, vier leere Käufe, größere Truhe

Stand 30.12.2026. **Entscheidungen von Stephan, 30.12.2026.** Umgesetzt mit einem gemeinsamen Zeitpunkt. Mit PR #286 gemergt (Freigabe Stephan, 30.12.2026). Migrationen 0234 und 0235 am 30.12.2026 eingespielt und nachgeprüft ([Protokoll](lovable-datenbankmigrationen.md)). Zeitpunkt 09.01.2027 freigegeben (Stephan, 30.12.2026). Code veröffentlicht am 30.12.2026 (`36608538`, Angabe Lovable, Freigabe Stephan). Wirkt erst ab dem Zeitpunkt. Keine Abnahme.

## 1. Regeln

| Teil | Bisher | Ab dem Zeitpunkt |
| --- | --- | --- |
| Stiftung ([Bericht](stiftung-wachstum.md), P2-B11 bis B14) | 4 Tagessteuern; Bau muss stehen; −15 % Krankheit oder Kontorpreis | 7 Tagessteuern; Bau muss bezahlt sein; dazu 10 % schnelleres Wachstum je gestiftetem Bau |
| Spital und Waage ([Bericht](gemeindebau-wohlstand.md)) | fast keine Wirkung auf die Steuer | +2 Wohlstand je fertiger Baustufe |
| Geselle in Bauernmark und Gelehrtenstadt (250), Meister in der Gelehrtenstadt (800), Windmühlenreihe und Hammerwerk (je 700) | keine Rechenwirkung | je +1 Wohlstand |
| Gemeindetruhe | fasst je Ausbaustufe 1.200, 4.000, 10.000 und 25.000 Mark | das Dreifache: 3.600, 12.000, 30.000 und 75.000 Mark, auch bei schon gekauften Truhen; Ausbaupreise unverändert |

Beide Wohlstandsregeln gelten zusätzlich zu den Bürgerwerken und ihrer Obergrenze und auch für frühere Käufe. Der Wohlstand endet wie bisher bei 100. Kein Preis ändert sich außer dem der neu geöffneten Stiftungsstufen.

**Warum die größere Truhe:** Vorgabe von Stephan, 30.12.2026: Bei Gelegenheitsspielern soll nichts verfallen; bei sparsamen und abwesenden Spielern ist es egal. Wer alle vier Tage spielt, bekommt in der Kleinstadt zuletzt mehr als 10.000 Mark zwischen zwei Besuchen. Selbst wer jedes Mal alles investiert, verlor mit der alten Truhe rund 2 %. **Faktor 3 ist beschlossen (Stephan, 30.12.2026)**, ab dem gemeinsamen Zeitpunkt des Geldpakets. Mit 1,5, 2 und 2,5 verfiel nach dem Zeitpunkt noch in mindestens einem Lauf Geld.

**Bewusst hingenommen (Stephan):** Ein im Herbst gegründetes Dorf hat im ersten Winter fast nichts vom Wachstum der Stiftung, an einzelnen Tagen wohnen ein bis zwei Haushalte weniger dort als ohne. Das steht in acht Sprachen an der Stiftung und in der Anleitung.

## 2. Ein Zeitpunkt

`GELDPAKET_SINCE` in `src/game/geldpaket.ts`: **09.01.2027, 00:00 UTC, alle Karten.** Freigegeben von Stephan am 30.12.2026. In der Datenbank tritt er seit dem Migrationslauf von selbst ein. Davor ändert sich nichts, gebuchte Tage nie.

- **Datenbank:** Preis und Zugang der Stiftung (`0234_stiftung_wachstum.sql`) und die Größe der Truhe (`0235_truhe_groesser.sql`, eine Stelle in `village_balance_walk`). Beide nennen denselben Zeitpunkt; Tests vergleichen Datenbank und Code. Einnahmen vor dem Zeitpunkt behalten ihre alte Grenze, frühere Kassenstände ändern sich also nicht. Alles Übrige rechnet der Server in TypeScript.
- **Alte Tabs** lädt Tor 6 in `client-protocol.ts` neu. Tor 7 haben die Dorffragen, Tor 8 der Meister ([P2-B10](meister.md)), FT2-5 bekommt Tor 9.
- **Spieler** mit einem Dorf von vor dem Zeitpunkt sehen einmal einen Hinweis; Anleitung und Kauftexte wechseln von selbst.
- **Anderer Termin:** Datum in `geldpaket.ts`, in der Migration, in beiden Migrationen, in `docs/sql/0234/`, `docs/sql/0235/` und in den Tests zugleich ändern, vor dem Lauf.

## 3. Reihenfolge, jeder Schritt mit eigener Freigabe

1. Merge, volle CI auf `main`: freigegeben am 30.12.2026. **Erledigt** (`d8f99598`).
2. **Erledigt am 30.12.2026.** Migrationslauf: genau 0234, 0235 und eine Begleitmigration `SELECT 1;`. Vorher `docs/sql/0234/zustand.sql` und `docs/sql/0235/zustand.sql` = `davor`, nachher `danach`, Spalte `katalog` gleich; `economy_integrity_check()` 26 × 0.
3. **Erledigt am 30.12.2026** (`36608538`). Veröffentlichung, **nach** der Migration und vor dem Zeitpunkt.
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

30 Läufe mit allen Regeln samt Nahrungskopplung, dieselben wie am 27.12.2026, nur mit dem Geldpaket samt dreifacher Truhe ab dem 09.01.2027 (Gruppe `GELDPAKET` in `validierung.ts`, [Werte](validierung/gesamtsimulation-geldpaket_2026-12-30.csv), Vergleich: [ohne](validierung/gesamtsimulation_2026-12-27.csv)). Je Zeile Kornland, Hügelland und Küste:

| Spielweise | Verfall heute → Paket mit alter Truhe → Paket mit dreifacher Truhe | Hansestadt heute → Paket mit dreifacher Truhe |
| --- | --- | --- |
| regelmäßig, bestehendes Dorf | 3 bis 4 % → bis 0,1 % → bis 0,1 % | Tag 490 bis 560 → 450 bis 520 |
| Vielspieler, bestehendes Dorf | 5 bis 6 % → bis 0,5 % → bis 0,5 % | 440 bis 540 → 420 bis 500 |
| Gelegenheit, bestehendes Dorf | 36 bis 37 % → 8 bis 11 % → bis 0,1 % | 520 bis 580 → 480 bis 530 |
| regelmäßig, Neugründung Winter und Sommer | 3 bis 10 % → bis 0,3 % → 0 | 480 bis 560 → 440 bis 530 |
| Gelegenheit, Neugründung Winter und Sommer | 32 bis 37 % → 6 bis 13 % → 0 | 510 bis 550 → 470 bis 500 |
| sparsam (stiftet kaum) | 87 bis 88 % → 87 bis 88 % → 49 bis 52 % | in 800 Tagen nicht erreicht |
| ab Tag 150 abwesend | 93 bis 94 % → 93 bis 94 % → 92 bis 93 % | 550, 610, 620 → 600, 600, 650 |
| nie angemeldet | 96 bis 97 % → 96 bis 97 % → 92 bis 94 % | nicht erreicht |

**Verfall vor und ab dem Zeitpunkt**, in Mark, taggenau protokolliert. Bestehende Dörfer beginnen im Modell am 20.11.2026, der 09.01.2027 ist ihr Tag 50. Neugründungen beginnen am 10.01. und 10.07.2027 und liegen ganz dahinter.

| Bestehendes Dorf | Kornland vor / ab | Hügelland vor / ab | Küste vor / ab |
| --- | --- | --- | --- |
| Gelegenheit | 1.089 / 0 | 851 / 0 | 303 / 0 |
| regelmäßig | 959 / 0 | 0 / 0 | 0 / 0 |
| Vielspieler | 5.690 / 0 | 4.897 / 0 | 1.625 / 0 |
| sparsam | 2.267 / 819.148 | 2.749 / 768.297 | 4.523 / 888.830 |
| ab Tag 150 abwesend | 959 / 1.374.322 | 0 / 1.371.368 | 0 / 1.694.936 |
| nie angemeldet | 2.849 / 57.047 | 2.386 / 58.463 | 3.046 / 68.110 |

Alle zwölf Neugründungen (Gelegenheit und regelmäßig) verlieren nichts.

- **Kein Lauf hat einen Tag mit Nahrungsmangel.** Die Nahrung bleibt mit dem schnelleren Wachstum verträglich.
- **Wer abwesend ist,** verliert nichts. Zwei der drei Dörfer, deren Spieler nach Tag 150 nie wiederkommt, werden aber 30 und 50 Tage später Hansestadt. Wahrscheinliche Ursache: Ihr Geld floss vorher eher in die teurere Stiftung als in Bauten; einzeln geprüft ist das nicht.
- **Wirkung der Truhe allein** (Paket mit alter gegen Paket mit dreifacher Truhe): kein Mangeltag, kein Rang verloren. Die Haushalte liegen an den verglichenen Tagen meist gleich oder höher (bis +34); an Tag 180 liegen zwei bestehende Dörfer der Gelegenheitsspieler um 8 (Kornland) und 10 (Hügelland) niedriger, an Tag 270 wieder höher; bei zwei Sommergründungen im Kornland sind es zeitweise 1 bis 7 weniger. Die bekannte Lücke „ein Bau kostet zeitweise einen Haushalt“ tritt in 9 statt 14 Läufen auf, keine neue Stelle. Gelegenheitsspieler werden in sieben von neun Läufen 10 Tage früher Hansestadt, in einem gleich und in einem (Neugründung Sommer, Kornland) 10 Tage später. Die Ursache dieses einen Falls ist nicht einzeln geprüft. Regelmäßige und Vielspieler erreichen jeden Rang am selben Tag.
- **Warum dreifach und nicht zweieinhalbfach:** Ein Zwischenstand dieses PRs rechnete mit 2,5. Von den 30 Läufen fallen 20 mit beiden Faktoren genau gleich aus. Bei den übrigen 10 verlieren mit 2,5 alle mehr: die Sommergründung Küste mit Gelegenheitsspieler 2.814 Mark statt 0, sparsame Dörfer je 130.382 bis 134.336 Mark mehr, abwesende 2.000 bis 5.000 und nie angemeldete 600 Mark mehr.
- **Nachweis für die Migration selbst:** Diese 10 Läufe und eine Gegenprobe wurden mit beiden Faktoren neu gerechnet. Alle ihre Buchungen liefen zusätzlich durch die Datenbankfunktion `village_balance_walk` mit eingespielter Migration 0235. Verfall und Kassenstand an allen geprüften Tagen (27 bis 39 je Lauf) sind auf die Mark gleich.
- **Sparsame Spieler** können mehr ansparen und geben rund viermal so viel aus; sie werden 30 Tage früher Handelsstadt.
- **Nutzen der Truhenausbauten:** Bei Gelegenheitsspielern wird jede Ausbaustufe gebraucht. Regelmäßige und Vielspieler kommen ab der Eisenbeschlagenen Truhe (12.000 Mark) mit höchstens 6.765 Mark am Tagesende aus. Die Schatzkammer (800 Mark) brauchen sie dann nicht mehr, mit der alten Grenze von 4.000 Mark brauchten sie einige; die Stadtkasse (2.000 Mark) war für sie mit dem Paket schon vorher entbehrlich. Beide Käufe wirken weiter, sind aber freiwilliger Vorrat.
- **Bei sparsamen und abwesenden Spielern läuft die Truhe weiter über.** Laut Stephan (30.12.2026) ist das unerheblich.
- **Grenzen:** Simulierte Spieler geben fest einen Teil ihres Geldes für Stiftungen aus. Ob echte Spieler das tun, zeigt erst das Spiel.

## 5. Designziele

| Ziel | Beitrag | Grenze |
| --- | --- | --- |
| 3 Jede Ausgabe mit Nutzen | vier leere Käufe, Spital, Waage und Stiftung wirken messbar | Bauten können weiter zeitweise einen Hausplatz kosten; eigenes späteres Paket |
| 7 Geldschwemme | bei regelmäßigen, Viel- und Gelegenheitsspielern verfällt ab dem Zeitpunkt im Modell nichts mehr | nur simuliert; bei sparsamen rund die Hälfte, bei abwesenden über neun Zehntel; die Truhe verhindert Verfall, der Zweck des Geldes kommt aus den anderen Regeln |
| 8 Sinnvolle Entscheidungen | mehr lohnende Käufe in jedem Rang | – |
| 1, 9 | kein Wert sinkt durch Abwesenheit; nach dem Ende der Stiftungszeit wächst das Dorf wieder normal | – |

## 6. Nicht enthalten

Stephan, 30.12.2026: „Kein Kauf kostet Haushalte“, „Nahrung wirkt auf Krankheit“ (E6 Stufe 2) und Handel zwischen Dörfern sind spätere, eigene Pakete. Der Preis des Meisters (P2-B10) ist inzwischen eigens entschieden: [meister.md](meister.md).
