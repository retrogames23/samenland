# Geldpaket: Stiftung, Spital und Waage, vier leere Käufe

Stand 30.12.2026. **Entscheidungen von Stephan, 30.12.2026.** Umgesetzt mit einem gemeinsamen Zeitpunkt. Nicht gemergt, Migration nicht eingespielt, nicht veröffentlicht, nicht aktiv. Keine Abnahme.

## 1. Regeln

| Teil | Bisher | Ab dem Zeitpunkt |
| --- | --- | --- |
| Stiftung ([Bericht](stiftung-wachstum.md), P2-B11 bis B14) | 4 Tagessteuern; Bau muss stehen; −15 % Krankheit oder Kontorpreis | 7 Tagessteuern; Bau muss bezahlt sein; dazu 10 % schnelleres Wachstum je gestiftetem Bau |
| Spital und Waage ([Bericht](gemeindebau-wohlstand.md)) | fast keine Wirkung auf die Steuer | +2 Wohlstand je fertiger Baustufe |
| Geselle in Bauernmark und Gelehrtenstadt (250), Meister in der Gelehrtenstadt (800), Windmühlenreihe und Hammerwerk (je 700) | keine Rechenwirkung | je +1 Wohlstand |

Beide Wohlstandsregeln gelten zusätzlich zu den Bürgerwerken und ihrer Obergrenze und auch für frühere Käufe. Der Wohlstand endet wie bisher bei 100. Kein Preis ändert sich außer dem der neu geöffneten Stiftungsstufen.

**Bewusst hingenommen (Stephan):** Ein im Herbst gegründetes Dorf hat im ersten Winter fast nichts vom Wachstum der Stiftung, an einzelnen Tagen wohnen ein bis zwei Haushalte weniger dort als ohne. Das steht in acht Sprachen an der Stiftung und in der Anleitung.

## 2. Ein Zeitpunkt

`GELDPAKET_SINCE` in `src/game/geldpaket.ts`: **09.01.2027, 00:00 UTC, alle Karten.** Das ist mein Vorschlag, gleich mit der Nahrungskopplung; Stephan hat ihn noch nicht bestätigt. Davor ändert sich nichts, gebuchte Tage nie.

- **Datenbank:** nur Preis und Zugang der Stiftung. Migration `0234_stiftung_wachstum.sql` setzt denselben Zeitpunkt; ein Test vergleicht beide. Alles Übrige rechnet der Server in TypeScript.
- **Alte Tabs** lädt Tor 6 in `client-protocol.ts` neu. FT2-5 rückt dadurch auf Tor 7.
- **Spieler** mit einem Dorf von vor dem Zeitpunkt sehen einmal einen Hinweis; Anleitung und Kauftexte wechseln von selbst.
- **Anderer Termin:** Datum in `geldpaket.ts`, in der Migration, in `docs/sql/0234/` und in den Tests zugleich ändern, vor dem Lauf.

## 3. Reihenfolge, jeder Schritt mit eigener Freigabe

1. Merge, volle CI auf `main`. **Ab hier läuft 0234 bei jedem Lovable-Lauf mit.**
2. Migrationslauf: genau 0234 und eine Begleitmigration `SELECT 1;`. Vorher `docs/sql/0234/zustand.sql` = `davor`, nachher `danach`, Spalte `katalog` gleich; `economy_integrity_check()` 26 × 0.
3. Veröffentlichung, **nach** der Migration und vor dem Zeitpunkt.
4. Der Zeitpunkt tritt von selbst ein.

**Späteste Zeit für Schritt 2:** 08.01.2027, 18:00 UTC, sonst bricht die Migration ohne Änderung ab. **Praktisch muss sie vor dem 06.01. laufen:** Die zurückgestellte Versorgung (0227, 0228) lässt sich nur einreihen, wenn auf `main` nichts aussteht. Danach bekommt sie die Nummern 0236 und 0237.

**Code ohne Migration:** Das Wachstum käme, der Preis bliebe bei 4 Tagessteuern. Deshalb nie ohne Schritt 2 über den Zeitpunkt laufen lassen.

**Rücknahme** nur vor dem Zeitpunkt: `docs/sql/0234/ruecknahme.sql` als eigene Migration und `GELDPAKET_SINCE = null`.

## 4. Messung

MESSUNG

## 5. Designziele

| Ziel | Beitrag | Grenze |
| --- | --- | --- |
| 3 Jede Ausgabe mit Nutzen | vier leere Käufe, Spital, Waage und Stiftung wirken messbar | Bauten können weiter zeitweise einen Hausplatz kosten; eigenes späteres Paket |
| 7 Geldschwemme | siehe Messung | Wohlstand erhöht auch die Einnahmen |
| 8 Sinnvolle Entscheidungen | mehr lohnende Käufe in jedem Rang | – |
| 1, 9 | kein Wert sinkt durch Abwesenheit; nach dem Ende der Stiftungszeit wächst das Dorf wieder normal | – |

## 6. Nicht enthalten

Stephan, 30.12.2026: „Kein Kauf kostet Haushalte“, „Nahrung wirkt auf Krankheit“ (E6 Stufe 2) und Handel zwischen Dörfern sind spätere, eigene Pakete. Der Preis des Meisters (P2-B10) bleibt offen und unverändert.
