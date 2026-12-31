# Zwillingsbau: Zahlung, fester Platz und Übergang – Architektur- und Entscheidungsbericht

Stand 31.12.2026, zweite Fassung nach Stephans Entscheidungen, untersucht auf PR #293 (Spielcode `fe5867e3`). **Nur Bericht:** Nichts davon ist gebaut, es gibt keine Migration. Der Schalter bleibt aus (`PLATZTAUSCH_SINCE = null`). Umsetzung erst nach Freigabe durch Stephan.

## Verbindliche Entscheidungen von Stephan (31.12.2026)

1. **Platz:** Ein stehendes Haus weicht einem Zwillingsbau niemals. Der Bau bekommt einen anderen geeigneten Platz oder wird nicht gebaut.
2. **Bezahlte Hälfte ohne Platz:** Sie bleibt zunächst vorgemerkt. Wird innerhalb einer Frist kein Platz verfügbar, kommt der bezahlte Betrag vollständig zurück, auch bei voller Truhe ohne Verlust.
3. **Wachstumsbonus:** Er beginnt erst, wenn der Zwillingsbau tatsächlich steht. Laufende Boni fertiger Bauten bleiben unverändert.

Offen sind die Länge der Frist und die weiteren Fragen in Abschnitt 6.

## Kurzfassung

- **Datenbefund:** Im Spiel hat noch nie jemand eine Hälfte eines Zwillingsbaus bezahlt. Es gibt null offene Paare, null bezahlte Hälften und deshalb keine gemessene Wartezeit.
- **Fristempfehlung: 14 Tage ab dem Stichtag.** Sie stützt sich ersatzweise darauf, wie lange Spieler pausieren.
- **Platz und Zahlung:** Der Platz wird bei der ersten Zahlung gespeichert. Prüfung, Platz und Zahlung sind eine einzige Buchung.
- **Rückzahlung:** Sie liegt in einem eigenen Fach neben der Truhe. So geht nichts verloren und es entsteht kein zusätzliches Geld.
- **Einfacherer Weg:** Gilt die Zahlungssperre, bevor jemand zahlt, kann der Rückzahlungsfall gar nicht entstehen (Abschnitt 6, Frage 2).

## 1. Ist-Zustand und Fehlergefahr

### 1.1 Zahlungspfad

1. `Game.tsx` (`payWork`) fragt `zwillingsbauMoeglich` und schreibt dann **direkt** in `twin_works`.
2. Die Datenbank prüft: Besitzer (RLS), Preis, gleiches Werk wie der Partner, genug Geld, je Dorf und Partner eine Zahlung.

Sie prüft **nicht**: ob es einen Platz gibt, ob die Dörfer Zwillinge mit geschlossenem Bund sind und ob sie auf derselben Karte liegen. Alles außer dem Platz fehlt schon heute, unabhängig von diesem PR.

### 1.2 Nachgewiesene Fehler des berechneten Platzes

Modelldörfer im Kornland, Abstand 40 und 15 Felder, Lage relativ zum ersten Dorf:

| Fall | Abstand 40 | Abstand 15 |
| --- | --- | --- |
| Ein drittes Dorf hält die Kachel und wird später gelöscht | Platz springt von 18/−2 auf 22/2 | von 8/2 auf 7/−2 |
| Umgesetztes Gebäude auf der Kachel: Browser gegen Steuerberechnung | 18/−2 gegen 22/2 | 8/2 gegen 7/−2 |
| Eine Zeile mit etwas früherer Zeit wird erst nach der Zahlung sichtbar | springt von 22/2 auf 18/−2 | von 7/−2 auf 8/2 |
| Kauf auf den vergebenen Platz, am Browser vorbei | die Karte zeigt nur den Zwillingsbau, der Kauf ist unsichtbar | ebenso |
| Hälften vor dem Stichtag bezahlt, danach kein Platz | kein Bau, aber der Wachstumsbonus läuft | ebenso |

