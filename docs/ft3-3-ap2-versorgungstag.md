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

### Nachweis der Eingaben und feste Dorfreihenfolge (Nachtrag 24.12.2026)

**Reihenfolge der Dörfer:** Kreuzen sich Straßen, gehört die Kachel dem Dorf, das zuerst in der Liste steht. Davon hängen Bauplätze,
Bewohner und Felder ab. Gemessen an der echten Karte vom 21.12.2026: Umgedreht wichen 6 von 60 geprüften Dorftagen ab, Steuer und
Versorgung gleichermaßen. Server und Browser lesen immer nach Gründungszeit und Kennung, im Spiel ist also nichts falsch. `tageseingabe`
stellt diese Reihenfolge jetzt selbst her (`inGruendungsfolge`); eine geordnete Liste bleibt unverändert. Fertige Kacheln aus einer
anders geordneten Liste werden abgelehnt. Für geordnete Listen ändert sich kein Ergebnis.

**Abgleich** jeder Eingabe mit einer zweiten Lesart der Spielquelle, alle 89 Dörfer der echten und der künstlichen Karte, je zwei Tage
(356 Dorftage): Bewohner, Gesinde, Arbeitskräfte, Berufe (`townOf`), Bewohner (Steuer), Felder (`structureAt`), Jahreszeit, Hochwasser,
fertige Stufen. Keine Abweichung; keine Feldkachel gehört zwei Dörfern. Das Ergebnis hängt nicht davon ab, was vorher gerechnet wurde.
Dauerhaft geprüft in `versorgungseingabe.test.ts`: drei Siedlungscharaktere, tätige und stille Dörfer, Tag 12 bis über 120. Größere
Orte bis 3.539 Bürger prüft Testebene 3 (`simulation/roster-referenz.test.ts`).

## Gäste und Waisen: verbindliche Regeln (Stephan, 21.12.2026)

**Gäste**

- Es zählen alle Figuren eines Begegnungsbesuchs, solange sie nach `guestNow` am Brunnen stehen.
- Der wartende Besucher zählt schon vor der Antwort des Schulzen; eine freundliche Antwort ist dafür keine Voraussetzung.
- Nach einer freundlichen Antwort bleibt der Besuch vier Stunden (`GUEST_H`) und zählt weiter.
- Eine abweisende Antwort beendet den Besuch.
- Jeder Anwesenheitstag ist ein voller Verbrauchstag, gleich wie lange der Besuch an diesem Tag da war: eine Mahlzeit je Figur.
- Reisende auf den Straßen, Händler am Markttag und andere Darstellungsfiguren zählen nicht.

**Waisen**

- Der Aufnahmetag zählt voll, ebenso der Tag, an dem der Aufenthalt endet, sofern er das Tagesfenster berührt.
- Das gilt für die Pflegefamilie (168 Stunden) und die Lehre (96 Stunden).
- Der Waisenjunge ist nie zugleich Gast und Waise: wartend Gast, ab dem Tag der Aufnahme Waise.
- Gerechnet wird mit den gespeicherten Antwortzeitpunkten, nie mit dem heutigen Zustand.

**Tagesgrenzen:** Das Fenster ist `[Tagesanfang, Tagesende)`. Ein Aufenthalt, der genau am Tagesanfang endet oder genau
am Tagesende beginnt, zählt an diesem Tag nicht; eine Millisekunde hinein zählt er voll.

### Rekonstruktion für jeden vergangenen Tag

Beides folgt allein aus der Gründungszeit und den gespeicherten Antworten des Dorfs (Zeile mit Ereignis, Antwort und
Zeitpunkt). Zu jedem Prüfzeitpunkt zählen nur die Antworten, die es da schon gab.

- **Waisen:** `orphanStays` – Aufenthalt von der Antwort bis zu seinem Ende; ein Tag zählt, wenn `Beginn < Tagesende`
  und `Ende > Tagesanfang`.
- **Gäste:** `guestNow` ist stückweise konstant. Geprüft wird an jeder Antwort, an Beginn und Ende des Antwortfensters
  jeder Hochzeit, an den Grenzen der datierten Nachrichten, an den Altersstufen des Besucherrhythmus, am Ende der
  Ratsbuch-Übergangsfrist und vier Stunden nach jeder Antwort, jeweils auch eine Millisekunde davor. Das ist keine
  Stichprobe: Tests vergleichen an über 100 Tagen mit einer Abfrage in jeder Minute.
