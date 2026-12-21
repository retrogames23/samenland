# FT3-3 AP2 – Versorgungstag und Tageskette

Stand 21.12.2026. Auftrag Stephan „AP2 – Reine Versorgungstagesfunktion für FT3-3“. Basis `main` `0344217`.
**Reine Berechnungsschicht, nicht verdrahtet:** keine Datenbank, keine Tabelle, keine Buchung, kein Server, kein
Schalter, keine Anzeige. Der Rechenkern (`dorftag`) und die FT3-2-Parameter sind unverändert.

## Funktionen (`src/game/versorgung/versorgungstag.ts`)

| Funktion | Inhalt |
| --- | --- |
| `tagesanfang` / `tagesende` / `tagesmitte(dorf, tag)` | Fenster des Dorftags d: `created_at + (d − 1) × 24 h` bis `created_at + d × 24 h`, Mitte 12 Stunden vor dem Ende. |
| `vollendeteTage(dorf, zeitpunkt)` | Zahl der vollendeten Dorftage (wie `days` im Kassenabgleich). |
| `tageseingabe({ dorf, welt, tag, bestand, kacheln? })` | Baut die Eingabe des Rechenkerns. |
| `versorgungstag(…)` | Eingabe, `dorftag(eingabe, parameterSatz())`, Erhaltungsprüfung, Beleg. |
| `versorgungskette({ dorf, weltAm, vonTag, bisTag, bestand })` | Mehrere Tage der Reihe nach; Endbestand = Anfangsbestand des Folgetags. |
| `waisenAm`, `gaesteAm` | Waisen und Begegnungsgäste eines Tagesfensters. |
| `anfangsbestand(esser, monat)`, `anfangsbestandFuer({ dorf, welt, stichtag })`, `ersterTag` | E9. |

`people.ts` erhält dazu `guestCast(ereignis)`: die Zahl der Figuren eines Besuchs (bisher nur intern für die Zeichnung).

## Eingaben und ihre Zeitpunkte

| Eingabe | Quelle | Zeitpunkt |
| --- | --- | --- |
| Bewohner mit Gesinde, Arbeitskräfte (16–65), besetzte Fischer, Jäger, Müller, Bäcker, Käser | `rosterOf`, `labourOf` (AP1) | Tagesende |
| Abwesende Wanderer-Familien | fehlen im Roster (`occupiedHomes`) | Tagesende |
| Schulze | nicht im Roster | – |
| Feldkacheln (Acker, Garten, Weide) | `townTiles` (über das Roster; vom Aufrufer übergebbar) | Tagesende |
| Hochwasser | `felderAn` → `floods`, Anteil des Fensters unter Flut oder Erholung | ganzes Tagesfenster |
| Gebäude und fertige Stufen | `gebaeudeAn` | Tagesende |
| Jahreszeit | `saisonAn` (`seasonAt`) | Tagesmitte |
| Waisen | `orphan.ts` `orphanStays`: jeder Aufenthalt, der das Fenster berührt | ganzes Tagesfenster |
| Gäste | `encounters.ts` `guestNow` an allen Zeitpunkten, an denen es sich ändern kann | ganzes Tagesfenster |
| Parameter | `parameterSatz()` | – |

W2: Wer zum Tagesende im Dorf wohnt, zählt für den ganzen Tag. Dieselbe Tagesnummer wie `tax_receipts.day`; die Steuer
bemisst den Tag d zum selben Zeitpunkt (`created+d*DAY`).

## Waisen und Gäste: für jeden vergangenen Tag rekonstruierbar

Beides folgt allein aus der Gründungszeit und den gespeicherten Antworten des Dorfs (Zeile mit Ereignis, Antwort und
Zeitpunkt). Zu jedem Prüfzeitpunkt zählen nur die Antworten, die es da schon gab.