- **Zeile 2 ist ein Fehler dieses PRs,** den der letzte Bericht nicht nannte. Die Steuerberechnung lädt Umsetzungen bewusst nicht (`loadEconomyInput` ohne `moves`), der Browser schon. Die Aussage in `zwillingsplatz.ts`, jeder rechne den Platz gleich, stimmt deshalb nicht. Im Modell blieb die Zahl der Wohnungen gleich.
- **Zeile 3** entsteht im Betrieb, weil eine Buchung die Zeit ihres Transaktionsbeginns trägt, aber erst beim Abschluss sichtbar wird.

### 1.3 Die gefragten Einflüsse

| Einfluss | Heute | Mit gespeichertem Platz |
| --- | --- | --- |
| Drittes Dorf gelöscht | Platz springt (gemessen) | bleibt |
| Spätere Käufe und Straßen | werden herausgerechnet, außer sie tragen eine frühere Zeit | bleibt; eine Sperre hält die Kachel frei |
| Umsetzungen | Browser und Steuer uneins (gemessen) | eine Quelle für beide |
| Wahrzeichen | folgen aus dem Programmcode; eine spätere Änderung daran verschöbe alte Plätze | bleibt |
| Burgen | ohne Zeitbezug; wird ihr Dorf gelöscht, kann der Platz springen | bleibt |
| Nachgebuchte Zuzugstage (gekoppelte Karten) | tragen eine frühere Zeit und können den Platz ändern (aus dem Code abgeleitet, nicht gemessen) | bleibt |
| Zwei Zwillingsbauten kurz nacheinander | die Reihenfolge der Zeiten entscheidet; wird die frühere Zahlung später sichtbar, wandert der andere Bau (abgeleitet) | wer zuerst abschließt, hat den Platz |
| Verschiedene Datenstände der Browser | verschiedene Plätze möglich | gleicher Platz, höchstens verspätet sichtbar |

## 2. Empfohlener Weg: fester Platz und sichere Zahlung

### 2.1 Zwei neue Tabellen

**`twin_sites`** hält den Platz, eine Zeile je Dorfpaar: Karte, beide Dörfer, Werk, `x`, `y`, `fixed_at`.

- Ein Paar hat höchstens einen Platz, eine Kachel gehört höchstens einem Paar.
- Die Zeile ist für jede Rolle unveränderlich (dieselben Wächter wie 0195) und verschwindet nur mit einem der beiden Dörfer. Dann fehlt wie heute auch der Bau.
- `fixed_at` ist der Prüfzeitpunkt. Der Platz wirkt nie rückwirkend, gebuchte Steuertage bleiben unberührt.

**`twin_outcomes`** hält fest, was aus jeder bezahlten Hälfte wurde: genau eine Zeile je Zahlung, entweder „Platz“ (Betrag 0) oder „Rückzahlung“ (Betrag wie bezahlt).

- Der Schlüssel ist die Nummer der Zahlung. Eine zweite Entscheidung lässt die Datenbank nicht zu.
- Die Zeile bleibt, wenn der Partner sein Dorf löscht. Sonst sähe eine Hälfte, deren Bau schon stand, später wie eine Hälfte ohne Platz aus und würde fälschlich erstattet.

Browser, Steuer, Rang und Versorgung lesen nur noch diese Zeilen. Die Suche läuft allein auf dem Server und als Vorschau im Browser. Jeder darf lesen, nur die neuen Buchungsfunktionen schreiben.

### 2.2 Erste Zahlung: Prüfung und Buchung in einem

1. Der Browser nennt nur Partner und Werk, nie eine Kachel.
2. Der Server rechnet offene Hochzeiten ab wie vor jeder Ausgabe und liest die Welt frisch, samt Umsetzungen, Burgen und Bäumen.
3. Er prüft Zwillingsstand und Bund, sucht den Platz und bildet eine Unterschrift der geprüften Welt.
4. Er ruft `twin_work_pay` auf. Die Funktion
   - sperrt beide Dorfzeilen in fester Reihenfolge (`FOR NO KEY UPDATE`), dann die Karte (`founding_lock_key`);
   - rechnet die Unterschrift nach und antwortet bei jeder Abweichung `stale`, ohne etwas zu buchen;
   - speichert Platz, Zahlung und Ausgang. Scheitert eines, gilt keines.
