# Release FT1 + AP3 – gemeinsamer Schalterzeitpunkt

Stand 18.12.2026. Release-Kandidat auf Basis von PR #189 (`1bc26af`). **Nichts ist aktiviert:** Der Schalter steht auf dem
Platzhalter. Datum, Merge, Veröffentlichung und Aktivierung gibt Stephan je gesondert frei.

## Was der Kandidat enthält

| Teil | Inhalt | Datenbank |
|---|---|---|
| PR #189 | Gründungsschutz L1 als Serverprüfung, Wanderer-Regel, berichtigte Rangschwellen im Dorfbuch | Migration 0205 (L1-Gründungsschutz, Zweig `release/l1-migration`; Entscheidung 18.12.2026: gehört zum Release) |
| FT1 | Backhaus 2 = 1/16, Backhaus 3 zusätzlich 1/8 (zusammen 3/16, P2-B08), fertige Erntedankhalle 2 = 1/4 (P2-B09) Versorgungsbau in der Tragfähigkeit | keine |
| Aktivierung | ein Schalter für beides, Dorfbuch-Abschnitt, Abschnitt im Wirtschaftskapitel, Neuladen alter Tabs | keine |

## Ein Schalter für alles

`src/game/world.ts`: `export const PLAN_DEMAND_SINCE = PLAN_DEMAND_OFF;` – **diese eine Zeile** trägt den gemeinsamen
UTC-Zeitpunkt T. An ihr hängen:

- die bedarfsabhängige Dorfplanung (AP3) auf allen Karten;
- der Gründungsschutz L1 (`founding-check.ts l1Active`);
- die Wanderer-Regel des AP3-Zweigs (`households.ts`);
- FT1 auf allen elf Karten und Lab (`versorgung-ft1.ts ft1Since`);
- der Dorfbuch-Abschnitt „Wohnraum, Zuzug & Wegzug“ (`book-at.ts bookChapters`) und der FT1-Abschnitt im
  Wirtschaftskapitel (`economy-notice.ts economyChapter`), je in acht Sprachen;
- das Neuladen alter Tabs (`client-protocol.ts releaseOutdated`).

Regeln für T:
- ein UTC-Tagesbeginn (00:00 UTC), mindestens 24 Stunden nach der Veröffentlichung;
- für alle Karten derselbe Zeitpunkt;
- nach dem Erreichen nie mehr verschieben. Vorher kann eine neue Veröffentlichung ihn zurück auf den Platzhalter setzen.

## Entscheidungen (Stephan, 18.12.2026)

- ~~L1 zunächst ohne Datenbank-Trigger.~~ **Ersetzt (Stephan, 18.12.2026, Abschlussprüfung):** Das finale Release enthält
  den vollständigen L1-Gründungsschutz – Serverprüfung UND Migration 0205 (`docs/l1-gruendungsschutz.md`, Abschnitte
  „Migration 0205“ und „Ausführung über Lovable“). Die Grenzen unten gelten nur noch für die Zeit zwischen Veröffentlichung
  des Codes und dem Lauf von 0205; der Lauf muss vor T liegen.
- **Serverprüfung der Kaufposition:** eigenes späteres Arbeitspaket, kein Blocker für den Stichtag (ersetzt die Vorgabe aus
  AP3-4).

### Grenzen von L1 ohne Trigger (nur bis zum Lauf von 0205)

- **Umgehung durch einen manipulierten Client:** Die Datenbank verlangt kein Zertifikat. Wer den Serveraufruf auslässt, kann
  direkt gründen. Dasselbe gilt heute schon für den Mindestabstand von 40 Feldern (nur `canPlant` im Client).
- **Parallele Gründungen:** Zwei fast gleichzeitige Gründungen in derselben Gegend sehen einander nicht; beide können
  einzeln zulässig sein und zusammen eine Schwelle reißen. Das fängt erst der Trigger (Kartensperre, Unterschrift).
