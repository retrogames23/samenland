# Warum Bauten Haushalte kosten – Ursache und Lösungsvorschlag

Stand 31.12.2026. Abschnitte 1 bis 3 gemessen auf `70ef8659`, Abschnitt 6 mit dem Skript `scripts/platztausch/messung.ts` auf dem Stand dieses PRs.

**Stand der Entscheidung:** Beschlossen ist die Grenze null und der Ausgleich durch zusätzliche Siedlungsfläche ([Beschlussregister](wirtschaft-beschlussregister.md)): Kein Kauf darf an irgendeinem Tag gegenüber demselben Dorf ohne diesen Kauf einen Haushalt kosten. Der Platztausch (Lösung B) ist **keine freigegebene Produktregel**. Er wurde zur unabhängigen Prüfung in einem eigenen PR bereitgestellt (#293) und ist abgeschaltet. Beschlossen ist außerdem (Stephan, 31.12.2026): Ein Zwillingsbau darf nie ein stehendes Haus verdrängen (Abschnitt 6.4). Stichtag, Merge und Veröffentlichung sind nicht freigegeben. Im Spiel ist nichts geändert.

## 1. Ergebnis

- **Kein stehendes Haus geht verloren.** Der Spieler darf nur auf freie Felder bauen.
- **Verloren geht ein künftiger Hausplatz.** Der Dorfplan legt früh fest, wo später Häuser stehen. Das sieht der Spieler nicht. Baut er dort, fehlt das Haus, sobald es an der Reihe wäre.
- **Der Plan ersetzt den Platz schon heute, aber zu spät.** Junge Dörfer bebauen jeden Platz, den sie haben. Ersatz entsteht erst, wenn Bauland übrig ist.
- **Es liegt nicht am Bau, sondern am Ort.** Zwei Bauten ohne eigene Wirkung auf die Haushalte zeigen dasselbe Muster.

## 2. Messung

Dasselbe Dorf mit und ohne einen Bau, jeden Tag verglichen. Kornland, Hügelland und Küste, Kauf an Tag 5 bis 200, 20 zufällige erlaubte Felder je Fall, 90 Tage.

| Bau | Fälle | davon mit Verlust | größter Verlust | längste Dauer |
| --- | --- | --- | --- | --- |
| Steingrube (1 Feld) | 420 | 28 (7 %) | 2 Haushalte | 77 Tage |
| Universität (4 Felder) | 420 | 102 (24 %) | 5 Haushalte | 90 Tage, Ende der Messung |

- **Auf Feldern ohne Hausplatz: kein einziger Verlust.** Steingrube 339 Fälle, Universität 44 Fälle der zweiten Messung.
- **Am häufigsten betroffen sind junge Dörfer,** bei vier Feldern an Tag 5 und 15 rund die Hälfte der Plätze. An Tag 200 traf es nur noch die Küste, 5 von 20 Fällen für höchstens 4 Tage.
- **Ganzes Dorf mit 22 Bauten an zufälligen Plätzen:** an den 13 verglichenen Tagen bis zu 9 Wohnungen weniger als mit Platztausch (Küste, Tag 250: 506 statt 515). An Tag 160 und 295 kein Unterschied.
- Die Kaufwirkungsmatrix setzt Bauten automatisch und nicht wie ein Spieler. Ihre „1 bis 4 Haushalte“ sind deshalb nur ein Anhaltspunkt.

## 3. Lösungen

| | A: Hinweis beim Platzieren | B: Platztausch | C: Hausplätze sperren |
| --- | --- | --- | --- |
| Was geschieht | Die Vorschau zeigt „Hier entsteht später ein Haus“ | Der Hausplatz zieht auf das nächste Feld um, das sonst Acker oder Garten würde | Dort darf nicht gebaut werden |
| Grenze null | nein, der Spieler kann es trotzdem tun | in 167 von 168 Fällen | ja, soweit gemessen |
| Freiheit beim Bauen | bleibt | bleibt | sinkt: an Tag 5 blieben für vier Felder nur 6 bis 13 Plätze, für ein Feld 71 bis 89 |
| Beschluss „zusätzliche Siedlungsfläche“ | nein | **ja** | nein |

**Zur Prüfung gebaut: B.** Die Zahl 167 von 168 stammt vom ersten Prototyp ([Werte](validierung/hausplatz_2026-12-31.csv), ohne Skript im Repository). Das Ergebnis der heutigen Fassung steht in Abschnitt 6.

## 4. Bestehende Dörfer

Der Tausch gilt nur für Bauten **ab einem Stichtag**, den Stephan noch nicht festgelegt hat. So bleibt jede vergangene Steuer und jedes stehende Haus unverändert. Frühere Verluste gleichen sich wie heute von selbst aus.

Eine Migration ist nicht nötig, weil Haushalte und Steuer nur auf dem Server in TypeScript gerechnet werden.

## 5. Regel

Belegt ein gekaufter oder umgesetzter Bau, ein Gemeindebau, ein Zwillingsbau oder ein Bau des Nachbardorfs einen künftigen Hausplatz, zieht dieser um:

1. auf das nächste offene Feld am Weg (Garten oder freies Land), das rechtzeitig erschlossen ist;
2. sonst auf den Platz eines Hauses, das später an der Reihe ist, und dieses zieht seinerseits weiter;
3. sonst auf das Feld in Reichweite, das als Nächstes einen Weg bekommt. Das Haus steht rechtzeitig und wartet dort auf den Weg;
4. nur wenn es auch das nicht gibt, kommt das Haus später. In keinem gemessenen Fall fehlte deshalb ein Haushalt.

Der Hausplatz behält seine Stelle in der Baureihenfolge, seine Hausart, die Größe seiner Familien sowie Brände und Hochwasser seines ersten Platzes. Stehende Häuser bewegen sich nicht. Ausgeschlossen sind Felder von Mark und Handelsstraßen, Felder jenseits der Grenze zum Nachbardorf und Ausweichplätze verdrängter Wahrzeichen (Mühle, Molkerei).

## 6. Umsetzung und Messung

**Abgeschaltet** (`PLATZTAUSCH_SINCE = null`): `src/game/platztausch.ts`, `planTausch` in `src/game/world.ts`. Ohne Stichtag rechnet jedes Dorf wie bisher.

**Nachrechnen** (rund 9 Minuten auf 4 Kernen, nur Modelldörfer):

```bash
npx tsx scripts/platztausch/messung.ts --pruefe
```

Jede Ergebnisdatei trägt die Prüfsumme des Skripts samt Kaufliste; ein Test schlägt an, wenn beide nicht mehr zusammenpassen. Jeder Fall wird mit und ohne Platztausch gerechnet.

### 6.1 Käufe in jungen Dörfern

464 Käufe der Universität (4 Felder) an Tag 1, 3, 5 und 10 in drei Lagen, jeder der 60 folgenden Tage ([je Kauf](validierung/platztausch-kaeufe.csv), [je Tag mit Abweichung](validierung/platztausch-tage.csv)).

| | Heute | Geprüfte Fassung `3583ef55` | Jetzt |
| --- | --- | --- | --- |
| Käufe, nach denen eine Wohnung fehlt | 225 | 3 | **0** |
| Käufe, nach denen ein bewohnter Haushalt fehlt | 229 | 12 | **0** |
| größter Verlust, längste Dauer | 4 Wohnungen, 53 Tage | 1 Wohnung, 2 Tage | **keiner** |

Mit Platztausch hat das Dorf nach jedem Kauf an jedem Tag genau so viele Haushalte wie ohne ihn, auch nie mehr. Gerechnet sind dort 463 Käufe: Ein Feld (Kornland, Tag 10, Abstand 4/−2) ist nicht mehr zu haben, weil schon ein umgezogenes Haus darauf steht.

**Ursachen, jeweils durch den Gegenlauf mit genau dieser Änderung belegt:**

| Fälle | Ursache | Lösung |
| --- | --- | --- |
| 3 Restfälle (Hügelland Tag 1, −2/0; Kornland Tag 3 und 5, −5/−1) | Kein freies Feld hatte rechtzeitig einen Weg. Das Haus wartete auf den Weg | Es steht rechtzeitig auf dem Feld in Reichweite, das als Nächstes einen Weg bekommt. Keine Sperrung von Bauplätzen |
| 8 der 9 Fälle mit weniger Bewohnten | Der Bau verdrängt die Backstube (−2/2). An ihrem Ausweichplatz rückte sie in der Reihenfolge der Haushalte nach vorn und zählte schon als bewohnt, während sie noch gebaut wurde. 4 dieser Fälle gibt es auch heute | Sie behält ihre Stelle in der Reihenfolge |
| 1 der 9 Fälle (Kornland Tag 10, −6/−4) | Das umgezogene Haus stand in einem Brand, der seinen ersten Platz nicht getroffen hätte | Es teilt Brände und Hochwasser mit seinem ersten Platz |

Weder Reisende noch Zuzug waren die Ursache: „verreist“ ist an allen diesen Tagen gleich.

### 6.2 Ganzes Dorf

4 Läufe mit allen Bauten an zufälligen Plätzen, je 10 Zeitpunkte bis Tag 295 ([Werte](validierung/platztausch-dorf.csv)). „Unberührt“ ist dasselbe Dorf, dessen Bauten weit außerhalb stehen.

**Haushalte:** mit Platztausch an allen 40 Punkten gleich viele wie unberührt, heute bis zu 5 weniger.

**Der Messpunkt mit 2 Haushalten mehr (Küste, Tag 200) war ein Fehler der Messung.** Im Vergleichsdorf überlappten sich zwei Bauten außerhalb. Das Spiel setzte deshalb das Theater ab Tag 136 selbst in den Ort, auf ein Haus mit 2 Haushalten. Das Skript setzt die Bauten jetzt mit Abstand und bricht ab, wenn einer im Ort steht.

**Steuer:**

| Steuer mit Platztausch | niedriger | gleich | höher | Spanne |
| --- | --- | --- | --- | --- |
| gegen heute, geprüfte Fassung | 14 | 6 | 20 | −2,1 % bis +10 % |
| gegen heute, jetzt | 10 | 8 | 22 | −2,1 % bis +8 % |
| gegen unberührt, geprüfte Fassung (falsches Vergleichsdorf) | 25 | 6 | 9 | −1,7 % bis +1,7 % |
| gegen unberührt, jetzt | 31 | 7 | 2 | −1,8 % bis +0,3 % |

Das Skript zerlegt jede Differenz Haushalt für Haushalt. Die Teile ergeben zusammen immer die ganze Differenz. Summen über alle 40 Punkte, in Mark:

| Teil | gegen heute | gegen unberührt |
| --- | --- | --- |
| andere Haushalte bewohnt | −9 | 0 |
| Stand der Familie (wird aus dem Feld gewürfelt) | 0 | **−167** |
| Gesinde (Scheune neben dem Hof) | 0 | −34 |
| Anteile der Stände im ganzen Dorf | +1 | −5 |
| Familiengröße, Hausart | 0 | 0 |
| Rest: Krankheit, Handel, Rundung | +8 | −3 |
| **Summe** | **0** | **−209** |

- **Gegen heute** wohnen andere Haushalte im Dorf: Fehlt heute ein Haus, füllt der Plan später mit anderen Häusern auf, deren Größe und Stand anders sind. An einzelnen Punkten macht das bis zu 28 Mark in beide Richtungen aus; in der Summe hebt es sich auf.
- **Gegen unberührt** ist der Stand der größte Teil. Das Spiel würfelt ihn fest aus dem Feld des Hauses. Ein umgezogenes Haus steht auf einem anderen Feld und kann reicher oder ärmer sein.
- **Berichtigt:** Die vorige Fassung nannte −11 und −220 Mark und an Tag 250 eine andere verreiste Familie. Das war ein Fehler des Messskripts (Abschnitt 6.4). Es sind dieselben Familien.
- **Berufe sind keine Ursache:** Die Steuer liest sie nicht.
- **Nicht belegt:** warum der Stand in diesen Läufen überwiegend sinkt. Vier Läufe reichen nicht, um Zufall von einer festen Richtung zu trennen. Die Posten „Anteile“ und „Rest“ sind nicht weiter zerlegt.

Die Steuerregel ist unverändert. Nähme ein umgezogenes Haus auch seinen Stand mit, fiele der größte Posten weg. Das ist nicht gebaut.

### 6.3 Versorgungstage und Schonfrist

14 Käufe auf Hausplätzen in einem gekoppelten Modelldorf: 45 Tage Schonfrist, Anfangsbestand, danach 100 gerechnete Tage mit Ernte, Bedarf und Zuzug. Gründung im Januar und im September; im Herbst begrenzt die Nahrung den Zuzug an rund 75 Tagen ([Werte](validierung/platztausch-versorgung.csv)).

- **Mit Platztausch an keinem Tag ein Haushalt Unterschied.** Heute fehlt in 7 der 14 Fälle zeitweise einer, höchstens 6.
- **Dabei fand sich ein weiterer Fehler:** Das umgezogene Haus bekam eine Familie anderer Größe. Dadurch änderte sich der Bedarf, und im Herbst fehlte an 4 Tagen ein Haushalt. Es behält jetzt seine Familiengröße. Steht der Bau weit außerhalb, gibt es keine Abweichung.
- **Felder:** Bau und umgezogenes Haus kosten zusammen bis zu 6 Felder, heute bis zu 12. In diesen Fällen änderte das keinen Haushalt.

### 6.4 Zwillingsbauten

**Produktentscheidung von Stephan, 31.12.2026:** Bei einem Zwillingsbau darf ein bereits stehendes Haus niemals weichen. Der Bau bekommt stattdessen einen anderen geeigneten Platz. Gibt es keinen, wird er nicht gebaut.

**Bisher** hatte der gemeinsame Bau einen festen Platz: zwei Felder neben der Mitte der gemeinsamen Straße, ohne jede Prüfung. Was dort stand, verschwand.

**Jetzt** (`src/game/zwillingsplatz.ts`, derselbe abgeschaltete Schalter wie der Platztausch):

1. Der Platz wird bestimmt, sobald die erste Hälfte bezahlt ist, und ist von da an vergeben. Kein Haus, Kaufbau, Wahrzeichen und keine Burg kommt mehr darauf.
2. Zuerst zählt der bisherige Platz. Ist er nicht geeignet, folgt der nächste entlang der gemeinsamen Straße, auf beiden Seiten.
3. Geeignet ist nur Bauland neben einem trockenen Stück der Straße, auf dem nichts steht außer Acker, Weide oder Garten. Ausgeschlossen sind Straßen, Bauten samt Abstand, Teiche, Burgen, Naturwunder, der Dorfplatz und die Mark, Plätze von Wahrzeichen und jedes Haus eines Dorfplans.
4. Ein künftiger Hausplatz darunter zieht um wie bei jedem Kauf (Abschnitt 5).
5. Gibt es keinen Platz, bietet das Spiel die Zahlung nicht an und sagt es. Der Bau steht dann nirgends.
6. Ein Bau, der am Stichtag schon steht, bleibt, wo er ist.

Dass der Platz schon mit der ersten Hälfte vergeben ist und die Suche der Straße folgt, sind technische Festlegungen, keine Beschlüsse.

**Messung** ([Werte](validierung/platztausch-zwilling.csv)): 180 Fälle in drei Lagen und zehn Abständen, je 14 Zeitpunkte über 100 Tage, beide Dörfer. Verglichen wird mit derselben Welt samt Wachstumsbonus, in der für den Bau kein Platz frei ist.

| | Fälle | an der alten Stelle steht ein Haus | Bau steht jetzt woanders | Abweichungen bei Wohnungen oder bewohnten Haushalten |
| --- | --- | --- | --- | --- |
| Abstand ab 40 Feldern (im Spiel vorgeschrieben) | 54 | 0 | 12 | **0** |
| Abstand 13 bis 27 Felder (nur Modell) | 126 | 36 | 60 | **0** |

- Die Abstände unter 40 Feldern gibt es bei neuen Dörfern nicht. Sie sind gerechnet, weil dort Häuser an der Straße stehen.
- In allen 180 Fällen fand sich ein Platz. Dass keiner da ist, prüft ein eigener Test.
- Der Wachstumsbonus des Baus ist unverändert.

**Einzeln geprüft** (`src/game/zwillingsbau.test.ts`): fünf Dorfpaare, bei denen heute ein Haus verschwindet. Das Haus bleibt samt Familien, Alter und Beruf der Bewohner; auch kein anderes Haus weicht. Dazu: kein Platz, Vergabe ab der ersten Hälfte, Stichtag während der Bauzeit, Zusammenspiel mit Kaufbau und Burg.

**Beim Prüfen gefunden und behoben:**

- **Burg:** Ein umziehender Hausplatz mied Burgfelder. Eine später gebaute Burg hätte ihn damit nachträglich verschoben. Burgen ändern die Rechnung jetzt nicht mehr, wie beschlossen.
- **Messskript:** Es schaltete die Regel im selben Prozess um, und ein Zwischenspeicher (welche Familie verreist ist) behielt den alten Stand. Jetzt wird beim Umschalten alles vergessen. Im Spiel wechselt der Schalter nie in einem Prozess.

## 7. Offen

1. **Zwillingsbau:** Lösungsvorschlag für Zahlung, festen Platz und Übergang: [Bericht](zwillingsbau-absicherung.md), nicht umgesetzt. Vorher darf kein Stichtag gesetzt werden.
   - **Browser und Steuerberechnung können verschiedene Plätze errechnen,** wenn ein Gebäude umgesetzt wurde (am 31.12.2026 nachgewiesen).
   - **Der Server lehnt eine Zahlung ohne Platz nicht ab.** Nur das Spiel im Browser tut es. Wer sie umgeht, zahlt für einen Bau, der nicht steht, und bekommt trotzdem den Wachstumsbonus. Eine Sperre in der Datenbank bräuchte eine Migration.
   - **Zahlung vor dem Stichtag, Fertigstellung danach:** Findet sich dann kein Platz, ist bezahlt, aber nicht gebaut.
   - **Zahlt der Partner nie,** bleibt der Platz trotzdem vergeben.
   - **Der Platz wird berechnet, nicht gespeichert.** Wird ein drittes Dorf gelöscht, kann er sich nachträglich ändern. Steht am neuen Platz inzwischen ein Haus, zeigt die Karte es dann an anderer Stelle. Der Sprung ist im Modell nachgewiesen; ein fester Platz braucht eine Migration.
   - **Gepflanzte Bäume** kennt die Rechnung nicht, wie bisher.
   - **Brunnen und Plätze an der Straßenmitte** liegen auf der Straße selbst und sind nicht Teil dieser Entscheidung. Bei 105 Dorfpaaren mit mindestens 40 Feldern Abstand stand dort nie ein Haus; in engeren Modellfällen schon.
   - **Das Aussehen** des verlegten Baus auf der Karte ist nicht geprüft.
2. **Echte Dörfer:** Alle Werte stammen aus Modelldörfern. Eine Prüfung mit Produktionsdaten braucht eine eigene Lesefreigabe.
3. **Versorgung bei sehr knapper Nahrung:** Ein Bau nimmt weiterhin Felder weg. Ob das in einem anderen Dorf einen Haushalt kostet, ist nicht ausgeschlossen, nur in 14 Fällen nicht eingetreten. An der Küste gab es an Tag 60 keinen passenden Hausplatz und damit keinen Fall.
4. **Steuer:** die überwiegende Richtung nach unten gegen das unberührte Dorf (Abschnitt 6.2).
5. **Häuser ohne Weg:** In den Restfällen steht ein Haus für einige Zeit ohne Weg. Wie das auf der Karte aussieht, ist nicht geprüft.
6. **Plätze:** Gemessen wurde an zufälligen erlaubten Plätzen. Spieler bauen anders.
7. **Alte Tabs:** Mit einem Stichtag braucht es ein Tor in `client-protocol.ts`, damit sie nicht andere Häuser zeigen als der Server.
8. Stichtag, Merge und Veröffentlichung sind nicht freigegeben.