5. Bei `stale` liest und prüft der Server neu, höchstens viermal.

**Eine veraltete Entscheidung kann so nicht gebucht werden.** Der Client liefert keine Entscheidung mit, und jede Änderung der geprüften Welt führt zu einer neuen Prüfung.

### 2.3 Zweite Zahlung

Sie sucht nichts mehr, sondern braucht nur die vorhandene Zeile mit demselben Werk. Zahlen beide Partner gleichzeitig zum ersten Mal, legt der eine den Platz an, der andere bucht nach einer neuen Prüfung die zweite Hälfte.

### 2.4 Sperre in der Datenbank

- `twin_work_guard` lehnt ab dem Stichtag jede Zahlung ohne passende Zeile in `twin_sites` ab. Das gilt für jede Rolle, auch für alte und veränderte Browser.
- Ein neuer Wächter hält die Kachel frei gegen Käufe, Umsetzungen, Gemeindebauten, Pflanzungen und Burgen, auch gegen die Rückseite von 2×2-Bauten.
- Er lehnt außerdem Buchungen ab, die vor einem neuen Platz begannen und erst danach schreiben. Dieselbe Regel gilt bei Gründungen (0205).

### 2.5 Drei Punkte, die leicht zu übersehen sind

- **Größe des geprüften Fensters:** Die vorhandene Unterschrift umfasst 300 Felder um einen Punkt. Die Suche läuft aber die ganze Straße entlang (bis 120 Felder Abstand). Nötig ist das Rechteck der Straße plus 300 Felder.
- **Gekoppelte Karten:** Zuzugstage werden oft später gebucht. Ein Platz muss deshalb frei sein, sowohl mit der bisher gebuchten Einwohnergrenze als auch ohne sie. Sonst kann dort nachträglich ein Haus stehen. Ob das jeden Fall deckt, muss ein Test zeigen.
- **Gründungen:** Prüfung und Unterschrift einer Gründung müssen die gespeicherten Plätze kennen. Ob ein neues Dorf mitten auf einem vergebenen Platz heute Wohnungen verlöre, ist nicht geprüft.

### 2.6 Verworfene Wege

| Weg | Warum nicht |
| --- | --- |
| Zertifikat wie bei Gemeindebauten (0180) | Zwischen Prüfung und Buchung liegen bis zu 15 Minuten. Dort ist diese Lücke bewusst hingenommen, hier verletzte sie die Entscheidung |
| Platz als Spalten in `twin_works` | Die Tabelle ist seit 0195 unveränderlich. Schon bezahlte Hälften könnten keinen Platz mehr bekommen |
| Platzsuche in SQL nachbauen | Gelände, Dorfplan und Wahrzeichen gibt es nur in TypeScript |
| Nur Prüfung auf dem Server, ohne Datenbanksperre | Wer direkt in die Tabelle schreibt, umgeht sie |

## 3. Datenbefund aus dem Spiel

Rein lesend, 31.12.2026, 13:15 UTC. Abgefragt wurden nur Summen, keine Namen, Kennungen oder Koordinaten.

| Größe | Wert |
| --- | --- |
| Bezahlte Hälften, jemals | **0** |
| Offene Paare | **0** |
| Paare mit beiden Hälften, im Bau oder fertig | **0** |
| Gebundene Mark | **0** |
| Geschlossene Bünde (Abstimmungen) | 1 |
| Dörfer mit Besitzer | 286 |
| Paare mit gegenseitiger Straße | 157 |
| Umsetzungen von Gebäuden | 313 in 70 Dörfern |

**Gegenprobe:** Dieselbe Abfrage sieht 3.805 Käufe und umgeht die Zeilenrechte, liest also wirklich alles. Die Tabelle `twin_works` belegt null Bytes, und die Datenbank zählt null eingefügte und null gelöschte Zeilen.

**Wartezeiten gibt es keine,** weder auf den Partner noch auf einen Platz. Eine Frist lässt sich daraus nicht ableiten. Als Ersatz dient, wie lange Spieler pausieren, gemessen an Tagen mit Kauf, Begegnung, Marktverkauf oder Umsetzung:

