# Zwillingsbau: +1 Wohlstand

Stand 31.12.2026, umgesetzt in PR #293. **Nicht aktiv:** Der Schalter ist aus (`PLATZTAUSCH_SINCE = null`). Merge, Migration, Stichtag, Veröffentlichung und Aktivierung brauchen je eine eigene Freigabe von Stephan. Vorgeschichte: [zwillingsbau-absicherung.md](zwillingsbau-absicherung.md).

## Entscheidung von Stephan (31.12.2026)

1. Jeder **neue, fertige** Zwillingsbau bringt jedem der beiden Partnerdörfer **einen Wohlstandspunkt**. Das gilt für alle drei Bauarten und ersetzt bei neuen Bauten die 5 % Wachstum.
2. Der Punkt zählt **über 100 hinaus**.
3. Der Meister (P2-B10) behält seinen eigenen Punkt. Beides wird **addiert**, ohne gemeinsame Obergrenze von 101.
4. **Alles andere endet weiter bei 100.** Die Ausnahme gilt nur für Meister und Zwillingsbauten.
5. Bauten, die am Stichtag **schon fertig** sind, bekommen keinen nachträglichen Punkt und behalten ihre bisherige Wirkung.

## Umsetzung

| Stelle | Was sie tut |
| --- | --- |
| `zwillingsplatz.ts` `zwillingsPunkte` | zählt die neuen Bauten eines Dorfs, die zu diesem Zeitpunkt stehen. Dieselbe Bedingung wie auf der Karte |
| `prosperity.ts` `prosperityAt` | alles Übrige, endet wie bisher bei 100 |
| `prosperity.ts` `wohlstandAt` | `prosperityAt` plus Zwillingspunkte. **Nur diesen Wert** lesen Steuer, Stand der Bewohner, Häuser und Anzeige |
| `prosperity.ts` `sharesFromProsperity` | rechnet auch über 100 weiter. Bis 100 gleich wie bisher |
| `world.ts` `twinHours` | 5 % Wachstum nur noch für Bauten nach alter Regel |
| `Game.tsx` | Zahl zeigt den vollen Wert, Balken enden bei 100 Prozent |
| `lang/zwillingsbau.ts` | Texte in acht Sprachen, sichtbar erst ab dem Stichtag |

Keine Datenbankänderung: Die Steuer rechnet der Server in TypeScript.

## Tests

- **`zwilling-wohlstand.test.ts`:** null bis drei Bauten bei Grundwert 40, 98,5, 99,5 und 100 · Punkt erst ab Fertigstellung, für beide Dörfer, einzeln je Bau · alter Bau behält Wachstum ohne Punkt · Partner gelöscht · ohne Stichtag kein Punkt · alles Übrige zusammen höchstens 100 in jeder Satzung · kein Haus zahlt weniger · Steuer, Stand und Anzeige mit demselben Wert · Haushalte und frühere Steuertage gleich. Ein Suchlauf stellt sicher, dass keine Stelle im Spiel den Wert ohne die Punkte liest.
- **`zwillingsbau.test.ts`:** kein Wachstum durch neue Bauten; ohne Kopplung an 121 Tagen in drei Dorfpaaren dieselben Wohnungen und Haushalte wie ohne den Bau, bei höherer Steuer.
- **Mit Nahrungskopplung:** 36 Dorfläufe über je 60 Tage, drei Lagen, Gründung im Januar und im September ([Werte](validierung/zwilling-wohlstand-null-grenze.csv)). An keinem der 2.160 Dorftage weniger Haushalte als ohne den Bau, kein Mangel, 68 bis 526 Mark mehr Steuer je Dorf, im Mittel 250. Dazu bucht `zwilling-versorgung.pg.test.ts` echte Tage in PostgreSQL und vergleicht jeden Tag streng mit dem Dorf ohne Bau.

### Zusammen mit dem Meister

Der Meister steht noch nicht auf `main`, sondern in PR #291. Beides wurde in einer Wegwerfkopie zusammengeführt und getestet: null bis drei Bauten mit und ohne Meister, in allen vier Satzungen und drei Einwohnerzahlen. **Jeder bringt genau einen Punkt, ein Meister mit drei neuen Bauten erreicht 104.** Vor dem Zeitpunkt des Meisters zählen nur die Zwillingspunkte über 100.

