# Ersatzwirkungen statt gekaufter Wachstumsboni

Stand 01.01.2027. Auftrag Stephan („Ersatzwirkungen und neuer Zuzugs-/Vorratsrechenweg vorbereiten“, Teil A). **Gebaut und abgeschaltet.** Kein Stichtag, keine Migration, nicht veröffentlicht. **Werte von Stephan am 01.01.2027 bestätigt**, ohne Kaufpause. Sie stehen fest in [`ersatzwirkungen-werte.csv`](validierung/ersatzwirkungen-werte.csv); ein Test vergleicht sie mit dem Code und mit der gemessenen Tabelle der Gegenwerte.

## Warum

Gekauftes Wachstum lässt Familien früher einziehen. Sie essen früher mit, der Vorrat ist kleiner, und die nächste Familie kommt später. An einzelnen Tagen hat das Dorf dann **mit** dem Kauf weniger Haushalte als ohne. Das verbietet die Tagesgrenze null, sobald Zuzug und Nahrung gekoppelt sind.

## Was sich ab einem Stichtag ändert

Betroffen sind genau die 44 Antworten, die heute Wachstum bringen: 27 bezahlte (Besucher, Hochzeitsfest, Wirt, Jahrmarkt, Erntefest, Dorffragen) und 17 kostenlose oder bezahlte mit Einnahme. **Kein Preis ändert sich.**

| Neue Wirkung | Regel |
| --- | --- |
| Holz und Stein | ins Lager, soweit es passt. Passt bei einer bezahlten Antwort nichts hinein, ist sie gesperrt und kostet nichts. |
| +5 Wohlstand, 3 bis 5 Tage | bringt Steuer. Zwei solche Zeiten addieren sich nicht, es gilt das spätere Ende. Der Wohlstand bleibt höchstens bei 100. |
| Niemand erkrankt, 3 bis 7 Tage | bringt Steuer. Auch hier gilt das spätere Ende. |

Die Tabelle je Antwort steht an einer Stelle: [`ersatzwirkung.ts`](../src/game/ersatzwirkung.ts) (`ERSATZ`), für die Datenbank gespiegelt in der [Vorlage](sql/ersatzwirkungen/vorlage.sql).

- **Kostenlose Antworten** bringen auch kein Wachstum mehr, sondern eine kleinere Gabe. Sonst läge der Zahlende zurück. Nach Abzug des Preises bringt jede bezahlte Antwort mehr Material als jede kostenlose auf dieselbe Frage.
- **Keine Kaufpause** (Entscheidung Stephan 01.01.2027): Die vorgeschlagenen 7 Tage zwischen zwei bezahlten Gaben von Besuchern sind gestrichen, und keine andere Sperre ersetzt sie. Wer jeden Besucher bezahlt, kommt auf 11 bis 27 bezahlte Gaben in 30 Tagen und dabei auf 165 bis 449 Mark Überschuss. Begrenzt ist das nur durch das Lager und dadurch, wie oft Besucher kommen. Die Sperre ab sechs Wachstumsboni entfällt ebenfalls, weil es keine mehr gibt. Die Material-Angebote von Händler und Jahrmarkt behalten ihre eigene Pause von 14 Tagen.
- **Erntefest:** 20 Mark für 7 Holz und 3 Tage +5 Wohlstand.

### Abweichungen vom Papier vom 31.12.2026

Bei neun bezahlten Dorffragen brachte die vorgeschlagene Gabe nach Abzug des Preises nicht mehr als eine andere Antwort auf dieselbe Frage. Sie ist deshalb um 1 bis 3 Holz höher: Zaun, Flurschau, Rotte je 7 statt 6, Schwarm 5 statt 4, Besthaupt 13 statt 11, Wolfsspur und Kornmiete 9 statt 7, Scharwerk 10 und 4 statt 8 und 4, Brot 14 statt 11. Das Papier nannte für die kostenlosen Antworten nur „eine kleine Holzgabe“; die Werte hier sind neu. Die Waldmast bringt drei Tage ohne Krankheit, das Besthaupt auf Bitte 2 Stein.

## Bereits bezahlte und laufende Boni

Niemand verliert, was er bezahlt hat:

1. Jede Wachstumsstunde, die bis zum Stichtag verdient ist, bleibt für immer.
2. Der Rest eines noch laufenden Bonus wird **im Augenblick des Stichtags auf einmal gutgeschrieben**. Danach wächst aus Boni nichts mehr nach.
3. Eine frühere Antwort bekommt keine neue Wirkung.

Der Stichtag ist kein eigener: `ERSATZ_SINCE` leitet sich aus dem gemeinsamen Zeitpunkt der Kopplung ab (`versorgung/kopplungsstart.ts`), für jede Karte.

## Messungen

**Gegenwert in Mark** ([Werte](validierung/ersatzwirkungen-gegenwert.csv)): drei Lagen, Dorftag 20, 75 und 200, regelmäßig spielender Schulze. Material zählt zum Grundpreis des Kontors (Holz 4, Stein 6 Mark), Steuer ist Tag für Tag mit und ohne Antwort gerechnet.

