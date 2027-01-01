# FT4 E1, Regelfassung 3: Zuzug am Grunddorf

Stand 01.01.2027. Auftrag Stephan („Ersatzwirkungen und neuer Zuzugs-/Vorratsrechenweg vorbereiten“, Teil B). **Gebaut und abgeschaltet** (`GRUNDDORF_SINCE = null`). Kein Stichtag, keine Migration, nicht veröffentlicht. Die Testkarte `lab` läuft ab 05.01.2027 mit der bisherigen Regelfassung 2.

## Das Problem

Ein Kauf belegt den Platz eines Wohnhauses. Die Familie wohnt dann in einem anderen Haus und hat dort eine Person mehr oder weniger. Der Vorrat verschiebt sich um diese Mahlzeiten und mit ihm der nächste Zuzug. So lag ein Dorf **mit** Heiler, Badestube oder Feuerwehr bis zu 49 Tage hinter demselben Dorf ohne diesen Kauf. Das verletzt die Tagesgrenze null.

## Der neue Rechenweg

Neben dem wirklichen Dorf wird jeden Dorftag ein **Grunddorf** gerechnet: dasselbe Dorf mit denselben Käufen und allen ihren Wirkungen, nur hat kein Bau einen Hausplatz belegt. Gäste, Waisen, Wanderer und Brände zählen dort nicht.

| Schritt | Wo | Was |
| --- | --- | --- |
| 1 | Grunddorf | Die bekannte Prüfung E1 (Kurve B, zwei Jahre Vorschau ohne Mangel), aber strenger: **30 % Reserve statt 20 %**. Sie sagt, wie viele Familien kommen dürfen. |
| 2 | wirkliches Dorf | Seine eigene Vorschau ab dem **gebuchten** Vorrat muss für dieselbe Zahl zwei Jahre ohne Mangel bleiben, mit den **vollen 20 % Reserve** wie bisher, und der Tag selbst muss gedeckt sein. |
| 3 | wirkliches Dorf | Reicht es nicht, ziehen nur so viele Familien zu, wie es ernährt, notfalls keine. E1 geht vor. |
| 4 | wirkliches Dorf | Gebucht wird allein der wirkliche Tag, mit Gästen und Waisen wie bisher (C3, C11). |

Zwei Dörfer, die sich nur durch einen Kauf ohne eigene Wirkung auf Nahrung unterscheiden, haben dasselbe Grunddorf. Deshalb lassen sie an jedem Tag gleich viele Familien zu.

### Keine Nahrung aus dem Nichts

Der Rechenvorrat des Grunddorfs ist eine Prüfgröße. Er steht neben dem gebuchten Tag im Beleg (`beleg.grund`) und wird nie gegessen, verrechnet oder gutgeschrieben. Gebuchter Vorrat, Ernte, Essen und Verderb gehören allein zum wirklichen Dorf und werden je Ware auf Erhaltung geprüft. Der Test vergleicht jeden gebuchten Tag mit derselben Rechnung ohne Grunddorf.

### Warum 30 % am Grunddorf

Der wirkliche Vorrat weicht vom Rechenvorrat ab: Gäste und Waisen essen mit, Familien wohnen anders. Zwei andere Fassungen sind gemessen und verworfen:

| Reserve Grunddorf / wirkliches Dorf | Ergebnis |
| --- | --- |
| 20 % / keine | 1 bis 8 Mangeltage in 5 von 15 Jahresläufen. Das hätte E1 gelockert. |
| 20 % / 20 % | kein Mangel, aber wieder bis zu 5 Rückstandstage, weil der wirkliche Vorrat entscheidet |
| **30 % / 20 %** | kein Mangel, kein Rückstand |

**30 % ist ein neuer Wert und braucht Stephans Entscheidung.** E1 selbst bleibt ungekürzt.

### Nachvollziehbar je Dorf und Tag

Jede Tageszeile nach Regelfassung 3 trägt den Vorrat des Dorfs, die Zulassung und ihren Grund, dazu Bauziel und Rechenvorrat des Grunddorfs. Aus der Zeile vorher lässt sich jeder Tag nachrechnen. Passt der gelesene Stand nicht zum letzten gebuchten Tag, bucht der Server nichts und meldet einen Fehler. Er fängt nie still von vorn an.

### Wohnungen: neu und zu entscheiden