- **Ein Besuch** ist durch die Antwort bestimmt, die ihn beendet. Der Wartende und sein Bleiben danach sind ein Besuch
  und zählen an jedem Tag ihrer Anwesenheit einmal, mit allen Figuren (Witwe mit drei Kindern 4, Pilger 3).

## Wirkung der Gäste (Messung, 21.12.2026)

FT3-2 hat ohne Gäste kalibriert. Gemessen wurde an wachsenden Dörfern der Simulation, mit und ohne Gästeverbrauch
nebeneinander (`kalibrierung/gaeste.test.ts`, Daten in `docs/ft3-3/`). Die Gastfolge entsteht aus `pendingEncounter`
und `guestNow`; angenommen ist allein, wann und wie der Schulze antwortet: bei jedem Login des Profils freundlich, bei
jedem Login abweisend, oder nie. Die Versorgung wirkt nicht auf das Wachstum zurück.

Umfang: 14 Szenarien der FT3-2-Kalibrierung × 12 Startmonate × 365 Tage (168 Läufe); 4 Szenarien × 4 Startmonate ×
730 Tage (16 Läufe); stationäre Gegenprobe wie FT3-2 mit 4 Szenarien × 12 Monaten und den Zuständen beim Erreichen von
10, 25, 50, 100 und 200 Bewohnern, je 365 Tage festgehalten (240 Zustände).

### Messwerte

**Gästeaufkommen (365 Tage, Median und Spannweite der 168 Läufe)**

| Verhalten | Tage mit Gast | Gastmahlzeiten im Jahr | Gäste je Tag im Mittel | größte Zahl an einem Tag | Waisentage |
| --- | --- | --- | --- | --- | --- |
| antwortet nie | 365 (58–365) | 521 (174–1.402) | 1,43 (0,48–3,84) | 3 (3–4) | 0 |
| bei jedem Login freundlich | 325 (252–352) | 755 (483–858) | 2,07 (1,32–2,35) | 7 (5–7) | 133 (14–212) |
| bei jedem Login abweisend | 299 (216–332) | 521 (408–575) | 1,43 (1,12–1,58) | 4 (3–4) | 0 |

**Anteil der Gäste am Bedarf nach Dorfgröße (wachsende Dörfer, alle 168 Läufe zusammen)**

| Bewohner | Dorftage in dieser Größe je Lauf | Gäste je Tag | Anteil am Bedarf (nie / freundlich / abweisend) | höchster Anteil in einem Lauf |
| --- | --- | --- | --- | --- |
| ≈ 10 (bis 17) | 1,4 | 0,9 | 6,8 % / 7,2 % / 6,9 % | 20 % |
| ≈ 25 (18–37) | 3,9 | 1,3–1,8 | 5,1 % / 6,7 % / 5,1 % | 17 % |
| ≈ 50 (38–75) | 10,1 | 1,4–2,1 | 2,5 % / 3,5 % / 2,5 % | 7,5 % |
| ≈ 100 (76–150) | 6,9 | 1,5–2,0 | 1,5 % / 1,9 % / 1,4 % | 4,0 % |
| ≈ 200 (151–300) | 30,1 | 1,5–2,1 | 0,6 % / 0,9 % / 0,6 % | 1,7 % |
| über 300 | 312,6 | 1,4–2,0 | 0,12 % / 0,17 % / 0,12 % | 0,3 % |

Ein Dorf der Simulation hat am ersten Tag 6 bis 22 Bewohner und nach 30 Tagen 172 bis 276. Über das ganze Jahr machen
die Gäste 0,04 bis 0,36 % des Bedarfs aus.

**Mangel mit und ohne Gäste (365 Tage, Mittel der 14 Szenarien je Startmonat; „freundlich“)**