| Pause zwischen zwei aktiven Tagen | Mitte | 90 % | 95 % | 99 % | längste |
| --- | --- | --- | --- | --- | --- |
| Alle 4.026 Pausen | 1 Tag | 3 | 4 | 8 | 26 |
| Längste Pause je Dorf (239 Dörfer) | 3 Tage | 10 | 14 | 20 | 26 |

Die Zahlen erfassen nur Spieler, die zurückgekommen sind.

## 4. Empfehlung für die Frist: 14 Tage

**Regel:** Die Frist beginnt am Stichtag und endet für alle betroffenen Hälften 14 Tage später. Sie beginnt nicht mit der Zahlung, sonst könnte sie am Stichtag schon abgelaufen sein.

| Frist | Dörfer, deren längste Pause hineinpasst | Bewertung |
| --- | --- | --- |
| 7 Tage | zwischen 50 und 90 % | trifft Gelegenheitsspieler, bevor sie reagieren können |
| **14 Tage** | **95 %** | **Spieler sieht die Lage und kann handeln, etwa ein Gebäude umsetzen** |
| 28 Tage | alle gemessenen | bindet das Geld doppelt so lange, hilft aber kaum mehr |

- Längeres Warten nützt wenig. Häuser machen keinen Platz, und wachsende Dörfer belegen eher mehr. Ein Platz wird praktisch nur durch eine Umsetzung oder ein gelöschtes Dorf frei.
- 14 Tage passen zu den Stiftungen, die im Spiel schon mit 14 Tagen rechnen.
- **Schwäche der Begründung:** Sie beruht auf dem Verhalten der Spieler, nicht auf beobachteten Wartezeiten. Unmittelbar vor dem Stichtag sollte die Abfrage wiederholt werden.

Die Frist ist ein Vorschlag und bis zu Stephans Entscheidung nicht festgelegt.

## 5. Übergang, Rückzahlung und Bonus

### 5.1 Regeln am Stichtag

| Stand am Stichtag | Regel |
| --- | --- |
| Bau fertig | bleibt unverändert an seinem Platz, der Bonus läuft weiter |
| Eine oder beide Hälften bezahlt, Bau nicht fertig, Platz vorhanden | der Server legt den Platz fest; danach kann der Partner zahlen |
| Dasselbe, aber kein Platz | vorgemerkt; der Server sucht bei jedem Lauf erneut |
| Frist abgelaufen, weiterhin kein Platz | jede bezahlte Hälfte kommt voll zurück |
| Nichts bezahlt | neue Zahlung nach Abschnitt 2, nur mit Platz |

Solange eine Hälfte vorgemerkt ist, nimmt die Datenbank keine zweite an. Nach dem Stichtag kann kein neuer Fall ohne Platz entstehen, weil jede neue Zahlung einen festen Platz voraussetzt.

### 5.2 Warum eine normale Gutschrift nicht reicht

Die Truhe wird bei jedem Lesen aus allen Buchungen neu berechnet (`village_balance_walk`). Jede Einnahme füllt nur den Raum bis zur Grenze, der Rest verfällt. Drei Wege im Vergleich, je 20.000 zufällige Abläufe mit voller und fast voller Truhe, Ausgaben und Überfällen. Maßstab: Der Kassenstand muss überall genau um den erstatteten Betrag höher sein als ohne Rückzahlung.

| Weg | Abläufe mit Verlust | größter Verlust | Abläufe mit zu viel Geld |
| --- | --- | --- | --- |
| Gutschrift bis zur Grenze, wie andere Einnahmen | 8.313 | 300 Mark, also alles | 0 |
| Gutschrift über die Grenze hinaus | 7.680 | 300 Mark | 0 |
| **Eigenes Fach neben der Truhe** | **0** | **0** | **0** |

Der zweite Weg verliert ebenfalls Geld: Die Gutschrift belegt den Raum, in den sonst die nächsten Steuern flössen.

### 5.3 Das Rückzahlungsfach