**Jede bezahlte Antwort bringt an jedem Messtag mehr, als sie kostet:** mindestens 8 Mark (Backtag, 20 Mark), höchstens 680 Mark (Gefolge zum Hansetag, Tag 200).

| Beispiel | Preis | Gegenwert Tag 20 | Tag 75 | Tag 200 |
| --- | --- | --- | --- | --- |
| Erntefest, Jahrmarkt | 20 | 28–49 | 82–115 | 215–394 |
| Hochzeitsfest | 60 | 86–113 | 174–231 | 399–704 |
| Witwe aufnehmen | 40 | 75–83 | 68–71 | 80–95 |
| Zimmermann für den Steg | 50 | 70 | 70 | 70 |
| Gefolge zum Hansetag | 150 | 212–239 | 300–357 | 525–830 |

Reine Materialgaben sind immer gleich viel wert, Wohlstand wächst mit dem Dorf.

**Haushalte:** Siehe Abschnitt „Tagesgrenze“.

## Tagesgrenze null

- **Die Wirkung selbst ändert nichts.** Im Test sind Wachstumsstunden, Haushalte, Bewohner und Berufe eines Dorfs mit allen 44 Antworten an zwölf Zeitpunkten gleich wie ohne.
- **Die Begegnung selbst kann den Vorrat verschieben.** Eine beantwortete Begegnung ändert, wie lange Gäste im Dorf sind und mitessen. Nach der heute gebauten Zuzugsregel reicht das für einen Rückstand von einem Haushalt an einem Tag:

| Dorf | bezahlte Antworten | mit Rückstand | größter Rückstand |
| --- | --- | --- | --- |
| Kornkammer, gegründet 20.09.2027 | 27 | **26** | 1 Haushalt, 1 Tag |
| Tor zur Welt, gegründet 10.02.2027 | 27 | 0 | – |
| Werkbank, gegründet 10.06.2027 | 27 | 0 | – |
| zum Vergleich: Kornkammer 20.09.2027 mit den **heutigen** Boni | 27 | 26 | 1 Haushalt, bis zu 6 Tage |

[Werte je Antwort](validierung/ersatzwirkungen-tagesgrenze.csv).

- **Mit dem neuen Rechenweg (Teil B, `docs/ft4-e1-grunddorf.md`)** essen Gäste in der Zuzugsprüfung nicht mit:

**Nachtrag 01.01.2027:** Diese Vergleiche liefen höchstens 60 Tage und mit einer älteren Fassung von Teil B. Über 150 Tage, mit der endgültigen Fassung und allen neuen Regeln zusammen: acht bezahlte Antworten (Erntefest, Hochzeitsfest, Witwe, Brot fürs Spital, Absondern, Hansetag, Geselle, Waise) in drei Dörfern, 24 Vergleiche, **kein Rückstandstag, kein Mangeltag** ([Grunddorf](ft4-e1-grunddorf.md)).

Alle 82 Vergleiche: **kein Rückstandstag, kein Mangeltag** ([Werte](validierung/ersatzwirkungen-mit-grunddorf.csv)). Gemessen mit der damaligen Fassung von Teil B (Reserve 30 % / 20 %). In der Kornkammer alle 27 bezahlten Antworten, in Werkbank und Tor zur Welt je 14, dazu 27 Antworten, die schon vor Beginn der Kopplung bezahlt waren.

**Deshalb gilt: Teil A allein genügt nicht. A und B gehören in denselben Start.**

## Datenbank

[`vorlage.sql`](sql/ersatzwirkungen/vorlage.sql) steht außerhalb des Journals. Sie legt zwei Funktionen an, passt `encounter_guard` und `active_boons` an und ist auch eingespielt wirkungslos: `ersatz_since` ist auf jeder Karte NULL. Ein Stichtag ist eine zweite Migration, die nur diese eine Funktion ersetzt. Wohlstand und Krankheit rechnet nur TypeScript, wie bisher. Dazu [lesende Prüfung](sql/ersatzwirkungen/zustand.sql) und [Rücknahme](sql/ersatzwirkungen/ruecknahme.sql), die nach einem erreichten Stichtag abbricht. Vorlage und `zustand.sql` vergleichen auch den **Inhalt** der neuen Funktionen, nicht nur ihre Zahl. Die Rücknahme verweigert sich, sobald der Schalter einmal gesetzt war, auch wenn er wieder leer ist.

Die Vorlage erwartet `encounter_guard` im Stand von 0237. Ändert ein anderer Lauf ihn vorher, bricht sie ab und muss angepasst werden.

Reihenfolge bei einer späteren Freigabe: Vorlage einspielen, prüfen, Code mit Stichtag veröffentlichen, Stichtag-Migration, beides vor dem Augenblick.

## Nicht enthalten

Stiftung, Handelsbauten und Zwillingsbau haben eigene, darauf aufbauende Draft-PRs mit demselben Zeitpunkt ([Reihenfolge](reihenfolge-offene-prs.md)).

## Grenzen

- In Dörfern mit wenig Wohlstand sind die Beigaben am Anfang fast wertlos. Den Gegenwert trägt dort das Material.
- Wer sein Lager voll hat, kann bezahlte Antworten nicht geben. Das Fenster sagt es vorher.
- Die Anzeige ist auf einem Telefon nicht geprüft.