Wer als Zweites gemergt wird, muss angepasst werden:

1. Konflikt in `prosperity.ts`: `prosperityAt` aus #291 nehmen (mit Meister), `wohlstandAt` und `sharesFromProsperity` aus #293. Die Grenze 101 (`WOHLSTAND_MAX`) entfällt.
2. Konflikt in `economy.ts`: beide Importe, `wohlstandAt` statt `prosperityAt`.
3. Danach [`zwilling-mit-meister.patch`](vorbereitung/zwilling-mit-meister.patch) anwenden: Kommentare, Tests und acht Texte, die den Meister heute „den einzigen“ Punkt über 100 nennen, dazu der gemeinsame Test `meister-zwilling.test.ts`.
4. **Tor 7 in `client-protocol.ts` ist doppelt vergeben:** `main` nutzt es seit den Dorffragen, #291 für den Meister. Der Meister braucht die nächste freie Nummer.

An PR #291 wurde nichts geändert.

---

# Prüfung vor der Entscheidung

Stand vor der Entscheidung. „Heute“ meint die Regel ohne den Punkt.

## 1. Trägt ein Wert über 100?

**Technisch ja, und eng auf den Zwillingsbau begrenzbar. Zwei Punkte waren vorher zu entscheiden:**

- **Widerspruch zu P2-B10.** Dort gilt: „Nur dieser Punkt [des Meisters] darf den Wohlstand von 100 auf 101 heben.“ Eine Ausnahme für den Zwillingsbau ändert diesen Beschluss.
- **101 ist nicht das Ende.** Je Bau ein Punkt heißt 100 + Zahl der Bauten, mit Meister noch einer mehr. Drei Bauten und ein Meister ergeben 104.

### Wo die Grenze heute sitzt

| Stelle | Was sie tut | Nötige Änderung |
| --- | --- | --- |
| `prosperity.ts` `prosperityAt` | kürzt die Summe aller Wirkungen auf 100 | alles Übrige weiter bei 100 enden lassen, danach die Zwillingspunkte addieren |
| `prosperity.ts` `sharesFromProsperity` | kürzt noch einmal auf 100, bevor die Steuer rechnet | Grenze mitziehen. **Sonst zeigt das Spiel 101 und zahlt für 100** |
| `Game.tsx`, zwei Balken in der Kopfleiste | Höhe und Breite in Prozent des Werts | bei 100 Prozent Balken enden, die Zahl zeigt 101. `ui2/DorfPanel` begrenzt schon |
| `civicWealth`, `estateShares` und `village_civic_wealth` in der Datenbank | eigener Wert für Mitgift, Hochzeiten und alte Steuertage | **keine**, liest den neuen Wert nicht |

### Wer den Wert liest

- **Betroffen:** Tagessteuer, Stand der Bewohner (Fachleute, Wohlhabende), Aussehen der Häuser, Wohlstandsbalken. Aus der höheren Steuer folgt ein höherer Stiftungspreis (sieben Tagessteuern).
- **Nicht betroffen:** Rang, Haushalte, Wohnplätze, Zuzug, Nahrung, Krankheit, Mitgift, Hochzeiten, Baustoffe.
- **Datenbank:** keine zusätzliche Änderung. Die Steuer rechnet der Server in TypeScript.

### Rutschen andere Wirkungen mit über 100?

Nein, wenn erst gekürzt und dann addiert wird. Genau so baut PR #291 den Punkt des Meisters. Würde man nur die Zahl 100 hochsetzen, kämen Spital, Waage, Universität und Einwohnerzahl mit darüber.

### Bringt der Schritt über 100 etwas?

Ja. Modelldörfer mit „Regelmäßig“, der Wert von Hand auf 100 bis 110 gesetzt ([Werte](validierung/zwilling-wohlstand-101.csv), [Patch](validierung/zwilling-101.patch), anzuwenden nach dem Patch aus Abschnitt 6):