- Der Betrag kommt vollständig in ein Fach neben der Truhe. Er zählt sofort zum verfügbaren Geld.
- Ausgaben nehmen zuerst Geld aus der Truhe, dann aus dem Fach. Steuern finden dadurch genau so viel Raum wie ohne Rückzahlung.
- Das Fach füllt sich nur durch Rückzahlungen und leert sich nur durch Ausgaben. Die Grenze der Truhe bleibt gleich. Überfälle treffen nur die Truhe.
- Der Betrag kommt allein aus der gespeicherten Zahlung. Kein Aufrufer kann ihn angeben, und die Summe der Rückzahlungen kann die Summe der Zahlungen nicht übersteigen.
- Die Rückzahlung trägt immer die aktuelle Zeit. Vergangene Kassenstände ändern sich nicht.

**Betroffen ist nur eine Kassenfunktion:** `village_balance_walk`. Alle Geldprüfungen lesen sie. Ohne Rückzahlungen liefert sie dieselben Stände wie heute. Im Code folgen `walkChest`, das Truhenbuch, die Buchungsliste und das Signal für den Kassenabgleich.

### 5.4 Einmalig und transaktionssicher

Eine Funktion `twin_refund` entscheidet für das ganze Paar in einer Transaktion:

1. Beide Dorfzeilen in fester Reihenfolge sperren, dann die Karte.
2. Gibt es schon einen Ausgang für eine Hälfte, endet sie ohne Buchung.
3. Die Frist wird nach der Sperre mit der Uhr der Datenbank geprüft.
4. Der Server hat in der aktuellen Welt keinen Platz gefunden. Die Unterschrift der Welt muss noch stimmen, sonst `stale` und neue Suche.
5. Beide Hälften werden zusammen erstattet, jede an ihr eigenes Dorf.

| Fall | Ergebnis |
| --- | --- |
| Wiederholter Lauf | keine zweite Buchung |
| Zwei Läufe gleichzeitig | der zweite wartet und bucht nichts |
| Rückzahlung gegen Platz | wer zuerst abschließt, gewinnt; beides zusammen ist unmöglich |
| Rückzahlung gegen Zahlung des Partners | die Zahlung wird ohne Platz ohnehin abgelehnt |
| Abbruch mitten in der Buchung | nichts gebucht, der nächste Lauf holt es nach |
| Platz wird frei, während die Rückzahlung läuft | die Unterschrift passt nicht mehr, es wird neu gesucht |
| Partner löscht sein Dorf während der Wartezeit | kein Platz mehr möglich, Rückzahlung nach Fristende |

**Unmittelbar um den Fristablauf:** Vorgeschlagen ist, dass der erste Lauf nach Fristende noch einmal sucht. Findet er einen Platz, wird gebaut, sonst erstattet. Ist erstattet, bleibt es dabei. So verliert niemand seinen Bau, nur weil der Lauf zeitweise ausfiel.

**Auslöser:** der vorhandene Hintergrundlauf alle 15 Minuten und der Kassenabgleich des Spielers. Beide rufen dieselbe Funktion auf.

**Prototyp in einer lokalen Datenbank** (Wegwerf-Tabellen, noch ohne Kartensperre und Unterschrift):

- Volle Truhe: von 1.200 auf 1.500 Mark bei 300 Mark Rückzahlung.
- Zehn gleichzeitige Rückzahlungen: genau eine gebucht, neun abgewiesen.
- 40 Paare, Platz gegen Rückzahlung gleichzeitig: 18-mal Platz, 22-mal Rückzahlung, nie beides, keine Verklemmung.
- Abbruch und Wiederholung: kein Betrag verloren, keiner doppelt.

### 5.5 Wachstumsbonus

**Befund:** `twinHours` in `world.ts` zählt den Bonus ab 48 Stunden nach der zweiten Zahlung, ob der Bau steht oder nicht. Im Modell wuchs ein Dorf ohne Bau um 12,6 Stunden mehr.

**Änderung:** Für Bauten nach der neuen Regel beginnt der Bonus mit der tatsächlichen Fertigstellung, also dem späteren der beiden Zeitpunkte: 48 Stunden nach der zweiten Zahlung oder `fixed_at`. Ohne Platz oder nach einer Rückzahlung gibt es keinen Bonus.

