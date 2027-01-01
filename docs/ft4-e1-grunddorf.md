# FT4 E1, Regelfassung 3: Zuzug mit Grunddorf

Stand 01.01.2027. Auftrag und Entscheidungen Stephan, 01.01.2027. **Gebaut und abgeschaltet.** Kein Stichtag, keine Migration eingereiht, nicht veröffentlicht. Die Testkarte `lab` läuft ab 05.01.2027 mit der bisherigen Regelfassung 2 und wechselt erst zum gemeinsamen Zeitpunkt.

## Das Problem

Die Tagesgrenze null verlangt: Ein Kauf darf an keinem einzelnen Tag dazu führen, dass das Dorf weniger Haushalte hat als dasselbe Dorf ohne diesen Kauf. Mit der Nahrungskopplung verletzten Käufe das auf drei Wegen:

| Ursache | Was geschah | Behoben durch |
| --- | --- | --- |
| **Suche** | Die Rechnung halbierte den Bereich und nahm an: Reicht es nicht für 150 Haushalte, dann auch nicht für 151. Das stimmt nicht immer, denn die nächste Familie kann den fehlenden Bauern mitbringen. So wurde eine zulässige Zahl übersprungen. | Jede Zahl wird einzeln geprüft, von oben nach unten |
| **Platz und Pflege** | Ein Bau belegt einen Hausplatz, oder er gibt Platz für mehr Familien (Heiler, Bibliothek). Familien kommen früher und essen früher mit. Der Vorrat ist kleiner, im Spätwinter pausiert der Zuzug, und das Dorf ohne den Kauf zieht vorbei. | Grunddorf, siehe unten |
| **Gekauftes Wachstum** | Begegnungen, Handelsbauten, Stiftung und Zwillingsbau bringen Wachstumsstunden, mit derselben Folge. | andere Wirkungen: [#319](https://github.com/retrogames23/samenland/pull/319), [#331](https://github.com/retrogames23/samenland/pull/331), [#332](https://github.com/retrogames23/samenland/pull/332), [#293](https://github.com/retrogames23/samenland/pull/293) |

**Berichtigt am 01.01.2027:** Frühere Fassungen dieses Papiers meldeten in 206 Vergleichen keinen Rückstand für Käufe ohne Wachstum. Diese Vergleiche liefen 45 bis 60 Tage und endeten vor dem Spätwinter. Über 150 Tage lag die Werkbank mit Heiler bis zu 33 Tage und 6 Haushalte zurück. Deshalb ist die Rechnung neu gebaut, und jede Messung läuft jetzt 150 Tage.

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

**Strikte Tagesgrenze, 150 Tage, alle neuen Wirkungen zusammen** (Stapel bis [#293](https://github.com/retrogames23/samenland/pull/293)). Dasselbe Dorf mit und ohne genau einen Kauf, jeder einzelne Spieltag. Drei Lagen, vier Satzungen, Käufe im Februar, März, Mai, Juni und Dezember, Dörfer von 330 bis 975 Haushalten am Ende. [Alle Werte](validierung/grunddorf-150-tage.csv)

| Reserve im Grunddorf | Vergleiche | Tage mit Rückstand | Mangeltage | Tage, an denen das eigene Dorf die Obergrenze nicht trug |
| --- | --- | --- | --- | --- |
| **25 %** | 48 | 0 | 0 | 0, außer bei zwei Käufen mit Markthalle (siehe unten) |
| 20 % | 20 | 0 | 0 | auch ohne Kauf 17 Tage, mit Heiler 4, mit Stiftungen 16 |

**Warum 25 % und nicht 20 %:** Die Tagesgrenze hält nur sicher, solange die gemeinsame Obergrenze den Zuzug bestimmt. Bei 20 % rechnet das Grunddorf so knapp wie das wirkliche Dorf. In Tor zur Welt (375 Haushalte) trug das wirkliche Dorf die Obergrenze dann an bis zu 17 Tagen nicht. Ein Rückstand entstand nicht, aber der Schutz hing in diesen Tagen am Zufall. Bei 25 % kam das im selben Dorf nicht vor.

**Warum nicht 30 %:** Messung läuft noch.

**Die zwei Ausnahmen bei 25 %:** Im größten Dorf (Tor zur Welt, voll ausgebaut, je nach fehlenden Bauten 702 bis 975 Haushalte) trug das wirkliche Dorf die Obergrenze an 65 Tagen nicht (Markthalle) und an 85 Tagen nicht (acht Bauten zusammen, darunter die Markthalle). Die Markthalle bringt Nahrung und hebt damit die Obergrenze selbst. Das Dorf blieb nur unter seiner eigenen, höheren Grenze. Gegenüber dem Dorf ohne Kauf fehlte an keinem Tag ein Haushalt; ohne Kauf gab es dort keinen solchen Tag.

Ältere Werte mit 45 bis 60 Prüftagen: [grunddorf-tagesgrenze.csv](validierung/grunddorf-tagesgrenze.csv) (Reserve 30 und 20 %). Sie enden vor dem Spätwinter und sind kein Nachweis.

**Neu gegründete Dörfer mit der beschlossenen Schonfrist** (Versorgung ab Tag 46, 25 %, alle Bauten und Wirkungen des laufenden Spiels). [Werte](validierung/grunddorf-gruendungen.csv)

| Messung | Fälle | Mangeltage |
| --- | --- | --- |
| Vielspieler, alle zwölf Gründungsmonate, drei Lagen, vier Satzungen, 160 Tage | 144 | 0 |
| Jahresläufe und Gelegenheitsspieler | Messung läuft | – |

**Lange Wachstumspause nach einer Gründung im August:** 69 bis 84 Tage ohne neuen Haushalt, im Juli 38 bis 51, im Oktober 9 bis 23, in allen anderen Monaten höchstens 7. Das ist keine Folge der neuen Rechnung: Mit Regelfassung 2 sind es in denselben drei Dörfern 65 bis 80 Tage statt 70 bis 84. Wahrscheinliche Ursache: Ihre Versorgung beginnt nach der Schonfrist Mitte September. Der beschlossene Anfangsvorrat (E9) ist für Juni bis September null, und vor dem Winter kommt nur noch wenig Ernte herein. E1 lässt deshalb lange niemanden zu. E9 ist beschlossen und hier nicht geändert.

**Ohne Schonfrist gäbe es Mangel.** Begänne die Versorgung am Gründungstag, hätte ein Dorf (Kornkammer, Bauern, Gründung im April) zwischen Tag 45 und 57 zwölf bis dreizehn Mangeltage. Ältere Jahresläufe ohne Schonfrist und mit 30 % Reserve: [Werte](validierung/grunddorf-jahreslaeufe.csv). Ursache ist eine bestehende Regel des Rechenkerns, nicht das Grunddorf: Sobald die erste Mühle einen Müller hat, zählt Getreide als Brot, und das Dorf bestellt nur noch halb so viele Felder. Die nächste Ernte fällt kleiner aus. Die Vorschau rechnet mit den Bauten von heute und sieht die erste Mühle nicht voraus. Mit Schonfrist trat das in keinem Fall auf. Der Rechenkern ist nicht geändert. **Die Schonfrist ist damit eine Voraussetzung** für die öffentliche Kopplung.


## Was unverändert bleibt

- Ohne Zeitpunkt gilt überall Regelfassung 2, mit denselben Ergebnissen. Nicht gekoppelte Karten fragen nichts zusätzlich ab.
- Alte gebuchte Tage behalten ihre Regelfassung. Ein Wechsel mitten in der Geschichte beginnt beim gebuchten Vorrat.
- E1 am wirklichen Dorf mit 20 %, E9, Schonfrist, Parameter und Gästeregeln sind nicht geändert.

## Verbleibende Lücke

**Ein Beweis für jeden denkbaren Fall ist das nicht.** Lässt das Grunddorf Familien zu und kann das wirkliche Dorf sie nicht ernähren, zieht niemand zu (Schritt 3). Dann könnte ein Kauf doch einen Tag kosten. E1 und Tagesgrenze widersprechen sich in diesem Augenblick, und E1 gewinnt. Das Werkzeug zählt solche Tage (`gehalten`). Solche Tage kamen bei 25 % nur in einem Dorf mit über 700 Haushalten und nur mit der Markthalle vor, ohne Rückstand. Nicht gemessen sind andere Karten; über 600 Haushalte ist nur dieses eine Dorf im Einzelvergleich geprüft.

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

Messung läuft noch.

## Datenbank

[`vorlage.sql`](sql/ft4-grunddorf/vorlage.sql) steht außerhalb des Journals. Sie legt genau eine Lesefunktion an (`grunddorfstand`, nur für den Server). Keine Tabelle, keine Zeile, kein Stichtag, kein bestehendes Recht. Gebucht wird weiter über `dorftag_book` (0221). Dazu [lesende Prüfung](sql/ft4-grunddorf/zustand.sql) und [Rücknahme](sql/ft4-grunddorf/ruecknahme.sql), die nach dem ersten gebuchten Tag nach Regelfassung 3 abbricht.

Reihenfolge bei einer späteren Freigabe: Vorlagen einspielen, prüfen, Code mit Zeitpunkt veröffentlichen, erst danach beginnt der Zeitpunkt. Die öffentliche Kopplung braucht statt 0227 und 0228 einen neuen Stichtag und neue Nummern.
