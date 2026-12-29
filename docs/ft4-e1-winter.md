# FT4 E1 – Langsamer Anfang gekoppelter Neugründungen

**29.12.2026: Korrektur auf 45 Tage vorbereitet, siehe [Abschnitt 0](ft4-e1-schonfrist.md).**
**Entschieden am 26.12.2026: 30 Tage, im Herbst bis zum nächsten Monatsersten.** Umsetzung und genauere Prüfung aller Gründungstage: [ft4-e1-schonfrist.md](ft4-e1-schonfrist.md). „Kein Mangeltag“ gilt unten nur für Gründungen am 4. des Monats; den Mangel bei Gründung Ende August und Ende September beseitigt die Verlängerung.

Stand 26.12.2026 · nur Offline-Simulation in einer Wegwerfkopie · **keine Regel geändert, nichts entschieden.** Alle 46 Läufe: [CSV](validierung/ft4-e1-winter_2026-12-26.csv).

## Befund

Mit der gemergten Regel steht ein Dorf, das zwischen Oktober und Februar gegründet wird, monatelang fast still. Kornland, regelmäßiges Spiel:

| Gründung | Haushalte Tag 30 / 90 / 180 heute gekoppelt | Dorf ab Tag |
| --- | --- | --- |
| 4. Oktober | 29 / 29 / 32 | 225 |
| 4. November | 14 / 15 / 22 | 210 |
| 26. Dezember | 14 / 18 / 122 | 160 |
| 4. Februar | 16 / 20 / 328 | 120 |
| 4. Juli | 65 / 143 / 250 | 25 |
| ohne Kopplung, jeder gerechnete Monat | 80 / 143 / 426 | 25 |

**Ursache:** Der Anfangsvorrat wird für die Einwohner des ersten Tages bemessen, also für rund ein Dutzend Familien. Im Winter wächst fast nichts nach. Jede weitere Familie würde den Vorrat vor der Ernte aufzehren, deshalb zieht keine zu.

## Varianten, Gründung 26. Dezember

| Variante | Haushalte Tag 30 / 90 / 180 | Dorf ab Tag | Mangeltage |
| --- | --- | --- | --- |
| heute | 14 / 18 / 122 | 160 | 0 |
| ohne 20 % Reserve | 15 / 17 / 109 | 160 | 4 |
| dreifacher oder sechsfacher Anfangsvorrat | 21 / 23 / 133 | 155 | 0 |
| Versorgung beginnt nach 7 Tagen | 27 / 33 / 146 | 135 | 0 |
| Versorgung beginnt nach 14 Tagen | 52 / 62 / 211 | 25 | 0 |
| **Versorgung beginnt nach 30 Tagen** | **80 / 143 / 426** | **25** | **0** |

- Mehr Vorrat allein hilft kaum: Was über der Getreidegrenze des kleinen Dorfs liegt, verdirbt. Drei- und sechsfacher Vorrat ergeben deshalb dasselbe.
- **Eine Schonfrist von 30 Tagen löst den Stillstand am Anfang.** Alle zwölf Gründungsmonate: Dorf an Tag 25, kein Mangeltag. Ebenso in 14 Stichproben mit sparsamem und Gelegenheitsspiel, Werkbank und Tor zur Welt.
- Danach bremst die Nahrung weiter, wie beschlossen: Eine Gründung im September bleibt den Winter über bei rund 103 Haushalten statt bei 29 oder weniger.

## Was die Schonfrist bedeutet

- Der Anfangsvorrat wird dann für die rund 80 Haushalte des 30. Tages bemessen, nicht für die 14 des ersten. Es bleibt derselbe Rechenweg, den Bestandsdörfer am Stichtag durchlaufen, aber es ist **deutlich mehr geschenktes Getreide**. Ob das zu E9 („keine Mitgift“) und zu „keine Nahrung aus dem Nichts“ passt, entscheidet Stephan.
- In den ersten 30 Tagen hat Nahrung in einem neuen Dorf keine Wirkung.
- Der E9-Nachweis für Neugründungen (36 von 168 Fällen) müsste mit dem späteren Beginn neu gerechnet werden.
- Technisch hängt der erste Versorgungstag heute nur am Stichtag der Karte (`ersterTag`, Datenbankprüfungen). Die Änderung braucht eine Migration.

## Grenzen

240 Tage, kein Missjahr, ohne Gäste und Hochwasser. Rang alle fünf Tage geprüft. Die Läufe ohne Kopplung für Oktober und November beginnen 2026, die gekoppelten 2027. Wiederholen: [Patch](validierung/ft4-e1-winter_2026-12-26.patch), `winter.ts`.