- **Laufzeit:** Im echten Server-Isolat nicht gemessen. Lokal 0,3–15 s je Gründung, am längsten in dichter Lage; Cloudflare
  nennt 30 s CPU. Scheitert der Aufruf, lehnt der Client die Gründung ab (Meldung „fail“) – es entsteht kein Dorf, kein
  bestehendes Dorf nimmt Schaden. Folge wäre eine blockierte Gründung in dichter Lage.
- Die Gründungszeit setzt weiter die Datenbank (`now()` beim Insert), nicht der Prüfzeitpunkt.

## Alte offene Tabs

Befund: Ein Tab von vor der Veröffentlichung kennt T nicht und rechnete nach T weiter nach der alten Regel, während der
Server nach der neuen bewertet. Der vorhandene Neulade-Mechanismus (`clientOutdated`) hängt am Hochzeitsschalter (2100)
und greift nicht.

Lösung (kleinste, ohne Datenbank): Der Kassenabgleich sendet `rel: CLIENT_RELEASE`. Ab T beantwortet `settleTreasury` einen
Aufrufer ohne diese Kennung mit der Weiterleitung, die das Dokument neu lädt. Der Abgleich läuft in jedem sichtbaren Tab
jede Minute und vor jeder Ausgabe. `CLIENT_PROTOCOL` bleibt 2 (Spiegel in der Datenbank).

Nicht erfasst:
- ein Tab ohne eigenes Dorf (kein Kassenabgleich) – zeigt bis zum Neuladen die alte Regel, bucht nichts;
- ein verborgener Tab – wird neu geladen, sobald er wieder sichtbar ist.

Nicht im echten Browser geprüft; die Weiterleitung selbst ist durch `client-protocol.test.ts` (K2) abgesichert.

## Checkliste

Vor dem Merge:
- [ ] Freigabe Push und PR; volle CI (Typprüfung, Build, PostgreSQL 16 und 17) grün
- [ ] Optional: Laufzeit der L1-Prüfung im Mess-Draft, danach Draft verwerfen

Aktivierung (eigener kleiner Commit im selben PR oder Folge-PR):
- [x] T festlegen (Stephan) und in `PLAN_DEMAND_SINCE` eintragen: **T = 21.12.2026, 00:00 UTC** (Freigabe 19.12.2026, Aktivierungs-Commit)
- [ ] Mit gesetztem T dürfen genau zwei Tests scheitern, beide bekannt (Stand 18.12.2026, Probe mit T = 21.12.2026,
      ohne Datenbanktests; Bereinigung der früheren 28 Fehler siehe unten):
  - **Freigabe-Wächter** (`plan-demand.test.ts`): prüft, dass im Code kein Stichtag steht. Der Aktivierungs-Commit
    ändert diese eine Erwartung bewusst mit (auf das freigegebene Datum).
  - **Küstenbalance** (`coast-balance.test.ts`, neue Gründungen): im Aktivierungs-Commit unter der alten Regel gerechnet
    (Plan in dieser Suite aus, Toleranz unverändert; Entscheidung: kein Blocker). Messwert zur Einordnung: unter dem Plan liegt die Küste bei 16 Tagen im p90 der
    Bürger 8,2 % über dem Binnenland (278 zu 257); die Toleranz von 8 % stammt aus der Messung der alten Regel. Haushalte
    p50 80 zu 81, Bauland 432 zu 421. Entschieden (Stephan): kein Blocker, keine weitere Balancing-Runde; Toleranz nicht geändert.
- [ ] Datenbanktests mit gesetztem T: nicht geprobt (laufen in der CI des Aktivierungs-PR).

### Bereinigung der 28 Fehler der ersten Probe (T = 01.12.2026)

