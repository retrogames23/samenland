# Zwillingsbau: Zahlung, fester Platz und Übergang – Architektur- und Entscheidungsbericht

Stand 31.12.2026, untersucht auf PR #293, `fe5867e3`. **Nur Bericht:** Nichts davon ist gebaut, es gibt keine Migration. Der Schalter bleibt aus (`PLATZTAUSCH_SINCE = null`). Umsetzung erst nach unabhängiger Prüfung und Freigabe durch Stephan.

Verbindlich bleibt Stephans Entscheidung vom 31.12.2026: Ein stehendes Haus weicht einem Zwillingsbau niemals. Der Bau bekommt einen anderen geeigneten Platz oder wird nicht gebaut.

## Kurzfassung

- **Alle drei Lücken sind echt.** Der Platz kann springen, und Browser und Steuerberechnung können verschiedene Plätze errechnen.
- **Empfehlung:** Der Platz wird bei der ersten Zahlung in einer neuen Tabelle gespeichert. Prüfung, Platz und Zahlung laufen in einer einzigen Datenbanktransaktion. Ohne gespeicherten Platz nimmt die Datenbank keine Zahlung an.
- **Vorbild:** der Bau der Burg (`sitz_bauen`, Migration 0232). Er prüft und bucht bereits so.
- **Eine Migration ist nötig.** Sie fügt nur hinzu und ändert keine bestehende Zeile.
- **Offen für Stephan:** was mit schon bezahlten Hälften geschieht, für die es am Stichtag keinen Platz gibt (Abschnitt 5).

## 1. Ist-Zustand und Fehlergefahr

### 1.1 Zahlungspfad

1. `Game.tsx` (`payWork`) fragt `zwillingsbauMoeglich` und schreibt dann **direkt** in `twin_works`.
2. Die Datenbank prüft: Besitzer (RLS), Preis, gleiches Werk wie der Partner, genug Geld, je Dorf und Partner eine Zahlung.

Sie prüft **nicht**: ob es einen Platz gibt, ob die Dörfer überhaupt Zwillinge sind und ob sie auf derselben Karte liegen. Die letzten beiden Lücken bestehen schon heute, unabhängig von diesem PR.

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

## 2. Empfohlener Weg

### 2.1 Neue Tabelle `twin_sites`

Eine Zeile je Dorfpaar: Karte, beide Dörfer, Werk, `x`, `y`, `fixed_at`.

- Ein Paar hat höchstens einen Platz, eine Kachel gehört höchstens einem Paar.
- Die Zeile ist für jede Rolle unveränderlich (dieselben Wächter wie 0195) und verschwindet nur mit einem der beiden Dörfer. Dann fehlt wie heute auch der Bau.
- Jeder darf lesen, nur die neue Buchungsfunktion schreibt.
- `fixed_at` ist der Prüfzeitpunkt. Der Platz wirkt nie rückwirkend, gebuchte Steuertage bleiben unberührt.

Browser, Steuer, Rang und Versorgung lesen nur noch diese Zeile. Die Suche läuft allein auf dem Server und als Vorschau im Browser.

### 2.2 Erste Zahlung: Prüfung und Buchung in einem

1. Der Browser nennt nur Partner und Werk, nie eine Kachel.
2. Der Server rechnet offene Hochzeiten ab wie vor jeder Ausgabe und liest die Welt frisch, samt Umsetzungen, Burgen und Bäumen.
3. Er prüft, ob die Dörfer Zwillinge sind, sucht den Platz und bildet eine Unterschrift der geprüften Welt.
4. Er ruft `twin_work_pay` auf. Die Funktion
   - sperrt beide Dorfzeilen in fester Reihenfolge (`FOR NO KEY UPDATE`), dann die Karte (`founding_lock_key`);
   - rechnet die Unterschrift nach und antwortet bei jeder Abweichung `stale`, ohne etwas zu buchen;
   - speichert den Platz und schreibt die Zahlung. Scheitert eines, gilt keines.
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

## 3. Nötige Änderungen (Vorschlag)

**Datenbank, eine Migration:**

