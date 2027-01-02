# Masterplan Wirtschaftsumbau

**Stand:** 02.01.2027  
**Geprüfter Hauptstand:** `main` · `134b68f6` (Lauf 0241 bis 0243)  
**Veröffentlichter Stand:** `134b68f6`, Einzelheiten in 2.1  
**P4-Prüfwerkzeug und Bemessungsuntersuchung:** in `main` seit 25.12.2026 mit PR [#226](https://github.com/retrogames23/samenland/pull/226), Merge-Commit `113f265f1d33e75e2de9f6922308d675ec72a577`. **E9 ist seit 29.12.2026 formal abgenommen** (für den geplanten, nicht freigegebenen öffentlichen Stichtag 09.01.2027, mit [Einschränkungen](ft3-3-e9-bestandspruefung.md)).  
**Dokumentstatus:** zentrale, fortlaufend gepflegte Steuerungsgrundlage des Wirtschaftsumbaus; kein zusätzlicher Produktbeschluss.  
**Art der Prüfung:** Repository, PRs, CI, Projektdokumentation und die am 26.12.2026 freigegebenen Läufe über Lovable. Neu gelesen für diese Fassung: E9 Stufe 1 und 2 sowie die Läufe des Zeitplans, alles nur lesend.

> Dieses Dokument beantwortet drei Fragen: Was ist verbindlich entschieden? Was ist nachweislich umgesetzt? Was ist noch offen? Es ist der fortlaufend zu pflegende Projekt-Masterplan für den Wirtschaftsumbau (Grundlagen, FT1 bis FT5) und ersetzt keine technische Einzelspezifikation.

---

## 0. Verbindlichkeit und Quellenrang

### 0.1 Oberste Produktgrundlage

Oberste Grundlage sind die [Verbindlichen Designgrundsätze des Wirtschaftssystems](WIRTSCHAFT_DESIGNGRUNDSAETZE.md), Stand 23.12.2026 mit Klarstellungen vom 24.12.2026 (Ziel 3) und 29.12.2026 (Ziele 1, 9 und 10), neue Fassung zu den Steuern vom 30.12.2026 (Ziel 7). Dort stehen die zehn Designziele, ihre Priorität und die übergreifenden Abnahmekriterien.

- Sie haben **uneingeschränkt Vorrang** vor einzelnen Produktbeschlüssen, Chat-Aussagen, technischen Entscheidungen, Parametern, bestehendem Code, gemergten PRs und älteren Plänen. Es kommt nicht darauf an, welche Quelle jünger ist.
- **Nur Stephan ändert sie**, durch eine ausdrückliche Produktentscheidung über die Grundsätze selbst. Die Änderung gilt für die Arbeit erst, wenn sie im Grundlagendokument steht.
- Eine Chat-Aussage oder ein Einzelbeschluss ändert sie nie stillschweigend.

Dieser Masterplan steht darunter. Er ordnet den Arbeitsstand, erfindet keine Spielregeln, deutet keine Beschlüsse um und schließt keine offenen Fragen durch Annahmen.

### 0.2 Rangfolge der Quellen

**Was gelten soll** (Produktregeln), in absteigendem Rang:

1. Designgrundsätze im Wortlaut des Grundlagendokuments.
2. Ausdrückliche Einzelbeschlüsse von Stephan, ob im Chat, im Auftrag oder in einem Paketdokument. Sie konkretisieren die Designziele und dürfen ihnen nicht widersprechen. Unter mehreren gilt der jüngere zum selben Thema. Übersicht: [Beschlussregister](wirtschaft-beschlussregister.md).
3. Dieser Masterplan als Ordnung und Status, ohne eigene Regelkraft.
4. Entscheidungsvorlagen, Konzepte, Simulationen und archivierte Pläne: Begründung und Beleg, keine Regel.

**Was tatsächlich ist** (Status), je Ebene mit eigenem Beleg:

- Implementiert und gemergt: Code auf `main`, Tests, Commits.
- Migriert, veröffentlicht, aktiv: Migrationsjournal, Nachher-Prüfung, veröffentlichter Commit, Schalterzustand.
- Dokumente und PR-Texte können veraltet sein und belegen allein keinen Status.

Code beweist nie eine Produktfreigabe. Ein fehlender Eintrag im Repository beweist nicht, dass es keinen Beschluss gab.

**Bei einem Konflikt** zwischen Designgrundsatz und Beschluss, Chat-Aussage, Code oder Messung:

1. Die betroffene Arbeit stoppen. Nicht betroffene Arbeit läuft weiter.
2. Den Konflikt mit Fundstellen als offene Produktentscheidung unter G0 eintragen.
3. Stephan vorlegen. Bis zu seiner Entscheidung gilt der Designgrundsatz; keine eigene Auslegung, keine Zwischenlösung.

Neue Beschlüsse werden mit Datum und Fundstelle in das Beschlussregister oder das Paketdokument übernommen.

### 0.3 Statusbegriffe – nicht vermischen

| Status | Bedeutung |
|---|---|
| **ENTSCHIEDEN** | Stephan hat die Produktregel ausdrücklich festgelegt. |
| **IMPLEMENTIERT** | Der Code enthält die Umsetzung; das sagt allein nichts über Merge oder Produktion. |
| **GEMERGT** | Der Code liegt auf `main`. |
| **MIGRIERT** | Die Datenbankmigration wurde in Produktion eingespielt und anhand eines Nachher-Belegs geprüft. |
| **VERÖFFENTLICHT** | Ein konkreter Client-/Serverstand wurde produktiv veröffentlicht. Beleg ist ein genannter Commit; enthalten ist alles, was in dessen Git-Historie liegt. |
| **AKTIV** | Der maßgebliche Stichtag/Schalter ist erreicht bzw. gesetzt und die Regel gilt im Spiel. |
| **GEMESSEN** | Ein benannter Lauf oder eine reale Messung liegt vor. |
| **ABGENOMMEN** | Das fachliche Abnahmekriterium ist vollständig belegt und ausdrücklich angenommen. |
| **OFFEN / BLOCKIERT** | Voraussetzung, Nachweis oder Produktentscheidung fehlt. |

Eine grüne CI beweist nur die geprüften technischen Eigenschaften. Merge, Migration, Veröffentlichung, Aktivierung, reale Spielwirkung und fachliche Abnahme sind getrennte Ereignisse.

**„AKTIV“ heißt hier nur:** Schalter oder Stichtag erreicht und der nötige Code veröffentlicht. Ob die Regel im Spiel wirkt wie gedacht, steht getrennt unter „Wirkung“.

---

## 1. Produktziele und Prioritäten

Die folgenden Punkte verdichten die zehn verbindlichen Designziele. Wortlaut und vollständige Verbindlichkeit stehen in `WIRTSCHAFT_DESIGNGRUNDSAETZE.md`.

### 1.1 Nicht verhandelbare Leitplanken – Prio 0

- Kein Dorf stirbt oder kollabiert durch Abwesenheit oder fehlende tägliche Aktivität. Eine freiwillige Aufgabe des Dorfes durch den Spieler bleibt jederzeit möglich und widerspricht dem nicht (Klarstellung vom 29.12.2026).
- Aktivität darf belohnt werden, Abwesenheit darf nicht bestraft werden (Klarstellung vom 29.12.2026). Kein täglicher Login-Zwang, keine erzwungenen Ausgaben.
- Nahrung, Gesundheit und Wohlstand sind reale, wirksame Spielwerte.
- Jede Ausgabe hat einen echten positiven spielmechanischen Nutzen; insbesondere darf ihre **eigene Wirkung** das Wachstum nicht verschlechtern. **Opportunitätskosten sind erlaubt:** Fehlt das Geld dadurch bei einer anderen Investition und wächst das Dorf deshalb langsamer, ist das eine strategische Abwägung und kein Verstoß (Klarstellung vom 24.12.2026).
- Produktion, Bestand, Arbeit, Verbrauch, Nahrung, Lager, Handel und Geld bilden eine echte, geschlossene Wirtschaft. Je Ressource gibt es einen verbindlichen Bestand.
- Die drei Standorttypen Ebene, Hügelland und Küste haben unterschiedliche, aber langfristig gleichwertige Entwicklungsmöglichkeiten. Eine Hansestadt setzt zwei geeignete Handelswege voraus.
- Steuern dürfen die Haupteinnahmequelle sein und bleiben; ihr Anteil ist kein Mangel und kein Abnahmekriterium. Andere Einnahmen müssen wirken, aber keinen bestimmten Anteil erreichen (Fassung vom 30.12.2026).
- Unterschiedliche Spielaktivität darf deutlich unterschiedliche Entwicklungsgeschwindigkeit erzeugen; Gelegenheitsspieler dürfen langsamer wachsen. Längere Abwesenheit darf nicht zu automatischem Verfall, Rückschritt, Kollaps oder Verlust des Dorfes führen.

### 1.2 Arbeitsprioritäten

| Priorität | Ziel | Status |
|---|---|---|
| **Prio 0** | Designziele in jeder Teilentscheidung einhalten | dauerhaftes Prüftor |
| **Prio 1** | Early-Game-Geldschwemme strukturell beheben | offen; bisher nicht systemweit gelöst, siehe 3.1 |
| **Prio 2** | sinnvolle frühe Entscheidungen und Investitionen schaffen | teilweise umgesetzt, Gesamtnachweis offen |
| **Prio 3** | Late-Game-Geldschwemme strukturell beheben | offen |
| **Prio 4** | Standortgerechtigkeit bis zur Hansestadt nachweisen | im Modell mit allen heutigen Regeln samt Nahrungskopplung erfüllt (27.12.2026, [Abnahmematrix](wirtschaftsumbau-abnahmematrix.md)); Live-Nachweis offen, siehe 3.7 |
| **Prio 5** | neues Hansestadt-Late-Game | nachgelagert; eigener Spielabschnitt |

Prio 0 ist eine übergeordnete Bedingung für alle anderen Arbeiten, keine gewöhnliche Reihenfolgeposition.

---

## 2. Gesamtstatus

### 2.1 Veröffentlichte Codestände

Aus der Datenbank ist der veröffentlichte Stand nicht ablesbar. Belegt sind nur diese Veröffentlichungen:

| Commit | Zeitpunkt (UTC) | Beleg | Neu enthalten |
|---|---|---|---|
| `cf6c7fa` | 18.12.2026 14:28:39 | Angabe Lovable, Migrationsprotokoll | L1-Serverprüfung; FT1/AP3 noch auf Platzhalter |
| `c70970c` | 20.12.2026 10:18:41 | ebenso | Stichtag FT1/AP3, FT2-1, **FT2-2 (PR #194)** |
| `6b6cf73` | 20.12.2026 21:51:16 | ebenso | FT2-4, FT5b-0 |
| `184b091` | 22.12.2026 20:15:59 | ebenso | FT3-1, FT3-2, FT3-3 AP1/AP2; ohne Aufruf im Spiel |
| `d46b40d` | 23.12.2026 01:59:33 | ebenso | FT2-3 |
| `53a1857` | 23.12.2026 10:30:18 | Angabe Lovable, [FT2-5](ft2-5.md) | FT2-5 ohne Stichtag, Handbuch |
| `2b1de2c` | 26.12.2026 10:30:43 | `published_commit_sha` laut Lovable, Handbuchtexte auf samenland.app geprüft | #221–#225 (Chronik, P2, P3), **FT4 E1 (#230–#247)**, **FT5-1 bis FT5-6 (#239–#244)** |
| `017856ed` | 27.12.2026 09:18:59 | `published_commit_sha` laut Lovable; der Hintergrundlauf um 09:30 UTC meldet den neuen Wert `rueckstand` | #248–#253, #256; im Spielcode Schonfrist und Hintergrundlauf |
| `f6a7f72c` | 27.12.2026 17:04:06 | `published_commit_sha` laut Lovable; Hintergrundlauf danach fehlerfrei | #255, #257–#262; öffentliche Kopplung vorbereitet, **nicht aktiviert** |
| `e76ca6b3` | 29.12.2026 15:41:04 | `published_commit_sha` laut Lovable, zuletzt gelesen am 30.12.2026, 11:22 UTC | #263–#265, #268–#270, #274: Karte „Nahrung und Zuzug“, Schutz der Mark im Spielcode, Schonfrist 45 Tage; öffentliche Kopplung weiter **nicht aktiviert** |
| `35a4477e` | 30.12.2026 13:53 | `published_commit_sha` im Abschlussbericht der Veröffentlichung durch Lovable; davor um 13:53:25 UTC noch `e76ca6b3` | #275, #277, #280, #281, #271, #272, #278, #279, #283 und die Direktänderung `94c1d73b`: Rittergeschichte, Mark, Rittersitz, Grund für fehlende Straße, Gründungshinweis, E-Mail-Paket 0.20.0; öffentliche Kopplung weiter **nicht aktiviert** |
| `36608538` | 30.12.2026, vor 18:46 | `published_commit_sha` der abgeschlossenen Veröffentlichung (Lovable) | #286 (Geldpaket, wirkt ab 09.01.2027), #287 (CI) und der Migrationslauf 0234 bis 0236 |
| `89b1f1d3` | 31.12.2026, zwischen 14:34 und 14:40 | `published_commit_sha` laut Lovable, gelesen 14:34 UTC (noch `36608538`) und 14:40 UTC | #282, #288, #289, #292, #294 bis #298: Grafiken, Kartenaufbau, Dorfereignisse, feste Schreibergrüße statt Sprachmodell, Geschichtswissen zu den Erlassen; keine Wirtschaftsregel |
| `202f9c6f` | 31.12.2026 | `published_commit_sha` laut Lovable, gelesen 16:44 UTC; Uhrzeit nicht dokumentiert | #299 (Heimatwissen), #300 (Küstenhäuser), #301 (Apfelbäume und Erbsen) |
| `fcb7998e` | 31.12.2026, zwischen 16:47 und 17:04 | `published_commit_sha` laut Lovable, gelesen 17:04 UTC | #302 (Dorffragen, wirkt ab 03.01.2027), #303 (Häuschen der Küste) und der Migrationslauf 0237 und 0238 |
| `80465f54` | 31.12.2026, zwischen 17:27 und 17:50 | `published_commit_sha` laut Lovable, gelesen 17:50 UTC | #304 (nur Dokumente), #305 (Sicherheitsupdates: Vite, `seroval` und weitere Pakete); keine Wirtschaftsregel |
| `afe565d1` | 31.12.2026, zwischen 18:18 und 18:43 | `published_commit_sha` laut Lovable, gelesen 18:51 UTC; Korrektur um 18:43 UTC im Spiel gesehen | #306 (Truhenbuch: Startwert vom 12.11. aus den gebuchten Steuerbelegen); nur Anzeige, keine Wirtschaftsregel |
| `44903429` | 31.12.2026, zwischen 22:34 und 22:37 | `published_commit_sha` laut Lovable, gelesen 23:44 UTC; um 22:34 UTC lieferte samenland.app noch die Fassung davor, ab 22:37 UTC die neue | #307 (Bauernhäuser der Küste), #308 (nur Dokumente), #309 bis #313 und #315 (Buchungshinweis, Truhe sofort mit neuem Preis, „Anmelden“ nur ohne Anmeldung, „…“ statt 0, früherer Kassenabgleich, schnellerer Siedlungsplan), #314 (Häuschen der Hügel). Stephan hat an diesem Abend mehrmals veröffentlicht; die Zwischenstände sind nur durch die Messungen im Spiel belegt, nicht mit Commit und Uhrzeit. Keine Wirtschaftsregel, keine Migration |
| `e91f483f` | 01.01.2027, zwischen 01:54 und 02:08 | `published_commit_sha` laut Lovable, gelesen 02:08 UTC | #316 (Laden: ein Kassenabgleich statt zwei), #317 und #321 (Bauernhäuser der Hügel und der Kornkammer), #320 (Theriakkrämer am Weg, Gedächtnis der Wegfiguren). Ein früherer Zwischenstand mit #316 ist nicht mit Commit belegt. Keine Wirtschaftsregel, keine Migration |
| `fdf4fb97` | 01.01.2027, zwischen 02:11 und 02:41 | `published_commit_sha` laut Lovable, gelesen 02:41 UTC | #322 (verlassene Hütten im Wald). Keine Wirtschaftsregel, keine Migration |
| `187dab57` | 01.01.2027, zwischen 02:50 und 04:03 | `published_commit_sha` laut Lovable, gelesen 04:03 UTC | #323 und #325 (Gespräche in fremden Dörfern), #324 (Häuschen der Kornkammer). Keine Wirtschaftsregel, keine Migration |
| `bffc7814` | 01.01.2027, zwischen 04:03 und 09:23 | `published_commit_sha` laut Lovable, gelesen 09:23 UTC | #326 (Bilder zu den Gesprächen). Keine Wirtschaftsregel, keine Migration |
| `c4246432` | 01.01.2027, zwischen 09:23 und 09:44 | `published_commit_sha` laut Lovable, gelesen 09:44 UTC | #327 (Umhängetasche), #328 (Handwerkerhäuser der Kornkammer), #329 (Gedächtnis des Ausgangs am Konto) und der Migrationslauf 0239 und 0240. Keine Wirtschaftsregel |
| `bd65d908` | 01.01.2027, zwischen 09:44 und 12:06 | `published_commit_sha` laut Lovable, gelesen 12:06 UTC | #330 (gelesene Nachrichten bleiben gelesen). Keine Wirtschaftsregel, keine Migration |
| `4a5aadbb` | 01.01.2027, zwischen 12:17 und 12:28 | `published_commit_sha` laut Lovable, gelesen 12:28 UTC | #333 (Doku) und #334 (Konto-Mails in der Sprache des Spielers und im Aussehen von Samenland). Keine Wirtschaftsregel, keine Migration |
| `10ce5870` | 01.01.2027, zwischen 17:20 und 17:23 | `published_commit_sha` laut Lovable, gelesen 17:23 UTC | #335 (Bilder in der Umhängetasche), #336 (Name der Mark auf der Karte, Ritt statt Sprung) und #337 (neue Handwerkerhäuser der Küste). Keine Wirtschaftsregel, keine Migration |
| `781b0f34` | 01.01.2027, vor 21:12 | `published_commit_sha` laut Lovable, gelesen 21:12 UTC | #338 (Doku) und #339 (Häuser der Küste). Keine Wirtschaftsregel, keine Migration |
| `134b68f6` | 01.01.2027, 21:22 | `published_commit_sha` laut Lovable, gelesen nach der Veröffentlichung | #266 (P2-B07), #291 (P2-B10) und der Migrationslauf 0241 bis 0243. Freigabe Stephan |

**Stand 01.01.2027, 21:22 UTC:** `main` = `134b68f6`, **veröffentlicht ist derselbe Stand** (Freigabe Stephan). CI und Main Guard dort vollständig grün. P2-B07 wirkt, P2-B10 ab 19.01.2027, 00:00 UTC. Im Spiel nicht geprüft: die Liste „Projekte“ nach einem Rangverlust; der Meister erst nach dem Stichtag.

Davor: **Stand 01.01.2027, 17:23 UTC:** `main` = `10ce5870`, **veröffentlicht ist derselbe Stand** (durch Stephan). CI und Main Guard dort vollständig grün (die CI lief beim Veröffentlichen noch und war um 17:27 UTC fertig). Im angemeldeten Spiel nicht geprüft: Umhängetasche samt Bildern, Abgleich zwischen zwei Geräten, gelesene Nachrichten, Ritt in die Mark und eine echte Konto-Mail.

Davor: **Stand 01.01.2027, 12:06 UTC:** `main` = `bd65d908`, **veröffentlicht ist derselbe Stand** (durch Stephan). CI und Main Guard dort vollständig grün. Im angemeldeten Spiel nicht geprüft: Umhängetasche, Abgleich zwischen zwei Geräten und gelesene Nachrichten.

Davor: **Stand 31.12.2026, 23:44 UTC:** `main` = `44903429`, **veröffentlicht ist derselbe Stand** (durch Stephan). CI und Main Guard dort vollständig grün. Danach in einem Dorf (Altenland) im Spiel geprüft: Laden, Truhe gleich Truhenbuch, Häuser und Wege im sichtbaren Ausschnitt unverändert. Andere Dörfer sind nicht geprüft.

Davor: **Stand 31.12.2026, 18:51 UTC:** `main` = `afe565d1`, **veröffentlicht ist derselbe Stand** (durch Stephan). CI und Main Guard dort vollständig grün. Danach in einem Dorf (Roggenfeld) im Spiel geprüft: bestehende Anmeldung, Dorf, Truhenbuch gleich Truhe, ein Kauf (Freimarkt, 150 Mark) richtig gebucht. Andere Dörfer und eine frische Anmeldung sind nicht geprüft.

Davor: **Stand 31.12.2026, 17:04 UTC:** `main` = `fcb7998e`, **veröffentlicht ist derselbe Stand** (durch Stephan). CI und Main Guard dort vollständig grün.

Davor: **Stand 30.12.2026, 18:46 UTC:** `main` = `36608538` (Lauf 0234 bis 0236), **veröffentlicht ist derselbe Stand** (Freigabe Stephan). CI dort vollständig grün, Main Guard ebenso: 3.921 Tests ohne Datenbank, je 857 Datenbanktests auf PostgreSQL 16 und 17.

Davor: **Stand 30.12.2026:** `main` = `35a4477e` (Merge #283), **veröffentlicht ist derselbe Stand** (Freigabe Stephan). CI dort vollständig grün: Typecheck und Build, Main Guard, je 4.734 von 4.734 Tests auf PostgreSQL 16 und 17. Manuelle Nachtests im Spiel und ein echter Mailversand mit dem neuen E-Mail-Paket stehen aus.

**`94c1d73b` (30.12.2026, 12:51:08 UTC)** kam ohne PR direkt über Lovable auf `main`: Hinweistext bei einer Gründung an der Mark (`Game.tsx`), `@lovable.dev/email-js` 0.8.0 → 0.20.0. Keine Migration, keine Wirkung auf die Wirtschaft. Der Main Guard meldete ihn deshalb als Fehler. Veröffentlicht mit `35a4477e`.

**Produktionsdatenbank:** Zuletzt liefen 0241 und 0242 mit Begleitmigration 0243 (01.01.2027, [Protokoll](lovable-datenbankmigrationen.md)); auf `main` steht nichts aus. 0227 und 0228 sind zurückgestellt und nicht eingespielt ([Ablauf](versorgung-zurueckgestellt.md)). Wo dieses Dokument 0227 oder 0228 nennt, sind diese beiden Dateien gemeint; beim Wiedereinreihen bekommen sie die nächsten freien Nummern, heute 0244 und 0245.

### 2.2 Pakete

Stand der Ebenen je Paket. „–“ heißt: nicht nötig. Einzelheiten und Belege in Abschnitt 3.

| Paket | Entschieden | Gemergt | Migriert | Veröffentlicht | Aktiv | Wirkung im Spiel nachgewiesen | Abgenommen |
|---|---|---|---|---|---|---|---|
| D15 Monumentpreise | ja | #85, #86 | 0172–0174, 0176–0178 | 30.11.2026 | 01.12.2026 | offen, nur Simulation | nicht dokumentiert |
| P6 Öffentlicher Start: Holz/Stein, Kontor, Ankauf, Gemeindebauten, Gemeinwesen, Stiftungen | ja | ja | 0182, Nachkontrolle nicht dokumentiert | Zeitpunkt nicht dokumentiert; Code in jedem Stand aus 2.1 enthalten | 04.12.2026 | offen | nicht dokumentiert |
| FT1 / AP3, L1 | ja | #188–#190, #192 | 0205/0206 (nur L1) | `c70970c` | 21.12.2026 | ja, über die Steuerquittungen (27.12.2026) | offen |
| FT2-1 Ehrenämter, Herberge | ja | #193, #195 | 0207–0210 | `c70970c` | 21.12.2026 | teils: seit dem Stichtag bis 22.12. kein Verkauf Herberge 2/3; kostenloser Titel offen | offen |
| FT2-2 Markttag G | ja | #194 | – | `c70970c` | spätestens seit 20.12.2026; von Stephan am 24.12.2026 bestätigt | ja, 145 Verkäufe (27.12.2026) | offen |
| FT2-3 Ortstag | ja | #210 | 0217/0218 | `d46b40d` | **noch nicht**, ab 04.01.2027 | erst danach prüfbar | offen |
| FT2-4 Speicher 3 | ja | #196, #197 | 0211–0214 | `6b6cf73` | 22.12.2026 | offen, kein Kauf bis 22.12. | offen |
| FT2-5 Gesellen-Walz | ja, ohne Stichtag | #211, #214 | – | `53a1857` | **nein**, `FT2_5_SINCE = null` | – | offen |
| FT3-1 Rechenkern | ja (C1–C11) | #198 | – | `2b1de2c` | **noch nicht**, `lab` ab 05.01.2027 | – | offen |
| FT3-2 Kalibrierung | ja | #199 | – | `2b1de2c` | **noch nicht**, `lab` ab 05.01.2027 | nur Simulation | offen |
| FT3-3 AP1/AP2 | ja | #202, #203, #223 | – | `2b1de2c` | **noch nicht**, `lab` ab 05.01.2027 | – | offen |
| FT3-3 P1 Buchungsgrundlage | ja | #205 (mit #206) | 0215/0216 | – | **noch nicht**, `lab` ab 05.01.2027 | – | offen |
| FT3-3 P2 Buchungszeilen | ja | #224 | – | `2b1de2c` | **noch nicht**, `lab` ab 05.01.2027 | – | offen |
| FT3-3 P3 Kassenabgleich | ja | #225 | 0219/0220 | `2b1de2c` | **noch nicht**, `lab` ab 05.01.2027 | – | offen |
| FT3-3 P4 / E9-Prüfung | Kriterien ja | #226 (Werkzeug, Prüfunterlagen, Bemessung) | – | –, läuft nur offline | – | – | **ja**, E9 am 29.12.2026 abgenommen |
| FT4 E1 Zuzug und Versorgung | ja, samt Umfang (25.12.2026) | #230–#238, #245–#248, #253, #256, #257, #274 | 0221–0226; 0227 und 0228 zurückgestellt | `e76ca6b3` | Öffentliche Karten: **noch nicht aktiv**, kein Stichtag gesetzt. `lab`: Stichtag 05.01.2027, 00:00 UTC, eingespielt (0223); ab diesem Zeitpunkt wird `lab` gekoppelt. Öffentlich geplant 09.01.2027, 00:00 UTC, nicht freigegeben | `lab`: ab 06.01.2027 prüfbar. Öffentliche Karten: erst nach der Aktivierung | FT4 offen; E9 ja (Zeile darüber) |
| FT4 E1 Regelfassung 3, Grunddorf (Teil B) | ja (Stephan, 01.01.2027): Unterbringung bei Nachbarn im selben Dorf, kein Zusatzhaus, Reserve im Grunddorf 25 % mit drei [Bedingungen](ft4-e1-grunddorf.md), ein gemeinsamer Zeitpunkt | Draft [#318](https://github.com/retrogames23/samenland/pull/318), abgeschaltet | nur [Vorlage](sql/ft4-grunddorf/vorlage.sql) | – | nein, kein Stichtag | – | offen |
| Dorffragen: feste Preise und Wirkungen | ja (31.12.2026) | #302 | 0237/0238 | `fcb7998e` | **noch nicht**, ab 03.01.2027 | erst danach prüfbar | offen |
| Ersatzwirkungen für Wachstumsboni (Teil A) | Auftrag zum Bau 01.01.2027; Werte bestätigt, Kaufpause gestrichen (Stephan, 01.01.2027) | Draft [#319](https://github.com/retrogames23/samenland/pull/319), abgeschaltet | nur [Vorlage](sql/ersatzwirkungen/vorlage.sql) | – | nein, kein Stichtag | – | offen |
| Handelsabgabe: Markthalle, Börse, Oper, Leuchtturm | ja (Stephan, 01.01.2027), [Regel](handelsabgabe.md) | Draft [#331](https://github.com/retrogames23/samenland/pull/331), abgeschaltet | keine | – | nein, kein Stichtag | – | offen |
| Stiftung mit Abgabe | ja (Stephan, 01.01.2027), [Regel und Übergang](stiftung-abgabe.md) | Draft [#332](https://github.com/retrogames23/samenland/pull/332), abgeschaltet | nur [Vorlage](sql/stiftung-abgabe/vorlage.sql) | – | nein, kein Stichtag | – | offen |
| FT5 Ablösung alter Logik | ja, FT5-1 bis FT5-6 | #196 (FT5b-0), #239–#244 | – | `2b1de2c` | ja, mit der Veröffentlichung | Anzeigen und Texte per Test belegt | offen |
| **A + B:** Stiftungen ohne Obergrenze und Wartezeit; Dom, Universität, Börse und Klostergarten ab Kleinstadt; Sparhinweis | **ja** (Stephan, 02.01.2027), für den abgeschalteten Wirtschaftsumbau | Draft [#332](https://github.com/retrogames23/samenland/pull/332), abgeschaltet ([Stiftung](stiftung-abgabe.md), [Großbauten](grossbauten-kleinstadt.md)) | nur Vorlagen: [Stiftung](sql/stiftung-abgabe/vorlage.sql), [Großbauten](sql/grossbauten-kleinstadt/vorlage.sql) | nein | nein, kein Stichtag | nein, nur Simulation | offen |

**Wichtig:** Auf den öffentlichen Karten beeinflusst Nahrung weiterhin weder Zuzug noch Gesundheit oder Wohlstand. Ab dem 05.01.2027 rechnet nur die Testkarte `lab` gekoppelt, und dort nur der Zuzug.

**FT4 E1, öffentliche Karten: verschoben (Stephan, 31.12.2026), der 09.01.2027 entfällt, kein neuer Termin** ([Gründe und Weg](wachstumsboni-alternativen.md)). Die Liste darunter hält den früheren Plan fest. Der Code ist veröffentlicht und E9 für den 09.01.2027 abgenommen; beides ist keine Aktivierung. Es stehen aus (Einzelheiten: [Ablauf](ft4-e1-oeffentlich.md), Abschnitt 3):

| Offen | Freigabe |
|---|---|
| 0227 und 0228 wieder einreihen (eigener PR) und diesen mergen | nicht erteilt |
| `lab`-Nachweis (06.01.2027, ab 01:40 UTC) und frischer Export (ab 03:00 UTC); scheitert einer, kein Lauf | Lesen erteilt |
| Gemeinsamer Lauf mit Begleitmigration bis 07.01.2027, 00:00 UTC. **Das ist die Aktivierung** | nicht erteilt |
| Takt des Zeitplans auf 5 Minuten | nicht erteilt |
| FT4-Abnahme nach dem Nachweis im Spiel | nicht erteilt |

---

## 3. Bausteine und Belege

### 3.1 D15 – Preis- und Gebäudewirkungen bis zur Hansestadt

**Status: GEMERGT · MIGRIERT · VERÖFFENTLICHT · AKTIV**

- Monumentpreise nach Variante F, Ratenzahlung und Bestandsschutz.
- Dom, Klostergarten und Universität haben zusätzliche reale Effekte auf Krankheit, Kapazität und Wohlstand.
- Marktbrunnen 3 zählt ab Stichtag als ¼ Versorgungsbau für die Haushaltskapazität.
- Öffentliche Aktivierung ab 01.12.2026.

Belege: [D15](d15-monumentpreise.md), [Gebäudewirkungen](gebaeude-wirkungen.md), [Geldschwemme nach D15](geldschwemme-d15.md).

Migration 0172–0174 und 0176–0178, Vorher- und Nachher-Prüfung je 6 von 6, veröffentlicht am 30.11.2026, 11:20:59 UTC (Bericht Lovable).

**Wirkung: nur simuliert (30.11.2026).** Bis zur Hansestadt verfallen auf öffentlichen Karten bei Profilen mit Monumentkäufen 29–33 % statt 95 % der Einnahmen, bei „Gelegenheit“ 97 % und „Sparsam“ 100 %.
**Achtung:** Die öffentlichen Läufe rechnen ohne Gemeindebauten und Stiftungen. Beide gelten öffentlich seit dem 04.12.2026 (3.1a); die Zahlen beschreiben den heutigen Stand also nicht. Prio 1 und 3 sind nicht erledigt.

**Teilmessung mit heutigen Regeln (24.12.2026, nur Modell, 600 Tage):** Mit Gemeindebauten, aber ohne Stiftungen verfallen je nach Standort 52–59 % der Einnahmen beim Profil „Regelmäßig“; bei „Gelegenheit“ und „Sparsam“ rund 90 %. Das ersetzt die ausstehende Neumessung nicht.

**Neumessung mit heutigen Regeln (26.12.2026, nur Modell, 21 Läufe):** Bis zur Hansestadt verfallen bei aktiven Spielweisen 4–8 % der Einnahmen, bei „Gelegenheit“ 34–36 %, bei „Sparsam“ 87–88 %. Rund die Hälfte der Ausgaben aktiver Spieler fließt in Stiftungen mit bisher kaum messbarem Nutzen. Die Geldschwemme ist damit überwiegend gebunden, nicht gelöst. Bericht: [geldkreislauf-heute.md](geldkreislauf-heute.md).

### 3.1a P6 – öffentlicher Start der neuen Wirtschaft

**Status: ENTSCHIEDEN · GEMERGT · MIGRATION AUSGEFÜHRT · NACHKONTROLLE UND VERÖFFENTLICHUNGSZEITPUNKT NICHT DOKUMENTIERT · STICHTAG 04.12.2026 ERREICHT.**

- Holz und Stein mit Lager, Kontor, Ankauf und Steingrube, Gemeindebauten (Spital, Waage), Gemeinwesen und Stiftungen gelten auf allen öffentlichen Karten ab 04.12.2026, 00:00 UTC (`ECONOMY_PUBLIC_SINCE`).
- Migration 0182 lief am 02.12.2026; ihre Funktionen stehen im Leseexport vom 06.12.2026. Eine eigene Nachkontrolle und Prüfschritte im Spiel sind nicht dokumentiert.

**Stiftungen und Designziel 3.** Maßstab ist die Klarstellung vom 24.12.2026 (1.1). [Prüfung und Untersuchungsauftrag](stiftung-designziel-3.md), Simulation vom 24.12.2026:

| Frage | Stand |
|---|---|
| **Eigenwirkung** | Kein Hinweis auf eine negative Wirkung auf das Wachstum. Positiv wirken, solange gestiftet ist, 15 % weniger Krankheitsrisiko und 15 % günstigere Kontorpreise. Der strenge Nachweis mit festem Kauf- und Zahlungsplan steht aus. |
| **Opportunitätskosten** | Wer vor seinen Käufen stiftet, wird beim Profil „Regelmäßig“ je nach Standort 64 bis 78 Tage später Hansestadt (Kornkammer: 64 Tage, 8,1 % weniger Steuer in 600 Tagen). Die annähernde Placebo-Kontrolle ist ein guter Hinweis darauf, dass allein das Geld fehlt, das sonst in andere Käufe geflossen wäre. **Zulässige Abwägung, kein Verstoß gegen Designziel 3.** Wer nur Überschuss stiftet, verliert keinen Tag. |
| **Stärke des Nutzens** | **Offene Bewertungsfrage.** In Mark nach bisherigem Stand sehr klein: 646 Mark Steuer- und Kontorvorteil bei 908.145 Mark Einzahlung. Das ist die bisher gemessene Differenz im **annähernden** Placebovergleich (Einzahlungen weichen um 400 Mark ab), kein abschließend isolierter Wert der Eigenwirkung. Die Gesundheitswirkung ist darin nur über die Steuer erfasst. Die Folgevalidierung muss klären, ob der Nutzen spürbar und relevant ist. |

| Ebene | Heutige Stiftungsregel (4 Tagessteuern, ×0,85) | Beschlossene Änderung P2-B11 bis B14 | Stiftungspause P2-B15 (aufgehoben) |
|---|---|---|---|
| Entschieden | ja | ja, 10.12.2026 | ja, 10.12.2026; **aufgehoben am 24.12.2026** |
| Implementiert, gemergt | ja (PR #73) | implementiert, mit PR #286 gemergt am 30.12.2026 (vorher #254) | nein |
| Migriert | 0165; öffentlicher Start 0182 | ja, 0234 am 30.12.2026; wirkt ab 09.01.2027 | nein |
| Veröffentlicht | in jedem Stand aus 2.1 enthalten | ja, 30.12.2026 (`36608538`) | nein |
| Aktiv | seit 04.12.2026 auf allen öffentlichen Karten | nein | nein |
| Wirkung | nur simuliert | nur simuliert ([Nachweise](stiftung-wachstum.md)) | – |
| Abgenommen | nicht dokumentiert | nein | nein |

Belege: [P6](p6-aktivierung.md), [Stiftungen](p4-stiftungen.md), [Entscheidungsvorlage 09.12.2026](validierung/entscheidungsvorlage_2026-12-09.md), Abschnitt 5.

### 3.2 FT1 und AP3 – bedarfsabhängige Planung

**Status: GEMERGT · VERÖFFENTLICHT · AKTIV seit 21.12.2026 · L1 MIGRIERT UND NACHGEPRÜFT · WIRKUNG IM SPIEL NICHT NACHGEWIESEN.**

- `PLAN_DEMAND_SINCE = 21.12.2026 00:00 UTC` kam mit PR #192 auf `main` und ist in `c70970c` enthalten, veröffentlicht am 20.12.2026, also vor dem Stichtag.
- AP3: Bauland und Wege nach Bedarf (Kurve B, höchstens die Tragfähigkeit).
- FT1: Haushaltskapazität durch Backhaus 2 (1/16) und 3 (weitere 1/8, zusammen 3/16) und die fertige Erntedankhalle 2 (¼).
- L1-Gründungsschutz: Migration 0205 am 19.12.2026 eingespielt, am 22.12.2026 nachgeprüft (18 von 18 Objekten, 25 von 25 Prüfzeilen).

**Offen:** Wirkung von FT1 und AP3 an echten Dörfern; Funktionsprobe und Ablehnung unzulässiger Gründungen. Sieben Gründungen und 219 Käufe bis zum 22.12. sind ein Betriebsindiz, kein Test.
Die Einleitung von [release-ft1-ap3.md](release-ft1-ap3.md) („Nichts ist aktiviert“) beschreibt den Stand vom 18.12. und ist überholt.

Belege: [Migrationen und Nachprüfungen](lovable-datenbankmigrationen.md), [L1](l1-gruendungsschutz.md), Code in `src/game/world.ts`, `households.ts`, `versorgung-ft1.ts`.

### 3.3 FT2 – Einzelstände

#### FT2-1: Ehrenämter und Herberge

**Status: GEMERGT · MIGRIERT · VERÖFFENTLICHT (`c70970c`) · AKTIV seit 21.12.2026 · WIRKUNG TEILS BELEGT.**

- Titel 1–3 kosten ab Stichtag keine Mark und kein Material.
- Herberge 2/3 sind ab Stichtag nicht mehr kaufbar; vorher gekaufte Stufen behalten ihre Wirkung.
- Migrationen 0207 und 0209 sind eingespielt; Stichtag auf allen zwölf Karten und Wächter/Rechte am 22.12. nachgeprüft.
- Belegt: seit dem Stichtag bis 22.12. kein Verkauf von Herberge 2/3 (vorher 61 Verkäufe von Stufe 2).

Offen sind echte Spielereignisse für kostenlosen Titelkauf und abgelehnte Herberge-2/3-Käufe.  
Beleg: [FT2-1](ft2-1.md), [Nachprüfung](nachpruefungen/Nachpruefung_0205_FT2-1_FT2-4_2026-12-22.md).

#### FT2-2: Markttag Variante G

**Status: GEMERGT · VERÖFFENTLICHT · DAMIT AKTIV, SPÄTESTENS SEIT 20.12.2026, 10:18:41 UTC · AKTIVIERUNG BESTÄTIGT 24.12.2026 · WIRKUNG NICHT NACHGEWIESEN.**

- Großer Marktverkauf, sobald ein fertiger Bau `mill`, `watermill` oder `bakery` vorhanden ist. Der Server entscheidet die Größe.
- Kein eigener Stichtag und keine Migration: Die Veröffentlichung ist die Aktivierung.
- **Nachweis der Veröffentlichung:** PR #194 (`1012e51`) liegt in der Historie des veröffentlichten Commits `c70970c` und aller späteren aus 2.1. Eine frühere Veröffentlichung am 20.12. ist nicht dokumentiert, aber nicht ausgeschlossen.

**Aktivierung bestätigt:** Stephan hat die Aktivierung vom 20.12.2026 am 24.12.2026 nachträglich bestätigt ([Beschlussregister](wirtschaft-beschlussregister.md), Abschnitt 2, Gruppe 1, Nr. 1a). Die Produktregel war schon vorher beschlossen (10. und 19.12.2026).

**Vorgeschichte:** Eine gesonderte Freigabe fehlte zunächst. Der Veröffentlichungsauftrag vom 20.12.2026 zu FT2-1 (Lovable-Projektchat) nannte G nicht und sagte, bis zum Stichtag ändere sich am Spiel nichts; tatsächlich wurde G damit wirksam.

**Offen:** Die Bestätigung ist keine fachliche Abnahme. Echte große und kleine Verkäufe nach neuer Regel sind nicht geprüft.

#### FT2-3: Ortstag

**Status: GEMERGT · MIGRIERT · VERÖFFENTLICHT · NOCH NICHT AKTIV, STICHTAG IN DER ZUKUNFT.**

- Ein Marktverkauf pro Dorf und lokalem Kalendertag der Karte.
- Migration 0217 und Begleitmigration 0218 sind am 23.12. eingespielt und nachgeprüft.
- Veröffentlichung am 23.12.2026, 01:59:33 UTC, Commit `d46b40d`.
- Stichtag: 04.01.2027 00:00 Uhr Ortszeit jeder Karte, in UTC gestaffelt vom 03.01. 15:00 bis zum 04.01. 08:00. Er tritt von selbst ein. Vorher gilt weiter der UTC-Tag.

**Pflicht-Nachprüfung, frühestens 04.01.2027 08:00 UTC, besser am 05.01.:** Verkäufe, doppelte Verkäufe, Tagesgrenzen, Löhne (Samstagslohn erst ab 09.01.) und Verkaufsknopf, mit `docs/sql/0217/nachpruefung.sql`. Produktionsabfrage, braucht eine eigene Freigabe.  
Beleg: [FT2-3](ft2-3.md).

#### FT2-4: Speicher 3

**Status: GEMERGT · MIGRIERT · VERÖFFENTLICHT (`6b6cf73`) · AKTIV seit 22.12.2026 · WIRKUNG NICHT NACHGEWIESEN.**

- Speicher 3 erhöht Holz- und Steinlagergrenze um jeweils 150.
- Migrationen 0211, 0212, 0213 und Begleitmigration 0214 sind eingespielt.
- Stichtag auf allen zwölf Karten und Rechte, `resource_cap` sowie Kaufsperre wurden geprüft.
- Veröffentlichung vor dem Stichtag ist mit Commit `6b6cf73` dokumentiert.

**Offen:** tatsächliche +150-Wirkung an einem Dorf nach einem realen Kauf; bei der Prüfung am 22.12.2026 gab es keinen Speicher-3-Kauf.  
Beleg: [FT2-4](ft2-4.md).

#### FT2-5: Gesellen-Walz

**Status: GEMERGT · VERÖFFENTLICHT · NICHT AKTIV.**

- Chance nach höherem Rang der beiden Straßenenden: 30/30/50/60/70/70 Prozent.
- Eine gekaufte Herberge bleibt Mindestwert 50/60/70 Prozent.
- Sichtbar auf Karte und Chronik; keine Wirkung auf Geld, Wachstum, Einwohner oder Rang.
- `FT2_5_SINCE = null`. Aktivierung braucht einen eigenen Stichtag und eine gesonderte Freigabe.
- **Telefonmessung:**
  - Ergebnis: 28 von 28 Messungen bestanden, laut Angabe von Stephan (24.12.2026).
  - Status: berichtet, aber noch nicht unabhängig anhand eines Protokolls nachvollzogen.
  - Fehlender Nachweis: vollständiges Messprotokoll, also Gerät, Stand, Messwerte und Zeitpunkt. [ft2-5-telefonmessung.md](ft2-5-telefonmessung.md) enthält noch keine Telefonwerte.
  - Folge: kein vollständig belegter technischer Nachweis und keine Aktivierungsfreigabe. Der Schalter bleibt `null`, bis Stephan gesondert entscheidet.
- Beschleunigung der Chronik (PR #221, #222): gemergt am 23.12.2026, veröffentlicht mit `2b1de2c` am 26.12.2026.

**Offen:** FT2-3 nach dem 04.01. nachprüfen; Stichtag und die Veröffentlichung, die ihn enthält, ausdrücklich freigeben; Messprotokoll der Telefonmessung nachreichen. PR #220 bleibt nach Stephans Vorgabe offen.  
Belege: [FT2-5](ft2-5.md), [Rangabfragen](ft2-5-rangabfragen.md), offener Mess-/Dokumentations-PR [#220](https://github.com/retrogames23/samenland/pull/220).

### 3.4 FT3 – Nahrungswirtschaft

#### FT3-1 und FT3-2: Rechenkern und Kalibrierung

**Status: BESCHLOSSEN · GEMERGT · VERÖFFENTLICHT · WIRKT AB 05.01.2027 NUR AUF `lab`.**

- `dorftag` ist eine reine Tagesfunktion mit Erhaltungsprüfung.
- Der Parametersatz wurde am 21.12. beschlossen und in `parameter.ts` als Spielparametersatz hinterlegt.
- Stationäre Simulationen zeigen Versorgung für 84 Dorfzustände im Normaljahr und bei 20 % Minderernte; stärkere Missjahre zeigen Grenzen. Für wachsende Dörfer und die Kopplung mit Zuzug ist das kein Nachweis.
- Einzelne Fisch-/Wild- und saisonale Annahmen bleiben vorläufig bzw. nicht empirisch belegt.

Belege: [FT3-1](ft3-1-rechenkern.md), [FT3-2](ft3-2-kalibrierung.md).

#### FT3-3 AP1/AP2: Roster und Versorgungstag

**Status: GEMERGT · VERÖFFENTLICHT · WIRKT AB 05.01.2027 NUR AUF `lab`.**

- tatsächliche besetzte Berufe statt angebotener Gebäudestellen,
- Dorftag ab Gründungszeit mit 24-Stunden-Fenstern,
- Tageskette, E9-Anfangsbestand, Gäste-/Waisenregeln,
- stabile Dorfreihenfolge und deterministische Eingaben.

Belege: [AP1](ft3-3-ap1-roster.md), [AP2](ft3-3-ap2-versorgungstag.md), PR #223.

#### FT3-3 P1/P2/P3: Buchung und Kassenabgleich

**Status: GEMERGT · MIGRIERT (0215/0216, 0219/0220) · VERÖFFENTLICHT (`2b1de2c`) · STICHTAG NUR FÜR `lab`: 05.01.2027, 00:00 UTC.**

- P1: Versorgungstage, Buchungsfunktion, Prüffunktion und Switch; 0215/0216 migriert und nachgeprüft.
- P2: Switch lesen, Zeilen vorbereiten und prüfen; PR #224 gemergt.
- P3: VersorgungAbgleich im Kassenabgleich; nur nach erfolgreichem Settling und ohne Pending; maximal sieben Tage je Buchung; Fehler bleiben vom Kontostand, Steuern, Käufen und Settling getrennt.
- 0219 stellt den letzten gebuchten Versorgungsstand bereit; Migration 0219 und Begleitmigration 0220 wurden am 24.12.2026 gegen 09:35 UTC eingespielt (Commit `44ba49c`, Journal-IDs 221 und 222, 221 Einträge). Nachprüfung bestanden: Zustand `danach`, Integrität 26 Prüfungen ohne Fehler. Laufeintrag: [Migrationsprotokoll](lovable-datenbankmigrationen.md), Abschnitt 5.
- Der Versorgungsschalter ist auf den elf öffentlichen Karten NULL; für `lab` steht er seit Migration 0223 auf 05.01.2027, 00:00 UTC. Gebuchte Versorgungstage: 0 (Nachprüfung vom 26.12.2026).

**Daraus folgt:** Es gibt gegenwärtig keine spielmechanische Nahrungswirkung aus dieser Buchung. Jeder Stichtag einer öffentlichen Karte braucht eine eigene Freigabe.

Belege: [P1](ft3-3-p1-buchung.md), [P2](ft3-3-p2-buchungszeilen.md), [P3](ft3-3-p3-kassenabgleich.md), [Migrationsprotokoll](lovable-datenbankmigrationen.md), PRs #205/#206/#224/#225.

#### FT3-3 P4: unabhängige E9-Abnahme

**Status: E9 FORMAL ABGENOMMEN (Stephan, 29.12.2026), für den 09.01.2027, 00:00 UTC. Frischer Export vor 0227 bleibt Pflicht.** Keine Freigabe von Migration oder Aktivierung. Die Punkte darunter halten den Weg dorthin fest (Stand 24. bis 26.12.2026); ihre Angaben „offen“, „nicht erfüllt“ und „keine Abnahme“ gelten für damals. Einschränkungen der Abnahme: [Bestandsprüfung](ft3-3-e9-bestandspruefung.md).

- **In `main` seit 25.12.2026**, Merge-Commit `113f265f1d33e75e2de9f6922308d675ec72a577`. Stephans Freigabe galt nur dem Merge, nicht einer E9-Abnahme.
- Das Werkzeug rechnet offline, die SQL-Dateien lesen nur; PR #226 enthielt keine Spielcode-, Parameter-, E9-, FT4- oder Datenbankänderung.
- Stufe 1 und Stufe 2 eines neuen Produktionslaufs benötigen jeweils eine eigene Freigabe von Stephan.
- Export und Einzeldaten dürfen nicht in das Repository.
- Der Steuerabgleich stoppt bei jeder nicht reproduzierten Steuerquittung seit dem 18.12.2026; ältere Abweichungen sind historische Diagnose (Beschluss 26.12.2026).
- Exportvollständigkeit: Abgeschnittene Dateien und, bei Export-Fassung 2, fehlende Zeilen werden erkannt. Käufe, die schon in der SQL-Abfrage fehlen, werden nicht zuverlässig erkannt, vollständig fehlende Karten gar nicht. Ein beendeter Lauf belegt keinen vollständigen Export.
- Der Export vom 21.12. ist wegen 564 Abweichungen und 121 von 271 Dörfern ohne bestätigende Quittung keine ausreichende formale Datenbasis. Die Sonderregel vom 22.12. gilt nur für den damals ausdrücklich freigegebenen Export, nicht automatisch für neue Exporte.
- Für bestehende Dörfer gilt als Abnahmekriterium nur der zulässige Aktivierungszeitraum: 01.12. bis 28./29.02. sowie 01.06. bis einschließlich 21.09. Jeder zulässige Tag wird geprüft. Alle zwölf Monate bleiben vollständige Diagnose. **Nachweis offen.** Der bisherige rechnerische Nachweis für Bestandsdörfer ist nicht belastbar. Die Nachprüfung vom 24.12.2026 hat Fehler beim Beginn des ersten Versorgungstags und bei der Berücksichtigung des Schaltjahres 2028 festgestellt. Das korrigierte Prüfwerkzeug liegt in `main`; ein neuer Nachweis damit und mit einem konkret festgelegten Stichtag steht aus; das Ergebnis hängt auch vom Stichtag ab.
- Für Neugründungen werden alle zwölf Gründungsmonate geprüft. Kriterium: im Normaljahr darf ohne Wachstum kein Mangel entstehen; keine Toleranz. Mangel nur durch Wachstum ist ein FT4-Befund und kein E9-Hindernis. **Nicht erfüllt.**
- Der bisherige Messlauf ergab 36 E9-relevante Fälle von 168, bei Gründung am 4. des Monats im Jahr 2027. Stichproben an anderen Gründungstagen und in anderen Kalenderjahren ergeben 34 bis 45 Fälle. Die vollständige Tagesdiagnose umfasst 5.110 Gründungstage; dort wurden 1.239 Mangelfälle gezählt. Diese Zahlen haben unterschiedliche Grundgesamtheiten und dürfen nicht gleichgesetzt werden.
- Die Entscheidungsvorlage trennt drei Ursachen: A Monatssprung in der E9-Tabelle, B knappe Startversorgung, C strukturelles Produktionsdefizit. Für C ist ein größerer Startvorrat keine dauerhafte Lösung.
- Alle Versorgungslücken bleiben bis FT4 reine Mess- und Buchungswerte ohne Spieleffekt. Das ist keine E9-Abnahme.

**Neuer Export und Diagnoselauf am 26.12.2026** (277 Dörfer, sieben Karten; [Bestandsprüfung](ft3-3-e9-bestandspruefung.md), Abschnitt „Lauf vom 26.12.2026“). Keine Abnahme:

- Seit dem 18.12.2026 stimmen alle 976 Steuerquittungen exakt. Die 545 Abweichungen von 5.509 sind sämtlich älter.
- Mit Mangel durch die Startausstattung: 2 Dörfer bei Stichtag 1. Januar, 3 bei 1. Juni 2027, an allen übrigen 175 zulässigen Tagen keines. Dazu an jedem Tag ein Dorf, das beim Export einen Tag alt war.
- **Folge:** Ein Stichtag, der nicht auf einen Monatsersten fällt, erfüllt das Kriterium rechnerisch, sobald Stephan über Quittungsregel und jüngste Dörfer entschieden hat.

**Taggenaue und dorfgenaue Bemessung mit Wachstum: SIMULIERT am 24.12.2026** (45.990 Fälle: 14 Konstellationen × 365 Gründungstage × 9 Wachstumsannahmen; reine Messung, nichts ausgewählt):

- Mit heutigem Wachstum kein belastbarer Vorteil: ungedeckter Bedarf im ersten Jahr taggenau höchstens −1,0 %, dorfgenau −0,3 %.
- Der Nutzen beginnt erst bei etwa einem Fünfzigstel des heutigen Wachstumstempos.
- C (sparsames Kornland-Dorf) trägt sich ab dem zweiten Dorftag. Kritisch ist nur ein Stillstand auf dem Stand des ersten Tages oder ein dauerhaftes Verhältnis über rund drei Esser je Feld ohne Bäcker. Für FT4 wichtig: Felder und Esser dürfen nicht auseinanderlaufen.
- Grenzen: 14 ausgewählte Konstellationen, Normaljahr, ohne Gäste und Hochwasser. Die Simulation liefert keinen Grund, den Beschluss vom 21.12. zu öffnen; die Entscheidung liegt bei Stephan.

**Fundstellen in `main`:**

| Inhalt | Ort |
|---|---|
| Prüfplan Bestandsdörfer, offene Voraussetzungen, Diagnoselauf | [ft3-3-e9-bestandspruefung.md](ft3-3-e9-bestandspruefung.md) |
| Neugründungen: Kriterium und Fälle | [ft3-3-e9-neugruendungen.md](ft3-3-e9-neugruendungen.md) |
| Entscheidungsvorlage A/B/C | [ft3-3-e9-entscheidungsvorlage.md](ft3-3-e9-entscheidungsvorlage.md) |
| Bemessungsuntersuchung mit Wachstum | [ft3-3-e9-bemessung.md](ft3-3-e9-bemessung.md) |
| Messdaten und Laufbefehle | [ft3-3/README.md](ft3-3/README.md) |
| Prüfwerkzeug | [`scripts/e9-bestand`](../scripts/e9-bestand) |
| Lesende SQL-Dateien | [`docs/sql/ft3-3-e9-bestand`](sql/ft3-3-e9-bestand) |
| Rechencode der Messungen | [`src/game/versorgung/kalibrierung`](../src/game/versorgung/kalibrierung) (`e9-bemessung*.ts`, `e9-neugruendung.test.ts`) |
| Tests des Werkzeugs und der SQL-Dateien | [`e9-bestand.test.ts`](../src/game/versorgung/e9-bestand.test.ts), [`e9-bestand-sql.pg.test.ts`](../src/lib/e9-bestand-sql.pg.test.ts) |

### 3.5 FT4 E1 – Versorgung und Wachstum koppeln

**Status: UMGESETZT · GEMERGT · MIGRIERT (0221–0226; 0227 und 0228 zurückgestellt) · VERÖFFENTLICHT (29.12.2026, `e76ca6b3`) · STICHTAG NUR FÜR `lab` (05.01.2027, 00:00 UTC, noch nicht erreicht) · ÖFFENTLICH KEIN STICHTAG, NICHT AKTIV · FT4 NICHT ABGENOMMEN.**

- **Umfang (Stephan, 25.12.2026):** E1 und E6 Stufe 1. E6 Stufen 2 und 3, P2-B02, P2-B04, E2 und E7 folgen nach FT4.
- **Messung:** 3 statt 2.105 Mangeltage in 24 Läufen; alle neun Kriterien gemessen, Kriterium 6 im getesteten Umfang bestanden. [Messbericht](ft4-e1-abnahme.md), keine Gesamtabnahme.
- **Betrieb:** Zeitplan `supply-sweep` alle 15 Minuten seit 26.12.2026, 11:00 UTC; bis zum Stichtag bucht er nichts. [Testkarte und Freigabeschritte](ft4-e1-lab.md).
- **Lasttest (27.12.2026, lokal):** 277 Dörfer, 4.414 offene Steuertage. Der 09.01.2027 ist technisch realistisch, mit Nachholen vor dem Stichtag (PR #256, veröffentlicht seit 27.12.2026) und Takt 5 Minuten. Wartezeit des Zeitplans seit 27.12.2026 auf 15 Sekunden. Offen: Tempo in der Produktion. [Bericht](ft4-e1-lasttest.md).
- **Offener Befund (26.12.2026, Modell):** Gekoppelt steht eine Neugründung im Winter rund fünf Monate mit 14 bis 18 Haushalten fast still und wird erst an Tag 160 statt 30 zum Dorf. Ein bestehendes Dorf wurde durch eine Kopplung im Februar nicht gebremst. Vor der öffentlichen Kopplung zu entscheiden.

Verbindliche Anforderungen:

1. Zuzug nur innerhalb tatsächlicher Versorgungskapazität.
2. Vorübergehender Mangel darf keinen dauerhaften Wachstumsstillstand verursachen.
3. Keine Abwärtsspirale, aus der das Dorf nicht mehr herauskommt.
4. Keine Vertreibung oder stillschweigende Entfernung ansässiger Familien.
5. Keine Nahrung aus dem Nichts.
6. Stabilität auch bei Missjahren mit Ertragsfaktoren 0,8 und 0,5.
7. Alle zwölf Gründungsmonate testen.
8. Sommergründungen auf Mangel im folgenden Frühjahr prüfen.
9. Herbst- und Wintergründungen auf Mangel vor der ersten Ernte prüfen.

**Offen:** Nachweis in `lab` ab 06.01.2027, frischer Export, öffentlicher Stichtag (Lauf nicht freigegeben), FT4-Abnahme. Übersicht der Freigaben: 2.2.

Belege: [Vorgaben](ft4-e1-vorgaben.md), [Regel](ft4-e1-zuzug.md), [Fortschreibung](ft4-e1-hintergrundlauf.md), [Messbericht](ft4-e1-abnahme.md), [Testkarte](ft4-e1-lab.md).

### 3.6 FT5 – Ablösung alter Wirtschaftslogiken

**Status: ANZEIGEN UND CODE DER ALTEN VORRATSKAMMER ENTFERNT · VERÖFFENTLICHT (26.12.2026) · NICHT ABGENOMMEN.**

- #239 bis #244 haben die errechneten Bestände, Zuschläge, das Fenster und die Rechnung entfernt (`larderOf`, `storedAt`, `boonsOf`). Geblieben ist nur die Warenkette aus echten Arbeitsorten (`chainOf`).
- Nachgeprüft am 26.12.2026: kein Aufruf der alten Rechnung und keine Wirkungsaussage über die Vorratskammer im Spielcode mehr. Das Wort steht noch in drei Erzähltexten ohne Wirkung (Überfall, Beiname der Bauernmark, Antwort im Erntefest).
- Keine Spielregel, kein gebuchter Vorgang und kein früherer Kauf wurde geändert.

**Offen bis zur Abnahme:**

1. Bauernmark-Geselle (250 Mark, heute nur Balkenbonus und Zugang zum Meister) gegen Designziel 3 ([FT5-3](ft5-3.md)); Entscheidung Stephan.
2. Texte zu Kornspeicher, Jahreszeit und Versorgung erst mit der öffentlichen Kopplung.
3. Balken Nahrung und Gesundheit sind Punktwerte aus Bauten. Echte Werte brauchen die aktive Versorgung (Designziele 2 und 6).

### 3.7 Standortgerechtigkeit und Wachstum (Prio 4)

**Status: SIMULIERT MIT ALLEN HEUTIGEN REGELN SAMT NAHRUNGSKOPPLUNG (27.12.2026) · ENTSCHEIDUNGEN OFFEN · KEIN LIVE-NACHWEIS · NICHT ABGENOMMEN.**

30 Läufe an Kornland, Hügelland und Küste ([Abnahmematrix](wirtschaftsumbau-abnahmematrix.md), [CSV](validierung/gesamtsimulation_2026-12-27.csv)). In keinem gab es einen Mangeltag, einen Rangverlust oder einen Kollaps. Die Hansestadt erreichen 24 davon:

| Spielweise | Läufe | Kornland | Hügelland | Küste |
| --- | --- | --- | --- | --- |
| Regelmäßig | 9 | Tag 480–510 | 520–560 | 540–560 |
| Gelegenheit | 9 | 510–530 | 520–540 | 530–580 |
| Vielspieler | 3 | 440 | 540 | 520 |
| Abwesend ab Tag 150 | 3 | 550 | 610 | 620 |
| Sparsam, baut die Truhe nie aus | 3 | in 800 Tagen Handelsstadt | ebenso | ebenso |
| Nie eingeloggt | 3 | bleibt stabil Weiler (730 Tage) | ebenso | ebenso |

- **Kornland ist überall am schnellsten.** Bei sonst gleichem Lauf braucht der langsamste Standort 4 bis 17 % länger, beim Vielspieler 23 %.
- **Grenzen:** zwei Nachbarn in 40 Feldern, Normaljahr, angenommenes Spielverhalten. Je Standort nur eine Satzung (Bauern, Handwerk, Handel); die übrigen Kombinationen vom 09.12.2026 sind mit Nahrungskopplung nicht gerechnet.
- **Nicht neu gerechnet:** das Küstendorf ohne Landnachbarn, 810 Tage im Lauf vom 09.12.2026, noch ohne FT1/AP3 und Nahrungskopplung. Nach Designziel 4 darf ein einzelnes Dorf ohne geeignete Handelsverbindung Kleinstadt bleiben; eine Pflicht zur Hansestadt besteht dort nicht.
- **Überholt:** die 24 Kernkombinationen vom 09.12.2026 (Tag 390 bis 470), gerechnet vor FT1/AP3 und ohne Nahrungskopplung. Damals war die Küste am schnellsten, heute ist sie meist am langsamsten.

**Offen:** Grenzwert für den Standortvergleich (empfohlen am 09.12.2026: 35 %, strengerer Vorschlag vom 27.12.2026: [20 %](zehn-designziele.md); nicht beschlossen, bei 20 % läge der Vielspieler darüber) und Küstenform (Stephan); Vergleich mit echten Dörfern nach der öffentlichen Kopplung.
Beleg der offenen Fragen: [Entscheidungsvorlage 09.12.2026](validierung/entscheidungsvorlage_2026-12-09.md).

### 3.8 Handel zwischen Dörfern

**Status: NUR VORBEREITET, NICHT GEMERGT.** PR #109 (Variante C, Kontobuch im Schattenbetrieb) ist ein Entwurf ohne Migration und ohne Spielwirkung und nicht Teil von FT1 bis FT5. Ob und wie Handel zwischen Dörfern zum Abschlusskriterium „Handel“ gehört, ist hier nicht entschieden.

---

## 4. Beschlüsse, die nicht stillschweigend geöffnet werden dürfen

| Datum | Beschluss | Konsequenz für die weitere Arbeit |
|---|---|---|
| 10.12.2026 | P2-B01 bis P2-B17. | Inhalt, Gültigkeit und Umsetzung im [Beschlussregister](wirtschaft-beschlussregister.md). Nicht pauschal neu bestätigen lassen. |
| 15.12.2026 | E1 bis E9. | wie zuvor; E9 präzisiert am 21.12.2026. |
| 19./20.12.2026 | FT1/AP3 ab 21.12., FT2-1 ab 21.12., FT2-4 ab 22.12.2026. | Erreichte Stichtage nie verschieben. |
| 21.12.2026 | E9 bleibt Bemessung A, für Neu- und Bestandsdörfer. Kein geschützter Startvorrat außerhalb der Getreidegrenze. | Keine Änderung der E9-Formel oder des Startbestands ohne neue Entscheidung von Stephan. |
| 21.12.2026 | Mangeltage in FT3-3 sind bis FT4 reine Mess-/Buchungswerte ohne Spieleffekt. | Keine Hungermechanik, keine Gesundheits-/Wachstumsfolge und keine Darstellung als bereits wirksamer Mangel. |
| 21.12.2026 | Übermäßiges, versorgungsunabhängiges Wachstum wird in FT4 E1 behandelt. | FT4 muss Zuzug und Versorgung koppeln, ohne Abwärtsspirale oder Stillstand. |
| 22.12.2026 | Produktive Aktivierung der Versorgung nur 01.12. bis Ende Februar oder 01.06. bis 21.09. | Kein Stichtag außerhalb dieser Fenster. |
| 22.12.2026 | FT2-3: Stichtag 04.01.2027 Ortszeit je Karte, keine Ausnahme für US-Karten. | Nur noch nachprüfen. |
| 22.12.2026 | FT2-5: Chancen je Rang und Herberge als Mindestwert. | Stichtag weiter offen. |
| 24.12.2026 | Bestandsdörfer: verbindliche E9-Prüfung nur an zulässigen Aktivierungstagen; zwölf Monate bleiben Diagnose. | Kein Abnahmehindernis allein aus einem Monat, in dem Aktivierung ohnehin verboten ist. |
| 24.12.2026 | Neugründungen: alle zwölf Gründungsmonate; ohne Wachstum im Normaljahr kein Mangel, keine Toleranz. | Der bisherige Befund (36 von 168 bei Gründung am 4. des Monats im Jahr 2027) erfüllt das Kriterium nicht. E9 blieb damals offen, abgenommen am 29.12.2026. |
| 24.12.2026 | Mangel bei Neugründungen, der nur durch Wachstum entsteht, ist ein FT4-Befund. | Kein E9-Abnahmehindernis, keine pauschale Freigabe der übrigen Fälle. |
| 24.12.2026 | Keine neue Sonderregel für Steuerquittungen ohne ausdrückliche Entscheidung zum konkreten Export. | Strenger Abgleich bleibt Standard; alte Ausnahme nicht übertragen. |
| 24.12.2026 | Taggenaue und dorfgenaue Bemessung mit Wachstum simulieren, E9 unverändert. | Erledigt am 24.12.2026 (PR #226), reine Entscheidungsvorlage. Beschluss vom 21.12. bleibt unverändert. |
| 24.12.2026 | P2-B15 (befristete Stiftungspause vom 10.12.) ist aufgehoben und wird nicht mehr umgesetzt. | Die seit 04.12.2026 aktiven Stiftungen laufen ohne Unterbrechung weiter. Die heutige Regel gilt bis zu einer gesondert validierten und freigegebenen Neuregelung. P2-B11 bis B14 bleiben beschlossen und nicht implementiert. |
| 24.12.2026 | Aktivierung von FT2-2 (Markttag Variante G) vom 20.12.2026 nachträglich bestätigt. | Freigabelücke geschlossen. Die Wirkung im Spiel bleibt gesondert zu prüfen. |
| 25.12.2026 | FT4 E1: Takt nach Kurve B ohne Nachholen, Dorfplan nur für zugelassene Haushalte, Nahrungsberufe zuerst, kein Zuzug am Mangeltag, tägliche Fortschreibung ohne Login. | Umgesetzt; nicht neu öffnen. |
| 25.12.2026 | FT4-Kriterium 6 verlangt Stabilität in Missjahren, nicht Mangelfreiheit. FT4-Umfang: E1 und E6 Stufe 1. | Die übrigen Beschlüsse (3.5) sind keine Voraussetzung der FT4-Abnahme. |
| 26.12.2026 | `lab` darf vor der E9-Abnahme gekoppelt werden; Stichtag 05.01.2027, 00:00 UTC. | Ausnahme nur für `lab`, keine Vorabfreigabe öffentlicher Karten. |
| 26.12.2026 | 30 Tage Schonfrist für Neugründungen; der größere Startvorrat ist eine einmalige Starthilfe, keine laufende Nahrung. | Umgesetzt, Migration 0225 am 27.12.2026 eingespielt; E9 dafür neu gerechnet ([Bericht](ft4-e1-schonfrist.md)). |
| 26.12.2026 | Stiftung: 10 % Wachstumsbonus weiterverfolgen, Umsetzung als eigener PR. | Vor dem Merge nachweisen: positive Wachstumswirkung, keine unbeabsichtigte Nebenwirkung, verträglich mit der Nahrungskopplung. |
| 26.12.2026 | Schonfrist im Herbst verlängert: Endet sie nach dem 15. September oder 15. Oktober, dann erst am nächsten Monatsersten. E9-Tabelle unverändert. | Umgesetzt in #253, eingespielt am 27.12.2026 (0225); Neugründungen 2027 rechnerisch 0 von 5.110 Fällen ([Bericht](ft4-e1-schonfrist.md)). Keine E9-Abnahme. |
| 26.12.2026 | Öffentlicher Stichtag: frühestmöglicher zulässiger Tag, sobald die Nachweise vorliegen. Ersetzt den Zieltermin 08.02.2027 vom selben Tag. | Keine Freigabe. Merge, Migration, Veröffentlichung und Aktivierung bleiben je gesondert freigabepflichtig. |
| 26.12.2026 | E9 für bestehende Dörfer: exakter Quittungsabgleich ab 18.12.2026, ältere Abweichungen nur Diagnose; alle Dörfer rechnen, bestätigte und nicht aktuell bestätigte getrennt; junge Dörfer als gekennzeichnete Prognose neben dem beobachteten Stand. | Im Werkzeug mit PR #255 umgesetzt ([Bestandsprüfung](ft3-3-e9-bestandspruefung.md)). E9 blieb damals offen, abgenommen am 29.12.2026. |
| 29.12.2026 | Schonfrist 45 Tage, Verlängerung bis 1. November bei Ende nach dem 10. Oktober, November 67 Vorratstage; Nebenwirkungen eingeschlossen. | PR #274 gemergt und veröffentlicht (29.12.2026, `e76ca6b3`), Migration 0228 nicht eingespielt ([Bericht](ft4-e1-schonfrist.md)). |
| 29.12.2026 | E9 formal abgenommen für den 09.01.2027, 00:00 UTC, mit dokumentierten Einschränkungen. | Frischer Export vor 0227 bleibt Schranke; keine Freigabe von Veröffentlichung oder Migration. |
| 29.12.2026 | 0227 und 0228 laufen in einem gemeinsamen Lovable-Lauf (ändert den Beschluss vom 28.12.2026). | Ausführung nicht freigegeben ([Ablauf](ft4-e1-oeffentlich.md)). |
| 29.12.2026 | „Ritter vorziehen“: 0230 bis 0232 laufen vor 0227 und 0228. Stichtag 09.01.2027 und Schranken der Versorgung unverändert. | 0227 und 0228 zurückgestellt (#281, gemergt 30.12.2026), kommen unter neuen Nummern zurück. Ritterlauf am 30.12.2026 erfolgt. Der Lauf der Versorgung ist nicht freigegeben ([Ablauf](versorgung-zurueckgestellt.md)). |
| 31.12.2026 | Dorffragen: Die 27 Fragen der Bewohner bekommen feste Preise und Wirkungen. An die Tagessteuer gebundene Preise sind nach der Simulation verworfen. | Umgesetzt in PR #302 ([Dorffragen](dorffragen.md), Migration 0237). Start 03.01.2027, 00:00 UTC, auf allen Karten. Gemergt, eingespielt und veröffentlicht am 31.12.2026. Noch nicht aktiv. |
| 30.12.2026 | Karte der Mark: aktuelle Fassung verbindlich, drei Abweichungen vom früheren Entwurf angenommen (Kloster, Bruch, Mettes Haus). Keine Rückkehr zu den alten Koordinaten. | Dokumentiert in PR #272 ([Koordinaten](rittergeschichte.md)). Keine Wirkung auf die Wirtschaft. Gemergt, eingespielt und veröffentlicht am 30.12.2026. |
| 29.12.2026 | Drei Klarstellungen der Designgrundsätze: freiwillige Dorfaufgabe widerspricht Ziel 1 nicht; Aktivität darf belohnt, Abwesenheit nicht bestraft werden (Ziele 1, 9, 10); Steuern verdrängen andere Einnahmequellen nicht (Ziel 7), ohne Prozentgrenze. | Im [Grundlagendokument](WIRTSCHAFT_DESIGNGRUNDSAETZE.md) eingetragen. Keine Änderung an Code, Regeln oder Parametern. |
| 29.12.2026 | 0230, 0231 und 0232 laufen in einem gemeinsamen Lovable-Lauf: 0230 → 0231 → 0232 → Begleitmigration, vor 0227 und 0228 („Ritter vorziehen“). | Am 30.12.2026 ausgeführt und nachgeprüft, Begleitmigration 0233. Code veröffentlicht am selben Tag ([Ablauf](lauf2-0230-0232.md)). |
| 29.12.2026 | Rittersitz: Für gewachsene Häuser und Straßen gilt die Lageschicht. Sie dürfen rechnerisch auf Burgkacheln liegen und werden außerhalb der Burgfläche dargestellt. Einwohner, Haushalte, Wachstum, Steuern, Rang und Wege-Berechnungen bleiben unverändert; die Burg darf keinen Wachstumsnachteil verursachen. Die vier Kacheln sind darstellerisch dauerhaft reserviert, aber nicht rückwirkend in allen Simulationsdaten technisch frei. Harte Sperre für neue Kauf- und Platzierungsbauten bleibt, rechnerisch und sichtbar. | Verbindlich, nicht erneut zur Entscheidung stellen. Umgesetzt in PR #278 und #279, gemergt am 30.12.2026; Migration 0232 eingespielt und Code veröffentlicht am 30.12.2026 ([Regeln](rittersitz.md)). |
| 30.12.2026 | Geldpaket: Stiftung mit Wachstum (#254) und Spital und Waage mit +2 Wohlstand je Stufe (#267) kommen zusammen. Die Winterfolge für im Herbst gegründete Dörfer ist angenommen und wird im Stiftungstext genannt. | Umgesetzt in PR #286 ([Geldpaket](geldpaket.md)). Gemergt, Zeitpunkt 09.01.2027 freigegeben, Migrationen eingespielt, Code veröffentlicht (30.12.2026). Noch nicht aktiv. |
| 30.12.2026 | Geselle in Bauernmark und Gelehrtenstadt, Meister in der Gelehrtenstadt, Windmühlenreihe und Hammerwerk bringen je +1 Wohlstand über der Obergrenze der Bürgerwerke. Erledigt D10b für die beiden Bauten. | Umgesetzt in PR #286, sonst wie oben. |
| 30.12.2026 | Bei Gelegenheitsspielern soll nichts an der vollen Truhe verfallen; bei sparsamen und abwesenden Spielern ist es egal. | Umgesetzt mit der folgenden Entscheidung. |
| 30.12.2026 | **Die Gemeindetruhe fasst ab dem gemeinsamen Zeitpunkt des Geldpakets das Dreifache:** 3.600, 12.000, 30.000 und 75.000 Mark. Ziel: Bei Gelegenheitsspielern verfällt ab dann nichts mehr an der vollen Truhe. | Umgesetzt in PR #286 (Migration 0235), sonst wie oben. |
| 31.12.2026 | **Öffentliche Nahrungskopplung verschoben,** der 09.01.2027 entfällt. Tagesgrenze null ohne Ausnahme, keine Kaufsperre als Ersatz, kein rückwirkender Verlust bezahlter Wirkungen. | Untersuchung liegt vor, Regeln und Termin offen ([Bericht](wachstumsboni-alternativen.md)). |
| 30.12.2026 | **Überholt am 31.12.2026.** Öffentliche Nahrungskopplung zum 09.01.2027, 00:00 UTC. | Der Lauf bleibt an den `lab`-Nachweis und den frischen Export vom 06.01. gebunden und braucht eine eigene Freigabe ([Ablauf](ft4-e1-oeffentlich.md)). |
| 30.12.2026 | „Kein Kauf kostet Haushalte“, E6 Stufe 2 (Nahrung wirkt auf Krankheit) und Handel zwischen Dörfern sind spätere, eigene Pakete. | Bleiben offen. Die Designziele 2, 3 und 6 gelten im Abschlussbericht deshalb nur als teilweise erfüllt. |
| 26.12.2026 | Keine Prüfung durch Muttersprachler. | Es zählen die automatischen Sprach- und Konsistenzprüfungen. |
| 30.12.2026 | P2-B10: Der Meister bringt in jeder Satzung +1 Wohlstand, ab einem gemeinsamen Stichtag auch schon gekaufte; nur er darf 101 erreichen. Preis 2.400 Mark, Material 20 Holz und 13 Stein. Keine Mitgift mehr in den Texten. | Umgesetzt (PR #291), Stichtag 19.01.2027, 00:00 UTC, von Stephan bestätigt ([Unterlage](meister.md)). Gemergt, migriert (0242) und veröffentlicht (`134b68f6`) am 01.01.2027; aktiv ab dem Stichtag, nicht abgenommen. |
| 30.12.2026 | Designziel 7, neue Fassung: Steuern dürfen die Haupteinnahmequelle sein und bleiben; ihr Anteil ist kein Abnahmekriterium. Ersetzt den Steuerteil vom 29.12.2026. | Im [Grundlagendokument](WIRTSCHAFT_DESIGNGRUNDSAETZE.md) eingetragen. |
| 30.12.2026 | Die Designziele 2, 3, 6 und 7 haben oberste Priorität. | Gilt für die Reihenfolge der weiteren Arbeit. „Kein Kauf kostet Haushalte“, E6 Stufe 2 und Handel zwischen Dörfern bleiben eigene Pakete, deren Umsetzung einzeln freigegeben wird. Der Nahrungslauf behält Vorrang. |
| 01.01.2027 | **Reihenfolge der Läufe:** erst P2-B07 (#266), dann P2-B10 (#291), beide vor der öffentlichen Nahrungskopplung. Gilt statt der Reihenfolge vom 30.12.2026. | Nur Einplanung freigegeben, kein Merge und kein Lauf ([Übersicht](reihenfolge-offene-prs.md)) |
| 01.01.2027 | **Neun Entscheidungen zur Nahrungskopplung:** Handelsbauten und Stiftung bringen Abgaben statt Wachstum (Stiftung 0,02 Mark je Bewohner und Tag, vier Tagessteuern, höchstens fünf je Dorf – die Grenze ist seit dem 02.01.2027 ersetzt, siehe nächste Zeile); keine bezahlte Leistung verfällt beim Übergang; Reserve im Grunddorf nach Messung, 25 % bevorzugt; Unterbringung bei Nachbarn im selben Dorf; kein Zusatzhaus; Werte der Ersatzgaben bestätigt; keine Kaufpause; Zwillingsbau +1 Wohlstand, auch über 100, zum selben Zeitpunkt wie die Kopplung. | Freigegeben sind abgeschaltete Draft-PRs: #318, #319, #331, #332, #293 ([Übersicht](reihenfolge-offene-prs.md)). Kein Merge, keine Migration, keine Veröffentlichung, keine Aktivierung. |
| 02.01.2027 | **A + B gegen den erzwungenen Geldverfall, verbindliche Produktregel für den abgeschalteten Wirtschaftsumbau:** (A) Stiftungen ohne Obergrenze und ohne Wartezeit, statt höchstens fünf je Dorf. (B) Dom, Universität, Börse und Klostergarten ab Kleinstadt, statt ab Handelsstadt. Dazu ein verständlicher Hinweis, dass Stiftungen langfristige Investitionen sind und Geld für größere Bauvorhaben zurückgehalten werden sollte. **Verworfen: C** (Stiftungspreis ohne frühere Stiftungseinnahmen). | **Implementiert und abgeschaltet in [#332](https://github.com/retrogames23/samenland/pull/332), nicht aktiviert.** Inhalt und Ebenen im [Beschlussregister](wirtschaft-beschlussregister.md), Messung in der [Entscheidungsvorlage](versuch-geldverfall.md). Merge, Migration, Veröffentlichung und Aktivierung brauchen je eine eigene Freigabe. Der Familienstand beim Umzug ist **nicht** mitentschieden. |

Die Beschlüsse sind in den verknüpften Paketdokumenten auszuführen. Diese Tabelle ist ein Index, keine zweite Regelquelle. Alle Beschlüsse stehen unter dem Vorbehalt der Designgrundsätze (0.2).

**Rekonstruktion vom 24.12.2026:** Inhalt, Datum, Gültigkeit und Umsetzungsstand aller 26 Beschlüsse stehen im [Beschlussregister](wirtschaft-beschlussregister.md). Der ungekürzte Originalwortlaut der Fassungen vom 10. und 15.12. ist nicht auffindbar; das Register kennzeichnet diese Quellenlücke und gibt den Inhalt nur sinngemäß wieder. Eine erneute Bestätigung durch Stephan ist nicht nötig. Die Stiftungspause (P2-B15) hat Stephan am 24.12.2026 aufgehoben.

---

## 5. Noch offene Arbeit – priorisierter Backlog

### G0 – Schutz der Designziele

- [ ] Jede neue Regel gegen alle zehn Designziele prüfen.
- [x] Stiftungen und Designziel 3: Maßstab geklärt (Stephan, 24.12.2026). Es zählt die Eigenwirkung; die Verzögerung durch Opportunitätskosten ist kein Konflikt.
- [ ] **Offene Bewertungsfrage:** Ist der Nutzen der Stiftung groß genug und für Spieler spürbar? [Untersuchungsauftrag](stiftung-designziel-3.md): Eigenwirkung heute und mit der beschlossenen Variante streng isoliert (26.12.2026). Heute praktisch null, mit 10 % Wachstum rund 5 % mehr Steuer und nie ein Nachteil. Umgesetzt im PR #286 (vorher #254), nicht aktiv; Nachweise an der umgesetzten Regel: [Bericht](stiftung-wachstum.md).
- [x] Stiftungspause (P2-B15): von Stephan am 24.12.2026 aufgehoben, wird nicht mehr umgesetzt.
- [ ] Keine Aktivierung der Versorgung auf öffentlichen Karten, solange vorgesehene Freigaben fehlen. E9-P4 ist seit 29.12.2026 abgenommen, die übrigen fehlen (2.2). Ausnahme nur `lab` (26.12.2026).
- [ ] Für jede Ausgabe positiven Nutzen und unschädliche Eigenwirkung nachweisen; Opportunitätskosten getrennt ausweisen.
- [ ] Keine Mangelmechanik vor FT4 freischalten.

### G1 – FT3-3 E9: Entscheidungsvorbereitung und Abnahme

- [x] Taggenaue und dorfgenaue Simulation mit Wachstum: bisheriges Wachstum, verlangsamtes Wachstum, längere Stagnation und Nullwachstum (24.12.2026, PR #226).
- [x] Für A (Monatssprung), B (knapper Start) und C (strukturelles Defizit) getrennte Wirkungen ausgewiesen (24.12.2026, PR #226).
- [x] Merge von PR #226 entschieden und ausgeführt (25.12.2026, `113f265`): P4-Werkzeug, Vorlagen, Bemessung und Laufeintrag 0219/0220 liegen in `main`. Keine E9-Abnahme.
- [ ] Standort- und Dorfkennungsstichprobe verbreitern; alle 14 Konstellationen und alle Gründungstage transparent halten.
- [ ] Fehlende Simulationen zu Feldern, Startbevölkerung und Gebäuden mit echter Bauzeit/Kosten ausführen, sofern sie für eine Variante erforderlich sind.
- [ ] Keine Variante auswählen oder umsetzen, bevor Stephan entschieden hat.
- [x] Stufe 1 und 2 neu gelesen und ausgewertet (26.12.2026, Diagnose).
- [ ] Neuen öffentlichen Stichtag festlegen, wenn Ersatzwirkungen und Rechenweg entschieden, gebaut und gemessen sind ([Weg](wachstumsboni-alternativen.md)); kurz davor frischer Export und neue E9-Abnahme.
- [x] Datenqualität entschieden (26. und 27.12.2026): exakter Abgleich ab dem 18.12.2026; Dörfer ohne neuere Quittung rechnen mit und gelten als gekennzeichnete Einschränkung. Keine stillschweigende Lockerung.
- [ ] E9-Kriterien mit frischem Export erneut rechnen und dokumentieren: Schranke vor dem Lauf von 0227 und 0228, auch nach der Abnahme.
- [x] Neugründungsfälle behoben: Schonfrist 45 Tage, November 67 Vorratstage (29.12.2026, PR #274).
- [x] Formale E9-Abnahme durch Stephan (29.12.2026).

### G2 – FT3-3 technische Betriebsreife

- [x] Veröffentlichten Commit festgestellt (`2b1de2c`, 26.12.2026); P2/P3 sind darin enthalten.
- [ ] Produktionslaufzeit/P5 auf echtem Server messen: mit `lab` ab 06.01.2027.
- [x] Kante der Schalterlogik geschlossen (#264, 27.12.2026): kein ungekoppelter Tag nach gebuchter Versorgung. Veröffentlicht am 29.12.2026 (`e76ca6b3`).
- [x] Nach der Veröffentlichung geprüft: öffentliche Karten NULL, keine Buchung, Integrität ohne Fehler (26.12.2026).
- [ ] Einen produktiven Versorgungsstichtag nur nach E9-Abnahme, vollständigen Vorprüfungen und eigener Freigabe von Stephan setzen. Zulässige Zeitfenster beachten.

### G3 – FT4 E1 nachweisen und abnehmen

- [x] Regel, Dorfplan, Buchung, tägliche Fortschreibung und Migrationen (#230–#248).
- [x] Felder und Esser wachsen gemeinsam; kein Stillstand, keine Vertreibung, keine Abwärtsspirale; zwölf Monate und Missjahre gemessen ([Messbericht](ft4-e1-abnahme.md)).
- [x] Beschlüsse P2-B02, P2-B04, E2 und E7 eingeordnet: nach FT4.
- [ ] `lab` ab 06.01.2027 nachprüfen (lesend; [Prüfpaket](ft4-e1-lab.md), Abschnitt 7).
- [x] Varianten für den langsamen Anfang gekoppelter Winter-Neugründungen gerechnet ([Bericht](ft4-e1-winter.md)): 30 Tage Schonfrist löst ihn.
- [x] Schonfrist von 30 Tagen entschieden (26.12.2026) und umgesetzt; Migration 0225 am 27.12.2026 eingespielt.
- [x] Rest von 223 von 5.110 E9-Fällen: durch die Verlängerung im Herbst beseitigt (entschieden und umgesetzt am 26.12.2026).
- [x] E9 für bestehende Dörfer mit dem Export vom 26.12.2026, 21:39 UTC, nachgerechnet. Keine Abnahme.
- [ ] Frischer Export kurz vor dem Stichtag, Pflicht vor dem Lauf von 0227 und 0228 (Lesen freigegeben für 06.01.2027, ab 03:00 UTC). Formale E9-Abnahme erfolgt am 29.12.2026; ihre Einschränkungen stehen in der [Bestandsprüfung](ft3-3-e9-bestandspruefung.md).
- [ ] Öffentlicher Stichtag, dann FT4-Abnahme. Der 09.01.2027 entfällt (Stephan, 31.12.2026). Kein neuer Termin, keine Freigabe.
- [ ] Dauer des Hintergrundlaufs für alle öffentlichen Dörfer samt offener Steuertage vor dem Stichtag klären.
- [ ] Danach: E6 Stufe 2 (Krankheitsrisiko). Schwellen und Ziel fehlen, Entscheidung Stephan.

### G4 – FT2-Nachweise und Aktivierungen

- [x] FT2-2: Veröffentlichung belegt (`c70970c`, 20.12.2026).
- [x] FT2-2: Aktivierung von Stephan nachträglich bestätigt (24.12.2026).
- [x] FT2-2: Wirkung geprüft (27.12.2026, nur Summen): 123 große und 22 kleine Verkäufe mit den vorgesehenen Beträgen, keiner doppelt. Abnahme offen.
- [x] FT1/AP3: 0 von 1.172 Steuerquittungen seit dem 18.12.2026 weichen ab; Haushalte und Steuer rechnet die Produktion also nach diesen Regeln. Abnahme offen.
- [ ] FT2-3: ab 04.01.2027 reale Tagesgrenzen, Doppelverkäufe, Löhne und UI prüfen.
- [ ] FT2-4: reale +150-Lagerwirkung nach einem Speicher-3-Kauf prüfen.
- [ ] FT2-5: vollständiges Protokoll der Telefonmessung nachtragen und prüfen; nach FT2-3-Nachprüfung legt Stephan einen Stichtag fest; bis dahin Schalter null.
- [ ] FT2-1: reale Ereignisse zu kostenlosem Titel und abgelehnten Käufen abwarten oder eine ausdrücklich genehmigte, sichere Funktionsprüfung entwerfen.

### G5 – Geldkreislauf und sinnvolle Investitionen

- [ ] Prio 1: Early-Game-Geldschwemme an der Ursache lösen, nicht mit Verfall kaschieren.
- [ ] Prio 2: frühe Investitionen mit echtem, verständlichem Nutzen und unterschiedlichen Profilen schaffen.
- [ ] Prio 3: Late-Game-Investitionen/Verwendung analysieren, ohne die Hansestadt-Phase mit dem bisherigen Umbau zu vermischen.
- [ ] P6: Gemeindebauten und Stiftungen gelten öffentlich seit 04.12.2026. Nachkontrolle nachholen, Nutzen im Spiel prüfen, Stiftungen siehe G0.
- [ ] D10b: Windmühlenreihe und Hammerwerk: entschieden am 30.12.2026 (je +1 Wohlstand), umgesetzt im PR #286, nicht aktiv ([Geldpaket](geldpaket.md)).
- [ ] Geldpaket (PR #286, gemergt; 0234 und 0235 eingespielt und Code veröffentlicht am 30.12.2026): ab dem 09.01.2027 Wirkung mit echten Daten messen, danach Abnahme durch Stephan.
- [ ] Dorffragen (Migration 0237, [Dorffragen](dorffragen.md)): Gemergt, eingespielt und veröffentlicht am 31.12.2026. Ab dem 03.01.2027 Wirkung im Spiel prüfen, danach Abnahme durch Stephan.
- [x] Verfall und Investitionen mit den heutigen Regeln neu simuliert (26.12.2026, PR #250).
- [x] Mit echten Daten verglichen (27.12.2026): 77 % der Käufe aktiver Dörfer gehen in Spital und Waage, die fast nichts bringen ([Abnahmematrix](wirtschaftsumbau-abnahmematrix.md), Abschnitt 3 und 4).
- [ ] Produktentscheidungen aus der Abnahmematrix, Abschnitt 6 (Stephan).
- [x] Standortvergleich mit allen heutigen Regeln samt Nahrungskopplung neu simuliert (27.12.2026, 3.7).
- [ ] Grenzwert für den Standortvergleich und Küstenform entscheiden (3.7).

- [ ] **P2-B07** (Rangprüfung nur bei der ersten Rate): als Migration 0241 eingereiht in PR #266 (Freigabe Stephan, 01.01.2027). **Gemergt und eingespielt am 01.01.2027; die Datenbankregel gilt seitdem. Oberfläche veröffentlicht am selben Tag (`134b68f6`), nicht abgenommen.** Die Oberfläche darf nicht ohne die Datenbankregel veröffentlicht werden. Reihenfolge, jeder Schritt mit eigener Freigabe:
  1. Nicht mehr abhängig von der Nahrungskopplung: ein gemeinsamer Lauf, erst P2-B07, dann P2-B10, bis 18.01.2027, 18:00 UTC (Stephan, 01.01.2027; [Ablauf](p2-b07-rangpruefung.md)).
  2. Die beiden betroffenen Funktionen in der Produktion lesend mit den erwarteten Prüfsummen vergleichen. **Erledigt 01.01.2027, 20:37 UTC: `davor`.** Direkt vor dem Lauf noch einmal.
  3. Aus der Vorlage eine Migration mit der nächsten freien Nummer und Journaleintrag machen; volle CI. **Erledigt 01.01.2027: 0241**, P2-B10 als 0242 in PR #291.
  4. Merge. **Erledigt 01.01.2027:** #266 `618da160`, #291 `aa3bec59`.
  5. Migration einspielen und nachprüfen. **Erledigt 01.01.2027, 21:13 UTC**, beide Abfragen `danach` ([Beleg](lovable-datenbankmigrationen.md), Abschnitt 5).
  6. Veröffentlichen (**erledigt 01.01.2027**, `134b68f6`) und die Oberfläche prüfen (offen).
- [x] Produktentscheidung zu A, B und C: am 02.01.2027 getroffen (Abschnitt 4, [Beschlussregister](wirtschaft-beschlussregister.md)).
- [x] **A + B samt Hinweis umgesetzt** (02.01.2027, Auftrag Stephan), abgeschaltet in [#332](https://github.com/retrogames23/samenland/pull/332): Stiftung, Rang der vier Großbauten, Oberfläche, Texte in acht Sprachen, zwei Migrationsvorlagen. Erzwungener Verfall 0 % in zehn Musterdörfern ([Abschnitt 5](versuch-geldverfall.md)). **Berichtigt:** Die Null-Grenze galt hier als nachgewiesen; die unabhängige Prüfung fand Verstöße in jungen Dörfern.
- [x] **Fehler und fehlende Sicherungen aus der Prüfung behoben** (02.01.2027, Auftrag Stephan), abgeschaltet in #318, #319, #331, #332 und #293. Neu gemessen ohne Rückstand ([Hausplätze](hausplatz-kaeufe.md), Abschnitt 6.5). Im Modell geprüft, nicht für jeden Fall bewiesen.
- [ ] **Offene Produktentscheidung Stephan, getrennt von A + B:** Behält eine Familie ihren Stand, wenn ihr Haus durch einen Bau auf ein anderes Feld umzieht (Platztausch, #293)? Befund in der [Entscheidungsvorlage](versuch-geldverfall.md), Abschnitt 2.
- [ ] Beschlossene, nicht umgesetzte Punkte ohne Arbeitspaket einplanen, jeweils nach Freigabe: P2-B10 (Meister: am 30.12.2026 entschieden und umgesetzt, [Unterlage](meister.md); Stichtag 19.01.2027, 00:00 UTC; PR #291 gemergt und Migration 0242 eingespielt am 01.01.2027; veröffentlicht am selben Tag (`134b68f6`); **offen: Prüfung nach dem Stichtag und Abnahme**). P2-B11 bis B14 (Stiftung): PR #286, nicht aktiv.

### G6 – FT5 Systemablösung

- [x] Alte Vorratskammer inventarisiert und in kleinen Paketen entfernt (#239–#244); Käufe und gebuchte Vorgänge unverändert.
- [x] Echte Nahrung sichtbar gemacht (#263), veröffentlicht am 29.12.2026 (`e76ca6b3`).
- [ ] Balken Nahrung und Gesundheit auf echte Werte umstellen; vorher Entscheidung zu den Zunfträngen, deren Vorteile nur dort stehen ([Befund](zehn-designziele.md), Abschnitt 4). Danach Abnahme durch Stephan.

---

## 6. Kritische Abnahmebedingungen des Gesamtumbaus

Der Wirtschaftsumbau ist **nicht** fertig, wenn nur FT2 bis FT5 gemergt oder Migrationen eingespielt sind. Er gilt erst als abgeschlossen, wenn die Abnahmekriterien der Designgrundsätze im laufenden Spiel nachgewiesen sind:

1. Nahrung, Gesundheit und Wohlstand sind reale, miteinander verbundene Spielwerte.
2. Produktion, Bestand, Verbrauch, Lager und Handel bilden einen geschlossenen Kreislauf.
3. Jede Ausgabe bringt einen positiven, nachvollziehbaren Spieleffekt und schadet dem Wachstum durch ihre eigene Wirkung nicht; Opportunitätskosten sind zulässig.
4. Early- und Late-Game haben sinnvolle, abwägbare Investitionen.
5. Die Geldschwemme ist strukturell und nicht durch Verfall kaschiert gelöst.
6. Ebene, Hügelland und Küste können mit geeigneter Pflege und zwei passenden Handelswegen die Hansestadt erreichen.
7. Abwesenheit wird nicht bestraft; kein Dorf kollabiert oder stirbt durch die Spielmechanik.
8. Simulationen und echte Spieldaten belegen die Ergebnisse.

**Alle zehn Designziele einzeln, mit Bestehenskriterien und Restarbeit (27.12.2026):** [Zehn Designziele](zehn-designziele.md). Alle Käufe: [Kaufwirkungsmatrix](kaufwirkungsmatrix.md).

**Stand je Kriterium (27.12.2026):** [Abnahmematrix](wirtschaftsumbau-abnahmematrix.md). Kriterien 3 und 5 sind nicht erfüllt, 6 und 7 nur im Modell.

Ein technischer Teilabschluss darf dokumentiert werden, aber nicht als Gesamtabschluss des Wirtschaftsumbaus erscheinen.

---

## 7. Technische und organisatorische Arbeitsregeln

Diese Regeln sind für alle künftigen KI- und Entwicklungsaufträge verbindlich, soweit Stephan sie nicht ändert:

1. **Produktentscheidung:** Stephan entscheidet Spielregeln, Parameteränderungen, Ausnahmen, Aktivierungsdaten und Abnahmen. KI/Entwicklung legt Optionen und Folgen vor, entscheidet nicht selbst.
2. **Repo-Arbeit:** Codeänderungen über Claude Code/GitHub; Lovable wird nicht für GitHub-Codearbeit beauftragt.
3. **Produktion:** Lovable ausschließlich für freigegebene Produktionsdatenbank-Arbeiten und Veröffentlichungen. Migration, Veröffentlichung und Aktivierung sind getrennte Schritte mit jeweils eigener Freigabe.
4. **Migrationen:** Vor jedem Lauf den aktuellen main-Commit, das Journal und sämtliche ausstehenden Migrationen prüfen. Der nächste Lovable-Migrationslauf kann alle ausstehenden Migrationen ausführen. STOPP bei jeder nicht ausdrücklich freigegebenen ausstehenden Migration. Vorher-/Nachher-Prüfung ist Pflicht.
5. **Keine unfreigegebene Aktivierung:** Ein gesetzter Code-Stichtag, eine Migration oder ein grüner PR ist keine automatische Freigabe für Veröffentlichung oder Spielwirkung.
6. **PRs:** Kein Merge ohne ausdrückliche Freigabe von Stephan. Offene PRs bleiben Arbeitsstände und sind nicht Teil von main.
7. **Nachweise:** Jede Statusänderung enthält Datum, PR/Commit, betroffene Dateien, Tests, gegebenenfalls Migrationsjournal, veröffentlichte SHA, Schalterzustand und tatsächlichen Live-Nachweis.
8. **Simulationen:** Parameter, Datengrundlage, Anzahl der Läufe, Grundgesamtheit, Annahmen und Grenzen dokumentieren. Unterschiedliche Grundgesamtheiten nie zu einer Kennzahl vermischen.
9. **Datenexporte:** Produktionsdaten und identifizierbare Exporte außerhalb des Repositorys halten; nur aggregierte und pseudonymisierte Resultate einchecken.
10. **Pflege dieses Masterplans** (Pflicht auch laut `AGENTS.md`)**:** Nach jedem relevanten Beschluss, Merge, Migrationslauf, Publish, Stichtag, Simulationsbericht oder Abnahmeschritt aktualisieren. Nicht nur Statuswörter ändern: Beleg, Datum, offene Folgeaufgaben und Änderungsprotokoll (Abschnitt 9) aktualisieren. Die Pflege gehört in denselben PR wie die Änderung oder unmittelbar danach in einen eigenen Dokumentations-PR.

### Überholte Aussagen in anderen Dokumenten

Bei Widerspruch gilt für den Status dieser Masterplan mit seinen Belegen. Die Dateien selbst sind noch zu berichtigen:

| Datei | Überholte Aussage | Tatsächlicher Stand |
|---|---|---|
| [release-ft1-ap3.md](release-ft1-ap3.md) | „Nichts ist aktiviert“ | veröffentlicht, aktiv seit 21.12.2026 |
| [wirtschaftsumbau-abschluss.md](wirtschaftsumbau-abschluss.md) | Holz/Stein, Gemeindebauten, Gemeinwesen und Stiftungen öffentlich nicht aktiv | öffentlicher Start am 04.12.2026 (P6) |
| [ft2-5.md](ft2-5.md), [ft2-5-telefonmessung.md](ft2-5-telefonmessung.md) | Telefonmessung offen | 28 von 28 laut Stephan bestanden; berichtet, nicht anhand eines Protokolls nachvollzogen |

### Pflichtprüfung für jeden neuen Eintrag

- Was wurde von Stephan entschieden?
- Welche konkrete Code-/Datenbankänderung ist tatsächlich vorhanden?
- Auf welchem Commit/PR beruht sie?
- Ist sie gemergt?
- Ist die Migration eingespielt und nachgeprüft?
- Ist der Code veröffentlicht?
- Ist der Schalter aktiv bzw. der Stichtag erreicht?
- Ist die reale Wirkung gemessen?
- Ist das fachliche Kriterium ausdrücklich abgenommen?
- Welche Abhängigkeiten und nächsten Schritte bleiben offen?

Fehlt ein Beleg, lautet der Status **OFFEN / NICHT NACHGEWIESEN**. Eine Vermutung wird nicht als Tatsache eingetragen.

---

## 8. Primäre Arbeitsquellen

| Thema | Maßgebliche Quelle |
|---|---|
| Produktziele und Prioritäten | [WIRTSCHAFT_DESIGNGRUNDSAETZE.md](WIRTSCHAFT_DESIGNGRUNDSAETZE.md) |
| FT1/AP3 | Code in world.ts / households.ts / versorgung-ft1.ts, [l1-gruendungsschutz.md](l1-gruendungsschutz.md); [release-ft1-ap3.md](release-ft1-ap3.md) nur für den Aufbau |
| FT2-1 | [ft2-1.md](ft2-1.md) |
| FT2-2 | [markttag-g.md](markttag-g.md) (Regel), PR #194, Veröffentlichung in Abschnitt 2.1 |
| FT2-3 | [ft2-3.md](ft2-3.md) |
| FT2-4 | [ft2-4.md](ft2-4.md) |
| FT2-5 | [ft2-5.md](ft2-5.md), [ft2-5-rangabfragen.md](ft2-5-rangabfragen.md) |
| FT3-1 | [ft3-1-rechenkern.md](ft3-1-rechenkern.md) |
| FT3-2 | [ft3-2-kalibrierung.md](ft3-2-kalibrierung.md) |
| FT3-3 AP1/AP2 | [ft3-3-ap1-roster.md](ft3-3-ap1-roster.md), [ft3-3-ap2-versorgungstag.md](ft3-3-ap2-versorgungstag.md) |
| FT3-3 Buchung P1/P2/P3 | [ft3-3-p1-buchung.md](ft3-3-p1-buchung.md), [ft3-3-p2-buchungszeilen.md](ft3-3-p2-buchungszeilen.md), [ft3-3-p3-kassenabgleich.md](ft3-3-p3-kassenabgleich.md) |
| FT3-3 E9 / P4 | [ft3-3-e9-bestandspruefung.md](ft3-3-e9-bestandspruefung.md), [ft3-3-e9-neugruendungen.md](ft3-3-e9-neugruendungen.md), [ft3-3-e9-entscheidungsvorlage.md](ft3-3-e9-entscheidungsvorlage.md), [ft3-3-e9-bemessung.md](ft3-3-e9-bemessung.md); alle Fundstellen in Abschnitt 3.4 |
| FT4 E1 | [ft4-e1-vorgaben.md](ft4-e1-vorgaben.md), [ft4-e1-lab.md](ft4-e1-lab.md), [ft4-e1-abnahme.md](ft4-e1-abnahme.md) |
| FT5 | [ft5-3.md](ft5-3.md), PRs #239–#244 |
| Geldschwemme | [geldschwemme-d15.md](geldschwemme-d15.md) |
| Öffentlicher Start P6 | [p6-aktivierung.md](p6-aktivierung.md), `src/game/economy-since.ts` |
| Beschlüsse P2-B01 bis B17, E1 bis E9 | [wirtschaft-beschlussregister.md](wirtschaft-beschlussregister.md) |
| Stiftungen | [p4-stiftungen.md](p4-stiftungen.md) (Regeln; Status siehe P6), [stiftung-designziel-3.md](stiftung-designziel-3.md) (Prüfung) |
| Standortvergleich | [validierung/](validierung/README.md) |
| Gebäudewirkungen | [gebaeude-wirkungen.md](gebaeude-wirkungen.md), Stand 30.11.2026 |
| Produktionsmigrationen | [lovable-datenbankmigrationen.md](lovable-datenbankmigrationen.md) |
| Historischer Plan | [Archiv: Masterplan v7.2](archiv/Samenland_Masterplan_Wirtschaftsumbau_v7.2_2026-11-30.md) – nur Historie |

---

## 9. Änderungsprotokoll

| Datum | Änderung |
|---|---|
| 24.12.2026 | Vorlage von Stephan aus Designgrundsätzen, main `44ba49c`, FT2-/FT3-Commits, Produktions-/Migrationsdokumentation und P4-Stand PR #226. Statusmodell eingeführt; Code, Merge, Migration, Veröffentlichung, Aktivierung, Messung und Abnahme getrennt. |
| 24.12.2026 | Abgleich mit Repository, PRs und Dokumentation, Aufnahme als `docs/MASTERPLAN_WIRTSCHAFT.md`. Berichtigt: FT2-2 ist veröffentlicht und damit aktiv; FT1/AP3 vor dem Stichtag veröffentlicht; Gemeindebauten und Stiftungen gelten öffentlich seit 04.12.2026; Bemessungssimulation abgeschlossen; P4-Stand auf `82591e2`. Ergänzt: veröffentlichte Codestände (2.1), Ebenentabelle (2.2), P6, Standortvergleich, Handel, Quellenlücke der Beschlüsse, überholte Dokumente. Als offen gekennzeichnet: heutiger Live-Commit, Telefonprotokoll, Wirkungsnachweise, Konflikt der Stiftungen mit Designziel 3. |
| 24.12.2026 | Nacharbeit auf Anweisung von Stephan. **Rangfolge (0.1, 0.2):** Designgrundsätze stehen uneingeschränkt über Einzelbeschlüssen und Chat-Aussagen; Vorgehen bei Konflikten festgelegt. Vorher stand die aktuelle Chat-Entscheidung an erster Stelle. **Beschlüsse:** Register zu P2-B01 bis B17 und E1 bis E9 angelegt; Quellen: Projektnotizen, eingereichte Aufträge, ZIP-Übergaben, Lovable-Projektchat, Git-Historie. **Stiftungen:** Befund „5,5 % und zehn Tage“ nachgerechnet, zerlegt und auf heutige Regeln übertragen; Untersuchungsauftrag formuliert; Quelle: 48 Simulationsläufe. **FT2-5:** Telefonmessung als berichtet, nicht nachvollzogen geführt. **FT2-2:** Umstände der Aktivierung ergänzt. |
| 24.12.2026 | Klarstellung von Stephan zu Designziel 3 übernommen, auch im Grundlagendokument selbst: Maßgeblich ist die Eigenwirkung einer Ausgabe, Opportunitätskosten sind erlaubt. Stiftungen deshalb nicht mehr als offener Konflikt geführt, sondern getrennt nach Eigenwirkung, Opportunitätskosten und Stärke des Nutzens; Letztere bleibt offen. Statustabelle zu Stiftungen ergänzt, Untersuchungsauftrag auf die Trennung umgestellt. Messwerte unverändert. Quelle: Auftrag von Stephan vom 24.12.2026. |
| 24.12.2026 | Präzisierung auf Anweisung von Stephan: Designziel 3 und Abnahmekriterium 3 nennen die eigene Wirkung jetzt im Stichpunkt selbst. Der bisherige Placebovergleich der Stiftungen ist als annähernd gekennzeichnet; 646 Mark sind eine Placebo-Differenz, kein streng isolierter Wert der Eigenwirkung. Messwerte und Bewertung unverändert. |
| 24.12.2026 | Zwei Entscheidungen von Stephan eingetragen (Auftrag vom 24.12.2026, 21:01 Uhr). **P2-B15:** befristete Stiftungspause aufgehoben; aktive Stiftungen laufen weiter, P2-B11 bis B14 unverändert beschlossen und nicht implementiert. **FT2-2:** Aktivierung von Variante G nachträglich bestätigt; Spielwirkung weiter offen, keine Abnahme. Statuskopf von `markttag-g.md` berichtigt und aus der Liste überholter Aussagen genommen. |
| 24.12.2026 | **E9-Nachweis für Bestandsdörfer berichtigt** (Auftrag von Stephan vom 24.12.2026, 21:41 Uhr): Die Aussage „vorläufig rechnerisch erfüllt“ ist zurückgenommen, weil das Prüfwerkzeug den Beginn des ersten Versorgungstags und das Schaltjahr 2028 falsch behandelt hat. Neuer Nachweis steht aus, E9 bleibt formal nicht abgenommen. Die 36 von 168 Fällen bei Neugründungen sind auf Gründungstag und Jahr eingegrenzt. |
| 25.12.2026 | **PR #226 gemergt** (Freigabe von Stephan nur für den Merge, `113f265f1d33e75e2de9f6922308d675ec72a577`): P4-Prüfwerkzeug, Prüfunterlagen und Bemessungsuntersuchung als in `main` enthalten eingetragen, Verweise vom PR-Zweig auf `main` umgestellt, Grenzen der Exportprüfung ergänzt. Zwei erledigte Einträge aus der Liste überholter Aussagen genommen (0219 in P3-Dokument und `AGENTS.md`, Migrationsprotokoll). **E9 bleibt nicht abgenommen**; Datenqualität, neuer Export, Neugründungsfälle und formale Entscheidung sind unverändert offen. |
| 26.12.2026 | **Status nachgezogen**, keine neue Fassung (Auftrag von Stephan, 26.12.2026, 13:07 Uhr). Veröffentlichter Stand `2b1de2c`; FT4 E1 (#230–#248), FT5 (#239–#244) und Beschlüsse vom 25./26.12. eingetragen; überholte Aussagen zu FT3-3, FT4 und FT5 ersetzt; E9-Lauf und Geldkreislauf-Messung vom 26.12. ergänzt; Backlog G1 bis G3, G5, G6 bereinigt. Keine Abnahme. |
| 26.12.2026 | PRs #249, #250, #251 gemergt (Freigabe Stephan, `ac3c72a1`); keine Abnahme. Ergebnisse zu Winter-Neugründungen und zur Eigenwirkung der Stiftung ergänzt. |
| 26.12.2026 | PR #252 gemergt (`0c13840b`). Schonfrist, Stiftungsbonus und Zieltermin als Beschlüsse eingetragen; Schonfrist umgesetzt und E9 für Neugründungen neu gerechnet. Keine Abnahme. |
| 26.12.2026 | Verlängerung der Schonfrist im Herbst eingetragen (Auftrag Stephan, 18:46 Uhr), Zieltermin 08.02.2027 gestrichen, Stand der E9-Kriterien ergänzt. Keine Abnahme. |
| 27.12.2026 | PR #253 gemergt (`f78d683d`). Zweiter Bestandsexport ausgewertet, drei E9-Beschlüsse und Vorschlag für den Stichtag eingetragen. Keine Abnahme, keine Freigabe. |
| 27.12.2026 | #256 gemergt, `017856ed` veröffentlicht, 0225/0226 eingespielt (Freigaben Stephan). Öffentliche Kopplung vorbereitet, nicht freigegeben. Keine Abnahme. |
| 27.12.2026 | #255, #257–#259, #261, #262 gemergt, `f6a7f72c` veröffentlicht. Gesamtsimulation, Geldkreislauf mit echten Daten und Wirkung einzelner Käufe eingetragen ([Abnahmematrix](wirtschaftsumbau-abnahmematrix.md)). Keine Abnahme, keine Aktivierung. |
| 27.12.2026 | #263, #264, #265 gemergt (`d44fb969`, Freigabe Stephan), nicht veröffentlicht. Entscheidung: Spital und Waage +2 Wohlstand je Stufe (PR #267, Schalter aus). P2-B07 vorbereitet (PR #266). Zehn Designziele und Kaufwirkungsmatrix angelegt. Keine Abnahme. |
| 27.12.2026 | Abschnitt 3.7 auf die Gesamtsimulation mit Nahrungskopplung umgestellt (Hinweis Stephan); Läufe vom 09.12.2026 als überholt gekennzeichnet. Keine Abnahme. |
| 28.12.2026 | #268 gemergt (`1618568d`, Freigabe Stephan), CI vollständig grün, nicht veröffentlicht. PR #266 (P2-B07) und PR #267 (Spital und Waage) bleiben auf Anweisung offen; Schritte für P2-B07 eingetragen. Keine Migration, kein Stichtag, keine Aktivierung. |
| 29.12.2026 | Klarstellungen von Stephan zu den Designzielen 1, 7, 9 und 10 übernommen, auch im Grundlagendokument und in den [Zehn Designzielen](zehn-designziele.md). Status, Messwerte, Prioritäten und Abnahmen unverändert. |
| 29.12.2026 | **„Ritter vorziehen“** (Beschluss Stephan): 0227 und 0228 aus dem Journal genommen ([Ablauf](versorgung-zurueckgestellt.md)). Nichts gemergt, keine Migration, keine Veröffentlichung. |
| 29.12.2026 | **Status nachgezogen**, keine neue Fassung: Korrektur der Schonfrist, formale E9-Abnahme und gemeinsamer Migrationslauf (Beschlüsse Stephan). Nichts veröffentlicht, keine Migration. |
| 29.12.2026 | Beschluss von Stephan zum Rittersitz eingetragen (Abschnitt 4): gewachsene Häuser und Straßen über die Lageschicht, harte Sperre für Kauf- und Platzierungsbauten. Keine Wirkung auf die Wirtschaft, kein Merge, keine Migration, keine Veröffentlichung. |
| 29.12.2026 | Beschluss zum gemeinsamen Lauf von 0230, 0231 und 0232 eingetragen (Abschnitt 4). Nicht gemergt, nicht migriert, nicht veröffentlicht. |
| 30.12.2026 | Beschluss von Stephan zur Karte der Mark eingetragen (Abschnitt 4): gebaute Fassung mit drei Abweichungen verbindlich. Reiner Kartenbeschluss, keine Freigabe von Merge, Migration oder Veröffentlichung; nichts davon erfolgt. |
| 30.12.2026 | Ritterstapel gemergt (#281, #271, #272, #278, #279), 0230 bis 0232 mit Begleitmigration 0233 eingespielt und nachgeprüft (Freigaben Stephan). Veröffentlichung angehalten, braucht eine neue Freigabe. Keine Wirkung auf die Wirtschaft, 0227 und 0228 nicht eingespielt. |
| 30.12.2026 | Status in Abschnitt 2, 3.5 und 5 an `e76ca6b3` (veröffentlicht 29.12.2026), E9-Abnahme und zurückgestellte Migrationen angeglichen, ebenso die Seiten zu Mark, Rittern, Rittersitz und öffentlicher Versorgung. Keine Abnahme, keine Regel, kein Parameter geändert. |
| 30.12.2026 | FT4 E1 (2.2, 3.5) und E9 (3.4, G0, G1) nach Karten getrennt: `lab` 05.01.2027 eingespielt; öffentlich kein Stichtag, 09.01.2027 nur geplant; ausstehende Freigaben aufgeführt. `94c1d73b` als Stand von `main` eingetragen. Verwandte Seiten und `AGENTS.md` angeglichen. Keine neue Voraussetzung, keine Freigabe, keine Abnahme. |
| 30.12.2026 | Veröffentlichung von `35a4477e` eingetragen (Freigabe Stephan), mit Rittergeschichte und Rittersitz. Keine Migration, keine Aktivierung, keine Abnahme; Regeln der Wirtschaft unverändert. |
| 31.12.2026 | Platztausch gegen Haushaltsverluste durch Bauten (Designziel 3) als eigener PR #293 zur unabhängigen Prüfung bereitgestellt; keine freigegebene Produktregel, beschlossen ist nur die Grenze null ([Bericht](hausplatz-kaeufe.md)). Abgeschaltet, kein Stichtag. Nicht gemergt, nicht veröffentlicht, nicht aktiv, nicht abgenommen. Nach der ersten Prüfung nachgebessert: Im Modell fehlt nach keinem der gemessenen Käufe mehr ein Haushalt. Entscheidung Stephan, 31.12.2026: Ein Zwillingsbau verdrängt nie ein stehendes Haus, er bekommt einen anderen Platz oder wird nicht gebaut; in #293 umgesetzt, hinter demselben Schalter. Weitere Entscheidung Stephan, 31.12.2026: „Sperre zuerst“ – vor der ersten Zahlung steht der Platz verbindlich fest, ohne Platz keine Zahlung, keine Frist und keine Rückzahlung; der Wachstumsbonus beginnt erst mit dem stehenden Bau ([Beschreibung](zwillingsbau-absicherung.md)). In #293 umgesetzt, abgeschaltet; die Migration ist nur eine Vorlage außerhalb des Journals, nicht eingereiht und nicht gelaufen. Offen: unabhängige Prüfung, Richtung der Steuerabweichung, echte Dörfer. Nach der Prüfung von `76c0301a` nachgebessert: alle Gründungswege, Lesen in Seiten, Versorgungstage mit Zwillingsbau; danach hat Stephan die Null-Grenze als Tagesgrenze bestätigt, auch für den Wachstumsbonus. Gekoppelte Dörfer halten sie noch nicht ein; eine Ausnahme von E1 hat er ausgeschlossen, Varianten für eine andere Wirkung liegen zur Entscheidung vor. Erntefest und Stiftung haben im Modell denselben Rückstand, vor der öffentlichen Kopplung zu entscheiden ([Bericht](zwillingsbau-absicherung.md), Abschnitt 6). |
| 30.12.2026 | Vier Entscheidungen von Stephan eingetragen (Abschnitt 4): Geldpaket, vier leere Käufe, 09.01.2027 für die öffentliche Nahrung, drei spätere Pakete. PR #286 vereint #254 und #267. Keine Abnahme, keine Freigabe von Merge, Migration, Veröffentlichung oder Aktivierung. Gesamtsimulation mit dem Geldpaket: 30 Läufe, kein Nahrungsmangel, Verfall bei regelmäßigem Spiel höchstens 0,3 % statt 3 bis 10 % ([Werte](geldpaket.md)). |
| 30.12.2026 | P2-B10 als Beschluss von Stephan eingetragen: Meister +1 Wohlstand in allen Satzungen, auch rückwirkend ab einem Stichtag, als einziger bis 101; 2.400 Mark; Material unverändert ([Unterlage](meister.md)). Umgesetzt in PR #291, Migration nur als Vorlage. Danach Stichtag 19.01.2027, 00:00 UTC, bestätigt und eingetragen. Kein Merge, keine Migration, keine Veröffentlichung, keine Aktivierung, keine Abnahme. |
| 30.12.2026 | Neue Fassung von Designziel 7 zu den Steuern (Stephan) im Grundlagendokument, hier und in den [Zehn Designzielen](zehn-designziele.md) eingetragen. Ziele 2, 3, 6 und 7 haben oberste Priorität. Messwerte und Abnahmen unverändert. |
| 30.12.2026 | Geldpaket (PR #286) um die dreifache Truhe ergänzt (Migration 0235) und 30 Läufe wiederholt: Bei Gelegenheit, regelmäßigem Spiel und Vielspielern verfällt ab dem Zeitpunkt nichts mehr, kein Mangeltag, kein Rangverlust ([Werte](geldpaket.md)). Nur simuliert. Keine Abnahme, keine Freigabe von Termin, Merge, Migration oder Veröffentlichung. |
| 30.12.2026 | Faktor 3 der Gemeindetruhe als Beschluss von Stephan eingetragen (Abschnitt 4 und [Beschlussregister](wirtschaft-beschlussregister.md)), Merge von PR #286 freigegeben. Damit stehen 0234 und 0235 aus. Zeitpunkt, Migration, Veröffentlichung und Aktivierung nicht freigegeben. Keine Abnahme. |
| 30.12.2026 | PR #286 gemergt (`d8f99598`). Stephan gibt den Zeitpunkt 09.01.2027 für das Geldpaket und den Migrationslauf frei. 0234 und 0235 mit Begleitmigration 0236 eingespielt und nachgeprüft (`36608538`). Derselbe Stand ist mit Freigabe von Stephan veröffentlicht (Angabe Lovable). Noch nicht aktiv, keine Abnahme. |
| 31.12.2026 | Dorffragen: Beschluss über feste Preise eingetragen (Abschnitt 4) und offene Aufgabe in G5. Code und Migration 0237 liegen im PR, Start 03.01.2027, 00:00 UTC, auf allen Karten. Keine Freigabe von Merge, Migration, Veröffentlichung oder Aktivierung. |
| 31.12.2026 | Dorffragen: PR #302 gemergt (`df27cf09`), 0237 mit Begleitmigration 0238 eingespielt und nachgeprüft (`fcb7998e`), beides mit Freigabe von Stephan; danach von Stephan veröffentlicht. Abschnitte 2.1, 2.2, 4 und G5 nachgezogen, ebenso die Veröffentlichungen `89b1f1d3` und `202f9c6f`. Noch nicht aktiv, keine Abnahme. |
| 31.12.2026 | Veröffentlichungen `80465f54` (#304, #305) und `afe565d1` (#306) in 2.1 nachgetragen, beide durch Stephan. Keine Wirtschaftsregel, keine Migration, keine Abnahme. |
| 31.12.2026 | Beschluss von Stephan: Jeder neue, fertige Zwillingsbau bringt beiden Dörfern +1 Wohlstand statt Wachstum, auch über 100 hinaus und zusätzlich zum Meister; P2-B10 und Designziel 2 ergänzt ([Regel](zwilling-wohlstand-pruefung.md)). In PR #293 umgesetzt, abgeschaltet, kein Stichtag, nicht gemergt, nicht migriert, nicht veröffentlicht. Offen: bezahlte Wachstumsboni gegen die Tagesgrenze null ([Befund](wachstumsboni-tagesgrenze.md)). |
| 31.12.2026 | Beschluss von Stephan: Öffentliche Nahrungskopplung verschoben. Messung ergänzt: Auch gewöhnliche Käufe verletzen mit Kopplung die Tagesgrenze, wenn sie ein Wohnhaus verdrängen; der Platztausch behebt es nicht. Ersatzwirkungen, Zielarchitektur und Weg vorgeschlagen ([Bericht](wachstumsboni-alternativen.md)). PR #290 als überholt gekennzeichnet. Keine Regel geändert, keine Freigabe. |
| 31.12.2026 | Veröffentlichung `44903429` (#307 bis #315) in 2.1 nachgetragen, durch Stephan. Keine Wirtschaftsregel, keine Migration, keine Abnahme. |
| 01.01.2027 | Veröffentlichungen `e91f483f`, `fdf4fb97`, `187dab57`, `bffc7814`, `c4246432` und `bd65d908` (#316, #317, #320 bis #330) in 2.1 nachgetragen, alle durch Stephan. Migration 0239 (Gedächtnis des Ausgangs) mit Begleitmigration 0240 eingespielt, Freigabe Stephan; keine Wirtschaftsregel. Keine Abnahme. |
| 01.01.2027 | Veröffentlichungen `4a5aadbb` (#333, #334) und `10ce5870` (#335 bis #337) in 2.1 nachgetragen, beide durch Stephan. Keine Wirtschaftsregel, keine Migration, keine Abnahme. |
| 01.01.2027 | [Regelfassung 3, Grunddorf](ft4-e1-grunddorf.md), gebaut und abgeschaltet (Teil B). Die öffentliche Nahrungskopplung bleibt verschoben, ohne neues Datum. **Reserve 25 % als Entwicklungsstand bestätigt (Stephan), 30 % nicht übernommen; vor einer Aktivierung müssen die tatsächlich größten Produktionsdörfer mit Markthalle und Handelssatzung nachgerechnet sein.** Gemessen mit allen neuen Wirkungen: 72 verschiedene Vergleiche über 150 Tage, 11 davon auf 300 verlängert, ohne einen Tag Rückstand, im größten Dorf mit Markthalle aber nur 6 Haushalte Abstand (unabhängig nachgerechnet); 179 Gründungen mit Schonfrist ohne Mangeltag; Lasttest mit 277 Dörfern: ein Lauf alle 5 Minuten reicht, alle 15 Minuten nicht. Offen: Käufe von Markthalle und Börse kurz vor dem gemeinsamen Zeitpunkt können im ersten Winter noch Haushalte kosten (Entscheidung Stephan). Keine Freigabe von Merge, Migration, Veröffentlichung oder Aktivierung, keine Abnahme. |
| 01.01.2027 | [Ersatzwirkungen](ersatzwirkungen.md) gebaut und abgeschaltet (Teil A), [Vorlage zur Stiftung](stiftung-mit-kopplung.md) (Teil C) und [Reihenfolge der offenen PRs](reihenfolge-offene-prs.md) (Teil D). Werte, Stiftung und Reihenfolge offen. Keine Regel geändert, keine Freigabe von Merge, Migration, Veröffentlichung oder Aktivierung, keine Abnahme. |
| 01.01.2027 | **Beschluss Stephan:** Reihenfolge #266, dann #291, beide vor der öffentlichen Nahrungskopplung (ersetzt die Reihenfolge vom 30.12.2026); nur Vorbereitung, kein Merge, keine Migration. Dazu [Entscheidungsvorlage Handelsbauten und Stiftung](handelsbauten-stiftung-alternativen.md): Messung und Varianten, alles offen. Keine Regel geändert, keine Abnahme. |
| 01.01.2027 | Neun Entscheidungen von Stephan zur Nahrungskopplung eingetragen (Abschnitt 4), in fünf abgeschalteten Draft-PRs umgesetzt. Berichtigt: Die frühere Aussage, Käufe ohne Wachstum hielten die Tagesgrenze, galt nur für 45 bis 60 Tage ([Grunddorf](ft4-e1-grunddorf.md)). Keine Freigabe von Merge, Migration, Veröffentlichung oder Aktivierung, keine Abnahme. |
| 01.01.2027 | P2-B07 als Migration 0241 (PR #266) und P2-B10 als Migration 0242 (PR #291) eingereiht, Freigabe Stephan. Gemeinsamer Lauf auf PostgreSQL 16 und 17 automatisiert geprüft. Produktion um 20:37 UTC rein lesend geprüft: beide Abfragen `davor`, Prüfsummen wie erwartet ([Beleg](p2-b07-rangpruefung.md)). Kein Merge, kein Migrationslauf, keine Veröffentlichung, keine Aktivierung, keine Abnahme. |
| 01.01.2027 | #266 (`618da160`) und #291 (`aa3bec59`) gemergt, CI auf `main` grün. Migrationen 0241 und 0242 mit Begleitmigration 0243 um 21:13 UTC eingespielt, beides Freigabe Stephan. Davor und danach lesend geprüft, keine unerwartete Änderung ([Beleg](lovable-datenbankmigrationen.md), Abschnitt 5). P2-B07 gilt in der Datenbank seit dem Lauf, P2-B10 ab 19.01.2027, 00:00 UTC. Danach mit eigener Freigabe veröffentlicht (`134b68f6`). Keine Abnahme. |
| 02.01.2027 | Entscheidungsvorlage zur Geldschwemme bis zur Hansestadt ([Unterlage](versuch-geldverfall.md)), Auftrag Stephan. Versuch A + B im Modell: 0 % erzwungener Verfall in zehn Musterdörfern, kein Haushalt Rückstand in 472 Vergleichen. Messung im abgeschalteten Versuchs-PR #342. **Nicht entschieden, keine Regel**; im Stapel gelten weiter höchstens fünf Stiftungen je Dorf und Großbauten ab Handelsstadt. Kein Merge, keine Migration, keine Veröffentlichung, keine Aktivierung, keine Abnahme. |
| 02.01.2027 | **Beschluss Stephan: A + B als verbindliche Produktregel für den abgeschalteten Wirtschaftsumbau**, dazu der Hinweis an der Stiftung; C verworfen. Eingetragen in 2.2, Abschnitt 4, Abschnitt 5 (G5) und im [Beschlussregister](wirtschaft-beschlussregister.md). Familienstand beim Umzug bleibt getrennt offen. Designgrundsätze unverändert. Nicht implementiert, kein Merge, keine Migration, keine Veröffentlichung, keine Aktivierung, keine Abnahme. Berichtigt: Kopf und Produktionsdatenbank (2.1) auf `134b68f6` und 0243. |
| 02.01.2027 | **A + B samt Hinweis implementiert, abgeschaltet** (Auftrag Stephan vom selben Tag), in [#332](https://github.com/retrogames23/samenland/pull/332). Keine Regel darüber hinaus; Preis, Material und Abgabe der Stiftung unverändert, C bleibt verworfen, der Familienstand beim Umzug unberührt. Im ganzen Stapel (#293) nachgemessen: kein Rückstand in 186 Vergleichen (Aussage berichtigt, siehe nächste Zeile), 0 % erzwungener Verfall. Kein Merge, keine Migration, keine Veröffentlichung, keine Aktivierung, keine Abnahme. |
| 02.01.2027 | **Unabhängige Prüfung des Stapels und Nachbesserung** (Auftrag Stephan). Die Aussage „Null-Grenze nachgewiesen“ war falsch: In jungen Dörfern kosteten 105 von 5.228 ersten Käufen für Stunden einen Haushalt. Behoben in #293, dazu die Sicherungen in #318 (Datumsabgleich aller Schalter, Tor für alte Seiten), #319 und #332 (Prüfskripte erkennen falsche Inhalte, Rücknahme, Umstellung ohne Stillstand). Neu gemessen: kein Rückstand ([Hausplätze](hausplatz-kaeufe.md), Abschnitt 6.5). Keine Produktregel geändert, Familienstand beim Umzug weiter offen. Alles abgeschaltet: kein Merge, keine Migration, keine Veröffentlichung, keine Aktivierung, keine Abnahme. |
