# FT5 – Echte Nahrung sichtbar machen

Stand 27.12.2026. Nur Anzeige: keine Regel, kein Wert, keine Migration. Erscheint erst, wenn auf der Karte gekoppelte Tage gebucht sind, öffentlich also frühestens im Lauf des 09.01.2027; bis dahin ändert sich im Spiel nichts.

**Warum:** Ab dem Stichtag entscheidet der Vorrat über den Zuzug. Bisher sah ihn kein Spieler, und kein Kauftext nannte die Wirkung auf die Nahrung (Designziele 2 und 3, offene Punkte 2 und 3 aus Masterplan 3.6).

| Teil | Inhalt |
| --- | --- |
| Karte „Nahrung und Zuzug“ in „Dorf › Lage“ | gebuchter Vorrat und Lagergrenze, Mehl und Käse, wie lange Vorrat und Ernten reichen, und warum heute Familien zuziehen oder nicht. In der Schonfrist die verbleibenden Tage |
| Zeile „Nahrung“ bei elf Käufen | Fischer, Jäger, Käserei, Backhaus, Kornspeicher samt Stufen 2 und 3, Bauernmark-Geselle, Windmühlenreihe, Erntedankhalle (Stufe 3), Leuchtturm |

- **Quelle:** `versorgungsstand` (Migration 0219) für den Vorrat, sonst dieselbe Tagesrechnung wie die Buchung (`lage.ts` ruft `tagMitZuzug`). Mengen in den Texten kommen aus `parameter.ts`.
- **Zugriff:** nur der Besitzer, geprüft auf dem Server. Eine Abfrage beim Öffnen und nach einem Kauf oder neuen Dorftag, kein Takt.
- **Alte Oberfläche** (`?ui=1`): nur die Kaufzeilen, keine Karte.
- **Tests:** Vorhersage gleich der späteren Buchung (`lage.test.ts`), gegen PostgreSQL gleich dem gebuchten Stand und ohne Buchung (`ft4-e1-fortschreibung.pg.test.ts`), acht Sprachen vollständig.

**Bleibt offen (Entscheidung Stephan):** Mehr Lagerplatz hilft laut [FT3-2](ft3-2-kalibrierung.md) 4.4 messbar nur in Missjahren, und Missjahre gibt es im Spiel nicht. Bauernmark-Geselle und Speicher 2/3 bekommen damit eine wahre Angabe, aber im Normaljahr weiter kaum Nutzen für die Nahrung.
