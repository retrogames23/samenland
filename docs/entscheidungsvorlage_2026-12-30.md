# Vier offene Entscheidungen im Wirtschaftsumbau

Stand 30.12.2026, `main` `5d3c4915`. Auftrag Stephan, 30.12.2026. **Nur Vorlage: nichts entschieden, nichts umgesetzt, keine Regel geändert.** Empfehlungen sind als solche gekennzeichnet.

## Überblick

| Nr. | Thema | Im Spiel spürbar | Migration | Empfehlung |
| --- | --- | --- | --- | --- |
| 1 | Rangprüfung bei Monumentraten (P2-B07, PR #266) | selten, dann deutlich | ja | behalten, nach der Nahrungskopplung einspielen |
| 2 | Preis des Meisters (P2-B10) | ja | ja | zuerst jedem Meister einen Nutzen geben, dann 2.400 Mark |
| 3 | Gesellen-Walz (FT2-5) | nur Kulisse | nein | einschalten, frühestens ab 19.01.2027 |
| 4 | Balken Nahrung und Gesundheit | nur Anzeige | nein | Nahrungsbalken weg, Gesundheit als echtes Krankheitsrisiko |

**Neuer Befund zu Nr. 2:** Der Meister bringt in Handel und Handwerk in keinem geprüften Fall etwas, in der Bauernmark fast nichts. Die bisherige Angabe „höhere Mitgift“ stimmt dort praktisch nicht. Eine reine Preiserhöhung widerspräche deshalb Designziel 3.

**Zeitlich drängt nichts davon.** Monumente gibt es ab Kleinstadt, den Meister ab Handelsstadt. Das größte öffentliche Dorf hatte am 27.12.2026 408 Bürger; die Kleinstadt beginnt bei 500 Bürgern und 220 Haushalten.

### Abhängigkeiten

| Zusammenhang | Folge |
| --- | --- |
| 1 und 2 ändern dieselbe Datenbankfunktion `purchase_guard` | Die Vorlage aus #266 prüft deren Prüfsumme und bricht ab, wenn der neue Preis zuerst kommt. Reihenfolge festlegen, am besten ein gemeinsamer Lauf: erst 1, dann 2 |
| 2 und 4 | „+10 Nahrung“ und „+20 Gesundheit“ beim Meister sind nur Balkenpunkte. Fallen die Balken weg, müssen auch diese Texte weg. Deshalb zuerst den Nutzen aus 2 klären |
| 4 und Nahrungskopplung | Nur die echte Nahrungsanzeige braucht die Kopplung. Die Gesundheitsanzeige nicht |
| 3 | fachlich unabhängig; wartet auf die Prüfung des Markttags (FT2-3) ab 04.01. |
| 1 und 2 zur Nahrungskopplung (#290) | fachlich unabhängig. Technisch darf bis zu deren Lauf keine andere Migration eingereiht werden, sonst stimmt die geprüfte Reihenfolge nicht mehr |

---

## 1. P2-B07: Rang nur bei der ersten Rate (PR #266)

### Ausgangslage

- **Die Regel ist beschlossen** (10.12.2026, bestätigt am 14. und 27.12.): Wer die erste Rate einer ersten Monumentstufe bezahlt hat, darf sie fertig bezahlen, auch wenn der Ort danach an Rang verliert.
- **Heute im Spiel:** Die Datenbank prüft den Rang bei jeder Rate und noch einmal beim Abschluss. Nach einem Rangverlust bleibt das eingezahlte Geld gebunden, bis der Rang zurück ist.
- **Ungeklärt** ist nur, ob und wann das eingespielt wird. Du hast am 28.12. festgelegt, dass #266 offen und ungemergt bleibt.

**Stand von [#266](https://github.com/retrogames23/samenland/pull/266)**, heute geprüft:

- Offen, Kopf `d2279472`, ohne Konflikt mit `main`. Die CI war grün, lief aber auf einem älteren `main`.
- Heute mit dem aktuellen `main` probeweise zusammengeführt: Der Datenbanktest besteht (3 von 3), auch mit den Migrationen 0234 bis 0236.
- Enthalten sind Oberfläche, Vorlage, Rücknahme und Test, aber **keine eingereihte Migration**. Ein Merge allein ändert die Datenbank nicht.
- Zu aktualisieren: Der Text nennt noch 0227 als Voraussetzung, geplant ist jetzt 0237.

**Kann ein Rang überhaupt sinken?** In den Simulationsläufen nie. Diese enthalten aber keinen Nachbarn, der sein Dorf aufgibt. Im Spiel geht das: Handelsstadt braucht einen Handelsweg, Hansestadt zwei. Verschwindet das Nachbardorf, fällt der Weg weg und der Rang kann sinken. Wie oft das vorkommt, ist nicht gemessen.

### Optionen und Folgen

| | A: einspielen | B: zurückstellen | C: Beschluss aufheben |
| --- | --- | --- | --- |
| Spielmechanik | begonnene erste Stufe immer abschließbar | wie heute | wie heute, dauerhaft |
| Wirtschaft | kein Preis, kein Ertrag ändert sich | keine | keine |
| Spieler | kein festsitzendes Geld durch fremde Entscheidungen | Risiko bleibt, praktisch erst ab Handelsstadt | Risiko bleibt; widerspricht Designziel 9 (cozy) |
| Technik | eine Migration, zwei Bedingungen; Oberfläche erst nach der Migration veröffentlichen | #266 altert, Prüfsummen später neu prüfen | #266 schließen, Register und Masterplan ändern |

### Empfehlung

**A, aber erst nach der Nahrungskopplung** und gemeinsam mit einer möglichen Preismigration aus Nr. 2. Der Schutz ist billig und greift genau dort, wo der Spieler nichts dafür kann. Es muss vor der ersten Handelsstadt fertig sein; im Modell ist das frühestens etwa Tag 260.

### Zu beschließen

Soll P2-B07 nach der Nahrungskopplung eingespielt werden, weiter liegen bleiben oder entfallen? Merge, Migration und Veröffentlichung bleiben danach einzelne Freigaben.

**Quellen:** [Beschlussregister P2-B07](wirtschaft-beschlussregister.md) · [Masterplan G5](MASTERPLAN_WIRTSCHAFT.md) · [Abnahmematrix, Abschnitt 5](wirtschaftsumbau-abnahmematrix.md) · in #266 `docs/p2-b07-rangpruefung.md` und `docs/sql/p2-b07/` · Rangregel `src/game/rank.ts`

---

## 2. P2-B10: Preis des Meisters (Zunftrang 3)

> Abschließend geprüft; es gilt die [eigene Entscheidungsvorlage](entscheidungsvorlage_p2-b10_2026-12-30.md).

### Ausgangslage

- **Beschlossen:** „Wirkung behalten, Preis erhöhen.“ Die Höhe wurde nie festgelegt.
- **Heute:** 800 Mark, 20 Holz, 13 Stein. Voraussetzungen: Handelsstadt, Geselle, vollendeter Stadtturm, zwei Handelswege. Er ist auch Voraussetzung für das zweite und dritte Ehrenamt; beide sind kostenlos.

**Was er wirklich bringt:**

| Satzung | Steuer | Mitgift | Ergebnis |
| --- | --- | --- | --- |
| Gelehrte | ab 09.01. +32 bis +34 Mark am Tag (Geldpaket, Modell, Tag 400) | nichts | lohnt nach rund 25 Tagen |
| Handel | 0 | 0 in allen geprüften Fällen | **kein messbarer Nutzen** |
| Handwerk | 0 | 0 in allen geprüften Fällen | **kein messbarer Nutzen** |
| Bauernmark | 0 | 0 mit Schule, 2 bis 3 Mark am Tag ohne Schule | **fast kein Nutzen** |

**Warum die Mitgift nicht steigt:** Sie hängt an einem eigenen Wert, der bei 100 endet. Wer die Voraussetzungen des Meisters erfüllt, ist meist schon bei 100.
Geprüft habe ich das heute mit den echten Spielfunktionen: vier Satzungen, mit und ohne Schule, Kauf an Tag 120, 200, 300 und 400, jeweils 180 Tage danach. Es sind künstliche Dörfer mit zwei Handelswegen, keine echten. Die frühere Kaufwirkungsmatrix hatte die Mitgift nur genannt, nicht gemessen.

**Größenordnung:** Ein regelmäßig gespieltes Dorf nimmt an Tag 400 etwa 3.600 bis 4.200 Mark Steuer am Tag ein. 800 Mark sind also rund ein Fünftel eines Tages.

### Mögliche Preise

Rückzahlung bei +32,4 bis +33,9 Mark am Tag. Material nach der heutigen Regel (Preis/40 Holz, Preis/60 Stein); in Klammern der Kontorpreis ohne Nachlass, falls gar nichts im Lager ist.

| Preis | Zurückverdient nach | Material heute | Anteil an einer Tagessteuer |
| --- | --- | --- | --- |
| 800 (heute) | 24 bis 25 Tagen | 20 Holz, 13 Stein (158 Mark) | rund 20 % |
| 1.600 | 47 bis 50 Tagen | 40 Holz, 27 Stein (322 Mark) | rund 40 % |
| 2.400 | 71 bis 75 Tagen | 60 Holz, 40 Stein (480 Mark) | rund 60 % |
| 3.200 | 94 bis 99 Tagen | 80 Holz, 53 Stein (638 Mark) | rund 80 % |

Zum Vergleich: Die anderen kleinen Käufe des Geldpakets zahlen sich in 7 bis 32 Tagen zurück, Marktbrunnen 3 in 43, Spital und Waage in vier Monaten bis knapp anderthalb Jahren.

### Optionen und Folgen

| | A: bei 800 lassen | B: nur Preis erhöhen | C: erst Nutzen, dann Preis |
| --- | --- | --- | --- |
| Spielmechanik | drei Satzungen zahlen für nichts | dieselben zahlen mehr für nichts | jeder Meister hat einen echten Nutzen |
| Wirtschaft | keine Änderung | kein Mittel gegen die Geldschwemme, der Betrag ist zu klein | etwas mehr Steuer in Handelsstädten; muss nachgemessen werden |
| Spieler | billig, aber teils leer | schlechter als heute | teurer, aber lohnend; frühere Käufe behalten Preis und bekommen den Nutzen |
| Designziel 3 | verletzt | **stärker verletzt** | erfüllt |
| Beschluss P2-B10 | müsste aufgehoben werden | erfüllt dem Wortlaut nach | erfüllt; der zusätzliche Nutzen ist eine **neue Regel** |
| Technik | nichts | Migration für `purchase_guard`, Preis im Code, Stichtag | wie B, dazu eine kleine Regel im Code und eine Messung |

### Empfehlung

**C.** Der Meister bringt in Handel, Handwerk und Bauernmark ebenfalls +1 Wohlstand, wie schon bei den Gelehrten beschlossen. Danach kostet er **2.400 Mark**. Das ist eine spürbare Anschaffung der Handelsstadt und bleibt klar lohnend. Den Ertrag für die drei Satzungen habe ich nicht gemessen; erwartet wird er ähnlich hoch. Die Messung käme vor der Umsetzung.

Das Material würde ich bei 20 Holz und 13 Stein lassen. So wurde es auch bei den Monumentpreisen gemacht.

**Ohne den Nutzen empfehle ich keine Preiserhöhung.** Die Designgrundsätze haben Vorrang vor P2-B10.

### Zu beschließen

1. Bekommt der Meister in Handel, Handwerk und Bauernmark +1 Wohlstand, einen anderen Nutzen oder keinen?
2. Welcher Preis gilt: 800, 1.600, 2.400, 3.200 oder ein anderer?
3. Steigt das Material mit dem Preis oder bleibt es bei 20 Holz und 13 Stein?

**Quellen:** [Beschlussregister P2-B10](wirtschaft-beschlussregister.md) · [Geldpaket, Abschnitte 4 und 6](geldpaket.md) · [Einzelmessung](validierung/kaufwirkung-geldpaket_2026-12-30.csv) · [Kaufwirkungsmatrix](kaufwirkungsmatrix.md) mit [Werten](validierung/kaufwirkungsmatrix_2026-12-27.csv) · [Abnahmematrix, Abschnitte 3 und 6](wirtschaftsumbau-abnahmematrix.md) · Code: `economy.ts` (`RANK_PRICE`, `RANK_BONUS`), `prosperity.ts` (`civicWealth`), `weddings.ts` (`dowryAt`), `resources.ts` (Material)

---

## 3. FT2-5: Gesellen-Walz

### Ausgangslage

- **Regel beschlossen** (22.12.2026), gemergt und seit 23.12. veröffentlicht, aber **ausgeschaltet** (`FT2_5_SINCE = null`).
- Sie bestimmt, wie oft ein Wandergeselle auf einer Straße unterwegs ist. Es zählt der höhere Rang der beiden Orte: bis Weiler 30 %, Dorf 50 %, Kleinstadt 60 %, ab Handelsstadt 70 %. Eine gekaufte Herberge behält mindestens ihren alten Wert.
- **Reine Kulisse** auf Karte und in der Chronik: kein Geld, kein Wachstum, keine Einwohner, kein Rang.
- **Ungeklärt:** der Stichtag und ob die Messung auf einem Telefon noch Voraussetzung ist.

**Zur Messung:** Die Sorge war eine langsame Chronik nach langer Abwesenheit. Seitdem ist die Rechnung beschleunigt worden. Am Rechner beträgt die Mehrzeit auf der Testkarte im Median höchstens 0,02 Sekunden, im schlechtesten Fall 0,3 Sekunden bei 120 Tagen. Auf einem Telefon ist nichts gemessen, und die vorhandene Messseite enthält noch den alten, langsameren Stand.

### Zusammenspiel mit Ritteraufgaben und Spielfortschritt

| Bereich | Ergebnis |
| --- | --- |
| Zwölf Erlasse bis zum Ritterschlag | Keiner verlangt wandernde Gesellen oder einen Stadtrang. Mittelbar: Eine neue Handelsstraße kann einen Erlass erfüllen und bringt eine Strecke mehr für Gesellen |
| Rittergeschichte, 24 Aufgaben | Keine Aufgabe und keine Bedingung liest Gesellen, Straßenverkehr oder Rang |
| Rittersitz | Nur sozialer Status; keine Berührung |
| Spielfortschritt | Die Walz **zeigt** Fortschritt (größerer Ort, mehr Betrieb), sie **bewirkt** keinen |
| Gesellenherberge (420 Mark) | Ihr sichtbarer Vorteil gilt nur noch zwischen Orten bis Weiler. Ihr Hauptnutzen bleibt: 15 % schnellere Bauten |
| Herberge 2 und 3 (nicht mehr verkauft) | Ihr einziger Vorteil gleicht sich an: Stufe 2 ab Kleinstadt, Stufe 3 ab Handelsstadt. Das folgt aus der beschlossenen Regel |
| Besucher „Geselle auf der Walz“ | eigene Begegnung mit eigenem Bonus, unverändert |
| Chronik | mehr Gesellenmeldungen; sind es viele, werden sie je Tag zusammengefasst. Ritterschlag und Ritterkapitel bleiben erhalten |

Geprüft im Code, nicht im laufenden Spiel. Im Vergleich mit echten Daten vom 21.12. kamen in 60 Tagen 131 von 6.329 Gesellen dazu, keiner fiel weg.

### Optionen und Folgen

| | A: einschalten, ohne Telefonmessung | B: erst messen, dann einschalten | C: ausgeschaltet lassen |
| --- | --- | --- | --- |
| Spielmechanik und Wirtschaft | keine Wirkung | keine Wirkung | keine Wirkung |
| Spieler | belebtere Straßen in größeren Orten | dasselbe, später | Karte zeigt den Rang nicht auf den Straßen |
| Risiko | Chronik auf alten Telefonen etwas langsamer; durch Zurücknehmen und Neuveröffentlichen behebbar | geringer | keines; FT2 bleibt formal unvollständig |
| Technik | Datum setzen, Handbuchtext in acht Sprachen, veröffentlichen; keine Migration | zusätzlich Messseite erneuern, du misst am Telefon | nichts |

### Empfehlung

**A, mit Stichtag 19.01.2027, 00:00 UTC.** Dann ist der Markttag geprüft und die Umstellung vom 09.01. hat zehn Tage Abstand. Die Mehrzeit ist inzwischen so klein, dass eine Messung vorab kaum etwas ändert. Ein kurzer Blick auf einem echten Telefon nach dem Einschalten genügt.

### Zu beschließen

1. Entfällt die Telefonmessung als Voraussetzung?
2. Gilt der 19.01.2027, ein anderer Tag oder keiner?

**Quellen:** [FT2-5](ft2-5.md) · [Beschleunigung](ft2-5-rangabfragen.md) · [Telefonmessung](ft2-5-telefonmessung.md) · [Rittergeschichte](rittergeschichte.md) · [Rittersitz](rittersitz.md) · [Masterplan 2](MASTERPLAN_WIRTSCHAFT.md) · Code: `src/game/walz.ts`, `chronicle.ts`, `story/`; Erlasse in den Migrationen 0067 und 0081

---

## 4. Balken Nahrung, Gesundheit und Wohlstand

### Ausgangslage

| Balken | Was er heute zeigt | Wirkt etwas davon? |
| --- | --- | --- |
| Nahrung | Punkte für Bauten, Rang, Satzung, Handelswege | **Nein.** Keine Spielregel liest diesen Wert |
| Gesundheit | Punkte, teils aus dem Nahrungsbalken abgeleitet | **Nein.** Keine Spielregel liest diesen Wert |
| Wohlstand | den echten Wohlstand | **Ja.** Er bestimmt die Steuer |

Unter den Balken steht seit FT5-3, dass Nahrung und Gesundheit kein Vorrat sind.

**Die echten Werte gibt es, nur nicht auf den Balken:**

- **Nahrung:** der gebuchte Vorrat. Er bestimmt, ob Familien zuziehen. Die Karte „Nahrung und Zuzug“ zeigt ihn schon, sobald die Kopplung läuft (`lab` ab 05.01., öffentlich geplant ab 09.01.). Neue Dörfer sind mindestens 45 Tage ausgenommen und haben so lange keinen Vorratswert.
- **Gesundheit:** das Krankheitsrisiko der Haushalte. Es senkt die Steuer und lässt sich heute schon berechnen. Ohne Fürsorge liegt es bei 6 % im Sommer und 9 % im Winter, mit Heiler, Kräuterhütte und Spital darunter.

**Schon beschlossen** (09.12.2026): keine rein dekorativen Kennzahlen, also echte Werte oder weg. Die frühere Hürde ist geklärt: Die Zunftränge der Gelehrten und der Geselle der Bauernmark bekommen mit dem Geldpaket ab 09.01. eine echte Wirkung. **Ungeklärt** ist, was mit jedem Balken geschieht und wann.

### Optionen und Folgen

| | A: so lassen | B: beide entfernen | C: beide mit echten Werten | D: gemischt |
| --- | --- | --- | --- | --- |
| Was der Spieler sieht | drei gleiche Balken, zwei ohne Wirkung | nur Wohlstand; Nahrung auf ihrer Karte | Nahrung in Tagen, Gesundheit als Risiko | Nahrung auf ihrer Karte, Krankheitsrisiko als Zahl, Wohlstand als Balken |
| Spielmechanik | keine | keine | keine | keine |
| Wirtschaft | Käufe wirken wertvoller, als sie sind | ehrlich, aber Nutzen von Heiler und Spital schlechter sichtbar | ehrlich | ehrlich, Heiler und Spital sichtbar |
| Schwäche | widerspricht dem Beschluss und Designziel 2 | Gesundheit verschwindet | Nahrung steht doppelt; in den ersten 45 Tagen leer | Umstellung für gewohnte Spieler |
| Technik | nichts | klein | größer: Vorrat zusätzlich laden, Fälle ohne Wert | klein bis mittel, Texte in acht Sprachen |

Keine Option ändert eine Spielregel oder braucht eine Migration. In B, C und D müssen auch die Zusagen „+10 Nahrung“ und „+20 Gesundheit“ bei Zunfträngen und Ehrenämtern aus den Texten.

### Empfehlung

**D.**

- **Nahrungsbalken:** entfällt, sobald die Kopplung öffentlich läuft. Die Karte zeigt den echten Vorrat bereits.
- **Gesundheit:** als Zahl, etwa „Krankheitsrisiko 4 %“, nicht als Balken. Auf einer Skala bis 100 bewegte sich der Wert nur zwischen 91 und knapp 100, man sähe kaum einen Unterschied.
- **Wohlstand:** bleibt.

Mehr Nahrung macht auch danach nicht gesünder. Das wäre die spätere Regel E6 Stufe 2, die du zurückgestellt hast. Die Anzeige darf den Zusammenhang deshalb nicht andeuten.

### Zu beschließen

1. A, B, C oder D?
2. Bei C oder D: Zeitpunkt nach dem Start der öffentlichen Kopplung, oder die Gesundheit schon vorher?

**Quellen:** [Designgrundsätze, Ziele 2 und 6](WIRTSCHAFT_DESIGNGRUNDSAETZE.md) · [Zehn Designziele, Abschnitte 3 und 4](zehn-designziele.md) · [FT5-3](ft5-3.md) · [Echte Nahrung sichtbar](ft5-nahrung-sichtbar.md) · [Masterplan 3.6 und G6](MASTERPLAN_WIRTSCHAFT.md) · Code: `economy.ts` (`attributes`), `sickness.ts`, `prosperity.ts` (`prosperityAt`), `versorgung/lage.ts`, `components/ui2/DorfPanel.tsx`

---

## Vorgeschlagene Reihenfolge

Gilt nur, wenn du den Empfehlungen folgst. Jeder Merge, Lauf und jede Veröffentlichung bleibt eine eigene Freigabe.

1. Bis 09.01.: nur die Nahrungskopplung und ihre Prüfungen. Keine andere Migration.
2. Danach: Meister messen (Nr. 2) und die Anzeige bauen (Nr. 4).
3. Ein gemeinsamer Migrationslauf für Nr. 1 und Nr. 2, danach veröffentlichen.
4. Die Gesellen-Walz mit einer Veröffentlichung vor dem 19.01. (Nr. 3), unabhängig von Schritt 3.

Scheitert oder verschiebt sich die Kopplung, betrifft das nur den Nahrungsbalken und den Zeitpunkt der Migrationen, nicht die Entscheidungen selbst.
