# FT3-2 – Kalibrierung des Versorgungsmodells

Stand 21.12.2026, Fassung 3 (Beschlussfassung). Basis `main` 1a22d31 (PR #198, FT3-1a/b), Arbeitsbranch
`analyse/ft3-2-kalibrierung`, lokal.
**Status: beschlossen.** Stephan hat am 21.12.2026 die Empfehlungen der Fassung 2 bestätigt: Z1 (Parameterregister),
Z2, M1, M2, K1, K2, K3 und die Kernkorrekturen B1–B4. Im Code stehen alle Werte mit Status B und ihrem Nachweis in
`src/game/versorgung/parameter.ts`. Der Rechenkern bleibt nicht verdrahtet: keine Datenbank, keine Migration, keine
Veröffentlichung. FT3-3, FT4 und FT5 sind nicht vorweggenommen.

## 0 Ergebnis in Kürze

- **Beschlossener Parametersatz** (4.7; Code: `parameterSatz()` aus `parameter.ts`, jeder Wert Status B mit
  Nachweis `gemessen`, `empfohlen` oder `vorlaeufig`). Kern: 6 Garben je Bauer und Tag auf Acker, Garten und Weide
  gleich, 1 Arbeitskraft je Feldkachel, Winterreserve 20 %, Getreidegrenze 160 Tage Breibedarf der Esser, Mühle 500 /
  Bäcker 300 / Käser 100 je Kraft und Tag, Mehlvorrat 1 Tag Backbedarf, Käsevorrat 120 Tage Bedarf, Hochwasser
  Ausfall 1 und 14 Tage Erholung, Leuchtturm-1-Winterfang 1,0, Getreidelagerboni 10.000 / 7.500 / 7.500 / 5.000 Garben.
- **Vorläufige Annahmen** (Z1, nicht empirisch belegt): Fisch- und Wild-Ertrag und ihre Saisonverläufe,
  Käser-Kapazität, Leuchtturm-1-Winterfang.
- **Gemessen (stationär):** Mit diesem Satz sind alle 84 Dorfzustände (175 bis 3.539 Bürger, 14 Spielverläufe × 6
  Größen) im Normaljahr versorgt; eine Missernte von −20 % bleibt ohne Mangel, im eingeschwungenen Zustand auch
  −35 %. Bei −50 % fehlen in 2 kleinen Dörfern höchstens 2,3 % der Mahlzeiten für höchstens 9 Tage. Die Nahrung braucht
  höchstens 31 % der Erwachsenen (junge Dörfer 59 %).
- **Nicht nachgewiesen:** das Zusammenspiel von Nahrung und dynamischem Wachstum. Alle Messungen betrachten Dörfer
  fester Größe; der Kern ist nicht mit Einzug, Kurve B oder Tragfähigkeit gekoppelt (5.2).
- **Kernkorrekturen B1–B4 beschlossen** (Abschnitt 3); M1 und M2 sind im Kern als Parameter umgesetzt.
- **M2 (4.8):** Mit 120 Tagen ist die Versorgung in allen 3.360 gerechneten Dorfjahren gleich wie ohne Käsegrenze.
- **K1 (4.9):** Reichweite unverändert; in 219 Flussdörfern auf allen 11 Karten kostet ein Hochwasserjahr im Median
  0,3 % der Getreideernte, höchstens 3,5 %; die Erntedankhalle 3 halbiert das.
- **L8** ist durch C4/C5 entschieden und bleibt geschlossen.

## 1 Bestandsaufnahme

**Gelesen:** FT3-1-Kern auf `main` (`src/game/versorgung/`), `docs/ft3-1-rechenkern.md`, das FT3-1-Arbeitspaket mit
C1–C12 (Claude Doc vom 20.12.), „FT3 bis FT5 Bestandsaufnahme und Gesamtfahrplan Fassung 3“, „Entscheidungsvorlage
Kaufwirkungen FT3 bis FT5c“ (Beschlüsse 1–8, K1–K5, L8), „V3 Ersatzmatrix und V2 Kostenmessung“,
`Bestandsbericht_FT2-FT5.md`, `Samenland_AP3-2c_Architekturpruefung_2026-12-16.md`, die alte Vorratskammer
(`goods.ts`), `households.ts` (Tragfähigkeit), `people.ts` (Berufe), `disasters.ts` (Hochwasser), das
Simulationswerkzeug (`src/game/simulation/`).

**Fehlt im Repository und in den Unterlagen** (nicht rekonstruiert):
- AP2-Originale (Zielregelwerk, Soll-Architektur, Parameterregister, 15.12.) – darin vermutlich Tagesration,
  Winterreserve E5, Lücken L2–L9 im Wortlaut.
- Fassung 4.1 bis 4.3 und der Kurve-B-Nachweis (14./15.12.).
- AP3-0 und AP3-2a mit Messaufbau. Damit ist unbekannt, was „Ertragsfaktor 2 oder 3“ und „0,5 oder 1 Arbeitskraft je
  Feld“ genau bedeuteten (Einheit, Bezug). Diese Werte sind hier **nicht** übernommen, sondern unabhängig hergeleitet.
- Der Messaufbau hinter „120 Tage scheitert, 140 reicht, 160 empfohlen“. Das Ergebnis dient als Messgrundlage und
  wird hier mit dem FT3-1-Kern nachgestellt (Abschnitt 4.4), nicht übernommen.

**Bereits entschieden und nicht neu geöffnet:** E3, E4, E5, E8, E9, W2, C1–C11 (20.12.), Beschlüsse 1–8 (20.12.),
P2-B08/B09 (FT1-Kapazität), FT2-4 (+150 Holz/Stein Speicher 3), Kurve B, „Tragfähigkeit hart, Puffer 0“.

## 2 Vorgehen, Daten, Annahmen

**Messung (Schritt 1, `proben.ts`).** Das vorhandene Simulationswerkzeug (`simulation/engine.ts`) lässt 14 Dörfer
730 Tage ab 04.01.2027 wachsen (nach dem Stichtag von FT1 + AP3, also mit Dorfplan, Kurve B und harter
Tragfähigkeit): Profile regelmäßig, sparsam, optimierer, gelegenheit; Standorte grain, grain-trap, grain-free,
workshop, workshop-tight, gateway, gateway-river; Satzung passend; Nachbarn 40 Felder entfernt. An den Tagen 30, 90,
180, 365, 545 und 730 hält eine neue, optionale Sonde (`simulation/versorgung-probe.ts`, Schalter `versorgungAt`)
fest, was das Spiel selbst ausrechnet: Haushalte und Bürger, Personen nach Alter und Beruf (`townOf`), Feldkacheln
mit Art (`townTiles`), Fluten des Dorfs (`floods`), Käufe und fertige Stufen. Ohne den Schalter rechnet der
Simulationslauf unverändert (Test). Ergebnis: **84 Dorfzustände** mit 175 bis 3.539 Bürgern.

**Rechnung (Schritt 2, `rechnung.ts`, `lauf.ts`).** Jeder Dorfzustand wird mit dem FT3-1-Kern (`dorftag`) Tag für Tag
über 2 oder 5 Jahre gerechnet; Saison aus `season.ts`, Hochwasser über dieselbe Vereinigung der Zeiträume wie
`eingabe.ts`. Ausgewertet wird das letzte Jahr. Insgesamt rund **21.000 Dorfjahre** in 10 Läufen
(Parametersätze × Varianten × 84 Zustände).

Annahmen der Rechnung (Modellannahmen, keine Regeln):
- A1 Das Dorf bleibt ab der Momentaufnahme gleich groß (Stationärtest je Größe).
- A2 Esser = alle Bürger der Haushalte einschließlich Gesinde; kein Schulze, keine Gäste, keine Abwesenden (C11, E8).
- A3 Arbeitskräfte = Bürger von 16 bis 65 Jahren (Altersgrenzen von `people.ts`).
- A4 Stellen für Fischer, Jäger, Müller, Bäcker und Käser = so viele Personen, wie das Spiel heute in diesen Berufen
  beschäftigt; Käser = Arbeitsplatz in der Molkerei.
- A5 Anfangsbestand 0 am Tag der Momentaufnahme (deshalb ist das erste Jahr kein Maßstab, siehe 4.6).

**Varianten:** Normaljahr; Missjahr −20/−35/−50 % im ausgewerteten Jahr (auf die Saisonfaktoren, die Bauernzahl weiß
davon nichts); dauerhaft −20/−35 %; ohne Mühle und Bäcker (E4-Prüfung); ohne Molkerei; ohne Fischer und Jäger;
ohne Getreidelagerbonus; 20 % der Felder überflutet im Frühjahr bzw. Herbst; 5 Jahre (eingeschwungener Zustand).

**Reproduzierbarkeit.** Die Simulation ist deterministisch: ein erneuter Sondenlauf ergibt dieselben Momentaufnahmen,
zwei Rechenläufe dieselbe Ausgabedatei (SHA-256 gleich). Befehle in Abschnitt 10.

## 3 Befunde am FT3-1-Kern

Die Kalibrierung legte vier Fehler offen, die mit keinem Zahlenwert zu beheben waren. Sie sind korrigiert, getestet und
von Stephan am 21.12.2026 als verbindliche Regeln beschlossen (B1–B4, 6.2).

| Nr. | Befund | Wirkung vorher (gemessen) | Korrektur |
| --- | --- | --- | --- |
| B1 | Mit Molkerei wurde der **ganze** Weideertrag Milch; die zwei Käser verarbeiteten einen Bruchteil, der Rest verdarb. | 77–98 % der Milch verdorben, in Molkerei-Dörfern bis 42 % Mangel (Ertrag 4, alte Verarbeitung). Die Molkerei verschlechterte die Versorgung (P1-Verstoß). | Nur so viel Weideertrag wird Milch, wie die Käser heute verarbeiten; der Rest bleibt Getreide wie ohne Molkerei. |
| B2 | Das Bauernziel rechnete den Bedarf immer als Brei (2 Garben je Mahlzeit). | Mühle und Backhaus sparten keine Arbeitskraft; der Mehrertrag verdarb an der Getreidegrenze. | Bedarf in Getreide, wie das Dorf es essen kann: als Brot, soweit Mühle und Bäcker es schaffen, der Rest als Brei (E5 „Bedarf“ technisch ausgelegt). |
| B3 | Die Mühle mahlte bis zu ihrer Kapazität; Mehl ist lagerfähig und unbegrenzt. | Mit kalibrierter Mühle lagen bis 308 Tage Bedarf als Mehl (bis 470 über 5 Jahre), Getreide im Median 0–24 Tage: Getreidegrenze und alle Lagerboni wirkungslos. | Neuer Parameter `mehlvorratTage`: die Mühle mahlt bis zu so vielen Tagen Backbedarf. Empfehlung 1 (M1). |
| B4 | Die Bäcker backten bis zur Kapazität; Brot verdirbt am Tagesende. | Das übers Tagesbedarf gebackene Brot verdarb täglich; 80 von 84 Dörfern mit Mangel (mit B1–B3 korrigiert, vor B4). Fisch und Wild verdarben ungegessen. | Gebacken wird nur der heutige Bedarf, soweit frischer Fisch und frisches Wild ihn nicht decken. |
| B5 | Käse ist lagerfähig, hat keine Grenze und wird erst nach Brot, Fisch, Wild gegessen. | Molkerei-Dörfer häufen in 5 Jahren bis 478 Tage Bedarf als Käse an. | Parameter `kaesevorratTage` (Grenze; sehr großer Wert = ohne Grenze). Entscheidung M2, gemessen in 4.8. |
| B6 | Hochwasser trifft nur Feldkacheln, die die Flut überflutet (C1): trockene Kacheln mit Flusswasser in den 8 Nachbarn. | In den 84 Zuständen der Kalibrierung war 1 Feldkachel betroffen – nicht repräsentativ; in 219 Dörfern auf allen Karten liegen 2,6 % der Feldkacheln am Ufer (4.9). | Keine Änderung der Regel. |

Tests: `versorgung.test.ts` (B1–B5, P1-Jahrestest Molkerei/Mühle/Backhaus), `kalibrierung.test.ts`.

## 4 Kalibrierung und Parameterregister

### 4.1 Herleitung der Erzeugung (A)

Messgrößen aus dem Spiel (84 Zustände): Erwachsene = 0,69–0,72 der Bürger; Feldkacheln je Bürger 0,57–0,86 (junge
Dörfer), 1,05–1,62 (90 Tage), später 0,24–0,94; das Spiel beschäftigt heute 41–76 % der Erwachsenen als Bauern in
jungen Dörfern, 19–24 % in Städten (`farmShare`). Jedes Dorf hat ab dem ersten Monat Müller und fast immer Bäcker
(Wahrzeichen Mühle und Bäckerei).

Bedingungen, an denen der Ertrag gemessen wird:
1. Ein Dorf ohne Mühle und Bäcker muss sich mit Brei aus eigener Kraft ernähren können (E4) – mit weniger als zwei
   Dritteln seiner Erwachsenen.
2. Ein Dorf mit der Verarbeitung, die das Spiel ihm gibt, darf keinem anderen Beruf Leute nehmen (Konkurrenz).
3. Die Feldkacheln müssen reichen, auch im engsten gemessenen Fall (0,24 Feldkacheln je Bürger).
4. Ein Missjahr von −20 % darf keinen Mangel erzeugen.

| Ertrag je Bauer und Tag | Bauern in % der Erwachsenen (Median / max) | Normaljahr: Dörfer mit Mangel | Missjahr −20 % | Missjahr −50 % (eingeschwungen) | nur Brei: Dörfer mit Mangel |
| --- | --- | --- | --- | --- | --- |
| 4 | 43 / 85 | 1 (4,9 %, 39 Tage) | 1 (9,8 %) | 3 (bis 29,9 %) | 21 von 84 |
| 5 | 34 / 68 | 0 | 0 | 2 (2,7 %) | 11 |
| **6** | **29 / 57** | **0** | **0** | **2 (2,3 %, 9 Tage)** | **4** (nur Städte ohne Verarbeitung mit ≤ 0,33 Feldern je Bürger) |
| 7 | 25 / 49 | 0 | 0 | 2 (2,7 %) | 1 |

Alle Zeilen mit sonst gleichem Satz (Winterreserve 20 %, Verarbeitung 500/300/100). Der Ertrag der alten
Vorratskammer (2 Garben) ist nicht tragfähig: schon ein reines Brot-Dorf bräuchte 87 % seiner Erwachsenen als Bauern,
ein Brei-Dorf mehr als alle.

**Beschlossen: 6 Garben je Bauer und Tag** (Acker, Garten, Weide gleich; Z1). Ein Bauer ernährt damit 3 Menschen mit Brei
oder 6 mit Brot. 5 erfüllt die Bedingungen knapp (Brei-Dörfer bis 68 % der Erwachsenen, 11 Brei-Städte mit Mangel); 6 ist der kleinste Wert, der Brei-Dörfern unter zwei Dritteln bleibt und nur noch die im Spiel nicht vorkommenden Brei-Städte offen lässt; 7 bringt in den Missjahren nichts mehr. Die vier
verbleibenden Brei-Mängel sind Städte von 2.400 bis 3.500 Bürgern ohne jede Verarbeitung – die gibt es im Spiel nicht,
weil Mühle und Bäckerei mit der Stadt wachsen.

- **Arbeitskräfte je Feldkachel: 1.** Mit 0,5 fehlen in vier engen Städten bis 29 % (Felder reichen nicht); 2 ändert mit
  Verarbeitung nichts. 1 ist die einfachste Lesart (eine Kachel, ein Bauer).
- **Acker, Garten, Weide gleich ergiebig (Punkt 3).** Die Tragfähigkeit (`households.ts`) zählt alle drei gleich;
  ein anderer Ertrag würde Hang- und Weidedörfer benachteiligen, die heute dieselbe Tragfähigkeit haben.
- **Winterreserve 20 %.** 10 % lässt bei −20 % in 24 von 84 Dörfern Mangel (bis 1,6 %, 15 Tage); 20 % keinen; 30 %
  verdirbt schon im Normaljahr Getreide. Kosten von 20 %: 2,4 Prozentpunkte mehr Bauern.
- **Konkurrenz (Bedingung 2).** Mit dem Satz arbeiten höchstens 31 % der Erwachsenen (junge Dörfer 59 %) in der
  Nahrung; das liegt in allen 84 Zuständen unter den Erwachsenen, die nach Abzug aller anderen Berufe des Spiels übrig
  sind (höchstens 69 % davon). In Städten braucht der Kern etwa 1,4-mal so viele Bauern, wie das Spiel heute
  zeichnet (28 % statt 20 % der Erwachsenen). Wer das vermeiden will, braucht etwa 8,5 Garben – dann ist Brei-Versorgung
  fast mühelos und Mühle und Backhaus verlieren ihren Nutzen. Beschlossen ist 6.

### 4.2 Getreide, Mehl, Brot (B)

| Parameter | Wert (beschlossen) | Herleitung |
| --- | --- | --- |
| muehleJeKraft | 500 Garben | höchstens 457 Bürger je Müller gemessen; ein Müller versorgt so viele mit Mehl |
| baeckerJeKraft | 300 Mehl | höchstens 276 Bürger je Bäcker gemessen |
| mehlJeGetreide, brotJeMehl | 1, 1 | eine Garbe ergibt ein Brot = eine Mahlzeit (E4: doppelt so viel wie als Brei) |
| mehlvorratTage | 1 | Mühle mahlt den heutigen Backbedarf (M1) |

Mit den Werten der alten Vorratskammer (Müller 10, Bäcker 12) decken Bäcker nur 4 % des Bedarfs; 55 % der
Erwachsenen müssten Bauern sein, und im Missjahr −50 % fallen 67 von 84 Dörfern in Mangel (mit 500/300: 2). Mit 500/300 essen Dörfer ab 90 Tagen 97–100 % Brot.

**Mehlannahme (vorläufig in FT3-1) – beschlossen M1 = „nach Bedarf“ (`mehlvorratTage` = 1 Tag Backbedarf).** Gemessen:
- „Mühle mahlt bis zur Kapazität“ (FT3-1): Mehlvorrat bis 308 Tage (Normaljahr) bzw. 470 Tage (5 Jahre), Getreide
  im Median 0–24 Tage. Die Getreidegrenze greift nie, Kornspeicher, Speicher 2/3 und Geselle wirken nicht.
  Versorgt ist das Dorf trotzdem (Mehl wird gebacken), aber jeder Getreidelagerbonus wäre ein Kauf ohne Wirkung (P1).
- „Nach Bedarf“: Mehlvorrat 0, Getreide trägt den Vorrat, Grenze und Boni wirken wie beschlossen (C7, C8).
Verworfene Alternative: Mehl auf die Getreidegrenze anrechnen (mehr Regel, gleiches Ergebnis).

### 4.3 Fisch, Wild, Käse (C)

| Parameter | Wert (beschlossen) | Begründung |
| --- | --- | --- |
| ertragFisch | 5 | wie alte Vorratskammer; ein Fischer bringt etwas weniger als ein Bauer mit Brot (6), mehr als mit Brei (3), aber ohne Feld |
| ertragWild | 2 | wie alte Vorratskammer |
| kaeserJeKraft | 100 | Annahme: eine Molkerei (2 Käser) verarbeitet Milch für 200 Mahlzeiten am Tag. Nicht ausreichend validiert: in keinem Lauf hängt die Versorgung davon ab (4.8) |
| kaeseJeMilch | 1 | P1: Käse darf nicht weniger Mahlzeiten liefern als dieselbe Weide als Brot; mit 0,5 verschlechtert die Molkerei das Missjahr (3 Dörfer mit Mangel statt 0) |
| Saison Fisch / Wild | 0,5/1/1,2/1 bzw. 0,8/1/1/1,3 | alte Verläufe, Jahresmittel ≈ 1; ohne gegenteilige Grundlage beibehalten |

Fisch und Wild decken 0–5 % des Bedarfs (1–3 Fischer, 1 Jäger je Dorf). Ihre Wirkung ist echt, aber klein; die
Bäcker backen seit B4 nur den Rest, sodass Fang und Jagd nicht mehr verderben.

### 4.4 Vorräte und Lagergrenze (D)

- **Saison Getreide 0,1 / 0,5 / 1,2 / 2,2** (Winter bis Herbst; Jahresmittel mit `season.ts` 1,00). Aus der alten
  Vorratskammer, geprüft: Ernte im Spätsommer und Herbst, im Winter fast nichts. Daraus folgt ein Lagerbedarf von
  **124 Tagen Verbrauch** ohne Reserve (112 mit 20 % Reserve) – der Kern der Befunde 120 / 140 / 160 aus AP3-2a:
  120 reicht nicht, 140 knapp.
- **Weide wie Getreide.** Ein eigener Weideverlauf (0,4/1,2/1,4/1,0) wurde gerechnet: keine Verbesserung, kleinerer
  Herbstvorrat. Beibehalten, weil Weide im Kern ohne Molkerei Getreide liefert.
- **Getreidegrenze 160 Tage Breibedarf der Esser** (beschlossen, Z2; 140 wäre die untere Grenze). Die Grenze gilt für
  Getreide und ist nicht als 160 Tage Brotverbrauch zu lesen. Für Brei-Dörfer ist 160 der
  Lagerbedarf von 112–124 Tagen plus gut ein Monat Reserve; 140 lässt im Missjahr −20 % zwei Brei-Dörfer mehr in
  Mangel fallen (7 statt 5). Für Brot-Dörfer entspricht 160 Tage Brei 320 Tagen Brot: die Grenze greift dort erst nach
  Jahren Überschuss (5 Jahre: an 49 Tagen im Jahr, 17 % Verderb des Überschusses). 200 ändert nichts Messbares.
- **Getreidelagerbonus (K3).** Die alten Mengen (80 / 60 / 60 / 40 Garben) haben **keine messbare Wirkung**
  (identisch mit „kein Bonus“ in allen Läufen). Beschlossen (K3): **10.000 / 7.500 / 7.500 / 5.000 Garben** (Kornspeicher /
  Speicher 2 / Speicher 3 / Bauernmark-Geselle) – je 10 Tage Breibedarf eines Dorfs von 500 Bürgern für den Kornspeicher,
  Verhältnis der alten Werte beibehalten (C8: feste Mengen, gemeinsame Regel). Wirkung gemessen:
  Mindestvorrat +9 Tage (Median) im Missjahr −35 %; im Missjahr −50 % fehlen 2.108 statt 12.108 Mahlzeiten, der längste
  Mangel sinkt von 31 auf 9 Tage. Für kleine Dörfer viel, für große wenig – Folge der beschlossenen festen Mengen.
  Ohne Kornspeicher bleibt jedes Dorf im Normaljahr versorgt (Beschluss 3).

### 4.5 Saison und Naturereignisse (E)

- **Hochwasser (K1, beschlossen):** `hochwasserAusfall` 1 (eine überflutete Kachel trägt nichts), `erholungsTage` 14,
  Reichweite unverändert. Wirkung gemessen in 4.9: im Median 0,3 % der Getreideernte eines Flussdorfs, höchstens 3,5 %.
- **Leuchtturm 1 (K2):** Winterfang 1,0 (statt 0,5) beschlossen – „im Winter wie im Frühling“. Die Stärke ist nicht
  validiert (vorläufige Annahme): 0,8 und 1,0 unterscheiden sich in keinem Lauf in der Versorgung, weil Dörfer nur 1–3 Fischer haben.
- **Erntedankhalle 3 (K1):** halbiert den Ausfall (C1); spart nach 4.9 im Median 0,15 %, höchstens 1,8 % der
  Getreideernte eines Flussdorfs.

### 4.6 Erstes Jahr und Anfangsbestand (für FT3-3)

Mit leerem Lager (A5) hat 56 von 84 Zuständen im ersten Jahr Mangel – der Winter kommt vor der Ernte. Nötiger Bestand
am ersten Tag, in Tagen Verbrauch, bei 20 % Reserve: Jan 88, Feb 61, Mär 35, Apr 23, Mai 11, Jun–Sep 0, Okt 17,
Nov 67, Dez 112. Das ist die Größe, die der Anfangsbestand nach E9 am Stichtag haben muss (FT3-3, L9). November: gerechnet waren 66 Tage; 67 seit dem 29.12.2026 (Vorschlag zu N1, [Schonfrist](ft4-e1-schonfrist.md)).

### 4.7 Parameterregister (beschlossen 21.12.2026)

Alle Werte sind beschlossen (Status B in `parameter.ts`). Der **Nachweis** sagt, worauf ein Wert ruht:
**gemessen** = aus Spieldaten hergeleitet und in Läufen geprüft; **empfohlen** = begründete Wahl, gerechnete
Alternativen ohne Unterschied in der Versorgung, als Produktentscheidung übernommen; **vorläufig** = als vorläufige
Annahme übernommen, nicht empirisch belegt. Spalte „Beschluss“ nennt den Punkt.

| Parameter | Wert | Einheit | geprüft | Nachweis | Beschluss |
| --- | --- | --- | --- | --- | --- |
| ertragAcker / ertragGarten / ertragWeide | 6 / 6 / 6 | Garben je Bauer und Tag | 4–7 | gemessen | Z1 |
| kraefteJeFeld | 1 | Arbeitskräfte je Feldkachel | 0,5–2 | gemessen | Z1 |
| winterreserveAnteil | 0,2 | Anteil | 0–0,3 | gemessen | Z1 |
| saison_getreide | 0,1 / 0,5 / 1,2 / 2,2 | Faktor (W/F/S/H) | Lagerbedarf daraus | gemessen (Folgen; Verlauf aus der alten Vorratskammer) | Z1 |
| saison_weide | wie Getreide | Faktor | auch 0,4/1,2/1,4/1,0 | empfohlen | Z1 |
| saison_fisch / saison_wild | 0,5/1/1,2/1 bzw. 0,8/1/1/1,3 | Faktor | – | vorläufig | Z1 |
| ertragFisch / ertragWild | 5 / 2 | Fang je Kraft und Tag | – | vorläufig (0–5 % des Bedarfs) | Z1 |
| muehleJeKraft / baeckerJeKraft | 500 / 300 | je Kraft und Tag | alt 10/12 | gemessen (aus der Besetzung des Spiels) | Z1 |
| kaeserJeKraft | 100 | Milch je Kraft und Tag | – | vorläufig (4.8) | Z1 |
| mehlJeGetreide / brotJeMehl | 1 / 1 | Umwandlung | – | empfohlen (E4) | Z1 |
| kaeseJeMilch | 1 | Umwandlung | 0,5 | gemessen (P1) | Z1 |
| getreideGrundgrenzeTage | 160 | Tage Breibedarf der Esser (Getreide; nicht Brotverbrauch) | 120 / 140 / 160 / 200 | gemessen | Z2 |
| mehlvorratTage | 1 | Tage Backbedarf | 1 und unbegrenzt | gemessen | M1 |
| kaesevorratTage | 120 | Tage Bedarf | unbegrenzt, 60, 90, 120, 160 | gemessen | M2 |
| hochwasserAusfall / erholungsTage | 1 / 14 | Anteil / Tage | 0–60 Tage, Reichweite 1–3 | empfohlen (Wirkung gemessen) | K1 |
| leuchtturmWinterFisch | 1 | Faktor | 0,8 / 1 | vorläufig (Wirkung nicht messbar) | K2 |
| bonusKornspeicher / Speicher2 / Speicher3 / BauernmarkGeselle | 10.000 / 7.500 / 7.500 / 5.000 | Garben, fest (C8) | 0, alt, beschlossen | empfohlen (Wirkung gemessen) | K3 |

Beschlossen und unverändert: Mahlzeiten je Esser/Gast 1, Brei 0,5, Brot 1, Fisch/Wild/Käse 1, Mehl ohne Bäcker 0,5,
Erntedankhalle-3-Minderung 0,5.

### 4.8 Käsevorrat (M2)

**Beschlossen: 120 Tage Bedarf (M2). Messergebnis: Die Käsegrenze verändert die Versorgung nicht – mit 120 Tagen
ist sie in allen gerechneten Dorfjahren gleich wie ohne Grenze.**

Gerechnet: die 84 Dorfzustände (23 davon mit Molkerei: 7 klein, 8 mittel, 8 groß) mit „ohne Grenze“, 160, 120, 90 und
60 Tagen, je im Normaljahr und in den Missjahren −20, −35 und −50 %, über 2 Jahre ab leerem Lager und über 5 Jahre
(eingeschwungen): 3.360 Dorfjahre.

| Messgröße (Molkerei-Dörfer) | ohne Grenze | 160 | 120 | 90 | 60 |
| --- | --- | --- | --- | --- | --- |
| Mangel (Dörfer, fehlende Mahlzeiten, Dauer) in allen 8 Varianten | gleich | gleich | gleich | gleich | gleich |
| Käsevorrat max, 5 Jahre (Tage Bedarf) | 478 | 160 | 120 | 90 | 60 |
| Käsevorrat typisch (Median des Jahresmittels), 5 Jahre | 107 | 107 | 107 | 90 | 60 |
| Weideertrag als Käse im 5. Jahr (Median) | 57 % | 29 % | 27 % | 0 % | 0 % |
| Getreideverderb an der Getreidegrenze im 5. Jahr (Median) | 9,7 % | 9,7 % | 10,4 % | 14,3 % | 17,1 % |
| Verderb von Brot, Fisch, Wild | 0 | 0 | 0 | 0 | 0 |

- **Versorgung:** In jeder Variante und Dorfgröße sind Mangeltage, fehlende Mahlzeiten und längste Mangeldauer bei
  allen fünf Grenzen gleich. Ohne Grenze wird Käse nur gegessen, weil dafür weniger Getreide da ist; mit Grenze bleibt
  derselbe Weideertrag Getreide und wird statt Käse gegessen.
- **An der Grenze:** Ist der Vorrat erreicht, geht keine Milch mehr an die Käser (0 Käser eingesetzt), der ganze
  Weideertrag bleibt Getreide (Test; in allen Läufen nie mehr Käse als Weideertrag, R3 jeden Tag geprüft).
  Getreide über der Getreidegrenze verdirbt dann wie anderes Getreide.
- **Dorfgrößen:** Kleine Molkerei-Dörfer erreichen 120 Tage in ein bis zwei Jahren; große (über 2.000 Bürger) in
  5 Jahren nicht (typisch 100 Tage), weil zwei Käser 200 Einheiten am Tag verarbeiten.
- **Begründung des Beschlusses 120:** gleiche Versorgung wie ohne Grenze, Verderb fast gleich (+0,7 Punkte), Vorrat begrenzt.
  90 und 60 lassen die Molkerei im eingeschwungenen Zustand ganz ruhen und erhöhen den Getreideverderb deutlich.
  Keine Grenze wäre für die Versorgung ebenso gut; dagegen spricht nur der unbegrenzt wachsende Bestand.
- **Folge für P1 (Befund, keine Empfehlung):** In keinem gemessenen Fall versorgt ein Dorf mit Molkerei besser als
  ohne (auch Variante „ohne Molkerei“ gleich). Ihre FT3-Wirkung ist ein Käsevorrat außerhalb der Getreidegrenze; ihre
  übrige Wirkung (Versorgungsgebäude der Tragfähigkeit, FT1) bleibt unverändert.

### 4.9 Hochwasser (K1)

**Welche Kacheln überfluten:** `disasters.ts` (`floods`, `shoreTiles`): nur Dörfer mit Fluss (nicht Meer) in der größten
möglichen Reichweite; in den Monaten März, April, Oktober, November je 14-Tage-Abschnitt mit 40 % eine Flut von 48 h;
überflutet werden alle trockenen Kacheln innerhalb der heutigen Reichweite, die in den 8 Nachbarn Flusswasser haben.
Ob dort ein Haus, ein Weg oder ein Feld steht, spielt keine Rolle. C1 Variante b lässt davon nur die Feldkacheln
(Acker, Garten, Weide) ausfallen.

**Warum die erste Fassung fast nichts fand:** Von den 14 simulierten Standorten liegen nur wenige am Fluss, und dort
sind die Uferkacheln fast nur Wege, Häuser oder unbebautes Land. Das ist eine Eigenheit dieser Standorte.

**Repräsentative Stichprobe** (`k1-hochwasser.ts`): auf allen 11 Karten Rasterpunkte (Abstand 32) mit Fluss in
Reichweite, je bis zu 20, also 219 Dörfer ohne Käufe, bei 60, 180 und 365 Tagen Alter. Die Uferkachel-Regel ist
nachgebildet und gegen 431 echte Fluten geprüft (51.485 Kacheln, 123 abweichend am Rand, siehe Abweichungsliste 8.7).

| Alter | Dörfer mit Uferkacheln | Uferkacheln | davon Feld/Garten/Weide | Anteil aller Feldkacheln am Ufer |
| --- | --- | --- | --- | --- |
| 60 Tage | 71 von 219 | 6.485 | 24 % | 2,6 % |
| 180 Tage | 115 | 13.267 | 28 % | 2,6 % |
| 365 Tage | 147 | 22.011 | 25 % | 2,6 % |

Je Dorf mit Ufer (365 Tage) liegen im Median 2,3 % der Feldkacheln am Ufer, bei einem Zehntel mehr als 9,7 %,
höchstens 23,7 %. 133 der 219 Dörfer hatten im letzten Jahr mindestens eine Flut (Median 3, höchstens 8).

**Wirkung von C1 Variante b** (Ernteverlust eines Jahres in Dörfern mit Flut, saisongewichtet mit dem
Getreideverlauf, Ausfall 1):

| Erholung | nur Uferkacheln (heute) | bis 2 Kacheln vom Fluss | bis 3 Kacheln vom Fluss |
| --- | --- | --- | --- |
| 0 Tage | Median 0,05 %, max 0,5 % | – | – |
| 14 Tage (beschlossen) | Median 0,31 %, 90 % unter 1,8 %, max 3,5 % | Median 0,72 %, max 6,7 % | Median 1,0 %, max 9,6 % |
| 30 Tage | Median 0,48 %, max 5,8 % | – | Median 1,7 %, max 12,0 % |
| 60 Tage | Median 0,58 %, max 10,0 % | – | Median 2,0 %, max 20,1 % |

- Die Erntedankhalle 3 halbiert diese Werte (C1). Bei 14 Tagen spart sie im Median 0,15 %, höchstens 1,8 % der Ernte.
- Mit 20 % Winterreserve führt keiner dieser Verluste zu Mangel; sie verringern den Vorrat. Der Kernlauf „20 % aller
  Felder überflutet“ (rund 1 % Verlust) bleibt ohne Mangel.
- **Nicht beschlossen:** Für eine spürbare Wirkung (mehrere Prozent der Ernte in typischen Flussdörfern) müsste sich die Reichweite des
  Hochwassers ändern (mehr als die Uferkachel, z. B. 2–3 Kacheln vom Fluss) und/oder die Erholung deutlich länger
  sein (30–60 Tage). Die Reichweite ist dieselbe Regel, die Häuser überflutet; sie zu ändern wäre eine gesonderte
  Produktentscheidung mit Wirkung auf Häuser und Wiederaufbau. Eine längere Erholung betrifft nur die Ernte.

## 5 Simulationsbericht

### 5.1 Normaljahr und Missjahr mit dem beschlossenen Satz

Gerechnet ohne Käsegrenze; mit 120 Tagen sind Mangel, Dauer und fehlende Mahlzeiten in allen Varianten gleich (4.8).

| Variante | Dörfer mit Mangel | höchster Mangel | längster Mangel | Getreidevorrat max (Median, Tage Brei) |
| --- | --- | --- | --- | --- |
| Normaljahr | 0 / 84 | 0 | 0 | 130 |
| Missjahr −20 % | 0 / 84 | 0 | 0 | 89 |
| Missjahr −35 % (2 Jahre ab leerem Lager) | 23 / 84 | 1,2 % | 36 Tage | 70 |
| Missjahr −35 % (eingeschwungen, 5 Jahre) | 0 / 84 | 0 | 0 | 147 |
| Missjahr −50 % (eingeschwungen) | 2 / 84 | 2,3 % | 9 Tage | 129 |
| ohne Mühle und Bäcker | 4 / 84 (Städte ≥ 2.381 Bürger, ≤ 0,33 Felder je Bürger) | 28,6 % | 217 Tage | 164 |
| ohne Molkerei | 0 / 84 | 0 | 0 | 131 |
| ohne Fischer und Jäger | 0 / 84 | 0 | 0 | 124 |
| 20 % der Felder überflutet | 0 / 84 | 0 | 0 | 129 |

### 5.2 Nach Dorfgröße (Normaljahr)

| Tag | Bürger | Feldkacheln je Bürger | Bauern des Kerns, % Erw. | Bauern im Spiel heute, % Erw. | Nahrung gesamt max, % Erw. | Brotanteil |
| --- | --- | --- | --- | --- | --- | --- |
| 30 | 175–276 | 0,57–0,86 | 28–57 | 41–76 | 59 | 0,95 |
| 90 | 397–478 | 1,05–1,62 | 28–30 | 35–46 | 35 | 0,97 |
| 180 | 812–1.174 | 0,60–1,27 | 27–28 | 20–43 | 30 | 0,99 |
| 365 | 1.381–2.318 | 0,33–0,94 | 28–30 | 19–38 | 32 | 1,00 |
| 545 | 1.735–2.943 | 0,33–0,90 | 28–29 | 20–24 | 31 | 1,00 |
| 730 | 2.026–3.539 | 0,24–0,85 | 28–30 | 20–23 | 31 | 1,00 |

**Was die Messung zeigt und was nicht:** Für jedes Dorf fester Größe (A1) deckt die Erzeugung den Bedarf aller
Bürger, und der Kern erzeugt keine Nahrung aus dem Nichts (R3 jeden Tag geprüft). Nicht gemessen ist, wie sich
Nahrung und Wachstum gegenseitig beeinflussen: der Kern ist nicht mit Einzug, Kurve B oder Tragfähigkeit gekoppelt,
und wachsende Dörfer wurden nur als Folge fester Größen betrachtet. Dass die Nahrung das Wachstum nicht bremst, ist
daher für diese Größen belegt, für den Übergang zwischen ihnen und für FT4 noch nicht.

### 5.3 Grenzfälle und Abweichungen

- **Erstes Jahr:** ohne Anfangsbestand Mangel im ersten Winter (4.6). Kein Modellfehler, sondern die Aufgabe von E9.
- **Dauerhaft schlechtes Klima** (jedes Jahr −20 %): Mangel in allen Dörfern, weil die Bauernzahl den Ertrag nicht
  nachführt. Im Spiel gibt es keinen solchen Zustand (Saisonfaktoren sind fest); vermerkt für FT4.
- **Reine Brei-Städte:** vier Zustände ohne Verarbeitung scheitern an den Feldern; im Spiel nicht erreichbar.
- **Hochwasser:** klein, aber messbar (4.9); im Median 0,3 % der Ernte eines Flussdorfs.

## 6 Entscheidungsregister

### 6.1 Vor FT3-2 entschieden (nicht neu geöffnet)

| Punkt | Stand |
| --- | --- |
| K1 Rolle Erntedankhalle 3 | C1 Variante b: halbiert den Ausfall betroffener Kacheln |
| K2 Wirkung Leuchtturm 1 | C2 Variante a: verbessert den Winterfang |
| L8 Getreideersparnis Backhaus | C4 Variante a: Ersparnis nur durch tatsächliches Backen, kein Abschlag, keine zusätzliche Backleistung höherer Stufen, FT1 bleibt. Geschlossen. |
| L8 Winterbedarf Erntedankhalle 2 | C5 Variante a: keine zusätzliche Winterwirkung, FT1 ¼ bleibt; C3: kein Winterzuschlag. Geschlossen. |
| Getreidelagerbonus | Beschlüsse 2, 3; C8: feste Garben je Bau, gemeinsame Regel, keine Versorgungspflicht |

### 6.2 FT3-2 beschlossen (Stephan, 21.12.2026)

| Nr. | Beschluss | Grundlage |
| --- | --- | --- |
| Z1 | Parameterregister 4.7 ohne die gesondert beschlossenen Zeilen; „gemessen“ bleibt so dokumentiert, „empfohlen“ ist Produktentscheidung, „vorläufig“ gilt als vorläufige Annahme und nicht als empirisch belegt | 4.1–4.7 |
| Z2 | Getreidegrenze 160 Tage Breibedarf der Esser, für Getreide; nicht 160 Tage Brotverbrauch | 4.4 |
| M1 | Mehlvorrat 1 Tag Backbedarf; keine unbegrenzte Mehlbevorratung | 4.2 |
| M2 | Käsevorrat 120 Tage Bedarf; an der Grenze keine Milch mehr zu Käse, der Weideertrag bleibt Getreide und fällt unter die Getreidegrenze; weder Milch noch Käse über die Grenze | 4.8 |
| K1 | Ausfall 1,0, Erholung 14 Tage, Reichweite unverändert, C1 Variante b bleibt; keine Ausweitung auf 2–3 Kacheln | 4.9 |
| K2 | Winterfang Leuchtturm 1 = 1,0 (wie Frühling); Versorgungswirkung nicht messbar, als Einschränkung dokumentiert | 4.5 |
| K3 | Kornspeicher 10.000, Speicher 2 7.500, Speicher 3 7.500, Bauernmark-Geselle 5.000 Garben; feste Mengen nach C8, keine prozentualen oder größenabhängigen Boni | 4.4 |
| B1 | Molkerei: nur so viel Weideertrag wird Milch, wie die Käser verarbeiten; der Rest bleibt Getreide, nichts wird vernichtet | 3 |
| B2 | Bauernziel: Brot, soweit Mühle und Bäcker es bereitstellen können, der Rest als Brei | 3 |
| B3 | Mühle mahlt nur bis zum Mehlvorrat (M1); Getreidegrenze und Lagerboni wirken | 3 |
| B4 | Bäcker backen nur den heutigen Bedarf nach frischem Fisch und Wild; kein Brot zum Verderben, Fisch und Wild werden gegessen, soweit sie den Bedarf decken | 3 |

### 6.3 Nach FT3-2 offen (keine Produktentscheidung getroffen)

| Punkt | Stand |
| --- | --- |
| Nahrung und dynamisches Wachstum | nicht nachgewiesen (5.2); Voraussetzung vor jeder Kopplung in FT4 |
| Vorläufige Annahmen | Fisch, Wild, Käser, Leuchtturm: bei neuer Grundlage zu prüfen |
| Reichweite des Hochwassers | unverändert beschlossen; eine Ausweitung wäre eine neue Produktentscheidung mit Wirkung auf Häuser und Wiederaufbau |
| C12 Speicherort der Bestände, V0 Tagesgrenze, V2-S Serverkosten | FT3-3 |
| Anfangsbestand (E9) | Höhe nach Startmonat, 4.6; FT3-3 |
| Cache-Befüllungsreihenfolge in `disasters.ts` | eigenständiger technischer Befund (8.7), nicht Teil von FT3-2 |

## 7 Wirkungsmatrix

| Baustein | Erzeugung | Versorgung | Lager | Wachstum |
| --- | --- | --- | --- | --- |
| Felder (Acker, Garten, Weide) | 6 Garben je Bauer, 1 Bauer je Kachel | Grundlage | – | über Tragfähigkeit (unverändert) |
| Mühle + Bäcker (Wahrzeichen, Backhaus) | – | 1 Garbe = 1 Mahlzeit statt ½; Bäcker backen nur den Tagesbedarf (B4) | Mehl höchstens 1 Tag Backbedarf (M1) | weniger Bauern nötig (B2); Wachstumswirkung nicht gemessen |
| Molkerei | Käse aus Weide, bis 100 je Käser (vorläufig) | in keinem Lauf besser versorgt als ohne | Käsevorrat bis 120 Tage (M2), danach Weide als Getreide | Tragfähigkeit/FT1 unverändert |
| Fischer, Jäger | 5 / 2 je Kraft | 0–5 % des Bedarfs, frisch | – | Versorgungsbau (unverändert) |
| Kornspeicher, Speicher 2/3, Geselle | – | Reserve im Missjahr (4.4) | Getreidegrenze +10.000/7.500/7.500/5.000 Garben (K3) | – |
| Speicher 3 | – | – | zusätzlich +150 Holz/Stein (FT2-4) | – |
| Erntedankhalle 3 | Ausfall bei Hochwasser halbiert | Median 0,15 %, max 1,8 % der Ernte von Flussdörfern | – | – |
| Leuchtturm 1 | Winterfang 1,0 statt 0,5 (K2) | nicht messbar (wenige Fischer) | – | – |
| Winterreserve 20 % | +20 % Bauern | Missjahr −20 % ohne Mangel | baut Vorrat auf | – |
| Getreidegrenze 160 (Z2) | – | Brei-Dörfer: Reserve | Verderb über der Grenze | – |

## 8 Abweichungsliste

1. Fehlende Grundlagen: AP2-Originale, Fassung 4.1–4.3, AP3-0/AP3-2a-Messaufbau (Abschnitt 1). Nicht rekonstruiert.
2. Erkannte Fehler im Kern: B1–B4 behoben und beschlossen, B5 als Parameter M2 umgesetzt (auf dem Branch, nicht auf `main`).
3. Die Bauernzahl des Kerns weicht in Städten von der gezeichneten Bauernzahl des Spiels ab (28 % statt 20 % der
   Erwachsenen). Kein Fehler, solange FT3 nicht verdrahtet ist; für FT4/FT5 zu beachten.
4. Die Bauernzahl folgt einer Missernte nicht (feste Saisonfaktoren).
5. Stationäre Messung (A1): Kopplung von Nahrung und Wachstum ist nicht gemessen (5.2).
6. Die erste Fassung nannte Hochwasser „praktisch wirkungslos“ (1 von 74.818 Feldkacheln). Das war eine Eigenheit
   der 14 Standorte; korrigiert in 4.9.
7. Eigenständiger technischer Befund außerhalb FT3 (nicht Teil dieses Abschlusses): `disasters.ts` speichert die Uferkacheln je auf ganze Felder gerundetem Radius
   zwischen; welche Randkacheln eine Flut trifft, hängt davon ab, welcher Aufruf den Speicher zuerst füllt (123 von
   51.485 Kacheln in der Stichprobe). Häuser und Ernte können dadurch zwischen Abrufen am Rand abweichen. Nicht
   geändert; gesondert zu prüfen.
8. `proben.ts` nutzt Nachbarn im Abstand 40 und das Kaufverhalten der Simulationsprofile; `k1-hochwasser.ts` Dörfer
   ohne Käufe (Modellannahmen der Werkzeuge).

## 9 Umsetzungsgrundlage für FT3-3

**Persistent je Dorf:** die sechs Bestände (Getreide, Mehl, Brot, Fisch, Wild, Käse) in ganzen Hundertsteln, nur
Getreide, Mehl und Käse tragen über den Tag; Brot, Fisch, Wild sind am Tagesende 0 (C6). Speicherort bleibt C12.
Ein Anfangsbestand als eigene Buchungsart (E9), Höhe nach 4.6.

**Nicht persistent:** die Parameter – beschlossene Konstanten in `parameter.ts` (Status B, Nachweis je Wert), keine
Datenbankwerte; eine Änderung ist ein Code- und Produktbeschluss. Ebenso Saison (`season.ts`), Hochwasser (`floods`),
Haushalte, Personen, Berufe, Felder, Gebäude – alles wird aus Welt und Zeit abgeleitet.

**Bestandsgrößen nach den Beschlüssen:** Mehl höchstens 1 Tag Backbedarf (M1), Käse höchstens 120 Tage Bedarf (M2),
Getreide höchstens 160 Tage Breibedarf plus feste Lagerboni (Z2, K3); Brot, Fisch, Wild am Tagesende 0 (C6).

**Tagesrechnung je Dorf und gebuchtem Tag:** `townTiles` (Felder), `occupiedHomes` (Esser), `townOf` (Erwachsene,
Stellen für Fischer, Jäger, Müller, Bäcker, Käser), Käufe und fertige Stufen, `felderAn` (Hochwasser), dann `dorftag`.
`townOf` und `townTiles` sind die teuren Schritte (V2-S: vor FT3-3 am Server messen). Keine globale Abfrage: wie
Holz/Stein lazy je Dorf und Tag beim nächsten Abruf, unter der Dorfsperre.

**Tagesgrenze:** V0 bleibt offen; der Kern rechnet jedes Fenster, das der Aufrufer übergibt.

## 10 Nachweise und Befehle

```
# Momentaufnahmen (je Lauf ~40 s)
tsx src/game/versorgung/kalibrierung/proben.ts <profil> <satzung> <standort> 730 <ausgabe.json>
# Rechnung über alle Momentaufnahmen
tsx src/game/versorgung/kalibrierung/lauf.ts <probenordner> <ausgabe.json> <sätze> <varianten>
# M2: Sätze basis (= 120 Tage), kvOffen, kv60, kv90, kv160 × normal,missjahr20,missjahr35,missjahr50,normalj5,missjahr20j5,missjahr35j5,missjahr50j5
# K1: Uferkacheln, Feldlage und Ernteverlust auf allen Karten
tsx src/game/versorgung/kalibrierung/k1-hochwasser.ts <ausgabe.json> 32 20
```

Szenarien: regelmaessig farm grain · regelmaessig craft workshop · regelmaessig trade gateway · regelmaessig trade
gateway-river · regelmaessig craft workshop-tight · regelmaessig farm grain-trap · sparsam farm grain · sparsam craft
workshop · sparsam trade gateway-river · optimierer farm grain · optimierer trade gateway · optimierer trade
gateway-river · gelegenheit craft workshop · gelegenheit farm grain-free.

Sätze und Varianten: `src/game/versorgung/kalibrierung/saetze.ts` (`basis` = beschlossener Satz). Ergebnisse der
84 Dorfzustände, der 3.360 M2-Dorfjahre und der K1-Stichprobe: `docs/ft3-2/` (README dort). Tests: `versorgung.test.ts`,
`kalibrierung/kalibrierung.test.ts`.