- **Waisen:** Aufenthalt von der Antwort (`adopt` 168 Stunden, `apprentice` 96 Stunden) bis zu seinem Ende. Ein Tag zählt,
  wenn der Aufenthalt sein Fenster berührt: der Aufnahmetag voll, ebenso der Tag, an dem der Aufenthalt endet.
- **Gäste:** `guestNow` – die Regel, nach der Besucher am Brunnen stehen: der wartende Besucher einer offenen Begegnung
  und vier Stunden nach einer freundlichen Antwort. Die Funktion ist stückweise konstant; geprüft wird an jeder Antwort,
  an Beginn und Ende des Antwortfensters jeder Hochzeit, an den Grenzen der datierten Nachrichten, an den Altersstufen
  des Besucherrhythmus und vier Stunden nach jeder Antwort, jeweils auch eine Millisekunde davor. Das ist keine
  Stichprobe: Tests vergleichen an über 100 Tagen mit einer Abfrage in jeder Minute.
- **Ein Besuch** ist durch die Antwort bestimmt, die ihn beendet. Der Wartende und sein Bleiben danach sind ein Besuch
  und zählen an jedem Tag ihrer Anwesenheit einmal, mit allen Figuren (Witwe mit drei Kindern 4, Pilger 3).
- **Der Waisenjunge** ist wartend Gast, ab dem Tag der Aufnahme Waise, nie beides.

**Folge der Regel, zu beachten:** Im heutigen Spiel steht fast immer ein Besucher am Brunnen. Zweieinhalb bis sechs
Stunden nach jeder Antwort kommt der nächste und wartet, bis der Schulze antwortet – auch wochenlang. Jeder dieser Tage
zählt als Anwesenheitstag (1 bis 4 Mahlzeiten). FT3-2 hat ohne Gäste kalibriert.

## Anfangsbestand (E9)

Nur Getreide: `Verbrauchstage des Monats × Breibedarf der Esser eines Tages`, Breibedarf = Esser × 1 Mahlzeit ÷ 0,5
Mahlzeiten je Garbe = 2 Garben je Esser (200 Hundertstel). Kein weiterer Aufschlag. Verbrauchstage Januar bis Dezember:
88, 61, 35, 23, 11, 0, 0, 0, 0, 17, 66, 112. Monat = Kalendermonat in UTC (wie `season.ts`): der des Stichtags für ein
Dorf, das am Stichtag bestand, sonst der Gründungsmonat. Esser = Bewohner und aufgenommene Waisen des ersten
Versorgungstags, ohne Gäste. Erster Tag = der erste Dorftag, der nach dem Stichtag endet.

Beispiele: 228 Esser im Dezember → 112 × 228 × 2 = 51.072 Garben. 1.000 Esser im März → 35 × 1.000 × 2 = 70.000 Garben.
Juni bis September → 0.

## Kosten (lokal, ein gebautes Dorf, Steuer und Versorgungstag im selben Weltstand)

| Dorftag | Bewohner | Steuer | Versorgungstag danach |
| --- | --- | --- | --- |
| 30 | 170 | 11,5 ms | 6,1 ms (2,7–7,3) |
| 200 | 603 | 25,5 ms | 5,0 ms (3,6–13,0) |
| 400 | 897 | 27,7 ms | 4,9 ms (3,9–9,8) |
| 800 | 1.009 | 27,4 ms | 4,7 ms (4,2–5,6) |

## Grenzen

- Abwesenheit kennt nur die Wanderer-Regel; mehr kommt mit dem Einwohnerbuch.
- Die Kette verlangt vom Aufrufer die Welt je Tagesende (`weltAm`); im Server ist das `economyWorldAt`. Ob eine Antwort
  nachträglich mit einem Zeitpunkt vor einem schon gebuchten Tagesende gespeichert werden kann, ist Sache der Buchung (AP3/AP4).
- `molkerei` in `gebaeudeAn` gilt ab dem Kauf (FT3-1); Käser gibt es erst, wenn die Molkerei steht und besetzt ist.