| Tag | Einwohner | Tagessteuer bei 100 | 100→101 | 101→102 | 102→103 |
| --- | --- | --- | --- | --- | --- |
| 400 | 2.162–2.367 | 4.398–4.934 | 34–50 | 16–46 | 20–40 |
| 500 | 2.604–2.789 | 5.338–5.816 | 40–53 | 35–53 | 27–49 |
| 600 | 2.881–3.101 | 5.874–6.449 | 40–60 | 35–65 | 30–51 |
| 650 | 3.026–3.293 | 6.154–6.853 | 47–65 | 38–67 | 30–54 |

- Alle Angaben in Mark am Tag. Kein Schritt war wirkungslos, kein Haus zahlte weniger.
- **Von selbst erreichte in diesen Läufen kein Dorf 100.** An Tag 650 standen sie bei 93 bis 96. Die Ausnahme zählt also erst sehr spät.
- Die Rechnung trägt bis etwa 118 Punkte. Danach gäbe es keine einfachen Leute mehr. So viele Bauten hat kein Dorf.

### Bleibt 101 stehen?

- **Ja.** Der Wert wird nirgends gespeichert, sondern jedes Mal neu gerechnet. Es gibt keine spätere Stelle, die ihn zurücksetzt, wenn beide Kürzungen angepasst sind.
- Sinkt die Einwohnerzahl, sinkt der Grundwert wie heute. Der Punkt selbst bleibt.
- Der Wert ist nicht ganzzahlig, etwa 96,1. Die Anzeige rundet.
- **Ausnahme:** Wird das Partnerdorf gelöscht, fällt der Punkt weg. Heute endet dann auch der Wachstumsbonus. Gebuchte Steuertage bleiben.

## 2. Die drei Bauarten

**Alle drei wirken heute gleich:** 5 % Wachstum für beide Dörfer. Der Code fragt dabei nicht nach der Bauart.

| Bau | Preis je Dorf | Bild | Weitere Wirkung |
| --- | --- | --- | --- |
| Torhaus | 200 Mark | Torhaus | keine |
| Glockenturm | 250 Mark | Kirche | Kirchgang und Stellen auf der Karte |
| Gemeinsames Markthaus | 300 Mark | Markthalle | Stellen auf der Karte |

Die Stellen gehen nur an das Dorf, das näher am Bau liegt, und bringen keine Steuer. Gemessen ohne Wachstumsbonus, je 36 Dorfläufe über 60 Tage mit Nahrungskopplung: Haushalte, Steuer und alle Vorräte sind bei allen drei an jedem Tag gleich denen ohne Bau ([Torhaus und Glockenturm](validierung/zwilling-bauarten.csv); Markthaus in Abschnitt 6 der Vorgeschichte).

**Zurückverdient nach so vielen Tagen** (Modell, drei Lagen, zwei Spielweisen):

| Bau fertig an Tag | 200 Mark | 250 Mark | 300 Mark |
| --- | --- | --- | --- |
| 60 | 41–52 | 46–57 | 50–64 |
| 173 | 16–29 | 20–31 | 24–33 |
| 400 | 6–10 | 7–12 | 8–15 |

- **Ein Gegenwert ist bei allen drei da.** Er ist eher zu gut als zu schwach: Der Meister kostet für denselben Punkt 2.400 Mark und braucht 80 bis 132 Tage.
- Tag 173 ist realistischer als Tag 60. Zwillingsort wird ein Paar erst, wenn sich die Ortsränder berühren: im Modell bei 40 Feldern Abstand nach 173 bis 183 Tagen, bei 60 Feldern nach 553 bis 567.
- **Schwäche:** Bei gleicher Wirkung ist das Torhaus immer der beste Kauf. Glockenturm und Markthaus wären nur teurer. Das ist heute schon so. Der Grundsatz „keine gleichwertige billigere Option“ nennt nur kostenlose Optionen, verletzt ist er also nicht. Preise bleiben auftragsgemäß unverändert.

## 3. Mehrere Bauten

- **Ein Bau je Partnerdorf.** Mehr lässt die Datenbank nicht zu (`twin_works`: eindeutig je Dorfpaar; der Partner muss dieselbe Bauart wählen). Mehrere Punkte brauchen also mehrere Partner.
- **Sie zählen zuverlässig einzeln.** Nachgerechnet mit einem Dorf und drei Partnern: ein Bau nach alter Regel gibt keinen Punkt, die beiden neuen geben je einen, jeweils ab ihrer Fertigstellung. Über 1.500 Tage ging kein Punkt verloren.
- **Keine Wechselwirkung** untereinander, die dagegen spricht. Der Wert der Punkte ist fast gleichmäßig (Tabelle oben).
- **Begrenzung nur durch die Karte.** Bei mindestens 40 Feldern Abstand haben rechnerisch etwa zwölf Nachbarn Platz, die ein großes Dorf berühren. Eine Grenze in der Regel gibt es nicht. Wie viele Zwillingsorte echte Dörfer haben, ist nicht geprüft.

