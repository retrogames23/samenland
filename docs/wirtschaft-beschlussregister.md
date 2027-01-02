# Beschlussregister Wirtschaftsumbau: P2-B01 bis P2-B17 und E1 bis E9

Stand 24.12.2026, zuletzt ergänzt am 02.01.2027 · Codestand `main` `44ba49c` (danach nur Dokumentation) · Teil des [Masterplans](MASTERPLAN_WIRTSCHAFT.md), nachrangig zu den [Designgrundsätzen](WIRTSCHAFT_DESIGNGRUNDSAETZE.md)

**Ergebnis der Recherche:** Alle 26 Beschlüsse sind inhaltlich belegt. Für keinen liegt der ungekürzte Originalwortlaut vor. Kein Eintrag in diesem Register ist ein Ersatz-Wortlaut.

## 1. Lesehilfe

**„Dokumentierter Inhalt“** gibt den Beschluss sinngemäß wieder, so wie ihn die Quelle festhält. Es ist kein Zitat von Stephan, außer es steht in Anführungszeichen mit Quelle.

**Gültigkeit:**

| Angabe | Bedeutung |
|---|---|
| gilt | keine spätere Änderung gefunden |
| gilt, präzisiert | spätere Entscheidung legt Einzelheiten fest |
| teilweise abgelöst | spätere Entscheidung ändert einen Teil |
| abgelöst / erledigt | keine Vorgabe mehr für neue Arbeit |

**Ebenen:** B beschlossen · I implementiert · G gemergt · M migriert · V veröffentlicht · A aktiv · F fachlich abgenommen. „–“ heißt nicht nötig, „nein“ heißt auf `main` nicht gefunden.
Eine Umsetzung beweist keine Produktfreigabe; ein fehlender Eintrag im Repository beweist nicht, dass es keinen Beschluss gab. **Fachlich abgenommen ist nur E9** (29.12.2026, mit Einschränkungen).

### Quellen

| Kürzel | Quelle | Art |
|---|---|---|
| **N** | Projektnotizen des Assistenten aus den Chats mit Stephan, laufend geführt 09. bis 24.12.2026 | sinngemäße Mitschrift, außerhalb des Repositorys |
| **L1** | Auftrag im Lovable-Projektchat, 10.12.2026, 00:18 UTC, Abschnitt „Entscheidungen von Stephan, Gruppe 1“ | zeitnahes Dokument |
| **L2** | Auftrag im Lovable-Projektchat, 10.12.2026, 22:22 UTC, Datenrunde mit 48 Abfragen, samt Ergebnisbericht | zeitnahes Dokument |
| **Ü** | Übergabe „Umsetzung Wirtschaftsumbau FT2 bis FT5“, 19.12.2026, von Stephan eingereicht, Abschnitt 5 „Bereits beschlossene Regeln“ | zeitnahes Dokument |
| **BB** | Bestandsbericht FT2–FT5, 19.12.2026, aus dem ZIP „Referenzunterlagen FT3–FT5“ | Sekundärquelle, nennt die Originale |
| **GF** | Gesamtfahrplan FT3–FT5, Fassung 3, 20.12.2026 | Sekundärquelle, nennt die Originale |
| **C** | Auftrag vom 20.12.2026 mit den Entscheidungen C1 bis C11 zu FT3-1 | Originalauftrag |
| **S24** | Auftrag von Stephan vom 24.12.2026, 21:01 Uhr, Abschnitt 1 „Neue Produktentscheidungen“ | Originalauftrag |
| **AP2** | Auftrag vom 21.12.2026 zu FT3-3 AP2, Abschnitt 3 | Originalauftrag |
| **Repo** | Code, Migrationen und Dokumente auf `main` | Primärquelle für die Umsetzung |

### Was gesucht und nicht gefunden wurde

Durchsucht wurden Projektnotizen, eingereichte Aufträge, ZIP-Übergaben, die eigenen Claude-Dokumente zu Samenland, Google Drive, die letzten 100 Nachrichten des Lovable-Projektchats (ab 09.12.2026), die PR-Liste und die Git-Historie. Nicht auffindbar sind die Originale:

- Beschlusspapier vom 10.12.2026 mit P2-B01 bis B17 (L2 nennt es und führt B16 dort noch als „D14“)
- Entscheidungsgrundlage Fassung 2b und Umsetzungsplan 5.2.1
- Produktentscheidungsdossier vom 15.12.2026 und Stephans Antwort dazu mit E1 bis E9
- Zielregelwerk, Soll-Architektur, Implementierungsplan und Parameterregister (AP2) vom 15.12.2026

Die alten Chats selbst sind von hier aus nicht durchsuchbar.

### Achtung: mehrfach vergebene Kennungen

