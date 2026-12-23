# Samenland – Masterplan Wirtschaftsumbau, Version 7.2

> **Archiv – historische Momentaufnahme vom 30.11.2026. Kein Steuerungsplan.**
> Der Wirtschaftsumbau ist abgeschlossen. Diese Fassung wird nicht fortgeschrieben und ist keine Arbeitsgrundlage mehr;
> die Statuszeile „verbindliche Arbeitsgrundlage“ unten beschreibt den Stand vom 30.11.2026. Sie liegt hier, weil
> Dokumente und Code-Kommentare auf `main` auf Abschnitte und Entscheidungen des Masterplans verweisen (D1–D15, 4.1,
> 11.2, 11.3). Maßgeblich für den heutigen Stand sind `AGENTS.md`, `docs/wirtschaftsumbau-abschluss.md` und die
> Dokumente der einzelnen Pakete; die übergeordneten Designziele stehen verbindlich in
> [`docs/WIRTSCHAFT_DESIGNGRUNDSAETZE.md`](../WIRTSCHAFT_DESIGNGRUNDSAETZE.md). Der Text unten ist unverändert aus PR #89 (`c04a5827`) übernommen.

**Stand:** 30. November 2026. Version 7.2 schreibt Version 7.1 auf den tatsächlichen Stand von `main` = `91f1d33` fort: Paket M und P4 Schritt 2b sind abgeschlossen; **D15 (Monumentpreise Variante F) ist entschieden, umgesetzt, eingespielt und veröffentlicht, öffentlicher Stichtag 01.12.2026, 00:00 UTC**; D5 (Marktbrunnen 3) ist entschieden und mit PR #87 umgesetzt; die Validierung V1–V4 liegt als offener PR #83 mit Entscheidungsvorlage vor; für die sechs fehlenden Gebäudegrafiken gibt es eine Richtlinie im offenen PR #88. Neu aufgenommen ist der zurückgestellte Fehlerauftrag Begegnungsboni. Höchste aktuelle Priorität hat Arbeitspaket G.
**Status:** **verbindliche Arbeitsgrundlage.** Version 7.2 ersetzt Version 7.1 als aktuellen Planungsstand; Version 7.1 bleibt unverändert archiviert. Version 7.2 ändert keine Spielmechanik und erteilt keine Implementierungs-, Migrations-, Aktivierungs-, Merge- oder Publish-Freigabe.
**Prüfgrenze:** Repository-Prüfstand `main` = `91f1d33` (30.11.2026, 17:50 Uhr Europe/Berlin gelesen), dazu die offenen PRs #83 (`a8db673`) und #88 (`7a2c5a5`). Angaben zu Datenbank, Publish und Sichtprüfungen stammen aus Berichten von Lovable und Mitteilungen von Stephan und sind als solche gekennzeichnet (3.0); Claude hat nichts davon selbst ausgeführt oder gesehen. Die Abschnitte 3.1–3.5, 5, 9, 12, 13 und Anhang A sind aus Version 7.1 übernommen und geben deren Stand wieder, soweit Abschnitt 0, 3.0, 4.2, 7 und 11 nichts Neueres sagen.
**Quellenhinweis zu dieser Fassung:** Repository (`main`, Migrationsjournal, `AGENTS.md`, `docs/`), die Dokumente `docs/d15-monumentpreise.md`, `docs/wirtschaftsumbau-abschluss.md`, `docs/geldschwemme-d15.md`, `docs/gebaeude-wirkungen.md`, `docs/assets-inventar.md`, `docs/p4-abnahmeprotokoll.md`, `docs/hochzeitspaket-betrieb.md`; aus PR #83 `docs/validierung/`; aus PR #88 `docs/designrichtlinien-gebaeudegrafiken.md`; Stephans Aufträge und Mitteilungen bis 30.11.2026.
**Ersetzt als verbindliche Grundlage:**
- Version 7.1 vom 29.11.2026.
- Version 7.0 vom 29.11.2026.
- Version 6.9 vom 28.11.2026.
- Version 6.8 vom 28.11.2026, nachts.
- Version 6.7 vom 27.11.2026, spätabends.
- Version 6.6 vom 27.11.2026, spätabends.
- Version 6.5 vom 27.11.2026, abends.
- Version 6.4 vom 27.11.2026, 20:27 Uhr.
- Version 6.3 vom 27.11.2026, 09:15 Uhr.
- Version 6.2 vom 25./26.11.2026.
- Version 6.1 vom 25.11.2026, nachmittags, sowie die Ergänzung E1, soweit in Version 6.2 berichtigt eingeordnet.
- Alle Vorgängerversionen bleiben als Historie unverändert archiviert; keine Vorgängerversion wird überschrieben.