## 4. Schon fertige Bauten

Die Trennung trägt. Sie ist im abgeschalteten Code von #293 schon vorhanden:

- `neueRegel` entscheidet aus den gebuchten Zahlungen und dem Stichtag. Das Ergebnis kann sich später nicht ändern.
- **Alt** (stand am Stichtag): behält 5 % Wachstum, kein Punkt.
- **Neu:** hat einen gespeicherten Bauplatz, bekommt den Punkt ab Fertigstellung und kein Wachstum. Nie beides.
- **Offene Folge:** Alte Bauten behalten einen Wachstumsbonus. Mit Nahrungskopplung kann er denselben Rückstand auslösen wie bisher gemessen. Das gehört zur [Frage der übrigen Boni](wachstumsboni-tagesgrenze.md).

## 5. Alternativen für die Grenze

| | Regel | Folge |
| --- | --- | --- |
| **1, so entschieden** | Meister und jeder neue Zwillingsbau zählen über 100 hinaus, alles andere endet bei 100 | jeder Kauf wirkt immer. Höchstwert 100 + Meister + Zahl der Bauten. P2-B10 wird ergänzt |
| **2** | gemeinsame Obergrenze 101 | P2-B10 bleibt fast unverändert. Bei 100 wirkt nur einer: Mit Meister ist der Zwillingsbau wertlos, ebenso jeder zweite Bau |
| **3** | Zwillingsbau endet bei 100 | P2-B10 bleibt. Ein Bau bei 100 wäre wirkungslos und müsste gesperrt werden. Auch das gemeinsam zahlende Partnerdorf wäre dann blockiert |

2 und 3 verletzen im Spätspiel den Grundsatz „Jede Ausgabe braucht einen Gegenwert“ oder brauchen eine Verkaufssperre.

## 6. Aufwand und Tests

**Klein**, rund ein halbes Dutzend Dateien, keine zusätzliche Migration:

1. Punkt aus den fertigen neuen Bauten ableiten. `prosperityAt` kennt nur das eigene Dorf, die Fertigstellung hängt aber auch vom Partner ab. Sie muss an allen drei Stellen ankommen: Steuer, Stand der Bewohner, Anzeige. Am sichersten als Pflichtangabe, damit keine Stelle sie vergessen kann.
2. Beide Kürzungen, zwei Balken, 5 % Wachstum nur noch für alte Bauten.
3. Texte in acht Sprachen: Kaufknopf und Anleitung.

**Tests:** Grundwert 98,5 / 99,5 / 100 mit null bis drei Bauten, mit und ohne Meister · nichts anderes über 100 · Punkt erst ab Fertigstellung und für beide Dörfer · alt gegen neu am Stichtag, nie beides · Partner gelöscht · Server und Anzeige rechnen gleich · gebuchte und nachgeholte Tage davor unverändert · Haushalte und Vorräte Tag für Tag gleich (36 Läufe mit, 36 ohne Kopplung) · kein Haus zahlt weniger.

**Reihenfolge:** PR #291 ändert dieselben Zeilen in `prosperity.ts` und die Balken. Am einfachsten zuerst #291, dann die neue Regel darauf. Zwischen beiden Branches gibt es schon heute Konflikte in vier Dateien (`AGENTS.md`, `Game.tsx`, `client-protocol` samt Test) und in `docs/ft2-5.md`.

## Grenzen der Prüfung

- Nur Modelldörfer, keine Produktionsdaten.
- Die Werte über 100 sind von Hand gesetzt, weil kein Lauf 100 von selbst erreicht.
- In 24 der 36 gekoppelten Läufe liegen die Dörfer 26 Felder auseinander. Neue Dörfer brauchen mindestens 40. Diese Fälle sind also enger als im Spiel möglich.