| Ursache | Tests | Behandlung |
|---|---|---|
| Probedatum unrealistisch: T vor RING_SINCE (08.12.) und vor dem 02.12. – mit T ≥ Veröffentlichung + 24 h nicht erreichbar | `ring-growth` (3), `economy-notice` (1), `resident-tax` (1, zusätzlich doppelte Id) | keine Änderung nötig; mit realistischem T grün |
| Hilfsfunktion `off()` setzte als „aus“ den Wert im Code statt `PLAN_DEMAND_OFF`; mit Datum war die Vergleichsseite selbst „Plan an“ | `plan-demand` (3) | `off()` nimmt `PLAN_DEMAND_OFF`; nach dem Block wird der Wert im Code wiederhergestellt |
| Test prüft ausdrücklich den deaktivierten Zustand über den Wert im Code | `plan-demand` (2), `founding-check` (1) | auf `PLAN_DEMAND_OFF` ausgerichtet; die Prüfung des Werts im Code steht nur noch im Freigabe-Wächter |
| Test der alten Wachstumsregel (gestaffeltes Bauen nach Straßenöffnung, Vergleich mit einem Dorf von 2020) | `road-settle` (7), `road-settle-area` (7) | AP3-Plan in dieser Suite ausdrücklich aus, wie dort schon Straßen- und Küstenschalter isoliert sind |
| Künstlich doppelte Dorf-Id: dieselbe Id mit anderer Kaufgeschichte ab Gründung. Der Zwischenspeicher des Stichtagsbestands (`cutRosters`, Schlüssel Id, Lage, Stichtag) unterscheidet das nicht; im Spiel hat eine Id nur eine Kaufgeschichte | `character-growth` (1), `resident-tax` (dieselbe Ursache) | eigene Id je Dorf im Test; Produktionscode unverändert |
| Messwert unter der neuen Regel knapp über der Toleranz der alten Regel | `coast-balance` (1) | offen, siehe oben |

Einwohnersteuer einzeln geprüft: Das Dorf allein verliert am Stichtag keinen Haushalt (156 vorher, 156 nachher, keine
Wohnung gewechselt), über Herbst/Winter 0 weg und 6 neu; mit eigener Id besteht der Test bei T = 01.12. und 21.12. –
keine Regression, kein Codeänderungsbedarf.

Nicht untersucht: Ob `cutRosters` in der Produktion veralten kann, weil sein Schlüssel die Nachbarschaft nicht enthält
(z. B. ein Nachbardorf, das nach T gelöscht wird). Ein Fehler ist nicht nachgewiesen; der Code ist unverändert.
- [ ] volle CI mit gesetztem T
- [ ] Freigabe Merge

Veröffentlichung:
- [ ] mindestens 24 Stunden vor T veröffentlichen (Stephan / Lovable)
- [ ] danach, vor T: Migration 0205 über Lovable mit eigener Freigabe (Leseprüfung vorher, `0205_zustand.sql` vorher und nachher)
  – Stand 22.12.2026: 0205 lief am 19.12.2026, `0205_zustand.sql` nachher erst am 22.12.2026 (bestanden):
  `docs/nachpruefungen/Nachpruefung_0205_FT2-1_FT2-4_2026-12-22.md`
- [ ] nach der Veröffentlichung, vor T: Spiel verhält sich wie bisher (Dorfbuch alter Text, keine FT1-Zeile)

Nach T:
- [ ] Dorfbuch zeigt den neuen Abschnitt; Ausbau-Karte und Erntedankhalle zeigen die FT1-Zeile
- [ ] zwei, drei Dörfer ansehen: keine Familie fehlt, Häuser unverändert
- [ ] Probegründung auf Lab: zulässiger Platz gelingt, Platz in 40 Feldern neben einem eng umbauten Dorf wird abgelehnt
- [ ] alter Tab (vor der Veröffentlichung geöffnet) lädt innerhalb einer Minute neu

Später, je mit eigener Freigabe: Serverprüfung der Kaufposition; FT2 bis FT5.