Ohne diesen Teil blieb ein Rückstand von bis zu drei Tagen, weil eine zugelassene Familie auf ihr Haus warten musste. Deshalb gilt ab Regelfassung 3:

- **Einlieger:** Eine zugelassene Familie ohne eigene Wohnung kommt bei Nachbarn unter, bis der Plan ihr Haus gebaut hat. Sie isst, arbeitet und zahlt Steuer wie jede andere.
- **Ersatzbau:** Der Plan darf für jeden eigenen Bau ein Wohnhaus mehr vorsehen.

Das kommt regelmäßig vor: In den gemessenen jungen Dörfern waren an 16 bis 41 Tagen Familien ohne eigene Wohnung. **Berichtigt am 01.01.2027:** In Dörfern vom Oktober 2026, die ab Januar 2027 gekoppelt wachsen, sind es 63 bis 221 von 361 Tagen, im Mittel 15 bis 17 Familien, höchstens 23 und nie mehr als 7 % der Haushalte. Die frühere Angabe „an keinem“ galt nur für kurze Vergleiche. In dieser Zeit wohnen mehr Familien im Dorf, als es Wohnungen gibt. **Das ist eine neue Regel, die das Papier vom 31.12.2026 nicht nannte.** Sie ist mit abgeschaltet und braucht Stephans Entscheidung.

## Was unverändert bleibt

- Ohne Zeitpunkt gilt überall Regelfassung 2, mit denselben Ergebnissen.
- Nicht gekoppelte Karten fragen nichts zusätzlich ab; Häuser, Haushalte und Plan sind gleich.
- Alte gebuchte Tage behalten ihre Regelfassung. Ein Wechsel mitten in der Geschichte beginnt beim gebuchten Vorrat und Bauziel.
- E1 am wirklichen Dorf, E9, Schonfrist, Parameter und Gästeregeln sind nicht geändert.

## Messung: Tagesgrenze null

Dasselbe Dorf mit und ohne genau einen Kauf, Tag für Tag verglichen ([Werte](validierung/grunddorf-tagesgrenze.csv), [Werkzeug](../scripts/grunddorf/grenze.ts)). Rückstand heißt: weniger belegte Plätze als ohne den Kauf.

| Kauf | Vergleiche | mit Rückstand | Mangeltage |
| --- | --- | --- | --- |
| 25 Bauten und Ausbauten ohne eigenes Wachstum | 206 | **0** | 0 |
| 2 Begegnungsboni nach heutiger Wirkung | 6 | 0 | 0 |
| **Handelsbauten** mit Wachstum (Markthalle, Börse, Leuchtturm, Oper) | 29 | **3** | 0 |

Drei Lagen, sechs Gründungszeiten von Oktober 2026 bis Dezember 2027, vier Satzungen, Erträge 100, 80 und 50 %, je 45 bis 60 Tage nach dem Kauf. Die härtesten Fälle der alten Regel (Heiler 14 Tage, Feuerwehr 11, später Kopplungsbeginn 27 Tage) haben jetzt keinen Rückstandstag.

**Die drei Fälle mit Rückstand:** Tor zur Welt, gegründet am 20.09.2027, Kauf 75 Tage nach Beginn. Markthalle, Börse und Oper kosten dort an **2 Tagen bis zu 2 Haushalte**. Diese Bauten bringen rund 70 bis 80 zusätzliche Wachstumsstunden in 60 Tagen, weil sie den Handel heben.