- Fertige Bauten von vor dem Stichtag behalten die alte Rechnung und ihren Bonus.
- Gebuchte Tage ändern sich nicht, weil jeder betroffene Bonus frühestens am Stichtag begonnen hätte.
- Karte, Anzeige und Bonus lesen künftig denselben Zeitpunkt. Heute zeigt das Fenster „gebaut“ allein nach der Uhr.
- Die Schätzungen `effAgeBound` und `twinRateMax` bleiben gültige Obergrenzen, weil der Bonus nur später beginnt.

## 6. Offene Entscheidungen für Stephan

**Frage 1: Wie lang ist die Frist?** Empfehlung: 14 Tage ab dem Stichtag (Abschnitt 4).

**Frage 2: Soll die Zahlungssperre gelten, bevor jemand bezahlt?**

- **Weg A, Sperre zuerst:** Platz und Sperre gelten für Zwillingsbauten, solange `twin_works` noch leer ist. Die Migration bricht ab, wenn doch schon jemand gezahlt hat. Dann gibt es nie eine Hälfte ohne Platz, und Rückzahlung und Eingriff in die Kassenrechnung entfallen.
- **Weg B, vollständig:** Rückzahlung, Frist und Fach werden mitgebaut, auch wenn sie vielleicht nie gebraucht werden.

**Empfehlung: Weg A,** mit Weg B als fertigem Plan, falls vorher doch jemand zahlt. `village_balance_walk` berechnet jeden Kassenstand, auch vergangene. Diese Funktion sollte nur geändert werden, wenn es nötig ist. Weg A setzt voraus, dass die neue Platzregel für Zwillingsbauten früher gilt als der übrige Platztausch oder gleichzeitig mit ihm. Bis dahin darf niemand zahlen.

**Frage 3 (nur Weg B): Darf ein Paar nach der Rückzahlung erneut bauen?** Heute erlaubt die Datenbank je Dorf und Partner nur eine Zahlung für immer. **Empfehlung:** ja, sobald es einen Platz gibt.

**Unverändert, keine neue Regel:** Hat das Paar einen Platz und der Partner zahlt nie oder löscht sein Dorf, bleibt die eigene Hälfte wie heute ausgegeben.

## 7. Nötige Änderungen, Migration und Rückwärtskompatibilität

**Datenbank, eine Migration (Weg B; bei Weg A entfallen die mit * markierten Punkte):**

- `twin_sites` und `twin_outcomes`* mit Rechten, RLS, Wächtern und Realtime;
- Stichtag je Karte, zunächst überall `NULL`; Frist*;
- `twin_work_pay`, `twin_site_fix`*, `twin_refund`* und die Unterschrift über das Straßenrechteck, nur für die Dienstrolle;
- `village_balance_walk` mit Rückzahlungsfach*;
- Wächter für die Kachel auf `purchases`, `building_moves`, `civic_sites`, `plantings`, `ritter_sitze`;
- Ergänzung in `twin_work_guard`, `founding_world_sig` und der Integritätsprüfung.

**Code:**

| Datei | Änderung |
| --- | --- |
| `src/lib/twin-work.server.ts`, `twin-work.functions.ts` (neu) | Zahlung nach dem Muster von `sitz.server.ts`, Rückzahlung* |
| `src/game/zwillingsplatz.ts` | liest gespeicherte Plätze; die Rekonstruktion der Vergangenheit entfällt |
| `src/game/world.ts` | Plätze am Dorf und im Schlüssel der Zwischenspeicher; Bonus ab Fertigstellung |
| `src/game/economy.ts`, `src/lib/treasury-signature.ts` | Rückzahlungsfach und Zeile im Truhenbuch* |
| `src/lib/treasury.server.ts`, `src/game/economy-world.ts`, `founding-sig.ts`, `founding.server.ts` | Plätze laden, Gründung prüft sie. Fehlt die Tabelle ab dem Stichtag: Abbruch statt stiller Annahme |
| `src/lib/fortschreibung.server.ts` | Suche und Rückzahlung im Hintergrundlauf* |
| `src/components/Game.tsx`, `src/game/realtime.ts`, Texte | Zahlung über den Server, Anzeige „vorgemerkt bis …“ und „erstattet“* |
| `src/lib/client-rpc-registry.ts`, `client-protocol.ts` | neue Funktionen eintragen; Tor für alte Tabs, sobald es einen Stichtag gibt |

