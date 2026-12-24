# Masterplan Wirtschaftsumbau

**Stand:** 25.12.2026  
**Geprüfter Hauptstand:** `main` · `113f265f1d33e75e2de9f6922308d675ec72a577` (seit `44ba49c` nur Dokumentation, Messdaten, Tests und Offline-Prüfwerkzeuge; kein vom Spiel benutzter Code, keine Migration)  
**P4-Prüfwerkzeug und Bemessungsuntersuchung:** in `main` seit 25.12.2026 mit PR [#226](https://github.com/retrogames23/samenland/pull/226), Merge-Commit `113f265f1d33e75e2de9f6922308d675ec72a577`. **E9 ist nicht abgenommen.**  
**Dokumentstatus:** zentrale, fortlaufend gepflegte Steuerungsgrundlage des Wirtschaftsumbaus; kein zusätzlicher Produktbeschluss.  
**Art der Prüfung:** Repository, PRs, CI und Projektdokumentation. Für diese Fassung lief keine Produktionsabfrage; Produktionsstände stammen aus den verlinkten Berichten.

> Dieses Dokument beantwortet drei Fragen: Was ist verbindlich entschieden? Was ist nachweislich umgesetzt? Was ist noch offen? Es ist der fortlaufend zu pflegende Projekt-Masterplan für den Wirtschaftsumbau (Grundlagen, FT1 bis FT5) und ersetzt keine technische Einzelspezifikation.

---

## 0. Verbindlichkeit und Quellenrang

### 0.1 Oberste Produktgrundlage

Oberste Grundlage sind die [Verbindlichen Designgrundsätze des Wirtschaftssystems](WIRTSCHAFT_DESIGNGRUNDSAETZE.md), Stand 23.12.2026 mit Klarstellung zu Ziel 3 vom 24.12.2026. Dort stehen die zehn Designziele, ihre Priorität und die übergreifenden Abnahmekriterien.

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

- Kein Dorf stirbt oder kollabiert durch Abwesenheit oder fehlende tägliche Aktivität.
- Kein täglicher Login-Zwang, keine Bestrafung von Gelegenheitsspielern, keine erzwungenen Ausgaben.
- Nahrung, Gesundheit und Wohlstand sind reale, wirksame Spielwerte.
- Jede Ausgabe hat einen echten positiven spielmechanischen Nutzen; insbesondere darf ihre **eigene Wirkung** das Wachstum nicht verschlechtern. **Opportunitätskosten sind erlaubt:** Fehlt das Geld dadurch bei einer anderen Investition und wächst das Dorf deshalb langsamer, ist das eine strategische Abwägung und kein Verstoß (Klarstellung vom 24.12.2026).
- Produktion, Bestand, Arbeit, Verbrauch, Nahrung, Lager, Handel und Geld bilden eine echte, geschlossene Wirtschaft. Je Ressource gibt es einen verbindlichen Bestand.
- Die drei Standorttypen Ebene, Hügelland und Küste haben unterschiedliche, aber langfristig gleichwertige Entwicklungsmöglichkeiten. Eine Hansestadt setzt zwei geeignete Handelswege voraus.
- Unterschiedliche Spielaktivität darf unterschiedliche Entwicklungsgeschwindigkeit erzeugen; Abwesenheit darf keinen Verfall auslösen.

### 1.2 Arbeitsprioritäten

| Priorität | Ziel | Status |
|---|---|---|
| **Prio 0** | Designziele in jeder Teilentscheidung einhalten | dauerhaftes Prüftor |
| **Prio 1** | Early-Game-Geldschwemme strukturell beheben | offen; bisher nicht systemweit gelöst, siehe 3.1 |
| **Prio 2** | sinnvolle frühe Entscheidungen und Investitionen schaffen | teilweise umgesetzt, Gesamtnachweis offen |
| **Prio 3** | Late-Game-Geldschwemme strukturell beheben | offen |
| **Prio 4** | Standortgerechtigkeit bis zur Hansestadt nachweisen | Simulation vom 09.12.2026 günstig, aber vor FT1/AP3 und ohne Nahrungskopplung; Entscheidungen und Live-Nachweis offen, siehe 3.7 |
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

**Letzter im Repository belegter Stand ist `53a1857`.** Nicht darin enthalten sind unter anderem PR #221/#222 (schnellere Chronik), #223, P2 (#224) und P3 (#225). Nach Angabe von Stephan im Chat war `a5de1ee` (23.12.2026) online; auch dieser Stand enthält sie nicht, Zeitpunkt und Beleg
fehlen im Repository. Welcher Stand heute veröffentlicht ist, bleibt hier **offen**; Lovables Projektauskunft vom 24.12.2026 nennt nur den neuesten Commit im Projekt (`44ba49c`), nicht den veröffentlichten.

### 2.2 Pakete

Stand der Ebenen je Paket. „–“ heißt: nicht nötig. Einzelheiten und Belege in Abschnitt 3.

| Paket | Entschieden | Gemergt | Migriert | Veröffentlicht | Aktiv | Wirkung im Spiel nachgewiesen | Abgenommen |
|---|---|---|---|---|---|---|---|
| D15 Monumentpreise | ja | #85, #86 | 0172–0174, 0176–0178 | 30.11.2026 | 01.12.2026 | offen, nur Simulation | nicht dokumentiert |
| P6 Öffentlicher Start: Holz/Stein, Kontor, Ankauf, Gemeindebauten, Gemeinwesen, Stiftungen | ja | ja | 0182, Nachkontrolle nicht dokumentiert | Zeitpunkt nicht dokumentiert; Code in jedem Stand aus 2.1 enthalten | 04.12.2026 | offen | nicht dokumentiert |
| FT1 / AP3, L1 | ja | #188–#190, #192 | 0205/0206 (nur L1) | `c70970c` | 21.12.2026 | offen | offen |
| FT2-1 Ehrenämter, Herberge | ja | #193, #195 | 0207–0210 | `c70970c` | 21.12.2026 | teils: seit dem Stichtag bis 22.12. kein Verkauf Herberge 2/3; kostenloser Titel offen | offen |
| FT2-2 Markttag G | ja | #194 | – | `c70970c` | spätestens seit 20.12.2026; von Stephan am 24.12.2026 bestätigt | offen | offen |
| FT2-3 Ortstag | ja | #210 | 0217/0218 | `d46b40d` | **noch nicht**, ab 04.01.2027 | erst danach prüfbar | offen |
| FT2-4 Speicher 3 | ja | #196, #197 | 0211–0214 | `6b6cf73` | 22.12.2026 | offen, kein Kauf bis 22.12. | offen |
| FT2-5 Gesellen-Walz | ja, ohne Stichtag | #211, #214 | – | `53a1857` | **nein**, `FT2_5_SINCE = null` | – | offen |
| FT3-1 Rechenkern | ja (C1–C11) | #198 | – | `184b091`, ohne Aufruf | **nein** | – | offen |
| FT3-2 Kalibrierung | ja | #199 | – | `184b091`, ohne Aufruf | **nein** | nur Simulation | offen |
| FT3-3 AP1/AP2 | ja | #202, #203, #223 | – | AP1/AP2 `184b091`; #223 nicht belegt | Versorgung **nein** | – | offen |
| FT3-3 P1 Buchungsgrundlage | ja | #205 (mit #206) | 0215/0216 | – | **nein**, Schalter NULL | – | offen |
| FT3-3 P2 Buchungszeilen | ja | #224 | – | nicht belegt | **nein** | – | offen |
| FT3-3 P3 Kassenabgleich | ja | #225 | 0219/0220 | nicht belegt | **nein**, Schalter NULL | – | offen |
| FT3-3 P4 / E9-Prüfung | Kriterien ja | #226 (Werkzeug, Prüfunterlagen, Bemessung) | – | –, läuft nur offline | – | – | **nein**, E9 nicht abgenommen |
| FT4 E1 Zuzug und Versorgung | Vorgaben ja, Mechanik offen | nein | nein | nein | nein | – | – |
| FT5 Ablösung alter Logik | Ziel ja, Umfang offen | nur FT5b-0 (#196) | – | FT5b-0 `6b6cf73` | FT5b-0 | – | – |

**Wichtig:** FT3-3 hat Buchungsinfrastruktur und einen vorbereiteten Versorgungspfad. Nahrung beeinflusst dadurch weder Gesundheit noch Wohlstand oder Wachstum. Die Versorgung ist nicht aktiviert.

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
| Implementiert, gemergt | ja (PR #73) | nein | nein |
| Migriert | 0165; öffentlicher Start 0182 | nein | nein |
| Veröffentlicht | in jedem Stand aus 2.1 enthalten | nein | nein |
| Aktiv | seit 04.12.2026 auf allen öffentlichen Karten | nein | nein |
| Wirkung | nur simuliert | nicht gerechnet | – |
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
- Beschleunigung der Chronik (PR #221, #222): gemergt am 23.12.2026, Veröffentlichung nicht belegt.

**Offen:** FT2-3 nach dem 04.01. nachprüfen; Stichtag und die Veröffentlichung, die ihn enthält, ausdrücklich freigeben; Messprotokoll der Telefonmessung nachreichen. PR #220 bleibt nach Stephans Vorgabe offen.  
Belege: [FT2-5](ft2-5.md), [Rangabfragen](ft2-5-rangabfragen.md), offener Mess-/Dokumentations-PR [#220](https://github.com/retrogames23/samenland/pull/220).

### 3.4 FT3 – Nahrungswirtschaft

#### FT3-1 und FT3-2: Rechenkern und Kalibrierung

**Status: BESCHLOSSEN · GEMERGT · IM VERÖFFENTLICHTEN CODE OHNE AUFRUF · KEINE SPIELWIRKUNG.**

- `dorftag` ist eine reine Tagesfunktion mit Erhaltungsprüfung.
- Der Parametersatz wurde am 21.12. beschlossen und in `parameter.ts` als Spielparametersatz hinterlegt.
- Stationäre Simulationen zeigen Versorgung für 84 Dorfzustände im Normaljahr und bei 20 % Minderernte; stärkere Missjahre zeigen Grenzen. Für wachsende Dörfer und die Kopplung mit Zuzug ist das kein Nachweis.
- Einzelne Fisch-/Wild- und saisonale Annahmen bleiben vorläufig bzw. nicht empirisch belegt.

Belege: [FT3-1](ft3-1-rechenkern.md), [FT3-2](ft3-2-kalibrierung.md).

#### FT3-3 AP1/AP2: Roster und Versorgungstag

**Status: GEMERGT · KEINE EIGENE SPIELWIRKUNG.** AP1/AP2 sind veröffentlicht, der Nachweis PR #223 nicht belegt.

- tatsächliche besetzte Berufe statt angebotener Gebäudestellen,
- Dorftag ab Gründungszeit mit 24-Stunden-Fenstern,
- Tageskette, E9-Anfangsbestand, Gäste-/Waisenregeln,
- stabile Dorfreihenfolge und deterministische Eingaben.

Belege: [AP1](ft3-3-ap1-roster.md), [AP2](ft3-3-ap2-versorgungstag.md), PR #223.

#### FT3-3 P1/P2/P3: Buchung und Kassenabgleich

**Status: GEMERGT · MIGRIERT (0215/0216, 0219/0220) · P2/P3-CODE: VERÖFFENTLICHUNG NICHT BELEGT · NICHT AKTIVIERT.**

- P1: Versorgungstage, Buchungsfunktion, Prüffunktion und Switch; 0215/0216 migriert und nachgeprüft.
- P2: Switch lesen, Zeilen vorbereiten und prüfen; PR #224 gemergt.
- P3: VersorgungAbgleich im Kassenabgleich; nur nach erfolgreichem Settling und ohne Pending; maximal sieben Tage je Buchung; Fehler bleiben vom Kontostand, Steuern, Käufen und Settling getrennt.
- 0219 stellt den letzten gebuchten Versorgungsstand bereit; Migration 0219 und Begleitmigration 0220 wurden am 24.12.2026 gegen 09:35 UTC eingespielt (Commit `44ba49c`, Journal-IDs 221 und 222, 221 Einträge). Nachprüfung bestanden: Zustand `danach`, Integrität 26 Prüfungen ohne Fehler. Laufeintrag: [Migrationsprotokoll](lovable-datenbankmigrationen.md), Abschnitt 5.
- Der Versorgungsschalter ist auf allen Karten NULL, es sind keine Versorgungstage gebucht (Nachprüfung vom 24.12.2026).

**Daraus folgt:** Es gibt gegenwärtig keine spielmechanische Nahrungswirkung aus dieser Buchung. Kein Hunger-, Gesundheits- oder Wachstumseffekt ist aktiv. P3-Codeveröffentlichung und ein etwaiger Versorgungsstichtag benötigen separate Freigaben.

Belege: [P1](ft3-3-p1-buchung.md), [P2](ft3-3-p2-buchungszeilen.md), [P3](ft3-3-p3-kassenabgleich.md), [Migrationsprotokoll](lovable-datenbankmigrationen.md), PRs #205/#206/#224/#225.

#### FT3-3 P4: unabhängige E9-Abnahme

**Status: PRÜFWERKZEUG UND UNTERLAGEN GEMERGT (PR #226) · PRÜFUNG OFFEN · E9 NICHT ABGENOMMEN.**

- **In `main` seit 25.12.2026**, Merge-Commit `113f265f1d33e75e2de9f6922308d675ec72a577`. Stephans Freigabe galt nur dem Merge, nicht einer E9-Abnahme.
- Das Werkzeug rechnet offline, die SQL-Dateien lesen nur; PR #226 enthielt keine Spielcode-, Parameter-, E9-, FT4- oder Datenbankänderung.
- Stufe 1 und Stufe 2 eines neuen Produktionslaufs benötigen jeweils eine eigene Freigabe von Stephan.
- Export und Einzeldaten dürfen nicht in das Repository.
- Der strenge Steuerabgleich stoppt bei jeder nicht reproduzierten Steuerquittung.
- Exportvollständigkeit: Abgeschnittene Dateien und, bei Export-Fassung 2, fehlende Zeilen werden erkannt. Käufe, die schon in der SQL-Abfrage fehlen, werden nicht zuverlässig erkannt, vollständig fehlende Karten gar nicht. Ein beendeter Lauf belegt keinen vollständigen Export.
- Der Export vom 21.12. ist wegen 564 Abweichungen und 121 von 271 Dörfern ohne bestätigende Quittung keine ausreichende formale Datenbasis. Die Sonderregel vom 22.12. gilt nur für den damals ausdrücklich freigegebenen Export, nicht automatisch für neue Exporte.
- Für bestehende Dörfer gilt als Abnahmekriterium nur der zulässige Aktivierungszeitraum: 01.12. bis 28./29.02. sowie 01.06. bis einschließlich 21.09. Jeder zulässige Tag wird geprüft. Alle zwölf Monate bleiben vollständige Diagnose. **Nachweis offen.** Der bisherige rechnerische Nachweis für Bestandsdörfer ist nicht belastbar. Die Nachprüfung vom 24.12.2026 hat Fehler beim Beginn des ersten Versorgungstags und bei der Berücksichtigung des Schaltjahres 2028 festgestellt. Das korrigierte Prüfwerkzeug liegt in `main`; ein neuer Nachweis damit und mit einem konkret festgelegten Stichtag steht aus; das Ergebnis hängt auch vom Stichtag ab.
- Für Neugründungen werden alle zwölf Gründungsmonate geprüft. Kriterium: im Normaljahr darf ohne Wachstum kein Mangel entstehen; keine Toleranz. Mangel nur durch Wachstum ist ein FT4-Befund und kein E9-Hindernis. **Nicht erfüllt.**
- Der bisherige Messlauf ergab 36 E9-relevante Fälle von 168, bei Gründung am 4. des Monats im Jahr 2027. Stichproben an anderen Gründungstagen und in anderen Kalenderjahren ergeben 34 bis 45 Fälle. Die vollständige Tagesdiagnose umfasst 5.110 Gründungstage; dort wurden 1.239 Mangelfälle gezählt. Diese Zahlen haben unterschiedliche Grundgesamtheiten und dürfen nicht gleichgesetzt werden.
- Die Entscheidungsvorlage trennt drei Ursachen: A Monatssprung in der E9-Tabelle, B knappe Startversorgung, C strukturelles Produktionsdefizit. Für C ist ein größerer Startvorrat keine dauerhafte Lösung.
- Alle Versorgungslücken bleiben bis FT4 reine Mess- und Buchungswerte ohne Spieleffekt. Das ist keine E9-Abnahme.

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

**Status: PRODUKTVORGABEN ENTSCHIEDEN · NICHT BEGONNEN.**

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

**Offen:** Architektur, Regelmechanik, Simulationen und Implementierung. Die Lösung darf keine tägliche Pflicht und keinen Dorfkollaps erzeugen.

Beleg: [FT4 E1 – verbindliche Vorgaben](ft4-e1-vorgaben.md).

### 3.6 FT5 – Ablösung alter Wirtschaftslogiken

**Status: GESAMTPAKET OFFEN.**

FT5 soll alte widersprüchliche oder pseudomechanische Vorrats- und Wirtschaftslogiken durch das reale Ressourcenmodell ersetzen. Einzelne Texte wurden bereits korrigiert (FT5b-0), daraus folgt kein abgeschlossener Umbau.

Stand im Code: Die alte Vorratskammer (`goods.ts`: `larderOf`, `storedAt`, `chainOf`) ist weiter vorhanden und wird angezeigt. Seit FT2-2 liest sie laut `AGENTS.md` keine Spielregel mehr. Das berührt Designziel 2 und 6 („keine bloßen Anzeigen“) und bleibt bis zur Ablösung offen.

Offen sind insbesondere eine belastbare Bestandsaufnahme, Migrations-/Ablösefolge, Kompatibilität historischer Käufe und Bestände, Single Source of Truth pro Ressource und Nachweise, dass keine alten Anzeigen oder Mechaniken weiterhin fiktive Bestände/Wirkungen suggerieren.

### 3.7 Standortgerechtigkeit und Wachstum (Prio 4)

**Status: SIMULIERT (09.12.2026) · ENTSCHEIDUNGEN OFFEN · KEIN LIVE-NACHWEIS.**

- Alle 24 Kernkombinationen der Validierung erreichen im Modell die Hansestadt an Tag 390 bis 470.
- Ein Küstendorf ohne Landnachbarn braucht im Modell 810 Tage.
- Die Läufe entstanden vor FT1/AP3 und ohne Nahrungskopplung. Vor FT4 und danach sind sie zu wiederholen.

Offen bei Stephan: Umgang mit dem Küstendorf ohne Nachbarn, Grenzwert für den Standortvergleich, Küstenform.
Beleg: [Entscheidungsvorlage 09.12.2026](validierung/entscheidungsvorlage_2026-12-09.md). Eine Antwort darauf ist im Repository nicht dokumentiert.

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
| 24.12.2026 | Neugründungen: alle zwölf Gründungsmonate; ohne Wachstum im Normaljahr kein Mangel, keine Toleranz. | Der bisherige Befund (36 von 168 bei Gründung am 4. des Monats im Jahr 2027) erfüllt das Kriterium nicht. E9 bleibt formal offen. |
| 24.12.2026 | Mangel bei Neugründungen, der nur durch Wachstum entsteht, ist ein FT4-Befund. | Kein E9-Abnahmehindernis, keine pauschale Freigabe der übrigen Fälle. |
| 24.12.2026 | Keine neue Sonderregel für Steuerquittungen ohne ausdrückliche Entscheidung zum konkreten Export. | Strenger Abgleich bleibt Standard; alte Ausnahme nicht übertragen. |
| 24.12.2026 | Taggenaue und dorfgenaue Bemessung mit Wachstum simulieren, E9 unverändert. | Erledigt am 24.12.2026 (PR #226), reine Entscheidungsvorlage. Beschluss vom 21.12. bleibt unverändert. |
| 24.12.2026 | P2-B15 (befristete Stiftungspause vom 10.12.) ist aufgehoben und wird nicht mehr umgesetzt. | Die seit 04.12.2026 aktiven Stiftungen laufen ohne Unterbrechung weiter. Die heutige Regel gilt bis zu einer gesondert validierten und freigegebenen Neuregelung. P2-B11 bis B14 bleiben beschlossen und nicht implementiert. |
| 24.12.2026 | Aktivierung von FT2-2 (Markttag Variante G) vom 20.12.2026 nachträglich bestätigt. | Freigabelücke geschlossen. Die Wirkung im Spiel bleibt gesondert zu prüfen. |

Die Beschlüsse sind in den verknüpften Paketdokumenten auszuführen. Diese Tabelle ist ein Index, keine zweite Regelquelle. Alle Beschlüsse stehen unter dem Vorbehalt der Designgrundsätze (0.2).

**Rekonstruktion vom 24.12.2026:** Inhalt, Datum, Gültigkeit und Umsetzungsstand aller 26 Beschlüsse stehen im [Beschlussregister](wirtschaft-beschlussregister.md). Der ungekürzte Originalwortlaut der Fassungen vom 10. und 15.12. ist nicht auffindbar; das Register kennzeichnet diese Quellenlücke und gibt den Inhalt nur sinngemäß wieder. Eine erneute Bestätigung durch Stephan ist nicht nötig. Die Stiftungspause (P2-B15) hat Stephan am 24.12.2026 aufgehoben.

---

## 5. Noch offene Arbeit – priorisierter Backlog

### G0 – Schutz der Designziele

- [ ] Jede neue Regel gegen alle zehn Designziele prüfen.
- [x] Stiftungen und Designziel 3: Maßstab geklärt (Stephan, 24.12.2026). Es zählt die Eigenwirkung; die Verzögerung durch Opportunitätskosten ist kein Konflikt.
- [ ] **Offene Bewertungsfrage:** Ist der Nutzen der Stiftung groß genug und für Spieler spürbar? [Untersuchungsauftrag](stiftung-designziel-3.md), Abschnitt 8, mit der beschlossenen Variante R1 ausführen, danach Bewertung durch Stephan. Keine Freigabe zur Umsetzung.
- [x] Stiftungspause (P2-B15): von Stephan am 24.12.2026 aufgehoben, wird nicht mehr umgesetzt.
- [ ] Keine Aktivierung von Versorgung, solange E9-P4 und alle vorgesehenen Freigaben fehlen.
- [ ] Für jede Ausgabe positiven Nutzen und unschädliche Eigenwirkung nachweisen; Opportunitätskosten getrennt ausweisen.
- [ ] Keine Mangelmechanik vor FT4 freischalten.

### G1 – FT3-3 E9: Entscheidungsvorbereitung und Abnahme

- [x] Taggenaue und dorfgenaue Simulation mit Wachstum: bisheriges Wachstum, verlangsamtes Wachstum, längere Stagnation und Nullwachstum (24.12.2026, PR #226).
- [x] Für A (Monatssprung), B (knapper Start) und C (strukturelles Defizit) getrennte Wirkungen ausgewiesen (24.12.2026, PR #226).
- [x] Merge von PR #226 entschieden und ausgeführt (25.12.2026, `113f265`): P4-Werkzeug, Vorlagen, Bemessung und Laufeintrag 0219/0220 liegen in `main`. Keine E9-Abnahme.
- [ ] Standort- und Dorfkennungsstichprobe verbreitern; alle 14 Konstellationen und alle Gründungstage transparent halten.
- [ ] Fehlende Simulationen zu Feldern, Startbevölkerung und Gebäuden mit echter Bauzeit/Kosten ausführen, sofern sie für eine Variante erforderlich sind.
- [ ] Keine Variante auswählen oder umsetzen, bevor Stephan entschieden hat.
- [ ] Für Bestandsdörfer Stufe 1 und Stufe 2 jeweils neu und getrennt freigeben lassen; frischen Export kurz vor dem vorgesehenen Stichtag erstellen.
- [ ] Datenqualität lösen: 564 Steuerabweichungen, 121 Dörfer ohne bestätigende Quittung; keine stillschweigende Lockerung.
- [ ] E9-Kriterien mit frischem Export erneut rechnen und vollständig dokumentieren.
- [ ] Neugründungsfälle beheben oder ausdrücklich durch Stephan akzeptieren lassen; ohne das keine formale E9-Abnahme.
- [ ] Ausdrückliche formale E9-Abnahme durch Stephan.

### G2 – FT3-3 technische Betriebsreife

- [ ] Heute veröffentlichten Commit feststellen und in 2.1 eintragen.
- [ ] P3-Code gesondert veröffentlichen lassen; Veröffentlichung nicht mit Migration oder Aktivierung gleichsetzen.
- [ ] Produktionslaufzeit/P5 auf echtem Server messen.
- [ ] Offene Kanten der Schalter-/Wiederaktivierungslogik behandeln, insbesondere Abschalten und späteres Wiedereinschalten einer Karte.
- [ ] Nach Veröffentlichung weiterhin prüfen: Versorgungsschalter NULL, keine unerwarteten Buchungen, keine Abweichung im Kassenabgleich.
- [ ] Einen produktiven Versorgungsstichtag nur nach E9-Abnahme, vollständigen Vorprüfungen und eigener Freigabe von Stephan setzen. Zulässige Zeitfenster beachten.

### G3 – FT4 E1 konzipieren und umsetzen

- [ ] Architektur für Versorgungskapazität und Zuzug festlegen.
- [ ] Felder und Esser gemeinsam wachsen lassen oder nachweisen, dass kein Dorf auf dem Startstand hängen bleibt (Befund aus der Bemessungssimulation).
- [ ] Beschlüsse P2-B02, P2-B04, E2 und E7 (Familiengrößen, Zuordnung, Häuser als Grenze, Einwohnerbuch) einordnen; sie sind beschlossen, aber nicht umgesetzt.
- [ ] Wachstum darf bei Mangel langsamer werden, aber nicht dauerhaft stehen bleiben.
- [ ] Nachweis gegen Abwärtsspirale und Vertreibung.
- [ ] Alle zwölf Gründungsmonate, Missjahre 0,8/0,5, verschiedene Standorte und Spielweisen simulieren.
- [ ] Versorgung darf nicht künstlich erzeugt werden; jede Ressource muss eine echte Quelle haben.
- [ ] Messwerte vor/nach FT4 gegenüber den FT3-3-Baselines ausweisen.

### G4 – FT2-Nachweise und Aktivierungen

- [x] FT2-2: Veröffentlichung belegt (`c70970c`, 20.12.2026).
- [x] FT2-2: Aktivierung von Stephan nachträglich bestätigt (24.12.2026).
- [ ] FT2-2: Wirkung prüfen, also echte große und kleine Verkäufe nach neuer Regel. Produktionsabfrage, braucht eine eigene Freigabe.
- [ ] FT1/AP3: Wirkung an echten Dörfern prüfen.
- [ ] FT2-3: ab 04.01.2027 reale Tagesgrenzen, Doppelverkäufe, Löhne und UI prüfen.
- [ ] FT2-4: reale +150-Lagerwirkung nach einem Speicher-3-Kauf prüfen.
- [ ] FT2-5: vollständiges Protokoll der Telefonmessung nachtragen und prüfen; nach FT2-3-Nachprüfung legt Stephan einen Stichtag fest; bis dahin Schalter null.
- [ ] FT2-1: reale Ereignisse zu kostenlosem Titel und abgelehnten Käufen abwarten oder eine ausdrücklich genehmigte, sichere Funktionsprüfung entwerfen.

### G5 – Geldkreislauf und sinnvolle Investitionen

- [ ] Prio 1: Early-Game-Geldschwemme an der Ursache lösen, nicht mit Verfall kaschieren.
- [ ] Prio 2: frühe Investitionen mit echtem, verständlichem Nutzen und unterschiedlichen Profilen schaffen.
- [ ] Prio 3: Late-Game-Investitionen/Verwendung analysieren, ohne die Hansestadt-Phase mit dem bisherigen Umbau zu vermischen.
- [ ] P6: Gemeindebauten und Stiftungen gelten öffentlich seit 04.12.2026. Nachkontrolle nachholen, Nutzen im Spiel prüfen, Stiftungen siehe G0.
- [ ] D10b: Windmühlenreihe und Hammerwerk haben derzeit Arbeiter/Aufgabenzähler, aber keine Rechenwirkung. Wirkung bleibt offene Produktentscheidung.
- [ ] Steueranteil, Verfall und Investitionsmöglichkeiten mit aktuellen Simulationen neu messen: öffentliche Regeln seit 04.12.2026 samt FT1 und FT2, danach mit echten Spieldaten vergleichen.
- [ ] Offene Entscheidungen der Validierung vom 09.12.2026 zu Standorten treffen (3.7).

- [ ] Beschlossene, nicht umgesetzte Punkte ohne Arbeitspaket einplanen, jeweils nach Freigabe: P2-B07 (Rangprüfung nur bei der ersten Rate), P2-B10 (Zunftrang 3, Preis offen), P2-B11 bis B14 (Stiftung).

### G6 – FT5 Systemablösung

- [ ] Alte Vorratskammer-/Pseudobestandslogik vollständig inventarisieren.
- [ ] Je Ressource eine verbindliche Quelle und einen verbindlichen Bestand festlegen.
- [ ] Historische Kauf- und Bestandsdaten schützen; keine rückwirkende Änderung bereits gebuchter Vorgänge ohne Beschluss.
- [ ] Ablösung in kleinen, separat prüfbaren Paketen planen.
- [ ] Texte, Anzeigen, Serverrechnung und Clientdarstellung auf gleiche reale Mechanik abgleichen.

---

## 6. Kritische Abnahmebedingungen des Gesamtumbaus

Der Wirtschaftsumbau ist **nicht** fertig, wenn nur FT2 bis FT5 gemergt oder Migrationen eingespielt sind. Er gilt erst als abgeschlossen, wenn die Abnahmekriterien der Designgrundsätze im laufenden Spiel nachgewiesen sind:

1. Nahrung, Gesundheit und Wohlstand sind reale, miteinander verbundene Spielwerte.
2. Produktion, Bestand, Verbrauch, Lager und Handel bilden einen geschlossenen Kreislauf.
3. Jede Ausgabe bringt einen positiven, nachvollziehbaren Spieleffekt und schadet dem Wachstum durch ihre eigene Wirkung nicht; Opportunitätskosten sind zulässig.
4. Early- und Late-Game haben sinnvolle, abwägbare Investitionen.
5. Die Geldschwemme ist strukturell und nicht durch Verfall kaschiert gelöst.
6. Ebene, Hügelland und Küste können mit geeigneter Pflege und zwei passenden Handelswegen die Hansestadt erreichen.
7. Gelegenheitsspieler werden nicht bestraft; kein Dorf kollabiert oder stirbt.
8. Simulationen und echte Spieldaten belegen die Ergebnisse.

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
| FT4 E1 | [ft4-e1-vorgaben.md](ft4-e1-vorgaben.md) |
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