| Kennung | Bedeutungen |
|---|---|
| E1 bis E9 | **hier:** Entscheidungen vom 15.12.2026. Andere Zählungen: Entscheidungsgrundlage 2b (dort E1 Markttag, E3b Speicher 3), AP3-9/AP3-10 (E1 bis E6 in `world.ts` und den Plan-Tests), G0 Gemeindebauten (E6, E7) |
| E-A bis E-F | Entscheidungen zum Wachstumsumbau, 09.12.2026 |
| P1 bis P5 | Designprinzipien vom 09./10.12.2026; **nicht** Prio 0 bis 5 und nicht die Pakete P1 bis P6 |
| D11, D14 | D-Nummern des Masterplans v7.2; „D14“ im Beschlusspapier meinte P2-B16 |

---

## 2. P2-B01 bis P2-B17 – beschlossen am 10.12.2026

Quelle aller Einträge ist N, sofern keine weitere genannt ist. Am **14.12.2026** bestätigte Stephan, dass die Beschlüsse gelten und nur die offenen Punkte bearbeitet werden (N).

### P2-B01 – Wachstumskurve B

- **Dokumentierter Inhalt:** Das Dorfwachstum folgt Kurve B.
- **Weitere Belege:** Ü („Wachstumskurve B“); Repo: `growth-curve.ts` mit allen Stützstellen aus der freigegebenen Datei.
- **Gültigkeit:** gilt, präzisiert. 17.12.2026: 26 Stützstellen, Bedarf aufgerundet, nach 20.000 Wachstumsstunden konstant.
- **Ebenen:** B ja · I/G **teilweise**, als Bedarfsgröße der Dorfplanung (AP3, PR #188, #192) · M – · V `c70970c` · A 21.12.2026 · F nein.
- **Grenze:** Kurve B steuert das Bauland, nicht den Einzug von Familien. Das ist E1/FT4.

### Grenze für Haushaltsverluste durch Käufe

- **Inhalt:** Kein Kauf darf durch seine eigene Wirkung an irgendeinem Tag einen Haushalt kosten, verglichen mit demselben Dorf ohne ihn. Die Abnahmegrenze ist null; ausgeglichen werden gekaufte und gesperrte Felder durch zusätzliche Siedlungsfläche, nicht Ruinen.
- **Quelle:** Stephan, 09. und 10.12.2026, im Chat zum Wachstumsumbau; hier am 27.12.2026 nachgetragen.
- **Ebenen:** B ja · I nein, gemessen in der [Kaufwirkungsmatrix](kaufwirkungsmatrix.md), Abschnitt 6. Der [Platztausch](hausplatz-kaeufe.md) liegt abgeschaltet zur unabhängigen Prüfung vor (PR #293, 31.12.2026) und ist keine freigegebene Regel.
- **Zwillingsbau (Stephan, 31.12.2026):** Ein bereits stehendes Haus darf einem Zwillingsbau niemals weichen. Der Bau bekommt einen anderen geeigneten Platz; gibt es keinen, wird er nicht gebaut. B ja · I in PR #293, abgeschaltet · V nein · F nein.
- **Zwillingsbau, Sperre zuerst (Stephan, 31.12.2026):** Vor der ersten Zahlung stehen ein geeigneter Bauplatz und seine verbindliche Reservierung fest; ohne Platz keine Zahlung. Keine Frist, keine Rückzahlung, keine Änderung der Kassenfunktion. Ersetzt die am selben Tag getroffene Entscheidung, eine Hälfte ohne Platz vorzumerken und zu erstatten ([Beschreibung](zwillingsbau-absicherung.md)). B ja · I in PR #293, abgeschaltet · Migration nur als Vorlage · V nein · F nein.
- **Zwillingsbau, Wachstumsbonus (Stephan, 31.12.2026):** Boni schon fertiger Bauten bleiben unverändert. Für neue Bauten ist er durch den Wohlstandspunkt **ersetzt** (nächster Beschluss vom selben Tag).
- **Null-Grenze als Tagesgrenze (Stephan, 31.12.2026):** Ein Kauf darf an keinem einzelnen Spieltag dazu führen, dass das Dorf weniger Haushalte hat als dasselbe Dorf ohne diesen Kauf. Das gilt auch für vorübergehende Rückstände durch den Wachstumsbonus des Zwillingsbaus; spätere Aufholung erfüllt die Grenze nicht. B ja · I für den Zwillingsbau in PR #293 (abgeschaltet), für andere bezahlte Wachstumsboni bei Nahrungskopplung **nein** · V nein · F nein.
- **Zwillingsbau, Weg zur Tagesgrenze (Stephan, 31.12.2026):** Keine Ausnahme von E1 oder der Nahrungsversorgung (Alternative B) und kein Bau ohne messbaren Gegenwert (Alternative A). B ja.
- **Zwillingsbau, Wohlstand statt Wachstum (Stephan, 31.12.2026, „Alternative A“):** Jeder neue, fertige Zwillingsbau bringt jedem der beiden Partnerdörfer einen Wohlstandspunkt, auch über 100 hinaus, anstelle der 5 % Wachstum. Er wird zum Punkt des Meisters addiert, ohne gemeinsame Obergrenze von 101 (ergänzt P2-B10). Alles andere endet weiter bei 100. Bauten, die am Stichtag schon fertig sind, behalten ihre Wirkung und bekommen keinen Punkt ([Beschreibung](zwilling-wohlstand-pruefung.md)). B ja · I in PR #293, abgeschaltet · V nein · F nein.
- **Andere bezahlte Wachstumsboni bei Nahrungskopplung (OFFEN, 31.12.2026):** Alle gemessenen bezahlten Boni, auch Erntefest und Stiftung, verletzen im Modell die Tagesgrenze null, in neuen und in bestehenden Dörfern, gemessen von Oktober bis Februar; Ursache ist der kleinere Vorrat ([Befund](wachstumsboni-tagesgrenze.md)). Keine Ausnahme von der Grenze, keine Regeländerung und keine Kopplung ohne gesonderte Entscheidung (Stephan). B nein.
- **Öffentliche Nahrungskopplung verschoben (Stephan, 31.12.2026):** Der Termin 09.01.2027 entfällt, weil bezahlte Wachstumsboni die Tagesgrenze null verletzen. Die Grenze bleibt ohne Ausnahme; bisher verfügbare Käufe werden nicht als Ersatzlösung gesperrt; niemand verliert rückwirkend einen bezahlten Gegenwert. Ein neuer Termin ist nicht festgelegt. B ja.
- **Ersatzwirkungen und Rechenweg des Zuzugs (OFFEN, 31.12.2026):** Auch gewöhnliche Käufe verletzen mit Kopplung die Grenze, wenn sie ein Wohnhaus verdrängen. Vorschläge je Bonus und Zielarchitektur: [Alternativen](wachstumsboni-alternativen.md). B nein.

### P2-B02 – Familiengrößen

- **Dokumentierter Inhalt:** Mittlere Familiengröße linear zwischen 2,72, 3,09 und 3,69. Die Schwellen 1.080, 3.270 und 5.490 Wachstumsstunden sind nur eine Rechenannahme.
- **Weitere Belege:** Ü („Familienmittelwerte 2,72 / 3,09 / 3,69“).
- **Gültigkeit:** gilt, präzisiert. 15.12.2026: Die Werte gelten für neu einziehende Familien, nicht für den Bestand; bestehende Familien werden nicht künstlich vergrößert.
- **Ebenen:** B ja · I nein. Auf `main` hängt die Größe weiter an Hausart und Koordinate (`HOME_SIZES`).
- **Offen:** Schwellen nie bestätigt.

### P2-B03 – Familienidentität Variante A2

- **Dokumentierter Inhalt:** Die Familie bleibt an ihrer Wohnung; keine Tabelle für Familienkennungen.
- **Weitere Belege:** Ü („Familienidentität A2, keine separate persistente Familien-ID-Tabelle“).
- **Gültigkeit:** teilweise abgelöst durch E7 (15.12.2026): Identität unabhängig von der Wohnung. „Keine Familientabelle“ gilt weiter.
- **Ebenen:** B ja · I/G teilweise: feste Belegungsfolge in `households.ts` (`plannedRoster`, AP3) · V `c70970c` · A 21.12.2026 · F nein. Eine gespeicherte Identität gibt es nicht.

### P2-B04 – Zuordnung nach Hausart

- **Dokumentierter Inhalt:** Familien werden zuerst nach Hausart, dann nach einem festen Wohnungswert zugeordnet.
- **Weitere Belege:** Ü („Beschlossene Haustyp-Priorität für Wohnraumzuweisung“).
- **Gültigkeit:** teilweise abgelöst. 14.12.2026: keine laufende Neuverteilung, höchstens bei erster Zuweisung oder echtem Umzug. 17.12.2026: Die Zuordnung bleibt bei AP3 erhalten.
- **Ebenen:** B ja · I nein. `plannedRoster` ordnet nach Bauzeit, nicht nach Hausart.

### P2-B05 – Sofortige Umstellung zum Stichtag

- **Dokumentierter Inhalt:** Kein Bestandsschutz, kein halber Überhang, keine Ausgleichsbevölkerung.
- **Gültigkeit:** gilt für die noch nicht gebaute Bevölkerungsumstellung. Für den Dorfplan gilt die spätere Festlegung vom 17.12.2026: bestehende Häuser und Zuordnungen bleiben.
- **Ebenen:** B ja · I nein (Bevölkerungsumstellung). Der gemeinsame Stichtag von AP3/FT1 ist ein eigener Beschluss.

### P2-B06 – Rang folgt dem Bestand

- **Dokumentierter Inhalt:** Der Rang richtet sich nach dem tatsächlichen Bestand; erworbene Wirkungen bleiben.
- **Weitere Belege:** Ü („Rang aus tatsächlicher Bevölkerung beziehungsweise Haushalten; verdiente Effekte bleiben erhalten“).
- **Gültigkeit:** gilt.
- **Ebenen:** B ja · I/G: Der Rang wird aus Bürgern, Haushalten und Handelswegen gerechnet (`rank.ts`); das war schon vor dem Beschluss so. Ob alle erworbenen Wirkungen einen Rangverlust überstehen, ist **nicht geprüft** · F nein.

### P2-B07 – Rangprüfung bei Monumenten

- **Dokumentierter Inhalt:** Bei der ersten Stufe eines Monuments wird der Rang nur bei der ersten Rate geprüft.
- **Gültigkeit:** gilt; am 14.12.2026 ausdrücklich als entschieden geführt.
- **Ebenen:** B ja · I ja ([Paket](p2-b07-rangpruefung.md)) · G ja, PR #266 · M ja, Migration 0241 am 01.01.2027 gemeinsam mit P2-B10 · V ja, 01.01.2027 (`134b68f6`) · A ja · F nein.
- **Folge im Spiel:** Sinkt der Rang nach der ersten Rate, lassen sich weitere Raten nicht zahlen. Ob das vorkommt, ist nicht gemessen.

### P2-B08 – Kapazität Backhaus 2 und 3

- **Dokumentierter Inhalt:** Halbe Standard-Kapazitätswerte: Backhaus 2 bringt 1/16, Backhaus 3 weitere 1/8.
- **Weitere Belege:** Repo: `versorgung-ft1.ts` und Test nennen Beschluss und Bestätigung.
- **Gültigkeit:** gilt, präzisiert. 18.12.2026: additiv, zusammen 3/16.
- **Ebenen:** B ja · I/G ja (PR #190, #192) · M – · V `c70970c` · A 21.12.2026 · F nein.

### P2-B09 – Kapazität Erntedankhalle 2

- **Dokumentierter Inhalt:** Die Erntedankhalle 2 bringt ¼.
- **Weitere Belege:** Repo: `versorgung-ft1.ts`; C5 bestätigt die Wirkung und schließt eine zusätzliche Winterwirkung aus.
- **Gültigkeit:** gilt. Wirkt erst nach Fertigstellung.
- **Ebenen:** wie B08.

### P2-B10 – Zunftrang 3

- **Dokumentierter Inhalt:** Wirkung behalten, Preis erhöhen.
- **Festgelegt von Stephan, 30.12.2026:** Jeder Meister bringt +1 Wohlstand in allen vier Satzungen, ab einem gemeinsamen Stichtag auch für schon gekaufte. Nur dieser Punkt darf den Wohlstand von 100 auf 101 heben. Preis 2.400 Mark, Material unverändert 20 Holz und 13 Stein. Die Texte versprechen beim Meister keine höhere Mitgift.
- **Stichtag, bestätigt von Stephan am 30.12.2026:** 19.01.2027, 00:00 UTC (01:00 Uhr in Berlin), für alle Karten.
- **Gültigkeit:** gilt.
- **Ebenen:** B ja · I ja, mit Stichtag ([Umsetzung](meister.md), PR #291) · G ja · M ja, Migration 0242 am 01.01.2027 · V ja, 01.01.2027 (`134b68f6`) · A ab 19.01.2027 · F nein.
- **Ergänzung von Stephan, 31.12.2026 (verbindlich):** Der Punkt des Meisters ist nicht mehr der einzige über 100. Jeder neue, fertige Zwillingsbau zählt ebenfalls darüber hinaus, je einer. Meister und Zwillingsbauten werden **addiert**, eine gemeinsame Obergrenze von 101 gibt es nicht: ein Meister und drei Bauten ergeben bis zu 104. Die Ausnahme gilt nur für diese beiden; alles andere endet bei 100. Diese Ergänzung ersetzt den Satz „nur dieser Punkt darf auf 101 heben“ in der Fassung von PR #291. B ja · Zwillingsbau I in PR #293, abgeschaltet · V nein · F nein.

### P2-B11 – Stiftungspreis

- **Dokumentierter Inhalt:** Sieben Tagessteuern je Stiftungsstufe.
- **Geändert am 01.01.2027 (Stephan):** ab dem gemeinsamen Zeitpunkt der Nahrungskopplung vier Tagessteuern; angefangene Stufen bekommen den neuen Preis, zu viel Gezahltes kommt zurück. Gebaut und abgeschaltet, kein Stichtag: [Stiftung mit Abgabe](stiftung-abgabe.md).
- **Gültigkeit:** gilt; keine spätere Änderung gefunden. Ersetzt den Wert vier aus dem Paket P4 vom 27.11.2026.
- **Ebenen:** B ja · I nein. `STIFT_TAX_DAYS = 4`, ebenso in der Datenbankfunktion aus Migration 0165. **30.12.2026:** Teil des [Geldpakets](geldpaket.md), PR #286, Migration 0234 eingespielt am 30.12.2026; Zeitpunkt 09.01.2027 freigegeben, nicht aktiv. ([Bericht](stiftung-wachstum.md))

### P2-B12 – Zugang zur Stiftung

- **Dokumentierter Inhalt:** Stiften ist möglich, sobald die erste Gebäudestufe vollständig bezahlt ist.
- **Gültigkeit:** gilt.
- **Ebenen:** B ja · I nein. Auf `main` muss die erste Stufe **fertig gebaut** sein (`stiftOpenLock`, `stift_open`). **30.12.2026:** Teil des [Geldpakets](geldpaket.md), PR #286, Migration 0234 eingespielt am 30.12.2026; Zeitpunkt 09.01.2027 freigegeben, nicht aktiv. ([Bericht](stiftung-wachstum.md))

### P2-B13 – Wirkung der Stiftung

- **Dokumentierter Inhalt:** 10 % zusätzliches, additives Wachstum je gestiftetem Gebäude.
- **Geändert am 01.01.2027 (Stephan):** ab dem gemeinsamen Zeitpunkt der Nahrungskopplung stattdessen dauerhaft 0,02 Mark je Bewohner und Spieltag, höchstens fünf Stiftungen je Dorf. Erworbenes Wachstum bleibt. Gebaut und abgeschaltet, kein Stichtag: [Stiftung mit Abgabe](stiftung-abgabe.md). Die Obergrenze entfiel am 02.01.2027 mit Beschluss A, siehe unten.
- **Gültigkeit:** gilt.
- **Ebenen:** B ja · I nein. Stiftungen wirken nur auf Krankheitsrisiko und Kontorpreise (je ×0,85). **30.12.2026:** Teil des [Geldpakets](geldpaket.md), PR #286, Migration 0234 eingespielt am 30.12.2026; Zeitpunkt 09.01.2027 freigegeben, nicht aktiv. ([Bericht](stiftung-wachstum.md))
- **Hinweis:** Die bekannten Rechnungen verwenden +5 % und +10 % bei vier Tagessteuern, nicht die beschlossene Kombination aus B11, B12 und B13. Siehe [Stiftungsprüfung](stiftung-designziel-3.md).

### P2-B14 – Änderung von D11

- **Dokumentierter Inhalt:** D11 (Stiftungszeit) wird gezielt geändert; der Rest bleibt.
- **Weitere Belege:** D11 im Wortlaut: [Masterplan v7.2](archiv/Samenland_Masterplan_Wirtschaftsumbau_v7.2_2026-11-30.md), Abschnitt 4.1.
- **Gültigkeit:** gilt. Welche Sätze von D11 geändert werden, ist nur über B12 und B13 erschließbar. **Quellenlücke im Detail.**
- **Ebenen:** B ja · I nein.

### P2-B15 – Vorübergehende Stiftungspause

- **Dokumentierter Inhalt:** Stiftungen pausieren vorübergehend auf allen Karten einschließlich Labor. Begonnene und bezahlte Stufen bleiben zum bisherigen Preis abschließbar, laufende Stiftungszeit bleibt, nichts wirkt rückwirkend. Ziel war eine Wirkung vor dem 18.12.2026. Freigegeben waren nur lokale Umsetzung und Tests.
- **Weitere Belege:** L2 bereitet den Umfang der Pause mit einer eigenen Abfrage vor (B10).
- **Gültigkeit:** **aufgehoben / nicht mehr umzusetzen** (Entscheidung von Stephan, 24.12.2026, S24).
- **Inhalt der Aufhebung:** Das Zieldatum 18.12.2026 ist verstrichen. Die seit 04.12.2026 aktiven Stiftungen werden nicht nachträglich unterbrochen. Die bestehende Regel bleibt bis zu einer gesondert validierten und freigegebenen Neuregelung. P2-B11 bis B14 bleiben unberührt: weiterhin beschlossen, nicht implementiert.
- **Ebenen bis zur Aufhebung:** B ja · I nein, weder auf `main` noch in einem vorhandenen Zweig oder PR · M nein · V nein · A nein. Seit Migration 0182 gibt es keine spätere Migration zu Stiftungen.

### P2-B16 – Lesende Produktionsdatenrunde

- **Dokumentierter Inhalt:** „Stephan hat eine ausschließlich lesende Produktionsdatenrunde freigegeben.“ (L2)
- **Gültigkeit:** erledigt. Keine Freigabe für weitere Abfragen.
- **Beleg der Ausführung:** 10.12.2026, 22:24 bis 22:28 UTC, 48 Abfragen, 91 Dörfer; bei drei Abfragen nur Teilergebnisse (L2, Ergebnisbericht). Die Ergebnisse liegen nicht im Repository.

### P2-B17 – Dokumentenhierarchie

- **Dokumentierter Inhalt:** Stephans Entscheidungen einschließlich P1 bis P5, dann Entscheidungsgrundlage 2b, Umsetzungsplan 5.2.1, Repository, Masterplan v7.2.
- **Weitere Belege:** BB nennt P2-B17 als Grundlage seiner Rangfolge.
- **Gültigkeit:** abgelöst durch die [Designgrundsätze](WIRTSCHAFT_DESIGNGRUNDSAETZE.md) vom 23.12.2026 und die Rangfolge in Abschnitt 0.2 des Masterplans.

### Weitere Entscheidungen vom 10.12.2026 (Gruppe 1)

Diese Entscheidungen tragen keine B-Nummer. L1 führt sie als Entscheidungen von Stephan:

| Nr. | Inhalt nach L1 | Stand auf `main` |
|---|---|---|
| 1a | Markttag Variante G | FT2-2: gemergt (PR #194), veröffentlicht und aktiv spätestens seit 20.12.2026 (`c70970c`). Aktivierung von Stephan am 24.12.2026 nachträglich bestätigt (S24). Wirkung offen, nicht abgenommen |
| 1b | Buchungstag nach Ortszeit der Karte | FT2-3, Stichtag 04.01.2027 |
| 2a | serverseitige Wirkungsprüfung mit Datenbankwächter | nicht geprüft |
| 2b | Freimarkt: Lagen 3 und 5 Hinweis, Lage 4 Sperre | nicht geprüft |
| 3a, 3b | falsche Anzeigen zu Nahrung, Gesundheit und Beständen entfernen | offen, FT5b |
| 3c | rein kosmetische, ehrlich beschriebene Echtgeld-Beiträge sind von P1 ausgenommen | Regel, kein Code |
| 4a | Speicher 3: +150 | FT2-4, aktiv seit 22.12.2026 |
| 4b | Ehrenämter kostenlos, ohne Materialien | FT2-1, aktiv seit 21.12.2026 |
| 4c | Herberge 2/3 entfernen, Gesellen nach Stadtrang | FT2-1 aktiv, FT2-5 nicht aktiv |
| 5 | wirkungslose Stufen entfernen; entsteht dadurch erzwungener Geldverfall, brauchen sie eine echte Wirkung | teilweise |
| 6 | tägliche Messung, fester Kaufplan, Grenze null | Prüfmaßstab |

### Gemeindetruhe Faktor 3 – beschlossen am 30.12.2026

- **Inhalt (Stephan):** Ab dem gemeinsamen Stichtag des Geldpakets fasst die Gemeindetruhe das Dreifache: 3.600, 12.000, 30.000 und 75.000 Mark. Ziel: Bei Gelegenheitsspielern verfällt ab diesem Zeitpunkt kein Geld mehr an der vollen Truhe. Ohne B-Nummer.
- **Ebenen:** B ja · I mit PR #286 (`TRUHE_FAKTOR`, Migration 0235) · eingespielt und veröffentlicht am 30.12.2026 · noch nicht aktiv. Stichtag 09.01.2027, freigegeben von Stephan am 30.12.2026. ([Geldpaket](geldpaket.md))

### A + B gegen erzwungenen Geldverfall – beschlossen am 02.01.2027

**Verbindliche Produktregel für den abgeschalteten Wirtschaftsumbau. Implementiert und abgeschaltet in [#332](https://github.com/retrogames23/samenland/pull/332), nicht aktiviert.** Ohne B-Nummer. Mit den „Gruppen A und B“ anderer Unterlagen hat der Name nichts zu tun.

| Teil | Beschluss (Stephan) | Ersetzt |
|---|---|---|
| **A** | Stiftungen ohne Obergrenze und ohne Wartezeit | höchstens fünf je Dorf (Entscheidung vom 01.01.2027, Unterlage in [#332](https://github.com/retrogames23/samenland/pull/332)) und die Pause von sieben Tagen |
| **B** | Dom, Universität, Börse und Klostergarten bereits ab Kleinstadt | ab Handelsstadt |
| **Hinweis** | Spieler erhalten einen verständlichen Hinweis, dass Stiftungen langfristige Investitionen sind und Geld für größere Bauvorhaben zurückgehalten werden sollte | neu |
| **C** | **verworfen:** Stiftungspreis ohne Berücksichtigung früherer Stiftungseinnahmen | – |

- **Quelle:** Auftrag von Stephan vom 02.01.2027. Grundlage: [Entscheidungsvorlage](versuch-geldverfall.md).
- **Umfang von A, wie gemessen:** Auch eine noch laufende Stiftungszeit sperrt das Öffnen nicht mehr, und ihre Grenze von 28 Tagen im Voraus entfällt; sonst entstünde daraus wieder eine Wartezeit. Je Bau bleibt eine Stiftung zugleich offen, 30 Holz und 20 Stein je Stiftung bleiben.
- **Unverändert:** vier Tagessteuern als Preis samt den Einnahmen früherer Stiftungen und 0,02 Mark je Bewohner und Tag als Abgabe (Entscheidungen vom 01.01.2027); die Null-Grenze für Haushaltsverluste.
- **Geltung:** nur zusammen mit dem abgeschalteten Wirtschaftsumbau ([#318](https://github.com/retrogames23/samenland/pull/318), [#319](https://github.com/retrogames23/samenland/pull/319), [#331](https://github.com/retrogames23/samenland/pull/331), [#332](https://github.com/retrogames23/samenland/pull/332), [#293](https://github.com/retrogames23/samenland/pull/293)). Bis zu dessen Aktivierung gelten die veröffentlichten Regeln weiter, auch P2-B11 bis B13 ab 09.01.2027.
- **Ausdrücklich nicht entschieden:** ob eine Familie beim Umzug ihres Hauses ihren Stand behält (Abschnitt 4).
- **Ebenen:** B ja · I ja, abgeschaltet in [#332](https://github.com/retrogames23/samenland/pull/332) ([Stiftung](stiftung-abgabe.md), [Großbauten](grossbauten-kleinstadt.md)) · G nein · M nein · V nein · A nein · F nein.

---

## 3. E1 bis E9 – beschlossen am 15.12.2026

Quelle aller Einträge ist N: Stephan folgte den Empfehlungen des Entscheidungsdossiers. GF bestätigt E1, E3 bis E9 mit gleichem Inhalt. E2 ist nur in N belegt.

### E1 – Zuzug

- **Dokumentierter Inhalt:** Familien ziehen nur zu, wenn vier Bedingungen zugleich erfüllt sind: Kurve B, Versorgungskapazität, regelkonformes freies Haus, kein Nahrungsengpass. Der Engpass ist ein definierter Versorgungszustand, kein Tagesbestand.
- **Gültigkeit:** gilt, präzisiert durch die neun Kriterien vom 21.12.2026 ([FT4 E1](ft4-e1-vorgaben.md)).
- **Ebenen:** B ja · I/G ja (FT4 E1, #230–#238, #245–#248) · M 0221–0226 · V `2b1de2c`, zuletzt `e76ca6b3` · A **nein**, `lab` ab 05.01.2027, öffentlich kein Stichtag · F nein.

### E2 – Häuser als physische Grenze

- **Dokumentierter Inhalt:** Häuser begrenzen den Wohnraum tatsächlich. Zusätzliche Wohnungen hängen nicht mehr an Radius 18 und 30; Grenzen je Haustyp bleiben.
- **Gültigkeit:** gilt. Nur in N belegt.
- **Ebenen:** B ja · I nein. `dwellingSlots` (`density.ts`) koppelt weiter an Radius 18 und 30.

### E3 – Konkrete Lebensmittelbestände

- **Dokumentierter Inhalt:** Je Dorf echte Bestände für Getreide, Mehl, Brot, Fisch, Wild und Käse. Mahlzeiten und Versorgungstage sind nur abgeleitet.
- **Gültigkeit:** gilt, präzisiert. C6 (20.12.2026): Getreide, Mehl und Käse sind lagerfähig; Brot, Fisch und Wild verderben am Tagesende. C7: Getreide über der Grenze verdirbt. 22.12.2026: eigene Tabelle `versorgung_tage`.
- **Ebenen:** B ja · I/G ja (PR #198, #205, #224, #225) · M 0215/0216, 0219/0220 · V Rechenkern `184b091`, Buchungspfad `2b1de2c` · A **nein**, `lab` ab 05.01.2027 · F nein.

### E4 – Nährwerte

- **Dokumentierter Inhalt:** Brei ist eine halbe, Brot eine volle Mahlzeit. Ein Dorf ohne Mühle und Backhaus darf nicht allein deshalb verhungern.
- **Weitere Belege:** C4 („Brot liefert eine volle Mahlzeit, Brei eine halbe“).
- **Gültigkeit:** gilt, präzisiert. C9: Fisch, Wild und Käse je eine Mahlzeit, Mehl ohne Bäcker eine halbe.
- **Ebenen:** B ja · I/G ja (`parameter.ts`, PR #198, #199) · M – · V `184b091`, im Kassenabgleich seit `2b1de2c` · A nein, `lab` ab 05.01.2027 · F nein.

### E5 – Vorrang der Nahrung

- **Dokumentierter Inhalt:** Arbeitskräfte decken zuerst den Nahrungsbedarf mit Winterreserve, begrenzt durch die Felder; dann Fischerei und Jagd, dann übrige Berufe.
- **Gültigkeit:** gilt, präzisiert. C10: Müller, Bäcker und Käser folgen direkt auf Bauern, Fischer und Jäger. 21.12.2026: Es zählen die tatsächlich besetzten Berufe; Winterreserve 20 %.
- **Ebenen:** B ja · I/G ja (Rechenkern PR #198, Roster PR #202) · M – · V `184b091`, im Kassenabgleich seit `2b1de2c` · A nein, `lab` ab 05.01.2027 · F nein.

### E6 – Abgestufter Mangel

- **Dokumentierter Inhalt:** Stufe 1: kein Zuzug und keine Geburten. Stufe 2: höheres Krankheitsrisiko. Stufe 3: begrenzte Abwanderung. Kurze Schwankungen lösen keine Kettenreaktion aus.
- **Gültigkeit:** gilt mit Einschränkung. 18./19.12.2026 (Ü): keine Eviktion als Mangelfolge. 21.12.2026: keine Vertreibung. 20.12.2026: Beides steht nebeneinander, keine Regel hebt die andere stillschweigend auf.
- **Ebenen:** B ja · I Stufe 1 mit FT4 E1 (Umfang vom 25.12.2026), Stufen 2 und 3 nein · A nein. Für 2 und 3: Schwellen, Auslöser und Ziel einer Abwanderung sind nicht festgelegt. **30.12.2026 (Stephan):** Stufe 2 ist ein späteres, eigenes Paket und gehört nicht zum laufenden Abschluss.

### E7 – Einwohnerbuch

- **Dokumentierter Inhalt:** Ein einziges, nur anhängendes Einwohnerbuch. Die Identität einer Familie stammt aus ihrem ursprünglichen Einzug und ist unabhängig von der Wohnung. Keine Familientabelle.
- **Gültigkeit:** gilt, präzisiert am 15.12.2026 (vollständiger Familienzustand im Einzugsereignis; Abwesenheit als Ereignis). 20.12.2026: Voraussetzung nur für Mangelstufe 3. `versorgung_tage` ist seit 22.12.2026 eine dokumentierte Ausnahme von „keine weitere Tabelle“.
- **Ebenen:** B ja · I nur in einem lokalen Zweig (`ap2a/einwohnerbuch`), der hier nicht vorliegt · G nein.

### E8 – Wer isst

- **Dokumentierter Inhalt:** Alle dauerhaft im Dorf Lebenden einschließlich Gesinde. Schulze und Begegnungsgäste nicht pauschal; für Waisen braucht es eine eigene Regel.
- **Gültigkeit:** gilt, präzisiert. C11: Der Schulze zählt nicht. C3: Ein anwesender Gast verbraucht eine Mahlzeit je Tag. 21.12.2026: Waisen essen ab dem Aufnahmetag, Abwesende nichts.
- **Ebenen:** B ja · I/G ja (`versorgungstag.ts`, PR #203) · M – · V `184b091`, im Kassenabgleich seit `2b1de2c` · A nein, `lab` ab 05.01.2027 · F nein.

### E9 – Anfangsbestand

- **Dokumentierter Inhalt (15.12.):** Einmalig berechneter Anfangsbestand am Stichtag, keine Mitgift.
- **Originalwortlaut der Ausgestaltung (AP2, 21.12.):** „Der einmalige Anfangsbestand liegt ausschließlich in Getreide.“ Verbrauchstage Januar bis Dezember: 88, 61, 35, 23, 11, 0, 0, 0, 0, 17, 66, 112.
- **Beschluss Stephan, 29.12.2026:** November 67 statt 66 Tage; 45 Tage Schonfrist, Verlängerung bis 1. November bei Ende nach dem 10. Oktober ([Bericht](ft4-e1-schonfrist.md)). Veröffentlicht am 29.12.2026 (`e76ca6b3`); wirksam erst mit Migration 0228, die zurückgestellt ist.
- **Formale Abnahme durch Stephan, 29.12.2026,** für den 09.01.2027, 00:00 UTC, mit dokumentierten Einschränkungen und Pflicht zum frischen Export vor 0227 ([Wortlaut der Grenzen](ft3-3-e9-bestandspruefung.md)). **Seit dem 31.12.2026 ohne Termin:** Die Kopplung ist verschoben; für ein neues Datum ist E9 neu zu rechnen und neu abzunehmen.
- **Gültigkeit:** gilt, präzisiert. 21.12.2026: Bemessung A unverändert für Neu- und Bestandsdörfer, kein geschützter Vorrat. 24.12.2026: Abnahmekriterien; der Beschluss vom 21.12. bleibt. Die Simulation in PR #226 ist kein Anlass, ihn zu öffnen.
- **Ebenen:** B ja · I/G ja (`versorgungstag.ts`, PR #203, #224) · M Prüfung in 0215 · V Buchungspfad `2b1de2c`, heutige Werte `e76ca6b3` · A nein, `lab` ab 05.01.2027 · **F ja, 29.12.2026.**

---

## 4. Offene Punkte aus dem Register

**Braucht eine Antwort von Stephan:** Behält eine Familie ihren Stand, wenn ihr Haus durch einen Bau auf ein anderes Feld umzieht? Getrennt von A + B, offen seit 02.01.2027 ([Befund](versuch-geldverfall.md), Abschnitt 2). Die Frage nach der Stiftungspause (B15) ist seit 24.12.2026 beantwortet.

**Erst beim jeweiligen Paket nötig, heute keine Frage:**

- **B02:** Schwellen 1.080 / 3.270 / 5.490 Wachstumsstunden
- **B14:** genauer Umfang der Änderung an D11
- **E6:** Schwellen und Regeln der dritten Mangelstufe

**Beschlossen, aber ohne Arbeitspaket im Masterplan bis 24.12.2026:** B02, B04, B07, B10 bis B14, E2, E7. Sie stehen jetzt im Backlog, Abschnitt 5.