**Verträglichkeit:**

- Keine bestehende Zeile wird geändert, SQL berechnet keine Plätze.
- **Reihenfolge:** Migration (wirkungslos, weil `NULL`) → Code veröffentlichen → Stichtag in Datenbank und Code gemeinsam. Jeder Schritt braucht eine eigene Freigabe.
- **Alter Code mit neuer Datenbank und umgekehrt:** unverändert, solange kein Stichtag gilt.
- **Alte Tabs nach dem Stichtag:** Sie werden neu geladen. Zahlen sie vorher noch direkt, lehnt die Datenbank ohne Platz ab, und es wird nichts abgebucht.
- **Rücknahme:** vor dem Stichtag vollständig möglich, danach nicht ohne eigene Regel.
- **Einreihung:** erst nach dem Nahrungslauf (#290). Bis zur Freigabe nur als Vorlage außerhalb des Journals.

**Auswirkungen auf den Bestand:** heute keine, weil es weder Zahlungen noch Bauten gibt. Entstehen vorher welche, gelten die Regeln aus Abschnitt 5.1; bezahlte Beträge werden nie geändert oder gelöscht.

## 8. Testmatrix

„DB“ heißt: gegen eine echte PostgreSQL-Datenbank, mit parallelen Sitzungen, wo nötig.

**Zahlung und fester Platz**

| Nr. | Fall | Soll | Art |
| --- | --- | --- | --- |
| Z1 | Direkter Eintrag ohne Platz, auch mit Dienstrolle | abgelehnt, Truhe gleich | DB |
| Z2 | Kein Zwillingsstand, kein Bund, fremde Karte, falsches Werk, zu wenig Geld | weder Platz noch Zahlung | DB |
| Z3 | Kauf, Umsetzung, Straße, Burg, Baum, Gründung oder Löschung zwischen Prüfung und Buchung | `stale`, nichts gebucht | DB |
| Z4 | Beide Partner zahlen gleichzeitig | ein Platz, zwei Zahlungen, keine Verklemmung | DB |
| Z5 | Zwei Paare wollen dieselbe Kachel | das zweite bekommt einen anderen Platz | DB |
| Z6 | Änderung am äußersten Ende einer langen Straße | wird bemerkt | DB |
| Z7 | Drittes Dorf gelöscht, Umsetzung, später sichtbare Zeile | der Platz springt nicht | Modell |
| Z8 | Browser, Steuer, Rang, Versorgung | dieselbe Kachel | Modell |
| Z9 | Platz ändern oder einzeln löschen | abgelehnt; verschwindet mit einem der beiden Dörfer | DB |
| Z10 | Kauf, Umzug, Gemeindebau, Baum, Burg oder 2×2-Bau auf die Kachel | abgelehnt | DB |
| Z11 | Nachgebuchte Zuzugstage | kein Haus auf der Kachel | Modell |
| Z12 | Gründung am vergebenen Platz | kostet keine Wohnung oder wird abgelehnt | Modell |

**Rückzahlung (Weg B)**

| Nr. | Fall | Soll | Art |
| --- | --- | --- | --- |
| R1 | Volle Truhe, alle vier Größen, vor und nach dem Geldpaket | Stand genau um den Betrag höher | DB |
| R2 | Truhe 1 Mark unter der Grenze; leere Truhe | ebenso | DB |
| R3 | Danach Steuern, Ausgaben und Überfälle in zufälliger Folge | in jedem Schritt Stand ohne Rückzahlung plus Betrag, solange die Ausgaben auch ohne sie bezahlbar wären | beide |
| R4 | Ausgabe größer als die Truhe, kleiner als Truhe und Fach | bezahlt, Fach sinkt um den Rest | DB |
| R5 | Fach leer | Truhe verhält sich wie vorher, keine größere Grenze | beide |
| R6 | Summe aller Rückzahlungen | nie höher als die Summe der Zahlungen | DB |
| R7 | Datenbank gegen Code (`walkChest`, Truhenbuch) | auf die Mark gleich | DB |
| R8 | Lauf zehnmal nacheinander | eine Buchung | DB |
| R9 | Zehn Läufe gleichzeitig, beide Reihenfolgen des Paars | eine Buchung, keine Verklemmung | DB |
| R10 | Rückzahlung gegen Platzvergabe | genau eines von beiden | DB |
| R11 | Rückzahlung gegen Zahlung des Partners | Zahlung abgelehnt | DB |
| R12 | Rückzahlung gegen einen Kauf des Spielers | beide richtig, Truhe nie negativ | DB |
| R13 | Abbruch nach der ersten Hälfte | nichts gebucht, Wiederholung vollständig | DB |
| R14 | Partner löscht sein Dorf während der Frist, während der Buchung, nach festem Platz | erstattet; eindeutig; nicht erstattet | DB |
| R15 | Direkter Aufruf oder Eintrag durch Spieler | abgelehnt | DB |
| R16 | Kassenstände vor der Rückzahlung | unverändert | DB |
| R17 | Dörfer ohne Rückzahlung, alte gegen neue Kassenfunktion | gleich für jeden Zeitpunkt | DB |

**Frist**

| Nr. | Fall | Soll | Art |
| --- | --- | --- | --- |
| F1 | Lauf 1 ms vor Fristende, kein Platz | wartet, nichts gebucht | DB |
| F2 | Lauf genau am und 1 ms nach Fristende, kein Platz | erstattet | DB |
| F3 | Platz wird 1 ms vor Fristende frei | Bau, auch wenn der Lauf erst danach kommt | DB |
| F4 | Platz wird nach Fristende frei, vor der Rückzahlung | Bau | DB |
| F5 | Platz wird nach der Rückzahlung frei | es bleibt bei der Rückzahlung | DB |
| F6 | Platz wird während der Rückzahlung frei | `stale`, neue Suche | DB |
| F7 | Hintergrundlauf fällt aus | spätere, vollständige Rückzahlung | DB |
| F8 | Alte Zahlung, lange vor dem Stichtag | die Frist beginnt trotzdem erst am Stichtag | DB |

**Bonus und Übergang**

| Nr. | Fall | Soll | Art |
| --- | --- | --- | --- |
| B1 | Beide bezahlt, kein Platz | kein Bonus | Modell |
| B2 | Platz erst nach den 48 Stunden | Bonus ab `fixed_at`, keine Nachzahlung | Modell |
| B3 | 1 ms vor und nach Fertigstellung | Bonus beginnt genau dort, Karte und Fenster ebenso | Modell |
| B4 | Bau vor dem Stichtag fertig | Bonus auf die Stunde wie heute | Modell |
| B5 | Nach der Rückzahlung | kein Bonus, keine Anzeige „gebaut“ | Modell |
| B6 | Gebuchte Steuertage vor dem Stichtag | unverändert | beide |
| B7 | Fertigstellung 1 s vor, genau am und 1 s nach dem Stichtag | eindeutig alte oder neue Regel | Modell |
| B8 | Kein Stichtag gesetzt | alles rechnet wie heute | beide |

Alle vorhandenen Tests, die Grenze null und die Messung mit 180 Zwillingsfällen, 464 Käufen und 14 Versorgungsfällen bleiben unverändert bestehen.

## 9. Grenzen dieses Berichts

- Die Sprünge des Platzes, das Rechenmodell der Truhe und der Prototyp liefen mit Wegwerf-Skripten außerhalb des Repositorys. Die Testmatrix soll sie dauerhaft festhalten.
- Kartensperre und Unterschrift sind aus den vorhandenen Migrationen abgeleitet und nicht erprobt.
- Ob es an den echten Dorfpaaren Plätze gibt, ist nicht geprüft; dafür wäre ein Export der Karten nötig.
- Bis zur Umsetzung bestehen alle genannten Lücken in PR #293 weiter. Ein Stichtag darf vorher nicht gesetzt werden.