**Ursache, berichtigt am 01.01.2027:** In diesen drei Fällen liegt es an der Suche nach der größten zulässigen Haushaltszahl (`zuzug.ts`, `grunddorf.ts`). Sie halbiert den Bereich und setzt voraus: Reicht die Nahrung für 150 Haushalte nicht, dann auch nicht für 151. Das stimmt nicht immer, denn die nächste Familie kann den fehlenden Bauern mitbringen. Prüft man jede Zahl, verschwinden diese drei Fälle. In größeren Dörfern bleiben aber Rückstände durch das Wachstum selbst, bis zu 28 Tage ([Entscheidungsvorlage](https://github.com/retrogames23/samenland/blob/claude/ersatzwirkungen/docs/handelsbauten-stiftung-alternativen.md)). Die Suche ist hier noch nicht geändert.

**Die Tagesgrenze null ist damit für alle Käufe ohne Wachstum in jeder Messung gehalten, für Handelsbauten und Stiftung nicht.** Bei der Stiftung gab es in 7 Vergleichen einen Rückstandstag ([Vorlage](https://github.com/retrogames23/samenland/blob/claude/ersatzwirkungen/docs/stiftung-mit-kopplung.md)). Was mit dem Wachstum der Handelsbauten geschieht, muss Stephan entscheiden.

An zwei Tagen fehlte ein sichtbarer Haushalt, obwohl gleich viele zugelassen waren: Brand oder Wanderschaft traf eine andere Familie.

## Messung: E1 und Dauer

Regelmäßig spielender Schulze mit Bauernsatzung, Gründung am 4. Januar, April, Juli, September und Oktober, drei Lagen, 365 Tage ([Werte](validierung/grunddorf-jahreslaeufe.csv)):

| | bisherige Regel | Grunddorf |
| --- | --- | --- |
| Mangeltage in 15 Läufen mit normalem Ertrag | 0 | **0** |
| Haushalte nach einem Jahr | 508 bis 676 | 536 bis 689 |
| Unterschied je Lauf nach einem Jahr | – | 4 % weniger bis 13 % mehr |
| Mangeltage bei Ertrag 80 % (August / November) | 66 / 26 | 65 / 10 |
| Mangeltage bei Ertrag 50 % (Februar / August / November) | 179 / 240 / 180 | 170 / 240 / 134 |

In Missjahren mangelt es nach beiden Regeln; niemand zieht dann zu. Das Grunddorf macht es nicht schlechter.

## Verbleibende Lücke

**Ein Beweis für jeden denkbaren Fall ist das nicht.** Nachtrag vom 01.01.2027: Heiler und Beginenhof hatten in einer weiteren Messung (Werkbank, gegründet 20.10.2027, Ertrag 80 %) je einen Tag mit einem Haushalt Rückstand. Bei normalem Ertrag trat das nicht auf; Missjahre gibt es im Spiel nicht. Lässt das Grunddorf Familien zu und kann das wirkliche Dorf sie nicht ernähren, zieht niemand zu (Schritt 3), und dann könnte ein Kauf doch einen Tag kosten. E1 und Tagesgrenze null widersprechen sich in diesem Augenblick, und E1 gewinnt. Dazwischen liegen 10 Punkte Reserve. In allen Vergleichen und Jahresläufen mit normalem Ertrag kam an keinem Tag vor, dass E1 Familien zurückhielt, die das Grunddorf zugelassen hätte. Das Werkzeug zählt solche Tage (`gehalten`).

Nicht gemessen sind Tor zur Welt mit dem Dorf vom Oktober 2026, andere Karten, Dörfer über 400 Haushalte und mehrere Käufe auf einmal über lange Zeit.

## Kosten

Ein Dorftag kostet im Modell etwa 120 bis 460 ms je nach Dorfgröße, bei Regelfassung 2 etwa 120 bis 210 ms in vergleichbaren kleineren Dörfern. Der Lasttest des Nachholens (277 Dörfer) gilt nur für Regelfassung 2 und **muss vor einem Stichtag wiederholt werden**.

## Datenbank

[`vorlage.sql`](sql/ft4-grunddorf/vorlage.sql) steht außerhalb des Journals. Sie legt genau eine Lesefunktion an (`grunddorfstand`, nur für den Server). Keine Tabelle, keine Zeile, kein Stichtag, kein bestehendes Recht. Gebucht wird weiter über `dorftag_book` (0221). Dazu [lesende Prüfung](sql/ft4-grunddorf/zustand.sql) und [Rücknahme](sql/ft4-grunddorf/ruecknahme.sql), die nach dem ersten gebuchten Tag nach Regelfassung 3 abbricht.

Reihenfolge bei einer späteren Freigabe: Vorlage einspielen, prüfen, Code mit Zeitpunkt veröffentlichen, erst danach beginnt der Zeitpunkt.

## Abhängigkeiten

- **Teil A (`docs/ersatzwirkungen.md`):** gehört in denselben Start. Ohne A bringen Boni weiter Wachstumsstunden.
- **PR #293 (Platztausch):** unabhängig. Er schützt Dörfer **ohne** Kopplung, diese Regel Dörfer **mit** Kopplung. Beide zusammen sind zusammengeführt und gemessen; beim Zusammenführen gibt es Konflikte in `world.ts` und `households.ts`.
- **0227 und 0228:** die öffentliche Kopplung braucht einen neuen Stichtag und neue Nummern.