| Startmonat | Mangeltage ohne | Mangeltage mit | ungedeckter Bedarf ohne | mit | erster Mangel (Tag, Median) ohne / mit | letzter Mangel (Tag, Median) |
| --- | --- | --- | --- | --- | --- | --- |
| Januar | 125,1 | 125,6 | 7,3 % | 7,4 % | 25 / 24,5 | 148 |
| Februar | 97,9 | 98,6 | 3,9 % | 3,9 % | 20,5 / 19,5 | 117 |
| März | 63,9 | 64,4 | 2,0 % | 2,0 % | 26 / 26 | 89 |
| April | 37,4 | 37,9 | 0,8 % | 0,8 % | 22,5 / 22 | 57 |
| Mai | 15,4 | 15,6 | 0,3 % | 0,3 % | 14,5 / 14 | 27 |
| Juni | 35,9 | 35,8 | 6,7 % | 6,6 % | 326 / 326 | 363 |
| Juli | 69,4 | 69,0 | 11,5 % | 11,4 % | 262 / 263 | 333 |
| August | 98,1 | 98,0 | 15,0 % | 14,9 % | 201 / 201 | 302 |
| September | 117,6 | 117,3 | 17,4 % | 17,4 % | 153 / 153 | 271 |
| Oktober | 131,9 | 131,5 | 17,5 % | 17,5 % | 111 / 111 | 241 |
| November | 150,1 | 149,9 | 15,9 % | 15,9 % | 61 / 61,5 | 210 |
| Dezember | 153,7 | 154,2 | 12,1 % | 12,2 % | 28 / 27,5 | 180 |

- Je Lauf ändern die Gäste die Zahl der Mangeltage um −1 bis +2 (Median 0); 37 von 168 Läufen haben mit Gästen mehr
  Mangeltage. Der ungedeckte Bedarf steigt im Median um 39 Mahlzeiten im Jahr (höchstens 464). Kein Lauf gerät erst
  durch Gäste in Mangel; in 39 Läufen beginnt der erste Mangel einen Tag früher.
- Zusätzlicher Bedarf durch Gäste und Waisen („freundlich“): im Median 900 Mahlzeiten im Jahr, davon werden 94 %
  gedeckt. Zusätzlicher Verbrauch im Median: 72 Garben Getreide als Brei und 753 Brote; Fisch, Wild und Käse unverändert;
  nichts verdirbt zusätzlich.
- Getreidebestand mit Gästen gegenüber ohne (Median der Differenz): Tag 30 +4, Tag 90 +22, Tag 180 +43, Tag 365 +135
  Garben, bei einem Bestand von 1.186, 5.743, 20.100 und 75.676 Garben ohne Gäste. Der kleinste Bestand nach Tag 180
  ändert sich im Median nicht.
- **730 Tage (16 Läufe):** Der Mangel liegt fast ganz im ersten Jahr (im Mittel 91,6 Mangeltage ohne, 91,4 mit Gästen);
  im zweiten Jahr haben 3 von 16 Läufen Mangel (4 bis 17 Tage, Gründung im April), mit und ohne Gäste gleich. Nach der
  ersten vollen Ernte endet der Mangel (Januar-Gründung: letzter Mangeltag 148, Anfang Juni).
- **Stationäre Gegenprobe** (Zustand festgehalten, 48 Zustände je Größe):

| Bewohner | Anteil der Gäste am Bedarf (Median, freundlich) | Zustände ohne Mangel (ohne Gäste) | zusätzliche Mangeltage durch Gäste (Median / Höchstwert) | Zustände, die erst durch Gäste Mangel haben |
| --- | --- | --- | --- | --- |
| 13–22 | 11,1 % | 15 von 48 | 22 / 81 | 3 |
| 26–30 | 6,9 % | 47 von 48 | 0 / 16 | 2 |
| 50–52 | 3,9 % | 46 von 48 | 0 / 0 | 0 |
| 100–121 | 1,8 % | 45 von 48 | 0 / 7 | 2 |
| 200–219 | 1,0 % | 44 von 48 | 0 / 6 | 1 |

### Schlussfolgerungen

1. Die Gäste sind für die Versorgung nur bei den allerkleinsten Dörfern spürbar (unter etwa 25 Bewohnern 5 bis 20 %
   des Bedarfs). Ein wachsendes Dorf ist im Mittel nur 5 Tage so klein; über das Jahr sind es 0,04 bis 0,36 %.
2. Auf Mangeltage und ungedeckten Bedarf wachsender Dörfer wirken die Gäste praktisch nicht (höchstens +2 Tage).
3. **Unabhängig von den Gästen** hat jeder der 168 Läufe im ersten Jahr Mangel: je nach Gründungsmonat im Mittel 15 bis
   154 Tage und 0,3 bis 17,5 % des Jahresbedarfs. Zwei Ursachen sind an den Daten ablesbar: Der Anfangsbestand ist für
   die 6 bis 22 Esser des ersten Tages bemessen, das Dorf hat nach 30 Tagen 172 bis 276 (Gründung im Winter: erster
   Mangel um Tag 25); und ein im Sommer oder Herbst gegründetes Dorf wächst über den Winter weiter, während sein
   Vorrat aus der Ernte der viel kleineren Bevölkerung stammt (erster Mangel zwischen Tag 61 und 326). Das ist die
   von FT3-2 offen gelassene Kopplung von Versorgung und Wachstum; FT3-2 hatte nur feste Größen gerechnet.
