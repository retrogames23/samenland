# FT3-3 P2: Schalter lesen und Buchungszeilen vorbereiten

Stand 24.12.2026. Freigabe Stephan, 24.12.2026: Umsetzung und eigener PR, kein Merge. Grundlage: P1 (`docs/ft3-3-p1-buchung.md`),
AP2 (`docs/ft3-3-ap2-versorgungstag.md`).

**Stand 30.12.2026:** gemergt (#224), mit P3 in den Kassenabgleich eingebaut und veröffentlicht seit 26.12.2026 (`2b1de2c`). Stichtag nur für `lab` (05.01.2027, 00:00 UTC).

**Stand 24.12.2026: P2 bucht nichts und ist nirgends eingebaut.** Kein Aufruf von `versorgung_book`, keine Migration, kein Stichtag, keine Wirkung im
Spiel. `versorgung_since` ist auf jeder Karte NULL. Ungedeckter Bedarf ist ein Mess- und Buchungswert.

## 1. Neue Funktionen

| Funktion | Datei | Inhalt |
| --- | --- | --- |
| `versorgungStichtag(karte)` | `src/lib/versorgung.server.ts` | liest den Schalter |
| `versorgungVorbereiten({ id, input, nach, jetzt?, hoechstens? })` | ebenda | Schalter, Weltstand, Quarantäne, dann die nächsten Zeilen |
| `versorgungszeilen(…)` | `src/game/versorgung/versorgungszeilen.ts` | die nächsten fälligen Zeilen, rein und geprüft |
| `startzeile`, `tageszeile` | ebenda | Zeile des Anfangsbestands E9, Zeile eines Tages |
| `zeilenfehler(zeile, vorgängerin)` | ebenda | Spiegel von `versorgung_zeile_fehler` (0215) |
| `pruefeZeilen(rahmen, zeilen)` | ebenda | alle Zeilen eines Aufrufs |

Gerechnet wird nichts neu: Tage, Kette, Tagesgrenzen und E9 kommen aus `versorgungstag.ts`.

## 2. Schalter

`versorgungStichtag` ruft die Datenbankfunktion `versorgung_since(karte)` mit den Rechten des Servers auf. Die Karte steht in der
Dorfzeile. Im Code gibt es kein zweites Datum.

- **NULL:** Antwort `aus`, keine Zeile. Danach folgt keine weitere Abfrage und keine Rechnung.
- **Nicht lesbar oder kein Zeitpunkt:** Fehler. Er gilt weder als „aus“ noch als „an“.

## 3. So entstehen die Zeilen

1. `input` sind die Eingaben, die der Abgleich für die Steuer schon gelesen hat (`loadEconomyInput`). Beide rechnen dieselbe Welt.
2. Ohne gebuchten Stand (`nach` = null): Anfangsbestand E9 als Zeile `start` am Tag vor dem ersten Versorgungstag, dann ab dem ersten
   Dorftag, der nach dem Stichtag endet. Mit gebuchtem Stand: ab dem Folgetag, mit dessen Endbestand.
3. Je Aufruf höchstens 7 Tage wie bei der Steuer; `offen` nennt den Rest. Unvollendete Tage kommen nie vor.

`nach` ist Pflicht und kommt vom Aufrufer. Null heißt „noch nichts gebucht“, nicht „unbekannt“.

| Antwort | Bedeutung |
| --- | --- |
| `bereit` | mit `zeilen`, `nachTag`, `weltstand` (die Angaben für `versorgung_book`) und `offen` |
| `aus`, `kein_dorf`, `welt_veraltet`, `quarantaene`, `nichts_faellig` | keine Zeile; Namen und Bedeutung wie in P1 |
| Fehler | Schalter, Quarantäne oder Weltstand nicht lesbar, Dorf fehlt in einer Welt, ungültiger Stand, Zeile fällt durch die Prüfung |

## 4. Prüfungen vor der Buchung

- **Wie die Datenbank**, gleiche Reihenfolge und Meldungen: Vollständigkeit, ganze Zahlen, Kette, Erhaltung und Herkunft je Ware, keine
  negativen Bestände, Getreidegrenze, Bewohner + Waisen = Esser, Esser des Anfangsbestands, Größe des Belegs.
- **Dazu:** 1 bis 32 Zeilen, Tag des Anfangsbestands, Tagesende auf die Millisekunde, kein Anfangsbestand ohne ersten Tag, jeder Tag vollendet.
- **Was die Datenbank nicht prüft:** Monat, Verbrauchstage und Breibedarf von E9, Bedarf nach den Rationen, Regelfassung (`REGEL` = 1).

Ein Fehler verwirft alle Zeilen. Weltstand und Quarantäne prüft `versorgung_book` beim Buchen noch einmal unter der Dorfsperre; die
Prüfung hier spart nur vergebliche Rechnung. Die E9-Prüfung nutzt dieselbe Tabelle wie die Rechnung und **ersetzt P4 nicht**.

## 5. Gehört erst zu P3

**Nachtrag:** P3 ist umgesetzt, siehe `docs/ft3-3-p3-kassenabgleich.md`. Dieses Dokument beschreibt den Stand von P2.

- **Letzten Stand lesen.** Der Server darf `versorgung_tage` nicht lesen. Nötig ist eine Funktion, die Tag, Getreide, Mehl und Käse des
  letzten gebuchten Tags liefert: eigene Migration, eigene Freigabe.
- Einbau in den Kassenabgleich nach Hochzeits- und Steuerbuchung, mit eigenem Fehlerbereich.
- Aufruf von `versorgung_book` und Umgang mit seinen Antworten.

**Abgesichert (27.12.2026, [P3](ft3-3-p3-kassenabgleich.md), Abschnitt 5):** Wird eine Karte abgeschaltet und später mit einem späteren Stichtag wieder eingeschaltet, lägen
gebuchte Tage vor dem neuen ersten Tag. P2 bricht dann mit einem Fehler ab, statt eine Regel zu erfinden.

Das zulässige Aktivierungsfenster prüft P2 nicht; es gilt für die Migration, die einen Stichtag setzt.

## 6. Tests

| Verlangter Fall | Test |
| --- | --- |
| Schalter NULL: keine Zeile, keine Buchungsaktion | S1; nach jedem Datenbanktest ist die Tabelle leer |
| Aktiver Schalter, Zeilen wie das P1-Schema | S3, Z1, Z2; P1-Test B1a |
| Anfangsbestand, erster Tag | Abschnitt „Anfangsbestand und erster Versorgungstag“, Z1 |
| Tageskette, Tagesgrenzen, Nachholen | Abschnitt „Tageskette und Tagesgrenzen“ |
| Erhaltung, nichts negativ | aus den Zeilen nachgerechnet, ohne die Prüfung des Moduls |
| Quarantäne und Aufholen | Q1 |
| Gründungsmonate, Siedlungstypen | zwölf Monate × drei Typen; größtes und stillstes Dorf je Typ |
| Gäste, Waisen, Abwesende, Mangel ohne Wirkung | Abschnitt „Zeilen aus wirklichen Dörfern“ |
| Veralteter Weltstand, fehlende Voraussetzungen | W1, W2, S2, Abschnitt „Prüfung vor der Buchung“ |
| Nicht verdrahtet, kein Aufruf der Buchung | letzter Test in `versorgungszeilen.test.ts` |

Zwei Wächtertests in `versorgung.test.ts` verboten bis dahin jede Nutzung des Schalters und des Kerns außerhalb des Ordners. Sie erlauben jetzt
genau `versorgung.server.ts` den Schalter und verlangen, dass niemand dieses Modul benutzt. Buchung, Prüfung und Tabelle bleiben verboten.

`src/game/versorgung/versorgungszeilen.test.ts` (13, ohne Datenbank), `src/lib/ft3-3-p2.pg.test.ts` (9, vollständiges Schema). Z2 vergleicht über
200 verfälschte Zeilen wörtlich mit der Datenbank. B1a zeigt, dass P2 genau die Zeilen baut, die die P1-Tests in ihrer Wegwerfdatenbank buchen.

**Einmalige Rechnung** (lokal, Export der echten Karte vom 21.12.2026, angenommener Stichtag 10 Tage davor): 89 Dörfer, 890 Versorgungstage,
alle Zeilen gültig, Einwohner an jedem Tag wie in der Steuer. Mit leerem Zwischenspeicher brauchten zehn Tage eines Dorfs im Median 0,2 s,
höchstens 1,4 s. Das ist keine Aussage über die Produktion.