- Tabelle `twin_sites` mit Rechten, RLS, Wächtern und Realtime;
- `platztausch_since(realm)`, zunächst überall `NULL`;
- `twin_work_pay`, `twin_site_fix` (Übergang, Abschnitt 5) und die Unterschrift über das Straßenrechteck, nur für die Dienstrolle;
- Wächter für die Kachel auf `purchases`, `building_moves`, `civic_sites`, `plantings`, `ritter_sitze`;
- Ergänzung in `twin_work_guard`;
- Zeilen aus `twin_sites` in `founding_world_sig`; solange die Tabelle leer ist, bleibt jede Unterschrift gleich;
- Ergänzung der Integritätsprüfung.

**Code:**

| Datei | Änderung |
| --- | --- |
| `src/lib/twin-work.server.ts`, `twin-work.functions.ts` (neu) | Zahlung nach dem Muster von `sitz.server.ts` |
| `src/game/zwillingsplatz.ts` | liest gespeicherte Plätze; die Suche dient nur noch Server und Vorschau; die Rekonstruktion der Vergangenheit entfällt |
| `src/game/world.ts`, `economy-world.ts` | gespeicherte Plätze am Dorf und im Schlüssel der Zwischenspeicher; Bonus nur mit Bau (falls Stephan so entscheidet) |
| `src/lib/treasury.server.ts`, `founding-sig.ts`, `founding.server.ts` | Plätze laden, Gründung prüft sie. Fehlt die Tabelle vor dem Stichtag: keine Plätze. Ab dem Stichtag: Abbruch statt stiller Annahme |
| `src/components/Game.tsx`, `src/game/realtime.ts` | Zahlung über den Server, Plätze laden und live erhalten |
| `src/lib/client-rpc-registry.ts`, `client-protocol.ts` | neue Funktionen eintragen; Tor für alte Tabs, sobald es einen Stichtag gibt |

## 4. Migration und Rückwärtskompatibilität