4. In FT3-3 hat der Mangel keine Wirkung (Entscheidung 21.12.2026: Mess- und Buchungswert ohne Spieleffekt). Für FT4 ist
   Befund 3 die maßgebliche Größe, nicht die Gäste.

### Anfangsbestand E9 und Gäste

Der Code bemisst den Anfangsbestand an Bewohnern und aufgenommenen Waisen des ersten Versorgungstags, ohne Gäste. Das
entspricht der Begriffsbildung des Rechenkerns (C11: Gäste sind keine Esser, ihr Verbrauch zählt zum Bedarf) und dem
Wortlaut „Breibedarf der Esser“; ob Stephan mit „Esser“ auch die Gäste des ersten Tages meinte, ist seine Entscheidung.

- **Messwert:** In 55 von 168 Läufen steht am ersten Tag ein Gast im Dorf und die Monatstabelle ist nicht null. Mit Gästen
  wäre der Anfangsbestand dort im Median 70 Garben höher (höchstens 896 = 4 Gäste × 2 Garben × 112 Tage); die Zahl der
  Mangeltage sänke um 0 bis 4 (Median 1), der ungedeckte Bedarf um 11 bis 896 Mahlzeiten.
- **Schlussfolgerung:** Die Gäste ändern am Anfangsbestand wenig, und sie wären eine zufällige Größe (wer am ersten Tag
  am Brunnen steht). Den Mangel des ersten Jahres behebt keine der beiden Varianten.
- **Empfehlung:** Gäste nicht einrechnen; die Formel bleibt. Die damals offene Frage, ob E9 für neu gegründete Dörfer an
  den Essern des ersten Tages hängen soll, ist untersucht (`docs/ft3-3-e9-neugruendungen.md`) und am 21.12.2026
  entschieden: ja, E9 bleibt (siehe „Anfangsbestand (E9)“).

## Anfangsbestand (E9)

Nur Getreide: `Verbrauchstage des Monats × Breibedarf der Esser eines Tages`, Breibedarf = Esser × 1 Mahlzeit ÷ 0,5
Mahlzeiten je Garbe = 2 Garben je Esser (200 Hundertstel). Kein weiterer Aufschlag. Verbrauchstage Januar bis Dezember:
88, 61, 35, 23, 11, 0, 0, 0, 0, 17, 66, 112. Monat = Kalendermonat in UTC (wie `season.ts`): der des Stichtags für ein
Dorf, das am Stichtag bestand, sonst der Gründungsmonat. Esser = Bewohner und aufgenommene Waisen des ersten
Versorgungstags, ohne Gäste. Erster Tag = der erste Dorftag, der nach dem Stichtag endet.

Beispiele: 228 Esser im Dezember → 112 × 228 × 2 = 51.072 Garben. 1.000 Esser im März → 35 × 1.000 × 2 = 70.000 Garben.
Juni bis September → 0.

**Entscheidung Stephan, 21.12.2026 (verbindlich):** E9 bleibt unverändert (Bemessung A), für Neugründungen und für
Bestandsdörfer. Kein geschützter Startvorrat außerhalb der Getreidegrenze; der Vorschlag „B mit geschütztem Vorrat“ ist
verworfen. Mangeltage in FT3-3 sind Mess- und Buchungswerte ohne Spieleffekt und dürfen nicht als wirksame
Hungermechanik dargestellt werden. Den Mangel durch versorgungsunabhängiges Wachstum löst FT4 (E1;
`docs/ft4-e1-vorgaben.md`). Vor der Aktivierung werden die Bestandsdörfer an der realen Bestandsverteilung geprüft,
maßgeblich für die zulässigen Aktivierungstage (`docs/ft3-3-e9-bestandspruefung.md`); Neugründungen haben einen eigenen Nachweis über alle zwölf Monate. Grundlage: `docs/ft3-3-e9-neugruendungen.md`.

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
