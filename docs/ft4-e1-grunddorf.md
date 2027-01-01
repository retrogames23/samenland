# FT4 E1, Regelfassung 3: Zuzug mit Grunddorf

Stand 01.01.2027. Auftrag und Entscheidungen Stephan, 01.01.2027. **Gebaut und abgeschaltet.** Kein Stichtag, keine Migration eingereiht, nicht veröffentlicht. Die Testkarte `lab` läuft ab 05.01.2027 mit der bisherigen Regelfassung 2 und wechselt erst zum gemeinsamen Zeitpunkt.

## Das Problem

Die Tagesgrenze null verlangt: Ein Kauf darf an keinem einzelnen Tag dazu führen, dass das Dorf weniger Haushalte hat als dasselbe Dorf ohne diesen Kauf. Mit der Nahrungskopplung verletzten Käufe das auf drei Wegen:

| Ursache | Was geschah | Behoben durch |
| --- | --- | --- |
| **Suche** | Die Rechnung halbierte den Bereich und nahm an: Reicht es nicht für 150 Haushalte, dann auch nicht für 151. Das stimmt nicht immer, denn die nächste Familie kann den fehlenden Bauern mitbringen. So wurde eine zulässige Zahl übersprungen. | Jede Zahl wird einzeln geprüft, von oben nach unten |
| **Platz und Pflege** | Ein Bau belegt einen Hausplatz, oder er gibt Platz für mehr Familien (Heiler, Bibliothek). Familien kommen früher und essen früher mit. Der Vorrat ist kleiner, im Spätwinter pausiert der Zuzug, und das Dorf ohne den Kauf zieht vorbei. | Grunddorf, siehe unten |
| **Gekauftes Wachstum** | Begegnungen, Handelsbauten, Stiftung und Zwillingsbau bringen Wachstumsstunden, mit derselben Folge. | andere Wirkungen: [#319](https://github.com/retrogames23/samenland/pull/319), [#331](https://github.com/retrogames23/samenland/pull/331), [#332](https://github.com/retrogames23/samenland/pull/332), [#293](https://github.com/retrogames23/samenland/pull/293) |

**Berichtigt am 01.01.2027:** Frühere Fassungen dieses Papiers meldeten in 206 Vergleichen keinen Rückstand für Käufe ohne Wachstum. Diese Vergleiche liefen 45 bis 60 Tage und endeten vor dem Spätwinter. Über 150 Tage lag die Werkbank mit Heiler bis zu 33 Tage und 6 Haushalte zurück. Deshalb ist die Rechnung neu gebaut, und jede gültige Messung der Tagesgrenze läuft jetzt 150 oder 300 Tage.

## Der Rechenweg

Neben dem wirklichen Dorf wird jeden Tag ein **Grunddorf** gerechnet: dasselbe Dorf am selben Ort, aber kein Bau belegt einen Hausplatz, und weder Wohnraum noch Pflege begrenzen es. Gäste, Waisen, Wanderer und Brände zählen dort nicht. Es hat eine eigene Haushaltszahl und einen eigenen Rechenvorrat.

| Schritt | Was |
| --- | --- |
| 1. Obergrenze | Die bekannte Prüfung E1 (zwei Jahre Vorschau ohne Mangel, mit Reserve) am Grunddorf: So viele Haushalte trägt die Nahrung an diesem Ort. Platz und Pflege ändern diese Zahl nicht; Käufe, die Nahrung bringen, heben sie. |
| 2. Zuzug | Das wirkliche Dorf wächst bis zum kleinsten Wert aus Obergrenze, Kurve B, Tagestakt und eigener Tragfähigkeit. Mit einem solchen Kauf ist jeder dieser Werte mindestens so groß wie ohne. |
| 3. Sicherheit | Die eigene Vorschau ab dem **gebuchten** Vorrat muss zwei Jahre ohne Mangel bleiben, mit den vollen 20 % Reserve wie bisher, und der Tag selbst muss gedeckt sein. Sonst ziehen nur so viele zu, wie das Dorf ernährt. E1 geht vor. |
| 4. Buchung | Gebucht wird allein der wirkliche Tag, mit Gästen und Waisen wie bisher (C3, C11). |

**Haushalte = max(bisher, min(Obergrenze, Kurve B, Takt, Tragfähigkeit))**, danach Schritt 3.

**Anfang:** Das Grunddorf beginnt mit dem **wirklichen** Vorrat des Dorfs und mit so vielen Haushalten, wie davon satt werden. Mit einem eigenen Anfangsvorrat lag Tor zur Welt in der Messung bis zu 27 Tage zurück.

**Keine Nahrung aus dem Nichts:** Der Rechenvorrat ist eine Prüfgröße. Er steht neben dem gebuchten Tag im Beleg (`beleg.grund`) und wird nie gegessen, verrechnet oder gutgeschrieben.

**Folge für Dörfer ohne Käufe:** Die Obergrenze gilt für alle. Auch ein Dorf ohne solche Käufe kann im Spätwinter etwas langsamer wachsen als nach Regelfassung 2. So entsteht die Gleichheit, die die Tagesgrenze verlangt.

### Nachvollziehbar je Dorf und Tag

Jede Zeile nach Regelfassung 3 trägt Vorrat, Zulassung und Grund, dazu Haushalte, Bauziel und Rechenvorrat des Grunddorfs. Passt der gelesene Stand nicht zum letzten gebuchten Tag, bucht der Server nichts und meldet einen Fehler. Er fängt nie still von vorn an.

## Entschieden am 01.01.2027

- **Unterbringung:** Eine zugelassene Familie ohne eigene Wohnung kommt vorübergehend **bei Nachbarn im selben Dorf** unter, bis ihr Haus steht. Niemand zieht in ein anderes Dorf. Sie zählt als Haushalt, isst, arbeitet und zahlt Steuer; Haushaltszahl, Versorgung und Vorschau rechnen mit derselben Zahl.
- **Zusätzliches Wohnhaus je Bau:** gestrichen. In 69 Vergleichen ohne diese Regel gab es ihretwegen keinen Rückstand.
- **Ein gemeinsamer Zeitpunkt** für diese Rechnung und alle neuen Wirkungen (`kopplungsstart.ts`, leer). Eine öffentliche Karte lässt sich nur genau zu diesem Zeitpunkt koppeln, sonst bucht der Server nichts.
- **Reserve im Grunddorf:** **25 %**, gemessen gegen 20 % und 30 %, siehe „Messung“.

## Messung

**Strikte Tagesgrenze, alle neuen Wirkungen zusammen** (Stapel bis [#293](https://github.com/retrogames23/samenland/pull/293)). Dasselbe Dorf mit und ohne genau einen Kauf oder genau eine bezahlte Antwort, jeder einzelne Spieltag. Drei Lagen, vier Satzungen, Käufe im Februar, März, Mai, Juni und Dezember, Dörfer von 330 bis 1.071 Haushalten am Ende. [Alle Werte](validierung/grunddorf-150-tage.csv)

| Reserve im Grunddorf | Prüftage | Vergleiche | Tage mit Rückstand | Mangeltage | Vergleiche, in denen das eigene Dorf die Obergrenze zeitweise nicht trug |
| --- | --- | --- | --- | --- | --- |
| **25 %** | 150 | 72 (davon 24 bezahlte Antworten) | 0 | 0 | 2 (65 und 85 Tage) |
| **25 %** | 300 | 11 | 0 | 0 | 3 (10, 90 und 106 Tage) |
| 20 % | 150 | 20 | 0 | 0 | ja, auch ohne Kauf (17 Tage); Heiler 4, Stiftungen 16 |
| 30 % | 150 | 2, nur das größte Dorf | 0 | 0 | 0 |
| 30 % | 300 | 1, nur das größte Dorf | 0 | 0 | 0 |

Die letzte Spalte ist wichtig: Die Tagesgrenze ist durch den Aufbau der Rechnung nur geschützt, solange die gemeinsame Obergrenze den Zuzug bestimmt. An den anderen Tagen hält sie nur, weil das Dorf mit dem Kauf genug Vorsprung hat.

**Warum 25 % und nicht 20 %:** Bei 20 % rechnet das Grunddorf so knapp wie das wirkliche Dorf. In Tor zur Welt (375 Haushalte) trug schon das Dorf **ohne** Kauf die Obergrenze an 17 Tagen nicht. Bei 25 % kam das im selben Dorf nicht vor, und in keinem gemessenen Dorf ohne Kauf.

**Wo 25 % knapp wird:**

| Dorf | Kauf | Tage ohne den festen Schutz | kleinster Vorsprung an diesen Tagen |
| --- | --- | --- | --- |
| Tor zur Welt, voll ausgebaut, rund 1.000 Haushalte | Markthalle | 90 von 300 (März bis Juni) | **6 Haushalte** (1.002 gegen 996) |
| dasselbe Dorf mit acht fehlenden Bauten | acht Bauten zusammen, darunter die Markthalle | 106 von 300 (Februar bis August) | 245 Haushalte |
| Werkbank, 777 Haushalte am Ende | dieselben acht Bauten | 10 von 300 (August) | 213 Haushalte |

Die Markthalle bringt Nahrung und hebt damit die Obergrenze selbst. Das Dorf blieb dann unter seiner eigenen, höheren Grenze. Gegenüber dem Dorf ohne Kauf fehlte an keinem Tag ein Haushalt.

**25 % oder 30 %:** Im größten Dorf gab es mit 30 % keinen einzigen Tag ohne den festen Schutz. Der Preis ist dort klein: 1.065 statt 1.071 Haushalte nach 300 Tagen. Gemessen ist 30 % in der endgültigen Fassung aber nur in diesem Dorf. Der Entwurf bleibt bei **25 %**, weil auch damit in 83 Vergleichen kein Tag Rückstand entstand. Gleich viel Abstand wie 30 % hat er im größten Dorf nicht. Vor einem Datum gehört deshalb eine Rechnung mit den wirklichen größten Dörfern dazu (frischer Export, eigene Freigabe); zeigt sie einen Rückstand, ist 30 % der nächste Wert.

Ältere Werte mit 45 bis 60 Prüftagen: [grunddorf-tagesgrenze.csv](validierung/grunddorf-tagesgrenze.csv) (Reserve 30 und 20 %). Sie enden vor dem Spätwinter und sind kein Nachweis.

**Neu gegründete Dörfer mit der beschlossenen Schonfrist** (Versorgung ab Tag 46, 25 %, alle Bauten und Wirkungen des laufenden Spiels). [Werte](validierung/grunddorf-gruendungen.csv)

| Messung | Fälle | Mangeltage |
| --- | --- | --- |
| Vielspieler, alle zwölf Gründungsmonate, drei Lagen, vier Satzungen, 160 Tage | 144 | 0 |
| Gelegenheitsspieler, Gründung Februar bis Mai, drei Lagen, Bauern und Kultur, 160 Tage | 24 | 0 |
| Jahresläufe, 365 Tage | 11 | 0 |

**Lange Wachstumspause nach einer Gründung im August:** 69 bis 84 Tage ohne neuen Haushalt, im Juli 38 bis 51 (in einem Jahreslauf 113, mit Regelfassung 2 dort 104), im Oktober 9 bis 23, in allen anderen Monaten höchstens 7. Das ist keine Folge der neuen Rechnung: Mit Regelfassung 2 sind es in denselben drei Dörfern 65 bis 80 Tage statt 70 bis 84. Wahrscheinliche Ursache: Ihre Versorgung beginnt nach der Schonfrist Mitte September. Der beschlossene Anfangsvorrat (E9) ist für Juni bis September null, und vor dem Winter kommt nur noch wenig Ernte herein. E1 lässt deshalb lange niemanden zu. E9 ist beschlossen und hier nicht geändert.

**Ohne Schonfrist gäbe es Mangel.** Begänne die Versorgung am Gründungstag, hätte ein Dorf (Kornkammer, Bauern, Gründung im April) zwischen Tag 45 und 57 zwölf bis dreizehn Mangeltage. Ältere Jahresläufe ohne Schonfrist und mit 30 % Reserve: [Werte](validierung/grunddorf-jahreslaeufe.csv). Ursache ist eine bestehende Regel des Rechenkerns, nicht das Grunddorf: Sobald die erste Mühle einen Müller hat, zählt Getreide als Brot, und das Dorf bestellt nur noch halb so viele Felder. Die nächste Ernte fällt kleiner aus. Die Vorschau rechnet mit den Bauten von heute und sieht die erste Mühle nicht voraus. Mit Schonfrist trat das in keinem Fall auf. Der Rechenkern ist nicht geändert. **Die Schonfrist ist damit eine Voraussetzung** für die öffentliche Kopplung.


## Was unverändert bleibt

- Ohne Zeitpunkt gilt überall Regelfassung 2, mit denselben Ergebnissen. Nicht gekoppelte Karten fragen nichts zusätzlich ab.
- Alte gebuchte Tage behalten ihre Regelfassung. Ein Wechsel mitten in der Geschichte beginnt beim gebuchten Vorrat.
- E1 am wirklichen Dorf mit 20 %, E9, Schonfrist, Parameter und Gästeregeln sind nicht geändert.

## Verbleibende Lücke

**Ein Beweis für jeden denkbaren Fall ist das nicht.** Lässt das Grunddorf Familien zu und kann das wirkliche Dorf sie nicht ernähren, zieht niemand zu (Schritt 3). Dann könnte ein Kauf doch einen Tag kosten. E1 und Tagesgrenze widersprechen sich in diesem Augenblick, und E1 gewinnt. Das Werkzeug zählt solche Tage (`gehalten`). Solche Tage kamen bei 25 % in 5 von 83 Vergleichen vor, immer mit der Markthalle und in großen Dörfern, ohne Rückstand. Andere Karten sind nicht im Einzelvergleich gemessen, Dörfer um 1.000 Haushalte nur mit Tor zur Welt.

## Offen für Stephan: Käufe kurz VOR dem gemeinsamen Zeitpunkt

Alle neuen Wirkungen gelten ab dem gemeinsamen Zeitpunkt. Wer kurz vorher Markthalle oder Börse kauft, kauft noch nach den alten Regeln, und das kann nach dem Start Haushalte kosten. Gemessen mit Käufen vier Tage vor dem Start ([Werte](validierung/grunddorf-kauf-vor-start.csv)):

| Start | Dorf | Prüftage | Markthalle und Börse | zwei laufende Stiftungen | bezahlte Begegnung |
| --- | --- | --- | --- | --- | --- |
| 1. Dezember | Tor zur Welt | 150 | **60 Tage, höchstens 3 Haushalte** | 0 | 0 |
| 20. Dezember | Werkbank | 150 | 1 Tag, 1 Haushalt, vor dem Start | 0 | 0 |
| 15. September | Kornkammer | 150 | 0 | 0 | 0 |
| 15. Juni | Tor zur Welt | 270 | 2 Tage, 1 Haushalt | 0 | nicht geprüft |
| 15. Juni | Werkbank | 270 | 1 Tag, 1 Haushalt, vor dem Start | 0 | 0 (150 Tage) |
| 15. Juni | Kornkammer | 270 | 0 | 0 | nicht geprüft |

Ein Start im Sommer oder Frühherbst vermeidet das Problem in diesen Dörfern fast ganz, aber nicht vollständig.

Zwei Ursachen:
1. **Hausplatz:** Vor dem Start gilt noch kein Platztausch. Der Bau kann einen Hausplatz belegen, wie heute im laufenden Spiel.
2. **Mehr Familien im Winter:** Das gekaufte Wachstum ist gewollt und bleibt. Beim Start im Winter wohnen dadurch aber schon mehr Familien im Dorf und essen aus demselben Vorrat. Der Zuzug pausiert früher, und das Dorf ohne den Kauf zieht für einige Wochen vorbei. Selbst wenn der Platztausch im Modell auch für diese Käufe galt, blieben im ungünstigsten Fall 26 Tage und 2 Haushalte.

Laufende Stiftungen mit gutgeschriebenem Wachstumsrest und eine bezahlte Begegnung zeigten in keinem Fall einen Rückstand.

Das wird hier **nicht** durch eine Ausnahme gelöst. Über den Umgang damit entscheidet Stephan, spätestens mit dem Datum des gemeinsamen Zeitpunkts.

## Kosten

Lasttest mit 277 künstlichen Dörfern auf sieben Karten, alle älter als die Schonfrist, jedes einmal am Tag fällig, eigene PostgreSQL-Datenbank:

| | Regelfassung 2, Lauf alle 5 Minuten | **Regelfassung 3, alle 5 Minuten** | Regelfassung 3, alle 15 Minuten |
| --- | --- | --- | --- |
| Zeit je gebuchtem Dorftag im Durchschnitt | 1,15 s | **1,42 s** | 1,70 s |
| längster Lauf nach dem Start | 5,6 s | **5,4 s** | 7,8 s |
| höchstens wartende Dörfer nach einem Lauf | 0 | **0** | 32 |
| Fehler, halbe Buchungen, Lücken | 0 | **0** | 0 |

**Ein Lauf alle 5 Minuten reicht, alle 15 Minuten nicht.** Mit 15 Minuten warteten in den ersten 13 Stunden durchgehend Dörfer auf ihren Tag, und auch danach blieb kaum Luft. Gebucht wurde alles, nur später. Der Wechsel auf 5 Minuten ist schon als eigener Schritt vorgesehen ([Öffentliche Kopplung](ft4-e1-oeffentlich.md)) und gehört vor den gemeinsamen Zeitpunkt. Ein erster Lasttest mit veraltetem Programmstand ist ungültig und hier nicht verwendet.

Ein einzelnes Dorf mit 700 bis 975 Haushalten braucht 4 bis 5 Sekunden je Tag. Ein Lauf bucht den ersten fälligen Tag eines Dorfs immer zu Ende; kein Dorf bleibt deshalb hängen.

## Datenbank

[`vorlage.sql`](sql/ft4-grunddorf/vorlage.sql) steht außerhalb des Journals. Sie legt genau eine Lesefunktion an (`grunddorfstand`, nur für den Server). Keine Tabelle, keine Zeile, kein Stichtag, kein bestehendes Recht. Gebucht wird weiter über `dorftag_book` (0221). Dazu [lesende Prüfung](sql/ft4-grunddorf/zustand.sql) und [Rücknahme](sql/ft4-grunddorf/ruecknahme.sql), die nach dem ersten gebuchten Tag nach Regelfassung 3 abbricht.

Reihenfolge bei einer späteren Freigabe: Vorlagen einspielen, prüfen, Code mit Zeitpunkt veröffentlichen, erst danach beginnt der Zeitpunkt. Die öffentliche Kopplung braucht statt 0227 und 0228 einen neuen Stichtag und neue Nummern.