- **Rückwirkend geschieht nichts.** Keine Zeile wird geändert, SQL berechnet keine Plätze.
- **Reihenfolge:** Migration (wirkungslos, weil `NULL`) → Code veröffentlichen → später Stichtag in Datenbank und Code gemeinsam. Jeder Schritt braucht eine eigene Freigabe.
- **Alter Code mit neuer Datenbank:** unverändert, solange kein Stichtag gilt.
- **Neuer Code mit alter Datenbank:** unverändert, die Tabelle gilt als leer.
- **Alte Tabs nach dem Stichtag:** Sie werden neu geladen. Zahlen sie vorher noch direkt, lehnt die Datenbank ohne Platz ab, und es wird nichts abgebucht.
- **Rücknahme:** vor dem Stichtag vollständig möglich, danach nicht ohne eigene Regel.
- **Einreihung:** erst nach dem Nahrungslauf (#290). Bis zur Freigabe nur als Vorlage außerhalb des Journals, sonst liefe sie beim nächsten Lauf mit.

## 5. Übergang über den Stichtag

Eine Zeile in `twin_sites` ist die einzige Grundlage für einen neuen Bau. Fertig ist er zum späteren der beiden Zeitpunkte: 48 Stunden nach der zweiten Zahlung oder `fixed_at`.

| Stand am Stichtag | Regel |
| --- | --- |
| Bau fertig | bleibt unverändert an seinem Platz |
| Beide Hälften bezahlt, Bau noch nicht fertig | der Server legt den Platz mit der Welt nach dem Stichtag fest; der Bau wird pünktlich fertig, wenn dieser Lauf vorher erfolgt |
| Eine Hälfte bezahlt | ebenso; danach kann der Partner zahlen |
| Nichts bezahlt | neue Zahlung nach Abschnitt 2 |
| Bezahlt, aber kein Platz | **offen, siehe unten** |

Der Lauf startet kurz nach dem Stichtag für alle offenen Paare, in der Reihenfolge der ersten Zahlung. Er bucht kein Geld und darf beliebig oft wiederholt werden.

### Offene Produktentscheidungen

**Frage 1: Was geschieht mit einer schon bezahlten Hälfte, für die es keinen Platz gibt?**

| | A: Warten | B: Geld zurück |
| --- | --- | --- |
| Regel | Die Zahlung bleibt gültig. Der Server sucht regelmäßig weiter und baut, sobald ein Platz frei wird | Jede bezahlte Hälfte kommt voll zurück |
| Vorteil | kein neuer Geldweg, die Zahlung bleibt vorgemerkt | nichts bleibt gebunden |
| Nachteil | kann im ungünstigen Fall nie enden | neue Geldbuchung in der Kassenrechnung; bei voller Truhe ginge ohne Sonderregel ein Teil verloren; danach erneut zahlen braucht eine weitere Regel |

**Empfehlung: A.** Der Fall ist im Modell selten: In allen 180 gemessenen Fällen gab es einen Platz. Wie viele offene Paare es im Spiel gibt, ist unbekannt; das zu zählen braucht eine Lesefreigabe. A garantiert den Gegenwert nicht. Wer das ausschließen will, braucht B, auch als Ergänzung nach einer Frist.

**Frage 2: Ab wann gilt der Wachstumsbonus von 5 %?** Heute zählt nur die Zahlung, auch ohne Bau. **Empfehlung:** erst, wenn der Bau steht. Laufende Boni fertiger Bauten bleiben unberührt.

**Unverändert, keine neue Regel:** Zahlt der Partner nie oder wird sein Dorf gelöscht, bleibt die eigene Hälfte wie heute ausgegeben. Der vergebene Platz bleibt im ersten Fall gesperrt.

## 6. Regressionstests

**Zahlung (echte Datenbank):**

1. Direkter Eintrag ohne Platz wird abgelehnt, auch mit der Dienstrolle; die Truhe bleibt gleich.
2. Zahlung ohne Zwillingsstand, mit fremder Karte, falschem Werk oder zu wenig Geld: weder Platz noch Zahlung.
3. Kauf, Umsetzung, Straße, Burg, Baum, Gründung oder Löschung zwischen Prüfung und Buchung: `stale`, nichts gebucht.
4. Beide Partner zahlen gleichzeitig: ein Platz, zwei Zahlungen, keine Verklemmung.
5. Zwei Paare wollen dieselbe Kachel: das zweite bekommt einen anderen Platz.
6. Eine Änderung am äußersten Ende einer langen Straße wird bemerkt.

**Fester Platz:**

7. Die drei gemessenen Sprünge aus Abschnitt 1.2 treten nicht mehr auf.
8. Browser, Steuer, Rang und Versorgung sehen dieselbe Kachel, mit und ohne Umsetzungen.
9. Der Platz lässt sich nicht ändern oder einzeln löschen; er verschwindet mit einem der beiden Dörfer.
10. Kein Kauf, Umzug, Gemeindebau, Baum und keine Burg kommt auf die Kachel, auch nicht mit 2×2-Bauten.
11. Nachgebuchte Zuzugstage stellen kein Haus auf die Kachel.
12. Eine Gründung am vergebenen Platz kostet keine Wohnung oder wird abgelehnt.

**Übergang:**

13. Jede Zeile der Tabelle in Abschnitt 5, eine Sekunde vor und nach dem Stichtag.
14. Fertige Bauten, Boni und gebuchte Steuertage bleiben gleich.
15. Der Lauf ändert beim zweiten Mal nichts.
16. Ohne Stichtag rechnet alles wie heute.

Alle vorhandenen Tests, die Grenze null und die Messung mit 180 Zwillingsfällen, 464 Käufen und 14 Versorgungsfällen bleiben unverändert bestehen.

## 7. Auswirkungen auf bestehende Zahlungen und Bauten

| Bestand | Folge |
| --- | --- |
| Bezahlte Beträge | werden nicht geändert oder gelöscht |
| Fertige Bauten samt Bonus | bleiben, auch wenn sie früher ein Haus verdrängt haben |
| Offene Hälften und Bauten in der Bauzeit | bekommen am Stichtag einen festen Platz oder folgen Frage 1 |
| Vergangene Steuertage | bleiben, weil kein Platz rückwirkend gilt |

## 8. Grenzen dieses Berichts

- Die Sprünge sind an Modelldörfern gezeigt, mit Wegwerf-Skripten außerhalb des Repositorys. Tests 7 und 8 sollen sie dauerhaft festhalten.
- Sperrreihenfolge und Unterschrift sind aus den vorhandenen Migrationen abgeleitet und nicht erprobt.
- Echte Dörfer und die Zahl offener Paare sind nicht geprüft.
- Bis zur Umsetzung bestehen alle genannten Lücken in PR #293 weiter. Ein Stichtag darf vorher nicht gesetzt werden.