**Repository:** https://github.com/retrogames23/samenland · **Live:** https://samenland.app
**Repository-Prüfbasis dieser Fassung:** `main` = `91f1d33` „Freundesbonus nur mit geheimem Einladungscode (Migration 0179)“ (30.11.2026). Die Prüfbasis von Version 6.9–7.1 war `26a88d9`; was seither hinzukam, steht in 3.0.
**Fachliche Grundlage:** Spezifikation „Ressourcenhandel und Kontor“ (https://claude.ai/artifact/WpyapzumaeKa7BqqW9mmZM, Stand 25.11.2026). Ihre Werte gelten unverändert, soweit Stephan nichts anderes ausdrücklich entschieden hat (Abschnitt 4.1).
**Maßgebliche Vorlagen des D2/P4-Blocks (27.11.2026):** [Entscheidungsvorlage D2 (mit D6 und D10a)](https://claude.ai/artifact/32zpcfBK5xGcABPQhudtK6) und [Abschlussvorlage P4 Stiftungen](https://claude.ai/artifact/TkzeeVhaX51rYYcho7K5VP); Rechenunterlagen `Samenland_D2_Analyse_2026-11-27_v2.zip`.

**Rangfolge bei Widersprüchen:**
1. Ausdrückliche Entscheidungen von Stephan.
2. Neuere, ausdrücklich bestätigte Entscheidungen.
3. Dieser Masterplan (bis zur Ablösung: Version 7.2).
4. Spezifikation.
5. Ältere Dokumente und Vorschläge.

Grundsätze:
- Ein Vorschlag, eine Empfehlung oder eine Hypothese aus einem Audit oder einer Vorlage ist **keine** Entscheidung.
- Ein technischer Merge ist **keine** spielerische oder visuelle Abnahme.
- Keine stillschweigenden Designänderungen.
- **Arbeitsorganisation:** Im Wirtschaftsumbau arbeitet grundsätzlich nur eine Claude-Instanz gleichzeitig. Keine parallelen Masterplan-Aufträge. Vor jedem Auftrag wird die Zielinstanz ausdrücklich genannt. Die schnelle Bugfix-Instanz A ist nicht für größere Wirtschaftsanalysen oder Masterplan-Arbeit vorgesehen. Neue größere Arbeitspakete erhalten eine eigene, dafür eröffnete Instanz.

**Sechs Ebenen (seit Version 7.2, verbindlich für jede Statusangabe):** (1) Designentscheidung · (2) Empfehlung / offene Entscheidung · (3) technische Implementierung / Merge · (4) Migration / Einspielung · (5) Publish / Aktivierung · (6) spielerische und visuelle Abnahme. **Ein Merge ist keine Abnahme. Eine Veröffentlichung ist keine Aktivierung** (ein veröffentlichter Client mit einem Schalter in der Zukunft ist nicht aktiv). Die folgende Vier-Stufen-Tabelle aus Version 7.1 bleibt als Erläuterung stehen.

**Vier Stufen, die dieses Dokument nie vermischt:**

| Stufe | Bedeutung | Beispiel in dieser Fassung |
|---|---|---|
| **Designentscheidung** | Stephan hat ausdrücklich entschieden. | D2 = Variante B; D11 = Stiftungszeit; D12, D13; D3 gestrichen |
| **Abgeschlossene Vorlage** | Analyse und Empfehlung liegen vor; sie ist keine Entscheidung. | Abschlussvorlage P4 (ihre Empfehlungen sind erst durch Stephans Entscheidungen verbindlich geworden) |
| **Technische Implementierung** | Code gemergt bzw. Migration eingespielt, je nach Beleg (3.1, 3.2). | P2, P3a; **P4: Code gemergt (PR #73), Migrationen 0165–0167 mit Live-ID und Hash belegt, nicht aktiviert** (3.4) |
| **Abnahme** | Spielerisch und, wo nötig, visuell geprüft und von Stephan freigegeben. | für P2/P3a offen (3.1a, 3.1b); für P4 offen (3.4) |

**Kennzeichnung:** **ungeprüft** heißt, dass sich der Status aus Repository und vorliegenden Berichten nicht belegen lässt. Er ist nicht geraten, sondern muss von Stephan bestätigt oder in `lab` nachgesehen werden. **nicht dokumentiert** heißt, dass es keinen Beleg für oder gegen etwas gibt; daraus folgt weder „erteilt“ noch „verweigert“.

**Verbindliche Leitplanke (seit Version 6.4):** Die vier Designprinzipien in Abschnitt 1.1 haben Vorrang vor jeder nicht ausdrücklich von Stephan beschlossenen Detailmechanik. Sie sind Abnahmekriterien, keine bloßen Leitbilder. Ihnen sind die Entscheidungen **D12** und **D13** (beide von Stephan am 28.11.2026 entschieden; 4.4, 4.5) und Tests (11.2 Schritt 6, Abschnitt 12) zugeordnet.

---

## 0. Kurzfassung

- **Prüfbasis:** `main` = `91f1d33` (30.11.2026, gelesen 17:50 Uhr Europe/Berlin). Maßgebliche Statusauskunft: **Abschnitt 3.0**.
- **Seit Version 7.1 erledigt (Einzelheiten und Belege in 3.0):**
  - **Paket M:** Live-Nachweise 0159–0164 (IDs 161–166) und 0168 (ID 170) dokumentiert (PR #74, PR #84).
  - **P4 Stiftungen:** im Lab aktiv (Migration 0169); Abnahme A1, A2, A12 bestanden. **Stephan hat P4 an dieser Stelle für abgeschlossen erklärt; die formale Browser-Abnahme A3–A11 entfällt ausdrücklich.** P4 wird nicht erneut aufgegriffen.
  - **D15 entschieden und umgesetzt:** Monumentpreise Variante F mit Raten, Bestandsschutz und Wirkungen (PR #85, Migration 0172); **öffentlicher Stichtag 01.12.2026, 00:00 UTC** für alle Karten (PR #86, Migration 0176; eingespielt, geprüft und veröffentlicht am 30.11.2026).
  - **D5 entschieden:** Marktbrunnen 3 zählt als ¼ Versorgungsbau in der Haushaltskapazität (PR #87).
  - **PR #87** (Anleitung, einmaliger Hinweis, Marktbrunnen, Berichte) gemergt (`8400d31`) und veröffentlicht; keine Migration. **Abnahme H1–H6 offen**, weitgehend erst ab dem Stichtag prüfbar.
- **Offen und in Arbeit:**
  - **Arbeitspaket G – höchste aktuelle Priorität:** sechs Gebäudegrafiken (Abschnitt 7). Grundlage ist `docs/designrichtlinien-gebaeudegrafiken.md` aus **PR #88 (offen, nicht gemergt)**. Acht Gestaltungsentscheidungen (E1–E8) sind von Stephan **noch nicht bestätigt**. Kein Bild ist erzeugt.
  - **PR #83** (Validierung V1–V4): offen, nicht gemergt; 31 Kernläufe mit D15 wiederholt; Entscheidungsvorlage liegt vor. Ihre Empfehlungen sind keine Beschlüsse.
  - **Offene Designentscheidungen:** V3 (iv), V4-Grenzwert, Küstenform, Stiftung-Gegenwert, D10b (4.2).
  - **G0-Umsetzung und P6:** nicht begonnen (7.2, 11.2).
  - **Zurückgestellt:** Fehlerauftrag Begegnungsboni – beginnt erst nach Fertigstellung und Abnahme aller sechs Grafiken (11.4).
- **Nächste Schritte in dieser Reihenfolge (11.2):** (1) Abnahme H1–H6 nach dem Stichtag durch Lovable; (2) Bestätigung der Richtlinie und E1–E8, dann Referenzasset Krankensaal; (3) die übrigen fünf Motive; (4) technische Serienprüfung, Sichtprüfung, Einbindung nach Freigabe; (5) Begegnungsboni; daneben Stephans Entscheidungen zu PR #83.
- **Sechs Ebenen, nie vermischt:** Designentscheidung · Empfehlung/offene Entscheidung · technische Implementierung/Merge · Migration/Einspielung · Publish/Aktivierung · spielerische und visuelle Abnahme. **Ein Merge ist keine Abnahme. Eine Veröffentlichung ist keine Aktivierung.**
- **Phasengrenze:** Der Wirtschaftsumbau endet mit dem Erreichen der Hansestadt. Oper und Hansestadt-Phase gehören nicht dazu.
- **Hochzeitspaket:** unverändert in `main`, nicht aktiviert, Zielregel H1 offen (11.3).
- **Nächste freie Migrationsnummer:** 0180 (vor jedem Auftrag gegen den aktuellen HEAD prüfen).

---

## 1. Ziel

Unverändert gegenüber Version 6.1.

Angestrebt ist eine robuste, simulierte und live veröffentlichte Basisökonomie für die Dorf- und Stadtphase **bis zum Erreichen der Hansestadt**. Mit dem Rang Hansestadt endet diese Spielphase; danach beginnt ein separates Spiel, dessen Wirtschaft separat behandelt wird:
- Ressourcenhandel und Kontor sind über den Spielverlauf relevant. Das Kontor ist Sicherheitsnetz, keine unbegrenzte Ausweichlösung.
- Zwischen den Rängen gibt es echte, freiwillige Investitionsentscheidungen statt Baulücken oder Pflichtkäufen.
- Geld verfällt in der aktuellen Spielphase nicht strukturell in großer Menge.
- Bestehende Spieler und Spielstände werden geschützt.
- Anleitung, UI und alle Texte liegen in acht Sprachen vor. Alle bisher aktiven Spieler erhalten einmalig einen Hinweis.

Nicht Teil dieses Umbaus:
- Die Hansestadt-Phase ab Erreichen des Rangs Hansestadt: Dort beginnt ein separates Spiel mit eigener Wirtschaft, Kooperationen, gemeinsamen Expeditionen und großen Gemeinschaftsvorhaben. Dieser Masterplan muss den Übergang nicht verbauen, nimmt die Folgephase aber nicht vorweg.
- Inhalte und Wirtschaft nach Erreichen der Hansestadt, insbesondere Oper und wiederkehrende Geldsenken der Hansestadt-Phase, sind kein Bestandteil dieses Umbaus und kein Releasekriterium.

**Befund vom 25.11.2026, keine Zieländerung:** Laut Zweitbewertung verfallen ab der Kleinstadt in der Simulation 85–99 % der Einnahmen über der Kassengrenze. Das Ziel „Geld verfällt nicht strukturell“ ist damit für Kleinstadt und Handelsstadt **noch nicht erreicht**. **Stand 27.11.2026 (Modellwerte der D2/P4-Vorlagen, keine Abnahme):** Ohne Stiftungen verfallen 86–92 % der Einnahmen. Mit der entschiedenen Stiftungswirkung „Stiftungszeit“ (D11) liegt der Verfall im Modell bei 33–38 % (Abschnitt 5). Ob das Ziel damit erreicht ist, zeigt die Validierung vor P6. **Stand 28.11.2026:** P4 ist gebaut und eingespielt, aber nirgends aktiviert (3.4); an den Modellwerten ändert das nichts.

### 1.1 Vier verbindliche Designprinzipien des Spiels

Diese Prinzipien wurden von Stephan am 27.11.2026 ausdrücklich als übergeordnete Ziele bestätigt. Sie gelten für den Wirtschaftsumbau und jede spätere Änderung an Wachstum, Bevölkerung, Versorgung, Krankheit, Ressourcen, Standort und Charta. Sie stehen über einzelnen Kennzahlen, Mechaniken und Optimierungsvorschlägen.

1. **Ein Dorf stirbt nicht, es sei denn, der Spieler gibt es auf.** Inaktivität, ein ungünstiger Standort oder eine wirtschaftliche Fehlentscheidung dürfen nicht automatisch zur endgültigen Zerstörung oder zum irreversiblen Aussterben des Dorfes führen.
2. **Ohne Eingriffe wächst ein Dorf und pendelt sich auf Dorfgröße ein.** Der passive Grundzustand muss stabil und selbsttragend sein. **D12 (Stephan, 28.11.2026):** Dafür reicht ein beliebiger stabiler Rang unterhalb der Dorfgröße; der formale Rang „Dorf“ muss ohne Eingriffe nicht erreicht werden (4.4).
3. **Aktives Spielen ermöglicht den Weg bis zur Hansestadt; Isolation ist die ausdrücklich benannte Ausnahme.** Aktivität muss einen erkennbaren, realistischen Entwicklungsweg eröffnen. Eine einzelne Charta, ein normaler Geografietyp oder eine gewöhnliche Standortvariante darf diesen Weg nicht dauerhaft blockieren. Woran Isolation erkannt wird, steht in 4.5; **D13 (Stephan, 28.11.2026):** Für die Hansestadt sind zwei beliebige Handelswege erforderlich, Seewege zählen.
4. **Geografie und Charta erzeugen unterschiedliche Spezialisierungen, aber keine Sackgassen.** Standort und Entscheidungen dürfen unterschiedliche Stärken, Schwächen und Wirtschaftsprofile hervorbringen. Diese Unterschiede müssen in einem vertretbaren Verhältnis stehen und dürfen den Weg zur Hansestadt nicht grundsätzlich versperren.

**Prüfregel:** Eine Änderung ist nicht allein deshalb gelungen, weil ihre Einzelmechanik funktioniert oder ein Simulationswert verbessert wird. Sie muss auch mit allen vier Prinzipien vereinbar sein. Bei Zielkonflikten werden Varianten und Folgen transparent gemacht; eine Abweichung von diesen Prinzipien bedarf einer ausdrücklichen Entscheidung von Stephan.

---

## 2. Begriffe (verbindlich)

Die drei Begriffe werden im gesamten Projekt nicht synonym verwendet.

| Begriff | Was gehört dazu | Wofür zählt es | Paket |
|---|---|---|---|
| **Gemeinwesen** | Kräuterhütte, Heiler, Bibliothek, Badestube, Beginenhof (Modell „2 aus 5“) | Gesundheitsteil der Versorgungsstufe (Rangsperre `careStage`) und Haushaltskapazität (Bewohnersteuer); die Badestube zusätzlich für den Winterzuschlag der Krankheit | PR #53 (gemergt) |
| **Gemeindebauten** | Spital (Stufen 1–3) und Waage (Stufen 1–2) | Stufenpreis, Bautage, Material (Preis/200 Holz, Preis/300 Stein), Kontingent, Kontorbudget als Obergrenze, eine Baustelle je Dorf | P2, P3a (gemergt) |
| **Marktbrunnen** | Brunnen Stufe 1–3, ab Handelsstadt | Versorgungsinfrastruktur mit Brandschutz im Marktkern. Material nach demselben Satz wie Gemeindebauten, aber ein normaler Kauf ohne Baustelle | P3b (gemergt) |
| **Stiftungen / Vorhaben** | Stiftungen: wiederkehrende Einzahlungen an einem fertigen Bau, nur durch Spieleraktion (Grundwerte in 4.1). Vorhaben: spätere langfristige Gemeinschaftsprojekte (Hansestadt-Phase) | langfristige Material- und Geldverwendung; Wirkung: Stiftungszeit (D11, entschieden; 4.1) | Stiftungen: P4 (PR #73 gemergt, eingespielt, nicht aktiviert; 3.4); Vorhaben: nicht Teil dieses Umbaus |

Weitere Begriffe:
- **Kontor:** liefert fehlendes Material direkt in einen Kauf (4 Mark Holz, 6 Mark Stein, Küste ×0,9, mit Waage 1 ×0,85), nie ins Lager.
- **Kontingent:** gemeinsame Kontormenge für Gemeindebauten und Stiftungen (D6, entschieden): 4 Holz und 3 Stein je Tag, höchstens 30 Tage angespart. Der noch fehlende Materialbedarf der offenen Gemeindebaustelle ist darin reserviert, bis ihr Material vollständig ist (D6, 4.1).
- **Bau (im Sinne von P4):** der Spital- bzw. der Waagekomplex nach G0, also höchstens zwei je Dorf. Die Ausbaustufen sind keine eigenen Bauten (Stephan, 27.11.2026).
- **Baustellen-Vorrang:** die Regel aus D2, Variante B (4.1, Abschnitt 5).
- **Ankauf:** automatischer Verkauf des Überlaufs über der Lagergrenze an das Kontor (P1). Satz 50 % des Kontor-Grundpreises (2 Mark Holz, 3 Mark Stein).
- **Stichtage:**

| Stichtag | Wofür | `lab` | Öffentlich |
|---|---|---|---|
| `resources_since` | Rohstoffe | 23.11.2026 | 04.01.2100 (Platzhalter) |
| `gemeinwesenSince` | PR #53 | 25.11.2026 | 04.01.2100 (Platzhalter) |
| `ankauf_since` | P1 | 26.11.2026, 00:00 UTC (der Tagesbeginn nach dem Einspielen von 0151) | 04.01.2100 (Platzhalter) |
| Umstellungsstichtag | P6 und Bestandsschutz (die frühere Umzugsberechtigung entfällt mit der Streichung von D3) | – | nicht festgelegt (D7) |
| `stiftSince` / `stift_since` | P4 Stiftungen | 04.01.2100 (Platzhalter) | 04.01.2100 (Platzhalter) |

- „Gemeinprojekte“ aus Version 5 wird nicht mehr verwendet.
- Der Marktbrunnen ist seit Version 6.2 als eigener Begriff geführt. Er ist kein Gemeindebau: Stephans Entscheidung „Brunnen = Versorgung“, siehe 4.1.

---

## 3. Tatsächlicher Projektstand (Version 7.2: `main` `91f1d33`, 30.11.2026)

Maßgeblich ist **3.0**. Die Unterabschnitte 3.1–3.5 sind der Stand von Version 6.9/7.1 und gelten nur fort, soweit 3.0 nichts Neueres sagt. Der Snapshot bis Migration 0158 steht in Anhang A.

### 3.0 Stand Version 7.2 (30.11.2026, `main` `91f1d33`) – maßgeblich

Dieser Unterabschnitt ist die aktuelle Statusauskunft. Die Unterabschnitte 3.1–3.5 geben den Stand von Version 6.9/7.1 (`26a88d9`, 28./29.11.2026) wieder und gelten nur fort, soweit 3.0 nichts Neueres sagt.

**Belegarten:** *Repository* = im Repository gelesen (Commit, Datei, Journal). *Bericht Lovable* = von Lovable ausgeführt und berichtet, von Stephan mitgeteilt und in der genannten Datei festgehalten. *Stephan* = ausdrückliche Mitteilung oder Entscheidung von Stephan. Claude hat keine Datenbankabfrage, keine Migration, keinen Publish und keine Sichtprüfung ausgeführt.

#### 3.0.1 Pull Requests seit Version 7.1

| PR | Inhalt | Merge | Migration | Einspielung | Publish / Aktivierung | Abnahme |
|---|---|---|---|---|---|---|
| #74 | Paket M: Statusdokumentation | `1d751e1` (28.11.) | keine | – | – | – |
| #76 | P4 Schritt 2b: Lab-Aktivierung der Stiftungen | `c9c0488` (28.11.) | 0169, 0170 (+ Lovable 0171) | mittelbar belegt (3.0.2) | Stiftungen im `lab` aktiv seit 28.11.2026; öffentlich nicht aktiv | A1, A2, A12 bestanden (`docs/p4-abnahmeprotokoll.md`); **A3–A11 entfallen laut Stephan, P4 abgeschlossen** |
| #78 | Küstenform: flächengleiche Dehnung für Neugründungen ab 30.11.2026, 00:00 UTC | `c286e92` (28.11.) | keine | – | Stichtag im Code; Publish-Zeitpunkt nicht dokumentiert | keine Sichtprüfung dokumentiert |
| #79, #80, #81 | P4: Abnahmeprotokoll, Technik A3–A11, nächster Schritt | `cc01895`, `f184e2d`, `9e7c914` (28.11.) | keine | – | – | siehe #76 |
| #84 | Paket M: Live-Journal-Nachweise | `91bcf7b` (29.11.) | keine | – | – | – |
| #85 | **D15:** Monumentpreise Variante F, Raten, Bestandsschutz, Wirkungen (Dom, Universität, Klostergarten); Schalter nur `lab` | `f903e1d` (29.11.) | 0172, 0173 (+ Lovable 0174) | eingespielt (Bericht Lovable, `docs/d15-monumentpreise.md`); Live-IDs nicht dokumentiert | veröffentlicht (Bericht Lovable); wirksam ab Stichtag | Live-Test ab Stichtag offen |
| #86 | **D15 öffentlich:** derselbe Stichtag für alle Karten | `554a64e` (30.11.) | 0176, 0177 (+ Lovable 0178) | **belegt:** Live-IDs 178, 179, 180; Hash und Zeitstempel von 0176/0177 wie in `main`; Vorher-Prüfung 6/6 (11:18 UTC), Nachher-Prüfung 6/6 (11:20 UTC); Bestand unverändert (1.509 Kaufzeilen, Summe 417.660) | veröffentlicht 30.11.2026, 11:20:59 UTC (Bericht Lovable). **Aktiv ab 01.12.2026, 00:00 UTC** | Abnahme nach dem Stichtag offen |
| #87 | Marktbrunnen 3 = ¼ Versorgungsbau (D5); Anleitung „Wirtschaft“ und einmaliger Hinweis in acht Sprachen; Zusatzzeilen an Prestigebauten; Berichte | `8400d31f006dab263d0dc3e428bed00f671cb45e` (30.11.) | **keine** | – | veröffentlicht 30.11.2026, 13:12:13 UTC (Bericht Lovable, mitgeteilt von Stephan). Regelwirkung und Hinweis greifen ab dem D15-Stichtag | **offen** (3.0.4) |
| **#83** | Validierung V1–V4 (nur Offline-Simulation und Dokumentation) | **offen, nicht gemergt**; Head `a8db673`, enthält `main` bis `8400d31` | keine | – | – | – |
| **#88** | `docs/designrichtlinien-gebaeudegrafiken.md`, Anpassung `docs/assets-inventar.md` | **offen, nicht gemergt**; Head `7a2c5a5`, Basis `91f1d33` | keine | – | – | Richtlinie von Stephan noch nicht bestätigt |

Zwei Abweichungen aus dem Lovable-Bericht zu #86 (unverändert vermerkt): Das Lesekonto kann interne Funktionen wie `monument_price_since` nicht ausführen, die Prüfskripte liefen deshalb in Teilen; Lovable hat zusätzlich den Commit `2320318` „Work in progress“ (`src/integrations/supabase/previewAuthStorage.ts`) eingebracht, dessen Anlass nicht dokumentiert ist.

**Weitere offene PRs** (#1, #8, #15, #36, #54): ältere Simulations-, Performance- und Kartenarbeiten. Sie betreffen weder Wirtschaftsumbau noch Grafiken noch eine vorgemerkte Aufgabe und sind hier nicht relevant.

**Außerhalb des Wirtschaftsumbaus auf `main`** (nur als Stand): Marktverkauf nur mit serverseitig geprüftem Überschuss (Migration 0175), Freundesbonus mit Einladungscode (Migration 0179, HEAD `91f1d33`), mehrere Text- und Darstellungskorrekturen von Lovable.

#### 3.0.2 Migrationen 0159–0179

| Migration | Datei in `main` | Einspielung | Beleg |
|---|---|---|---|
| 0159–0164 (Finanzintegrität, Hochzeitspaket) | ja | **belegt:** Live-IDs 161–166, Hash und Zeitstempel gleich | Live-Journal-Abfrage vom 28.11.2026 (PR #84, `docs/hochzeitspaket-betrieb.md`). Keine paketeigene Nachher-Prüfung für 0159–0163 vorhanden |
| 0165–0167 (P4) | ja | **belegt:** Live-IDs 167–169; Vorher 10/10, Nachher 23/23 | P4-Installationsbericht (3.4) |
| 0168 `restrict_role_lookup` | ja | **belegt:** Live-ID 170 | wie 0159–0164 |
| 0169, 0170, 0171 (P4 Lab-Aktivierung) | ja | **mittelbar belegt:** Das Live-Journal hatte am 28.11.2026 172 Einträge, höchste ID 173; die Abnahme A1 fand an einer aktiven Stiftungskarte im Lab statt. Einzel-IDs und das Ergebnis des Prüfpakets (6/6, 23/23 erwartet) sind im Repository nicht als Live-Ergebnis festgehalten | `docs/hochzeitspaket-betrieb.md`, `docs/p4-abnahmeprotokoll.md` |
| 0172, 0173, 0174 (D15) | ja | **eingespielt laut Bericht Lovable**; Live-IDs und Prüfergebnis (8 bzw. 15 Prüfungen erwartet) im Repository nicht festgehalten. Mittelbar: 0176 prüft in seiner Vorprüfung, dass 0172 eingespielt ist, und lief durch | `docs/d15-monumentpreise.md` |
| 0175 `market_sales_server_only` (nicht Wirtschaftsumbau) | ja | **nicht eigens belegt**; laut Commit von Lovable | Commit `63dbe52` |
| 0176, 0177, 0178 (D15 öffentlich) | ja; 0176 SHA-256 `1f654866797d73118b50de65edde3e71977856a531389ae0160b47a1fa69e809` | **belegt:** Live-IDs 178, 179, 180; Vorher 6/6, Nachher 6/6; Bestand unverändert | Bericht Lovable vom 30.11.2026 (`docs/d15-monumentpreise.md`) |
| 0179 `invite_codes` (nicht Wirtschaftsumbau) | ja | **nicht belegt**; laut Commit von Lovable | Commit `91f1d33` |

**Keine dieser Migrationen wird erneut eingespielt oder erneut geprüft.** Nächste freie Nummer: 0180.

#### 3.0.3 Schalter und Aktivierung je Regelpaket

| Regelpaket | `lab` | öffentliche Karten |
|---|---|---|
| Holz/Stein, Kontor, Ankauf, Gemeindebauten, Gemeinwesen-Regel | aktiv | **nicht aktiv** (Platzhalter 2100; P6) |
| Stiftungen (P4) | aktiv seit 28.11.2026 | **nicht aktiv** (P6) |
| D15: Monumentpreise, Raten, Wirkungen von Dom, Universität, Klostergarten; Marktbrunnen 3 (D5) | **ab 01.12.2026, 00:00 UTC** | **ab 01.12.2026, 00:00 UTC** |
| Küstenform (flächengleiche Dehnung) | für Gründungen ab 30.11.2026, 00:00 UTC, alle Karten | wie `lab` |
| Hochzeitspaket | nicht aktiviert | nicht aktiviert |

Zum Zeitpunkt der Einspielung von 0176 gab es auf keiner Karte ein begonnenes Monument (Bericht Lovable); der Bestandsschutz hat daher derzeit keinen Anwendungsfall.

#### 3.0.4 PR #87: Abnahme H1–H6

Die Prüfschritte stehen in `docs/wirtschaftsumbau-abschluss.md`. Stand laut Bericht Lovable vom 30.11.2026 (mitgeteilt von Stephan):

- **H1–H3 und H6** sowie die dynamischen Teile von **H4 und H5** sind erst ab dem 01.12.2026, 00:00 UTC prüfbar, weil Hinweis, neue Abschnitte und Zusatzzeile am D15-Stichtag hängen.
- Die Prüfung von H1–H3 braucht die **echte Anmeldung eines bestehenden Kontos** (Dorf vor dem Stichtag gegründet).
- **H5:** Deutsch und Englisch visuell geprüft; alle acht Sprachen inhaltlich getestet (automatische Tests); **sechs Sprachen im Browser offen** (Französisch, Spanisch, Arabisch, Hindi, Chinesisch, Japanisch).
- **Nächster Schritt:** vollständige Abnahme nach dem Stichtag. **Keine erneute Veröffentlichung ohne konkreten Fehler.**

#### 3.0.5 Simulation und Validierung

- **Geldschwemme nach D15** (`docs/geldschwemme-d15.md`, auf `main`): Bis zur Hansestadt sinkt der Geldverfall auf öffentlichen Karten für Profile, die Monumente kaufen, von 95 % auf 29–33 %; für Gelegenheit (97 %) und Sparsam (100 %) wirkt D15 nicht. Mit Gemeindebauten und Stiftungen (Labor) 5–6 % bei den drei aktiven Profilen, 33 % bei Gelegenheit, 89 % bei Sparsam. Nach der Hansestadt (außerhalb dieses Umbaus) kehrt der Überschuss zurück. Nur Offline-Simulation. Das Werkzeug dazu ist im Zweig `sim/geldschwemme-d15` gesichert (`docs/geldschwemme-werkzeug.md` dort; kein PR, wird nie nach `main` gemergt).
- **Validierung V1–V4** (PR #83, offen): Die erste Fassung vom 28.11.2026 ist in den absoluten Rangtagen durch D15 überholt. 31 Kernläufe sind mit D15-Preisen in Raten wiederholt: **V4 Kern 24 von 24** Kombinationen erreichen die Hansestadt, Tag 430–530, Verhältnis langsamste zu schnellster 1,23 (vor D15: Tag 480–590, ebenfalls 1,23). **V3 (iv)** erreicht die Hansestadt an Tag 870 (vor D15: 960); fairer Binnenland-Vergleich 540–570. V3 (i) Kleinstadt, (ii) Hansestadt 440, (iii) Handelsstadt, (v) Hansestadt 510. V1, V2 und die Stressfälle sind nicht wiederholt. Entscheidungsvorlage: `docs/validierung/entscheidungsvorlage_2026-11-30.md` (im PR-Branch).

### 3.1 Stand von Version 6.9/7.1 (`26a88d9`, 28.11.2026) – fortgeltend, soweit 3.0 nichts Neueres sagt

**Die Ebenen sind getrennt zu lesen:**
- Code gemergt.
- Migration eingespielt.
- In `lab` aktiv.
- Client veröffentlicht.
- Öffentlich aktiv.
- Spielerische und visuelle Abnahme.

Eine Ebene erlaubt keinen Schluss auf die nächste.

| Bereich | Stand | Beleg / Einordnung |
|---|---|---|
| Pakete A1, #53, P1, P2, P3a, P3b, P5, T1, #57–#59, #61, #65 | Code gemergt; Migrationen 0145–0158 eingespielt (DB-IDs 149–160 mit Hash bestätigt, außer den IDs von 0145/0146). Veröffentlichung überwiegend **ungeprüft**; spielerische und visuelle Abnahme offen. | Ebenenstatus je Baustein: Anhang A.1 (unverändert seit v6.3). Abschlusskriterien: 3.1a, 3.1b. |
| **Finanzintegrität (PR #69)** | Gemergt mit **Merge-Commit `5a4162b`** (27.11.2026). Enthält Migration `0159_finanzintegritaet_schema_drift`. | Einspielstatus: 3.2. |
| **Hochzeitspaket A2/B/C (PR #70)** | Gemergt (`ed711a9`); Migrationen 0160–0163 in `main`. Dokumentation: `docs/hochzeitspaket.md`, `docs/hochzeitspaket-betrieb.md`. | Einspielstatus: 3.2. Nicht aktiviert: Schalter `weddingSwitchSince` / `wedding_switch_since` steht für `lab` und öffentlich auf dem Platzhalter 04.01.2100. |
| **Lovable-Begleitcommit `9814824`** | „Migrations 0159–0164 eingespielt“ (27.11.2026, 13:28 UTC). Enthält die Begleitmigration `0164_begleitmigration_0164` (`SELECT 1;`), ihren Journaleintrag und neu erzeugte Supabase-Typen mit den Datenbankobjekten des Hochzeitspakets (u. a. `wedding_settlement`, `wedding_quarantine`, `wedding_settle`). | Beleg der Stufe „eingespielt laut Begleitcommit“ (Kürzel L, Anhang A.2). **Nicht** der Merge von PR #69. |
| Hochzeits-Zielregel (H1) | Offen. Im Code steht ab dem Umschaltzeitpunkt eine vereinheitlichte Regel als **Vorschlag des Pakets**, ausdrücklich als offene Designfrage markiert (`weddings.ts`, `wedHealth`). | Keine Änderung am Hochzeitsrhythmus ohne Entscheidung von Stephan (11.3). |
| `main` nach dem Begleitcommit | `8b5512d` „Merge release-ed711a95-clean into main“ (27.11.2026, 16:44 Uhr Europe/Berlin). | Prüfbasis von Version 6.7. |
| **Seit `8b5512d` außerhalb des Wirtschaftsumbaus** | PR #71 (`ea5a8d9`): Anmelde-Erneuerung bei Serverfunktionen. PR #72 (`4405f66`, Release-Commit `e0509e7`): Straßenfreischaltung mit Stichtag 28.11.2026, 12:00 UTC; berührt `world.ts` und `people.ts`. Lovable-Commit `26a88d9`: Migration `0168_restrict_role_lookup` (Rollenabfragen). | Nur als Stand vermerkt; nicht Gegenstand dieses Plans. PR #72 ändert die Wachstumsdarstellung von Anliegergrundstücken; ob das die Tests V1–V4 berührt, ist bei deren Vorbereitung zu prüfen, nicht hier. |
| **`main` aktuell** | `26a88d9` (28.11.2026, 00:37 UTC). | HEAD von `main`, Prüfbasis dieser Fassung. |
| **P4 Stiftungen (PR #73)** | **Code gemergt** mit Merge-Commit `83a839d` (28.11.2026, 00:09 UTC). **Migrationen 0165–0167 eingespielt, mit Live-IDs 167–169 und Hashes belegt**; Vorher-Prüfung 10/10, Nachher-Prüfung 23/23; Bestand in den dokumentierten Kennzahlen unverändert. **Nicht aktiviert** (`stift_since` = 04.01.2100 in allen fünf Welten). Veröffentlicht laut Stephan (28.11.2026, nach dem Installationsbericht). | Installationsbericht vom 28.11.2026; Nachweismatrix und offene Abnahmepunkte: **3.4**. Dokumentation im Repository: `docs/p4-stiftungen.md`, Prüfpaket `docs/sql/0165` (Statuszeilen veraltet, Berichtigung in Paket M). |
| Simulationsumgebung im Repository | `src/game/simulation/engine.ts` und Modell C bilden P1–P3b nicht ab (kein Holz/Stein, Kontor, Ankauf, keine Raten, keine Gemeindebauten nach P2). Die D2/P4-Werte stammen aus einer Überlagerung außerhalb des Repositories (Rechenunterlagen im ZIP). | Für die Validierung vor P6 muss ein Modell der gebauten Regeln vorliegen (11.2 Schritt 6). |
| Grundlegende Dorf-/Rangregeln | `households.ts`: `WILD_MAX = 32`; `rank.ts`: `RANK_NEED` = Bürger / Haushalte / Handelswege: Weiler 15/4/0, Dorf 120/40/0, Kleinstadt 500/220/0, Handelsstadt 1.500/430/1, Hansestadt 2.500/700/2. Als Handelsweg zählt `roadsFor` = fertige Handelsstraßen **plus Seewege** (`seaWays` in `world.ts`, höchstens 2). | Grundlage für D12 (4.4) und D13 (4.5). Der Code entspricht beiden Entscheidungen; keine Änderung nötig, keine stille Änderung. |
| Care-/Wachstumslogik | `world.ts`: Care-Stufen und weiche Wachstumsdecke; `GROWTH_PACE = 0.35`. | Vorhandene Mechanik. Vor einer Änderung gegen die vier Prinzipien prüfen. |

**Betriebsgrenze des Hochzeitspakets (unverändert verbindlich):** Erst nach lesender Prüfung der Live-Definitionen, Schema-Cache-Prüfung, gemeinsamem Server-/Client-Deployment, Sweep und Inventarprüfung darf ein eigener PR den echten Umschaltzeitpunkt setzen. Der Umschaltzeitpunkt bleibt eine ausdrückliche Entscheidung von Stephan.

**Quellen auf `main`:** [Betriebsdokumentation Hochzeitspaket](https://github.com/retrogames23/samenland/blob/main/docs/hochzeitspaket-betrieb.md), [Hochzeitspaket](https://github.com/retrogames23/samenland/blob/main/docs/hochzeitspaket.md), [Migrationsjournal](https://github.com/retrogames23/samenland/blob/main/drizzle/migrations/meta/_journal.json), [households.ts](https://github.com/retrogames23/samenland/blob/main/src/game/households.ts), [rank.ts](https://github.com/retrogames23/samenland/blob/main/src/game/rank.ts), [world.ts](https://github.com/retrogames23/samenland/blob/main/src/game/world.ts), [founding-roads.ts](https://github.com/retrogames23/samenland/blob/main/src/game/founding-roads.ts).

### 3.1a Abschlusskriterien für P2 (verbindlich, unverändert)

P2 ist **technisch gemergt** (PR #56). Seine **Migrationen sind eingespielt** (0147, 0148, Begleitmigration 0150). P2 ist **nicht spielerisch und nicht visuell abgenommen** und gilt bis dahin als technischer Zwischenstand.

Als vollständig abgeschlossen gilt P2 erst, wenn alle drei Bedingungen erfüllt sind:

| Bedingung | Inhalt | Stand 25.11.2026 |
|---|---|---|
| 1. Oberfläche veröffentlicht | Die P2-Oberfläche (Baukarte, Budget, Raten, Anzeige des Materialzugs) ist von Stephan über Lovable veröffentlicht. | **ungeprüft:** wahrscheinlich mit dem P1-Publish, von Stephan zu bestätigen |
| 2. Regulärer Bauablauf in `lab` | Ein echtes Lab-Dorf erreicht die Voraussetzungen (Dorf, Rang-Zertifikat ≥ 2) durch normales Spiel. Mit ihm wird der Bauablauf regulär durchlaufen: Öffnen mit Kontorbudget, Raten, täglicher Materialzug aus Lager und Kontingent, Kontorkäufe im Limit, Bauzeit, Fertigstellung, danach die Wirkung (Spital 1 Krankheit ×0,85, Waage 1 Kontor −15 %). | **offen / ungeprüft:** ob ein Lab-Dorf inzwischen Rang 2 hat, ist nicht dokumentiert |
| 3. Visuelle Abnahme | Krankensaal und Waagehaus sind mit finalen Grafiken, Baustellenzustand, Nachtmasken und Renderer-Integration im Spiel geprüft und von Stephan optisch freigegeben (Arbeitspaket G, Abschnitt 7). | **offen:** Grafiken/Integration fehlen; G0 ist entschieden |

Dafür gilt: **keine Rangmanipulation und keine künstlichen Live-Daten.**
- Kein Dorf wird hochgestuft.
- Es werden keine Käufe, Kassenstände oder Rohstoffe eingefügt.
- Bis ein Lab-Dorf die Voraussetzungen regulär erreicht, bleibt Bedingung 2 offen. Die Datenbanktests ersetzen sie nicht.

### 3.1b Abschlusskriterien für P1, P3a und P3b (neu in 6.2, nach demselben Muster)

| Paket | Technisch | Noch offen bis zum Abschluss |
|---|---|---|
| **P1** | gemergt, eingespielt (ID 153/154 bestätigt), laut Stephan veröffentlicht | 1. Ergebnis der Nachher-Prüfung 0151 (Soll 71/71) dokumentieren oder, falls nicht vorhanden, als nicht durchgeführt festhalten. 2. Kontrolle der ersten echten Ankaufbuchungen in `lab` ab 26.11.2026 mit der vorbereiteten Abfrage `05_lab_erster_ankauftag.sql` aus Prüfpaket 0151: eine Zeile `ankauf:JJJJMMTT` je Dorf und Tag, nur echter Überlauf, 2 bzw. 3 Mark, Deckelung an der Kassengrenze. 3. Anzeige im Rohstoffbalken. |
| **P3a** | gemergt, eingespielt (ID 157/158 bestätigt) | 0. Ergebnis der Nachher-Prüfung 0155 (Soll 71/71) dokumentieren. 1. Oberfläche veröffentlicht (ungeprüft). 2. Regulärer Bauablauf mit einem Lab-Dorf mit Rang-Zertifikat ≥ 3, für mindestens eine Stufe je Kette, einschließlich Budgeterhöhung. 3. Visuelle Abnahme von Kapelle, Wirtschaftshof und Tretradkran (Arbeitspaket G). |
| **P3b** | gemergt, eingespielt, **Nachher-Prüfung bestanden (54/54)** | 1. Oberfläche veröffentlicht (ungeprüft). 2. Ein regulärer Brunnenkauf mit Material in `lab`, sobald ein Dorf Handelsstadt ist. Keine visuelle Abnahme nötig, weil sich am Brunnen nichts Sichtbares ändert. |

Für alle gilt dieselbe Regel: keine Rangmanipulation, keine künstlichen Live-Daten.

### 3.2 Migrationen: aktueller Überblick

**Belegstufen (wie in Anhang A.2, je Migration getrennt zu lesen; für 0165–0167 sind seit Version 6.9 alle vier Stufen durch den Installationsbericht belegt):**
1. Datei und Hash auf `main`.
2. Eingespielt laut Lovable-Begleitcommit (Kürzel L).
3. Bestätigte DB-ID und DB-Hash.
4. Paketeigene Nachher-Prüfung mit dokumentiertem Ergebnis.

Zusätzlich wird ab dieser Fassung geführt, ob **Stephans gesonderte Freigabe** für das Einspielen dokumentiert ist. Die Regel aus 4.1 gilt unverändert: keine Produktionsmigration ohne ausdrückliche Freigabe. Eine Zustimmung wird nie aus einem technischen Commit abgeleitet.

| Migrationen | 1. Datei in `main` | 2. Eingespielt laut Begleitcommit | 3. DB-ID und DB-Hash | 4. Nachher-Prüfung | Freigabe von Stephan zum Einspielen |
|---|---|---|---|---|---|
| 0145–0158 | ja | ja | IDs 149–160 mit Hash bestätigt; IDs von 0145/0146 nicht dokumentiert | dokumentiert für P2 (0147–0150) und P3b (0157/0158); für 0151, 0153, 0155 nicht dokumentiert | Einzelheiten: Anhang A.2 |
| 0159 `finanzintegritaet_schema_drift` (PR #69, Merge `5a4162b`) | ja | **ja** (`9814824`) | **nicht belegt** | **nicht dokumentiert** | **nicht dokumentiert** |
| 0160 `hochzeit_anker` (Grundlage, Paket A2) | ja | **ja** (`9814824`) | **nicht belegt** | **nicht dokumentiert** | **nicht dokumentiert** |
| 0161 `hochzeit_belegschutz` (H7) | ja | **ja** (`9814824`) | **nicht belegt** | **nicht dokumentiert** | **nicht dokumentiert** |
| 0162 `hochzeit_vollstaendigkeit` (Paket B) | ja | **ja** (`9814824`) | **nicht belegt** | **nicht dokumentiert** | **nicht dokumentiert** |
| 0163 `hochzeit_rechte_gates` (Paket C) | ja | **ja** (`9814824`) | **nicht belegt** | **nicht dokumentiert** | **nicht dokumentiert** |
| 0164 `begleitmigration_0164` (`SELECT 1;`) | ja | **ja** (ist die Begleitmigration selbst) | **Live-ID 166 belegt** (Installationsbericht); Hash in diesem Plan noch nicht dokumentiert | – | **nicht dokumentiert** |
| **0165 `stiftungen_p4`** (PR #73, Merge `83a839d`) | ja; Datei auf `main` byte-gleich mit der getesteten | **ja** (`5bda94e`) | **belegt: Live-ID 167, SHA-256 `9b5fc4d0fa1ba375cdc6af3e687dca7538c7041080da7876dae565cc4bd88851`** (Installationsbericht, Live-Journal) | **belegt:** Vorher-Prüfung 28.11.2026, 00:25:12 UTC, 10/10; Nachher-Prüfung 23/23 (Installationsbericht) | **Freigabe zum Einspielen in den Claude vorliegenden Unterlagen nicht gesondert dokumentiert.** Belegt sind die Merge-Freigabe („merge“, 28.11.2026, 01:09 Uhr) und Stephans Angabe zum Publish; beides ist keine Einspiel-Freigabe. Stephan trägt nach, ob er sie erteilt hat |
| 0166 `begleitmigration_0166` (`SELECT 1;`) | ja | **ja** (`5bda94e`) | **belegt: Live-ID 168**, Hash des leeren Begleit-SQL (Installationsbericht) | – | wie 0165 |
| 0167 `begleitmigration_0167` (`SELECT 1;`, von Lovable ergänzt) | ja | **ja** (ist die Begleitmigration selbst) | **belegt: Live-ID 169**, Hash des leeren Begleit-SQL (Installationsbericht) | – | wie 0165 |
| 0168 `restrict_role_lookup` (Lovable `26a88d9`; kein Teil des Wirtschaftsumbaus) | ja | **nicht belegt** (der Commit nennt kein Einspielen; `roadmap.md` vermerkt „Live-Rechte geprüft“) | **nicht belegt** | laut `roadmap.md` geprüft; kein Ergebnisdokument im Repository | **nicht dokumentiert** |

**Einordnung, verbindlich für die Lesart:**
- „Eingespielt laut Begleitcommit“ ist **weder** „DB-seitig vollständig bestätigt“ **noch** „ungeklärt“. Es ist dieselbe Belegstufe, die dieser Plan für 0145–0158 als Stufe 2 führt. Für sie spricht zusätzlich, dass der Commit die Supabase-Typen mit den neuen Datenbankobjekten enthält; solche Typen werden aus dem Datenbankschema erzeugt. Ein Abgleich von ID und Hash ersetzt das nicht.
- **Die Betriebsdokumentation ist insoweit veraltet.** `docs/hochzeitspaket-betrieb.md` („Nichts davon ist eingespielt oder aktiviert“) wurde zuletzt am 27.11.2026 um 09:43 Uhr Europe/Berlin geändert, rund fünf Stunden vor dem Begleitcommit (14:28 Uhr Europe/Berlin). Dasselbe gilt für die Vermerke „NOT released“ in `AGENTS.md`. Weiterhin zutreffend ist: Das Paket ist **nicht aktiviert** (Schalter 2100).
- Die Darstellung „widersprüchlich/ungeklärt“ aus Version 6.4 und der dortige Satz, die Betriebsdokumentation habe Vorrang vor dem Commit, sind damit berichtigt.
- **Freigabe:** Im Repository und in den Unterlagen dieser Konsolidierung findet sich keine ausdrückliche Freigabe von Stephan für das Einspielen von 0159–0164. Sie ist **nicht dokumentiert**, nicht „erteilt“ und nicht „verweigert“. Stephan trägt nach, ob er sie erteilt hat.
- **Mittelbarer Hinweis aus dem P4-Installationsbericht, kein Ersatz für ID und Hash:** In der P4-Vorher-Prüfung entsprachen die Fingerabdrücke von `purchase_guard`, `resource_kontor_at`, `quest_guard` und `princely_task_met` in der echten Datenbank dem Repository-Stand vor 0165. `purchase_guard` wurde zuletzt vom Hochzeitspaket (0162) geändert; sein Live-Stand passt also zu eingespielten Migrationen bis 0164. Für die einzelnen Migrationen 0159–0163 belegt das weder ID noch Hash noch eine Nachher-Prüfung.
- **Nachzuholen (nur lesend; Paket M, verkleinert auf 0159–0164 und 0168):** Live-Journal-Einträge, IDs und Hashes von 0159–0164 ermitteln und dem Journal zuordnen (zuerst aus `live-journal.json` des Installationsberichts, soweit es sie bereits enthält; sonst `drizzle.__drizzle_migrations` lesend); vorhandene paketeigene Nachher-Prüfungen 0159–0163 dokumentieren; für 0168 den tatsächlichen Live-Status anhand von Journal und Hash feststellen. **0165–0167 werden nicht erneut geprüft.** Bereits vorhandene Migrationen nie erneut ausführen. Keine DB-ID aus der Nummernfolge ableiten. Freigaben nur dokumentieren, soweit sie sich belegen lassen; eine Einspiel-Freigabe ist von einer Merge-Freigabe und vom späteren Publish zu unterscheiden.

**Nächste freie Migrationsnummer: 0169.** Ein Paket mit Migration plant 0169 für die Migration und 0170 für die Begleitmigration ein, sofern `main` bis dahin unverändert ist; vor dem Auftrag wird das gegen den dann aktuellen HEAD geprüft. Lovable hat beim Einspielen von P4 eine weitere Begleitmigration (0167) angelegt; damit ist zu rechnen.

**Bekannter Altbefund, nicht neu:** Die Dateien `0070_chat_dedupe.sql`, `0108_referral_any_map.sql` und `0134_encounters_free_without_effect.sql` liegen im Ordner, stehen aber nicht im Journal. Ob ihr Inhalt anderweitig eingespielt wurde, ist **ungeprüft**.

### 3.3 Gebaute Pakete im Kurzüberblick

| Paket | Inhalt (verbindlich umgesetzt) |
|---|---|
| **#53 Gemeinwesen** | Badestube und Beginenhof zählen als Gemeinwesen. Für die Versorgungsstufe zählen alle fünf ohne Obergrenze. Für die Haushaltskapazität gilt die Reihe Kräuterhütte/Heiler/Badestube/Beginenhof 10/10/2,5/2,5 % in beliebiger Reihenfolge; die Bibliothek bleibt mit 10 % außerhalb. Die Badestube halbiert ab `gemeinwesenSince` den Winterzuschlag der Krankheit. Der Hochzeitsrhythmus zählt für alle Hochzeiten vor dem Umschaltzeitpunkt weiterhin nur Kräuterhütte und Heiler (`weddings.ts`, Altregel); das ist nach Stephans Entscheidung bewusst unverändert (11.3). |
| **P1 Ankauf** | Überlauf über der Lagergrenze wird automatisch zu 2 Mark je Holz und 3 Mark je Stein angekauft. Der Erlös geht wie Steuer in die Kasse und verfällt über der Kassengrenze. Eine serverseitige Gutschrift je Dorf und Tag `ankauf:JJJJMMTT` mit negativen Kosten. Nie rückwirkend vor `ankauf_since`. Ankaufzeilen zählen nicht als Kauf für Aufgaben und Erlasse. |
| **F-P2-1** | Raten- und Kontorzeilen von Gemeindebauten zählen nicht als Gebäudekauf, eine Stufe zählt genau einmal über ihre Abschlusszeile. Gilt in Datenbank (0153) und TypeScript (`countsAsBuilding`). |
| **P3a** | Eine Stufendefinition in Datenbank (`civic_stage_defs`) und TypeScript (`CIVIC` in `civic.ts`). Kaufprüfung, Index, Ratenprüfung und Kaufzählung nutzen das allgemeine Muster `(spital\|waage)[1-9][0-9]*`. Die rund 34 hart codierten Stellen aus P2 sind damit aufgelöst. Spital 2 (Krankheit ×0,90), Spital 3 (+1 Holz, +0,5 Stein je Tag), Waage 2 (Lager +100 Holz, +100 Stein). `civic_raise_budget`: Sie bucht zuerst alle offenen Tage mit dem alten Limit nach; das neue Limit gilt ab dem nächsten gebuchten Tag, nur nach oben, höchstens bis zum vollen Kontorpreis. Supabase-Typen sind erneuert. |
| **P3b** | Marktbrunnen Stufe 1–3 mit Material Preis/200 Holz und Preis/300 Stein (20/13, 40/27, 60/40) über `purchase_material`. Fehlendes ergänzt das Kontor bis `kontor_max`. Keine Raten, keine Baustelle, alte Brunnenkäufe unverändert. |
| **T1** | 28 Gebäudetexte je Sprache in acht Sprachen: Tooltip-Werte („+20 Nahrung“ u. ä.) sind entfernt, die echte Wirkung steht vorn, Wirkungen auf die Vorratskammer sind als solche gekennzeichnet. Gemeindebauten, Marktbrunnen, Herberge, Zunftrang-, Titel- und Charta-Texte sind unverändert. |
| **#65** | Das Rang-Zertifikat des Servers rechnet Gebäudeumsetzungen (`building_moves`) mit ein, wie der Client. Steuerberechnung unverändert. |
| **Finanzintegrität (#69, Merge `5a4162b`)** | Migration 0159: Beim Löschen eines Dorfes bleiben die Buchungen anderer Dörfer erhalten (Geschenke, Werbeprämien, Besuche, Beiträge zu Gemeinschaftswerken; die Gegenseite wird leer statt gelöscht) sowie Schema-Drift-Korrekturen. TypeScript: `Referral`, `Visit`, `works`, `sent` vertragen eine fehlende Gegenseite. Entspricht Stephans Entscheidung, historische Finanzbuchungen anderer Spieler bei Dorfaufgabe zu erhalten. |
| **Hochzeitspaket A2/B/C (#70)** | Ende der doppelten Buchführung ab einem Umschaltzeitpunkt: Hochzeiten existieren für das Geld dann nur noch als Belege (`wedding_receipts`), die der vertrauenswürdige Server bucht; die Datenbank rechnet sie nicht mehr selbst. Anker-Fortsetzung (0160), Belegschutz H7 (0161), Vollständigkeitsnachweis und Pending-Regel (0162), Rechte und Client-Gates (0163). Vor dem Umschaltzeitpunkt gilt die Altregel unverändert, von der Datenbank gespiegelt. **Nicht aktiviert** (Schalter 2100); Zielregel H1 offen. |
| **P4 Stiftungen (#73, Merge `83a839d`)** | Stiftungen am Spital- und Waagekomplex nach 4.1: Öffnen (kostenlos, Preis fest = 4 × letzte gebuchte Tagessteuer), Einzahlen (nur Spieleraktion, Betrag frei), Stiften (30 Holz + 20 Stein, Lager über 40/30, Rest zum Kontorpreis). Baustellen-Vorrang (D2), Reservierung (D6), additive Stiftungszeit (D11: 14 Tage je Stufe, höchstens 28 Tage, genau ein Faktor ×0,85). Migration 0165: Tabelle `stift_stages`, `stift_open` / `stift_deposit` / `stift_close` / `stift_overview`, Patches an `purchase_guard`, `resource_kontor_at`, `quest_guard`, `princely_task_met`. Texte in acht Sprachen. **Eingespielt und geprüft** (Live-IDs 167–169, Vorher 10/10, Nachher 23/23; 3.4). **Nicht aktiviert** (Schalter 2100 in allen fünf Welten). |

### 3.4 P4 Stiftungen: Nachweismatrix (Stand 28.11.2026, 09:30 Uhr Europe/Berlin)

**Maßgebliche Grundlage ist der P4-Installationsbericht vom 28.11.2026** (`Samenland_P4_Installationsbericht_2026-11-28.zip` mit `Installationsbericht.md`, JSON-Ergebnissen und `live-journal.json`). Er war bei Version 6.8 nicht berücksichtigt; die dortigen Einträge „nicht belegt“ sind damit berichtigt.

**Quellenlage dieser Fassung:** Die ZIP wurde für Version 7.0 direkt gelesen. Installationsbericht, Live-Journal und Prüfergebnisse bestätigen die hier dokumentierten Eckdaten. Die einzelnen Prüfsummen und Zeitstempel stehen im Bericht; sie werden nicht vollständig dupliziert. Die Nachweise 0165–0167 bleiben abgeschlossen und werden nicht erneut abgefragt.

Jede Zeile ist eine eigene Ebene. **Publish belegt kein Einspielen, Einspielen belegt keine Aktivierung, Tests in einer Testdatenbank belegen keine Abnahme.**

| Ebene | Stand | Beleg | Offen / Grenze |
|---|---|---|---|
| **Code gemergt** | **belegt** | PR [#73](https://github.com/retrogames23/samenland/pull/73), gemergt am 28.11.2026, 00:09 UTC, Merge-Commit `83a839d`; Inhalt gleich dem geprüften Stand `aad4caf`. | – |
| **Freigabe zum Merge** | **belegt** | Stephans Anweisung „merge“ vom 28.11.2026, 01:09 Uhr Europe/Berlin. | – |
| **Zieldatenbank** | **belegt** | Datenbank `postgres`, OID 5, PostgreSQL 17.11 (Installationsbericht). | – |
| **Vorher-Prüfung** | **belegt** | 28.11.2026, 00:25:12 UTC: **10 von 10** Prüfungen bestanden; die Fingerabdrücke der vier Bestandsfunktionen entsprechen dem Stand vor 0165 (Installationsbericht). | – |
| **Migration 0165 eingespielt** | **belegt** | Live-Journal: **Live-ID 167**, SHA-256 `9b5fc4d0fa1ba375cdc6af3e687dca7538c7041080da7876dae565cc4bd88851` – gleich der Datei auf `main` und der getesteten Datei. | – |
| **Begleitmigrationen 0166 und 0167** | **belegt** | Live-Journal: **Live-ID 168** und **169**, jeweils Hash des leeren Begleit-SQL. (Zum Vergleich: 0164 = Live-ID 166.) | – |
| **Nachher-Prüfung** | **belegt** | **23 von 23** Prüfungen bestanden (Installationsbericht). | Die SQL-Blöcke wurden **einzeln lesend ausgeführt, nicht innerhalb einer einzigen durchgehenden READ-ONLY-Transaktion** (Abschnitt 6 des Berichts). Zwischen den Blöcken können sich Live-Daten bewegt haben; die Blöcke sind einzeln, nicht als ein gemeinsamer Zeitpunkt belegt. |
| **Gepatchte Bestandsfunktionen** | **belegt** | `purchase_guard`, `resource_kontor_at`, `quest_guard` und `princely_task_met` entsprechen **exakt den erwarteten Funktionskörpern**. | – |
| **Neue Funktionen** | **belegt** | **13 neue Funktionskörper stimmen bytegenau.** | – |
| **Übrige Bestandsfunktionen** | **belegt** | **Acht weitere geprüfte Bestandsfunktionen** sind in Fingerabdruck und Eigenschaften unverändert. | Gilt für die acht geprüften Funktionen, nicht für alle Funktionen der Datenbank. |
| **Datenintegrität** | **bestätigt für die dokumentierten Kennzahlen** | Vor und nach der Installation unverändert: **211 Seeds**, Käufe, Steuerbelege, Rohstoff-Ledger, Kassenstände und Kontorpreise; vollständige Werte und Prüfsummen im Bericht. | Der Nachweis reicht so weit wie die Kennzahlen des Berichts; er ist kein Vollvergleich aller Tabellen. Methodische Grenze wie bei der Nachher-Prüfung (einzelne Blöcke). |
| **Keine Stiftungsdaten** | **belegt** | `stift_stages` ist leer; es gibt keine Stiftungs-Kaufzeilen. | – |
| **Aktivierung** | **nicht aktiviert – belegt** | `stift_since` steht in **allen fünf Welten** (`lab`, `europe`, `us-west`, `us-east`, `asia`) auf 04.01.2100 (Installationsbericht). Im Repository: `STIFT_SINCE = Date.UTC(2100, 0, 4)`; keine spätere Migration ändert den Schalter. | D7 bleibt offen; eine Lab-Aktivierung ist ein eigener Schritt (2b). |
| **Berechtigungen** | **belegt, mit einem Befund** | Rechte der neuen Objekte laut Nachher-Prüfung wie vorgesehen. | **Berechtigungsbefund:** Die interne Rolle `sandbox_exec` besitzt durch Default-Grants **SELECT und INSERT auf `stift_stages`** und **BYPASSRLS = true**. Der Bericht weist das als zusätzlichen internen Grant aus. **Nicht eigenmächtig ändern;** als Befund dokumentiert und für die Sicherheitsprüfung vorgemerkt (Abschnitt 9). |
| **Freigabe zum Einspielen** | **in den Claude vorliegenden Unterlagen nicht gesondert dokumentiert** | Belegt sind die Merge-Freigabe und Stephans Angabe zum Publish. Beides ist keine Einspiel-Freigabe. | Stephan trägt nach, ob er das Einspielen gesondert freigegeben hat. Nichts wird daraus abgeleitet. |
| **Client veröffentlicht** | **Angabe von Stephan** | Stephan hat **nach Erstellung des Installationsberichts** über Lovable veröffentlicht (28.11.2026). | Ein Deployment-SHA ist nicht verfügbar (das Hosting liefert keinen) und wird nicht behauptet. Welcher Commit live ist, ist damit nicht unabhängig belegt. |
| **Funktion im veröffentlichten Stand** | **vorhanden, aber abgeschaltet** | Der Client fragt vor dem Schalterdatum nichts ab und zeigt keine Stiftungskarte; die Datenbankfunktionen lehnen vor dem Schalter ab. | Sichtbar und prüfbar wird P4 erst mit einer Lab-Aktivierung. |
| **21 Regeltests (K1–K9, S1–S5, H-G1–H-G7)** | **in der PostgreSQL-Testdatenbank ausgeführt und bestanden – eigener Nachweis** | 27.11.2026, 23:37 UTC und 28.11.2026, 00:00 UTC, Commit `aad4caf`; Tabelle im PR #73. | **Nicht mit den 23 Live-Nachprüfungen gleichzusetzen:** Die Tests zeigen die Regeln, die Nachprüfung die Installation. Die Tests liefen auf PostgreSQL 16, die echte Datenbank ist 17.11. H-G7: Dauer durch den Testaufbau vorgegeben. |
| **Spielablauf (spielerische Abnahme)** | **offen** | – | Regulärer Ablauf mit einem echten Lab-Dorf; setzt eine Lab-Aktivierung voraus (Schritt 2b). |
| **Visuelle Abnahme** | **offen** | Stiftungskarte nur im Komponententest geprüft. | Sichtprüfung auf Desktop und Mobil; setzt eine Lab-Aktivierung voraus (Schritt 2b). |
| **Statusdokumentation im Repository** | **veraltet** | `docs/p4-stiftungen.md` („nicht gemergt, nicht eingespielt“) und der P4-Eintrag in `AGENTS.md` („NOT merged/applied/active“) stammen vom Branch-Stand vor dem Merge. Zutreffend bleibt „nicht aktiv“. | Berichtigung in Paket M (Dokumentations-PR). |

**Folge für die Arbeit:** Die P4-Installationsnachweise sind vollständig. **Sie werden nicht erneut bearbeitet:** 0165–0167 werden weder erneut geprüft noch ausgeführt, `docs/sql/0165/02_nachher.sql` und `03_fingerprints.sql` laufen nicht noch einmal. Offen sind für P4 allein die Lab-Aktivierung mit Spielablauf und visueller Abnahme (Schritt 2b), die Berichtigung der Statusdokumentation (Paket M) und der Berechtigungsbefund zu `sandbox_exec` (Sicherheitsprüfung).

**Feststellungen aus der P4-Umsetzung, nicht behoben (keine P4-Fehler):**
- `civic.pg.test.ts` und `resources.pg.test.ts` hängen an der Uhrzeit: am 27.11. um 23:35 UTC 5 bzw. 1 Fehlschlag, am 28.11. um 00:00 UTC 0 bzw. 7 – auf unverändertem `main` und auf dem P4-Stand identisch.
- Die Schnappschuss-Hilfe in `paket-b.pg.test.ts`, `paket-c.pg.test.ts` und `finanzintegritaet-0159.pg.test.ts` liest bei Tabellen mit einer Spalte `x` (`purchases`, `building_moves`) diese Spalte statt der Zeile. „Nichts wurde gebucht“ ist dort für Kaufzeilen nicht wirklich geprüft.

### 3.5 Monument-Preisprogression: Robustheitsprüfung vom 28.11.2026 (Auswertung bis zur Hansestadt)

**Quelle:** `Samenland_Preisprogression_Robustheit_2026-11-28.zip` mit `Samenland_Preisprogression_Robustheit_Abschlussbericht_2026-11-28.md`, `Robustheit_Laeufe_2026-11-28.csv`, `simulation-scratch.patch` und `preis2.ts`. Offline-Simulation auf lokalem Scratch-Zweig; **kein PR, keine Änderung an Spielcode, Preisen, Regeln, Datenbank oder Live-System**. Der Bericht rechnet 55 neue Läufe zusätzlich zu 64 früheren Läufen. Die Aussagen sind Modellresultate mit den in Abschnitt 9 des Abschlussberichts genannten Grenzen, keine Live-Messungen.

**Empfehlung des Abschlussberichts: Variante F.** Der Bericht enthält auch die Rang-5-Oper; diese gehört bereits zur separaten Hansestadt-Spielphase und ist deshalb nicht Teil der Preisentscheidung dieses Masterplans. Für die Vollständigkeit der Quelle ist die gesamte F-Preistabelle wiedergegeben:

| Bau | Stufenpreise F (Mark) | Summe je Bau (Mark) |
|---|---:|---:|
| Glockenturm | 400 / 500 / 600 / 700 | 2.200 |
| Wegmonumente (Erntehalle, Zunftturm, Leuchtturm) | 4.500 / 6.000 / 7.500 | 18.000 |
| Theater | 5.000 / 7.000 / 9.000 | 21.000 |
| Dom | 28.000 / 35.000 / 42.000 / 49.000 / 56.000 | 210.000 |
| Universität | 24.500 / 31.500 / 38.500 / 45.500 | 140.000 |
| Börse | 24.500 / 31.500 / 38.500 / 45.500 | 140.000 |
| Orangerie | 17.500 / 24.500 / 31.500 | 73.500 |
| Oper | 240.000 / 300.000 / 360.000 / 420.000 | 1.320.000 |
| **Summe je Stadt** | | **1.924.700** |

Die Gesamtsumme von 1.924.700 Mark bezieht sich auf die vollständige F-Leiter einschließlich Oper (Rang 5) und ist **keine Kostensumme für die laufende Spielphase bis Hansestadt**. **Zusatzempfehlung des Berichts, nicht eigens simuliert:** Leuchtturm-Stufe 1 soll bei 450 Mark bleiben, weil sie den Seeweg freischaltet. Gegenüber dem rechnerischen Stufenpreis 4.500 Mark reduziert das die vollständige F-Summe einschließlich Oper um 4.050 Mark auf 1.920.650 Mark.

F ist im Abschlussbericht definiert als: Glockenturm heutige Preise (×1), übrige Kleinstadt-Monumente ×10, Handelsstadt-Monumente ×35 und Oper ×200. **Für den vorliegenden Wirtschaftsumbau ist nur die Preisleiter bis Rang 4 relevant; die Oper (Rang 5) wird nicht bewertet und nicht entschieden.** Jagdhütte, Alltags- und Versorgungsgebäude, Truhen und Gemeindebauten werden in F nicht verteuert.

**Ergebnis und Grenzen – maßgeblich ist der Phasenübergang zur Hansestadt:**
- **Hansestadt:** In den Läufen der Robustheitsprüfung wird die Hansestadt in allen Varianten zwischen Tag 480 und 500 erreicht. Die Preisvarianten blockieren den Weg bis zur Hansestadt in den getesteten Profilen nicht.
- **Dom in Variante F:** K1/Bestfall: Tag 397; K2/realistisch: Tag 377. In den vorsichtigen und seltenen Profilen liegt die Fertigstellung erst an Tag 694 bzw. 673 – also nach dem Hansestadt-Übergang um Tag 490. Das zeigt, dass diese optionalen Monumentstufen bei zurückhaltendem Login nicht zwingend vor dem Phasenwechsel fertig werden. Der Bericht weist nicht aus, dass ihre Fertigstellung Voraussetzung für die Hansestadt wäre; sie wird daher hier nicht als solche behandelt.
- **Nicht relevante Fortsetzung der Läufe:** Oper-Fertigstellung an Tag 1.045–1.129, Geldverluste im vierten Jahr und die erneute Sättigung nach Fertigstellung aller Monumente betreffen Zeiträume nach dem Erreichen der Hansestadt. Sie werden für diesen Wirtschaftsumbau nicht als Ziel, Problem oder Abnahmekriterium verwendet.
- **Truhen-/Login-Befund:** Die Truhe mit maximal 25.000 Mark begrenzt seltene Logins. Die 7- und 14-Tage-Profile verlieren in den langen Berichtsläufen mehr Geld bzw. schließen einzelne Monumente später ab. Für eine Bewertung der Phase bis Hansestadt fehlen im Bericht jedoch separate Verlust- und Kassenwerte exakt zum Tag des Phasenübergangs; aus den Vierjahreswerten wird dafür kein Schluss gezogen.
- **Baukasse (Vorschlag, nicht simuliert):** ein Anteil der Tagessteuer soll ohne Login automatisch der aktuell offenen Monumentstufe gutgeschrieben werden. Sie könnte den Login-Engpass abmildern. Höhe, Priorisierung, Abbruch/Wechsel, Rückzahlung und Zusammenspiel mit der bewussten Spielerzahlung sind nicht spezifiziert oder geprüft. Sie ist keine beschlossene Voraussetzung für das Erreichen der Hansestadt.
- **Ratenzahlung:** Für die Preisleiter F erforderlich, da viele Stufen über der größten Truhe liegen. Vorgeschlagen wird eine Teilzahlung in beliebigen Beträgen je Stufe.
- **Material:** nicht mit den Monumentpreisen mitskalieren. Im vollständigen Acht-Bauten-Modell einschließlich Oper würde die Kopplung an die neuen Geldpreise den Materialbedarf auf rund 22.369 Holz und 14.908 Stein erhöhen; über 85 % müssten im Kontor gekauft werden, mit rund 11 % Preisaufschlag. Die Empfehlung des Berichts lautet, den Materialbedarf an heutigen Basispreisen einzufrieren (rund 700 Holz und 470 Stein für alle acht Bauten einschließlich Oper). Ein separater Gesamtwert nur bis Hansestadt liegt nicht vor. Das Materialmodell ist als Empfehlung dokumentiert, nicht umgesetzt.
- **Wirkung der Bauten:** Die Kleinstadt-Monumente wirken zusammen; einzeln ist ihre Wirkung kaum messbar. In der Handelsstadt-Phase zeigt die Simulation messbare Einnahmen-/Bevölkerungswirkung vor allem für die Börse. Dom, Universität und Orangerie liegen im Modell unter 0,03 %; das ist kein Beleg für Wirkungslosigkeit: Die Krankheitswirkung von Dom/Orangerie ist bei gut versorgten Städten mit Krankheitsrisiko 0 nicht sichtbar, Lehrer und Bote der Universität werden nicht als Wachstum abgebildet. Diese Wirkungen müssen vor einer Preisfreigabe fachlich bewertet werden.
- **Bestandsschutz (Vorschlag, nicht simuliert):** gekaufte Stufen bleiben erhalten; ein begonnenes Monument (mindestens eine Stufe vor dem Stichtag) wird zu alten Preisen fertiggestellt; neue Preise gelten nur für noch nicht begonnene Monumente. Betroffene Bestandsstädte sind vorab zu zählen.

**Nicht Bestandteil der Simulation:** Leuchtturm-Stufe-1-Ausnahme, Baukasse, Übergangsschutz bestehender Spielstände. Eine wiederkehrende Senke nach Fertigstellung gehört zur separaten Hansestadt-Spielphase und ist kein Gegenstand dieses Wirtschaftsumbaus. Diese Punkte dürfen nicht als nachgewiesene Eigenschaften der Variante F bezeichnet werden. Der lokale Scratch-Patch (`simulation-scratch.patch`) und `preis2.ts` sind Simulationswerkzeuge und dürfen nicht ungeprüft in den Spielcode übernommen werden.

**Status:** Analyse abgeschlossen; Empfehlung F für die Preisleiter bis Rang 4 liegt vor; **D15 offen**. Bis zur ausdrücklichen Entscheidung von Stephan bleiben die derzeitigen Monumentpreise in Code und Live unverändert. Eine Zustimmung zur Analyse oder die Aufnahme in diesen Masterplan ist keine Freigabe zur Umsetzung. **[Überholt in Version 7.2: D15 ist entschieden und umgesetzt, siehe 3.0 und 4.2.]**

---

## 4. Entscheidungen

### 4.1 Verbindlich beschlossen

**Wirtschaftswerte** (Spezifikation, unverändert):
- Bauten und Ausbau: Holz Preis/20, Stein Preis/30 ab 500 Mark.
- A1: Denkmäler, Titel, Gildenränge Holz Preis/40, Stein Preis/60 ab 500 Mark; Truhen materialfrei.
- Kontor-Grundpreis 4 / 6 Mark, Küste ×0,9; liefert nur in einen Kauf.
- Gemeindebauten und Marktbrunnen: Material Preis/200 Holz und Preis/300 Stein.
- Kontingent 4 Holz und 3 Stein je Tag, höchstens 30 Tage angespart.
- Ankauf 50 % des Kontor-Grundpreises (2 Mark Holz, 3 Mark Stein), nur Überlauf über der Lagergrenze, ohne Standort- oder Waagefaktor. **Umgesetzt (P1).**

**Gemeindebauten** (umgesetzt in P2 und P3a):

| Stufe | Name | Preis | Bautage | Holz / Stein | Wirkung | Freischaltung |
|---|---|---|---|---|---|---|
| Spital 1 | Krankensaal | 10.000 | 21 | 50 / 33 | Krankheitsrisiko ×0,85 | ab Dorf (Rang-Zertifikat ≥ 2) |
| Spital 2 | Kapelle | 18.000 | 35 | 90 / 60 | Krankheitsrisiko zusätzlich ×0,90 (mit Spital 1 ×0,765) – **D1, entschieden** | ab Kleinstadt (≥ 3), nach Spital 1 |
| Spital 3 | Wirtschaftshof | 22.000 | 42 | 110 / 73 | +1 Holz und +0,5 Stein je Tag | ab Kleinstadt (≥ 3), nach Spital 2; ausdrücklich nicht erst ab Handelsstadt |
| Waage 1 | Waagehaus | 12.000 | 14 | 60 / 40 | alle Kontorpreise ×0,85 | ab Dorf (≥ 2) |
| Waage 2 | Tretradkran | 18.000 | 21 | 90 / 60 | Lager +100 Holz und +100 Stein | ab Kleinstadt (≥ 3), nach Waage 1 |

- Eine Baustelle je Dorf zur Zeit.
- Kontorbudget: Es ist eine reine Obergrenze und wird nie vorab bezahlt. Der Besitzer darf es nachträglich erhöhen, nur nach oben und höchstens bis zum vollen Kontorpreis. Zuerst werden alle offenen Tage mit dem alten Limit nachgebucht; das neue Limit gilt erst ab dem nächsten Tag. Keine Rückwirkung.
- Raten für den Baupreis sind frei wählbar.
- Material kommt aus dem Lager über der Rücklage (40 Holz, 30 Stein) und aus dem angesparten Kontingent. Fehlendes ergänzt das Kontor nur innerhalb des Budgets.
- Wirkungen gelten erst ab Fertigstellung (Abschlusszeile), Produktion und Lager ab dem folgenden Tag, nie rückwirkend.

**D2/P4-Entscheidungen vom 27.11.2026 (Stephan; Designentscheidungen, umgesetzt in P4 / PR #73, nicht aktiviert):**

| Punkt | Entscheidung |
|---|---|
| **D2** | **Variante B „Baustellen-Vorrang“:** Solange ein Gemeindebau geöffnet, aber noch nicht voll bezahlt ist, nehmen Stiftungen kein Geld an. Die 75-%-Kassenregel (Variante C) und „keine Sperre“ (Variante A) sind damit nicht gewählt. |
| **D6** | **Ein gemeinsames Lager und ein gemeinsames Kontingent für Gemeindebauten und Stiftungen, mit Reservierung für die offene Gemeindebaustelle; Stiftungen nutzen nur den verbleibenden Anteil.** **Endbedingung (entschieden 21:13 Uhr): Die Reservierung endet bei vollständiger Materialversorgung der offenen Gemeindebaustelle.** Reserviert ist ihr noch fehlender Materialbedarf; danach steht das Kontingent den Stiftungen offen, auch während der Bautage. |
| **D10a** | **Nein.** Gemeindebau-Stufen werden nicht zusätzlich als Gemeinwerk (`PROSPER_WORKS`) angerechnet. |
| **„Bau“** | Ein Bau im Sinne der Stiftungsregel ist der physische Spital- bzw. Waagekomplex nach G0. Die Ausbaustufen sind keine eigenständigen Bauten für die Wochenbegrenzung. |
| **Zahlungsweise** | Stiftungszahlungen erfolgen ausschließlich durch eine bewusste Spieleraktion; der Spieler bestimmt den Betrag. Keine automatische Abbuchung beim Login oder im Tageslauf. |
| **Sichtbarkeit** | Das UI erklärt verständlich und sichtbar, warum eine Stiftung gerade nicht bezahlt werden kann. |

**Drei weitere ausdrückliche Entscheidungen von Stephan vom 27.11.2026, 21:13 Uhr:**

| Punkt | Entscheidung |
|---|---|
| **D11** | **Stiftungszeit.** Jede abgeschlossene Stiftungsstufe gibt ihrem Bau **14 Tage** Stiftungszeit. Während der Stiftungszeit gilt ein zusätzlicher Wirkungsfaktor **×0,85**: am Spital auf das Krankheitsrisiko, an der Waage auf die Kontorpreise. Der Vorrat beträgt **höchstens 28 Tage**; eine neue Stufe lässt sich nur öffnen, wenn **höchstens 14 Tage** Stiftungszeit übrig sind. Die Wirkung ist an oder aus; weitere Stufen verlängern, sie verstärken nicht. Die Alternative „Dauerstufen“ ist nicht gewählt. |
| **D6-Endbedingung** | Die Reservierung endet **bei vollständiger Materialversorgung** der offenen Gemeindebaustelle. Die Auslegung „erst bei baulicher Fertigstellung“ ist nicht gewählt. |
| **[V]-Regeln** | **Alle** mit [V] gekennzeichneten Regeln der folgenden Tabelle sind bestätigt. |

**P4 Stiftungen – Grundwerte und Regeln (umgesetzt in PR #73, nicht aktiviert; Festlegungen der Umsetzung in `docs/p4-stiftungen.md`).** Drei Herkunftsstufen: **[Spez]** Wert der Spezifikation, gilt unverändert; **[E]** Entscheidung von Stephan vom 27.11.2026; **[V]** Regel aus der Abschlussvorlage P4, von Stephan am 27.11.2026 (21:13 Uhr) **ausdrücklich bestätigt**; **[E2]** Entscheidung von Stephan vom 27.11.2026, 21:13 Uhr (D11, D6-Endbedingung). Alle Zeilen dieser Tabelle sind damit verbindlich.

| Gegenstand | Wert / Regel | Herkunft |
|---|---|---|
| Wo | an einem fertigen Bau (Spital- oder Waagekomplex); höchstens zwei Bauten je Dorf | [Spez], [E] |
| Stiftbar ab | sobald Stufe 1 des Baus steht | [V] |
| Preis einer Stufe | 4 × Tagessteuer beim Öffnen | [Spez] |
| Preisfestlegung | fest ab dem Öffnen (4 × letzte gebuchte Tagessteuer); spätere Steueränderungen ändern ihn nicht; das Öffnen selbst kostet nichts | [V] |
| Material je Stufe | 30 Holz und 20 Stein | [Spez] |
| Materialquelle | Lager und Kontingent, gemeinsam mit den Gemeindebauten; der fehlende Materialbedarf der offenen Gemeindebaustelle ist reserviert, bis ihr Material vollständig ist (D6) | [Spez], [E], [E2] |
| Lager-Rücklage | 40 Holz / 30 Stein gelten auch für Stiftungen | [V] |
| Takt | höchstens eine Stufe je Bau und Woche | [Spez], [E] |
| Messung des Takts | mindestens 7 Tage zwischen zwei Öffnungen am selben Bau; nur eine offene Stufe je Bau | [V] |
| Öffnen und Vorrat | eine neue Stufe nur bei höchstens 14 Tagen verbleibender Stiftungszeit; Vorrat höchstens 28 Tage | [E2] |
| Zahlung | ansparbar: beliebig viele Einzahlungen, jede eine Spieleraktion, Betrag frei | [Spez], [E] |
| Grenzen einer Einzahlung | mindestens 1 Mark, höchstens der offene Rest und der Kassenstand; endgültig, keine Rückzahlung | [V] |
| Baustellen-Vorrang | keine Stiftungszahlung, solange ein Gemeindebau geöffnet und nicht voll bezahlt ist | [E] |
| Umfang des Vorrangs | sperrt Öffnen, Einzahlen und den Kontoranteil des Abschlusses; endet mit der letzten Rate des Gemeindebaus, nicht erst mit dessen Fertigstellung | [V] |
| Abschluss („Stiften“) | eigene Spieleraktion, sobald voll bezahlt: nimmt das Material zuerst aus dem Lager über der Rücklage, den Rest aus dem freien Kontingent zum Kontorpreis; Menge und Kontorbetrag stehen vor der Bestätigung im Dialog und werden im selben Klick bezahlt; reicht das Material nicht, geschieht nichts | [V], folgt aus [E] „keine automatische Abbuchung“ |
| Material-Vorrang | Gemeindebauten vor Stiftungen | [Spez] |
| Bezahlte, nicht abgeschlossene Stufe | verfällt nicht; blockiert nur ihren eigenen Bau | [V] |
| **Wirkung einer Stufe** | **Stiftungszeit:** +14 Tage für diesen Bau, beginnend mit dem Abschluss bzw. am Ende der laufenden Stiftungszeit; währenddessen Spital: Krankheitsrisiko zusätzlich ×0,85, Waage: Kontorpreise zusätzlich ×0,85 | [E2] |
| Zahl der Stufen / Obergrenze | keine Obergrenze der Stufenzahl; begrenzt sind der Vorrat (28 Tage) und der Takt, die Wirkung selbst ist an oder aus | [E2] |

- **Es gibt keine feste Stufenliste und keinen festen Markpreis.** Der Preis folgt der Tagessteuer. Modellwerte der Vorlagen (keine Festlegung): Dorf rund 600–5.500 Mark je Stufe, Kleinstadt 3.800–16.100, Handelsstadt 10.100–19.800. Weil der Preis über der Kassengrenze liegen kann (Dorf bis rund 5.500 Mark bei Kasse 4.000), sind Einzahlungen in Raten nötig.
- Die Wirkung, ihre Laufzeit und ihre Begrenzung sind mit D11 entschieden. Die Texte nennen die Wirkung in ihrer wirklichen Größe (Abschnitt 5.5, Abschnitt 8).
- **Status (in Version 6.9 berichtigt):** Alle Designentscheidungen für P4 liegen vor. P4 ist implementiert und gemergt (PR #73, `83a839d`); die Migrationen 0165–0167 sind eingespielt und geprüft (3.4). P4 ist **nicht aktiviert**; für eine Aktivierung gibt es keine Freigabe.

**D1 (entschieden, Stephan):**
- Spital 2 multipliziert das gesamte Krankheitsrisiko zusätzlich mit 0,90.
- Stephan hat D1 am 25.11.2026 ausdrücklich als abgeschlossen bestätigt („keine Änderung der Wirkung von Spital 2“).
- Die Entscheidungsvorlage vom 25.11.2026 dokumentiert Rechnung und Begründung: ganzjährig wirksam, konsistent mit Spital 1, ohne Stapelprobleme.
- Die geprüften Alternativen ×0,85 und „Winterzuschlag halbieren“ werden nicht weiterverfolgt.
- Die Wirkung ist klein: Kleinstadt mit Kräuterhütte, Heiler und Spital 1 im Sommer 1,59 → 1,43 %, im Winter 2,39 → 2,15 %. Sie darf nur klein und genau beschrieben werden.

**Marktbrunnen** (Stephan; P3b umgesetzt):
- Bleibt ab Handelsstadt.
- Der Marktbrunnen ist **Versorgungsinfrastruktur**. Er ist **kein** Träger einer höheren Ankaufquote und wird dafür nicht umgewidmet.
- Seine beschlossenen und umgesetzten Funktionen bleiben unangetastet:
  - Stufe 1 halbiert die Brandfläche im Marktkern.
  - Stufe 2 löscht 25 % schneller.
  - Stufe 3 hat derzeit nur das Nachtlicht, ohne spielmechanische Wirkung (D5). **[Überholt in Version 7.2: D5 entschieden – ¼ Versorgungsbau in der Haushaltskapazität, 4.2.]**
- Material nach Variante A (P3b): beim Kauf über `purchase_material` mit Preis/200 Holz und Preis/300 Stein (20/13, 40/27, 60/40). Fehlendes ergänzt das Kontor bis `kontor_max`. Keine Raten, keine Baustelle. Alte Brunnenkäufe unverändert.
- Laut E1 (Stephan) soll der Brunnen langfristig eine **eigene Versorgungsfunktion** in einem eigenen, späteren Paket erhalten. Ihr Inhalt ist **nicht** entschieden (D5). **[Überholt in Version 7.2: D5 entschieden, 4.2.]**

**Reihenfolge** (erfüllt): P1 vor P3a; Spital 3 erst, wenn Überlauf nicht mehr verfällt.

**Gestrichen:**
- **Bau-Rücklage 8.000 Mark** als eigenständige Mechanik.
- **Stegzimmerei**; sie wird nicht wieder als Standardlösung vorgeschlagen.
- **Neu in 6.8: Einmaliger kostenloser Umzug isolierter Dörfer (D3)** einschließlich Machbarkeitsprüfung, Entscheidung, Umsetzung und Migration. Entscheidung von Stephan: Dörfer können und sollen nicht umziehen. Keine Ersatzmechanik (Abschnitt 6).
- Vorfertigung, Ausbau-2-Wirkungen und zusätzlicher Handelsbonus im Dorf (aus Version 5).
- **Neu in 6.2:** „Marktbrunnen 2: Ankaufquote 75 %“.

**Gemeinwesen:** Die Fassung von PR #53 ist mit dem Merge verbindlich. Sie ersetzt „Obergrenze 2“ aus Version 5.

**G0 (Kartenplatz und Ausbaustufen, von Stephan entschieden):**
- Variante 1: Spieler wählt beim Öffnen den Kartenplatz; es wird ein echter 1×1-Kachelanspruch gespeichert.
- Modell A: Spital und Waage sind jeweils ein wachsender Komplex mit einem Standort pro Kette, keine fünf getrennten Gebäude.
- Beide beanspruchen 1×1; keine 2×2-Ausweichlösung. Keine automatische Platzierung und kein Overlay.
- Technische Ausgestaltung: serverseitiges, kurzlebiges Platzierungszertifikat (auth.uid, Realm, Dorf, Kette, x/y, Zeit), einmalige atomare Einlösung beim Öffnen; die endgültige technische Umsetzung bleibt separat zu implementieren und zu prüfen.
- Diese Entscheidung ersetzt die offene Variantenfrage in 7.2. Sie ist keine Freigabe für Implementierung, Migration oder Grafik-Integration.

**Produktanforderungen** (unverändert verbindlich):
- Gründungswarnung bei isoliertem Standort (Version 5, 11.2).
- ~~Einmaliger kostenloser Umzug für am Umstellungsstichtag isolierte Dörfer (Version 5, 11.3).~~ **Gestrichen (Stephan; in Version 6.8 nachgetragen, Abschnitt 6).**
- Entscheidungen und Gegenwert (Abschnitt 8).
- Visuelle Abnahme (Abschnitt 7).

**Arbeitsregeln** (unverändert, ergänzt um die Dateiregel):
- Nie eine eigene Verbindung zur Live- oder Produktionsdatenbank, nie Zugangsdaten aus dem Repository.
- Kein Merge, kein Publish, keine Produktionsmigration ohne Stephans ausdrückliche Freigabe. Publish nur durch Stephan über Lovable.
- Keine Eingriffe in Live-Spielerdaten, öffentliche Welten oder Testdaten. Keine künstlichen Käufe und keine Rangmanipulation.
- Eigener Branch und PR je Paket, nie direkt auf `main`. Gepushte Historie nicht umschreiben.
- Vor jedem Einspielen ein reines Lese-Prüfpaket (`BEGIN TRANSACTION READ ONLY … ROLLBACK`). Jede Migration mit leerer Begleitmigration einplanen.
- Gezielte Tests statt voller Testsuite, außer auf ausdrücklichen Wunsch.
- Mehrere Lieferdateien immer als ein ZIP.

**Parallele Entwicklungsarbeiten:**
- Die P1-bezogenen Regeln aus Version 6.1 sind erfüllt.
- Allgemein gilt weiter: **Pro kritischer Mechanik arbeitet nur eine Instanz gleichzeitig.** Kritisch sind mindestens:
  - Kassen- und Ledgerbuchungen (`purchases`, `purchase_guard`, `village_balance`).
  - Rohstoffbuchungen (`resource_refresh_at`, `purchase_material`, Kontor, Kontingent, Ankauf).
  - Gemeindebauten (`civic_*`).
  - Krankheit (`sickness.ts`).
  - Steuer und Bewohnerzahl.
  - Migrationsfolge (`drizzle/migrations`, Journal).
- Vor jedem parallelen Auftrag werden abgeglichen und festgehalten:
  - Branch und Basis-Commit.
  - Betroffene Dateien und Datenbankobjekte.
  - Die geplante Migrationsnummer.
- Bei einer Überschneidung wartet der spätere Auftrag.

### 4.2 Entscheidungsregister

**Offene Entscheidungen** (alle Zeilen dieser Tabelle sind **nicht entschieden**; Empfehlungen sind keine Beschlüsse. Seit Version 7.2 entschieden und nach unten verschoben: D5, D15):

| Nr. | Frage | Stand | Muss entschieden sein vor |
|---|---|---|---|
| **D4** | Weitere Gemeindebauten des Simulationskatalogs (Schule, Mauer, Kai, Jürgenhospital, Zeughaus) | Nicht entschieden. Vorschläge aus Audit und Zweitbewertung vom 25.11. (z. B. Jürgenhospital und Rüsthaus redundant, Hafenkai nur mit gleichwertigem Binnen-Gegenstück) sind **keine** Entscheidung. Ohne festgelegte Wirkung wird nichts gebaut. | gezielte Validierung vor P6 |
| **D7** | Öffentliche Stichtage | Ein gemeinsamer Umstellungsstichtag oder ein früherer eigener Stichtag für die Gemeinwesen (Code vermerkt 30.11. oder 7.12.2026). Betroffen sind auch `ankauf_since` und `resources_since`. Öffentlich stehen diese weiter auf 2100. **Für D15 ist der öffentliche Stichtag entschieden und gesetzt** (01.12.2026, 00:00 UTC); die Küstenform gilt seit 30.11.2026. | vor einer öffentlichen Aktivierung, spätestens P6 |
| **D8** | Releaseschnitt: Ist P4 (Stiftungen) Voraussetzung für P6? | Bis zu einer Entscheidung gilt P1–P4 vor P6. | Planung P6 |
| **D9** | **P3c: höhere Ankaufquote** | **Offene Design- und Wirtschaftlichkeitsentscheidung**, siehe 4.3. Kein Implementierungsauftrag. Empfehlung der Zweitbewertung (keine Entscheidung): bis nach P4 und P6 zurückstellen. | vor jeder Umsetzung von P3c; Voraussetzung ist das Gesamt-Audit. Kein Releaseblocker, solange Stephan P3c nicht ausdrücklich zum Releasebestandteil erklärt. |
| **D10b** | **K1/K2:** Rechenwirkung für Windmühlenreihe, Hammerwerk und die Ausbaustufen? | **Offen.** Im Code gibt es keine Rechenwirkung: Beide Bauten (je 700 Mark) haben Arbeiter und einen Aufgabenzähler; die Beschreibungen versprechen nichts Weiteres. Eine mit PR #87 zunächst eingebaute Anrechnung als Bürgerwerk wurde auf Stephans Anweisung vom 30.11.2026 wieder entfernt; der PR entscheidet D10b ausdrücklich nicht. **Die Entscheidung ist mit dem Gegenwert-Grundsatz (`AGENTS.md`) abzugleichen:** Ob Arbeiter und Aufgabenzähler ein angemessener Gegenwert für 700 Mark sind, ist nicht bewertet. Kandidaten (keine Entscheidung): je ein Bürgerwerk (Audit K1; in der Simulation ohne messbare Wirkung auf den Aufstieg) oder keine Wirkung (Zweitbewertung). | P6 |
| **D14** | **Aufbewahrung von Hochzeitsbelegen bei Dorf-Löschung:** Sollen Belege, Vollständigkeitsnachweis und Quarantäne-Datensatz eines gelöschten Dorfes erhalten bleiben (Archiv), oder ist der Verlust durch CASCADE hinzunehmen? | **Offen.** Heute bewusst CASCADE ohne Archiv; laut `docs/hochzeitspaket.md` „offen bleibt nur die Aufbewahrung bei Dorf-Löschung“. | vor der Aktivierung des Hochzeitspakets (Umschaltzeitpunkt) |
| **H1** | Hochzeitspaket: Zielregel des Hochzeitsrhythmus (Dom, Universität, Klostergarten) und echter Umschaltzeitpunkt | Offen; geführt in `docs/hochzeitspaket.md`. Kein Teil des Wirtschaftsumbaus; hier nur, weil der Umschaltzeitpunkt die Pending-Regel wirksam macht (Abschnitt 9). | vor der Aktivierung des Hochzeitspakets |
| **V3 (iv)** | Isoliertes Küstendorf ohne Landnachbarn: Hansestadt erst an Tag 870 (Binnenland-Vergleich 540–570). Hinnehmen oder sollen Seewege zum Handel beitragen? | **Offen.** Empfehlung der Vorlage (keine Entscheidung): hinnehmen – Verzögerung, keine Blockade, vereinbar mit D13. Alternative wäre eine neue Mechanik. | Merge-Entscheidung PR #83; Vor-P6-Prüfung |
| **V4-Grenzwert** | Welches Verhältnis langsamste zu schnellster Kernkombination gilt als bestanden? Gemessen: 1,23 (24 von 24 erreichen die Hansestadt, Tag 430–530). | **Offen.** Empfehlung der Vorlage: **1,35**, zusätzlich „alle Kernkombinationen erreichen die Hansestadt“. | Merge-Entscheidung PR #83; Vor-P6-Prüfung |
| **Küstenform** | Am Gateway-Standort ab Radius 16 nur 84–93 % des Baulands eines Binnendorfs. Belassen oder für künftige Gründungen nachstimmen? | **Offen.** Empfehlung der Vorlage: unverändert lassen (keine messbare Verzögerung). Die Form gilt seit 30.11.2026, 00:00 UTC für Neugründungen und ist je Dorf unveränderlich. | nicht fristgebunden |
| **Stiftung-Gegenwert** | Eine Stiftung bringt im Referenzlauf rund 650 Mark Mehreinnahme bei 813.860 Mark Zahlungen. Welchen Gegenwert soll sie haben? | **Offen; neue Bewertung nötig.** Die frühere Empfehlung „Ehrensache mit sichtbarer Anerkennung“ ist **zurückgezogen**, weil sie dem Projektgrundsatz widerspricht, dass jede Ausgabe einen angemessenen spielmechanischen Gegenwert haben muss (`AGENTS.md`). Eine tragfähige Variante ist noch nicht ausgearbeitet. | P6 |
| **E1–E8** | Gestaltungsentscheidungen der Grafikrichtlinie (7.5) | **Offen**; Empfehlungen in der Richtlinie (PR #88). | vor dem Referenzasset |
| **PR #83 / PR #88** | Merge der beiden offenen Dokumentations- bzw. Validierungs-PRs | **Offen**; kein Merge ohne ausdrückliche Anweisung. | – |

**Entschiedene Punkte (nicht mehr offen):**

| Nr. | Entscheidung | Wann / Quelle | Umsetzungsstand |
|---|---|---|---|
| **D1** | Spital 2: Krankheitsrisiko zusätzlich ×0,90 | Stephan, 25.11.2026 (4.1) | umgesetzt in P3a |
| **D2** | Variante B „Baustellen-Vorrang“ | Stephan, 27.11.2026; [D2-Vorlage](https://claude.ai/artifact/32zpcfBK5xGcABPQhudtK6) | **umgesetzt in P4 (PR #73), nicht aktiviert** (3.4) |
| **D6** | Gemeinsames Lager und Kontingent mit Reservierung; **die Reservierung endet bei vollständiger Materialversorgung der offenen Gemeindebaustelle** (4.1) | Grundsatz: Stephan, 27.11.2026; Endbedingung: Stephan, 27.11.2026, 21:13 Uhr; [Abschlussvorlage P4](https://claude.ai/artifact/TkzeeVhaX51rYYcho7K5VP) | **umgesetzt in P4 (PR #73), nicht aktiviert** (3.4) |
| **D10a** | Nein, keine Anrechnung von Gemeindebau-Stufen in `PROSPER_WORKS` | Stephan, 27.11.2026 | keine Änderung nötig; der Code rechnet sie heute nicht an |
| **Begriff „Bau“** | Spital- bzw. Waagekomplex nach G0 | Stephan, 27.11.2026 | **umgesetzt in P4 (PR #73), nicht aktiviert** (3.4) |
| **Zahlungsweise** | nur bewusste Spieleraktion, Betrag frei, keine automatische Abbuchung | Stephan, 27.11.2026 | **umgesetzt in P4 (PR #73), nicht aktiviert** (3.4) |
| **D11** | **Stiftungszeit:** 14 Tage je Stufe; höchstens 28 Tage Vorrat; neue Stufe nur bei höchstens 14 Tagen Rest; zusätzlicher Wirkungsfaktor ×0,85 für Spital (Krankheitsrisiko) und Waage (Kontorpreise) | Stephan, 27.11.2026, 21:13 Uhr; [Abschlussvorlage P4](https://claude.ai/artifact/TkzeeVhaX51rYYcho7K5VP) | **umgesetzt in P4 (PR #73), nicht aktiviert** (3.4) |
| **[V]-Regeln P4** | alle mit [V] gekennzeichneten Regeln aus 4.1 bestätigt | Stephan, 27.11.2026, 21:13 Uhr | **umgesetzt in P4 (PR #73), nicht aktiviert** (3.4) |
| **G0** | Spielerplatzierung auf echter 1×1-Kachel; Modell A mit je einem wachsenden Spital- und Waagekomplex; keine automatische Platzierung, kein Overlay, keine 2×2-Ausweichlösung | Stephan, 27.11.2026 (4.1, 7.2) | **Designentscheidung.** Offene Aufgaben: technische Umsetzung der Platzierung (Zertifikat, Migration, Prüfpaket) und Arbeitspaket G (Grafik, Renderer). Nicht freigegeben. |
| **D12** | **Passiver Zustand (Prinzip 2):** Ein beliebiger stabiler Rang unterhalb der Dorfgröße reicht. Keine Mindestgröße, keine festgelegte Bürger- oder Haushaltszahl. | Stephan, 28.11.2026 (4.4) | Keine Codeänderung nötig; `WILD_MAX`, Rangschwellen und Wachstumsformeln bleiben unverändert. Nachweis der Stabilität: Test V1. |
| **D13** | **Isolation / Hansestadt (Prinzip 3):** Zwei beliebige Handelswege sind erforderlich; Seewege zählen ausdrücklich, es müssen nicht zwei Landwege sein. | Stephan, 28.11.2026 (4.5) | Entspricht dem Code (`RANK_NEED`, `roadsFor` = Handelsstraßen + Seewege). Keine Codeänderung nötig. Nachweis: Test V3. |
| **D3** | **Gestrichen:** Dörfer können und sollen nicht umziehen. Keine Machbarkeitsprüfung, keine Umsetzung, keine Migration, keine Ersatzmechanik. | Stephan (Entscheidung lag bereits vor; am 28.11.2026 für den Masterplan nachgetragen) | entfällt vollständig (Abschnitt 6) |
| **D15** | **Monumentpreise bis zur Hansestadt: Variante F.** Glockenturm unverändert; Tanzhaus 5.000/7.000/9.000; Erntedankhalle und Zunftturm 4.500/6.000/7.500; Leuchtturm 450/6.000/7.500; Dom 28.000…56.000; Universität und Börse 24.500…45.500; Klostergarten 17.500/24.500/31.500; Oper unverändert. Jede Stufe in Raten zahlbar; Material bleibt auf dem alten Preis; Bestandsschutz nach dem Datum der ersten Stufe; Wirkungen für Dom, Universität, Klostergarten. Öffentlicher Stichtag 01.12.2026, 00:00 UTC | Stephan, 29.11.2026 (Abschlussauftrag D15); Stichtag: Stephan, 30.11.2026 | umgesetzt (PR #85, PR #86), eingespielt, veröffentlicht; **aktiv ab Stichtag**; Abnahme offen (3.0) |
| **D5** | **Marktbrunnen Stufe 3:** Die fertige Brunnensäule zählt in der Haushaltskapazität als ¼ Versorgungsbau; keine Wirkung auf die Versorgungsstufe; Stufen 1 und 2 unverändert | Stephan, 30.11.2026 | umgesetzt (PR #87), veröffentlicht; wirkt ab D15-Stichtag; Abnahme H6 offen |
| **P4-Abnahme** | P4 ist abgeschlossen; die formale Browser-Abnahme A3–A11 entfällt ausdrücklich; P4 wird nicht erneut aufgegriffen | Stephan, Mitteilung im Arbeitsverlauf (Datum hier nicht dokumentiert) | – |
| **Phasengrenze** | Der Wirtschaftsumbau endet mit dem Erreichen der Hansestadt; Oper und Hansestadt-Phase sind ausgenommen | Stephan (seit Version 7.1) | – |
| **Steingrube unbeleuchtet** | Die Steingrube bleibt bewusst ohne Nachtlicht | Stephan, 24.11.2026 (Lock-Vermerk); bestätigt 30.11.2026 | im Lock eingetragen; nach dem Bildtausch neu zu bestätigen |

### 4.3 P3c – Einordnung und Auflösung des Widerspruchs aus Version 6.1

**Widerspruch W1:** Die drei Quellen sagen Unterschiedliches.

| Quelle | Aussage |
|---|---|
| Version 6.1 | „Brunnen 2: Ankaufquote 75 % statt 50 %“ als beschlossene Regel (4.1), Plan-Tabelle „P3c Brunnen 2 Ankauf 75 %“ (11) |
| Ergänzung E1 | Diese Regel ist ersetzt; „die Ankaufquote von 75 % schaltet ein Kaufhaus bzw. Handelshaus frei“ |
| Zweitbewertung vom 25.11. | „Ohne ausdrückliche Entscheidung bleibt die Masterplan-Variante (Brunnen 2) maßgeblich“ |

**Auflösung nach Rangfolge 1 und 2** (Stephans Klarstellung zum Auftrag für Version 6.2):
- Der Marktbrunnen wird für diese Wirkung **nicht** umgewidmet. Seine beschlossenen und umgesetzten Funktionen bleiben unangetastet. „Brunnen 2: 75 %“ ist gestrichen. Die abweichende Aussage der Zweitbewertung ist damit überholt.
- **Kaufhaus bzw. Ratswaage Stufe 3 ist nicht beschlossen.** Die Formulierung in E1, Abschnitt 1, wird auf „Kandidat“ zurückgestuft.
- P3c ist **nicht implementiert**: kein Branch, kein PR, keine Migration.
- Das bestehende, getestete Balancing wird nicht unnötig verändert.
- Andere bestehende Gebäude oder Wirkungen werden nicht pauschal aufgewertet, um P3c attraktiver zu machen.

**Vorliegende Prüfungen (Grundlage, keine Entscheidung):**
- **Träger-Kandidaten:**
  - Ratswaage Stufe 3 „Kaufhaus“ (`waage3`): Plausibelster Kandidat laut E1 und Audit. Technisch über die P3a-Stufendefinition anschließbar: eine neue Zeile, Ankaufsatz je Dorf und Tag, eine Migration.
  - Eigenständiges Kaufhaus: machbar, aber größer (Kaufprüfung, Index, Kartenplatz, Grafik).
  - **Schütting: verworfen bzw. ungeeignet.** Die Datenbank kann die Fertigstellung von Monumentstufen nicht berechnen. Die Stufen sind billig (700–1.300 Mark). Bestandskäufer bekämen die Wirkung nachträglich geschenkt.
- **Wirtschaftlichkeit (E1-Prüfung):**
  - Mehrerlös bei vollem Lager und vollständigem Überlauf, einschließlich Spital 3: etwa **8 bis 15,50 Mark je Tag**, je nach Standort (Pforte 8, Kornland 12, Werkstatt 15,50). Ohne Spital 3 sind es 6,25–13,75 Mark.
  - Amortisation bei 20.000 Mark Investition: etwa **3,5 bis 7 Jahre**.
  - Das sind 0,2–0,4 % der Handelsstadt-Tagessteuer; über 97 % davon verfallen derzeit über der Kassengrenze.
  - Wer Material verbaut, hat weniger Überlauf.
  - Die Wirkung ist **schwach und standortabhängig**: Werkstatt etwa doppelt so stark wie Pforte.
- **Rundung:** 75 % ergeben 3 Mark je Holz und **4,5 Mark je Stein**. Dass der Tagesbetrag gerundet werden muss (kaufmännisch oder abgerundet), ist ungeklärt und sauber zu prüfen, auch auf Gleichheit zwischen SQL und TypeScript. Feste 4 Mark wären nur rund 67 %.
- **Preisvorschläge**, nicht beschlossen:
  - E1: 20.000 Mark, 35 Tage, ab Handelsstadt.
  - Audit: 12.000–14.000 Mark ohne weitere Gegenleistung.
**Empfehlung der Zweitbewertung (ausdrücklich festgehalten, keine Entscheidung):**
- P3c bis nach P4 und P6 zurückstellen, bis sich zeigt, ob Geld wieder knapp wird.
- Begründung: Heute verfällt der Mehrerlös fast vollständig über der Kassengrenze. Jede Variante wäre eine Wirkung, die fast nur im Tooltip sichtbar ist.
- Wird Geld knapp, ist eine höhere Ankaufquote ein echter Hebel, und Träger und Preis lassen sich mit belastbaren Zahlen entscheiden.

**Status:**
- P3c ist **gegenwärtig kein Implementierungsauftrag.**
- P3c ist **nicht automatisch ein Releaseblocker.** Releasebestandteil wird P3c nur, wenn Stephan das ausdrücklich entscheidet (D9).

**Bestehende Vorarbeiten** (liegen vor, werden nicht automatisch wiederholt):

| Vorarbeit | Inhalt für P3c |
|---|---|
| Ergänzung E1 (25.11.2026) | Wege A–D geprüft; Ratswaage 3 als Kandidat; technische Anschlussfähigkeit an P3a; betroffene Dateien und Funktionen |
| Gebäude-Audit (25.11.2026) | historische Plausibilität, technische Prüfung von `waage3`, Mehrerlös und Amortisation je Standort, Preis- und Rundungsvorschläge, Auswirkungen je Variante |
| Balancing-Zweitbewertung (25.11.2026) | Vergleich Brunnen 2 / Ratswaage 3 / Zurückstellen gegen Kassengrenze und Standortungleichheit; Empfehlung Zurückstellung |

**Offene konkrete Frage zum Gesamt-Audit (an Stephan):** Welche Fragen soll das Gesamt-Audit über diese drei Vorarbeiten hinaus beantworten, und auf welcher Datengrundlage? Zum Beispiel könnte es eine Neubewertung nach P4/P6 mit dann gültigen Kassen- und Verfallswerten sein, eine Prüfung aller Gebäude über P3c hinaus oder nur die offenen Punkte Preis und Rundung. Diese Beispiele sind keine Festlegung. Solange die Frage nicht beantwortet ist, bleibt der Umfang offen. Ein Gesamt-Audit bedeutet nicht automatisch eine Wiederholung der Vorarbeiten.

**Vorgehen (verbindlich):**
1. **Gesamt-Audit** als Voraussetzung. Umfang, Auftrag und Zeitpunkt legt Stephan fest (offene Frage oben).
2. **Ausdrückliche Entscheidung D9 durch Stephan.** Zu entscheiden sind:
   - ob P3c überhaupt kommt, und wann (z. B. vor P6 oder zurückgestellt);
   - die Quote;
   - der Träger;
   - Preis, Bautage, Material und Rang;
   - die Rundung;
   - ob P3c Releasebestandteil ist.
3. Erst dann Umsetzung als eigenes Paket mit Prüfpaket und Begleitmigration.

Dieser Masterplan legt **keine** Wirkung, keinen Preis und keinen Träger fest.

---

### 4.4 D12 (entschieden) – Passiver Dorfzustand: ein beliebiger stabiler Rang unterhalb der Dorfgröße reicht

**Entscheidung (Stephan, 28.11.2026):** Für Prinzip 2 („Ohne Eingriffe wächst ein Dorf und pendelt sich auf Dorfgröße ein“) **reicht ein beliebiger stabiler Rang unterhalb der Dorfgröße.** Der formale Rang **Dorf** (120 Bürger, 40 Haushalte) muss ohne Eingriffe nicht erreicht werden.

**Was daraus folgt:**
- Es gibt **keine zusätzliche Mindestgröße** und **keine festgelegte Bürger- oder Haushaltszahl**. Maßgeblich ist allein, dass der passive Zustand **stabil** ist.
- **Stabilität** wird mit den Messgrößen des Tests V1 nachgewiesen (11.2): Die Bevölkerung wächst nach der Gründung und pendelt sich ein; Haushalte und Bürger schwanken 60 Tage lang um höchstens 1 %; kein Lauf fällt auf 0 oder schrumpft dauerhaft; das Wintertief nach dem Einpendeln wird ausgewiesen. Diese Messgrößen sind unverändert die aus Version 6.5 bis 6.7.
- **Keine Parameteränderung:** `WILD_MAX = 32`, `FEED_BASE = 24`, die Rangschwellen, die Haushaltskapazität und die Wachstumsformeln bleiben, wie sie sind. Das in Version 6.7 für die Lesart (a) vorgesehene eigene Paket (z. B. `WILD_MAX` oder Rangschwelle anpassen) **entfällt**.
- D12 ist damit **kein offenes Release-Gate mehr**. Prinzip 2 bleibt Abnahmekriterium; abgenommen wird es mit Test V1.

**Befund im Code (`main` `26a88d9`, unverändert gegenüber Version 6.7):**
- `src/game/households.ts`: Die Haushaltskapazität ist mindestens 24 (`FEED_BASE`). Ohne gekaufte Nahrungs- und Gemeinwesen-Gebäude beträgt sie höchstens `WILD_MAX = 32` Haushalte. Über 32 steigt sie nur durch Käufe, also durch Eingriffe des Spielers.
- `src/game/rank.ts`: Weiler verlangt 15 Bürger und 4 Haushalte, Dorf 120 Bürger und 40 Haushalte.
- Folge: Ein Dorf ohne Eingriffe bleibt nach heutigem Code unterhalb des Rangs Dorf. Nach D12 ist das **zulässig**, sofern der erreichte Zustand stabil ist. Ob er es ist, zeigt erst Test V1; der Code allein belegt es nicht.

**Nicht mitentschieden, ausdrücklich nicht ergänzt:** Die Entscheidung spricht von einem „Rang“. Ob auch ein stabiler Zustand **unterhalb des Weilers** (weniger als 15 Bürger oder 4 Haushalte, im Rangsystem noch ohne Rang) genügen würde, ist nicht gesagt und wird hier nicht festgelegt. Zeigt ein V1-Lauf einen solchen Fall, wird er Stephan als Befund vorgelegt, nicht stillschweigend als bestanden oder nicht bestanden gewertet.

### 4.5 D13 (entschieden) – Isolation: zwei beliebige Handelswege, Seewege zählen

**Entscheidung (Stephan, 28.11.2026):** Für die Hansestadt sind **zwei beliebige Handelswege erforderlich. Seewege zählen ausdrücklich.** Es müssen nicht zwei Landwege sein.

**Grundlage (Stephans frühere Festlegungen, unverändert):** Ein tatsächlich abgelegenes Inlanddorf darf bei Rang 3 (Kleinstadt) enden. Ein Dorf ohne geeignete Handelsverbindung darf dauerhaft Kleinstadt bleiben; dafür gibt es die Gründungswarnung (P5). **Der einmalige Umzug (D3) ist gestrichen** (Abschnitt 6); isolierte Dörfer bleiben an ihrem Ort.

**Ist-Zustand im Code (`main` `26a88d9`) – entspricht D13:**
- Der Rang verlangt Handelswege: **Handelsstadt 1, Hansestadt 2** (`RANK_NEED` in `rank.ts`).
- Gezählt wird `roadsFor` = **fertige Handelsstraßen plus Seewege** (`seaWays` in `world.ts`: See- und Flusswege, höchstens `SEA_WAYS_MAX = 2`; aus fertigem Leuchtturm Stufe 1, Räucherei/Salzkai und Fischerhütte am Wasser). Das Rang-Zertifikat speichert die Zahl der Wege.
- Damit erreicht ein Dorf die Hansestadt mit zwei Landwegen, mit einem Land- und einem Seeweg oder mit zwei Seewegen. **Eine Codeänderung ist für D13 nicht nötig.**

**Was daraus für die Stufen folgt (Lesart der Entscheidung, keine neue Regel):**

| Erreichbare Handelswege (Land und See zusammen) | Höchster Rang | Einordnung |
|---|---|---|
| keiner | Kleinstadt | Isolation im Sinne der Ausnahme von Prinzip 3 |
| genau einer | Handelsstadt | regelgerecht: Für die Hansestadt sind zwei Wege erforderlich. Kein Verstoß gegen Prinzip 3, keine „Sackgasse“ im Sinne von Prinzip 4 |
| zwei oder mehr | Hansestadt | Normalfall |

**Was ausdrücklich nicht unter die Ausnahme fällt (unverändert):**
- **Ein Inlanddorf ist nicht deshalb isoliert, weil es im Inland liegt.** Maßgeblich ist allein, ob Handelswege erreichbar sind, nicht Küste, Geländetyp oder Charta.
- Ein normales Inlanddorf, das zwei Handelswege erreichen kann, muss einen Entwicklungsweg bis zur Hansestadt haben. Das ist Abnahmekriterium (Abschnitt 12) und wird in Test V3 geprüft.
- **Modellindiz, keine Abnahme (unverändert):** In den Basisläufen des D2/P4-Blocks erreichte das verbundene Binnenland-Dorf die Handelsstadt an Tag 370 und in zwei von drei Profilen die Hansestadt an Tag 540 bzw. 550. Diese Läufe bilden P1–P3b nicht ab und prüfen nur einen Freibrief.

**Bestandszahl (unverändert, Stand 24.11.2026):** 15 von 198 Dörfern in 10 Welten hatten keine mögliche und keine bestehende Handelsstraße; ihr nächster Nachbar lag 123 bis 298 Felder entfernt. Diese Zählung berücksichtigt nur Landwege. Wie viele dieser Dörfer Seewege erreichen können, ist **nicht ausgewertet**.

**Zu prüfen bei der Vorbereitung von V3 – ein Hinweis, keine Entscheidung und keine Änderung:**
- Die Gründungswarnung (`foundingIsolated` in `founding-roads.ts`) prüft nur, ob ein anderes Dorf per **Handelsstraße** erreichbar ist. Seewege gehen in sie nicht ein. Ein Küstenstandort ohne Landnachbarn würde also gewarnt, obwohl er nach D13 über zwei Seewege die Hansestadt erreichen kann.
- Ob die Warnung dafür angepasst werden soll, ist eine eigene Frage an Stephan. Bis dahin bleibt P5 unverändert. Test V3 weist den Fall getrennt aus.

---

## 5. Geld-Vorrang zwischen Gemeindebauten und Stiftungen (D2: entschieden)

**Entscheidung (Stephan, 27.11.2026): Variante B „Baustellen-Vorrang“.** Solange ein Gemeindebau geöffnet, aber noch nicht voll bezahlt ist, nehmen Stiftungen kein Geld an. Zusammen entschieden: D6 mit Reservierung bis zur vollständigen Materialversorgung, D11 = Stiftungszeit, D10a nein, „Bau“ = Komplex, Zahlung nur durch Spieleraktion (4.1). **Nicht implementiert; P4 ist nicht freigegeben.**

**Quellen:** [Entscheidungsvorlage D2 (mit D6 und D10a)](https://claude.ai/artifact/32zpcfBK5xGcABPQhudtK6), [Abschlussvorlage P4 Stiftungen](https://claude.ai/artifact/TkzeeVhaX51rYYcho7K5VP), Rechenunterlagen `Samenland_D2_Analyse_2026-11-27_v2.zip`. Alle Zahlen dieses Abschnitts sind **Modellwerte** vom 27.11.2026, keine Messung an der Datenbank und keine Abnahme.

### 5.1 Greift D2 überhaupt? (beantwortet)

Ja. Die Frage aus Version 6.2 bis 6.4 ist erledigt.
- **Ohne Stiftungen ist Geld nicht knapp:** In neun Basisläufen (drei Spielertypen, drei Standorte, 600 Tage) betragen die Einnahmen 0,98–1,55 Mio. Mark; **86–92 % verfallen** über der Kassengrenze (Dorf 46–83 %, Kleinstadt 54–84 %, Handelsstadt 94–98 %). Die fünf Gemeindebaustufen kosten zusammen 80.000 Mark; ihre Kontorkäufe 0–265 Mark.
- **Mit Stiftungen wird Geld sofort knapp:** Eine Stufe kostet 4 Tagessteuern. Zwei Bauten mit je einer Stufe pro Woche können 8 Tagessteuern aufnehmen, mehr als die Wocheneinnahme.
- **Ob Gemeindebauten ausgebremst werden, hängt an der Reihenfolge der Zahlung.** Gemeindebau-Raten und Stiftungen werden von Hand bezahlt; automatisch läuft nur der Kontorkauf der Baustelle (höchstens 878 Mark je Stufe).

### 5.2 Vergleich der drei Varianten (D2-Vorlage)

Modell: Material aus Lager und Kontingent, Stiftungsmaterial täglich nachgeholt, „Bau“ = Kette, 432 Läufe.

| Variante und Verhalten | Letzte Gemeindebaustufe später, Binnenland / Hügel | Küste | Stufen nie fertig (600 Tage) | Stiftungsstufen bis Tag 600 | Verfall Gelegenheit | Verfall andere |
|---|---|---|---|---|---|---|
| Ohne Stiftungen | 0 | 0 | 0 von 9 Fällen | 0 | 88–93 % | 86–91 % |
| A (keine Sperre), Bau zuerst | 8–15 Tage | 17–43 | 0 von 9 | 102–117 | 2–5 % | 0–5 % |
| A, Stiftung zuerst | nie fertig | 103–172 | 6 von 9 (bis 3 Stufen) | 104–125 | 1–12 % | 0–9 % |
| **B (gewählt), Bau zuerst** | 8–15 | 17–52 | 0 von 9 | 102–116 | 2–5 % | 0–6 % |
| **B, Stiftung zuerst** | 8–15 | 13–46 | 0 von 9 | 101–116 | 3–6 % | 0–6 % |
| C (75-%-Regel), Bau zuerst | 0–2 | 0–26 | 0 von 9 | 36–110 | 44–63 % | 3–5 % |

- **B** hält die Verzögerung in jedem Verhalten und kostet nichts Messbares gegenüber A.
- **C** benachteiligt Gelegenheitsspieler: Sie stiften 424.000–468.000 statt 802.000–1.343.000 Mark, und 44–63 % ihrer Einnahmen verfallen weiter. C hängt zudem am Truhenkauf (Schwelle 3.000 → 7.500 → 18.750 Mark).
- Die Küstenwerte sind Materialverzögerung (D6), nicht Geld.

### 5.3 D6 und die beschlossene Regelkombination (Abschlussvorlage)

Modell: Variante B, Zahlung und Materialabschluss nur durch Spieleraktion, 72 Läufe auf `main` `8b5512d`. Die neun Basisläufe sind auf `8b5512d` bytegleich mit `c16e9b6`.

| Regel zum Kontingent | Letzte Gemeindebaustufe später, Küste | Verfall Küste (ohne Wirkungsgrenze) |
|---|---|---|
| ohne Reservierung | 13–43 Tage | 5–6 % |
| **D6 wie entschieden:** Reservierung des Restbedarfs, bis das Material vollständig ist | **8–13 Tage** | 4–6 % |
| Reservierung bis zur baulichen Fertigstellung, gerechnet als „Stiftungen nutzen kein Kontingent, solange eine Baustelle offen ist“ (nicht gewählt) | 0–2 Tage | 10–15 % |

- „Nur eigenes Lager“ (in der D2-Vorlage geprüft, nicht gewählt) ließe die Gemeindebauten unberührt, bände das Stiftungstempo aber an die Steinproduktion: Küste 39–40 statt 107–109 Stufen, Verfall dort 54–56 %.
- Mit Kontorbudget 0 wartet eine Baustelle an der Küste 109–143 Tage länger auf eigenes Material, in jeder Variante gleich. Das ist eine Folge der Spielerwahl, keine Folge von D2.

### 5.4 D10a (entschieden: nein)

Die Anrechnung hätte die Steuer um 0 bis 4 % erhöht und die Wahl bei D2 nicht berührt: regelmäßiger Spieler Binnenland +1.209 Mark in 600 Tagen, Küste +6.966 Mark, Gelegenheitsspieler Binnenland +45.416 Mark. Die Wirkung endet bei 20 Gemeinwerken; ausgebaute Dörfer erreichen diese Grenze.

### 5.5 D11 (entschieden: Stiftungszeit): Modellwerte der beiden geprüften Varianten

Die Tabelle ist mit der entschiedenen D6-Endbedingung (vollständige Materialversorgung) gerechnet.

| | **„Stiftungszeit“ (entschieden)** | „Dauerstufen“ (nicht gewählt) |
|---|---|---|
| Stufen in 600 Tagen | 69–74 | 20, die letzte an Tag 393–405 |
| Gebundenes Geld | 525.000–840.000 Mark | 134.000–177.000 Mark |
| Verfall | 33–38 % | 72–81 % |
| Letzte Gemeindebaustufe später | 0–4 Tage | 0 Tage |
| Gelegenheitsspieler | Bau an 92–100 % der Tage gestiftet | erreicht alle 20 Stufen |
| Dauerkosten | beide Bauten gestiftet halten: 4 von 7 Tagessteuern | keine; danach verfällt das Geld wieder |

Kosten-Nutzen laut Vorlage: In Mark lohnt sich keine der beiden Wirkungen (Steuereffekt eines weiteren ×0,85 abgeleitet höchstens rund 0,1 %; Kontor-Nachlass höchstens rund 1.000 Mark in 600 Tagen). Der Gegenwert ist echt, aber klein, und nur vertretbar, weil das Geld sonst verfällt. Die Texte müssen die Wirkung in ihrer wirklichen Größe nennen.

### 5.6 Grenzen der Rechnung

- Modell, kein Datenbanktest: Die Überlagerung ist ein Nachbau von `civic_day` in TypeScript außerhalb des Repositories.
- `engine.ts` kauft wenig (10.550–45.430 Mark normale Käufe in 600 Tagen); echte Spieler geben mehr aus. Das mindert die Stiftungsmenge, nicht die Reihenfolge der Varianten.
- Nur Freibrief Handel, drei Standorte, verbundene Dörfer, 600 Tage; Ränge später als in der Spezifikation (Kleinstadt Tag 140–270, Handelsstadt Tag 360–370).
- Node 22 (V8), nicht workerd. Bitgleichheit mit der Produktion ist ungeprüft.

### 5.7 Anforderungen an die Umsetzung (unverändert verbindlich)

- für Spieler in einem Satz erklärbar und im UI sichtbar (warum eine Stiftung gerade nicht bezahlt werden kann);
- kein unbemerktes automatisches Geldausgeben;
- Gelegenheitsspieler dürfen nicht dauerhaft vom Stiften ausgeschlossen werden;
- Datenbank und TypeScript rechnen gleich; Teilzahlungen, parallele Aktionen und das Zusammenspiel mit offenen Tagen sind getestet (Abnahmekriterien P4 in Abschnitt 12).

**Bekannter Nachteil von B:** Eine geöffnete, unbezahlte Gemeindebaustufe sperrt alle Stiftungen. Eine Baustelle lässt sich nicht abbrechen (Abschnitt 9).

---

## 6. Umzug isolierter Dörfer – gestrichen (D3 verworfen)

**Entscheidung von Stephan (für den Masterplan nachgetragen am 28.11.2026): Dörfer können und sollen nicht umziehen.**

Damit entfallen vollständig und ersatzlos:
- die Machbarkeitsprüfung (früher 11.2 Schritt 3),
- die Entscheidung D3 und die Umsetzung (früher 11.2 Schritt 4),
- jede Umzugsimplementierung und jede Umzugsmigration,
- die Umzugsberechtigung am Umstellungsstichtag,
- das Umzugsrisiko (Abschnitt 9), die Umzugs-Releasebedingung (Abschnitt 12) und die zugehörigen Aufwandsposten (Abschnitt 13).

**Keine Ersatzmechanik:** Es wird weder eine Neugründung mit Gutschrift noch eine andere Ausgleichsregel eingeführt oder vorgeschlagen. Die Stegzimmerei bleibt gestrichen (4.1).

**Was bleibt:**
- Die **Gründungswarnung** bei isoliertem Standort (P5, gemergt) bleibt Produktanforderung.
- Isolierte Dörfer bleiben an ihrem Ort und dürfen dauerhaft Kleinstadt bleiben (4.5).
- **Alle übrigen Schutzregeln für bestehende Dörfer und Spielstände gelten unverändert:** keine Änderung an Produktionsdaten ohne Freigabe, Bestandsexport und Rollback-Nachweis vor P6, einmaliger Hinweis an alle bisher aktiven Spieler, Prinzip 1 (ein Dorf stirbt nicht).
- Die bestehende Umsetzung **einzelner Gebäude** innerhalb der Dorfreichweite (`building_moves`) ist eine andere Mechanik und von der Streichung nicht berührt.

**Archiv:** Die frühere Fassung dieses Abschnitts (Ausgangslage, Fragenkatalog der Machbarkeitsprüfung, Bewertungsrahmen der Varianten) steht unverändert in Version 6.7, Abschnitt 6. Sie ist verworfen und keine Arbeitsgrundlage mehr.

---

## 7. Grafik und visuelle Abnahme – Arbeitspaket G (höchste aktuelle Priorität)

Version 5, Abschnitt 10 bleibt verbindlich:
- **Technisch implementiert heißt nicht fertig oder releasebereit.** Ein Gemeindebau gilt erst als abgeschlossen, wenn seine Grafik nach diesem Abschnitt abgenommen ist.
- Arbeitspaket G ist ein eigener Arbeitsstrang. Platzhalter gelten nicht als visuelle Abnahme.

**Stand 30.11.2026:**
- **Kein Bild ist erzeugt, kein Asset eingebunden.** `building-sprites.ts` hat keinen Eintrag für Spital oder Waage; unter `src/assets/sprites/cohesive/` liegt keine entsprechende Datei. Die Steingrube ist eine vorläufige Collage (`quarry.webp`, Lock-Vermerk vom 24.11.2026).
- **Die Spezifikation liegt vor:** `docs/designrichtlinien-gebaeudegrafiken.md` in **PR #88** (Branch `claude/designrichtlinien-gebaeudegrafiken`, Head `7a2c5a5`). Der PR ist **offen und nicht gemergt**; die Datei steht deshalb noch nicht auf `main`. Sie ist die aktuelle Grundlage der Grafikproduktion und ersetzt die Kurzspezifikation in `docs/assets-inventar.md`.
- **Stephans ausdrückliche Bestätigung der Richtlinie und ihrer acht Gestaltungsentscheidungen E1–E8 steht aus** (7.5). Bis dahin sind die Werte der Richtlinie der Vorschlag, nach dem produziert werden soll, keine Designentscheidung.
- G0 ist als Designentscheidung getroffen (7.2); seine technische Umsetzung ist davon getrennt und nicht begonnen.

### 7.1 Umfang: sechs Einzelbilder

Sechs einzelne Bilddateien, **keine Sammelgrafik**:

| Nr. | Motiv | Gemeindebau, Stufe | Datei (nach Richtlinie) | Freischaltung | Wirkung (für die Bildsprache) | Abgrenzung |
|---|---|---|---|---|---|---|
| 1 | **Krankensaal** | Spital 1 | `spital1.webp` | ab Dorf | Krankheit ×0,85 | nicht wie Heiler (`infirmary`) oder Kräuterhütte (`herbhut`) |
| 2 | **Kapelle** | Spital 2 | `spital2.webp` | ab Kleinstadt, nach Spital 1 | Krankheit zusätzlich ×0,90 | nicht die freistehende Kapelle (`chapel`); erkennbar Teil des Spitals |
| 3 | **Wirtschaftshof** | Spital 3 | `spital3.webp` | ab Kleinstadt, nach Spital 2 | +1 Holz und +0,5 Stein je Tag | Holz- und Steinbezug sichtbar |
| 4 | **Waagehaus** | Waage 1 | `waage1.webp` | ab Dorf | Kontor −15 % | öffentliche Stadtwaage, kein Lagerhaus |
| 5 | **Tretradkran** | Waage 2 | `waage2.webp` | ab Kleinstadt, nach Waage 1 | Lager +100 Holz und +100 Stein | nicht wie der Kran am Salzkontor (`saltquay`); ohne Wasser |
| 6 | **Steingrube** | Kaufobjekt außerhalb der Gemeindebauten | `quarry.webp` (Ersatz) | wo Rohstoffe laufen | Stein-Tagesproduktion | ein einheitlich gemaltes Bild statt Collage |

Kommt P3c mit `waage3` (D9), käme ein weiteres Objekt oder eine Ausbaustufe hinzu.

### 7.2 G0 – Entscheidung und Umsetzungsgrenzen

**G0 ist als Designentscheidung getroffen** (Stephan, 27.11.2026):
- **Kartenplatz:** Spieler wählt den Platz beim Öffnen; echter gespeicherter 1×1-Kachelanspruch.
- **Ausbaustufen:** Modell A – Spital und Waage sind jeweils ein wachsender Komplex mit einem Standort je Kette.
- **Footprint:** 1×1 für beide Ketten; keine 2×2-Ausweichlösung.
- Keine automatische Platzierung und kein Overlay.

**Technische Leitlinie der beschlossenen Variante** (unverändert aus Version 7.1):
- Serverseitiges Platzierungszertifikat, gebunden an `auth.uid`, Realm, Dorf, Kette, x/y und Erstellungszeit.
- Zertifikat höchstens 15 Minuten gültig, einmalig verwendbar; Neuausstellung ersetzt das vorherige.
- Atomare Einlösung zusammen mit dem Öffnen des Gemeindebaus und dem Anlegen des öffentlichen Platzdatensatzes.
- Serverseitige Prüfung mit denselben TypeScript-Regeln für `canPlaceSpecial`/`treeGuard` und die Naturwunder-Ausschlüsse wie die Spielwelt.
- Zu prüfen: Lock-Reihenfolge, parallele normale Käufe, neue Straßen und Wachstum zwischen Zertifikat und Öffnen, Laufzeitparität (Browser/workerd). Das sind technische Risiken, keine gelösten Eigenschaften.

**Getrennt davon und offen:** technische Umsetzung, Migration, Prüfpaket und ihre Freigabe. **Baustellenzustände bei Ausbaustufen** (Gerüst am stehenden Bau oder Bildwechsel bei Fertigstellung) sind in Verbindung mit der G0-Umsetzung zu klären (E7). Keine stillschweigende Implementierung aus der Designentscheidung ableiten.

### 7.3 Verbindliche Anforderungen an die Bilder

Vollständig und maßgeblich: `docs/designrichtlinien-gebaeudegrafiken.md` (PR #88). Kernpunkte:

- **Sechs Einzelbilder** als transparente WebP-Dateien, randlos auf die Silhouette beschnitten.
- **Gemeinsamer Maßstab und Bodenanker innerhalb jeder Gebäudekette:** Alle Stufen einer Kette stehen auf derselben Leinwand, der Kernbau an derselben Pixelposition; Stufe n+1 = Stufe n plus genau ein neuer Bauteil.
- **Werte der Richtlinie** (Vorschlag bis zur Bestätigung; `width` zusätzlich erst nach Sichtprüfung endgültig): Bildbreite 480 px; Spital `width` 26, Waage und Steingrube `width` 24, `base` 4; Steingrube 480 × 397 px; Footprint 1×1.
- **Keine Wege, Straßen, Pflaster, Bodenplatten und keine fest eingebaute Umgebung** (Bäume, Büsche, Blumen, Tiere, Menschen, Hintergrundgebäude); kein gemalter Bodenschatten; keine Schrift.
- **2:1-isometrische Ansicht, Licht von links oben**, Blickrichtung wie das Heilerhaus.
- **Historische Stimmigkeit Norddeutschland um 1500:** Backsteingotik, Fachwerk, Feldstein; keine anachronistischen Bauteile (Tabelle der Richtlinie, Abschnitt 4).
- **Nachtmasken für Spital und Waage**, technisch nach `scripts/derive-night-mask.py` und `night-masks.test.ts`; **Steingrube ausdrücklich unbeleuchtet** (`night: null`, Lock `unlit`).
- **Baustellenzustände:** keine eigenen Bilder; der Renderer legt das Tagesbild von unten nach oben frei (`render.ts`, `drawSite`).

### 7.4 Produktionsverfahren und Abnahme

1. **Bestätigung:** Stephan bestätigt die Richtlinie und E1–E8 (7.5) oder ändert sie.
2. **Referenzasset:** zuerst **ein** vollständiges Bild, der **Krankensaal** (`spital1.webp`).
3. **Technische Prüfung** des Referenzassets durch Claude nach der Checkliste der Richtlinie (Abschnitt 7.1 dort): Format, Maße, Transparenz, Bodenanker, Footprint, Fenster für die Maske.
4. **Visuelle Abnahme** des Referenzassets durch Stephan.
5. **Erst danach** die übrigen fünf Motive. Je Kette zuerst die Endstufe entwerfen, frühere Stufen durch Wegnehmen ableiten.
6. **Technische Serienprüfung** durch Claude: alle sechs Dateien einzeln, dazu Kettenkonsistenz (Differenzbild zeigt nur den neuen Bauteil) und Nachtmasken.
7. **Sichtprüfung der Serie** durch Stephan.
8. **Einbindung nur nach ausdrücklicher Freigabe:** Registereintrag, Nachtmasken, Lock-Einträge – eigener Branch, eigener PR. Die Platzierung der Gemeindebauten hängt an G0.
9. **Abschließende Prüfung im Spiel** über Lovable: Tag, Nacht, Baustelle, jede Stufe, mehrere Zoomstufen, Desktop und Mobil. Erst damit ist ein Bild abgenommen.

**Grenzen:** Claude erzeugt keine Bilder und führt keine Sichtprüfung im Spiel durch. Keine Platzhaltergrafiken, keine Umwidmung vorhandener Bilder, keine vorweggenommene G0-Implementierung. Keine Rangmanipulation und keine künstlichen Live-Daten für Testansichten.

### 7.5 Gestaltungsentscheidungen der Richtlinie – von Stephan noch zu bestätigen

Alle acht Punkte sind **Empfehlungen der Richtlinie, keine Entscheidungen**:

| Nr. | Punkt | Empfehlung der Richtlinie |
|---|---|---|
| E1 | Eine Leinwand je Kette (Stufe 1 steht dann nicht mittig auf der Kachel) oder jede Stufe neu mittig (der Bau „springt“ beim Ausbau) | eine Leinwand |
| E2 | Steingrube als Findlingsplatz statt Abbruchwand, ohne Kran | Findlinge |
| E3 | Tretradkran als verbrettertes Kranhaus (Lüneburger Art) oder mit offenem Tretrad | Kranhaus |
| E4 | Balkenwaage von außen sichtbar im offenen Erdgeschoss (historisch nicht belegt) | so umsetzen |
| E5 | Abstand zum Heilerhaus, das bereits wie eine kleine Spitalkirche aussieht | hinnehmen; Unterschied über Saallänge und fehlenden Garten |
| E6 | `width` 26 (Spital) und 24 (Waage, Steingrube) | nach Sichtprüfung im Spiel bestätigen |
| E7 | Baustelle der Ausbaustufen | mit der G0-Umsetzung entscheiden |
| E8 | Wer erzeugt die Bilder, mit welchem Werkzeug | nicht Claude |

Für den Marktbrunnen (P3b) ändert sich nichts Sichtbares.

---

## 8. Entscheidungen und Gegenwert (Abschnitt 12 aus Version 5)

Verbindlich bleibt:
1. Kostenpflichtige Entscheidungen brauchen einen tatsächlich eintretenden, nachvollziehbaren Gegenwert. Reine HUD-Werte zählen nicht.
2. Kostenlose Entscheidungen dürfen kostenlos bleiben. Als strategisch präsentiert, brauchen sie eine echte Konsequenz.
3. Rein erzählerische Optionen sind kostenlos und als solche erkennbar.
4. Texte, HUD, Kaufdialog und Server-Wirkung stimmen überein.

**Umfang:** keine pauschale Überarbeitung aller 48+ Begegnungsoptionen und keine Neubepreisung. Gezielte Bereinigung nur dort, wo
- Wirkungen falsch oder übertrieben versprochen werden,
- Entscheidungen keinen tatsächlichen Gegenwert haben,
- Spieler durch nicht beeinflussbare Zufälle benachteiligt werden,
- scheinbare Entscheidungen ohne echte Konsequenz bestehen.

**Stand 27.11.2026:**
- **Gebäude-Audit (25.11.) und Zweitbewertung (25.11.)** liegen vor.
  - Kernbefund: Die Kopfwerte Nahrung, Gesundheit und Wohlstand sowie die Vorratskammer sind reine Anzeige.
  - Mehrere Käufe hatten nur solche Anzeigewirkungen im Text.
- **Erledigt durch T1 (#64):** ehrliche Texte für 28 Gebäude in 8 Sprachen. Tooltip-Werte sind entfernt, die echte Wirkung steht vorn, Vorratskammer-Wirkungen sind gekennzeichnet.
- **Entschieden am 27.11.2026:** **D10a** – keine Gemeinwerk-Anrechnung der Gemeindebau-Stufen (K4). **D11** – Gegenwert einer Stiftungsstufe ist die Stiftungszeit (4.1); die Texte nennen ihre wirkliche, kleine Größe.
- **Offen:**
  - **D5** Marktbrunnen 3 ohne Wirkung. **[Erledigt in Version 7.2: D5 entschieden und umgesetzt.]**
  - **D10b** mechanischer Gegenwert für Windmühlenreihe, Hammerwerk und Ausbaustufen (K1/K2; heute: Arbeitsplätze und Leben, ehrlich beschrieben), zu entscheiden vor P6.
  - **T1b:** Zunftrang-, Titel- und Charta-Texte nennen weiter HUD-Werte („+10 Nahrung“). Nur Texte, nicht begonnen.
  - **Feuerordnung:** Die Beschreibung (`fireorder`) ist ungenau. Wann sie mit dem Löschgerätehaus aufgeht, soll genannt werden (Audit K7). Nur Text.
  - **Kapelle (Audit K5):** Begründung der Wirkung erklären, z. B. „Stiftungen der Kapelle bezahlen Pflegende“, und „auf 90 %“ als „um weitere 10 %“ formulieren. Nur Text, optional.
  - **Tretradkran (Audit K6):** Name oder Beschreibung an die Lagerwirkung anpassen. Nur Text, optional.

**Einordnung:** eigener Arbeitsstrang, parallel zu den übrigen Paketen. Die Ergebnisse fließen vor P6 in die Releaseabnahme ein. Reine Textpakete (T1b, K5–K7) brauchen Stephans Freigabe des Umfangs, aber keine Designentscheidung.

---

## 9. Technische Risiken

| Risiko | Wirkung | Gegenmaßnahme | Stand |
|---|---|---|---|
| Einspielen nur mit Begleitmigration; alle ausstehenden Migrationen in einer Transaktion | Fehler in einer Migration blockiert das ganze Paket | je Paket eine Migration plus Begleitmigration; Prüfpaket vorab | bewährt (0147–0158) |
| Kein PITR, nur tägliche Snapshots | Rücknahme nur per Gegenmigration oder Snapshot mit Datenverlust | jede Migration mit geprüfter Gegenmigration oder nachgewiesener Rückwärtsverträglichkeit; Fingerabdrücke vorher und nachher | unverändert |
| Server vor Client: Migrationen eingespielt, Oberfläche ggf. nicht veröffentlicht | In `lab` kann der Server Regeln durchsetzen, die der Client nicht anzeigt | Publish-Stand je Paket festhalten; QA erst nach Publish | **offen:** Publish-Commit nicht dokumentiert (Anhang A.1) |
| Serverfunktionen in TypeScript (z. B. #65) wirken erst mit dem Publish | Gemergter Fix ist live noch nicht aktiv | Publish-Stand bestätigen; danach Kontrolle betroffener Dörfer | neu |
| Paketeigene Nachher-Ergebnisse für 0151, 0153 und 0155 sowie die DB-IDs von 0145/0146 nicht dokumentiert | paketspezifische Prüfpunkte (z. B. `ankauf_since` nur für `lab`) ohne Beleg | Ergebnisse nachtragen, falls vorhanden. DB-IDs, Hashes und Funktionskörper sind durch den Bericht 54/54 bestätigt (Anhang A.2). | teilweise abgesichert |
| ~~P2 hart codiert an rund 34 Stellen~~ | – | gelöst durch die Stufendefinition in P3a | erledigt |
| ~~Supabase-Typen ohne neue Tabellen~~ | – | erneuert | erledigt |
| Mehrere Pakete berühren `sickness.ts`, `resource_refresh_at`, `purchase_guard`, `ankauf_*` | Merge-Konflikte, doppelte Faktoren | eine Instanz je Mechanik (4.1); vor P3c und D5 besonders beachten. P4 hat `sickness.ts`, `purchase_guard` und `resource_kontor_at` geändert (gemergt) | unverändert |
| P1: Nachholen über viele Tage, parallele Aufrufe | doppelte Gutschriften, rückwirkende Vergütung | eindeutiger Index je Dorf und Tag; `ankauf_since`; Deckelung in DB und TypeScript gleich | gebaut; **Kontrolle der ersten echten Buchungen ab 26.11. offen** |
| Mehrere Stichtage (`resources_since`, `gemeinwesenSince`, `ankauf_since`, Umstellungsstichtag) | inkonsistente Aktivierung auf öffentlichen Welten | Stichtage gemeinsam festlegen (D7), Bestandsexport vorher | unverändert |
| PR #53 nur auf dem Stand vor dem Merge im Lab geprüft | Zusammenspiel mit P2, P3a und #59 ungeprüft | kurze Lab-Sichtprüfung | **ungeprüft** |
| Hochzeitsrhythmus: Vor dem Umschaltzeitpunkt zählt er Gemeinwesen nach der Altregel (nur Kräuterhütte und Heiler; `weddings.ts`, von der Datenbank gespiegelt). Ab dem Umschaltzeitpunkt steht im Code eine vereinheitlichte Regel als Vorschlag des Hochzeitspakets | Abweichung zwischen Gemeinwesen-Regel und Hochzeiten bleibt bis zur Aktivierung; mit dem Schalter würde eine nicht entschiedene Regel wirksam | Zielregel H1 vor jeder Aktivierung entscheiden; Schalter bleibt auf 2100 (11.3) | **Zielregel offen** (Stephan); kein Releaseblocker des Wirtschaftsumbaus |
| `lab` hat möglicherweise kein Dorf mit Rang 2 oder 3 | P2 und P3a nur durch Datenbanktests geprüft | Funktionstest, sobald ein Dorf den Rang regulär erreicht; keine Rangmanipulation | **ungeprüft** |
| Lesenutzer von Lovable darf `village_balance` nicht ausführen | Prüfpakete können Kassenstände nicht direkt prüfen | Prüfungen über Ledger-Summen formulieren | unverändert |
| Zeitabhängige Tests (`resources.pg`, `steingrube.pg`, Teile von `civic.pg`) hängen an der UTC-Uhrzeit | Fehlalarme; am 27./28.11.2026 gemessen: `civic.pg` 5 Fehlschläge vor, 0 nach Mitternacht UTC; `resources.pg` 1 vor, 7 nach – auf `main` und auf dem P4-Stand gleich | bekannt; bei Gelegenheit zeitunabhängig machen (eigener kleiner Auftrag, nicht mit einem Paket vermischen) | **bestätigt, nicht behoben** |
| **Schnappschuss-Hilfe in den Tests zu Paket B, Paket C und 0159 liest bei `purchases` und `building_moves` die Spalte `x` statt der Zeile** | Aussagen „nichts wurde gebucht“ sind dort für Kaufzeilen nicht wirklich geprüft; die Belege für Pending-Regel und Rechtepaket sind schwächer als gedacht | Hilfe berichtigen und die betroffenen Tests erneut laufen lassen (eigener kleiner Auftrag, vor einer Aktivierung des Hochzeitspakets) | **neu (Befund aus P4); offen** |
| Migrationen 0070, 0108, 0134 liegen ohne Journal-Eintrag im Ordner | unklarer Datenbankstand | Abgleich bei Gelegenheit (Lesen) | **ungeprüft** |
| Bekannte Einschränkungen der Gemeindebauten: kein Abbruch einer Baustelle; Materialzug vor der Steuerbuchung ist nur ein Versuch; kein Baubrief bei Fertigstellung | Spieler ohne Ausweg bei falscher Wahl; stille Teilfehler. **Verschärft durch D2 = B:** Eine geöffnete, unbezahlte Stufe sperrt alle Stiftungen, bis sie bezahlt ist | vor P6 bewerten, ob Abbruch oder Baubrief Releasebedingung sind; P4 zeigt den Sperrgrund mit Restbetrag im UI (umgesetzt in PR #73) | **neu bewertet** |
| ~~Umzug isolierter Dörfer~~ | – | entfällt: D3 ist gestrichen (Abschnitt 6) | **erledigt durch Streichung** |
| P3c: Rundung 4,5 Mark je Stein | Abweichung zwischen SQL und TypeScript; nicht ehrlich beschreibbare Quote | Teil von D9 und der Umsetzung | neu |
| **Hochzeitspaket × Gemeindebauten (Pending-Regel, Migration 0162)** | Die Ressourcenabrechnung (`resource_refresh_try`) bucht **nichts**, wenn eine Gemeindebaustufe in der Materialphase steht (voll bezahlt, Material unvollständig) und die Hochzeitsabrechnung des Dorfes nicht vollständig ist. Dann stehen Produktion, Ankauf, Kontingent und Materialzug dieses Dorfes; `resource_refresh_at`, `purchase_material` und `civic_raise_budget` brechen mit „wedding settlement pending“ ab. Betrifft **P2, P3a und P4** unmittelbar. **Wirksam erst ab dem Umschaltzeitpunkt:** Davor rechnet die Datenbank jede Hochzeit selbst, die Abrechnung gilt immer als vollständig. Mit dem Schalter kann der Baufortschritt von Sweep und Server-Abrechnung abhängen | Testfälle H-G1 bis H-G7 (Abschnitt 12): mit PR #73 in der Testdatenbank ausgeführt und bestanden; vor jeder Aktivierung des Schalters erneut; Sperrgrund im UI sichtbar (Feld `pending` in `resource_overview`) | **neu; nicht in `lab` beobachtet, weil nicht aktiviert** |
| **Dorf-Löschung löscht Hochzeitsbelege (CASCADE)** | Beim Löschen eines Dorfes (`abandon_village`, `purge_user_data`) gehen dessen Hochzeitsbelege, Vollständigkeitsnachweis und Quarantäne-Datensatz mit verloren. Der Belegschutz H7 schützt Einzelbelege, lässt dieses Löschen aber bewusst zu. Tragweite: Die Geldherkunft eines gelöschten Dorfes ist danach nicht mehr prüfbar; ein Quarantänefall verschwindet mit seinem Nachweis. Buchungen **anderer** Dörfer bleiben nach 0159 erhalten | Aufbewahrungsentscheidung **D14** vor der Aktivierung; bis dahin keine Archivarchitektur | **offen (D14)** |
| **0159–0164 eingespielt laut Begleitcommit, ohne dokumentierte Freigabe und ohne dokumentierte Nachher-Prüfung** | Der Datenbankstand ist nur auf Belegstufe 2 gesichert; ein Prozessverstoß gegen die Freigaberegel ist weder belegt noch ausgeschlossen | lesender Abgleich von ID und Hash, Nachher-Prüfungen dokumentieren, Freigabe nachtragen (3.2) | **offen** |
| **Betriebsdokumentation des Hochzeitspakets und `AGENTS.md` veraltet** („nichts eingespielt“, „NOT released“) | Ein späterer Auftrag könnte Migrationen erneut einspielen wollen oder den Stand falsch voraussetzen | Dokumentation bei nächster Gelegenheit berichtigen (eigener kleiner PR, Freigabe durch Stephan); bis dahin gilt 3.2 | **offen** |
| **D2/P4-Werte sind Modellwerte**; die Simulation im Repository bildet P1–P3b nicht ab | Zahlen können in der Datenbank abweichen; für die Validierung vor P6 fehlt ein Modell der gebauten Regeln im Repository | Datenbanktests zu P4 mit PR #73 ausgeführt (Abschnitt 12, 3.4); Modell für Schritt 6 bereitstellen | **neu** |
| **Stiftungszeit endet bei Inaktivität** (Folge der Entscheidung D11) | Wer länger als den Vorrat (bis 28 Tage) nicht stiftet, verliert den Zusatz; die Grundwirkung des Baus bleibt. Spannung zum Grundsatz, Inaktivität nicht zu bestrafen | mit D11 bewusst in Kauf genommen; Text und UI nennen das Ende vorab und zeigen die Resttage; in Test V2 geprüft | **entschieden; in P4 umgesetzt (Text und Karte nennen Ende und Resttage); Wirkung erst nach Aktivierung beobachtbar** |
| ~~D12 und D13 offen~~ | – | beide am 28.11.2026 entschieden (4.4, 4.5) | **erledigt** |
| ~~P4: eingespielt ohne belegte Vorher- und Nachher-Prüfung~~ | – | durch den Installationsbericht belegt: Live-IDs 167–169, Vorher 10/10, Nachher 23/23, Bestand in den dokumentierten Kennzahlen unverändert (3.4) | **erledigt** |
| **Interne Rolle `sandbox_exec`: SELECT und INSERT auf `stift_stages` durch Default-Grants, BYPASSRLS = true** | Eine interne Rolle könnte Stiftungsstufen an den Spielregeln vorbei lesen und anlegen. Ob dieselbe Default-Grant-Lage weitere Tabellen betrifft, ist nicht untersucht | **nicht eigenmächtig ändern.** Als Berechtigungsbefund dokumentiert (Installationsbericht); in der Sicherheitsprüfung bewerten, zusammen mit der Frage nach den Default-Grants insgesamt; in der Statusdokumentation erhalten (Paket M) | **neu; offen, vorgemerkt** |
| **P4-Nachprüfung in einzelnen Blöcken statt in einer READ-ONLY-Transaktion** | Die 23 Prüfungen und die Bestandskennzahlen sind einzeln belegt, nicht als ein gemeinsamer Zeitpunkt | als methodische Grenze erhalten (Abschnitt 6 des Installationsberichts); kein erneuter Lauf | **dokumentiert** |
| **P4 veröffentlicht und eingespielt, aber noch von keinem Dorf benutzt** | Kein echtes Dorf hat je eine Stiftung geöffnet; die Karte wurde nie im Browser gesehen. Die 21 Regeltests liefen auf PostgreSQL 16, die echte Datenbank ist 17.11. Fehler im Zusammenspiel mit echten Daten oder im Layout würden erst bei der Aktivierung sichtbar | Lab-Aktivierung als eigener kleiner PR nach Paket M und ausdrücklicher Freigabe (Schritt 2b); danach Ablauf mit echtem Lab-Dorf und Sichtprüfung auf Desktop und Mobil; öffentliche Aktivierung erst mit P6 | **offen** |
| **Statusdokumentation zu P4 veraltet** (`docs/p4-stiftungen.md`, `AGENTS.md`: „nicht gemergt / NOT merged, applied“) | Ein späterer Auftrag könnte 0165 erneut einspielen wollen oder den Stand falsch voraussetzen | Berichtigung in einem kleinen Dokumentations-PR (Teil von Paket M); bis dahin gilt 3.4 | **neu; offen** |
| **Gründungswarnung kennt keine Seewege** (Folge von D13) | Ein Küstenstandort ohne Landnachbarn wird als isoliert gewarnt, obwohl er über zwei Seewege die Hansestadt erreichen kann | bei der Vorbereitung von V3 getrennt ausweisen; ob die Warnung angepasst wird, entscheidet Stephan (4.5) | **neu; Hinweis, keine Änderung** |

---

## 10. Meilensteine

| Nr. | Meilenstein | Status | Was fehlt |
|---|---|---|---|
| 1 | Analyse und Zielmodell | **abgeschlossen** (Spezifikation 25.11.2026) | – |
| 2 | Ressourcenhandel und Kontor | **technisch weitgehend gebaut**: A1, Kontingent, P1 Ankauf, P3b Brunnen-Material | Kontrolle P1 ab 26.11.; öffentliche Aktivierung (P6). P3c ist offen (D9), aber kein automatischer Bestandteil. |
| 3 | Geldwirtschaft und Investitionen | **technisch weitgehend gebaut**: P2, P3a und **P4 (PR #73) gemergt**; Bau-Rücklage gestrichen; D2, D6, D10a, D11 und alle [V]-Regeln entschieden und umgesetzt. **P4 eingespielt und geprüft** (Live-IDs 167–169, Vorher 10/10, Nachher 23/23), **nicht aktiviert** | Abnahme P2/P3a (3.1a, 3.1b); für P4: Lab-Aktivierung, Ablauf mit echtem Lab-Dorf, Sichtprüfung (Schritt 2b) |
| 4 | Wachstum und Gesamtbalance | **teilweise**: #53 und P5 (#66) gemergt; vier Designprinzipien verbindlich; **D12 und D13 entschieden (28.11.2026)**; D3 gestrichen | P5-Publish und Live-Kontrolle; Lab-Sichtprüfung #53; Tests V1–V4 in Schritt 6 |
| 5 | Simulation und Balancing-Freigabe | offen; Modellwerte für D2/P4 liegen vor (Abschnitt 5), keine Freigabe | Modell der gebauten Regeln im Repository; gezielte Validierung bis zum Erreichen der Hansestadt (bei isolierten Fällen bis zum stabilen Höchstrang, max. Tag 800) mit P1–P3b und P4; Tests V1–V4 |
| 6 | Migration und Bestandsschutz | Verfahren etabliert; **0165–0167 (P4) vollständig belegt** (Installationsbericht). 0159–0164 eingespielt laut Begleitcommit, 0164 mit Live-ID 166; IDs, Hashes und Nachher-Prüfungen im Übrigen noch nicht dokumentiert, Freigaben nicht dokumentiert (3.2). 0168 außerhalb des Umbaus, Live-Status offen. Nächste freie Nummer 0169 | **Paket M:** Nachweise 0159–0164 und Live-Status 0168; Statusdokumentation berichtigen. Weiter offen: Nachher-Ergebnisse 0151/0153/0155, IDs 0145/0146; D14; Bestandsexport; Rollback-Nachweis für P6. Der Umzug entfällt |
| 7 | Anleitung, UI und Texte in acht Sprachen | **laufend je Paket**; T1 erledigt; P4-Texte in acht Sprachen gemergt | Anleitung insgesamt (beschreibt Gemeindebauten und Stiftungen bisher nicht); T1b; Texte P5 |
| 8 | Bestandskunden-Hinweis, QA, Veröffentlichung | offen | Hinweis in 8 Sprachen; Desktop- und Mobil-QA; Publish und Live-Kontrolle |
| – | Arbeitspaket G Grafik | **nicht abgeschlossen** | alle fünf Objekte, Baustellenzustände, Nachtmasken, Renderer-Integration und visuelle Abnahme; G0 ist entschieden (Abschnitt 7) |
| – | Entscheidungsqualität (Abschnitt 8) | **begonnen**: Audit, Zweitbewertung, T1 | D5, D10b, T1b, Feuerordnung, K5–K7 (D10a und D11 entschieden) |

---

## 11. Arbeitspakete und Reihenfolge

### 11.1 Erledigt (technisch) – nicht erneut beauftragen

| Paket | PR / Merge | Migration | Was zum Abschluss noch fehlt |
|---|---|---|---|
| A1 | #52 / `f8ea5a5` | 0145/0146 | Publish-Stand bestätigen |
| Gemeinwesen | #53 / `98343f8` | – | Publish-Stand; Lab-Sichtprüfung; öffentlicher Stichtag (D7) |
| P2 | #56 / `d71c035` | 0147/0148/0150 | 3.1a |
| Umsetzungssperre | #57 / `60a86bf` | 0149 | – |
| Standbild | #58 / `f0c8ec6` | – | Publish-Stand |
| Trasse frei | #59 / `ae83270` | – | Publish-Stand |
| **P1** | #60 / `a796421` | 0151/0152 | erste echte Ankaufbuchungen ab 26.11. kontrollieren; Nachher-Ergebnis 0151 dokumentieren |
| F-P2-1 | #61 / `ae0b654` | 0153/0154 | Nachher-Ergebnis 0153 dokumentieren |
| **P3a** | #62 / `3ac0ec4` | 0155/0156 | 3.1b; Nachher-Ergebnis 0155 dokumentieren |
| **P3b** | #63 / `81c5cef` | 0157/0158 | 3.1b (Nachher-Prüfung bestanden, 54/54) |
| T1 | #64 / `f6b31ce` | – | Publish-Stand |
| Rangbestätigung | #65 / `c3e42d0` | – | Publish-Stand; Kontrolle betroffener Dörfer |
| **P5 Gründungswarnung** | **#66 / `c16e9b6`** (Branch-Head `82c8a55`) | – | Publish-Stand und Live-Kontrolle; keine spielerische Abnahme durch Merge ersetzt |
| **Finanzintegrität** | PR #69 / Merge `5a4162b` | 0159; eingespielt laut Begleitcommit `9814824` | DB-ID/Hash und Nachher-Prüfung dokumentieren; Freigabe nachtragen; nicht erneut einspielen |
| **Hochzeitspaket A2/B/C** | PR #70 / Merge `ed711a9`; `main` bis `8b5512d` | 0160–0163, Begleitmigration 0164; eingespielt laut Begleitcommit `9814824` | Zielregel H1 und echter Umschaltzeitpunkt offen; D14; DB-ID/Hash und Nachher-Prüfung dokumentieren; Betriebsdokumentation berichtigen; keine Aktivierung ohne Freigabe |
| **D2-Entscheidungsvorlage (mit D6, D10a)** | Vorlage vom 27.11.2026, keine Codeänderung | – | abgeschlossen; Entscheidungen D2, D6, D10a getroffen (4.1) |
| **Abschlussvorlage P4 Stiftungen** | Vorlage vom 27.11.2026, keine Codeänderung | – | abgeschlossen; D11, D6-Endbedingung und [V]-Regeln am 27.11.2026 (21:13 Uhr) entschieden |
| **P4 Stiftungen** | **PR #73 / Merge `83a839d`** (28.11.2026) | 0165/0166 und Lovable-Begleitmigration 0167; **eingespielt und belegt: Live-IDs 167/168/169, Vorher-Prüfung 10/10, Nachher-Prüfung 23/23** (Installationsbericht) | **nicht erneut einspielen, nicht erneut prüfen.** Offen (3.4): Statusdokumentation berichtigen (Paket M); Lab-Aktivierung mit eigenem PR und eigener Freigabe, Ablauf mit echtem Lab-Dorf, Sichtprüfung Desktop/Mobil (Schritt 2b); Berechtigungsbefund `sandbox_exec` in die Sicherheitsprüfung |
| **Paket M** (Migrationsnachweise, Statusdokumentation) | PR #74 / `1d751e1`; PR #84 / `91bcf7b` | keine | **abgeschlossen** (Stephan, 29.11.2026); Live-IDs 0159–0164 = 161–166, 0168 = 170 |
| **P4 Schritt 2b** (Lab-Aktivierung, Abnahme) | PR #76 / `c9c0488`; #79, #80, #81 | 0169, 0170 (+ 0171) | **abgeschlossen laut Stephan; formale Browser-Abnahme A3–A11 entfällt ausdrücklich. Nicht erneut aufgreifen.** Öffentliche Aktivierung gehört zu P6 |
| **Küstenform** | PR #78 / `c286e92` | keine | Stichtag 30.11.2026, 00:00 UTC erreicht; offene Entscheidung zur Form siehe 4.2 |
| **D15 Monumentpreise** | PR #85 / `f903e1d` | 0172, 0173 (+ 0174) | Live-Test ab Stichtag (`docs/d15-monumentpreise.md`) |
| **D15 öffentliche Aktivierung** | PR #86 / `554a64e` | 0176, 0177 (+ 0178); Live-IDs 178–180, Vorher 6/6, Nachher 6/6 | nicht erneut einspielen; Abnahme nach dem 01.12.2026, 00:00 UTC |
| **Abschluss: Marktbrunnen ¼ (D5), Anleitung, Erstlogin-Hinweis, Berichte** | PR #87 / `8400d31` | keine | veröffentlicht 30.11.2026, 13:12:13 UTC; **Abnahme H1–H6 offen** (3.0.4); keine erneute Veröffentlichung ohne konkreten Fehler |

### 11.2 Offene Pakete in Reihenfolge (Stand Version 7.2)

Die Schritte 1–5, Paket M und Schritt 2b aus Version 7.1 sind erledigt (11.1). Der genaue Umfang von Paket M steht in Version 7.1, 11.2, und wird nicht wiederholt.

| Rang | Paket | Inhalt | Zuständig | Abhängig von | Migration |
|---|---|---|---|---|---|
| **1** | **Abnahme PR #87 / D15 nach dem Stichtag** | H1–H6 vollständig (3.0.4): echtes Bestandskonto, Desktop und Mobil, sechs Sprachen im Browser; Live-Test D15 (Tanzhaus 5.000 Mark, Ratenfeld) | Lovable; Ergebnis an Stephan | 01.12.2026, 00:00 UTC | nein |
| **2** | **Arbeitspaket G – höchste Priorität der laufenden Arbeit** | sechs Gebäudegrafiken nach 7.4: Bestätigung E1–E8 → Referenzasset Krankensaal → Abnahme → fünf weitere Motive → Serienprüfung → Sichtprüfung → Einbindung nach Freigabe → Prüfung im Spiel | Bilder: ChatGPT-Instanz/Stephan; technische Prüfung und Einbindung: Claude; Spiel: Lovable | Bestätigung der Richtlinie (PR #88) | Einbindung der Steingrube ohne Migration; Gemeindebauten siehe G0 |
| **3** | **Entscheidungen zu PR #83** | V3 (iv), V4-Grenzwert, Küstenform, Stiftung-Gegenwert; dazu D10b (4.2). Danach Merge-Entscheidung zu PR #83 | Stephan | Entscheidungsvorlage liegt vor | nein |
| **4** | **Fehlerauftrag Begegnungsboni** | 11.4. **Beginnt erst nach Fertigstellung und Abnahme aller sechs Grafiken**, nicht parallel | Claude; Live-Daten nur lesend durch Lovable | Rang 2 abgeschlossen | erst nach Diagnose zu beurteilen |
| **5** | **G0-Umsetzung** | Platzierungszertifikat, Migration, Prüfpaket, Baustellen der Ausbaustufen (7.2, E7) | Claude; Datenbank und Spiel: Lovable | ausdrückliche Freigabe von Stephan | ja |
| **6** | **Sicherheit** | veralteten Sicherheitsscan aktualisieren; Berechtigungsbefund `sandbox_exec` untersuchen (SELECT und INSERT auf `stift_stages` durch Default-Grants, BYPASSRLS; bisher nur vermerkt, nicht geändert) | Lovable (Datenbank); Claude (Analyse) | Auftrag von Stephan | offen |
| **7** | **Vor-P6-Prüfung** | unabhängige Prüfung aller Kaufpfade und Artikellisten; Validierungstests V1–V4 (PR #83; Entscheidungen aus Rang 3); Bestandsexport; Desktop- und Mobil-QA; visuelle Abnahme aller neuen Objekte | Claude, Lovable | Rang 2, 3, 5, 6 | nein |
| **8** | **P6 Öffentliche Aktivierung von Gemeindebauten und Stiftungen** – **nicht begonnen** | siehe Abhängigkeiten unten | Claude (Migration, Prüfpaket), Lovable (Einspielung, Prüfung, Publish) | Rang 7 und Freigabe | ja (Schalter) |
| A–C | Gesamt-Audit, Entscheidung D9 (P3c), gegebenenfalls Umsetzung | unverändert: kein Implementierungsauftrag, kein automatischer Releaseblocker; Reihenfolge Audit → D9 → Umsetzung | Stephan | – | nur C |

**Abhängigkeiten für P6** (alle offen; P6 darf nicht als begonnen oder abgeschlossen bezeichnet werden):

| Nr. | Voraussetzung | Stand |
|---|---|---|
| 1 | Grafikassets der fünf Gemeindebau-Objekte samt Nachtmasken, abgenommen | offen (Abschnitt 7) |
| 2 | G0-Implementierung mit Prüfpaket | Designentscheidung getroffen; Umsetzung nicht freigegeben, nicht begonnen |
| 3 | Sicherheitsbefund `sandbox_exec` | vermerkt, nicht untersucht |
| 4 | Stiftung-Gegenwert | neue Bewertung nötig (4.2) |
| 5 | Öffentliche Schalter-Migration (Rohstoffe, Ankauf, Gemeindebauten, Gemeinwesen, Stiftungen; D7) | nicht erstellt |
| 6 | Vorher-/Nachher-Prüfungen der Aktivierung | nicht erstellt |
| 7 | Aktivierungsstichtag | nicht entschieden (D7) |
| 8 | Publish und Live-Abnahme | – |
| – | **D8:** Bis zu einer ausdrücklichen Entscheidung gilt „P4 ist Voraussetzung für P6“. P4 ist technisch erfüllt und laut Stephan abgeschlossen. | – |

**Validierungstests der Vor-P6-Prüfung (Rang 7; ausgeführt in PR #83, Ergebnisse in 3.0.5).** Sie ordnen jedem der vier Prinzipien einen Test zu. Testaufbau, Laufdauer und Messgrößen sind der Vorschlag dieser Konsolidierung; Stephan bestätigt sie mit dem Auftrag zu Schritt 6. Die Bestehenskriterien von V1 und V3 folgen seit Version 6.8 den Entscheidungen D12 und D13. Voraussetzung ist ein Modell, das die gebauten Regeln (P1–P3b, P4) abbildet.

| Test | Prinzip | Testaufbau | Laufdauer / Abbruch | Messgrößen | Bestanden, wenn |
|---|---|---|---|---|---|
| **V1 Nicht-Interventionslauf** | 2 (und 1) | Dorf wird gegründet; danach **kein** Login, kein Kauf, keine Entscheidung, kein Freibrief. Je ein Lauf für Binnenland, Hügel und Küste, jeweils verbunden und isoliert (6 Läufe). | Mindestens 365 Tage (ein voller Winter). Abbruch, sobald Haushalte und Bürger 60 Tage lang um höchstens 1 % schwanken; spätestens Tag 730. | Haushalte und Bürger am Ende; erreichter Rang; Tag des Einpendelns; tiefster Wert nach dem Einpendeln (Wintertief); Kassenstand. | **Nach D12:** Jeder Lauf pendelt sich auf einem stabilen Rang ein; **ein beliebiger Rang unterhalb der Dorfgröße reicht**, der Rang Dorf muss nicht erreicht werden. Stabil heißt: Die Bevölkerung wächst nach der Gründung, Haushalte und Bürger schwanken danach 60 Tage lang um höchstens 1 %, kein Lauf fällt auf 0 oder schrumpft dauerhaft, das Wintertief unterschreitet den erreichten Rang nicht dauerhaft. **Keine Mindestzahl an Bürgern oder Haushalten.** Ein stabiler Zustand unterhalb des Weilers wird Stephan als Befund vorgelegt (4.4). |
| **V2 Inaktivität nach Aufbau** | 1 | Dörfer im Rang Dorf, Kleinstadt und Handelsstadt (aus V4-Läufen), danach kein Login mehr; mit offener, unbezahlter Gemeindebaustufe und mit ablaufender Stiftungszeit. | Bis zu 180 Tage ab dem letzten Login oder bis zum Erreichen der Hansestadt – je nachdem, was zuerst eintritt. | Bürger, Haushalte, Rang, Krankheit; Zustand von Baustelle und Stiftung. | Kein Dorf stirbt oder verliert dauerhaft seinen Bestand; Baustelle und bezahlte Stiftungsstufen bleiben erhalten; nur befristete Zusätze enden. |
| **V3 Isolation** | 3 | (i) Dorf **ohne** erreichbaren Handelsweg (weder Land noch See), aktives Profil. (ii) **Normales Inlanddorf mit mindestens zwei erreichbaren Handelsstraßen**, aktives Profil. (iii) Dorf mit **genau einem** erreichbaren Handelsweg. (iv) **Küstendorf ohne Landnachbarn mit zwei Seewegen.** (v) Dorf mit einem Land- und einem Seeweg. | Bis zum Erreichen der Hansestadt; bei isolierten Fällen ohne Hansestadt bis zum stabilen Höchstrang, spätestens Tag 800 (Diagnose-Abbruchgrenze, kein Gate). | Erreichter Höchstrang und Tag je Rang; Zahl und Art der gezählten Handelswege (`roadsFor`: Straßen, Seewege); für (i) und (iii) Wachstum und Stabilität im Höchstrang; je Fall, ob die Gründungswarnung erschien. | **Nach D13:** (i) erreicht Kleinstadt und bleibt stabil; (ii), (iv) und (v) **erreichen Hansestadt** – zwei beliebige Handelswege genügen, Seewege zählen; (iii) erreicht Handelsstadt und bleibt stabil (regelgerecht, kein Verstoß). Die Gründungswarnung erscheint für (i); ihr Verhalten in (iv) wird ausgewiesen, nicht gewertet (4.5). |
| **V4 Standort-/Charta-Matrix** | 4 (und 3) | Alle Standorttypen der Simulation × alle Freibriefe, verbundenes Dorf, regelmäßiges Profil; zusätzlich Gelegenheit und Optimierer für die langsamste und die schnellste Kombination. | Bis zum Erreichen der Hansestadt; bei isolierten Fällen ohne Hansestadt bis zum stabilen Höchstrang, spätestens Tag 800. | Tag je Rang; Tag Hansestadt; Einnahmen, Verfall, Material; Verhältnis langsamste zu schnellster Kombination. | **Jede normale Kombination erreicht Hansestadt (keine Sackgasse).** Die Unterschiede sind als Spezialisierung erkennbar und liegen in einem vertretbaren Verhältnis; den Grenzwert legt Stephan vor dem Lauf fest. |

**Instanzregel:** Vor jedem Auftrag wird `main` gegen den dann aktuellen HEAD geprüft; `91f1d33` ist die Prüfbasis dieser Fassung, kein eingefrorener Stand. Es läuft nie mehr als ein Claude-Auftrag im Wirtschaftsumbau gleichzeitig.

**Gezielte Kontrolle P1** (aus den verbindlichen P1-Tests abgeleitet, nur lesend):
- Nur echter Überlauf wird angekauft, zu 2 bzw. 3 Mark.
- Höchstens eine Zeile je Dorf und Tag.
- Die Gutschrift ist an der Kassengrenze gedeckelt (Steuer-Server und Kassenanzeige gleich).
- Kein Ankauf für Tage vor dem 26.11.2026 und keiner auf öffentlichen Welten.
- Bestehende Zeilen sind unverändert.

### 11.3 Bewusst zurückgestellt / spätere technische Aufgaben

Diese Aufgaben sind **nicht** Teil der aktuellen Arbeitsreihenfolge. Sie sind kein Releaseblocker des Wirtschaftsumbaus und werden nicht eigenständig priorisiert. Begonnen werden sie nur auf ausdrückliche Anweisung von Stephan.

| Aufgabe | Entscheidung / Stand | Bedingungen für die spätere Umsetzung |
|---|---|---|
| **Hochzeitsrhythmus an die Gemeinwesen-Regel anpassen** | **Stephans Entscheidung gilt unverändert:** Der Hochzeitsrhythmus wird nicht beiläufig geändert. **Stand im Code seit dem Hochzeitspaket:** Für Hochzeiten vor dem Umschaltzeitpunkt gilt die Altregel (nur Kräuterhütte und Heiler), von der Datenbank gespiegelt (`village_wedding_list`). Für Hochzeiten ab dem Umschaltzeitpunkt enthält `weddings.ts` eine vereinheitlichte Regel (Gemeinwesen-Zählung der Versorgungsstufe plus Dom, Universität, Klostergarten); sie ist im Code ausdrücklich als offene Designfrage und Vorschlag des Pakets markiert. Der Schalter steht auf 2100; die Regel wirkt nicht. Die technische Vorbereitung ersetzt die Entscheidung nicht. | Entscheidung der Zielregel (H1) durch Stephan; D14; Betriebsablauf nach `docs/hochzeitspaket-betrieb.md`; Testfälle H-G (Abschnitt 12); eigener PR für den Umschaltzeitpunkt nach ausdrücklicher Freigabe. |

### 11.4 Zurückgestellter Fehlerauftrag: Begegnungsboni

**Anlass:** Wiederholte Spielerbeschwerden, dass Begegnungen keine Boni mehr geben.

**Status:** Von Stephan am 30.11.2026 erteilt und **ausdrücklich zurückgestellt**. Claude hat den Auftrag entgegengenommen. Er beginnt **erst nach Fertigstellung und Abnahme aller sechs Grafikassets** und darf nicht parallel zur Grafikarbeit beginnen. Bis dahin: keine Untersuchung, keine Änderung an der Begegnungslogik. Eine Ursache ist nicht bekannt und wird hier nicht vermutet.

**Vorgehen, wenn er beginnt:**
1. Root-Cause-Analyse auf dem dann aktuellen `main`, zuerst als reproduzierbare Diagnose mit konkreten Begegnungen und Entscheidungen, einschließlich bereits gespeicherter.
2. Zu prüfen: `src/game/encounters.ts` (`ENCOUNTERS`, `choiceOf()`, `boonHours()`); `src/game/world.ts` (`effAgeBaseRaw()`, `effAge()`); Client- und Server-Datenpfad für `seed.decisions`; Migration 0140 (`boon_effects`), Ratsbuch-Umstellung und `encounter_guard`; Abweichungen zwischen TypeScript und Datenbankfunktionen; Zeitstempel, Zeitzonen, Cache, Zuordnung von `event` und `choice`; Wirkung gespeicherter Entscheidungen auf `effAge` und das tatsächliche Wachstum.
3. Gespeicherte Live-Entscheidungen werden **nur lesend durch Lovable** abgefragt.
4. Danach der kleinste mögliche Fix mit Regressionstests.

**Grenzen:** Nicht jede Begegnungsentscheidung soll einen Wachstumsbonus geben; andere gewähren andere Vorteile oder bewusst keinen rechnerischen Bonus. Keine pauschale Wachstumsänderung, kein Überschreiben des Problems mit einem anderen Bonus.
---

## 12. Abnahmekriterien

**Für jedes Paket:**
- Client, Server und Datenbank rechnen dieselben Preise, Mengen und Wirkungen; gezielte Tests grün.
- Prüfpaket vor dem Einspielen, Nachher-Prüfung nach dem Einspielen, **beide dokumentiert** (mit DB-ID und Hash).
- **Stephans Freigabe für das Einspielen ist dokumentiert** (Datum, Umfang).
- Texte in acht Sprachen, die die Wirkung ehrlich und in richtiger Größe benennen.
- **Status in den Ebenen aus 3.1 getrennt festgehalten:** Code-Merge, Migration, Lab-Aktivierung, Veröffentlichung, öffentliche Aktivierung, spielerische/visuelle Abnahme. Ein Merge gilt nie als Abnahme.

**Für ein neues Gebäude oder eine sichtbare Ausbaustufe zusätzlich:** visuelle Abnahme nach Abschnitt 7.

**Für P4 Stiftungen (aus der Abschlussvorlage; gegen eine echte Datenbank zu zeigen).** **Stand 28.11.2026:** Alle folgenden Kriterien, S1–S5 zur additiven Stiftungszeit und H-G1–H-G7 sind gegen eine echte PostgreSQL-Testdatenbank mit vollständigem Schema gezeigt (PR #73). **Seit Version 6.9 zusätzlich belegt** (Installationsbericht): Vorher-Prüfung 10/10 und Nachher-Prüfung 23/23 in der echten Datenbank mit Live-ID und Hash; Bestand in den dokumentierten Kennzahlen unverändert; Ebenenstatus in 3.4. **Für die Abnahme fehlen noch:** der Spielablauf mit einem echten Lab-Dorf und die visuelle Abnahme (Schritt 2b); eine gesonderte Freigabe zum Einspielen ist in den Claude vorliegenden Unterlagen nicht dokumentiert. Die 21 Regeltests und die 23 Live-Nachprüfungen sind zwei verschiedene Nachweise.
- **Vorrang (D2):** Jede Stiftungszahlung wird abgelehnt, solange eine Gemeindebaustufe ohne volle Bezahlung existiert, auch bei gleichzeitigen Anfragen (letzte Rate und Einzahlung im selben Moment).
- **Kein automatischer Abfluss:** Kein Tageslauf und kein Login erzeugt eine Stiftungs-Geldzeile. Nachweis über ein Dorf, das 30 Tage nicht besucht wird.
- **Teilzahlung:** Betrag unter 1 Mark, über dem Rest oder über dem Kassenstand wird abgelehnt; doppelt gesendete Anfragen buchen einmal; der Preis bleibt nach dem Öffnen fest.
- **Reservierung (D6):** Solange das Material der offenen Gemeindebaustelle unvollständig ist, bekommt eine Stiftung nur Kontingent über deren Restbedarf; mit dem vollständigen Materialeingang endet die Reservierung. Ein Küstendorf baut Spital 3 mit laufenden Stiftungen höchstens zwei Wochen später als ohne.
- **Offene Tage:** Vor jedem Abschluss mit Kontoranteil werden offene Tage nachgebucht (H-G6).
- **Wirkung (D11):** Krankheitsrisiko (Spital, ×0,85) und Kontorpreis (Waage, ×0,85) rechnen in Client, Server und Datenbank dieselbe Stiftungszeit; die Wirkung beginnt mit dem Abschluss und endet nach 14 Tagen je Stufe auf den Tag; vergangene Steuertage bleiben unverändert.
- **Grenze (D11):** Mit mehr als 14 Tagen verbleibender Stiftungszeit lässt sich keine Stufe öffnen; der Vorrat übersteigt nie 28 Tage; die Wirkung verstärkt sich durch weitere Stufen nicht. Höchstens eine Öffnung je Bau in 7 Tagen.
- **Keine Nebenwirkung:** Stiftungszeilen zählen nicht als Gebäudekauf (Aufträge, Erlass) und nicht als Gemeinwerk (D10a).
- **Sichtbarkeit:** Jeder Sperrgrund erscheint im UI mit Betrag oder Datum, in acht Sprachen.
- **Bestand:** Bestehende Dörfer, Kontostände und gebuchte Steuertage sind nach der Migration unverändert.

**Testfälle Hochzeitspaket × Gemeindebauten (H-G).** Abnahmekriterium für P4 und Voraussetzung für jede Aktivierung des Umschaltzeitpunkts; betrifft P2 und P3a ebenso:

| Nr. | Fall | Erwartet |
|---|---|---|
| **H-G1** | Vor dem Umschaltzeitpunkt, Stufe in der Materialphase | Die Abrechnung meldet nie „pending“; Materialzug, Produktion und Ankauf laufen wie vor 0162. |
| **H-G2** | Nach dem Umschaltzeitpunkt, Stufe in der Materialphase, Hochzeitsabrechnung unvollständig | Es wird **nichts** gebucht (keine Produktion, kein Ankauf, kein Kontingent, kein Materialzug); Aufrufer erhalten „wedding settlement pending“, nie „not enough money“; `resource_overview` meldet `pending`. |
| **H-G3** | Wiederaufnahme nach vollständiger Abrechnung | Alle zurückgehaltenen Tage werden in Tagesreihenfolge nachgebucht; Bestände, Ankaufgutschriften, Kontingent (höchstens 30 Tage) und Kontorkäufe sind identisch mit einem Lauf ohne Unterbrechung. Keine doppelte und keine fehlende Buchung. |
| **H-G4** | Buchungsreihenfolge | Hochzeitsbelege werden vor den nachgeholten Ressourcentagen wirksam; ein Kontorkauf eines nachgeholten Tages rechnet nur mit Geld, das an diesem Tag vorhanden war. |
| **H-G5** | Stufe in der Finanzierung oder in der Bauphase | Keine Zurückhaltung; die Pending-Regel greift nur in der Materialphase. Raten und Abschlusszeile laufen. |
| **H-G6** | P4: Stiftungsabschluss mit Kontoranteil während „pending“ | Der Abschluss bricht ohne Buchung ab und nennt den Grund. Eine Einzahlung ohne Materialanteil folgt der allgemeinen Geldprüfung. |
| **H-G7** | Dauer der Verzögerung | Für ein Dorf ohne Login und für einen ausgefallenen Sweep ist gemessen, wie lange die Materialphase steht; die Verzögerung endet mit der Abrechnung, ohne Materialverlust; der Zustand ist im UI erkennbar. |

**Für den Release (P6 und Publish):**
- **Prinzip 1:** Kein Dorf stirbt automatisch oder endgültig durch Inaktivität, Versorgungsschwankungen oder wirtschaftliche Fehlentscheidungen; endgültige Aufgabe erfolgt durch den Spieler. **Nachweis: Tests V1 und V2.**
- **Prinzip 2:** Ein Dorf entwickelt sich ohne aktive Eingriffe zu einem stabilen passiven Zustand. **Nach D12 reicht ein beliebiger stabiler Rang unterhalb der Dorfgröße; keine Mindestgröße. Nachweis: Test V1.**
- **Prinzip 3:** Aktives Spielen ermöglicht den Weg bis zur Hansestadt; Ausnahme ist Isolation nach 4.5. **Nach D13 genügen zwei beliebige Handelswege, Seewege zählen.** Ein Dorf mit zwei erreichbaren Handelswegen erreicht Hansestadt; ein Dorf mit genau einem endet regelgerecht bei Handelsstadt, eines ohne bei Kleinstadt. **Nachweis: Tests V3 und V4.**
- **Prinzip 4:** Geografie und Charta führen zu erkennbaren Spezialisierungen; keine normale Standort-/Charta-Kombination ist eine Sackgasse. **Nachweis: Test V4** mit vorab festgelegtem Grenzwert für das Verhältnis.
- Ressourcenhandel ist über die Dorf- und Stadtphase relevant; das Kontor ist Sicherheitsnetz.
- Keine ungewollten langen Investitionspausen zwischen den Rängen; keine Pflichtinvestition für alle Spielertypen.
- Gemeindebauten werden nicht durch Stiftungen finanziell ausgebremst: **D2 ist entschieden (Variante B) und in P4 umgesetzt; in der Testdatenbank gezeigt (K1), in `lab` noch nicht beobachtet.**
- Jede Stiftungsstufe hat einen festgelegten, tatsächlich eintretenden Gegenwert (D11 = Stiftungszeit; in der Testdatenbank gezeigt, K5 und S1–S5; Abnahme in `lab` offen).
- Isolierte und vernetzte Dörfer entwickeln sich sinnvoll; die Gründungswarnung ist live. **Die frühere Umzugsbedingung entfällt** (D3 gestrichen, Abschnitt 6).
- Keine als spielwirksam präsentierte Entscheidung mit irreführenden Kosten, Nutzen oder Folgen (Abschnitt 8).
- **D15 ist vor P6 entschieden, sofern Monumentpreise der Dorf-/Stadtphase geändert werden sollen.** Falls Preis- oder Finanzierungsregeln bis zur Hansestadt beschlossen werden, müssen die gewählten Regeln, Übergänge bestehender Spielstände und Wirkungen vor P6 implementiert und nach Abschnitt 12 geprüft sein. Oper und wiederkehrende Geldsenken der Hansestadt-Phase sind ausdrücklich ausgenommen. Eine offene Empfehlung F ist kein Abnahmenachweis. **[Erfüllt in Version 7.2: D15 entschieden, umgesetzt und öffentlich auf 01.12.2026 gesetzt.]**
- P2, P3a und P3b nach 3.1a und 3.1b abgeschlossen; **P4 nach 3.4 abgenommen** (Installationsnachweise liegen vor; es fehlen Lab-Ablauf und Sichtprüfung), sofern D8 nichts anderes bestimmt.
- Der Berechtigungsbefund zu `sandbox_exec` ist in der Sicherheitsprüfung bewertet.
- P3c ist **kein** Releasekriterium, solange Stephan es nicht ausdrücklich dazu erklärt (D9).
- Bestehende Spielstände sicher migriert, Rollback nachgewiesen, Bestandsexport vorhanden; Migrationsnachweise bis zur höchsten eingespielten Nummer dokumentiert (3.2).
- Anleitung, UI, Hilfe- und Ereignistexte in acht Sprachen.
- Alle neuen oder sichtbar veränderten Objekte optisch abgenommen.
- Desktop- und Mobil-QA durchgeführt.
- Einmaliger Hinweis an alle bisher aktiven Spieler.
- Live-Version nach dem Publish kontrolliert.

**Ausdrücklich keine Releasekriterien:**
- vollständige Geldverwendung im zweiten Wirtschaftsjahr oder ein 730-Tage-Gate;
- allgemeine Audits ohne konkrete offene Frage (das Gesamt-Audit vor D9 ist an P3c gebunden und selbst kein Releasekriterium);
- neue Mechaniken ohne klaren Nutzen;
- Inhalte der Hansestadt-Phase;
- die Aktivierung des Hochzeitspakets.

Validierung erfolgt gezielt bis zum Erreichen der Hansestadt. Bei isolierten Fällen ohne Hansestadt wird bis zum stabilen Höchstrang, längstens bis Tag 800, geprüft. Es gibt keine Verlängerung der Läufe in die separate Hansestadt-Spielphase.

---

## 13. Aufwandsschätzung

Die ursprüngliche Schätzung von 28–42 Prompt-Runden wird nicht fortgeschrieben. Die tatsächlich verbrauchten Runden für A1 bis T1 wurden nicht gezählt.

### 13.1 Schätzung für die verbleibenden aufgeführten Pakete

Grobe Spannen je Paket, einschließlich Prüfpaket, Einspielen und Nacharbeit.

**Diese Tabelle umfasst nur die hier aufgeführten Pakete.** Sie enthält:
- nicht das Arbeitspaket G (Grafik);
- nicht die Umsetzung von P3c;
- nicht die bewusst zurückgestellten Aufgaben (11.3).

| Paket | Spanne (Runden) | Unsicherheit |
|---|---|---|
| Kontrolle P1, Publish-Stand, Nachher-Prüfungen nachtragen | 1 | gering |
| G0-Entscheidung und Platzierungsdesign | abgeschlossen (Entscheidung) | Implementierung separat; Aufwand noch offen |
| Entscheidungsqualität (T1b, Feuerordnung, K5–K7, Vorlagen D5/D10b) | 2–4 | mittel |
| P4 Stiftungen: Implementierung und Prüfpaket | erledigt (PR #73) | – |
| P4: Lab-Aktivierung und Abnahme (Schritt 2b) | 1–2 | mittel (erster Kontakt mit echten Daten und echtem Layout) |
| Paket M (verkleinert): Migrationsnachweise 0159–0164, Live-Status 0168, Statusdokumentation berichtigen | 1 | gering; kleiner als in Version 6.8, weil die P4-Nachweise vorliegen (hängt an `live-journal.json` bzw. an lesenden Abfragen durch Stephan / Lovable) |
| D15: Monumentpreise bis zur Hansestadt | **erledigt in Version 7.2** (PR #85, #86) | erst nach Stephans Entscheidung; Umfang der Preis- und Übergangsänderungen offen |
| Gesamt-Audit (Umfang offen; ohne Wiederholung der Vorarbeiten) | 1–3 | hoch, bis der Umfang feststeht |
| Vor-P6-Prüfung mit Tests V1–V4, Texte, Hinweis, QA | 5–8 | mittel bis hoch (Modell der gebauten Regeln fehlt im Repository) |
| P6, Publish, Live-Kontrolle | 2–3 | mittel |

**Summe der bisher geschätzten Pakete:** grob 13–22 Runden (1 + 2–4 + 1–2 + 1 + 1–3 + 5–8 + 2–3). D15 ist darin **nicht enthalten**, weil Umfang und Umsetzungsentscheidung offen sind. Die P4-Installationsnachweise verursachen keinen weiteren Prüfaufwand; Paket M bleibt bei einer Runde. Das ist eine Größenordnung, keine Zusage und **keine Gesamtschätzung des verbleibenden Projekts.**

### 13.2 Große Unbekannte (getrennt ausgewiesen, nicht geschätzt)

Die frühere Unbekannte „Umsetzung des Umzugs isolierter Dörfer“ entfällt mit der Streichung von D3; sie blockiert P6 nicht mehr.

| Unbekannte | Warum nicht schätzbar | Wann schätzbar | Bedeutung für den Release |
|---|---|---|---|
| **Arbeitspaket G (Grafik)** | fünf Objekte mit Entwurf, Sprites, Baustellenzuständen, Nachtmasken und Integration; Aufwand hängt an Werkzeug, Abnahmeschleifen und G0 | nach G0 und dem ersten abgenommenen Objekt | blockiert den Abschluss von P2 und P3a und damit P6; bestimmt wahrscheinlich den frühesten Releasetermin mit |
| **P3c-Umsetzung** | Ob und wie, ist offen (D9). Laut E1 wäre die Variante `waage3` „klein bis mittel, etwa wie P3b plus Ankauf-Teil“; das gilt nur für diese Variante. | nach D9 | nur, wenn D9 P3c zum Releasebestandteil macht |

---

## 14. Änderungen

### 14.0 Version 7.2 gegenüber Version 7.1 (30.11.2026)

- **Prüfbasis** von `26a88d9` auf `main` = `91f1d33` gehoben; neuer maßgeblicher Statusabschnitt **3.0** (PRs #74–#88, Migrationen 0159–0179 mit Belegart, Schalterstand, Abnahme H1–H6, Simulation).
- **Sechs Ebenen** statt vier als verbindliche Unterscheidung (Kopf, Abschnitt 0): Designentscheidung, Empfehlung, Merge, Einspielung, Publish/Aktivierung, Abnahme.
- **Erledigt eingetragen** (11.1): Paket M (PR #74, #84), P4 Schritt 2b (PR #76; P4 laut Stephan abgeschlossen, A3–A11 entfallen), Küstenform (PR #78), D15 (PR #85), D15 öffentlich (PR #86), Abschluss-PR #87.
- **Entscheidungsregister** (4.2): **D15** und **D5** von „offen“ nach „entschieden“; D7 für D15 gesetzt; **D10b** neu gefasst (keine Rechenwirkung im Code, Abgleich mit dem Gegenwert-Grundsatz offen); neu als offen: **V3 (iv), V4-Grenzwert, Küstenform, Stiftung-Gegenwert, E1–E8, Merge von PR #83 und #88**. Die frühere Empfehlung „Stiftungen als Ehrensache“ ist zurückgezogen.
- **Abschnitt 7 (Arbeitspaket G) neu gefasst:** sechs Einzelbilder einschließlich Steingrube; Richtlinie aus PR #88 als Grundlage (nicht gemergt, nicht bestätigt); Produktionsverfahren mit Referenzasset Krankensaal; E1–E8 als unbestätigte Empfehlungen; G0-Entscheidung unverändert, Umsetzung getrennt.
- **11.2 neu gefasst:** Reihenfolge Abnahme #87/D15 → Arbeitspaket G → Entscheidungen zu PR #83 → Begegnungsboni → G0-Umsetzung → Sicherheit → Vor-P6-Prüfung → P6; P6-Abhängigkeiten aktualisiert (Grafiken, G0, `sandbox_exec`, Stiftung-Gegenwert, Schalter-Migration, Prüfungen, Stichtag, Publish); D8 unverändert.
- **11.4 neu:** zurückgestellter Fehlerauftrag Begegnungsboni.
- **Unverändert übernommen** aus Version 7.1: Abschnitte 1, 2, 3.1–3.5 (als Stand 28./29.11.), 4.1, 4.3–4.5, 5, 6, 8, 9, 10, 11.3, 12, 13, die Änderungshistorie und Anhang A. Abschnitt 3.5 (Robustheitsprüfung) ist durch die Entscheidung D15 in der Sache erledigt und bleibt als Herleitung stehen. Abschnitt 10, 12 und 13 sind nicht auf den neuen Stand umgeschrieben; bei Widerspruch gelten 0, 3.0, 4.2, 7 und 11.
- **Keine** Spielmechanik, Migration, Aktivierung oder Freigabe ist mit dieser Fassung verbunden.

### 14.1 Version 6.2 gegenüber Version 6.1

**Projektstand (Fakten aus dem Repository):**
1. Prüfbasis von `ae83270` auf `f6b31ce` aktualisiert.
2. #53 als gemergt eingetragen (`98343f8`); die Probemerge-Angaben aus 6.1, 3.3 sind Historie.
3. P1 (#60, 0151/0152) als gemergt und eingespielt eingetragen; laut Stephan veröffentlicht; `ankauf_since` in `lab` 26.11.2026. Offen ist die Kontrolle der ersten echten Buchung.
4. F-P2-1 (#61, 0153/0154) neu aufgenommen; in 6.1 nicht enthalten.
5. P3a (#62, 0155/0156) als gemergt und eingespielt eingetragen, mit Stufentabelle, `civic_raise_budget` und erneuerten Supabase-Typen.
6. P3b (#63, 0157/0158) als gemergt und eingespielt eingetragen.
7. T1 (#64), Standbild (#58) und Rangbestätigung mit Umsetzungen (#65) aufgenommen.
8. Migrationstabelle bis 0158 erweitert und in vier Belegstufen getrennt: Datei und Hash, Einspielen laut Begleitcommit, bestätigte DB-ID und DB-Hash, Nachher-Prüfung mit Ergebnis.
   - DB-IDs 149–160 sind durch den Bericht 54/54 bestätigt.
   - Nachher-Prüfung P3b bestanden.
   - Paketeigene Nachher-Ergebnisse 0151, 0153 und 0155 sowie die DB-IDs von 0145/0146 sind nicht dokumentiert.
   - Nächste freie Nummer 0159.
9. Statustabelle um die Ebene „Client veröffentlicht“ erweitert. Unbelegte Angaben sind als **ungeprüft** markiert, nicht geraten.
10. Neuer Abschnitt 3.1b: Abschlusskriterien für P1, P3a und P3b nach dem Muster von P2.

**Entscheidungen:**

11. **D1** von „offen“ nach „entschieden und umgesetzt“ verschoben (×0,90), mit Verweis auf die Entscheidungsvorlage.
12. **P3c / Widerspruch W1 aufgelöst** (4.3):
    - „Brunnen 2: Ankaufquote 75 %“ gestrichen.
    - Der Marktbrunnen ist ausdrücklich nicht Träger; seine Funktionen bleiben unangetastet.
    - Die Formulierung in E1, Abschnitt 1 („Kaufhaus schaltet frei“), ist auf „Kandidat“ zurückgestuft.
    - P3c ist offene Entscheidung D9 mit Gesamt-Audit als Voraussetzung.
    - Schütting als ungeeignet vermerkt.
    - Wirtschaftlichkeit (8–15,50 Mark je Tag, 3,5–7 Jahre Amortisation) und Rundungsfrage (4,5 Mark je Stein) festgehalten.
    - Kein Träger, kein Preis, keine Wirkung festgelegt.
13. Neue offene Punkte aufgenommen:
    - D9 (P3c).
    - D10a (K4, vor P4) und D10b (K1/K2, vor P6). Die Empfehlungen der Zweitbewertung sind nur als Empfehlung vermerkt.
    - G0 in die Entscheidungsliste übernommen, ohne Vorauswahl; dazu eine technische Entscheidungsvorlage als Vorbereitungspunkt.
14. D4 und D5 um die Vorschläge aus Audit und Zweitbewertung ergänzt, ausdrücklich als nicht beschlossen.
15. Marktbrunnen als eigener Begriff in Abschnitt 2 („Versorgungsinfrastruktur“, nicht Gemeindebau).
16. Parallelregeln: die P1-spezifischen Regeln als erfüllt markiert; die allgemeinen Regeln gelten weiter.
17. Arbeitsregel „mehrere Lieferdateien als ein ZIP“ aufgenommen.

**Planung:**

18. Abschnitt 11 neu gegliedert:
    - Die erledigten Pakete (11.1) erscheinen nicht mehr als nächste Schritte.
    - Neue Reihenfolge der offenen Pakete (11.2).
    - Gesamt-Audit, D9 und P3c-Umsetzung stehen als eigene Kette A → B → C ohne festen Termin. P3c ist kein Implementierungsauftrag und nicht automatisch ein Releaseblocker.
    - Neuer Abschnitt 11.3 „Bewusst zurückgestellt“ mit dem Hochzeitsrhythmus (Stephans Entscheidung).
19. Meilensteine 2–4, 6, 7 und Entscheidungsqualität auf den tatsächlichen Stand gebracht.
20. Risiken aktualisiert:
    - Erledigt: 34 Stellen, Supabase-Typen.
    - Neu: Serverfunktionen erst mit Publish, nicht dokumentierte paketeigene Nachher-Ergebnisse, Migrationen ohne Journal-Eintrag, P3c-Rundung.
    - Zurückgestellt: Hochzeitsrhythmus.
    - Ungeprüft: Lab-Ränge, #53-Sichtprüfung.
21. Abnahmekriterien: Getrennte Dokumentation der Ebenen ist ausdrücklich verlangt. P3a/P3b sind in die Releasekriterien aufgenommen. P3c ist ausdrücklich kein Releasekriterium, solange Stephan nichts anderes entscheidet.
22. Aufwandsschätzung auf die verbleibenden Pakete umgestellt (17–31 Runden, nur aufgeführte Pakete, ohne zurückgestellte Aufgaben). P3c-Umsetzung als dritte Unbekannte ausgewiesen.
23. Abschnitt 1 um den Befund zum Geldverfall ergänzt (keine Zieländerung). Abschnitt 5 um einen Prüfhinweis für die D2-Vorlage ergänzt.
24. Abschnitt 6 um die neuen Spielstände ergänzt, die ein Umzug erhalten muss.
25. Abschnitt 8 mit dem Stand nach Audit, Zweitbewertung und T1. Offene Textpunkte T1b, Feuerordnung, K5–K7 benannt.

**Nicht geändert:**
- Wirtschaftswerte der Spezifikation.
- Gemeindebau-Werte.
- D2, D3, D6, D7, D8 inhaltlich.
- Lieferumfang Grafik.
- Releasegrenzen.

### 14.2 Bereinigung innerhalb von Version 6.2 (erste Fassung → bereinigte Fassung, 26.11.2026)

Die erste Fassung ist als `Samenland_Masterplan_Wirtschaftsumbau_v6.2_2026-11-25_Zwischenstand1.md` archiviert. Korrekturen auf Anweisung von Stephan:
1. **Hochzeitsrhythmus** aus der offenen Arbeitsreihenfolge entfernt und in den neuen Abschnitt 11.3 „Bewusst zurückgestellt / spätere technische Aufgaben“ verschoben. Er ist kein Releaseblocker und wird nicht eigenständig priorisiert. Aufwand, Meilenstein 4 und Risikotabelle sind angepasst.
2. **D10 aufgeteilt** in D10a (K4, vor P4) und D10b (K1/K2, vor P6). Die Empfehlungen der Zweitbewertung bleiben Empfehlungen. P4 hängt jetzt an D10a.
3. **Migrationsstatus präzisiert** (3.2):
   - vier Belegstufen je Migration;
   - Bericht 54/54 als formale Nachher-Prüfung von P3b eingeordnet, einschließlich der Bestätigung der DB-IDs 149–160;
   - keine DB-ID mehr aus der Nummernfolge;
   - nicht Belegtes als „nicht dokumentiert“ gekennzeichnet.
4. **P3c:**
   - Die Empfehlung der Zweitbewertung, P3c bis nach P4 und P6 zurückzustellen, steht jetzt deutlich im Plan.
   - P3c ist ausdrücklich kein Implementierungsauftrag und nicht automatisch ein Releaseblocker. Die Bedingung „D9 vor der Vor-P6-Prüfung entschieden“ aus der ersten Fassung ist entfernt.
   - E1, Gebäude-Audit und Zweitbewertung sind als bestehende Vorarbeiten aufgeführt. Der Umfang des Gesamt-Audits steht als konkrete offene Frage in 4.3.
5. **Redaktionell:**
   - Prüfbasis präzisiert: `f6b31ce` enthält #65 als integrierten Vorgängerstand von #64.
   - Meilenstein 6 trennt das etablierte Verfahren vom tatsächlich dokumentierten Nachweisstand.
   - Das Änderungsprotokoll hat genau eine Überschrift „14. Änderungen“, mit getrennten Unterabschnitten.
6. **G0** bleibt ohne Vorauswahl offen. Neu ist der Vorbereitungspunkt „technische Entscheidungsvorlage G0“ (7.2, 11.2 Schritt 2a).
7. **Korrektur am Konsolidierungsbericht (26.11.2026, nach der bereinigten Fassung):** Seine Pakettabelle gab in der Migrationsspalte DB-IDs ohne Kennzeichnung an, z. B. „153/154“ für P1. Das widersprach scheinbar den Migrationsnummern in diesem Plan.
   - Geprüft wurde gegen Migrationsdateien, Journal, Begleitcommits, die Soll-Zeilen A03–A12, A90 und A92 aus Prüfpaket 0157 (Soll-Hashes = Dateien auf `main`) und den Befund 54/54.
   - Ergebnis: Migration 0151–0158 ↔ DB-ID 153–160; die Angaben in diesem Plan (3.2, 3.1b) sind richtig. Korrigiert wurde nur der Bericht.
   - Dieser Plan ist außer diesem Vermerk unverändert.

Keine weiteren inhaltlichen Änderungen.

### 14.3 Version 6.3 gegenüber Version 6.2 (27.11.2026)

1. Prüfbasis aktualisiert: `main` zum dokumentierten Merge-Zeitpunkt auf `c16e9b6` (PR #66); P5 ist mit regulärem Merge-Commit integriert.
2. P5 in Kurzfassung, Meilensteinen und Paketstatus als gemergt ergänzt. P5a/P5b umfassen tatsächliche Reichweite 80/120 und gemeinsame Berechnung aus einer Probe. Prüfbericht: 1.827 Tests bestanden, 159 datenbankabhängige Tests übersprungen, Typecheck/Build erfolgreich, Browser-QA 16/16. Kein Publish, keine Migration und kein Datenbankzugriff im Zuge des Merges.
3. G0 als von Stephan getroffene Designentscheidung dokumentiert: Spielerplatzierung, echter 1×1-Kachelanspruch, Modell A mit je einem wachsenden Spital- und Waagekomplex; keine automatische Platzierung, kein Overlay, keine 2×2-Ausweichlösung. Implementierung und Grafiken bleiben offen.
4. D2, D6 und D10a bleiben ausdrücklich unentschieden. Nächster Einzelauftrag ist eine D2-Entscheidungsvorlage gegen das gebaute P2/P3a, einschließlich D6 und D10a-Abhängigkeit.
5. Umzugs-Machbarkeitsprüfung D3 bleibt offen und wird nach Abschluss des D2/P4-Entscheidungsblocks als nächster Einzelauftrag bearbeitet.
6. Arbeitsorganisation präzisiert: nur eine Claude-Instanz gleichzeitig im Wirtschaftsumbau; keine parallelen Masterplan-Aufträge. Instanz A bleibt schnelle Bugfix-Instanz und wird nicht für größere Wirtschaftsanalysen eingesetzt. Der D2-Auftrag geht an eine neu eröffnete dedizierte Claude-Instanz.
7. Historische Version 6.2 bleibt unverändert erhalten; Version 6.3 ist die neue verbindliche Arbeitsgrundlage.

**Nicht geändert:** Wirtschaftsparameter und Spezifikationswerte; keine Entscheidung zu D2, D6, D10a, D3 oder D9; keine Implementierungs-, Migrations- oder Publish-Freigabe.

### 14.4 Version 6.4 gegenüber Version 6.3 (27.11.2026)

1. Prüfbasis von `c16e9b6` auf `8b5512d` aktualisiert; 17 Commits nach dem v6.3-Stand. Der alte Detailstatus 3.1/3.2 bleibt als historischer Snapshot erhalten; der aktuelle Overlay-Status steht in 3.0.
2. Finanzintegrität PR #69 / Migration 0159 aufgenommen. Repository-Integration wird nicht mit Live-Einspielen gleichgesetzt.
3. Hochzeitspaket PR #70 / Migrationen 0160–0163 und Begleitmigration 0164 aufgenommen. Zielregel und echter Umschaltzeitpunkt bleiben offen. Der Live-Einspielstatus ist wegen widersprüchlicher Indizien ausdrücklich ungeklärt; Betriebsdokumentation und lesende DB-Prüfung haben Vorrang vor Commit-Titeln.
4. Vier verbindliche Designprinzipien ergänzt: Dörfer sterben nicht ohne Aufgabe; passives Wachstum bis Dorfgröße; aktiver Weg zur Hansestadt außer bei Isolation; Geografie/Charta erzeugen ausgewogene Spezialisierungen statt Sackgassen.
5. Konkreten offenen Punkt `WILD_MAX = 32` versus formale Dorfschwelle 40 Haushalte/120 Bürger aufgenommen. Keine Parameteränderung vor Klärung, ob „Dorfgröße“ den formalen Rang meint.
6. D2-Auftrag bleibt der nächste Schritt. Die Designprinzipien werden als Leitplanken berücksichtigt, ohne den D2-Auftrag in ein Gesamt-Audit auszuweiten. Reihenfolge D2/D6/D10a → P4 → D3 bleibt erhalten.
7. Release-Abnahme um die vier Prinzipien ergänzt; Validierung muss Nicht-Intervention, aktive Entwicklung, Isolation und Standort-/Charta-Vergleich ausdrücklich abdecken.
8. G0-Entscheidung im offenen Entscheidungsregister korrigiert und mit Abschnitt 7.2 abgeglichen: Spielerplatzierung, 1×1, Modell A; Umsetzung und Grafik bleiben offen.

**Nicht geändert:** bereits beschlossene Wirtschaftsparameter; D1; D2, D6, D10a, D3, D9; keine Freigabe zum Einspielen/Aktivieren von Migrationen, zum Hochzeitsschalter oder zum öffentlichen Publish.

### 14.5 Version 6.5 gegenüber Version 6.4 (27.11.2026)

1. **D2/P4-Block nachgetragen.** Als Entscheidungen von Stephan vom 27.11.2026 geführt: D2 = Variante B, D6 mit Reservierung (Wortlaut in 4.1), D10a = nein, „Bau“ = Komplex, Zahlung nur durch Spieleraktion. Betroffen: Kopf, Kurzfassung, Begriffe, 3.1, 4.1, 4.2, Abschnitt 5 (neu geschrieben, mit den Modellwerten der Vorlagen), 8, 9, 10, 11, 12, 13.
2. **Die Frage „Greift D2 überhaupt?“ ist als beantwortet eingetragen** (5.1); der Prüfauftrag ist entfernt.
3. **P4-Grundwerte in 4.1 aufgenommen**, mit Herkunft je Wert: Spezifikation, Entscheidung, noch nicht bestätigter Regelvorschlag der Abschlussvorlage. Kein Wert wurde ergänzt, der in keiner Quelle steht.
4. **Neue Entscheidungsnummern (offene Fragen, keine getroffenen Entscheidungen):** D11 (Wirkung einer Stiftungsstufe; in 6.5 „letzter Designblocker“ genannt, in 6.6 präzisiert, siehe 14.6), D12 (Definition „Dorfgröße“, Release-Gate), D13 (Abgrenzung der Isolationsausnahme), D14 (Aufbewahrung von Hochzeitsbelegen bei Dorf-Löschung). H1 (Hochzeits-Zielregel) wird als Verweis geführt.
5. **Entscheidungsregister geteilt** in offene und entschiedene Punkte. G0 steht nicht mehr unter den offenen Entscheidungen; Umsetzung und Grafik bleiben offene Aufgaben.
6. **Migrationen 0159–0164 berichtigt:** „eingespielt laut Begleitcommit `9814824`“ statt „widersprüchlich/ungeklärt“; DB-ID, DB-Hash und Nachher-Prüfung nicht belegt; Betriebsdokumentation als veraltet eingeordnet; Freigabe von Stephan zum Einspielen als **nicht dokumentiert** geführt. Nächste freie Nummer 0165.
7. **Commit-Zuordnung berichtigt:** PR #69 = Merge-Commit `5a4162b`. `9814824` ist der Lovable-Begleitcommit (Begleitmigration 0164, Journal, neu erzeugte Supabase-Typen).
8. **Zwei neue Hochzeitspaket-Risiken** in Abschnitt 9: Pending-Regel bei offener Gemeindebaustelle (mit der Präzisierung, dass sie erst ab dem Umschaltzeitpunkt wirksam wird und nur die Materialphase betrifft) und Verlust von Belegen bei Dorf-Löschung (CASCADE). Dazu die Testfälle H-G1 bis H-G7 in Abschnitt 12.
9. **3.3, Risikotabelle und 11.3 an den Stand nach dem Hochzeitspaket angepasst.** Stephans Entscheidung, den Hochzeitsrhythmus nicht beiläufig zu ändern, bleibt getrennt bestehen.
10. **Vier Designprinzipien mit offenen Entscheidungsfragen und Tests verbunden:** 4.4 als offene Frage D12 mit Frist; neuer Abschnitt 4.5 zur Isolation; Tests V1–V4 in 11.2 Schritt 6 mit Testaufbau, Laufdauer, Messgrößen und Bestehenskriterium; Abschnitt 12 verweist je Prinzip auf seinen Test.
11. **Struktur:** Der alte Snapshot (3.1, 3.2, 3.4 aus v6.4) steht jetzt als Historie in Anhang A. Abschnitt 3 ist die einzige aktuelle Statusauskunft. 3.1a und 3.1b bleiben als verbindliche Abschlusskriterien in Abschnitt 3.
12. **Kopf:** Version 6.3 und 6.4 in die Liste der unverändert archivierten Vorgänger aufgenommen; Tabelle der vier Stufen Entscheidung / Vorlage / Implementierung / Abnahme ergänzt; „nicht dokumentiert“ definiert.
13. **Aufwand:** Summe neu addiert (16–27 Runden); Posten für Migrationsnachweise ergänzt.

**Nicht geändert:** Wirtschaftsparameter und Spezifikationswerte; D1; die vier Designprinzipien; Abschnitte 4.3, 6 und 7 inhaltlich; keine Entscheidung zu D3, D4, D5, D7, D8, D9, D10b, D11–D14; keine Implementierungs-, Migrations-, Aktivierungs- oder Publish-Freigabe. Die Abschnitte 14.1 bis 14.4 sind als Historie unverändert; die Aussage in 14.4 Nr. 3 zum Vorrang der Betriebsdokumentation ist durch Nr. 6 oben berichtigt.

### 14.6 Version 6.6 gegenüber Version 6.5 (27.11.2026)

Korrekturfassung auf Anweisung von Stephan (21:05 Uhr). Keine neue Repository-Prüfung, keine neuen Werte.

1. **D6: Zeitpunkt der Bestätigung vereinheitlicht.** Die Endbedingung der Reservierung wird in 11.2 Schritt 1 bestätigt, vor dem P4-Implementierungsauftrag. Der Verweis „bei der P4-Freigabe“ aus Version 6.5 (4.1) ist entfernt. Festgehalten ist: Die Grundsatzentscheidung „D6 mit Reservierung“ steht; offen ist nur, ob die Reservierung bei vollständiger Materialversorgung oder erst bei baulicher Fertigstellung endet. Der Hinweis in 4.1 nennt beide Auslegungen neutral; die Wertung aus Version 6.5 zugunsten einer Auslegung ist entfernt. 5.3 ordnet die Modellwerte beiden Auslegungen zu, ohne eine als „gewählt“ zu bezeichnen. Betroffen: Kurzfassung, 3.1, 4.1, 4.2, 5, 5.3, 9, 10, 11.2, 12, 13.
2. **D3-Reihenfolge:** Schritt 3 (Machbarkeitsprüfung) hängt jetzt an Schritt 2 (P4 implementiert und abgenommen). Kurzfassung, Tabelle 11.2 und Instanzregel sagen dasselbe: D11 und Bestätigungen → P4 → D3, nie parallel.
3. **D11-Status präzisiert:** „letzter Designblocker“ ist überall ersetzt durch „letzte offene Wirkungsentscheidung“, mit dem Zusatz, dass vor dem P4-Auftrag auch die [V]-Regeln und die Endbedingung der D6-Reservierung bestätigt sein müssen (Kurzfassung, 3.1, 4.1, 4.2, 9, 10, 11.2, 13).
4. **D10a** aus den offenen Vorlagen der Entscheidungsqualität in 13.1 entfernt (entschieden: nein). Aufwandssumme nachgerechnet: unverändert 16–27 Runden.
5. **D12 und D13** sind durchgehend als **offene Entscheidungsfragen** bezeichnet, nicht als Entscheidungen (Kopf, Kurzfassung, 4.2, 4.4, 4.5, 9, 10, 11.2, 12).

**Nicht geändert:** alle Werte, Regeln und Befunde aus Version 6.5; Migrationsdarstellung; Hochzeitspaket-Risiken; Tests V1–V4 und H-G; Anhang A. Keine Entscheidung wurde in dieser Fassung getroffen.

### 14.7 Version 6.7 gegenüber Version 6.6 (27.11.2026)

Knappe Fortschreibung auf Anweisung von Stephan (21:17 Uhr). Ausschließlich drei ausdrückliche Entscheidungen von Stephan vom 27.11.2026, 21:13 Uhr:

1. **D11 entschieden: Stiftungszeit.** 14 Tage je Stufe, höchstens 28 Tage Vorrat, neue Stufe nur bei höchstens 14 Tagen Rest, zusätzlicher Wirkungsfaktor ×0,85 für Spital und Waage. D11 steht jetzt bei den entschiedenen Punkten.
2. **D6-Endbedingung entschieden:** Die Reservierung endet bei vollständiger Materialversorgung der offenen Gemeindebaustelle.
3. **Alle [V]-Regeln aus 4.1 bestätigt.**

Angepasst: Kopf, Kurzfassung, Abschnitt 1 (Befund), 2, 3.1, 4.1, 4.2, 5 (Kennzeichnung der gewählten Varianten; Zahlen unverändert), 8, 9 (zwei erledigte Risiken entfernt, „Stiftungszeit endet bei Inaktivität“ als Folge der Entscheidung geführt), 10, 11.1, 11.2 (Schritt 1 erledigt, P4 ist nächster Schritt und hängt nur noch an der Freigabe), 12 (P4-Kriterien konkret formuliert), 13.

**Nicht geändert:** alle anderen Entscheidungen und offenen Fragen (D3, D4, D5, D7, D8, D9, D10b, D12, D13, D14, H1); Migrationsdarstellung; Tests V1–V4 und H-G; Anhang A. Keine Analyse, keine neuen Werte. **P4 ist weiterhin nicht implementiert und nicht freigegeben.**

### 14.8 Version 6.8 gegenüber Version 6.7 (28.11.2026)

Konsolidierung auf Anweisung von Stephan (02:25 Uhr). Keine Änderung an Spielmechanik, Spielcode, Migrationen oder Datenbank.

1. **D12 entschieden:** Ein beliebiger stabiler Rang unterhalb der Dorfgröße reicht. Keine Mindestgröße, keine festgelegte Bürger- oder Haushaltszahl. 4.4 neu gefasst; Bestehenskriterium von V1 angepasst; das für die verworfene Lesart vorgesehene Parameterpaket entfällt.
2. **D13 entschieden:** Zwei beliebige Handelswege sind erforderlich, Seewege zählen. 4.5 neu gefasst; der Code entspricht dem bereits (`roadsFor` = Handelsstraßen + Seewege). V3 um die Fälle „zwei Seewege“ und „ein Land- und ein Seeweg“ erweitert; der Fall „genau ein Weg“ endet regelgerecht bei Handelsstadt. Als Hinweis aufgenommen, nicht entschieden: Die Gründungswarnung kennt keine Seewege.
3. **D3 vollständig gestrichen:** Abschnitt 6 durch einen Streichungsvermerk ersetzt (die alte Fassung bleibt in Version 6.7 archiviert); Schritte 3 und 4 in 11.2, Umzugsrisiko, Umzugs-Releasebedingung, Aufwandsposten und die Unbekannte in 13.2 entfernt; Produktanforderung in 4.1 gestrichen; Umzugsberechtigung am Umstellungsstichtag entfernt. Keine Ersatzmechanik.
4. **P4-Status nach Belegen:** neuer Abschnitt 3.4 (Nachweismatrix). PR #73 gemergt (`83a839d`); 0165–0167 eingespielt laut Begleitcommit `5bda94e`; DB-ID, Hash, Vorher- und Nachher-Prüfung nicht belegt; Publish laut Stephan, nicht unabhängig rücklesbar; nicht aktiviert (Schalter 2100). Ein P4-Installationsbericht lag nicht vor.
5. **Prüfbasis** auf `main` `26a88d9` fortgeschrieben; PR #71, PR #72 und Migration 0168 als Stand außerhalb des Umbaus vermerkt; nächste freie Migrationsnummer 0169.
6. **Nächster Auftrag festgelegt:** Paket M (Migrationsnachweise 0159–0168 einschließlich P4-Nachher-Prüfung, nur lesend, mit Berichtigung der Statusdokumentation). Neu als Schritt 2b: Lab-Aktivierung und Abnahme von P4. Voraussetzungen der Vor-P6-Prüfung ausdrücklich aufgeführt.
7. **Zwei Testbefunde aus der P4-Umsetzung** in Abschnitt 9 aufgenommen (Zeitabhängigkeit bestätigt; Schnappschuss-Hilfe liest bei `purchases` eine Spalte statt der Zeile).
8. Aufwandsschätzung neu gerechnet: 13–22 Runden.

Angepasst: Kopf, Kurzfassung, 1, 1.1, 2, 3 (3.1, 3.2, 3.3, neu 3.4), 4.1, 4.2, 4.4, 4.5, 6, 9, 10, 11.1, 11.2 (einschließlich V1 und V3), 12, 13, 14.

**Nicht geändert:** Wirtschaftsparameter und Spezifikationswerte; die Regeln von P4; D4, D5, D7, D8, D9, D10b, D14, H1; Abschnitte 4.3, 5, 7, 8; Tests V2, V4 und H-G; Anhang A. Die Änderungsvermerke der Versionen 6.2 bis 6.7 (14.1–14.7) stehen unverändert als Historie und nennen D3 deshalb noch als offen.

### 14.9 Version 6.9 gegenüber Version 6.8 (28.11.2026)

Korrektur auf Anweisung von Stephan (09:19 Uhr). Keine Änderung an Spielmechanik, Spielcode, Migrationen, Datenbank oder Schaltern.

1. **P4-Installationsbericht eingearbeitet** (bei Version 6.8 nicht berücksichtigt): Datenbank `postgres`, OID 5, PostgreSQL 17.11; Vorher-Prüfung 28.11.2026, 00:25:12 UTC, 10/10; 0165 = Live-ID 167 mit SHA-256 `9b5fc4d0…88851`, 0166 = 168, 0167 = 169, 0164 = 166; Nachher-Prüfung 23/23; vier gepatchte Bestandsfunktionen exakt wie erwartet, 13 neue Funktionskörper bytegenau, acht weitere Bestandsfunktionen unverändert; Bestand in den dokumentierten Kennzahlen unverändert (211 Seeds u. a.); `stift_stages` leer; `stift_since` in allen fünf Welten 04.01.2100.
2. **Nachweismatrix 3.4 neu gefasst:** Einspielen, Vorher- und Nachher-Prüfung, Datenintegrität und Nicht-Aktivierung von „nicht belegt“ auf „belegt“ gesetzt. Veröffentlichung als Angabe von Stephan, ohne Deployment-SHA. Spielablauf und visuelle Abnahme weiter offen.
3. **Zwei Einschränkungen des Berichts aufgenommen:** Berechtigungsbefund `sandbox_exec` (SELECT/INSERT auf `stift_stages`, BYPASSRLS; nicht ändern, für die Sicherheitsprüfung vorgemerkt) und die Ausführung der SQL-Blöcke einzeln statt in einer READ-ONLY-Transaktion.
4. **21 Regeltests und 23 Live-Nachprüfungen** ausdrücklich als zwei getrennte Nachweise geführt.
5. **Veraltete Aussage in 4.1 berichtigt** („keine Implementierung, keine Migration“), die in Version 6.8 stehen geblieben war.
6. **Paket M verkleinert:** nur noch 0159–0164, Live-Status 0168, Statusdokumentation, Erhalt des Berechtigungsbefunds. 0165–0167 und die P4-Prüfdateien sind ausdrücklich ausgenommen. Exakter Umfang in 11.2.
7. **Freigaben:** Einspiel-Freigabe, Merge-Freigabe und Publish werden getrennt geführt; nichts wird abgeleitet.

Angepasst: Kopf, Kurzfassung, 1, 2, 3.1, 3.2, 3.3, 3.4, 4.1, 9, 10, 11.1, 11.2, 12, 13, 14, Quellen.

**Nicht geändert:** D12, D13 und die Streichung von D3 (wie Version 6.8); alle Wirtschaftsparameter und Regeln; Tests V1–V4 und H-G; Abschnitte 4.3–4.5, 5–8; Anhang A. Die Änderungsvermerke der Versionen 6.2 bis 6.8 (14.1–14.8) bleiben als Historie unverändert; 14.8 beschreibt deshalb weiter den Stand ohne Installationsbericht.

**Grenze dieser Fassung:** Die ZIP des Installationsberichts lag Claude nicht als Datei vor; die Angaben folgen Stephans Auftrag. Abgleich mit der Datei steht aus.

### 14.10 Version 7.0 gegenüber Version 6.9 (29.11.2026)

1. **Vollständiger P4-Installationsbericht direkt geprüft:** Die ZIP lag für Version 7.0 vor; Installationsbericht, JSON-Ergebnisse und Live-Journal wurden gelesen. Die P4-Nachweismatrix in 3.4 bleibt inhaltlich bestätigt. Die frühere Einschränkung „ZIP lag Claude nicht vor“ ist für die aktuelle Fassung aufgehoben; der historische Hinweis in 14.9 bleibt stehen.
2. **Neue Robustheitsanalyse zur Monument-Preisprogression aufgenommen** (3.5): 55 neue Offline-Läufe ergänzen 64 frühere Läufe. Variante F wird als Empfehlung dokumentiert, nicht als Entscheidung.
3. **D15 neu aufgenommen:** Preisprogression, Raten, Baukasse, Materialbehandlung, Bestandsschutz und wiederkehrende Geldsenke bleiben offen. Bis zur Entscheidung keine Preis- oder Codeänderung.
4. **Vierjahresgrenze ausdrücklich gemacht:** F trägt im Modell ungefähr drei Jahre; die Geldsättigung kehrt im vierten Jahr zurück. Baukasse und wiederkehrende Senke sind nicht simuliert.
5. **Reihenfolge ergänzt:** Paket M und P4-Lab-Abnahme bleiben die nächsten technischen Schritte; D15 ist danach vor P6 zu entscheiden. Eine etwaige Umsetzung erhält ein eigenes Paket.
6. **Aufwandsschätzung abgegrenzt:** D15 ist mangels Entscheidung nicht in der bisherigen Spanne von 13–22 Runden enthalten.
7. **Prüfgrenze klargestellt:** `main` = `26a88d9` bleibt der letzte in Version 6.9 geprüfte Repository-Stand; Version 7.0 behauptet keinen neueren HEAD.

**Nicht geändert:** Bereits beschlossene D1, D2, D3, D6, D10a, D11, D12 und D13; P4-Regeln und Nachweise; Migrations- oder Aktivierungsstatus; bestehende Monumentpreise im Spiel; Freigaben zu Merge, Publish, Migration und Aktivierung.


### 14.11 Version 6.1 gegenüber Version 6

Vier Klarstellungen:
1. Parallele Entwicklungsarbeiten als Arbeitsregel.
2. P2-Abschlusskriterien (3.1a).
3. Arbeitspaket G als eigener Strang mit G0.
4. Aufwandsschätzung nur für die aufgeführten Pakete, Umzug und Grafik als große Unbekannte.

### 14.12 Version 6 gegenüber Version 5

- Projektstand nach Ebenen getrennt.
- Begriffe Gemeinwesen, Gemeindebauten, Stiftungen/Vorhaben eingeführt.
- Bau-Rücklage und Stegzimmerei gestrichen.
- 75-%-Kassenregel als offenes Designproblem D2.
- Umzug mit vorgeschalteter Machbarkeitsprüfung.
- Gemeinwesen nach PR #53.
- P3-Entscheidungen aufgenommen.
- P1 mit `ankauf_since`.
- Grafikstrang.
- Entscheidungsqualität begrenzt.
- Aufwandsspannen.

**Quellen der Version 7.0:**
- Masterplan Version 6.9 (unverändert archiviert).
- `Samenland_P4_Installationsbericht_2026-11-28.zip`: `Installationsbericht.md`, Live-Journal und JSON-Prüfergebnisse; direkt gelesen. Die Einspiel-, Vorher- und Nachher-Nachweise sind in 3.4 zusammengefasst.
- `Samenland_Preisprogression_Robustheit_2026-11-28.zip`: Abschlussbericht, 55-Läufe-CSV, `simulation-scratch.patch` und `preis2.ts`; direkt gelesen. Nur Offline-Simulation, kein Repository- oder Live-Patch.
- Kein neuer Repository-Abgleich für Version 7.0. Letzter geprüfter `main`-Stand bleibt `26a88d9` aus Version 6.9.

**Quellen der Version 6.9:**
- Masterplan Version 6.8 (unverändert archiviert); Stephans Auftrag vom 28.11.2026, 09:19 Uhr Europe/Berlin.
- **P4-Installationsbericht vom 28.11.2026** (`Samenland_P4_Installationsbericht_2026-11-28.zip`: `Installationsbericht.md`, JSON-Ergebnisse, `live-journal.json`) – **zitiert nach den Angaben in Stephans Auftrag; die Datei selbst lag Claude nicht vor** (kein Anhang, nicht im Repository, nicht in der Ablage gefunden).
- Repository `main` `26a88d9`, am 28.11.2026 um 09:25 Uhr erneut gelesen: unverändert gegenüber Version 6.8; kein neuer PR.
- Stephans Angabe zur Veröffentlichung über Lovable nach Erstellung des Installationsberichts.

**Historische Quellen der Version 6.8:**
- Masterplan Version 6.7 (unverändert archiviert); Stephans Entscheidungen vom 28.11.2026 zu D12, D13 und D3 und sein Auftrag von 02:25 Uhr Europe/Berlin.
- Repository `main` `26a88d9`, gelesen am 28.11.2026: Commits `83a839d` (Merge PR #73), `5bda94e`, `26a88d9`, `e0509e7`, `4405f66`, `ea5a8d9`; PR #73 über die GitHub-Schnittstelle (gemergt 28.11.2026, 00:09 UTC); Migrationsjournal; `0165_stiftungen_p4.sql` (SHA-256 verglichen); `src/integrations/supabase/types.ts`; `src/game/stiftungszeit.ts`, `rank.ts`, `world.ts` (`seaWays`), `founding-roads.ts`, `households.ts`; `roadmap.md`; `docs/p4-stiftungen.md`; `AGENTS.md`.
- Testläufe der P4-Umsetzung vom 27./28.11.2026 (PR #73).
- Live-Seite https://samenland.app: nur die Startseite abgerufen (Zeitstempel des Vorschaubilds); kein Rücklesen des veröffentlichten Commits möglich.
- **Nicht vorgelegen:** ein P4-Installationsbericht; Ergebnisse von `01_vorher.sql` / `02_nachher.sql`; ein Zugriff auf die echte Datenbank (nicht erlaubt und nicht genutzt).

**Historische Quellen der Version 6.7:**
- Masterplan Version 6.6 (unverändert archiviert); Stephans Entscheidungen vom 27.11.2026, 21:13 Uhr, und sein Auftrag von 21:17 Uhr. `main` und die Migrationsnummern wurden nur für den P4-Auftrag erneut geprüft (unverändert `8b5512d`; 0165 und 0166 frei).

**Historische Quellen der Version 6.6:**
- Masterplan Version 6.5 (unverändert archiviert) und Stephans Korrekturauftrag vom 27.11.2026, 21:05 Uhr. Keine weiteren Quellen; keine erneute Repository-Prüfung.

**Historische Quellen der Version 6.5:**
- Masterplan Version 6.4 (unverändert archiviert).
- [Entscheidungsvorlage D2 (mit D6 und D10a)](https://claude.ai/artifact/32zpcfBK5xGcABPQhudtK6) und [Abschlussvorlage P4 Stiftungen](https://claude.ai/artifact/TkzeeVhaX51rYYcho7K5VP) vom 27.11.2026; Rechenunterlagen `Samenland_D2_Analyse_2026-11-27_v2.zip`.
- Stephans Arbeitsentscheidungen vom 27.11.2026, 18:15 Uhr, und sein Auftrag zu Version 6.5 von 20:36 Uhr, der sie als Entscheidungen festhält.
- Repository `main` `8b5512d`, gezielt geprüft: Commits `5a4162b`, `ed711a9`, `9814824`; Migrationsjournal; `0162_hochzeit_vollstaendigkeit.sql`; `weddings.ts`, `households.ts`, `rank.ts`, `founding-roads.ts`; `docs/hochzeitspaket.md`, `docs/hochzeitspaket-betrieb.md` (letzte Änderung 27.11.2026, 09:43 Uhr), `AGENTS.md`.
- Keine Datenbank, kein Lovable-Zugriff, kein Publish-Protokoll.

**Historische Quellen der Version 6.4:**
- Repository `main` `8b5512d` und Commit-Vergleich `c16e9b6...8b5512d`.
- `docs/hochzeitspaket.md`, `docs/hochzeitspaket-betrieb.md`, Migrationsjournal 0159–0164.
- Aktueller Code `src/game/households.ts`, `src/game/rank.ts`, `src/game/world.ts`.
- Stephans ausdrückliche Bestätigung der vier übergeordneten Designprinzipien vom 27.11.2026.

**Historische Quellen der Version 6.3:**
- Masterplan Version 6.2 (unverändert archiviert).
- Von Stephan am 27.11.2026 übermittelter GitHub-Mergebericht PR #66, einschließlich Merge-SHA `c16e9b6`, PR-Head `82c8a55` und Nach-Merge-Diff.
- Von Stephan übermittelte P5a/P5b/P5c-Prüfberichte und QA-Ergebnisse.
- Stephans zuvor ausdrücklich getroffene G0-Entscheidungen (Spielerplatzierung, Modell A, 1×1).
- Stephans Arbeitsanweisung vom 27.11.2026: neue dedizierte Claude-Instanz für D2, keine Parallelisierung, Instanz A ausschließlich schnelle Bugfixes.

**Historische Quellen der Version 6.2 (unverändert):**
- Repository `main` `f6b31ce` (PRs, Merge-Commits, Migrationsdateien, Journal, Lovable-Begleitcommits).
- Masterplan v6.1.
- Ergänzung E1.
- Gebäude-Audit vom 25.11.2026.
- Balancing-Zweitbewertung vom 25.11.2026.
- Entscheidungsvorlage D1 vom 25.11.2026.
- Prüfpakete 0151, 0153, 0155 und 0157 (Soll-Zeilenzahlen und Prüfinhalte).
- Bericht 54/54 (Nachher-Prüfung 0157, von Stephan übermittelt; Wortlaut lag der Konsolidierung nicht vor).
- Stephans Klarstellungen in den Aufträgen zu Version 6.2 und zur Bereinigung.

Nicht vorgelegen haben:
- die Ergebnisse der paketeigenen Nachher-Prüfungen 0151, 0153 und 0155;
- die Werte der Hinweiszeilen A1h/A2h (DB-IDs 0145/0146);
- ein Publish-Protokoll;
- ein Bericht über Lab-Dörfer und ihre Ränge.

---

## Anhang A. Historischer Snapshot bis Migration 0158 (Stand v6.3, `c16e9b6`)

**Lesart:** Dieser Anhang ist Historie und Belegsammlung, **keine** aktuelle Statusauskunft. Maßgeblich ist Abschnitt 3. Die Tabellen sind gegenüber Version 6.3/6.4 inhaltlich unverändert; nur Überschriften und Verweise sind angepasst. Verweise auf „3.1a“ und „3.1b“ meinen die Abschlusskriterien in Abschnitt 3.

### A.1 Stand je Baustein (Snapshot v6.3: `c16e9b6`)


**Die Ebenen sind getrennt zu lesen:**
- Code gemergt.
- Migration eingespielt.
- In `lab` aktiv.
- Client veröffentlicht.
- Öffentlich aktiv.
- Spielerische und visuelle Abnahme.

Eine Ebene erlaubt keinen Schluss auf die nächste.

| Baustein | Code gemergt | Migration eingespielt | In `lab` aktiv | Client veröffentlicht | Öffentlich aktiv | Spielerische / visuelle Abnahme |
|---|---|---|---|---|---|---|
| Rohstoffe, Kontor (Grundsystem) | ja (vor V5) | ja, 0142 | ja, seit 23.11.2026 | ja | nein (2100) | nicht dokumentiert; Teil der QA vor P6 |
| **A1** Material für Denkmäler, Titel, Gildenränge (PR #52) | ja, `f8ea5a5`, 24.11. | ja, 0145/0146 | serverseitig ja | **ungeprüft** | nein | keine Grafik nötig; spielerische Prüfung nicht dokumentiert |
| **Gemeinwesen „2 aus 5“** (PR #53) | ja, `98343f8`, 25.11. | keine Migration (nur TypeScript) | ab 25.11.2026 (Badestube-Winterterm, Kapazitätsreihe) | **ungeprüft** | nein (2100; Ziel 30.11. oder 7.12., D7) | Lab-QA nur auf dem Stand vor dem Merge (`0cb8b85`); Sichtprüfung des zusammengeführten Stands **ungeprüft** |
| **P2** Gemeindebauten Stufe 1 (PR #56) | ja, `d71c035`, 25.11. | ja, 0147/0148, Begleitmigration 0150 | serverseitig freigeschaltet (`civic_open` ab `resources_since`, Rang ≥ 2) | **ungeprüft** (siehe 3.1a) | nein | **offen** (3.1a) |
| Umsetzungssperre (PR #57) | ja, `60a86bf` | ja, 0149 | ja | ja (Server) | **ja**, ohne Stichtag | keine sichtbare Änderung |
| Standbild arbeitender Bürger (PR #58) | ja, `f0c8ec6` | keine | nach Publish | **ungeprüft** | nach Publish | optische Prüfung nicht dokumentiert |
| Trasse frei (PR #59) | ja, `ae83270` | keine | nach Publish | **ungeprüft** | nach Publish, ohne Stichtag | reiner Client-Fix |
| **P1** Ankauf (PR #60) | ja, `a796421`, 25.11. | ja, 0151, Begleitmigration 0152 (`82e5841`) | für Tage ab 26.11.2026 | **ja** (laut Stephan) | nein (2100) | **offen:** erste echte Ankaufbuchung ab 26.11. kontrollieren |
| **F-P2-1** Kaufzählung (PR #61) | ja, `ae0b654` | ja, 0153, Begleitmigration 0154 (`e230480`) | ja | **ungeprüft** | wirkt mit den Gemeindebauten | keine sichtbare Änderung |
| **P3a** Spital 2/3, Waage 2, `civic_raise_budget` (PR #62) | ja, `3ac0ec4`, 25.11. | ja, 0155, Begleitmigration 0156 (`af418ac`) | serverseitig freigeschaltet (Rang ≥ 3, Vorstufe fertig) | **ungeprüft** | nein | **offen** (3.1b) |
| **P3b** Marktbrunnen-Material (PR #63) | ja, `81c5cef`, 25.11. | ja, 0157, Begleitmigration 0158 (`ccd37e7`); Nachher-Prüfung bestanden (54/54) | ab `resources_since` (Brunnen ab Handelsstadt) | **ungeprüft** | nein | **offen** (3.1b); keine Grafik nötig |
| **P5** Gründungswarnung (PR #66) | ja, Merge `c16e9b6`, 27.11. | keine | nach Publish | **ungeprüft** | nein | technische Tests und Browser-QA bestanden; spielerische Live-Abnahme nach Publish offen |
| **T1** Gebäudetexte, 8 Sprachen (PR #64) | ja, `f6b31ce`, 25.11. | keine | nach Publish | **ungeprüft** | nach Publish | Textprüfung im Spiel nicht dokumentiert |
| Rangbestätigung mit Umsetzungen (PR #65) | ja, `c3e42d0`, 25.11. | keine (Serverfunktionen in TypeScript) | erst nach Publish (Server-Code wird mit dem Publish ausgeliefert) | **ungeprüft** | nach Publish, ohne Stichtag | Kontrolle betroffener Dörfer nach Publish |

**Veröffentlichung:**
- Belegt ist nur die Aussage von Stephan, dass P1 veröffentlicht ist.
- Ein Publish über Lovable liefert den gesamten Client-Stand von `main` zu diesem Zeitpunkt aus. P2 (#56), #53, #57 und #59 wurden vor P1 gemergt. Sie sind deshalb **wahrscheinlich** mit dem P1-Publish veröffentlicht worden.
- **Von Stephan zu bestätigen:** der Commit des letzten Publishs. Daraus ergibt sich der Client-Stand für alle Zeilen oben.
- Bis dahin gilt: Server (Datenbank) und Client können in `lab` auseinanderlaufen.

### A.2 Migrationen 0145 bis 0158 (Snapshot v6.3)

**Verfahren:**
- Migrationen laufen über drizzle (`drizzle.__drizzle_migrations`: id, hash = SHA-256 der Datei, created_at = Journal-`when`).
- Alle ausstehenden Migrationen laufen in einer Transaktion.
- Lovable kann nur mit einer zusätzlichen leeren Begleitmigration (`SELECT 1;`) einspielen. Ihr Inhalt ist im jeweiligen Prüfpaket byte-genau vorgegeben.
- Zu jeder Migration ab 0151 gibt es ein Prüfpaket:
  - `01_vorher.sql` und `02_nachher.sql` (Zeilen mit `ok`).
  - `03_fingerprints.sql` und `04_funktionstexte.sql`.
  - Für P1 zusätzlich `05_lab_erster_ankauftag.sql`.
- Eine DB-ID gilt nur dann als bestätigt, wenn eine Prüfung sie mit dem Hash abgeglichen hat. Aus der Nummernfolge wird keine DB-ID abgeleitet.

**Belegquellen:**

| Kürzel | Beleg | Was er bestätigt |
|---|---|---|
| **L** | Lovable-Begleitcommit auf `main` | Die Begleitmigration ist angelegt und eingespielt. Für 0152, 0154, 0156 und 0158 ist ihr Hash identisch mit der im Prüfpaket vorgegebenen Datei. |
| **N0157** | **Bericht „54/54“** = Ergebnis von `02_nachher.sql` aus Prüfpaket 0157. Die Zuordnung ist eindeutig: Diese Abfrage hat genau 54 Zeilen, `01_vorher.sql` hat 48. | wenn alle 54 Zeilen `ok` sind, siehe unten |
| **N6.1** | Nachher-Prüfung von Lovable für 0147–0150 (in Version 6.1 dokumentiert) | IDs 149–152 mit Hash |

**Was der Bericht 54/54 abdeckt:**
- **Die formale Nachher-Prüfung von P3b, vollständig:**
  - ID 159 = `0157_brunnen_material` mit Hash und `created_at` = Journal-`when` (A90/A91).
  - ID 160 = genau die vorgegebene Begleitmigration 0158, nach 0157 eingereiht, höchste ID 160 (A92–A95).
  - Die geänderte `purchase_material` mit Brunnenstufen 20/13, 40/27, 60/40 und Kontor bis `kontor_max` (B01, C1–C5, F1).
  - Rechte und Trigger (D, E).
- **Zusätzlich, als Bestandsprüfung „unverändert“:**
  - IDs und Datenbank-Hashes 149–158, also auch 0151–0156 (A03–A12).
  - Die Funktionskörper der P1-, F-P2-1- und P3a-Funktionen in der vom Repository erwarteten Fassung (B02–B21): `ankauf_book`, `ankauf_price`, `resource_refresh_at`, `quest_guard`, `princely_task_met`, `civic_open`, `civic_raise_budget`, `civic_paid`, `civic_deposit_price`, `resource_rate`, `resource_cap` u. a.
- **Nicht abgedeckt:**
  - Die paketeigenen Nachher-Prüfungen von 0151 (71 Zeilen), 0153 (41 Zeilen) und 0155 (71 Zeilen) mit ihren paketeigenen Prüfungen. Bei P1 betrifft das u. a. die Abschnitte C, F und G: Ankauf-Anker, `ankauf_since` nur für `lab`, keine Ankaufzeilen am Einspieltag.
  - Der Fingerabdruck-Vergleich `03_fingerprints.sql` vorher/nachher.
  - Die IDs von 0145/0146: Sie stehen im Bericht nur als Hinweiszeilen A1h/A2h. Ihr Wert ist in den vorliegenden Unterlagen nicht dokumentiert.

**Hinweis zur Belegqualität:** Der Bericht 54/54 liegt dieser Konsolidierung nicht im Wortlaut vor. Er wird als von Stephan übermittelter Befund „alle 54 Zeilen `ok`“ zugrunde gelegt.

| Datei (Hash auf `main`) | 1. Datei und Hash | 2. Einspielen laut Begleitcommit | 3. Bestätigte DB-ID und DB-Hash | 4. Nachher-Prüfung mit Ergebnis |
|---|---|---|---|---|
| `0145_a1_investment_material.sql` | `165560b4091e0ba0adbec946363fb6929bd720e55986314592f94adf63a2b225` | 24.11. (Lovable `d77f2f6`) | Hash genau einmal vorhanden (N0157, A1); **DB-ID nicht dokumentiert** | eigene Nachher-Prüfung **nicht dokumentiert** |
| `0146_a1_companion_noop.sql` | `3997b838ccd64f57983cd537026768aa8dae37712b82d2e1fdc86a0c61df11a0` | 24.11. | Hash genau einmal vorhanden (N0157, A2); **DB-ID nicht dokumentiert** | – |
| `0147_gemeindebauten_p2.sql` | `ec1bb9b019e551b21511f82ccf39c5cb4b36b5389849631fe6fa87b3f4b9357e` | 25.11. | **ID 149** (N6.1; erneut N0157, A03) | bestätigt (N6.1) |
| `0148_civic_cash_history.sql` | `e345693c43b087daa844ea25f626caee33b35c13903122a21cd60b30a384fdd2` | 25.11. | **ID 150** (N6.1; N0157, A04) | bestätigt (N6.1) |
| `0149_umsetzung_sperre.sql` | `79228ca2aec0f0bd8a19bd1dbc4ea9fdfe89d035f36905fd901a03ec1b3ba44b` | 25.11. | **ID 151** (N6.1; N0157, A05) | bestätigt (N6.1) |
| `0150_civic_companion_noop.sql` | `a38320290cf1db70a0d8c83fdbb32af0112ba08d017761166b22a545786f114c` | 25.11. (`0584328`) | **ID 152** (N6.1; N0157, A06) | bestätigt (N6.1) |
| `0151_ankauf.sql` (P1) | `dfd332e13dc37fe9cfcdfc76aa5617aa610839c920cab2b04fb45c0301805f52` | 25.11. (Begleitcommit `82e5841`) | **ID 153** (N0157, A07) | Prüfpaket 0151 vorhanden (Soll: 71/71); **Ergebnis nicht dokumentiert**. Funktionsstand indirekt durch N0157 (B09, B12, B13) bestätigt. |
| `0152_ankauf_companion_noop.sql` | `4433104408335b1116890acac6c377a58c02fc1b974f36df7826798d90e60b26` | 25.11. (`82e5841`; Hash = Vorgabe) | **ID 154** (N0157, A08) | Teil der Prüfung 0151 (nicht dokumentiert) |
| `0153_civic_kauf_zaehlung.sql` (F-P2-1) | `4d9ffcffce76f92ef2a52caa1f47d7b441456b3b9c61721ecfd5e8f4465024c8` | 25.11. (Begleitcommit `e230480`) | **ID 155** (N0157, A09) | Prüfpaket 0153 vorhanden (Soll: 41/41); **Ergebnis nicht dokumentiert**. Funktionsstand indirekt durch N0157 (B14, B15) bestätigt. |
| `0154_civic_kauf_zaehlung_companion_noop.sql` | `a935d9b209350ecdc43d2ec5135748f9b9bc919e1f66738f489e0cbbf51fbe8c` | 25.11. (`e230480`; Hash = Vorgabe) | **ID 156** (N0157, A10) | Teil der Prüfung 0153 (nicht dokumentiert) |
| `0155_gemeindebauten_p3a.sql` (P3a) | `b715d5e27556c15b5348b32c4bfaccf0d09dd4491bc59da3a9de3ec650e5cc7c` | 25.11. (Begleitcommit `af418ac`) | **ID 157** (N0157, A11) | Prüfpaket 0155 vorhanden (Soll: 71/71); **Ergebnis nicht dokumentiert**. Funktionsstand indirekt durch N0157 (B03, B10, B11, B16–B20) bestätigt. |
| `0156_gemeindebauten_p3a_companion_noop.sql` | `744e9c6e0923951829f217d59d4be58fea832aef82ab562684dde5943b7b972f` | 25.11. (`af418ac`; Hash = Vorgabe) | **ID 158** (N0157, A12) | Teil der Prüfung 0155 (nicht dokumentiert) |
| `0157_brunnen_material.sql` (P3b) | `fdee05001b73f3418f5b8311d3b73bff418fd61a7761b218c00f3b568bb2850f` | 25.11. (Begleitcommit `ccd37e7`) | **ID 159**, `created_at` = Journal-`when` (N0157, A90/A91) | **bestanden: 54/54** (N0157); Fingerabdruck-Vergleich nicht dokumentiert |
| `0158_brunnen_material_companion_noop.sql` | `4b074c049962f29b5d7af75bbdb2c2667b143c608dd13d2159afbadfdbe0ab1e` | 25.11. (`ccd37e7`; Hash = Vorgabe) | **ID 160**, höchste ID (N0157, A92–A95) | bestanden (N0157) |

**Ergebnis:**
- Alle Migrationen 0145–0158 sind eingespielt. Die DB-IDs 149–160 sind mit Hash bestätigt.
- Eine formale, paketeigene Nachher-Prüfung mit dokumentiertem Ergebnis gibt es für P2 (0147–0150) und P3b (0157/0158).
- Für P1 (0151), F-P2-1 (0153) und P3a (0155) sind die paketeigenen Nachher-Ergebnisse **nicht dokumentiert**. Liegen sie Stephan vor, werden sie hier nachgetragen.
- Ebenfalls nicht dokumentiert: die DB-IDs von 0145/0146 (Hinweiszeilen A1h/A2h im Bericht 54/54).

Für den Snapshot v6.3 war 0159 die nächste freie Migrationsnummer. Aktueller Stand einschließlich 0159–0164 und der nächsten freien Nummer 0165: Abschnitt 3.2.

(Der Altbefund zu 0070, 0108 und 0134 steht in 3.2.)

### A.3 Was in Version 6.1 überholt ist (Einordnung aus v6.2/v6.3)

| Aussage in Version 6.1 | Stand jetzt (6.2) |
|---|---|
| 0: „PR #53 ist offen“; „Nächste Schritte: #53 mergen, dann P1, dann P3a“ | #53, P1, P3a und P3b sind gemergt und eingespielt. Sie sind keine nächsten Schritte mehr. |
| 3.1: P2-Oberfläche „nicht veröffentlicht“ | wahrscheinlich mit dem P1-Publish veröffentlicht; **von Stephan zu bestätigen** |
| 4.1: „Spital 2 darf nicht wirkungslos sein (die konkrete Wirkung ist offen, D1)“; 4.2 D1 „nicht beschlossen“ | **D1 entschieden:** Gesamtrisiko ×0,90, umgesetzt in P3a |
| 4.1 Marktbrunnen: „Brunnen 2: Ankaufquote 75 % statt 50 %“ | **gilt nicht mehr** (Stephan, siehe 4.1 und 4.3) |
| 11: „P3c Brunnen 2 Ankauf 75 %“, Abhängigkeit nur P1 | P3c ist offene Entscheidung D9, mit Gesamt-Audit als Voraussetzung |
| 4.1 Parallelregeln: „P1 hat Vorrang“, „P3b-Migration erst nach P1“, „P3a erst nach P1 und D1“ | erfüllt. Die allgemeinen Regeln zur Parallelarbeit gelten weiter (4.1). |
| 9: „P2 hart codiert an rund 34 Stellen“ | aufgelöst durch die Stufendefinition in P3a |
| 9: „Supabase-Typen enthalten die neuen Tabellen nicht“ | erledigt; die Typen enthalten `civic_stage_defs` und `civic_raise_budget` |
| 7.1: Wirkung der Kapelle „offen (D1)“ | Krankheit ×0,90 |
| 10: Meilensteine 2–4 mit „P1 Ankauf“, „P3a“, „Merge #53“ als fehlend | aktualisiert (Abschnitt 10) |
| E1, Abschnitt 1: „Die Ankaufquote von 75 % schaltet ein Kaufhaus bzw. Handelshaus frei“ als verbindliche Entscheidung | **berichtigt:** Träger, Ausgestaltung und Umsetzung von P3c sind offen (D9). Verbindlich bleibt nur, dass der Marktbrunnen nicht Träger ist (Widerspruch W1 in 4.3). |

Weiter gültig bleibt die Tabelle aus Version 6.1, 3.4 (Überholtes aus Version 5):
- Produktions- und Commitverbote aus Version 5 sind überholt.
- Die Spezifikation ist eingefroren.
- „Obergrenze 2“ ist ersetzt durch #53.
- Bau-Rücklage und Stegzimmerei sind gestrichen.
- Meilenstein 1 ist abgeschlossen.
- „Gemeinprojekte“ ist ersetzt.


### 14.11 Version 7.1 gegenüber Version 7.0 (29.11.2026)

1. **Phasengrenze korrigiert:** Stephan hat klargestellt, dass mit Erreichen der Hansestadt ein separates Spiel beginnt. Der Wirtschaftsumbau und seine Balancing-Ziele enden an diesem Übergang.
2. **Robustheitsbericht korrekt eingeordnet:** Die CSV weist für alle untersuchten Preisvarianten Hansestadt-Erreichung zwischen Tag 480 und 500 aus. Das ist der relevante Befund für diesen Masterplan.
3. **Vierjahres- und Oper-Auswertung aus dem aktuellen Ziel entfernt:** Die Oper (Rang 5), Oper-Fertigstellungen an Tag 1.045–1.129, die Geldverluste im vierten Jahr und eine wiederkehrende Geldsenke nach Fertigstellung aller Monumente betreffen die separate Hansestadt-Spielphase. Sie sind keine offenen Probleme oder Releasekriterien dieses Wirtschaftsumbaus.
4. **D15 eingegrenzt:** D15 behandelt nur die Preisprogression der Kleinstadt- und Handelsstadt-Monumente bis zur Hansestadt sowie Raten, Material und Bestandsschutz. Eine Baukasse bleibt ein nicht simulierter Vorschlag, aber keine festgelegte Voraussetzung.
5. **Validierungsgrenze angepasst:** V3/V4 und die Gesamtvalidierung enden beim Erreichen der Hansestadt; bei isolierten Fällen ohne Hansestadt wird bis zum stabilen Höchstrang bzw. maximal Tag 800 geprüft. Die bisherige Grenze „Hansestadt + 60 Tage“ entfällt.
6. **Keine Design- oder Implementierungsfreigabe ergänzt:** Variante F bleibt eine Empfehlung; bestehende Live-Preise bleiben unverändert, bis Stephan D15 ausdrücklich entscheidet.
